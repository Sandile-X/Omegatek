/**
 * Generates dark-mode overrides for colours that older stylesheets hard-code
 * for light mode (white cards, #f5f5f5 sections, #333–#888 text, purple text
 * that is too dim on dark). For every bundle in css/bundles it scans the
 * imported source files and writes css/generated/dark-<bundle>.css, which the
 * bundle imports last.
 *
 * Rules that already have a [data-theme="dark"] counterpart for the same
 * property are left alone, so hand-written dark styles always win.
 */
import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';

const DARK = ':where([data-theme="dark"])'; // zero specificity: overrides only the light rule it mirrors
// Solid colours (not translucent) so overlays/menus never turn see-through.
const SECTION_BG = '#0a0a0f';
const CARD_BG = '#18181f';
const TEXT_PRIMARY = '#f5f5f7';
const TEXT_SECONDARY = '#c7c7cc';
const ACCENT_TEXT = '#d68cff';
const BORDER = 'rgba(255, 255, 255, 0.1)';

// Things that must keep their light colours: test screens, QR codes, logos, print, admin, the dark tools UI.
const SKIP_SELECTOR = /qr|pixel|swatch|canvas|logo|print|admin|cookie|toast|kbd|key-|keyboard|tool-|tools-|scanner-screen|video|badge-live|whatsapp|wa-/i;
const SKIP_FILES = new Set(['generated/tailwind-public.css', 'fonts.css', 'generated/icons.css', 'tools.css', 'cookie-consent.css', 'launch-mzansimatch.css']);

const NAMED = { white: [255, 255, 255], black: [0, 0, 0], '#fff': [255, 255, 255], '#ffffff': [255, 255, 255] };

