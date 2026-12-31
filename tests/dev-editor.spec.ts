import { expect, test } from "@playwright/test";

test("the local editor shows the native mobile caret", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/drafts/building-enactor?edit=1");
	const editor = page.locator(".dev-prose-run .ProseMirror").first();
	await expect(editor).toBeVisible({ timeout: 15000 });
	await editor.focus();
	await expect(editor).toBeFocused();
	await expect(editor).not.toHaveCSS("caret-color", "rgba(0, 0, 0, 0)");
	await expect(page.locator(".dev-caret")).toBeHidden();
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
	await page.goto("/drafts/building-enactor?edit=1");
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
