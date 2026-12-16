// 아이콘·둥지(사육장)·꾸미기·카드 테두리·타이틀 조각 그림 만들기: `npm run art:ui`
// - public/sprites/ui/ui.png + ui.json : 모든 조각을 한 장에 모은 그림(Phaser 아틀라스 형식). 게임은 조각마다 이름으로 꺼내 쓴다
//   (조각 이름 목록은 src/game/art/uiArt.js 첫머리 주석)
// - docs/art/icons-preview.png : 아이콘 모음 미리보기(4배)
// 외부 그림·AI 그림 없이, 이 폴더의 코드가 픽셀을 직접 찍는다. 규칙은 docs/ART_STYLE.md.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Bitmap, Painter, paste, trim, sparkle } from './kit.mjs';
import { SKILL_ICONS, buffIcon, CURRENCY, lockIcon, NEST_BUTTONS, PROMO_ICONS, tailDecoy, rainbowStar } from './icons.mjs';
import * as N from './nest.mjs';
import { drawCell } from '../hero-art/paint.mjs';
import { LOOKS } from '../hero-art/morphLooks.mjs';
import { SYMBOLS } from '../dealer-art/symbols.mjs';
import { EGG_IDS, egg, crack, halves } from './eggs.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const json = (p) => JSON.parse(readFileSync(resolve(ROOT, p), 'utf8'));
const SKILLS = json('src/data/skills.json');
const FEED = json('src/data/feed.json');
const DAILY = json('src/data/daily.json');
const OUT = resolve(ROOT, 'public/sprites/ui');

mkdirSync(OUT, { recursive: true });
mkdirSync(resolve(ROOT, 'docs/art'), { recursive: true });

const pieces = {}; // 이름 → Bitmap

// ---- 아이콘 ----
for (const [ k, v ] of Object.entries(SKILLS.skills)) pieces['skill-' + k] = SKILL_ICONS[k](v.color);
const gradeColor = Object.fromEntries(FEED.grades.map((g) => [ g.id, g.color ]));

for (const b of FEED.buffs) pieces['buff-' + b.id] = buffIcon(b.icon, gradeColor[b.grade]);
for (const [ k, f ] of Object.entries(CURRENCY)) pieces['cur-' + k] = f();
pieces.lock = lockIcon();
for (const [ k, f ] of Object.entries(NEST_BUTTONS)) pieces['nb-' + k] = f();
for (const [ k, f ] of Object.entries(PROMO_ICONS)) pieces['pb-' + k] = f();
pieces.tail = tailDecoy();
pieces['rainbow-star'] = rainbowStar();
for (const k of [ 'normal', 'gold', 'rainbow' ]) pieces['card-' + k] = N.cardFrame(k);

// ---- 둥지 사육장 ----
const nest = {
    'nest-wall': N.wall(), 'nest-soil': N.soil(), 'nest-moss': N.mossFloor(), 'nest-frameV': N.frameV(), 'nest-frameH': N.frameH(), 'nest-hide': N.hide(), 'nest-food': N.foodBowl(), 'nest-water': N.waterBowl(), 'nest-branch': N.branch(),
    'deco-cork': N.corkTrunk(), 'deco-vineTop': N.vineTop(), 'deco-vineLong': N.vineLong(), 'deco-vineShort': N.vineShort(),
    'deco-fly': N.firefly(), 'deco-goldH': N.goldH(), 'deco-goldV': N.goldV(), 'deco-goldCorner': N.goldCorner(), 'deco-goldGem': N.goldGem()
};

Object.assign(pieces, nest);

// ---- 꾸미기 미리보기 58×48 (꾸미기 창에서 3배): 작은 사육장 + 그 장식 하나 ----
const PW = 58;
const PH = 48;
const baby = trim(drawCell(LOOKS.normal, 1, 'idle0', false));

