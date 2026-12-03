<script>
	// Nested squares: all checked predictions (light purple), partially correct (lagoon)
	// and exact or close (plum), sharing the top-right corner. Areas are proportional.
	//
	// Each step in the doc picks a view. Views build on each other, in this order:
	//   square  -> just the big square
	//   split   -> the two smaller squares grow in, legend appears
	//   none    -> "95.9% of predictions never happened"
	//   partial -> curved arrow + "2.5% partially correct"
	//   exact   -> the plum box ("About 1.6%…")
	import Scrolly from "$components/helpers/Scrolly.svelte";
	import { md, COLORS } from "$utils/story.js";
	import summary from "$data/summary.json";
	import { getLabels } from "$utils/labels.js";
	const L = getLabels();

	let { total_label = "", none_label = "", partial_label = "", box = "", steps = [] } = $props();

	const VIEWS = ["square", "split", "none", "partial", "exact"];
	const N = { exact: summary.exact, partial: summary.partial, none: summary.none };
	const total = N.exact + N.partial + N.none;
	const share = { exact: N.exact / total, partial: N.partial / total, none: N.none / total };
	const pct = (v) => (Math.round(v * 1000) / 10).toFixed(1) + "%";
	const fmt = (n) => n.toLocaleString("en-US");

	let active = $state(undefined);
	let w = $state(0),
		h = $state(0);
	let partSm = $state(),
		partBig = $state(),
		arrowEl = $state();
	let arrowLen = $state(1000);
	let tip = $state(null);

	// which view is showing (first step's view before scrolling starts)
	let level = $derived(Math.max(0, VIEWS.indexOf(steps[active ?? 0]?.view ?? "square")));

	// geometry
	let g = $derived.by(() => {
		const pad = Math.max(8, Math.min(w, h) * 0.03);
		const S = Math.max(120, Math.min(w, h) - 2 * pad);
		// centered left-right; pushed to the bottom so the legend sits right under the square
		const x0 = (w - S) / 2,
			T = h - S - 4;
		return {
			S,
			x0,
			T,
			R: x0 + S,
			sb: S * Math.sqrt(share.exact + share.partial),
			sr: S * Math.sqrt(share.exact)
		};
	});
	const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
	let fs = $derived({
		big: clamp(g.S * 0.12, 30, 68),
		mid: clamp(g.S * 0.08, 24, 46),
		sm: clamp(g.S * 0.042, 14, 22),
		xs: clamp(g.S * 0.034, 13, 17)
	});

	// arrow from the "partially correct" label to the lagoon band
	let arrowD = $state("");
	$effect(() => {
		g;
		fs;
		if (!partSm || !partBig) return;
		const a = partSm.getBBox(),
			b = partBig.getBBox();
		const sx = Math.max(a.x + a.width, b.x + b.width) + 10,
			sy = a.y + a.height * 0.3;
		const tx = g.R - g.sb - 5,
			ty = g.T + g.sb * 0.62;
		const cx = (sx + tx) / 2,
			cy = Math.max(sy, ty) + g.S * 0.16;
		arrowD = `M${sx},${sy}Q${cx},${cy} ${tx},${ty}`;
	});
	$effect(() => {
		arrowD;
		if (arrowEl) arrowLen = arrowEl.getTotalLength();
	});

	const sq = (side, on) => ({
		x: on ? g.R - side : g.R,
		y: g.T,
		size: on ? side : 0
	});
	let mid = $derived(sq(g.sb, level >= 1));
	let small = $derived(sq(g.sr, level >= 1));

	function hover(e, key, name) {
		if (level < 1 && key !== "none") return;
		const r = e.currentTarget.ownerSVGElement.getBoundingClientRect();
		tip = { x: e.clientX - r.left + 14, y: e.clientY - r.top + 14, name, n: fmt(N[key]), p: pct(share[key]) };
	}
</script>

