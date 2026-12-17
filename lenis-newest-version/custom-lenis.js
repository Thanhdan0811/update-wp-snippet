(function(){

    // ── Salient's exact device detection, Safari removed ──────────────
    var isIos = /iPod|iPhone|iPad/.test(navigator.userAgent);
    var isMacTouch = /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 2;
    var isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|Windows Phone/i.test(navigator.userAgent);
    // macOS (all browsers): Safari caps JS frames at 60fps (30 in Low Power Mode) and trackpads
    // already send inertia, so Lenis only adds lag on top — native scroll is smoother there.
    var isMac = /Macintosh/.test(navigator.userAgent);

    if(isIos || isMacTouch || isMobile || isMac) return; // mirrors: s || o || e, plus Mac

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
            lerp: 0.08,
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
