(function(){

    // ── Device detection ──────────────────────────────────────────────
    // Test variant: Lenis runs on EVERY device (no iOS/iPad/Android skip) so all devices can be compared.
    // Touch stays native anyway (syncTouch is off); on phones/tablets Lenis only drives scrollTo() and stop().
    var isMac = /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints < 2; // < 2: iPadOS reports a Mac UA

    // macOS trackpads already send their own inertia; lerp 0.08 stacks a second ~200ms lag on it.
    // 0.12 keeps the smooth feel but tracks the finger closer. Windows/mouse keeps 0.08.
    var LERP = isMac ? 0.12 : 0.08;
    var LOW_FPS = 45; // below this (Safari Low Power Mode ≈ 30Hz) Lenis steps visibly → native wheel

    var lenis = null;   // the instance

    // ── scrollTo() timing — kept identical to the jQuery fallback ─────
    // jQuery('html,body').animate() runs on its default "swing" easing,
    // which is exactly this curve. Same duration + same curve = same feel,
    // so both branches of scrollTo() land on the screen alike.
    var SWING = function(t){
        return 0.5 - Math.cos(t * Math.PI) / 2;
    };
    var SCROLL_DURATION = 700; // ms, matches jQuery.animate()'s scrollTo default

    // ── init() — mirrors Salient's h() ────────────────────────────────
    function init(){
        lenis = new Lenis({
            // Lenis >= 1.3.30 runs its own rAF loop only while a scroll animates and stops it when idle;
            // replaces the always-on tick loop + visibilitychange handling of the 1.3.1 version.
            autoRaf: true,
            lerp: LERP,
            anchors: false,
            stopInertiaOnNavigate: true,
            allowNestedScroll: true,
            respectReducedMotion: false, // default is true since 1.3.26; keep false so our scroll works for all users
            prevent: function(node){
                var selector = '.es-dropdown > ul, .ev-typo-nav__list ul';
                var preventClasses = [
                    'easy-popup-overflow',
                    'select2-results__options',
                    'bcnb-custom-scroll-bar',
                    'bcnb-menu-mobile__wrapper'
                ];
                return (node.matches && node.matches(selector)) ||
                    preventClasses.some(function(c){
                        return node.classList.contains(c);
                    });
            }
        });

        // easy-popup checks `typeof lenis !== "undefined"` then calls lenis.stop()/lenis.start().
        // Lenis sets window.lenis = {version}, a plain object without those methods — add them.
        window.lenis = window.lenis || {};
        window.lenis.stop = function(){
            lenis && lenis.stop();
        };
        window.lenis.start = function(){
            lenis && lenis.start();
        };

        isMac && checkFps();
    }

    // ── Low-fps guard (Mac only) ───────────────────────────────────────
    // Measures rAF rate over 30 frames. If the browser throttles JS frames (Safari Low Power Mode,
    // battery saver), wheel goes native: no preventDefault, OS scrolls at full rate with its own
    // inertia. Lenis stays alive, so stop()/start()/scrollTo() keep working.
    // shortcut: measured once per init, toggling Low Power Mode mid-visit is not picked up until reinit.
    function checkFps(){
        var dts = [], prev = 0;
        requestAnimationFrame(function step(t){
            if(!lenis) return;
            if(prev) dts.push(t - prev);
            prev = t;
            if(dts.length < 30) return requestAnimationFrame(step);
            // median, not mean: a few long frames while the page loads must not count as throttling
            var median = dts.sort(function(a, b){ return a - b; })[15];
            if(1000 / median < LOW_FPS) lenis.options.smoothWheel = false; // Lenis reads this on every wheel event
        });
    }

    // ── destroy() — mirrors Salient's OCM open handler ────────────────
    function destroy(){
        if(!lenis) return;
        lenis.destroy(); // also cancels the autoRaf loop
        lenis = null;
    }

    // ── Start ──────────────────────────────────────────────────────────
    init();

    // ── Stop / start — mirrors Salient's fancybox handlers ────────────
    document.addEventListener('click', function(e){
        if(e.target.closest('[data-prevent-lenis]')) lenis && lenis.stop();
        if(e.target.closest('[data-start-lenis]')) lenis && lenis.start();
    });

    document.addEventListener('keydown', function(e){
        if(e.key === 'Escape') lenis && lenis.start();
    });

    // ── Destroy + reinit — mirrors Salient's OCM destroy/reinit ───────
    document.addEventListener('lenis:destroy', destroy);
    document.addEventListener('lenis:reinit', function(){
        lenis || init();
    });

    // ── Public API — ⚠️ don't use window.Lenis, that's the class ──────
    window.lenisInstance = {
        stop: function(){
            lenis && lenis.stop();
        },
        start: function(){
            lenis && lenis.start();
        },
        // `opts.duration` is in **ms**, like jQuery.animate() — not Lenis' seconds.
        scrollTo: function(target, opts){
            if(!lenis) return;
            opts = opts || {};

            var duration = typeof opts.duration === 'undefined' ? SCROLL_DURATION : opts.duration;

            // Lenis clamps the target to `this.limit`, cached and refreshed by a debounced
            // ResizeObserver. If page height just changed (accordion, lazy image, popup closed)
            // the cache is stale and a near-bottom target gets clamped short — re-measure first.
            lenis.resize();

            lenis.scrollTo(target, Object.assign({}, opts, {
                // ⚠️ lerp must be falsy: Lenis only runs the timed tween when BOTH duration and
                // easing are set; otherwise scrollTo() inherits the instance lerp (0.08).
                lerp: false,
                duration: duration / 1000,
                easing: opts.easing || SWING
            }));
        },
        // raw Lenis instance (null while destroyed / on devices where Lenis is skipped) - for integrations
        // that need the event API, e.g. lenis.on('scroll', ScrollTrigger.update)
        instance: function(){
            return lenis;
        },
        destroy: destroy,
        reinit: function(){
            destroy();
            init();
        }
    };

})();