function miniRoom (id)
{
    const b = new Bitmap(PW, PH);
    const floorTop = PH - 10;

    paste(b, nest['nest-wall'], -3, -40);
    const fl = id === 'moss' ? nest['nest-moss'] : nest['nest-soil'];

    // 장식(크레 뒤)
    if (id === 'cork') paste(b, cropTop(nest['deco-cork'], PH - 2), PW - 18, 2);
    if (id === 'vine')
    {
        for (let x = 0; x < PW; x += 48) paste(b, nest['deco-vineTop'], x, 1);
        paste(b, nest['deco-vineShort'], 1, 5);
        paste(b, nest['deco-vineShort'], PW - 13, 5);
    }

    for (let x = -4; x < PW; x += 32) paste(b, fl, x, floorTop - 3);
    paste(b, baby, Math.round((PW - baby.w) / 2), floorTop + 3 - baby.h);
    if (id === 'fly') for (const [ x, y ] of [ [ 6, 8 ], [ 18, 4 ], [ 44, 10 ], [ 50, 22 ], [ 9, 24 ], [ 34, 3 ] ]) paste(b, nest['deco-fly'], x, y);

    // 유리 틀
    for (let y = 0; y < PH; y += 16) { paste(b, nest['nest-frameV'], 0, y); paste(b, nest['nest-frameV'], PW - 4, y); }
    for (let x = 0; x < PW; x += 16) paste(b, nest['nest-frameH'], x, 0);

    if (id === 'gold')
    {
        for (let x = 0; x < PW; x += 8) { paste(b, nest['deco-goldH'], x, 0); paste(b, nest['deco-goldH'], x, PH - 3); }
        for (let y = 0; y < PH; y += 8) { paste(b, nest['deco-goldV'], 0, y); paste(b, nest['deco-goldV'], PW - 3, y); }
        for (const [ x, y ] of [ [ -1, -1 ], [ PW - 8, -1 ], [ -1, PH - 6 ], [ PW - 8, PH - 6 ] ]) paste(b, nest['deco-goldGem'], x, y);
        sparkle(b, 12, 6, false);
        sparkle(b, 46, 40, false);
    }

    return b;
}

function cropTop (src, h)
{
    const o = new Bitmap(src.w, h);

    for (let y = 0; y < h; y++) for (let x = 0; x < src.w; x++)
    {
        const k = ((y + src.h - h) * src.w + x) * 4;

        if (src.data[k + 3]) o.set(x, y, [ ...src.data.subarray(k, k + 4) ]);
    }

    return o;
}

for (const it of DAILY.deco.items) pieces['deco-prev-' + it.id] = miniRoom(it.id);

// ---- 알 보너스: 알 7종(20×26) + 금 4단계 + 깨진 껍데기 위·아래 ----
for (const id of EGG_IDS)
{
    pieces['egg-' + id] = egg(id);
    for (let k = 1; k <= 4; k++) pieces[`eggcrack-${id}-${k}`] = crack(id, k);
    const hv = halves(id);

    pieces['eggtop-' + id] = hv.top;
    pieces['eggbot-' + id] = hv.bot;
}

// ---- 타이틀: 받침 + 흐린 슬롯 릴 3개(파충류 심볼) ----
pieces['title-perch'] = N.perch();
const sym = (k) =>
{
    const s = SYMBOLS[k];
    const P = new Painter(s.w, s.h);

    s.draw(P);
    const b = P.render({ pal: { white: '#FFFFFF', ...s.pal }, olAs: s.olAs, thick: s.thick });

    if (s.post) s.post(b);

    return b;
};
const reels = new Bitmap(3 * 36 + 8, 3 * 26 + 8);
const reelCols = [ [ 'gk', 'wd', 'eg' ], [ 'sn', 'gk', 'tu' ], [ 'ch', 'lz', 'wd' ] ];

reels.fill(0, 0, reels.w, reels.h, [ 74, 56, 40, 255 ]);
reelCols.forEach((col, i) =>
{
    const x = 4 + i * 36;

    reels.fill(x, 4, 34, 3 * 26, [ 236, 226, 204, 255 ]);
    col.forEach((k, j) => paste(reels, sym(k), x + 1, 4 + j * 26 + 1));
});
pieces['title-reels'] = N.desat(reels, 0.55, 0.35);

// ---- 아틀라스로 묶기 (높이 순서로 줄 채우기) ----
const MAXW = 512;
const names = Object.keys(pieces).sort((a, b) => pieces[b].h - pieces[a].h || a.localeCompare(b));
const frames = {};
let x = 0;
let y = 0;
let rowH = 0;

for (const n of names)
{
    const p = pieces[n];

    if (x + p.w > MAXW) { x = 0; y += rowH + 1; rowH = 0; }
    frames[n] = { x, y, w: p.w, h: p.h };
    x += p.w + 1;
    rowH = Math.max(rowH, p.h);
}

