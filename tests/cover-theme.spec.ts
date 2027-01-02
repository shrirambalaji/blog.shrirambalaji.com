import { expect, test } from "@playwright/test";
import sharp from "sharp";

test("the cover stays opaque and the signature blends with it during a theme change", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
	await page.goto("/writing/posts/building-enactor");
	const cover = page.locator(".article-cover");
	await cover
		.locator("img")
		.evaluateAll((images) =>
			Promise.all(images.map((image) => (image as HTMLImageElement).decode())),
		);
	await page.evaluate(() => {
		document.addEventListener("theme-change", () => {
			const cover = document.querySelector(".article-cover")!;
			for (const fade of cover.getAnimations({ subtree: true })) {
				fade.pause();
				fade.currentTime = Number(fade.effect!.getTiming().duration) / 4;
			}
		});
	});

	for (const theme of ["dark", "light"]) {
		await page.locator(".theme-toggle-btn").click();
		await expect(page.locator("html")).toHaveCSS("color-scheme", theme);
		const frame = sharp(await cover.screenshot());
		const { width, height } = await frame.metadata();
		// Sample the blank space beside the signature and beyond the old label.
		const pixel = (x: number) =>
			frame
				.clone()
				.extract({
					left: Math.round(width * x),
					top: Math.round(height / 8),
					width: 1,
					height: 1,
				})
				.raw()
				.toBuffer();
		const background = await pixel(0.29);
		expect(background[0]).toBeGreaterThan(60);
		expect(background[0]).toBeLessThan(210);
		expect(await pixel(0.16)).toEqual(background);
		await cover.evaluate((el) => el.getAnimations({ subtree: true }).forEach((a) => a.finish()));
	}
});