<section class="scrolly" id="squares">
	<div class="steps">
		<Scrolly bind:value={active}>
			{#each steps as step, i}
				<div class="step" class:active={active === i}>
					<div class="card">{@html md(step.text)}</div>
				</div>
			{/each}
		</Scrolly>
	</div>

	<div class="figure" aria-label="Nested squares sized by share of predictions">
		<div class="wrap" bind:clientWidth={w} bind:clientHeight={h}>
			{#if w && h}
				<svg role="img" aria-label="{pct(share.none)} no match, {pct(share.partial)} partially correct, {pct(share.exact)} exact or close">
					<defs>
						<marker id="sq-ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
							<path d="M0,0L10,5L0,10z" fill={COLORS.line} />
						</marker>
					</defs>

					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<rect x={g.x0} y={g.T} width={g.S} height={g.S} fill={COLORS.purple} stroke={COLORS.line} stroke-width="1.5"
						onpointermove={(e) => hover(e, "none", L.none)} onpointerleave={() => (tip = null)} />
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<rect class="grow" style:x="{mid.x}px" style:y="{mid.y}px" style:width="{mid.size}px" style:height="{mid.size}px" fill={COLORS.partial}
						onpointermove={(e) => hover(e, "partial", L.partial)} onpointerleave={() => (tip = null)} />
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<rect class="grow late" style:x="{small.x}px" style:y="{small.y}px" style:width="{small.size}px" style:height="{small.size}px" fill={COLORS.exact}
						onpointermove={(e) => hover(e, "exact", L.exact)} onpointerleave={() => (tip = null)} />

					<text class="lbl" x={g.x0 + g.S * 0.05} y={g.T + g.S * 0.95} style:font-size="{fs.xs}px" font-weight="600">{total_label}</text>

					<g class="fade" class:on={level >= 2}>
						<text class="lbl" x={g.x0 + g.S * 0.05} y={g.T + g.S * 0.74} style:font-size="{fs.big}px" font-weight="800">{pct(share.none)}</text>
						<text class="lbl" x={g.x0 + g.S * 0.05} y={g.T + g.S * 0.74 + fs.sm * 1.4} style:font-size="{fs.sm}px" font-weight="600">{none_label}</text>
					</g>

					<g class="fade" class:on={level >= 3}>
						<text bind:this={partBig} class="lbl" x={g.x0 + g.S * 0.05} y={g.T + g.S * 0.06 + fs.mid} style:font-size="{fs.mid}px" font-weight="800">{pct(share.partial)}</text>
						<text bind:this={partSm} class="lbl" x={g.x0 + g.S * 0.05} y={g.T + g.S * 0.06 + fs.mid + fs.sm * 1.3} style:font-size="{fs.sm}px" font-weight="600">{partial_label}</text>
					</g>
					<path bind:this={arrowEl} class="arrow" class:on={level >= 3} d={arrowD} fill="none" stroke={COLORS.line} stroke-width="2.25" stroke-linecap="round"
						marker-end="url(#sq-ah)" style:stroke-dasharray="{arrowLen} {arrowLen}" style:stroke-dashoffset="{level >= 3 ? 0 : arrowLen}px" />

					<line class="fade" class:on={level >= 4} x1={g.R - g.sr / 2} x2={g.R - g.sr / 2} y1={g.T + g.sr} y2={g.T + g.sb + g.S * 0.09} stroke={COLORS.line} stroke-width="1.5" />
				</svg>
				<div class="box" class:on={level >= 4} style:font-size="{clamp(g.S * 0.042, 14, 19)}px" style:width="{Math.min(300, g.S * 0.6)}px" style:left="{g.R - Math.min(300, g.S * 0.6)}px" style:top="{g.T + g.sb + g.S * 0.09}px">
					{@html md(box)}
				</div>
				{#if tip}
					<div class="tip" style:opacity="1" style:left="{tip.x}px" style:top="{tip.y}px"><b>{tip.name}</b><br />{tip.n} predictions · {tip.p}</div>
				{/if}
			{/if}
		</div>
		<div class="legend" class:hide={level < 1}>
			<div><span class="sw" style:background={COLORS.exact}></span>{L.exact} <b>{fmt(N.exact)}</b> ({pct(share.exact)})</div>
			<div><span class="sw" style:background={COLORS.partial}></span>{L.partial} <b>{fmt(N.partial)}</b> ({pct(share.partial)})</div>
			<div><span class="sw" style:background={COLORS.purple}></span>{L.none} <b>{fmt(N.none)}</b> ({pct(share.none)})</div>
		</div>
	</div>
</section>

<style>
	.wrap {
		position: relative;
		flex: 1;
		min-height: 0;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		font-family: var(--sans);
	}
	.lbl {
		fill: var(--ink);
	}
	.grow {
		transition: x 0.8s cubic-bezier(0.22, 1, 0.36, 1), y 0.8s, width 0.8s cubic-bezier(0.22, 1, 0.36, 1), height 0.8s cubic-bezier(0.22, 1, 0.36, 1);
	}
	.grow.late {
		transition-delay: 0.25s;
	}
	.fade {
		opacity: 0;
		transition: opacity 0.6s;
	}
	.fade.on {
		opacity: 1;
	}
	.arrow {
		opacity: 0;
		transition: stroke-dashoffset 0.9s ease-in-out 0.3s, opacity 0.3s;
	}
	.arrow.on {
		opacity: 1;
	}
	.box {
		position: absolute;
		background: var(--exact);
		color: var(--card);
		font: 700 19px/1.35 var(--sans);
		padding: 14px 16px;
		border-radius: 4px;
		opacity: 0;
		transform: translateY(10px);
		transition: opacity 0.5s, transform 0.5s;
		pointer-events: none;
		box-shadow: 0 2px 0 var(--line);
	}
	.box.on {
		opacity: 1;
		transform: none;
	}
	.box :global(strong) {
		font-weight: 800;
		font-size: 1.25em;
	}
	.legend {
		transition: opacity 0.5s;
	}
	.legend.hide {
		opacity: 0;
	}
	.tip {
		white-space: nowrap;
	}
</style>
