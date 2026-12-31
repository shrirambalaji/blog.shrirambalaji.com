import { play, setEnabled, type PlayOptions } from "cuelume";

export type AnimSpeed = 1 | 2 | 0.5 | 0;

export const ANIM_SPEEDS: readonly AnimSpeed[] = [1, 2, 0.5, 0];
// Default 1x matches the relaxed previous 0.5x; 2x matches the previous 1x; 0.5x steps down to 0.25x.
export const BASE_ANIM_RATE = 0.5;

const SOUND_KEY = "sound-muted";
const SPEED_KEY = "anim-speed";
const SOUND_EVENT = "reader-sound-change";
const MOTION_EVENT = "reader-motion-change";

const reducedMotionQuery = () =>
	typeof window !== "undefined" && typeof window.matchMedia === "function"
		? window.matchMedia("(prefers-reduced-motion: reduce)")
		: null;

export function parseAnimSpeed(raw: string | null | undefined): AnimSpeed | null {
	if (raw === "0") return 0;
	if (raw === "0.5") return 0.5;
	if (raw === "1") return 1;
	if (raw === "2") return 2;
	return null;
}

export function getAnimSpeed(): AnimSpeed {
	if (typeof document === "undefined") return 1;
	const attr = parseAnimSpeed(document.documentElement.dataset.animSpeed);
	if (attr !== null) return attr;
	try {
		const stored = parseAnimSpeed(localStorage.getItem(SPEED_KEY));
		if (stored !== null) return stored;
	} catch {
		// Ignore storage access errors in restricted environments.
	}
	return 1;
}

export function getEffectiveSpeed(speed: AnimSpeed = getAnimSpeed()): number {
	return speed === 0 ? 0 : speed * BASE_ANIM_RATE;
}

export function isMotionDisabled(): boolean {
	return getAnimSpeed() === 0;
}

export function scaleMs(ms: number): number {
	const rate = getEffectiveSpeed();
	if (rate === 0) return 0;
	return ms / rate;
}

export function isSoundMuted(): boolean {
	if (typeof document === "undefined") return false;
	if (document.documentElement.hasAttribute("data-sound-muted")) return true;
	try {
		return localStorage.getItem(SOUND_KEY) === "true";
	} catch {
		return false;
	}
}

export function syncSoundEngine(): boolean {
	const muted = isSoundMuted();
	setEnabled(!muted);
	return muted;
}

export function setSoundMuted(muted: boolean): void {
	if (typeof document === "undefined") return;
	document.documentElement.toggleAttribute("data-sound-muted", muted);
	setEnabled(!muted);
	try {
		localStorage.setItem(SOUND_KEY, String(muted));
	} catch {
		// Ignore storage access errors.
	}
	document.dispatchEvent(new CustomEvent(SOUND_EVENT, { detail: { muted } }));
}

export function toggleSoundMuted(): boolean {
	const next = !isSoundMuted();
	setSoundMuted(next);
	return next;
}

export function setAnimSpeed(speed: AnimSpeed): void {
	if (typeof document === "undefined") return;
	document.documentElement.dataset.animSpeed = String(speed);
	document.documentElement.style.setProperty("--anim-speed", String(getEffectiveSpeed(speed)));
	try {
		localStorage.setItem(SPEED_KEY, String(speed));
	} catch {
		// Ignore storage access errors.
	}
	document.dispatchEvent(new CustomEvent(MOTION_EVENT, { detail: { speed } }));
}

export function cycleAnimSpeed(): AnimSpeed {
	const current = getAnimSpeed();
	const idx = ANIM_SPEEDS.indexOf(current);
	const next = ANIM_SPEEDS[(idx + 1) % ANIM_SPEEDS.length] ?? 1;
	setAnimSpeed(next);
	return next;
}

export const playSound: typeof play = ((
	sound: Parameters<typeof play>[0],
	options?: PlayOptions,
) => {
	if (syncSoundEngine()) return;
	return play(sound as never, options);
}) as typeof play;

export function playDiagramTap() {
	playSound("tap", { theme: "press", volume: 0.32 });
}

// A reader can scroll past a diagram before its animation finishes.
export function playDiagramArrival(figure: Element) {
	if (document.hidden || !figure.isConnected) return;
	const { top, bottom } = figure.getBoundingClientRect();
	if (bottom > 0 && top < window.innerHeight && bottom > top) {
		playSound("type", { emphasis: "subtle", volume: 0.28 });
	}
}

export function onMotionChange(
	callback: (speed: AnimSpeed) => void,
	signal?: AbortSignal,
): () => void {
	if (typeof document === "undefined") return () => {};
	const onCustom = (event: Event) => {
		const detail = (event as CustomEvent<{ speed?: AnimSpeed }>).detail;
		callback(detail?.speed ?? getAnimSpeed());
	};
	document.addEventListener(MOTION_EVENT, onCustom, { signal });

	const mql = reducedMotionQuery();
	const onSystem = () => {
		let hasStored = false;
		try {
			hasStored = parseAnimSpeed(localStorage.getItem(SPEED_KEY)) !== null;
		} catch {
			hasStored = false;
		}
		if (!hasStored) {
			const speed: AnimSpeed = mql?.matches ? 0 : 1;
			document.documentElement.dataset.animSpeed = String(speed);
			document.documentElement.style.setProperty("--anim-speed", String(getEffectiveSpeed(speed)));
			callback(speed);
		}
	};
	mql?.addEventListener("change", onSystem, { signal });

	return () => {
		document.removeEventListener(MOTION_EVENT, onCustom);
		mql?.removeEventListener("change", onSystem);
	};
}

export function onSoundChange(
	callback: (muted: boolean) => void,
	signal?: AbortSignal,
): () => void {
	if (typeof document === "undefined") return () => {};
	const handler = (event: Event) => {
		const detail = (event as CustomEvent<{ muted?: boolean }>).detail;
		callback(detail?.muted ?? isSoundMuted());
	};
	document.addEventListener(SOUND_EVENT, handler, { signal });
	return () => document.removeEventListener(SOUND_EVENT, handler);
}

// Sync initial cuelume enabled state as soon as this module loads.
if (typeof document !== "undefined") {
	syncSoundEngine();
}
