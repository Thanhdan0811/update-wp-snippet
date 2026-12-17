/**
 * Swiper custom v1.0
 * Covers what flickity-responsive.min.js + flickity-custom.js do in the themes, on top of Swiper v14.
 *
 * Requires window.Swiper with the modules registered: swiper-bundle.min.js (UMD, every module),
 * or js/swiper-esm.js (ES modules, only the used ones). Read at init, so either can load after this file.
 *
 * Markup: <div data-swiper='{"spaceBetween":0}'>slides</div>
 * Flat slides are wrapped in .swiper > .swiper-wrapper and get .swiper-slide, like Flickity adds its viewport/slider.
 * Write that markup in PHP (vii_swiper_open()) to skip the DOM move.
 *
 * Defaults differ from Swiper's: slidesPerView 'auto' (slide widths come from CSS, like Flickity cells),
 * a11y on, mousewheel on the horizontal axis (touchpad), watchSlidesProgress.
 *
 * Options: every Swiper option, breakpoints included (min-width, mobile first), plus:
 * - prevNextButtons*  true|false  arrows inside the element (default false)
 * - pageDots*         true|false  dots after the slider (default false)
 * - autoplay          ms|false|{} Autoplay module ({delay})
 * - pauseOnHover      true|false  pause autoplay while hovered (default true)
 * - fade              true|false  effect 'fade' with cross-fade
 * - wheel             true|false  touchpad swipe / shift + wheel (default true)
 * - parallax          true|false  scale + translate [data-parallax-slider-item] > * by slide offset
 * - bgLazyLoad        true|n      set background of [data-swiper-bg-lazyload] in slides in view (± n slides)
 * - indicatorZeroPad  true|false  01 / 06 counters
 * - dragOneSlide*     true|false  a drag moves one slide at most, like the arrows (default true; ignored with freeMode)
 * * also inside breakpoints: {"768": {"prevNextButtons": true}}
 *
 * Inside the closest [data-swiper-wrapper] (or the element):
 * - [data-prev-arrow] [data-next-arrow]             custom arrows, disabled at the ends (Navigation module)
 * - [data-indicator-current] [data-indicator-total] counters
 *
 * Classes on the element: is-swiper-ready, is-cannot-slide (every slide fits: nav hidden, drag off), is-fade.
 * Slides keep Swiper's classes: swiper-slide-active, swiper-slide-visible.
 * API: SwiperResponsive(element, options) returns the Swiper instance, also stored as element.swiper.
 */
