import { satteriHeadingIdsPlugin } from "@astrojs/markdown-satteri";
import remarkCalloutDirectives from "@microflash/remark-callout-directives";
import githubCalloutOptions from "@microflash/remark-callout-directives/config/github";
import { readFileSync } from "node:fs";
import { h } from "hastscript";
import { toString } from "mdast-util-to-string";
import getReadingTime from "reading-time";

const tipIcon = readFileSync(
	new URL(import.meta.resolve("@coolicons/svg/line/round/bulb.svg")),
	"utf8",
).replace("<svg ", '<svg aria-hidden="true" ');

const anchorLinkIcon = h(
	"svg",
	{
		width: 16,
		height: 16,
		version: 1.1,
		viewBox: "0 0 16 16",
		xmlns: "http://www.w3.org/2000/svg",
	},
	h("path", {
		fillRule: "evenodd",
		fill: "currentcolor",
		d: "M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z",
	}),
);

const externalLinkIcon = h("svg.external-link-icon", { viewBox: "0 0 20 20", fill: "#8282A6" }, [
	h("path", {
		fillRule: "evenodd",
		clipRule: "evenodd",
		d: "M4.25 5.5a.75.75 0 00-.75.75v8.5c0 .414.336.75.75.75h8.5a.75.75 0 00.75-.75v-4a.75.75 0 011.5 0v4A2.25 2.25 0 0112.75 17h-8.5A2.25 2.25 0 012 14.75v-8.5A2.25 2.25 0 014.25 4h5a.75.75 0 010 1.5h-5z",
	}),
	h("path", {
		fillRule: "evenodd",
		clipRule: "evenodd",
		d: "M6.194 12.753a.75.75 0 001.06.053L16.5 4.44v2.81a.75.75 0 001.5 0v-4.5a.75.75 0 00-.75-.75h-4.5a.75.75 0 000 1.5h2.553l-9.056 8.194a.75.75 0 00-.053 1.06z",
	}),
]);

const renderCallout = remarkCalloutDirectives({
	...githubCalloutOptions,
	callouts: {
		...githubCalloutOptions.callouts,
		commend: { ...githubCalloutOptions.callouts.commend, hint: tipIcon },
	},
});

const alertMarker = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\r?\n|$)/i;

const githubAlerts = {
	name: "github-alerts",
	options: { position: true },
	blockquote(quote, ctx) {
		const [paragraph, ...rest] = quote.children;
		if (paragraph?.type !== "paragraph") return;
		const [text, ...inline] = paragraph.children;
		if (text?.type !== "text") return;
		const marker = alertMarker.exec(text.value);
		if (!marker || ctx.source[text.position.start.offset] === "\\") return;
		if (!marker[0].endsWith("\n") && inline.length && inline[0].type !== "break") return;

		const value = text.value.slice(marker[0].length);
		if (value) inline.unshift({ type: "text", value });
		if (inline[0]?.type === "break") inline.shift();
		if (inline.length) rest.unshift({ ...paragraph, children: inline });
		return {
			type: "containerDirective",
			name: marker[1].toLowerCase(),
			attributes: {},
			children: rest,
		};
	},
};

const callouts = {
	name: "callouts",
	containerDirective(node) {
		// The callout formatter writes to its input. Sätteri gives visitors read-only nodes.
		const directive = { ...node, data: {}, attributes: node.attributes ?? {}, children: [] };
		renderCallout(directive);
		if (!directive.data.hName) return;
		directive.children.at(-1).children = node.children;
		return directive;
	},
};

const readingTime = {
	name: "reading-time",
	before(root, ctx) {
		// MDX imports and exports never appear in the article.
		const content = root.children.filter((node) => node.type !== "mdxjsEsm");
		ctx.data.astro.frontmatter.minutesRead = getReadingTime(toString(content)).text;
	},
};

const article = {
	name: "article",
	html(node, ctx) {
		// Parse the callout SVG on its own. Parsing the whole page as HTML loses code fence metadata.
		if (ctx.sourceFormat === "mdx") return { raw: node.value, mdxExpressions: false };
	},
	paragraph(node, ctx) {
		const isImage = (child) => child.type === "image" || child.type === "imageReference";
		const onlyImages = (child) =>
			isImage(child) ||
			(["link", "linkReference"].includes(child.type) && child.children.every(isImage)) ||
			(child.type === "text" && !child.value.trim());
		if (node.children.every(onlyImages)) ctx.replaceNode(node, node.children);
	},
};

const links = {
	name: "article-links",
	element: {
		filter: ["a", "h1", "h2", "h3", "h4", "h5", "h6"],
		visit(node, ctx) {
			if (node.tagName === "a") {
				if (/^(?:https?:)?\/\//i.test(node.properties.href)) {
					ctx.setProperty(node, "rel", ["nofollow"]);
					ctx.appendChild(node, h("span", externalLinkIcon));
				}
			} else if (node.properties.id) {
				ctx.appendChild(
					node,
					h(
						"a",
						{ ariaHidden: "true", tabIndex: -1, href: "#" + node.properties.id },
						h("span.anchor-icon", { ariaHidden: "true" }, anchorLinkIcon),
					),
				);
			}
		},
	},
};

const devLineTags = {
	name: "dev-line-tags",
	options: { position: true },
	element: {
		filter: ["p", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "blockquote"],
		visit(node, ctx) {
			const line = node.position?.start?.line;
			if (line != null) {
				ctx.setProperty(node, "data-mdx-line", String(line));
			}
		},
	},
};

export const markdownOptions = {
	features: { directive: true },
	mdastPlugins: [githubAlerts, readingTime, callouts, article],
	hastPlugins: [
		satteriHeadingIdsPlugin(),
		links,
		...(process.env.NODE_ENV !== "production" ? [devLineTags] : []),
	],
};
