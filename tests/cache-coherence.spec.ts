import { expect, test } from "@playwright/test";

test("only Core 2 waits for the line before changing the count", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/writing/posts/building-enactor");
	const figure = page.getByRole("figure", { name: "Where does Remove run?" });
	const labels = figure.locator(".core-label");
	await expect(labels).toHaveText(["Core 1", "Core 1", "Core 1", "Core 2"]);
	await expect(figure.locator(".operation strong")).toHaveText(["Add", "Remove", "Add", "Remove"]);
	const counts = figure.locator(".count");
	const settled = ["count = 1", "count = 0", "count = 1", "count = 0"];
	await expect(counts).toHaveText(settled);
	await expect(counts.first()).toHaveCSS("font-family", /jetbrains|mono/i);
	const transfer = figure.getByRole("button");
	await transfer.click();
	const packet = figure.locator(".packet");
	const centers = await packet.evaluate((el) => {
		const [flight] = el.parentElement!.getAnimations();
		flight.pause();
		return [0.1, 0.5, 0.9].map((fraction) => {
			flight.currentTime = Number(flight.effect!.getTiming().duration) * fraction;
			const box = el.getBoundingClientRect();
			return box.left + box.width / 2;
		});
	});
	expect(centers[0]).toBeLessThan(centers[1]);
	expect(centers[1]).toBeLessThan(centers[2]);
	await expect(counts).toHaveText([...settled.slice(0, 3), "Waiting"]);
	await packet.evaluate((el) => el.parentElement!.getAnimations()[0].finish());
	await expect(counts.last()).toHaveText("count = 1");
	await expect(counts).toHaveText(settled);
	await expect(transfer).toHaveAccessibleName("Replay");
	await transfer.click();
	await expect(transfer).toHaveAccessibleName("Pause");
	await transfer.click();
	await expect(transfer).toHaveAccessibleName("Play");
	await expect(counts.last()).toHaveText("Waiting");
	expect(await figure.locator(".transfer").evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(1);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect(counts).toHaveText(settled);
});

test("the cache comparison fits on a narrow phone and works without motion", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 720 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/writing/posts/building-enactor");
	const tip = page.locator("summary").filter({ hasText: "Why stay on the same core?" });
	const figure = page.getByRole("figure", { name: "Where does Remove run?" });
	await tip.press("Enter");
	await expect(figure).toBeHidden();
	await tip.press("Enter");
	await expect(figure).toBeVisible();
	await page.evaluate(() => document.fonts.ready);
	expect(await figure.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
	for (const row of await figure.locator(".sequence").all()) {
		const [start, label, end] = await row.locator(".operation, .route .label").evaluateAll((items) =>
			items.map((item) => item.getBoundingClientRect().toJSON()),
		);
		expect(label.left).toBeGreaterThan(start.right);
		expect(label.right).toBeLessThan(end.left);
		expect(label.top).toBeGreaterThanOrEqual(start.top);
	}
	const transfer = figure.getByRole("button");
	await transfer.press("Enter");
	expect(await figure.locator(".transfer").evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
	await expect(figure.getByRole("status")).toContainText("set the count to 0");
	await expect(transfer).toBeFocused();
});
