/** Limit scroll positions to the document during Safari's bounce at either end. */
function scrollPosition() {
	const end = document.documentElement.scrollHeight - window.innerHeight;
	return Math.max(0, Math.min(window.scrollY, end));
}

export function bindReadingControls(controls: HTMLElement) {
	const mobile = matchMedia("(max-width: 699px)");
	const top = controls.querySelector<HTMLButtonElement>("#to-top-btn");
	const trigger = controls.querySelector<HTMLButtonElement>(".reader-expand");
	const hero = document.getElementById("blog-hero");
	const listeners = new AbortController();
	const { signal } = listeners;

	function showTop(show: boolean) {
		if (!top || top.dataset.show === String(show)) return;
		top.dataset.show = String(show);
		top.tabIndex = show ? 0 : -1;
	}

	const observer = hero && new IntersectionObserver(([entry]) => showTop(!entry.isIntersecting));
	if (hero) observer?.observe(hero);

	let anchor = scrollPosition();
	function expand() {
		controls.removeAttribute("data-compact");
		anchor = scrollPosition();
	}

	function onScroll() {
		if (!hero) showTop(window.scrollY > 320);
		if (!mobile.matches) return;

		const y = scrollPosition();
		if (controls.querySelector(":focus-visible, .speed-popover[data-open=true]")) {
			anchor = y;
			return;
		}

		// Keep the controls compact while the reader scrolls back a few lines.
		if (controls.hasAttribute("data-compact")) {
			anchor = Math.max(anchor, y);
			if (y <= 12 || anchor - y >= window.innerHeight / 3) expand();
		} else {
			anchor = Math.min(anchor, y);
			if (y - anchor >= 36) {
				controls.setAttribute("data-compact", "");
				anchor = y;
			}
		}
	}

	trigger?.addEventListener("click", (event) => {
		expand();
		if (event.detail === 0) {
			const first = controls.querySelector<HTMLButtonElement>(".reader-pill-btn:not([hidden])");
			first?.focus({ preventScroll: true });
		}
	}, { signal });
	mobile.addEventListener("change", expand, { signal });
	window.addEventListener("scroll", onScroll, { passive: true, signal });
	onScroll();

	return () => {
		listeners.abort();
		observer?.disconnect();
	};
}
