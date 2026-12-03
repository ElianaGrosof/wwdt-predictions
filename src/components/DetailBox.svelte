<script>
	// The "More details" box under a chart: lavender background, thick cornflower border.
	// Fields, top to bottom: How close, Predicted, Happened, Time between, Question, Prediction, What happened?, Sources, Who predicted it?.
	import { renderDetail } from "$utils/popup.js";

	let { pc, copy, popupCopy, category = null, question = null, who = false } = $props();

	let node = $state();
	const det = $derived(pc.detail);

	$effect(() => {
		if (!det || !node) return;
		const pageFlow = det.returnY !== undefined;
		const focus = det.focus || pageFlow;
		if (focus || node.getBoundingClientRect().top > innerHeight - 60) {
			const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
			node.scrollIntoView({ behavior: reduce ? "instant" : "smooth", block: pageFlow ? "start" : "nearest" });
		}
		if (focus) node.querySelector(".dd-title")?.focus({ preventScroll: true });
	});

	function onClick(e) {
		if (e.target.closest(".dd-close")) pc.closeDetail();
	}
	function onKey(e) {
		if (e.key === "Escape" && !pc.tip) pc.closeDetail();
	}
</script>

{#if det}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<div class="dd" role="region" aria-label={det.d.s || det.d.p} bind:this={node} onclick={onClick} onkeydown={onKey}>
		{@html renderDetail(det.d, copy, popupCopy, { color: det.color, category: category ? category(det.d) : null, question: question ? question(det.d) : det.d.q, who })}
	</div>
{/if}

<style>
	.dd {
		position: relative;
		margin: 16px 0 0;
		padding: 16px 20px 18px;
		background: var(--page);
		border: 4px solid var(--line);
		border-radius: 6px;
		scroll-margin: 16px;
		color: var(--ink);
		text-align: left;
	}
	/* title band: same color as the popup's band (the mark's color) */
	.dd :global(.dd-head) {
		margin: -16px -20px 14px;
		padding: 12px 54px 12px 20px;
		border-radius: 2px 2px 0 0;
		background: color-mix(in srgb, var(--mark) 88%, #263244);
		color: var(--card);
	}
	.dd :global(.dd-title) {
		font: 800 clamp(18px, 2.2vw, 22px)/1.2 var(--sans);
		color: var(--card);
		margin: 0;
		outline: none;
	}
	.dd :global(.dd-title:focus-visible) {
		text-decoration: underline;
	}
	.dd :global(.dd-cat) {
		margin: 0 0 14px;
	}
	.dd :global(.dd-grid) {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
		gap: 14px 22px;
		margin: 0;
	}
	.dd :global(.dd-wide) {
		grid-column: 1 / -1;
		padding-top: 4px;
	}
	.dd :global(dt) {
		font: 700 11.5px/1.3 var(--sans);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		margin: 0 0 4px;
		opacity: 0.8;
	}
	.dd :global(dd) {
		margin: 0;
		font: 600 16px/1.4 var(--sans);
	}
	.dd :global(.dd-serif dd) {
		font: 400 17px/1.45 var(--serif);
	}
	.dd :global(.dd-quote dd) {
		font-style: italic;
	}
	/* last row: who said it, and how their predictions held up overall */
	.dd :global(.dd-by) {
		margin-top: 2px;
		padding-top: 14px;
		border-top: 1.5px solid color-mix(in srgb, var(--line) 45%, transparent);
	}
	.dd :global(.dd-who) {
		display: block;
		font: 600 16px/1.4 var(--sans);
	}
	.dd :global(.dd-record) {
		display: block;
		margin-top: 2px;
		font: 400 15px/1.4 var(--sans);
		opacity: 0.85;
	}
	.dd :global(.dd-box) {
		display: inline-block;
		padding: 2px 9px;
		border: 2px solid var(--mc);
		border-radius: 4px;
		background: color-mix(in srgb, var(--mc) 12%, transparent);
		font: 700 14px/1.4 var(--sans);
	}
	.dd :global(ul) {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		gap: 4px 18px;
		font: 600 16px/1.4 var(--sans);
	}
	.dd :global(a) {
		color: var(--ink);
		text-decoration-color: var(--line);
		text-decoration-thickness: 1.5px;
		text-underline-offset: 3px;
		overflow-wrap: anywhere;
	}
	.dd :global(a:hover) {
		text-decoration-thickness: 2.5px;
	}
	.dd :global(.dd-close) {
		position: absolute;
		top: 8px;
		right: 10px;
		width: 32px;
		height: 32px;
		border: 0;
		background: none;
		font: 700 22px/1 var(--sans);
		color: var(--card);
		cursor: pointer;
		border-radius: 4px;
		z-index: 1;
	}
	.dd :global(.dd-close:focus-visible) {
		outline: 2px solid var(--card);
		outline-offset: -2px;
	}
	.dd :global(a:focus-visible) {
		outline: 2px solid var(--ink);
		outline-offset: 2px;
	}
	.dd :global(.sr-only) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
	@media (max-width: 600px) {
		.dd {
			padding: 14px 14px 16px;
		}
		.dd :global(.dd-head) {
			margin: -14px -14px 12px;
			padding: 10px 50px 10px 14px;
		}
		.dd :global(.dd-grid) {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 12px 16px;
		}
	}
</style>
