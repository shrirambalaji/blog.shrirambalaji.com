# Unify the blog with shrirambalaji.com

## Goal

Bring the blog into the same visual family as `shrirambalaji.com` while preserving separate repositories and independent deployments.

## Plan

- [x] Audit the live main site and capture its current typography, palette, navigation, and spacing.
- [x] Inspect the adjacent `../shrirambalaji.com` source as the design-system reference.
- [x] Map the reference tokens and shell patterns onto the blog's existing Astro/Tailwind stack.
- [x] Upgrade the blog from Astro 4/Tailwind 3 to the Astro 6/Tailwind 4 toolchain already used by the main site.
- [x] Update the blog header, index/list presentation, article typography, and footer with clear cross-site navigation.
- [x] Add focused end-to-end coverage for the shared identity and navigation contract.
- [x] Run build/type checks and browser validation across desktop and mobile viewports.
- [x] Record implementation and verification results below.
- [x] Extend the shared aesthetic through cover images, article metadata, prose, code, callouts, tables, TOC, and series navigation.
- [x] Add article-level visual and interaction coverage, then rerun browser and production validation.
- [x] Tighten article media polish from Browser comments: smaller code, cover, title, and diagram treatment.
- [x] Apply `$emil-design-eng` contrast polish for dark-mode reading.
- [x] Rework the article hero after Browser feedback: left-aligned, smaller, less poster-like.
- [x] Tighten article title scale and line-height from latest Browser feedback.
- [x] Reduce external-link icon spacing and add main-site load fade.
- [x] Apply `$emil-design-eng` readability pass: borderless hero image, full-width heading, tighter paragraph rhythm.
- [x] Fix duplicate details arrows in callout summaries.
- [x] Align blog shell horizontal and vertical padding with shrirambalaji.com, and remove TOC label underline.
- [x] Bump the shared readable pane to 44.5rem across both repos and validate the dev layouts.
- [x] Reorder the article hero to title-first metadata-first reading flow, then treat the cover image as a smaller rounded supporting visual.
- [x] Polish post index, topics, footer, and callout details from Browser feedback.
- [x] Make `/writing/posts` the canonical URL structure and keep legacy routes redirecting.
- [x] Add shared Inter OpenType features across blog and main site.
- [x] Align the blog mobile menu with the main site's mobile navigation overlay.

## Progress notes

