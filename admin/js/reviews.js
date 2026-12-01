/* ═══════════════════════════════════════════════════════════
   reviews.js — moderate customer reviews (api/reviews.php → reviews-api.php)
   ═══════════════════════════════════════════════════════════ */
let reviewsCache = [];

async function reviewsRequest(options = {}) {
    const token = await getAccessToken();
    const res = await fetch('./reviews-api.php', {
        ...options,
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...(options.headers || {}) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || `Request failed (${res.status})`);
    return data;
}

async function loadReviews() {
    const status = document.getElementById('reviewsStatus');
    if (status) status.textContent = 'Loading…';
    try {
        const data = await reviewsRequest();
        reviewsCache = data.reviews || [];
        const badge = document.getElementById('reviewsPendingBadge');
        if (badge) {
            badge.textContent = data.pending;
            badge.style.display = data.pending ? 'inline-block' : 'none';
        }
        if (status) status.textContent = `${data.pending} waiting, ${reviewsCache.filter((r) => r.status === 'approved').length} published`;
        renderReviews();
    } catch (error) {
        if (status) status.textContent = 'Could not load: ' + error.message;
    }
}

function renderReviews() {
    const list = document.getElementById('reviewsList');
    if (!list) return;
    const filter = document.getElementById('reviewsFilter')?.value || 'pending';
    const items = reviewsCache.filter((r) => filter === 'all' || r.status === filter);
    if (!items.length) {
        list.innerHTML = `<div class="card"><p class="text-gray-500 text-sm">${filter === 'pending' ? 'Nothing waiting for approval.' : 'No reviews here yet.'}</p></div>`;
        return;
    }
    const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
    const statusPill = { pending: ['#f59e0b', 'Waiting'], approved: ['#16a34a', 'Published'], rejected: ['#64748b', 'Hidden'] };
    list.innerHTML = items.map((r) => {
        const [colour, label] = statusPill[r.status] || ['#64748b', r.status];
        const date = r.created ? new Date(r.created).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' }) : '';
        return `<div class="card" style="margin-bottom:14px">
            <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-start">
                <div>
                    <div style="font-weight:700;font-size:15px">${escHtml(r.name)} <span style="color:#f5a623;letter-spacing:2px">${stars(Number(r.rating) || 0)}</span></div>
                    <div style="font-size:12px;color:#64748b">${escHtml([r.service, r.location, date].filter(Boolean).join(' · '))}${r.email ? ' · <a href="mailto:' + escHtml(r.email) + '" style="color:#b30ce6">' + escHtml(r.email) + '</a>' : ''}</div>
                </div>
                <span style="background:${colour};color:#fff;border-radius:999px;font-size:11px;padding:2px 10px;font-weight:600">${label}</span>
            </div>
            <p style="margin:12px 0;white-space:pre-line;font-size:14px;line-height:1.6">${escHtml(r.text)}</p>
            ${r.reply ? `<p style="margin:0 0 12px;font-size:13px;border-left:3px solid #b30ce6;padding-left:10px"><strong>Your reply:</strong> ${escHtml(r.reply)}</p>` : ''}
            <div style="display:flex;gap:8px;flex-wrap:wrap">
                ${r.status !== 'approved' ? `<button class="btn-primary" onclick="moderateReview('${r.id}','approve')"><i class="fas fa-check"></i> Publish</button>` : ''}
                ${r.status !== 'rejected' ? `<button class="btn-secondary" onclick="moderateReview('${r.id}','reject')"><i class="fas fa-eye-slash"></i> Hide</button>` : ''}
                <button class="btn-secondary" onclick="replyToReview('${r.id}')"><i class="fas fa-reply"></i> ${r.reply ? 'Edit reply' : 'Reply'}</button>
                <button class="btn-secondary" style="color:#dc2626" onclick="moderateReview('${r.id}','delete')"><i class="fas fa-trash"></i> Delete</button>
            </div>
        </div>`;
    }).join('');
}

async function moderateReview(id, action) {
    if (action === 'delete' && !confirm('Delete this review permanently?')) return;
    try {
        await reviewsRequest({ method: 'POST', body: JSON.stringify({ id, action }) });
        await loadReviews();
    } catch (error) {
        alert('Could not update the review: ' + error.message);
    }
}

async function replyToReview(id) {
    const review = reviewsCache.find((r) => r.id === id);
    const reply = prompt('Public reply (shown under the review). Leave empty to remove it.', review?.reply || '');
    if (reply === null) return;
    try {
        await reviewsRequest({ method: 'POST', body: JSON.stringify({ id, action: 'reply', reply }) });
        await loadReviews();
    } catch (error) {
        alert('Could not save the reply: ' + error.message);
    }
}
