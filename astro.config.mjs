import { satteri } from "@astrojs/markdown-satteri";
import mdx from "@astrojs/mdx";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, fontProviders } from "astro/config";
import fs from "fs";
import codeblocks from "starlight-codeblocks/astro";
import { devBlogEditorPlugin } from "./src/dev-editor/vite-plugin.ts";
import { markdownOptions } from "./src/utils/markdown.mjs";

// https://astro.build/config
export default defineConfig({
	site: "https://www.shrirambalaji.com",
	trailingSlash: "ignore",
	build: {
		assetsPrefix:
			process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview"
				? "https://blog.shrirambalaji.com"
				: undefined,
	},
	markdown: {
		processor: satteri(markdownOptions),
	},
	image: {
		domains: ["og.shrirambalaji.com"],
	},
	fonts: [
		{
			// The Fontsource Latin subset omits Inter's ss03 punctuation.
			provider: fontProviders.local(),
			name: "Inter",
			cssVariable: "--font-inter",
			featureSettings: '"calt" 1, "ss03" 1',
			options: {
				variants: [
					{ src: ["./src/assets/fonts/inter/InterVariable.woff2"], weight: "100 900", style: "normal" },
					{ src: ["./src/assets/fonts/inter/InterVariable-Italic.woff2"], weight: "100 900", style: "italic" },
				],
			},
			fallbacks: ["system-ui", "sans-serif"],
		},
		{
			provider: fontProviders.fontsource(),
			name: "Source Serif 4",
			cssVariable: "--font-source-serif-4",
			weights: ["200 900"],
			styles: ["normal", "italic"],
			subsets: ["latin"],
			fallbacks: ["Georgia", "serif"],
		},
		{
			provider: fontProviders.fontsource(),
			name: "JetBrains Mono",
			cssVariable: "--font-jetbrains-mono",
			featureSettings: '"liga" 1, "calt" 1',
			weights: ["100 800"],
			styles: ["normal", "italic"],
			subsets: ["latin"],
			fallbacks: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
		},
		{
			provider: fontProviders.fontsource(),
			name: "Kalam",
			cssVariable: "--font-hand",
			weights: ["400"],
			styles: ["normal"],
			subsets: ["latin"],
			fallbacks: ["cursive", "sans-serif"],
		},
	],
	integrations: [
		codeblocks({
			codeTabs: {},
			inlineHighlighting: {},
			fileIcons: { set: "seti" },
			expressiveCode: {
				themes: ["github-dark", "min-light"],
				useDarkModeMediaQuery: false,
				frames: {
					showCopyToClipboardButton: false,
				},
				styleOverrides: {
					codeblocks: {
						accent: ["#bcb0e9", "#625095"],
						accentHover: ["#d6cdf7", "#483873"],
						accentForeground: ["#111118", "#ffffff"],
						focusRing: ["#bcb0e9", "#625095"],
						popoverBackground: ["#181822", "#ffffff"],
						popoverBorder: ["#2d2d40", "rgba(17, 17, 24, 0.12)"],
						popoverShadow: [
							"0 14px 32px -8px rgba(0, 0, 0, 0.65)",
							"0 8px 24px -6px rgba(17, 17, 24, 0.14)",
						],
						popoverRadius: "0.625rem",
						popoverMaxWidth: "19rem",
					},
					codeblocksMentions: { fadeOpacity: "0.68" },
					codeBackground: "var(--theme-code-bg)",
					codeFontSize: "var(--code-font-size)",
					codeFontWeight: "var(--code-font-weight)",
					borderColor: "var(--theme-code-border)",
					borderRadius: "calc(var(--block-radius) - 1px)",
					borderWidth: "1px",
					codeFontFamily: "var(--font-jetbrains-mono)",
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
						terminalTitlebarBorderBottom: "var(--theme-code-border)",
						terminalBackground: "var(--theme-code-bg)",
					},
				},
			},
		}),
		mdx({}),
	],
	vite: {
		plugins: [tailwindcss(), rawFonts([".ttf"]), devBlogEditorPlugin()],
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
