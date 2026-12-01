/**
 * Shared review rendering (homepage strip + /reviews page).
 * Reviews come from /api/reviews.php and only include ones approved in the admin dashboard.
 */
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function starsHtml(rating, label = true) {
    const full = Math.round(rating);
    const stars = '★★★★★'.split('').map((s, i) => (i < full ? s : `<span class="off">${s}</span>`)).join('');
    return `<span class="rv-stars"${label ? ` role="img" aria-label="${rating} out of 5 stars"` : ' aria-hidden="true"'}>${stars}</span>`;
}

function formatDate(iso) {
    if (!iso) return '';
    const d = new Date(`${iso}T12:00:00`);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' });
}

export function reviewCard(r) {
    const meta = [r.service, r.location, formatDate(r.date)].filter(Boolean).map(esc).join(' · ');
    return `<article class="rv-card">
        <header>
            <div><div class="rv-name">${esc(r.name)}</div><div class="rv-meta">${meta}</div></div>
            ${starsHtml(r.rating)}
        </header>
        <p class="rv-text">${esc(r.text)}</p>
        ${r.reply ? `<div class="rv-reply"><strong>Reply from Omegatek</strong>${esc(r.reply)}</div>` : ''}
    </article>`;
}

export async function fetchReviews() {
    try {
        const res = await fetch('/api/reviews.php', { headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        return data.success ? data : { count: 0, average: 0, reviews: [] };
    } catch {
        return { count: 0, average: 0, reviews: [], error: true };
    }
}

export function summaryHtml(data) {
    if (!data.count) return '';
    return `<div class="rv-avg">${data.average.toFixed(1)}</div>
        <div>${starsHtml(data.average)}<div class="rv-count">${data.count} review${data.count === 1 ? '' : 's'} from real customers</div></div>`;
}

export { esc };
