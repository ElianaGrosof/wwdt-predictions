<script>
	// Builds the page from the story doc (src/data/copy.json).
	// Each block in the doc's [+body] list is either text (text:, bigtext:, subhead:) or a chart tag ({.squares} etc.).
	// To add a new kind of block: make a component and add it to `blocks` below.
	import { getContext, onMount } from "svelte";
	import { md } from "$utils/story.js";
	import audioButtons from "$actions/audioButtons.svelte.js";
	import Squares from "$components/Squares.svelte";
	import Definitions from "$components/Definitions.svelte";
	import Scatter from "$components/Scatter.svelte";
	import ZoomScatter from "$components/ZoomScatter.svelte";
	import Topics from "$components/Topics.svelte";
	import TopicLanes from "$components/TopicLanes.svelte";
	import Timeline from "$components/Timeline.svelte";
	import Arcs from "$components/Arcs.svelte";
	import Highlights from "$components/Highlights.svelte";
	import Quiz from "$components/Quiz.svelte";
	import OpenerQuiz from "$components/OpenerQuiz.svelte";
	import TimelineTable from "$components/TimelineTable.svelte";

	const copy = getContext("copy");
	const blocks = {
		squares: Squares,
		definitions: Definitions,
		scatter: Scatter,
		zoomscatter: ZoomScatter,
		topics: Topics,
		topiclanes: TopicLanes,
		timeline: Timeline,
		arcs: Arcs,
		highlights: Highlights,
		quiz: Quiz,
		opener: OpenerQuiz,
		timelinetable: TimelineTable
	};

	// The {.opener} quiz gates the story: everything after it stays blurred until both questions are answered.
	// Consecutive `bullet:` lines in the doc become one list.
	const body = (copy.body || []).reduce((out, b) => {
		const last = out[out.length - 1];
		if (b.type === "bullet") {
			if (last?.type === "bullets") last.value.push(b.value);
			else out.push({ type: "bullets", value: [b.value] });
		} else out.push(b);
		return out;
	}, []);

	const gateAt = body.findIndex((b) => b.type === "opener");
	const before = gateAt < 0 ? body : body.slice(0, gateAt + 1);
	const after = gateAt < 0 ? [] : body.slice(gateAt + 1);
	let open = $state(gateAt < 0);
	// Remember the unlock for this visit, so a reload or the Back button doesn't lock the story again.
	const KEY = "wwdt-story-unlocked";
	onMount(() => {
		try {
			if (sessionStorage.getItem(KEY)) unlock();
		} catch {}
	});
	function unlock() {
		try {
			sessionStorage.setItem(KEY, "1");
		} catch {}
		if (open) return;
		open = true;
		// charts measured themselves while hidden: let them re-measure
		requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
	}
</script>

<svelte:boundary onerror={(e) => console.error(e)}>
	<div
		class="story"
		use:audioButtons={{ unavailable: copy.labels?.audio_unavailable }}
	>
		{#if copy.note}<p class="proto-note">{@html md(copy.note)}</p>{/if}

		<header class="hero">
			<h1>{@html md(copy.title)}</h1>
			{#if copy.dek}<p class="dek">{@html md(copy.dek)}</p>{/if}
			{#if copy.byline}<p class="byline">{@html md(copy.byline)}</p>{/if}
			<img
				class="hero-illustration"
				src="assets/wwdt-flat-editorial.png"
				alt="The host, scorekeeper, and three panelists sharing a laugh around a table with microphones."
				width="2172"
				height="724"
				fetchpriority="high"
			/>
		</header>

		{#snippet block(type, value)}
			{@const Block = blocks[type]}
			{#if Block}
				<Block
					{...value}
					{...type === "opener" ? { ondone: unlock, opened: open } : {}}
				/>
			{:else if type === "text"}
				<p class="prose">{@html md(value)}</p>
			{:else if type === "bigtext"}
				<p class="prose bigtext">{@html md(value)}</p>
			{:else if type === "subhead"}
				<h2 class="prose subhead">{@html md(value)}</h2>
			{:else if type === "minorhead"}
				<h3 class="prose minorhead">{@html md(value)}</h3>
			{:else if type === "bullets"}
				<ul class="prose bullets">
					{#each value as item}<li>{@html md(item)}</li>{/each}
				</ul>
			{:else if type === "quote"}
				<blockquote class="prose">{@html md(value)}</blockquote>
			{:else if type === "html"}
				<div class="prose">{@html value}</div>
			{/if}
		{/snippet}

		{#each before as { type, value }, i (i)}
			{@render block(type, value)}
		{/each}

		{#if after.length}
			<div class="gated" class:locked={!open} inert={!open}>
				{#each after as { type, value }, i (i)}
					{@render block(type, value)}
				{/each}
			</div>
		{/if}

		{#if copy.footer}<footer class="story-footer">
				{@html md(copy.footer)}
			</footer>{/if}
	</div>
</svelte:boundary>
