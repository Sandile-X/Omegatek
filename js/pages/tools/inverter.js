import { $, escapeHtml, num, parseNumber, trackUse } from '../../tools/common.js';
import { APPLIANCES } from '../../tools/appliances.js';

const INVERTER_SIZES_VA = [600, 1000, 1500, 2000, 3000, 3600, 5000, 6000, 8000, 10000, 12000, 15000];
const CHEMISTRY = { lifepo4: { dod: 0.9 }, lead: { dod: 0.5 } };
const INVERTER_EFFICIENCY = 0.9;
const POWER_FACTOR = 0.8;

export function sizeSystem(items, outageHours, chemistry, volts) {
    const running = items.reduce((sum, i) => sum + i.watts * i.qty, 0);
    const largestSurgeExtra = items.reduce((max, i) => Math.max(max, i.watts * i.qty * (i.surge - 1)), 0);
    const peak = running + largestSurgeExtra;
    const neededVa = Math.max((running * 1.25) / POWER_FACTOR, peak / POWER_FACTOR / 2); // most inverters handle 2× surge briefly
    const inverterVa = INVERTER_SIZES_VA.find((s) => s >= neededVa) ?? Math.ceil(neededVa / 1000) * 1000;
    const energyWh = items.reduce((sum, i) => sum + i.watts * i.qty * Math.min(i.hours, outageHours), 0);
    const batteryWh = energyWh / CHEMISTRY[chemistry].dod / INVERTER_EFFICIENCY;
    return { running, peak, inverterVa, energyWh, batteryWh, ah: batteryWh / volts };
}

const body = $('#invTable tbody');
if (body) {
    const rows = APPLIANCES.map((a) => ({ ...a, qty: a.qty ?? 1, on: Boolean(a.essential) }));
    body.innerHTML = rows.map((r, i) => `<tr>
        <td class="chk" data-label="Include"><input type="checkbox" class="tool-check" data-i="${i}" data-k="on" ${r.on ? 'checked' : ''} aria-label="Include ${escapeHtml(r.name)}"></td>
        <td class="name">${escapeHtml(r.name)}</td>
        <td data-label="Watts"><input class="tool-input" data-i="${i}" data-k="watts" value="${r.watts}" inputmode="numeric" style="max-width:8rem" aria-label="${escapeHtml(r.name)} watts"></td>
        <td data-label="Qty"><input class="tool-input" data-i="${i}" data-k="qty" value="${r.qty}" inputmode="numeric" style="max-width:6rem" aria-label="${escapeHtml(r.name)} quantity"></td>
        <td data-label="Hours on"><input class="tool-input" data-i="${i}" data-k="hours" value="${r.hours}" inputmode="decimal" style="max-width:7rem" aria-label="${escapeHtml(r.name)} hours"></td>
    </tr>`).join('');

    const outageEl = $('#invOutage');
    const chemEl = $('#invChem');
    const voltEl = $('#invVolt');

    const update = () => {
        const items = rows.filter((r) => r.on).map((r) => ({
            watts: parseNumber(r.watts) || 0, qty: parseNumber(r.qty) || 0, hours: parseNumber(r.hours) || 0, surge: r.surge,
        }));
        const outage = parseNumber(outageEl.value) || 0;
        const volts = Number(voltEl.value);
        const result = sizeSystem(items, outage, chemEl.value, volts);
        $('#invLoad').textContent = `${num(result.running, 0)} W`;
        $('#invPeak').textContent = `${num(result.peak, 0)} W`;
        $('#invSize').textContent = result.running ? `${num(result.inverterVa / 1000, 1)} kVA` : '—';
        $('#invEnergy').textContent = `${num(result.energyWh / 1000, 2)} kWh`;
        $('#invBattery').textContent = result.energyWh ? `${num(result.batteryWh / 1000, 2)} kWh` : '—';
        $('#invAh').textContent = result.energyWh ? `${num(result.ah, 0)} Ah @ ${volts} V` : '—';

        const advice = [];
        if (result.running > 3000) advice.push('That is a heavy load — consider moving heating appliances (kettle, geyser, heaters) off the backup circuit.');
        if (volts === 12 && result.running > 1200) advice.push('Above ~1.2 kW a 12 V system needs very thick cables and high currents; a 24 V or 48 V system is safer and more efficient.');
        if (chemEl.value === 'lead') advice.push('Lead-acid needs about twice the rated capacity of lithium for the same usable energy and wears out faster with daily load-shedding cycles.');
        if (!advice.length && result.running) advice.push('Add 20–30% extra battery capacity to allow for ageing and longer-than-scheduled outages.');
        $('#invAdvice').textContent = advice.join(' ');
    };

    body.addEventListener('input', (event) => {
        const { i, k } = event.target.dataset;
        if (i == null) return;
        rows[Number(i)][k] = k === 'on' ? event.target.checked : event.target.value;
        update();
        trackUse('inverter');
    });
    [outageEl, chemEl, voltEl].forEach((el) => el.addEventListener('input', update));
    update();
}
