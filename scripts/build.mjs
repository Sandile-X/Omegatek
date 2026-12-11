#!/usr/bin/env node
/**
 * Omegatek static site build.
 *
 *   npm run build        → builds everything into the repo root (deployable as-is)
 *
 * Inputs
 *   src/layout.html, src/partials/*.html, src/site.json
 *   src/pages/**\/*.html   one file per page: a <!--meta {json} --> block + body HTML
 *   src/posts/*.html       legacy static blog post bodies (metadata comes from Supabase)
 *   css/bundles/*.css      CSS entry points (bundled + minified by esbuild)
 *   js/site.js, js/pages/*.js  JS entry points (bundled, code-split, minified)
 *
 * Outputs
 *   /*.html, /blog/*.html, /tools/*.html   pages at clean URLs
 *   /assets/{css,js,media}                 content-hashed assets (cache forever)
 *   /sitemap.xml, /robots.txt, /blog/feed.xml, /llms.txt
 */
import { build as esbuild } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDarkOverrides } from './dark-overrides.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const r = (...p) => path.join(ROOT, ...p);
const read = (p) => fs.readFileSync(r(p), 'utf8').replace(/^﻿/, '');
const write = (p, data) => {
    fs.mkdirSync(path.dirname(r(p)), { recursive: true });
    fs.writeFileSync(r(p), data);
};
const site = JSON.parse(read('src/site.json'));
const BUILD_DATE = new Date().toISOString().slice(0, 10);
const log = (...args) => console.log('·', ...args);

/* ───────────────────────────── helpers ───────────────────────────── */

const escapeHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function walk(dir, ext) {
    if (!fs.existsSync(r(dir))) return [];
    return fs.readdirSync(r(dir), { withFileTypes: true }).flatMap((entry) => {
        const rel = path.posix.join(dir, entry.name);
        if (entry.isDirectory()) return walk(rel, ext);
        return entry.name.endsWith(ext) ? [rel] : [];
    });
}

function parsePage(file) {
    const raw = read(file);
    const match = raw.match(/^<!--meta\s*([\s\S]*?)-->\s*/);
    if (!match) throw new Error(`${file}: missing <!--meta {...} --> block`);
    const meta = JSON.parse(match[1]);
    let body = raw.slice(match[0].length);
    const section = (name) => {
        const m = body.match(new RegExp(`<!--${name}-->([\\s\\S]*?)<!--/${name}-->`));
        if (m) body = body.replace(m[0], '');
        return m ? m[1].trim() : '';
    };
    const headExtra = section('head');
    return { meta, body, headExtra, file };
}

function lookup(obj, dotted) {
    return dotted.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), obj);
}

function render(template, vars) {
    return template.replace(/\{\{([\w.:/-]+)\}\}/g, (whole, key) => {
        if (key.startsWith('asset:')) return assetUrl(key.slice(6));
        const value = key.startsWith('site.') ? lookup(site, key.slice(5)) : lookup(vars, key);
        return value == null ? whole : String(value);
    });
}

function outputFileFor(urlPath) {
    if (urlPath === '/') return 'index.html';
    if (urlPath.endsWith('/')) return `${urlPath.slice(1)}index.html`;
    return `${urlPath.slice(1)}.html`;
}

const absoluteUrl = (p) => (p.startsWith('http') ? p : site.url + p);

/* ───────────────────────────── assets ────────────────────────────── */

const assetMap = new Map();

/** Optimised-image map (scripts/optimize-images.py): original path -> WebP path. */
const imageMap = fs.existsSync(r('src/data/image-map.json')) ? JSON.parse(read('src/data/image-map.json')) : {};
function applyImageMap(html) {
    let out = html;
    for (const [from, to] of Object.entries(imageMap)) {
        const encoded = from.split('/').map(encodeURIComponent).join('/');
        out = out.split(encoded).join(to).split(from).join(to);
    }
    return out;
}

/** esbuild plugin: CSS url() pointing at an original image resolves to its WebP. */
const optimisedImagesPlugin = {
    name: 'optimised-images',
    setup(build) {
        build.onResolve({ filter: /\.(png|jpe?g)$/i }, (args) => {
            const abs = path.resolve(args.resolveDir, decodeURIComponent(args.path));
            const key = '/' + path.relative(ROOT, abs).split(path.sep).join('/');
            return imageMap[key] ? { path: r(imageMap[key].slice(1)) } : undefined;
        });
    },
};
function assetUrl(logical) {
    const url = assetMap.get(logical);
    if (!url) throw new Error(`Unknown asset "${logical}" (known: ${[...assetMap.keys()].join(', ')})`);
    return url;
}

