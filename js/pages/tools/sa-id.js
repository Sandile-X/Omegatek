import { $, escapeHtml, trackUse } from '../../tools/common.js';

/** Luhn checksum over all 13 digits (the last digit is the check digit). */
export function luhnValid(digits) {
    let sum = 0;
    for (let i = 0; i < digits.length; i += 1) {
        let d = Number(digits[digits.length - 1 - i]);
        if (i % 2 === 1) {
            d *= 2;
            if (d > 9) d -= 9;
        }
        sum += d;
    }
    return sum % 10 === 0;
}

export function decodeSaId(raw, today = new Date()) {
    const id = String(raw).replace(/\s+/g, '');
    const problems = [];
    if (!/^\d+$/.test(id)) return { id, valid: false, problems: ['Only digits are allowed.'] };
    if (id.length !== 13) return { id, valid: false, problems: [`An SA ID number has 13 digits — this one has ${id.length}.`] };

    const yy = Number(id.slice(0, 2));
    const mm = Number(id.slice(2, 4));
    const dd = Number(id.slice(4, 6));
    const currentYY = today.getFullYear() % 100;
    const year = yy <= currentYY ? 2000 + yy : 1900 + yy;
    const dob = new Date(Date.UTC(year, mm - 1, dd));
    const dateOk = mm >= 1 && mm <= 12 && dob.getUTCMonth() === mm - 1 && dob.getUTCDate() === dd;
    if (!dateOk) problems.push(`Digits 1–6 (${id.slice(0, 6)}) are not a real date of birth.`);

    const seq = Number(id.slice(6, 10));
    const gender = seq < 5000 ? 'Female' : 'Male';
    const c = id[10];
    const citizenship = { 0: 'South African citizen', 1: 'Permanent resident', 2: 'Refugee' }[c];
    if (!citizenship) problems.push(`Digit 11 (${c}) must be 0, 1 or 2.`);
    const checksumOk = luhnValid(id);
    if (!checksumOk) problems.push('The last digit does not match the checksum — usually a typing mistake somewhere.');

    let age = null;
    if (dateOk) {
        age = today.getFullYear() - year;
        const hadBirthday = today.getMonth() + 1 > mm || (today.getMonth() + 1 === mm && today.getDate() >= dd);
        if (!hadBirthday) age -= 1;
    }
    return { id, valid: problems.length === 0, problems, dob: dateOk ? dob : null, age, gender, citizenship, legacy: id[11], checksumOk };
}

function render(result) {
    const box = $('#idResult');
    if (!result) {
        box.removeAttribute('data-state');
        box.innerHTML = '<p class="tool-note">Results appear here as you type.</p>';
        return;
    }
    const dob = result.dob?.toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    box.dataset.state = result.valid ? 'ok' : 'bad';
    const status = result.valid
        ? '<p class="tool-status ok"><i class="fas fa-circle-check" aria-hidden="true"></i> Valid SA ID number</p>'
        : '<p class="tool-status bad"><i class="fas fa-circle-xmark" aria-hidden="true"></i> Not a valid SA ID number</p>';
    const problems = result.problems.length
        ? `<ul class="tool-note">${result.problems.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>` : '';
    const details = result.id.length === 13 && /^\d+$/.test(result.id) ? `<dl class="tool-kv">
        <dt>Date of birth</dt><dd>${dob || '—'}</dd>
        <dt>Age</dt><dd>${result.age ?? '—'}</dd>
        <dt>Gender</dt><dd>${result.gender}</dd>
        <dt>Citizenship</dt><dd>${result.citizenship || 'Unknown'}</dd>
        <dt>Checksum</dt><dd>${result.checksumOk ? 'Correct' : 'Incorrect'}</dd>
    </dl>` : '';
    box.innerHTML = status + details + problems;
}

function randomValidId() {
    const year = 1960 + Math.floor(Math.random() * 45);
    const month = 1 + Math.floor(Math.random() * 12);
    const day = 1 + Math.floor(Math.random() * 28);
    const base = `${String(year % 100).padStart(2, '0')}${String(month).padStart(2, '0')}${String(day).padStart(2, '0')}`
        + String(Math.floor(Math.random() * 10000)).padStart(4, '0') + '08';
    for (let check = 0; check <= 9; check += 1) {
        if (luhnValid(base + check)) return base + check;
    }
    return base + '0';
}

const input = $('#idInput');
if (input) {
    input.addEventListener('input', () => {
        const value = input.value.replace(/\s+/g, '');
        if (!value) return render(null);
        trackUse('sa-id');
        render(decodeSaId(value));
    });
    $('#idSample')?.addEventListener('click', () => {
        input.value = randomValidId();
        input.dispatchEvent(new Event('input'));
    });
}
