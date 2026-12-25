import { satteri } from "@astrojs/markdown-satteri";
import mdx from "@astrojs/mdx";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import fs from "fs";
import codeblocks from "starlight-codeblocks/astro";
import { markdownOptions } from "./src/utils/markdown.mjs";

// https://astro.build/config
export default defineConfig({
	site: "https://www.shrirambalaji.com",
	trailingSlash: "ignore",
	build: {
		assetsPrefix:
			process.env.NODE_ENV === "production" ? "https://blog.shrirambalaji.com" : undefined,
	},
	markdown: {
		processor: satteri(markdownOptions),
	},
	image: {
		domains: ["og.shrirambalaji.com"],
	},
	integrations: [
		codeblocks({
			only: ["annotations", "mentions", "codeLinks", "walkthrough"],
			expressiveCode: {
				themes: ["github-dark", "min-light"],
				useDarkModeMediaQuery: false,
				frames: {
					showCopyToClipboardButton: false,
				},
				styleOverrides: {
					codeblocksMentions: { fadeOpacity: "0.68" },
					codeBackground: "var(--theme-code-bg)",
					codeFontSize: "var(--code-font-size)",
					borderColor: "var(--theme-code-border)",
					codeFontFamily:
						"JetBrains Mono Variable, JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
					frames: {
						shadowColor: "transparent",
						editorTabBarBackground: "var(--theme-code-tabs)",
						editorActiveTabBackground: "var(--theme-code-active-tab)",
						editorActiveTabForeground: "var(--theme-code-active-tab-text)",
						editorActiveTabIndicatorBottomColor: "transparent",
						editorActiveTabIndicatorTopColor: "transparent",
						editorTabBarBorderTopColor: "transparent",
						editorTabBarBorderBottomColor: "transparent",
						terminalTitlebarBackground: "var(--theme-code-tabs)",
						terminalTitlebarBorderBottom: "transparent",
						terminalBackground: "var(--theme-code-bg)",
					},
				},
			},
		}),
		mdx({}),
	],
	vite: {
		plugins: [tailwindcss(), rawFonts([".ttf"])],
		optimizeDeps: {
			exclude: ["@resvg/resvg-js"],
		},
	},
	prefetch: true,
});
function rawFonts(ext) {
	return {
		name: "vite-plugin-raw-fonts",
		// @ts-ignore:next-line
		transform(_, id) {
			if (ext.some((e) => id.endsWith(e))) {
				const buffer = fs.readFileSync(id);
				return {
					code: `export default ${JSON.stringify(buffer)}`,
					map: null,
				};
			}
		},
	};
}
