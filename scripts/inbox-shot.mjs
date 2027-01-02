import { chromium } from "@playwright/test";
const [out, base = "http://localhost:4321"] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome-beta" }).catch(() => chromium.launch());
for (const [name, width, scheme] of [
	["dark-1000", 1000, "dark"],
	["light-1000", 1000, "light"],
	["dark-375", 375, "dark"],
]) {
	const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: scheme, deviceScaleFactor: 2 });
	const errors = [];
	page.on("pageerror", (e) => errors.push(e.message));
	await page.goto(`${base}/writing/posts/building-enactor/`, { waitUntil: "networkidle" });
	const el = page.locator("actor-inbox");
	await el.scrollIntoViewIfNeeded();
	const shot = async (tag) => {
		const box = await el.boundingBox();
		const y = await page.evaluate(() => window.scrollY);
		await page.screenshot({ path: `${out}/${name}-${tag}.png`, clip: { x: 0, y: box.y + y - 20, width, height: box.height + 40 }, fullPage: true });
	};
	await shot("idle");
	const add = el.locator('[value="add"]');
	await add.click();
	await page.waitForTimeout(90);
	await shot("fly");
	await page.waitForTimeout(160);
	await add.click();
	await page.waitForTimeout(250);
	await el.locator('[value="remove"]').click();
	await page.waitForTimeout(450);
	await shot("busy");
	await page.waitForTimeout(6000);
	await shot("done");
	console.log(name, errors, await el.evaluate((e) => e.getBoundingClientRect().width));
	await page.close();
}
await browser.close();
