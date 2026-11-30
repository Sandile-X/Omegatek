import { $, copyText, segmented, trackUse } from '../../tools/common.js';

const SETS = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    digits: '0123456789',
    symbols: '!@#$%^&*()-_=+[]{};:,.?/',
};
const AMBIGUOUS = /[O0oIl1|]/g;
// Short, common, easy-to-spell English words (no offensive terms).
const WORDS = ('acid acorn actor adapt album alarm amber anchor angle apple apron arena armor arrow atlas attic august autumn avocado bacon badge bagel baker bamboo banjo barrel basil basket beach beacon beaver bench berry bicycle biscuit blanket blossom bonfire bottle breeze brick bridge bronze brush bubble bucket buffalo bundle burger butter button cabin cactus camel candle canoe canyon carbon carpet carrot castle cedar cement cherry chess chimney cider cinema circus citrus clover cobalt coconut comet copper coral cotton cougar crayon cricket crystal cuckoo curtain cushion dahlia daisy delta denim desert diesel dinner dolphin donkey dragon drum eagle easel echo elbow ember engine falcon feather fennel ferry fiddle figure flame flute forest fossil fountain fox garden garlic gecko giant ginger glacier globe goblet granite grape gravel guitar hammer harbor harvest hazel helmet hermit honey horizon hornet icicle igloo island ivory jacket jaguar jasmine jelly jigsaw jungle kayak kettle kiwi koala ladder lagoon lantern laptop lemon leopard lilac lime lizard lobster locket lotus lunar magnet mango maple marble meadow melon mentor meteor mint mirror monkey mosaic muffin nectar needle nickel noodle nugget oasis ocean olive onion orbit orchid otter oyster paddle panda papaya parrot pebble pepper piano pickle pillow pilot pirate planet plaza plum pocket poppy potato prism pumpkin puzzle quartz quill rabbit radar raisin raven ribbon river rocket saddle safari salmon sandal saturn scarf shadow shelter silver sketch sparrow spider spinach spiral sponge squash stable statue summit sunset swallow tablet tango teapot thunder ticket tiger timber toast tomato topaz tractor trumpet tulip tunnel turtle umbrella unicorn valley velvet violin volcano wafer walnut walrus wizard wombat yogurt zebra zenith').split(' ');

function randomInt(max) {
    // Rejection sampling for an unbiased index
    const limit = Math.floor(2 ** 32 / max) * max;
    const buf = new Uint32Array(1);
    do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % max;
}

export function generatePassword(length, opts) {
    const pools = Object.entries(SETS).filter(([k]) => opts[k]).map(([, v]) => (opts.avoidAmbiguous ? v.replace(AMBIGUOUS, '') : v));
    if (!pools.length) return { value: '', bits: 0 };
    const all = pools.join('');
    const chars = pools.map((pool) => pool[randomInt(pool.length)]); // at least one from each chosen set
    while (chars.length < length) chars.push(all[randomInt(all.length)]);
    for (let i = chars.length - 1; i > 0; i -= 1) { const j = randomInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
    return { value: chars.join('').slice(0, length), bits: length * Math.log2(all.length) };
}

export function generatePassphrase(words) {
    const picked = Array.from({ length: words }, () => WORDS[randomInt(WORDS.length)]);
    const value = `${picked.join('-')}-${randomInt(100)}`;
    return { value, bits: words * Math.log2(WORDS.length) + Math.log2(100) };
}

function describe(bits) {
    if (bits >= 80) return ['Excellent', '#0f9d58', 100];
    if (bits >= 60) return ['Strong', '#34a853', 80];
    if (bits >= 45) return ['Fair', '#f4b400', 55];
    return ['Weak', '#d93025', 25];
}

const out = $('#pwOut');
if (out) {
    const len = $('#pwLen');
    let type = 'random';
    const opts = () => ({ upper: $('#pwUpper').checked, lower: $('#pwLower').checked, digits: $('#pwDigits').checked, symbols: $('#pwSymbols').checked, avoidAmbiguous: $('#pwAmbig').checked });

    const generate = () => {
        const words = Math.max(4, Math.min(12, Math.round(Number(len.value) / 3)));
        const result = type === 'words' ? generatePassphrase(words) : generatePassword(Number(len.value), opts());
        out.value = result.value;
        $('#pwLenOut').textContent = type === 'words' ? `${words} words` : len.value;
        const [label, colour, pct] = describe(result.bits);
        $('#pwBar').style.width = `${pct}%`;
        $('#pwBar').style.background = colour;
        $('#pwStrength').textContent = result.value ? `${label} · about ${Math.round(result.bits)} bits of entropy` : 'Choose at least one character type.';
    };

    segmented($('#pwType'), (value) => {
        type = value;
        $('#pwCharOpts').hidden = value === 'words';
        len.min = value === 'words' ? '12' : '8';
        len.max = value === 'words' ? '40' : '64';
        if (value === 'words' && Number(len.value) < 21) len.value = '21';
        generate();
    });
    [len, ...document.querySelectorAll('#pwCharOpts input')].forEach((el) => el.addEventListener('input', generate));
    $('#pwNew').addEventListener('click', () => { generate(); trackUse('password'); });
    $('#pwCopy').addEventListener('click', (e) => { copyText(out.value, e.currentTarget); trackUse('password'); });
    generate();
}
