import { expect, test } from "@playwright/test";

test("writing metadata, feed, and sitemap use the public same-origin URLs", async ({
	page,
	request,
}) => {
	await page.goto("/writing/posts");

	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		"href",
		"https://www.shrirambalaji.com/writing/posts",
	);
	await expect(page.locator('link[rel="alternate"][type="application/rss+xml"]')).toHaveAttribute(
		"href",
		"/writing/rss.xml",
	);
	await expect(page.locator('link[rel="sitemap"]')).toHaveAttribute("href", "/writing/sitemap.xml");

	const sitemapResponse = await request.get("/writing/sitemap.xml");
	expect(sitemapResponse.ok()).toBe(true);
	expect(await sitemapResponse.text()).toContain(
		"<loc>https://www.shrirambalaji.com/writing/posts/resolving-rust-symbols</loc>",
	);

	const feedResponse = await request.get("/rss.xml");
	expect(feedResponse.ok()).toBe(true);
	expect(await feedResponse.text()).toContain(
		"<link>https://www.shrirambalaji.com/writing/posts/resolving-rust-symbols</link>",
	);

	const writingFeedResponse = await request.get("/writing/rss.xml");
	expect(writingFeedResponse.ok()).toBe(true);
	expect(await writingFeedResponse.text()).toContain(
		"<link>https://www.shrirambalaji.com/writing/posts/resolving-rust-symbols</link>",
	);
});

test("legacy writing URLs redirect to the canonical writing hierarchy", async ({ page }) => {
	await page.goto("/posts/oss/rust/learnings-from-contributing-to-the-rust-project");
	await expect(page).toHaveURL(
		/\/writing\/posts\/oss\/rust\/learnings-from-contributing-to-the-rust-project$/,
	);
	await expect(
		page.getByRole("heading", {
			level: 1,
			name: "Learnings from Contributing to the Rust Project",
		}),
	).toBeVisible();

	await page.goto("/tags/rust");
	await expect(page).toHaveURL(/\/writing\/tags\/rust$/);

	await page.goto("/series/advent-of-code-2020");
	await expect(page).toHaveURL(/\/writing\/series\/advent-of-code-2020$/);
});

test("blog presents writing as part of the main site", async ({ page }) => {
	await page.goto("/writing/posts");

	const primaryNav = page.getByRole("navigation", { name: "Primary" });
	await expect(
		page.getByRole("banner").getByRole("link", { name: "Shriram Balaji" }),
	).toHaveAttribute("href", "https://www.shrirambalaji.com/");
	await expect(primaryNav.getByRole("link", { name: "Writing" })).toHaveAttribute(
		"aria-current",
		"page",
	);
	await expect(primaryNav.getByRole("link", { name: "Projects" })).toHaveAttribute(
		"href",
		"https://www.shrirambalaji.com/#projects",
	);
	await expect(page.getByRole("region", { name: "Blog post list" })).toBeVisible();

	const publishedPost = page.locator('a[href="/writing/posts/resolving-rust-symbols"]').first();
	await publishedPost.click();
	await expect(page.locator("article[data-pagefind-body]")).toBeVisible();
	await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("blog shares the main site's dark palette and compact type", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "dark" });
	await page.goto("/writing/posts");

	await expect(page.locator("body")).toHaveCSS("background-color", "rgb(17, 17, 24)");
	await expect(page.locator("body")).toHaveCSS("color", "rgb(224, 224, 235)");
	await expect(
		page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Writing" }),
	).toHaveCSS("font-size", "14px");
	await expect(page.locator("header.site-intro-fade")).toHaveCSS("animation-duration", "0.56s");
	await expect(page.locator("main.page-content > :not(.to-top-button)").first()).toHaveCSS(
		"animation-name",
		"fade-up-in",
	);
});

test("mobile navigation opens, identifies Writing, and closes with Escape", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/writing/posts");

	await page.getByRole("button", { name: "Open navigation" }).click();
	const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
	await expect(mobileNav).toBeVisible();
	await expect(mobileNav.getByRole("link", { name: "Writing" })).toHaveAttribute(
		"aria-current",
		"page",
	);
	await page.keyboard.press("Escape");
	await expect(mobileNav).toBeHidden();
});