function cleanAssets() {
    fs.rmSync(r('assets'), { recursive: true, force: true });
    fs.mkdirSync(r('assets'), { recursive: true });
}

/** Collect every Font Awesome icon actually used and build a subset font + CSS. */
async function buildIcons() {
    const { fontawesomeSubset } = await import('fontawesome-subset');
    const families = JSON.parse(read('node_modules/@fortawesome/fontawesome-free/metadata/icon-families.json'));
    const alias = new Map();
    for (const [name, data] of Object.entries(families)) {
        alias.set(name, name);
        (data.aliases?.names || []).forEach((a) => alias.set(a, name));
    }

    const sources = [
        ...walk('src', '.html'), ...walk('js', '.js'), 'scripts/build.mjs',
    ].map(read).join('\n');
    const NON_ICON = new Set(['fa-solid', 'fa-regular', 'fa-brands', 'fa-spin', 'fa-pulse', 'fa-fw', 'fa-lg', 'fa-xl', 'fa-2x', 'fa-3x', 'fa-4x', 'fa-5x', 'fa-xs', 'fa-sm', 'fa-beat', 'fa-bounce', 'fa-fade', 'fa-shake', 'fa-flip', 'fa-li', 'fa-ul', 'fa-stack', 'fa-inverse', 'fa-border', 'fa-rotate-90']);
    const used = new Set([...sources.matchAll(/\bfa-([a-z0-9-]+)\b/g)].map((m) => m[0]).filter((c) => !NON_ICON.has(c)));
    // Icons referenced through data-icon="name" (tools hub etc.)
    [...sources.matchAll(/data-icon="([a-z0-9-]+)"/g)].forEach((m) => used.add(`fa-${m[1]}`));
    // Icons named in tool metadata ("icon": "id-card")
    [...sources.matchAll(/"icon":\s*"([a-z0-9-]+)"/g)].forEach((m) => used.add(`fa-${m[1]}`));

    const styles = { solid: new Set(), regular: new Set(), brands: new Set() };
    const rules = [];
    const unknown = [];
    for (const cls of [...used].sort()) {
        const canonical = alias.get(cls.slice(3));
        const data = canonical && families[canonical];
        const free = data?.svgs?.classic;
        if (!free) { unknown.push(cls); continue; }
        Object.keys(free).forEach((style) => styles[style]?.add(canonical));
        rules.push(`.${cls}::before{content:"\\${data.unicode}"}`);
    }
    if (unknown.length) log(`icons: ignoring ${unknown.length} unknown classes (${unknown.slice(0, 8).join(', ')}${unknown.length > 8 ? '…' : ''})`);

    const tmp = r('node_modules/.cache/fa-subset');
    fs.rmSync(tmp, { recursive: true, force: true });
    await fontawesomeSubset({
        solid: [...styles.solid], regular: [...styles.regular], brands: [...styles.brands],
    }, tmp, { package: 'free', targetFormats: ['woff2'] });

    const fontFace = (family, weight, file) => `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:block;src:url("../../node_modules/.cache/fa-subset/${file}") format("woff2")}`;
    const css = [
        '/* GENERATED by scripts/build.mjs — Font Awesome subset (only icons the site uses) */',
        fontFace('Font Awesome 6 Free', 900, 'fa-solid-900.woff2'),
        fontFace('Font Awesome 6 Free', 400, 'fa-regular-400.woff2'),
        fontFace('Font Awesome 6 Brands', 400, 'fa-brands-400.woff2'),
        '.fa,.fas,.fa-solid,.far,.fa-regular,.fab,.fa-brands{-moz-osx-font-smoothing:grayscale;-webkit-font-smoothing:antialiased;display:var(--fa-display,inline-block);font-style:normal;font-variant:normal;line-height:1;text-rendering:auto}',
        '.fa,.fas,.fa-solid{font-family:"Font Awesome 6 Free";font-weight:900}',
        '.far,.fa-regular{font-family:"Font Awesome 6 Free";font-weight:400}',
        '.fab,.fa-brands{font-family:"Font Awesome 6 Brands";font-weight:400}',
        '.fa-spin{animation:fa-spin 2s linear infinite}@keyframes fa-spin{to{transform:rotate(360deg)}}',
        '.fa-fw{text-align:center;width:1.25em}',
        ...rules,
    ].join('\n');
    write('css/generated/icons.css', css + '\n');
    log(`icons: ${rules.length} icons (${styles.solid.size} solid, ${styles.regular.size} regular, ${styles.brands.size} brands)`);
}

