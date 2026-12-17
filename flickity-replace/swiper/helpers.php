<?php
/**
 * Swiper helpers, replace vendors/flickity/helpers.php
 * vii_flickity_arrows_html()          → vii_swiper_arrows_html()
 * vii_flickity_simple_layout_open()    → vii_swiper_simple_layout_open()
 * vii_flickity_simple_layout_heading() → vii_swiper_simple_layout_heading()
 * data-flickity-responsive="..."       → vii_swiper_attr($options)
 */

/**
 * Data attribute v1.0
 * Options: Swiper options + the extras documented at the top of js/swiper-custom.js
 * Breakpoints are min-width (mobile first): ["breakpoints" => [921 => [...]]]
 */

if(!function_exists('vii_swiper_attr')){
	function vii_swiper_attr($options = []){
		return 'data-swiper="' . esc_attr(ev_array_to_json($options)) . '"';
	}
}

/**
 * Get nav arrows v1.0
 * Same markup as vii_flickity_arrows_html() with swiper classes; found by swiper-custom.js
 * through [data-prev-arrow] / [data-next-arrow] inside the closest [data-swiper-wrapper]
 */

if(!function_exists('vii_swiper_arrows_html')){
	function vii_swiper_arrows_html($extra_class = ''){
		$txt_previous = __('Previous', 'default');
		$txt_next     = __('Next', 'default');
		$button_class = 'swiper-button swiper-prev-next-button';

		$html = '<div class="' . esc_attr($extra_class) . ' swiper-button-relative">';

		$html .= '<button class="' . $button_class . ' previous z3" data-prev-arrow type="button" aria-label="' . esc_attr($txt_previous) . '">';
		$html .= '<span class="visually-hidden">' . esc_html($txt_previous) . '</span>';
		$html .= '</button>';

		$html .= '<button class="' . $button_class . ' next z3" data-next-arrow type="button" aria-label="' . esc_attr($txt_next) . '">';
		$html .= '<span class="visually-hidden">' . esc_html($txt_next) . '</span>';
		$html .= '</button>';

		$html .= '</div>';

		return $html;
	}
}

/**
 * Simple layout open v1.0
 */

if(!function_exists('vii_swiper_simple_layout_open')){
	function vii_swiper_simple_layout_open($count, $class = '', $extra_attrs = ''){
		$class .= ' swiper-simple-layout';
		$class .= $count === 2 ? ' has-2-items' : '';
		$class .= $count === 1 ? ' has-single-item' : '';
		$attrs = 'data-swiper-wrapper' . ($extra_attrs ? ' ' . $extra_attrs : '');

		return '<div class="' . esc_attr($class) . '" ' . $attrs . '>';
	}
}

/**
 * Simple layout heading v1.0
 */

if(!function_exists('vii_swiper_simple_layout_heading')){
	function vii_swiper_simple_layout_heading($title, $extra_class = ''){
		$class = !$title ? 'jc-end' : 'jc-space-between';
		$class .= $extra_class ? ' ' . $extra_class : '';

		$html = '<div class="swiper-simple-layout__heading fl-center-v ' . esc_attr($class) . '">';
		$html .= $title ? '<div class="wpb_text_column">' . wp_kses_post($title) . '</div>' : ''; // title
		$html .= vii_swiper_arrows_html(); // arrows
		$html .= '</div>'; // swiper-simple-layout__heading

		return $html;
	}
}

/**
 * Slider open / close v1.0
 * Writes the .swiper and .swiper-wrapper Swiper needs, so swiper-custom.js doesn't have to move the slides
 * (it still adds .swiper-slide to each child: partials stay unchanged)
 * Usage: $html .= vii_swiper_open('vii-blog-slider__items', $options); ...slides... $html .= vii_swiper_close();
 */

if(!function_exists('vii_swiper_open')){
	function vii_swiper_open($class = '', $options = []){
		return '<div class="' . esc_attr($class) . '" ' . vii_swiper_attr($options) . '><div class="swiper"><div class="swiper-wrapper">';
	}
}

if(!function_exists('vii_swiper_close')){
	function vii_swiper_close(){
		return '</div></div></div>';
	}
}
