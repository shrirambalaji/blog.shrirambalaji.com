#!/usr/bin/env python3
"""Run in a fresh Oxidizer checkout at d70bab21 with Rust 1.97.1.
    python3 enactor-probe.py > results.csv
The modified cases apply only to this counter.
"""
import json
from pathlib import Path
import subprocess
import shutil
import tempfile

root = Path("crates/enactor_benches")
manifest = root / "Cargo.toml"
original = manifest.read_text()
source = (root / "benches/enactor_frameworks.rs").read_text()
base = source[:source.index("fn frameworks(")]
kameo = base[base.index("async fn sample_kameo"):base.index("// Match the receiver")]
base += r"""
#[derive(Debug)]
struct Increment;

impl kameo::message::Message<Increment> for Counter {
    type Reply = u64;
    async fn handle(&mut self, _: Increment, _: &mut kameo::message::Context<Self, u64>) -> u64 {
        self.add(Add(1))
    }
}

struct Direct(Counter);
impl kameo::Actor for Direct {
    type Args = Self;
    type Error = std::convert::Infallible;
    async fn on_start(actor: Self, _: kameo::actor::ActorRef<Self>) -> Result<Self, Self::Error> {
        Ok(actor)
    }
    async fn on_message(
        &mut self,
        msg: kameo::message::BoxMessage<Self>,
        actor_ref: kameo::actor::ActorRef<Self>,
        tx: Option<kameo::reply::BoxReplySender>,
        stop: &mut bool,
    ) -> Result<(), Box<dyn kameo::reply::ReplyError>> {
        if tx.is_some() {
            return msg.handle_dyn(self, actor_ref, tx, stop).await;
        }
        // Only Add can arrive without a reply in this test.
        let add = msg.as_any().downcast::<Add>().expect("expected Add");
        self.0.add(*add);
        Ok(())
    }
}
impl kameo::message::Message<Add> for Direct {
    type Reply = u64;
    async fn handle(&mut self, msg: Add, _: &mut kameo::message::Context<Self, u64>) -> u64 {
        self.0.add(msg)
    }
}
"""
base += kameo.replace("sample_kameo", "sample_empty").replace(
    "|add| actor.tell(add)", "|_| actor.tell(Increment)")
base += kameo.replace("sample_kameo", "sample_direct").replace(
    "Counter::spawn_with_mailbox(Counter(0)", "Direct::spawn_with_mailbox(Direct(Counter(0))")
base += r"""
fn main() {
    let arty = Runtime::builder().thread_pool(ThreadPool::new().async_workers(1)).build().unwrap();
    let tokio = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
    if std::env::args().nth(1).as_deref() == Some("--ref-only") {
        for iters in [5_000, 50_000] {
            let elapsed = tokio.block_on(async { tokio::spawn(sample_kameo(iters, 64)).await.unwrap() });
            if iters == 50_000 { println!("{}", elapsed.as_nanos()); }
        }
        arty.stop().unwrap();
        return;
    }
    let mut cases = [
        ("kameo", 64), ("empty", 64), ("direct", 64), ("enactor", 64),
        ("plain_arty", 64), ("plain_tokio", 64),
        ("kameo", 1), ("enactor", 1), ("plain_arty", 1), ("plain_tokio", 1),
    ];
    for run in 0..=RUNS {
        let n = if run == 0 { 5_000 } else if COUNT { 20_000 }
                else { 50_000 };
        for &(case, count) in &cases {
            let iters = if count == 1 && run > 0 && !COUNT { 500_000 } else { n };
            let elapsed = match case {
                "enactor" => arty.scheduler().block_on(|cx| sample_enactor(cx, iters, count, Counter(0))).unwrap(),
                "plain_arty" => arty.scheduler().block_on(|cx| sample_plain(Worker::Arty(cx), iters, count)).unwrap(),
                _ => tokio.block_on(async {
                    match case {
                        "kameo" => tokio::spawn(sample_kameo(iters, count)),
                        "empty" => tokio::spawn(sample_empty(iters, count)),
                        "direct" => tokio::spawn(sample_direct(iters, count)),
                        "plain_tokio" => tokio::spawn(sample_plain(Worker::Tokio, iters, count)),
                        _ => unreachable!(),
                    }.await.unwrap()
                }),
            };
            if run > 0 {
                let label = if COUNT { "allocations" } else { "elapsed_ns" };
                println!("{label},{run},{case},{count},{iters},{}", elapsed.as_nanos());
            }
        }
        if run > 0 {
            cases.reverse();
            if run % 2 == 0 { cases.rotate_left(3); }
        }
    }
    arty.stop().unwrap();
}
"""
counter = r"""
use std::alloc::{GlobalAlloc, Layout, System};
use std::cell::Cell;
thread_local! { static CALLS: Cell<u64> = const { Cell::new(0) }; }
struct Allocator;
#[global_allocator]
static ALLOC: Allocator = Allocator;
// Forward every operation to System with the same pointer, size and layout.
unsafe impl GlobalAlloc for Allocator {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        CALLS.set(CALLS.get() + 1);
        unsafe { System.alloc(layout) }
    }
    unsafe fn alloc_zeroed(&self, layout: Layout) -> *mut u8 {
        CALLS.set(CALLS.get() + 1);
        unsafe { System.alloc_zeroed(layout) }
    }
    unsafe fn realloc(&self, ptr: *mut u8, layout: Layout, n: usize) -> *mut u8 {
        CALLS.set(CALLS.get() + 1);
        unsafe { System.realloc(ptr, layout, n) }
    }
    unsafe fn dealloc(&self, ptr: *mut u8, layout: Layout) {
        unsafe { System.dealloc(ptr, layout) }
    }
}
"""
# Both tasks run on one worker. Return the count in place of time in this binary.
counted = base.replace("    time_sample_async(iters,", """    let start = CALLS.get();
    let _ = time_sample_async(iters,""").replace(
    "    .await\n}", "    .await;\n    Duration::from_nanos(CALLS.get() - start)\n}", 1)
