import { expect, test } from "@playwright/test";

for (const { width, colorScheme } of [
	{ width: 1280, colorScheme: "dark" },
	{ width: 360, colorScheme: "light" },
] as const) {
	test(`Enactor shows both cart examples and opens code annotations at ${width}px`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 800 });
		await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
		await page.goto("/writing/posts/building-enactor");

		const article = page.locator(".article-prose");
		const source = article.locator("figure").filter({ hasText: "enactor/src/system.rs" });
		await expect(source.locator("pre")).not.toContainText("[!annotate]");
		const note = source.getByRole("button", { name: "Annotation 1" });
		await note.focus();
		await note.press("Enter");
		const explanation = source
			.getByText("If the inbox is empty, the task waits for a message.")
			.first();
		await expect(explanation).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(explanation).toBeHidden();

		const examples = article
			.locator("pre")
			.filter({ hasText: /let cart = system\.spawn(_with)?\(/ });
		await expect(examples).toHaveCount(2);
		await expect(examples.locator("mark:visible")).toHaveText([
			"Cart::default()",
			"|()| Cart::default()",
		]);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
			width,
		);
	});
}
