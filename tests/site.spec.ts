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
		"https://www.shrirambalaji.com/writing/posts/resolving-rust-symbols/",
	);

	const writingFeedResponse = await request.get("/writing/rss.xml");
	expect(writingFeedResponse.ok()).toBe(true);
	expect(await writingFeedResponse.text()).toContain(
		"https://www.shrirambalaji.com/writing/posts/resolving-rust-symbols/",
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

	const firstPost = page.getByRole("region", { name: "Blog post list" }).getByRole("link").first();
	await firstPost.click();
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
	await expect(page.locator(".callout").first()).toHaveCSS("border-left-width", "2px");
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
	const actor = demo.getByRole("group", { name: "Alice’s cart actor" });
	const slots = actor.getByRole("listitem");
	const cart = actor.locator(".state");
	const add = demo.getByRole("button", { name: "Add 1" });
	const remove = demo.getByRole("button", { name: "Remove 1" });
	const reset = demo.getByRole("button", { name: "Reset" });

	const snippet = await page
		.locator(".expressive-code pre")
		.filter({ hasText: "enum Message" })
		.boundingBox();
	expect(snippet).toBeTruthy();
	for (const element of [page.locator(".article-prose > p").first(), demo, page.locator(".article-cover")]) {
		const bounds = await element.boundingBox();
		expect(bounds?.x).toBe(snippet!.x);
		expect(bounds?.width).toBe(snippet!.width);
	}
	await expect(slots).toHaveText(["", "", "", ""]);
	await expect(cart).toHaveText("Empty");
	await expect(remove).toBeDisabled();
	await demo.scrollIntoViewIfNeeded();
	await add.click();
	await expect(remove).toBeEnabled();
	await remove.click();
	await expect(remove).toBeDisabled();
	await expect(slots).toHaveText(['+Add("Dune", 1)', '−Remove("Dune", 1)', "", ""]);
	const dot = actor.locator(".transfer");
	await dot.evaluate((element) => {
		const [flight] = element.getAnimations();
		flight.pause();
		const { delay = 0, duration } = flight.effect!.getTiming();
		flight.currentTime = delay + Number(duration) * 0.75;
	});
	const arrow = (await actor.locator(".arrow").boundingBox())!;
	const marker = (await dot.boundingBox())!;
	expect(marker.x + marker.width / 2).toBeGreaterThan(arrow.x);
	expect(marker.x + marker.width / 2).toBeLessThan(arrow.x + arrow.width);
	expect(Math.abs(marker.y + marker.height / 2 - arrow.y - arrow.height / 2)).toBeLessThan(1);
	await expect(cart).toHaveText("Empty");
	await dot.evaluate((element) => element.getAnimations()[0].play());
	await expect(cart).toHaveText("Dune 1 copy");
	expect(await cart.innerText()).toBe("Dune\n1 copy");
	await expect(slots).toHaveText(['−Remove("Dune", 1)', "", "", ""]);
	await expect(cart).toHaveText("Empty");
	await expect(slots).toHaveText(["", "", "", ""]);

	await add.click();
	await add.click();
	await remove.click();
	await remove.click();
	await expect(add).toBeDisabled();
	await expect(remove).toBeDisabled();
	await reset.click();
	await expect(cart).toHaveText("Empty");
	await expect(slots).toHaveText(["", "", "", ""]);
	await expect(remove).toBeDisabled();
	await add.click();
	await expect(cart).toHaveText("Dune 1 copy");
	await expect(slots).toHaveText(["", "", "", ""]);
});

test("the cart accepts keyboard input with reduced motion", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 720 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/writing/posts/building-enactor");
	const demo = page.locator("actor-inbox");
	const add = demo.getByRole("button", { name: "Add 1" });
	const remove = demo.getByRole("button", { name: "Remove 1" });
	await expect(add).toBeEnabled();
	const inbox = await demo.getByRole("list").boundingBox();
	const state = await demo.locator(".state").boundingBox();
	expect(inbox!.x + inbox!.width).toBeLessThan(state!.x);
	expect(Math.abs(inbox!.y - state!.y)).toBeLessThan(1);
	expect(await demo.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
	await add.press("Enter");
	await expect(demo.locator(".state")).toHaveText("Dune 1 copy");
	await add.press("Enter");
	await expect(demo.locator(".state")).toHaveText("Dune 2 copies");
	await remove.press("Space");
	await expect(demo.locator(".state")).toHaveText("Dune 1 copy");
	await remove.press("Space");
	await expect(demo.locator(".state")).toHaveText("Empty");
	await expect(remove).toBeDisabled();
	await expect(add).toBeFocused();
	await demo.getByRole("button", { name: "Reset" }).press("Enter");
	await expect(add).toBeFocused();
});
