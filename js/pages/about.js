import { initAos, initRevealOnScroll, initSiteChrome, onReady } from '../site-shell.js';

async function bootstrapAboutPage() {
    initSiteChrome();
    initAos();
    initRevealOnScroll('.timeline-item');
}

onReady(() => {
    bootstrapAboutPage();
});

export { bootstrapAboutPage };