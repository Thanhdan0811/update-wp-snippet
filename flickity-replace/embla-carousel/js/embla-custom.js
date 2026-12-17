/**
 * Embla custom v1.2
 * Covers what flickity-responsive.min.js + flickity-custom.js do in the themes, on top of Embla Carousel v9 (9.0.0-rc04).
 * v8 is not supported: v9 renamed the API (goToNext, selectedSnap, snapList...) and the events (pointerdown, reinit...).
 *
 * Requires window.EmblaCarousel. Plugins are used only when their UMD global is loaded on the page:
 * EmblaCarouselClassNames, EmblaCarouselWheelGestures, EmblaCarouselAutoplay, EmblaCarouselAutoScroll,
 * EmblaCarouselFade, EmblaCarouselAutoHeight, EmblaCarouselAccessibility.
 *
 * Load order: plugins may come before or after this file, init waits for DOMContentLoaded.
 *
 * Markup: <div data-embla='{"align":"start"}'>slides</div>
 * Flat slides are wrapped in .embla__viewport > .embla__container, like Flickity adds its viewport/slider.
 * Write that markup in PHP to skip the DOM move.
 *
 * Options: every Embla option, breakpoints included, plus the ones below (they work inside breakpoints too
 * when marked *):
 * - prevNextButtons*  true|false  arrows inside the element (default false)
 * - pageDots*         true|false  dots after the viewport (default false)
 * - autoplay          ms|false    Autoplay plugin
 * - autoScroll        px|false    AutoScroll plugin (ticker)
 * - pauseOnHover      true|false  stop autoplay/autoScroll while hovered (default true)
 * - fade, autoHeight  true|false  Fade / AutoHeight plugins
 * - wheel             true|false  touchpad swipe and shift + wheel drag (default true)
 * - parallax          true|false  scale + translate [data-parallax-slider-item] > * by slide offset
 * - bgLazyLoad        true|n      set background of [data-embla-bg-lazyload] in slides in view (± n slides)
 * - indicatorZeroPad  true|false  01 / 06 counters
 * - dragOneSlide*     true|false  a drag moves one slide at most, like the arrows (default true; ignored with dragFree)
 * - accessibility     true|{...}  Accessibility plugin instead of the built-in roles/labels (default false):
 *                                 aria-hidden + tabindex -1 outside the selected snap, aria-disabled arrows, dot labels,
 *                                 live region (on unless autoplay/autoScroll). An object is passed as plugin options.
 *
 * Inside the closest [data-embla-wrapper] (or the element):
 * - [data-prev-arrow] [data-next-arrow]             custom arrows, disabled at the ends (aria-disabled with the plugin)
 * - [data-indicator-current] [data-indicator-total] counters
 *
 * Classes on the element: is-embla-ready, is-cannot-slide (every slide fits: nav hidden, drag off),
 * is-fade, is-auto-height. Slides get is-selected (snapped) and is-in-view.
 * API: EmblaResponsive(element, options) returns the Embla instance, also stored as element.emblaApi.
 */
