<script>
	// The opening "Did this prediction come true?" quiz, right after the intro.
	// Two full-width midnight bands in the page flow. Answering one slams a stamp across the quote
	// ("This prediction / Never happened" in light gray, or "Came true" in plum).
	// The second band unlocks after the first answer, and the rest of the story (see Index.svelte)
	// unlocks after the second.
	// Every word on screen is a field in the {.opener} block of the story doc (see EDITING.md).
	//
	// Audio: quiz/<id>-q.mp3 for the question and quiz/<id>-<panelist-slug>.mp3 for the answer, on the
	// separate audio site (same names as the end quiz; see src/utils/audio.svelte.js).
	// A clip that can't load shows a dimmed button with `coming_soon`.
	import { md } from "$utils/story.js";
	import {
		player,
		toggle,
		stop as stopAudio,
		probe,
		quizClip
	} from "$utils/audio.svelte.js";

	let {
		title = "Answer two quiz questions to continue with the story!",
		ask = "Did this prediction come true?",
		yes = "Came true",
		no = "Never happened",
		hint = "Answer to keep reading",
		asked = "Peter Sagal asked,",
		answered = "answered",
		stamp_label = "This prediction",
		stamp_yes = "Came true",
		stamp_no = "Never happened",
		guessed = "You guessed",
		bridge = "Try again!",
		bridge_note = "Here’s another one.",
		sources_label = "Sources:",
		lock = "Answer to keep reading",
		coming_soon = "Audio unavailable",
		skip = "Skip quiz",
		questions = [],
		opened = false,
		ondone = () => {}
	} = $props();

	const isTrue = (q) =>
		/^(yes|true|y)$/i.test(String(q.came_true || "").trim());
	const qs = $derived((questions || []).filter((q) => q && q.question));
	let picks = $state([]);
	const picked = (k) => picks[k] === "yes" || picks[k] === "no";
	// "Skip quiz" opens everything without answering (handy while editing the page)
	let skipped = $state(false);
	// already unlocked earlier in this visit (reload, or Back from a link): open everything
	$effect(() => {
		if (opened) skipped = true;
	});
	const unlocked = (k) => skipped || k === 0 || picked(k - 1);
	const allDone = $derived(qs.length > 0 && qs.every((_, k) => picked(k)));
	$effect(() => {
		if (allDone || skipped) ondone();
	});

	function choose(k, v) {
		if (picked(k)) return;
		stopAudio();
		picks[k] = v;
	}

	// a "Panelist " prefix in the doc is left out of the file name: 2004-07-17-charlie-pierce.mp3
	const src = (q, who) => quizClip(q.id, who);
	$effect(() => {
		for (const q of qs) {
			probe(src(q));
			probe(src(q, q.panelist));
		}
	});
</script>

