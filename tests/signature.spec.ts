import { expect, test } from "@playwright/test";

for (const [width, theme, color] of [
	[390, "light", "rgb(98, 80, 149)"],
	[1280, "dark", "rgb(188, 176, 233)"],
] as const) {
	test(`the sb signature and reading controls appear on the Enactor post at ${width}px`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 850 });
		await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
		await page.goto("/writing/posts/building-enactor");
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
	test(`mobile reading controls collapse on scroll and reopen at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 730 });
		await page.emulateMedia({ reducedMotion: width === 320 ? "reduce" : "no-preference" });
		await page.goto("/writing/posts/building-enactor");
		await page.evaluate(() => document.fonts.ready);
		const tags = page.locator(".article-tags");
		await expect(tags.locator("a").last()).toHaveAttribute("href", "/writing/tags/systems-programming");
		const tagRows = () =>
			tags.evaluate((el) => new Set(Array.from(el.children, (tag) => tag.getBoundingClientRect().top)).size);
		expect(await tagRows()).toBe(1);
		await expect(page.locator(".article-title")).toHaveCSS("font-size", "22px");
		await expect(page.locator(".article-prose h2").first()).toHaveCSS("font-size", "20px");
		await expect(page.locator(".article-prose h3").first()).toHaveCSS("font-size", "18px");
		await expect(page.locator(".article-prose > p").first()).toHaveCSS("font-size", "16px");
		const controls = page.getByRole("region", { name: "Reading controls" });
		const header = page.getByRole("banner");
		const speed = controls.getByRole("button", { name: /Animation speed/ });
		await expect(speed).toBeVisible();
		const initial = await speed.boundingBox();
		expect(initial!.height).toBeGreaterThanOrEqual(44);
		expect(initial!.width).toBeGreaterThanOrEqual(44);
		const pill = await controls.locator(".reader-pill").boundingBox();
		expect(pill!.x + pill!.width).toBe(width - 16);
		expect(initial!.y).toBeGreaterThan(650);
		const expand = controls.getByRole("button", { name: "Show reading controls" });
		const diagram = page.locator(".core-layout");
		await diagram.scrollIntoViewIfNeeded();
		await expect(expand).toBeVisible();
		await expect(speed).toBeHidden();
		await expect(controls.locator(".to-top-button")).toBeHidden();
		const circle = await expand.boundingBox();
		expect(circle!.width).toBe(44);
		expect(circle!.height).toBe(44);
		expect(circle!.x + circle!.width).toBe(width - 16);
		expect((await header.boundingBox())!.height).toBeLessThanOrEqual(60);
		await page.evaluate(() => window.scrollBy({ top: -5, behavior: "instant" }));
		await expect(expand).toBeVisible();
		await page.evaluate(() => window.scrollBy({ top: -70, behavior: "instant" }));
		await expect(expand).toBeVisible();
		await page.evaluate(() => window.scrollBy({ top: -200, behavior: "instant" }));
		await expect(speed).toBeVisible();
		await page.evaluate(() => window.scrollBy({ top: 120, behavior: "instant" }));
		await expect(speed).toBeHidden();
		const position = await page.evaluate(() => window.scrollY);
		await expand.click();
		await expect(speed).toBeVisible();
		expect(await page.evaluate(() => window.scrollY)).toBe(position);
		const prose = page.locator(".article-prose > p").first();
		const tip = page.locator(".ferris-tip:has(.core-layout) > p").first();
		expect((await tip.boundingBox())!.width).toBe((await prose.boundingBox())!.width);
		expect((await diagram.locator(".chip").boundingBox())!.width).toBeGreaterThan(width * 0.85);
		await speed.click();
		const speeds = controls.getByRole("radiogroup");
		await expect(speeds).toBeInViewport({ ratio: 1 });
		const menu = await speeds.boundingBox();
		expect(menu!.y + menu!.height).toBeLessThan(initial!.y);
		expect(menu!.x + menu!.width).toBeCloseTo(width - 16, 0);
		await speeds.getByRole("radio", { name: "0.5x" }).click();
		await expect(controls.locator(".speed-toggle")).toHaveText("0.5x");
		await expect(speeds).toBeHidden();
		await controls.locator(".font-toggle").click();
		await expect.poll(tagRows).toBe(1);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
	});
}

test("the compact control supports keyboard input and resets on desktop", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 730 });
	await page.goto("/writing/posts");
	const tools = page.getByRole("region", { name: "Reading controls" });
	const expand = tools.getByRole("button", { name: "Show reading controls" });
	await page.evaluate(() => window.scrollTo({ top: 500, behavior: "instant" }));
	await expect(expand).toBeVisible();
	await expand.press("Enter");
	await expect(tools.locator(".font-toggle")).toBeFocused();
	await page.evaluate(() => window.scrollBy({ top: 80, behavior: "instant" }));
	await expect(expand).toBeHidden();
	await page.evaluate(() => {
		(document.activeElement as HTMLElement).blur();
		window.scrollBy({ top: 140, behavior: "instant" });
	});
	await expect(expand).toBeVisible();
	await page.setViewportSize({ width: 1280, height: 730 });
	await expect(expand).toBeHidden();
	await expect(tools.locator(".font-toggle")).toBeVisible();
	await expect(tools.locator(".to-top-button")).toBeVisible();
});
