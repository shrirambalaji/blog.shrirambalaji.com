#!/usr/bin/env python3
"""Run from a clean Linux x86-64 Oxidizer checkout at d70bab21bd28abaa56536634ec7c6aa9f5ead1bc.
Use Rust 1.97.1 and GNU time. Run python3 enactor-resources.py > resources.csv.
The two binaries use the same counter and runtime adapters as enactor_frameworks.
Each row is one fresh process. The allocator build does not supply CPU times.
"""
import csv
import hashlib
import json
from pathlib import Path
import subprocess
import sys

root = Path('crates/enactor_benches')
manifest = root / 'Cargo.toml'
source = (root / 'benches/enactor_frameworks.rs').read_text()
assert hashlib.sha256(source.encode()).hexdigest() == '68b20670b67c105fe10d13231c52e7c851b81a3a7be642ea4f8fa4f167a2248b'
assert hashlib.sha256(Path('Cargo.lock').read_bytes()).hexdigest() == '3138a2fe83fb158dcc89ddfd8bd091158daedddbaf11bcb805b446291e9b226e'
base = source[:source.index('fn frameworks(')]
base = base.replace('use criterion::{Criterion, Throughput, criterion_group, criterion_main};', '#[allow(unused_imports)] use criterion as _;')
# Warm the same actor and mailbox, then continue to check the cumulative sum.
base = base.replace('time_sample_async(iters, move |i| {', 'let work = move |i: u64| {')
base = base.replace('    })\n    .await\n}', '''    };
    let warm = iters / 10;
    let _ = time_sample_async(warm, &work).await;
    let start = snapshot();
    let elapsed = time_sample_async(iters, |i| work(warm + i)).await;
    let end = snapshot();
    report(start, end, elapsed);
    elapsed
}''', 1)
assert base.count('report(start, end, elapsed);') == 1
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
cpu = r'''
unsafe extern "C" {
    fn clock_gettime(clock_id: i32, t: *mut [i64; 2]) -> i32;
}
fn snapshot() -> i64 {
    let mut t = [0_i64; 2];
    // CLOCK_PROCESS_CPUTIME_ID on Linux. Include all threads of the benchmark process.
    assert_eq!(unsafe { clock_gettime(2, &raw mut t) }, 0);
    t[0] * 1_000_000_000 + t[1]
}
fn report(a: i64, b: i64, wall: Duration) {
    println!("{},{},,,", wall.as_nanos(), b-a);
}
'''
alloc = r'''
use std::alloc::{GlobalAlloc, Layout, System};
use std::sync::atomic::{AtomicU64, Ordering::Relaxed};
static CALLS: AtomicU64 = AtomicU64::new(0);
static BYTES: AtomicU64 = AtomicU64::new(0);
static RESIZES: AtomicU64 = AtomicU64::new(0);
struct Counting;
#[global_allocator]
static GLOBAL: Counting = Counting;
fn record(p: *mut u8, size: usize) -> *mut u8 {
    if !p.is_null() {
        CALLS.fetch_add(1, Relaxed);
        BYTES.fetch_add(size as u64, Relaxed);
    }
    p
}
unsafe impl GlobalAlloc for Counting {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        record(unsafe { System.alloc(layout) }, layout.size())
    }
    unsafe fn alloc_zeroed(&self, layout: Layout) -> *mut u8 {
        record(unsafe { System.alloc_zeroed(layout) }, layout.size())
    }
    unsafe fn realloc(&self, p: *mut u8, layout: Layout, new_size: usize) -> *mut u8 {
        let result = unsafe { System.realloc(p, layout, new_size) };
        if !result.is_null() { RESIZES.fetch_add(1, Relaxed); }
        record(result, new_size)
    }
    unsafe fn dealloc(&self, p: *mut u8, layout: Layout) {
        unsafe { System.dealloc(p, layout) }
    }
}
fn snapshot() -> [u64; 3] {
    [CALLS.load(Relaxed), BYTES.load(Relaxed), RESIZES.load(Relaxed)]
}
fn report(a: [u64; 3], b: [u64; 3], _: Duration) {
    println!(",,{},{},{}", b[0]-a[0], b[1]-a[1], b[2]-a[2]);
}
'''
original = manifest.read_text()
benches = {'resource_cpu': cpu, 'resource_alloc': alloc}
paths = []
bins = {}
try:
    extra = ''
    args = []
    for name, code in benches.items():
        path = root / f'benches/{name}.rs'
        with path.open('x') as f:
            paths.append(path)
            f.write('#![allow(dead_code)]\n' + base + code)
        extra += f'\n[[bench]]\nname = "{name}"\nharness = false\n'
        args += ['--bench', name]
    manifest.write_text(original + extra)
    out = subprocess.check_output(['cargo', '+1.97.1', 'bench', '--locked', '-j2', '-p',
        'enactor_benches', '--no-run', '--message-format=json-render-diagnostics', *args], text=True)
    for line in out.splitlines():
        obj = json.loads(line)
        if obj.get('executable') and obj['target']['name'] in benches:
            bins[obj['target']['name']] = obj['executable']
finally:
    manifest.write_text(original)
    for path in paths:
        path.unlink()
writer = csv.writer(sys.stdout, lineterminator='\n')
writer.writerow(['mode','updates','run','position','framework','iterations','wall_ns','process_cpu_ns',
                 'calls','requested_bytes','reallocations','peak_rss_kib'])
libs = ['enactor','actix','kameo','xtra']
for mode in ['cpu','alloc']:
    for r in range(8):
        for count in ([1,64] if r % 2 == 0 else [64,1]):
            iters = (300000 if count == 1 else 60000) if mode == 'cpu' else 20000
            # Balance the order within each set of four runs.
            for pos, offset in enumerate([0,1,3,2], 1):
                lib = libs[(offset+r) % 4]
                cmd = [bins['resource_'+mode],lib,str(count),str(iters)]
                rss = ''
                if mode == 'cpu':
                    # Measure peak resident memory across the whole process, including startup.
                    proc = subprocess.run(['/usr/bin/time','-f','%M',*cmd], check=True,
                                          capture_output=True, text=True)
                    row = proc.stdout
                    rss = proc.stderr.strip()
                    assert rss.isdigit(), rss
                else:
                    row = subprocess.check_output(cmd, text=True)
                values = row.strip().split(',')
                assert len(values) == 5 and all(v.isdigit() or not v for v in values), row
                writer.writerow([mode,count,r+1,pos,lib,iters,*values,rss])
                sys.stdout.flush()
