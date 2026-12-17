/**
 * ES module entry: Swiper core + only the modules swiper-custom.js uses (30-37 KB gz instead of the 44 KB bundle).
 * WP 6.5+: wp_register_script_module('vii-swiper-esm', .../js/swiper-esm.js) — see swiper.php.
 * Module scripts run before DOMContentLoaded, so swiper-custom.js (classic) finds window.Swiper when it inits.
 * Drop a module here when no slider uses its option (Autoplay: autoplay, EffectFade: fade, FreeMode: freeMode).
 */
import Swiper from '../esm/swiper.min.mjs';
import Navigation from '../esm/modules/navigation.min.mjs';
import Pagination from '../esm/modules/pagination.min.mjs';
import A11y from '../esm/modules/a11y.min.mjs';
import Mousewheel from '../esm/modules/mousewheel.min.mjs';
import FreeMode from '../esm/modules/free-mode.min.mjs';
import Autoplay from '../esm/modules/autoplay.min.mjs';
import EffectFade from '../esm/modules/effect-fade.min.mjs';

Swiper.use([Navigation, Pagination, A11y, Mousewheel, FreeMode, Autoplay, EffectFade]);
window.Swiper = Swiper;
