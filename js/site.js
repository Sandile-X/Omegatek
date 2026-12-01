/**
 * site.js — the one script every page loads.
 * Page-specific behaviour lives in js/pages/<page>.js.
 */
import './theme-toggle.js';
import './cookie-consent.js';
import { initBackToTop, initSiteChrome, onReady } from './site-shell.js';
import { initReveal } from './lib/reveal.js';
import { initDeferred } from './lib/deferred.js';
import { initLazyVideos } from './lib/lazy-video.js';
import { logPageView } from './lib/visits.js';
import { bindNewsletterForm } from './ui.js';
import { initNavDropdowns } from './lib/nav-dropdown.js';

onReady(() => {
    initSiteChrome();
    initNavDropdowns();
    initReveal();
    initBackToTop();
    bindNewsletterForm();

    document.querySelectorAll('.js-cookie-settings').forEach((link) => {
        link.addEventListener('click', (event) => {
            event.preventDefault();
            window.OmegatekCookieConsent?.showSettings();
        });
    });

    logPageView();
    initLazyVideos();
    initDeferred();
});
