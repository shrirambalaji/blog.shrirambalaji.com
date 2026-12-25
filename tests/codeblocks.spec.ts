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
		const worker = article.locator("figure").filter({ hasText: "let worker = cx.control()" });
		await worker.getByRole("button", { name: "Annotation 1" }).press("Enter");
		await expect(
			worker.getByText("The last worker in the list can be the current worker.").first(),
		).toBeVisible();
		await page.keyboard.press("Escape");
		for (const snippet of [worker, article.locator("figure").filter({ hasText: "cart.tell(" })]) {
			expect(
				await snippet.locator("pre").evaluate((pre) => pre.scrollWidth <= pre.clientWidth),
			).toBe(true);
		}
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
			width,
		);
	});

	test(`Enactor connects the prose and notes to the Rust code at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 800 });
		await page.emulateMedia({ colorScheme });
		await page.goto("/writing/posts/building-enactor");
		const article = page.locator(".article-prose");
		await expect(article).not.toContainText(/\[!(mention|link|annotate)\b/);

		const activeLine = article.locator(".scb-mention-on").first();
		for (const [mention, code] of [
			["message-add", "Add(Book, u32)"],
			["message-remove", "Remove(Book, u32)"],
			["send-add", "cart.tell(Message::Add"],
			["send-remove", "cart.tell(Message::Remove"],
			["cart-worker", ".thread(worker)"],
		]) {
			await article.locator(`a[href="#mention:${mention}"]`).focus();
			await expect(activeLine).toContainText(code);
		}

		await article.getByRole("link", { name: "adds a copy of Dune" }).hover();
		await expect(activeLine).toContainText("Message::Add");
		await article.getByRole("link", { name: "removes it", exact: true }).click();
		await expect(activeLine).toContainText("Message::Remove");

		const signature = article.locator(".scb-side");
		const notes = signature.getByRole("listitem");
		await expect(notes).toHaveCount(2);
		await notes.last().press("Enter");
		await expect(signature.locator("pre .scb-annotation-pin")).toContainText("D: ThreadAware");
		// Read both positions in the same frame while the page scrolls to the selected line.
		const { codeBox, noteBox } = await signature.evaluate((block) => ({
			codeBox: block.querySelector("pre")!.getBoundingClientRect().toJSON(),
			noteBox: block.querySelector("li")!.getBoundingClientRect().toJSON(),
		}));
		if (width >= 600) expect(noteBox.left).toBeGreaterThanOrEqual(codeBox.right);
		else expect(noteBox.top).toBeGreaterThanOrEqual(codeBox.bottom);

		await article.locator('a[href="#mention:cart-make"]').focus();
		await expect(activeLine).toContainText("make: fn(D) -> A");
		await expect(article.locator('pre a.scb-link[href^="https://docs.rs/"]')).toHaveText([
			"spawn",
			"spawn_with",
			"spawn_with",
			"ThreadAware",
		]);
		const sources: [string, string[]][] = [
			["enactor/src/actor/mod.rs", ["Actor", "handle"]],
			["enactor/src/actor/context.rs", ["Context"]],
			["enactor/src/inbox/inbox.rs", ["recv"]],
			["enactor/src/system.rs", ["new", "spawn", "builder"]],
			["enactor/src/actor/actor_ref.rs", ["tell", "tell"]],
			["arty/src/task/context.rs", ["control"]],
			["arty/src/runtime/control.rs", ["workers"]],
			["enactor/src/spawn.rs", ["thread", "spawn_with"]],
		];
		for (const [file, names] of sources) {
			const links = article.locator(`pre a.scb-link[href*="/crates/${file}#L"]`);
			await expect(links).toHaveText(names);
		}
		const system = article.locator("pre").filter({ hasText: "let cart = system.spawn_with(" });
		await expect(system.getByRole("link", { name: "spawn_with" })).toHaveAttribute(
			"href",
			/struct\.ActorSystem\.html#method\.spawn_with$/,
		);
		const method = signature.getByRole("link", { name: "spawn_with" });
		await expect(method).toHaveAttribute("href", /struct\.ActorBuilder\.html#method\.spawn_with$/);
		await method.focus();
		await expect(signature.locator(".scb-api-card")).toContainText("Runs the constructor");
	});
}
