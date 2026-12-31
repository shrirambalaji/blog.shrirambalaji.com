import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";

test("the production build shares only the selected draft and omits it from discovery", () => {
	const draft = "drafts/building-enactor/index.html";
	const files = readdirSync("dist", { recursive: true });
	const pages = files.filter((path) => /\.(html|xml)$/.test(path));
	assert.deepEqual(pages.filter((path) => path.startsWith("drafts/")), [draft]);

	const review = readFileSync(`dist/${draft}`, "utf8");
	assert.match(review, /<meta name="robots" content="noindex, nofollow, noarchive"/);
	assert.match(review, /<actor-benchmarks/);
	assert.doesNotMatch(review, /data-pagefind-body|dev-writer-root/);
	for (const path of pages) {
		if (path === draft) continue;
		assert.doesNotMatch(readFileSync(`dist/${path}`, "utf8"), /building-enactor|Building a thread-per-core actor framework in Rust/, path);
	}

	const fragments = files.filter((path) => path.startsWith("pagefind/fragment/"));
	assert.ok(fragments.length > 0);
	for (const path of fragments) {
		const text = gunzipSync(readFileSync(`dist/${path}`)).toString();
		assert.doesNotMatch(text, /\/drafts\/|building-enactor/, path);
	}
});
