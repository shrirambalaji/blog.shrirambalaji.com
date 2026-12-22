# Unstoppable Events Talk Essay

## Goal

Turn the supplied Rust India talk into a source-grounded MDX essay that keeps the slide sequence and spoken argument visible while adding clearly separated editorial context. Keep it unpublished until editorial approval.

## Sources

- Supplied timestamped talk transcript.
- `a-series-of-unstoppable-events.pdf` from the portfolio repository.
- Maggie Appleton's `squish-structure` page as the interaction reference.
- Existing technical posts in this repository for voice and structure.

## Plan

- [x] Read the full transcript and extract the talk's argument, examples, terminology, and timestamps.
- [x] Render and inspect the 45-slide deck; map each slide to its transcript section.
- [x] Inspect the reference page's sticky-slide and transcript-rail interaction.
- [x] Build a reusable transcript-left, sticky-slide-right component with a stacked mobile layout.
- [x] Write three slide-led chapters, separated by ordinary essay sections that add context without changing the talk's thesis.
- [x] Add the post as `draft: true` with valid Astro frontmatter and locally optimized slide assets.
- [x] Add an end-to-end test for the slide progression and responsive layout.
- [x] Run formatting, Astro checks, build, E2E tests, and in-app browser validation.
- [x] Generate palette-aware dark variants for all 45 slides using Ghost Indigo tokens.
- [x] Swap slide and cover assets from the existing document theme state.
- [x] Add dark/light theme coverage and visually validate representative code and diagram slides.
- [x] Move generated dark slides from the article source into a gitignored public build cache.
- [x] Generate the cache before development and production builds and reference it through stable public URLs.
- [x] Remove the duplicate source asset set and rerun checks, tests, and the production build.
- [x] Inspect the supplied Figma Slides deck and inventory slide-level fills, text colors, strokes, images, and theme bindings.
- [x] Evaluate a Figma-authored dark deck on representative title, diagram, and code slides.
- [x] Retire the Figma export and raster-remapping paths in favor of one original asset set.
- [x] Apply a restrained `invert()` and `hue-rotate()` dark-mode filter to the cover and all 45 slides.
- [x] Remove the generated dark-asset pipeline and verify the single-source implementation.
- [x] Tune the filter against representative source slides, rerun checks and E2E, and build.
- [x] Complete direct in-app visual validation when the local URL policy permits the article reload.
- [x] Retune the CSS filter so slide whites resolve to Ghost Indigo 900 instead of neutral black.
- [x] Validate the revised background, text contrast, and accent colors on representative slides.
- [x] Remove the purple global colour cast while retaining the Ghost Indigo canvas.
- [x] Validate original accent hues and the neutral canvas across representative slides.
- [x] Tint the remaining neutral code-window chrome into the Ghost Indigo family.
- [x] Verify slide 29 code chrome and multi-colour accents together.
- [x] Use one Ghost Indigo canvas treatment across every talk slide.
- [x] Match the article header image canvas to the supplied `#0c0c10` reference.
- [x] Constrain every slide to the article measure, add a restrained border, and remove the image shadow.
- [x] Validate the header image, an ordinary slide, and a code slide in the live desktop layout.
- [x] Replace the split sticky scrollytelling layout with one essay-first vertical slide sequence.
- [x] Keep every slide, edited transcript passage, timestamp, and video link in the new flow.
- [x] Remove the scroll observer and duplicate desktop/mobile slide markup.
- [x] Add desktop and mobile E2E coverage for the single-column reading order.
- [x] Bind the slide-frame border to the site accent color.
- [x] Add responsive vertical padding inside every slide frame without reintroducing a shadow.
- [x] Validate the refined frame on ordinary and code slides.
- [x] Let transcript headings use the full article measure and increase their line-height.
- [x] Keep “Reservation is already a distributed problem” on one line at the reviewed 1074px viewport.
- [x] Validate the heading treatment at desktop and mobile widths.
- [x] Replace the reader-facing “Editorial expansion” label with “Beyond the talk.”
- [x] Keep the spoken-versus-written boundary explicit in the introduction and aside accessibility labels.
- [x] Verify all four asides and the revised introduction in the live article.
- [x] Replace the article cover with the supplied native-dark title artwork.
- [x] Use the existing hue-preserving light-theme inversion for the cover only.
- [x] Keep the 45 slide images on their current light-source dark-theme treatment.
- [x] Validate the cover in dark and light themes at desktop and mobile widths.
- [x] Inspect the supplied dark PDF and choose a lossless retina-scale export size.
- [x] Replace all displayed slide rasters with direct exports from the dark PDF.
- [x] Remove the CSS inversion and canvas-overlay treatment from talk slides.
- [x] Omit the personal “About me” slide while retaining original slide numbers and timestamps.
- [x] Validate title, diagram, code, and demo slides for sharpness on desktop and mobile.
- [x] Reuse the direct slide 01 export as the article cover.
- [x] Remove slide 01 from the talk sequence so the deck artwork appears once.
- [x] Update desktop and mobile E2E coverage for the 41-entry sequence.
- [x] Validate the reused cover and slide 03 starting point in the live browser.
- [x] Render the updated 43-page dark PDF at 3840×2160 and verify the page structure.
- [x] Replace the mapped slide and cover sources while preserving the 41-entry reading sequence.
- [x] Add configurable light and dark slide-padding background tokens.
- [x] Use `#14151d` for the dark padded canvas and validate it in the live article.
- [x] Detect the dominant perimeter color of every retained slide image.
- [x] Confirm whether the exported deck needs per-entry colors or one shared sampled token.
- [x] Apply the sampled image-edge color through the configurable dark padding token.
- [x] Add deterministic coverage for the sampled background color.
- [x] Validate matching raster edges and padded canvases in the live article.

