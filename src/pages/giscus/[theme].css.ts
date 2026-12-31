import type { APIRoute } from "astro";
import inter from "../../assets/fonts/inter/InterVariable.woff2?url";
import styles from "../../styles/giscus.css?raw";

export function getStaticPaths() {
	return ["light", "dark"].map((theme) => ({ params: { theme } }));
}

// Giscus loads the stylesheet inside its own frame, outside the blog's CSS.
export const GET: APIRoute = ({ params: { theme } }) =>
	new Response(
		`@import url("https://giscus.app/themes/${theme}.css");
		@font-face {
			font-family: Inter;
			src: url("${inter}") format("woff2");
			font-weight: 100 900;
			font-display: swap;
		}
		:root { color-scheme: ${theme}; }
		${styles}`,
		{ headers: { "Content-Type": "text/css" } },
	);
