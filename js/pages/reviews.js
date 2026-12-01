import { initAos, initSiteChrome, onReady } from '../site-shell.js';
import { esc, fetchReviews, reviewCard, summaryHtml } from '../lib/reviews.js';

async function renderList() {
    const list = document.getElementById('rvList');
    const summary = document.getElementById('rvSummary');
    if (!list) return;
    const data = await fetchReviews();
    if (summary) summary.innerHTML = summaryHtml(data);
    list.innerHTML = data.reviews.length
        ? `<div class="rv-grid">${data.reviews.map(reviewCard).join('')}</div>`
        : `<p class="rv-empty">${data.error ? 'Reviews could not be loaded right now.' : 'No reviews yet. If we have helped you, you could be the first.'}</p>`;
}

function thanksHtml(text, googleUrl) {
    const google = googleUrl ? `
        <div class="rv-google-box">
            <strong style="font-size:1.6rem">Help others find us: post it on Google too?</strong>
            <ol>
                <li>Tap <em>Copy my review</em> below.</li>
                <li>Tap <em>Open Google</em>, choose <em>Write a review</em>, pick your stars and paste.</li>
            </ol>
            <div style="display:flex;gap:1rem;flex-wrap:wrap">
                <button type="button" class="rv-btn ghost" id="rvCopy"><i class="fas fa-copy" aria-hidden="true"></i> Copy my review</button>
                <a class="rv-btn" href="${esc(googleUrl)}" target="_blank" rel="noopener"><i class="fab fa-google" aria-hidden="true"></i> Open Google</a>
            </div>
            <p class="rv-hint" id="rvCopyStatus" role="status" style="font-size:1.3rem;margin:0"></p>
        </div>` : '';
    return `<div class="rv-thanks">
        <h2>Thank you!</h2>
        <p>Your review has been received and will appear here once we've checked it, usually within a day.</p>
        ${google}
    </div>`;
}

function initForm() {
    const form = document.getElementById('rvForm');
    if (!form) return;
    const status = document.getElementById('rvStatus');
    const googleUrl = form.dataset.google || '';

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const fd = new FormData(form);
        const payload = {
            name: fd.get('name'), location: fd.get('location'), email: fd.get('email'),
            rating: Number(fd.get('rating') || 0), service: fd.get('service'), text: fd.get('text'),
            consent: fd.get('consent') === 'on', website: fd.get('website'),
        };
        if (!payload.rating) {
            status.textContent = 'Please choose a star rating.';
            status.className = 'rv-status err';
            return;
        }
        const button = form.querySelector('button[type="submit"]');
        button.disabled = true;
        status.textContent = 'Sending…';
        status.className = 'rv-status';
        try {
            const res = await fetch('/api/reviews.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) throw new Error(data.message || 'Something went wrong. Please try again.');
            form.innerHTML = thanksHtml(payload.text, googleUrl);
            form.scrollIntoView({ behavior: 'smooth', block: 'center' });
            document.getElementById('rvCopy')?.addEventListener('click', async () => {
                const note = document.getElementById('rvCopyStatus');
                try {
                    await navigator.clipboard.writeText(payload.text);
                    note.textContent = 'Copied. Now open Google and paste it in.';
                } catch {
                    note.textContent = 'Could not copy automatically. Select your text above and copy it.';
                }
            });
        } catch (error) {
            status.textContent = error.message;
            status.className = 'rv-status err';
            button.disabled = false;
        }
    });
}

onReady(() => {
    initSiteChrome();
    initAos();
    renderList();
    initForm();
});