- The live site uses Inter Variable, `#111118` paper, `#d2d2df` body text, muted ghost-indigo navigation, indigo link underlines, compact 14px navigation, and restrained rule-based sections.
- Integration approach: duplicate the small, stable token set in this repo and link between domains. Avoid runtime or package coupling between repositories.
- Scope expanded to dependency alignment: keep both repositories independent while matching core Astro, Tailwind, and first-party integration versions where their feature sets overlap.
- Migrated the content collection to Astro 6 loaders and entry IDs, replaced the incompatible `astro-tweet` package with a local embed component, and aligned Sharp with Astro's image pipeline.
- Corrected generated internal URLs to honor `trailingSlash: "never"`; click-through coverage now verifies a post opens as an article.
- Verification: `pnpm check` passes with zero errors; the final build generated 50 pages, 9 optimized images, sitemap, robots file, and Pagefind index; 3 Playwright tests pass; Browser validation confirmed the reference palette and type metrics on the post list and an article.
- Follow-up scope: remove the remaining legacy article treatments so reading pages use the same quiet rules, neutral surfaces, compact labels, and typographic hierarchy as the main site.
- Article follow-up completed: 15px/27px reading typography, 70ch measure, neutral cover and media rules, compact metadata, plain topic links, refined heading rhythm, neutral blockquotes/callouts/code/tables, understated TOC links, and ruled series navigation.
- Final follow-up verification: `pnpm check` reports zero errors, all 4 Playwright tests pass, the production build generated 50 pages and the Pagefind index, and Browser inspection confirmed the final article metrics and composition.
- Browser comment pass started: reduce oversized code blocks, the leading cover image, article title scale, and heavy full-width diagrams on the Rust contribution post.
- Browser comment pass implemented: code is fixed to 13px on desktop, covers cap at 38rem, article titles cap at 1.95rem, and themed diagrams cap at 36rem with class-based selectors instead of reused IDs.
- Follow-up media decision: keep media frames full article width, then center smaller artwork inside those frames so article edges stay aligned.
- Dark-mode contrast polish: prose/body text now resolves to `rgb(224, 224, 235)` while metadata remains visibly secondary.
- Hero rework in progress: frames stay full width, but image content is smaller, left-aligned, and the fixed poster-height cover ratio has been removed.
- Hero rework verified in Browser: cover frame is 712px, inner image is 544px and left-pinned, frame height is 348px, title is 28px, and code remains 13px.
- Latest title pass in progress: reduce desktop article title cap to 24px with 29.76px line-height.
- Latest title pass implemented and covered by e2e: title font-size is 24px and line-height is 29.76px.
- Link/fade pass in progress: replace the generated external-link SVG `ml-4` gap with a scoped 4px margin, and port the main site's `fade-up-in` intro animation to blog header/footer/content.
- Link/fade pass verified in Browser: external-link icon margin is 4px, header uses `fade-up-in` for 0.56s with a 0.02s delay, and first content uses `fade-up-in` for 0.56s with a 0.08s delay.
- Readability pass in progress: remove the cover frame border, let the article title occupy the full content width, and reduce Typography's default paragraph spacing.
- Readability pass verified in dev Browser: cover border is 0px, title is full 712px width at 22px/29.04px, prose starts 32px after the hero, paragraphs use 12px vertical margins, and h2 top spacing is reduced to 32px.
- Details arrow pass in progress: hide native summary markers explicitly and keep one custom disclosure icon in article prose.
- Details arrow pass verified in dev Browser: the summary has `list-style-type: none`, empty native marker content, and one custom `::before` disclosure icon.
- Shell alignment in progress: use the main site's responsive pane widths, top page padding, footer padding, and remove the `section-label` bottom border under the TOC heading.
- Shared width pass in progress: keep the blog content shell at 44.5rem across desktop sizes, and set the main site's padded shell to 46.5rem so its inner reading pane resolves to the same 44.5rem.
- Shared width pass verified in dev Browser: at a 1280px viewport the blog header/main and main-site header/main both resolve to 712px wide, centered at x=284px; the main site's outer shell is 744px with 16px side padding.
- Article hero reorder in progress: move the title, metadata, and tags ahead of the cover image, keep tags inline with the date/read-time metadata, and use a quiet rounded image treatment without decorative borders.
- Article hero reorder verified in dev Browser: title starts after 28px hero top padding, metadata and tags share one line with a larger CSS bullet separator, the cover image is 544px wide with 16px radius and no border/offset rule, and callout details summaries wrap as normal text instead of flex fragments.
- Post index polish verified in dev Browser: redundant Writing heading is removed, post-list links have no underline until hover, the series badge renders as `Series · 10 posts`, browse-by-topic and pagination share one 14px action row, posts and topics use the shared 40px top offset, `/tags/` renders successfully, and the footer rule is removed.
- URL IA migration in progress: expose writing at `/writing`, nest topics and series below it, and preserve old `/posts`, `/tags`, and `/series` paths with redirects.
- Typography polish: enabled Inter `calt`, `tnum`, and `ss03` features in both repos so the self-hosted variable font renders consistently.
- Legacy URL fix: restored Astro-level redirect pages for `/posts/*`, `/tags/*`, and `/series/*` so dev, tests, and production all resolve old links into the canonical `/writing/posts`, `/writing/tags`, and `/writing/series` hierarchy.
- Mobile menu parity in progress: replace the blog's panel-style menu with the main site's blurred full-screen overlay, Navigate/Close header, compact arrowed links, and scroll locking.
- Mobile menu parity completed: the blog and main site now share the same blurred overlay structure, compact `Navigate` header, arrowed link rows, body scroll lock, and short staggered fade-in motion with reduced-motion handling.
