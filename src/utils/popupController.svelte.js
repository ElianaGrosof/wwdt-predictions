// Shared preview and details behaviour for chart marks and timeline rows.
//   const pc = createPopup();
//   <circle use:popupMark={{ pc, d, color }} ... />
//   <PredictionPopup {pc} ... />   and   {#if pc.detail} <DetailBox ... /> {/if}
// Hover shows the popup (it stays open briefly so the pointer can reach "More details");
// activating a mark opens the details box and dismisses the popup.

export function createPopup({ pageFlow = false } = {}) {
	// raw state: keep the original data objects (not proxies), so marks can compare with ===
	let tip = $state.raw(null); // { d, el, color }
	let detail = $state.raw(null); // { d, el, color, focus, returnY }
	let timer;
	function hide() {
		clearTimeout(timer);
		tip = null;
	}
	return {
		get tip() {
			return tip;
		},
		get detail() {
			return detail;
		},
		show(el, d, color) {
			if (detail?.el === el) return;
			clearTimeout(timer);
			tip = { el, d, color };
		},
		keep() {
			clearTimeout(timer);
		},
		hideSoon() {
			clearTimeout(timer);
			timer = setTimeout(hide, 220);
		},
		hide,
		/** focus: true for keyboard activation or the "More details" button */
		openDetail(el, d, color, focus = false) {
			hide();
			detail = { el, d, color, focus, returnY: pageFlow ? window.scrollY : undefined };
		},
		closeDetail(returnFocus = true) {
			const previous = detail;
			detail = null;
			if (!returnFocus || !previous) return;
			if (previous.returnY !== undefined) window.scrollTo({ top: previous.returnY, behavior: "instant" });
			previous.el.focus({ preventScroll: true });
		}
	};
}

/** Svelte action for one mark. Param: { pc, d, color } */
export function popupMark(el, param) {
	let p = param;
	const mouse = (e) => e.pointerType === "mouse";
	const showPreview = () => p.pc.show(el, p.d, p.color);
	const onEnter = (e) => {
		if (mouse(e)) showPreview();
	};
	const onLeave = (e) => {
		if (mouse(e) && p.pc.tip?.el === el) p.pc.hideSoon();
	};
	const onBlur = (e) => {
		const intoPopup = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(".pp-pop");
		if (p.pc.tip?.el === el && !intoPopup) p.pc.hide();
	};
	const onClick = () => p.pc.openDetail(el, p.d, p.color);
	const onKey = (e) => {
		if (e.key === "Enter" || e.key === " ") {
			e.preventDefault();
			p.pc.openDetail(el, p.d, p.color, true);
		}
	};
	el.addEventListener("pointerenter", onEnter);
	el.addEventListener("pointerleave", onLeave);
	el.addEventListener("focus", showPreview);
	el.addEventListener("blur", onBlur);
	el.addEventListener("click", onClick);
	el.addEventListener("keydown", onKey);
	return {
		update(next) {
			p = next;
		},
		destroy() {
			el.removeEventListener("pointerenter", onEnter);
			el.removeEventListener("pointerleave", onLeave);
			el.removeEventListener("focus", showPreview);
			el.removeEventListener("blur", onBlur);
			el.removeEventListener("click", onClick);
			el.removeEventListener("keydown", onKey);
		}
	};
}
