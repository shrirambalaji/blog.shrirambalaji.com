import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("every chart sample matches the recorded time and iteration count", () => {
	const chart = JSON.parse(readFileSync("src/components/blog/enactor/actor-benchmarks.json", "utf8"));
	const csv = readFileSync("public/attachments/enactor-boat-d70bab21.csv", "utf8");
	const seen = new Set();
	for (const row of csv.trim().split(/\r?\n/).slice(1)) {
		const [name, updates, library, , run, sample, iterations, elapsed] = row.split(",");
		const series = name === "batch" ? "batch" : "single";
		assert.equal(name, series === "batch" ? "batch" : "request_reply");
		assert.equal(Number(updates), series === "batch" ? 64 : 1);
		const key = library === "xtra" ? "xtra_arty" : library;
		const point = [series, key, run, sample].join("/");
		assert.ok(!seen.has(point), point);
		seen.add(point);
		const ns = Number(elapsed) / Number(iterations);
		assert.ok(Math.abs(chart[series][key][run - 1][sample - 1] - ns) <= 0.0000051, point);
	}
	assert.equal(seen.size, 2 * 4 * 5 * 30);
});

test("the table shows costs per batch of 64 updates and peak RSS per process", () => {
	const article = readFileSync("src/content/post/building-enactor/index.mdx", "utf8");
	const csv = readFileSync("public/attachments/enactor-resources.csv", "utf8");
	const [, ...rows] = csv.trim().split(/\r?\n/);
	for (const name of ["Enactor", "Actix", "Kameo", "xtra"]) {
		const runs = [];
		const cpuTimes = [];
		const peakMemory = [];
		for (const line of rows) {
			const [mode, size, run, , library, iterations, , cpuNs, calls, bytes, , peakRssKiB] = line.split(",");
			if (size !== "64" || library !== name.toLowerCase()) continue;
			if (mode === "cpu") {
				assert.equal(Number(iterations), 60_000);
				cpuTimes.push(Number(cpuNs) / Number(iterations) / 1000);
				peakMemory.push(Number(peakRssKiB));
				continue;
			}
			assert.equal(mode, "alloc");
			assert.equal(Number(iterations), 20_000);
			const count = Number(calls) / Number(iterations);
			const requested = Number(bytes) / Number(iterations);
			assert.ok(article.includes(`| ${name} | ${count} | ${requested.toLocaleString("en-US")} |`), line);
			runs.push(Number(run));
		}
		assert.deepEqual(runs.sort(), [1, 2, 3, 4, 5, 6, 7, 8]);
		function median(values) {
			assert.equal(values.length, 8);
			values.sort((a, b) => a - b);
			return (values[3] + values[4]) / 2;
		}
		const row = article.split("\n").find((line) => line.startsWith(`| ${name} |`));
		const cpu = median(cpuTimes).toFixed(2);
		const rss = median(peakMemory).toLocaleString("en-US");
		assert.ok(row?.endsWith(`| ${cpu} | ${rss} |`), row);
	}
});

test("every flame graph profile matches the recorded folded stacks", () => {
	const profiles = JSON.parse(readFileSync("src/components/blog/enactor/actor-profiles.json", "utf8"));
	for (const kind of ["cpu", "alloc"]) {
		for (const lib of ["enactor", "actix", "kameo", "xtra"]) {
			const folded = execFileSync(
				"tar",
				["-xOzf", "public/attachments/enactor-profiles.tar.gz", `${lib}.${kind}.folded`],
				{ encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
			);
			let sum = 0;
			for (const line of folded.trim().split(/\r?\n/)) {
				if (!line) continue;
				const idx = line.lastIndexOf(" ");
				sum += Number(line.slice(idx + 1));
			}
			const entry = profiles[kind][lib];
			assert.equal(entry.total, sum, `${kind}/${lib} total`);
			assert.equal(entry.nodes[0][2], sum, `${kind}/${lib} root`);
			assert.ok(entry.focus >= 0 && entry.focus < entry.nodes.length, `${kind}/${lib} focus`);
		}
	}
});
