import { expect, test } from "@playwright/test";

for (const [width, theme, color] of [
	[390, "light", "rgb(98, 80, 149)"],
	[1280, "dark", "rgb(188, 176, 233)"],
] as const) {
	test(`the sb signature and reading controls appear on the draft at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 850 });
		await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
		await page.goto("/drafts/building-enactor");
		const home = page.getByRole("banner").getByRole("link", { name: "Shriram Balaji" });
		await expect(home).toHaveAttribute("href", "https://www.shrirambalaji.com/");
		const mark = home.locator("svg.signature");
		await expect(mark).toBeVisible();
		await expect(mark).toHaveCSS("width", width === 390 ? "24px" : "29px");
		await expect(mark.locator("path")).toHaveCount(2);
		await expect(mark.locator("path").first()).toHaveCSS("stroke", color);
		expect(await mark.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
		await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute("href", /icon\.svg\?v=sb/);
		await expect(page.getByRole("region", { name: "Reading controls" })).toHaveCount(1);
	});
}

test("the signature stays in the header after navigation", async ({ page }) => {
	await page.goto("/writing/posts");
	const paths = page.locator(".site-title-link svg.signature path");
	await expect(paths).toHaveCount(2);
	await expect(paths.first()).toHaveCSS("animation-duration", "0.72s");
	await expect(paths.last()).toHaveCSS("animation-duration", "0.98s");
	await page.locator('a[href="/writing/posts/resolving-rust-symbols"]').first().click();
	await expect(page.locator("article")).toBeVisible();
	await expect(page.locator(".site-title-link svg.signature")).toBeVisible();
	await expect(paths.first()).toHaveCSS("animation-name", "none");
	await expect(page.getByRole("region", { name: "Reading controls" })).toHaveCount(1);
});

test("the local editor shows the native mobile caret", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/drafts/building-enactor?edit=1");
	const editor = page.locator(".dev-prose-run .ProseMirror").first();
	await expect(editor).toBeVisible({timeout: 15000});
	await editor.focus();
	await expect(editor).toBeFocused();
	await expect(editor).not.toHaveCSS("caret-color", "rgba(0, 0, 0, 0)");
	await expect(page.locator(".dev-caret")).toBeHidden();
});
