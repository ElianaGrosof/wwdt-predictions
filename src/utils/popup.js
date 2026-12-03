// Popup + details box for the scatter and the topic bars ("arch + band" design, approved 2026-12-01).
// Everything here is pure: each function returns an HTML string for {@html}, so the look can be
// checked against the prototype in Code/popup-prototypes/final/index.html.
// Words come from the {popup} and {details} blocks in the story doc (see getPopupCopy below).
import { getContext } from "svelte";
import { scaleSqrt } from "d3";
import { COLORS, escape, fmtLong, whenText } from "$utils/story.js";
import panelists from "$data/panelists.json";

const POPUP_DEFAULTS = { same_day: "same day", more: "More details", ticks: "1 mo, 1 yr, 5 yrs, 10 yrs, 25 yrs" };
const DETAILS_DEFAULTS = {
	category: "Category",
	match: "How close",
	predicted: "Estimated taping date",
	happened: "Happened",
	between: "Time between",
	exact_close: "Exact or close",
	partial: "Partially correct",
	question: "Question",
	prediction: "Prediction",
	what_happened: "What happened?",
	sources: "Sources",
	who: "Who predicted it?",
	record: "{hits} of {total} predictions came true",
	record_exact: "{n} exact or close",
	record_partial: "{n} partially",
	close: "Close details"
};

/** Call at the top of a component's <script>. */
export function getPopupCopy() {
	const copy = getContext("copy") || {};
	return { popup: { ...POPUP_DEFAULTS, ...(copy.popup || {}) }, details: { ...DETAILS_DEFAULTS, ...(copy.details || {}) } };
}

// ---------- shared bits ----------
/** "2 years, 1 month, 23 days" (commas, no "and"), or the doc's same-day wording */
export const waitText = (d, copy) => (d.days === 0 ? copy.same_day : d.dur.replace(/ and /, ", "));
export const summaryOf = (d) => d.s || d.p;
export const matchColor = (d) => (d.group === "exact" ? COLORS.exact : COLORS.partial);
const f1 = (n) => (+n).toFixed(1);

// ---------- the arch, drawn on the scatter's square-root scale (26-year domain, so the 25.1-year longest wait fits; last tick at 25 years) ----------
const MAX_DAYS = 26 * 365.25;
const W = 252, PAD = 7, X0 = PAD, XMAX = W - PAD, TRACK = XMAX - X0;
const sqrt = scaleSqrt().domain([0, MAX_DAYS]).clamp(true);
const TICK_DAYS = [30.4375, 365.25, 5 * 365.25, 10 * 365.25, 25 * 365.25]; // labelled, from `ticks`
const MINOR_DAYS = [7, 182.6, 2 * 365.25];

let ctx2d;
function textW(s, size, weight) {
	if (typeof document === "undefined") return s.length * size * 0.55;
	ctx2d = ctx2d || document.createElement("canvas").getContext("2d");
	ctx2d.font = `${weight} ${size}px "Libre Franklin", system-ui, sans-serif`;
	return ctx2d.measureText(s).width;
}
const clampX = (cx, w) => Math.max(w / 2, Math.min(W - w / 2, cx));

function ruler(base, days, copy) {
	const labels = (copy.ticks || "").split(",").map((t) => t.trim());
	const xAt = (n) => X0 + sqrt(n) * TRACK;
	const line = `<line x1="${X0}" x2="${XMAX}" y1="${f1(base)}" y2="${f1(base)}" stroke="${COLORS.line}" stroke-opacity=".55"/>`;
	const minor = MINOR_DAYS.map(
		(n) => `<line x1="${f1(xAt(n))}" x2="${f1(xAt(n))}" y1="${f1(base)}" y2="${f1(base + 3)}" stroke="${COLORS.line}" stroke-opacity="${days >= n ? 0.9 : 0.4}"/>`
	).join("");
	const major = TICK_DAYS.map((n, k) => {
		const x = xAt(n),
			on = days >= n,
			last = k === TICK_DAYS.length - 1;
		return (
			`<line x1="${f1(x)}" x2="${f1(x)}" y1="${f1(base)}" y2="${f1(base + 5)}" stroke="${COLORS.line}" stroke-opacity="${on ? 1 : 0.55}"/>` +
			(labels[k] ? `<text class="pp-tick${on ? " on" : ""}" x="${f1(x)}" y="${f1(base + 16)}" text-anchor="${last ? "end" : "middle"}">${escape(labels[k])}</text>` : "")
		);
	}).join("");
	return line + minor + major;
}

/**
 * The popup: a band with the wait, the summary, "More details", and (on the scatter) the animated arch
 * over a fixed ruler with the date it happened under the landing dot.
 */
