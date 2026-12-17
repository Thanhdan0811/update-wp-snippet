<?php
/**
 * @alias      Fancybox
 * @author-uri https://fancyapps.com/fancybox/
 * @version    5.0.36
 */

add_action('wp_enqueue_scripts', 'vii_fancybox_scripts');
function vii_fancybox_scripts(){
	$fancybox_version = '5.0.36';
	
	// css
	wp_register_style('vii-fancybox-core', ev_get_vendor_url(__FILE__) . '/css/fancybox.css', false, $fancybox_version);
	wp_register_style('vii-fancybox', ev_get_vendor_url(__FILE__) . '/css/fancybox-custom.css', ['vii-fancybox-core'], $fancybox_version);
	
	// js
	wp_register_script('vii-fancybox-core', ev_get_vendor_url(__FILE__) . '/js/fancybox.umd.js', false, $fancybox_version, true);
	wp_register_script('vii-fancybox', ev_get_vendor_url(__FILE__) . '/js/fancybox-custom.js', ['vii-fancybox-core'], $fancybox_version, true);
	
	// enqueue sample
	// wp_enqueue_style( 'vii-fancybox' );
	// wp_enqueue_script( 'vii-fancybox' );
}