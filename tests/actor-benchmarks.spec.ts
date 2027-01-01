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
	await expect(chart.getByLabel("1 update", { exact: true })).toHaveCount(0);
	await chart.getByLabel("Log", { exact: true }).check();
	await expect(results.first()).toHaveText(/ µs$/);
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

test("the benchmark controls keep their position and preserve a manual pause", async ({ page }) => {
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
	const position = () => ball.evaluate((el) => el.getBoundingClientRect().x);
	const start = await position();
	await expect.poll(async () => Math.abs(await position() - start)).toBeGreaterThan(2);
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

test("Balls shows the relative rates without movement when motion is off", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/writing/posts/building-enactor");
	const chart = page.locator("actor-benchmarks");
	await chart.getByLabel("Balls").check();
	await expect(chart.locator(".distance")).toBeVisible();
	await expect(chart.getByRole("button", { name: "Pause" })).toBeHidden();
	const balls = chart.locator(".lane i");
	await expect(balls).toHaveCount(4);
	expect(await balls.evaluateAll((items) => items.every((ball) => !ball.getAnimations().length))).toBe(true);
	const positions = await balls.evaluateAll((items) => items.map((ball) => ball.getBoundingClientRect().x));
	expect(new Set(positions).size).toBeGreaterThan(1);
});

for (const width of [390, 1440]) {
	test(`zoom keeps the selected flame graph frame in its row at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto("/writing/posts/building-enactor/");
		await page.evaluate(() => document.fonts.ready);
		const profiles = page.locator("actor-profiles");
		await expect(profiles).toBeVisible();
		const frame = profiles.getByRole("button", { name: /^enactor::Sender::try_send,/ }).first();
		await expect(frame).toBeVisible();
		const stage = profiles.locator(".stage-wrap");
		await stage.evaluate((el) => {
			el.scrollIntoView({ block: "center", behavior: "instant" });
			el.scrollTop = el.scrollHeight - el.clientHeight - 100;
		});
		const bounds = () => frame.evaluate((el) => {
			const { y, width } = el.getBoundingClientRect();
			return { y, width };
		});
		await frame.hover();
		const before = await bounds();
		await frame.click();
		await expect(profiles.getByRole("button", { name: "Reset" })).toBeEnabled();
		const after = await bounds();
		expect(after.width).toBeGreaterThan(before.width * 2);
		expect(after.y).toBeCloseTo(before.y, 0);
	});
}

test("flame graph colors follow the legend when the site overrides the phone theme", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
	await page.addInitScript(() => localStorage.setItem("theme", "light"));
	await page.goto("/writing/posts/building-enactor/");
	const profiles = page.locator("actor-profiles");
	const expand = page.getByRole("button", { name: "Show reading controls" });

	const matchesLegend = () =>
		profiles.evaluate((root) => {
			const colors = Array.from(
				root.querySelectorAll(".swatch i"),
				(el) => getComputedStyle(el).backgroundColor,
			);
			const frames = root.querySelectorAll<SVGGElement>(".frame");
			if (!frames.length || new Set(colors).size !== 6) return false;
			return Array.from(frames).every((frame) => {
				const fill = getComputedStyle(frame.querySelector("rect")!).fill;
				return fill === colors[Number(frame.dataset.group)];
			});
		});

	for (const kind of ["CPU", "Allocations"]) {
		await profiles.getByRole("radio", { name: kind, exact: true }).check();
		for (const theme of ["light", "dark"]) {
			await expect(page.locator("html")).toHaveCSS("color-scheme", theme);
			await expect.poll(matchesLegend, { message: kind + " " + theme }).toBe(true);
			if (await expand.isVisible()) await expand.click();
			await page.locator(".theme-toggle-btn").click();
		}
	}
});
