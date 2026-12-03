// Wires up every {play:clip} button inside a node to the page-wide player (src/utils/audio.svelte.js):
// one clip plays at a time, a progress bar fills while it plays, and a clip that can't load
// dims its button and says the audio is unavailable.
import { player, toggle, probe } from "$utils/audio.svelte.js";

const PLAY = '<path d="M1 0l9 5-9 5z"/>';
const PAUSE = '<path d="M1 0h3v10H1zM6 0h3v10H6z"/>';

export default function audioButtons(
	node,
	{ unavailable = "Audio unavailable" } = {}
) {
	// One listener on the story, so buttons rendered later (in step cards, after the gate opens) work too.
	const all = () => [...node.querySelectorAll(".play[data-src]")];
	all().forEach((btn) => probe(btn.dataset.src));
	const onClick = (e) => {
		const btn = e.target.closest?.(".play[data-src]");
		if (btn && node.contains(btn) && !btn.disabled) toggle(btn.dataset.src);
	};
	node.addEventListener("click", onClick);

	const stopSync = $effect.root(() => {
		$effect(() => {
			for (const btn of all()) {
				const src = btn.dataset.src;
				const on = player.playing === src;
				const gone = player.missing[src] === true;
				btn.classList.toggle("playing", on);
				btn.disabled = gone;
				btn.title = gone ? unavailable : "";
				btn.setAttribute(
					"aria-label",
					gone ? unavailable : on ? "Pause audio clip" : "Play audio clip"
				);
				btn.querySelector(".t").textContent = gone
					? unavailable
					: on
						? "Pause"
						: "Play";
				btn.querySelector(".ic svg").innerHTML = on ? PAUSE : PLAY;
				btn.querySelector(".bar").style.width = on
					? player.progress * 100 + "%"
					: "0";
			}
		});
	});

	return {
		destroy() {
			stopSync();
			node.removeEventListener("click", onClick);
		}
	};
}
