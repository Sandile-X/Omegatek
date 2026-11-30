/**
 * visits.js — sends a tiny, cookieless beacon to /api/track.php so the admin
 * dashboard has a first-party visit log (no third parties, no cookies, no IPs stored).
 */
const ENDPOINT = '/api/track.php';

function send(payload) {
    if (location.protocol === 'file:') return;
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: 'application/json' }))) return;
    fetch(ENDPOINT, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } }).catch(() => {});
}

export function logPageView() {
    if (document.visibilityState === 'prerender' || document.prerendering) {
        // Speculation-rules prefetches must not count as visits
        document.addEventListener('prerenderingchange', logPageView, { once: true });
        return;
    }
    const params = new URLSearchParams(location.search);
    send({
        t: 'pv',
        p: location.pathname,
        r: document.referrer,
        u: params.get('utm_source') || params.get('source') || '',
    });
}

export function logToolUse(tool) {
    send({ t: 'tool', p: location.pathname, x: tool });
}
