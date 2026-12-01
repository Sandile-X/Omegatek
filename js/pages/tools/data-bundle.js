import { $, escapeHtml, parseNumber, rand, trackUse } from '../../tools/common.js';

const STORAGE = 'omegatek-tool:bundles';
const EXAMPLES = [
    { name: 'Bundle A', price: '99', size: '2', unit: 'GB', days: '30' },
    { name: 'Bundle B', price: '299', size: '10', unit: 'GB', days: '30' },
    { name: 'Bundle C', price: '29', size: '500', unit: 'MB', days: '7' },
];

export function perGb(price, size, unit) {
    const gb = unit === 'MB' ? size / 1024 : size;
    return gb > 0 ? price / gb : NaN;
}

const body = $('#bundleTable tbody');
if (body) {
    let rows = [];
    try { rows = JSON.parse(localStorage.getItem(STORAGE)) || []; } catch { rows = []; }
    if (!rows.length) rows = structuredClone(EXAMPLES);

    const save = () => { try { localStorage.setItem(STORAGE, JSON.stringify(rows)); } catch { /* ignore */ } };

    const field = (i, key, value, attrs = '') => `<input class="tool-input" data-i="${i}" data-k="${key}" value="${escapeHtml(value)}" ${attrs}>`;

    const draw = () => {
        body.innerHTML = rows.map((r, i) => `<tr data-row="${i}">
            <td class="full" data-label="Bundle">${field(i, 'name', r.name, 'aria-label="Bundle name"')}</td>
            <td data-label="Price (R)">${field(i, 'price', r.price, 'inputmode="decimal" aria-label="Price in rand" style="max-width:9rem"')}</td>
            <td data-label="Size">${field(i, 'size', r.size, 'inputmode="decimal" aria-label="Size" style="max-width:8rem"')}</td>
            <td data-label="Unit"><select class="tool-select" data-i="${i}" data-k="unit" aria-label="Unit" style="max-width:8rem"><option${r.unit === 'GB' ? ' selected' : ''}>GB</option><option${r.unit === 'MB' ? ' selected' : ''}>MB</option></select></td>
            <td data-label="Valid (days)">${field(i, 'days', r.days, 'inputmode="numeric" aria-label="Validity in days" style="max-width:7rem"')}</td>
            <td class="pg" data-label="Per GB"></td><td class="pd" data-label="Per day"></td>
            <td class="del"><button type="button" class="tool-btn small ghost" data-del="${i}" aria-label="Remove ${escapeHtml(r.name)}"><i class="fas fa-trash" aria-hidden="true"></i></button></td>
        </tr>`).join('');
        compute();
    };

    const compute = () => {
        const results = rows.map((r) => {
            const price = parseNumber(r.price);
            const days = parseNumber(r.days);
            return { name: r.name || 'Unnamed', pg: perGb(price, parseNumber(r.size), r.unit), pd: days > 0 ? price / days : NaN };
        });
        const valid = results.filter((r) => Number.isFinite(r.pg));
        const best = valid.length ? valid.reduce((a, b) => (b.pg < a.pg ? b : a)) : null;
        [...body.rows].forEach((tr, i) => {
            tr.querySelector('.pg').textContent = Number.isFinite(results[i].pg) ? rand(results[i].pg) : '—';
            tr.querySelector('.pd').textContent = Number.isFinite(results[i].pd) ? rand(results[i].pd) : '—';
            tr.classList.toggle('best', results[i] === best && valid.length > 1);
        });
        const verdict = $('#bundleVerdict');
        if (!best || valid.length < 2) {
            verdict.innerHTML = '<p class="tool-note">Add at least two bundles to compare.</p>';
            return;
        }
        const worst = valid.reduce((a, b) => (b.pg > a.pg ? b : a));
        const saving = worst.pg > 0 ? Math.round((1 - best.pg / worst.pg) * 100) : 0;
        verdict.dataset.state = 'ok';
        verdict.innerHTML = `<p class="tool-status ok"><i class="fas fa-trophy" aria-hidden="true"></i> Best value: ${escapeHtml(best.name)}</p>
            <p class="tool-note" style="margin-top:0">${rand(best.pg)} per GB — ${saving}% cheaper per GB than ${escapeHtml(worst.name)} (${rand(worst.pg)} per GB). Only good value if you use it before it expires.</p>`;
    };

    body.addEventListener('input', (event) => {
        const { i, k } = event.target.dataset;
        if (i == null) return;
        rows[Number(i)][k] = event.target.value;
        save();
        compute();
        trackUse('data-bundle');
    });
    body.addEventListener('change', (event) => {
        const { i, k } = event.target.dataset;
        if (k === 'unit') { rows[Number(i)].unit = event.target.value; save(); compute(); }
    });
    body.addEventListener('click', (event) => {
        const del = event.target.closest('[data-del]');
        if (!del) return;
        rows.splice(Number(del.dataset.del), 1);
        save();
        draw();
    });
    $('#bundleAdd').addEventListener('click', () => {
        rows.push({ name: `Bundle ${String.fromCharCode(65 + rows.length)}`, price: '', size: '', unit: 'GB', days: '30' });
        save();
        draw();
        body.querySelector('tr:last-child input[data-k="price"]')?.focus();
    });
    $('#bundleReset').addEventListener('click', () => { rows = structuredClone(EXAMPLES); save(); draw(); });
    draw();
}