targets = {
    "probe_time": base + "\nconst COUNT: bool = false;\nconst RUNS: usize = 8;\n",
    "probe_alloc": counted + counter + "\nconst COUNT: bool = true;\nconst RUNS: usize = 2;\n",
}
files = []
try:
    extra = ""
    for name, code in targets.items():
        path = root / f"benches/{name}.rs"
        with path.open("x") as file:
            files.append(path)
            file.write("#![allow(unused_imports, dead_code)]\n" + code)
        extra += f'\n[[bench]]\nname = "{name}"\nharness = false\n'
    manifest.write_text(original + extra)
    def build(*options):
        output = subprocess.check_output([
            "cargo", "+1.97.1", "bench", "--locked", "-p", "enactor_benches", "--no-run",
            "--bench", "probe_time", "--message-format=json-render-diagnostics", *options,
        ], text=True)
        return {a["target"]["name"]: a["executable"] for a in map(json.loads, output.splitlines())
                if a.get("executable")}

    bins = build("--bench", "probe_alloc")
    print("metric,run,case,updates,iterations,total", flush=True)
    with tempfile.TemporaryDirectory() as temp:
        # Only the benchmark counter uses this private build. It uses the default next().
        meta = json.loads(subprocess.check_output(["cargo", "+1.97.1", "metadata",
            "--locked", "--format-version", "1", "--filter-platform", "x86_64-unknown-linux-gnu"]))
        registry = next(Path(p["manifest_path"]).parent for p in meta["packages"]
                        if p["name"] == "kameo" and p["version"] == "0.22.2")
        copy = Path(temp) / "kameo"
        shutil.copytree(registry, copy)
        for file, old, new in [
            ("actor.rs", "actor_ref: WeakActorRef<Self>,\n        mailbox_rx:",
                         "actor_ref: &WeakActorRef<Self>,\n        mailbox_rx:"),
            ("actor/kind.rs", "self.state.next(self.actor_ref.clone(), mailbox_rx)",
                              "self.state.next(&self.actor_ref, mailbox_rx)"),
        ]:
            path = copy / "src" / file
            contents = path.read_text()
            assert contents.count(old) == 1
            path.write_text(contents.replace(old, new))
        normal = Path(temp) / "normal"
        shutil.copy2(bins["probe_time"], normal)
        modified = build("--config", f'paths = ["{copy}"]')["probe_time"]
        for binary in [normal, bins["probe_alloc"]]:
            subprocess.run([binary], check=True)
        pair = [("clone", normal), ("borrow", modified)]
        for run in range(1, 9):
            for label, binary in pair:
                ns = int(subprocess.check_output([binary, "--ref-only"]))
                print(f"elapsed_ns,{run},{label},64,50000,{ns}", flush=True)
            pair.reverse()
finally:
    manifest.write_text(original)
    for path in files:
        path.unlink()
