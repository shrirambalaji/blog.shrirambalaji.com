import { playDiagramTap } from "@/utils/reader-prefs";

export function bindPlayback(root: HTMLElement, start: () => void, signal: AbortSignal) {
	const button = root.querySelector<HTMLButtonElement>(".playback")!;
	const label = button.querySelector("span")!;
	let paused: Animation[] = [];

	function setLabel(text: "Play" | "Pause" | "Replay") {
		label.textContent = text;
		button.classList.toggle("running", text === "Pause");
		paused = [];
	}

	button.disabled = false;
	button.addEventListener("click", () => {
		playDiagramTap();
		if (button.classList.contains("running")) {
			setLabel("Play");
			paused = root.getAnimations({ subtree: true }).filter((animation) =>
				animation.playState === "running" && !(animation instanceof CSSTransition),
			);
			for (const animation of paused) animation.pause();
		} else if (paused.length) {
			for (const animation of paused) animation.play();
			setLabel("Pause");
		} else {
			start();
		}
	}, { signal });

	return setLabel;
}
