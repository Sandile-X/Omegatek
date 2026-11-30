import { bindNewsletterForm } from '../ui.js';
import { initAos, initSiteChrome, onReady } from '../site-shell.js';

async function bootstrapServicesPage() {
    initSiteChrome();
    initAos();
    bindNewsletterForm();
}

onReady(() => {
    bootstrapServicesPage();
});

export { bootstrapServicesPage };