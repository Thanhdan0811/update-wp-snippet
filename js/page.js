/*
 * Builds the identical heavy test page for both libraries.
 * 10 sections, each = one scroll-driven effect scene (transform + blur, all driven by the lib under test)
 * followed by a grid of cards.
 * Query params: ?n=600 (cards) &d=20 (benchmark s) &auto=1 &img=0 (no images) &imgs=12 &fx=0 (no scenes)
 */
;(function(){
    'use strict';
    const B = window.Bench;
    // old lib exposes window.ScrollSnooper, new lib window.EasyScrollTrigger (same API)
    const Lib = window.EasyScrollTrigger || window.ScrollSnooper;
    const q = new URLSearchParams(location.search);
    const N = +q.get('n') || 600;
    const FX = q.get('fx') !== '0';
    const IMGS = q.get('img') === '0' ? 0 : +q.get('imgs') || 12;
    const clamp = v => Math.min(1, Math.max(0, v));
    const app = document.getElementById('app');
    const nav = document.getElementById('chapter-nav');
    const instances = [];

    // seeded PRNG (mulberry32): both pages get the exact same "random" layout and churn
    let seed = 42;
    const rand = () => {
        seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };

    // page callbacks are timed so the harness can subtract them from the lib's own cost
    const timed = fn => d => {
        const s = performance.now();
        try{ fn(d); }finally{ B.cbTime += performance.now() - s; }
    };
    const add = cfg => {
        ['onScroll', 'onEnter', 'onLeave', 'onChange', 'onFound'].forEach(k => { if(cfg[k]) cfg[k] = timed(cfg[k]); });
        return instances.push(Lib.create(cfg)) - 1;
    };

    // eager + decoding=sync is the heaviest case; without the files the CSS gradient behind shows
    const img = (k, cls = '') => IMGS
        ? `<img class="${cls}" src="images/heavy-${String(k % IMGS).padStart(2, '0')}.png" decoding="sync" loading="eager" alt="">`
        : `<div class="${cls} ph" style="--k:${k}"></div>`;
    const pinned = (vh, inner) => `<div class="track" style="height:${vh}vh"><div class="stage">${inner}</div></div>`;
    // progress of a pinned scene: 0 when its stage sticks, 1 when it un-sticks.
    // progressOutOfView + clamp: the scene already shows its p=0 state while scrolling in (no jump at pin time);
    // skipped when the clamped value didn't change, so off-screen scenes cost nothing per frame.
    const pin = (sec, onScroll, extra = {}) => {
        let last;
        return add({
            trigger: sec.querySelector('.track'), start: 'top top', end: 'bottom bottom', progressOutOfView: true, ...extra,
            onScroll: d => {
                const p = clamp(d.progress);
                if(p === last) return;
                last = p;
                onScroll({...d, progress: p});
            }
        });
    };
    const $$ = (root, s) => [...root.querySelectorAll(s)];

    /* ---------- the 10 scenes ---------- */
    const SCENES = [
        {
            name: 'Zoom + blur', desc: 'One pinned image scales, rotates and blurs; letters scatter with their own blur.',
            html: c => pinned(260, `${img(c, 'fx-full')}<h3 class="fx-title">${[...'SCROLL SNOOPER'].map(ch => `<span>${ch === ' ' ? '&nbsp;' : ch}</span>`).join('')}</h3>`),
            bind: sec => {
                const im = sec.querySelector('.fx-full'), letters = $$(sec, '.fx-title span'), mid = letters.length / 2;
                pin(sec, d => {
                    const p = d.progress;
                    im.style.transform = `scale(${1 + p * .9}) rotate(${p * 10}deg)`;
                    im.style.filter = `blur(${p * 16}px) saturate(${1 + p * 2})`;
                    letters.forEach((l, i) => {
                        const o = i - mid;
                        l.style.transform = `translate3d(${o * p * 70}px,${Math.sin(i + p * 6) * 60 * p}px,0) rotate(${o * p * 25}deg)`;
                        l.style.filter = `blur(${p * 8}px)`;
                    });
                });
            }
        },
        {
            // full-width pinned section whose long track of frames runs right -> left on vertical scroll
            name: 'Scroll frames (horizontal)', desc: 'Full-width pinned section: a long row of frames runs right to left; each frame turns, scales and blurs by its distance from the center, its image has its own parallax.',
            full: true,
            html: c => pinned(500, `<div class="sframes__track">${Array.from({length: 8}, (_, k) => `
                <article class="sframe"><span class="sframe__no">${String(k + 1).padStart(2, '0')}</span>
                    <div class="sframe__media">${img(c * 8 + k, 'sframe__img')}</div>
                    <h3>Frame ${k + 1}: ${['Discover', 'Design', 'Build', 'Measure', 'Scroll', 'Snoop', 'Observe', 'Ship'][k]}</h3>
                    <p>${text(k * 5)}</p></article>`).join('')}</div>
                <div class="sframes__hud"><b class="sframes__count">01 / 08</b><i><s></s></i></div>`),
            bind: sec => {
                const track = sec.querySelector('.sframes__track'), frames = $$(sec, '.sframe');
                const imgs = $$(sec, '.sframe__img'), count = sec.querySelector('.sframes__count'), bar = sec.querySelector('.sframes__hud s');
                let span = 0, w = 0, x0 = 0, fw = 0; // cached layout, re-read after resize
                B.listen('resize', () => span = 0);
                pin(sec, d => {
                    if(!span){
                        span = track.scrollWidth - innerWidth;
                        w = frames[1].offsetLeft - frames[0].offsetLeft;
                        x0 = frames[0].offsetLeft;
                        fw = frames[0].offsetWidth;
                    }
                    const p = d.progress, x = -p * span;
                    track.style.transform = `translate3d(${x}px,0,0)`;
                    frames.forEach((f, i) => {
                        const dist = (x0 + i * w + fw / 2 + x - innerWidth / 2) / innerWidth; // ~-1..1 around center
                        const a = Math.min(1, Math.abs(dist)), dc = Math.max(-1, Math.min(1, dist));
                        f.style.transform = `perspective(1200px) rotateY(${dc * -30}deg) scale(${1 - a * .2})`;
                        f.style.filter = `blur(${a * 8}px)`;
                        f.style.opacity = 1 - a * .5;
                        imgs[i].style.transform = `translate3d(${dc * -25}%,0,0) scale(1.4)`;
                    });
                    count.textContent = `${String(Math.round(p * (frames.length - 1)) + 1).padStart(2, '0')} / ${String(frames.length).padStart(2, '0')}`;
                    bar.style.transform = `scaleX(${p})`;
                });
            }
        },
        {
            name: 'Rack focus depth', desc: '6 image layers at different speeds; the sharp focus travels from front to back.',
            html: c => pinned(260, Array.from({length: 6}, (_, k) => `<div class="layer" style="--i:${k}">${img(c + k)}</div>`).join('')),
            bind: sec => {
                const layers = $$(sec, '.layer');
                pin(sec, d => {
                    const p = d.progress;
                    layers.forEach((l, k) => {
                        l.style.transform = `translate3d(${(k - 2.5) * p * 90}px,${(1 - p) * k * 110 - k * 40}px,0) scale(${1 + k * .12 * p})`;
                        l.style.filter = `blur(${Math.abs(k - p * 5) * 3}px)`;
                    });
                });
            }
        },
        {
            name: 'Word reveal', desc: '160 words, one instance each: opacity, rise and un-blur as they cross the viewport.',
            html: () => `<p class="words">${Array.from({length: 160}, (_, k) => `<span>${'scroll snooper observer reads every frame and blurs transforms paints layers'.split(' ')[k % 11]}</span>`).join(' ')}</p>`,
            bind: sec => $$(sec, '.words span').forEach(w => add({
                trigger: w, start: 'top 90%', end: 'top 55%', progressOutOfView: true,
                onScroll: d => {
                    const p = clamp(d.progress);
                    w.style.opacity = .1 + p * .9;
                    w.style.transform = `translate3d(0,${(1 - p) * 30}px,0)`;
                    w.style.filter = `blur(${(1 - p) * 10}px)`;
                }
            }))
        },
        {
            name: '3D flip tiles', desc: '12 tiles, one instance each: rotate in 3D and blur at the edges of the viewport.',
            html: c => `<div class="flip">${Array.from({length: 12}, (_, k) => `<div class="flip__tile">${img(c * 12 + k)}</div>`).join('')}</div>`,
            bind: sec => $$(sec, '.flip__tile').forEach((t, i) => add({
                trigger: t, visibility: true,
                onScroll: d => {
                    const p = d.progress - .5;
                    t.style.transform = `perspective(800px) rotateX(${p * -110}deg) rotateY(${p * (i % 2 ? 40 : -40)}deg) scale(${.7 + d.visibility.proportion * .3})`;
                    t.style.filter = `blur(${Math.abs(p) * 14}px)`;
                }
            }))
        },
        {
            name: 'Circle reveal', desc: 'clip-path circle grows with progress while the image inside un-blurs and zooms out.',
            html: c => pinned(240, `<div class="clip">${img(c + 3, 'clip__img')}</div><output class="clip__pct">0%</output>`),
            bind: sec => {
                const clip = sec.querySelector('.clip'), im = sec.querySelector('.clip__img'), out = sec.querySelector('.clip__pct');
                pin(sec, d => {
                    const p = d.progress;
                    clip.style.clipPath = `circle(${p * 75}% at 50% 50%)`;
                    im.style.transform = `scale(${1.6 - p * .6})`;
                    im.style.filter = `blur(${(1 - p) * 24}px)`;
                    out.textContent = `${Math.round(p * 100)}%`;
                });
            }
        },
        {
            name: 'Tiles converge', desc: '80 tiles fly in from seeded random offsets, each blurred until it lands.',
            html: () => pinned(260, `<div class="tiles">${Array.from({length: 80}, () =>
                `<i data-x="${(rand() - .5) * 1600}" data-y="${(rand() - .5) * 1000}" data-r="${(rand() - .5) * 360}" data-d="${rand() * .4}"></i>`).join('')}</div>`),
            bind: sec => {
                const tiles = $$(sec, '.tiles i').map(t => ({t, x: +t.dataset.x, y: +t.dataset.y, r: +t.dataset.r, d: +t.dataset.d}));
                pin(sec, d => tiles.forEach(o => {
                    const k = 1 - clamp((d.progress - o.d) / .5);
                    o.t.style.transform = `translate3d(${o.x * k}px,${o.y * k}px,0) rotate(${o.r * k}deg) scale(${1 + k})`;
                    o.t.style.filter = `blur(${k * 14}px)`;
                    o.t.style.opacity = 1 - k * .8;
                }));
            }
        },
        {
            name: 'Glass lenses', desc: '5 backdrop-filter blur lenses sweep across a full image (backdrop blur is very expensive).',
            html: c => pinned(240, `${img(c + 5, 'fx-full')}${Array.from({length: 5}, (_, k) => `<div class="lens" style="--i:${k}"></div>`).join('')}`),
            bind: sec => {
                const lenses = $$(sec, '.lens');
                pin(sec, d => lenses.forEach((l, k) => {
                    const p = d.progress * 1.6 - k * .15;
                    l.style.transform = `translate3d(${(p - .3) * innerWidth}px,${Math.sin(p * 6 + k) * 160}px,0) rotate(${p * 180}deg)`;
                }));
            }
        },
        {
            name: 'Scroll reader', desc: 'Reads scroll position, direction and velocity every frame; marquees blur with speed.',
            html: () => pinned(220, `<div class="reader"><div><b data-k="y">0</b><small>scrollY</small></div><div><b data-k="p">0</b><small>progress</small></div>
                <div><b data-k="dir">↓</b><small>direction</small></div><div><b data-k="v">0</b><small>px/frame</small></div><div><b data-k="vis">0</b><small>visible px</small></div></div>
                ${[0, 1, 2].map(k => `<div class="marquee" style="--i:${k}">${'SCROLL · SNOOPER · OBSERVER · '.repeat(8)}</div>`).join('')}`),
            bind: sec => {
                const val = k => sec.querySelector(`[data-k="${k}"]`), rows = $$(sec, '.marquee');
                const [y, p, dir, v, vis] = ['y', 'p', 'dir', 'v', 'vis'].map(val);
                let lastY = scrollY;
                pin(sec, d => {
                    const sy = scrollY, vel = sy - lastY;
                    lastY = sy;
                    y.textContent = Math.round(sy);
                    p.textContent = d.progress.toFixed(3);
                    dir.textContent = d.direction < 0 ? '↓' : '↑';
                    v.textContent = Math.round(vel);
                    vis.textContent = Math.round(d.visibility.pixel);
                    rows.forEach((r, k) => {
                        r.style.transform = `translate3d(${(k % 2 ? 1 : -1) * (sy * (.4 + k * .2) % 1200)}px,0,0) skewX(${vel * -.6}deg)`;
                        r.style.filter = `blur(${Math.min(20, Math.abs(vel) * .5)}px)`;
                    });
                }, {visibility: true});
            }
        },
        {
            name: 'Stacking cards', desc: 'Sticky cards stack; each shrinks, darkens and blurs as the next one slides over it.',
            html: c => `<div class="stack">${Array.from({length: 6}, (_, k) => `<div class="stack__card" style="--i:${k}">${img(c * 6 + k)}<h3>Card ${k + 1}</h3></div>`).join('')}</div>`,
            bind: sec => {
                const cards = $$(sec, '.stack__card');
                cards.slice(0, -1).forEach((card, i) => add({
                    trigger: cards[i + 1], start: 'top bottom', end: 'top 15%', progressOutOfView: true,
                    onScroll: d => {
                        const p = clamp(d.progress);
                        card.style.transform = `scale(${1 - p * .12}) translate3d(0,${-p * 30}px,0)`;
                        card.style.filter = `blur(${p * 8}px) brightness(${1 - p * .5})`;
                    }
                }));
            }
        }
    ];

    /* ---------- DOM ---------- */
    const words = 'scroll snooper observer progress viewport parallax layout frame paint composite trigger marker visible enter leave'.split(' ');
    const text = i => Array.from({length: 14 + i % 17}, (_, k) => words[(i * 7 + k * 3) % words.length]).join(' ');
    const per = Math.ceil(N / SCENES.length);
    let html = '', navHtml = '';
    SCENES.forEach((s, c) => {
        navHtml += `<a href="#ch-${c}">${String(c + 1).padStart(2, '0')}</a>`;
        html += `<section class="chapter" id="ch-${c}" style="--hue:${c * 36}">
            <header class="chapter__head"><h2>${c + 1}. ${s.name}</h2><p>${s.desc}</p><div class="chapter__bar"><span></span></div></header>
            ${FX ? `<div class="scene${s.full ? " scene--full" : ""}">${s.html(c)}</div>` : ''}
            <div class="grid">`;
        for(let k = 0, i = c * per; k < per && i < N; k++, i++){
            html += `<article class="card card--h${i % 5}">
                <div class="card__media">${img(i, 'card__layer l1')}<div class="card__layer l2"></div><div class="card__layer l3"></div></div>
                <div class="card__body"><h3>#${i}</h3><p>${text(i)}</p><div class="bar"><span></span></div><output>0%</output></div></article>`;
        }
        html += `</div><div class="spacer"></div></section>`;
    });
    app.insertAdjacentHTML('beforeend', html);
    nav.innerHTML = navHtml;
    const cards = $$(app, '.card');
    const chapters = $$(app, '.chapter');
    const navLinks = [...nav.children];

    /* ---------- instances ---------- */
    const t0 = performance.now();
    if(FX) SCENES.forEach((s, c) => s.bind(chapters[c]));
    cards.forEach((card, i) => {
        const [l1, l2, l3] = card.querySelectorAll('.card__layer');
        const bar = card.querySelector('.bar span'), out = card.querySelector('output');
        add({ // full-range parallax + visibility; markers on 2, progressOutOfView on every 10th
            trigger: card, visibility: true, markers: i < 2, progressOutOfView: i % 10 === 0,
            onEnter: () => { card.classList.add('is-in'); B.count('enter'); },
            onLeave: () => { card.classList.remove('is-in'); B.count('leave'); },
            onScroll: d => {
                B.count('scroll');
                const p = d.progress - .5, v = d.visibility.proportion;
                l1.style.transform = `translate3d(0,${p * 120}px,0) scale(${1.1 + v * .15})`;
                l1.style.filter = `blur(${(1 - v) * 10}px)`;
                l2.style.transform = `translate3d(${p * -60}px,${p * 60}px,0) rotate(${p * 20}deg)`;
                l3.style.opacity = v;
                bar.style.transform = `scaleX(${clamp(d.progress)})`;
                out.textContent = `${Math.round(clamp(d.progress) * 100)}% · ${d.direction > 0 ? '↑' : '↓'}`;
            }
        });
        add({trigger: card, start: 'top 85%', end: 'center 40%', onScroll: d => card.style.setProperty('--reveal', clamp(d.progress))});
        if(i % 3 === 0) add({trigger: card, start: 'top 120px', end: 'bottom 80px', onEnter: () => card.classList.add('is-pinned-zone'), onLeave: () => card.classList.remove('is-pinned-zone')});
    });
    chapters.forEach(ch => {
        const bar = ch.querySelector('.chapter__bar span');
        add({trigger: ch, start: 'top top', end: 'bottom bottom', progressOutOfView: true, onScroll: d => bar.style.transform = `scaleX(${clamp(d.progress)})`});
    });
    add({
        trigger: document.querySelectorAll('.chapter'), isGetTheMostVisible: true,
        onChange: d => {
            B.count('change');
            navLinks.forEach((a, k) => a.classList.toggle('is-active', k === d.mostVisible.index));
        }
    });
    add({trigger: cards, isGetTheMostVisible: true, atLeastPixel: 100, onFound: d => document.getElementById('focus-card').textContent = `#${d.index}`});
    B.initTime = performance.now() - t0;
    B.instances = instances.length;

    // switch pages with the same test params
    document.querySelectorAll('.keep-query').forEach(a => a.search = location.search);

    /* ---------- extra stress during the benchmark (seeded, identical on both pages) ---------- */
    let timers = [];
    window.addEventListener('bench:start', () => {
        seed = 7;
        // 150 create/destroy per second
        timers.push(setInterval(() => {
            for(let k = 0; k < 30; k++){
                const card = cards[rand() * cards.length | 0];
                const idx = add({trigger: card, start: 'top bottom', end: 'bottom 50%', onScroll: d => card.style.setProperty('--churn', d.progress)});
                setTimeout(() => instances[idx].destroy(), 150);
            }
        }, 200));
        // layout shifts without scrolling
        const spacers = $$(app, '.spacer');
        timers.push(setInterval(() => spacers[rand() * spacers.length | 0].classList.toggle('is-open'), 300));
        // synchronous helpers on 300 cards every 100ms
        timers.push(setInterval(() => {
            const s = performance.now();
            for(let k = 0; k < 300; k++){
                const c = cards[rand() * cards.length | 0];
                Lib.isInViewport(c, .5);
                Lib.visibility(c);
            }
            Lib.getTheMostVisible(chapters);
            B.helperTime += performance.now() - s;
        }, 100));
    });
    window.addEventListener('bench:end', () => {
        timers.forEach(clearInterval);
        timers = [];
        $$(app, '.spacer.is-open').forEach(s => s.classList.remove('is-open'));
    });
})();
