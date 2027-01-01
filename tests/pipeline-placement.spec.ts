import { expect, test, type Locator } from "@playwright/test";

const post = "/writing/posts/building-enactor";
const running = (diagram: Locator) =>
	diagram.evaluate((el) => el.getAnimations({ subtree: true }).filter(
		(animation) => animation.playState === "running" && !(animation instanceof CSSTransition),
	).length);

test("each send delivers one pair and only wakes a sleeping worker once", async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem("anim-speed", "2"));
	await page.goto(post);
	const diagram = page.locator("pipeline-placement-viz");
	const events = diagram.locator(".event-count");
	const wakes = diagram.locator(".wake-count");
	const state = diagram.locator(".thread-2-badge:visible");
	const send = diagram.getByRole("button", { name: "Play", exact: true });
	await diagram.scrollIntoViewIfNeeded();
	await expect(state).toHaveText("Sleeping");
	expect(await running(diagram)).toBe(0);
	await send.click();
	await expect(events).toHaveText("1");
	await expect(state).toHaveText("Awake");
	await expect(wakes).toHaveText("1");
	await expect(diagram.getByRole("button", { name: "Replay" })).toBeVisible();
	await expect(events).toHaveText("2");
	await expect(wakes).toHaveText("1");
	await expect(state).toHaveText("Sleeping");
	expect(await running(diagram)).toBe(0);
	await diagram.getByLabel("Same thread").check();
	await expect(events).toHaveText("0");
	await send.click();
	await expect(diagram.getByRole("button", { name: "Replay" })).toBeVisible();
	await expect(events).toHaveText("2");
	await expect(wakes).toHaveText("0");
});

test("scrolling pauses a run and preserves a manual pause", async ({ page }) => {
	await page.goto(post);
	const diagram = page.locator("pipeline-placement-viz");
	const away = async () => {
		await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
		await expect(diagram).toHaveAttribute("data-offscreen", "");
		await expect.poll(() => running(diagram)).toBe(0);
	};
	await diagram.getByRole("button", { name: "Play" }).click();
	await away();
	await diagram.scrollIntoViewIfNeeded();
	await expect.poll(() => running(diagram)).toBeGreaterThan(0);
	await diagram.getByRole("button", { name: "Pause" }).click();
	await away();
	await diagram.scrollIntoViewIfNeeded();
	await expect(diagram).not.toHaveAttribute("data-offscreen", "");
	expect(await running(diagram)).toBe(0);
	await diagram.getByRole("button", { name: "Play" }).click();
	await diagram.getByRole("button", { name: "Reset" }).click();
	await expect(diagram.getByRole("button", { name: "Play" })).toBeFocused();
	await expect(diagram.locator(".event-count")).toHaveText("0");
	expect(await running(diagram)).toBe(0);
});

test("the static diagram compares one pair on a narrow screen", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 720 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(post);
	const diagram = page.locator("pipeline-placement-viz");
	const send = diagram.getByRole("button", { name: "Play", exact: true });
	await expect(diagram.locator(".event-count")).toHaveText("0");
	const box = await diagram.locator(".actor-1 .actor-box:visible").boundingBox();
	expect(box!.height).toBeGreaterThanOrEqual(40);
	expect(box!.width).toBeGreaterThanOrEqual(84);
	await send.press("Enter");
	await expect(diagram.locator(".event-count")).toHaveText("2");
	await expect(diagram.locator(".wake-count")).toHaveText("1");
	await diagram.getByLabel("Same thread").press("Space");
	await send.press("Space");
	await expect(diagram.locator(".event-count")).toHaveText("2");
	await expect(diagram.locator(".wake-count")).toHaveText("0");
	expect(await running(diagram)).toBe(0);
	expect(await diagram.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

for (const reducedMotion of ["reduce", "no-preference"] as const) {
	test(`future tree and timeline wait for a reader action with ${reducedMotion}`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion });
		await page.goto(post);
		await page.locator("summary").filter({ hasText: "How an async runtime runs tasks" }).click();
		const tree = page.locator("future-tree-viz");
		const timeline = page.locator("task-playback");
		await tree.scrollIntoViewIfNeeded();
		expect(await running(tree)).toBe(0);
		await expect(tree.getByRole("button", { name: /Poll leaf/ })).toHaveCount(3);
		await tree.getByRole("button", { name: "Poll leaf 1" }).press("Enter");
		await tree.getByRole("button", { name: "Poll leaf 3" }).press("Space");
		await expect(tree.getByRole("status")).toHaveText("Polled leaf 3.");
		await expect(tree.locator('[data-bop="true"]')).toHaveAttribute("data-node", "leaf-3");
		await timeline.scrollIntoViewIfNeeded();
		expect(await running(timeline)).toBe(0);
		if (reducedMotion === "reduce") {
			await expect(timeline.getByRole("button")).toHaveCount(0);
			await expect(timeline.getByRole("img")).toHaveAccessibleName(/Pending.*Ready/);
		} else {
			await timeline.getByRole("button", { name: "Play" }).press("Enter");
			await expect.poll(() => running(timeline)).toBeGreaterThan(0);
		}
	});
}

test("the phone animation follows the route between the two workers", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto(post);
	const diagram = page.locator("pipeline-placement-viz");
	const play = diagram.getByRole("button", { name: "Play", exact: true });
	await expect(play).toHaveCSS("height", "32px");
	await expect(play).toHaveCSS("width", "84px");
	await play.click();
	await diagram.getByRole("button", { name: "Pause" }).click();
	const errors = await diagram.locator(".stage svg:visible").evaluate((svg) => {
		const path = svg.querySelector<SVGPathElement>(".path-hop-other")!;
		const dot = svg.querySelectorAll(".pkt")[1];
		const [flight] = dot.getAnimations();
		const { delay = 0, duration } = flight.effect!.getTiming();
		return [0.1, 0.5, 0.9].map((fraction) => {
			flight.currentTime = delay + Number(duration) * fraction;
			const point = path.getPointAtLength(path.getTotalLength() * fraction);
			const target = point.matrixTransform(path.getScreenCTM()!);
			const box = dot.getBoundingClientRect();
			return Math.hypot(box.x + box.width / 2 - target.x, box.y + box.height / 2 - target.y);
		});
	});
	expect(Math.max(...errors)).toBeLessThan(1);
});