export function renderPopup(d, copy, color, { arch = true } = {}) {
	const band = `<p class="pp-band" style="--mark:${color}">${escape(waitText(d, copy))}</p>`;
	const head = `<p class="pp-sum">${escape(summaryOf(d))}</p><button class="pp-more" type="button">${escape(copy.more)} <span aria-hidden="true">↓</span></button>`;
	if (!arch) return band + head;

	const f = sqrt(d.days),
		span = f * TRACK,
		x1 = X0 + span,
		rx = span / 2,
		ry = 0.36 * rx;
	const same = d.days === 0;
	// room for the full-domain arch, so the ruler sits at the same height in every popup
	const base = 0.36 * (TRACK / 2) + 8,
		H = base + 44;
	const when = whenText(d.br);
	const wX = clampX(x1, textW(when, 12, 600));
	const path = `M${f1(X0)} ${f1(base)} A${f1(rx)} ${f1(ry)} 0 0 1 ${f1(x1)} ${f1(base)}`;
	const arc = same
		? ""
		: `<path class="pp-fill" d="${path} Z" fill="${color}" fill-opacity=".1"/>
<path class="pp-arc" d="${path}" pathLength="1" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>
<circle class="pp-trav" r="4" fill="${color}" style="offset-path: path('${path}')"/>`;
	const dur = (0.45 + 0.95 * f).toFixed(2) + "s"; // longer waits draw a little slower
	return `${band}${head}
<svg class="pp-span" width="${W}" height="${f1(H)}" viewBox="0 0 ${W} ${f1(H)}" aria-hidden="true" style="--dur:${dur}">
${ruler(base, d.days, copy)}${arc}
<circle cx="${X0}" cy="${f1(base)}" r="${same ? 8.5 : 4.5}" fill="${same ? "none" : COLORS.card}" stroke="${color}" stroke-width="2"/>
<circle class="pp-land" cx="${f1(x1)}" cy="${f1(base)}" r="5.5" fill="${color}"/>
<text class="pp-when" x="${f1(wX)}" y="${f1(base + 38)}" text-anchor="middle">${escape(when)}</text>
</svg>`;
}

/** What a screen reader hears when the popup opens */
export const popupText = (d, copy) => `${waitText(d, copy)}. ${summaryOf(d)}.`;

const host = (u) => {
	try {
		return new URL(u).hostname.replace(/^www\./, "");
	} catch (e) {
		return u;
	}
};

const fill = (t, vals) => t.replace(/\{(\w+)\}/g, (m, k) => (k in vals ? vals[k] : m));
const num = (n) => n.toLocaleString("en-US");

/** "Tom Bodett" + "12 of 166 predictions came true (6 exact or close, 6 partially)" from panelists.json */
function whoField(d, copy) {
	const r = panelists[d.who];
	if (!r) return escape(d.who);
	const hits = r.exact + r.partial;
	const parts = [r.exact && fill(copy.record_exact, { n: num(r.exact) }), r.partial && fill(copy.record_partial, { n: num(r.partial) })].filter(Boolean);
	let rec = fill(copy.record, { hits: num(hits), total: num(r.total) });
	if (r.total === 1) rec = rec.replace("predictions", "prediction");
	if (parts.length > 1) rec += ` (${parts.join(", ")})`;
	return `<span class="dd-who">${escape(d.who)}</span><span class="dd-record">${escape(rec)}</span>`;
}

/**
 * The details box under a chart. The title sits in a band in `color` (the mark's color, as in the popup).
 * `category` = { name, color } shows the topic box under the title
 * (the bar chart passes it; the scatter doesn't). `who` adds "Who predicted it?" + the panelist's record at the end
 * (only the final "Want to explore more?" table turns it on). `question` lets a chart pass a cleaned-up question.
 */
export function renderDetail(d, copy, popupCopy, { color = COLORS.line, category = null, question = d.q, who = false } = {}) {
	const box = (text, c) => `<span class="dd-box" style="--mc:${c}">${escape(text)}</span>`;
	const field = (label, value, cls = "") => `<div class="dd-f ${cls}"><dt>${escape(label)}</dt><dd>${value}</dd></div>`;
	const src = (d.src || []).map((u) => `<li><a href="${escape(u)}" target="_blank" rel="noopener">${escape(host(u))}</a></li>`).join("");
	return `<button class="dd-close" type="button" aria-label="${escape(copy.close)}">×</button>
<div class="dd-head" style="--mark:${color}"><h3 class="dd-title" tabindex="-1">${escape(summaryOf(d))}</h3></div>
${category ? `<p class="dd-cat"><span class="sr-only">${escape(copy.category)}: </span>${box(category.name, category.color)}</p>` : ""}
<dl class="dd-grid">
${field(copy.match, box(d.group === "exact" ? copy.exact_close : copy.partial, matchColor(d)))}
${field(copy.predicted, escape(fmtLong(d.T)))}
${field(copy.happened, escape(whenText(d.br)))}
${field(copy.between, escape(waitText(d, popupCopy)))}
${field(copy.question, escape(question), "dd-wide dd-serif")}
${field(copy.prediction, `“${escape(d.p)}”`, "dd-wide dd-serif dd-quote")}
${d.why ? field(copy.what_happened, escape(d.why), "dd-wide dd-serif") : ""}
${src ? field(copy.sources, `<ul>${src}</ul>`, "dd-wide") : ""}
${who && d.who ? field(copy.who, whoField(d, copy), "dd-wide dd-by") : ""}
</dl>`;
}
