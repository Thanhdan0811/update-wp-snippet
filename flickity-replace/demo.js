/**
 * Demo page helpers. Loaded before both libraries so the cards exist when they auto-init.
 * - fills [data-cards] with the stand-ins of each project's partial template
 * - --vw = page width without the scrollbar (themes compute their container from it)
 * - mouse follower for the image-slider arrows (AmicaTravel's mouse-follower.js is not here)
 * - on load: the insight sliders (JS init, like insight-slider.js) for each library, news-event keepSameHeight on Flickity, timings
 */
(function(){
	const titles = [
		'Annual partner summit 2026',
		'How we cut onboarding time in half with a new support portal',
		'Release notes: version 12',
		'Security webinar for finance teams: what changes in 2027 and what to do before the deadline',
		'Office opening in Da Nang',
		'Case study: moving 40 sites to one design system',
		'Hiring: frontend developers',
		'A practical guide to accessible carousels',
	];
	const text = 'Short summary of the post that wraps on two or three lines in the card.';
	const img = i => `images/img-${String(i % 8 + 1).padStart(2, '0')}.svg`;
	const shapes = ['horizontal-rect', 'vertical-rect', 'horizontal-rect', 'horizontal-rect', 'vertical-rect', 'horizontal-rect', 'vertical-rect', 'horizontal-rect'];
	const heroText = [
		'One line of copy.',
		'Two sentences here. The next slide is much taller, so the slider height animates between them.',
		'A long block of copy to make this slide the tallest one. Adaptive height (Flickity) and the AutoHeight plugin (Embla) both animate the viewport to the selected slide. Fade switches the slides in place instead of sliding them.',
		'Last slide, then autoplay loops back to the first one.',
	];

	const cards = {
		news: i => `<div class="ifs-news-event-item"><a class="ifs-news-event-item__inner card" href="#">
			<span class="card__tag">${i % 2 ? 'Event' : 'News'} · ${12 - i} Dec 2026</span>
			<span class="card__img"><img src="${img(i)}" alt="" width="800" height="600"></span>
			<h3 class="card__title">${titles[i]}</h3>
			<span class="card__more">Read more →</span></a></div>`,
		blog: i => `<div class="vii-blog-item"><a class="card" href="#">
			<span class="card__img"><img src="${img(i + 2)}" alt="" width="800" height="600"></span>
			<span class="card__tag">Fire safety</span>
			<h3 class="card__title">${titles[i]}</h3>
			<p class="card__text">${text}</p></a></div>`,
		insight: i => `<div class="ifs-insight-item"><a class="card" href="#">
			<span class="card__img"><img src="${img(i + 4)}" alt="" width="800" height="600"></span>
			<span class="card__tag">Insight · Report</span>
			<h3 class="card__title">${titles[i]}</h3></a></div>`,
		experience: i => `<div class="vii-experience-item"><a class="card" href="#">
			<span class="card__img"><img src="${img(i + 1)}" alt="" width="800" height="600"></span>
			<h3 class="card__title">${['Ha Long Bay cruise', 'Sapa trekking', 'Hoi An lanterns', 'Mekong delta', 'Ninh Binh by boat', 'Hue imperial city'][i % 6]}</h3>
			<span class="card__text">${i + 2} days · Vietnam</span></a></div>`,
		image: i => `<div class="vii-image-slider__image ${shapes[i % 8]}">
			<div class="overflow-hidden h100"><a class="vii-image-slider__image-bg" href="${img(i)}" title="Image ${i + 1}">
			<img src="${img(i)}" alt="" width="800" height="600"></a></div></div>`,
		hero: i => `<div class="hero-slide">
			<div class="hero-slide__media"><img src="${img(i + 3)}" alt="" width="800" height="600"></div>
			<div class="hero-slide__body"><span class="card__tag">Slide ${i + 1} / 4</span><h3>${titles[i]}</h3><p>${heroText[i]}</p></div></div>`,
		parallax: i => `<div class="parallax-slide"><div class="parallax-slide__media" data-parallax-slider-item>
			<img src="${img(i)}" alt="" width="800" height="600"></div></div>`,
	};

	document.querySelectorAll('[data-cards]').forEach(el => {
		const count = +el.dataset.count || 6;
		el.innerHTML = Array.from({length: count}, (_, i) => cards[el.dataset.cards](i)).join('');
	});

	const setVw = () => document.documentElement.style.setProperty('--vw', document.documentElement.clientWidth + 'px');
	setVw();
	window.addEventListener('resize', setVw);

	// demo links go nowhere; a click that still fires after a drag would show up as a jump
	document.addEventListener('click', event => {
		const link = event.target.closest('a[href="#"], .vii-image-slider a');
		if(!link) return;
		event.preventDefault();
		link.animate([{outline: '3px solid #e75924'}, {outline: '3px solid transparent'}], 500);
	});

	// arrow follows the pointer inside the arrow zone
	document.querySelectorAll('[data-mouse-container]').forEach(box => {
		const follower = box.querySelector('[data-mouse-follower]');
		const ease = +follower.dataset.mouseFollower || .15;
		let x = 0, y = 0, tx = 0, ty = 0, frame = 0;
		const tick = () => {
			x += (tx - x) * ease;
			y += (ty - y) * ease;
			follower.style.translate = `${x}px ${y}px`;
			frame = Math.abs(tx - x) + Math.abs(ty - y) > .1 ? requestAnimationFrame(tick) : 0;
		};
		const follow = (nx, ny) => {
			tx = nx;
			ty = ny;
			frame ||= requestAnimationFrame(tick);
		};
		box.addEventListener('pointermove', event => {
			const rect = box.getBoundingClientRect();
			follow(event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2);
		});
		box.addEventListener('pointerleave', () => follow(0, 0));
	});

	/**
	 * Tabs. The hash names a panel (#migration) or anything inside one (#demo-blog, #step-css):
	 * that panel opens, then the page scrolls to the element.
	 */
	const list = document.querySelector('.page-tabs__list');
	const tabs = [...list.querySelectorAll('[role=tab]')];
	const sticky = document.querySelector('.page-tabs');
	const reduced = matchMedia('(prefers-reduced-motion: reduce)');
	const panelOf = tab => document.getElementById(tab.getAttribute('aria-controls'));
	const activeTab = () => tabs.find(tab => tab.tabIndex === 0);

	// fade the right edge only while there is more to scroll to
	const edges = () => {
		list.classList.toggle('is-overflow', list.scrollWidth > list.clientWidth + 1);
		list.classList.toggle('is-end', list.scrollLeft + list.clientWidth >= list.scrollWidth - 1);
	};
	list.addEventListener('scroll', edges, {passive: true});

	const moveBar = tab => {
		list.style.setProperty('--bar-x', tab.offsetLeft + 'px');
		list.style.setProperty('--bar-w', tab.offsetWidth + 'px');
		edges();
		// keep the active tab in view when the tab row scrolls sideways (phones)
		const {scrollLeft, clientWidth} = list;
		if(tab.offsetLeft < scrollLeft || tab.offsetLeft + tab.offsetWidth > scrollLeft + clientWidth){
			list.scrollTo({left: tab.offsetLeft - 16, behavior: reduced.matches ? 'auto' : 'smooth'});
		}
	};

	function select(tab, {focus = false, hash = true, target = null} = {}){
		const changed = tab !== activeTab();
		tabs.forEach(t => {
			const on = t === tab;
			t.setAttribute('aria-selected', on);
			t.tabIndex = on ? 0 : -1;
			panelOf(t).classList.toggle('is-active', on);
			panelOf(t).inert = !on;
		});
		moveBar(tab);
		if(focus) tab.focus();
		if(hash) history.replaceState(null, '', '#' + tab.getAttribute('aria-controls'));

		const behavior = reduced.matches ? 'auto' : 'smooth';
		if(target) return requestAnimationFrame(() => target.scrollIntoView({behavior}));

		// scrolled past the tabs: bring the new panel's start back under them
		// offsetTop: the panel's fade-in transform would skew getBoundingClientRect()
		const top = document.querySelector('.tab-panels').offsetTop - sticky.offsetHeight;
		if(changed && scrollY > top) scrollTo({top, behavior});
	}

	tabs.forEach((tab, i) => {
		tab.addEventListener('click', () => select(tab));
		tab.addEventListener('keydown', event => {
			const next = {ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1}[event.key];
			if(next === undefined) return;
			event.preventDefault();
			select(tabs[(next + tabs.length) % tabs.length], {focus: true});
		});
	});

	const openFromHash = () => {
		const el = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
		const panel = el && el.closest('.tab-panel');
		const tab = panel ? tabs.find(t => panelOf(t) === panel) : tabs[0];
		select(tab, {hash: false, target: el && el !== panel ? el : null});
	};
	openFromHash();
	window.addEventListener('hashchange', openFromHash);
	window.addEventListener('resize', () => moveBar(activeTab()));
	document.fonts?.ready.then(() => moveBar(activeTab()));
	requestAnimationFrame(() => list.classList.add('is-ready'));

	// one item per drag on Flickity too, so each pair behaves the same (embla-custom / swiper-custom do it by default).
	// Demo only: the projects' Flickity can pass several cells in one long drag. For a theme, these lines go in flickity-custom.js.
	document.addEventListener('DOMContentLoaded', () => {
		const proto = window.Flickity?.prototype;
		if(!proto?.dragEndRestingSelect) return;
		const restingSelect = proto.dragEndRestingSelect;
		proto.dragEndRestingSelect = function(){
			const index = restingSelect.call(this);
			if(this.options.freeScroll || this.options.dragOneSlide === false) return index;
			return Math.max(this.selectedIndex - 1, Math.min(this.selectedIndex + 1, index));
		};
	});

	window.addEventListener('load', () => {
		// insight-slider.js, same rules for both libraries
		document.querySelectorAll('.ifs-insight-slider').forEach(wrapper => {
			const sliderEl = wrapper.querySelector('.ifs-insight-slider__items');
			const isAutoplay = wrapper.classList.contains('slider-autoplay');
			const speed = isAutoplay ? parseInt(wrapper.getAttribute('data-autoplay-speed')) : 0;
			const isLoop = wrapper.classList.contains('slider-loop');
			const count = sliderEl.children.length;

			if(wrapper.hasAttribute('data-flickity-wrapper')){
				const slider = new FlickityResponsive(sliderEl, {
					contain: true,
					pageDots: false,
					prevNextButtons: false,
					groupCells: 1,
					cellAlign: 'left',
					wrapAround: count > 4 && isLoop,
					autoPlay: speed,
					pauseAutoPlayOnHover: true,
					responsive: [
						{breakpoint: 920, settings: {wrapAround: count > 3 && isLoop}},
						{breakpoint: 768, settings: {wrapAround: count > 2 && isLoop}},
					],
				});
				slider.resize();
				return;
			}

			// Swiper: min-width breakpoints (mobile first); stopOnLastSlide = Flickity's stop at the end
			if(wrapper.hasAttribute('data-swiper-wrapper')){
				SwiperResponsive(sliderEl, {
					loop: count > 2 && isLoop,
					autoplay: speed && {delay: speed, stopOnLastSlide: true},
					breakpoints: {
						769: {loop: count > 3 && isLoop},
						921: {loop: count > 4 && isLoop},
					},
				});
				return;
			}

			// breakpoints apply in order: the smaller one goes last so it wins
			EmblaResponsive(sliderEl, {
				align: 'start',
				loop: count > 4 && isLoop,
				autoplay: speed,
				breakpoints: {
					'(max-width: 920px)': {loop: count > 3 && isLoop},
					'(max-width: 768px)': {loop: count > 2 && isLoop},
				},
			});
		});

		// news-event-slider.js: Flickity cells are absolutely positioned and can't stretch, so heights are set by JS
		const newsEl = document.querySelector('.lib--flk .ifs-news-event-slider__items');
		const flkty = newsEl && Flickity.data(newsEl);
		if(flkty){
			const inners = flkty.cells.map(cell => cell.element.querySelector('.ifs-news-event-item__inner'));
			const keepSameHeight = () => {
				inners.forEach(el => el.style.minHeight = '');
				const height = Math.max(...inners.map(el => el.offsetHeight));
				inners.forEach(el => el.style.minHeight = height + 'px');
				flkty.reloadCells();
				flkty.resize();
			};
			setTimeout(keepSameHeight, 100);
			window.addEventListener('resize', () => setTimeout(keepSameHeight, 100));
		}

		// a11y inspector (example 8): reads the ARIA state of the slider above from the DOM, so both setups show what they really do
		document.querySelectorAll('[data-a11y-inspect]').forEach(box => {
			const el = box.parentElement.querySelector('[data-embla]');
			const embla = el?.emblaApi;
			if(!embla) return;
			const wrap = el.closest('[data-embla-wrapper]');
			const val = (node, name) => !node ? '–' : node.hasAttribute(name) ? `<code>${node.getAttribute(name) || '""'}</code>` : '–';
			const tabbable = node => node.tabIndex >= 0 && !node.disabled && node.offsetParent !== null;

			const render = () => {
				const inView = embla.slidesInView();
				const root = [el, embla.rootNode()].find(node => node.hasAttribute('role'));
				const [prev, next] = [wrap.querySelector('[data-prev-arrow]'), wrap.querySelector('[data-next-arrow]')];
				const dots = [...el.querySelectorAll('.embla-dot')];
				const dot = dots.find(d => d.hasAttribute('aria-current'));
				const live = el.querySelector('.embla-live');
				const links = embla.slideNodes().map(slide => slide.querySelector('a'));
				const buttons = [prev, next, ...dots].filter(tabbable);
				const arrow = b => `aria-label ${val(b, 'aria-label')} · disabled ${b.disabled ? '<code>true</code>' : '–'} · aria-disabled ${val(b, 'aria-disabled')}`;
				const rows = embla.slideNodes().map((slide, i) => {
					const shown = inView.includes(i);
					const hidden = slide.getAttribute('aria-hidden') === 'true';
					const cls = [shown && hidden && 'is-warn', links[i] === document.activeElement && 'is-focus'].filter(Boolean).join(' ');
					return `<tr class="${cls}"><td>${i + 1}</td><td>${shown ? 'yes' : 'no'}</td><td>${val(slide, 'role')} ${val(slide, 'aria-roledescription')}</td>
						<td>${val(slide, 'aria-label')}</td><td>${val(slide, 'aria-hidden')}</td><td>${val(links[i], 'tabindex')}</td></tr>`;
				}).join('');

				box.innerHTML = `<div class="table-wrap"><table>
					<tbody>
					<tr><th>Carousel</th><td>on the ${root === el ? '<b>element</b> (<code>[data-embla]</code>)' : '<b>viewport</b> (<code>.embla__viewport</code>)'}: role ${val(root, 'role')} · aria-roledescription ${val(root, 'aria-roledescription')} · aria-label ${val(root, 'aria-label')}</td></tr>
					<tr><th>Prev arrow</th><td>${arrow(prev)}</td></tr>
					<tr><th>Next arrow</th><td>${arrow(next)}</td></tr>
					<tr><th>Selected dot</th><td>aria-label ${val(dot, 'aria-label')} · aria-current ${val(dot, 'aria-current')} (${dots.length} dots)</td></tr>
					<tr><th>Live region</th><td>${live ? `aria-live ${val(live, 'aria-live')} · says <b>${live.textContent || '(nothing yet)'}</b>` : 'none'}</td></tr>
					<tr><th>Tab stops now</th><td><b>${links.filter(tabbable).length}</b> of ${links.length} cards + ${buttons.length} buttons</td></tr>
					</tbody></table></div>
					<div class="table-wrap"><table>
					<thead><tr><th>Slide</th><th>On screen</th><th>role · roledescription</th><th>aria-label</th><th>aria-hidden</th><th>link tabindex</th></tr></thead>
					<tbody>${rows}</tbody></table></div>`;
			};

			let frame = 0;
			const schedule = () => frame ||= requestAnimationFrame(() => {
				frame = 0;
				render();
			});
			new MutationObserver(schedule).observe(wrap, {
				subtree: true, childList: true, characterData: true, attributes: true,
				attributeFilter: ['role', 'aria-label', 'aria-roledescription', 'aria-hidden', 'tabindex', 'disabled', 'aria-disabled', 'aria-current', 'aria-live'],
			});
			embla.on('slidesinview', schedule);
			document.addEventListener('focusin', schedule);
			document.addEventListener('focusout', schedule);
			render();
		});

		// script parse + auto-init time, marks are around each library's <script> tags
		['flk', 'emb', 'swp'].forEach(lib => {
			if(!performance.getEntriesByName(lib + '-end').length) return; // library not on this page
			const ms = performance.measure(lib, lib + '-start', lib + '-end').duration;
			document.querySelectorAll(`[data-perf="${lib}"]`).forEach(el => el.textContent = ms.toFixed(1) + ' ms');
		});
	});
})();
