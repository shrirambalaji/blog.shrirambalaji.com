import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";

test("the production build publishes Enactor and keeps drafts out of search", () => {
	const post = "writing/posts/building-enactor/index.html";
	const files = readdirSync("dist", { recursive: true });
	const pages = files.filter((path) => /\.(html|xml)$/.test(path));
	assert.ok(!pages.includes("drafts/building-enactor/index.html"));
	const url = "https://www.shrirambalaji.com/writing/posts/building-enactor";
	const feed = readFileSync("dist/rss.xml", "utf8");
	assert.ok(feed.includes(`<link>${url}</link>`));
	assert.ok(feed.includes(`<guid isPermaLink="false">${url}/</guid>`));
	const lists = pages.filter((path) => /^writing\/posts\/(?:\d+\/)?index\.html$/.test(path));
	assert.ok(lists.some((path) => readFileSync(`dist/${path}`, "utf8").includes("/writing/posts/building-enactor")));

	const review = readFileSync(`dist/${post}`, "utf8");
	assert.ok(review.includes(`<link rel="canonical" href="${url}"`));
	for (const [, tag] of review.matchAll(/href="\/writing\/tags\/([^"]+)"/g)) {
		assert.ok(files.includes(`writing/tags/${tag}/index.html`), `Missing tag page for ${tag}`);
	}
	assert.doesNotMatch(review, /<meta name="robots" content="noindex/);
	assert.match(review, /<article [^>]*data-pagefind-body/);
	assert.match(review, /<actor-benchmarks/);
	assert.match(review, /<giscus-widget [^>]*mapping="number"[^>]*term="40"/);
	assert.match(review, /href="https:\/\/github.com\/shrirambalaji\/blog.shrirambalaji.com\/discussions\/40"/);
	for (const theme of ["dark", "light"]) {
		assert.ok(review.includes(`data-${theme}="https://blog.shrirambalaji.com/giscus/${theme}.css"`));
		const css = readFileSync(`dist/giscus/${theme}.css`, "utf8");
		assert.ok(css.includes(`color-scheme: ${theme}`));
	}
	assert.doesNotMatch(review, /dev-writer-root/);
	for (const path of pages) {
		if (path === post) continue;
		const page = readFileSync(`dist/${path}`, "utf8");
		assert.ok(!page.includes("/drafts/building-enactor"), path);
		assert.doesNotMatch(page, /<giscus-widget [^>]*term="40"/, path);
	}

	const fragments = files.filter((path) => path.startsWith("pagefind/fragment/"));
	let indexed = false;
	for (const path of fragments) {
		const text = gunzipSync(readFileSync(`dist/${path}`)).toString();
		assert.doesNotMatch(text, /\/drafts\//, path);
		if (text.includes("/writing/posts/building-enactor")) indexed = true;
	}
	assert.ok(indexed, "Enactor is missing from the search index");
});
