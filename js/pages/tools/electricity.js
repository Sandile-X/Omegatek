import { $, escapeHtml, num, parseNumber, rand, remember, trackUse } from '../../tools/common.js';
import { APPLIANCES } from '../../tools/appliances.js';

const DAILY_HOURS = {
    'Wi-Fi router / fibre ONT': 24, 'Fridge / freezer': 10, 'Geyser (150 L)': 3, 'TV (LED, 43–55")': 4,
    'DStv / decoder': 5, 'Alarm system / CCTV': 24, 'Gate motor (standby + opening)': 24, 'Pool pump (0.75 kW)': 6,
};

export function monthlyCost(watts, qty, hours, days, tariff) {
    const kwh = (watts * qty * hours * days) / 1000;
    return { kwh, cost: kwh * tariff };
}

const body = $('#elTable tbody');
if (body) {
    const rows = APPLIANCES.map((a) => ({ name: a.name, watts: a.watts, qty: a.qty ?? 1, hours: DAILY_HOURS[a.name] ?? a.hours }));
    body.innerHTML = rows.map((r, i) => `<tr>
        <td class="name">${escapeHtml(r.name)}</td>
        <td data-label="Watts"><input class="tool-input" data-i="${i}" data-k="watts" value="${r.watts}" inputmode="numeric" style="max-width:8rem" aria-label="${escapeHtml(r.name)} watts"></td>
        <td data-label="Qty"><input class="tool-input" data-i="${i}" data-k="qty" value="${r.qty}" inputmode="numeric" style="max-width:6rem" aria-label="${escapeHtml(r.name)} quantity"></td>
        <td data-label="Hours / day"><input class="tool-input" data-i="${i}" data-k="hours" value="${r.hours}" inputmode="decimal" style="max-width:7rem" aria-label="${escapeHtml(r.name)} hours per day"></td>
        <td class="kwh" data-label="kWh / month"></td><td class="cost" data-label="Cost / month"></td>
    </tr>`).join('');

    const tariffEl = $('#elTariff');
    const daysEl = $('#elDays');
    remember('electricity', [tariffEl, daysEl]);

    const update = () => {
        const tariff = parseNumber(tariffEl.value) || 0;
        const days = parseNumber(daysEl.value) || 0;
        let totalKwh = 0;
        let totalCost = 0;
        const costs = rows.map((r, i) => {
            const { kwh, cost } = monthlyCost(parseNumber(r.watts) || 0, parseNumber(r.qty) || 0, parseNumber(r.hours) || 0, days, tariff);
            totalKwh += kwh;
            totalCost += cost;
            const tr = body.rows[i];
            tr.querySelector('.kwh').textContent = num(kwh, 1);
            tr.querySelector('.cost').textContent = rand(cost);
            return { name: r.name, cost };
        });
        $('#elTotalKwh').textContent = num(totalKwh, 1);
        $('#elTotalCost').textContent = rand(totalCost);
        const top = costs.filter((c) => c.cost > 0).sort((a, b) => b.cost - a.cost).slice(0, 3);
        const box = $('#elTop');
        if (!top.length || totalCost <= 0) { box.innerHTML = ''; return; }
        box.innerHTML = `<p class="tool-status warn"><i class="fas fa-fire" aria-hidden="true"></i> Biggest costs this month</p>
            <ol class="tool-note" style="margin-top:0">${top.map((t) => `<li><strong>${escapeHtml(t.name)}</strong> — ${rand(t.cost)} (${Math.round((t.cost / totalCost) * 100)}% of the total)</li>`).join('')}</ol>`;
    };

    body.addEventListener('input', (event) => {
        const { i, k } = event.target.dataset;
        if (i == null) return;
        rows[Number(i)][k] = event.target.value;
        update();
        trackUse('electricity');
    });
    [tariffEl, daysEl].forEach((el) => el.addEventListener('input', update));
    update();
}
