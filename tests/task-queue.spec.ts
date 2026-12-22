import { expect, test } from "@playwright/test";

const post = "/writing/posts/building-enactor";

for (const width of [320, 1280]) {
	test(`extra tasks wait until a worker is free at ${width}px`, async ({ page }, info) => {
		await page.setViewportSize({ width, height: 900 });
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto(post);
		const demo = page.locator("task-queue");
		const waiting = demo.locator(".waiting .dot");
		const running = demo.locator(".worker .dot");
		const done = demo.locator(".done .dot");
		const shot = async (name: string) =>
			info.attach(name, { body: await demo.screenshot(), contentType: "image/png" });

		await demo.scrollIntoViewIfNeeded();
		await demo.getByRole("button", { name: "Add 6 tasks" }).click();
		await expect(waiting).toHaveCount(2);
		await expect(running).toHaveCount(4);
		await expect(demo.getByText("2 tasks wait in the queue")).toBeVisible();
		await page.waitForTimeout(450);
		await shot("travel");
		await expect(demo.locator('[data-state="running"]')).toHaveCount(4);
		await shot("busy");
		expect(await demo.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

		await expect(done).toHaveCount(6, { timeout: 15_000 });
		await expect(running).toHaveCount(0);
		await expect(demo.getByText("The pool ran 6 tasks")).toBeVisible();
		await page.waitForTimeout(800);
		await shot("done");
	});
}

test("reset stops tasks that are still running", async ({ page }) => {
	await page.goto(post);
	const demo = page.locator("task-queue");
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await demo.getByRole("button", { name: "Add 6 tasks" }).click();
	await demo.getByRole("button", { name: "Add 6 tasks" }).click();
	await expect(demo.getByRole("button", { name: "Add 1 task" })).toBeDisabled();
	await demo.getByRole("button", { name: "Reset" }).click();
	await expect(demo.locator(".dot")).toHaveCount(0);
	await demo.getByRole("button", { name: "Add 1 task" }).click();
	await page.waitForTimeout(1500);
	await expect(demo.locator(".worker .dot")).toHaveCount(1);
	await expect(demo.locator(".done .dot")).toHaveCount(1, { timeout: 5_000 });
	expect(errors).toEqual([]);
});

test("the thread pool works with reduced motion and a keyboard", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(post);
	const demo = page.locator("task-queue");
	const add = demo.getByRole("button", { name: "Add 1 task" });
	await add.press("Enter");
	await expect(demo.locator('.worker [data-state="running"]')).toHaveCount(1);
	expect(
		await demo
			.locator(".dot")
			.evaluate((dot) => dot.getAnimations().some((a) => !(a instanceof CSSTransition))),
	).toBe(false);
	await demo.getByRole("button", { name: "Reset" }).press("Enter");
	await expect(add).toBeFocused();
});
