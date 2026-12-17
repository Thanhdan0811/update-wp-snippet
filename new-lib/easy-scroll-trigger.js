/*!
 * Easy Scroll Trigger v1.0.0
 * Replacement for ScrollSnooper 1.x/2.x with the same API, as window.EasyScrollTrigger.
 *
 * How it stays cheap:
 * - An IntersectionObserver per instance watches the band between its start/end viewport lines
 *   (plus a buffer). Instances outside that band do no work at all.
 * - One shared scroll/resize listener schedules at most one requestAnimationFrame per frame.
 *   Nothing runs while the page is idle.
 * - Each frame reads layout for every due instance first, then runs callbacks, so instances
 *   don't force a layout on each other.
 */
;(function(){
    'use strict';
    if(typeof window === 'undefined') return;

    const EasyScrollTrigger = window.EasyScrollTrigger = window.EasyScrollTrigger || {};
    const html = document.documentElement;
    const hasIO = 'IntersectionObserver' in window;
    const BUFFER = 0.25;     // observed band reaches 25% of the viewport height beyond start/end
    const SIDE = '100000px'; // ignore horizontal position, like the original (vertical only)


    /* ---------- measurements: same math as the original ---------- */

    const viewportHeight = () => window.innerHeight || html.clientHeight;
    const scrollTop = () => (window.pageYOffset || html.scrollTop) - (html.clientTop || 0);
    const isElement = el => !!el && el.nodeType === 1;
    const getElement = el => window.jQuery && el instanceof window.jQuery ? el.get(0) : el;

    // document top of an element; 0 when it is not rendered (display:none), like jQuery.offset()
    const offsetTop = el => el.getClientRects().length ? el.getBoundingClientRect().top + window.pageYOffset : 0;

    // "top" | "center" | "bottom" | "N%" | "Npx" -> {pct, px}; anything else -> null
    const parsePosition = s => {
        if(s === 'top') return {pct: 0, px: 0};
        if(s === 'center') return {pct: .5, px: 0};
        if(s === 'bottom') return {pct: 1, px: 0};
        const n = parseFloat(s);
        if(isNaN(n)) return null;
        if(/%$/.test(s)) return {pct: n / 100, px: 0};
        if(/px$/.test(s)) return {pct: 0, px: n};
        return null;
    };

    // "<element anchor> <viewport anchor>", e.g. "top bottom" -> {element, viewport}; invalid -> null
    const parseCoordinate = s => {
        const parts = String(s).trim().split(/\s+/);
        const element = parsePosition(parts[0]), viewport = parsePosition(parts[1]);
        return element && viewport ? {element, viewport} : null;
    };

    const at = (position, size) => position.pct * size + position.px;

    // one layout read: progress of `el` between two parsed coordinates
    const measure = (el, start, end) => {
        const docTop = offsetTop(el), top = docTop - scrollTop(), h = el.offsetHeight, vh = viewportHeight();
        const distance = c => top + at(c.element, h) - at(c.viewport, vh);
        const ds = distance(start), de = distance(end);
        return {progress: -ds / (de - ds), docTop, top, h, vh};
    };

    const visibilityOf = (top, h, vh) => {
        const pixel = Math.min(Math.max(0, Math.min(h, vh - top)), Math.max(0, Math.min(h, top + h)), vh);
        return {pixel, proportion: h ? pixel / h : 0}; // avoid NaN on zero-height elements
    };

    const FULL = {start: parseCoordinate('top bottom'), end: parseCoordinate('bottom top')};


    /* ---------- public helpers (synchronous, unchanged API) ---------- */

    /**
     * Get element's visibility
     * @param element : HTMLElement | jQuery
     * @returns {{proportion: number, pixel: number}}
     */
    EasyScrollTrigger.visibility = element => {
        element = getElement(element);
        if(!isElement(element)) return {pixel: 0, proportion: 0};
        return visibilityOf(offsetTop(element) - scrollTop(), element.offsetHeight, viewportHeight());
    };

    /**
     * Is In Viewport
     * @param element : HTMLElement | jQuery
     * @param proportion : number | true if at least this proportion (0-1) of the element is visible
     * @returns {boolean}
     */
    EasyScrollTrigger.isInViewport = (element, proportion = 0) => {
        element = getElement(element);
        if(!isElement(element)) return false;
        const m = measure(element, FULL.start, FULL.end);
        return m.progress > 0 && m.progress <= 1 && visibilityOf(m.top, m.h, m.vh).proportion >= proportion;
    };

    const mostVisible = (elements, atLeastPixel) => {
        let best = {pixel: 0}, el, index, isFound = false, i = 0;
        for(const element of elements){
            const v = EasyScrollTrigger.visibility(element);
            if(v.pixel >= atLeastPixel && v.pixel > best.pixel){
                best = v;
                el = element;
                index = i;
                isFound = true;
            }
            i++;
        }
        return {isFound, index, el, ...best};
    };

    /**
     * Get the most visible element
     * @param elements : NodeList | HTMLElement[] | jQuery
     * @param atLeastPixel : number
     * @returns {{isFound: boolean, el: undefined, index: undefined, pixel: number}}
     */
    EasyScrollTrigger.getTheMostVisible = (elements, atLeastPixel = 0) => mostVisible(elements, atLeastPixel);


    /* ---------- shared scheduler: one listener, one rAF per frame, only on scroll/resize ---------- */

    const watchers = new Set();
    let rafId = 0, resized = false;

    const tick = () => {
        rafId = 0;
        if(resized){
            resized = false;
            watchers.forEach(w => w.onResize());
        }
        const st = scrollTop();
        // like the original: an active instance only updates when scroll or viewport size changed
        const state = `${st},${window.pageXOffset},${window.innerWidth},${viewportHeight()}`;
        const due = [];
        watchers.forEach(w => {
            if(w.seen !== st){ // remember where this scroll came from, even if the instance is skipped now
                w.prev = w.seen;
                w.seen = st;
                w.moved = true;
            }
            if(w.runOnce || w.active && w.state !== state){
                w.runOnce = false;
                w.state = state;
                due.push(w);
            }
        });
        due.forEach(w => w.read(st));  // all layout reads first...
        due.forEach(w => {             // ...then callbacks, which may write styles
            if(w.destroyed) return;
            try{
                w.write();
            }catch(e){
                setTimeout(() => {throw e;}); // report it, but keep the other instances running
            }
        });
    };

    const schedule = () => {
        if(!rafId) rafId = window.requestAnimationFrame(tick);
    };

    const onResize = () => {
        resized = true;
        schedule();
    };

    const watch = w => {
        if(!watchers.size){
            window.addEventListener('scroll', schedule);
            window.addEventListener('resize', onResize);
        }
        watchers.add(w);
        schedule();
    };

    const unwatch = w => {
        if(!watchers.delete(w) || watchers.size) return;
        window.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', onResize);
        if(rafId) window.cancelAnimationFrame(rafId);
        rafId = 0;
    };


    /* ---------- markers (debug) ---------- */

    const createMarker = (isViewport, isStart, viewportPosition = 0) => {
        const marker = document.createElement('div');
        const color = isStart ? '#6495edff' : '#dc143cff';
        marker.style.cssText = 'right:0; z-index:99999; width:40px; height:0; pointer-events:none; font-size:14px;';
        marker.style.position = isViewport ? 'fixed' : 'absolute';
        marker.style.backgroundColor = !isViewport && isStart ? 'rgba(100,149,237,0.1)' : '';
        marker.style.color = color;
        marker.style.borderTop = `1px solid ${color}`;
        document.body.appendChild(marker);

        const label = document.createElement('span');
        label.innerText = isStart ? 'start' : 'end';
        marker.appendChild(label);
        if(isViewport && viewportPosition > 0.9 || !isViewport && !isStart){
            label.style.cssText = 'position:absolute; bottom:0; left:0;';
        }
        return marker;
    };


    /**
     * Create
     * @param config : object
     * @returns {{destroy: function}}
     */
    EasyScrollTrigger.create = config => {
        const option = {
            trigger: undefined,
            start: 'top bottom',
            end: 'bottom top',
            visibility: false,        // add visibility to onScroll data
            markers: false,
            progressOutOfView: false, // receive onScroll on every update, not only between start and end
            onEnter: data => {},
            onLeave: data => {},
            onScroll: data => {},
            // Get the most visible
            isGetTheMostVisible: false,
            atLeastPixel: 0,
            onChange: data => {},
            onFound: data => {},
            ...config
        };
        const noop = {destroy: () => {}};
        const fire = (name, data) => typeof option[name] === 'function' && option[name](data);
        const mostVisibleMode = !!option.isGetTheMostVisible;
        const trigger = mostVisibleMode ? option.trigger : getElement(option.trigger);

        if(!trigger || !mostVisibleMode && !isElement(trigger)){
            console.warn('EasyScrollTrigger: trigger is not found', option.trigger);
            return noop;
        }

        const start = parseCoordinate(option.start), end = parseCoordinate(option.end);
        if(!mostVisibleMode && (!start || !end)){
            console.warn('EasyScrollTrigger: invalid start/end, expected e.g. "top bottom", "center 50%", "top 100px"', option.start, option.end);
            return noop;
        }

        // mostVisible mode accepts NodeList, array, jQuery or a single element; indexes follow this list
        const targets = isElement(trigger) ? [trigger]
            : typeof trigger.length === 'number' ? Array.from(trigger) : [];
        const element = targets[0];

        // markers
        const markers = {};
        if(option.markers && !mostVisibleMode){
            const vh = viewportHeight();
            markers.viewportStart = createMarker(true, true, at(start.viewport, vh) / vh);
            markers.viewportStart.style.top = `calc(${start.viewport.pct * 100}% + ${start.viewport.px}px)`;
            markers.viewportEnd = createMarker(true, false, at(end.viewport, vh) / vh);
            markers.viewportEnd.style.top = `calc(${end.viewport.pct * 100}% + ${end.viewport.px}px)`;
            markers.elementStart = createMarker(false, true);
            markers.elementEnd = createMarker(false, false);
        }

        let isEnter = false, lastMostVisible, data, m, io, lastMargin;
        const near = new Map(); // element -> isIntersecting, as last reported by the observer

        const w = {
            active: true,  // until the observer reports
            runOnce: true, // initial state on page load, and after every observer report
            destroyed: false,
            seen: scrollTop(), // last scroll position seen by the scheduler
            prev: 0,           // the one before it, for direction
            moved: false,
            onResize: () => observe()
        };

        w.read = st => {
            if(mostVisibleMode){
                m = mostVisible(targets, option.atLeastPixel);
                return;
            }
            m = measure(element, start, end);
            data = {
                trigger: element,
                progress: m.progress,
                direction: w.moved && st > w.prev ? -1 : 1,
                isInViewport: m.progress > 0 && m.progress < 1
            };
            w.moved = false;
        };

        w.write = () => {
            if(mostVisibleMode){
                if(typeof lastMostVisible === 'undefined' || m.index !== lastMostVisible.index){
                    lastMostVisible = m;
                    fire('onChange', {mostVisible: m});
                    if(m.isFound) fire('onFound', {...m});
                }
                return;
            }

            if(data.isInViewport){
                if(!isEnter){
                    isEnter = true;
                    fire('onEnter', data);
                }
            }else if(isEnter){
                isEnter = false;
                fire('onLeave', data);
            }else if(!option.progressOutOfView){
                return; // only report between start and end
            }

            if(markers.elementStart){
                const s = at(start.element, m.h), e = at(end.element, m.h);
                markers.elementStart.style.top = `${m.docTop + s}px`;
                markers.elementEnd.style.top = `${m.docTop + e}px`;
                markers.elementStart.style.height = `${e - s}px`;
            }

            fire('onScroll', option.visibility ? {...data, visibility: visibilityOf(m.top, m.h, m.vh)} : data);
        };

        // Band of the viewport the trigger must touch to possibly be between start and end:
        // while an element anchor is inside the element box, that box must overlap the band
        // between the two viewport lines. null = can't be expressed, run on every scroll.
        const pct = x => `${+(x * 100).toFixed(3)}%`, px = x => `${Math.round(x)}px`;
        const rootMargin = () => {
            if(mostVisibleMode) return `${pct(BUFFER)} ${SIDE}`;
            if(option.progressOutOfView) return null;
            const anchors = [start.element, end.element], lines = [start.viewport, end.viewport];
            if(anchors.some(p => p.pct < 0 || p.pct > 1)) return null;
            const extra = Math.max(Math.abs(anchors[0].px), Math.abs(anchors[1].px)); // "100px top" etc.
            if(!extra && !lines[0].px && !lines[1].px){
                // percent only: the browser keeps it right on resize
                const min = Math.min(lines[0].pct, lines[1].pct), max = Math.max(lines[0].pct, lines[1].pct);
                return `${pct(BUFFER - min)} ${SIDE} ${pct(max - 1 + BUFFER)} ${SIDE}`;
            }
            const vh = viewportHeight(), y = lines.map(p => at(p, vh)), grow = BUFFER * vh + extra;
            return `${px(grow - Math.min(...y))} ${SIDE} ${px(Math.max(...y) - vh + grow)} ${SIDE}`;
        };

        const observe = () => {
            const margin = hasIO ? rootMargin() : null;
            if(margin === lastMargin) return;
            lastMargin = margin;
            if(io) io.disconnect();
            io = null;
            near.clear();
            w.active = true;
            if(margin === null) return;
            try{
                io = new IntersectionObserver(entries => {
                    entries.forEach(entry => near.set(entry.target, entry.isIntersecting));
                    let any = false;
                    near.forEach(isNear => any = any || isNear);
                    // Run now if it just came near: it was skipped during this frame's scroll,
                    // or it moved without scrolling (layout change).
                    if(any && !w.active){
                        w.runOnce = true;
                        schedule();
                    }
                    w.active = any;
                }, {rootMargin: margin});
            }catch(e){
                return; // unsupported rootMargin: stay always active
            }
            const observable = targets.filter(isElement);
            observable.forEach(t => io.observe(t));
            if(!observable.length) w.active = false;
        };

        observe();
        watch(w);

        return {
            // stop watching and remove markers
            destroy: () => {
                if(w.destroyed) return;
                w.destroyed = true;
                if(io) io.disconnect();
                unwatch(w);
                Object.values(markers).forEach(marker => marker.remove());
            }
        };
    };

    if(typeof module === 'object' && module.exports) module.exports = EasyScrollTrigger;
})();
