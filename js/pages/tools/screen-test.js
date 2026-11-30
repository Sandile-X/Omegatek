import { $, trackUse } from '../../tools/common.js';

const COLOURS = [
    ['Black', '#000000'], ['White', '#ffffff'], ['Red', '#ff0000'], ['Green', '#00ff00'], ['Blue', '#0000ff'],
    ['Grey 50%', '#808080'], ['Cyan', '#00ffff'], ['Magenta', '#ff00ff'], ['Yellow', '#ffff00'],
];

let overlay = null;
let index = 0;
let timer = null;

function paint() {
    overlay.style.background = COLOURS[index][1];
    overlay.querySelector('.hint').textContent = `${COLOURS[index][0]} · ${index + 1}/${COLOURS.length} · tap or → for next · Esc to exit`;
}

function close() {
    clearInterval(timer);
    timer = null;
    document.removeEventListener('keydown', onKey);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    overlay?.remove();
    overlay = null;
}

function onKey(event) {
    if (event.key === 'Escape') return close();
    if (['ArrowRight', 'ArrowDown', ' ', 'Enter'].includes(event.key)) { index = (index + 1) % COLOURS.length; paint(); event.preventDefault(); }
    if (['ArrowLeft', 'ArrowUp'].includes(event.key)) { index = (index - 1 + COLOURS.length) % COLOURS.length; paint(); event.preventDefault(); }
}

function open(start = 0, flashing = false) {
    trackUse('screen-test');
    index = start;
    overlay = document.createElement('div');
    overlay.className = 'screen-test-overlay';
    overlay.innerHTML = '<span class="hint"></span>';
    document.body.appendChild(overlay);
    paint();
    overlay.addEventListener('click', () => { if (flashing) return close(); index = (index + 1) % COLOURS.length; paint(); });
    document.addEventListener('keydown', onKey);
    overlay.requestFullscreen?.().catch(() => {});
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && overlay && !flashing) close(); }, { once: true });
    setTimeout(() => { const hint = overlay?.querySelector('.hint'); if (hint) hint.style.opacity = '0.35'; }, 2500);
    if (flashing) {
        overlay.querySelector('.hint').textContent = 'Flashing to free stuck pixels · tap or Esc to stop';
        timer = setInterval(() => {
            index = (index + 1) % 5;
            overlay.style.background = COLOURS[index][1];
        }, 60);
    }
}

const startBtn = $('#stStart');
if (startBtn) {
    startBtn.addEventListener('click', () => open(0));
    $('#stCycle').addEventListener('click', () => open(0, true));
    const swatches = $('#stSwatches');
    swatches.innerHTML = COLOURS.map(([name, hex], i) => `<button type="button" data-i="${i}" style="background:${hex}" aria-label="Show ${name} full screen" title="${name}"></button>`).join('');
    swatches.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-i]');
        if (button) open(Number(button.dataset.i));
    });
}
