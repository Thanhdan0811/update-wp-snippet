/**
 * Embla custom v1.0
 * Covers what flickity-responsive.min.js + flickity-custom.js do in the themes, on top of Embla Carousel v8.
 *
 * Requires window.EmblaCarousel. Plugins are used only when their UMD global is loaded on the page:
 * EmblaCarouselClassNames, EmblaCarouselWheelGestures, EmblaCarouselAutoplay, EmblaCarouselAutoScroll,
 * EmblaCarouselFade, EmblaCarouselAutoHeight.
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
 *
 * Inside the closest [data-embla-wrapper] (or the element):
 * - [data-prev-arrow] [data-next-arrow]             custom arrows, disabled at the ends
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

		// all slides fit: no drag, like flickity-responsive's responsiveNavigation
		let canSlide = true;
		const watchDrag = o.watchDrag ?? true;
		o.watchDrag = (api, event) => canSlide && (typeof watchDrag === 'function' ? watchDrag(api, event) : watchDrag);

		const hover = {stopOnMouseEnter: o.pauseOnHover, stopOnInteraction: false};
		const plugins = [
			plugin('EmblaCarouselClassNames', {snapped: 'is-selected'}),
			o.wheel && plugin('EmblaCarouselWheelGestures'),
			o.autoplay && plugin('EmblaCarouselAutoplay', {delay: o.autoplay, ...hover}),
			o.autoScroll && plugin('EmblaCarouselAutoScroll', {speed: o.autoScroll, ...hover}),
			o.fade && plugin('EmblaCarouselFade'),
			o.autoHeight && plugin('EmblaCarouselAutoHeight'),
		].filter(Boolean);

		// before init: AutoHeight measures the slides at init, they must not be stretched by then
		element.classList.toggle('is-fade', !!o.fade);
		element.classList.toggle('is-auto-height', !!o.autoHeight);

		const embla = EmblaCarousel(viewport, o, plugins);
		element.emblaApi = embla;
		element.classList.add('is-embla-ready');

		// a11y: Embla sets no roles; every slide stays focusable and watchFocus scrolls to a focused one
		element.setAttribute('role', 'region');
		element.setAttribute('aria-roledescription', 'carousel');
		if(!element.hasAttribute('aria-label')) element.setAttribute('aria-label', 'Carousel');
		embla.slideNodes().forEach((slide, i, all) => {
			slide.setAttribute('role', 'group');
			slide.setAttribute('aria-roledescription', 'slide');
			slide.setAttribute('aria-label', `${i + 1} of ${all.length}`);
		});
		viewport.addEventListener('keydown', event => {
			if(!canSlide || event.target.matches('input, textarea, select')) return;
			if(event.key === 'ArrowLeft') embla.scrollPrev();
			if(event.key === 'ArrowRight') embla.scrollNext();
		});

		// Lenis listens on window and would scroll the page under a horizontal swipe (same flag as flickity-custom)
		viewport.addEventListener('wheel', event => {
			if(canSlide && Math.abs(event.deltaX) > Math.abs(event.deltaY)) event.lenisStopPropagation = true;
		}, {passive: true});

		// arrows: generated ones + custom [data-prev-arrow]/[data-next-arrow]
		const ownArrows = o.prevNextButtons || Object.values(o.breakpoints || {}).some(bp => bp.prevNextButtons)
			? [createButton(true), createButton(false)] : [];
		element.append(...ownArrows);
		const prevs = [...query('[data-prev-arrow]', element), ...ownArrows.slice(0, 1)];
		const nexts = [...query('[data-next-arrow]', element), ...ownArrows.slice(1)];
		prevs.forEach(button => button.addEventListener('click', () => embla.scrollPrev()));
		nexts.forEach(button => button.addEventListener('click', () => embla.scrollNext()));

		// dots
		let dots = null;
		if(o.pageDots || Object.values(o.breakpoints || {}).some(bp => bp.pageDots)){
			dots = document.createElement('div');
			dots.className = 'embla-dots';
			element.append(dots);
			dots.addEventListener('click', event => {
				const index = [...dots.children].indexOf(event.target.closest('button'));
				if(index > -1) embla.scrollTo(index);
			});
		}

		const currents = query('[data-indicator-current]', element);
		const totals = query('[data-indicator-total]', element);
		const pad = n => o.indicatorZeroPad ? String(n).padStart(2, '0') : n;

		function update(){
			const active = embla.internalEngine().options; // options after breakpoints
			const snaps = embla.scrollSnapList().length;
			const selected = embla.selectedScrollSnap();
			canSlide = snaps > 1;
			element.classList.toggle('is-cannot-slide', !canSlide);

			prevs.forEach(button => button.disabled = !embla.canScrollPrev());
			nexts.forEach(button => button.disabled = !embla.canScrollNext());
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
					dot.toggleAttribute('aria-current', i === selected);
				});
			}

			currents.forEach(el => el.textContent = pad(selected + 1));
			totals.forEach(el => el.textContent = pad(snaps));
		}

		// one item per drag: a long drag stops at the next / previous slide, like an arrow click (not with dragFree)
		let dragStart = 0;
		embla.on('pointerDown', () => dragStart = embla.selectedScrollSnap());
		embla.on('pointerUp', () => {
			const active = embla.internalEngine().options;
			if(active.dragFree || active.dragOneSlide === false) return;
			const n = embla.scrollSnapList().length;
			let diff = embla.selectedScrollSnap() - dragStart;
			if(active.loop) diff = (diff % n + n + Math.floor(n / 2)) % n - Math.floor(n / 2); // shortest way round
			if(Math.abs(diff) > 1) embla.scrollTo((dragStart + Math.sign(diff) + n) % n);
		});

		embla.on('select', update).on('reInit', update).on('settle', update);
		update();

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

		embla.on('scroll', apply).on('reInit', apply);
		apply();
	}

	/**
	 * Background lazyload, port of bg-lazyload.js (SuccessSoftware)
	 */
	function bgLazyLoad(embla, adjacent){
		const attr = 'data-embla-bg-lazyload';
		const slides = embla.slideNodes();

		embla.on('slidesInView', () => embla.slidesInView().forEach(index => {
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
