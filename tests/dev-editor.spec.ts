import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { applySegmentPatches } from "../src/dev-editor/mdx-segments";

test("saving prose before the inspiration table preserves its Markdown", async ({ page }) => {
	const source = await readFile("src/content/post/building-enactor/index.mdx", "utf8");
	const table = source.match(/^\| Feature \|[^\n]*(?:\n\|[^\n]*)+/m)![0];
	await page.route("**/__dev-editor/save", (route) => route.fulfill({ status: 409, json: {} }));
	await page.goto("/writing/posts/building-enactor?edit=1");
	const paragraph = page.locator(".ProseMirror p").filter({ hasText: "came from Quickwit" });
	await paragraph.click();
	await page.keyboard.insertText("Test edit");
	const save = page.waitForRequest("**/__dev-editor/save");
	await page.locator(".dev-writer-save").click();
	const { patches } = (await save).postDataJSON();
	const updated = applySegmentPatches(source, patches);
	expect(updated).toContain("Test edit");
	expect(updated.includes(table)).toBe(true);
});

test("the Edit button stays in view after a round trip through Topics", async ({ page }) => {
	await page.goto("/writing/posts/building-enactor");
	const edit = page.getByRole("button", { name: "Edit", exact: true });
	await expect(edit).toBeInViewport();
	await page.locator('#blog-hero a[href="/writing/tags/rust"]').click();
	await page.locator('a[href="/writing/posts/building-enactor"]').click();
	await expect(edit).toBeInViewport();
	await edit.click();
	await expect(page.getByRole("button", { name: "Done", exact: true })).toBeInViewport();
});

test("the mobile edit bar stays at the bottom with formatting controls above it", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/writing/posts/building-enactor?edit=1");
	const dock = page.locator('.dev-writer-dock[data-active="true"]');
	await expect(dock).toBeVisible();
	for (const height of [844, 440]) {
		await page.setViewportSize({ width: 390, height });
		await expect.poll(() => dock.evaluate((el) => el.getBoundingClientRect().bottom)).toBe(height - 8);
	}

	const paragraph = page.locator(".dev-prose-run .ProseMirror p").first();
	await paragraph.dblclick();
	const formatting = page.getByRole("toolbar", { name: "Text formatting" });
	await expect(formatting).toHaveAttribute("data-open", "true");
	await expect.poll(() => formatting.evaluate((el) => el.getBoundingClientRect().bottom))
		.toBeLessThan((await dock.boundingBox())!.y);
	await expect(dock.getByRole("button", { name: "Done" })).toBeInViewport();
});

test("the local editor shows the native mobile caret", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/writing/posts/building-enactor?edit=1");
	const editor = page.locator(".dev-prose-run .ProseMirror").first();
	await expect(editor).toBeVisible({ timeout: 15000 });
	await editor.focus();
	await expect(editor).toBeFocused();
	await expect(editor).not.toHaveCSS("caret-color", "rgba(0, 0, 0, 0)");
	await expect(page.locator(".dev-caret")).toBeHidden();
});

test("mobile editing keeps the paragraph in view through Save and Done", async ({ page, request }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const file = "src/content/post/building-enactor/index.mdx";
	const doc = await (await request.get("/__dev-editor/doc", { params: { file } })).json();
	await page.route("**/__dev-editor/save", (route) => route.fulfill({ json: doc }));
	await page.goto("/writing/posts/building-enactor");
	await page.evaluate(() => document.fonts.ready);
	const paragraph = page.locator("p:visible").filter({ hasText: "100 carts" }).first();
	await paragraph.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
	const top = () => paragraph.evaluate((el) => el.getBoundingClientRect().top);
	const initial = await top();
	await page.locator(".dev-writer-toggle").click();
	await expect(page.locator(".dev-writer-done")).toBeVisible();
	await expect.poll(async () => Math.abs((await top()) - initial)).toBeLessThan(3);
	await paragraph.click({ position: { x: 8, y: 10 } });
	await page.keyboard.insertText("!");
	const edited = await top();
	await page.locator(".dev-writer-save").click();
	await expect(page.locator(".dev-writer-dock")).toHaveAttribute("data-state", "saved");
	await expect(page.locator(".ProseMirror:focus")).toContainText("100 carts");
	expect(Math.abs((await top()) - edited)).toBeLessThan(3);
	await page.locator(".dev-writer-done").click();
	await expect(page.locator(".dev-writer-toggle")).toBeVisible();
	await expect.poll(async () => Math.abs((await top()) - initial)).toBeLessThan(3);
});

test("the local editor rejects a stale save and a request from another origin", async ({
	request,
	baseURL,
}) => {
	const file = "src/content/post/building-enactor/index.mdx";
	const doc = await request.get("/__dev-editor/doc", { params: { file } });
	expect(doc.ok()).toBe(true);
	const data = { file, baseHash: "stale", patches: [] };
	const elsewhere = await request.post("/__dev-editor/save", {
		headers: { origin: "https://example.org" },
		data,
	});
	expect(elsewhere.status()).toBe(403);
	const stale = await request.post("/__dev-editor/save", {
		headers: { origin: new URL(baseURL!).origin },
		data,
	});
	expect(stale.status()).toBe(409);
});

test("typing during a save stays unsaved", async ({ page, request }) => {
	const file = "src/content/post/building-enactor/index.mdx";
	const doc = await (await request.get("/__dev-editor/doc", { params: { file } })).json();
	const pending = Promise.withResolvers<void>();
	const sent = Promise.withResolvers<void>();
	await page.route("**/__dev-editor/save", async (route) => {
		sent.resolve();
		await pending.promise;
		await route.fulfill({ json: { ...doc, hash: "saved" } });
	});
	await page.goto("/writing/posts/building-enactor?edit=1");
	const editor = page.locator(".dev-prose-run .ProseMirror").first();
	await editor.click();
	await page.keyboard.insertText("Before save");
	await page.locator(".dev-writer-save").click();
	await sent.promise;
	await page.keyboard.insertText("After save");
	await expect(page.locator(".dev-writer-save")).toBeDisabled();
	pending.resolve();
	await expect(page.locator(".dev-writer-dock")).toHaveAttribute("data-state", "dirty");
	await expect(page.locator(".dev-writer-save")).toBeEnabled();
	await expect(editor).toContainText("After save");
});
