<script>
	// Grid of highlight cards. Each card comes from [.cards] in the doc:
	// title, who, aired (YYYY-MM-DD), happened (YYYY-MM-DD), prediction, outcome, match (exact | partial).
	import { md, parse, fmtLong, days, estimatedTapingDate, gapText } from "$utils/story.js";
	import { getLabels } from "$utils/labels.js";
	const L = getLabels();
	let { title = "", sub = "", cards = [] } = $props();
</script>

<section class="more">
	{#if title}<h2>{@html md(title)}</h2>{/if}
	{#if sub}<p class="sub">{@html md(sub)}</p>{/if}
	<div class="grid">
		{#each cards as c}
			<article class="hl">
				<h3>{@html md(c.title)}</h3>
				<div class="meta">{c.who} · {c.aired ? fmtLong(parse(c.aired)) : ""}</div>
				<q>{@html md(c.prediction)}</q>
				<p>{@html md(c.outcome)}</p>
				<div class="foot">
					{#if c.aired && c.happened}<span>{gapText(days(estimatedTapingDate(c.aired), c.happened))} {L.later}</span>{/if}
					<span class="chip {c.match === 'exact' ? 'exact' : 'partial'}">{c.match === "exact" ? L.exact : L.partial}</span>
				</div>
			</article>
		{/each}
	</div>
</section>

<style>
	.more {
		padding: 40px 0 100px;
	}
	h2 {
		font-weight: 800;
		font-size: clamp(26px, 3vw, 34px);
		line-height: 1.1;
		text-align: center;
		margin: 0 0 8px;
	}
	.sub {
		text-align: center;
		font: 500 16px var(--sans);
		margin: 0 0 32px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		gap: 18px;
		max-width: 1240px;
		margin: 0 auto;
		padding: 0 max(4vw, 16px);
	}
	.hl {
		border: 1px solid var(--line);
		border-radius: 4px;
		padding: 18px 18px 16px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		background: var(--card);
	}
	h3 {
		font-size: 20px;
		line-height: 1.2;
		margin: 0;
	}
	.meta {
		font: 500 14px/1.35 var(--sans);
	}
	q {
		font: italic 400 17px/1.45 var(--serif);
	}
	p {
		font: 400 16px/1.5 var(--serif);
		margin: 0;
	}
	.foot {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px;
		margin-top: auto;
		font: 700 14px var(--sans);
		flex-wrap: wrap;
	}
</style>
