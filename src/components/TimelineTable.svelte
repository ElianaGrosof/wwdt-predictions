<script>
	// "Want to explore more?": every prediction that came true, in the order it was made, filed under the
	// year it was taped, each with a bar for how long it took (even scale, 0 to 10 years; longer waits run to
	// the edge with a pointed end and the exact wait printed beside them).
	// Filters: pick a topic (bars in topic colors) or a match level (bars in plum / lagoon). Picking one clears the other.
	// Hover a row for the popup; click it for the details box under the list. Words: the {.timelinetable} block.
	import { docTopicNames, topicNamer, topicColors } from "$utils/topics.js";
	import { getContext } from "svelte";
	import { rollups } from "d3";
	import { md, COLORS } from "$utils/story.js";
	import { matches } from "$utils/matches.js";
	import { getPopupCopy } from "$utils/popup.js";
	import { createPopup, popupMark } from "$utils/popupController.svelte.js";
	import PredictionPopup from "$components/PredictionPopup.svelte";
	import DetailBox from "$components/DetailBox.svelte";

	let {
		title = "Want to explore more?",
		sub = "",
		pick_topic = "Pick a topic:",
		pick_match = "Or by",
		exact = "Exact or close",
		partial = "Partially correct",
		made = "Made",
		prediction = "Prediction",
		scale_end = "10 yrs",
		note = ""
	} = $props();

	const P = getPopupCopy();
	const pc = createPopup();

	// topic names and colors: the same as the topic chart's (its [.names] in the doc)
	const topicOf = topicNamer(docTopicNames(getContext("copy")));
	const { cats, colorOf } = topicColors(matches, topicOf);
	const category = (d) => ({ name: topicOf(d), color: colorOf[topicOf(d)] });
	const levels = [
		{ id: "exact", label: exact, color: COLORS.exact },
		{ id: "partial", label: partial, color: COLORS.partial }
	];

	let topic = $state(null);
	let level = $state(null);
	const pickTopic = (t) => {
		topic = topic === t ? null : t;
		level = null;
		pc.hide();
		pc.closeDetail(false);
	};
	const pickLevel = (l) => {
		level = level === l ? null : l;
		topic = null;
		pc.hide();
		pc.closeDetail(false);
	};

	const color = (d) =>
		level
			? d.group === "exact"
				? COLORS.exact
				: COLORS.partial
			: colorOf[topicOf(d)];
	const sorted = [...matches].sort((a, b) => a.T - b.T || a.B - b.B);
	const rows = $derived(
		sorted.filter(
			(d) => (!topic || topicOf(d) === topic) && (!level || d.group === level)
		)
	);
	const years = $derived(
		rollups(
			rows,
			(v) => v,
			(d) => d.T.getFullYear()
		)
	);

	const CAP = 3652.5; // 10 years
	const pct = (d) => Math.min(d.days / CAP, 1);
	const MON = [
		"Jan",
		"Feb",
		"Mar",
		"Apr",
		"May",
		"Jun",
		"Jul",
		"Aug",
		"Sep",
		"Oct",
		"Nov",
		"Dec"
	];
	const short = (d) =>
		d.dur
			.replace(" and ", ", ")
			.replace(/ years?/, " yr")
			.replace(/ months?/, " mo")
			.replace(/ days?/, " d");
	const ticks = [0, 5, 10];
	const picked = (d) => pc.tip?.d === d || pc.detail?.d === d;
</script>

