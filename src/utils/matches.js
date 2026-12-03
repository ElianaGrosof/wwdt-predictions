// The predictions that came true at least in part (exact, close or partial): 256 with an outcome date.
// Built by tasks/build-data.py from the recheck workbook (see EDITING.md, section 6).
import raw from "$data/matches.json";
import { parse, days, ymd, estimatedTapingDate } from "$utils/story.js";


const withDates = raw.map((d) => {
	const A = parse(d.a),
		tapingDate = estimatedTapingDate(d.a),
		T = parse(tapingDate),
		B = parse(d.b);
	return {
		...d,
		A,
		T,
		B,
		days: days(tapingDate, d.b),
		dur: ymd(T, B),
		group: d.m === "p" ? "partial" : "exact" // "exact" = exact or close
	};
});

// Predictions that aired the same day and came true the same day would sit on one pixel
// (the two Mooch firings, the Libby verdict, the John Kelly exit). `dodge` spreads each such
// set sideways around the shared spot: multiply it by the dot's diameter in the charts.
const stacks = {};
withDates.forEach((d) => (stacks[`${d.a}|${d.days}`] ??= []).push(d));
export const matches = withDates.map((d) => {
	const set = stacks[`${d.a}|${d.days}`];
	return { ...d, dodge: set.indexOf(d) - (set.length - 1) / 2 };
});