function buildTailwind() {
    const cli = r('node_modules/tailwindcss/lib/cli.js');
    const run = (config, out) => execFileSync(process.execPath, [cli, '-c', config, '-i', 'css/tailwind-src.css', '-o', out, '--minify'],
        { cwd: ROOT, stdio: 'pipe' });
    run('tailwind.public.config.js', 'css/generated/tailwind-public.css');
    run('tailwind.config.js', 'css/tailwind-built.css'); // admin pages
    log('tailwind: public + admin builds');
}

async function buildCss() {
    const entries = fs.readdirSync(r('css/bundles')).filter((f) => f.endsWith('.css'));
    const result = await esbuild({
        entryPoints: entries.map((f) => r('css/bundles', f)),
        bundle: true, minify: true, metafile: true, write: true,
        outdir: r('assets/css'), entryNames: '[name]-[hash]', assetNames: '../media/[name]-[hash]',
        loader: { '.woff2': 'file', '.woff': 'file', '.png': 'file', '.jpg': 'file', '.avif': 'file', '.webp': 'file', '.svg': 'file', '.gif': 'file' },
        external: ['/images2/*', '/images/*'],
        plugins: [optimisedImagesPlugin],
        target: ['chrome100', 'safari15', 'firefox100'],
        logLevel: 'warning',
    });
    for (const [out, info] of Object.entries(result.metafile.outputs)) {
        const rel = path.relative(ROOT, path.resolve(ROOT, out)).split(path.sep).join('/');
        if (info.entryPoint) {
            assetMap.set(`css/${path.basename(info.entryPoint)}`, `/${rel}`);
        } else if (/\.woff2$/.test(rel)) {
            const base = path.basename(rel).replace(/-[A-Z0-9]{8}\.woff2$/, '.woff2');
            assetMap.set(`fonts/${base}`, `/${rel}`);
        }
    }
    log(`css: ${entries.length} bundles`);
}

async function buildJs() {
    const entries = ['js/site.js', ...walk('js/pages', '.js')];
    const result = await esbuild({
        entryPoints: entries.map((e) => r(e)),
        bundle: true, minify: true, splitting: true, format: 'esm', metafile: true, write: true,
        outdir: r('assets/js'), entryNames: '[name]-[hash]', chunkNames: 'chunks/[name]-[hash]',
        external: ['https://*'],
        target: ['chrome100', 'safari15', 'firefox100'],
        legalComments: 'none',
        logLevel: 'warning',
    });
    for (const [out, info] of Object.entries(result.metafile.outputs)) {
        if (!info.entryPoint) continue;
        const rel = path.relative(ROOT, path.resolve(ROOT, out)).split(path.sep).join('/');
        const name = info.entryPoint.replace(/^.*?js\//, 'js/');
        assetMap.set(name, `/${rel}`);
    }
    log(`js: ${entries.length} entries`);
}

/* ───────────────────────────── blog ──────────────────────────────── */

const SUPABASE_URL = 'https://pefjkiijqratjixskmdx.supabase.co';
const SUPABASE_ANON = read('js/api.js').match(/SUPABASE_ANON_KEY = '([^']+)'/)[1];

export function postUrlSlug(slug) {
    return slug.replace(/^blog-post-/, '').replace(/-\d{13}$/, '');
}

async function loadPosts() {
    const cacheFile = 'src/data/posts-cache.json';
    try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/blog_posts?select=*&published=eq.true&order=created_at.desc`, {
            headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${SUPABASE_ANON}` },
            signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const posts = await res.json();
        write(cacheFile, JSON.stringify(posts, null, 2) + '\n');
        log(`blog: ${posts.length} published posts from Supabase`);
        return posts;
    } catch (error) {
        log(`blog: Supabase unavailable (${error.message}) — using ${cacheFile}`);
        return JSON.parse(read(cacheFile));
    }
}

