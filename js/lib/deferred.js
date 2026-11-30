/**
 * deferred.js — keeps third-party and non-essential code off the critical path.
 *
 * - Chatway live chat loads on the visitor's first interaction (scroll, tap,
 *   key, pointer move) or after 8 s idle, instead of blocking first paint.
 * - The "Got a tech idea?" popup appears only on desktop exit intent or after
 *   60 s on the site, at most once a week. Never on page load.
 * - Analytics (GA4 / Cloudflare) loads only when configured in src/site.json;
 *   GA4 additionally waits for analytics consent from the cookie banner.
 */
const config = window.__OMEGATEK__ || {};

function once(fn) {
    let done = false;
    return (...args) => {
        if (!done) {
            done = true;
            fn(...args);
        }
    };
}

function loadScript(src, attrs = {}) {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    Object.entries(attrs).forEach(([key, value]) => script.setAttribute(key, value));
    document.head.appendChild(script);
    return script;
}

function afterFirstInteraction(callback, idleMs) {
    const run = once(callback);
    const events = ['scroll', 'pointermove', 'pointerdown', 'keydown', 'touchstart'];
    events.forEach((type) => window.addEventListener(type, run, { once: true, passive: true }));
    window.setTimeout(run, idleMs);
}

function initChat() {
    if (!config.chatwayId) {
        return;
    }
    afterFirstInteraction(() => {
        loadScript(`https://cdn.chatway.app/widget.js?id=${encodeURIComponent(config.chatwayId)}`, { id: 'chatway' });
    }, 8000);
}

function initPopup() {
    if (document.body.dataset.page === '404') {
        return;
    }
    const open = once(async () => {
        const { openWelcomePopup } = await import('../welcome-popup.js');
        openWelcomePopup();
    });

    const isDesktop = window.matchMedia('(pointer: fine)').matches;
    if (isDesktop) {
        document.addEventListener('mouseout', (event) => {
            if (!event.relatedTarget && event.clientY <= 0) {
                open();
            }
        });
    }
    window.setTimeout(open, 60000);
}

function loadGa4(id) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id, { anonymize_ip: true });
    loadScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`);
}

function initAnalytics() {
    const { ga4, cloudflareToken } = config.analytics || {};

    if (cloudflareToken) {
        // Cookieless — no consent needed under POPIA/GDPR.
        loadScript('https://static.cloudflareinsights.com/beacon.min.js', {
            defer: '',
            'data-cf-beacon': JSON.stringify({ token: cloudflareToken })
        });
    }

    if (ga4) {
        const start = once(() => loadGa4(ga4));
        const consent = window.OmegatekCookieConsent?.getConsent?.();
        if (consent?.analytics) {
            start();
        }
        window.addEventListener('cookieConsentUpdated', (event) => {
            if (event.detail?.analytics) {
                start();
            }
        });
    }
}

export function initDeferred() {
    initChat();
    initPopup();
    initAnalytics();
}
