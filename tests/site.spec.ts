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

test("talk essay pairs slides with a single-column transcript", async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem("theme", "dark"));
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/writing/posts/unstoppable-events");

	await expect(
		page.getByRole("heading", {
			level: 1,
			name: "Building Reliable Event-Driven Systems in Rust",
		}),
	).toBeVisible();
	await expect(page.locator(".article-meta")).toContainText("14 min read");
	await expect(page.locator("article")).toContainText(
		"Those passages are labelled Beyond the talk, making it clear where the recording ends and the essay continues.",
	);
	const beyondTheTalkLabels = page.locator(".editorial-aside__label");
	await expect(beyondTheTalkLabels).toHaveCount(4);
	await expect(beyondTheTalkLabels).toHaveText([
		"Beyond the talk",
		"Beyond the talk",
		"Beyond the talk",
		"Beyond the talk",
	]);
	await expect(page.locator('aside[aria-label^="Beyond the talk:"]')).toHaveCount(4);

	const chapters = page.locator("[data-talk-sequence]");
	await expect(chapters).toHaveCount(3);
	await expect(page.locator("[data-talk-entry]")).toHaveCount(41);
	await expect(page.locator("[data-talk-entry] [data-talk-slide-image]")).toHaveCount(41);
	await expect(page.locator('[data-talk-entry][data-slide-number="1"]')).toHaveCount(0);
	await expect(page.locator('[data-talk-entry][data-slide-number="2"]')).toHaveCount(0);
	await expect(page.locator(".talk-scrolly__stage")).toHaveCount(0);

	const firstChapter = chapters.first();
	await expect(firstChapter.locator("[data-talk-entry]")).toHaveCount(5);

	const firstEntry = firstChapter.locator('[data-talk-entry][data-slide-number="3"]');
	const firstSlide = firstEntry.locator(".talk-sequence__figure");
	const firstTranscript = firstEntry.locator(".talk-sequence__transcript");
	await expect(firstSlide).toBeVisible();
	await expect(firstTranscript).toBeVisible();
	await expect(firstTranscript).toContainText("From the talk");
	await expect(firstTranscript).toContainText("The many meanings of event-driven");
	await expect(firstSlide.getByText("Slide 03 of 45")).toBeVisible();
	await expect(firstSlide.getByRole("link", { name: "Watch slide 3 from 01:18" })).toHaveAttribute(
		"href",
		"https://www.youtube.com/watch?v=CtjfotvkJGo&t=78s",
	);

	const slideBounds = await firstSlide.boundingBox();
	const transcriptBounds = await firstTranscript.boundingBox();
	expect(slideBounds).toBeTruthy();
	expect(transcriptBounds).toBeTruthy();
	expect(Math.abs(slideBounds!.width - transcriptBounds!.width)).toBeLessThan(1);
	expect(transcriptBounds!.y).toBeGreaterThan(slideBounds!.y + slideBounds!.height);

	const coverImage = page.locator(".article-cover .article-cover__image");
	const firstSlideImage = firstEntry.locator("[data-talk-slide-image]");
	const codeSlideImage = page.locator(
		'[data-talk-entry][data-slide-number="10"] [data-talk-slide-image]',
	);
	const coverSource = await coverImage.getAttribute("src");
	const slideSource = await firstSlideImage.getAttribute("src");
	expect(coverSource).toBeTruthy();
	expect(slideSource).toBeTruthy();
	expect(coverSource).toContain("slide-01.png");

	const coverFilter = await coverImage.evaluate((image) => getComputedStyle(image).filter);
	const slideFilter = await firstSlideImage.evaluate((image) => getComputedStyle(image).filter);
	expect(coverFilter).toBe("none");
	expect(slideFilter).toBe("none");
	await expect(firstSlideImage).toHaveAttribute("srcset", /712w/);
	await expect(firstSlideImage).toHaveAttribute("srcset", /1424w/);
	await expect(coverImage).toHaveClass(/article-cover__image--invert/);

	await expect(codeSlideImage).toHaveCSS("filter", "none");

	const firstSlideFrame = firstEntry.locator(".talk-sequence__slide-frame");
	await expect(firstSlideFrame).toHaveCSS("border-top-width", "1px");
	await expect(firstSlideFrame).toHaveCSS("border-top-color", "rgb(165, 180, 252)");
	await expect(firstSlideFrame).toHaveCSS("padding-top", "16px");
	await expect(firstSlideFrame).toHaveCSS("padding-bottom", "16px");
	await expect(firstSlideFrame).toHaveCSS("background-color", "rgb(24, 24, 34)");
	await expect(firstSlideImage).toHaveCSS("box-shadow", "none");
	const darkSlidePaddingColor = await page
		.locator("html")
		.evaluate((html) =>
			getComputedStyle(html).getPropertyValue("--slide-bg-padding-color-dark").trim(),
		);
	expect(darkSlidePaddingColor).toBe("#181822");

	await page.evaluate(() => {
		document.dispatchEvent(new CustomEvent("theme-change", { detail: { theme: "light" } }));
	});
	await expect(page.locator("html")).not.toHaveClass(/dark/);
	await expect(coverImage).toHaveCSS("filter", "invert(1) hue-rotate(180deg)");
	await expect(firstSlideImage).toHaveCSS("filter", "none");
	await expect(firstSlideFrame).toHaveCSS("border-top-color", "rgb(61, 61, 87)");
	await expect(firstSlideFrame).toHaveCSS("background-color", "rgb(252, 252, 250)");
	await expect(coverImage).toHaveAttribute("src", coverSource!);
	await expect(firstSlideImage).toHaveAttribute("src", slideSource!);

	await page.setViewportSize({ width: 1074, height: 736 });
	const reviewedHeading = page.locator(
		'[data-talk-entry][data-slide-number="6"] .talk-sequence__transcript h3',
	);
	const reviewedHeadingMetrics = await reviewedHeading.evaluate((heading) => {
		const styles = getComputedStyle(heading);
		return {
			height: heading.getBoundingClientRect().height,
			fontSize: Number.parseFloat(styles.fontSize),
			lineHeight: Number.parseFloat(styles.lineHeight),
		};
	});
	expect(reviewedHeadingMetrics.height).toBeLessThanOrEqual(reviewedHeadingMetrics.lineHeight + 1);
	expect(reviewedHeadingMetrics.lineHeight).toBeGreaterThan(reviewedHeadingMetrics.fontSize * 1.25);
});

