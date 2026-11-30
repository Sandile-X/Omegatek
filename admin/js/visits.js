/* ═══════════════════════════════════════════════════════════
   visits.js — first-party visit log (api/track.php → visits-api.php)
   ═══════════════════════════════════════════════════════════ */
let visitsChartInst = null;

function visitsList(items, empty = 'No data yet') {
    if (!items || !items.length) return `<p class="text-gray-500 text-sm">${empty}</p>`;
    const max = Math.max(...items.map((i) => i.count));
    return items.map((i) => `
        <div style="margin-bottom:8px">
            <div style="display:flex;justify-content:space-between;font-size:13px;gap:12px">
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(i.name)}</span>
                <strong>${i.count.toLocaleString('en-ZA')}</strong>
            </div>
            <div style="height:6px;border-radius:4px;background:#f1f5f9;margin-top:3px">
                <div style="height:6px;border-radius:4px;background:#b30ce6;width:${Math.max(2, (i.count / max) * 100)}%"></div>
            </div>
        </div>`).join('');
}

async function loadVisits() {
    const days = document.getElementById('visitsRange')?.value || '30';
    const status = document.getElementById('visitsStatus');
    if (status) status.textContent = 'Loading…';
    try {
        const token = await getAccessToken();
        const res = await fetch(`./visits-api.php?days=${encodeURIComponent(days)}`, { headers: { Authorization: 'Bearer ' + token } });
        const data = await res.json();
        if (!data.success) throw new Error(data.message || 'Failed');

        const set = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = Number(value || 0).toLocaleString('en-ZA'); };
        set('visitsViews', data.totals.views);
        set('visitsVisitors', data.totals.visitors);
        set('visitsTools', data.totals.toolUses);
        set('visitsToday', data.daily[data.daily.length - 1]?.visitors);
        set('totalVisitors', data.totals.visitors);

        const fill = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
        fill('visitsPages', visitsList(data.pages));
        fill('visitsRefs', visitsList(data.referrers));
        fill('visitsToolList', visitsList(data.tools, 'No tool uses yet'));
        fill('visitsDevices', visitsList([...data.devices, ...data.browsers]));
        fill('visitsCampaigns', visitsList([...data.campaigns, ...data.countries], 'No campaign tags yet — add ?utm_source=whatsapp to links you share'));

        const canvas = document.getElementById('visitsChart');
        if (canvas && typeof Chart !== 'undefined') {
            visitsChartInst?.destroy();
            visitsChartInst = new Chart(canvas, {
                type: 'line',
                data: {
                    labels: data.daily.map((d) => d.date.slice(5)),
                    datasets: [
                        { label: 'Visitors', data: data.daily.map((d) => d.visitors), borderColor: '#b30ce6', backgroundColor: 'rgba(179,12,230,.12)', fill: true, tension: 0.35, borderWidth: 2.5, pointRadius: 0 },
                        { label: 'Page views', data: data.daily.map((d) => d.views), borderColor: '#00b4d8', borderDash: [5, 3], tension: 0.35, borderWidth: 2, pointRadius: 0 },
                    ],
                },
                options: {
                    responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
                    scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } },
                    plugins: { legend: { position: 'bottom' } },
                },
            });
        }
        if (status) status.textContent = `updated ${new Date().toLocaleTimeString('en-ZA')}`;
    } catch (err) {
        console.error('Visits error:', err);
        if (status) status.textContent = 'could not load — check you are signed in as admin.';
    }
}
