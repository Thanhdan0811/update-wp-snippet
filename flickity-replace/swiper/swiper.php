<?php
/**
 * @alias       Swiper
 * @author-uri  https://swiperjs.com/
 * @version     14.5.0-custom-1.0
 *
 * Replaces vendors/flickity/flickity.php.
 * Copy this folder to themes/<theme>/vendors/swiper/ and load it the way flickity.php is loaded.
 * SuccessSoftware uses the ifs_ prefix: rename vii_ / vii- in this file and helpers.php.
 *
 * Two ways to load the JS:
 * - default: swiper-bundle.min.js (UMD, every module, 44 KB gz), one classic script
 * - define('VII_SWIPER_ESM', true): js/swiper-esm.js imports only the modules used (30-37 KB gz,
 *   16 small files over HTTP/2), needs WP 6.5+ script modules
 */

add_action('wp_enqueue_scripts', 'vii_swiper_scripts');
function vii_swiper_scripts(){
	$swiper_version = '14.5.0';
	$custom_version = '1.0.0';
	$vendor_url     = ev_get_vendor_url(__FILE__);
	$vendor_css_url = $vendor_url . '/css';
	$vendor_js_url  = $vendor_url . '/js';

	// CSS: core 4kb + extend 6kb, replaces flickity.min.css + flickity-extend.css
	wp_register_style('vii-swiper-core', $vendor_css_url . '/swiper.min.css', false, $swiper_version);
	wp_register_style('vii-swiper', $vendor_css_url . '/swiper-extend.css', ['vii-swiper-core'], $custom_version);

	// Bundle 152kb (44kb gz): core + every module (navigation, pagination, a11y, mousewheel, autoplay, effects...)
	wp_register_script('vii-swiper', $vendor_js_url . '/swiper-bundle.min.js', false, $swiper_version, true);

	// ES modules alternative: sets window.Swiper before DOMContentLoaded
	if(function_exists('wp_register_script_module')){
		wp_register_script_module('vii-swiper-esm', $vendor_js_url . '/swiper-esm.js', [], $custom_version);
	}

	// Custom 4kb, replaces flickity-responsive.min.js + flickity-custom.js (+ bg-lazyload.js)
	// Auto-inits [data-swiper] on DOMContentLoaded, reads window.Swiper then
	$use_esm = defined('VII_SWIPER_ESM') && VII_SWIPER_ESM && function_exists('wp_register_script_module');
	wp_register_script('vii-swiper-custom', $vendor_js_url . '/swiper-custom.js', $use_esm ? [] : ['vii-swiper'], $custom_version, true);
}

/**
 * Enqueue Swiper for a component v1.0
 * Replaces wp_enqueue_script('vii-flickity-extend') + wp_enqueue_style('vii-flickity-extend')
 * No plugin list: the bundle has every module
 */
if(!function_exists('vii_swiper_enqueue')){
	function vii_swiper_enqueue(){
		wp_enqueue_style('vii-swiper');
		wp_enqueue_script('vii-swiper-custom');
		if(defined('VII_SWIPER_ESM') && VII_SWIPER_ESM && function_exists('wp_enqueue_script_module')){
			wp_enqueue_script_module('vii-swiper-esm');
		}
	}
}
