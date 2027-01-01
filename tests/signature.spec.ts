import { expect, test } from "@playwright/test";

for (const [width, theme, color] of [
	[390, "light", "rgb(98, 80, 149)"],
	[1280, "dark", "rgb(188, 176, 233)"],
] as const) {
	test(`the sb signature and reading controls appear on the draft at ${width}px`, async ({
		page,
	}) => {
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
		expect(await mark.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
		await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute(
			"href",
			/icon\.svg\?v=sb/,
		);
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

test("turning animation off skips the signature on load and hover", async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem("anim-speed", "0"));
	await page.goto("/writing/posts");
	const mark = page.locator(".site-title-link svg.signature");
	await expect(mark.locator("path").first()).toHaveCSS("animation-name", "none");
	await mark.hover();
	expect(await mark.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
});

for (const width of [320, 390]) {
	test(`mobile reading controls stay above the article at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 730 });
		await page.goto("/writing/posts/building-enactor");
		await page.evaluate(() => document.fonts.ready);
		const controls = page.getByRole("region", { name: "Reading controls" });
		const header = page.getByRole("banner");
		const speed = controls.getByRole("button", { name: /Animation speed/ });
		await expect(speed).toBeVisible();
		const initial = await speed.boundingBox();
		expect(initial!.height).toBeGreaterThanOrEqual(44);
		expect(initial!.width).toBeGreaterThanOrEqual(44);
		const pill = await controls.locator(".reader-pill").boundingBox();
		expect(pill!.x + pill!.width / 2).toBeCloseTo(width / 2, 0);
		const diagram = page.locator(".core-layout");
		await diagram.scrollIntoViewIfNeeded();
		await expect(controls.locator(".to-top-button")).toBeHidden();
		expect((await speed.boundingBox())!.x).toBeCloseTo(initial!.x, 0);
		const bar = await header.boundingBox();
		const tools = await controls.boundingBox();
		expect(tools!.y + tools!.height).toBeLessThanOrEqual(bar!.y + bar!.height);
		expect(bar!.height).toBeLessThanOrEqual(60);
		const prose = page.locator(".article-prose > p").first();
		const tip = page.locator(".ferris-tip:has(.core-layout) > p").first();
		expect((await tip.boundingBox())!.width).toBe((await prose.boundingBox())!.width);
		expect((await diagram.locator(".chip").boundingBox())!.width).toBeGreaterThan(width * 0.85);
		await speed.click();
		const speeds = controls.getByRole("radiogroup");
		await expect(speeds).toBeInViewport({ ratio: 1 });
		await speeds.getByRole("radio", { name: "0.5x" }).click();
		await expect(controls.locator(".speed-toggle")).toHaveText("0.5x");
		await expect(speeds).toBeHidden();
		await controls.locator(".font-toggle").click();
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
	});
}
