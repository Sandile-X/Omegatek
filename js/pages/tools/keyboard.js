import { $, $$, escapeHtml, trackUse } from '../../tools/common.js';

// [code, label, widthClass]
const LAYOUT = [
    [['Escape', 'Esc'], ['F1'], ['F2'], ['F3'], ['F4'], ['F5'], ['F6'], ['F7'], ['F8'], ['F9'], ['F10'], ['F11'], ['F12'], ['Delete', 'Del']],
    [['Backquote', '`'], ['Digit1', '1'], ['Digit2', '2'], ['Digit3', '3'], ['Digit4', '4'], ['Digit5', '5'], ['Digit6', '6'], ['Digit7', '7'], ['Digit8', '8'], ['Digit9', '9'], ['Digit0', '0'], ['Minus', '-'], ['Equal', '='], ['Backspace', '⌫', 'w2']],
    [['Tab', 'Tab', 'w15'], ['KeyQ', 'Q'], ['KeyW', 'W'], ['KeyE', 'E'], ['KeyR', 'R'], ['KeyT', 'T'], ['KeyY', 'Y'], ['KeyU', 'U'], ['KeyI', 'I'], ['KeyO', 'O'], ['KeyP', 'P'], ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\', 'w15']],
    [['CapsLock', 'Caps', 'w175'], ['KeyA', 'A'], ['KeyS', 'S'], ['KeyD', 'D'], ['KeyF', 'F'], ['KeyG', 'G'], ['KeyH', 'H'], ['KeyJ', 'J'], ['KeyK', 'K'], ['KeyL', 'L'], ['Semicolon', ';'], ['Quote', "'"], ['Enter', 'Enter', 'w2']],
    [['ShiftLeft', 'Shift', 'w2'], ['KeyZ', 'Z'], ['KeyX', 'X'], ['KeyC', 'C'], ['KeyV', 'V'], ['KeyB', 'B'], ['KeyN', 'N'], ['KeyM', 'M'], ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['ArrowUp', '↑'], ['ShiftRight', 'Shift', 'w15']],
    [['ControlLeft', 'Ctrl', 'w15'], ['MetaLeft', 'Win'], ['AltLeft', 'Alt'], ['Space', 'Space', 'w6'], ['AltRight', 'Alt'], ['ControlRight', 'Ctrl'], ['ArrowLeft', '←'], ['ArrowDown', '↓'], ['ArrowRight', '→']],
];

const kb = $('#kb');
if (kb) {
    kb.innerHTML = LAYOUT.map((row) => `<div class="kb-row">${row.map(([code, label = code, w = '']) => `<div class="kb-key ${w}" data-code="${code}">${escapeHtml(label)}</div>`).join('')}</div>`).join('');
    const tested = new Set();
    const log = [];
    const panel = $('#kbPanel');
    const count = $('#kbCount');

    const keyEl = (code) => kb.querySelector(`[data-code="${CSS.escape(code)}"]`);
    const updateCount = () => {
        const total = $$('.kb-key', kb).length;
        const onBoard = [...tested].filter((c) => keyEl(c)).length;
        count.textContent = `${tested.size} keys tested${window.innerWidth > 700 ? ` · ${onBoard}/${total} on the layout` : ''}`;
        count.className = `tool-status ${onBoard === total ? 'ok' : ''}`;
    };

    const down = (event) => {
        if (event.target.closest('input, textarea, select')) return;
        if (!['F5', 'F11', 'F12'].includes(event.code)) event.preventDefault();
        trackUse('keyboard');
        $('#kbHint').textContent = '';
        tested.add(event.code);
        const el = keyEl(event.code);
        el?.classList.add('down', 'done');
        log.unshift(event.repeat ? `${event.key}(repeat)` : event.key === ' ' ? 'Space' : event.key);
        $('#kbLog').textContent = log.slice(0, 40).join('  ');
        updateCount();
    };
    const up = (event) => keyEl(event.code)?.classList.remove('down');

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', () => $$('.kb-key.down', kb).forEach((k) => k.classList.remove('down')));
    panel.addEventListener('click', () => panel.focus());
    $('#kbReset').addEventListener('click', () => {
        tested.clear();
        log.length = 0;
        $$('.kb-key', kb).forEach((k) => k.classList.remove('done', 'down'));
        $('#kbLog').textContent = '';
        updateCount();
    });
    updateCount();
}