function readingMinutes(html) {
    const words = html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    return Math.max(2, Math.round(words / 220));
}

function formatDate(iso) {
    return new Date(iso).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
}

function coverUrl(cover) {
    if (!cover) return '/images2/A1.avif';
    if (/^https?:/.test(cover)) return cover;
    return ('/' + cover.replace(/^\.?\.?\//, '')).replace(/ /g, '%20');
}

/** Social networks can't show SVG, so SVG covers share the site's default image. */
function socialImage(cover) {
    const url = coverUrl(cover);
    return /\.svg(\?|$)/i.test(url) ? site.ogImage : url;
}

/** Sanitise CMS HTML at build time (posts are written by the admin AI tool). */
function sanitizePostHtml(html) {
    return String(html || '')
        .replace(/<(script|style|iframe|object|embed|form|title|head)[\s\S]*?<\/\1>/gi, '')
        .replace(/<\/?(html|body|!doctype)[^>]*>/gi, '')
        .replace(/<(script|iframe|object|embed|link|meta)[^>]*>/gi, '')
        .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1="#"')
        // the page already shows the post title as its only <h1>
        .replace(/<(\/?)h1(\s|>)/gi, '<$1h2$2');
}

function buildPostPages(posts) {
    const pages = [];
    for (const post of posts) {
        const urlSlug = postUrlSlug(post.slug);
        const legacy = `src/posts/${post.slug}.html`;
        let body;
        let description = post.excerpt || '';
        if (fs.existsSync(r(legacy))) {
            const parsed = parsePage(legacy);
            body = parsed.body;
            description = parsed.meta.description || description;
        } else {
            const content = sanitizePostHtml(post.content);
            body = `<section class="blog-single">
    <div class="container">
        <div class="post-header">
            <h1>${escapeHtml(post.title)}</h1>
            <div class="post-meta">
                <span><i class="fas fa-user"></i> ${escapeHtml(site.founder)}</span>
                <span><i class="fas fa-calendar"></i> ${formatDate(post.created_at)}</span>
                <span><i class="fas fa-folder"></i> ${escapeHtml(post.category || 'Tech')}</span>
                <span><i class="fas fa-clock"></i> ${readingMinutes(content)} min read</span>
            </div>
            <div class="post-image"><img src="${escapeHtml(coverUrl(post.cover_image))}" alt="${escapeHtml(post.title)}" width="1200" height="630"></div>
        </div>
        <div class="post-content">${content}</div>
    </div>
</section>`;
        }
        pages.push({
            meta: {
                id: 'blog-post', path: `/blog/${urlSlug}`, title: post.title.length > 52 ? post.title : `${post.title} | Omegatek`,
                ogTitle: post.title, description, css: ['blog'], js: 'static-blog-post', ogType: 'article',
                ogImage: socialImage(post.cover_image), lastmod: (post.updated_at || post.created_at).slice(0, 10),
                priority: 0.7,
                breadcrumb: [['Blog', '/blog/'], [post.title, `/blog/${urlSlug}`]],
                schema: [{
                    '@type': 'BlogPosting', headline: post.title, description,
                    image: absoluteUrl(socialImage(post.cover_image)),
                    datePublished: post.created_at, dateModified: post.updated_at || post.created_at,
                    author: { '@type': 'Person', name: site.founder, url: `${site.url}/about` },
                    publisher: { '@id': `${site.url}/#organization` },
                    mainEntityOfPage: `${site.url}/blog/${urlSlug}`,
                    articleSection: post.category || 'Tech',
                }],
            },
            body: body + relatedPostsHtml(posts, post),
            headExtra: '',
            file: legacy,
        });
    }
    return pages;
}

function relatedPostsHtml(posts, current) {
    const others = posts.filter((p) => p.slug !== current.slug).slice(0, 3);
    if (!others.length) return '';
    return `
<section class="related-posts container" aria-labelledby="related-heading">
    <h2 id="related-heading">Keep reading</h2>
    <div class="related-grid">
${others.map((p) => `        <a class="related-card" href="/blog/${postUrlSlug(p.slug)}">
            <img src="${escapeHtml(coverUrl(p.cover_image))}" alt="" loading="lazy" width="400" height="225">
            <span class="category">${escapeHtml(p.category || 'Tech')}</span>
            <strong>${escapeHtml(p.title)}</strong>
        </a>`).join('\n')}
    </div>
    <p class="related-cta"><a class="btn" href="/tools/">Try our free tech tools <i class="fas fa-arrow-right"></i></a></p>
</section>`;
}

function blogListingHtml(posts) {
    const card = (post, featured = false) => {
        const href = `/blog/${postUrlSlug(post.slug)}`;
        const date = new Date(post.created_at);
        return `<article class="${featured ? 'featured-post' : 'post-card'}" data-category="${escapeHtml(post.category || 'Tech')}">
    <div class="post-image">
        <img src="${escapeHtml(coverUrl(post.cover_image))}" alt="${escapeHtml(post.title)}" ${featured ? 'fetchpriority="high"' : 'loading="lazy"'} width="800" height="450">
        <div class="post-date"><span class="day">${String(date.getDate()).padStart(2, '0')}</span><span class="month">${date.toLocaleString('en', { month: 'short' })}</span><span class="year">${date.getFullYear()}</span></div>
    </div>
    <div class="post-content">
        <div class="post-meta"><span class="category">${escapeHtml(post.category || 'Tech')}</span><span class="read-time"><i class="fas fa-clock"></i> <time datetime="${post.created_at.slice(0, 10)}">${formatDate(post.created_at)}</time></span></div>
        <${featured ? 'h2' : 'h3'}><a href="${href}">${escapeHtml(post.title)}</a></${featured ? 'h2' : 'h3'}>
        <p>${escapeHtml(post.excerpt || '')}</p>
        <a href="${href}" class="btn read-more" aria-label="Read: ${escapeHtml(post.title)}">Read More</a>
    </div>
</article>`;
    };
    if (!posts.length) return '<p>No posts yet — check back soon.</p>';
    const [first, ...rest] = posts;
    return `${card(first, true)}\n<div class="posts-grid">\n${rest.map((p) => card(p)).join('\n')}\n</div>`;
}

function rssFeed(posts) {
    const items = posts.slice(0, 30).map((p) => `  <item>
    <title>${escapeHtml(p.title)}</title>
    <link>${site.url}/blog/${postUrlSlug(p.slug)}</link>
    <guid>${site.url}/blog/${postUrlSlug(p.slug)}</guid>
    <pubDate>${new Date(p.created_at).toUTCString()}</pubDate>
    <category>${escapeHtml(p.category || 'Tech')}</category>
    <description>${escapeHtml(p.excerpt || '')}</description>
  </item>`).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${escapeHtml(site.name)} Blog</title>
  <link>${site.url}/blog/</link>
  <atom:link href="${site.url}/blog/feed.xml" rel="self" type="application/rss+xml"/>
  <description>Practical tech guides and repair advice for South Africans.</description>
  <language>en-za</language>
${items}
</channel>
</rss>
`;
}

/* ───────────────────────────── tools ─────────────────────────────── */

function toolCardsHtml(tools) {
    return `<div class="tool-grid">
${tools.map(({ meta }) => `    <a class="tool-card" href="${meta.path}">
        <span class="tool-card-icon"><i class="fas fa-${meta.tool.icon}" aria-hidden="true"></i></span>
        <span class="tool-card-body"><strong>${escapeHtml(meta.tool.name)}</strong><span>${escapeHtml(meta.tool.blurb)}</span></span>
    </a>`).join('\n')}
</div>`;
}

function toolHubHtml(tools) {
    const groups = [...new Set(tools.map((t) => t.meta.tool.category))];
    return groups.map((group) => `<section class="tool-group" aria-labelledby="tg-${group.replace(/\W+/g, '-').toLowerCase()}">
    <h2 id="tg-${group.replace(/\W+/g, '-').toLowerCase()}">${escapeHtml(group)}</h2>
    ${toolCardsHtml(tools.filter((t) => t.meta.tool.category === group))}
</section>`).join('\n');
}

function relatedToolsHtml(tools, page) {
    if (!page.meta.tool) return '';
    const sameGroup = tools.filter((t) => t !== page && t.meta.tool.category === page.meta.tool.category);
    const others = tools.filter((t) => t !== page && !sameGroup.includes(t));
    const picks = [...sameGroup, ...others].slice(0, 4);
    return `<section class="tool-related" aria-labelledby="related-tools">
    <h2 id="related-tools">More free tools</h2>
    ${toolCardsHtml(picks)}
    <p class="tool-related-more"><a href="/tools/">See all free tools <i class="fas fa-arrow-right" aria-hidden="true"></i></a></p>
</section>`;
}

/* ───────────────────────────── pages ─────────────────────────────── */

function organizationSchema() {
    return {
        '@type': ['Organization', 'LocalBusiness'],
        '@id': `${site.url}/#organization`,
        name: site.name,
        alternateName: site.shortName,
        description: site.description,
        url: `${site.url}/`,
        logo: absoluteUrl(site.logo),
        image: absoluteUrl(site.ogImage),
        email: site.email,
        telephone: site.phone,
        foundingDate: site.foundingDate,
        founder: { '@type': 'Person', name: site.founder },
        address: {
            '@type': 'PostalAddress', streetAddress: `${site.street}, ${site.suburb}`, addressLocality: site.locality,
            addressRegion: site.region, postalCode: site.postalCode, addressCountry: site.country,
        },
        geo: { '@type': 'GeoCoordinates', latitude: site.geo.lat, longitude: site.geo.lng },
        areaServed: { '@type': 'Country', name: 'South Africa' },
        hasMap: site.mapsUrl,
        openingHoursSpecification: site.hours.map((h) => ({
            '@type': 'OpeningHoursSpecification', dayOfWeek: h.days, opens: h.opens, closes: h.closes,
        })),
        priceRange: 'R–RRR',
        knowsAbout: [...new Set(site.makes.map((m) => m.kind))],
        hasOfferCatalog: {
            '@type': 'OfferCatalog',
            name: `What ${site.name} makes and does in ${site.locality}`,
            itemListElement: site.makes.map((m) => ({
                '@type': 'Offer',
                category: m.kind,
                itemOffered: {
                    '@type': /repair|development|tools/i.test(m.kind) ? 'Service' : 'SoftwareApplication',
                    name: m.name, description: m.what, url: absoluteUrl(m.url),
                },
            })),
        },
        sameAs: Object.values(site.social),
    };
}

function schemaFor(meta) {
    const graph = [];
    if (meta.path === '/') {
        graph.push(organizationSchema(), {
            '@type': 'WebSite', '@id': `${site.url}/#website`, url: `${site.url}/`, name: site.name,
            inLanguage: site.lang, publisher: { '@id': `${site.url}/#organization` },
        });
    }
    graph.push({
        '@type': meta.pageType || 'WebPage', '@id': `${absoluteUrl(meta.path)}#webpage`, url: absoluteUrl(meta.path),
        name: meta.ogTitle || meta.title, description: meta.description, inLanguage: site.lang,
        isPartOf: { '@id': `${site.url}/#website` },
        ...(meta.lastmod ? { dateModified: meta.lastmod } : {}),
    });
    if (meta.breadcrumb?.length) {
        graph.push({
            '@type': 'BreadcrumbList',
            itemListElement: [['Home', '/'], ...meta.breadcrumb].map(([name, href], i) => ({
                '@type': 'ListItem', position: i + 1, name, item: absoluteUrl(href),
            })),
        });
    }
    if (meta.tool) {
        graph.push({
            '@type': 'WebApplication', name: meta.tool.name, url: absoluteUrl(meta.path), description: meta.description,
            applicationCategory: meta.tool.schemaCategory || 'UtilitiesApplication', operatingSystem: 'Any (runs in your browser)',
            browserRequirements: 'Requires JavaScript', isAccessibleForFree: true, inLanguage: site.lang,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'ZAR' },
            publisher: { '@id': `${site.url}/#organization` },
        });
    }
    (meta.schema || []).forEach((s) => graph.push(s));
    if (meta.faq?.length) {
        graph.push({
            '@type': 'FAQPage',
            mainEntity: meta.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        });
    }
    const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
    return `<script type="application/ld+json">${json}</script>`;
}

