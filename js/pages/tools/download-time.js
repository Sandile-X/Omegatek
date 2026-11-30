import { $, num, parseNumber, remember, trackUse } from '../../tools/common.js';

const SIZE_BYTES = { MB: 1e6, GB: 1e9, TB: 1e12 };
const SPEED_BITS = { Mbps: 1e6, Gbps: 1e9, 'MB/s': 8e6 };
const REAL_EFFICIENCY = 0.85;

export function transferSeconds(size, sizeUnit, speed, speedUnit) {
    const bits = size * SIZE_BYTES[sizeUnit] * 8;
    const bps = speed * SPEED_BITS[speedUnit];
    return bps > 0 ? bits / bps : NaN;
}

export function formatDuration(seconds) {
    if (!Number.isFinite(seconds)) return '—';
    if (seconds < 1) return 'under a second';
    const d = Math.floor(seconds / 86400);
    const h = Math.floor((seconds % 86400) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.round(seconds % 60);
    const parts = [];
    if (d) parts.push(`${d} d`);
    if (h) parts.push(`${h} h`);
    if (m && d === 0) parts.push(`${m} min`);
    if (!d && !h && s) parts.push(`${s} s`);
    return parts.join(' ') || '0 s';
}

const sizeEl = $('#dtSize');
if (sizeEl) {
    const sizeUnitEl = $('#dtSizeUnit');
    const speedEl = $('#dtSpeed');
    const speedUnitEl = $('#dtSpeedUnit');
    remember('download-time', [sizeEl, sizeUnitEl, speedEl, speedUnitEl]);

    const update = () => {
        const size = parseNumber(sizeEl.value);
        const best = transferSeconds(size, sizeUnitEl.value, parseNumber(speedEl.value), speedUnitEl.value);
        $('#dtBest').textContent = formatDuration(best);
        $('#dtReal').textContent = formatDuration(best / REAL_EFFICIENCY);
        const mbps = parseNumber(speedEl.value) * SPEED_BITS[speedUnitEl.value] / 8e6;
        $('#dtRate').textContent = Number.isFinite(mbps) ? `${num(mbps, 1)} MB/s` : '—';
        $('#dtCompare').innerHTML = [10, 25, 50, 100, 200, 500, 1000]
            .map((mb) => `<tr><td>${mb >= 1000 ? '1 Gbps' : `${mb} Mbps`}</td><td>${formatDuration(transferSeconds(size, sizeUnitEl.value, mb, 'Mbps') / REAL_EFFICIENCY)}</td></tr>`)
            .join('');
    };
    [sizeEl, sizeUnitEl, speedEl, speedUnitEl].forEach((el) => el.addEventListener('input', () => { update(); trackUse('download-time'); }));
    $('#dtPresets').addEventListener('click', (event) => {
        const button = event.target.closest('button[data-size]');
        if (!button) return;
        sizeEl.value = button.dataset.size;
        sizeUnitEl.value = button.dataset.unit;
        update();
    });
    update();
}
