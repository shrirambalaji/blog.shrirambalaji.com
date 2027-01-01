import crypto from "node:crypto";

export type SegmentKind = "prose" | "table" | "code" | "directive" | "callout" | "jsx" | "import";

export interface MdxSegment {
	id: string;
	kind: SegmentKind;
	/** Byte/char offset in the full file (inclusive) */
	start: number;
	/** Byte/char offset in the full file (exclusive) */
	end: number;
	/** 1-based line number in the full file */
	startLine: number;
	/** 1-based line number in the full file */
	endLine: number;
	/** 1-based line number relative to body start (after frontmatter) */
	bodyStartLine: number;
	/** 1-based line number relative to body start (after frontmatter) */
	bodyEndLine: number;
	/** Exact source substring in [start, end) (unprefixed when inside a callout) */
	raw: string;
	/** Optional line prefix to re-apply on save (e.g. "> " for prose inside a callout) */
	linePrefix?: string;
}

export interface ParsedFrontmatter {
	start: number;
	end: number;
	raw: string;
	title?: string;
	draft?: boolean;
}

export interface ParsedMdxDoc {
	hash: string;
	frontmatter: ParsedFrontmatter | null;
	bodyStartLine: number;
	segments: MdxSegment[];
}

export function hashContent(content: string): string {
	return crypto.createHash("sha256").update(content, "utf8").digest("hex").slice(0, 16);
}

interface LineSpan {
	lineNum: number; // 1-based in full file
	text: string; // line content without trailing \n
	start: number; // char offset of line start
	end: number; // char offset including trailing \n if present
	contentEnd: number; // char offset excluding trailing \r?\n
}

function splitLinesWithOffsets(source: string): LineSpan[] {
	const lines: LineSpan[] = [];
	let pos = 0;
	let lineNum = 1;
	while (pos <= source.length) {
		const nl = source.indexOf("\n", pos);
		if (nl === -1) {
			const rawLine = source.slice(pos);
			const text = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
			lines.push({
				lineNum,
				text,
				start: pos,
				end: source.length,
				contentEnd: pos + text.length,
			});
			break;
		}
		const rawLine = source.slice(pos, nl);
		const text = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
		lines.push({
			lineNum,
			text,
			start: pos,
			end: nl + 1,
			contentEnd: pos + text.length,
		});
		pos = nl + 1;
		lineNum++;
		if (pos === source.length) break;
	}
	return lines;
}

function parseFrontmatter(lines: LineSpan[], source: string): {
	fm: ParsedFrontmatter | null;
	bodyIndex: number;
} {
	if (!lines.length || lines[0].text.trim() !== "---") {
		return { fm: null, bodyIndex: 0 };
	}
	for (let i = 1; i < lines.length; i++) {
		if (lines[i].text.trim() === "---") {
			const start = lines[0].start;
			const end = lines[i].end;
			const raw = source.slice(start, end);
			const titleMatch = raw.match(/^title:\s*(?:"([^"]*)"|'([^']*)'|(.+?))\s*$/m);
			const draftMatch = raw.match(/^draft:\s*(true|false)\s*$/m);
			const title = titleMatch ? (titleMatch[1] ?? titleMatch[2] ?? titleMatch[3] ?? "").trim() : undefined;
			const draft = draftMatch ? draftMatch[1] === "true" : undefined;
			return {
				fm: { start, end, raw, title, draft },
				bodyIndex: i + 1,
			};
		}
	}
	return { fm: null, bodyIndex: 0 };
}

