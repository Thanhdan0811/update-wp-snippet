<?php
/**
 * Embla helpers, replace vendors/flickity/helpers.php
 * vii_flickity_arrows_html()          → vii_embla_arrows_html()
 * vii_flickity_simple_layout_open()    → vii_embla_simple_layout_open()
 * vii_flickity_simple_layout_heading() → vii_embla_simple_layout_heading()
 * data-flickity-responsive="..."       → vii_embla_attr($options)
 */

/**
 * Data attribute v1.0
 * Options: Embla options + the extras documented at the top of js/embla-custom.js
 */

if(!function_exists('vii_embla_attr')){
	function vii_embla_attr($options = []){
		return 'data-embla="' . esc_attr(ev_array_to_json($options)) . '"';
	}
}

/**
 * Get nav arrows v1.0
 * Same markup as vii_flickity_arrows_html() with embla classes; found by embla-custom.js
 * through [data-prev-arrow] / [data-next-arrow] inside the closest [data-embla-wrapper]
 */

if(!function_exists('vii_embla_arrows_html')){
	function vii_embla_arrows_html($extra_class = ''){
		$txt_previous = __('Previous', 'default');
		$txt_next     = __('Next', 'default');
		$button_class = 'embla-button embla-prev-next-button';

		$html = '<div class="' . esc_attr($extra_class) . ' embla-button-relative">';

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

if(!function_exists('vii_embla_simple_layout_open')){
	function vii_embla_simple_layout_open($count, $class = '', $extra_attrs = ''){
		$class .= ' embla-simple-layout';
		$class .= $count === 2 ? ' has-2-items' : '';
		$class .= $count === 1 ? ' has-single-item' : '';
		$attrs = 'data-embla-wrapper' . ($extra_attrs ? ' ' . $extra_attrs : '');

		return '<div class="' . esc_attr($class) . '" ' . $attrs . '>';
	}
}

/**
 * Simple layout heading v1.0
 */

if(!function_exists('vii_embla_simple_layout_heading')){
	function vii_embla_simple_layout_heading($title, $extra_class = ''){
		$class = !$title ? 'jc-end' : 'jc-space-between';
		$class .= $extra_class ? ' ' . $extra_class : '';

		$html = '<div class="embla-simple-layout__heading fl-center-v ' . esc_attr($class) . '">';
		$html .= $title ? '<div class="wpb_text_column">' . wp_kses_post($title) . '</div>' : ''; // title
		$html .= vii_embla_arrows_html(); // arrows
		$html .= '</div>'; // embla-simple-layout__heading

		return $html;
	}
}

/**
 * Slider open / close v1.0
 * Writes the viewport and container Embla needs, so embla-custom.js doesn't have to move the slides
 * Usage: $html .= vii_embla_open('vii-blog-slider__items', $options); ...slides... $html .= vii_embla_close();
 */

if(!function_exists('vii_embla_open')){
	function vii_embla_open($class = '', $options = []){
		return '<div class="' . esc_attr($class) . '" ' . vii_embla_attr($options) . '><div class="embla__viewport"><div class="embla__container">';
	}
}

if(!function_exists('vii_embla_close')){
	function vii_embla_close(){
		return '</div></div></div>';
	}
}