(function(window){
	'use strict';

	const EmblaCarousel = window.EmblaCarousel;
	if(!EmblaCarousel) return;

	const plugin = (name, options) => typeof window[name] === 'function' ? window[name](options) : null;

	const query = (selector, element) => [...(element.closest('[data-embla-wrapper]') || element).querySelectorAll(selector)];

	function createButton(isPrev){
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'embla-button embla-prev-next-button ' + (isPrev ? 'previous' : 'next');
		button.setAttribute('aria-label', isPrev ? 'Previous' : 'Next');
		button.innerHTML = `<i class="icon-arrow-${isPrev ? 'left' : 'right'}" aria-hidden="true"></i>`;
		return button;
	}

	function EmblaResponsive(element, options = {}){
		const o = {prevNextButtons: false, pageDots: false, pauseOnHover: true, wheel: true, ...options};

		// flat markup: wrap the slides the way Flickity adds .flickity-viewport > .flickity-slider
		let viewport = element.querySelector(':scope > .embla__viewport');
		if(!viewport){
			viewport = document.createElement('div');
			viewport.className = 'embla__viewport';
			const container = document.createElement('div');
			container.className = 'embla__container';
			container.append(...element.children);
			viewport.append(container);
			element.append(viewport);
		}

		// arrows: generated ones + custom [data-prev-arrow]/[data-next-arrow]
		const ownArrows = o.prevNextButtons || Object.values(o.breakpoints || {}).some(bp => bp.prevNextButtons)
			? [createButton(true), createButton(false)] : [];
		element.append(...ownArrows);
		const prevs = [...query('[data-prev-arrow]', element), ...ownArrows.slice(0, 1)];
		const nexts = [...query('[data-next-arrow]', element), ...ownArrows.slice(1)];
		prevs.forEach(button => button.addEventListener('click', () => embla.goToPrev()));
		nexts.forEach(button => button.addEventListener('click', () => embla.goToNext()));

		// dots
		let dots = null;
		if(o.pageDots || Object.values(o.breakpoints || {}).some(bp => bp.pageDots)){
			dots = document.createElement('div');
			dots.className = 'embla-dots';
			element.append(dots);
			dots.addEventListener('click', event => {
				const index = [...dots.children].indexOf(event.target.closest('button'));
				if(index > -1) embla.goTo(index);
			});
		}

		// all slides fit: no drag, like flickity-responsive's responsiveNavigation (a 'pointerdown' listener returning false cancels the drag)
		let canSlide = true;

		// v9 plugins don't start on their own and their default interaction stops them for good: we drive play/stop
		const custom = {defaultInteraction: false};
		const plugins = [
			plugin('EmblaCarouselClassNames', {snapped: 'is-selected'}),
			o.wheel && plugin('EmblaCarouselWheelGestures'),
			o.autoplay && plugin('EmblaCarouselAutoplay', {delay: o.autoplay, ...custom}),
			o.autoScroll && plugin('EmblaCarouselAutoScroll', {speed: o.autoScroll, ...custom}),
			o.fade && plugin('EmblaCarouselFade'),
			o.autoHeight && plugin('EmblaCarouselAutoHeight'),
			o.accessibility && plugin('EmblaCarouselAccessibility', {
				carouselAriaLabel: element.getAttribute('aria-label') || 'Carousel',
				previousButtonAriaLabel: prevs[0]?.getAttribute('aria-label') || 'Previous', // keep the translated PHP labels
				nextButtonAriaLabel: nexts[0]?.getAttribute('aria-label') || 'Next',
				announceChanges: !o.autoplay && !o.autoScroll, // a carousel that turns by itself must not talk every few seconds
				...(typeof o.accessibility === 'object' ? o.accessibility : {}),
			}),
		].filter(Boolean);

		// before init: AutoHeight measures the slides at init, they must not be stretched by then
		element.classList.toggle('is-fade', !!o.fade);
		element.classList.toggle('is-auto-height', !!o.autoHeight);

		const embla = EmblaCarousel(viewport, o, plugins);
		element.emblaApi = embla;
		element.classList.add('is-embla-ready');

		// a11y built in (no accessibility option or plugin not loaded): roles + labels only, every slide stays
		// focusable and the focus option scrolls to a focused one. With the plugin: see wireA11y() below.
		if(!embla.plugins().accessibility){
			element.setAttribute('role', 'region');
			element.setAttribute('aria-roledescription', 'carousel');
			if(!element.hasAttribute('aria-label')) element.setAttribute('aria-label', 'Carousel');
			embla.slideNodes().forEach((slide, i, all) => {
				slide.setAttribute('role', 'group');
				slide.setAttribute('aria-roledescription', 'slide');
				slide.setAttribute('aria-label', `${i + 1} of ${all.length}`);
			});
		}
		// arrow keys in both cases: the plugin has no keyboard support
		viewport.addEventListener('keydown', event => {
			if(!canSlide || event.target.matches('input, textarea, select')) return;
			if(event.key === 'ArrowLeft') embla.goToPrev();
			if(event.key === 'ArrowRight') embla.goToNext();
		});

		// Lenis listens on window and would scroll the page under a horizontal swipe (same flag as flickity-custom)
		viewport.addEventListener('wheel', event => {
			if(canSlide && Math.abs(event.deltaX) > Math.abs(event.deltaY)) event.lenisStopPropagation = true;
		}, {passive: true});

		const currents = query('[data-indicator-current]', element);
		const totals = query('[data-indicator-total]', element);
		const pad = n => o.indicatorZeroPad ? String(n).padStart(2, '0') : n;

		// with the plugin: aria-disabled, the button keeps the keyboard focus at the end (disabled drops it to <body>)
		const disable = embla.plugins().accessibility
			? (button, off) => off ? button.setAttribute('aria-disabled', 'true') : button.removeAttribute('aria-disabled')
			: (button, off) => button.disabled = off;

		function update(){
			const active = embla.internalEngine().options; // options after breakpoints
			const snaps = embla.snapList().length;
			const selected = embla.selectedSnap();
			canSlide = snaps > 1;
			element.classList.toggle('is-cannot-slide', !canSlide);

			prevs.forEach(button => disable(button, !embla.canGoToPrev()));
			nexts.forEach(button => disable(button, !embla.canGoToNext()));
			[...prevs, ...nexts].forEach(button => button.style.display = canSlide ? '' : 'none');
			ownArrows.forEach(button => active.prevNextButtons || (button.style.display = 'none'));

			if(dots){
				dots.style.display = canSlide && active.pageDots ? '' : 'none';
				if(dots.children.length !== snaps){
					dots.innerHTML = Array.from({length: snaps}, (_, i) =>
						`<button type="button" class="embla-dot" aria-label="Go to slide ${i + 1}"></button>`).join('');
				}
				[...dots.children].forEach((dot, i) => {
					dot.classList.toggle('is-selected', i === selected);
					i === selected ? dot.setAttribute('aria-current', 'true') : dot.removeAttribute('aria-current'); // "" would read as false
				});
			}

			currents.forEach(el => el.textContent = pad(selected + 1));
			totals.forEach(el => el.textContent = pad(snaps));
		}

		// one item per drag: a long drag stops at the next / previous slide, like an arrow click (not with dragFree)
		let dragStart = 0;
		embla.on('pointerdown', () => {
			dragStart = embla.selectedSnap();
			return canSlide;
		});
		embla.on('pointerup', () => {
			const active = embla.internalEngine().options;
			if(active.dragFree || active.dragOneSlide === false) return;
			const n = embla.snapList().length;
			let diff = embla.selectedSnap() - dragStart;
			if(active.loop) diff = (diff % n + n + Math.floor(n / 2)) % n - Math.floor(n / 2); // shortest way round
			if(Math.abs(diff) > 1) embla.goTo((dragStart + Math.sign(diff) + n) % n);
		});

		embla.on('select', update).on('reinit', update).on('settle', update);
		update();

		// Accessibility plugin: it sets the roles itself (on the viewport, Embla's root) but only knows the arrows, dots and
		// live region we hand it; a breakpoint reInit re-creates it, so hand them again. Only the first prev/next arrow is used.
		if(embla.plugins().accessibility){
			const live = document.createElement('div');
			live.className = 'embla-live';
			element.append(live);
			const wireA11y = () => {
				const a11y = embla.plugins().accessibility;
				a11y.setupPrevAndNextButtons(prevs[0], nexts[0]);
				if(dots) a11y.setupDotButtons(dots); // the plugin watches the dots and re-labels them when update() rebuilds them
				a11y.setupLiveRegion(live);
			};
			embla.on('reinit', wireA11y);
			wireA11y();
		}

		// autoplay / autoScroll: start, restart after a breakpoint reInit, pause on hover / drag / focus, then go on
		const auto = o.autoplay ? 'autoplay' : o.autoScroll ? 'autoScroll' : '';
		if(auto){
			// the plugin skips its setup with one snap, play() would then throw
			const play = () => embla.plugins()[auto] && embla.snapList().length > 1 && embla.plugins()[auto].play();
			embla.on(auto.toLowerCase() + ':interaction', (api, {detail}) => {
				const pause = detail.isPointerDown || detail.interaction === 'slidefocus' || (o.pauseOnHover && detail.isMouseOver);
				pause ? embla.plugins()[auto].stop() : play();
			});
			embla.on('reinit', play);
			play();
		}

		if(o.parallax) parallax(element, embla);
		if(o.bgLazyLoad) bgLazyLoad(embla, o.bgLazyLoad === true ? 0 : +o.bgLazyLoad);

		return embla;
	}

	/**
	 * Parallax media, port of "Parallax Media slider v0.0.1" in flickity-custom.js
	 * Scale comes from the --slider-scale CSS variable on the element
	 */
	function parallax(element, embla){
		const scale = parseFloat(getComputedStyle(element).getPropertyValue('--slider-scale')) || 1.2;
		const maxTx = (scale - 1) / (2 * scale) * 100;
		const media = embla.slideNodes().map(slide => slide.querySelector('[data-parallax-slider-item] > *'));

		const apply = () => {
			const vp = embla.rootNode().getBoundingClientRect();
			const rects = embla.slideNodes().map(slide => slide.getBoundingClientRect()); // read all, then write
			rects.forEach((rect, i) => {
				if(!media[i]) return;
				const offset = (rect.left - vp.left + rect.width / 2 - vp.width / 2) / vp.width;
				const tx = Math.max(-maxTx, Math.min(maxTx, offset * maxTx * 2));
				media[i].style.transform = `scale(${scale}) translateX(${tx}%)`;
			});
		};

		embla.on('scroll', apply).on('reinit', apply);
		apply();
	}

	/**
	 * Background lazyload, port of bg-lazyload.js (SuccessSoftware)
	 */
	function bgLazyLoad(embla, adjacent){
		const attr = 'data-embla-bg-lazyload';
		const slides = embla.slideNodes();

		embla.on('slidesinview', () => embla.slidesInView().forEach(index => {
			for(let i = index - adjacent; i <= index + adjacent; i++){
				const slide = slides[(i + slides.length) % slides.length];
				[slide, ...slide.querySelectorAll(`[${attr}]`)].forEach(el => {
					const url = el.getAttribute(attr);
					if(!url) return;
					el.removeAttribute(attr);
					el.style.backgroundImage = `url("${url}")`;
					el.classList.add('embla-bg-lazyloaded');
				});
			}
		}));
	}

	window.EmblaResponsive = EmblaResponsive;

	// auto init, like [data-flickity-responsive]
	// on DOMContentLoaded: footer plugins enqueued after this file are loaded by then, so enqueue order doesn't matter
	const init = () => document.querySelectorAll('[data-embla]').forEach(element => {
		if(element.emblaApi) return;
		EmblaResponsive(element, JSON.parse(element.getAttribute('data-embla') || '{}'));
	});
	document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})(window);
