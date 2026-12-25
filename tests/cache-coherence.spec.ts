import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
	await page.goto("/writing/posts/building-enactor");
	const tip = page.locator("details").filter({ has: page.locator("cache-coherence") });
	await expect(tip).toHaveJSProperty("open", false);
	await tip.locator("summary").press("Enter");
	await expect(tip.locator("cache-coherence")).toBeVisible();
});

test("Core 2 cannot use its old count after Core 1 writes", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	const demo = page.locator("cache-coherence");
	const write = demo.getByRole("button", { name: "Add 1 on Core 1" });
	const read = demo.getByRole("button", { name: "Read on Core 2" });
	const reset = demo.getByRole("button", { name: "Reset" });
	const counts = demo.locator(".layer strong");
	const pulse = demo.locator(".pulse");
	const pause = () =>
		pulse.evaluate((dot) => {
			const [flight] = dot.getAnimations();
			flight.pause();
			flight.currentTime = Number(flight.effect!.getTiming().duration) / 2;
		});

	await expect(read).toBeDisabled();
	await write.click();
	await pause();
	await expect(counts).toHaveText(["count = 0", "count = 0"]);
	await expect(read).toBeDisabled();
	await pulse.evaluate((dot) => dot.getAnimations()[0].finish());
	await expect(counts).toHaveText(["count = 1", "count = 0"]);
	await expect(demo.getByText("Invalid", { exact: true })).toBeVisible();

	await read.click();
	await pause();
	await expect(counts).toHaveText(["count = 1", "count = 0"]);
	await reset.click();
	await expect(counts).toHaveText(["count = 0", "count = 0"]);
	await expect(read).toBeDisabled();
	await expect(write).toBeEnabled();
	expect(await pulse.evaluate((dot) => dot.getAnimations().length)).toBe(0);
});

test("the cache diagram works with reduced motion and a keyboard", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 720 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	const demo = page.locator("cache-coherence");
	const write = demo.getByRole("button", { name: "Add 1 on Core 1" });
	const read = demo.getByRole("button", { name: "Read on Core 2" });
	const reset = demo.getByRole("button", { name: "Reset" });
	await write.press("Enter");
	await expect(read).toBeFocused();
	await read.press("Space");
	await expect(demo.locator(".layer strong")).toHaveText(["count = 1", "count = 1"]);
	await expect(reset).toBeFocused();
	expect(await demo.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
	await reset.press("Enter");
	await expect(write).toBeFocused();
});
