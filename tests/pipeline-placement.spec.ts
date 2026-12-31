import { expect, test } from "@playwright/test";

test("only the first event in each pair wakes the sleeping worker", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.addInitScript(() => localStorage.setItem("anim-speed", "2"));
	await page.goto("/writing/posts/building-enactor");
	const diagram = page.locator("pipeline-placement-viz");
	const events = diagram.locator(".event-count");
	const wakes = diagram.locator(".wake-count");
	const state = diagram.locator(".thread-2-badge");
	await diagram.scrollIntoViewIfNeeded();
	await expect(state).toHaveText("Sleeping");
	// Wait on animation frames so a short interval between events cannot fall between polls.
	const waitForCount = (count: number) =>
		page.waitForFunction(
			(n) => document.querySelector("pipeline-placement-viz .event-count")?.textContent === String(n),
			count,
			{ polling: "raf", timeout: 5000 },
		);
	await waitForCount(1);
	await expect(state).toHaveText("Awake");
	await expect(wakes).toHaveText("1");
	await waitForCount(2);
	await expect(wakes).toHaveText("1");
	await expect(state).toHaveText("Sleeping");
	await waitForCount(3);
	await expect(wakes).toHaveText("2");

	await diagram.getByRole("button", { name: "Pause" }).click();
	await diagram.getByLabel("Same thread").check();
	await expect(events).toHaveText("0");
	await diagram.getByRole("button", { name: "Play" }).click();
	await expect(events).toHaveText("2");
	await expect(wakes).toHaveText("0");
});

test("the static diagram compares one pair on a narrow screen", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 720 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/writing/posts/building-enactor");
	const diagram = page.locator("pipeline-placement-viz");
	await expect(diagram.locator(".pause-btn")).toBeHidden();
	await expect(diagram.locator(".event-count")).toHaveText("2");
	await expect(diagram.locator(".wake-count")).toHaveText("1");
	await diagram.getByLabel("Same thread").press("Space");
	await expect(diagram.locator(".event-count")).toHaveText("2");
	await expect(diagram.locator(".wake-count")).toHaveText("0");
	expect(await diagram.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});
