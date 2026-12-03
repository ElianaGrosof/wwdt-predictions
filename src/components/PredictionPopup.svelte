<script>
	// The preview popup shared by the scatter, topic bars, and timeline rows.
	// `arch` = false drops the arch and date (the topic bars show only the band, the summary and "More details").
	import { renderPopup, popupText } from "$utils/popup.js";

	let { pc, copy, arch = true } = $props();

	let node = $state();
	let left = $state(0);
	let top = $state(0);
	const tip = $derived(pc.tip);

	function place() {
		if (!tip || !node) return;
		const r = tip.el.getBoundingClientRect();
		const vw = document.documentElement.clientWidth,
			vh = window.innerHeight;
		const pw = node.offsetWidth,
			ph = node.offsetHeight,
			gap = 10,
			m = 8;
		let l = r.left + r.width / 2 - pw / 2;
		l = Math.max(m, Math.min(vw - pw - m, l));
		let t = r.top - ph - gap; // prefer above the mark
		if (t < m) t = r.bottom + gap; // flip below
		if (t + ph > vh - m) t = Math.max(m, vh - ph - m);
		left = l;
		top = t;
	}

	$effect(() => {
		tip; // re-place whenever the popup changes,
		pc.detail; // and when a details box opens or closes (the chart above it can change size)
		requestAnimationFrame(() => requestAnimationFrame(place));
		const t = setTimeout(place, 400);
		return () => clearTimeout(t);
	});

	function onScroll() {
		if (!tip) return;
		// Keep a keyboard preview with its mark. Dismiss a hover preview on scroll.
		if (document.activeElement === tip.el) place();
		else pc.hide();
	}

	function onDocClick(e) {
		if (!tip) return;
		if (tip.el === e.target || tip.el.contains(e.target)) return; // the mark's own click already handled it
		if (!node?.contains(e.target)) {
			pc.hide();
			return;
		}
		if (e.target.closest(".pp-more")) {
			pc.openDetail(tip.el, tip.d, tip.color, true);
		}
	}

	function onKey(e) {
		if (e.key !== "Escape" || !tip) return;
		const el = tip.el,
			inside = node && node.contains(document.activeElement);
		if (inside) el.focus({ preventScroll: true });
		pc.hide();
	}
</script>

<svelte:window onscroll={onScroll} onresize={place} />
<svelte:document onclick={onDocClick} onkeydown={onKey} />

{#if tip}
	{#key tip.d}
		<div
			class="pp-pop"
			role="group"
			aria-label={tip.d.s || tip.d.p}
			bind:this={node}
			style:left="{left}px"
			style:top="{top}px"
			onpointerenter={() => pc.keep()}
			onpointerleave={(e) => e.pointerType === "mouse" && pc.hideSoon()}
		>
			{@html renderPopup(tip.d, copy, tip.color, { arch })}
		</div>
	{/key}
{/if}
<div class="sr-only" aria-live="polite">{tip ? popupText(tip.d, copy) : ""}</div>

<style>
	.pp-pop {
		position: fixed;
		z-index: 30;
		width: 284px;
		max-width: calc(100vw - 16px);
		background: var(--card);
		border: 1.5px solid var(--line);
		border-radius: 6px;
		padding: 12px 14px 10px;
		box-shadow: 0 6px 18px rgba(38, 50, 68, 0.16);
		color: var(--ink);
		animation: pp-in 0.14s both;
	}
	@keyframes pp-in {
		from {
			opacity: 0;
			transform: translateY(4px);
		}
	}
	.pp-pop :global(.pp-band) {
		margin: -12px -14px 10px;
		padding: 7px 14px 6px;
		border-radius: 4px 4px 0 0;
		background: color-mix(in srgb, var(--mark) 88%, #263244);
		color: var(--card);
		font: 700 13px/1.3 var(--sans);
		text-wrap: balance;
	}
	.pp-pop :global(.pp-sum) {
		font: 600 16px/1.3 var(--serif);
		margin: 0 0 6px;
	}
	.pp-pop :global(.pp-more) {
		display: inline-block;
		margin: -2px 0 8px;
		padding: 2px 0;
		border: 0;
		background: none;
		cursor: pointer;
		font: 700 13px var(--sans);
		color: var(--ink);
		text-decoration: underline;
		text-decoration-color: var(--line);
		text-decoration-thickness: 1.5px;
		text-underline-offset: 3px;
	}
	.pp-pop :global(.pp-more:hover) {
		text-decoration-thickness: 2.5px;
	}
	.pp-pop :global(.pp-more:focus-visible) {
		outline: 2px solid var(--ink);
		outline-offset: 2px;
		border-radius: 2px;
	}
	.pp-pop :global(svg) {
		display: block;
		overflow: visible;
	}
	.pp-pop :global(svg text) {
		font-family: var(--sans);
		fill: var(--ink);
	}
	.pp-pop :global(.pp-tick) {
		font-size: 10px;
		font-weight: 500;
		opacity: 0.55;
	}
	.pp-pop :global(.pp-tick.on) {
		opacity: 0.9;
		font-weight: 600;
	}
	.pp-pop :global(.pp-when) {
		font-size: 12px;
		font-weight: 600;
	}
	/* the arch draws itself from the aired dot; a dot rides the pen tip and lands on the date */
	.pp-pop :global(.pp-arc) {
		stroke-dasharray: 1 1;
		stroke-dashoffset: 0;
		animation: pp-draw var(--dur) cubic-bezier(0.45, 0, 0.35, 1) both;
	}
	.pp-pop :global(.pp-fill) {
		animation: pp-fade 0.4s calc(var(--dur) * 0.6) both;
	}
	.pp-pop :global(.pp-trav) {
		opacity: 0;
		offset-rotate: 0deg;
		offset-distance: 100%;
		animation: pp-travel var(--dur) cubic-bezier(0.45, 0, 0.35, 1) both;
	}
	.pp-pop :global(.pp-land) {
		transform-box: fill-box;
		transform-origin: center;
		animation: pp-pop 0.35s var(--dur) both;
	}
	.pp-pop :global(.pp-when) {
		animation: pp-fade 0.3s calc(var(--dur) * 0.85) both;
	}
	@keyframes pp-draw {
		from {
			stroke-dashoffset: 1;
		}
	}
	@keyframes pp-travel {
		0% {
			offset-distance: 0%;
			opacity: 1;
		}
		99% {
			opacity: 1;
		}
		100% {
			offset-distance: 100%;
			opacity: 0;
		}
	}
	@keyframes pp-fade {
		from {
			opacity: 0;
		}
	}
	@keyframes pp-pop {
		0% {
			transform: scale(0);
		}
		70% {
			transform: scale(1.35);
		}
		100% {
			transform: scale(1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pp-pop,
		.pp-pop :global(*) {
			animation: none !important;
		}
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
</style>
