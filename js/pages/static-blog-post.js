import { initAos, initBackToTop, initSiteChrome, onReady } from '../site-shell.js';

function bindShareActions() {
    document.querySelectorAll('[data-share-network]').forEach((button) => {
        button.addEventListener('click', (event) => {
            event.preventDefault();

            const network = button.dataset.shareNetwork;
            const pageUrl = encodeURIComponent(window.location.href);
            const pageTitle = encodeURIComponent(document.title);

            switch (network) {
                case 'facebook':
                    window.open(`https://www.facebook.com/sharer/sharer.php?u=${pageUrl}`, '_blank', 'width=600,height=400');
                    break;
                case 'twitter':
                    window.open(`https://twitter.com/intent/tweet?url=${pageUrl}&text=${pageTitle}`, '_blank', 'width=600,height=400');
                    break;
                case 'linkedin':
                    window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${pageUrl}`, '_blank', 'width=600,height=400');
                    break;
                case 'whatsapp':
                    window.open(`https://wa.me/?text=${encodeURIComponent(`${document.title} ${window.location.href}`)}`, '_blank');
                    break;
                default:
                    break;
            }
        });
    });
}

function initReadingProgress() {
    const bar = document.querySelector('.reading-progress');
    const article = document.querySelector('.blog-single');
    if (!bar || !article) {
        return;
    }
    let pending = false;
    const update = () => {
        pending = false;
        const rect = article.getBoundingClientRect();
        const total = rect.height - window.innerHeight;
        const progress = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 1;
        bar.style.width = `${(progress * 100).toFixed(1)}%`;
    };
    window.addEventListener('scroll', () => {
        if (!pending) {
            pending = true;
            requestAnimationFrame(update);
        }
    }, { passive: true });
    update();
}

async function bootstrapStaticBlogPost() {
    initSiteChrome();
    initAos({ duration: 1000, offset: 100 });
    initBackToTop();
    bindShareActions();
    initReadingProgress();
}

onReady(() => {
    bootstrapStaticBlogPost();
});

export { bootstrapStaticBlogPost };