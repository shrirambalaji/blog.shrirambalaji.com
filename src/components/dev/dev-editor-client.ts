import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { navigate } from "astro:transitions/client";

import type { MdxSegment, ParsedMdxDoc } from "../../dev-editor/mdx-segments";

type DocPayload = ParsedMdxDoc & { file: string };

interface ProseInstance {
	segment: MdxSegment;
	wrapper: HTMLDivElement;
	hiddenNodes: HTMLElement[];
	editor: Editor;
	initialNormalized: string;
	dirty: boolean;
}

function normalizeMd(md: string): string {
	return md.replace(/\r\n/g, "\n").trimEnd();
}

function applyLinePrefix(md: string, prefix?: string): string {
	const clean = normalizeMd(md);
	if (!prefix) return clean;
	const bare = prefix.trimEnd();
	return clean
		.split("\n")
		.map((line) => (line.trim() === "" ? bare : `${prefix}${line}`))
		.join("\n");
}

// Reading and editing use different markup. Keep the visible paragraph in
// place even when the blocks above it wrap onto a different number of lines.
function rememberReadingPosition() {
	const y = window.scrollY;
	const viewTop = window.visualViewport?.offsetTop ?? 0;
	const viewHeight = window.visualViewport?.height ?? innerHeight;
	const middle = viewTop + viewHeight / 2;
	const blocks = () => Array.from(document.querySelectorAll<HTMLElement>(
		".article-prose > :not(.dev-prose-run, script, style), .article-prose > .dev-prose-run > .ProseMirror > *",
	)).filter((el) => el.getClientRects().length);
	const before = blocks();
	const index = before.findIndex((el) => el.getBoundingClientRect().bottom >= middle);
	const top = before[index]?.getBoundingClientRect().top;
	return () => {
		const block = index >= 0 ? blocks()[index] : undefined;
		const target = block && top !== undefined && top < viewTop + viewHeight
			? window.scrollY + block.getBoundingClientRect().top - top
			: y;
		window.scrollTo({ top: target, behavior: "instant" });
	};
}

// Diagrams and fonts can resize the article after Astro swaps the page.
// Stop adjusting as soon as the reader takes control.
function restoreAfterSwap(restore: () => void) {
	restore();
	const article = document.querySelector(".article-prose");
	if (!article) return;
	const observer = new ResizeObserver(restore);
	observer.observe(article);
	const controller = new AbortController();
	const stop = () => {
		observer.disconnect();
		controller.abort();
	};
	for (const name of ["wheel", "touchstart", "pointerdown", "keydown", "astro:before-preparation"]) {
		document.addEventListener(name, stop, { signal: controller.signal, passive: true, capture: true });
	}
}

