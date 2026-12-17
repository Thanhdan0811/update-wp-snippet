# Library tests — Scroll trigger, Lenis, Carousels

Bộ trang test tĩnh (HTML/CSS/JS thuần, không build) để so sánh các thư viện JS dùng trong theme WordPress trước khi thay thế:

| Phần | So sánh | Trang |
|---|---|---|
| 1. Scroll trigger | ScrollSnooper v2.1.0 (cũ) ↔ Easy Scroll Trigger v1.0.0 (mới) | `old.html`, `new.html` |
| 2. Lenis (smooth scroll) | 3 build Lenis trên macOS / Safari / mobile | `lenis-test.html` |
| 3. Carousel | Flickity ↔ Embla, Flickity ↔ Swiper | `flickity-replace/index.html`, `flickity-replace/swiper.html` |
| 4. Fancybox | Bản vendor cũ (chưa có trang demo) | `fancybox/old/` |

`index.html` là trang chủ, có tab dẫn tới từng phần.

---

## Cách chạy

Yêu cầu: trình duyệt + Node.js (chỉ để chạy server tĩnh và tạo ảnh test).

```bash
# 1. (Lần đầu) tạo ảnh nặng cho phần Scroll trigger -> images/heavy-XX.png
node scripts/generate-images.js

# 2. Chạy server tĩnh tại thư mục gốc
npx serve .

# 3. Mở URL server in ra (vd. http://localhost:3000) -> index.html
```

Phải chạy qua http, không mở bằng `file://`: kết quả benchmark lưu trong `localStorage` theo origin, và một số module (Swiper ESM) không load được qua `file://`.

---

## 1. Scroll trigger: ScrollSnooper vs Easy Scroll Trigger

**Mục đích:** chứng minh `new-lib/easy-scroll-trigger.js` thay được `old-lib/scroll-snooper.min.js` (cùng API) mà tốn ít JS trên main thread hơn.

| File | Vai trò |
|---|---|
| `old.html` | Trang test load ScrollSnooper (cũ) |
| `new.html` | Trang y hệt, load Easy Scroll Trigger (mới) |
| `old-lib/scroll-snooper.min.js` | Thư viện cũ, expose `window.ScrollSnooper` |
| `new-lib/easy-scroll-trigger.js` | Thư viện mới, cùng API, expose `window.EasyScrollTrigger`. Dùng IntersectionObserver + 1 listener scroll chung, không chạy gì khi trang đứng yên |
| `js/bench.js` | Bộ đo, load **trước** thư viện: bọc `requestAnimationFrame`, listener scroll/resize và IntersectionObserver để đo thời gian JS của riêng thư viện |
| `js/page.js` | Dựng trang test (10 section hiệu ứng + 600 card), dùng chung cho cả 2 trang |
| `styles/main.css` | CSS chung cho `index.html`, `old.html`, `new.html` |
| `scripts/generate-images.js` | Tạo PNG nặng (≤1.5 MB, 1920×1280) giống ảnh upload WordPress, không cần dependency |
| `images/` | Ảnh đã tạo |

**Cách đo:**

1. Mở `old.html`, bấm **Run benchmark**, để yên tab trong lúc nó tự cuộn xuống rồi lên.
2. Mở `new.html` và làm tương tự.
3. Panel hiện kết luận, 4 chỉ số chính và số liệu thô. Để công bằng: đóng DevTools, cùng kích thước cửa sổ.

Chỉ số quan trọng nhất là **lib overhead per frame** (JS thư viện tự chạy mỗi frame). FPS không đủ vì bị giới hạn bởi màn hình và paint.

**Tham số URL:**

| Param | Ý nghĩa | Mặc định |
|---|---|---|
| `n` | Số card | 600 |
| `d` | Thời gian benchmark (giây) | 20 |
| `auto=1` | Tự chạy benchmark khi load | tắt |
| `img=0` | Tắt ảnh | bật |
| `imgs` | Số ảnh dùng | 12 |
| `fx=0` | Tắt 10 scene hiệu ứng, chỉ còn card | bật |

Ví dụ: `old.html?n=1200&d=30`. Để tách riêng chi phí thư viện: `?img=0&fx=0&n=2000`.

Tạo thêm ảnh: `node scripts/generate-images.js [count=12] [width=1920] [height=1280] [maxMB=1.5]`, vd. `node scripts/generate-images.js 24` rồi mở với `?imgs=24`.

---

## 2. Lenis: 3 build trên macOS / Safari / mobile

**Mục đích:** chọn build Lenis cho theme, đặc biệt là cảm giác cuộn trên Mac.