{#snippet play(s, label)}
	<button
		class="pb"
		class:on={player.playing === s}
		class:off={player.missing[s]}
		aria-label={player.missing[s] ? coming_soon : label}
		title={player.missing[s] ? coming_soon : ""}
		onclick={() => toggle(s)}
	>
		{#if player.playing === s}
			<svg viewBox="0 0 10 10" aria-hidden="true"
				><path d="M1 0h3v10H1zM6 0h3v10H6z" /></svg
			>
		{:else}
			<svg viewBox="0 0 10 10" aria-hidden="true"
				><path d="M1 0l9 5-9 5z" /></svg
			>
		{/if}
	</button>
{/snippet}

<div class="opener">
	{#if skip && !allDone && !skipped}
		<div class="skiprow">
			<button
				class="skip"
				onclick={() => {
					stopAudio();
					skipped = true;
				}}>{skip}</button
			>
		</div>
	{/if}
	{#if title && qs.length}
		<div class="head">
			<h2>{@html md(title)}</h2>
			<!-- points down at the first question's answer buttons -->
			<svg class="arrow" viewBox="0 0 120 110" aria-hidden="true">
				<path d="M8 14 C 60 4, 104 30, 92 92" />
				<path d="M74 76 L 92 96 L 106 72" />
			</svg>
		</div>
	{/if}
	{#each qs as q, k}
		{@const done = picked(k)}
		{@const came = isTrue(q)}
		<div class="part" class:locked={!unlocked(k)} inert={!unlocked(k)}>
			{#if k > 0}
				<p class="bridge">
					{@html md(bridge)}{#if bridge_note}<small
							>{@html md(bridge_note)}</small
						>{/if}
				</p>
			{/if}

			<section
				class="band"
				class:shake={done}
				aria-label={q.question}
				aria-live="polite"
			>
				<div class="in">
					<div class="col-q">
						<div class="lab">
							{asked}
							{q.aired}
							{@render play(src(q), "Play the question")}
						</div>
						<p class="q">{@html md(q.question)}</p>
					</div>

					<div>
						<div class="ans" class:hit={done}>
							<div class="lab">
								{q.panelist}
								{answered}
								{@render play(src(q, q.panelist), "Play the answer")}
							</div>
							<p>{@html md(q.prediction)}</p>
							{#if done}
								<span class="ring" class:yes={came} class:no={!came}></span>
								<div class="over" class:yes={came} class:no={!came}>
									<div class="stamp">
										<div class="lab">{stamp_label}</div>
										<div class="word">{came ? stamp_yes : stamp_no}</div>
									</div>
								</div>
							{/if}
						</div>
					</div>

					{#if done}
						<div class="res fade">
							{#if came && q.wait}<span class="when">{q.wait}</span>{/if}
							<div class="guess">
								{guessed} “{(picks[k] === "yes" ? yes : no).toLowerCase()}”
							</div>
						</div>
					{:else}
						<div>
							<p class="ask">{@html md(ask)}</p>
							<div class="chs">
								<button class="choice y" onclick={() => choose(k, "yes")}
									>{yes}</button
								>
								<button class="choice n" onclick={() => choose(k, "no")}
									>{no}</button
								>
							</div>
							{#if hint}<p class="hint">{hint}</p>{/if}
						</div>
					{/if}
				</div>
			</section>

			{#if done && (q.explanation || q.sources || q.after)}
				<div class="below fade">
					{#if q.explanation}<p>{@html md(q.explanation)}</p>{/if}
					{#if q.sources}<p class="srcs">
							{sources_label}
							{@html md(q.sources)}
						</p>{/if}
					{#if q.after}<p class="big">{@html md(q.after)}</p>{/if}
				</div>
			{/if}
		</div>
	{/each}
	{#if !allDone && !skipped && lock}<p class="lockmsg">{lock}</p>{/if}
</div>

<style>
	/* Colors: the story's midnight, beige, lavender and cornflower, plus two with one job each:
	   plum = came true (as in the squares and scatter charts), light gray = never happened. */
	.opener {
		--gray: #d3d3d3;
		--plum: var(--exact);
		margin: 48px 0 0;
	}
	button {
		font: inherit;
		color: inherit;
		cursor: pointer;
	}
	button:focus-visible {
		outline: 3px solid var(--line);
		outline-offset: 2px;
	}
	.part {
		transition:
			filter 0.5s,
			opacity 0.5s;
	}
	.part.locked {
		filter: blur(4px);
		opacity: 0.4;
		pointer-events: none;
		user-select: none;
	}

	/* the band */
	.band {
		background: var(--ink);
		color: var(--card);
		position: relative;
		/* the tilted stamp can poke past the screen edge on small phones */
		overflow-x: clip;
	}
	.in {
		max-width: 1240px;
		margin: 0 auto;
		padding: 18px max(4vw, 16px);
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr) minmax(0, 0.8fr);
		gap: 22px;
		align-items: center;
		min-height: 170px;
	}
	.lab {
		font: 800 11px/1.2 var(--sans);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.col-q .lab {
		color: var(--gray);
	}
	.q {
		font: 700 clamp(17px, 1.7vw, 20px) / 1.28 var(--sans);
		margin: 8px 0 0;
		text-wrap: balance;
	}
	.ans {
		background: var(--card);
		color: var(--ink);
		padding: 12px 14px;
		border-radius: 4px;
		position: relative;
	}
	.ans p {
		font: 400 clamp(15.5px, 1.45vw, 17.5px) / 1.4 var(--serif);
		margin: 6px 0 0;
	}
	.ask {
		font: 800 15px/1.2 var(--sans);
		margin: 0 0 10px;
	}
	.chs {
		display: grid;
		gap: 8px;
	}
	.choice,
	.choice:hover,
	.choice:disabled {
		font: 800 15px/1 var(--sans);
		border-radius: 999px;
		padding: 12px 16px;
		min-height: 44px;
		display: flex;
		justify-content: space-between;
		align-items: center;
		border: 2px solid var(--card);
		transition: transform 0.12s;
		opacity: 1;
	}
	.choice.y {
		background: var(--card);
		color: var(--ink);
	}
	.choice.n {
		background: transparent;
		color: var(--card);
	}
	.choice:hover {
		transform: translateX(4px);
	}
	.choice::after {
		content: "→";
	}
	.hint {
		font: 600 12px/1 var(--sans);
		color: var(--gray);
		margin: 10px 0 0;
		text-align: center;
	}

	/* play buttons */
	.pb,
	.pb:hover {
		flex: none;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		border: 2px solid var(--line);
		background: transparent;
		display: grid;
		place-items: center;
		padding: 0;
	}
	.pb svg {
		width: 9px;
		height: 9px;
		fill: var(--line);
		margin-left: 2px;
	}
	.pb.on {
		background: var(--line);
	}
	.pb.on svg {
		fill: var(--card);
		margin-left: 0;
	}
	.pb.off {
		opacity: 0.4;
		cursor: default;
	}

	/* the stamp */
	.yes {
		--o: var(--plum);
		--oi: var(--card);
	}
	.no {
		--o: var(--gray);
		--oi: var(--ink);
	}
	.over {
		position: absolute;
		inset: -10px -16px;
		display: grid;
		place-items: center;
		z-index: 2;
		pointer-events: none;
	}
	.stamp {
		background: var(--o);
		color: var(--oi);
		border: 5px solid var(--ink);
		outline: 3px solid var(--o);
		padding: 6px 16px 8px;
		transform: rotate(-5deg);
		box-shadow: 0 18px 40px rgba(0, 0, 0, 0.4);
		text-align: center;
		animation: slam 0.8s cubic-bezier(0.3, 0, 0.3, 1) both;
	}
	.stamp .lab {
		justify-content: center;
	}
	.word {
		font: 900 clamp(30px, 3.4vw, 48px) / 0.9 var(--sans);
		letter-spacing: -0.02em;
		text-transform: uppercase;
	}
	@keyframes slam {
		0% {
			transform: rotate(-40deg) scale(6);
			opacity: 0;
		}
		45% {
			transform: rotate(-2deg) scale(0.82);
			opacity: 1;
		}
		60% {
			transform: rotate(-8deg) scale(1.14);
		}
		75% {
			transform: rotate(-4deg) scale(0.95);
		}
		88% {
			transform: rotate(-6deg) scale(1.03);
		}
		100% {
			transform: rotate(-5deg) scale(1);
			opacity: 1;
		}
	}
	.ring {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		pointer-events: none;
		z-index: 1;
		animation: ring 0.8s 0.34s ease-out both;
	}
	@keyframes ring {
		from {
			box-shadow: 0 0 0 0 var(--o);
			opacity: 1;
		}
		to {
			box-shadow: 0 0 0 70vw var(--o);
			opacity: 0;
		}
	}
	.shake {
		animation:
			shake 0.65s 0.34s both,
			flash 0.5s 0.34s both;
	}
	@keyframes shake {
		10% {
			transform: translate(-14px, 6px) rotate(-0.4deg);
		}
		25% {
			transform: translate(12px, -6px) rotate(0.4deg);
		}
		40% {
			transform: translate(-9px, 4px);
		}
		55% {
			transform: translate(7px, -3px);
		}
		70% {
			transform: translate(-4px, 2px);
		}
		85% {
			transform: translate(2px, -1px);
		}
	}
	@keyframes flash {
		30% {
			background: #3a4a66;
		}
	}
	.ans.hit {
		animation: squish 0.5s 0.34s both;
	}
	@keyframes squish {
		25% {
			transform: scale(0.94, 0.9);
		}
		60% {
			transform: scale(1.02);
		}
	}

	/* after the stamp */
	.when {
		display: inline-block;
		font: 800 13px/1 var(--sans);
		background: var(--plum);
		color: var(--card);
		padding: 7px 10px;
		border-radius: 3px;
		margin-bottom: 10px;
	}
	.guess {
		font: 600 16px/1.3 var(--sans);
		color: var(--gray);
	}
	.fade {
		opacity: 0;
		animation: up 0.45s 1.1s ease forwards;
	}
	.below.fade {
		animation-delay: 1.3s;
	}
	@keyframes up {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	.below {
		max-width: 660px;
		margin: 22px auto 0;
		padding: 0 20px;
	}
	.below p {
		margin: 0 0 1em;
	}
	.below .big {
		font: 700 clamp(20px, 2.2vw, 24px) / 1.3 var(--sans);
		margin: 1.2em 0;
	}
	.srcs {
		font: 500 14px/1.4 var(--sans);
	}
	.srcs :global(a) {
		margin-right: 6px;
	}

	.bridge {
		font: 800 clamp(22px, 2.6vw, 28px) / 1.2 var(--sans);
		text-align: center;
		margin: 72px auto 22px;
		padding: 0 20px;
	}
	.bridge small {
		display: block;
		font: 600 14px/1.3 var(--sans);
		margin-top: 8px;
	}
	/* the call to action above the first question, with an arrow down to its answers */
	.head {
		max-width: 1240px;
		margin: 0 auto 4px;
		padding: 0 max(4vw, 16px);
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr) minmax(0, 0.8fr);
		gap: 22px;
		align-items: end;
	}
	.head h2 {
		grid-column: 1 / 3;
		font: 900 clamp(28px, 3.6vw, 46px) / 1.08 var(--sans);
		letter-spacing: -0.01em;
		color: var(--ink);
		margin: 0;
		text-wrap: balance;
	}
	.arrow {
		width: 110px;
		height: auto;
		justify-self: center;
		margin-right: 40px;
		fill: none;
		stroke: var(--ink);
		stroke-width: 6;
		stroke-linecap: round;
		stroke-linejoin: round;
		animation: nudge 1.4s ease-in-out infinite;
	}
	@keyframes nudge {
		50% {
			transform: translateY(6px);
		}
	}
	.skiprow {
		max-width: 1240px;
		margin: 0 auto 6px;
		padding: 0 max(4vw, 16px);
		text-align: right;
	}
	.skip,
	.skip:hover {
		background: transparent;
		border: 0;
		padding: 4px 0;
		font: 600 13px/1.2 var(--sans);
		color: var(--ink);
		text-decoration: underline;
		text-decoration-color: var(--line);
		text-underline-offset: 3px;
	}
	.lockmsg {
		text-align: center;
		font: 700 14px/1.3 var(--sans);
		margin: 18px auto 0;
	}

	@media (max-width: 760px) {
		.head {
			grid-template-columns: 1fr;
			justify-items: center;
			text-align: center;
			gap: 6px;
		}
		.head h2 {
			grid-column: auto;
		}
		.arrow {
			width: 56px;
			margin: 0;
			transform: rotate(35deg);
			animation: none;
		}
		.in {
			grid-template-columns: 1fr;
			gap: 14px;
		}
		.chs {
			grid-template-columns: 1fr 1fr;
		}
		.stamp {
			padding: 5px 12px 7px;
			border-width: 4px;
		}
		.word {
			font-size: 32px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.stamp,
		.ring,
		.shake,
		.ans.hit,
		.arrow,
		.fade {
			animation-duration: 0.01s;
			animation-delay: 0s;
		}
	}
</style>
