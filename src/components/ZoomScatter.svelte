<script>
	/**
	 * Zoom scatter: the same scatter as Scatter.svelte (air date × time until it came true),
	 * but each step pulls the camera back. The y-axis always starts at "Same day"; its top
	 * glides between stops, so gridlines slide down and squeeze together as bigger ones arrive.
	 *
	 * Under the chart, a zoom bar shows how far out the reader is ("Showing waits up to …",
	 * plus a count). Readers can drag it, click it, or use the keyboard to zoom themselves.
	 *
	 * Doc block {.zoomscatter}:
	 *   y_label, x_label        axis titles
	 *   readout                 "Showing waits up to"
	 *   count_of, count_label   "of", "predictions shown"  → "58 of 135 predictions shown"
	 *   hint                    small line under the zoom bar
	 *   [.steps]
	 *     view: median | mode | tail            optional extras (leave out for plain dots):
	 *       median – a dashed blue-violet line at the median wait, nothing else. Add
	 *                group: all | exact | partial  (the other group's dots fade)
	 *       mode   – circles the busiest ~16-day stretch of waits, both groups together, dims every other
	 *                dot, and labels the circle with its count. Words:
	 *                  mode_label: {n} predictions            ({n} = dots in the circle)
	 *                  tail_label: {n} took over two years    optional: while the axis tops out under two
	 *                                                         years, an arrow points up at the waits over
	 *                                                         two years (left out or "no": no arrow)
	 *       tail   – outlines every wait over two years (> 730.5 days) with the same smooth hull, dims the
	 *                rest, and labels the outline. The outline fades in once the camera arrives. Words:
	 *                  tail_label: {n} predictions took more than two years   ("no" hides the label)
	 *     (the last card always shows every dot in full color)
	 *     zoom: month | week | months | years | all | longest   which stop this card zooms to
	 *                                           (longest = framed around the slowest prediction, with headroom)
	 *     stop_label: …                         optional: rename the stop on the zoom bar
	 *     highlight1 / highlight2: YYYY-MM-DD | Panelist | label text
	 *     place1 / place2: ul | ur | ll | lr    which side of the dot each label sits
	 *     text: card text (leave it out for a card-less step)
	 *     cue: reader instructions drawn as an arrow label on the chart instead of in a card
	 *     cue_dot: YYYY-MM-DD | Panelist | label text   the dot the cue points at (it grows and pulses)
	 *     cue_place: ul | ur | ll | lr          optional side for the cue label
	 *     cue_hide: 2                           optional: fade the cue out this many seconds after it finishes drawing
	 *     wide: yes                             the chart slides out to the full screen width (desktop)
	 *   Cue and wide steps show every dot in full color, like the last card. Scrolling past the last
	 *   step keeps its view.
	 *
	 * Dots work like the main scatter: hover for the popup (arch + band); click or tap to open
	 * the details box after the chart section. Words: the doc's {popup} and {details} blocks.
	 */
	import { onMount, untrack } from "svelte";
	import * as d3 from "d3";
	import "d3-transition"; // adds .transition() and .interrupt() to selections; the bundler drops it otherwise
	import Scrolly from "$components/helpers/Scrolly.svelte";
	import { matches } from "$utils/matches.js";
	import { COLORS, md, findHighlight } from "$utils/story.js";
	import { getLabels } from "$utils/labels.js";
	import { getPopupCopy } from "$utils/popup.js";
	import { createPopup, popupMark } from "$utils/popupController.svelte.js";
	import PredictionPopup from "$components/PredictionPopup.svelte";
	import DetailBox from "$components/DetailBox.svelte";

	let {
		y_label = "",
		x_label = "",
		readout = "Showing waits up to",
		count_of = "of",
		count_label = "predictions shown",
		hint = "",
		steps = []
	} = $props();
	const L = getLabels();
	const P = getPopupCopy();
	const pc = createPopup({ pageFlow: true });
	// legend filter: null = both kinds, or "exact" / "partial" to show only that kind
	let filter = $state(null);
	const total = $derived(
		filter ? matches.filter((d) => d.group === filter).length : matches.length
	);
	let dotSel = $state.raw(null); // the d3 selection of dots, for marking the one that's open
	let phone = $state(false);
	$effect(() => {
		const mq = matchMedia("(max-width: 760px)");
		const set = () => (phone = mq.matches);
		set();
		mq.addEventListener("change", set);
		return () => mq.removeEventListener("change", set);
	});
	// outline the dot whose popup or details box is open
	$effect(() => {
		const a = pc.tip?.d,
			b = pc.detail?.d;
		if (dotSel) dotSel.classed("picked", (d) => d === a || d === b);
	});

	// the stops: top of the y-axis in days, and the default name on the zoom bar.
	// "longest" frames the slowest prediction: the axis top is the next whole year above ~108% of its wait,
	// so the dot sits about 90% of the way up with room for its label.
	// "all" shows every dot with a little headroom: the next whole year above ~103% of the slowest wait.
	const MAX_DAYS = d3.max(matches, (d) => d.days);
	const LONGEST_YRS = Math.ceil((MAX_DAYS * 1.08) / 365.25);
	const ALL_YRS = Math.ceil((MAX_DAYS * 1.03) / 365.25);
	const ZOOMS = {
		week: { hi: 7.4, label: "1 week" },
		month: { hi: 30.4375, label: "1 month" },
		months: { hi: 184, label: "6 months" },
		years: { hi: 730.5, label: "2 years" },
		all: { hi: ALL_YRS * 365.25, label: ALL_YRS + " years", mark: false }, // no notch or label on the zoom bar (it would crowd "longest")
		longest: { hi: LONGEST_YRS * 365.25, label: LONGEST_YRS + " years" }
	};
	const FADE = "#9aa0bd"; // dots already shown in an earlier step

	let value = $state(undefined);
	// keep the last step's card highlighted when the reader scrolls past the end
	let last = $state(0);
	$effect(() => {
		if (value !== undefined) last = value;
	});
	const active = $derived(value ?? last);

	// ---------- full-width "explore" step (wide: yes) ----------
	const yes = (v) => !!v && !/^(no|false|0)$/i.test(String(v).trim());
	let sectionEl = $state();
	let stepsEl = $state();
	let wideBox = $state(null);
	const wide = $derived(!phone && yes(steps[active]?.wide));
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
	let chartEl, gaugeEl, knobEl;
	let api = null;

	// readout state, updated by the chart on every frame
	let span = $state("");
	let shown = $state(0);
	let knobX = $state(0);
	let atStop = $state(-1);
	let gaugeW = $state(0);
	let dragging = $state(false);

	const stops = $derived(
		steps.map((s) => {
			const z = ZOOMS[s.zoom] || ZOOMS.all;
			return {
				hi: z.hi,
				label: s.stop_label || z.label,
				mark: z.mark !== false
			};
		})
	);
	// the zoom bar shows one notch per distinct zoom level; clicking or snapping to it goes to the
	// FIRST step with that zoom (its label and stop_label come from that step too)
	const levels = $derived(
		stops
			.map((s, i) => ({ ...s, step: i }))
			.filter((s, i) => stops.findIndex((t) => t.hi === s.hi) === i)
	);
	// where each stop sits on the zoom bar (log scale from the smallest stop to the largest, whatever the step order)
	const stopLo = $derived(Math.min(...stops.map((s) => s.hi)));
	const stopHi = $derived(Math.max(...stops.map((s) => s.hi)));
	const notchX = (h) =>
		gaugeW && stopHi > stopLo
			? (Math.log(h / stopLo) / Math.log(stopHi / stopLo)) * gaugeW
			: 0;

	onMount(() => {
		const Y = 365.25,
			MO = Y / 12;
		const STOPS = steps.map((s) => {
			const z = ZOOMS[s.zoom] || ZOOMS.all;
			const notes = [1, 2]
				.map((k) => {
					const raw = s["highlight" + k];
					if (!raw) return null;
					const h = findHighlight(raw, matches);
					const side = ["ul", "ur", "ll", "lr"].includes(
						(s["place" + k] || "").trim()
					)
						? s["place" + k].trim()
						: null;
					return h ? { ...h, side } : null;
				})
				.filter(Boolean);
			const view = (s.view || "").trim();
			const group = ["exact", "partial"].includes((s.group || "").trim())
				? s.group.trim()
				: "all";
			let cue = null;
			if (s.cue && s.cue_dot) {
				const h = findHighlight(s.cue_dot, matches);
				const cp = (s.cue_place || "").trim();
				const hide = parseFloat(s.cue_hide);
				if (h)
					cue = {
						d: h.d,
						text: s.cue.trim(),
						side: ["ul", "ur", "ll", "lr"].includes(cp) ? cp : null,
						hide: hide > 0 ? hide : 0
					};
			}
			const tailRaw = (s.tail_label || "").trim();
			// tail_label: on a mode step, the optional arrow's words (off unless written); on a tail step, the outline's label
			const words = {
				mode: (s.mode_label || "").trim() || "{n} predictions",
				tail: /^(no|none|false|0)$/i.test(tailRaw)
					? ""
					: tailRaw ||
						(view === "tail" ? "{n} predictions took more than two years" : "")
			};
			return {
				hi: z.hi,
				label: s.stop_label || z.label,
				notes,
				view,
				group,
				cue,
				words,
				wide: yes(s.wide)
			};
		});
		if (!STOPS.length) return;
		const MIN = d3.min(STOPS, (s) => s.hi),
			MAX = d3.max(STOPS, (s) => s.hi);

		// ticks: [days, label, fadeStart, fadeEnd, landmark]. Shown while the axis top is below fadeStart,
		// gone by fadeEnd, so small ticks fade out as they get squeezed toward the bottom.
		const TICKS = [
			[0, "Same day", Infinity, Infinity, true],
			[1, "", 9, 18],
			[2, "2 days", 9, 22],
			[3, "", 9, 20],
			[4, "4 days", 9, 26],
			[5, "", 9, 22],
			[6, "6 days", 9, 30],
			[7, "1 week", 40, 100, true],
			[14, "2 weeks", 60, 120],
			[MO, "1 mo", 200, 420, true],
			[3 * MO, "3 mo", 800, 1500],
			[6 * MO, "6 mo", 1100, 2200, true],
			[Y, "1 yr", 1500, 3200, true],
			[18 * MO, "18 mo", 900, 1600],
			[2 * Y, "2 yrs", Infinity, Infinity, true],
			[5 * Y, "5 yrs", Infinity, Infinity, true],
			[10 * Y, "10 yrs", Infinity, Infinity, true],
			[15 * Y, "15 yrs", Infinity, Infinity, true],
			[20 * Y, "20 yrs", Infinity, Infinity, true],
			[25 * Y, "25 yrs", Infinity, Infinity, true]
		].map(([v, label, fs, fe, landmark]) => ({
			v,
			label,
			fs,
			fe,
			landmark: !!landmark
		}));

		const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
		const DUR = 1400,
			R = 5.5;
		const color = (d) => (d.group === "exact" ? COLORS.exact : COLORS.partial);

		const svg = d3
			.select(chartEl)
			.append("svg")
			.attr("role", "img")
			.attr(
				"aria-label",
				"Scatter plot of when each prediction aired against how long it took to come true"
			);
		const uid = "zs" + Math.random().toString(36).slice(2, 8);
		const defs = svg.append("defs");
		const clip = defs
			.append("clipPath")
			.attr("id", uid + "-clip")
			.append("rect");
		defs
			.append("marker")
			.attr("id", uid + "-arrow")
			.attr("viewBox", "0 0 10 10")
			.attr("refX", 8)
			.attr("refY", 5)
			.attr("markerWidth", 7)
			.attr("markerHeight", 7)
			.attr("orient", "auto-start-reverse")
			.append("path")
			.attr("d", "M0,0L10,5L0,10z")
			.attr("fill", COLORS.line);
		const gY = svg.append("g");
		const gX = svg.append("g").attr("class", "xaxis");
		const yTitle = svg.append("text").attr("class", "axis-title").text(y_label);
		const xTitle = svg
			.append("text")
			.attr("class", "axis-title")
			.attr("text-anchor", "middle")
			.text(x_label);
		const gDots = svg.append("g").attr("clip-path", `url(#${uid}-clip)`);
		const gNotes = svg.append("g");

		// ---------- median lines and the mode circle ----------
		const MED = {
			all: d3.median(matches, (d) => d.days),
			exact: d3.median(
				matches.filter((d) => d.group === "exact"),
				(d) => d.days
			),
			partial: d3.median(
				matches.filter((d) => d.group === "partial"),
				(d) => d.days
			)
		};
		// mode: waits rounded into 16-day bins (0–15, 16–31, …); the busiest bin, exact and partial together
		const MODE_BIN = 16;
		const bins = d3.rollup(
			matches,
			(v) => v.length,
			(d) => Math.floor(d.days / MODE_BIN)
		);
		const modeBin = d3.greatest(bins, ([, n]) => n)[0];
		const MODE = matches.filter(
			(d) => Math.floor(d.days / MODE_BIN) === modeBin
		);
		const MODE_SET = new Set(MODE);
		const TAIL_DAYS = 2 * Y; // the long tail the mode card points up at: waits over two years
		const medLine = svg
			.insert("line", () => gNotes.node())
			.attr("stroke", COLORS.line)
			.attr("stroke-width", 2.5)
			.attr("stroke-dasharray", "7 6")
			.attr("opacity", 0)
			.attr("pointer-events", "none");
		const modeRing = svg
			.insert("path", () => gNotes.node())
			.attr("fill", "none")
			.attr("stroke", COLORS.line)
			.attr("stroke-width", 2.5)
			.attr("opacity", 0)
			.attr("pointer-events", "none");
		// the mode card's words: a count above the circle, and an arrow pointing up off the chart at the long tail
		const modeG = svg
			.insert("g", () => gNotes.node())
			.attr("opacity", 0)
			.attr("pointer-events", "none");
		const modeText = modeG.append("text").attr("class", "note halo");
		const tailG = modeG.append("g");
		const tailArrow = tailG
			.append("path")
			.attr("fill", "none")
			.attr("stroke", COLORS.line)
			.attr("stroke-width", 2.25)
			.attr("stroke-linecap", "round")
			.attr("marker-end", `url(#${uid}-arrow)`);
		const tailText = tailG.append("text").attr("class", "note halo");
		// the tail card: the same smooth outline around every wait over two years, with its count
		const TAIL = matches.filter((d) => d.days > TAIL_DAYS);
		const TAIL_SET = new Set(TAIL);
		const tailRing = svg
			.insert("path", () => gNotes.node())
			.attr("fill", "none")
			.attr("stroke", COLORS.line)
			.attr("stroke-width", 2.5)
			.attr("opacity", 0)
			.attr("pointer-events", "none");
		const tailLabel = svg
			.insert("text", () => gNotes.node())
			.attr("class", "note halo")
			.attr("opacity", 0)
			.attr("pointer-events", "none");
		let modeWords = { mode: "{n} predictions", tail: "" };
		let tailWords = "{n} predictions took more than two years";
		let medCur = MED.all;

		let W = 0,
			H = 0;
		const m = { t: 30, r: 24, b: 62, l: 76 };
		const x = d3
			.scaleTime()
			.domain([new Date(2000, 0, 1), new Date(2027, 0, 1)]);
		const y = d3.scaleLinear().domain([0, MIN]);
		let hi = STOPS[0].hi,
			stop = 0;
		// cue_hide: the stop whose cue has already faded out (so a resize doesn't bring it back), and its timer
		let cueGone = -1,
			cueTimer = null;
		const placeMed = () =>
			medLine
				.attr("x1", m.l)
				.attr("x2", W - m.r)
				.attr("y1", y(medCur))
				.attr("y2", y(medCur));
		// a smooth outline around every dot in the mode bin: the convex hull of a ring of points
		// around each dot, so no dot can fall outside it (a pill shape cut off the corner dots)
		const hullCurve = d3.line().curve(d3.curveCatmullRomClosed.alpha(0.5));
		function ringPts(list) {
			const pad = R + 9,
				pts = [];
			list.forEach((d) => {
				const cx = x(d.A) + d.dodge * 2 * R,
					cy = y(d.days);
				for (let k = 0; k < 16; k++) {
					const a = (k / 16) * 2 * Math.PI;
					pts.push([cx + pad * Math.cos(a), cy + pad * Math.sin(a)]);
				}
			});
			return pts;
		}
		function placeMode() {
			const vis = MODE.filter((d) => !hidden(d));
			if (!vis.length) return modeRing.attr("d", null);
			const pts = ringPts(vis);
			const hull = d3.polygonHull(pts);
			modeRing.attr("d", hull ? hullCurve(hull) : null);
			// count label, just above the circle's top-left
			const narrow = W < 520,
				big = narrow ? 15 : 17;
			const [x0, x1] = d3.extent(pts, (p) => p[0]),
				top = d3.min(pts, (p) => p[1]);
			modeText
				.attr("x", Math.max(m.l + 4, x0 + (x1 - x0) * 0.08))
				.attr("y", Math.max(m.t + big, top - 10))
				.selectAll("tspan")
				.data([modeWords.mode.replace("{n}", vis.length)])
				.join("tspan")
				.attr("class", "big")
				.style("font-size", big + "px")
				.text((t) => t);
			// the long tail: an arrow pointing up off the chart, only while those waits are above the axis top
			const nTail = matches.filter(
				(d) => d.days > TAIL_DAYS && !hidden(d)
			).length;
			const showTail = !!modeWords.tail && nTail > 0 && hi < TAIL_DAYS;
			tailG.attr("display", showTail ? null : "none");
			if (!showTail) return;
			const ax = m.l + (W - m.r - m.l) * 0.12,
				rows = wrap(
					modeWords.tail.replace("{n}", nTail),
					Math.max(12, Math.floor((W - m.r - ax - 10) / (big * 0.6)))
				);
			tailArrow.attr(
				"d",
				`M${ax},${m.t + 30 + (rows.length - 1) * big * 1.15}L${ax},${m.t - 4}`
			);
			tailText
				.attr("y", m.t + 24)
				.selectAll("tspan")
				.data(rows)
				.join("tspan")
				.attr("class", "big")
				.attr("x", ax + 10)
				.attr("dy", (t, j) => (j ? big * 1.15 : 0))
				.style("font-size", big + "px")
				.text((t) => t);
		}
		// the tail outline, and its count just above the outline's sloping top edge
		const tailOn = () => stop >= 0 && STOPS[stop].view === "tail";
		function placeTail() {
			const vis = TAIL.filter((d) => !hidden(d));
			if (!vis.length) {
				tailRing.attr("d", null);
				tailLabel.selectAll("tspan").remove();
				return;
			}
			const hull = d3.polygonHull(ringPts(vis));
			tailRing.attr("d", hull ? hullCurve(hull) : null);
			if (!hull || !tailWords) return tailLabel.selectAll("tspan").remove();
			const narrow = W < 520,
				big = narrow ? 15 : 17;
			// the label starts partway across, where the outline's top has dropped below the slowest dots
			const lx = m.l + (W - m.r - m.l) * (narrow ? 0.3 : 0.4);
			let edge = Infinity;
			hull.forEach((p, k) => {
				const q = hull[(k + 1) % hull.length];
				if ((p[0] - lx) * (q[0] - lx) <= 0 && p[0] !== q[0])
					edge = Math.min(
						edge,
						p[1] + ((lx - p[0]) / (q[0] - p[0])) * (q[1] - p[1])
					);
			});
			if (!isFinite(edge)) edge = d3.min(hull, (p) => p[1]);
			// the text starts a little right of where the edge crosses lx, so the sloping line never touches it
			const tx = lx + 14;
			const rows = wrap(
				tailWords.replace("{n}", vis.length),
				Math.max(12, Math.floor((W - m.r - tx) / (big * 0.6)))
			);
			const y0 = Math.max(
				m.t + big,
				edge - 10 - (rows.length - 1) * big * 1.15
			);
			tailLabel
				.attr("y", y0)
				.selectAll("tspan")
				.data(rows)
				.join("tspan")
				.attr("class", "big")
				.attr("x", tx)
				.attr("dy", (t, j) => (j ? big * 1.15 : 0))
				.style("font-size", big + "px")
				.text((t) => t);
		}
		function showTail(animate) {
			placeTail();
			const dur = animate && !reduce ? 500 : 0;
			tailRing.interrupt().transition().duration(dur).attr("opacity", 1);
			tailLabel.interrupt().transition().duration(dur).attr("opacity", 1);
		}
		// show or hide the median line and mode circle for stop i (-1 = reader is zooming freely)
		function setExtras(i, animate) {
			const st = i >= 0 ? STOPS[i] : null;
			const cueD = st?.cue?.d;
			dots
				.attr("r", (d) => (d === cueD ? R * 1.7 : R))
				.attr("stroke-width", (d) => (d === cueD ? 2 : 1));
			const wantMed = st?.view === "median",
				wantMode = st?.view === "mode";
			if (wantMode) {
				modeWords = st.words;
				placeMode();
			}
			const dur = animate && !reduce ? 400 : 0;
			const shown = +medLine.attr("opacity") > 0.5;
			svg.interrupt("med");
			if (wantMed) {
				const target = MED[st.group];
				if (shown && dur) {
					const from = medCur;
					svg
						.transition("med")
						.duration(600)
						.ease(d3.easeCubicInOut)
						.tween("med", () => (t) => {
							medCur = from + (target - from) * t;
							placeMed();
						});
				} else {
					medCur = target;
					placeMed();
				}
			}
			medLine
				.interrupt()
				.transition()
				.duration(dur)
				.attr("opacity", wantMed ? 1 : 0);
			modeRing
				.interrupt()
				.transition()
				.duration(dur)
				.attr("opacity", wantMode ? 1 : 0);
			modeG
				.interrupt()
				.transition()
				.duration(dur)
				.attr("opacity", wantMode ? 1 : 0);
			// the tail outline waits for the camera (goStop fades it in on arrival); anything else hides it
			if (st?.view === "tail") {
				tailWords = st.words.tail;
				if (!animate) showTail(false);
			} else {
				tailRing.interrupt().transition().duration(dur).attr("opacity", 0);
				tailLabel.interrupt().transition().duration(dur).attr("opacity", 0);
			}
		}

		const dots = gDots
			.selectAll("circle")
			.data(matches)
			.join("circle")
			.attr("class", "dot")
			.attr("r", R)
			.attr("stroke", COLORS.card)
			.attr("stroke-width", 1)
			.attr("role", "button")
			.attr("aria-label", (d) => d.s || d.p);
		dotSel = dots;
		const markActions = [];
		dots.each(function (d) {
			markActions.push(popupMark(this, { pc, d, color: color(d) }));
		});
		const tickG = gY
			.selectAll("g")
			.data(TICKS)
			.join((e) => {
				const g = e.append("g").attr("class", "ytick");
				g.append("line");
				g.append("text")
					.attr("text-anchor", "end")
					.attr("dy", "0.32em")
					.classed("landmark", (d) => d.landmark)
					.text((d) => d.label);
				return g;
			});

		const ramp = (v, a, b) =>
			!isFinite(a) ? 1 : Math.max(0, Math.min(1, 1 - (v - a) / (b - a)));
		const tickOpacity = (t) =>
			ramp(hi, t.fs, t.fe) *
			Math.max(0, Math.min(1, (y(t.v) - (m.t - 14)) / 26));
		// the largest stop below the current zoom: dots at or under it fade, as already shown
		const prevStop = (h) => {
			let lo = -1;
			STOPS.forEach((s) => {
				if (s.hi < h * 0.999) lo = Math.max(lo, s.hi);
			});
			return lo;
		};

		const gScale = d3.scaleLog().domain([MIN, MAX]).clamp(true);
		const fmtSpan = (d) => {
			if (d < 6.5) {
				const n = Math.round(d);
				return n === 1 ? "1 day" : n + " days";
			}
			if (d < 28) {
				const w = Math.round(d / 7);
				return w === 1 ? "1 week" : w + " weeks";
			}
			if (d < Y - MO / 2) {
				const mo = Math.round(d / MO);
				return mo === 1 ? "1 month" : mo + " months";
			}
			let yr = Math.floor(d / Y),
				mo = Math.round((d - yr * Y) / MO);
			if (mo === 12) {
				yr++;
				mo = 0;
			}
			return (
				(yr === 1 ? "1 year" : yr + " years") +
				(mo ? `, ${mo} month${mo > 1 ? "s" : ""}` : "")
			);
		};

		// one camera frame: everything placed from the current top of the axis
		function render(h) {
			hi = h;
			y.domain([0, h]);
			tickG
				.attr("transform", (d) => `translate(0,${y(d.v)})`)
				.attr("opacity", tickOpacity)
				.attr("display", (d) => (y(d.v) < m.t - 20 ? "none" : null));
			tickG
				.select("line")
				.attr("x1", m.l)
				.attr("x2", W - m.r)
				.attr("stroke", COLORS.line)
				.attr("stroke-opacity", (d) =>
					d.v === 0 ? 0.8 : !d.label ? 0.12 : d.landmark ? 0.35 : 0.22
				)
				.attr("stroke-width", (d) => (d.v === 0 ? 1.6 : 1));
			tickG.select("text").attr("x", m.l - 10);
			const lo = prevStop(h);
			const st = stop >= 0 ? STOPS[stop] : null;
			// dots this card points at never fade
			const keep = st ? st.notes.map((n) => n.d) : [];
			// median cards show every dot in color (a median card for one group fades the other group)
			const extra =
				st &&
				(st.view === "median" || st.view === "mode" || st.view === "tail");
			// the last card is the overview: every dot in full color
			const last =
				wide || stop === STOPS.length - 1 || !!(st && (st.cue || st.wide));
			// the mode and tail cards fade every dot outside their outline
			const faded = last
				? () => false
				: extra
					? st.view === "mode"
						? (d) => !MODE_SET.has(d)
						: st.view === "tail"
							? (d) => !TAIL_SET.has(d)
							: (d) =>
									st.view === "median" &&
									st.group !== "all" &&
									d.group !== st.group
					: (d) => d.days <= lo && !keep.includes(d);
			dots
				.attr("cy", (d) => y(d.days))
				.attr("fill", (d) => (faded(d) ? FADE : color(d)))
				.attr("fill-opacity", (d) => (faded(d) ? 0.45 : 1))
				.attr("stroke-opacity", (d) => (faded(d) ? 0 : 1))
				// only dots inside the current zoom can be tabbed to
				.attr("tabindex", (d) => (d.days <= h && !hidden(d) ? 0 : -1))
				.attr("display", (d) => (hidden(d) ? "none" : null));
			placeMed();
			placeMode();
			if (tailOn()) placeTail();
			// zoom bar
			const at = STOPS.findIndex((s) => Math.abs(Math.log(s.hi / h)) < 0.01);
			atStop = at;
			span = at >= 0 ? STOPS[at].label : fmtSpan(h);
			shown = matches.filter((d) => d.days <= h && !hidden(d)).length;
			knobX = gScale(h);
		}

		function layout() {
			const r = chartEl.getBoundingClientRect();
			W = r.width;
			H = r.height;
			if (!W || !H) return;
			const narrow = W < 520;
			m.l = narrow ? 66 : 76;
			m.r = narrow ? 8 : 24;
			x.range([m.l, W - m.r]);
			y.range([H - m.b, m.t]);
			svg.attr("width", W).attr("height", H);
			clip
				.attr("x", 0)
				.attr("y", m.t - 8)
				.attr("width", W)
				.attr("height", H - m.b - m.t + 16);
			yTitle.attr("x", m.l - 8).attr("y", m.t - 14);
			xTitle.attr("x", (m.l + W - m.r) / 2).attr("y", H - 4);
			gX.selectAll("g")
				.data(x.ticks(d3.timeYear.every(narrow ? 5 : 2)), (d) => +d)
				.join((e) => {
					const g = e.append("g");
					g.append("line");
					g.append("text").attr("text-anchor", "end");
					return g;
				})
				.each(function (t) {
					const g = d3.select(this),
						px = x(t);
					g.select("line")
						.attr("x1", px)
						.attr("x2", px)
						.attr("y1", H - m.b)
						.attr("y2", H - m.b + 5)
						.attr("stroke", COLORS.line);
					g.select("text")
						.attr("x", px)
						.attr("y", H - m.b + 16)
						.attr("transform", `rotate(-45 ${px} ${H - m.b + 16})`)
						.text(d3.timeFormat("%Y")(t));
				});
			dots.attr("cx", (d) => x(d.A) + d.dodge * 2 * R);
			gaugeW = gaugeEl.clientWidth;
			gScale.range([0, gaugeW]);
			render(hi);
			if (stop >= 0) drawNotes(stop, false);
		}

		// ---------- labels with arrows (only while sitting on a stop) ----------
		function wrap(t, n) {
			const out = [];
			let c = "";
			t.split(" ").forEach((w) => {
				if ((c + " " + w).trim().length > n) {
					out.push(c.trim());
					c = w;
				} else c += " " + w;
			});
			if (c.trim()) out.push(c.trim());
			return out;
		}
		function clearNotes() {
			clearTimeout(cueTimer);
			gNotes
				.selectAll(".notegrp")
				.interrupt()
				.transition()
				.duration(150)
				.attr("opacity", 0)
				.remove();
		}
		function drawNotes(i, animate) {
			clearTimeout(cueTimer);
			gNotes.selectAll("*").interrupt().remove();
			const narrow = W < 520,
				big = narrow ? 15 : 17,
				small = 15;
			const cue = cueGone === i ? null : STOPS[i].cue;
			const all = cue ? [...STOPS[i].notes, cue] : STOPS[i].notes;
			const keys = all.map((n) => n.d);
			dots.filter((d) => keys.includes(d)).raise();
			all.forEach((n, k) => {
				const d = n.d,
					dx = x(d.A) + d.dodge * 2 * R,
					dy = y(d.days);
				const quote =
					n.text || narrow || !n.label ? [] : wrap("“" + n.label + "”", 34);
				const rows = n.text
					? wrap(n.text, narrow ? 22 : 28).map((t) => ({ t, big: true }))
					: [{ t: d.dur, big: true }, ...quote.map((t) => ({ t, big: false }))];
				const width = Math.max(
					...rows.map((r) => r.t.length * (r.big ? big * 0.56 : small * 0.47))
				);
				const height =
					rows.filter((r) => r.big).length * big * 1.15 +
					quote.length * small * 1.3;
				const side =
					n.side ||
					(dy > (m.t + H - m.b) / 2 ? "u" : "l") +
						(dx > (m.l + W - m.r) / 2 ? "l" : "r");
				const left = side[1] === "l",
					up = side[0] === "u";
				const ox = Math.max(56, W * 0.12),
					oy = Math.max(60, H * 0.22);
				const anchor = left ? "end" : "start";
				let lx = left ? dx - ox : dx + ox,
					ly = up ? dy - oy : dy + oy;
				let bx = left ? lx - width : lx,
					by = ly - big * 0.8;
				const sx0 =
					bx < m.l
						? m.l - bx
						: bx + width > W - m.r
							? W - m.r - (bx + width)
							: 0;
				const sy0 =
					by < m.t
						? m.t - by
						: by + height > H - m.b
							? H - m.b - (by + height)
							: 0;
				lx += sx0;
				ly += sy0;
				bx += sx0;
				by += sy0;
				let sx, sy, ex, ey, cx, cy;
				if (dx > bx + 12 && dx < bx + width - 12) {
					const below = dy > by + height;
					sx = Math.min(Math.max(dx - 40, bx + 12), bx + width - 12);
					sy = below ? by + height + 6 : by - big - 4;
					ex = dx;
					ey = dy + (below ? -9 : 9);
					cx = sx;
					cy = ey;
				} else {
					const toRight = dx > bx + width / 2;
					sx = toRight ? bx + width + 6 : bx - 6;
					sy = by + big * 0.45;
					ex = dx + (sx < dx ? -3 : 3);
					ey = dy + (sy < dy ? -9 : 9);
					cx = dx;
					cy = sy;
				}
				const g = gNotes
					.append("g")
					.attr("class", "notegrp" + (n.text ? " cuegrp" : ""));
				if (n.text)
					g.append("circle")
						.attr("class", "cue-pulse")
						.attr("cx", dx)
						.attr("cy", dy)
						.attr("r", R * 1.7)
						.attr("stroke", color(d));
				const txt = g
					.append("text")
					.attr("class", "note halo" + (n.text ? " cue" : ""))
					.attr("x", lx)
					.attr("y", ly)
					.attr("text-anchor", anchor);
				rows.forEach((r, j) =>
					txt
						.append("tspan")
						.attr("x", lx)
						.attr("dy", j === 0 ? 0 : r.big ? big * 1.15 : small * 1.3)
						.classed("big", r.big)
						.style("font-size", (r.big ? big : small) + "px")
						.text(r.t)
				);
				const path = g
					.append("path")
					.attr("d", `M${sx},${sy}Q${cx},${cy} ${ex},${ey}`)
					.attr("fill", "none")
					.attr("stroke", COLORS.line)
					.attr("stroke-width", 2.25)
					.attr("stroke-linecap", "round")
					.attr("marker-end", `url(#${uid}-arrow)`);
				if (animate && !reduce) {
					g.attr("opacity", 0).transition().duration(300).attr("opacity", 1);
					const len = path.node().getTotalLength();
					path
						.attr("stroke-dasharray", len)
						.attr("stroke-dashoffset", len)
						.attr("marker-end", null)
						.transition()
						.delay(150)
						.duration(600)
						.attr("stroke-dashoffset", 0)
						.on("end", function () {
							d3.select(this)
								.attr("stroke-dasharray", null)
								.attr("marker-end", `url(#${uid}-arrow)`);
						});
				}
			});
			// fade the cue out after cue_hide seconds (counted from when its arrow finishes drawing)
			if (cue?.hide) {
				cueTimer = setTimeout(
					() => {
						if (stop !== i) return;
						cueGone = i;
						const dur = reduce ? 0 : 500;
						gNotes
							.selectAll(".cuegrp")
							.transition()
							.duration(dur)
							.attr("opacity", 0)
							.remove();
						dots
							.filter((d) => d === cue.d)
							.transition()
							.duration(dur)
							.attr("r", R)
							.attr("stroke-width", 1);
					},
					cue.hide * 1000 + (animate && !reduce ? 750 : 0)
				);
			}
		}

		// ---------- moving the camera ----------
		function tweenTo(target, onEnd) {
			svg.interrupt("cam");
			if (reduce) {
				render(target);
				onEnd && onEnd();
				return;
			}
			const lf = Math.log(hi),
				lt = Math.log(target);
			const dur = Math.max(
				350,
				DUR * Math.min(1, Math.abs(lt - lf) / Math.log(25))
			);
			svg
				.transition("cam")
				.duration(dur)
				.ease(d3.easeCubicInOut)
				.tween("cam", () => (t) => render(Math.exp(lf + (lt - lf) * t)))
				.on("end", () => onEnd && onEnd());
		}
		function goStop(i, animate = true) {
			i = Math.max(0, Math.min(STOPS.length - 1, i));
			stop = i;
			cueGone = -1;
			clearNotes();
			setExtras(i, animate);
			if (!animate) {
				svg.interrupt("cam");
				render(STOPS[i].hi);
				drawNotes(i, false);
				return;
			}
			tweenTo(STOPS[i].hi, () => {
				if (stop !== i) return;
				drawNotes(i, true);
				if (STOPS[i].view === "tail") showTail(true);
			});
		}
		function goFree(h, animate) {
			stop = -1;
			clearNotes();
			setExtras(-1, animate);
			if (animate) tweenTo(h);
			else {
				svg.interrupt("cam");
				render(h);
			}
		}
		// snap to a stop when released within 16px of one. Steps that share a zoom tie on distance, and the
		// strict "<" keeps the first of them, so a snap lands on the same step as clicking that stop's label.
		function nearestStop(h) {
			const px = gScale(h);
			let best = -1,
				bd = 16;
			STOPS.forEach((s, i) => {
				const dd = Math.abs(gScale(s.hi) - px);
				if (dd < bd) {
					bd = dd;
					best = i;
				}
			});
			return best;
		}

		// ---------- zoom bar: drag, click, keyboard ----------
		let pending = null; // where a click on the track is gliding to
		const valueAt = (e) => {
			const r = gaugeEl.getBoundingClientRect();
			return gScale.invert(Math.max(0, Math.min(r.width, e.clientX - r.left)));
		};
		function onDown(e) {
			if (e.button !== undefined && e.button !== 0) return;
			if (e.target.closest("button")) return;
			dragging = true;
			pc.hide(); // the dots are about to move
			gaugeEl.setPointerCapture(e.pointerId);
			knobEl.focus({ preventScroll: true });
			if (e.target === knobEl) {
				pending = null;
				goFree(hi, false);
			} else {
				pending = valueAt(e);
				goFree(pending, true);
			}
			e.preventDefault();
		}
		function onMove(e) {
			if (!dragging) return;
			const v = valueAt(e);
			if (pending !== null && Math.abs(gScale(v) - gScale(pending)) < 4) return;
			pending = null;
			svg.interrupt("cam");
			if (stop >= 0) setExtras(-1, true);
			stop = -1;
			render(v);
		}
		function onUp() {
			if (!dragging) return;
			dragging = false;
			const s = nearestStop(pending ?? hi);
			pending = null;
			if (s >= 0) goStop(s, true);
		}
		function onKey(e) {
			const f = Math.pow(MAX / MIN, 1 / 40); // 40 small steps across the bar
			const k = e.key;
			if (k === "ArrowRight" || k === "ArrowUp")
				goFree(Math.min(MAX, hi * f), false);
			else if (k === "ArrowLeft" || k === "ArrowDown")
				goFree(Math.max(MIN, hi / f), false);
			else if (k === "PageUp") {
				const n = STOPS.findIndex((s) => s.hi > hi * 1.01);
				goStop(n < 0 ? STOPS.length - 1 : n);
			} else if (k === "PageDown") {
				// the largest zoom below this one, at the first step that uses it
				const below = STOPS.filter((s) => s.hi < hi * 0.99).map((s) => s.hi);
				const top = below.length ? Math.max(...below) : null;
				goStop(top === null ? 0 : STOPS.findIndex((s) => s.hi === top));
			} else if (k === "Home") goStop(0);
			else if (k === "End") goStop(STOPS.length - 1);
			else return;
			e.preventDefault();
		}
		function onKeyUp(e) {
			if (!e.key.startsWith("Arrow")) return;
			const s = nearestStop(hi);
			if (s >= 0 && Math.abs(Math.log(STOPS[s].hi / hi)) < 0.06) goStop(s);
		}
		gaugeEl.addEventListener("pointerdown", onDown);
		gaugeEl.addEventListener("pointermove", onMove);
		gaugeEl.addEventListener("pointerup", onUp);
		gaugeEl.addEventListener("pointercancel", onUp);
		knobEl.addEventListener("keydown", onKey);
		knobEl.addEventListener("keyup", onKeyUp);

		// lay out on the next frame, so a layout that resizes the chart doesn't loop the observer
		let roFrame = 0;
		const ro = new ResizeObserver(() => {
			cancelAnimationFrame(roFrame);
			roFrame = requestAnimationFrame(layout);
		});
		ro.observe(chartEl);
		ro.observe(gaugeEl);
		layout();
		drawNotes(0, false);
		setExtras(0, false);

		api = { goStop, redraw: () => render(hi) };
		return () => {
			clearTimeout(cueTimer);
			cancelAnimationFrame(roFrame);
			ro.disconnect();
			markActions.forEach((a) => a.destroy());
			dotSel = null;
			svg.interrupt("cam");
			svg.remove();
			gaugeEl.removeEventListener("pointerdown", onDown);
			gaugeEl.removeEventListener("pointermove", onMove);
			gaugeEl.removeEventListener("pointerup", onUp);
			gaugeEl.removeEventListener("pointercancel", onUp);
			knobEl.removeEventListener("keydown", onKey);
			knobEl.removeEventListener("keyup", onKeyUp);
			api = null;
		};
	});

	// legend filter: redraw, and close a popup or details box for a dot that just disappeared
	const hidden = (d) => filter && d.group !== filter;
	$effect(() => {
		filter;
		untrack(() => {
			if (pc.tip && hidden(pc.tip.d)) pc.hide();
			if (pc.detail && hidden(pc.detail.d)) pc.closeDetail(false);
			api?.redraw();
		});
	});

	// Scrolling to a card moves the camera and dismisses the preview. Open details stay readable.
	$effect(() => {
		const v = value;
		untrack(() => {
			pc.hide();
			if (api && v !== undefined && !dragging) api.goStop(v);
		});
	});
