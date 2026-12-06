/* Launch countdown: fills [data-unit] spans inside the element from its data-launch time. */
export function initCountdown(selector) {
    const box = document.querySelector(selector);
    if (!box) return;
    const target = Date.parse(box.dataset.launch);
    if (Number.isNaN(target)) return;
    const units = Object.fromEntries([...box.querySelectorAll('[data-unit]')].map((el) => [el.dataset.unit, el]));
    const pad = (n) => String(n).padStart(2, '0');
    let timer;
    const tick = () => {
        const left = target - Date.now();
        if (left <= 0) {
            clearInterval(timer);
            const section = box.closest('.mm-launch');
            section?.classList.add('is-live');
            const when = document.getElementById('mmWhen');
            if (when) when.innerHTML = '<strong>MzansiMatch is live now.</strong> Download it and start vibing.';
            return;
        }
        const s = Math.floor(left / 1000);
        units.days && (units.days.textContent = Math.floor(s / 86400));
        units.hours && (units.hours.textContent = pad(Math.floor((s % 86400) / 3600)));
        units.minutes && (units.minutes.textContent = pad(Math.floor((s % 3600) / 60)));
        units.seconds && (units.seconds.textContent = pad(s % 60));
    };
    tick();
    timer = setInterval(tick, 1000);
}
