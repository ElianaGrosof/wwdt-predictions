<script>
	// "Which predictions came true?" quiz at the end of the story.
	// Questions come from src/data/quiz.json: every question where at least one panelist's
	// prediction came true (exact, close or partial) and at least two panelists answered.
	// Each visit draws `count` questions at random. A pick counts as right if that prediction came true at all.
	// Points: an exact or close prediction is worth 2, a partly correct one 1, one that never happened 0.
	// The quiz's maximum is the sum of the best answer's points on each drawn question.
	// Every word on screen is a field in the {.quiz} block of the story doc.
	//
	// Audio: clips live on the separate audio site (see src/utils/audio.svelte.js), named by the question id:
	//   quiz/2022-04-09-q.mp3              the question
	//   quiz/2022-04-09-alonzo-bodden.mp3  a panelist's answer (name in lowercase, letters and dashes only)
	// A button whose clip can't load is dimmed and shows `coming_soon` on hover.
	import { onMount } from "svelte";
	import {
		player,
		toggle,
		stop as stopAudio,
		probe,
		quizClip
	} from "$utils/audio.svelte.js";
	import {
		md,
		days,
		estimatedTapingDate,
		gapText,
		fmtLong,
		parse
	} from "$utils/story.js";
	import pool from "$data/quiz.json";

	let {
		title = "Your turn: which predictions came true?",
		count = 10,
		aired = "Aired",
		question = "Question",
		of = "of",
		score = "Score",
		right = "Right!",
		right_partial = "Partly right!",
		point = "point",
		points = "points",
		wrong = "Not quite. That one never happened.",
		two_true = "Two of these came true.",
		all_true = "All of these came true.",
		stamp_true = "Came true!",
		stamp_partial = "Partly true!",
		stamp_none = "Never happened",
		tag_true = "Came true,",
		tag_partial = "Partly came true,",
		later = "later",
		prediction = "’s prediction",
		next = "Next question →",
		back = "← Back",
		finish = "See your score →",
		final = "Final score",
		play_again = "Play again",
		coming_soon = "Audio unavailable",
		end_high = "You belong on the panel.",
		end_good = "Better than most panelists.",
		end_mid = "About as good as the panel.",
		end_low = "Don’t quit your day job. Neither did they.",
		exclude = []
	} = $props();

	const n = $derived(Math.max(1, Math.min(+count || 10, 30)));
	let qs = $state([]);
	let i = $state(0);
	let picks = $state([]);
	let box;

	const shuffle = (a) => {
		a = a.slice();
		for (let k = a.length - 1; k > 0; k--) {
			const j = Math.floor(Math.random() * (k + 1));
			[a[k], a[j]] = [a[j], a[k]];
		}
		return a;
	};
	function draw() {
		const skip = new Set((exclude || []).map((x) => String(x).trim()));
		qs = shuffle(pool.filter((q) => !skip.has(q.id)))
			.slice(0, n)
			.map((q) => ({ ...q, answers: shuffle(q.answers) }));
		picks = qs.map(() => null);
		i = 0;
	}
	// Drawn in the browser, so every visit gets a fresh set.
	onMount(draw);

	const ok = (a) => a.m !== "n";
	const pts = (a) => (a.m === "e" ? 2 : a.m === "p" ? 1 : 0);
	const ptsText = (k) => `${k} ${k === 1 ? point : points}`;
	const results = $derived(
		picks.map((p, k) => (p === null ? null : ok(qs[k].answers[p])))
	);
	const total = $derived(
		picks.reduce((t, p, k) => t + (p === null ? 0 : pts(qs[k].answers[p])), 0)
	);
	const max = $derived(
		qs.reduce((t, q) => t + Math.max(...q.answers.map(pts)), 0)
	);
	const done = $derived(qs.length > 0 && i >= qs.length);
	const cur = $derived(qs[i]);
	const pick = $derived(picks[i] ?? null);

	// "2022-04" and "2022" are month- and year-precision dates: use the 15th and July 1, as elsewhere in the story.
	const full = (d) =>
		d.length === 4 ? d + "-07-01" : d.length === 7 ? d + "-15" : d;
	const wait = (q, a) => {
		const g = days(estimatedTapingDate(q.a), full(a.b));
		return g <= 0
			? "the same day"
			: gapText(g)
					.replace(/^About /, "about ")
					.replace(/^(\D)/, (c) => c.toLowerCase()) +
					" " +
					later;
	};
	const endLine = (s) => {
		const r = max ? s / max : 0;
		return r >= 0.9
			? end_high
			: r >= 0.6
				? end_good
				: r >= 0.3
					? end_mid
					: end_low;
	};
	const extra = (q) => {
		const t = q.answers.filter(ok).length;
		return t === q.answers.length ? all_true : t > 1 ? two_true : "";
	};

	function choose(j) {
		if (pick !== null) return;
		picks[i] = j;
	}
	function go(d) {
		stopAudio();
		i += d;
		box?.scrollIntoView({
			block: "start",
			behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
				? "auto"
				: "smooth"
		});
	}
	function again() {
		stopAudio();
		draw();
		box?.scrollIntoView({ block: "start" });
	}

	// Audio: one clip at a time, page-wide. Clips for the question on screen are checked as it appears.
	const src = (q, who) => quizClip(q.id, who);
	$effect(() => {
		if (!cur) return;
		probe(src(cur));
		cur.answers.forEach((a) => probe(src(cur, a.who)));
	});
