<script>
	// "Matched predictions by topic", lanes version (Dec 3). Laid out like the scatterplots: the step cards scroll up
	// the left column while the chart stays put in a sticky figure on the right (on phones the chart sticks to the
	// top and the cards scroll over it). Each step in the doc's [.steps] picks a view; reaching a step's card plays a
	// timed transition. A step's text is its card, and a topic step's `caption:` is a second paragraph on that card.
	// The lanes step with no text has no card: the chart slides out to the full screen width, like the scatterplot's
	// explore step, and shows lanes_note above it. Views, as the doc names them:
	//   merged       the topic bar chart (one block per prediction, oldest first), with the `merge:` topics as one
	//                bar named `merged:` ("Politics")
	//   focus        the same, with every other bar dimmed
	//   politics     the merged bar alone as a lanes chart
	//   caption      the same chart, with the step's text as a card under it
	//   split        the merged lanes pull apart into one lanes chart per `merge:` topic, with their median waits
	// Any step can also filter its view down to the data point its card mentions; the blocks left out dim:
	//   wait:        a wait range: "under 6 months", "within 1 month", "over 5 years", "more than 332 days"
	//                (a month is 30.44 days, a year 365.25; under/within include the end, over/more than do not)
	//   highlight:   words from one prediction's summary (several separated by |): only those stay bright
	//   only:        topics to keep (separated by |); every other topic dims
	//   In the politics, caption and split views, `topic:` (separated by |) limits wait: and highlight: to those
	//   topics, so the other topic keeps all of its blocks.
	//   bars         the full bar chart, every topic on its own bar
	//   topic_focus  the full bar chart with every bar but the step's `topic:` dimmed
	//   topic        that topic alone as a lanes chart, with its count and median wait; `show:` sets the match
	//                filter for the step (exact = exact or close, partial, or all), and `caption:` adds a card
	//   lanes        the grid: one small lanes chart per topic, each prediction a bar from its estimated taping
	//                date to the day it came true, on one calendar shared by every panel, drawn like a horizontal
	//                flagpole (a solid block where it was made, then a pale run to the day it came true). Readers
	//                can pick topics (the grid reflows to make those panels bigger) and the match level.
	//   With no [.steps], it is the two-step version: bars (scroll_hint), then lanes (lanes_note).
	// The match filter sits above the chart in every view and every view follows it. It is the reader's, except on
	// a topic step with `show:`, which sets it when the step is reached (the reader can still change it there); the
	// reader's choice comes back after. Its labels come from the doc's {labels} block (exact, partial). Colors follow the categorical palette in slot
	// order, largest topic first (after the split); the merged bar takes its largest member's color. Hover a bar for
	// the popup, click or tap to open the details box under the chart. Words: the doc's {.topiclanes} block.
	// (The flagpoles version is Topics.svelte, placed with {.topics}.)
	import { topicNamer } from "$utils/topics.js";
	import { untrack } from "svelte";
	import { rollups, median as d3median, interpolateRgb } from "d3";
	import { md, CATEGORY, COLORS } from "$utils/story.js";
	import { matches } from "$utils/matches.js";
	import { getPopupCopy } from "$utils/popup.js";
	import { getLabels } from "$utils/labels.js";
	import { createPopup, popupMark } from "$utils/popupController.svelte.js";
	import PredictionPopup from "$components/PredictionPopup.svelte";
	import DetailBox from "$components/DetailBox.svelte";
	import Scrolly from "$components/helpers/Scrolly.svelte";

	let {
		title = "",
		sub = "",
		hint = "",
		names = [],
		scroll_hint = "Keep scrolling: each block stretches from when the prediction was made to when it came true.",
		lanes_note = "",
		merged = "Politics",
		merge = "Elections & Campaigns | Government & Political Figures",
		median = "Median wait:",
		steps = [],
		filter_label = "Show:",
		filter_all = "All",
		filter_exact = "Exact or close",
		filter_partial = "Partially correct",
		topic_filter_label = "Topics:",
		topic_all = "All topics"
	} = $props();
	const P = getPopupCopy();
	const LBL = getLabels(); // the doc's {labels}: the match filter's names
	const pcA = createPopup({ pageFlow: true });

	// topic names come from [.names] in the doc: from = workbook name, to = name on the page.
	const topicOf = topicNamer(names || []);
	const byT = (v) => v.slice().sort((a, b) => a.T - b.T || a.B - b.B);
	const mergeSet = new Set(
		String(merge || "")
			.split("|")
			.map((s) => s.trim())
			.filter(Boolean)
	);
	const cats = rollups(matches, byT, (d) => topicOf(d))
		.sort((a, b) => b[1].length - a[1].length)
		.map(([cat, list], i) => ({
			cat,
			list,
			color: CATEGORY[i % CATEGORY.length],
			pol: list.some((d) => mergeSet.has(d.cat)),
			med: d3median(list, (d) => d.days)
		}));
	const colorOf = Object.fromEntries(cats.map((c) => [c.cat, c.color]));

	// the merged bar (Politics): the topics listed under `merge:`, while they still show as one
	let polCats = cats.filter((c) => c.pol);
	const hasMerge =
		!!merged && polCats.length > 1 && !polCats.some((c) => c.cat === merged);
	if (!hasMerge) polCats = [];
	const polSet = new Set(polCats.map((c) => c.cat));
	const mList = byT(polCats.flatMap((c) => c.list));
	const mColor = polCats[0]?.color; // the largest member's color
	const sRows = cats.map((c) => ({ key: c.cat, list: c.list, color: c.color }));
	const mRows = hasMerge
		? [
				{ key: merged, list: mList, color: mColor, merged: true },
				...sRows.filter((r) => !polSet.has(r.key))
			].sort((a, b) => b.list.length - a.list.length)
		: sRows;
	const maxCount = Math.max(...mRows.map((r) => r.list.length));
	// split view: fastest topic on top
	const polByMed = polCats.slice().sort((a, b) => a.med - b.med);
	const labelKeys = [...cats.map((c) => c.cat), ...(hasMerge ? [merged] : [])];
	const countOf = Object.fromEntries([
		...cats.map((c) => [c.cat, c.list.length]),
		[merged, mList.length]
	]);
	const medOf = Object.fromEntries(cats.map((c) => [c.cat, c.med]));
	// durations worked out from the data (numbers and units, like the rest of the story's waits)
	const fmtWait = (n) =>
		n < 60
			? `${Math.round(n)} days`
			: n < 730
				? `${Math.round(n / 30.44)} months`
				: `${(n / 365.25).toFixed(1)} years`;

	const D0 = new Date(2000, 0, 1).getTime(),
		D1 = new Date(2027, 0, 1).getTime();

	const clamp = (v) => Math.max(0, Math.min(1, v));
	const ease = (v) =>
		v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
	const lerp = (a, b, k) => a + (b - a) * k;
	const reduce = () =>
		typeof matchMedia !== "undefined" &&
		matchMedia("(prefers-reduced-motion: reduce)").matches;

	// pack bars into lanes (first lane whose last bar has ended)
	function pack(list, x, TH, gap = 3) {
		const ends = [],
			lane = new Map();
		for (const d of list) {
			const x1 = x(d.T),
				x2 = Math.max(x(d.B), x1 + TH);
			let k = ends.findIndex((e) => e + gap < x1);
			if (k < 0) {
				k = ends.length;
				ends.push(0);
			}
			ends[k] = x2;
			lane.set(d, k);
		}
		return { lane, n: ends.length };
	}

	/* ---------- steps from the doc ---------- */
	const VIEWS = [
		"merged",
		"focus",
		"politics",
		"caption",
		"split",
		"bars",
		"topic_focus",
		"topic",
		"lanes"
	];
	const findTopic = (t) => {
		const name = topicOf({ cat: String(t || "").trim() });
		return cats.find((c) => c.cat.toLowerCase() === name.toLowerCase())?.cat;
	};
	// wait: "under 6 months", "within 1 month", "over 5 years", "more than 332 days"
	const UNIT = { day: 1, week: 7, month: 30.44, year: 365.25 };
	function parseWait(v) {
		const m = String(v || "")
			.toLowerCase()
			.match(
				/(under|within|less than|over|more than)\s+([\d.]+)\s*(day|week|month|year)/
			);
		if (!m) return null;
		return { over: /over|more/.test(m[1]), days: +m[2] * UNIT[m[3]] };
	}
	const showOf = (v) =>
		/exact|close/i.test(v || "")
			? "exact"
			: /partial/i.test(v || "")
				? "partial"
				: "all";
	let lastTopic = null;
	const stepList = (steps || []).length
		? steps.map((s) => {
				let view = VIEWS.includes(s.view) ? s.view : "bars";
				let topic = null;
				const list = (v) =>
					String(v || "")
						.split("|")
						.map((t) => t.trim())
						.filter(Boolean);
				const f = {
					wait: parseWait(s.wait),
					hl: list(s.highlight).map((t) => t.toLowerCase()),
					only: list(s.only).map(findTopic).filter(Boolean),
					scope: ["politics", "caption", "split"].includes(view)
						? list(s.topic).map(findTopic).filter(Boolean)
						: []
				};
				const filt = f.wait || f.hl.length || f.only.length ? f : null;
				if (view === "topic_focus" || view === "topic") {
					// a topic step with no `topic:` keeps the one before it
					topic = s.topic ? findTopic(s.topic) : lastTopic;
					if (topic) lastTopic = topic;
					else view = "bars";
				}
				// a step with no text: the lanes view has no card (the chart goes full width), the others show scroll_hint
				const text = s.text || (view === "lanes" ? "" : scroll_hint);
				return {
					view,
					topic,
					filt,
					show: view === "topic" && s.show ? showOf(s.show) : null,
					text,
					caption: view === "topic" ? s.caption || "" : ""
				};
			})
		: [
				{ view: "bars", text: scroll_hint },
				{ view: "lanes", text: "" }
			];
	const stepTopics = [...new Set(stepList.map((s) => s.topic).filter(Boolean))];
	const layoutOf = (s) =>
		baseOf(s) + (s.filt ? " f:" + JSON.stringify(s.filt) : "");
	const baseOf = (s) =>
		s.view === "caption"
			? "politics"
			: s.view === "topic_focus"
				? "tf:" + s.topic
				: s.view === "topic"
					? "t:" + s.topic
					: s.view;
	const isMergedView = (v) =>
		hasMerge && ["merged", "focus", "politics", "caption"].includes(v);
	// a topic step with `show:` sets the match filter; every other step uses the reader's choice
	const forcedLevel = (s) => s.show || null;
	// each step's card: its text, then a topic step's caption
	const cardOf = stepList.map((s) =>
		[s.text, s.caption]
			.filter(Boolean)
			.map((t) => md(t))
			.map((h) => (/^<(p|ul)\b/.test(h) ? h : `<p>${h}</p>`))
			.join("")
	);

	let idx = $state(0); // the step showing

	// match-level filter ("all", "exact" = exact or close, "partial"): the reader's, unless the step sets it
	// (a click on such a step frees it until the reader moves to another step)
	let userLevel = $state("all");
	let freed = $state(-1); // the step whose `show:` the reader has overridden
	const level = $derived(
		(freed === idx ? null : forcedLevel(stepList[idx])) ?? userLevel
	);
	const LEVELS = [
		{ id: "all", label: () => filter_all, color: "var(--ink)" },
		{
			id: "exact",
			label: () => LBL.exact || filter_exact,
			color: COLORS.exact
		},
		{
			id: "partial",
			label: () => LBL.partial || filter_partial,
			color: COLORS.partial
		}
	];
	const keep = (d) => level === "all" || d.group === level;
	const fCount = $derived(
		Object.fromEntries(
			labelKeys.map((key) => [
				key,
				(key === merged && hasMerge
					? mList
					: cats.find((c) => c.cat === key).list
				).filter(keep).length
			])
		)
	);
	// topic filter for the grid (empty = every topic)
	let picked = $state([]);
	const shownCats = $derived(
		picked.length ? cats.filter((c) => picked.includes(c.cat)) : cats
	);

	/* ---------- shared geometry ---------- */
	let W = $state(0);
	let figH = $state(700); // the sticky figure
	let topH = $state(0),
		belowH = $state(60); // the note and filters above, and the filter and hint below the chart
	const maxH = $derived(Math.max(200, figH - topH - belowH - 12));
	const G = $derived.by(() => {
		const phone = W < 620;
		const LW = phone ? 0 : Math.min(250, Math.round(W * 0.25)),
			x0 = phone ? 0 : LW + 14,
			xr = W - 6;
		const bw = (W - x0 - 44) / maxCount;
		const barH = phone ? 22 : 30,
			rowA = phone ? 50 : 46,
			topA = phone ? 22 : 8;
		const LH = phone ? 7 : 9,
			TH = phone ? 5 : 6, // lane spacing and bar thickness
			gapB = phone ? 20 : 18;
		const x = (t) => x0 + ((t - D0) / (D1 - D0)) * (xr - x0);
		const lane = new Map();
		const rows = cats.map((c) => {
			const pk = pack(c.list, x, TH);
			pk.lane.forEach((v, d) => lane.set(d, v));
			return { n: pk.n };
		});
		const step = phone ? 5 : 2,
			years = [];
		for (let yy = 2000; yy <= 2026; yy += step)
			years.push(new Date(yy, 0, 1).getTime());
		return {
			phone,
			LW,
			x0,
			xr,
			bw,
			barH,
			rowA,
			topA,
			LH,
			TH,
			gapB,
			x,
			lane,
			rows,
			years,
			mPack: pack(mList, x, TH),
			head: phone ? 5 : 8 // the solid "pole" block at the start of each lane bar
		};
	});

	// the grid: one panel per shown topic, on one calendar, sized to fit the sticky chart's height
	const GRID = $derived.by(() => {
		const phone = W < 620,
			n = shownCats.length;
		const cols = phone
			? n <= 2
				? 1
				: 2
			: W >= 860
				? n <= 3
					? n
					: n === 4
						? 2
						: n <= 6
							? 3
							: 4
				: n <= 2
					? n
					: n === 4
						? 2
						: 3;
		const gx = phone ? 14 : 26,
			gy = phone ? 12 : 16;
		const pw = (W - gx * (cols - 1)) / cols;
		const fs = phone ? 12 : 13,
			lineH = fs + 4,
			axisH = phone ? 18 : 20;
		const X = (t) => ((t - D0) / (D1 - D0)) * pw;
		// the panel title: the topic name, wrapped to the panel's width, with the count on its first line
		const wrap = (name) => {
			const room = pw - 30,
				cw = fs * 0.6,
				lines = [];
			let line = "";
			for (const w of name.split(" ")) {
				const t = line ? line + " " + w : w;
				if (line && t.length * cw > room) (lines.push(line), (line = w));
				else line = t;
			}
			lines.push(line);
			return lines;
		};
		// lanes are packed from the bars the match filter shows, so hidden ones leave no empty rows; `all` is the
		// full packing, where a hidden bar waits (it only fades there, see mix)
		const panels = shownCats.map((c, i) => {
			const all = pack(c.list, X, 3, 2),
				vis = c.list.filter(keep);
			return {
				c,
				col: i % cols,
				row: Math.floor(i / cols),
				lines: wrap(c.cat),
				all,
				pk: vis.length === c.list.length ? all : pack(vis, X, 3, 2)
			};
		});
		const nRows = Math.ceil(n / cols);
		const rowLanes = [],
			rowLines = [];
		for (const p of panels) {
			rowLanes[p.row] = Math.max(rowLanes[p.row] || 3, p.pk.n);
			rowLines[p.row] = Math.max(rowLines[p.row] || 1, p.lines.length);
		}
		const fixed =
			rowLines.reduce((a, l) => a + l * lineH + 8 + axisH, 0) +
			(nRows - 1) * gy +
			4;
		const lanesSum = rowLanes.reduce((a, b) => a + b, 0);
		// The lanes share out the sticky chart's height, so fewer panels (or fewer lanes, under the match filter) get
		// taller ones. Two caps keep one or two topics from turning into giant bars: the bar thickness (thMax) and the
		// lane spacing (pitch, at most 3 bars' thickness for one or two topics, 2.2 otherwise). Past the caps the
		// panels stop growing and the space under the grid stays empty.
		const thMax = phone
			? n === 1
				? 11
				: n === 2
					? 10
					: 7
			: n === 1
				? 14
				: n === 2
					? 12
					: n <= 4
						? 11
						: n <= 6
							? 10
							: 9;
		const pitchMax = thMax * (n <= 2 ? 3 : 2.2);
		const LH = Math.max(
			phone ? 3.5 : 4,
			Math.min(pitchMax, (maxH - fixed) / lanesSum)
		);
		const TH = Math.max(2, Math.min(thMax, Math.round(LH * 0.62 * 2) / 2)),
			head = Math.max(3, Math.round(TH * 1.3));
		const tops = [];
		let y = 2;
		for (let r = 0; r < nRows; r++) {
			tops.push(y);
			y += rowLines[r] * lineH + 8 + rowLanes[r] * LH + axisH + gy;
		}
		for (const p of panels) {
			p.x = p.col * (pw + gx);
			p.top = tops[p.row];
			p.lanesTop = p.top + rowLines[p.row] * lineH + 8;
			p.axisY = p.lanesTop + rowLanes[p.row] * LH + 2;
			p.nl = rowLanes[p.row];
		}
		const ticks = [],
			labs = [];
		for (let yy = 2000; yy <= 2025; yy += 5)
			ticks.push(new Date(yy, 0, 1).getTime());
		for (let yy = 2000; yy <= 2020; yy += 10)
			labs.push(new Date(yy, 0, 1).getTime());
		return {
			phone,
			cols,
			pw,
			fs,
			lineH,
			X,
			LH,
			TH,
			head,
			panels,
			ticks,
			labs,
			H: y - gy + 2
		};
	});
	const yearLabel = (t) =>
		G.phone
			? "’" + String(new Date(t).getFullYear()).slice(2)
			: new Date(t).getFullYear();
	const gridYear = (t, pw) =>
		pw < 200
			? "’" + String(new Date(t).getFullYear()).slice(2)
			: new Date(t).getFullYear();

	/* ---------- one layout per view ---------- */
	// A layout gives every block {x, w, hw, y, h, r, color, op, s} (s = its stagger), every topic a clip rect,
	// every label its spots, the year grid, and the grid panels' opacity (pg). Transitions mix two layouts.
	const DIM = 0.16; // blocks of the other topics in the focus views
	const DIM_LABEL = 0.35;
	const LAY = $derived.by(() => {
		const g = G;
		const full = { x: -40, y: -60, w: W + 80, h: 6000, r: 0 };
		const nameY = (top) => (g.phone ? top - 8 : top + 10);
		const laneMark = (d, y, color, op, s) => {
			const x1 = g.x(d.T),
				w = Math.max(g.x(d.B) - x1, g.TH);
			return {
				x: x1,
				w,
				hw: Math.min(g.head, w),
				y,
				h: g.TH,
				r: g.TH / 2,
				color,
				op,
				s
			};
		};

		// focus: true = the merged bar, or a topic's key
		function bars(rows, focus, filt) {
			const n = rows.length,
				HA = g.topA + n * g.rowA - (g.rowA - g.barH) + 6,
				top = g.topA;
			const marks = new Map(),
				clips = {},
				gop = {}, // each topic's opacity (dimming a whole topic at once, so the blocks' seams don't show)
				labels = {};
			rows.forEach((r, k) => {
				const yA = top + k * g.rowA,
					on = !focus || (focus === true ? r.merged : r.key === focus),
					// with a filter, the kept blocks close up and the rest wait, hidden, past the end of the bar
					kept = filt ? r.list.filter(keep) : r.list,
					list = filt ? [...kept, ...r.list.filter((d) => !keep(d))] : r.list,
					rect = { x: g.x0, y: yA, w: kept.length * g.bw, h: g.barH, r: 5 };
				list.forEach((d, j) =>
					marks.set(d, {
						x: g.x0 + j * g.bw,
						w: g.bw + 1,
						hw: g.bw + 1,
						y: yA,
						h: g.barH,
						r: 0,
						color: r.color,
						op: j >= kept.length ? 0 : 1,
						s: (k / n) * 0.2 + (j / maxCount) * 0.3
					})
				);
				const ny = g.phone ? yA - 7 : yA + g.barH / 2 + 5;
				const lab = {
					ny,
					nop: on ? 1 : DIM_LABEL,
					bx: g.x0 + kept.length * g.bw + 8,
					by: yA + g.barH / 2 + 5,
					bop: on ? 1 : DIM_LABEL,
					ly: ny,
					lop: 0,
					my: ny,
					mop: 0,
					bn: kept.length,
					ln: countOf[r.key]
				};
				labels[r.key] = lab;
				if (r.merged)
					for (const c of polCats)
						((clips[c.cat] = rect),
							(gop[c.cat] = on ? 1 : DIM),
							(labels[c.cat] = { ...lab, nop: 0, bop: 0 }));
				else ((clips[r.key] = rect), (gop[r.key] = on ? 1 : DIM));
			});
			if (hasMerge && !rows.some((r) => r.merged))
				labels[merged] = { ...labels[polCats[0].cat], nop: 0, bop: 0 };
			return {
				marks,
				clips,
				gop,
				labels,
				bar: true,
				grid: { op: 0, y: HA - 18 },
				pg: 0,
				H: HA
			};
		}

		// every view follows the match filter
		const L = {
			merged: bars(mRows, false, true),
			focus: bars(mRows, true, true),
			bars: bars(sRows, false, true)
		};
		const hiddenLabel = (lab) => ({ ...lab, nop: 0, bop: 0, lop: 0, mop: 0 });
		const laneLabels = (top, key, extra = {}) => ({
			...L.bars.labels[key],
			ny: nameY(top),
			nop: 1,
			bop: 0,
			ly: g.phone ? top - 8 : top + 28,
			lop: 1,
			ln: countOf[key],
			my: nameY(top),
			mop: 0,
			...extra
		});
		// everything but `only` waits, hidden, where the full bar chart will need it
		const others = (only) => {
			const marks = new Map(),
				clips = {},
				gop = {},
				labels = {};
			for (const c of cats)
				if (only.has(c.cat)) gop[c.cat] = 1;
				else {
					for (const d of c.list) marks.set(d, L.bars.marks.get(d));
					clips[c.cat] = L.bars.clips[c.cat];
					gop[c.cat] = 0;
					labels[c.cat] = hiddenLabel(L.bars.labels[c.cat]);
				}
			if (hasMerge) labels[merged] = hiddenLabel(L.bars.labels[polCats[0].cat]);
			return { marks, clips, gop, labels };
		};

		// the grid: each shown topic in its own panel; the others fade out where they were
		{
			const gr = GRID,
				marks = new Map(),
				clips = {},
				gop = {},
				labels = {};
			const at = new Map(gr.panels.map((p) => [p.c.cat, p]));
			cats.forEach((c, k) => {
				const p = at.get(c.cat);
				clips[c.cat] = full;
				labels[c.cat] = hiddenLabel(L.bars.labels[c.cat]);
				if (!p) {
					// not picked: hidden where the full bar chart has it (between two grids, it fades out in place: see mix)
					gop[c.cat] = 0;
					for (const d of c.list)
						marks.set(d, { ...L.bars.marks.get(d), op: 0 });
					return;
				}
				gop[c.cat] = 1;
				c.list.forEach((d, j) => {
					const x1 = p.x + gr.X(d.T),
						w = Math.max(gr.X(d.B) - gr.X(d.T), gr.TH),
						// a hidden bar has no lane in the filtered packing: it keeps its full-packing lane, inside the panel
						ln = p.pk.lane.get(d) ?? Math.min(p.all.lane.get(d), p.nl - 1);
					marks.set(d, {
						x: x1,
						w,
						hw: Math.min(gr.head, w),
						y: p.lanesTop + ln * gr.LH,
						h: gr.TH,
						r: gr.TH / 2,
						color: c.color,
						op: p.pk.lane.has(d) ? 1 : 0,
						s: (k / cats.length) * 0.2 + (j / maxCount) * 0.3
					});
				});
			});
			if (hasMerge) labels[merged] = hiddenLabel(labels[polCats[0].cat]);
			// each panel's frame: title, count and calendar
			const panels = {};
			for (const p of gr.panels)
				panels[p.c.cat] = {
					x: p.x,
					top: p.top,
					lanesTop: p.lanesTop,
					axisY: p.axisY,
					pw: gr.pw,
					lines: p.lines,
					op: 1
				};
			L.lanes = {
				marks,
				clips,
				gop,
				labels,
				bar: false,
				grid: { op: 0, y: gr.H - 18 },
				pg: 1,
				panels,
				H: gr.H
			};
		}

		// one topic, alone, as a lanes chart with its count and median wait (both follow the match filter)
		// big: a topic with few lanes gets thicker ones (in the topic view; the split keeps the usual size)
		const single = (c, i, n, top, extra = {}, big = false) => {
			const lanes = g.rows[cats.indexOf(c)].n;
			const LH = big
					? Math.min(
							g.phone ? 13 : 16,
							Math.max(g.LH, (g.phone ? 150 : 200) / lanes)
						)
					: g.LH,
				TH = big ? Math.round(LH * 0.62 * 2) / 2 : g.TH;
			const h = Math.max(lanes * LH, g.phone ? LH : 52);
			const kept = c.list.filter(keep);
			const marks = [];
			c.list.forEach((d, j) => {
				const m = laneMark(
					d,
					top + g.lane.get(d) * LH,
					c.color,
					keep(d) ? 1 : 0,
					(i / n) * 0.2 + (j / c.list.length) * 0.3
				);
				const w = Math.max(m.w, TH);
				marks.push([
					d,
					{
						...m,
						w,
						hw: Math.min(Math.max(g.head, TH * 1.3), w),
						h: TH,
						r: TH / 2
					}
				]);
			});
			const lab = g.phone
				? laneLabels(top, c.cat, {
						ny: top - 24,
						ly: top - 24,
						my: top - 8,
						mop: 1,
						ln: kept.length,
						md: d3median(kept, (d) => d.days),
						...extra
					})
				: laneLabels(top, c.cat, {
						my: top + 46,
						mop: 1,
						ln: kept.length,
						md: d3median(kept, (d) => d.days),
						...extra
					});
			return { marks, lab, h };
		};
		for (const key of stepTopics) {
			const c = cats.find((c) => c.cat === key);
			L["tf:" + key] = bars(sRows, key, true);
			const { marks, clips, gop, labels } = others(new Set([key]));
			const top = g.phone ? 40 : 8;
			const one = single(c, 0, 1, top, {}, true);
			for (const [d, m] of one.marks) marks.set(d, m);
			clips[key] = full;
			labels[key] = one.lab;
			L["t:" + key] = {
				marks,
				clips,
				gop,
				labels,
				bar: false,
				grid: { op: 1, y: top + one.h + 8 },
				pg: 0,
				H: top + one.h + 30
			};
		}

		if (hasMerge) {
			// the merged topic alone, as one lanes chart
			{
				const { marks, clips, gop, labels } = others(polSet);
				const top = g.phone ? 26 : 8,
					h = Math.max(g.mPack.n * g.LH, 30);
				mList.forEach((d, j) =>
					marks.set(
						d,
						laneMark(
							d,
							top + g.mPack.lane.get(d) * g.LH,
							mColor,
							keep(d) ? 1 : 0,
							(j / mList.length) * 0.3
						)
					)
				);
				for (const c of polCats) clips[c.cat] = full;
				labels[merged] = laneLabels(top, merged, {
					bx: L.merged.labels[merged].bx,
					by: L.merged.labels[merged].by,
					ln: mList.filter(keep).length
				});
				for (const c of polCats) labels[c.cat] = hiddenLabel(labels[merged]);
				L.politics = {
					marks,
					clips,
					gop,
					labels,
					bar: false,
					grid: { op: 1, y: top + h + 8 },
					pg: 0,
					H: top + h + 30
				};
			}

			// the merged topic pulled apart: one lanes chart per topic, with its median wait
			{
				const { marks, clips, gop, labels } = others(polSet);
				const lab = g.phone ? 40 : 0;
				let y = g.phone ? 4 : 8;
				polByMed.forEach((c, i) => {
					const top = y + lab;
					// count, median and blocks follow the match filter (the order stays fastest first, over all)
					const one = single(c, i, polByMed.length, top);
					for (const [d, m] of one.marks) marks.set(d, m);
					clips[c.cat] = full;
					labels[c.cat] = one.lab;
					y = top + one.h + g.gapB + (g.phone ? 4 : 10);
				});
				labels[merged] = hiddenLabel(labels[polByMed[0].cat]);
				L.split = {
					marks,
					clips,
					gop,
					labels,
					bar: false,
					grid: { op: 1, y: y - g.gapB + 2 },
					pg: 0,
					H: y - g.gapB + 24
				};
			}
		} else {
			L.focus = L.merged = L.bars;
			L.politics = L.split = L.lanes;
		}
		// a step's filter: the blocks it leaves out dim (blocks already hidden stay hidden)
		for (const st of stepList) {
			const key = layoutOf(st);
			if (L[key]) continue;
			const base = L[baseOf(st)] || L.split;
			const f = st.filt;
			if (!f) {
				L[key] = base;
				continue;
			}
			const only = f.only.length ? new Set(f.only) : null,
				scope = f.scope.length ? new Set(f.scope) : null;
			const pass = (d) => {
				const t = topicOf(d);
				if (only && !only.has(t)) return false;
				if (scope && !scope.has(t)) return true;
				if (
					f.wait &&
					(f.wait.over ? !(d.days > f.wait.days) : !(d.days <= f.wait.days))
				)
					return false;
				if (
					f.hl.length &&
					!f.hl.some((h) => (d.s || d.p || "").toLowerCase().includes(h))
				)
					return false;
				return true;
			};
			const marks = new Map();
			for (const [d, m] of base.marks)
				marks.set(d, pass(d) ? m : { ...m, op: Math.min(m.op, DIM) });
			L[key] = { ...base, marks };
		}
		return L;
	});

	// mixing two layouts. fam: 1 = into a bar chart (slide along, then drop into rows), 2 = into lanes (thin into
	// lanes, then slide out along the calendar), 0 = same kind. hold (grid to grid): a block that is hidden at one
	// end stays where it shows at the other, and only fades.
	const fadeK = (a, b, k) =>
		a === b
			? b
			: lerp(a, b, b > a ? ease(clamp((k - 0.5) / 0.5)) : ease(clamp(k / 0.4)));
	function mixMark(a, b, k, fam, hold) {
		if (hold && (a.op === 0 || b.op === 0)) {
			const g = a.op === 0 ? b : a;
			return { ...g, op: fadeK(a.op, b.op, k), s: b.s };
		}
		const q = clamp(k * 1.5 - b.s);
		let qx, qy;
		if (fam === 1)
			((qx = ease(clamp(q / 0.65))), (qy = ease(clamp((q - 0.55) / 0.45))));
		else if (fam === 2)
			((qy = ease(clamp(q / 0.45))), (qx = ease(clamp((q - 0.35) / 0.65))));
		else qx = qy = ease(q);
		return {
			x: lerp(a.x, b.x, qx),
			w: lerp(a.w, b.w, qx),
			hw: lerp(a.hw, b.hw, qx),
			y: lerp(a.y, b.y, qy),
			h: lerp(a.h, b.h, qy),
			r: lerp(a.r, b.r, qy),
			color:
				a.color === b.color
					? b.color
					: interpolateRgb(a.color, b.color)(ease(clamp(q))),
			op: fadeK(a.op, b.op, k),
			s: b.s
		};
	}
	function mix(A, B, k) {
		if (k >= 1 || A === B) return B;
		const fam = A.bar === B.bar ? 0 : B.bar ? 1 : 2,
			hold = A.pg === 1 && B.pg === 1;
		const marks = new Map();
		for (const [d, b] of B.marks)
			marks.set(d, mixMark(A.marks.get(d) || b, b, k, fam, hold));
		const qc =
			fam === 1
				? ease(clamp((k - 0.8) / 0.2))
				: fam === 2
					? ease(clamp(k / 0.2))
					: ease(k);
		const clips = {};
		for (const key in B.clips) {
			const a = A.clips[key] || B.clips[key],
				b = B.clips[key];
			clips[key] = {
				x: lerp(a.x, b.x, qc),
				y: lerp(a.y, b.y, qc),
				w: lerp(a.w, b.w, qc),
				h: lerp(a.h, b.h, qc),
				r: lerp(a.r, b.r, qc)
			};
		}
		const gop = {};
		for (const key in B.gop)
			gop[key] = fadeK(A.gop?.[key] ?? B.gop[key], B.gop[key], k);
		const qy =
			fam === 1
				? ease(clamp((k - 0.45) / 0.55))
				: fam === 2
					? ease(clamp(k / 0.55))
					: ease(k);
		const labels = {};
		for (const key in B.labels) {
			const a = A.labels[key] || B.labels[key],
				b = B.labels[key];
			labels[key] = {
				ny: lerp(a.ny, b.ny, qy),
				nop: fadeK(a.nop, b.nop, k),
				bx: lerp(a.bx, b.bx, ease(k)),
				by: lerp(a.by, b.by, qy),
				bop: fadeK(a.bop, b.bop, k),
				ly: lerp(a.ly, b.ly, qy),
				lop: fadeK(a.lop, b.lop, k),
				my: lerp(a.my, b.my, qy),
				mop: fadeK(a.mop, b.mop, k),
				bn: b.bn,
				ln: b.ln,
				md: b.md
			};
		}
		return {
			marks,
			clips,
			gop,
			labels,
			bar: B.bar,
			grid: {
				op: fadeK(A.grid.op, B.grid.op, k),
				y: lerp(A.grid.y, B.grid.y, ease(k))
			},
			pg: fadeK(A.pg, B.pg, k),
			panels: hold
				? mixPanels(A.panels, B.panels, k)
				: B.pg
					? B.panels
					: A.panels,
			// the grid panels' frames and titles, faded in after the blocks have mostly arrived
			pgIn: B.pg > A.pg,
			// the chart's height keeps pace with the blocks moving up or down
			H: lerp(A.H, B.H, qy)
		};
	}
	// grid to grid (a new topic pick): panels that stay glide to their new size, the others fade in or out
	function mixPanels(A, B, k) {
		const out = {},
			q = ease(k);
		for (const key in A)
			if (!B[key]) out[key] = { ...A[key], op: fadeK(1, 0, k) };
		for (const key in B) {
			const a = A[key],
				b = B[key];
			out[key] = a
				? {
						...b,
						x: lerp(a.x, b.x, q),
						top: lerp(a.top, b.top, q),
						lanesTop: lerp(a.lanesTop, b.lanesTop, q),
						axisY: lerp(a.axisY, b.axisY, q),
						pw: lerp(a.pw, b.pw, q)
					}
				: { ...b, op: fadeK(0, 1, k) };
		}
		return out;
	}

	// the step whose card is in view (Scrolly), kept after the reader scrolls past the last card
	let value = $state(undefined);
	let lastSeen = $state(0);
	$effect(() => {
		if (value !== undefined) lastSeen = value;
	});
	const active = $derived(value ?? lastSeen);
	$effect(() => {
		const i = active;
		untrack(() => go(i));
	});

	// the lanes step with no card: the chart slides out to the full screen width (desktop), like ZoomScatter's explore step
	let phone = $state(false);
	$effect(() => {
		const mq = matchMedia("(max-width: 760px)");
		const set = () => (phone = mq.matches);
		set();
		mq.addEventListener("change", set);
		return () => mq.removeEventListener("change", set);
	});
	let sectionEl = $state();
	let stepsEl = $state();
	let wideBox = $state(null);
	const wide = $derived(
		!phone && stepList[active].view === "lanes" && !cardOf[active]
	);
	function measure() {
		if (!sectionEl || !stepsEl) return;
		const cs = getComputedStyle(sectionEl);
		const gap = parseFloat(cs.columnGap) || 0;
		const content =
			sectionEl.clientWidth -
			parseFloat(cs.paddingLeft) -
			parseFloat(cs.paddingRight);
		const sr = stepsEl.getBoundingClientRect();
		const vw = document.documentElement.clientWidth;
		const pad = Math.max(16, vw * 0.025);
		wideBox = {
			left: sr.left - pad + sr.width + gap,
			right: Math.max(0, vw - pad - (sr.left + content))
		};
	}
	$effect(() => {
		if (!wide) return;
		measure();
		addEventListener("resize", measure);
		return () => removeEventListener("resize", measure);
	});
	let toV = $state(layoutOf(stepList[0]));
	let from = $state.raw(layoutOf(stepList[0])); // a view name, or a snapshot of the chart mid-change
	let k = $state(1);
	let raf1 = 0;
	const L0 = $derived(typeof from === "string" ? LAY[from] : from);
	const cur = $derived(mix(L0, LAY[toV], k));
	const mergedNow = $derived(isMergedView(stepList[idx].view));
	// play a change from what is on screen now (snap) to the current target
	function animate(snap, ms) {
		cancelAnimationFrame(raf1);
		from = snap;
		if (reduce()) return (k = 1);
		k = 0;
		const t0 = performance.now();
		const tick = (t) => {
			k = Math.min(1, (t - t0) / ms);
			if (k < 1) raf1 = requestAnimationFrame(tick);
		};
		raf1 = requestAnimationFrame(tick);
	}
	function go(i) {
		if (i === idx) return;
		// what is on screen, before the step (and maybe the match filter) changes
		const snap = cur,
			lv = level;
		idx = i;
		freed = -1;
		pcA.hide();
		const v = layoutOf(stepList[i]);
		if (v === toV && level === lv) return;
		toV = v;
		animate(snap, snap.bar !== LAY[v].bar ? 1600 : 1000);
	}
	// the topic filter: on the grid only
	const showTopics = $derived(toV === "lanes");
	// a new match filter, in any view: the blocks fade and close up, or the panels reflow
	function pickLevel(id) {
		if (id === level) return;
		pcA.hide();
		const snap = cur;
		userLevel = id;
		if (forcedLevel(stepList[idx])) freed = idx;
		// on the grid the lanes repack around the bars still showing, so the moves get a little longer
		animate(snap, toV === "lanes" ? 800 : 600);
	}
	function pickTopic(cat) {
		pcA.hide();
		const snap = cur;
		if (cat === null) picked = [];
		else {
			const next = picked.includes(cat)
				? picked.filter((c) => c !== cat)
				: [...picked, cat];
			// keep the page's topic order; picking every topic is the same as All topics
			picked =
				next.length === cats.length
					? []
					: cats.map((c) => c.cat).filter((c) => next.includes(c));
		}
		if (toV === "lanes") animate(snap, 800);
	}
	$effect(() => () => cancelAnimationFrame(raf1));
	// the chart is as tall as the view needs, and scales down if that is taller than the window allows
	const svgH = $derived(Math.min(cur.H, maxH));

	// popup and details box: the topic's name and color as the chart shows it at the time
	const category = (d) =>
		mergedNow && polSet.has(topicOf(d))
			? { name: merged, color: mColor }
			: { name: topicOf(d), color: colorOf[topicOf(d)] };
	const isPicked = (d) => pcA.tip?.d === d || pcA.detail?.d === d;
	const uid = Math.random().toString(36).slice(2, 7);
	// the grid panels' frames and titles: in after the blocks, out before them
	const panelOp = $derived(cur.pgIn ? clamp((cur.pg - 0.3) / 0.7) : cur.pg);
