Fancybox.bind("[data-fancybox]", {
    // https://fancyapps.com/fancybox/plugins/thumbs/
    Thumbs: {
        showOnStart: false,
        type: "classic",
    },
    // Icon font arrows (replaces default SVG inside .fancybox__nav buttons)
    Carousel: {
        Navigation: {
            prevTpl: '<i class="icon-arrow-left" aria-hidden="true"></i>',
            nextTpl: '<i class="icon-arrow-right" aria-hidden="true"></i>',
        }
    },
    on: {
        // update VC Row fullwidth to avoid horizontal scroll after close lightbox 100ms (duration closing popup: 500ms)
        close: () => setTimeout(() => vc_rowBehaviour(), 600)
    },
    Html: {
        youtube: {
            controls: 1,
            enablejsapi: 1,
            rel: 0,
            fs: 0,
        }
    }
});