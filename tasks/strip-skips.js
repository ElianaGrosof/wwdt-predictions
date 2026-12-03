// Removes :skip ... :endskip sections before ArchieML parses the text.
// archieml 0.5.0 has a bug: inside [+body], skipped lines still become paragraphs.
// An unclosed :skip hides everything after it, like ArchieML intends.
export default function stripSkips(text) {
	return text
		.replace(/^[ \t]*:[ \t]*skip[^\n]*\n[\s\S]*?^[ \t]*:[ \t]*endskip[^\n]*$/gim, "")
		.replace(/^[ \t]*:[ \t]*skip[^\n]*(\n[\s\S]*)?$/im, "");
}
