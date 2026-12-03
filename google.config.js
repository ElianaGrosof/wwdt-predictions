// The story text lives in a Google Doc written in ArchieML.
// 1. Share the doc: Share -> General access -> "Anyone with the link" (Viewer), at least while you pull.
// 2. Put its ID in .env as GOOGLE_DOC_ID=... (copy .env.example). The ID stays out of git.
// 3. Run `npm run gdoc` to pull the latest text into src/data/copy.json.
export default [
	{
		id: process.env.GOOGLE_DOC_ID || "",
		filepath: "src/data/copy.json"
	}
];
