<script>
	// The two match levels. Each one opens with a scorecard (big colored percentage + one line),
	// then the definition. Doc fields: exact_stat, exact_label, exact, partial_stat, partial_label, partial, partial_note.
	import { md } from "$utils/story.js";
	let {
		exact = "",
		exact_stat = "",
		exact_label = "",
		partial = "",
		partial_stat = "",
		partial_label = "",
		partial_note = ""
	} = $props();

	const levels = $derived([
		{
			key: "exact",
			stat: exact_stat,
			label: exact_label,
			def: exact,
			note: ""
		},
		{
			key: "partial",
			stat: partial_stat,
			label: partial_label,
			def: partial,
			note: partial_note
		}
	]);
</script>

<section class="defs" aria-label="What the match levels mean">
	{#each levels as l (l.key)}
		{#if l.stat || l.def}
			<div class="level {l.key}">
				{#if l.stat}
					<p class="score">
						<span class="stat">{l.stat}</span>
						<span class="label">{@html md(l.label)}</span>
					</p>
				{/if}
				{#if l.def}<div class="def">{@html md(l.def)}</div>{/if}
				{#if l.note}<div class="def">{@html md(l.note)}</div>{/if}
			</div>
		{/if}
	{/each}
</section>

<style>
	.defs {
		max-width: 660px;
		margin: 0 auto;
		/* sits right under the "I divided the predictions…" heading */
		padding: 12px 20px 56px;
	}
	.level {
		--c: var(--exact);
		margin: 0 0 2.2em;
	}
	.level.partial {
		--c: var(--partial);
	}
	/* scorecard: its own mini box, but still reads as a sentence */
	.score {
		display: inline-flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 0 0.4em;
		margin: 0 0 0.7em;
		padding: 0.35em 0.8em 0.4em;
		border: 2px solid var(--c);
		border-left-width: 8px;
		border-radius: 4px;
		background: color-mix(in srgb, var(--c) 12%, transparent);
		font: 600 21px/1.3 var(--sans);
	}
	.stat {
		font-size: 40px;
		font-weight: 800;
		line-height: 1;
		color: var(--c);
		font-variant-numeric: tabular-nums;
	}
	.def {
		font: 400 18px/1.55 var(--serif);
		margin: 0 0 0.8em;
	}
	/* {bullet} in a definition: an intro paragraph, then a list */
	.def :global(p) {
		margin: 0 0 0.4em;
	}
	.def :global(.card-bullets) {
		margin: 0;
		padding-left: 1.2em;
	}
	.def :global(.card-bullets li) {
		margin: 0.2em 0;
	}
	.def :global(strong) {
		font-family: var(--sans);
		font-weight: 700;
	}
	@media (max-width: 480px) {
		.score {
			font-size: 18px;
		}
		.stat {
			font-size: 32px;
		}
	}
</style>
