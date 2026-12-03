<script>
	// Every match as an arc from its estimated taping date to its outcome date.
	// Plum = exact or close, lagoon = partially correct. Arcs draw in when scrolled into view.
	import { scaleTime, scaleSqrt, max, timeYear, timeFormat } from "d3";
	import { md, COLORS } from "$utils/story.js";
	import { matches } from "$utils/matches.js";
	import { getLabels } from "$utils/labels.js";
	const L = getLabels();

	let { subhead = "", text = "", caption = "" } = $props();

	const data = [...matches].sort((a, b) => a.T - b.T);
	let w = $state(0),
		h = $state(0);
	let seen = $state(false);
	let box;

	$effect(() => {
		const io = new IntersectionObserver(
			(es) => {
				if (es[0].isIntersecting) {
					seen = true;
					io.disconnect();
				}
			},
			{ threshold: 0.35 }
		);
		io.observe(box);
		return () => io.disconnect();
	});

	let base = $derived(h - 26);
	let x = $derived(scaleTime().domain([new Date(2000, 0, 1), new Date(2027, 0, 1)]).range([0, w]));
	let y = $derived(scaleSqrt().domain([0, max(data, (d) => d.days)]).range([0, base - 6]));
	let ticks = $derived(x.ticks(timeYear.every(w < 560 ? 5 : 2)));
	const tf = (t) => timeFormat(w < 560 ? "'%y" : "%Y")(t);
	const path = (d) => {
		const x1 = x(d.T),
			x2 = Math.max(x(d.B), x1 + 1.5),
			hh = Math.max(y(d.days) * 1.33, 3);
		return `M${x1},${base}C${x1},${base - hh} ${x2},${base - hh} ${x2},${base}`;
	};
</script>

<section class="arcs-section">
	<div class="intro">
		{#if subhead}<h2 class="subhead">{@html md(subhead)}</h2>{/if}
		{#if text}<p>{@html md(text)}</p>{/if}
	</div>
	<div class="arcs" bind:this={box}><div class="in" bind:clientWidth={w} bind:clientHeight={h}>
		{#if w && h}
			<svg role="img" aria-label="Arcs connecting each prediction’s estimated taping date to the date it came true, 2000 to 2026">
				<line x1="0" x2={w} y1={base} y2={base} stroke={COLORS.line} stroke-width="1.5" />
				{#each ticks as t}
					<line x1={x(t)} x2={x(t)} y1={base} y2={base + 5} stroke={COLORS.line} />
					<text x={x(t)} y={base + 19} text-anchor="middle">{tf(t)}</text>
				{/each}
				{#each data as d, i}
					<path
						d={path(d)}
						pathLength="1"
						class:drawn={seen}
						style:transition-delay="{150 + i * 14}ms"
						fill="none"
						stroke={d.group === "exact" ? COLORS.exact : COLORS.partial}
						stroke-width={d.group === "exact" ? 2 : 1.5}
						stroke-opacity={d.group === "exact" ? 0.95 : 0.9}
						stroke-linecap="round"
					/>
				{/each}
			</svg>
		{/if}
	</div></div>
	{#if caption}
		<p class="cap">
			{@html md(caption)}
			<span class="key"><i style:background={COLORS.exact}></i>{L.exact}</span>
			<span class="key"><i style:background={COLORS.partial}></i>{L.partial}</span>
		</p>
	{/if}
</section>

<style>
	.arcs-section {
		padding: 24px 0 72px;
	}
	.intro {
		max-width: 660px;
		margin: 0 auto;
		padding: 0 20px;
	}
	.intro .subhead {
		padding: 0;
	}
	.arcs {
		position: relative;
		height: clamp(220px, 36vh, 380px);
		margin: 32px auto 0;
		max-width: 1240px;
		padding: 0 max(3vw, 12px);
	}
	.in {
		position: relative;
		width: 100%;
		height: 100%;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	text {
		font: 600 14px var(--sans);
		fill: var(--ink);
	}
	path {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		transition: stroke-dashoffset 0.9s cubic-bezier(0.22, 1, 0.36, 1);
	}
	path.drawn {
		stroke-dashoffset: 0;
	}
	.cap {
		font: 600 15px/1.4 var(--sans);
		text-align: center;
		margin: 14px auto 0;
		max-width: 60ch;
		padding: 0 20px;
	}
	.key {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin: 0 8px;
		white-space: nowrap;
	}
	.key i {
		display: inline-block;
		width: 18px;
		height: 3px;
		border-radius: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		path {
			stroke-dashoffset: 0;
		}
	}
</style>