test("article content uses the shared editorial system", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "dark" });
	await page.goto("/writing/posts/resolving-rust-symbols");

	const article = page.locator("article[data-pagefind-body]");
	await expect(
		article.getByRole("heading", { level: 1, name: "Resolving Rust Symbols" }),
	).toBeVisible();
	await expect(article.locator(".article-cover")).toHaveCSS("border-width", "1px");
	await expect(article.locator(".article-tags")).toContainText("rust");
	await expect(article.locator(".article-prose p").first()).toHaveCSS("font-size", "15px");
	await expect(article.locator(".article-prose p").first()).toHaveCSS("line-height", "27px");
	await expect(article.locator(".article-prose p").first()).toHaveCSS("margin-bottom", "12px");
	await expect(article.locator(".article-prose h2").first()).toHaveCSS("font-size", "20px");
	await expect(article.locator(".article-prose h2").first()).toHaveCSS("margin-top", "32px");
	await expect(page.getByRole("heading", { level: 2, name: "On this page" })).toBeVisible();

	await page.goto("/writing/posts/linkerland/devlogs/001-writing-a-linker-map-parser");
	for (const selector of [".callout-commend", ".callout-note"]) {
		const callout = page.locator(selector).first();
		await expect(callout).toHaveCSS("border-left-width", "1px");
		await expect(callout).toHaveCSS("border-radius", "12px");
		await expect(callout.locator(".callout-title")).toHaveCSS("font-size", "14px");
		await expect(callout.locator(".callout-hint svg")).toHaveCSS("margin-right", "7px");
	}
	await expect(page.locator(".expressive-code").first()).toBeVisible();
	await expect(
		page.locator(".article-prose details summary").filter({ hasText: "Reasons for choosing" }),
	).toHaveCSS("list-style-type", "none");

	await page.goto("/writing/posts/oss/rust/learnings-from-contributing-to-the-rust-project");
	await expect(
		page.getByRole("heading", {
			level: 1,
			name: "Learnings from Contributing to the Rust Project",
		}),
	).toHaveCSS("font-size", "22px");
	await expect(
		page.getByRole("heading", {
			level: 1,
			name: "Learnings from Contributing to the Rust Project",
		}),
	).toHaveCSS("line-height", "29.04px");
	await expect(
		page.getByRole("heading", {
			level: 1,
			name: "Learnings from Contributing to the Rust Project",
		}),
	).toHaveCSS("width", "712px");
	await expect(page.locator(".article-cover")).toHaveCSS("width", "712px");
	await expect(page.locator(".article-cover__image")).toHaveCSS("width", "710px");
	await expect(page.locator(".expressive-code pre code").first()).toHaveCSS("font-size", "13px");
	await expect(page.locator(".themed-image-frame").first()).toHaveCSS("width", "712px");
	await expect(page.locator(".themed-image").first()).toHaveCSS("width", "512px");
	await expect(page.locator('a[href*="bootstrapping"] .external-link-icon')).toHaveCSS(
		"margin-left",
		"4px",
	);

	await page.goto("/writing/posts/rust-aoc/2020/day-05");
	const seriesNav = page.getByRole("navigation", { name: "Advent of Code 2020 series navigation" });
	await expect(seriesNav).toBeVisible();
	await expect(seriesNav.getByRole("link", { name: "Previous", exact: false })).toBeVisible();
	await expect(seriesNav.getByRole("link", { name: "Next", exact: false })).toBeVisible();
});

test("the cart processes messages in arrival order", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/writing/posts/building-enactor");

	const demo = page.locator("actor-inbox");
	const cover = demo.locator(".dune-book img");
	await expect(cover).toBeVisible();
	await cover.evaluate((img: HTMLImageElement) => img.decode());
	const actor = demo.getByRole("group", { name: "Alice’s cart actor" });
	const slots = actor.getByRole("listitem");
	const cart = actor.locator(".state");
	const handler = actor.locator(".current .name");
	const requested = demo.locator("output");
	const subtotal = demo.locator(".subtotal");
	const add = demo.getByRole("button", { name: "Add 1" });
	const remove = demo.getByRole("button", { name: "Remove 1" });
	const reset = demo.getByRole("button", { name: "Reset" });

	const snippet = await page
		.locator(".expressive-code pre")
		.filter({ hasText: "enum Message" })
		.first()
		.boundingBox();
	expect(snippet).toBeTruthy();
	for (const element of [
		page.locator(".article-prose > p").first(),
		demo,
		page.locator(".article-cover"),
	]) {
		const bounds = await element.boundingBox();
		expect(bounds?.x).toBe(snippet!.x);
		expect(bounds?.width).toBe(snippet!.width);
	}
	const playback = demo.locator(".playback");
	await expect(requested).toHaveText("0");
	await expect(subtotal).toHaveText("$0.00");
	await expect(cart).toHaveText("0 copies");
	await expect(slots).toHaveText(["Remove", "", "", ""]);
	await expect(handler).toHaveText("Add");
	await expect(playback).toHaveAccessibleName("Play");

	await playback.click();
	await expect(cart).toHaveText("1 copy");
	await expect(handler).toHaveText("Remove");
	await expect(cart).toHaveText("0 copies");
	await expect(handler).toHaveText("Idle");
	await expect(playback).toHaveAccessibleName("Replay");

	await add.click();
	await expect(requested).toHaveText("1");
	await expect(subtotal).toHaveText("$12.00");
	await expect(handler).toHaveText("Add");
	await playback.click();
	await expect(playback).toHaveAccessibleName("Play");
	await remove.click();
	await expect(remove).toBeDisabled();
	await expect(requested).toHaveText("0");
	await expect(subtotal).toHaveText("$0.00");
	await expect(slots).toHaveText(["Remove", "", "", ""]);
	await expect(handler).toHaveText("Add");
	await expect(cart).toHaveText("0 copies");
	await playback.click();
	await expect(cart).toHaveText("1 copy");
	await expect(handler).toHaveText("Remove");
	await expect(slots).toHaveText(["", "", "", ""]);
	await expect(cart).toHaveText("0 copies");
	await expect(handler).toHaveText("Idle");

	await add.click();
	await expect(handler).toHaveText("Add");
	await playback.click();
	await add.click();
	await add.click();
	await remove.click();
	await remove.click();
	await expect(slots).toHaveText(["Add", "Add", "Remove", "Remove"]);
	expect((await slots.first().boundingBox())!.x).toBeGreaterThan((await slots.last().boundingBox())!.x);
	await expect(add).toBeDisabled();
	await expect(remove).toBeDisabled();
	await reset.click();
	await expect(requested).toHaveText("0");
	await expect(handler).toHaveText("Idle");
	await expect(cart).toHaveText("0 copies");
	await expect(slots).toHaveText(["", "", "", ""]);
	await expect(remove).toBeDisabled();
	await add.click();
	await expect(cart).toHaveText("1 copy");
	await expect(slots).toHaveText(["", "", "", ""]);
});

