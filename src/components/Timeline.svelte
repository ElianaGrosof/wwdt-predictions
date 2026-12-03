<script>
	// Scroll-linked timeline for one prediction: as you scroll, the line grows from the
	// estimated taping date to the date it came true, with a running date and day count.
	// `after` fades in once the line reaches the end.
	import { scaleTime, timeFormat } from "d3";
	import { md, parse, days, estimatedTapingDate, COLORS } from "$utils/story.js";
	import { getLabels } from "$utils/labels.js";
	const L = getLabels();

	let {
		start,
		end,
		start_label = "",
		end_label = "",
		before = "",
		quote = "",
		after = "",
		hint = ""
	} = $props();

	const fD = timeFormat("%b %-d, %Y");
	let tapingDate = $derived(estimatedTapingDate(start)),
		A = $derived(parse(tapingDate)),
		B = $derived(parse(end)),
		total = $derived(days(tapingDate, end));

	let section;
	let progress = $state(0);
	let w = $state(0);

	$effect(() => {
		const onScroll = () => {
			const r = section.getBoundingClientRect();
			const vh = window.innerHeight;
			// 0 when the section's top reaches 35% of the screen, 1 when its bottom does
			progress = Math.max(0, Math.min(1, (vh * 0.35 - r.top) / (r.height - vh * 0.65)));
		};
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		window.addEventListener("resize", onScroll);
		return () => {
			window.removeEventListener("scroll", onScroll);
			window.removeEventListener("resize", onScroll);
		};
	});

	// the line moves between 12% and 78% of the section's scroll
	let t = $derived(Math.max(0, Math.min(1, (progress - 0.12) / 0.66)));
	let done = $derived(t >= 1);
	let now = $derived(new Date(+A + t * (B - A)));
	const y = 70;
	let m = $derived(Math.min(70, w * 0.12));
	let x = $derived(scaleTime().domain([A, B]).range([m, w - m]));
	let years = $derived(x.ticks().filter((d) => d.getMonth() === 0 && d.getDate() === 1 && d > A && d < B));
</script>

<section class="tl-section" bind:this={section}>
	<div class="tl-sticky">
		<p class="tl-text">
			{@html md(before)}
			{#if quote}<span class="quote">{@html md(quote)}</span>{/if}
			<span class="later" class:on={done}>{@html md(after)}</span>
		</p>
		<div class="tl-fig" bind:clientWidth={w}>
			{#if w}
				<svg role="img" aria-label="Timeline from {fD(A)} to {fD(B)}">
					<line x1={x(A)} x2={x(B)} y1={y} y2={y} stroke={COLORS.line} stroke-opacity="0.35" stroke-width="2" stroke-dasharray="2 5" />
					{#each years as yr}
						<line x1={x(yr)} x2={x(yr)} y1={y - 6} y2={y + 6} stroke={COLORS.line} />
						<text x={x(yr)} y={y + 24} text-anchor="middle" font-weight="600">{yr.getFullYear()}</text>
					{/each}
					<line x1={x(A)} x2={x(now)} y1={y} y2={y} stroke={COLORS.line} stroke-width="4" stroke-linecap="round" />
					<circle cx={x(A)} cy={y} r="8" fill={COLORS.line} />
					<text x={x(A)} y={y - 22} text-anchor="middle" font-weight="700">{fD(A)}</text>
					<text x={x(A)} y={y + 44} text-anchor="middle" font-weight="600">{start_label}</text>
					<g opacity={done ? 1 : 0}>
						<circle cx={x(B)} cy={y} r="11" fill={COLORS.exact} />
						<text x={x(B)} y={y - 22} text-anchor="middle" font-weight="700">{fD(B)}</text>
						<text x={x(B)} y={y + 44} text-anchor="middle" font-weight="600">{end_label}</text>
					</g>
					<g transform="translate({x(now)},0)" opacity={t > 0.04 && t < 1 ? 1 : 0}>
						<text y={y - 40} text-anchor="middle" font-weight="800" font-size="16">{Math.round(t * total).toLocaleString("en-US")} {L.days}</text>
						<text y={y - 22} text-anchor="middle" font-weight="700">{fD(now)}</text>
					</g>
				</svg>
			{/if}
		</div>
		{#if hint}<p class="hint" style:opacity={done ? 0 : 1}>{hint}</p>{/if}
	</div>
</section>

<style>
	.tl-section {
		height: 240vh;
		position: relative;
	}
	.tl-sticky {
		position: sticky;
		top: 14vh;
		max-width: 900px;
		margin: 0 auto;
		padding: 0 20px;
	}
	.tl-text {
		font: 400 clamp(19px, 2vw, 23px) / 1.55 var(--serif);
		max-width: 660px;
		margin: 0 auto 28px;
	}
	.quote {
		display: block;
		font-style: italic;
		border-left: 3px solid var(--line);
		padding-left: 14px;
		margin: 14px 0;
	}
	.later {
		opacity: 0;
		transition: opacity 0.6s;
	}
	.later.on {
		opacity: 1;
	}
	.tl-fig {
		height: 150px;
		position: relative;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	text {
		font-family: var(--sans);
		font-size: 14px;
		fill: var(--ink);
	}
	.hint {
		font: 500 14px var(--sans);
		text-align: center;
		margin-top: 10px;
	}
	@media (max-width: 760px) {
		.tl-sticky {
			top: 8vh;
		}
	}
</style>
