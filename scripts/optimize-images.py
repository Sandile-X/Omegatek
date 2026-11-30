"""Optimise site images into right-sized WebP files.

Usage:  python scripts/optimize-images.py

Writes optimised copies under images2/opt/ and records old -> new paths in
src/data/image-map.json. scripts/build.mjs rewrites every reference in the
generated HTML using that map, so source pages and the Supabase CMS can keep
using the original file names. Re-running is idempotent (skips up-to-date files).

Also generates: scroll-animation frames, logo, favicons, default social image.
"""
import json
import os
import re
import sys
import urllib.parse

from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
OUT_DIR = 'images2/opt'
MAP_FILE = 'src/data/image-map.json'

# max width per image role (px). Anything not listed uses DEFAULT_MAX.
DEFAULT_MAX = 1600
ROLE_MAX = {
    'images2/blog/': 1400,
    'images2/corousel/': 360,
    'images2/apps/': 240,
    'images2/pops': 720,
    'images2/Astro.png': 900,
    'images2/gal': 1200,
    'images/g-img': 1200,
}
SKIP_EXT = {'.webp', '.avif', '.svg', '.gif'}
# brand files that must keep their format (favicons, social cards, schema logo)
KEEP = re.compile(r'(favicon|apple-touch-icon|og-default|omegatek-logo|icon-\d+)\.', re.I)
QUALITY = 74


def slugify(name):
    base = os.path.splitext(name)[0]
    base = re.sub(r'[^a-zA-Z0-9]+', '-', base).strip('-').lower()
    return base or 'image'


def max_width_for(path):
    for prefix, width in ROLE_MAX.items():
        if path.startswith(prefix):
            return width
    return DEFAULT_MAX


def to_webp(src, dest, max_w, quality=QUALITY):
    if os.path.exists(dest) and os.path.getmtime(dest) >= os.path.getmtime(src):
        return False
    im = Image.open(src)
    im = ImageOps.exif_transpose(im)
    if im.mode not in ('RGB', 'RGBA'):
        im = im.convert('RGBA' if 'A' in im.getbands() or im.mode == 'P' else 'RGB')
    if im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    im.save(dest, 'WEBP', quality=quality, method=6)
    return True


def referenced_images():
    refs = set()
    pattern = re.compile(r'(/?(?:\.\./)?images2?/[^"\')\s]+\.(?:png|jpe?g|gif|jfif))', re.I)
    candidates = []
    for base, _dirs, files in os.walk('src'):
        candidates += [os.path.join(base, f) for f in files if f.endswith(('.html', '.json'))]
    candidates += [os.path.join('css', f) for f in os.listdir('css') if f.endswith('.css')]
    candidates += ['js/welcome-popup.js']
    for file in candidates:
        if not os.path.exists(file) or file.endswith('image-map.json'):
            continue
        text = open(file, encoding='utf-8').read()
        for match in pattern.finditer(text):
            refs.add(urllib.parse.unquote(match.group(1)).lstrip('./').lstrip('/'))
    return sorted(refs)


def build_map():
    mapping = {}
    changed = 0
    for path in referenced_images():
        if not os.path.exists(path):
            print('  missing (skipped):', path)
            continue
        if os.path.splitext(path)[1].lower() in SKIP_EXT or KEEP.search(path):
            continue
        rel_dir = os.path.dirname(path).replace('images2', '', 1).replace('images', 'legacy', 1).strip('/')
        dest = '/'.join(filter(None, [OUT_DIR, rel_dir, slugify(os.path.basename(path)) + '.webp']))
        changed += to_webp(path, dest, max_width_for(path))
        before, after = os.path.getsize(path), os.path.getsize(dest)
        if after < before * 0.9:
            mapping['/' + path] = '/' + dest
    return mapping, changed


def build_frames():
    src_dir = 'demo/frames'
    out_dir = 'images2/frames'
    if not os.path.isdir(src_dir):
        return 0
    frames = sorted(f for f in os.listdir(src_dir) if f.endswith('.jpg'))[::2]  # every 2nd frame
    count = 0
    for i, name in enumerate(frames, start=1):
        count += to_webp(os.path.join(src_dir, name), f'{out_dir}/frame_{i:03d}.webp', 960, quality=62)
    return len(frames), count


def build_brand_assets():
    logo_src = 'images2/OMEGATEK_SOLUTIONS_9-NO BG.png'
    logo = Image.open(logo_src).convert('RGBA')
    bbox = logo.getbbox()
    if bbox:
        logo = logo.crop(bbox)
    # header logo: 2x the 62px display height
    h = 124
    header = logo.resize((round(logo.width * h / logo.height), h), Image.LANCZOS)
    header.save('images2/omegatek-logo.webp', 'WEBP', quality=88, method=6)
    print(f'  logo {header.width}x{header.height} (display {round(header.width / 2)}x62)')
    # square logo for schema.org / Google
    side = max(logo.size)
    square = Image.new('RGBA', (side, side), (255, 255, 255, 0))
    square.paste(logo, ((side - logo.width) // 2, (side - logo.height) // 2))
    square.resize((512, 512), Image.LANCZOS).save('images2/omegatek-logo.png', optimize=True)

    fav = Image.open('images2/favicon.png').convert('RGBA')
    fav.save('favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
    touch = Image.new('RGBA', (180, 180), (255, 255, 255, 255))
    f = fav.resize((150, 150), Image.LANCZOS)
    touch.paste(f, (15, 15), f)
    touch.convert('RGB').save('images2/apple-touch-icon.png', optimize=True)
    for size in (192, 512):
        fav.resize((size, size), Image.LANCZOS).save(f'images2/icon-{size}.png', optimize=True)

    # default social share image 1200x630: brand gradient + centred logo
    og = Image.new('RGB', (1200, 630), (20, 6, 36))
    grad = Image.linear_gradient('L').rotate(-90).resize((1200, 630))
    purple = Image.new('RGB', (1200, 630), (179, 12, 230))
    og = Image.composite(purple, og, grad.point(lambda v: int(v * 0.55)))
    big = logo.resize((round(logo.width * 220 / logo.height), 220), Image.LANCZOS)
    if big.width > 1000:
        big = logo.resize((1000, round(logo.height * 1000 / logo.width)), Image.LANCZOS)
    plate = Image.new('RGBA', (big.width + 80, big.height + 60), (255, 255, 255, 235))
    og.paste(plate, ((1200 - plate.width) // 2, (630 - plate.height) // 2), plate)
    og.paste(big, ((1200 - big.width) // 2, (630 - big.height) // 2), big)
    og.save('images2/og-default.jpg', quality=86, optimize=True)

    pops = 'images2/pops.png'
    if os.path.exists(pops):
        to_webp(pops, 'images2/pops.webp', 640)


def main():
    print('brand assets…')
    build_brand_assets()
    print('scroll-animation frames…')
    print('  ', build_frames())
    print('page images…')
    mapping, changed = build_map()
    os.makedirs(os.path.dirname(MAP_FILE), exist_ok=True)
    with open(MAP_FILE, 'w', encoding='utf-8') as fh:
        json.dump(mapping, fh, indent=2, sort_keys=True)
        fh.write('\n')
    print(f'  {len(mapping)} images mapped, {changed} (re)encoded')
    return 0


if __name__ == '__main__':
    sys.exit(main())
