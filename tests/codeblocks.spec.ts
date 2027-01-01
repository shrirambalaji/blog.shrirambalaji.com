import { expect, test } from "@playwright/test";

for (const { width, colorScheme } of [
	{ width: 1280, colorScheme: "dark" },
	{ width: 360, colorScheme: "light" },
] as const) {
	test(`Enactor shows both cart constructors and their notes at ${width}px`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 800 });
		await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
		await page.goto("/writing/posts/building-enactor");

		const article = page.locator(".article-prose");
		const source = article.locator("figure").filter({ hasText: "enactor/src/system.rs" });
		await expect(source.getByText("If the inbox is empty, the task waits for a message.")).toBeVisible();

		const examples = article
			.locator("pre")
			.filter({ hasText: /let cart = system\.spawn(_with)?\(/ });
		await expect(examples).toHaveCount(2);
		await expect(examples.first()).toContainText("let alices_cart = Cart::new(cart_id)");
		await expect(examples.first()).toContainText("system.spawn(alices_cart)");
		const diagnostic = examples.first().locator(".scb-state-label");
		await expect(diagnostic).toContainText(
			"E0277: Rc<HashMap<String, u32>> cannot be sent between threads safely",
		);
		const type = diagnostic.locator("code");
		await expect(type).toHaveCSS("font-family", /JetBrains Mono/);
		for (const property of ["font-family", "font-size", "line-height"]) {
			const value = await diagnostic.evaluate((el, key) => getComputedStyle(el).getPropertyValue(key), property);
			await expect(type).toHaveCSS(property, value);
		}
		await expect(examples.last()).toContainText("system.spawn_with(cart_id, Cart::new)");
		await expect(examples.last().locator(".scb-state-label")).toHaveCount(0);
		for (const example of await examples.all()) {
			expect(await example.evaluate((pre) => pre.scrollWidth <= pre.clientWidth)).toBe(true);
		}
		const worker = article.locator("figure").filter({ hasText: ".thread(worker)" });
		await expect(worker).toBeVisible();
		await expect(worker).toContainText(".spawn_with(cart_id, Cart::new)");
		const lookup = worker.locator(".ec-line").filter({ hasText: "let worker = cx.control()" });
		await expect(lookup).toBeHidden();
		await worker.locator(".scb-hidden-marker").click();
		await expect(lookup).toBeVisible();
		await expect(article.getByRole("radiogroup", { name: "Start Task 1 on" })).toBeVisible();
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

		const signature = article.locator("figure").filter({ hasText: "pub fn spawn_with" });
		await expect(article.locator(".ferris-tip[open]")).toHaveCount(4);
		const summary = article.locator("summary").filter({ hasText: /Couldn.t I just pass a closure/ });
		await expect(signature).toBeVisible();
		await summary.click();
		await expect(signature).toBeHidden();
		await summary.click();
		await expect(signature).toBeVisible();
		const notes = signature.locator(".scb-footnotes li");
		await expect(notes).toHaveCount(2);
		await expect(notes.first()).toContainText("A is the actor");
		await expect(notes.last()).toContainText("D is the type of data we pass to make");

		await article.locator('a[href="#mention:cart-make"]').focus();
		await expect(activeLine).toContainText("make: fn(D) -> A");

		const revision = "https://github.com/microsoft/oxidizer/blob/d70bab21bd28abaa56536634ec7c6aa9f5ead1bc/crates/";
		await expect(article.locator("pre a.scb-link").filter({ hasText: "actix_rt::spawn" })).toHaveAttribute(
			"href",
			"https://docs.rs/actix-rt/2.16.1/src/actix_rt/lib.rs.html#213-219",
		);
		await expect(article.locator('a[href="https://crates.io/crates/enactor"]')).toHaveCount(2);
		const docs = "https://docs.rs/enactor/latest/enactor/";
		for (const [name, path] of [
			["requirement for messages", "trait.Message.html"],
			["ActorSystem", "struct.ActorSystem.html"],
			["Reply<u32>", "struct.Reply.html"],
			["stop", "struct.ActorRef.html#method.stop"],
		]) {
			await expect(article.locator(`a[href="${docs}${path}"]`)).toHaveText(name);
		}
		await expect(article.locator(`td a[href="${revision}enactor/src/actor/actor_ref.rs#L528-L532"]`)).toHaveText("drain");
		await expect(article.locator(`a[href="${revision}enactor_benches/benches/enactor_frameworks.rs"]`)).toHaveText("the same counter");
		await expect(article.locator(`a[href="${revision}benchmarking/src/lib.rs"]`)).toHaveText("timer");
		await expect(article.locator('a[href^="https://github.com/microsoft/oxidizer/blob/main/"][href*="#L"]')).toHaveCount(0);
		await expect(article.getByRole("link", { name: "reply channel", exact: true })).toHaveAttribute(
			"href",
			"#getting-a-carts-total",
		);
		await expect(article.locator("#getting-a-carts-total")).toHaveCount(1);
		const sources: [string, string[]][] = [
			["enactor/src/actor/mod.rs", ["Actor", "handle"]],
			["enactor/src/message.rs", ["Message"]],
			["enactor/src/actor/context.rs", ["Context"]],
			["enactor/src/inbox/inbox.rs", ["recv"]],
			["enactor/src/system.rs", ["ActorSystem", "new", "spawn", "spawn", "spawn_with", "builder"]],
			["enactor/src/actor/actor_ref.rs", ["ActorRef", "tell", "tell", "ask"]],
			["enactor/src/reply.rs", ["Reply", "send"]],
			["arty/src/task/context.rs", ["control"]],
			["arty/src/runtime/control.rs", ["workers"]],
			["enactor/src/spawn.rs", ["thread", "spawn_with", "spawn_with", "SpawnedActor"]],
			["thread_aware_core/src/thread_aware.rs", ["ThreadAware"]],
		];
		for (const [file, names] of sources) {
			const links = article.locator(`pre a.scb-link[href^="${revision}${file}#L"]`);
			await expect(links).toHaveText(names);
		}

		const method = signature.getByRole("link", { name: "spawn_with", exact: true });
		await method.focus();
		await expect(signature.locator(".scb-api-card")).toContainText("Calls make(data)");
	});
}
