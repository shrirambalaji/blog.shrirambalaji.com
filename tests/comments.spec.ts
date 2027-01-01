import { expect, test } from "@playwright/test";

test("comments use the current theme even when Giscus starts listening after load", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
	// The frame can finish loading before Giscus registers its message handler.
	await page.route("https://giscus.app/widget?*", (route) =>
		route.fulfill({
			contentType: "text/html",
			body: `<textarea></textarea><script>
			const params = new URLSearchParams(location.search);
			const origin = new URL(params.get("origin")).origin;
			document.body.dataset.theme = params.get("theme");
			window.addEventListener("start-giscus", () => {
				window.addEventListener("message", ({ data }) => {
					const theme = data.giscus?.setConfig?.theme;
					if (theme) document.body.dataset.theme = theme;
				});
				parent.postMessage({ giscus: { resizeHeight: 200 } }, origin);
			});
		</script>`,
		}),
	);
	await page.goto("/writing/posts/building-enactor");
	const widget = page.locator("giscus-widget");
	const frame = widget.locator("iframe");
	const body = frame.contentFrame().locator("body");
	const toggle = page.locator(".theme-toggle-btn");
	const light = await widget.getAttribute("data-light");
	const dark = await widget.getAttribute("data-dark");

	await expect(frame).toBeAttached();
	await toggle.click();
	await expect(widget).toHaveAttribute("theme", light!);
	await widget.scrollIntoViewIfNeeded();
	await expect(frame).not.toHaveClass(/loading/);
	await body.evaluate(() => window.dispatchEvent(new Event("start-giscus")));
	await expect(body).toHaveAttribute("data-theme", light!);

	const draft = body.locator("textarea");
	await draft.fill("Unsent comment");
	const expand = page.getByRole("button", { name: "Show reading controls" });
	if (await expand.isVisible()) await expand.click();
	await toggle.click();
	await expect(body).toHaveAttribute("data-theme", dark!);
	await toggle.click();
	await expect(body).toHaveAttribute("data-theme", light!);
	await expect(draft).toHaveValue("Unsent comment");
});