<section class="tt">
	<div class="in">
		{#if title}<h2>{@html md(title)}</h2>{/if}
		{#if sub}<p class="sub">{@html md(sub)}</p>{/if}

		<div class="chips" role="group" aria-label={pick_topic}>
			<span class="lab">{pick_topic}</span>
			{#each cats as c}
				<button
					class="chip"
					class:on={topic === c.cat}
					aria-pressed={topic === c.cat}
					style:--c={c.color}
					onclick={() => pickTopic(c.cat)}><i></i>{c.cat}</button
				>
			{/each}
		</div>
		<div class="chips" role="group" aria-label={pick_match}>
			<span class="lab">{pick_match}</span>
			{#each levels as l}
				<button
					class="chip"
					class:on={level === l.id}
					aria-pressed={level === l.id}
					style:--c={l.color}
					onclick={() => pickLevel(l.id)}><i></i>{l.label}</button
				>
			{/each}
		</div>

		<div class="tbl">
			<div class="thead">
				<span class="c-when">{made}</span><span class="c-what"
					>{prediction}</span
				>
				<span class="scale">
					<span class="track">
						{#each ticks as y}
							<i style:left="{(y / 10) * 100}%">{y === 10 ? scale_end : y}</i>
						{/each}
					</span>
				</span>
			</div>
			{#each years as [yr, list] (yr)}
				<div class="year-group">
					<div class="yr">{yr}</div>
					{#each list as d (d)}
						{@const c = color(d)}
						<button
							class="row"
							class:sel={picked(d)}
							style:--c={c}
							aria-label="{d.s || d.p}. {d.dur}."
							use:popupMark={{ pc, d, color: c }}
						>
							<span class="when">{MON[d.T.getMonth()]}</span>
							<span class="what"><i></i>{d.s || d.p}</span>
							<span class="bar">
								<span class="track"
									><b
										class:over={d.days > CAP}
										style:width="max(2px, {pct(d) * 100}%)"
									></b><em style:left="max(2px, {pct(d) * 100}%)">{short(d)}</em
									></span
								>
							</span>
						</button>
					{/each}
				</div>
			{/each}
		</div>
		{#if note}<p class="note">{@html md(note)}</p>{/if}

		{#if pc.detail}
			<DetailBox {pc} copy={P.details} popupCopy={P.popup} {category} who />
		{/if}
	</div>
	<PredictionPopup {pc} copy={P.popup} arch={false} />
</section>

<style>
	.tt {
		padding: 56px max(4vw, 16px) 90px;
	}
	.in {
		max-width: 1000px;
		margin: 0 auto;
		position: relative;
	}
	h2 {
		font-weight: 800;
		font-size: clamp(24px, 2.8vw, 32px);
		line-height: 1.15;
		margin: 0 0 6px;
	}
	.sub {
		font: 400 17px/1.5 var(--serif);
		margin: 0 0 16px;
		max-width: 62ch;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		align-items: center;
		margin: 0 0 8px;
	}
	.lab {
		font: 600 14px var(--sans);
		margin-right: 4px;
	}
	.chip {
		all: unset;
		box-sizing: border-box;
		font: 600 13px var(--sans);
		color: var(--ink);
		background: var(--page);
		border: 2px solid var(--c);
		border-radius: 4px;
		padding: 6px 10px;
		min-height: 36px;
		cursor: pointer;
		display: inline-flex;
		gap: 6px;
		align-items: center;
	}
	.chip i {
		width: 10px;
		height: 10px;
		border-radius: 2px;
		background: var(--c);
	}
	.chip.on {
		background: var(--c);
		color: var(--card);
	}
	.chip.on i {
		background: var(--card);
	}
	.chip:focus-visible {
		outline: 3px solid var(--ink);
		outline-offset: 2px;
	}
	.tbl {
		margin-top: 14px;
		border-top: 1px solid color-mix(in srgb, var(--line) 40%, transparent);
		--lab: 112px; /* room after each bar for its wait */
	}
	.thead,
	.row {
		display: grid;
		grid-template-columns: 44px minmax(0, 1.1fr) minmax(0, 1fr);
		gap: 12px;
		align-items: center;
	}
	.thead {
		font: 700 12px var(--sans);
		padding: 8px 0 24px;
	}
	.scale .track,
	.bar .track {
		display: block;
		position: relative;
		width: calc(100% - var(--lab));
	}
	.scale .track {
		height: 14px;
		border-bottom: 1px solid var(--line);
	}
	.scale i {
		position: absolute;
		top: 17px;
		transform: translateX(-50%);
		font: 600 11px var(--sans);
		font-style: normal;
		white-space: nowrap;
	}
	.scale i::before {
		content: "";
		position: absolute;
		left: 50%;
		top: -7px;
		height: 5px;
		border-left: 1px solid var(--line);
	}
	.scale i:first-child {
		transform: none;
	}
	.scale i:first-child::before {
		left: 0;
	}
	.yr {
		position: sticky;
		top: 0;
		z-index: 1;
		background: var(--page);
		font: 800 15px var(--sans);
		padding: 8px 0 4px;
		border-bottom: 1px solid color-mix(in srgb, var(--line) 30%, transparent);
	}
	.row {
		all: unset;
		box-sizing: border-box;
		display: grid;
		grid-template-columns: 44px minmax(0, 1.1fr) minmax(0, 1fr);
		gap: 12px;
		align-items: center;
		width: 100%;
		padding: 5px 0;
		border-bottom: 1px solid color-mix(in srgb, var(--line) 12%, transparent);
		cursor: pointer;
		text-align: left;
		color: var(--ink);
	}
	.row:hover,
	.row.sel {
		background: color-mix(in srgb, var(--c) 12%, transparent);
	}
	.row:focus-visible {
		outline: 2px solid var(--ink);
		outline-offset: -2px;
	}
	.when {
		font: 600 13px var(--sans);
		opacity: 0.75;
	}
	.what {
		font: 400 15px/1.3 var(--serif);
		display: flex;
		gap: 8px;
		align-items: baseline;
	}
	.what i {
		flex: none;
		width: 9px;
		height: 9px;
		border-radius: 2px;
		background: var(--c);
	}
	.bar {
		position: relative;
		display: block;
		height: 16px;
	}
	.bar .track {
		height: 100%;
	}
	.bar b {
		position: absolute;
		left: 0;
		top: 3px;
		height: 10px;
		border-radius: 2px;
		background: var(--c);
	}
	.bar b.over {
		border-radius: 2px 0 0 2px;
		clip-path: polygon(
			0 0,
			calc(100% - 7px) 0,
			100% 50%,
			calc(100% - 7px) 100%,
			0 100%
		);
	}
	.bar em {
		position: absolute;
		top: 0;
		margin-left: 6px;
		font: 600 12px/16px var(--sans);
		font-style: normal;
		white-space: nowrap;
	}
	.note {
		font: 500 13px/1.45 var(--sans);
		opacity: 0.8;
		margin: 10px 0 0;
	}
	@media (max-width: 620px) {
		.thead,
		.row {
			grid-template-columns: 36px minmax(0, 1fr);
		}
		.c-what {
			display: none;
		}
		.scale,
		.bar {
			grid-column: 2;
		}
		.row .bar {
			margin-top: 2px;
		}
	}
</style>