test("the cart pauses incoming messages and delivers them in order", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.setViewportSize({ width: 360, height: 800 });
	await page.goto("/writing/posts/building-enactor");
	const demo = page.locator("actor-inbox");
	const playback = demo.locator(".playback");
	const packets = demo.locator(".wire-packet");
	const slots = demo.getByRole("listitem");
	await demo.getByRole("button", { name: "Reset" }).click();
	await demo.getByRole("button", { name: "Add 1" }).click();
	await playback.click();
	await expect(packets).toHaveText(["+"]);
	await packets.first().evaluate(async (el) => {
		const [flight] = el.getAnimations();
		await flight.ready;
		if (flight.playState !== "paused") throw new Error("The incoming message did not pause");
		flight.currentTime = Number(flight.effect!.getTiming().duration) / 2;
	});
	await expect(slots).toHaveText(["", "", "", ""]);
	await expect(demo.locator(".name")).toHaveText("Idle");
	await demo.getByRole("button", { name: "Remove 1" }).click();
	await expect(packets).toHaveText(["+", "−"]);
	await expect(demo.locator("output")).toHaveText("0");
	const arrival = await demo.evaluate(async (cart) => {
		const [flight] = cart.querySelector(".wire-packet")!.getAnimations();
		const delivered = new Promise<void>((resolve) => {
			flight.addEventListener("finish", () => resolve(), { once: true });
		});
		cart.querySelector<HTMLButtonElement>(".playback")!.click();
		await delivered;
		return [cart.querySelector("li")!.textContent, cart.querySelector(".name")!.textContent];
	});
	expect(arrival).toEqual(["Add", "Idle"]);
	await expect(demo.locator(".name")).toHaveText("Add");
	await expect(slots.first()).toHaveText("Remove");
	await playback.click();
	const waiting = await demo.locator(".chip").elementHandle();
	await playback.click();
	expect(await waiting!.evaluate((el) => el.isConnected)).toBe(true);
	await expect(demo.locator(".state")).toHaveText("1 copy");
	await expect(demo.locator(".name")).toHaveText("Remove");
	await expect(demo.locator(".state")).toHaveText("0 copies");
});

