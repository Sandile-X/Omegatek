import qrcode from 'qrcode-generator';
import { $, $$, segmented, trackUse } from '../../tools/common.js';

/** Convert SA local numbers (0731234567) to international (27731234567). */
export function toInternational(number) {
    const digits = String(number).replace(/\D/g, '');
    if (digits.startsWith('0') && digits.length === 10) return `27${digits.slice(1)}`;
    return digits;
}

const wifiEscape = (s) => String(s).replace(/([\\;,:"])/g, '\\$1');

export function payloadFor(type, v) {
    switch (type) {
        case 'url': {
            const url = v.url.trim();
            if (!url) return '';
            return /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`;
        }
        case 'whatsapp': {
            const num = toInternational(v.waNum);
            if (!num) return '';
            return `https://wa.me/${num}${v.waMsg.trim() ? `?text=${encodeURIComponent(v.waMsg.trim())}` : ''}`;
        }
        case 'wifi':
            if (!v.ssid.trim()) return '';
            return `WIFI:T:${v.sec};S:${wifiEscape(v.ssid)};${v.sec === 'nopass' ? '' : `P:${wifiEscape(v.pw)};`};`;
        case 'tel': {
            const num = toInternational(v.tel);
            return num ? `tel:+${num}` : '';
        }
        default:
            return v.text;
    }
}

const preview = $('#qrPreview');
if (preview) {
    let type = 'url';
    let current = null;
    const values = () => ({
        url: $('#qrUrl').value, waNum: $('#qrWaNum').value, waMsg: $('#qrWaMsg').value,
        ssid: $('#qrSsid').value, pw: $('#qrWifiPw').value, sec: $('#qrWifiSec').value, tel: $('#qrTel').value, text: $('#qrText').value,
    });

    const render = () => {
        const payload = payloadFor(type, values());
        const fg = $('#qrFg').value;
        if (!payload) {
            current = null;
            preview.innerHTML = '<p style="color:#666;font-size:1.5rem">Your QR code appears here.</p>';
            $('#qrPayload').textContent = '';
            $('#qrPng').disabled = true;
            $('#qrSvg').disabled = true;
            return;
        }
        try {
            const qr = qrcode(0, $('#qrEcc').value);
            qr.addData(payload, 'Byte');
            qr.make();
            current = qr;
            preview.innerHTML = qr.createSvgTag({ cellSize: 8, margin: 4, scalable: true })
                .replace(/fill="black"/g, `fill="${fg}"`).replace(/fill="#000000"/g, `fill="${fg}"`);
            $('#qrPayload').textContent = type === 'wifi' ? 'Wi-Fi network details encoded.' : `Encodes: ${payload}`;
            $('#qrPng').disabled = false;
            $('#qrSvg').disabled = false;
            trackUse('qr');
        } catch {
            preview.innerHTML = '<p style="color:#d93025;font-size:1.5rem">That is too much data for one QR code — shorten it.</p>';
        }
    };

    const download = (blob, name) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };

    $('#qrSvg').addEventListener('click', () => {
        const svg = preview.querySelector('svg');
        if (svg) download(new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${svg.outerHTML}`], { type: 'image/svg+xml' }), 'qr-code.svg');
    });
    $('#qrPng').addEventListener('click', () => {
        if (!current) return;
        const modules = current.getModuleCount();
        const scale = Math.max(8, Math.ceil(1024 / (modules + 8)));
        const size = (modules + 8) * scale;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.fillStyle = $('#qrFg').value;
        for (let r = 0; r < modules; r += 1) {
            for (let c = 0; c < modules; c += 1) {
                if (current.isDark(r, c)) ctx.fillRect((c + 4) * scale, (r + 4) * scale, scale, scale);
            }
        }
        canvas.toBlob((blob) => download(blob, 'qr-code.png'), 'image/png');
    });

    segmented($('#qrType'), (value) => {
        type = value;
        $$('[data-for]').forEach((el) => { el.hidden = el.dataset.for !== value; });
        render();
    });
    $$('.tool-panel input, .tool-panel select, .tool-panel textarea').forEach((el) => el.addEventListener('input', render));
    render();
}
