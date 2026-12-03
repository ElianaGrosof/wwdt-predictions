// Shared helpers for the WWDT story: text formatting, dates and colors.
import { timeParse, timeFormat } from "d3";
import variables from "$data/variables.json";
import { audioUrl } from "$utils/audio.svelte.js";

export const COLORS = variables.wwdt; // page, purple, card, ink, line, exact, partial, fade
export const CATEGORY = Object.values(variables.category); // categorical palette in slot order

export const parse = timeParse("%Y-%m-%d");
export const fmtLong = timeFormat("%B %-d, %Y");
export const fmtShort = timeFormat("%b %-d, %Y");

export const days = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);

const isoDate = timeFormat("%Y-%m-%d");

// Episodes are keyed by broadcast date. See EDITING.md for the recording schedules.
export function estimatedTapingDate(airDate) {
	const date = parse(airDate);
	date.setDate(date.getDate() - (airDate < "2005-05-14" ? 1 : 2));
	return isoDate(date);
}

const escape = (s) =>
	String(s).replace(
		/[&<>"']/g,
		(c) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
				c
			]
	);
export { escape };

const PLAY_ICON =
	'<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 0l9 5-9 5z"/></svg>';

/**
 * Turns story text from the Google Doc into HTML.
 *   **bold**   *italic*   [link text](https://...)
 *   {play:clip-name}  -> a Play button for clip-name.mp3 on the audio site (src/utils/audio.svelte.js)
 *   {br}  -> a line break inside the same paragraph or field
 *   {exact}…{/exact}  {partial}…{/partial}  -> bold, in that group's color
 *   {bullet}  -> starts a bulleted list item (for step cards; keep it all on one line)
 */
export function md(text = "") {
	let s = escape(text);
	s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
	s = s.replace(/\*(.+?)\*/g, "<em>$1</em>");
	s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>');
	s = s.replace(
		/\{play:([\w-]+)\}/g,
		(_, clip) =>
			`<button class="play" data-src="${audioUrl(clip + ".mp3")}" aria-label="Play audio clip"><span class="ic">${PLAY_ICON}</span><span class="t">Play</span><span class="bar"></span></button>`
	);
	// {exact}words{/exact} and {partial}words{/partial}: bold, in that group's dot color
	s = s.replace(
		/\{(exact|partial)\}(.+?)\{\/\1\}/g,
		'<strong class="hl-$1">$2</strong>'
	);
	s = s.replace(/\{br\}/g, "<br>");
	if (s.includes("{bullet}")) {
		const [lead, ...items] = s.split("{bullet}").map((t) => t.trim());
		const list = items
			.filter(Boolean)
			.map((t, i) => `<li style="--i:${i + 1}">${t}</li>`)
			.join("");
		s =
			(lead ? `<p>${lead}</p>` : "") + `<ul class="card-bullets">${list}</ul>`;
	}
	return s;
}

/** "2 years, 11 months and 10 days" between two dates */
export function ymd(a, b) {
	let y = b.getFullYear() - a.getFullYear(),
		m = b.getMonth() - a.getMonth(),
		d = b.getDate() - a.getDate();
	if (d < 0) {
		m--;
		d += new Date(b.getFullYear(), b.getMonth(), 0).getDate();
	}
	if (m < 0) {
		y--;
		m += 12;
	}
	const p = [];
	if (y) p.push(y + (y === 1 ? " year" : " years"));
	if (m) p.push(m + (m === 1 ? " month" : " months"));
	if (d) p.push(d + (d === 1 ? " day" : " days"));
	return p.length > 1
		? p.slice(0, -1).join(", ") + " and " + p[p.length - 1]
		: p[0] || "Same day";
}

/** "3 years and 11 days" from a number of days (used for averages) */
export function yd(n) {
	const y = Math.floor(n / 365.25),
		d = Math.round(n - y * 365.25);
	return (
		(y ? y + (y === 1 ? " year" : " years") + (d ? " and " : "") : "") +
		(d ? d + (d === 1 ? " day" : " days") : "")
	);
}

/** "almost two years" when a value sits just under a whole year */
export function approx(n) {
	const y = n / 365.25,
		r = Math.round(y),
		w = ["", "one", "two", "three", "four", "five"];
	return r > y && r - y < 0.1 && w[r]
		? "almost " + w[r] + (r === 1 ? " year" : " years")
		: yd(n);
}

/** Rough gap for cards: "2 days", "4 months", "About three years" */
export function gapText(n) {
	if (n < 14) return n + (n === 1 ? " day" : " days");
	if (n < 60) return Math.round(n / 7) + " weeks";
	if (n < 365) return Math.round(n / 30.4) + " months";
	const y = n / 365.25,
		r = Math.round(y * 2) / 2,
		w = [
			"",
			"one",
			"two",
			"three",
			"four",
			"five",
			"six",
			"seven",
			"eight",
			"nine",
			"ten"
		];
	const word = Number.isInteger(r)
		? w[r]
		: Math.floor(r)
			? Math.floor(r) + "½"
			: "half a";
	const txt = word + (r === 1 ? " year" : " years");
	return Math.abs(y - r) <= 0.2
		? txt[0].toUpperCase() + txt.slice(1)
		: "About " + txt;
}

/** Outcome date at the precision the workbook records ("June 2020", "2019", "May 27, 2024") */
export function whenText(raw) {
	if (raw.length === 4) return raw;
	if (raw.length === 7) return timeFormat("%B %Y")(timeParse("%Y-%m")(raw));
	return fmtLong(parse(raw));
}

/**
 * Finds the prediction a highlight points at. Accepts either
 *   YYYY-MM-DD | Panelist | label     or     YYYY-MM-DD | label
 * The panelist is optional and only needed when two predictions from the same episode came true.
 * The date can be off by up to 3 days (e.g. the Friday before a Saturday air date).
 * Names match loosely: case doesn't matter, and a last name alone is enough.
 */
export function findHighlight(str, list) {
	const parts = String(str)
		.split("|")
		.map((t) => t.trim());
	const [date, ...more] = parts;
	const t = parse(date);
	if (!t) {
		console.warn(`Highlight skipped, date not understood: "${str}"`);
		return null;
	}
	const near = list
		.map((m) => ({ m, off: Math.abs(Math.round((parse(m.a) - t) / 864e5)) }))
		.filter((x) => x.off <= 3)
		.sort((a, b) => a.off - b.off);
	const norm = (x) =>
		x
			.normalize("NFD")
			.replace(/[\u0300-\u036f]/g, "")
			.toLowerCase();
	let who = more.length >= 2 ? more[0] : "";
	let label = more.length >= 2 ? more.slice(1).join(" | ") : more.join(" | ");
	let hit = null;
	if (who) {
		const w = norm(who);
		hit =
			near.find((x) => norm(x.m.who) === w) ||
			near.find((x) => norm(x.m.who).includes(w));
		// "date | label | more label" without a name: treat the middle part as label text
		if (!hit) {
			label = more.join(" | ");
			who = "";
		}
	}
	if (!hit) hit = near[0];
	if (!hit) {
		console.warn(
			`Highlight skipped, no prediction that came true aired within 3 days of ${date}: "${str}"`
		);
		return null;
	}
	if (!who && near.filter((x) => x.off === hit.off).length > 1)
		console.warn(
			`Highlight "${str}": more than one prediction from that episode; showing ${hit.m.who}'s. Add the panelist's name to pick another.`
		);
	return { d: hit.m, label };
}