| File / thư mục | Vai trò |
|---|---|
| `lenis-test.html` | Trang test (card parallax + reveal), đổi build bằng nút trên header |
| `lenis/` | Lenis 1.3.1 (build cũ, chỉ để so sánh): rò biến global, rAF chạy liên tục |
| `lenis-newest-version/` | Lenis 1.3.30, **tắt** trên Mac, iOS, Android (cuộn native) |
| `lenis-newest-mac/` | Lenis 1.3.30, **bật** trên mọi thiết bị, `lerp 0.12` trên Mac, chuyển wheel về native khi dưới 45Hz |
| `LENIS-VERSIONS.md` | Chi tiết khác biệt, bug, giới hạn và checklist cho project |

Mỗi thư mục build gồm `lenis.min.js`, `custom-lenis.js`, `lenis.css` (`lenis/` không có css).

**Tham số URL:**

| Param | Ý nghĩa |
|---|---|
| `v=old` / `v=new` / `v=mac` | Chọn build: `lenis/` / `lenis-newest-version/` / `lenis-newest-mac/` |
| `lib=old` | Dùng ScrollSnooper thay cho Easy Scroll Trigger |
| `lenis=0` | Tắt Lenis, cuộn native để làm mốc so sánh |

Ví dụ: `lenis-test.html?v=mac&lib=old`. Nên test trên Mac bằng Safari và Chrome, với cả trackpad và chuột, và trên điện thoại.

---

## 3. Carousel: thay Flickity bằng Embla hoặc Swiper

**Mục đích:** đánh giá thư viện thay Flickity. Mỗi trang có: dung lượng, ưu/nhược điểm, bảng map từng option Flickity và file custom, hướng dẫn migrate, và 5 slider từ project thật dựng lại (Flickity ở trên, thư viện mới ở dưới).

| File / thư mục | Vai trò |
|---|---|
| `flickity-replace/index.html` | Flickity vs Embla 9.0.0-rc04 (nhẹ nhất, ~19.1–22.8 KB gz kèm lớp custom) |
| `flickity-replace/swiper.html` | Flickity vs Swiper 14.5.0 (đầy đủ tính năng, ~36.1–51.3 KB gz) |
| `flickity-replace/demo.js`, `demo.css` | Helper chung cho 2 trang demo (dựng card, tính `--vw`, mouse follower...) |
| `flickity-replace/old-flickity/` | Flickity hiện tại + file custom của theme (đối chiếu) |
| `flickity-replace/embla-carousel/` | Vendor Embla sẵn sàng copy vào theme: `embla.php` (enqueue, thay `flickity.php`), `helpers.php`, plugin UMD, `js/embla-custom.js`, `css/embla-extend.css` |
| `flickity-replace/swiper/` | Vendor Swiper tương tự: `swiper.php`, `helpers.php`, `js/swiper-custom.js`, `js/swiper-esm.js`, CSS và module ESM |
| `flickity-replace/images/` | Ảnh SVG minh họa |

**Nên thử trên mỗi cặp slider:** kéo chuột, vuốt cảm ứng, vuốt 2 ngón trên touchpad (hoặc Shift + wheel); Tab qua các link (slider phải cuộn tới card đang focus); resize qua 1180 / 920 / 768 / 480 px.

**Dùng trong theme:** copy `embla-carousel/` (hoặc `swiper/`) vào `themes/<theme>/vendors/` và load giống cách `flickity.php` đang được load. Project dùng prefix khác (vd. `ifs_`) thì đổi `vii_` / `vii-` trong file PHP.

---

## 4. Fancybox

| File | Vai trò |
|---|---|
| `fancybox/old/fancybox.php` | Enqueue Fancybox 5.0.36 trong WordPress (bản vendor hiện tại) |
| `fancybox/old/css/`, `fancybox/old/js/` | Core + file custom của theme |

Hiện chỉ lưu bản cũ để tham chiếu, chưa có trang so sánh.

---

## Cấu trúc thư mục

```
index.html                  Trang chủ, tab tới từng phần
old.html / new.html         Test scroll trigger (cũ / mới)
lenis-test.html             Test Lenis
LENIS-VERSIONS.md           Ghi chú chi tiết các build Lenis
js/                         bench.js (bộ đo), page.js (dựng trang test)
styles/                     main.css
scripts/                    generate-images.js
images/                     Ảnh nặng đã tạo
old-lib/ new-lib/           ScrollSnooper / Easy Scroll Trigger
lenis/ lenis-newest-*/      3 build Lenis
flickity-replace/           Demo + vendor Embla, Swiper, Flickity
fancybox/                   Vendor Fancybox cũ
```
