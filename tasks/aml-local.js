// Converts the local story file (src/data/copy.aml, ArchieML) into src/data/copy.json.
// Use this when you edit the story text locally instead of in the Google Doc.
import fs from "fs";
import archieml from "archieml";
import stripSkips from "./strip-skips.js";

const src = "src/data/copy.aml";
const out = "src/data/copy.json";
const parsed = archieml.load(stripSkips(fs.readFileSync(src, "utf8")));
fs.writeFileSync(out, JSON.stringify(parsed, null, 2));
console.log(`wrote ${out} from ${src}`);
