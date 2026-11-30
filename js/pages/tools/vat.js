import { $, copyText, parseNumber, rand, remember, segmented, trackUse } from '../../tools/common.js';

const round2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;

export function vatBreakdown(amount, ratePercent, mode) {
    const rate = ratePercent / 100;
    if (!Number.isFinite(amount) || !Number.isFinite(rate) || rate < 0) return null;
    if (mode === 'remove') {
        const excl = amount / (1 + rate);
        return { excl: round2(excl), vat: round2(amount - excl), incl: round2(amount) };
    }
    return { excl: round2(amount), vat: round2(amount * rate), incl: round2(amount * (1 + rate)) };
}

const amountEl = $('#vatAmount');
const rateEl = $('#vatRate');
if (amountEl) {
    let mode = 'add';
    let last = null;
    const update = () => {
        last = vatBreakdown(parseNumber(amountEl.value), parseNumber(rateEl.value), mode);
        $('#vatTotal').textContent = rand(mode === 'remove' ? last?.excl ?? 0 : last?.incl ?? 0);
        $('#vatResult .tool-big-label').textContent = mode === 'remove' ? 'Amount excl. VAT' : 'Total incl. VAT';
        $('#vatExcl').textContent = rand(last?.excl);
        $('#vatOnly').textContent = rand(last?.vat);
        $('#vatIncl').textContent = rand(last?.incl);
        if (last && amountEl.value) trackUse('vat');
    };
    segmented($('#vatMode'), (value) => { mode = value; update(); });
    remember('vat', [amountEl, rateEl]);
    [amountEl, rateEl].forEach((el) => el.addEventListener('input', update));
    $('#vatCopy').addEventListener('click', (event) => {
        if (!last) return;
        copyText(`Excl. VAT: ${rand(last.excl)}\nVAT (${rateEl.value}%): ${rand(last.vat)}\nIncl. VAT: ${rand(last.incl)}`, event.currentTarget);
    });
    update();

    $('#vatTable').innerHTML = [50, 100, 250, 500, 1000, 2500, 5000, 10000]
        .map((v) => `<tr><td>${rand(v)}</td><td>${rand(v * 0.15)}</td><td>${rand(v * 1.15)}</td></tr>`).join('');
}
