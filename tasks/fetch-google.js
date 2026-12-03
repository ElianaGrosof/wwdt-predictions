import fs from "fs";
import archieml from "archieml";
import stripSkips from "./strip-skips.js";
import docs from "../google.config.js";

const CWD = process.cwd();

const fetchGoogle = async ({ id, gid }) => {
	console.log(`fetching...${id}`);

	const base = "https://docs.google.com";
	const post = gid
		? `spreadsheets/u/1/d/${id}/export?format=csv&id=${id}&gid=${gid}`
		: `document/d/${id}/export?format=txt`;
	const url = `${base}/${post}`;

	try {
		const response = await fetch(url);
		const text = await response.text();

		if (gid) return text;

		const parsed = archieml.load(stripSkips(text));
		const str = JSON.stringify(parsed, null, 2);
		return str;
	} catch (err) {
		throw new Error(err);
	}
};

(async () => {
	for (let d of docs) {
		if (!d.id || d.id.startsWith("PASTE")) {
			console.log("No Google Doc ID yet: put GOOGLE_DOC_ID=... in .env (see .env.example and EDITING.md).");
			continue;
		}
		try {
			const str = await fetchGoogle(d);
			const file = `${CWD}/${d.filepath}`;
			// Safety check: if the doc isn't shared publicly, Google sends a sign-in page instead of the text.
			// Don't overwrite the story with an empty file in that case.
			if (!d.gid && !JSON.parse(str).body) {
				console.log("Couldn't read the story doc (no [+body] found). Is it shared as 'Anyone with the link'? Kept the old copy.json.");
				continue;
			}
			fs.writeFileSync(file, str);
			console.log(`updated ${d.filepath}`);
		} catch (err) {
			console.log(err);
		}
	}
})();
