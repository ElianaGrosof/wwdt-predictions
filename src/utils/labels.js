// Shared chart labels. Values come from the {labels} block in the story doc;
// these defaults are used only if a label is missing from the doc.
import { getContext } from "svelte";

const DEFAULTS = {
	exact: "Exact or close",
	partial: "Partially correct",
	none: "No match",
	took: "Took",
	came_true: "Came true:",
	later: "later",
	average: "Average:",
	days: "days"
};

/** Call at the top of a component's <script>. */
export function getLabels() {
	const copy = getContext("copy") || {};
	return { ...DEFAULTS, ...(copy.labels || {}) };
}
