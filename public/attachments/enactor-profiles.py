#!/usr/bin/env python3
"""Record CPU and allocation profiles of the counter benchmark, one process per library.

Run from a clean Linux x86-64 Oxidizer checkout at d70bab21bd28abaa56536634ec7c6aa9f5ead1bc
with Rust 1.97.1, perf, heaptrack, binutils, libc6-dbg (so that perf can name the functions
inside libc) and https://github.com/brendangregg/FlameGraph in ~/FlameGraph:

    sudo sysctl kernel.perf_event_paranoid=-1 kernel.kptr_restrict=0
    python3 enactor-profiles.py out/

The binary uses the same counter and runtime adapters as enactor_frameworks. It is built with
frame pointers and debug info so that perf and heaptrack can walk the stack and name inlined
functions.

CPU: perf samples every thread of the process 999 times a second on the cpu-clock event, in
user and kernel code, following frame pointers. Brendan Gregg's stackcollapse-perf.pl folds
equal stacks and marks kernel frames with _[k].

Allocations: heaptrack records every call to the allocator. Because Ubuntu 24.04's
heaptrack_print 1.5.0 emits inlined frames innermost-first in its -F export, this script reads
heaptrack's recording directly to keep caller-to-callee order, and pipes through c++filt for
readable Rust symbol names.

Output: out/<library>.cpu.folded and out/<library>.alloc.folded, in the folded-stack format
that flamegraph.pl reads: "frame;frame;frame count" per line.
"""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

BATCH = 64
CPU_BATCHES = 1_000_000
ALLOC_BATCHES = 100_000
LIBS = ["enactor", "actix", "kameo", "xtra"]
FLAMEGRAPH = Path.home() / "FlameGraph"

out = Path(sys.argv[1]).resolve()
out.mkdir(parents=True, exist_ok=True)
root = Path("crates/enactor_benches")
manifest = root / "Cargo.toml"
source = (root / "benches/enactor_frameworks.rs").read_text()
assert hashlib.sha256(source.encode()).hexdigest() == "68b20670b67c105fe10d13231c52e7c851b81a3a7be642ea4f8fa4f167a2248b"
assert hashlib.sha256(Path("Cargo.lock").read_bytes()).hexdigest() == "3138a2fe83fb158dcc89ddfd8bd091158daedddbaf11bcb805b446291e9b226e"

base = source[: source.index("fn frameworks(")]
base = base.replace(
    "use criterion::{Criterion, Throughput, criterion_group, criterion_main};",
    "#[allow(unused_imports)] use criterion as _;",
)
base += r'''
fn main() {
    let args: Vec<_> = std::env::args().collect();
    let count: u64 = args[2].parse().unwrap();
    let iters: u64 = args[3].parse().unwrap();
    match args[1].as_str() {
        "enactor" | "xtra" => {
            let arty = Runtime::builder().thread_pool(ThreadPool::new().async_workers(1)).build().unwrap();
            if args[1] == "enactor" {
                arty.scheduler().block_on(|cx| sample_enactor(cx, iters, count, Counter(0))).unwrap();
            } else {
                arty.scheduler().block_on(|cx| sample_xtra(Worker::Arty(cx), iters, count)).unwrap();
            }
            arty.stop().unwrap();
        }
        "actix" => {
            actix::System::new().block_on(async { actix::spawn(sample_actix(iters, count)).await.unwrap() });
        }
        "kameo" => {
            let tokio = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
            tokio.block_on(async { tokio::spawn(sample_kameo(iters, count)).await.unwrap() });
        }
        _ => panic!("unknown framework"),
    }
}
'''

original = manifest.read_text()
bench = root / "benches/profile_run.rs"
env = dict(
    os.environ,
    RUSTFLAGS="-C force-frame-pointers=yes",
    CARGO_PROFILE_BENCH_DEBUG="limited",
    CARGO_TARGET_DIR="target/profile",
)
try:
    with bench.open("x") as f:
        f.write("#![allow(dead_code)]\n" + base)
    manifest.write_text(original + '\n[[bench]]\nname = "profile_run"\nharness = false\n')
    build = subprocess.check_output(
        ["cargo", "+1.97.1", "bench", "--locked", "-p", "enactor_benches", "--no-run",
         "--message-format=json-render-diagnostics", "--bench", "profile_run"],
        text=True, env=env,
    )
finally:
    manifest.write_text(original)
    bench.unlink(missing_ok=True)
binary = next(
    obj["executable"]
    for obj in map(json.loads, build.splitlines())
    if obj.get("executable") and obj["target"]["name"] == "profile_run"
)


def fold_heaptrack(path):
    """Count the allocator calls made from each call stack of a heaptrack recording.

    The records used, with every number in hex:
      s <length> <text>                          a string, numbered from 1
      i <address> <module> [<function> <file> <line>]...
                                                 a code address, numbered from 1, with the
                                                 function it is in and then each function
                                                 that one was inlined into, innermost first
      t <address number> <parent trace number>   a call stack, numbered from 1; parent 0 ends it
      a <size> <trace number>                    a size allocated from a stack, numbered from 0
      + <a number>                               one call to the allocator
    """
    strings, addresses, traces, sites, calls = [None], [None], [None], [], {}
    assert path.suffix == ".zst", path
    reader = subprocess.Popen(["zstd", "-dc", str(path)], stdout=subprocess.PIPE, text=True)
    for line in reader.stdout:
        kind, _, rest = line.rstrip("\n").partition(" ")
        if kind == "s":
            strings.append(rest.partition(" ")[2])
        elif kind == "i":
            address, module, *frames = rest.split(" ")
            names = [name for name in (strings[int(index, 16)] for index in frames[::3]) if name]
            module = Path(strings[int(module, 16)] or "unknown").name
            addresses.append(names[::-1] or [f"[{module}]"])
        elif kind == "t":
            address, parent = rest.split(" ")
            traces.append((int(address, 16), int(parent, 16)))
        elif kind == "a":
            sites.append(int(rest.split(" ")[1], 16))
        elif kind == "+":
            trace = sites[int(rest, 16)]
            calls[trace] = calls.get(trace, 0) + 1
    assert reader.wait() == 0
    folded = {}
    for trace, count in calls.items():
        stack = []
        while trace:
            address, trace = traces[trace]
            stack[:0] = addresses[address]
        key = ";".join(stack)
        folded[key] = folded.get(key, 0) + count
    return "".join(f"{stack} {count}\n" for stack, count in sorted(folded.items()))


for lib in LIBS:
    data = out / f"{lib}.perf.data"
    subprocess.run(
        ["perf", "record", "-e", "cpu-clock", "-F", "999", "--call-graph", "fp", "-o", str(data),
         "--", binary, lib, str(BATCH), str(CPU_BATCHES)],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    script = subprocess.Popen(["perf", "script", "-i", str(data)], stdout=subprocess.PIPE)
    with (out / f"{lib}.cpu.folded").open("w") as folded:
        subprocess.run([str(FLAMEGRAPH / "stackcollapse-perf.pl"), "--kernel"], stdin=script.stdout, stdout=folded, check=True)
    assert script.wait() == 0
    data.unlink()

    trace = out / f"{lib}.heaptrack"
    subprocess.run(
        ["heaptrack", "-o", str(trace), binary, lib, str(BATCH), str(ALLOC_BATCHES)],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    recorded = next(out.glob(f"{lib}.heaptrack*"))
    with (out / f"{lib}.alloc.folded").open("w") as folded:
        subprocess.run(["c++filt"], input=fold_heaptrack(recorded), stdout=folded, text=True, check=True)
    recorded.unlink()
    print(lib, "done", flush=True)