const FENCE_OPEN = /^(\s*)(`{3,}|~{3,})/;
const DIRECTIVE_OPEN = /^(\s*)(:{3,})([a-zA-Z0-9_-]+)/;
const CALLOUT_OPEN = /^\s*>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i;
const IMPORT_EXPORT = /^\s*(import|export)\s+/;
const MDX_COMMENT_OPEN = /^\s*\{\/\*/;
const JSX_TAG_OPEN = /^\s*<([A-Za-z][A-Za-z0-9._:-]*)(\s|>|\/|$)/;
const FERRIS_BOUNDARY = /^\s*<\/?FerrisTip(?:\s[^>]*)?>\s*$/;

function startsTable(lines: LineSpan[], index: number) {
	if (!lines[index].text.includes("|")) return false;
	const divider = lines[index + 1]?.text.trim();
	if (!divider?.includes("|")) return false;
	return divider.replace(/^\||\|$/g, "").split("|").every((cell) => /^:?-+:?$/.test(cell.trim()));
}

/**
 * Splits an MD/MDX file into contiguous editable prose runs separated by opaque
 * MDX blocks (code fences, :::directives, GitHub callouts, JSX components, imports).
 * Every segment carries exact [start, end) character offsets in the source file.
 */
export function parseMdxSegments(source: string): ParsedMdxDoc {
	const lines = splitLinesWithOffsets(source);
	const { fm, bodyIndex } = parseFrontmatter(lines, source);
	const bodyStartLine = bodyIndex < lines.length ? lines[bodyIndex].lineNum : lines.length + 1;

	interface RawBlock {
		kind: SegmentKind;
		firstIdx: number;
		lastIdx: number;
		linePrefix?: string;
	}

	const stripCalloutPrefix = (text: string) => text.replace(/^\s*>[ \t]?/, "");

	const blocks: RawBlock[] = [];
	let i = bodyIndex;
	let inTip = false;

	while (i < lines.length) {
		const trimmed = lines[i].text.trim();

		// Skip leading blank lines between blocks
		if (trimmed === "") {
			i++;
			continue;
		}

		// 1. MDX import / export statements
		if (IMPORT_EXPORT.test(lines[i].text)) {
			const firstIdx = i;
			i++;
			while (i < lines.length && IMPORT_EXPORT.test(lines[i].text)) {
				i++;
			}
			blocks.push({ kind: "import", firstIdx, lastIdx: i - 1 });
			continue;
		}

		// 2. Container directive (:::code-tabs ... :::)
		const dirMatch = DIRECTIVE_OPEN.exec(lines[i].text);
		if (dirMatch) {
			const firstIdx = i;
			const colons = dirMatch[2];
			const closeRe = new RegExp(`^\\s*${colons}\\s*$`);
			i++;
			while (i < lines.length && !closeRe.test(lines[i].text)) {
				i++;
			}
			if (i < lines.length) i++;
			blocks.push({ kind: "directive", firstIdx, lastIdx: i - 1 });
			continue;
		}

		// 3. Fenced code block (``` or ~~~)
		const fenceMatch = FENCE_OPEN.exec(lines[i].text);
		if (fenceMatch) {
			const firstIdx = i;
			const fenceChar = fenceMatch[2][0];
			const fenceLen = fenceMatch[2].length;
			const closeRe = new RegExp(`^\\s*${fenceChar}{${fenceLen},}\\s*$`);
			i++;
			while (i < lines.length && !closeRe.test(lines[i].text)) {
				i++;
			}
			if (i < lines.length) i++;
			blocks.push({ kind: "code", firstIdx, lastIdx: i - 1 });
			continue;
		}

		// 4. GitHub callout (> [!TIP] ... consecutive > lines)
		// Parse inner lines so prose inside callouts and Ferris tips is editable inline.
		if (CALLOUT_OPEN.test(lines[i].text)) {
			const calloutFirst = i;
			i++;
			while (i < lines.length && /^\s*>/.test(lines[i].text)) {
				i++;
			}
			const calloutLast = i - 1;

			let k = calloutFirst + 1;
			while (k <= calloutLast) {
				const inner = stripCalloutPrefix(lines[k].text);
				const innerTrim = inner.trim();

				if (innerTrim === "") {
					k++;
					continue;
				}

				// Wrapper <details ...> or </details> line: step past it so inner prose is scanned
				if (/^<details(\s|>|$)/i.test(innerTrim)) {
					while (k <= calloutLast && !stripCalloutPrefix(lines[k].text).includes(">")) {
						k++;
					}
					k++;
					continue;
				}
				if (/^<\/details\s*>$/i.test(innerTrim)) {
					k++;
					continue;
				}

				// <summary>...</summary> header inside disclosure: keep structural/interactive
				if (/^<summary(\s|>|$)/i.test(innerTrim)) {
					while (k <= calloutLast && !/<\/summary\s*>/i.test(stripCalloutPrefix(lines[k].text))) {
						k++;
					}
					k++;
					continue;
				}

				// Inner fenced code block
				const innerFence = FENCE_OPEN.exec(inner);
				if (innerFence) {
					const fc = innerFence[2][0];
					const fl = innerFence[2].length;
					const closeRe = new RegExp(`^\\s*${fc}{${fl},}\\s*$`);
					k++;
					while (k <= calloutLast && !closeRe.test(stripCalloutPrefix(lines[k].text))) {
						k++;
					}
					if (k <= calloutLast) k++;
					continue;
				}

				// Inner MDX comment
				if (MDX_COMMENT_OPEN.test(inner)) {
					while (k <= calloutLast && !stripCalloutPrefix(lines[k].text).includes("*/}")) {
						k++;
					}
					if (k <= calloutLast) k++;
					continue;
				}

				// Inner JSX / HTML component (e.g. <TaskTimeline />)
				const innerJsx = JSX_TAG_OPEN.exec(inner);
				if (innerJsx) {
					const tag = innerJsx[1];
					const closeRe = new RegExp(`</${tag}\\s*>`);
					const openRe = new RegExp(`<${tag}(\\s|>|$)`);
					const selfClose = /\/>\s*$/;
					if (selfClose.test(innerTrim) || closeRe.test(innerTrim)) {
						k++;
						continue;
					}
					let depth = 1;
					let inOpen = !inner.includes(">");
					k++;
					while (k <= calloutLast && depth > 0) {
						const t = stripCalloutPrefix(lines[k].text);
						if (inOpen) {
							if (t.includes("/>")) {
								depth = 0;
								inOpen = false;
								k++;
								break;
							}
							if (t.includes(">")) inOpen = false;
							k++;
							continue;
						}
						if (openRe.test(t) && !selfClose.test(t.trim()) && !closeRe.test(t)) depth++;
						if (closeRe.test(t)) depth--;
						k++;
					}
					continue;
				}

				// Contiguous editable prose run inside the callout
				const pFirst = k;
				let pLast = k;
				k++;
				while (k <= calloutLast) {
					const t = stripCalloutPrefix(lines[k].text);
					const tr = t.trim();
					if (tr === "") {
						k++;
						continue;
					}
					if (
						/^<\/?details(\s|>|$)/i.test(tr) ||
						/^<\/?summary(\s|>|$)/i.test(tr) ||
						FENCE_OPEN.test(t) ||
						MDX_COMMENT_OPEN.test(t) ||
						JSX_TAG_OPEN.test(t)
					) {
						break;
					}
					pLast = k;
					k++;
				}
				blocks.push({ kind: "prose", firstIdx: pFirst, lastIdx: pLast, linePrefix: "> " });
			}
			continue;
		}

		// 5. MDX comment ({/* ... */})
		if (MDX_COMMENT_OPEN.test(lines[i].text)) {
			const firstIdx = i;
			while (i < lines.length && !lines[i].text.includes("*/}")) {
				i++;
			}
			if (i < lines.length) i++;
			blocks.push({ kind: "jsx", firstIdx, lastIdx: i - 1 });
			continue;
		}

		// Keep tip prose editable, but leave the title and embedded diagrams intact.
		if (FERRIS_BOUNDARY.test(trimmed)) {
			inTip = trimmed.startsWith("<FerrisTip");
			i++;
			continue;
		}

		// 6. Block-level JSX / HTML element (<Component ... /> or <Tag>...</Tag>)
		const jsxMatch = JSX_TAG_OPEN.exec(lines[i].text);
		if (jsxMatch) {
			const tagName = jsxMatch[1];
			const firstIdx = i;
			// Check if single-line self-closing or single-line open+close
			const closeTagRe = new RegExp(`</${tagName}\\s*>`);
			const openTagRe = new RegExp(`<${tagName}(\\s|>|$)`);
			const selfCloseRe = /\/>\s*$/;

			if (selfCloseRe.test(trimmed) || closeTagRe.test(trimmed)) {
				i++;
				if (!inTip) blocks.push({ kind: "jsx", firstIdx, lastIdx: i - 1 });
				continue;
			}

			// Multi-line tag: track opening tag completion or nested matching close tag
			let depth = 1;
			let inOpenTag = !lines[i].text.includes(">");
			i++;
			while (i < lines.length && depth > 0) {
				const t = lines[i].text;
				if (inOpenTag) {
					if (t.includes("/>")) {
						depth = 0;
						inOpenTag = false;
						i++;
						break;
					}
					if (t.includes(">")) {
						inOpenTag = false;
					}
					i++;
					continue;
				}
				if (openTagRe.test(t) && !selfCloseRe.test(t.trim()) && !closeTagRe.test(t)) {
					depth++;
				}
				if (closeTagRe.test(t)) {
					depth--;
				}
				i++;
			}
			blocks.push({ kind: "jsx", firstIdx, lastIdx: i - 1 });
			continue;
		}

		// The rich text editor drops Markdown tables when it saves surrounding prose.
		if (startsTable(lines, i)) {
			const firstIdx = i;
			i += 2;
			while (i < lines.length && lines[i].text.includes("|")) i++;
			blocks.push({ kind: "table", firstIdx, lastIdx: i - 1 });
			continue;
		}

		// 7. Editable prose line (heading, paragraph, list, normal blockquote)
		// Group all consecutive prose lines (including blank lines between paragraphs)
		// until we hit an opaque block or EOF.
		const firstIdx = i;
		let lastNonEmpty = i;
		i++;
		while (i < lines.length) {
			const t = lines[i].text;
			const tr = t.trim();
			if (tr === "") {
				i++;
				continue;
			}
			if (
				IMPORT_EXPORT.test(t) ||
				DIRECTIVE_OPEN.test(t) ||
				FENCE_OPEN.test(t) ||
				CALLOUT_OPEN.test(t) ||
				FERRIS_BOUNDARY.test(t) ||
				MDX_COMMENT_OPEN.test(t) ||
				JSX_TAG_OPEN.test(t) ||
				startsTable(lines, i)
			) {
				break;
			}
			lastNonEmpty = i;
			i++;
		}
		blocks.push({ kind: "prose", firstIdx, lastIdx: lastNonEmpty });
	}

	const counters: Record<SegmentKind, number> = {
		prose: 0,
		table: 0,
		code: 0,
		directive: 0,
		callout: 0,
		jsx: 0,
		import: 0,
	};

	const segments: MdxSegment[] = blocks.map((b) => {
		const startSpan = lines[b.firstIdx];
		const endSpan = lines[b.lastIdx];
		const start = startSpan.start;
		const end = endSpan.contentEnd;
		const id = `${b.kind}-${counters[b.kind]++}`;
		const rawSlice = source.slice(start, end);
		const raw = b.linePrefix
			? rawSlice
					.split(/\r?\n/)
					.map((line) => stripCalloutPrefix(line))
					.join("\n")
			: rawSlice;
		return {
			id,
			kind: b.kind,
			start,
			end,
			startLine: startSpan.lineNum,
			endLine: endSpan.lineNum,
			bodyStartLine: startSpan.lineNum - bodyStartLine + 1,
			bodyEndLine: endSpan.lineNum - bodyStartLine + 1,
			raw,
			...(b.linePrefix ? { linePrefix: b.linePrefix } : {}),
		};
	});

	return {
		hash: hashContent(source),
		frontmatter: fm,
		bodyStartLine,
		segments,
	};
}

