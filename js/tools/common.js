import { logToolUse } from '../lib/visits.js';

/** Shared helpers for the free tools. Everything runs locally in the browser. */
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const randFormat = new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numFormat = new Intl.NumberFormat('en-ZA', { maximumFractionDigits: 2 });

export const rand = (value) => (Number.isFinite(value) ? randFormat.format(value) : '—');
export const num = (value, digits = 2) => (Number.isFinite(value)
    ? new Intl.NumberFormat('en-ZA', { maximumFractionDigits: digits }).format(value) : '—');
export const plain = (value) => numFormat.format(value);

/** Parse user input that may use a comma decimal or spaces ("1 299,50"). */
export function parseNumber(input) {
    if (typeof input === 'number') return input;
    const cleaned = String(input ?? '').trim().replace(/\s|R/gi, '').replace(/,(?=\d{1,2}$)/, '.').replace(/,/g, '');
    if (cleaned === '') return NaN;
    return Number(cleaned);
}

export function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export async function copyText(text, button) {
    try {
        await navigator.clipboard.writeText(text);
        if (button) {
            const original = button.innerHTML;
            button.innerHTML = '<i class="fas fa-check" aria-hidden="true"></i> Copied';
            setTimeout(() => { button.innerHTML = original; }, 1600);
        }
        return true;
    } catch {
        return false;
    }
}

/** Two-way bind a segmented control: <div class="tool-segment" data-name="mode"><button data-value="x"> */
export function segmented(container, onChange) {
    const buttons = $$('button[data-value]', container);
    const set = (value) => {
        buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === value)));
        onChange?.(value);
    };
    buttons.forEach((b) => b.addEventListener('click', () => set(b.dataset.value)));
    const initial = buttons.find((b) => b.getAttribute('aria-pressed') === 'true') || buttons[0];
    return { set, get: () => buttons.find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset.value ?? initial?.dataset.value };
}

/** Persist simple form state per tool so returning visitors keep their inputs. */
export function remember(key, fields) {
    const storageKey = `omegatek-tool:${key}`;
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
        fields.forEach((field) => { if (saved[field.id] != null) field.value = saved[field.id]; });
    } catch { /* ignore */ }
    const save = () => {
        try { localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(fields.map((f) => [f.id, f.value])))); } catch { /* ignore */ }
    };
    fields.forEach((f) => f.addEventListener('input', save));
}

/** Tell analytics (if enabled) that someone actually used a tool. */
export function trackUse(tool) {
    if (sessionStorage.getItem(`tool-used:${tool}`)) return;
    sessionStorage.setItem(`tool-used:${tool}`, '1');
    logToolUse(tool);
    window.gtag?.('event', 'tool_use', { tool_name: tool });
}