(function(window){
	'use strict';

	const query = (selector, element) => [...(element.closest('[data-swiper-wrapper]') || element).querySelectorAll(selector)];

	function createButton(isPrev){
		const button = document.createElement('button');
		button.type = 'button';
		// not .swiper-button-prev/next: Swiper would inject its own SVG icon (navigation.addIcons)
		button.className = 'swiper-button swiper-prev-next-button ' + (isPrev ? 'previous' : 'next');
		button.innerHTML = `<i class="icon-arrow-${isPrev ? 'left' : 'right'}" aria-hidden="true"></i>`;
		return button;
	}

	// prevNextButtons / pageDots → Swiper's navigation.enabled / pagination.enabled, also inside breakpoints
	function toModules(target, source){
		if('prevNextButtons' in source) target.navigation = {...target.navigation, enabled: !!source.prevNextButtons};
		if('pageDots' in source) target.pagination = {...target.pagination, enabled: !!source.pageDots};
		return target;
	}

	function SwiperResponsive(element, options = {}){
		const {prevNextButtons = false, pageDots = false, autoplay, pauseOnHover = true, fade, wheel = true,
			parallax: hasParallax, bgLazyLoad: lazy, indicatorZeroPad, breakpoints = {}, ...rest} = options;
		const bps = Object.values(breakpoints);

		// flat markup: wrap the slides the way Flickity adds .flickity-viewport > .flickity-slider
		let container = element.querySelector(':scope > .swiper');
		if(!container){
			container = document.createElement('div');
			container.className = 'swiper';
			const wrapper = document.createElement('div');
			wrapper.className = 'swiper-wrapper';
			wrapper.append(...element.children);
			container.append(wrapper);
			element.append(container);
		}
		// slide templates (partials) don't need to know about Swiper
		[...container.querySelector('.swiper-wrapper').children].forEach(slide => slide.classList.add('swiper-slide'));
		if(!element.hasAttribute('aria-label')) container.setAttribute('aria-label', 'Carousel');

		// arrows: generated ones + custom [data-prev-arrow]/[data-next-arrow]
		const ownArrows = prevNextButtons || bps.some(bp => bp.prevNextButtons) ? [createButton(true), createButton(false)] : [];
		element.append(...ownArrows);
		const prevs = [...query('[data-prev-arrow]', element), ...ownArrows.slice(0, 1)];
		const nexts = [...query('[data-next-arrow]', element), ...ownArrows.slice(1)];

		let dots = null;
		if(pageDots || bps.some(bp => bp.pageDots)){
			dots = document.createElement('div');
			dots.className = 'swiper-dots';
			element.append(dots);
		}

		const params = {
			slidesPerView: 'auto',
			watchSlidesProgress: true,
			grabCursor: true,
			a11y: {containerRoleDescriptionMessage: 'carousel', itemRoleDescriptionMessage: 'slide', slideLabelMessage: '{{index}} of {{slidesLength}}'},
			mousewheel: wheel && {enabled: true, forceToAxis: true},
			...(fade && {effect: 'fade', fadeEffect: {crossFade: true}}),
			...(autoplay && {autoplay: {delay: +autoplay || 3000, ...autoplay, pauseOnMouseEnter: pauseOnHover, disableOnInteraction: false}}),
			...rest,
			breakpoints: Object.fromEntries(Object.entries(breakpoints).map(([width, bp]) => {
				const {prevNextButtons: _p, pageDots: _d, ...bpRest} = bp;
				return [width, toModules(bpRest, bp)];
			})),
		};
		// the custom arrows outside the element also count when no own arrows exist
		if(prevs.length) params.navigation = {prevEl: prevs, nextEl: nexts, enabled: !ownArrows.length || prevNextButtons};
		if(dots) params.pagination = {el: dots, enabled: pageDots, clickable: true, bulletElement: 'button',
			bulletClass: 'swiper-dot', bulletActiveClass: 'is-selected'};
		// Swiper merges a breakpoint into the current params, it doesn't cascade: a breakpoint that doesn't mention
		// the arrows/dots would keep whatever the last one set. Fill them in, inherited from the next smaller width.
		let nav = params.navigation?.enabled, pag = params.pagination?.enabled;
		Object.keys(params.breakpoints).sort((a, b) => a - b).forEach(width => {
			const bp = params.breakpoints[width];
			if(params.navigation) nav = (bp.navigation ||= {enabled: nav}).enabled;
			if(params.pagination) pag = (bp.pagination ||= {enabled: pag}).enabled;
		});
		if(!Object.keys(params.breakpoints).length) delete params.breakpoints;

		element.classList.toggle('is-fade', !!fade);

		const currents = query('[data-indicator-current]', element);
		const totals = query('[data-indicator-total]', element);
		const pad = n => indicatorZeroPad ? String(n).padStart(2, '0') : n;

		const swiper = new window.Swiper(container, params);
		element.swiper = swiper;
		element.classList.add('is-swiper-ready');

		function update(){
			element.classList.toggle('is-cannot-slide', swiper.isLocked);
			swiper.allowTouchMove = !swiper.isLocked; // locked: no grab cursor feedback, no resistance drag
			const loop = swiper.params.loop;
			currents.forEach(el => el.textContent = pad((loop ? swiper.realIndex : swiper.snapIndex) + 1));
			totals.forEach(el => el.textContent = pad(loop ? swiper.slides.length : swiper.snapGrid.length));
		}
		// one item per drag: a long drag stops at the next / previous slide, like an arrow click (not with freeMode)
		// Swiper picks the target inside its touchEnd handler, after the event: correct it right after
		const position = () => swiper.params.loop ? swiper.realIndex : swiper.snapIndex;
		let dragStart = 0;
		swiper.on('touchStart', () => dragStart = position());
		swiper.on('touchEnd', () => queueMicrotask(() => {
			const p = swiper.params;
			if(p.freeMode?.enabled || p.dragOneSlide === false) return;
			const n = p.loop ? swiper.slides.length : swiper.snapGrid.length;
			let diff = position() - dragStart;
			if(p.loop) diff = (diff % n + n + Math.floor(n / 2)) % n - Math.floor(n / 2); // shortest way round
			if(Math.abs(diff) <= 1) return;
			const target = dragStart + Math.sign(diff);
			p.loop ? swiper.slideToLoop((target + n) % n) : swiper.slideTo(target);
		}));

		swiper.on('slideChange snapGridLengthChange lock unlock breakpoint resize', update);
		update();

		// keys only while focus is inside, unlike Swiper's keyboard module which moves every slider in view
		container.addEventListener('keydown', event => {
			if(swiper.isLocked || event.target.matches('input, textarea, select')) return;
			if(event.key === 'ArrowLeft') swiper.slidePrev();
			if(event.key === 'ArrowRight') swiper.slideNext();
		});

		// Lenis listens on window and would scroll the page under a horizontal swipe (same flag as flickity-custom)
		container.addEventListener('wheel', event => {
			if(!swiper.isLocked && Math.abs(event.deltaX) > Math.abs(event.deltaY)) event.lenisStopPropagation = true;
		}, {passive: true});

		if(hasParallax) parallax(element, swiper);
		if(lazy) bgLazyLoad(swiper, lazy === true ? 0 : +lazy);

		return swiper;
	}

	// slide position in the container for a translate: offsetLeft is layout, so it works mid-transition
	const slideOffset = (swiper, slide) => slide.offsetLeft + swiper.translate;

	/**
	 * Parallax media, port of "Parallax Media slider v0.0.1" in flickity-custom.js
	 * Swiper animates with a CSS transition: the media get the same duration, like Swiper's own parallax module
	 */
	function parallax(element, swiper){
		const scale = parseFloat(getComputedStyle(element).getPropertyValue('--slider-scale')) || 1.2;
		const maxTx = (scale - 1) / (2 * scale) * 100;
		const media = () => swiper.slides.map(slide => slide.querySelector('[data-parallax-slider-item] > *'));

		const apply = () => {
			const width = swiper.width;
			media().forEach((el, i) => {
				if(!el) return;
				const slide = swiper.slides[i];
				const offset = (slideOffset(swiper, slide) + slide.offsetWidth / 2 - width / 2) / width;
				const tx = Math.max(-maxTx, Math.min(maxTx, offset * maxTx * 2));
				el.style.transform = `scale(${scale}) translateX(${tx}%)`;
			});
		};
		swiper.on('setTranslate resize loopFix', apply);
		swiper.on('setTransition', (_s, duration) => media().forEach(el => el && (el.style.transitionDuration = duration + 'ms')));
		apply();
	}

	/**
	 * Background lazyload, port of bg-lazyload.js (SuccessSoftware)
	 * setTranslate gives the target position, so the next slides load as the transition starts
	 */
	function bgLazyLoad(swiper, adjacent){
		const attr = 'data-swiper-bg-lazyload';
		const load = () => {
			const slides = swiper.slides;
			slides.forEach((slide, index) => {
				const left = slideOffset(swiper, slide);
				if(left + slide.offsetWidth <= 0 || left >= swiper.width) return;
				for(let i = index - adjacent; i <= index + adjacent; i++){
					const target = slides[(i + slides.length) % slides.length];
					[target, ...target.querySelectorAll(`[${attr}]`)].forEach(el => {
						const url = el.getAttribute(attr);
						if(!url) return;
						el.removeAttribute(attr);
						el.style.backgroundImage = `url("${url}")`;
						el.classList.add('swiper-bg-lazyloaded');
					});
				}
			});
		};
		swiper.on('setTranslate resize', load);
		load();
	}

	window.SwiperResponsive = SwiperResponsive;

	// auto init, like [data-flickity-responsive]
	// on DOMContentLoaded: the ESM entry (module scripts are deferred) has set window.Swiper by then
	const init = () => window.Swiper && document.querySelectorAll('[data-swiper]').forEach(element => {
		if(element.swiper) return;
		SwiperResponsive(element, JSON.parse(element.getAttribute('data-swiper') || '{}'));
	});
	document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})(window);
