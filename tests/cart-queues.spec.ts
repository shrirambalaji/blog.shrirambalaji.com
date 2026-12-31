import { expect, test } from "@playwright/test";

test("Alice's two messages wake one cart task", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/writing/posts/building-enactor/");
	const demo = page.locator("cart-queues");
	const task = demo.locator(".task");
	const state = demo.locator(".state");
	const add = demo.getByRole("button", { name: "Add" });
	const remove = demo.getByRole("button", { name: "Remove" });
	const run = demo.getByRole("button", { name: "Run cart" });
	await expect(remove).toBeDisabled();
	await add.click();
	await expect(task).toHaveCSS("opacity", "1");
	await remove.click();
	await expect(demo.locator(".slots .add")).toHaveCSS("opacity", "1");
	await expect(demo.locator(".slots .remove")).toHaveCSS("opacity", "1");
	await expect(task).toHaveCount(1);
	await expect(demo.locator(".other")).toHaveCSS("opacity", "1");
	await expect(state).toHaveText("Empty");
	await run.click();
	await expect(state).toHaveText("Dune × 1");
	await expect(state).toHaveText("Empty");
	await expect(demo.locator("figcaption")).toContainText("handled Add, then Remove");
	await demo.getByRole("button", { name: "Reset" }).click();
	await expect(add).toBeEnabled();
	await expect(remove).toBeDisabled();
});

test("the cart queues support keyboard use and reduced motion", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 740 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/writing/posts/building-enactor/");
	const demo = page.locator("cart-queues");
	const add = demo.getByRole("button", { name: "Add" });
	await add.press("Enter");
	await expect(demo.getByRole("button", { name: "Remove" })).toBeFocused();
	await page.keyboard.press("Space");
	await expect(demo.getByRole("button", { name: "Run cart" })).toBeFocused();
	expect(await demo.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
	await page.keyboard.press("Enter");
	await expect(demo.locator("figcaption")).toContainText("handled Add, then Remove");
	await expect(demo.getByRole("button", { name: "Reset" })).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(add).toBeFocused();
});
