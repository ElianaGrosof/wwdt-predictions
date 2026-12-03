<script>
	/**
	 * Scatter scrolly: when each prediction aired (x) vs. how long it took to come true (y).
	 *
	 * Each step in the doc's {.scatter} [.steps] list picks a `view`:
	 *   shortest  – highlight the fastest prediction (more than 0 days)
	 *   longest   – highlight the slowest prediction
	 *   average   – color one `group` (all | exact | partial), draw its average line,
	 *               and optionally point at highlight1 / highlight2
	 *               written as "YYYY-MM-DD | Panelist name | label text"
	 *   all       – every dot in color, nothing else (also the fallback)
	 *
	 * Any step can also have:
	 *   zoom: week | months | years | all – show only one band of waits on a plain (linear) y-axis:
	 *         0–7 days, up to about 6 months, 6 months to 2 years, or everything.
	 *         Dots outside the band slide off the chart. Leave it out for the block's normal y-axis.
	 *   highlight1 / highlight2 – point an arrow at a prediction (any view except shortest/longest)
	 *   place1 / place2 – where that arrow's label sits relative to its dot: ul, ur, ll or lr
	 *         (up-left, up-right, low-left, low-right). Zoomed steps pick a side by themselves if left out.
	 *   ticks – rename this step's y-axis labels (zoomed steps only), bottom to top, separated by commas
	 *   cue – reader instructions drawn on the chart as an arrow label instead of in the step card
	 *         (e.g. "Hover over any dot…"). Point it with cue_dot, written like highlight1;
	 *         cue_place (ul, ur, ll, lr) picks the label's side, or it picks one by itself.
	 *         The target dot grows and pulses. Leave `text:` out to show the cue with no card.
	 *   wide: yes – the chart slides out to the full width of the screen (desktop only), for exploring.
	 *         Scrolling past the last step keeps the last step's view.
	 *
	 * `y_scale` in the doc picks the y-axis: log (default), sqrt or linear.
	 *
	 * Hovering a dot shows the popup (arch + band); clicking or tapping opens the details box
	 * after the chart section. Words come from the doc's {popup} and {details} blocks.
	 */
	import { scaleTime, scaleSqrt, scaleLog, scaleLinear, timeYear, timeFormat, mean } from "d3";
	import { untrack } from "svelte";
	import { draw, fade } from "svelte/transition";
	import Scrolly from "$components/helpers/Scrolly.svelte";
	import { matches } from "$utils/matches.js";
	import { COLORS, md, escape, fmtLong, parse, yd, approx, findHighlight } from "$utils/story.js";
	import { getLabels } from "$utils/labels.js";
	import { getPopupCopy } from "$utils/popup.js";
	import { createPopup, popupMark } from "$utils/popupController.svelte.js";
	import PredictionPopup from "$components/PredictionPopup.svelte";
	import DetailBox from "$components/DetailBox.svelte";

	let { y_label = "", x_label = "", hint = "", y_scale = "log", ticks = "", steps = [] } = $props();
	const L = getLabels();
	// unique per chart, so the story can hold more than one scatter block
	const uid = $props.id();

	let value = $state(undefined);
	let w = $state(0);
	let h = $state(0);
	const P = getPopupCopy();
	const pc = createPopup({ pageFlow: true });
	// legend filter: null = both kinds, or "exact" / "partial" to show only that kind
	let filter = $state(null);
	$effect(() => {
		const f = filter;
		untrack(() => {
			if (pc.tip && f && pc.tip.d.group !== f) pc.hide();
			if (pc.detail && f && pc.detail.d.group !== f) pc.closeDetail(false);
		});
	});
	let phone = $state(false);
	$effect(() => {
		const mq = matchMedia("(max-width: 760px)");
		const set = () => (phone = mq.matches);
		set();
		mq.addEventListener("change", set);
		return () => mq.removeEventListener("change", set);
	});
	// A new step dismisses the preview. Open details stay readable while the page scrolls.
	$effect(() => {
		active;
		untrack(() => pc.hide());
	});
	const picked = (d) => pc.tip?.d === d || pc.detail?.d === d;

	// keep the last step's view when the reader scrolls past the end (or back above the start)
	let last = $state(0);
	$effect(() => {
		if (value !== undefined) last = value;
	});
	const active = $derived(value ?? last);
	const step = $derived(steps[active] || {});

	// ---------- data ----------
	const groupName = $derived({ exact: L.exact, partial: L.partial });
	const groupColor = (g) => (g === "exact" ? COLORS.exact : COLORS.partial);
	const byGroup = (g) => (g === "all" ? matches : matches.filter((d) => d.group === g));

	const positive = matches.filter((d) => d.days > 0);
	const minDays = Math.min(...positive.map((d) => d.days));
	const shortest = positive.find((d) => d.days === minDays);
	const longest = matches.reduce((a, b) => (b.days > a.days ? b : a));

	const averages = { all: mean(matches, (d) => d.days), exact: mean(byGroup("exact"), (d) => d.days), partial: mean(byGroup("partial"), (d) => d.days) };
	const avgText = { all: approx(averages.all), exact: yd(averages.exact), partial: yd(averages.partial) };
	const counts = { exact: byGroup("exact").length, partial: byGroup("partial").length };

	// display copies of two questions with transcription slips removed
	const CLEAN_Q = {
		"2026-07-18|Dulcé Sloan": "Now, panel, what’s going to happen at the World Cup final?",
		"2006-06-03|Sue Ellicott": "Now, panel, what’s going to happen in the magnificent life of Brangelina’s new baby?"
	};
	const question = (d) => CLEAN_Q[`${d.a}|${d.who}`] || d.q;

	// "2022-05-14 | Faith Salie | Tom Brady signed retirement footballs."
	function parseHighlight(str) {
		if (!str) return null;
		return findHighlight(str, matches);
	}

	// where highlight labels sit, as [date, days] for highlight1 and highlight2, per y-axis type.
	// Move these to change label placement; labels are kept inside the plot automatically.
	const HIGHLIGHT_SPOTS_BY_SCALE = {
		log: [
			["2000-09-01", 70],
			["2000-09-01", 4]
		],
		sqrt: [
			["2001-01-01", 2400],
			["2017-06-01", 4600]
		],
		linear: [
			["2001-01-01", 5200],
			["2015-01-01", 6400]
		]
	};
	const HIGHLIGHT_SPOTS = $derived(HIGHLIGHT_SPOTS_BY_SCALE[y_scale] || HIGHLIGHT_SPOTS_BY_SCALE.log);

	// ---------- zoom bands (set `zoom:` on a step) ----------
	// domain is [shortest, longest] wait in days; ticks are [days, label], bottom to top.
	const ZOOMS = {
		week: {
			domain: [0, 7.4],
			ticks: [[0, "Same day"], [1, "1 day"], [2, "2 days"], [3, "3 days"], [4, "4 days"], [5, "5 days"], [6, "6 days"], [7, "1 week"]]
		},
		months: {
			domain: [0, 184],
			ticks: [[0, "Same day"], [30, "1 mo"], [61, "2 mo"], [91, "3 mo"], [122, "4 mo"], [152, "5 mo"], [182, "6 mo"]]
		},
		years: {
			domain: [160, 760],
			ticks: [[182, "6 mo"], [274, "9 mo"], [365, "1 yr"], [456, "15 mo"], [548, "18 mo"], [639, "21 mo"], [730, "2 yrs"]]
		},
		all: {
			domain: [0, 6800],
			ticks: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18].map((yr) => [yr * 365.25, yr ? yr + " yrs" : "Same day"])
		}
	};
	const SIDES = ["ul", "ur", "ll", "lr"];
	const zoomName = $derived(ZOOMS[step.zoom] ? step.zoom : null);
	const zoom = $derived(zoomName ? ZOOMS[zoomName] : null);

	// ---------- what the current step shows ----------
	const view = $derived.by(() => {
		const v = step.view;
		if (v === "shortest") return { focus: [shortest], group: null, avg: null, notes: [{ d: shortest, side: "ul", lines: [shortest.dur] }] };
		if (v === "longest") {
			const dur = longest.dur;
			const lines = dur.length > 18 ? [dur.replace(/ and .*/, ""), dur.replace(/^.* and /, "and ")] : [dur];
			return { focus: [longest], group: null, avg: null, notes: [{ d: longest, side: "lr", lines }] };
		}
		const hs = [step.highlight1, step.highlight2].map(parseHighlight);
		const places = [step.place1, step.place2].map((p) => (p || "").trim());
		const notes = hs
			.map((x, i) => {
				if (!x) return null;
				const n = { d: x.d, lines: [x.d.dur], label: x.label };
				if (SIDES.includes(places[i])) n.side = places[i];
				else if (zoom) n.side = "auto";
				else n.at = HIGHLIGHT_SPOTS[i];
				return n;
			})
			.filter(Boolean);
		const cueDot = step.cue ? parseHighlight(step.cue_dot)?.d || null : null;
		if (cueDot) {
			const cp = (step.cue_place || "").trim();
			notes.push({ d: cueDot, cue: true, lines: wrapWords(step.cue.trim(), narrow ? 22 : 28), side: SIDES.includes(cp) ? cp : "auto" });
		}
		if (v === "average") {
			const g = ["all", "exact", "partial"].includes(step.group) ? step.group : "all";
			return { focus: notes.map((n) => n.d), group: g, avg: g, notes };
		}
		return { focus: notes.map((n) => n.d), group: "all", avg: null, notes };
	});

	// ---------- full-width "explore" step (wide: yes) ----------
	let sectionEl = $state();
	let stepsEl = $state();
	let wideBox = $state(null);
	const yes = (v) => !!v && !/^(no|false|0)$/i.test(String(v).trim());
	const wide = $derived(!phone && yes(step.wide));
	function measure() {
		if (!sectionEl || !stepsEl) return;
		const cs = getComputedStyle(sectionEl);
		const gap = parseFloat(cs.columnGap) || 0;
		const content = sectionEl.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
		const sr = stepsEl.getBoundingClientRect();
		const vw = document.documentElement.clientWidth;
		const pad = Math.max(16, vw * 0.025);
		wideBox = { left: sr.left - pad + sr.width + gap, right: Math.max(0, vw - pad - (sr.left + content)) };
	}
	$effect(() => {
		if (!wide) return;
		measure();
		addEventListener("resize", measure);
		return () => removeEventListener("resize", measure);
	});

	const isOn = (d) => view.focus.includes(d) || view.group === "all" || (view.group && d.group === view.group);

	// ---------- layout ----------
	const narrow = $derived(w < 520);
	// bottom margin leaves room for the angled year labels
	const m = $derived({ t: 30, r: narrow ? 10 : 24, b: narrow ? 62 : 70, l: narrow ? 56 : 66 });
	const x = $derived(scaleTime().domain([new Date(2000, 0, 1), new Date(2027, 0, 1)]).range([m.l, Math.max(m.l + 1, w - m.r)]));
	// y-axis options (set y_scale in the doc). Log spreads out the many short waits;
	// predictions that came true the same day sit on the "Same day" line at the bottom.
	const SAME_DAY = 0.6;
	const Y_SCALES = {
		log: {
			make: () => scaleLog().domain([SAME_DAY, 7000]),
			value: (days) => Math.max(days, SAME_DAY),
			ticks: [[SAME_DAY, "Same day"], [1, "1 day"], [7, "1 week"], [30, "1 mo"], [182, "6 mo"], [365, "1 yr"], [1826, "5 yrs"], [5479, "15 yrs"]]
		},
		sqrt: {
			make: () => scaleSqrt().domain([0, 6800]),
			value: (days) => days,
			ticks: [[0, "0"], [30, "1 mo"], [182, "6 mo"], [365, "1 yr"], [730, "2 yrs"], [1826, "5 yrs"], [3652, "10 yrs"], [5479, "15 yrs"]]
		},
		linear: {
			make: () => scaleLinear().domain([0, 6800]),
			value: (days) => days,
			ticks: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18].map((yr) => [yr * 365.25, yr ? yr + " yrs" : "0"])
		}
	};
	const ys = $derived(
		zoom ? { make: () => scaleLinear().domain(zoom.domain), value: (days) => days, ticks: zoom.ticks } : Y_SCALES[y_scale] || Y_SCALES.log
	);
	const yBase = $derived(ys.make().range([Math.max(m.t + 1, h - m.b), m.t]));
	const y = (days) => yBase(ys.value(days));
	// tick labels can be renamed from the doc: `ticks:` is a comma-separated list, one label per tick, bottom to top
	const yTicks = $derived.by(() => {
		const src = zoom ? step.ticks : ticks;
		const custom = src ? src.split(",").map((t) => t.trim()) : [];
		return custom.length === ys.ticks.length ? ys.ticks.map(([v], i) => [v, custom[i]]) : ys.ticks;
	});
	const xTicks = $derived(x.ticks(timeYear.every(narrow ? 4 : 2)));
	const xFmt = timeFormat("%Y");
	const R0 = $derived(narrow ? 4 : 5.5);
	// in a zoomed step, dots outside the band slide off the chart and are hidden
	const inBand = (d) => !zoom || (d.days >= zoom.domain[0] - 0.5 && d.days <= zoom.domain[1] + 0.5);

	// draw focused dots last so they sit on top
	const ordered = $derived(
		[...matches].sort((a, b) => {
			const s = (d) => (view.focus.includes(d) ? 2 : isOn(d) ? 1 : 0);
			return s(a) - s(b);
		})
	);

	function wrapWords(t, n) {
		const out = [];
		let cur = "";
		t.split(" ").forEach((word) => {
			if ((cur + " " + word).trim().length > n) {
				out.push(cur.trim());
				cur = word;
			} else cur += " " + word;
		});
		if (cur.trim()) out.push(cur.trim());
		return out;
	}

	// label + concave arrow for each note; text size is estimated so the label can be kept inside the plot
	const notes = $derived.by(() => {
		if (!w || !h) return [];
		return view.notes.map((n) => {
			const dx = x(n.d.A) + n.d.dodge * 2 * R0,
				dy = y(n.d.days);
			const big = n.cue ? (narrow ? 14 : 17) : narrow ? 15 : n.label ? 17 : 20;
			const small = narrow ? 13 : 15;
			const quote = n.label && !narrow ? wrapWords("“" + n.label + "”", narrow ? 26 : 34) : [];
			const rows = [...n.lines.map((t) => ({ t, big: true })), ...quote.map((t) => ({ t, big: false }))];
			const width = Math.max(...rows.map((r) => r.t.length * (r.big ? big * 0.56 : small * 0.47)));
			const height = n.lines.length * big * 1.15 + quote.length * small * 1.3;

			let anchor = "start",
				lx,
				ly;
			if (n.at) {
				lx = x(parse(n.at[0]));
				ly = y(n.at[1]);
			} else {
				const side = n.side === "auto" ? (dy > (m.t + h - m.b) / 2 ? "u" : "l") + (dx > (m.l + w - m.r) / 2 ? "l" : "r") : n.side;
				const left = side[1] === "l",
					up = side[0] === "u";
				const ox = Math.max(56, w * 0.12),
					oy = Math.max(60, h * 0.22);
				anchor = left ? "end" : "start";
				lx = left ? dx - ox : dx + ox;
				ly = up ? dy - oy : dy + oy;
			}
			// keep the label inside the plot
			let bx = anchor === "end" ? lx - width : lx;
			let by = ly - big * 0.8;
			const shiftX = bx < m.l ? m.l - bx : bx + width > w - m.r ? w - m.r - (bx + width) : 0;
			const shiftY = by < m.t ? m.t - by : by + height > h - m.b ? h - m.b - (by + height) : 0;
			lx += shiftX;
			ly += shiftY;
			bx += shiftX;
			by += shiftY;

			// arrow: from the label's side, or from under it when the dot sits below/above the label
			let sx, sy, ex, ey, cx, cy;
			if (dx > bx + 12 && dx < bx + width - 12) {
				const below = dy > by + height;
				sx = Math.min(Math.max(dx - 40, bx + 12), bx + width - 12);
				sy = below ? by + height + 6 : by - big - 4;
				ex = dx;
				ey = dy + (below ? -11 : 11);
				cx = sx;
				cy = ey;
			} else {
				const toRight = dx > bx + width / 2;
				sx = toRight ? bx + width + 6 : bx - 6;
				sy = by + big * 0.45;
				ex = dx + (sx < dx ? -3 : 3);
				ey = dy + (sy < dy ? -11 : 11);
				cx = dx;
				cy = sy;
			}
			const tspans = rows.map((r, i) => {
				const step = i === 0 ? 0 : r.big ? big * 1.15 : small * 1.3;
				return { ...r, dy: i === 0 ? 0 : step };
			});
			return { d: n.d, cue: !!n.cue, lx, ly, anchor, big, small, tspans, path: `M${sx},${sy}Q${cx},${cy} ${ex},${ey}` };
		});
	});

	// ---------- detail panel ----------
	const detail = $derived.by(() => {
		const v = step.view;
		const one = (d) =>
			`<div class="det-time">${escape(L.took)} ${escape(d.dur)}</div><div class="det-q">${escape(question(d))}</div><div class="det-p">“${escape(d.p)}” <span class="det-who">— ${escape(d.who)}, ${fmtLong(d.A)}</span></div>`;
		if (v === "shortest") return one(shortest);
		if (v === "longest") return one(longest);
		const hl = view.notes.filter((n) => !n.cue);
		if (hl.length) {
			return `<div class="det-pair">${hl
				.map(
					(n) =>
						`<div><div class="det-time">${escape(L.took)} ${escape(n.d.dur)}</div><div class="det-q">${escape(question(n.d))}</div><div class="det-p">“${escape(n.label)}” <span class="det-who">— ${escape(n.d.who)}, ${fmtLong(n.d.A)}</span></div></div>`
				)
				.join("")}</div>`;
		}
		if (step.cue) return "";
		return `<p class="det-hint">${escape(hint)}</p>`;
	});

