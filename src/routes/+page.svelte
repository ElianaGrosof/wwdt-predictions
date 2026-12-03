<script>
	import { setContext } from "svelte";
	import { browser } from "$app/environment";
	import Meta from "$components/Meta.svelte";
	import Index from "$components/Index.svelte";
	import copy from "$data/copy.json";
	import "$utils/version.js";

	let { data } = $props();

	const preloadFont = [];

	const { title, description, keywords } = copy;
	const author = copy.byline || copy.Byline || "";
	setContext("copy", copy);
	setContext("data", data);
</script>

<Meta {title} {description} {author} {preloadFont} {keywords} />
<Index />