test("talk essay keeps the same slide-first reading order on mobile", async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem("theme", "dark"));
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/writing/posts/unstoppable-events");

	const coverImage = page.locator(".article-cover .article-cover__image");
	await expect(coverImage).toBeVisible();
	await expect(coverImage).toHaveCSS("filter", "none");
	const coverBounds = await coverImage.boundingBox();
	expect(coverBounds).toBeTruthy();
	expect(coverBounds!.width).toBeLessThanOrEqual(390);
	expect(Math.abs(coverBounds!.width / coverBounds!.height - 16 / 9)).toBeLessThan(0.02);

	const firstChapter = page.locator("[data-talk-sequence]").first();
	const firstEntry = firstChapter.locator('[data-talk-entry][data-slide-number="3"]');
	const firstSlide = firstEntry.locator(".talk-sequence__figure");
	const firstSlideFrame = firstEntry.locator(".talk-sequence__slide-frame");
	const firstTranscript = firstEntry.locator(".talk-sequence__transcript");
	await expect(firstSlide).toBeVisible();
	await expect(firstSlideFrame).toHaveCSS("padding-top", "10px");
	await expect(firstSlideFrame).toHaveCSS("padding-bottom", "10px");
	await expect(firstTranscript).toBeVisible();

	const slideBounds = await firstSlide.boundingBox();
	const transcriptBounds = await firstTranscript.boundingBox();
	expect(slideBounds).toBeTruthy();
	expect(transcriptBounds).toBeTruthy();
	expect(transcriptBounds!.y).toBeGreaterThan(slideBounds!.y + slideBounds!.height);
	expect(Math.abs(slideBounds!.width - transcriptBounds!.width)).toBeLessThan(1);

	const horizontalOverflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(horizontalOverflow).toBe(0);
});

