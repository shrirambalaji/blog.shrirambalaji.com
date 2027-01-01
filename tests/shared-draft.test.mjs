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
	for (const [, tag] of review.matchAll(/href="\/writing\/tags\/([^"]+)"/g)) {
		assert.ok(files.includes(`writing/tags/${tag}/index.html`), `Missing tag page for ${tag}`);
	}
	assert.match(review, /<meta name="robots" content="noindex, nofollow, noarchive"/);
	assert.match(review, /<actor-benchmarks/);
	assert.match(review, /<giscus-widget [^>]*mapping="number"[^>]*term="40"/);
	assert.match(review, /href="https:\/\/github.com\/shrirambalaji\/blog.shrirambalaji.com\/discussions\/40"/);
	for (const theme of ["dark", "light"]) {
		assert.ok(review.includes(`data-${theme}="https://blog.shrirambalaji.com/giscus/${theme}.css"`));
		const css = readFileSync(`dist/giscus/${theme}.css`, "utf8");
		assert.ok(css.includes(`color-scheme: ${theme}`));
	}
	assert.doesNotMatch(review, /data-pagefind-body|dev-writer-root/);
	for (const path of pages) {
		if (path === draft) continue;
		const page = readFileSync(`dist/${path}`, "utf8");
		assert.doesNotMatch(page, /building-enactor|Building a thread-per-core actor framework in Rust/, path);
		assert.doesNotMatch(page, /<giscus-widget [^>]*term="40"/, path);
	}

	const fragments = files.filter((path) => path.startsWith("pagefind/fragment/"));
	assert.ok(fragments.length > 0);
	for (const path of fragments) {
		const text = gunzipSync(readFileSync(`dist/${path}`)).toString();
		assert.doesNotMatch(text, /\/drafts\/|building-enactor/, path);
	}
});
