// Topic names and colors, shared by the topic charts and the "Want to explore more?" table.
// Names come from [.names] in the doc's topic chart block: from = workbook name, to = name on the page.
import { rollups } from "d3";
import { CATEGORY } from "$utils/story.js";

/** The [.names] list from whichever topic chart block the doc uses ({.topiclanes} or {.topics}). */
export function docTopicNames(copy) {
	const block = (copy?.body || []).find(
		(b) => b.type === "topiclanes" || b.type === "topics"
	);
	return block?.value?.names || [];
}

/** d -> its topic name on the page */
export function topicNamer(names = []) {
	const rename = Object.fromEntries(names.map((n) => [n.from, n.to]));
	return (d) => rename[d.cat] || d.cat;
}

/** Topics sorted by how many predictions they hold (most first), each with its palette color. */
export function topicColors(list, topicOf) {
	const cats = rollups(list, (v) => v.length, topicOf)
		.sort((a, b) => b[1] - a[1])
		.map(([cat, n], i) => ({ cat, n, color: CATEGORY[i % CATEGORY.length] }));
	return {
		cats,
		colorOf: Object.fromEntries(cats.map((c) => [c.cat, c.color]))
	};
}