function faqHtml(faq) {
    if (!faq?.length) return '';
    return `
<section class="faq container" aria-labelledby="faq-heading">
    <h2 id="faq-heading">Frequently asked questions</h2>
${faq.map(([q, a]) => `    <details class="faq-item"><summary>${escapeHtml(q)}</summary><p>${escapeHtml(a)}</p></details>`).join('\n')}
</section>`;
}

function navHtml(currentPath) {
    const isActive = (item) => [].concat(item.match || []).some((m) => currentPath.startsWith(m));
    return site.nav.map((item) => {
        const active = isActive(item);
        const link = `<a href="${item.href}"${active ? ' class="active" aria-current="page"' : ''}>${escapeHtml(item.label)}</a>`;
        if (!item.children) return `         ${link}`;
        // Dropdown: the parent link still works on its own (hub page); the menu opens on hover/focus on desktop
        // and is listed inline in the mobile menu.
        const children = item.children.map((c) => `<a href="${c.href}" class="nav-dd-item"><span>${escapeHtml(c.label)}</span>${c.note ? `<small>${escapeHtml(c.note)}</small>` : ''}</a>`).join('');
        return `         <div class="nav-dd">${link}<button type="button" class="nav-dd-toggle" aria-expanded="false" aria-label="${escapeHtml(item.label)} menu"><i class="fas fa-chevron-down" aria-hidden="true"></i></button><div class="nav-dd-menu">${children}</div></div>`;
    }).join('\n');
}