</script>

<section class="scrolly zoomscatter" bind:this={sectionEl}>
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
		class="figure zs-figure"
		style:margin-left={wide && wideBox ? `${-wideBox.left}px` : "0px"}
		style:margin-right={wide && wideBox ? `${-wideBox.right}px` : "0px"}
	>
		<div
			class="legend filter"
			role="group"
			aria-label="Show only one kind of prediction"
		>
			{#each ["exact", "partial"] as g}
				<button
					type="button"
					class:on={filter === g}
					class:off={filter && filter !== g}
					aria-pressed={filter === g}
					onclick={() => (filter = filter === g ? null : g)}
					><span
						class="sw dot"
						style:background={g === "exact" ? COLORS.exact : COLORS.partial}
					></span>{g === "exact" ? L.exact : L.partial}</button
				>
			{/each}
		</div>
		<div class="zs-chart" bind:this={chartEl}></div>

		<div class="zoom">
			<div class="readout">
				<div>
					<div class="lab">{readout}</div>
					<div class="big" aria-live="polite">{span}</div>
				</div>
				<div class="count">
					<strong>{shown}</strong>
					{count_of}
					{total}<br />{count_label}
				</div>
			</div>
			<div class="gauge" class:dragging bind:this={gaugeEl}>
				<div class="track"></div>
				<div class="fill" style:width="{knobX}px"></div>
				{#each levels as s (s.step)}
					{#if s.mark}
						<div class="notch" style:left="{notchX(s.hi)}px"></div>
						<button
							type="button"
							class="nlab"
							class:first={s.hi === stopLo}
							class:last={s.hi === stopHi}
							class:on={atStop === s.step}
							style:left="{notchX(s.hi)}px"
							onclick={() => api && api.goStop(s.step)}>{s.label}</button
						>
					{/if}
				{/each}
				<div
					class="knob"
					bind:this={knobEl}
					style:left="{knobX}px"
					role="slider"
					tabindex="0"
					aria-label={readout}
					aria-valuemin="0"
					aria-valuemax="100"
					aria-valuenow={gaugeW ? Math.round((100 * knobX) / gaugeW) : 0}
					aria-valuetext="{readout} {span}, {shown} {count_of} {total} {count_label}"
				></div>
			</div>
			{#if hint}<div class="hint">{hint}</div>{/if}
		</div>
	</div>
	<PredictionPopup {pc} copy={P.popup} />
</section>
{#if pc.detail}
	<div class="scrolly-details">
		<DetailBox {pc} copy={P.details} popupCopy={P.popup} />
	</div>
{/if}

<style>
	.zs-figure {
		height: 92vh;
		height: 92svh; /* small viewport: stays clear of mobile browser toolbars */
		top: 4vh;
		transition:
			margin-left 0.7s cubic-bezier(0.33, 0, 0.2, 1),
			margin-right 0.7s cubic-bezier(0.33, 0, 0.2, 1);
	}
	.zs-chart :global(.note.cue tspan) {
		font-family: var(--sans);
		font-style: normal;
		font-weight: 700;
		fill: var(--ink);
	}
	.zs-chart :global(.cue-pulse) {
		fill: none;
		stroke-width: 2.5;
		pointer-events: none;
		transform-box: fill-box;
		transform-origin: center;
		animation: zs-cue-pulse 1.6s ease-out infinite;
	}
	@keyframes -global-zs-cue-pulse {
		from {
			transform: scale(1);
			opacity: 0.9;
		}
		to {
			transform: scale(2.6);
			opacity: 0;
		}
	}
	.zs-chart {
		position: relative;
		flex: 1;
		min-height: 0;
	}
	.zs-chart :global(svg) {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		font-family: var(--sans);
	}
	.zs-chart :global(.ytick text) {
		font: 400 13px var(--sans);
		fill: var(--ink);
	}
	.zs-chart :global(.ytick text.landmark) {
		font-weight: 600;
	}
	.zs-chart :global(.xaxis text) {
		font: 400 13px var(--sans);
		fill: var(--ink);
	}
	.zs-chart :global(.axis-title) {
		font: 700 14px var(--sans);
		fill: var(--ink);
	}
	.zs-chart :global(.dot) {
		transition:
			fill 0.5s,
			fill-opacity 0.5s,
			stroke-opacity 0.5s;
		cursor: pointer;
	}
	.zs-chart :global(.dot:focus) {
		outline: none;
	}
	.zs-chart :global(.dot.picked),
	.zs-chart :global(.dot:focus-visible) {
		stroke: var(--ink);
		stroke-width: 2.5px;
		stroke-opacity: 1;
	}
	.zs-chart :global(.note) {
		fill: var(--line);
		font-family: var(--serif);
		font-style: italic;
	}
	.zs-chart :global(.note .big) {
		font-family: var(--sans);
		font-style: normal;
		font-weight: 800;
	}
	.zs-chart :global(.halo) {
		paint-order: stroke;
		stroke: var(--page);
		stroke-width: 5px;
		stroke-linejoin: round;
	}

	/* zoom bar */
	.zoom {
		padding: 10px 0 4px 76px;
		font-family: var(--sans);
		user-select: none;
		-webkit-user-select: none;
	}
	.readout {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 16px;
	}
	.readout .lab {
		font-size: 13px;
		font-weight: 700;
		color: var(--line);
	}
	.readout .big {
		font-size: clamp(24px, 3vw, 36px);
		font-weight: 800;
		line-height: 1.05;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.readout .count {
		text-align: right;
		font-size: 15px;
		line-height: 1.3;
		white-space: nowrap;
	}
	.readout .count strong {
		font-size: clamp(20px, 2.4vw, 28px);
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	/* small phones: let the count wrap instead of pushing the page sideways */
	@media (max-width: 480px) {
		.readout {
			gap: 10px;
		}
		.readout > div {
			min-width: 0;
		}
		.readout .count {
			white-space: normal;
			font-size: 13px;
		}
	}
	.gauge {
		position: relative;
		height: 44px;
		margin-top: 8px;
		cursor: pointer;
		touch-action: none;
	}
	.track,
	.fill {
		position: absolute;
		left: 0;
		top: 12px;
		height: 6px;
		border-radius: 3px;
	}
	.track {
		right: 0;
		background: rgba(91, 110, 189, 0.25);
	}
	.fill {
		background: var(--line);
	}
	.notch {
		position: absolute;
		top: 7px;
		width: 2px;
		height: 16px;
		margin-left: -1px;
		background: var(--line);
		opacity: 0.55;
		pointer-events: none;
	}
	.nlab {
		position: absolute;
		top: 26px;
		transform: translateX(-50%);
		font: 600 12px var(--sans);
		white-space: nowrap;
		background: none;
		border: 0;
		padding: 2px 4px;
		color: var(--ink);
		cursor: pointer;
		border-radius: 4px;
	}
	.nlab.first {
		transform: none;
		margin-left: -4px;
	}
	.nlab.last {
		transform: translateX(-100%);
		margin-left: 4px;
	}
	.nlab.on {
		font-weight: 800;
	}
	.knob {
		position: absolute;
		top: 3px;
		width: 24px;
		height: 24px;
		margin-left: -12px;
		border-radius: 50%;
		background: var(--card);
		border: 4px solid var(--line);
		box-shadow: 0 1px 4px rgba(38, 50, 68, 0.3);
		cursor: grab;
		outline: none;
	}
	.knob:focus-visible {
		box-shadow: 0 0 0 4px rgba(162, 82, 129, 0.55);
	}
	.gauge.dragging .knob {
		cursor: grabbing;
		transform: scale(1.12);
	}
	.hint {
		font-size: 12px;
		opacity: 0.75;
		margin-top: 2px;
	}
	@media (max-width: 760px) {
		.zs-figure {
			height: 72vh;
			height: 72svh; /* small viewport: stays clear of mobile browser toolbars */
			top: 0;
		}
		.zoom {
			padding-left: 66px;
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