const atlas = new Bitmap(MAXW, y + rowH);

for (const n of names) paste(atlas, pieces[n], frames[n].x, frames[n].y);
writeFileSync(resolve(OUT, 'ui.png'), atlas.toPNG());
writeFileSync(resolve(OUT, 'ui.json'), JSON.stringify({
    frames: Object.fromEntries(names.map((n) => [ n, { frame: frames[n], rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, ...frames[n] }, sourceSize: { w: frames[n].w, h: frames[n].h } } ])),
    meta: { image: 'ui.png', size: { w: atlas.w, h: atlas.h }, scale: '1', branch: N.BRANCH }
}, null, 1));

// ---- 아이콘 모음 미리보기 (4배): 줄마다 한 묶음 ----
const groups = [
    Object.keys(SKILLS.skills).map((k) => 'skill-' + k).concat([ 'rainbow-star' ]),
    FEED.buffs.map((b) => 'buff-' + b.id),
    Object.keys(CURRENCY).map((k) => 'cur-' + k).concat([ 'lock', 'tail' ]),
    Object.keys(NEST_BUTTONS).map((k) => 'nb-' + k).concat(Object.keys(PROMO_ICONS).map((k) => 'pb-' + k)),
    [ 'card-normal', 'card-gold', 'card-rainbow' ],
    DAILY.deco.items.map((it) => 'deco-prev-' + it.id)
];
const SC = 4;
const GAP = 12;
const scOf = (g) => (g[0].startsWith('card') ? 2 : g[0].startsWith('deco-prev') ? 3 : SC);
const rowW = (g) => g.reduce((a, n) => a + pieces[n].w * scOf(g) + GAP, GAP);
const PVW = Math.max(...groups.map(rowW));
const PVH = groups.reduce((a, g) => a + Math.max(...g.map((n) => pieces[n].h)) * scOf(g) + GAP, GAP);
const pv = new Bitmap(PVW, PVH);

pv.fill(0, 0, PVW, PVH, [ 43, 33, 25, 255 ]);
let py = GAP;

for (const g of groups)
{
    const sc = scOf(g);
    let px = GAP;
    const h = Math.max(...g.map((n) => pieces[n].h)) * sc;

    for (const n of g)
    {
        if (n.startsWith('card')) pv.fill(px, py, pieces[n].w * sc, pieces[n].h * sc, n === 'card-gold' ? [ 106, 74, 16, 255 ] : n === 'card-rainbow' ? [ 42, 58, 106, 255 ] : [ 58, 48, 70, 255 ]);
        paste(pv, pieces[n], px, py, sc);
        px += pieces[n].w * sc + GAP;
    }

    py += h + GAP;
}

writeFileSync(resolve(ROOT, 'docs/art/icons-preview.png'), pv.toPNG());

// ---- 알 보너스 미리보기 (5배): 위 = 알 7종, 아래 = 노멀 알 금 0~4단계 + 깨진 껍데기(파이드) ----
{
    const ES = 5;
    const cw = 20 * ES + GAP;
    const ev = new Bitmap(GAP + 7 * cw, GAP + 2 * (26 * ES + GAP));

    ev.fill(0, 0, ev.w, ev.h, [ 43, 33, 25, 255 ]);
    EGG_IDS.forEach((id, i) => paste(ev, pieces['egg-' + id], GAP + i * cw, GAP, ES));
    const y2 = GAP * 2 + 26 * ES;

    for (let k = 0; k <= 4; k++)
    {
        paste(ev, pieces['egg-normal'], GAP + k * cw, y2, ES);
        if (k) paste(ev, pieces[`eggcrack-normal-${k}`], GAP + k * cw, y2, ES);
    }

    paste(ev, pieces['eggtop-pied'], GAP + 5 * cw, y2 - 4 * ES, ES);
    paste(ev, pieces['eggbot-pied'], GAP + 5 * cw, y2 + 2 * ES, ES);
    paste(ev, pieces['eggtop-albino'], GAP + 6 * cw, y2 - 4 * ES, ES);
    paste(ev, pieces['eggbot-albino'], GAP + 6 * cw, y2 + 2 * ES, ES);
    writeFileSync(resolve(ROOT, 'docs/art/eggs-preview.png'), ev.toPNG());
}
console.log(`ui.png ${atlas.w}×${atlas.h}, 조각 ${names.length}개, icons-preview ${PVW}×${PVH}`);
