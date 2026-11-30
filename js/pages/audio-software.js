import { onReady } from '../site-shell.js';

/** Hero typewriter. The full heading is already in the HTML (for SEO and
 *  no-JS visitors); the animation starts by deleting and re-typing it. */
function initHeroTypewriter() {
    const el1 = document.getElementById('hero-line1');
    const el2 = document.getElementById('hero-line2');
    if (!el1 || !el2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
    }
    const line1Text = el1.textContent;
    const line2Text = el2.textContent;
    const typeSpeed = 80;
    const deleteSpeed = 45;
    const pauseAfterType = 2200;
    const pauseBeforeLoop = 500;
    let phase = 3;
    let idx = line2Text.length;

    const tick = () => {
        if (phase === 0) {
            el1.textContent = line1Text.substring(0, ++idx);
            if (idx >= line1Text.length) { idx = 0; phase = 1; }
            setTimeout(tick, typeSpeed);
        } else if (phase === 1) {
            el2.textContent = line2Text.substring(0, ++idx);
            if (idx >= line2Text.length) { idx = line2Text.length; phase = 3; setTimeout(tick, pauseAfterType); return; }
            setTimeout(tick, typeSpeed);
        } else if (phase === 3) {
            el2.textContent = line2Text.substring(0, --idx);
            if (idx <= 0) { idx = line1Text.length; phase = 4; }
            setTimeout(tick, deleteSpeed);
        } else if (phase === 4) {
            el1.textContent = line1Text.substring(0, --idx);
            if (idx <= 0) { idx = 0; phase = 0; setTimeout(tick, pauseBeforeLoop); return; }
            setTimeout(tick, deleteSpeed);
        }
    };
    setTimeout(tick, pauseAfterType + 1500);
}

function initSmoothAnchors() {
    document.querySelectorAll('main a[href^="#"]').forEach((anchor) => {
        anchor.addEventListener('click', (event) => {
            const target = document.querySelector(anchor.getAttribute('href'));
            if (target) {
                event.preventDefault();
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });
}

onReady(() => {
    initHeroTypewriter();
    initSmoothAnchors();
});