export function initDevBlogEditor(root: HTMLElement) {
	const filePath = root.dataset.filePath;
	if (!filePath) return;

	const dock = root.querySelector<HTMLElement>(".dev-writer-dock")!;
	const toggleBtn = root.querySelector<HTMLButtonElement>('[data-action="toggle"]')!;
	const saveBtn = root.querySelector<HTMLButtonElement>('[data-action="save"]')!;
	const doneBtn = root.querySelector<HTMLButtonElement>('[data-action="done"]')!;
	const statusText = root.querySelector<HTMLElement>(".dev-writer-status-text")!;
	const bubble = root.querySelector<HTMLElement>(".dev-bubble")!;
	const linkForm = bubble.querySelector<HTMLFormElement>(".dev-bubble-link-form")!;
	const linkInput = bubble.querySelector<HTMLInputElement>(".dev-bubble-input")!;
	const unlinkBtn = bubble.querySelector<HTMLButtonElement>('[data-bubble="unlink"]')!;
	const openLinkBtn = bubble.querySelector<HTMLAnchorElement>('[data-bubble="open-link"]')!;

	// Portal fixed overlays directly onto document.body so ancestor transforms never trap position:fixed.
	document.querySelectorAll("body > .dev-writer-dock, body > .dev-bubble, body > .dev-caret").forEach((el) => el.remove());
	const caretEl = document.createElement("div");
	caretEl.className = "dev-caret";
	caretEl.setAttribute("aria-hidden", "true");
	caretEl.dataset.visible = "false";
	document.body.append(dock, bubble, caretEl);
	const listeners = new AbortController();
	const { signal } = listeners;
	const viewport = window.visualViewport;
	const mobile = matchMedia("(max-width: 699px), (pointer: coarse)");
	const syncViewport = () => {
		if (!viewport || !mobile.matches) return;
		const style = document.body.style;
		style.setProperty("--writer-top", `${viewport.offsetTop}px`);
		style.setProperty("--writer-height", `${viewport.height}px`);
	};
	syncViewport();
	viewport?.addEventListener("resize", syncViewport);
	viewport?.addEventListener("scroll", syncViewport);
	mobile.addEventListener("change", syncViewport);
	document.addEventListener(
		"astro:before-swap",
		() => {
			listeners.abort();
			for (const inst of proseInstances) inst.editor.destroy();
			viewport?.removeEventListener("resize", syncViewport);
			viewport?.removeEventListener("scroll", syncViewport);
			mobile.removeEventListener("change", syncViewport);
			document.body.style.removeProperty("--writer-top");
			document.body.style.removeProperty("--writer-height");
			dock.remove();
			bubble.remove();
			caretEl.remove();
		},
		{ once: true },
	);

	let isEditing = false;
	let doc: DocPayload | null = null;
	let proseInstances: ProseInstance[] = [];
	let activeEditor: Editor | null = null;
	let refreshOnExit = false;
	let saving = false;
	let titleEl: HTMLElement | null = null;
	let initialTitle = "";
	let titleDirty = false;
	let opaqueCleanups: (() => void)[] = [];
	let savedTimer: number | undefined;
	let caretBlinkTimer: number | undefined;
	let caretRaf: number | undefined;
	let isComposing = false;

	const hideCaret = () => {
		caretEl.dataset.visible = "false";
		caretEl.dataset.blink = "false";
		window.clearTimeout(caretBlinkTimer);
	};

	// The phone keyboard can shrink the visible area without resizing the page.
	const revealMobileCaret = () => {
		if (!mobile.matches || !isEditing) return;
		if (caretRaf) cancelAnimationFrame(caretRaf);
		caretRaf = requestAnimationFrame(() => {
			caretRaf = undefined;
			const editor = activeEditor;
			if (!dock.isConnected || !editor || editor.isDestroyed || !editor.view.hasFocus()) return;
			const { empty, head } = editor.state.selection;
			if (!empty) return;
			const caret = editor.view.coordsAtPos(head);
			const top = (viewport?.offsetTop ?? 0) + 16;
			const toolbar = bubble.dataset.open === "true" ? bubble : dock;
			const bottom = toolbar.getBoundingClientRect().top - 16;
			const delta = Math.min(0, caret.top - top) || Math.max(0, caret.bottom - bottom);
			if (delta) window.scrollBy({ top: delta, behavior: "instant" });
		});
	};
	viewport?.addEventListener("resize", revealMobileCaret);
	document.addEventListener("astro:before-swap", () => {
		viewport?.removeEventListener("resize", revealMobileCaret);
	}, { once: true });

	const updateCaret = (editor: Editor | null = activeEditor, resetBlink = false) => {
		if (mobile.matches && resetBlink) revealMobileCaret();
		if (mobile.matches || !isEditing || !editor || isComposing || !editor.view.hasFocus()) {
			hideCaret();
			return;
		}
		const { empty, head } = editor.state.selection;
		if (!empty) {
			hideCaret();
			return;
		}
		try {
			const coords = editor.view.coordsAtPos(head);
			const domInfo = editor.view.domAtPos(head);
			const el =
				domInfo.node.nodeType === Node.TEXT_NODE
					? domInfo.node.parentElement
					: (domInfo.node as HTMLElement);
			const fontSize = el ? parseFloat(getComputedStyle(el).fontSize) || 15 : 15;
			const height = Math.round(fontSize * 1.24);
			const midY = (coords.top + coords.bottom) / 2;
			const top = Math.round(midY - height / 2);
			const left = Math.round(coords.left);

			caretEl.style.height = `${height}px`;
			caretEl.style.transform = `translate3d(${left}px, ${top}px, 0)`;
			caretEl.dataset.visible = "true";

			if (resetBlink) {
				caretEl.dataset.blink = "false";
				window.clearTimeout(caretBlinkTimer);
				caretBlinkTimer = window.setTimeout(() => {
					if (caretEl.dataset.visible === "true") {
						caretEl.dataset.blink = "true";
					}
				}, 520);
			}
		} catch {
			hideCaret();
		}
	};

	const scheduleCaretSync = () => {
		if (caretRaf) cancelAnimationFrame(caretRaf);
		caretRaf = requestAnimationFrame(() => {
			caretRaf = undefined;
			updateCaret(activeEditor, false);
		});
	};

	const setDockState = (state: "idle" | "clean" | "dirty" | "saving" | "saved" | "error", label: string) => {
		if (saving && (state === "dirty" || state === "clean")) return;
		dock.dataset.state = state;
		statusText.textContent = label;
		const hasDirty = proseInstances.some((p) => p.dirty) || titleDirty;
		saveBtn.disabled = !hasDirty || state === "saving";
		saveBtn.classList.toggle("dev-writer-btn--primary", hasDirty && state !== "saving");
	};

	const hasUnsavedChanges = () => proseInstances.some((p) => p.dirty) || titleDirty;

	// Astro reloads the whole content collection, independently of the MDX file update.
	// Vite checks the HTML target after this event. Scope the reload to a non-matching
	// path in this tab only, then get the rendered article when editing ends.
	if (import.meta.hot) {
		const deferReload = (payload: { path?: string }) => {
			if (!isEditing || (!saving && !refreshOnExit && !hasUnsavedChanges())) return;
			payload.path = "/__dev-editor/deferred.html";
			refreshOnExit = true;
		};
		import.meta.hot.on("vite:beforeFullReload", deferReload);
		document.addEventListener("astro:before-swap", () => {
			import.meta.hot?.off("vite:beforeFullReload", deferReload);
		}, { once: true });
	}

	const hideBubble = () => {
		bubble.dataset.open = "false";
		bubble.dataset.mode = "actions";
		delete bubble.dataset.instant;
	};

	const positionBubble = (editor: Editor, instant = false) => {
		const { from, to, empty } = editor.state.selection;
		if (empty && !editor.isActive("link") && bubble.dataset.mode !== "link") {
			hideBubble();
			return;
		}
		if (instant) bubble.dataset.instant = "true";
		else delete bubble.dataset.instant;
		const start = editor.view.coordsAtPos(from);
		const end = editor.view.coordsAtPos(to);
		const centerX = (start.left + end.right) / 2;
		const topY = Math.min(start.top, end.top) - 10;
		const clampedX = Math.max(120, Math.min(window.innerWidth - 120, centerX));
		const clampedY = Math.max(52, topY);
		bubble.style.left = `${clampedX}px`;
		bubble.style.top = `${clampedY}px`;
		bubble.dataset.open = "true";

		bubble.querySelectorAll<HTMLButtonElement>("[data-mark]").forEach((btn) => {
			const mark = btn.dataset.mark!;
			const active =
				mark === "h2"
					? editor.isActive("heading", { level: 2 })
					: mark === "h3"
						? editor.isActive("heading", { level: 3 })
						: editor.isActive(mark);
			btn.dataset.active = String(active);
		});
	};

	const openLinkEditor = (editor: Editor, instant = false) => {
		activeEditor = editor;
		const currentHref = (editor.getAttributes("link").href as string | undefined) ?? "";
		linkInput.value = currentHref;
		unlinkBtn.style.display = currentHref ? "inline-flex" : "none";
		openLinkBtn.style.display = currentHref ? "inline-flex" : "none";
		openLinkBtn.href = currentHref || "#";
		bubble.dataset.mode = "link";
		positionBubble(editor, instant);
		requestAnimationFrame(() => {
			linkInput.focus({ preventScroll: true });
			linkInput.select();
		});
	};

	const openRawBlockModal = (segment: MdxSegment) => {
		if (!doc) return;
		const backdrop = document.createElement("div");
		backdrop.className = "dev-raw-modal-backdrop";
		backdrop.innerHTML = `
			<div class="dev-raw-modal" role="dialog" aria-modal="true" aria-label="Edit raw MDX block">
				<div class="dev-raw-modal-head">
					<span>${segment.kind} · lines ${segment.startLine} to ${segment.endLine}</span>
					<span>⌘S to save · Esc to close</span>
				</div>
				<textarea spellcheck="false"></textarea>
				<div class="dev-raw-modal-foot">
					<button type="button" class="dev-writer-btn" data-modal="cancel">Cancel</button>
					<button type="button" class="dev-writer-btn dev-writer-btn--primary" data-modal="save">Save block</button>
				</div>
			</div>
		`;
		const textarea = backdrop.querySelector("textarea")!;
		textarea.value = segment.raw;
		document.body.append(backdrop);
		textarea.focus();

		const close = () => backdrop.remove();
		const saveBlock = async () => {
			if (!doc) return;
			const nextRaw = normalizeMd(textarea.value);
			if (nextRaw === normalizeMd(segment.raw)) {
				close();
				return;
			}
			if (await saveAll({ segment, markdown: nextRaw })) close();
		};

		backdrop.addEventListener("click", (e) => {
			if (e.target === backdrop) close();
		});
		backdrop.querySelector('[data-modal="cancel"]')!.addEventListener("click", close);
		backdrop.querySelector('[data-modal="save"]')!.addEventListener("click", () => void saveBlock());
		textarea.addEventListener("keydown", (e) => {
			if (e.key === "Escape") {
				e.preventDefault();
				close();
			} else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
				e.preventDefault();
				void saveBlock();
			}
		});
	};

	const saveAll = async (block?: { segment: MdxSegment; markdown: string }): Promise<boolean> => {
		if (saving || !doc) return false;
		if (!block && !hasUnsavedChanges()) return true;
		saving = true;
		setDockState("saving", "Saving...");

		const pending = new Map(
			proseInstances.filter((inst) => inst.dirty).map((inst) => [inst, normalizeMd(inst.editor.getMarkdown())]),
		);
		const patches = Array.from(pending, ([inst, markdown]) => ({
			start: inst.segment.start,
			end: inst.segment.end,
			markdown: applyLinePrefix(markdown, inst.segment.linePrefix),
		}));

		if (block) {
			const { start, end } = block.segment;
			patches.push({ start, end, markdown: block.markdown });
		}

		const frontmatter = titleDirty && titleEl ? { title: titleEl.textContent?.trim() ?? initialTitle } : undefined;

		try {
			const res = await fetch("/__dev-editor/save", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					file: doc.file,
					baseHash: doc.hash,
					patches,
					frontmatter,
				}),
			});
			const data = await res.json();
			if (!res.ok) {
				setDockState("error", data.error || "Save failed");
				return false;
			}

			doc = data as DocPayload;
			refreshOnExit = true;

			// Refresh segment byte offsets on every live Tiptap instance without disturbing cursors
			const byId = new Map(doc.segments.map((s) => [s.id, s]));
			for (const inst of proseInstances) {
				const updated = byId.get(inst.segment.id);
				if (updated) {
					inst.segment = updated;
					const saved = pending.get(inst);
					if (saved !== undefined) {
						inst.initialNormalized = saved;
						inst.dirty = normalizeMd(inst.editor.getMarkdown()) !== saved;
					}
				}
			}
			if (frontmatter && titleEl) {
				initialTitle = frontmatter.title;
				titleDirty = titleEl.textContent?.trim() !== initialTitle;
			}

			saving = false;
			if (hasUnsavedChanges()) {
				setDockState("dirty", "Unsaved");
				return true;
			}
			setDockState("saved", block ? "Saved. Click Done to see the block." : "Saved");
			window.clearTimeout(savedTimer);
			savedTimer = window.setTimeout(() => {
				if (isEditing && !hasUnsavedChanges()) setDockState("clean", "Editing");
			}, 2000);
			return true;
		} catch (err) {
			setDockState("error", err instanceof Error ? err.message : "Save failed");
			return false;
		} finally {
			saving = false;
		}
	};

	const enterEditMode = async () => {
		if (isEditing || dock.dataset.state === "saving") return;
		const articleProse = document.querySelector<HTMLElement>(".article-prose");
		if (!articleProse) return;

		setDockState("saving", "Loading...");
		try {
			const res = await fetch(`/__dev-editor/doc?file=${encodeURIComponent(filePath)}`);
			if (!res.ok) {
				setDockState("error", res.status === 403 ? "Editing requires localhost" : "Could not load source");
				return;
			}
			doc = (await res.json()) as DocPayload;
		} catch {
			setDockState("error", "Could not load source");
			return;
		}
		const restorePosition = rememberReadingPosition();
		isEditing = true;
		refreshOnExit = false;
		dock.dataset.active = "true";
		toggleBtn.hidden = true;
		saveBtn.hidden = false;
		doneBtn.hidden = false;

		// Make H1 title editable in place
		titleEl = document.querySelector<HTMLElement>("#blog-hero h1");
		if (titleEl && doc.frontmatter?.title) {
			initialTitle = titleEl.textContent?.trim() ?? doc.frontmatter.title;
			titleEl.contentEditable = "plaintext-only";
			titleEl.dataset.devTitleEditing = "true";
			titleEl.addEventListener("input", onTitleInput);
		}

		// Determine whether data-mdx-line uses full-file lines (MDX) or body-relative lines (MD).
		// Collect outermost tagged prose blocks anywhere inside .article-prose (including inside Ferris tips / callouts).
		const directChildren = Array.from(articleProse.children).filter(
			(el): el is HTMLElement => el instanceof HTMLElement && el.tagName !== "SCRIPT" && el.tagName !== "STYLE",
		);
		const allTagged = Array.from(articleProse.querySelectorAll<HTMLElement>("[data-mdx-line]")).filter(
			(el) => !el.parentElement?.closest("[data-mdx-line]"),
		);
		const firstTagged = allTagged[0];
		const firstProse = doc.segments.find((s) => s.kind === "prose");
		const useBodyLines =
			Boolean(firstTagged && firstProse) &&
			Math.abs(Number(firstTagged!.dataset.mdxLine) - firstProse!.bodyStartLine) <
				Math.abs(Number(firstTagged!.dataset.mdxLine) - firstProse!.startLine);

		const getLineBounds = (s: MdxSegment) =>
			useBodyLines ? [s.bodyStartLine, s.bodyEndLine] : [s.startLine, s.endLine];

		// Mount a live Tiptap editor for each contiguous prose run
		proseInstances = [];
		const claimed = new Set<HTMLElement>();

		for (const seg of doc.segments) {
			if (seg.kind !== "prose") continue;
			const [minLine, maxLine] = getLineBounds(seg);
			const matchingNodes = allTagged.filter((el) => {
				const rawLine = el.dataset.mdxLine;
				if (rawLine == null) return false;
				const line = Number(rawLine);
				return line >= minLine && line <= maxLine;
			});
			if (matchingNodes.length === 0) continue;

			// Ensure all nodes in this run share the same parent container (e.g. .article-prose or .ferris-tip)
			const runParent = matchingNodes[0].parentElement;
			const siblings = matchingNodes.filter((el) => el.parentElement === runParent);
			if (siblings.length === 0) continue;

			for (const node of siblings) claimed.add(node);

			const wrapper = document.createElement("div");
			wrapper.className = "dev-prose-run";
			wrapper.dataset.segmentId = seg.id;
			siblings[0].before(wrapper);
			for (const node of siblings) {
				node.style.display = "none";
			}

			const instanceIndex = proseInstances.length;
			const editor = new Editor({
				element: wrapper,
				extensions: [
					StarterKit.configure({
						link: {
							openOnClick: false,
							autolink: true,
							HTMLAttributes: { rel: null, target: null },
						},
					}),
					Markdown,
				],
				content: seg.raw,
				contentType: "markdown",
				editorProps: {
					handleDOMEvents: {
						compositionstart() {
							isComposing = true;
							wrapper.dataset.composing = "true";
							hideCaret();
							return false;
						},
						compositionend() {
							isComposing = false;
							delete wrapper.dataset.composing;
							requestAnimationFrame(() => updateCaret(editor, true));
							return false;
						},
					},
					handleKeyDown(view, event) {
						if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
							event.preventDefault();
							openLinkEditor(editor, true);
							return true;
						}
						if (event.key === "Enter" && !event.shiftKey && !event.metaKey && !event.ctrlKey) {
							const { $from, empty } = view.state.selection;
							const inst = proseInstances[instanceIndex];
							if (empty && inst && !inst.segment.linePrefix && $from.parent.type.name === "paragraph") {
								const match = /^\/ferris(?:\s+(.*))?$/i.exec($from.parent.textContent.trim());
								if (match) {
									event.preventDefault();
									const tipTitle = (match[1] ?? "").trim() || "New tip title";
									const tr = view.state.tr.replaceWith(
										$from.before(),
										$from.after(),
										view.state.schema.nodes.paragraph.create(
											null,
											view.state.schema.text("DEVFERRISTIPPLACEHOLDER000"),
										),
									);
									view.dispatch(tr);
									const rawMd = normalizeMd(editor.getMarkdown());
									const hasFerrisTip = doc?.segments.some(
										(s) => s.kind === "import" && /import\s+FerrisTip\s+from/.test(s.raw),
									);
									const ferrisBlock = hasFerrisTip
										? `<FerrisTip title={${JSON.stringify(tipTitle)}} open>\n\nWrite your tip here.\n\n</FerrisTip>`
										: [
											"> [!TIP]",
											">",
											'> <details class="tip-disclosure ferris-tip" open>',
											">",
											"> <summary>",
											`> \t<span class="tip-label">Ferris' tip</span>{" "}`,
											`> \t<span class="tip-title">${tipTitle}</span>`,
											"> </summary>",
											">",
											"> Write your tip here.",
											">",
											"> </details>",
										].join("\n");
									const replaced = rawMd.replace("DEVFERRISTIPPLACEHOLDER000", ferrisBlock);
									void (async () => {
										if (!doc) return;
										setDockState("saving", "Inserting...");
										const patches = proseInstances
											.filter((p) => p.dirty || p === inst)
											.map((p) => ({
												start: p.segment.start,
												end: p.segment.end,
												markdown:
													p === inst
														? replaced
														: applyLinePrefix(p.editor.getMarkdown(), p.segment.linePrefix),
											}));
										const res = await fetch("/__dev-editor/save", {
											method: "POST",
											headers: { "Content-Type": "application/json" },
											body: JSON.stringify({
												file: doc.file,
												baseHash: doc.hash,
												patches,
												suppressReload: false,
											}),
										});
										if (res.ok) {
											const url = new URL(window.location.href);
											url.searchParams.set("edit", "1");
											window.location.href = url.toString();
										} else {
											setDockState("error", "Insert failed");
										}
									})();
									return true;
								}
							}
						}
						if (event.key === "ArrowDown") {
							const { empty, head } = view.state.selection;
							if (empty && head >= view.state.doc.content.size - 1) {
								const nextInst = proseInstances[instanceIndex + 1];
								if (nextInst) {
									event.preventDefault();
									nextInst.editor.commands.focus("start");
									return true;
								}
							}
						}
						if (event.key === "ArrowUp") {
							const { empty, head } = view.state.selection;
							if (empty && head <= 1) {
								const prevInst = proseInstances[instanceIndex - 1];
								if (prevInst) {
									event.preventDefault();
									prevInst.editor.commands.focus("end");
									return true;
								}
							}
						}
						return false;
					},
				},
				onFocus({ editor: ed }) {
					activeEditor = ed;
					requestAnimationFrame(() => updateCaret(ed, true));
				},
				onBlur() {
					hideCaret();
				},
				onSelectionUpdate({ editor: ed }) {
					activeEditor = ed;
					positionBubble(ed);
					updateCaret(ed, true);
				},
				onUpdate({ editor: ed }) {
					const inst = proseInstances[instanceIndex];
					if (!inst) return;
					const now = normalizeMd(ed.getMarkdown());
					inst.dirty = now !== inst.initialNormalized;
					if (hasUnsavedChanges()) setDockState("dirty", "Unsaved");
					else setDockState("clean", "Editing");
					updateCaret(ed, true);
				},
			});

			proseInstances.push({
				segment: seg,
				wrapper,
				hiddenNodes: siblings,
				editor,
				initialNormalized: normalizeMd(editor.getMarkdown()),
				dirty: false,
			});
		}

		// Attach subtle "Edit <kind>" trigger to top-level opaque blocks (code blocks, directives, JSX; not callouts)
		const opaqueSegments = doc.segments.filter(
			(s) => s.kind !== "prose" && s.kind !== "import" && s.kind !== "callout" && !s.raw.trim().startsWith("{/*"),
		);
		const unclaimedBlocks = directChildren.filter(
			(el) => !claimed.has(el) && !el.classList.contains("callout") && !el.querySelector(".dev-prose-run"),
		);
		opaqueCleanups = [];

		unclaimedBlocks.forEach((el, idx) => {
			const seg = opaqueSegments[idx];
			if (!seg) return;
			el.classList.add("dev-opaque-host");
			const btn = document.createElement("button");
			btn.type = "button";
			btn.className = "dev-opaque-trigger";
			btn.textContent = `Edit ${seg.kind}`;
			btn.addEventListener("click", (e) => {
				e.preventDefault();
				e.stopPropagation();
				const current = doc?.segments.find((item) => item.id === seg.id);
				if (current) openRawBlockModal(current);
			});
			el.append(btn);
			opaqueCleanups.push(() => {
				btn.remove();
				el.classList.remove("dev-opaque-host");
			});
		});

		setDockState("clean", "Editing");
		restorePosition();
	};

	const onTitleInput = () => {
		if (!titleEl) return;
		titleDirty = (titleEl.textContent?.trim() ?? "") !== initialTitle;
		if (hasUnsavedChanges()) setDockState("dirty", "Unsaved");
		else setDockState("clean", "Editing");
	};

	const exitEditMode = async () => {
		if (!isEditing || saving || doneBtn.disabled) return;
		if (hasUnsavedChanges()) {
			const ok = await saveAll();
			if (!ok || hasUnsavedChanges()) return;
		}

		const restorePosition = rememberReadingPosition();
		if (refreshOnExit) {
			const url = new URL(window.location.href);
			url.searchParams.delete("edit");
			url.hash = "";
			// Keep the saved text on screen until Astro swaps in the fresh article.
			const restore = () => restoreAfterSwap(restorePosition);
			const article = document.querySelector("article");
			if (article) article.inert = true;
			doneBtn.disabled = true;
			document.addEventListener("astro:after-swap", restore, { once: true });
			try {
				await navigate(url.href, { history: "replace" });
			} finally {
				document.removeEventListener("astro:after-swap", restore);
				doneBtn.disabled = false;
				if (article) article.inert = false;
			}
			return;
		}

		hideBubble();
		hideCaret();
		for (const inst of proseInstances) {
			inst.editor.destroy();
			inst.wrapper.remove();
			for (const node of inst.hiddenNodes) {
				node.style.display = "";
			}
		}
		proseInstances = [];
		activeEditor = null;

		for (const cleanup of opaqueCleanups) cleanup();
		opaqueCleanups = [];

		if (titleEl) {
			titleEl.removeEventListener("input", onTitleInput);
			titleEl.removeAttribute("contenteditable");
			delete titleEl.dataset.devTitleEditing;
			titleEl = null;
		}

		isEditing = false;
		dock.dataset.active = "false";
		toggleBtn.hidden = false;
		saveBtn.hidden = true;
		doneBtn.hidden = true;
		setDockState("idle", "");

		restorePosition();
	};

	// Wire bubble toolbar actions
	bubble.addEventListener("mousedown", (e) => {
		// Keep editor selection alive when clicking toolbar buttons (except input)
		if ((e.target as HTMLElement).tagName !== "INPUT") {
			e.preventDefault();
		}
	});

	bubble.querySelectorAll<HTMLButtonElement>("[data-mark]").forEach((btn) => {
		btn.addEventListener("click", () => {
			if (!activeEditor) return;
			const mark = btn.dataset.mark!;
			if (mark === "bold") activeEditor.chain().focus().toggleBold().run();
			else if (mark === "italic") activeEditor.chain().focus().toggleItalic().run();
			else if (mark === "code") activeEditor.chain().focus().toggleCode().run();
			else if (mark === "h2") activeEditor.chain().focus().toggleHeading({ level: 2 }).run();
			else if (mark === "h3") activeEditor.chain().focus().toggleHeading({ level: 3 }).run();
			else if (mark === "blockquote") activeEditor.chain().focus().toggleBlockquote().run();
			else if (mark === "link") openLinkEditor(activeEditor);
			if (mark !== "link") positionBubble(activeEditor);
		});
	});

	linkForm.addEventListener("submit", (e) => {
		e.preventDefault();
		if (!activeEditor) return;
		const href = linkInput.value.trim();
		if (href) {
			activeEditor.chain().focus().extendMarkRange("link").setLink({ href }).run();
		} else {
			activeEditor.chain().focus().extendMarkRange("link").unsetLink().run();
		}
		bubble.dataset.mode = "actions";
		hideBubble();
	});

	unlinkBtn.addEventListener("click", () => {
		if (!activeEditor) return;
		activeEditor.chain().focus().extendMarkRange("link").unsetLink().run();
		bubble.dataset.mode = "actions";
		hideBubble();
	});

	linkInput.addEventListener("keydown", (e) => {
		if (e.key === "Escape") {
			e.preventDefault();
			bubble.dataset.mode = "actions";
			hideBubble();
			activeEditor?.commands.focus();
		}
	});

	// Hide bubble when clicking outside editor + bubble or scrolling
	document.addEventListener("mousedown", (e) => {
		const target = e.target as HTMLElement;
		if (!bubble.contains(target) && !target.closest(".dev-prose-run")) {
			hideBubble();
		}
	}, { signal });
	window.addEventListener("scroll", () => {
		if (!mobile.matches && bubble.dataset.open === "true" && bubble.dataset.mode !== "link") {
			hideBubble();
		}
		if (caretEl.dataset.visible === "true") {
			scheduleCaretSync();
		}
	}, { passive: true, signal });
	window.addEventListener("resize", () => {
		if (caretEl.dataset.visible === "true") {
			scheduleCaretSync();
		}
	}, { passive: true, signal });

	// Global keyboard shortcuts: Cmd+Shift+E toggle, Cmd+S save
	document.addEventListener("keydown", (e) => {
		if (e.defaultPrevented || !root.isConnected) return;
		if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "e") {
			e.preventDefault();
			if (isEditing) void exitEditMode();
			else void enterEditMode();
		} else if (isEditing && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
			e.preventDefault();
			void saveAll();
		}
	}, { signal });

	toggleBtn.addEventListener("click", () => void enterEditMode());
	// Keep the selection and keyboard in place while tapping Save.
	saveBtn.addEventListener("mousedown", (event) => event.preventDefault());
	saveBtn.addEventListener("click", () => void saveAll());
	doneBtn.addEventListener("click", () => void exitEditMode());

	// Auto-open if ?edit=1 is in URL (e.g. after saving a raw code/JSX block)
	if (new URLSearchParams(window.location.search).get("edit") === "1") {
		void enterEditMode();
	}
}
