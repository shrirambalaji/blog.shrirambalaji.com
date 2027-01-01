import { expect, test, type Locator } from "@playwright/test";

const post = "/writing/posts/building-enactor";
const run = (worker: Locator, action: "pause" | "finish") =>
	worker.locator(".progress").evaluate((ring, action) => ring.getAnimations()[0][action](), action);

for (const width of [320, 1280]) {
	test(`a free worker does not take another worker's task at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto(post);
		const demo = page.locator("task-queue");
		const spawn = demo.getByRole("button", { name: "Spawn a task" });
		const first = demo.locator(".worker").nth(0);
		const second = demo.locator(".worker").nth(1);
		const caption = demo.locator("figcaption");

		await spawn.click();
		await run(first, "pause");
		await spawn.click();
		await run(second, "pause");
		await spawn.click();
		await expect(first.locator(".task")).toHaveText(["1", "3"]);
		await expect(second.locator(".task")).toHaveText(["2"]);
		await expect(caption).toHaveText("Task 3 waits its turn on Worker 1.");

		await run(second, "finish");
		await expect(caption).toHaveText("Worker 2 is free, but Task 3 stays on Worker 1.");
		await expect(second.locator(".task")).toHaveCount(0);
		await expect(first.locator('[data-state="waiting"]')).toHaveText("3");
		expect(await demo.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

		await run(first, "finish");
		await expect(first.locator('[data-state="running"]')).toHaveText("3");
		await run(first, "finish");
		await expect(caption).toHaveText("Every task finished on the worker where it started.");
	});
}

test("reset clears running tasks and starts again at Worker 1", async ({ page }) => {
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await page.goto(post);
	const demo = page.locator("task-queue");
	const spawn = demo.getByRole("button", { name: "Spawn a task" });
	for (let i = 0; i < 3; i++) await spawn.click();
	await demo.getByRole("button", { name: "Reset" }).click();
	await expect(demo.locator(".task")).toHaveCount(0);
	await spawn.click();
	await expect(demo.locator(".worker").first().locator(".task")).toHaveText("1");
	expect(errors).toEqual([]);
});

test("the thread pool works with reduced motion and a keyboard", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(post);
	const demo = page.locator("task-queue");
	const spawn = demo.getByRole("button", { name: "Spawn a task" });
	await spawn.click();
	const task = demo.locator('[data-state="running"]');
	expect(await task.evaluate((el) => getComputedStyle(el).transitionProperty)).not.toContain(
		"transform",
	);
	await demo.getByRole("button", { name: "Reset" }).press("Enter");
	await expect(spawn).toBeFocused();
	await spawn.press("Enter");
	await expect(task).toHaveText("1");
	await spawn.press("Enter");
	await spawn.press("Enter");
	await expect(demo.locator("figcaption")).toHaveText("Worker 2 is free, but Task 3 stays on Worker 1.");
	await expect(demo.locator(".task")).toHaveText(["1", "3"]);
});
