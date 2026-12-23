import { expect, test } from "@playwright/test";

const post = "/writing/posts/building-enactor";

for (const width of [320, 1280]) {
	test(`tasks stay with the worker they were given at ${width}px`, async ({ page }, info) => {
		await page.setViewportSize({ width, height: 900 });
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto(post);
		const demo = page.locator("task-queue");
		const columns = demo.locator(".column");

		await demo.scrollIntoViewIfNeeded();
		await demo.getByRole("button", { name: "Spawn 6 tasks" }).click();
		// The pool fills the queues in turn: 1 to 4, then back to Worker 1.
		await expect(columns.locator(".dot")).toHaveText(["5", "1", "6", "2", "3", "4"]);
		await expect(demo.locator('[data-state="running"]')).toHaveCount(4);
		// Hold every running task, so the test decides which one finishes.
		const rings = demo.locator(".run-progress circle");
		await rings.evaluateAll((all) => all.forEach((ring) => ring.getAnimations()[0].pause()));
		const finish = (worker: number) =>
			rings.nth(worker - 1).evaluate((ring) => ring.getAnimations()[0].finish());
		expect(await demo.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

		// Worker 4 finishes first. It does not take Task 5 from Worker 1.
		await finish(4);
		await expect(demo.locator("figcaption")).toHaveText(
			"Worker 4 is free, but Task 5 stays in Worker 1’s queue.",
		);
		await expect(columns.nth(0).locator(".line .dot")).toHaveText("5");
		await expect(columns.nth(3).locator(".dot")).toHaveCount(0);
		await info.attach("free", { body: await demo.screenshot(), contentType: "image/png" });

		await finish(1);
		await expect(columns.nth(0).locator(".slot .dot")).toHaveText("5");
		await finish(2);
		await finish(3);
		await expect(demo.getByText("All 6 tasks finished")).toBeVisible({ timeout: 10_000 });
		await expect(demo.locator(".dot")).toHaveCount(0);
	});
}

test("reset stops tasks and starts again at Worker 1", async ({ page }) => {
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await page.goto(post);
	const demo = page.locator("task-queue");
	const six = demo.getByRole("button", { name: "Spawn 6 tasks" });
	await six.click();
	await six.click();
	await expect(six).toBeDisabled();
	await demo.getByRole("button", { name: "Reset" }).click();
	await expect(demo.locator(".dot")).toHaveCount(0);
	await demo.getByRole("button", { name: "Spawn 1 task" }).click();
	await page.waitForTimeout(1500);
	await expect(demo.locator(".column").first().locator(".slot .dot")).toHaveText("1");
	await expect(demo.locator(".dot")).toHaveCount(1);
	expect(errors).toEqual([]);
});

test("the thread pool works with reduced motion and a keyboard", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(post);
	const demo = page.locator("task-queue");
	const spawn = demo.getByRole("button", { name: "Spawn 1 task" });
	await spawn.press("Enter");
	const dot = demo.locator('.slot [data-state="running"]');
	await expect(dot).toHaveCount(1);
	expect(
		await dot.evaluate((el) => el.getAnimations().some((a) => !(a instanceof CSSTransition))),
	).toBe(false);
	await demo.getByRole("button", { name: "Reset" }).press("Enter");
	await expect(spawn).toBeFocused();
});
