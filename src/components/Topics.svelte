<script>
	// "Matched predictions by topic", played as a short scene when it scrolls into view:
	//   0. the topic bars: one solid rounded bar per topic, one block per prediction, oldest first
	//   1. the bars pull apart, so each topic gets room of its own
	//   2. each bar splits into separate blocks (a "pole"), and the air years appear under it
	//   3. every block raises a flag; flag height = time from (estimated) taping to coming true, on one even scale
	// Colors follow the categorical palette in slot order, largest topic first. Hover a block or flag for the
	// popup (wait + summary); click or tap to open the details box, which also shows the topic.
	// Words: the doc's {.topics} block, plus {popup} and {details}.
	import { topicNamer } from "$utils/topics.js";
	import { rollups, max } from "d3";
	import { md, CATEGORY } from "$utils/story.js";
	import { matches } from "$utils/matches.js";
	import { getPopupCopy } from "$utils/popup.js";
	import { createPopup, popupMark } from "$utils/popupController.svelte.js";
	import PredictionPopup from "$components/PredictionPopup.svelte";
	import DetailBox from "$components/DetailBox.svelte";

	let {
		title = "",
		sub = "",
		hint = "",
		names = [],
		play = "▶ Play the transition",
		back = "Show the bar chart",
		order = "Order each pole by:",
		order_date = "Air date",
		order_wait = "Wait",
		steps = [],
		note = ""
	} = $props();
	const P = getPopupCopy();
	const pc = createPopup();

	// topic names come from [.names] in the doc: from = workbook name, to = name on the page.
	// Two topics with the same "to" are merged into one bar.
	const topicOf = topicNamer(names);

	const cats = rollups(
		matches,
		(v) => v.slice().sort((a, b) => a.A - b.A || a.days - b.days),
		(d) => topicOf(d)
	)
		.sort((a, b) => b[1].length - a[1].length)
		.map(([cat, list], i) => ({
			cat,
			list,
			color: CATEGORY[i % CATEGORY.length]
		}));
	const maxCount = Math.max(...cats.map((c) => c.list.length));
	const maxDays = max(matches, (d) => d.days);

	const colorOf = Object.fromEntries(cats.map((c) => [c.cat, c.color]));
	const category = (d) => ({ name: topicOf(d), color: colorOf[topicOf(d)] });
	const picked = (d) => pc.tip?.d === d || pc.detail?.d === d;

	// the caption under the buttons: steps from the doc, or these
	const STEPS = [
		"The story’s chart: one block per prediction that came true, grouped by topic.",
		"The bars pull apart, so each topic has room of its own.",
		"Each bar becomes a pole of separate predictions, oldest on the left.",
		"Every prediction raises a flag as tall as its wait."
	];
	const stepText = $derived(
		(steps?.length
			? steps.map((s) => (typeof s === "string" ? s : s.value))
			: STEPS
		).slice(0, 4)
	);

	/* ---------- geometry ---------- */
	let W = $state(0);
	const L = $derived.by(() => {
		const phone = W < 620;
		const LW = phone ? 0 : Math.min(250, Math.round(W * 0.25)),
			RW = phone ? 40 : 52;
		const x0 = phone ? 0 : LW + 14,
			barMax = Math.max(40, W - x0 - RW),
			bw = barMax / maxCount;
		const barH = phone ? 22 : 30,
			rowA = phone ? 50 : 46,
			topA = phone ? 22 : 8;
		const poleH = phone ? 10 : 14,
			FH = phone ? 96 : 108,
			gap = phone ? 1.2 : 2;
		const rowB = FH + poleH + (phone ? 66 : 50),
			topB = FH + (phone ? 30 : 14);
		const n = cats.length;
		return {
			phone,
			LW,
			x0,
			barMax,
			bw,
			barH,
			rowA,
			topA,
			poleH,
			FH,
			gap,
			rowB,
			topB,
			HA: topA + n * rowA - (rowA - barH) + 6,
			HB: topB + (n - 1) * rowB + poleH + 30
		};
	});

	/* ---------- the scene: one number t runs 0 → 3 ---------- */
	let t = $state(0);
	let playing = $state(false);
	const clamp = (v) => Math.max(0, Math.min(1, v));
	const ease = (v) =>
		v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
	const backOut = (v) => {
		const c = 1.2;
		return 1 + (c + 1) * Math.pow(v - 1, 3) + c * Math.pow(v - 1, 2);
	};
	const lerp = (a, b, k) => a + (b - a) * k;
	// progress of phase i (0, 1, 2) with a per-item delay share, eased
	const ph = (i, delay = 0, span = 0.35, f = ease) =>
		f(clamp((t - i - delay * span) / (1 - span)));
	const p1 = $derived(ph(0));
	const p2 = $derived(ph(1));
	const step = $derived(t <= 0.001 ? 0 : t <= 1 ? 1 : t <= 2 ? 2 : 3);

	let raf = 0;
	function animate(from, to, ms, holdAt = []) {
		cancelAnimationFrame(raf);
		const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
		if (reduce) {
			t = to;
			playing = false;
			return;
		}
		// keyframes: move between whole steps, pausing on each one
		const dir = Math.sign(to - from);
		const segs = [];
		let a = from;
		while (a !== to) {
			const b =
				dir > 0
					? Math.min(to, Math.floor(a) + 1)
					: Math.max(to, Math.ceil(a) - 1);
			segs.push({
				a,
				b,
				ms: Math.abs(b - a) * ms,
				hold: holdAt.includes(b) ? 450 : 0
			});
			a = b;
		}
		playing = true;
		let i = 0,
			start = performance.now();
		const tick = (now) => {
			const s = segs[i];
			if (!s) {
				playing = false;
				return;
			}
			const k = Math.min(1, (now - start) / s.ms);
			t = lerp(s.a, s.b, k);
			if (now - start >= s.ms + s.hold) {
				i++;
				start = now;
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
	}
	function playScene() {
		pc.hide();
		t = 0;
		cancelAnimationFrame(raf);
		const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
		if (reduce) return animate(0, 3, 1);
		setTimeout(() => animate(0, 3, 1500, [1, 2]), 900);
	}
	function showBars() {
		pc.hide();
		animate(t, 0, 600);
	}

	// play once, the first time the chart comes into view
	let stage = $state();
	$effect(() => {
		if (!stage) return;
		const io = new IntersectionObserver(
			(es) => {
				if (es.some((e) => e.isIntersecting)) {
					io.disconnect();
					playScene();
				}
			},
			{ threshold: 0.35 }
		);
		io.observe(stage);
		return () => {
			io.disconnect();
			cancelAnimationFrame(raf);
		};
	});

	/* ---------- order: air date or wait (animated) ---------- */
	let sort = $state("date");
	let sortK = $state(1);
	let prevSort = "date";
	const orderOf = (list, s) => {
		const l =
			s === "date"
				? list
				: [...list].sort((a, b) => b.days - a.days || a.A - b.A);
		return new Map(l.map((d, k) => [d, k]));
	};
	const pos = $derived(
		Object.fromEntries(
			cats.map((c) => [
				c.cat,
				{ date: orderOf(c.list, "date"), wait: orderOf(c.list, "wait") }
			])
		)
	);
	function setSort(s) {
		if (s === sort) return;
		pc.hide();
		prevSort = sort;
		sort = s;
		const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
		if (reduce) return (sortK = 1);
		sortK = 0;
		const st = performance.now();
		const tick = (now) => {
			sortK = Math.min(1, (now - st) / 750);
			if (sortK < 1) requestAnimationFrame(tick);
		};
		requestAnimationFrame(tick);
	}
	// slot of a prediction along its pole, mid-way through a re-sort; the stagger is by its new slot
	const slot = (c, d) => {
		const a = pos[c.cat][prevSort].get(d),
			b = pos[c.cat][sort].get(d);
		return lerp(a, b, ease(clamp(sortK * 1.4 - (b / maxCount) * 0.4)));
	};

	/* ---------- per-mark attributes ---------- */
	const rowY = (k) =>
		lerp(
			L.topA + k * L.rowA,
			L.topB + k * L.rowB,
			ph(0, k / cats.length, 0.25)
		);
	const H = $derived(lerp(L.HA, L.HB, p1));
	const fh = (d) => Math.max(1.5, (d.days / maxDays) * L.FH);
	const blk = (c, d) => {
		const s = slot(c, d),
			k = ph(1, s / maxCount);
		return {
			x: L.x0 + s * L.bw + (k * L.gap) / 2,
			w: Math.max(1, L.bw + 1 - k * (L.gap + 1)),
			h: lerp(L.barH, L.poleH, k),
			r: 3 * k
		};
	};
	const flag = (c, d, ci) => {
		const s = slot(c, d),
			k = ph(
				2,
				(ci / cats.length) * 0.35 + (s / maxCount) * 0.65,
				0.5,
				backOut
			);
		const h = Math.max(0, fh(d) * k);
		return {
			x: L.x0 + s * L.bw + L.gap / 2,
			w: Math.max(1, L.bw - L.gap),
			y: -h,
			h: h > 0.2 ? h + L.poleH / 2 : 0
		};
	};
	// the rounded clip that makes the bar look solid at first; it opens up as the bar splits
	const clip = (c) => {
		const n = c.list.length;
		return {
			x: lerp(L.x0, L.x0 - 3, p2),
			y: lerp(0, -L.FH - 20, p2),
			w: lerp(n * L.bw, n * L.bw + 6, p2),
			h: lerp(L.barH, L.FH + L.poleH + 40, p2),
			r: lerp(5, 0, p2)
		};
	};
	const nameY = () =>
		L.phone
			? lerp(-7, -L.FH - 10, p1)
			: lerp(L.barH / 2 + 5, L.poleH / 2 + 5, p2);
	const cntY = () => lerp(L.barH / 2 + 5, L.poleH / 2 + 5, p2);
	// year labels under a pole (air-date order only); skip a label that would crowd the one before
	const years = (c) => {
		const out = [];
		let prev = "",
			lastX = -99;
		c.list.forEach((d, j) => {
			const y = d.a.slice(0, 4);
			if (y === prev) return;
			prev = y;
			const x = L.x0 + j * L.bw;
			out.push({ x, label: x - lastX >= 24 ? "’" + y.slice(2) : "" });
			if (x - lastX >= 24) lastX = x;
		});
		return out;
	};
	const uid = Math.random().toString(36).slice(2, 7);
</script>

<section class="topics">
	<div class="in">
		{#if title}<h2>{@html md(title)}</h2>{/if}
		{#if sub}<p class="sub">{@html md(sub)}</p>{/if}

		<div class="ctl">
			<button class="btn" onclick={playScene}>{play}</button>
			<button
				class="btn ghost"
				onclick={showBars}
				disabled={t === 0 && !playing}>{back}</button
			>
			<span class="sp"></span>
			<span class="lab">{order}</span>
			<div class="seg" role="group" aria-label={order}>
				<button aria-pressed={sort === "date"} onclick={() => setSort("date")}
					>{order_date}</button
				>
				<button aria-pressed={sort === "wait"} onclick={() => setSort("wait")}
					>{order_wait}</button
				>
			</div>
		</div>
		<p class="cap" aria-live="polite">
			<b>{step + 1} / {stepText.length}</b><span>{stepText[step]}</span>
		</p>

		<div class="stage" bind:clientWidth={W} bind:this={stage}>
			{#if W}
				<svg
					viewBox="0 0 {W} {H}"
					height={H}
					role="group"
					aria-label={title || "Matched predictions by topic"}
				>
					{#each cats as c, k (c.cat)}
						{@const cl = clip(c)}
						<clipPath id="tc-{uid}-{k}"
							><rect
								x={cl.x}
								y={cl.y}
								width={cl.w}
								height={cl.h}
								rx={cl.r}
							/></clipPath
						>
						<g class="row" transform="translate(0,{rowY(k)})">
							<g class="years" style:opacity={sort === "date" ? p2 : 0}>
								{#each years(c) as y}
									<line x1={y.x} x2={y.x} y1={L.poleH} y2={L.poleH + 5} />
									{#if y.label}<text x={y.x + 1} y={L.poleH + 16}
											>{y.label}</text
										>{/if}
								{/each}
							</g>
							<text
								class="tname"
								x={L.phone ? 0 : L.LW}
								y={nameY()}
								text-anchor={L.phone ? "start" : "end"}>{c.cat}</text
							>
							<text
								class="cnt"
								fill={c.color}
								x={L.x0 + c.list.length * L.bw + 8}
								y={cntY()}>{c.list.length}</text
							>
							<g clip-path="url(#tc-{uid}-{k})">
								{#each c.list as d (d)}
									{@const b = blk(c, d)}
									{@const f = flag(c, d, k)}
									<g
										class="mk"
										class:sel={picked(d)}
										tabindex="0"
										role="button"
										aria-label="{c.cat}: {d.s || d.p}. {d.dur}."
										use:popupMark={{ pc, d, color: c.color }}
									>
										<rect
											class="hit"
											x={L.x0 + slot(c, d) * L.bw}
											width={L.bw}
											y={t > 2 ? -L.FH : 0}
											height={t > 2 ? L.FH + L.poleH : b.h}
										/>
										<rect
											class="flag"
											x={f.x}
											width={f.w}
											y={f.y}
											height={f.h}
											rx="3"
											fill={c.color}
										/>
										<rect
											class="blk"
											x={b.x}
											width={b.w}
											y="0"
											height={b.h}
											rx={b.r}
											fill={c.color}
										/>
									</g>
								{/each}
							</g>
						</g>
					{/each}
				</svg>
			{/if}
		</div>

		{#if note}<p class="note">{@html md(note)}</p>{/if}

		{#if pc.detail}
			<DetailBox {pc} copy={P.details} popupCopy={P.popup} {category} />
		{:else if hint}
			<p class="det-hint">{hint}</p>
		{/if}
	</div>
	<PredictionPopup {pc} copy={P.popup} arch={false} />
</section>

<style>
	.topics {
		padding: 40px max(4vw, 16px) 90px;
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
		font: 500 16px/1.45 var(--sans);
		margin: 0 0 16px;
		max-width: 60ch;
	}
	.ctl {
		display: flex;
		flex-wrap: wrap;
		gap: 10px 14px;
		align-items: center;
		margin: 0 0 6px;
	}
	.ctl .sp {
		flex: 1;
	}
	.ctl .lab {
		font: 600 13px var(--sans);
	}
	/* the starter has global button styles (grey fill, faded when disabled): set our own */
	.ctl button {
		font: 700 14px var(--sans);
		min-height: 40px;
		cursor: pointer;
		box-shadow: none;
		opacity: 1;
	}
	.btn {
		color: var(--card);
		background: var(--ink);
		border: 2px solid var(--ink);
		border-radius: 5px;
		padding: 7px 14px;
	}
	.btn.ghost {
		background: transparent;
		color: var(--ink);
	}
	.btn:disabled {
		opacity: 0.45;
		cursor: default;
	}
	.seg {
		display: inline-flex;
		border: 2px solid var(--line);
		border-radius: 5px;
		overflow: hidden;
	}
	.seg button {
		color: var(--ink);
		background: var(--page);
		border: 0;
		border-radius: 0;
		padding: 7px 12px;
	}
	.seg button + button {
		border-left: 2px solid var(--line);
	}
	.seg button[aria-pressed="true"] {
		background: var(--line);
		color: #fff;
	}
	.ctl button:focus-visible {
		outline: 3px solid var(--line);
		outline-offset: 2px;
	}
	.cap {
		font: 600 15px/1.4 var(--serif);
		min-height: 1.4em;
		margin: 6px 0 14px;
		display: flex;
		gap: 10px;
		align-items: baseline;
	}
	.cap b {
		font: 800 12px var(--sans);
		background: var(--ink);
		color: var(--card);
		border-radius: 3px;
		padding: 2px 7px;
		flex: none;
	}
	.stage {
		position: relative;
	}
	svg {
		display: block;
		width: 100%;
		overflow: visible;
	}
	svg text {
		font: 600 10px var(--sans);
		fill: var(--ink);
	}
	svg .tname {
		font: 700 15px var(--sans);
	}
	svg .cnt {
		font: 800 15px var(--sans);
	}
	.years text {
		font-variant-numeric: tabular-nums;
		opacity: 0.8;
	}
	.years line {
		stroke: var(--ink);
		stroke-opacity: 0.5;
	}
	.mk {
		cursor: pointer;
	}
	.mk:focus {
		outline: none;
	}
	.hit {
		fill: transparent;
	}
	.flag {
		fill-opacity: 0.42;
	}
	.mk:hover .hit {
		fill: color-mix(in srgb, var(--ink) 6%, transparent);
	}
	.mk:focus-visible .blk,
	.mk:focus-visible .flag,
	.mk.sel .blk,
	.mk.sel .flag {
		stroke: var(--ink);
		stroke-width: 1.5;
	}
	.mk.sel .hit {
		fill: color-mix(in srgb, var(--ink) 8%, transparent);
	}
	.note {
		font: 500 13.5px/1.45 var(--sans);
		opacity: 0.85;
		margin: 14px 0 0;
		max-width: 80ch;
	}
	.det-hint {
		font: 500 15px/1.45 var(--sans);
		margin: 16px 0 0;
		opacity: 0.85;
	}
	@media (max-width: 600px) {
		.ctl .sp {
			display: none;
		}
		.ctl .lab {
			flex-basis: 100%;
			margin-bottom: -4px;
		}
	}
</style>