test("the cart processes messages in arrival order", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/writing/posts/building-enactor");

	const demo = page.locator("actor-inbox");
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
	await expect(requested).toHaveText("4");
	await expect(subtotal).toHaveText("$48");
	await expect(cart).toHaveText("3 copies");
	await expect(slots).toHaveText(["−1", "+1", "", ""]);
	await expect(handler).toHaveText("Add");
	await expect(playback).toHaveAccessibleName("Play");

	await playback.click();
	await expect(cart).toHaveText("4 copies");
	await expect(handler).toHaveText("Remove");
	await expect(cart).toHaveText("3 copies");
	await expect(handler).toHaveText("Add");
	await expect(cart).toHaveText("4 copies");
	await expect(playback).toBeDisabled();

	await reset.click();
	await expect(slots).toHaveText(["", "", "", ""]);
	await expect(cart).toHaveText("0 copies");
	await expect(requested).toHaveText("0");
	await expect(subtotal).toHaveText("$0");
	await expect(remove).toBeDisabled();
	await add.click();
	await expect(requested).toHaveText("1");
	await expect(subtotal).toHaveText("$12");
	await expect(handler).toHaveText("Add");
	await playback.click();
	await expect(playback).toHaveAccessibleName("Play");
	await remove.click();
	await expect(remove).toBeDisabled();
	await expect(requested).toHaveText("0");
	await expect(subtotal).toHaveText("$0");
	await expect(slots).toHaveText(["−1", "", "", ""]);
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
	await expect(slots).toHaveText(["+1", "+1", "−1", "−1"]);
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

test("only the dot moves between the cart's inbox, handler and state", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/writing/posts/building-enactor");
	const demo = page.locator("actor-inbox");
	await demo.getByRole("button", { name: "Reset" }).click();

	const positions = () =>
		demo.evaluate((figure) => {
			const origin = figure.getBoundingClientRect();
			return Array.from(figure.querySelectorAll("li, .current, .state"), (item) => {
				const { x, y, width, height } = item.getBoundingClientRect();
				return [x - origin.x, y - origin.y, width, height];
			});
		});
	const before = await positions();
	await expect(demo.locator(".arrow")).toHaveCount(2);
	await demo.getByRole("button", { name: "Add 1" }).click();
	for (const arrow of await demo.locator(".arrow").all()) {
		const dot = arrow.locator(".dot");
		await expect
			.poll(() =>
				dot.evaluate((el) => {
					const [flight] = el.getAnimations();
					flight?.pause();
					return Boolean(flight);
				}),
			)
			.toBe(true);
		await dot.evaluate(async (el) => {
			const [flight] = el.getAnimations();
			await flight.ready;
			const { delay, duration } = flight.effect!.getTiming();
			flight.currentTime = delay + Number(duration) / 2;
		});
		const line = (await arrow.boundingBox())!;
		const marker = (await dot.boundingBox())!;
		expect(Math.abs(marker.x + marker.width / 2 - line.x - line.width / 2)).toBeLessThan(1);
		expect(Math.abs(marker.y + marker.height / 2 - line.y - line.height / 2)).toBeLessThan(1);
		expect(await positions()).toEqual(before);
		await expect(demo.locator(".state")).toHaveText("0 copies");
		await dot.evaluate((el) => el.getAnimations()[0].play());
	}
	await expect(demo.locator(".state")).toHaveText("1 copy");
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
	const inbox = await demo.getByRole("list").boundingBox();
	const state = await demo.locator(".state").boundingBox();
	expect(inbox!.x + inbox!.width).toBeLessThan(state!.x);
	expect(Math.abs(inbox!.y - state!.y)).toBeLessThan(1);
	expect(await demo.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
	await add.press("Enter");
	await expect(demo.locator("output")).toHaveText("1");
	await expect(demo.locator(".current .name")).toHaveText("Add");
	expect(await demo.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
	await expect(demo.locator(".state")).toHaveText("1 copy");
	await add.press("Enter");
	await expect(demo.locator(".state")).toHaveText("2 copies");
	await remove.press("Space");
	await expect(demo.locator(".state")).toHaveText("1 copy");
	await remove.press("Space");
	await expect(demo.locator(".state")).toHaveText("0 copies");
	await expect(remove).toBeDisabled();
	await expect(add).toBeFocused();
	await demo.getByRole("button", { name: "Reset" }).press("Enter");
	await expect(add).toBeFocused();
});
