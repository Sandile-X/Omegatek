/**
 * lightbox.js — replaces lightGallery (~60 KB of JS + CSS) with a native
 * <dialog>. Any <a href="image"> inside the container opens full-size, with
 * arrow-key / swipe navigation and Esc to close.
 */
export function initLightbox(containerSelector) {
    const container = document.querySelector(containerSelector);
    if (!container || container.dataset.lightboxBound) {
        return;
    }
    container.dataset.lightboxBound = '1';

    const links = [...container.querySelectorAll('a[href]')]
        .filter((link) => /\.(avif|webp|jpe?g|png|gif)$/i.test(link.getAttribute('href')));
    if (!links.length) {
        return;
    }

    const dialog = document.createElement('dialog');
    dialog.className = 'lightbox';
    dialog.innerHTML = `
        <button type="button" class="lightbox-close" aria-label="Close">&times;</button>
        <button type="button" class="lightbox-nav lightbox-prev" aria-label="Previous image">&#8249;</button>
        <img alt="">
        <button type="button" class="lightbox-nav lightbox-next" aria-label="Next image">&#8250;</button>`;
    document.body.appendChild(dialog);

    const image = dialog.querySelector('img');
    let index = 0;

    const show = (next) => {
        index = (next + links.length) % links.length;
        const link = links[index];
        image.src = link.getAttribute('href');
        image.alt = link.querySelector('img')?.alt || '';
    };

    links.forEach((link, i) => {
        link.addEventListener('click', (event) => {
            event.preventDefault();
            show(i);
            dialog.showModal();
        });
    });

    dialog.querySelector('.lightbox-close').addEventListener('click', () => dialog.close());
    dialog.querySelector('.lightbox-prev').addEventListener('click', () => show(index - 1));
    dialog.querySelector('.lightbox-next').addEventListener('click', () => show(index + 1));
    dialog.addEventListener('click', (event) => {
        if (event.target === dialog) {
            dialog.close();
        }
    });
    dialog.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowLeft') show(index - 1);
        if (event.key === 'ArrowRight') show(index + 1);
    });

    let touchX = null;
    dialog.addEventListener('touchstart', (event) => { touchX = event.touches[0].clientX; }, { passive: true });
    dialog.addEventListener('touchend', (event) => {
        if (touchX === null) return;
        const delta = event.changedTouches[0].clientX - touchX;
        if (Math.abs(delta) > 50) show(index + (delta < 0 ? 1 : -1));
        touchX = null;
    });
}