const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('omegatek-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');if(t==='dark')document.documentElement.setAttribute('data-theme','dark')}catch(e){}window.__OMEGATEK__=${JSON.stringify({ chatwayId: site.chatwayId, analytics: { ga4: site.analytics.ga4, cloudflareToken: site.analytics.cloudflareToken } })}})();`;

function verificationTags() {
    const tags = [];
    if (site.analytics.googleSiteVerification) tags.push(`<meta name="google-site-verification" content="${escapeHtml(site.analytics.googleSiteVerification)}">`);
    if (site.analytics.bingSiteVerification) tags.push(`<meta name="msvalidate.01" content="${escapeHtml(site.analytics.bingSiteVerification)}">`);
    return tags.join('\n');
}

function renderPage(page, layout, partials) {
    const { meta } = page;
    const pageCss = (meta.css || []).map((name) => `<link rel="stylesheet" href="${assetUrl(`css/${name}.css`)}">`).join('\n');
    const scripts = [`<script type="module" src="${assetUrl('js/site.js')}"></script>`];
    if (meta.js) scripts.push(`<script type="module" src="${assetUrl(`js/pages/${meta.js}.js`)}"></script>`);
    const preload = (meta.preload || []).map((p) => `<link rel="preload" as="image" href="${p.href}"${p.type ? ` type="${p.type}"` : ''}${p.media ? ` media="${p.media}"` : ''} fetchpriority="high">`).join('\n');
    const body = render(page.body, { site });
    const content = body.includes('{{faq}}') ? body.replace('{{faq}}', () => faqHtml(meta.faq)) : body + faqHtml(meta.faq);
    const vars = {
        id: meta.id || 'page',
        title: escapeHtml(meta.title),
        ogTitle: escapeHtml(meta.ogTitle || meta.title),
        description: escapeHtml(meta.description),
        canonical: absoluteUrl(meta.path),
        robots: meta.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1',
        ogType: meta.ogType || 'website',
        ogImage: absoluteUrl(meta.ogImage || site.ogImage),
        bodyClass: meta.bodyClass || '',
        themeScript: THEME_SCRIPT,
        preload,
        pageCss,
        verification: verificationTags(),
        headExtra: page.headExtra || '',
        schema: schemaFor(meta),
        header: render(partials.header, { nav: navHtml(meta.path) }),
        footer: render(partials.footer, { year: new Date().getFullYear() }),
        scripts: scripts.join('\n'),
    };
    // content goes in last so {{…}} inside page bodies is resolved first and never re-scanned
    return render(layout, vars).replace('{{content}}', () => content);
}

/* ─────────────────────── sitemap / robots / llms ─────────────────── */

function sitemap(pages) {
    const urls = pages.filter((p) => !p.meta.noindex).map((p) => `  <url>
    <loc>${absoluteUrl(p.meta.path)}</loc>
    <lastmod>${p.meta.lastmod || BUILD_DATE}</lastmod>
    <priority>${(p.meta.priority ?? (p.meta.path === '/' ? 1 : 0.8)).toFixed(1)}</priority>
  </url>`);
    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}

function robots() {
    return `# ${site.name}
