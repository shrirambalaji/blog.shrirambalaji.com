import { expect, test } from "@playwright/test";

for (const width of [320, 390]) {
	test(`diagram labels have room at ${width}px with larger text`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await page.goto("/writing/posts/building-enactor");
		await page.evaluate(async () => {
			document.documentElement.style.fontSize = "125%";
			await document.fonts.ready;
		});

		const tree = page.locator(".future-tree");
		await expect(tree).toBeVisible();
		const nodes = await tree.locator(".node").evaluateAll((nodes) =>
			nodes.map((node) => {
				const box = node.querySelector(".box")!.getBoundingClientRect();
				const label = node.querySelector("text")!.getBoundingClientRect();
				return { height: box.height, x: box.width - label.width, y: box.height - label.height };
			}),
		);
		expect(nodes.length).toBe(7);
		for (const node of nodes) {
			expect(node.height).toBeCloseTo(nodes[0].height);
			expect(node.x).toBeGreaterThan(10);
			expect(node.y).toBeGreaterThan(10);
		}

		const labels = page.locator(".core-layout .plate, .locality .data, .coherence .count");
		await expect(labels).toHaveCount(11);
		for (const label of await labels.all()) {
			const space = await label.evaluate((el) => {
				const outer = el.parentElement!.getBoundingClientRect();
				const range = document.createRange();
				range.selectNodeContents(el);
				const inner = range.getBoundingClientRect();
				return Math.min(
					inner.left - outer.left,
					outer.right - inner.right,
					inner.top - outer.top,
					outer.bottom - inner.bottom,
				);
			});
			expect(space, (await label.textContent()) ?? "").toBeGreaterThan(4);
		}
		const author = await page.getByText("Frank Herbert", { exact: true }).first().boundingBox();
		const stepper = await page.locator("actor-inbox .stepper").boundingBox();
		expect(
			author!.x + author!.width <= stepper!.x || author!.y + author!.height <= stepper!.y,
		).toBe(true);
	});
}