test("the cart follows the dashed path on a phone", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/writing/posts/building-enactor");
	const cart = page.locator("actor-inbox");
	await cart.getByRole("button", { name: "Reset" }).click();
	await cart.getByRole("button", { name: "Add 1" }).click();
	const slots = cart.getByRole("listitem");
	const first = (await slots.first().boundingBox())!;
	const last = (await slots.last().boundingBox())!;
	const exit = (await cart.locator(".connector--receive .connector-line").boundingBox())!;
	const entry = (await cart.locator(".wire-arrow").boundingBox())!;
	const rail = (await cart.locator(".inbox-rail").boundingBox())!;
	const gap = rail.y - (entry.y + entry.height);
	expect(gap).toBeGreaterThanOrEqual(4);
	expect(gap).toBeLessThanOrEqual(6);
	expect(first.x).toBeLessThan(last.x);
	expect(Math.abs(exit.x + exit.width / 2 - first.x - first.width / 2)).toBeLessThan(4);
	expect(Math.abs(entry.x + entry.width / 2 - last.x - last.width / 2)).toBeLessThan(1);
	const errors = await cart.locator(".wire-packet").evaluate((packet) => {
		const path = packet.parentElement!.querySelector<SVGPathElement>(".wire-track")!;
		const [flight] = packet.getAnimations();
		flight.pause();
		return [0.1, 0.5, 0.9].map((fraction) => {
			flight.currentTime = Number(flight.effect!.getTiming().duration) * fraction;
			const point = path.getPointAtLength(path.getTotalLength() * fraction);
			const target = point.matrixTransform(path.getScreenCTM()!);
			const box = packet.getBoundingClientRect();
			return Math.hypot(box.x + box.width / 2 - target.x, box.y + box.height / 2 - target.y);
		});
	});
	expect(Math.max(...errors)).toBeLessThan(1);
});

test("the cart moves operation symbols along the arrows", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/writing/posts/building-enactor");
	const demo = page.locator("actor-inbox");
	await demo.getByRole("button", { name: "Reset" }).click();

	const positions = () =>
		demo.evaluate((figure) => {
			const origin = figure.getBoundingClientRect();
			return Array.from(figure.querySelectorAll("li, .current"), (item) => {
				const { x, y, width, height } = item.getBoundingClientRect();
				return [x - origin.x, y - origin.y, width, height];
			});
		});
	const before = await positions();
	await expect(demo.locator(".connector")).toHaveCount(2);
	await demo.getByRole("button", { name: "Add 1" }).click();
	await expect(demo.locator(".wire-packet")).toHaveText("+");
	for (const connector of await demo.locator(".connector").all()) {
		const symbol = connector.locator(".connector-symbol");
		await expect
			.poll(
				() =>
					symbol.evaluate((el) => {
						const [flight] = el.getAnimations();
						flight?.pause();
						return Boolean(flight);
					}),
				{ intervals: [40] },
			)
			.toBe(true);
		await expect(symbol).toHaveText("+");
		await symbol.evaluate(async (el) => {
			const [flight] = el.getAnimations();
			await flight.ready;
			const { delay, duration } = flight.effect!.getTiming();
			flight.currentTime = Number(delay) + Number(duration) / 2;
		});
		const line = (await connector.locator(".connector-line").boundingBox())!;
		const marker = (await symbol.boundingBox())!;
		expect(Math.abs(marker.x + marker.width / 2 - line.x - line.width / 2)).toBeLessThan(6);
		expect(Math.abs(marker.y + marker.height / 2 - line.y - line.height / 2)).toBeLessThan(2);
		expect(await positions()).toEqual(before);
		await expect(demo.locator(".state")).toHaveText("0 copies");
		await symbol.evaluate((el) => el.getAnimations()[0].play());
	}
	await expect(demo.locator(".state")).toHaveText("1 copy");
	await demo.getByRole("button", { name: "Remove 1" }).click();
	await expect(demo.locator(".wire-packet").last()).toHaveText("−");
	await expect(demo.locator(".current-body")).toHaveText("Remove(Dune, 1)");
	await expect(demo.locator(".connector-symbol")).toHaveText(["−", "−"]);
});

test("the cart accepts keyboard input with reduced motion", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 720 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/writing/posts/building-enactor");
	const demo = page.locator("actor-inbox");
	const add = demo.getByRole("button", { name: "Add 1" });
	const remove = demo.getByRole("button", { name: "Remove 1" });
	await expect(add).toBeEnabled();
	await demo.getByRole("button", { name: "Reset" }).press("Enter");
	await expect(add).toBeFocused();
	expect(await demo.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
	await add.press("Enter");
	await expect(demo.locator("output")).toHaveText("1");
	await expect(demo.locator(".current .name")).toHaveText("Add");
	expect(await demo.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
	const step = demo.getByRole("button", { name: "Step" });
	await remove.press("Space");
	await expect(demo.locator(".inbox-rail li").first()).toHaveText("Remove");
	await expect(demo.locator(".state")).toHaveText("0 copies");
	await step.press("Enter");
	await expect(demo.locator(".state")).toHaveText("1 copy");
	await expect(demo.locator(".current .name")).toHaveText("Remove");
	await step.press("Enter");
	await expect(demo.locator(".state")).toHaveText("0 copies");
	await expect(demo.getByRole("button", { name: "Replay" })).toBeFocused();
	await expect(remove).toBeDisabled();
	await add.press("Enter");
	await demo.getByRole("button", { name: "Reset" }).press("Enter");
	await expect(add).toBeFocused();
});