export interface SegmentPatch {
	start: number;
	end: number;
	markdown: string;
}

export function applySegmentPatches(
	source: string,
	patches: SegmentPatch[],
	frontmatterUpdates?: { title?: string; draft?: boolean },
): string {
	let next = source;

	// Apply body patches from highest offset down so lower offsets stay valid
	const sorted = [...patches].sort((a, b) => b.start - a.start);
	for (const patch of sorted) {
		if (patch.start < 0 || patch.end > next.length || patch.start > patch.end) {
			throw new Error(`Invalid patch range [${patch.start}, ${patch.end}]`);
		}
		const cleaned = patch.markdown.replace(/\r\n/g, "\n").trimEnd();
		next = next.slice(0, patch.start) + cleaned + next.slice(patch.end);
	}

	// Apply frontmatter updates (at offset 0, after body splices are done)
	if (frontmatterUpdates && (frontmatterUpdates.title !== undefined || frontmatterUpdates.draft !== undefined)) {
		const doc = parseMdxSegments(next);
		if (doc.frontmatter) {
			let fmRaw = doc.frontmatter.raw;
			if (frontmatterUpdates.title !== undefined) {
				const escaped = frontmatterUpdates.title.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
				if (/^title:.*$/m.test(fmRaw)) {
					fmRaw = fmRaw.replace(/^title:.*$/m, `title: "${escaped}"`);
				}
			}
			if (frontmatterUpdates.draft !== undefined) {
				if (/^draft:.*$/m.test(fmRaw)) {
					fmRaw = fmRaw.replace(/^draft:.*$/m, `draft: ${frontmatterUpdates.draft}`);
				} else {
					fmRaw = fmRaw.replace(/\n---\r?\n?$/, `\ndraft: ${frontmatterUpdates.draft}\n---\n`);
				}
			}
			next = fmRaw + next.slice(doc.frontmatter.end);
		}
	}

	return next;
}
