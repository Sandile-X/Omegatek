/**
 * Nav dropdowns (e.g. Software ▾). Desktop opens on hover / keyboard focus via
 * CSS; this adds tap-to-open for touch screens, Escape and click-outside to close.
 */
export function initNavDropdowns() {
    const dropdowns = Array.from(document.querySelectorAll('.nav-dd'));
    if (!dropdowns.length) return;

    const close = (dd) => {
        dd.classList.remove('open');
        dd.querySelector('.nav-dd-toggle')?.setAttribute('aria-expanded', 'false');
    };

    dropdowns.forEach((dd) => {
        const toggle = dd.querySelector('.nav-dd-toggle');
        toggle?.addEventListener('click', (event) => {
            event.stopPropagation();
            const open = !dd.classList.contains('open');
            dropdowns.forEach(close);
            dd.classList.toggle('open', open);
            toggle.setAttribute('aria-expanded', String(open));
        });
        dd.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
                close(dd);
                dd.querySelector('a')?.focus();
            }
        });
    });

    document.addEventListener('click', (event) => {
        dropdowns.forEach((dd) => { if (!dd.contains(event.target)) close(dd); });
    });
}
