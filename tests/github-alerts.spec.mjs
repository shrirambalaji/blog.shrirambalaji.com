import { expect, test } from "@playwright/test";
import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri";
import { markdownOptions } from "../src/utils/markdown.mjs";

const processor = await createSatteriMarkdownProcessor({
	...markdownOptions,
	// The two syntaxes can put the same paragraph on different source lines.
	hastPlugins: markdownOptions.hastPlugins.filter((plugin) => plugin.name !== "dev-line-tags"),
});

for (const type of ["NOTE", "TIP", "IMPORTANT", "WARNING", "CAUTION"]) {
	test(`GitHub ${type} renders like the existing directive`, async () => {
		const body = "**First** paragraph.\n\n- One\n- Two";
		const quote = body
			.split("\n")
			.map((line) => `> ${line}`)
			.join("\n");
		const alert = await processor.render(`> [!${type}]\n${quote}`);
		const directive = await processor.render(`:::${type.toLowerCase()}\n${body}\n:::`);
		expect(alert.code).toContain('<aside class="callout ');
		expect(alert.code).toBe(directive.code);
	});
}

test("a blank line after the marker preserves the first paragraph", async () => {
	const { code } = await processor.render("> [!NOTE]\n>\n> Read `this`.");
	expect(code).toContain("callout-note");
	expect(code).toContain("Read <code>this</code>.");
	expect(code).not.toMatch(/\[!NOTE\]|<p><\/p>/);
});

test("ordinary blockquotes, escaped markers and code samples stay unchanged", async () => {
	for (const quote of [
		"> Plain text",
		"> [!OTHER]\n> Text",
		"> [!TIP] **same line**",
		"> \\[!NOTE]\n> Text",
	]) {
		const { code } = await processor.render(quote);
		expect(code).toContain("<blockquote>");
		expect(code).not.toContain("callout-");
	}
	const { code } = await processor.render("```\n> [!NOTE]\n> Text\n```");
	expect(code).not.toContain("callout-");
});
