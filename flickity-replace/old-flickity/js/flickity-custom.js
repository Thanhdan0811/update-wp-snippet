/**
 * Flickity custom features
 * Requires Flickity v3 (window.Flickity)
 */
(function(window){
	'use strict';

	const Flickity = window.Flickity;
	if(!Flickity) return;

	/**
	 * Touchpad drag v2.0
	 * Drag the slider with a horizontal touchpad swipe (two-finger scroll / shift + wheel)
	 * Wheel deltas only move a target; every frame the slider eases toward it with the same damping as Lenis' page scroll,
	 * so swiping the slider feels like scrolling the page instead of jumping by each raw wheel delta.
	 * When the gesture ends, Flickity's selectedAttraction takes over at the current speed and settles on the slide
	 * closest to the target. Runs on Flickity's drag state, so wrapAround, contain, freeScroll, forceMove still apply.
	 *
	 * Options:
	 * - touchpadDrag: true|false (default: true), only works when the slider is draggable
	 * - touchpadLerp: 0-1 (default: the page's Lenis lerp, 0.08 where Lenis doesn't run)
	 */
	Flickity.defaults.touchpadDrag = true;

	// idle time (ms) without wheel events before the gesture is considered finished
	const TOUCHPAD_IDLE = 120;

	// custom-lenis.js lerp, used where Lenis is skipped (touch devices)
	const TOUCHPAD_LERP = 0.08;

	Flickity.create.touchpadDrag = function(){
		this.on('activate', this.onActivateTouchpadDrag);
		this.on('deactivate', this.onDeactivateTouchpadDrag);
	};

	const proto = Flickity.prototype;

	/**
	 * Icon font arrows
	 * Flickity has no option for this; _create() appends whatever createSVG returns
	 */
	Flickity.PrevNextButton.prototype.createSVG = function(){
		const icon = document.createElement('i');
		icon.className = this.isLeft ? 'icon-arrow-left' : 'icon-arrow-right';
		icon.setAttribute('aria-hidden', 'true');
		return icon;
	};

	proto.onActivateTouchpadDrag = function(){
		if(!this.options.touchpadDrag) return;
		this._touchpadWheelHandler = this._touchpadWheelHandler || this.onTouchpadWheel.bind(this);
		this.viewport.addEventListener('wheel', this._touchpadWheelHandler, {passive: false});
	};

	proto.onDeactivateTouchpadDrag = function(){
		if(!this._touchpadWheelHandler) return;
		this.viewport.removeEventListener('wheel', this._touchpadWheelHandler);
		this.touchpadDragEnd();
	};

	proto.onTouchpadWheel = function(event){
		if(!this.isDraggable || event.ctrlKey) return; // ctrlKey = pinch zoom

		// normalize delta to pixels
		const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.size.width : 1;
		let deltaX = event.deltaX * multiplier;
		let deltaY = event.deltaY * multiplier;

		// shift + mouse wheel scrolls horizontally on most browsers
		if(event.shiftKey && !deltaX){
			deltaX = deltaY;
			deltaY = 0;
		}

		// let vertical scroll pass through to the page
		if(!this.isTouchpadDragging && Math.abs(deltaX) <= Math.abs(deltaY)) return;

		event.preventDefault();

		// Lenis listens on window and reads this event too: a swipe's small deltaY would scroll the page under the slider
		event.lenisStopPropagation = true;

		if(!this.isTouchpadDragging){
			if(Math.abs(deltaX) < 1) return;
			this.touchpadDragStart(event);
		}

		// only the target moves here; touchpadStep() eases the slider toward it every frame
		const dir = this.options.rightToLeft ? -1 : 1;
		this.touchpadTargetX = this.clampTouchpadX(this.touchpadTargetX - dir * deltaX);
		this.isTouchpadSettling = false;

		clearTimeout(this.touchpadTimeout);
		this.touchpadLastEvent = event;
		this.touchpadTimeout = setTimeout(() => this.touchpadSettle(), TOUCHPAD_IDLE);
	};

	// stop at the first/last slide; Flickity's edge rubber-band is unbounded, so touchpad momentum would push the slider off screen
	proto.clampTouchpadX = function(x){
		if(this.isWrapping) return x;
		const min = Math.min(-this.getLastSlide().target, this.dragStartPosition);
		const max = Math.max(-this.slides[0].target, this.dragStartPosition);
		return Math.max(min, Math.min(max, x));
	};

	proto.touchpadDragStart = function(event){
		this.isTouchpadDragging = true;

		// applyDragForce only runs while the pointer is down
		this.isPointerDown = true;
		this.dragX = this.x;

		// a swipe during a slide animation continues from where it was heading, the way Lenis continues from its target
		this.touchpadTargetX = this.isAnimating && !this.isFreeScrolling ? -this.selectedSlide.target : this.x;
		this.touchpadTime = performance.now();
		this.viewport.classList.add('is-pointer-down');
		this.emitEvent('dragStart', [event, event]);
	};

	// animate() runs this every frame: ease dragX toward the target, then Flickity's drag force puts the slider on dragX
	const applyDragForce = proto.applyDragForce;
	proto.applyDragForce = function(){
		if(this.isTouchpadDragging) this.touchpadStep();
		applyDragForce.call(this);
	};

	proto.touchpadStep = function(){
		const distance = this.touchpadTargetX - this.x;

		// freeScroll: the easing itself finishes the move
		if(this.isTouchpadSettling && Math.abs(distance) < 0.5) return this.touchpadDragEnd();

		// Lenis' damp() formula, frame-rate independent: same lerp, same feel at 60 or 120 Hz
		const now = performance.now();
		const lerp = this.options.touchpadLerp || window.lenisInstance?.instance()?.options.lerp || TOUCHPAD_LERP;
		this.dragX = this.x + distance * (1 - Math.exp(-lerp * 60 * (now - this.touchpadTime) / 1000));
		this.touchpadTime = now;
	};

	// gesture over: snap right away, or with freeScroll let the easing reach the target first
	proto.touchpadSettle = function(){
		if(!this.options.freeScroll) return this.touchpadDragEnd();
		this.isTouchpadSettling = true;
	};

	proto.touchpadDragEnd = function(){
		clearTimeout(this.touchpadTimeout);
		if(!this.isTouchpadDragging) return;

		this.isTouchpadDragging = false;
		this.isTouchpadSettling = false;
		this.isPointerDown = false;
		this.viewport.classList.remove('is-pointer-down');
		const event = this.touchpadLastEvent;
		delete this.touchpadLastEvent;

		// dragEnd picks the slide closest to the wheel target rather than extrapolating the eased speed;
		// selectedAttraction then carries the slider there from its current speed, so the snap doesn't kick
		this.touchpadRestingX = this.touchpadTargetX;
		this.emitEvent('dragEnd', [event, event]);
		delete this.touchpadRestingX;
	};

	const getRestingPosition = proto.getRestingPosition;
	proto.getRestingPosition = function(){
		return this.touchpadRestingX ?? getRestingPosition.call(this);
	};

	/**
	 * Contain drag fix
	 * With contain, the last slides share one target; dragging back from the last one resolves to
	 * the first duplicate, which flickity-responsive forceMove then pushes one more slide back.
	 * Slider didn't move, so keep the current index.
	 */
	const dragEndRestingSelect = proto.dragEndRestingSelect;
	proto.dragEndRestingSelect = function(){
		const index = dragEndRestingSelect.call(this);
		return this.slides[index]?.target === this.selectedSlide?.target ? this.selectedIndex : index;
	};

	/**
	 * Font swap fix
	 * Flickity only measures its height on init and window resize, so a font swapping in later
	 * can make cells taller than the viewport and crop them.
	 * Waits from activate because fonts.ready can already be resolved before the first layout starts the font loads.
	 */
	Flickity.create.fontSwapResize = function(){
		this.on('activate', () => document.fonts?.ready.then(() => this.resize()));
	};

	/**
	 * Focusable cells v1.0
	 * Flickity sets aria-hidden on every non-selected cell, even ones on screen. For a nav every link must stay
	 * reachable, so keep all cells un-hidden and slide to a focused cell that is clipped by the viewport.
	 *
	 * Options:
	 * - ariaHiddenFocus: false turns this on. flickity-responsive defaults it to true, which disables links in hidden cells instead
	 */
	Flickity.create.ariaHiddenFocus = function(){
		if(this.options.ariaHiddenFocus !== false) return;

		this.on('select', () => this.cells.forEach(cell => cell.element.removeAttribute('aria-hidden')));

		this.element.addEventListener('focusin', event => {
			const cell = this.getParentCell(event.target);
			if(!cell) return;

			// cell already fully visible: don't select, otherwise forceMove jumps to the other end
			// fade stacks every cell inside the viewport, so the rect check can't tell which one is showing
			const vp = this.viewport.getBoundingClientRect();
			const rect = cell.element.getBoundingClientRect();
			if(!this.options.fade && rect.left >= vp.left && rect.right <= vp.right) return;

			const index = this.getCellSlideIndex(cell);
			if(index > -1 && index !== this.selectedIndex) this.select(index);
		});
	};
})(window);


