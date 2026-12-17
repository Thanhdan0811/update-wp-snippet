<?php
/**
 * @alias       Embla Carousel
 * @author-uri  https://www.embla-carousel.com/
 * @version     9.0.0-rc04-custom-1.2
 *
 * Replaces vendors/flickity/flickity.php.
 * Copy this folder to themes/<theme>/vendors/embla/ and load it the way flickity.php is loaded.
 * SuccessSoftware uses the ifs_ prefix: rename vii_ / vii- in this file and helpers.php.
 */

add_action('wp_enqueue_scripts', 'vii_embla_scripts');
function vii_embla_scripts(){
	$embla_version  = '9.0.0-rc04';
	$custom_version = '1.2.0';
	$vendor_url     = ev_get_vendor_url(__FILE__);
	$vendor_css_url = $vendor_url . '/css';
	$vendor_js_url  = $vendor_url . '/js';

	// CSS 6kb, replaces flickity.min.css + flickity-extend.css
	wp_register_style('vii-embla', $vendor_css_url . '/embla-extend.css', false, $custom_version);

	// Core 19kb
	wp_register_script('vii-embla', $vendor_js_url . '/embla-carousel.umd.js', false, $embla_version, true);

	// Plugins every slider uses: is-selected class, touchpad drag
	wp_register_script('vii-embla-class-names', $vendor_js_url . '/embla-carousel-class-names.umd.js', ['vii-embla'], $embla_version, true);
	wp_register_script('vii-embla-wheel', $vendor_js_url . '/embla-carousel-wheel-gestures.umd.js', ['vii-embla'], '9.0.0-rc02', true);

	// Optional plugins: enqueue them from the component that uses the option
	wp_register_script('vii-embla-autoplay', $vendor_js_url . '/embla-carousel-autoplay.umd.js', ['vii-embla'], $embla_version, true);      // autoplay
	wp_register_script('vii-embla-auto-scroll', $vendor_js_url . '/embla-carousel-auto-scroll.umd.js', ['vii-embla'], $embla_version, true); // autoScroll
	wp_register_script('vii-embla-fade', $vendor_js_url . '/embla-carousel-fade.umd.js', ['vii-embla'], $embla_version, true);              // fade
	wp_register_script('vii-embla-auto-height', $vendor_js_url . '/embla-carousel-auto-height.umd.js', ['vii-embla'], $embla_version, true); // autoHeight
	wp_register_script('vii-embla-accessibility', $vendor_js_url . '/embla-carousel-accessibility.umd.js', ['vii-embla'], $embla_version, true); // accessibility

	// Custom 4kb, replaces flickity-responsive.min.js + flickity-custom.js (+ bg-lazyload.js)
	// Auto-inits [data-embla] on DOMContentLoaded, so optional plugins can be enqueued before or after it
	wp_register_script('vii-embla-custom', $vendor_js_url . '/embla-custom.js', [
		'vii-embla',
		'vii-embla-class-names',
		'vii-embla-wheel',
	], $custom_version, true);
}

/**
 * Enqueue Embla for a component v1.0
 * Replaces wp_enqueue_script('vii-flickity-extend') + wp_enqueue_style('vii-flickity-extend')
 *
 * @param array $plugins optional plugins: 'autoplay', 'auto-scroll', 'fade', 'auto-height', 'accessibility'
 */
if(!function_exists('vii_embla_enqueue')){
	function vii_embla_enqueue($plugins = []){
		wp_enqueue_style('vii-embla');
		wp_enqueue_script('vii-embla-custom');
		foreach($plugins as $plugin){
			wp_enqueue_script('vii-embla-' . $plugin);
		}
	}
}
