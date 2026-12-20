import { visit } from "unist-util-visit";

const alertMarker = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\r?\n|$)/i;

// Normalize GitHub alerts before the existing callout plugin renders them.
export function remarkGithubAlerts() {
	return (tree, file) => {
		visit(tree, "blockquote", (quote) => {
			const paragraph = quote.children[0];
			if (paragraph?.type !== "paragraph") return;
			const [text, next] = paragraph.children;
			if (text?.type !== "text") return;

			const marker = alertMarker.exec(text.value);
			if (!marker || file.value[text.position.start.offset] === "\\") return;
			// Inline formatting can split the first line into several nodes.
			if (!marker[0].endsWith("\n") && next && next.type !== "break") return;

			text.value = text.value.slice(marker[0].length);
			if (!text.value) paragraph.children.shift();
			if (paragraph.children[0]?.type === "break") paragraph.children.shift();
			if (!paragraph.children.length) quote.children.shift();

			quote.type = "containerDirective";
			quote.name = marker[1].toLowerCase();
			quote.attributes = {};
		});
	};
}
