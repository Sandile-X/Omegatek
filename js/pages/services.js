import { initAos, initSiteChrome, onReady } from '../site-shell.js';

async function bootstrapServicesPage() {
    initSiteChrome();
    initAos();
}

onReady(() => {
    bootstrapServicesPage();
});

export { bootstrapServicesPage };