/**
 * Parallax Media slider v0.0.1
 *
 * Usage:
 *  - Add `data-parallax-slider` to the Flickity slider root element.
 *  - Add `data-parallax-slider-item` to the item containing the media (image, video).
 */
document.addEventListener('DOMContentLoaded', () => {
	document.querySelectorAll('[data-parallax-slider]').forEach(sliderEl => {
		// read scale from CSS custom property so JS stays in sync with CSS automatically
		const scale = parseFloat(getComputedStyle(sliderEl).getPropertyValue('--slider-scale')) || 1.2;
		// max safe translateX%: effective page shift = tx% × W × scale, overflow per side = W × (scale-1) / 2
		// → maxTx = (scale - 1) / (2 × scale) × 100
		const maxTx = (scale - 1) / (2 * scale) * 100;

		// Poll via rAF until Flickity initializes on the slider element, then bind parallax
		const tryInit = () => {
			const flkty = Flickity.data(sliderEl);
			if(!flkty){
				requestAnimationFrame(tryInit);
				return;
			}

			const viewport = sliderEl.querySelector('.flickity-viewport');
			if(!viewport) return;

			const bgs = Array.from(sliderEl.querySelectorAll('.flickity-cell [data-parallax-slider-item] > *'));
			if(!bgs.length) return;

			// Apply scale + translateX parallax to each slide background image based on its offset from viewport center
			const apply = () => {
				const vpRect = viewport.getBoundingClientRect();
				const vpCenter = vpRect.width / 2;

				// Read all cell rects first to avoid layout thrash
				const cellRects = Array.from(flkty.cells, cell =>
					cell.element.getBoundingClientRect()
				);

				flkty.cells.forEach((cell, i) => {
					const bg = bgs[i];
					if(!bg) return;

					const cellRect = cellRects[i];
					const cellCenter = cellRect.left - vpRect.left + cellRect.width / 2;

					// normalized offset: 0 when centered, ±1 at ±vpWidth from center
					const normalized = (cellCenter - vpCenter) / vpRect.width;
					const tx = Math.max(-maxTx, Math.min(maxTx, normalized * maxTx * 2));

					bg.style.transform = `scale(${scale}) translateX(${tx}%)`;
				});
			};

			flkty.on('scroll', apply);
			flkty.on('resize', apply);
			apply();
		};

		requestAnimationFrame(tryInit);
	});
});