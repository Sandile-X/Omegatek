/**
 * Blog listing — posts are rendered into the HTML at build time (fast + SEO).
 * This only adds category filtering and instant search on top.
 */
import { bindNewsletterForm } from '../ui.js';
import { onReady } from '../site-shell.js';

function initFilters() {
    const container = document.getElementById('blogPostsContainer');
    const list = document.getElementById('blog-category-list');
    const search = document.getElementById('blog-search');
    const empty = document.getElementById('blogNoResults');
    if (!container || !list) {
        return;
    }

    const cards = [...container.querySelectorAll('article[data-category]')];
    const categories = ['All', ...new Set(cards.map((card) => card.dataset.category))];
    let active = 'All';

    list.innerHTML = categories
        .map((cat) => `<li><button type="button" class="${cat === 'All' ? 'active' : ''}" data-cat="${cat.replace(/"/g, '&quot;')}">${cat === 'All' ? 'All posts' : cat}</button></li>`)
        .join('');

    const apply = () => {
        const query = (search?.value || '').trim().toLowerCase();
        let shown = 0;
        cards.forEach((card) => {
            const matchesCat = active === 'All' || card.dataset.category === active;
            const matchesText = !query || card.textContent.toLowerCase().includes(query);
            const visible = matchesCat && matchesText;
            card.hidden = !visible;
            shown += visible ? 1 : 0;
        });
        if (empty) empty.hidden = shown > 0;
    };

    list.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-cat]');
        if (!button) return;
        active = button.dataset.cat;
        list.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === button));
        apply();
    });
    search?.addEventListener('input', apply);
}

onReady(() => {
    initFilters();
    bindNewsletterForm({
        formSelector: '#blogNewsletterForm',
        emailSelector: '#blogNewsletterEmail',
        messageSelector: '#blogNewsletterMessage',
        submitSelector: 'button[type="submit"]'
    });
});
