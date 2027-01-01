import { expect, test } from "@playwright/test";

test("the benchmark distinguishes batch time from updates per second", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 740 });
	await page.goto("/writing/posts/building-enactor/");
	const chart = page.locator("actor-benchmarks");
	const results = chart.locator(".series strong");
	await expect(results).toHaveCount(4);
	await expect(results.first()).toHaveText(/M\/s$/);
	const batchRate = Number.parseFloat(await results.first().innerText());
	await chart.getByLabel("Latency").check();
	await expect(chart.getByText("Time for 64 updates (µs)")).toBeVisible();
	const batchTime = Number.parseFloat(await results.first().innerText());
	expect(batchRate * batchTime).toBeCloseTo(64, 0);
	await chart.getByLabel("1 update", { exact: true }).check();
	await chart.getByLabel("Log", { exact: true }).check();
	await expect(results.first()).toHaveText(/ ns$/);
	const slider = chart.getByRole("slider");
	await slider.press("End");
	await expect(slider).toHaveAttribute("aria-valuetext", /Run 5, sample 30/);
	await slider.press("Home");
	await expect(slider).toHaveAttribute("aria-valuetext", /Run 1, sample 1/);
	await slider.blur();
	const medians = await results.allTextContents();
	await chart.getByLabel("Balls").check();
	await expect(results).toHaveText(medians);
	await expect(chart.locator(".lane")).toHaveCount(4);
	await expect(slider).toBeHidden();
	expect(await chart.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("the benchmark controls stay below both views and preserve a manual pause", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/writing/posts/building-enactor");
	const chart = page.locator("actor-benchmarks");
	await chart.scrollIntoViewIfNeeded();
	await page.evaluate(() => document.fonts.ready);
	const controlsTop = () => chart.evaluate((el) =>
		el.querySelector(".controls")!.getBoundingClientRect().top - el.getBoundingClientRect().top,
	);
	const top = await controlsTop();
	await chart.getByLabel("Balls").check();
	expect(await controlsTop()).toBeCloseTo(top, 0);
	const ball = chart.locator(".lane i").first();
	await expect(ball).toHaveCSS("animation-play-state", "running");
	const away = () => page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
	await away();
	await expect(ball).toHaveCSS("animation-play-state", "paused");
	await chart.scrollIntoViewIfNeeded();
	await expect(ball).toHaveCSS("animation-play-state", "running");
	await chart.getByRole("button", { name: "Pause" }).click();
	await away();
	await chart.scrollIntoViewIfNeeded();
	await expect(chart).not.toHaveAttribute("data-offscreen", "");
	await expect(ball).toHaveCSS("animation-play-state", "paused");
});
