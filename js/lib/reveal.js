/**
 * reveal.js — tiny drop-in replacement for the AOS library.
 *
 * Supports the attributes already used in the markup:
 *   data-aos="fade-up|fade-down|fade-left|fade-right|zoom-in"
 *   data-aos-delay="200"   data-aos-duration="800"
 * Styles live in css/base-extras.css. Elements animate once, when they enter
 * the viewport. Users who prefer reduced motion see content immediately.
 */
let observer = null;

function prepare(element) {
    if (element.dataset.aosReady) {
        return;
    }
    element.dataset.aosReady = '1';
    const { aosDelay, aosDuration } = element.dataset;
    if (aosDelay) {
        element.style.transitionDelay = `${parseInt(aosDelay, 10)}ms`;
    }
    if (aosDuration) {
        element.style.transitionDuration = `${parseInt(aosDuration, 10)}ms`;
    }
    observer.observe(element);
}

export function initReveal(root = document) {
    const elements = root.querySelectorAll('[data-aos]');
    if (!elements.length) {
        return;
    }

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || !('IntersectionObserver' in window)) {
        elements.forEach((element) => element.classList.add('aos-animate'));
        return;
    }

    document.documentElement.classList.add('aos-enabled');
    observer ??= new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('aos-animate');
                observer.unobserve(entry.target);
            }
        });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });

    elements.forEach(prepare);
}
