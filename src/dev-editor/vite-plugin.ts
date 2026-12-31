import fs from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { applySegmentPatches, parseMdxSegments, type SegmentPatch } from "./mdx-segments";

interface ViteDevServerLike {
	middlewares: {
		use: (
			fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void | Promise<void>,
		) => void;
	};
}

interface ViteHotUpdateCtx {
	file: string;
}

const POSTS_ROOT = path.resolve(process.cwd(), "src/content/post");

async function resolveSafePostPath(relFile: string) {
	const cleaned = relFile.replace(/^\/+/, "");
	const abs = await fs.realpath(path.resolve(process.cwd(), cleaned));
	if (!abs.startsWith(POSTS_ROOT + path.sep)) {
		throw new Error("Refusing to access file outside src/content/post/");
	}
	if (!abs.endsWith(".md") && !abs.endsWith(".mdx")) {
		throw new Error("Only .md and .mdx files can be edited");
	}
	return abs;
}

function readJsonBody(req: NodeJS.ReadableStream): Promise<Record<string, unknown>> {
	return new Promise((resolve, reject) => {
		let data = "";
		let tooLarge = false;
		req.setEncoding("utf8");
		req.on("data", (chunk) => {
			if (tooLarge) return;
			data += chunk;
			if (data.length > 5_000_000) {
				tooLarge = true;
				reject(new Error("Payload too large"));
			}
		});
		req.on("end", () => {
			if (tooLarge) return;
			try {
				resolve(JSON.parse(data || "{}"));
			} catch (err) {
				reject(err);
			}
		});
		req.on("error", reject);
	});
}

function sendJson(res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (b: string) => void }, status: number, body: unknown) {
	res.statusCode = status;
	res.setHeader("Content-Type", "application/json; charset=utf-8");
	res.end(JSON.stringify(body));
}

export function devBlogEditorPlugin() {
	// Track recent in-place prose saves so HMR does not reload the page and kill cursor position.
	const suppressedFiles = new Map<string, number>();

	return {
		name: "dev-blog-editor",
		apply: "serve" as const,

		handleHotUpdate(ctx: ViteHotUpdateCtx) {
			const until = suppressedFiles.get(ctx.file);
			if (until && Date.now() < until) {
				return [];
			}
			return undefined;
		},

		configureServer(server: ViteDevServerLike) {
			server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
				if (!req.url || !req.url.startsWith("/__dev-editor/")) {
					return next();
				}

				// Localhost guard
				const host = req.headers.host ?? "";
				if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)) {
					return sendJson(res, 403, { error: "Dev editor is localhost-only" });
				}

				const scheme = "encrypted" in req.socket && req.socket.encrypted ? "https" : "http";
				const parsedUrl = new URL(req.url, `${scheme}://${host}`);
				const origin = req.headers.origin;
				if (origin && origin !== parsedUrl.origin) {
					return sendJson(res, 403, { error: "Use the editor on the same origin" });
				}

				try {
					if (req.method === "GET" && parsedUrl.pathname === "/__dev-editor/doc") {
						const fileParam = parsedUrl.searchParams.get("file");
						if (!fileParam) return sendJson(res, 400, { error: "Missing file param" });
						const absPath = await resolveSafePostPath(fileParam);
						const source = await fs.readFile(absPath, "utf8");
						const doc = parseMdxSegments(source);
						return sendJson(res, 200, {
							file: path.relative(process.cwd(), absPath),
							...doc,
						});
					}

					if (req.method === "POST" && parsedUrl.pathname === "/__dev-editor/save") {
						if (!origin || req.headers["content-type"]?.split(";")[0] !== "application/json") {
							return sendJson(res, 403, { error: "Use the local editor to save" });
						}
						const payload = await readJsonBody(req);
						const fileParam = typeof payload.file === "string" ? payload.file : "";
						const baseHash = typeof payload.baseHash === "string" ? payload.baseHash : "";
						const patches = Array.isArray(payload.patches) ? (payload.patches as SegmentPatch[]) : [];
						const frontmatter =
							payload.frontmatter && typeof payload.frontmatter === "object"
								? (payload.frontmatter as { title?: string; draft?: boolean })
								: undefined;
						const suppressReload = payload.suppressReload !== false;

						if (!fileParam) return sendJson(res, 400, { error: "Missing file" });
						const absPath = await resolveSafePostPath(fileParam);
						const currentSource = await fs.readFile(absPath, "utf8");
						const currentDoc = parseMdxSegments(currentSource);

						if (baseHash !== currentDoc.hash) {
							return sendJson(res, 409, {
								error: "File changed on disk since you opened Edit Mode. Reload to sync.",
								currentHash: currentDoc.hash,
							});
						}

						const updatedSource = applySegmentPatches(currentSource, patches, frontmatter);
						if (suppressReload) {
							suppressedFiles.set(absPath, Date.now() + 1800);
						} else {
							suppressedFiles.delete(absPath);
						}

						await fs.writeFile(absPath, updatedSource, "utf8");
						const refreshed = parseMdxSegments(updatedSource);
						return sendJson(res, 200, {
							ok: true,
							file: path.relative(process.cwd(), absPath),
							...refreshed,
						});
					}

					return sendJson(res, 404, { error: "Not found" });
				} catch (err) {
					const message = err instanceof Error ? err.message : String(err);
					return sendJson(res, 500, { error: message });
				}
			});
		},
	};
}