## Progress

- 2026-07-25: Read the supplied 28-minute timestamped transcript and corrected obvious transcription errors against the slides.
- 2026-07-25: Confirmed the supplied PDF matches the 45-slide portfolio deck and rendered a complete contact sheet for inspection.
- 2026-07-25: Measured the reference interaction. Its core is a full-width two-column section with a sticky visual stage and a long transcript rail. This post will invert the columns so the transcript sits on the left, as requested.
- 2026-07-25: Removed model-assisted drafting from the workflow. All editorial writing will be based directly on the transcript and slides.
- 2026-07-25: Added three slide-led chapters covering all 45 slides, four clearly labelled editorial expansions, and a link into the recorded demo.
- 2026-07-25: Added an explicit reading-time override because transcript content imported from structured data is outside the Markdown word counter.
- 2026-07-25: Astro check, all eight Playwright tests, production build, desktop browser validation, and mobile browser validation passed. The post remains a development-only draft.
- 2026-07-25: Started dark-mode artwork refinement. The chosen approach remaps neutral tones into Ghost Indigo 900 through 50 and preserves colored slide accents with adjusted luminance.
- 2026-07-25: Added a reusable palette generator and 45 dark slide variants. The transform suppresses source compression chroma before preserving intentional accent colors.
- 2026-07-25: Added theme-aware image swapping for the article cover and all scrollytelling slides. Dark mode uses the generated artwork; light mode keeps the original deck.
- 2026-07-25: Verified the title, conceptual diagram, broker diagram, and Rust code slides in the live dark page. Astro check, all eight Playwright tests, and the production build passed.
- 2026-07-25: Started the approved asset-pipeline cleanup. The original light deck remains the committed source; Ghost Indigo variants will be disposable build output.
- 2026-07-25: Moved all generated variants to `public/generated/unstoppable-events-slides-dark`, ignored that directory, and added deterministic cleanup and regeneration to `predev` and `prebuild`.
- 2026-07-25: Removed the duplicate dark source directory. Astro check, all eight Chrome E2E tests, and the production build passed; all 45 variants were present in both the public cache and `dist`.
- 2026-07-25: Restarted the live preview on port 4323. Browser Use could see the existing article tab but its URL policy blocked the local reload, so the direct live-controller check remains unclaimed; Chrome E2E verified the generated image response and theme swap.
- 2026-07-25: Rejected the raster remap after live review. Started a Figma-authored dark-deck pass using the supplied Slides file; the exported slide images will become the website's dark assets.
- 2026-07-25: Inspected 46 Figma slides: 45 active slides and one skipped scratch slide. The deck has two local color-variable collections, editable text and vector content, one image fill, and direct rich-text syntax colors in its Rust code blocks.
- 2026-07-25: Converted all 41 local color variables to Ghost Indigo roles and completed the direct-fill, rich-text, and hidden-code-chrome pass for active slides 1–10. Representative title, system-diagram, and Rust-code slides passed visual inspection in Figma.
- 2026-07-25: Figma rejected the slides 11–45 write before execution because the authenticated Starter workspace reached its MCP tool-call limit. The repository export is intentionally pending so the website never receives a partially themed deck.
- 2026-07-25: Closed the Figma/export path. The implementation is moving to a single original slide set with a shared dark-mode CSS filter so visual tuning happens in one rule without duplicate assets or preprocessing.
- 2026-07-25: Added one shared `invert(92%) hue-rotate(180deg) saturate(72%) brightness(96%) contrast(104%)` rule for the cover and slide images. Removed the generator, build hooks, alternate URLs, and client-side source swapping; the generated cache was moved to Trash.
- 2026-07-25: Astro check completed with zero errors, all eight Chrome E2E tests passed, and the production build passed. The E2E test verifies the computed dark filter and confirms light mode reuses the same source URL.
- 2026-07-25: Direct in-app validation remains blocked because the browser local-URL policy rejected the article reload. No alternate browser surface was used after that boundary.
- 2026-07-25: Live review found the filtered white canvas visually neutral-black. Started a targeted filter retune to introduce the Ghost Indigo hue while preserving readable text and restrained slide accents.
- 2026-07-25: Replaced the neutral filter with `invert(87%) sepia(82%) saturate(57%) hue-rotate(197deg) brightness(77%) contrast(113%)`. Live pixel samples measure the slide canvas around `#111016` to `#111116`, close to Ghost Indigo 900 (`#111118`).
- 2026-07-25: Visually checked title, card, and system-diagram slides in the live mobile layout. Astro check completed with zero errors, all eight Chrome E2E tests passed, and the production build passed.
- 2026-07-25: Live review exposed a purple cast from applying sepia and an offset hue rotation to the entire raster. Started a clean transition back to the hue-preserving inversion, with a separate `lighten` overlay that clamps only near-black channels to Ghost Indigo 900.
- 2026-07-25: Restored the hue-preserving 180-degree inversion and added an isolated Ghost Indigo overlay above each filtered image. The overlay uses `mix-blend-mode: lighten`, so it raises the canvas floor while leaving brighter colour channels intact.
- 2026-07-25: Live review confirmed distinct yellow, cyan, orange, red, blue, and purple accents on the title slide; the canvas sampled around `#121117`. Astro check completed with zero errors, all eight Chrome E2E tests passed, and the production build passed.
- 2026-07-25: The remaining mismatch is the light deck's neutral code-window chrome, which the hue-preserving inversion leaves dark gray. Started a low-opacity luminosity-preserving colour blend to move neutral grays into Ghost Indigo while retaining most of each coloured accent.
- 2026-07-25: Added a 24% Ghost Indigo 600 `color` blend above the canvas floor. The live code slide measured the chrome at `#16161e`, the canvas at `#10101c`, and the highlighted row at `#201e2c`; the title slide retained distinct yellow, cyan, orange, red, and purple markers.
- 2026-07-25: Extended E2E coverage to assert both overlay layers. Astro check completed with zero errors, all eight Chrome E2E tests passed, and the production build passed.
- 2026-07-25: Live desktop review showed the neutral chrome tint affecting every slide and making the title canvas visibly blue. Started scoping that layer to slides with code windows, removing the image border, and tightening the shadow.
- 2026-07-25: Rejected the code-only tint because it made slide canvases alternate between two backgrounds. Removed the secondary tint and sampled the supplied header reference at `#0c0c10`, against the site's `#111118` page background.
- 2026-07-25: Approved an essay-first replacement for the left/right split. Each chapter will use full-width slide interludes followed by a compact source caption and a readable transcript block, with no sticky stage or scroll state.
- 2026-07-25: Refined the approved sequence so slides share the blog's 44.5rem measure. The slide frame will use a single subtle rule and no glow or elevation.
- 2026-07-25: Live scrolling exposed position correction from per-entry `content-visibility`. Removed that containment while keeping native image lazy loading, so the long reading flow retains a stable scroll position.
- 2026-07-25: Completed the single-column essay flow. Live desktop review confirmed 712px slides, the 1px Indigo frame, no shadow, the `#0c0c10` header canvas, and consistent ordinary/code-slide backgrounds. Mobile review confirmed the same slide-first order with zero horizontal overflow.
- 2026-07-25: Astro check completed with zero errors, all eight Chrome E2E tests passed, and the production build completed successfully. The post remains `draft: true`.
- 2026-07-25: Browser review requested a stronger relationship between the slide frame and site theme, plus more breathing room between the raster edge and the frame. Started a token-based border and vertical-padding pass.
- 2026-07-25: Bound every slide frame to `--theme-accent` and added a responsive 10–16px vertical inset over the shared `--theme-bg` canvas. Live browser inspection confirmed the same 1px Indigo border, 16px desktop inset, `#111118` background, and shadowless image treatment on ordinary and Rust-code slides. Astro check, all eight Chrome E2E tests, and the production build passed.
- 2026-07-25: Browser review found the `30ch` transcript-heading cap forcing a two-line title despite available article width. Started a focused typography pass using the full measure, a more relaxed responsive line-height, and an exact-width regression check.
- 2026-07-25: Removed the transcript-heading width cap and raised its line-height to `1.3`. Live browser inspection at the reviewed 1074×736 viewport measured the title as one 31.2px line across the 712px article measure with no horizontal overflow or console warnings. Astro check, all eight Chrome E2E tests, and the production build passed; the post remains a draft.
- 2026-07-25: Browser review found “Editorial expansion” too process-oriented for readers. Started a terminology pass using “Beyond the talk” for added written context while preserving the source boundary.
- 2026-07-25: Applied “Beyond the talk” to all four written asides and their accessible names. Reworded the introduction to identify where the recording ends and the essay continues. Live browser validation at 1074×736 confirmed the revised introduction, four labels, zero old-term occurrences, no horizontal overflow, and a clean console. Astro check, all eight Chrome E2E tests, and the production build passed; the post remains a draft.
- 2026-07-26: Supplied a new native-dark 3024×1700 title image for the article cover. Started a cover-only source transition using the existing hue-preserving light-theme inversion while retaining the current slide-image pipeline.
- 2026-07-26: Installed the supplied PNG as `cover-dark.png` and moved the cover to the existing `shouldInvert` path. Dark mode renders the source unfiltered; light mode applies `invert(1) hue-rotate(180deg)` so the pale canvas and text rotate while the five event colours retain their hue family. Live desktop review confirmed the native dark image at 544×306 with zero horizontal overflow and a clean console. Deterministic E2E coverage validates the light filter, unchanged slide filters, and the 16:9 dark cover on a 390px viewport. Astro check, all eight Chrome E2E tests, and the production build passed; the post remains a draft.
- 2026-07-26: The filtered light-deck slide rasters appear soft in the article. Started a direct-export pass from the supplied dark PDF, with lossless retina-scale sources and the personal “About me” slide omitted from the essay sequence.
- 2026-07-26: Rendered the 43-page dark PDF into 3840×2160 lossless PNG sources and mapped 42 pages into the essay. The personal slide is omitted; the dark deck's combined event-pattern and append/flush material is folded into the adjacent transcript entries while original slide numbers and timestamps remain visible.
- 2026-07-26: Replaced the talk's theme-filtered raster path with responsive Astro images at 712px and 1424px, WebP quality 95. The live article contains 42 entries and 42 slide images, omits slide 2, uses no slide filter, has no horizontal overflow, and reports no console warnings or errors. Representative title, diagram, Rust-code, consumer, and reliability slides passed source and browser visual inspection.
- 2026-07-26: Astro check completed with zero errors, all eight Chrome E2E tests passed, and the production build completed successfully. The obsolete soft WebP set and PDF render intermediates were moved to Trash and remain recoverable. The post remains `draft: true`.
- 2026-07-26: Started consolidating the title artwork so the direct slide 01 export becomes the article cover and the reading sequence begins with slide 03.
- 2026-07-26: Received an updated dark PDF. Started a fresh lossless render and a configurable padded-canvas token pass using `#14151d` in dark mode.
- 2026-07-26: Re-rendered all 43 updated PDF pages at 3840×2160 and replaced the 42 retained sources. The updated slide 01 remains the cover, the personal slide and repeated title slide remain outside the reading sequence, and slide 03 starts the 41-entry essay flow.
- 2026-07-26: Added `--slide-bg-padding-color-light` and `--slide-bg-padding-color-dark` as global override points. Dark slide frames and image canvases now resolve to `#14151d`; light mode retains `#fcfcfa`.
- 2026-07-26: Live browser validation confirmed the updated 800×450 cover, 41 slide images, slide 03 as the first entry, `rgb(20, 21, 29)` padded canvases, zero horizontal overflow, and a clean console. Astro check completed with zero errors, all eight E2E tests passed, and the production build succeeded. The post remains `draft: true`.
- 2026-07-26: Verified `A series of unstoppable events presentation - dark - updated.pdf` as the explicit source file. Its 43-page, 13,532,931-byte contents and SHA-256 hash match the PDF used for the current 3840×2160 slide renders, so the existing 42 mapped assets already represent this exact file.
- 2026-07-26: Started replacing the single dark padding color with a per-slide value sampled from each image's perimeter, keeping the result explicit and configurable in the talk metadata.
- 2026-07-26: Sampled a 24px perimeter around every 3840×2160 slide. All 42 exports resolve to the same dominant canvas color, `#181822`; 41 are fully uniform and slide 15 retains that color across 63.91% of its artwork-intersecting perimeter. Kept one configurable token to avoid duplicating identical metadata across every talk step.
- 2026-07-26: Updated `--slide-bg-padding-color-dark` to the sampled `#181822` and covered the token plus computed frame color in E2E. Live Browser inspection confirmed the first slide and artwork-edge slide 15 both resolve their frame and image canvas to `rgb(24, 24, 34)`, with 41 entries, slide 03 first, zero horizontal overflow, and a clean console. Astro check, all eight E2E tests, and the production build passed; the post remains `draft: true`.

## Guardrails

- Keep talk-derived claims traceable to transcript timestamps and slides.
- Label editorial additions so readers can distinguish spoken material from later explanation.
- Preserve the talk's order and conclusions while condensing verbal repetition and correcting obvious ASR errors.
- Do not publish or change `draft` to `false` without explicit approval.
- Preserve unrelated worktree changes.
