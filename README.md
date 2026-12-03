# From Joke to Headline

How often do the joke predictions at the end of NPR's *Wait Wait… Don't Tell Me!* come true, and how long do they take? A scrollytelling data story by Eliana Grosof.

**Live:** https://wwdt-predictions.netlify.app

Built with SvelteKit, Svelte 5 and d3, starting from The Pudding's open-source Svelte starter. The story text comes from a Google Doc written in ArchieML. The audio clips are hosted on a separate site, so they can be removed without affecting the story.

```bash
npm install      # once
npm run dev      # live preview at http://localhost:5173
npm run gdoc     # pull the latest text from the Google Doc (needs GOOGLE_DOC_ID in .env)
npm run build    # static site in build/
```

Editing, data and publishing: [EDITING.md](EDITING.md).

*Wait Wait… Don't Tell Me!* is produced by NPR. This is an independent fan project. It isn't affiliated with or endorsed by NPR.
