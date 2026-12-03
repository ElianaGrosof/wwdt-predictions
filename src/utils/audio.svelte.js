// Audio for the story: where the clips live, and one shared player.
//
// The clips are hosted on their own site (Code/wwdt-audio), so they can be taken down
// without touching the story. Set VITE_AUDIO_BASE to use another host (for example a
// local copy while developing); with nothing set, the production host below is used.
// If the host is gone, buttons dim and say the audio is unavailable; the story still works.

const DEFAULT_AUDIO_BASE = "https://wwdt-predictions-audio.netlify.app";

export const AUDIO_BASE = (
	import.meta.env.VITE_AUDIO_BASE || DEFAULT_AUDIO_BASE
).replace(/\/+$/, "");

/** Full URL for a clip path such as "intro-question.mp3" or "quiz/2004-07-17-q.mp3". */
export const audioUrl = (path) =>
	`${AUDIO_BASE}/${String(path).replace(/^\/+/, "")}`;

/** "Roy Blount Jr." -> "roy-blount-jr"; a leading "Panelist " (as in the doc) is dropped. */
export const slug = (s = "") =>
	s
		.replace(/^\s*panelist\s+/i, "")
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/[^a-z]+/g, "-")
		.replace(/^-|-$/g, "");

/** Quiz clips: <air date>-q.mp3 for the question, <air date>-<panelist>.mp3 for an answer. */
export const quizClip = (id, who) =>
	audioUrl(`quiz/${id}-${who ? slug(who) : "q"}.mp3`);

// One player for the whole page, so only one clip ever plays at a time,
// whether it was started from the story text, the opener quiz or the end quiz.
export const player = $state({ playing: "", progress: 0, missing: {} });

let audio;
function el() {
	if (audio) return audio;
	audio = new Audio();
	audio.preload = "none";
	audio.addEventListener("timeupdate", () => {
		player.progress = audio.duration ? audio.currentTime / audio.duration : 0;
	});
	audio.addEventListener("ended", () => {
		player.playing = "";
		player.progress = 0;
	});
	// paused from outside (lock screen, headphones, another tab's media controls).
	// Switching clips also fires "pause" for the old one, after the new one has started:
	// only reset if nothing is playing now.
	audio.addEventListener("pause", () => {
		if (audio.paused && !audio.ended) player.playing = "";
	});
	audio.addEventListener("error", () => {
		const src = audio.getAttribute("src");
		if (src) player.missing[src] = true;
		player.playing = "";
	});
	return audio;
}

/** Stop whatever is playing and rewind it (used when moving on, e.g. to the next quiz question). */
export function stop() {
	if (audio) {
		audio.pause();
		try {
			audio.currentTime = 0;
		} catch {}
	}
	player.playing = "";
	player.progress = 0;
}

/**
 * Play `src`, or pause it if it is the clip playing now; playing a paused clip again resumes it.
 * Call it straight from a click (iOS needs that).
 */
export function toggle(src) {
	if (player.missing[src]) return;
	const a = el();
	if (player.playing === src) {
		a.pause();
		player.playing = "";
		return;
	}
	const same = a.getAttribute("src") === src && !a.ended;
	a.pause();
	if (!same) {
		a.src = src;
		player.progress = 0;
	}
	player.playing = src;
	a.play().catch((err) => {
		// A failed load also fires "error" above. AbortError means another clip took over.
		if (player.playing === src) player.playing = "";
		if (err?.name === "NotSupportedError") player.missing[src] = true;
	});
}

// Checks, once per clip, whether it can load, so missing clips can be dimmed ahead of time.
const probed = new Set();
export function probe(src) {
	if (typeof Audio === "undefined" || probed.has(src)) return;
	probed.add(src);
	const p = new Audio();
	p.preload = "metadata";
	p.onerror = () => (player.missing[src] = true);
	p.onloadedmetadata = () => {
		player.missing[src] = false;
		p.onerror = null;
		p.removeAttribute("src");
		p.load(); // stop downloading once we know it's there
	};
	p.src = src;
}