</script>

{#snippet filter()}
	<div class="chips" role="group" aria-label={filter_label}>
		<span class="lab">{filter_label}</span>
		{#each LEVELS as l}
			<button
				class="chip"
				class:on={level === l.id}
				aria-pressed={level === l.id}
				style:--c={l.color}
				onclick={() => pickLevel(l.id)}><i></i>{l.label()}</button
			>
		{/each}
	</div>
{/snippet}

{#snippet topicFilter()}
	<div class="chips topics-f" role="group" aria-label={topic_filter_label}>
		<span class="lab">{topic_filter_label}</span>
		<button
			class="chip"
			class:on={!picked.length}
			aria-pressed={!picked.length}
			style:--c="var(--ink)"
			onclick={() => pickTopic(null)}><i></i>{topic_all}</button
		>
		{#each cats as c (c.cat)}
			<button
				class="chip"
				class:on={picked.includes(c.cat)}
				aria-pressed={picked.includes(c.cat)}
				style:--c={c.color}
				onclick={() => pickTopic(c.cat)}><i></i>{c.cat}</button
			>
		{/each}
	</div>
{/snippet}

{#if title || sub}
	<header class="topics-head">
		{#if title}<h2>{@html md(title)}</h2>{/if}
		{#if sub}<p class="sub">{@html md(sub)}</p>{/if}
	</header>
{/if}

<section class="scrolly topiclanes" bind:this={sectionEl}>
	<div class="steps" bind:this={stepsEl}>
		<Scrolly bind:value>
			{#each stepList as s, i}
				<div class="step" class:active={active === i}>
					{#if cardOf[i]}<div class="card">{@html cardOf[i]}</div>{/if}
				</div>
			{/each}
		</Scrolly>
	</div>

	<div
		class="figure tl-figure"
		bind:clientHeight={figH}
		style:margin-left={wide && wideBox ? `${-wideBox.left}px` : "0px"}
		style:margin-right={wide && wideBox ? `${-wideBox.right}px` : "0px"}
	>
		<div bind:clientHeight={topH}>
			<!-- the match filter sits at the top of the chart in every view; on the topic grid, a short note comes
			     first and the topic filter follows -->
			{#if showTopics && lanes_note}<p class="note">
					{@html md(lanes_note)}
				</p>{/if}
			<div class="top-filters">
				{@render filter()}
				{#if showTopics}{@render topicFilter()}{/if}
			</div>
		</div>
		<div class="stage" bind:clientWidth={W}>
			{#if W}
				<svg
					viewBox="0 0 {W} {cur.H}"
					height={svgH}
					style:height="{svgH}px"
					preserveAspectRatio="xMidYMin meet"
					role="group"
					aria-label={title || "Matched predictions by topic"}
				>
					<g class="grid" style:opacity={cur.grid.op}>
						{#each G.years as t}
							<line x1={G.x(t)} x2={G.x(t)} y1="0" y2={cur.grid.y} />
							<text x={G.x(t)} y={cur.grid.y + 16} text-anchor="middle"
								>{yearLabel(t)}</text
							>
						{/each}
					</g>
					{#if panelOp > 0}
						<!-- the grid's panels: title, count and calendar -->
						<g class="panels" style:opacity={panelOp} aria-hidden="true">
							{#each cats as c (c.cat)}
								{@const p = cur.panels?.[c.cat]}
								{#if p && p.op > 0}
									{@const X = (t) => ((t - D0) / (D1 - D0)) * p.pw}
									<g
										transform="translate({p.x},0)"
										opacity={p.op < 1 ? p.op : undefined}
									>
										{#each p.lines as line, li}
											<text
												class="pname"
												x="0"
												y={p.top + GRID.fs + li * GRID.lineH}
												style:font-size="{GRID.fs + 1}px">{line}</text
											>
										{/each}
										<text
											class="cnt sm"
											fill={c.color}
											x={p.pw}
											y={p.top + GRID.fs}
											text-anchor="end">{fCount[c.cat]}</text
										>
										<g class="grid">
											{#each GRID.ticks as t}
												<line
													x1={X(t)}
													x2={X(t)}
													y1={p.lanesTop - 4}
													y2={p.axisY}
												/>
											{/each}
											<line
												class="base"
												x1="0"
												x2={p.pw}
												y1={p.axisY}
												y2={p.axisY}
											/>
											{#each GRID.labs as t}
												<text
													x={X(t)}
													y={p.axisY + 13}
													text-anchor={t === D0 ? "start" : "middle"}
													>{gridYear(t, p.pw)}</text
												>
											{/each}
										</g>
									</g>
								{/if}
							{/each}
						</g>
					{/if}
					{#each labelKeys as key (key)}
						{@const lb = cur.labels[key]}
						{@const color = key === merged && hasMerge ? mColor : colorOf[key]}
						{#if lb}
							<g aria-hidden={lb.nop < 0.5 ? "true" : undefined}>
								<text
									class="tname"
									x={G.phone ? 0 : G.LW}
									y={lb.ny}
									text-anchor={G.phone ? "start" : "end"}
									opacity={lb.nop}>{key}</text
								>
								<text
									class="cnt"
									fill={color}
									x={lb.bx}
									y={lb.by}
									opacity={lb.bop}>{lb.bn}</text
								>
								<text
									class="cnt sm"
									fill={color}
									x={G.phone ? W : G.LW}
									y={lb.ly}
									text-anchor="end"
									opacity={lb.lop}>{lb.ln}</text
								>
								{#if (lb.md ?? medOf[key]) !== undefined && lb.mop > 0}
									<text
										class="med"
										x={G.phone ? 0 : G.LW}
										y={lb.my}
										text-anchor={G.phone ? "start" : "end"}
										opacity={lb.mop}
										>{median} {fmtWait(lb.md ?? medOf[key])}</text
									>
								{/if}
							</g>
						{/if}
					{/each}
					{#each cats as c, ci (c.cat)}
						{@const cl = cur.clips[c.cat]}
						{@const shown = mergedNow && c.pol ? merged : c.cat}
						<clipPath id="tl-{uid}-{ci}"
							><rect
								x={cl.x}
								y={cl.y}
								width={Math.max(0, cl.w)}
								height={Math.max(0, cl.h)}
								rx={cl.r}
							/></clipPath
						>
						<g clip-path="url(#tl-{uid}-{ci})" opacity={cur.gop[c.cat]}>
							{#each c.list as d (d)}
								{@const b = cur.marks.get(d)}
								{@const off = b.op * cur.gop[c.cat] < 0.3}
								{@const hh = Math.max(b.h + 3, 7)}
								<g
									class="mk"
									class:off
									class:sel={isPicked(d)}
									opacity={b.op < 1 ? b.op : undefined}
									tabindex={off ? -1 : 0}
									role="button"
									aria-hidden={off ? "true" : undefined}
									aria-label="{shown}: {d.s || d.p}. {d.dur}."
									use:popupMark={{ pc: pcA, d, color: b.color }}
								>
									<rect
										class="hit"
										x={b.x - 2}
										width={b.w + 4}
										y={b.y - (hh - b.h) / 2}
										height={hh}
									/>
									{#if b.w - b.hw > 0.5}<rect
											class="bar tail"
											x={b.x + b.hw - b.r}
											width={b.w - b.hw + b.r}
											y={b.y}
											height={b.h}
											rx={b.r}
											fill={b.color}
										/>{/if}
									<rect
										class="bar"
										x={b.x}
										width={b.hw}
										y={b.y}
										height={b.h}
										rx={b.r}
										fill={b.color}
									/>
								</g>
							{/each}
						</g>
					{/each}
				</svg>
			{/if}
		</div>
		<div bind:clientHeight={belowH}>
			<!-- the hint, below the chart on the bar steps only -->
			{#if !showTopics && hint}<p class="det-hint">{hint}</p>{/if}
		</div>
	</div>
	<PredictionPopup pc={pcA} copy={P.popup} arch={false} />
</section>
{#if pcA.detail}
	<div class="scrolly-details">
		<DetailBox pc={pcA} copy={P.details} popupCopy={P.popup} {category} />
	</div>
{/if}

<style>
	.topics-head {
		max-width: 1240px;
		margin: 0 auto;
		padding: 40px max(4vw, 16px) 0;
	}
	h2 {
		font-weight: 800;
		font-size: clamp(24px, 2.8vw, 32px);
		line-height: 1.15;
		margin: 0 0 6px;
	}
	.sub {
		font: 500 16px/1.45 var(--sans);
		margin: 0;
		max-width: 60ch;
	}
	/* the sticky figure, as in the scatterplots; it slides out to full width on the grid step */
	.tl-figure {
		height: 88vh;
		height: 88svh; /* small viewport: stays clear of mobile browser toolbars */
		top: 6vh;
		justify-content: center;
		background: var(--page);
		z-index: 1;
		transition:
			margin-left 0.7s cubic-bezier(0.33, 0, 0.2, 1),
			margin-right 0.7s cubic-bezier(0.33, 0, 0.2, 1);
	}
	.stage {
		position: relative;
	}
	.bar.tail {
		fill-opacity: 0.42;
	}
	svg {
		display: block;
		width: 100%;
		overflow: visible;
	}
	svg text {
		font: 600 11px var(--sans);
		fill: var(--ink);
	}
	svg .tname {
		font: 700 15px var(--sans);
	}
	svg .cnt {
		font: 800 15px var(--sans);
	}
	svg .cnt.sm {
		font-size: 14px;
	}
	svg .med {
		font: 600 13px var(--sans);
	}
	.grid line {
		stroke: var(--line);
		stroke-opacity: 0.16;
	}
	.grid .base {
		stroke-opacity: 0.5;
	}
	svg .pname {
		font-weight: 700;
	}
	.grid text {
		font-variant-numeric: tabular-nums;
		opacity: 0.8;
	}
	.mk {
		cursor: pointer;
	}
	.mk.off {
		pointer-events: none;
	}
	.mk:focus {
		outline: none;
	}
	.hit {
		fill: transparent;
	}
	.mk:focus-visible .bar,
	.mk.sel .bar {
		stroke: var(--ink);
		stroke-width: 1.5;
	}
	.note {
		font: 600 15px/1.4 var(--serif);
		margin: 0 0 10px;
		max-width: 80ch;
	}
	.top-filters {
		margin: 0 0 14px;
	}
	.top-filters .chips:first-child {
		margin-top: 0;
	}
	.det-hint {
		font: 500 14px/1.4 var(--sans);
		margin: 10px 0 0;
		opacity: 0.85;
	}
	/* match-level filter, styled like the match buttons in TimelineTable.svelte */
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		align-items: center;
		margin: 10px 0 0;
		transition: opacity 0.3s;
	}
	/* the topic filter (grid only): wraps on wide screens, scrolls sideways on phones */
	.topics-f {
		animation: chipsIn 0.3s;
	}
	@keyframes chipsIn {
		from {
			opacity: 0;
		}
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
	.card :global(p + p) {
		margin-top: 0.7em;
	}
	@media (max-width: 760px) {
		.tl-figure {
			height: 72vh;
			height: 72svh; /* small viewport: stays clear of mobile browser toolbars */
			top: 0;
		}
		/* the step cards scroll over the chart on phones: let taps reach the bars between cards */
		.steps,
		.step {
			pointer-events: none;
		}
		.card {
			pointer-events: auto;
		}
	}
	@media (max-width: 620px) {
		.topics-f {
			flex-wrap: nowrap;
			overflow-x: auto;
			scrollbar-width: none;
			/* scrolls sideways inside the chart's own padding (a negative margin here overflowed the page) */
			padding: 2px 12px 2px 2px;
		}
		.topics-f .chip {
			flex: none;
		}
		.topics-f .lab {
			flex: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.tl-figure,
		.chips {
			transition: none;
		}
		.topics-f {
			animation: none;
		}
	}
</style>
