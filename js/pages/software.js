import { initAos, initSiteChrome, onReady, refreshAos } from '../site-shell.js';

function activateTab(tabName) {
    document.querySelectorAll('.portfolio-tab-btn').forEach((button) => {
        button.classList.toggle('active', button.dataset.tab === tabName);
    });
    document.querySelectorAll('.portfolio-tab-content').forEach((panel) => panel.classList.remove('active'));
    const target = document.getElementById(`tab-${tabName}`);
    if (target) {
        target.classList.add('active');
        refreshAos();
    }
}

onReady(() => {
    initSiteChrome();
    initAos();
    document.querySelectorAll('.portfolio-tab-btn').forEach((button) => {
        button.addEventListener('click', () => activateTab(button.dataset.tab || 'android'));
    });
});
