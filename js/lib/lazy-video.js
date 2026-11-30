/**
 * lazy-video.js — background videos only for visitors who can afford them.
 *
 * <video data-lazy-video poster="…"><source data-src="clip.mp4"></video>
 *
 * The poster is the LCP image. The video attaches after the page is idle, and
 * only on wider screens with no Data Saver / slow connection / reduced-motion
 * preference — South African mobile data is expensive.
 */
function canAffordVideo() {
    const connection = navigator.connection || {};
    if (connection.saveData) return false;
    if (/(^|-)2g$|^3g$/.test(connection.effectiveType || '')) return false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return window.matchMedia('(min-width: 768px)').matches;
}

export function initLazyVideos() {
    const videos = document.querySelectorAll('video[data-lazy-video]');
    if (!videos.length || !canAffordVideo()) {
        return;
    }
    const start = () => videos.forEach((video) => {
        video.querySelectorAll('source[data-src]').forEach((source) => {
            source.src = source.dataset.src;
            source.removeAttribute('data-src');
        });
        video.load();
        video.play().catch(() => {});
    });
    if ('requestIdleCallback' in window) {
        window.requestIdleCallback(start, { timeout: 3000 });
    } else {
        window.setTimeout(start, 1500);
    }
}