User-agent: *
Allow: /
Disallow: /admin/
Disallow: /api/
Disallow: /config/
Disallow: /blog/post

Sitemap: ${site.url}/sitemap.xml
`;
}

function llmsTxt(pages) {
    const section = (title, filter) => {
        const list = pages.filter((p) => !p.meta.noindex && filter(p)).map((p) => `- [${p.meta.ogTitle || p.meta.title}](${absoluteUrl(p.meta.path)}): ${p.meta.description}`);
        return list.length ? `## ${title}\n\n${list.join('\n')}\n` : '';
    };
    return `# ${site.name}

> Free, browser-based tech tools and practical tech guides for South Africans, from a Midrand (Gauteng) software and device-repair studio. Also: Android business apps (TrendScan, AlphaGuard, Assetize, StockFlow), the OmegaHertzEQ VST3 plugin, web/app development and device repairs.

Contact: ${site.email} · ${site.phoneDisplay} · WhatsApp +${site.whatsapp}
Address: ${site.street}, ${site.suburb}, ${site.locality}, ${site.postalCode}, ${site.region}, South Africa
Hours: ${site.hours.map((h) => `${h.label} ${h.opens}–${h.closes}`).join('; ')}

${site.description}

## What Omegatek Solutions makes and does in ${site.locality}, South Africa

${site.makes.map((m) => `- ${m.kind}: [${m.name}](${absoluteUrl(m.url)}): ${m.what}. By ${site.name}, ${site.locality}.`).join('\n')}

${section('Free tools', (p) => p.meta.path.startsWith('/tools'))}
${section('Guides', (p) => p.meta.path.startsWith('/blog/') && p.meta.path !== '/blog/')}
${section('Company & services', (p) => !p.meta.path.startsWith('/tools') && !p.meta.path.startsWith('/blog/'))}`;
}

