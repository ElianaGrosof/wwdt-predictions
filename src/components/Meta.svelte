<script>
	// Page title, description and link-preview tags. Title and description come from the story doc.
	// The site address defaults to the Netlify URL; set VITE_SITE_URL to build for another address.
	import { md } from "$utils/story.js";

	const SITE_URL = (
		import.meta.env.VITE_SITE_URL || "https://wwdt-predictions.netlify.app"
	).replace(/\/+$/, "");

	let {
		title = "",
		description = "",
		author = "",
		keywords = "",
		preloadFont = []
	} = $props();

	// The doc's fields may hold formatting ({br}, **bold**); link previews need plain text.
	const plain = (s = "") =>
		md(s)
			.replace(/<br>/g, " ")
			.replace(/<[^>]+>/g, "")
			.replace(/&amp;/g, "&")
			.replace(/&quot;/g, '"')
			.replace(/&#39;/g, "'")
			.replace(/&lt;/g, "<")
			.replace(/&gt;/g, ">")
			.replace(/\s+/g, " ")
			.trim();
	const t = $derived(plain(title));
	const d = $derived(plain(description));
	const image = `${SITE_URL}/assets/social.jpg`;
	const alt =
		"The host, scorekeeper, and three panelists sharing a laugh around a table with microphones.";
</script>

<svelte:head>
	<title>{t}</title>
	<meta name="description" content={d} />
	{#if author}<meta name="author" content={author} />{/if}
	{#if keywords}<meta name="keywords" content={keywords} />{/if}

	<meta property="og:title" content={t} />
	<meta property="og:site_name" content={t} />
	<meta property="og:url" content="{SITE_URL}/" />
	<meta property="og:description" content={d} />
	<meta property="og:type" content="article" />
	<meta property="og:locale" content="en_US" />
	<meta property="og:image" content={image} />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content={alt} />

	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={t} />
	<meta name="twitter:description" content={d} />
	<meta name="twitter:image" content={image} />
	<meta name="twitter:image:alt" content={alt} />

	<link rel="canonical" href="{SITE_URL}/" />

	{#each preloadFont as href}
		<link rel="preload" {href} as="font" type="font/woff2" crossorigin />
	{/each}
</svelte:head>