</script>

<section class="scrolly scatter" id={uid} bind:this={sectionEl}>
	<div class="steps" bind:this={stepsEl}>
		<Scrolly bind:value>
			{#each steps as s, i}
				<div class="step" class:active={active === i}>
					{#if s.text}<div class="card">{@html md(s.text)}</div>{/if}
				</div>
			{/each}
		</Scrolly>
	</div>

	<div
		class="figure sc-figure"
		class:wide
		style:margin-left={wide && wideBox ? `${-wideBox.left}px` : "0px"}
		style:margin-right={wide && wideBox ? `${-wideBox.right}px` : "0px"}
		aria-label="Scatter plot of when each prediction aired against how long it took to come true">
		<div class="sc-wrap" bind:clientWidth={w} bind:clientHeight={h}>
			{#if w && h}
				<svg width={w} height={h} role="img" aria-label="Each dot is a prediction that came true, at least in part">
					<defs>
						<clipPath id="sc-clip-{uid}">
							<rect x={0} y={m.t - R0 * 2} width={w} height={Math.max(0, h - m.b - m.t + R0 * 4)} />
						</clipPath>
						<marker id="sc-arrow-{uid}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
							<path d="M0,0L10,5L0,10z" fill={COLORS.line} />
						</marker>
					</defs>

					<!-- axes -->
					<g class="axis">
						{#key zoomName}
							<g in:fade={{ duration: 500 }}>
								{#each yTicks as [v, label], i}
									<line x1={m.l} x2={w - m.r} y1={y(v)} y2={y(v)} stroke={COLORS.line} stroke-opacity={i ? 0.25 : 0.7} stroke-width={i ? 1 : 1.5} />
									<text x={m.l - 8} y={y(v) + 4} text-anchor="end">{label}</text>
								{/each}
							</g>
						{/key}
						<text class="axis-title" x={m.l - 8} y={m.t - 14}>{y_label}</text>
						{#each xTicks as t}
							<line x1={x(t)} x2={x(t)} y1={h - m.b} y2={h - m.b + 5} stroke={COLORS.line} />
							<text x={x(t)} y={h - m.b + 14} text-anchor="end" transform="rotate(-45 {x(t)} {h - m.b + 14})">{xFmt(t)}</text>
						{/each}
						<text class="axis-title" x={(m.l + w - m.r) / 2} y={h - 6} text-anchor="middle">{x_label}</text>
					</g>

					<!-- average lines -->
					{#each ["all", "exact", "partial"] as g}
						{@const ay = y(averages[g])}
						<g class="avg" style:opacity={view.avg === g && (!zoom || (averages[g] >= zoom.domain[0] && averages[g] <= zoom.domain[1])) ? 1 : 0}>
							<line x1={m.l} x2={w - m.r} y1={ay} y2={ay} stroke={g === "all" ? COLORS.ink : groupColor(g)} stroke-width="2" stroke-dasharray="6 5" />
							<text class="halo" x={m.l + 6} y={ay - 8}>{L.average} {avgText[g]}</text>
						</g>
					{/each}

					<!-- dots -->
					<g clip-path="url(#sc-clip-{uid})">
						{#each ordered as d (d.a + d.who + d.p)}
							{@const on = isOn(d)}
							{@const shown = inBand(d) && (!filter || d.group === filter)}
							{@const focus = view.focus.includes(d) || picked(d)}
							<circle
								class="dot"
								cx={x(d.A) + d.dodge * 2 * R0}
								cy={y(d.days)}
								style:cy="{y(d.days)}px"
								r={focus ? R0 * 1.7 : R0}
								style:r="{focus ? R0 * 1.7 : R0}px"
								style:fill={on ? groupColor(d.group) : COLORS.fade}
								style:fill-opacity={!shown ? 0 : on ? 1 : 0.18}
								style:stroke-opacity={shown ? 1 : 0}
								style:pointer-events={shown ? "auto" : "none"}
								style:stroke={picked(d) ? COLORS.ink : on ? COLORS.card : "none"}
								style:stroke-width={picked(d) ? 2.5 : focus ? 2 : 1}
								role="button"
								tabindex={shown ? 0 : -1}
								aria-label={d.s || d.p}
								use:popupMark={{ pc, d, color: groupColor(d.group) }}
							/>
						{/each}
					</g>

					<!-- arrows and labels for this step -->
					{#key active}
						{#each notes as n}
							<g in:fade={{ duration: 300 }}>
								{#if n.cue}
									<circle class="cue-pulse" cx={x(n.d.A) + n.d.dodge * 2 * R0} cy={y(n.d.days)} r={R0 * 1.7} stroke={groupColor(n.d.group)} />
								{/if}
								<text class="note halo" class:cue={n.cue} x={n.lx} y={n.ly} text-anchor={n.anchor}>
									{#each n.tspans as tsp, i}
										<tspan
											x={n.lx}
											dy={tsp.dy}
											class:big={tsp.big}
											style:font-size="{tsp.big ? n.big : n.small}px">{tsp.t}</tspan
										>
									{/each}
								</text>
								<path
									d={n.path}
									fill="none"
									stroke={COLORS.line}
									stroke-width="2.25"
									stroke-linecap="round"
									marker-end="url(#sc-arrow-{uid})"
									in:draw={{ duration: 700, delay: 150 }}
								/>
							</g>
						{/each}
					{/key}
				</svg>
			{/if}
		</div>

		<div class="legend filter" role="group" aria-label="Show only one kind of prediction">
			{#each ["exact", "partial"] as g}
				<button
					type="button"
					class:on={filter === g}
					class:off={filter && filter !== g}
					aria-pressed={filter === g}
					onclick={() => (filter = filter === g ? null : g)}
					><span class="sw dot" style:background={g === "exact" ? COLORS.exact : COLORS.partial}></span>{groupName[g]} <b>{counts[g]}</b></button
				>
			{/each}
		</div>

		<div class="sc-detail">{@html detail}</div>
	</div>
	<PredictionPopup {pc} copy={P.popup} />
</section>
{#if pc.detail}
	<div class="scrolly-details">
		<DetailBox {pc} copy={P.details} popupCopy={P.popup} {question} />
	</div>
{/if}

<style>
	.sc-figure {
		height: 88vh;
		height: 88svh; /* small viewport: stays clear of mobile browser toolbars */
		top: 6vh;
		transition:
			margin-left 0.7s cubic-bezier(0.33, 0, 0.2, 1),
			margin-right 0.7s cubic-bezier(0.33, 0, 0.2, 1);
	}
	.sc-wrap {
		position: relative;
		flex: 1;
		min-height: 0;
	}
	.sc-wrap svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		font-family: var(--sans);
	}
	.axis text {
		font: 400 13px var(--sans);
		fill: var(--ink);
	}
	.axis .axis-title {
		font: 700 14px var(--sans);
	}
	.avg {
		transition: opacity 0.6s;
	}
	.avg text {
		font: 700 14px var(--sans);
		fill: var(--ink);
	}
	.halo {
		paint-order: stroke;
		stroke: var(--page);
		stroke-width: 5px;
		stroke-linejoin: round;
	}
	.dot {
		transition:
			fill 0.6s,
			fill-opacity 0.6s,
			stroke-opacity 0.6s,
			r 0.6s,
			cy 0.9s cubic-bezier(0.33, 0, 0.2, 1);
		cursor: pointer;
	}
	.dot:focus {
		outline: none;
	}
	.dot:focus-visible {
		stroke: var(--ink) !important;
		stroke-width: 2.5px !important;
	}
	.note {
		fill: var(--line);
		font-family: var(--serif);
		font-style: italic;
	}
	.note .big {
		font-family: var(--sans);
		font-style: normal;
		font-weight: 800;
	}
	.note.cue tspan {
		font-family: var(--sans);
		font-style: normal;
		font-weight: 700;
		fill: var(--ink);
	}
	.cue-pulse {
		fill: none;
		stroke-width: 2.5;
		pointer-events: none;
		transform-box: fill-box;
		transform-origin: center;
		animation: cue-pulse 1.6s ease-out infinite;
	}
	@keyframes cue-pulse {
		from {
			transform: scale(1);
			opacity: 0.9;
		}
		to {
			transform: scale(2.6);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cue-pulse {
			animation: none;
			opacity: 0.6;
		}
	}
	.sc-detail {
		font: 400 16px/1.45 var(--serif);
		min-height: 132px;
		border-top: 1px solid var(--line);
		padding: 12px 4px 0;
	}
	.sc-detail :global(.det-pair) {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 16px;
	}
	.sc-detail :global(.det-pair .det-time) {
		font-size: 16px;
	}
	.sc-detail :global(.det-pair .det-q) {
		font-size: 14px;
	}
	.sc-detail :global(.det-pair .det-p) {
		font-size: 15px;
	}
	@media (max-width: 760px) {
		.sc-figure {
			height: 60vh;
			height: 60svh; /* small viewport: stays clear of mobile browser toolbars */
			top: 0;
		}
		.sc-detail {
			display: none;
		}
		/* the step cards scroll over the chart on phones: let taps reach the dots between cards */
		.steps,
		.step {
			pointer-events: none;
		}
		.card {
			pointer-events: auto;
		}
	}
</style>