</script>

{#snippet play(s, big)}
	<button
		class="pb"
		class:big
		class:on={player.playing === s}
		class:off={player.missing[s]}
		aria-label={player.missing[s]
			? coming_soon
			: player.playing === s
				? "Pause clip"
				: "Play clip"}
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

{#snippet squares()}
	<div class="sq" aria-hidden="true">
		{#each results as r, k}
			<i class:r={r === true} class:w={r === false} class:cur={k === i && !done}
				>{r === true ? "✓" : r === false ? "✗" : ""}</i
			>
		{/each}
	</div>
{/snippet}

<section class="quiz" bind:this={box} aria-label="Quiz">
	<div class="hd"><h2>{@html md(title)}</h2></div>

	<div class="bd" aria-live="polite">
		{#if done}
			<div class="end">
				<p class="meta">{final}</p>
				<p class="big">{total} {of} {max}</p>
				<p class="meta">{points}</p>
				<p>{@html md(endLine(total))}</p>
				<button class="btn" onclick={again}>{play_again}</button>
			</div>
		{:else if cur}
			<div class="qbox">
				<div class="qt">
					<span class="meta">{aired} {fmtLong(parse(cur.a))}</span>
					<h3>{cur.q}</h3>
				</div>
				{@render play(src(cur), true)}
			</div>

			<div class="desks">
				{#each cur.answers as a, j}
					{@const shown = pick !== null}
					<div class="desk" class:dim={shown && !ok(a) && j !== pick}>
						<div class="plate">
							{@render play(src(cur, a.who))}<span>{a.who}</span>
						</div>
						<div class="slot">
							<button
								class="bub"
								class:hit={shown && ok(a)}
								class:pw={shown && !ok(a) && j === pick}
								disabled={shown}
								onclick={() => choose(j)}>{a.p}</button
							>
							{#if shown}
								<span class="stamp" class:n={!ok(a)}
									>{!ok(a)
										? stamp_none
										: a.m === "p"
											? stamp_partial
											: stamp_true}</span
								>
							{/if}
							{#if j === pick}
								<span
									class="mark"
									class:r={ok(a)}
									class:w={!ok(a)}
									aria-hidden="true">{ok(a) ? "✓" : "✗"}</span
								>
							{/if}
						</div>
					</div>
				{/each}
			</div>

			{#if pick !== null}
				{@const isRight = ok(cur.answers[pick])}
				<div class="after">
					<div class="verdict" class:r={isRight} class:w={!isRight}>
						<span class="vm" aria-hidden="true">{isRight ? "✓" : "✗"}</span>
						<div>
							{@html md(
								isRight
									? cur.answers[pick].m === "p"
										? right_partial
										: right
									: wrong
							)}
							{#if isRight}<span class="pts"
									>+{ptsText(pts(cur.answers[pick]))}</span
								>{/if}
							{#if extra(cur)}<small>{@html md(extra(cur))}</small>{/if}
						</div>
					</div>
					{#each cur.answers.filter(ok) as a}
						<div class="what">
							<span class="who">{a.who}{prediction}</span>
							<span class="tag"
								>{a.m === "p" ? tag_partial : tag_true} {wait(cur, a)}</span
							>
							{#if a.out}<p>{a.out}</p>{/if}
						</div>
					{/each}
				</div>
			{/if}
		{/if}
	</div>

	{#if qs.length}
		<div class="ft">
			<div class="trk">
				<span class="meta"
					>{done ? final : `${question} ${i + 1} ${of} ${qs.length}`}</span
				>
				{@render squares()}
				<span class="score">{score} {total} {of} {max} {points}</span>
			</div>
			{#if !done}
				<div class="nav">
					{#if i > 0}<button class="btn ghost" onclick={() => go(-1)}
							>{back}</button
						>{/if}
					{#if pick !== null}<button class="btn" onclick={() => go(1)}
							>{i < qs.length - 1 ? next : finish}</button
						>{/if}
				</div>
			{/if}
		</div>
	{/if}
</section>

<style>
	.quiz {
		max-width: 1000px;
		margin: 40px auto 100px;
		width: calc(100% - 2 * max(4vw, 14px));
		border: 4px solid var(--ink);
		border-radius: 14px;
		background: var(--page);
		scroll-margin-top: 20px;
		/* right and wrong, from the palette */
		--right: var(--category-moss);
		--wrong: var(--category-wine);
	}
	.hd {
		background: var(--ink);
		padding: 22px clamp(18px, 3vw, 32px) 20px;
		border-radius: 9px 9px 0 0;
	}
	h2 {
		font: 800 clamp(24px, 3vw, 32px) / 1.1 var(--sans);
		color: var(--card);
		margin: 0;
		text-wrap: balance;
	}
	.bd {
		padding: clamp(24px, 3.5vw, 40px) clamp(16px, 3vw, 36px)
			clamp(22px, 3vw, 32px);
	}
	.meta {
		font: 600 13px/1.3 var(--sans);
	}
	button {
		font: inherit;
		color: inherit;
		cursor: pointer;
	}
	/* the starter's global button styles (grey fill, faded when disabled) don't apply here */
	button:disabled {
		opacity: 1;
		cursor: default;
	}
	.pb,
	.pb:hover {
		background: transparent;
	}
	.bub,
	.bub:hover,
	.bub:disabled {
		background: var(--card);
		color: var(--ink);
	}
	.btn:hover {
		background: var(--ink);
	}
	.btn.ghost:hover {
		background: transparent;
	}
	button:focus-visible {
		outline: 3px solid var(--line);
		outline-offset: 2px;
	}

	/* question */
	.qbox {
		display: flex;
		gap: 16px;
		align-items: center;
		background: var(--card);
		border: 2px solid var(--ink);
		border-radius: 12px;
		padding: 20px 22px;
	}
	.qt {
		flex: 1;
		min-width: 0;
	}
	h3 {
		font: 700 clamp(21px, 2.7vw, 28px) / 1.22 var(--sans);
		margin: 4px 0 0;
		text-wrap: balance;
	}

	/* play buttons */
	.pb {
		flex: none;
		width: 34px;
		height: 34px;
		border-radius: 50%;
		border: 2px solid var(--line);
		background: transparent;
		display: grid;
		place-items: center;
		padding: 0;
	}
	.pb svg {
		width: 11px;
		height: 11px;
		fill: var(--line);
		margin-left: 2px;
	}
	.pb.big {
		width: 46px;
		height: 46px;
	}
	.pb.big svg {
		width: 14px;
		height: 14px;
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

	/* answers */
	.desks {
		margin-top: 30px;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 18px;
	}
	.desks:has(> :nth-child(2):last-child) {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.desk {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.plate {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 10px;
		font: 700 15px/1.2 var(--sans);
	}
	.slot {
		position: relative;
		flex: 1;
		display: flex;
		flex-direction: column;
	}
	.bub {
		flex: 1;
		text-align: left;
		background: var(--card);
		border: 2px dashed var(--line);
		border-radius: 16px;
		padding: 18px;
		font: 400 16px/1.45 var(--serif);
		transition:
			transform 0.15s,
			border-color 0.15s,
			opacity 0.2s;
	}
	.bub:hover:not(:disabled) {
		transform: translateY(-3px);
		border-color: var(--ink);
	}
	.bub:disabled {
		cursor: default;
	}
	.bub.hit {
		border: 3px solid var(--right);
	}
	.bub.pw {
		border: 3px solid var(--wrong);
	}
	.desk.dim .bub {
		opacity: 0.5;
	}
	.pb.on,
	.pb.on:hover {
		background: var(--line);
	}
	.stamp {
		position: absolute;
		top: -13px;
		right: 10px;
		font: 800 14px/1 var(--sans);
		padding: 7px 11px;
		border-radius: 4px;
		background: var(--right);
		color: var(--card);
	}
	.stamp.n {
		background: var(--wrong);
	}
	.mark {
		position: absolute;
		top: -13px;
		left: -8px;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		font: 800 15px/1 var(--sans);
	}
	.mark.r {
		background: var(--right);
		color: var(--card);
	}
	.mark.w {
		background: var(--wrong);
		color: var(--card);
	}

	/* reveal */
	.after {
		max-width: 760px;
		margin: 26px auto 0;
		display: grid;
		gap: 12px;
	}
	.verdict {
		display: flex;
		gap: 12px;
		align-items: center;
		font: 800 19px/1.2 var(--sans);
		padding: 12px 16px;
		border-radius: 6px;
	}
	.verdict small {
		display: block;
		font: 500 14px/1.35 var(--sans);
	}
	.verdict.r {
		background: var(--right);
		color: var(--card);
	}
	.verdict.w {
		background: var(--wrong);
		color: var(--card);
	}
	.pts {
		display: block;
		font: 700 14px/1.35 var(--sans);
	}
	.vm {
		flex: none;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		border: 2px solid currentColor;
		display: grid;
		place-items: center;
		font-size: 14px;
	}
	.who {
		display: block;
		font: 700 14px/1.2 var(--sans);
		margin-bottom: 6px;
	}
	.tag {
		display: inline-block;
		font: 700 12.5px/1 var(--sans);
		background: var(--ink);
		color: var(--card);
		padding: 5px 8px;
		border-radius: 3px;
	}
	.what p {
		font: 400 15px/1.45 var(--serif);
		margin: 6px 0 0;
	}

	/* footer: progress, score, navigation */
	.ft {
		border-top: 2px solid var(--ink);
		padding: 14px clamp(16px, 3vw, 32px);
		display: flex;
		flex-wrap: wrap;
		gap: 12px 18px;
		align-items: center;
		justify-content: space-between;
	}
	.trk {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 14px;
		align-items: center;
	}
	.score {
		font: 800 15px/1 var(--sans);
	}
	.sq {
		display: flex;
		gap: 5px;
		flex-wrap: wrap;
	}
	.sq i {
		width: 20px;
		height: 20px;
		border: 2px solid var(--line);
		display: grid;
		place-items: center;
		font: 800 11px/1 var(--sans);
		font-style: normal;
	}
	.sq i.r {
		background: var(--right);
		border-color: var(--right);
		color: var(--card);
	}
	.sq i.w {
		background: var(--wrong);
		border-color: var(--wrong);
		color: var(--card);
	}
	.sq i.cur {
		border-color: var(--ink);
		border-width: 3px;
	}
	.nav {
		display: flex;
		gap: 10px;
	}
	.btn {
		font: 700 15px/1 var(--sans);
		background: var(--ink);
		color: var(--card);
		border: 0;
		border-radius: 999px;
		padding: 13px 20px;
		min-height: 44px;
	}
	.btn.ghost {
		background: transparent;
		color: var(--ink);
		border: 2px solid var(--line);
	}

	/* final score */
	.end {
		text-align: center;
		padding: 10px 0;
	}
	.end .big {
		font: 800 clamp(44px, 8vw, 72px) / 1 var(--sans);
		margin: 6px 0;
	}

	@media (max-width: 680px) {
		.desks,
		.desks:has(> :nth-child(2):last-child) {
			grid-template-columns: 1fr;
			gap: 22px;
		}
		.ft,
		.trk {
			justify-content: center;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bub {
			transition: none;
		}
	}
</style>