function parseColor(token) {
    const t = token.trim().toLowerCase();
    if (NAMED[t]) return { rgb: NAMED[t], a: 1 };
    let m = t.match(/^#([0-9a-f]{3,8})$/);
    if (m) {
        let h = m[1];
        if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
        const n = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
        const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
        return { rgb: n, a };
    }
    m = t.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
    if (m) {
        let a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
        return { rgb: [+m[1], +m[2], +m[3]], a };
    }
    return null;
}
const COLOR_TOKEN = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\bwhite\b/g;

function lum([r, g, b]) {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function saturation([r, g, b]) {
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    return max === 0 ? 0 : (max - min) / max;
}
const isAccentPurple = ([r, g, b]) => r > 120 && b > 180 && g < 90; // #b30ce6, #9333ea, #a855f7 …
const isLightNeutral = (c) => c && c.a > 0.6 && lum(c.rgb) > 0.8 && saturation(c.rgb) < 0.08;
const isDarkNeutralText = (c) => c && c.a > 0.5 && lum(c.rgb) < 0.3 && saturation(c.rgb) < 0.35;

function looksLikeCard(rule) {
    let card = false;
    rule.walkDecls(/^(border-radius|box-shadow)$/, (d) => { if (!/^(0(px|rem|em|%)?|none)$/i.test(d.value.trim())) card = true; });
    return card;
}

function convert(rule) {
    const out = [];
    const card = looksLikeCard(rule);
    rule.walkDecls((d) => {
        if (d.parent !== rule) return;
        const prop = d.prop.toLowerCase();
        const value = d.value.trim();
        if ((prop === 'background' || prop === 'background-image') && /gradient/i.test(value) && !/url\(|var\(/i.test(value)) {
            // An all-light gradient (white → #f8f9fa) is a light background in disguise.
            const tokens = value.match(COLOR_TOKEN) || [];
            if (tokens.length && tokens.every((tk) => isLightNeutral(parseColor(tk)))) {
                out.push(['background', card ? CARD_BG : SECTION_BG, d.important]);
            }
            return;
        }
        if (/var\(|gradient|url\(/i.test(value) && prop !== 'color') return;
        if (prop === 'color') {
            const c = parseColor(value);
            if (!c) return;
            if (isDarkNeutralText(c)) out.push([prop, lum(c.rgb) < 0.03 ? TEXT_PRIMARY : TEXT_SECONDARY, d.important]);
            else if (isAccentPurple(c.rgb)) out.push([prop, ACCENT_TEXT, d.important]);
        } else if (prop === 'background-color' || prop === 'background') {
            const c = parseColor(value);
            if (isLightNeutral(c)) out.push(['background-color', card ? CARD_BG : SECTION_BG, d.important]);
        } else if (/^border(-(top|right|bottom|left))?(-color)?$/.test(prop)) {
            const tokens = value.match(COLOR_TOKEN) || [];
            const light = tokens.find((tk) => { const c = parseColor(tk); return c && lum(c.rgb) > 0.6 && saturation(c.rgb) < 0.08; });
            if (light) out.push([prop, value.replace(light, BORDER), d.important]);
        }
    });
    return out;
}

const normalise = (sel) => sel.replace(/\s+/g, ' ').trim();
const stripDark = (sel) => normalise(sel.replace(/(html)?\[data-theme=["']?dark["']?\]\s*/g, '').replace(/^body\.dark(-mode)?\s*/, ''));

function readImports(bundleFile, root) {
    const src = fs.readFileSync(bundleFile, 'utf8');
    return [...src.matchAll(/@import\s+"\.\.\/([^"]+)"/g)].map((m) => m[1]).filter((f) => !f.startsWith('generated/dark-'));
}

export function buildDarkOverrides(root) {
    const bundlesDir = path.join(root, 'css/bundles');
    const outDir = path.join(root, 'css/generated');
    fs.mkdirSync(outDir, { recursive: true });

    // Selectors+props that already have hand-written dark styles anywhere.
    const handled = new Set();
    const allCss = fs.readdirSync(path.join(root, 'css')).filter((f) => f.endsWith('.css'));
    for (const f of allCss) {
        const ast = postcss.parse(fs.readFileSync(path.join(root, 'css', f), 'utf8'));
        ast.walkRules((rule) => {
            if (!/data-theme=["']?dark|body\.dark/.test(rule.selector)) return;
            for (const sel of rule.selectors) rule.walkDecls((d) => handled.add(`${stripDark(sel)}|${d.prop === 'background' ? 'background-color' : d.prop}`));
        });
    }

    let total = 0;
    for (const bundle of fs.readdirSync(bundlesDir).filter((f) => f.endsWith('.css'))) {
        const name = bundle.replace(/\.css$/, '');
        const out = postcss.root();
        for (const file of readImports(path.join(bundlesDir, bundle), root)) {
            if (SKIP_FILES.has(file)) continue;
            const abs = path.join(root, 'css', file);
            if (!fs.existsSync(abs)) continue;
            const ast = postcss.parse(fs.readFileSync(abs, 'utf8'), { from: abs });
            ast.walkRules((rule) => {
                if (rule.parent.type === 'atrule' && /keyframes/i.test(rule.parent.name)) return;
                const media = rule.parent.type === 'atrule' && rule.parent.name === 'media' ? rule.parent.params : null;
                if (media && /print/i.test(media)) return;
                if (rule.parent.type === 'atrule' && rule.parent.name !== 'media') return;
                if (/data-theme|\.dark\b|:root|^html$/.test(rule.selector)) return;
                const decls = convert(rule);
                if (!decls.length) return;
                const selectors = rule.selectors
                    .filter((s) => !SKIP_SELECTOR.test(s))
                    .map((s) => normalise(s));
                for (const sel of selectors) {
                    const keep = decls.filter(([prop]) => !handled.has(`${sel}|${prop}`));
                    if (!keep.length) continue;
                    const darkSel = /^html\b/.test(sel) ? sel.replace(/^html\b/, `html${DARK}`)
                        : /^body\b/.test(sel) ? `${DARK} ${sel}` : `${DARK} ${sel}`;
                    const r = postcss.rule({ selector: darkSel });
                    for (const [prop, value, important] of keep) r.append(postcss.decl({ prop, value, important }));
                    if (media) {
                        const at = postcss.atRule({ name: 'media', params: media });
                        at.append(r);
                        out.append(at);
                    } else {
                        out.append(r);
                    }
                    total += 1;
                }
            });
        }
        const header = `/* generated by scripts/dark-overrides.mjs — do not edit */\n`;
        fs.writeFileSync(path.join(outDir, `dark-${name}.css`), header + out.toString() + '\n');
        // make sure the bundle imports it last
        const bundlePath = path.join(bundlesDir, bundle);
        const src = fs.readFileSync(bundlePath, 'utf8');
        const line = `@import "../generated/dark-${name}.css";`;
        if (!src.includes(line)) fs.writeFileSync(bundlePath, src.trimEnd() + '\n' + line + '\n');
    }
    return total;
}