/* ───────────────────────────── main ──────────────────────────────── */

async function main() {
    const started = Date.now();
    cleanAssets();
    await buildIcons();
    buildTailwind();
    log(`dark mode: ${buildDarkOverrides(ROOT)} generated overrides`);
    await buildCss();
    await buildJs();

    const layout = read('src/layout.html');
    const partials = { header: read('src/partials/header.html'), footer: read('src/partials/footer.html') };
    const posts = await loadPosts();

    const pages = walk('src/pages', '.html').map(parsePage);
    const tools = pages.filter((p) => p.meta.tool).sort((a, b) => (a.meta.tool.order ?? 99) - (b.meta.tool.order ?? 99));
    pages.forEach((page) => {
        if (page.meta.id === 'blog') {
            page.body = page.body.replace('{{posts}}', () => blogListingHtml(posts));
        }
        page.body = page.body
            .replace('{{toolHub}}', () => toolHubHtml(tools))
            .replace('{{featuredTools}}', () => toolCardsHtml(tools.filter((t) => t.meta.tool.featured)))
            .replace('{{relatedTools}}', () => relatedToolsHtml(tools, page));
    });
    pages.push(...buildPostPages(posts));

    const seen = new Set();
    for (const page of pages) {
        const out = outputFileFor(page.meta.path);
        if (seen.has(out)) throw new Error(`Two pages write ${out}`);
        seen.add(out);
        write(out, applyImageMap(renderPage(page, layout, partials)));
    }
    log(`pages: ${pages.length} written`);

    const indexable = pages.filter((p) => p.meta.path !== '/404');
    // Hand-built pages outside src/ (app landing pages) still belong in the sitemap
    (site.extraPages || []).forEach((extra) => indexable.push({ meta: { ...extra, priority: 0.8 } }));
    write('sitemap.xml', sitemap(indexable));
    write('robots.txt', robots());
    write('blog/feed.xml', rssFeed(posts));
    write('llms.txt', llmsTxt(indexable));
    write('assets/manifest.json', JSON.stringify(Object.fromEntries(assetMap), null, 2) + '\n');
    log(`done in ${((Date.now() - started) / 1000).toFixed(1)}s`);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
