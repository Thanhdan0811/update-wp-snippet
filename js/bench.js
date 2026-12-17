/*
 * Benchmark harness, loaded BEFORE the library.
 *
 * Core metric = LIB OVERHEAD: main-thread JS the library itself runs, page callbacks excluded.
 *   overhead = (time inside the lib's rAF callbacks − time inside page callbacks)
 *            + time inside the lib's window scroll/resize listeners
 *            + time inside IntersectionObserver callbacks (new lib)
 * Forced layouts the lib triggers (reading layout after a callback wrote styles) happen inside
 * the lib's own reads, so they count as lib overhead too.
 */
;(function(){
    'use strict';
    const raf = window.requestAnimationFrame.bind(window);
    const now = () => performance.now();
    const q = new URLSearchParams(location.search);
    const lib = document.documentElement.dataset.lib; // "old" | "new"
    const DURATION = (+q.get('d') || 20) * 1000;
    const KEY = l => `ss-bench2-${l}`;

    const B = window.Bench = {
        lib, raf,
        rafTime: 0, rafFrames: 0, cbTime: 0, ioTime: 0, listenerTime: 0, helperTime: 0,
        initTime: 0, instances: 0, counts: {}, running: false,
        count(k){ this.counts[k] = (this.counts[k] || 0) + 1; },
        overhead(){ return this.rafTime - this.cbTime + this.listenerTime + this.ioTime; }
    };
    const timeInto = (key, fn) => function(...args){
        const s = now();
        try{ return fn.apply(this, args); }finally{ B[key] += now() - s; }
    };

    // 1) frame callbacks the library schedules (our own loops use B.raf, not counted)
    window.requestAnimationFrame = cb => raf(timeInto('rafTime', t => {
        B.rafFrames++;
        cb(t);
    }));
    // 2) the library's window scroll/resize listeners (the page uses B.listen, not counted)
    const addEL = window.addEventListener.bind(window), removeEL = window.removeEventListener.bind(window);
    const wrapped = new WeakMap();
    B.listen = addEL;
    window.addEventListener = (type, fn, opt) => {
        if((type === 'scroll' || type === 'resize') && typeof fn === 'function'){
            if(!wrapped.has(fn)) wrapped.set(fn, timeInto('listenerTime', fn));
            return addEL(type, wrapped.get(fn), opt);
        }
        return addEL(type, fn, opt);
    };
    window.removeEventListener = (type, fn, opt) => removeEL(type, wrapped.get(fn) || fn, opt);
    // 3) IntersectionObserver callbacks (only the new lib uses it)
    if(window.IntersectionObserver){
        const IO = window.IntersectionObserver;
        window.IntersectionObserver = class extends IO {
            constructor(cb, opt){ super(timeInto('ioTime', cb), opt); }
        };
    }

    let longTasks = [];
    try{
        new PerformanceObserver(list => longTasks.push(...list.getEntries())).observe({type: 'longtask', buffered: true});
    }catch(e){}

    const percentile = (arr, p) => {
        if(!arr.length) return 0;
        const s = [...arr].sort((a, b) => a - b);
        return s[Math.max(0, Math.ceil(p / 100 * s.length) - 1)];
    };
    console.assert(percentile([4, 1, 3, 2], 50) === 2 && percentile([4, 1, 3, 2], 100) === 4, 'percentile self-check');

    /* ---------- frame loop + live HUD ---------- */
    let frames = [], idle = [], sampling = false, last = now(), secStart = last, frameCountSec = 0, ohAtSec = 0;
    const live = {fps: 0, oh: 0};
    const loop = () => {
        const t = now(), dt = t - last;
        last = t;
        if(B.running) frames.push(dt);
        if(sampling) idle.push(dt);
        frameCountSec++;
        if(t - secStart >= 1000){
            live.fps = Math.round(frameCountSec * 1000 / (t - secStart));
            live.oh = (B.overhead() - ohAtSec) / frameCountSec;
            ohAtSec = B.overhead();
            secStart = t;
            frameCountSec = 0;
            renderLive();
        }
        raf(loop);
    };
    raf(loop);

    const $ = id => document.getElementById(id);
    const fmt = (v, d = 1) => (+v).toLocaleString(undefined, {maximumFractionDigits: d, minimumFractionDigits: d});
    const renderLive = () => {
        if(!$('hud-live')) return;
        $('hud-live').innerHTML = `
            <div><b>${live.fps}</b><small>FPS</small></div>
            <div><b>${fmt(live.oh, 2)}</b><small>lib overhead ms/frame</small></div>
            <div><b>${B.instances.toLocaleString()}</b><small>instances · init ${fmt(B.initTime, 0)}ms</small></div>`;
    };

    /* ---------- auto-scroll benchmark ---------- */
    B.run = () => {
        if(B.running) return;
        window.scrollTo(0, 0);
        $('hud-status').textContent = 'Measuring idle refresh rate…';
        idle = [];
        sampling = true;
        setTimeout(() => {
            sampling = false;
            const refresh = percentile(idle.slice(2), 50) || 16.67; // monitor frame interval (60/120/144Hz)
            const max = document.documentElement.scrollHeight - innerHeight;
            frames = [];
            longTasks = [];
            B.counts = {};
            B.helperTime = 0;
            const start = {
                raf: B.rafTime, cb: B.cbTime, io: B.ioTime, ls: B.listenerTime, oh: B.overhead(), rafFrames: B.rafFrames
            };
            B.running = true;
            window.dispatchEvent(new Event('bench:start'));
            const t0 = now();
            const step = () => {
                const p = (now() - t0) / DURATION; // rAF timestamps can precede t0
                if(p >= 1) return finish(now() - t0, refresh, start);
                window.scrollTo(0, (p < .5 ? p * 2 : 2 - p * 2) * max); // down, then back up
                $('hud-status').textContent = `Running… ${Math.round(p * 100)}% — don't touch the tab`;
                raf(step);
            };
            raf(step);
        }, 1000);
    };

    const finish = (elapsed, refresh, s) => {
        B.running = false;
        window.dispatchEvent(new Event('bench:end'));
        const f = frames.slice(1);
        const expected = elapsed / refresh;                                       // frames a perfect run shows
        const missed = f.reduce((a, d) => a + Math.max(0, Math.round(d / refresh) - 1), 0);
        const overhead = B.overhead() - s.oh;
        const r = {
            lib, date: new Date().toLocaleString(), params: location.search, viewport: `${innerWidth}×${innerHeight}`,
            instances: B.instances, init: B.initTime, refresh,
            overhead, ohPerFrame: overhead / expected, ohBudget: overhead / expected / refresh * 100,
            dropped: missed / expected * 100, p95: percentile(f, 95), p99: percentile(f, 99), max: Math.max(0, ...f),
            fps: f.length * 1000 / elapsed,
            rafTime: B.rafTime - s.raf, cbTime: B.cbTime - s.cb, ioTime: B.ioTime - s.io, listenerTime: B.listenerTime - s.ls,
            rafFrames: B.rafFrames - s.rafFrames,
            longTasks: longTasks.length, longTaskMs: longTasks.reduce((a, t) => a + t.duration, 0),
            helper: B.helperTime,
            scroll: B.counts.scroll || 0, enter: B.counts.enter || 0, leave: B.counts.leave || 0, change: B.counts.change || 0
        };
        localStorage.setItem(KEY(lib), JSON.stringify(r));
        $('hud-status').textContent = `Done ✔ ${lib === 'old' ? 'Now run the NEW page.' : 'Now run the OLD page.'}`;
        renderResults();
        document.body.classList.remove('hud-collapsed'); // show the result, also on mobile
        window.scrollTo(0, 0);
    };

    /* ---------- comparison ---------- */
    const HEADLINES = [
        ['ohPerFrame', 'Lib overhead per frame', 'ms', 2, 'JS the library itself runs per frame, page callbacks excluded. The pure library cost.'],
        ['ohBudget', 'Share of the frame budget', '%', 1, 'Lib overhead as a share of one frame. The rest is what is left for your page to paint.'],
        ['dropped', 'Dropped frames', '%', 1, 'Vsyncs missed while scrolling. This is what users feel as jank.'],
        ['p95', 'p95 frame time', 'ms', 1, '95% of frames were at least this fast.']
    ];
    const DETAILS = [
        ['Total lib overhead (ms)', 'overhead', 0], ['  in rAF (minus callbacks)', r => r.rafTime - r.cbTime, 0],
        ['  in scroll/resize listeners', 'listenerTime', 1], ['  in IntersectionObserver', 'ioTime', 1],
        ['Page callbacks (ms)', 'cbTime', 0], ['Lib rAF frames', 'rafFrames', 0],
        ['Avg FPS', 'fps', 1], ['p99 frame (ms)', 'p99', 1], ['Max frame (ms)', 'max', 1],
        ['Long tasks', 'longTasks', 0], ['Long task total (ms)', 'longTaskMs', 0],
        ['Sync helpers (ms)', 'helper', 1], ['Init (ms)', 'init', 0], ['Instances', 'instances', 0],
        ['Refresh interval (ms)', 'refresh', 2], ['Viewport', 'viewport'], ['Params', 'params']
    ];
    // [label, value, decimals, tolerance (null = informational, no check)]
    const COUNTS = [
        ['onScroll per lib frame', r => r.scroll / Math.max(1, r.rafFrames), 1, .1],
        ['onScroll total', r => r.scroll, 0, null],
        ['Lib frames rendered', r => r.rafFrames, 0, null],
        ['onEnter', r => r.enter, 0, .03], ['onLeave', r => r.leave, 0, .03], ['mostVisible onChange', r => r.change, 0, .03]
    ];

    const ratio = (o, n) => {
        if(!o && !n) return '≈ same';
        if(Math.abs(o - n) / Math.max(o, n) < .05) return '≈ same';
        return n < o ? `<span class="good">NEW ${fmt(o / Math.max(n, 1e-3))}× lower</span>`
            : `<span class="bad">NEW ${fmt(n / Math.max(o, 1e-3))}× higher</span>`;
    };

    const renderResults = () => {
        const old = JSON.parse(localStorage.getItem(KEY('old')) || 'null');
        const neu = JSON.parse(localStorage.getItem(KEY('new')) || 'null');
        const runs = {old, new: neu};
        let out = '';

        if(old && neu){
            const o = old.ohPerFrame, n = neu.ohPerFrame;
            const same = Math.abs(o - n) / Math.max(o, n, 1e-9) < .05;
            out += `<div class="verdict ${same ? '' : n < o ? 'good' : 'bad'}">
                ${same ? 'Both libraries do about the same work per frame'
                    : n < o ? `NEW does <b>${fmt(o / Math.max(n, 1e-3))}×</b> less library work per frame`
                    : `NEW does <b>${fmt(n / Math.max(o, 1e-3))}×</b> MORE library work per frame`}
                <small>${fmt(old.ohPerFrame, 2)} ms → ${fmt(neu.ohPerFrame, 2)} ms
                (${fmt(old.ohBudget)}% → ${fmt(neu.ohBudget)}% of each ${fmt(old.refresh)} ms frame) ·
                dropped frames ${fmt(old.dropped)}% → ${fmt(neu.dropped)}%</small></div>`;
            if(old.params !== neu.params || old.viewport.split('×')[0] !== neu.viewport.split('×')[0] || old.instances !== neu.instances){
                out += `<p class="warn">⚠ The two runs used different settings (params / screen width / instances). Rerun both the same way.</p>`;
            }
        }else{
            out += `<p class="verdict">Run the benchmark on <b>both</b> pages to see the comparison. (${old ? 'OLD ✔' : 'OLD —'} · ${neu ? 'NEW ✔' : 'NEW —'})</p>`;
        }

        const maxOf = k => Math.max(old ? old[k] : 0, neu ? neu[k] : 0) || 1;
        out += HEADLINES.map(([k, label, unit, d, help]) => `
            <div class="metric">
                <div class="metric__head"><b>${label}</b>${old && neu ? ratio(old[k], neu[k]) : ''}</div>
                <small>${help} Lower is better.</small>
                ${['old', 'new'].map(l => `<div class="barrow barrow--${l}"><span>${l.toUpperCase()}</span>
                    <i><s style="width:${runs[l] ? runs[l][k] / maxOf(k) * 100 : 0}%"></s></i>
                    <em>${runs[l] ? fmt(runs[l][k], d) + ' ' + unit : '—'}</em></div>`).join('')}
            </div>`).join('');

        // same behavior? callback counts should match closely
        out += `<h4>Same behavior? (callback counts)</h4><table><tr><th></th><th class="old">OLD</th><th class="new">NEW</th><th></th></tr>
            ${COUNTS.map(([label, get, d, tol]) => {
                const o = old && get(old), n = neu && get(neu);
                const ok = old && neu && tol !== null ? Math.abs(o - n) <= Math.max(2, tol * Math.max(o, n)) : null;
                return `<tr><td>${label}</td><td>${old ? fmt(o, d) : '—'}</td><td>${neu ? fmt(n, d) : '—'}</td>
                    <td>${ok === null ? '' : ok ? '<span class="good">✓</span>' : '<span class="bad">≠</span>'}</td></tr>`;
            }).join('')}</table>
            <p class="hud__meta">onScroll total depends on how many frames each lib managed to render: the faster lib updates more often,
                so it calls onScroll more. Compare it per lib frame. Small gaps are timing noise.</p>`;

        out += `<details><summary>Raw numbers</summary><table>
            <tr><th></th><th class="old">OLD</th><th class="new">NEW</th></tr>
            ${DETAILS.map(([label, k, d]) => {
                const v = r => !r ? '—' : typeof k === 'function' ? fmt(k(r), d) : typeof r[k] === 'number' ? fmt(r[k], d) : (r[k] || '∅');
                return `<tr><td>${label}</td><td>${v(old)}</td><td>${v(neu)}</td></tr>`;
            }).join('')}</table>
            <p class="hud__meta">old: ${old ? old.date : 'not run'} · new: ${neu ? neu.date : 'not run'}</p></details>`;

        $('hud-results').innerHTML = out;
    };

    document.addEventListener('DOMContentLoaded', () => {
        $('hud-run').addEventListener('click', B.run);
        $('hud-clear').addEventListener('click', () => {
            localStorage.removeItem(KEY('old'));
            localStorage.removeItem(KEY('new'));
            renderResults();
        });
        $('hud-toggle').addEventListener('click', () => document.body.classList.toggle('hud-collapsed'));
        $('hud-duration').textContent = DURATION / 1000;
        // phones: HUD is a bottom sheet, start collapsed so the page stays visible
        if(matchMedia('(max-width:760px)').matches) document.body.classList.add('hud-collapsed');
        renderResults();
        renderLive();
        if(q.get('auto')) addEL('load', () => setTimeout(B.run, 1000));
    });
})();
