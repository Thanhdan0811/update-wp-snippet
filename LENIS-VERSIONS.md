# Lenis: 3 builds and how they differ

| Folder | Lenis | On Mac (Safari + Chrome) | Use when |
|---|---|---|---|
| `lenis/` | 1.3.1 | Lenis on, lerp 0.08 | Old build, for comparison only |
| `lenis-newest-version/` | 1.3.30 | **Lenis off → native scroll** | Smoothest on Mac. Mac loses the "smooth" effect |
| `lenis-newest-mac/` | 1.3.30 | **Lenis on, tuned** | The client requires smooth scroll on Mac. Test build: Lenis on **every** device |

iPhone / iPad / Android: `lenis/` and `lenis-newest-version/` skip Lenis (native scroll). `lenis-newest-mac/` **runs Lenis on every device** for comparison; touch still scrolls natively because `syncTouch` is off, so Lenis only handles `scrollTo()` and `stop()`.
Each folder holds `lenis.min.js`, `custom-lenis.js` and `lenis.css` (`lenis/` has no css). Load all 3 files.

## 1. `lenis/` (1.3.1): bugs

- **Leaked globals** `t e i s o n r`: `lenis.min.js` is not wrapped in an IIFE. Any script that declares a top-level `const s`/`let e` makes Lenis throw *"Identifier 's' has already been declared"* across the whole site. Old code like `for(i=0;…)` overwrites `window.i` → `reinit()` breaks.
- **rAF loop always running**, even when the page is idle → wastes CPU/battery.
- No `lenis.css` → `stop()` does not block the scrollbar/keys, iframes swallow wheel events.
- `stopInertiaOnNavigate` and `respectReducedMotion` do not exist in 1.3.1 → ignored.
- On Mac: stutters in Safari, lags with a trackpad (see section 4).

## 2. `lenis-newest-version/` (1.3.30, Mac native)

Fixed compared to `lenis/`:
- No leaked globals, `autoRaf: true` → rAF only runs while scrolling, ships `lenis.css`.
- **Lenis off in every Mac browser** (`isMac` in `custom-lenis.js`). macOS scrolls at 120fps with its own inertia → avoids every limit in section 4.

Notes:
- On Mac `window.lenisInstance` is `undefined` (same as mobile). Code calling `lenisInstance.scrollTo()` needs a fallback (jQuery animate).
- `window.lenis` is also `undefined` → easy-popup skips `lenis.stop()` by itself, no error.

## 3. `lenis-newest-mac/` (1.3.30, Lenis on Mac)

A clone of `lenis-newest-version/`, differing in `custom-lenis.js`:

| Change | Why |
|---|---|
| Lenis is not skipped on any device (Mac, iPhone, iPad, Android) | Compare on every device; `lenisInstance` API available everywhere |
| `lerp: 0.12` on Mac (Windows keeps 0.08) | Mac trackpads already have inertia; 0.08 adds ~200ms of lag on top → feels "dragged". 0.12 tracks the finger closer and still feels smooth |
| Measures fps at init (Mac only): below 45Hz → `smoothWheel: false` | Safari Low Power Mode caps JS at 30fps → Lenis steps visibly. The wheel then goes native (the OS scrolls at full rate); Lenis stays alive, so `stop()`/`start()`/`scrollTo()` keep working |

How fps is measured: the **median** of the first 30 frames, so a few long frames while the page loads are not mistaken for Low Power Mode.
Limit: measured once at init. Turning Low Power Mode on mid-visit needs a reload to take effect.

`allowNestedScroll: true` is kept: removing it frees the main thread a bit, but any nested scroll area not listed in `prevent` would then scroll the page behind it. Remove it only once every nested scroll area of the project has `data-lenis-prevent`.

## 4. Remaining limits (no build fixes these while Lenis is on)

| Limit | How `newest-mac` handles it |
|---|---|
| Safari on 120Hz displays: JS only gets 60fps (WebKit bug 173434) → Lenis 60fps, native 120fps | **Cannot be fixed.** Still slightly less smooth than native |
| Safari Low Power Mode: 30fps | Switches the wheel to native automatically |
| Trackpad inertia applied twice | Reduced with lerp 0.12 |
| Lenis runs on the main thread: when heavy JS/images stall, the scroll stalls | Not fixable in the lib, see the checklist in section 5 |
| Pointer over an iframe → scroll stalls | `lenis.css` mitigates it partly |
| `position: fixed` jitters in Safari on Intel Macs (pre-M1) | Not fixable in the lib, see section 5 |

`position: sticky` works in all 3 builds (Lenis uses native scroll, not `transform`).

## 5. Project-side checklist (when using `newest-mac`)

- Sticky/fixed headers: **no `backdrop-filter`** (the most common cause of Safari scroll jank); add `will-change: transform` so Safari puts them on their own layer (less jitter on Intel Macs).
- No `background-attachment: fixed`.
- Images: `loading="lazy"`, `decoding="async"`, sized to their display size.
- Theme `scroll` listeners: `{passive: true}`, no layout reads (`getBoundingClientRect`, `offsetTop`) on every event. Prefer easy-scroll-trigger over ScrollSnooper (ScrollSnooper runs every instance every frame).
- With GSAP/ScrollTrigger: run Lenis on GSAP's ticker (`lenis.on('scroll', ScrollTrigger.update)`, `gsap.ticker.add(t => lenis.raf(t * 1000))`, `gsap.ticker.lagSmoothing(0)`) and turn off `autoRaf`.
- CSS `scroll-behavior: smooth` on `html` **does not affect** 1.3.30 (Lenis scrolls with `behavior: 'instant'`).

## 6. Testing

Serve the folder (`npx serve .`), open `lenis-test.html`, pick a build with the buttons in the sticky header or `?v=old|new|mac`.

On a Mac (Safari and Chrome, trackpad and mouse):
1. `?v=new` → the "Lenis" row says *skipped on this device → native*.
2. `?v=mac` → *running*, lerp 0.12, "Wheel" = Lenis. Scroll with the trackpad and compare "Lag target → current" with `?v=old` (0.08).
3. Turn on Low Power Mode, **reload** `?v=mac` → "Actual rAF" ~30Hz, "Wheel" = *native (low fps)*.
4. Open a popup that calls `lenis.stop()` → the page behind must not scroll (also in low-fps native mode).

On iPhone / iPad / Android: `?v=mac` → the panel says *running* (the other two say *skipped*). Swipes still scroll natively; check that popups lock the page and that `scrollTo()` works.

Checked on Windows (headless Chrome, Mac Safari user agent): `old` runs Lenis at 0.08, `new` skips it, `mac` runs Lenis at 0.12. The fps guard was checked with a fake rAF (30/60/120Hz, and 60Hz with load-time stalls). **Not yet tested on a real Mac.**
