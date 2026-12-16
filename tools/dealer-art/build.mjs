// 딜러·슬롯 심볼 그림 만들기: `npm run art:dealers`
// - public/sprites/dealers/딜러id.png : 딜러마다 1장, 칸 48×48 가로 5칸 = 대기0·대기1·공격0·공격1·맞음
// - public/sprites/symbols/심볼id.png : 슬롯 심볼(게코·도마뱀·뱀·카멜레온·거북·전설·크레 와일드·알)
// - docs/art/dealers-preview.png, docs/art/symbols-preview.png : 미리보기
// 외부 그림·AI 그림 없이, 이 폴더의 코드가 픽셀을 직접 찍는다. 규칙은 docs/ART_STYLE.md.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Painter } from './painter.mjs';
import { FRAMES } from './parts.mjs';
import { DEALERS } from './dealers.mjs';
import { SYMBOLS } from './symbols.mjs';
import { Bitmap } from '../hero-art/png.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const DATA = JSON.parse(readFileSync(resolve(ROOT, 'src/data/dealers.json'), 'utf8'));
const CELL = 48;
const OUT_D = resolve(ROOT, 'public/sprites/dealers');
const OUT_S = resolve(ROOT, 'public/sprites/symbols');

mkdirSync(OUT_D, { recursive: true });
mkdirSync(OUT_S, { recursive: true });
mkdirSync(resolve(ROOT, 'docs/art'), { recursive: true });

// 딜러 한 칸
export function drawDealer (id, F)
{
    const d = DEALERS[id];
    const P = new Painter(CELL, CELL);

    d.draw(P, F);

    return P.render({ pal: { white: '#FFFFFF', ...d.pal }, olAs: d.olAs, hit: !!F.hit, thick: d.thick, sep: d.sep });
}

const ids = Object.keys(DATA.dealers);
const cells = {};

for (const id of ids)
{
    if (!DEALERS[id]) throw new Error(`딜러 그림이 없음: ${id}`);
    const sheet = new Bitmap(CELL * FRAMES.length, CELL);

    cells[id] = FRAMES.map((F, i) =>
    {
        const c = drawDealer(id, F);

        sheet.blit(c, i * CELL, 0);

        return c;
    });
    writeFileSync(resolve(OUT_D, `${id}.png`), sheet.toPNG());
}

const syms = {};

for (const [ k, s ] of Object.entries(SYMBOLS))
{
    const P = new Painter(s.w, s.h);

    s.draw(P);
    syms[k] = P.render({ pal: { white: '#FFFFFF', ...s.pal }, olAs: s.olAs, thick: s.thick });
    if (s.post) s.post(syms[k]);
    writeFileSync(resolve(OUT_S, `${k}.png`), syms[k].toPNG());
}

// ---- 미리보기 ----
function bounds (list)
{
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;

    for (const b of list)
    {
        for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++)
        {
            if (!b.data[(y * b.w + x) * 4 + 3]) continue;
            x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
        }
    }

    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

function crop (b, r)
{
    const o = new Bitmap(r.w, r.h);

    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++)
    {
        const k = ((y + r.y) * b.w + x + r.x) * 4;

        if (b.data[k + 3]) o.set(x, y, [ ...b.data.subarray(k, k + 4) ]);
    }

    return o;
}

const DIGITS = [ '111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111' ];

function number (bmp, n, x, y, sc, rgb)
{
    [ ...String(n) ].forEach((d, k) =>
    {
        [ ...DIGITS[+d] ].forEach((bit, i) => { if (bit === '1') bmp.fill(x + (k * 4 + i % 3) * sc, y + Math.floor(i / 3) * sc, sc, sc, rgb); });
    });
}

const hex = (h) => [ 1, 3, 5 ].map((i) => parseInt(h.slice(i, i + 2), 16));
const BG = [ 0x2b, 0x21, 0x19 ];
const CARD = [ 0x3a, 0x2e, 0x24 ];
const INK = [ 0xf3, 0xe6, 0xc8 ];
const STAR = [ 0xff, 0xd2, 0x3f ];

// 게임과 같은 ★ 표시(3×3 노란 네모 + 검은 테두리, 칸 위 4픽셀)
function stars (bmp, cx, top, n, sc)
{
    for (let i = 0; i < n; i++)
    {
        const sx = cx - n * 2 + i * 4;
        const sy = top - 4;

        bmp.fill((sx - 1) * sc, (sy - 1) * sc, 5 * sc, 5 * sc, [ 0, 0, 0 ]);
        bmp.fill(sx * sc, sy * sc, 3 * sc, 3 * sc, STAR);
    }
}

// 딜러 미리보기
// 위: 16종(등급 띠 색, 번호 = 요청 목록 순서) 4배 / 가운데: 동작 5칸 × 16종 2배 / 아래: 게임 크기(1배를 3배 확대)로 전장 칸 간격에 ★1~★3
const ORDER = [ 'leo', 'gar', 'tok', 'day', 'knob', 'cha', 'lea', 'bea', 'btg', 'vei', 'hor', 'mon', 'corn', 'bal', 'sul', 'croc' ];
const SC = 4;
const box = bounds(ORDER.map((id) => cells[id][0]));
const cw = box.w * SC + 16;
const ch = box.h * SC + 40;
const COLS = 8;
const gridH = Math.ceil(ORDER.length / COLS) * (ch + 10) + 10;
const SC2 = 2;
const fb = bounds(ORDER.flatMap((id) => cells[id]));
const fw = fb.w * SC2 + 6;
const fh = fb.h * SC2 + 6;
const stripCols = 2;
const stripW = FRAMES.length * fw + 30;
const stripH = Math.ceil(ORDER.length / stripCols) * (fh + 4) + 10;
// 전장 맛보기: 3×3 칸(가로 20·세로 18 간격)에 같은 계열을 나란히, ★1~3
const FIELD_SC = 3;
const fieldW = 230;
const fieldH = 92;
const W = Math.max(COLS * (cw + 10) + 10, stripCols * stripW + 20, 2 * (fieldW * FIELD_SC + 20));
const H = gridH + stripH + fieldH * FIELD_SC + 40;
const P = new Bitmap(W, H);

P.fill(0, 0, W, H, BG);
ORDER.forEach((id, i) =>
{
    const x = 10 + (i % COLS) * (cw + 10);
    const y = 10 + Math.floor(i / COLS) * (ch + 10);

    P.fill(x, y, cw, ch, CARD);
    P.fill(x, y, cw, 4, hex(DATA.grades[DATA.dealers[id].grade].color));
    number(P, i + 1, x + 6, y + 10, 3, INK);
    P.blit(crop(cells[id][0], box), x + 8, y + 32, SC);
});

ORDER.forEach((id, i) =>
{
    const x0 = 10 + (i % stripCols) * stripW;
    const y = gridH + Math.floor(i / stripCols) * (fh + 4);

    number(P, i + 1, x0, y + fh / 2 - 6, 2, INK);
    cells[id].forEach((c, f) =>
    {
        const x = x0 + 26 + f * fw;

        P.fill(x, y, fw - 4, fh, CARD);
        P.blit(crop(c, fb), x + 2, y + 3, SC2);
    });
});

// 전장 맛보기(게임과 같은 1배 크기를 3배로): 왼쪽 = 게코 7종, 오른쪽 = 도마뱀 5종 + 뱀 2종 + 거북·악어. 줄마다 ★1·★2·★3
const LANE = [ 30, 48, 66 ];
const COLX = [ 22, 42, 62, 82, 102, 122, 142, 162, 182, 202 ];

function field (ox, oy, list)
{
    const F = new Bitmap(fieldW, fieldH);

    F.fill(0, 0, fieldW, fieldH, [ 0x3d, 0x5a, 0x2c ]);
    F.fill(0, 72, fieldW, 20, [ 0x5a, 0x40, 0x28 ]);
    list.forEach((id, i) =>
    {
        const r = i % 3;
        const c = Math.floor(i / 3);
        const b = bounds([ cells[id][0] ]);
        const img = crop(cells[id][0], b);
        const x = COLX[c] - Math.floor(b.w / 2);
        const y = LANE[r] - b.h + 1;

        F.blit(img, x, y);
        stars(F, COLX[c], y, r + 1, 1);
    });
    P.blit(F, ox, oy, FIELD_SC);
}

const fy = gridH + stripH + 20;

field(10, fy, [ 'leo', 'leo', 'leo', 'gar', 'tok', 'day', 'knob', 'cha', 'lea', 'lea', 'lea' ]);
field(10 + fieldW * FIELD_SC + 20, fy, [ 'bea', 'btg', 'vei', 'hor', 'mon', 'corn', 'bal', 'sul', 'croc', 'croc', 'croc', 'mon' ]);
writeFileSync(resolve(ROOT, 'docs/art/dealers-preview.png'), P.toPNG());

// 심볼 미리보기: 위 = 4배 크게, 아래 = 릴 칸처럼(바탕색 + 게임과 비슷한 크기 2배)
const SK = Object.keys(SYMBOLS);
const sb = { w: Math.max(...SK.map((k) => syms[k].w)), h: Math.max(...SK.map((k) => syms[k].h)) };
const S4 = 4;
const sw = sb.w * S4 + 20;
const sh = sb.h * S4 + 20;
const reelBg = { wd: [ 0xff, 0xe6, 0x9a ], eg: [ 0xf6, 0xec, 0xd6 ] };
const SW = SK.length * (sw + 10) + 10;
const SH = sh + 20 + (sb.h * 2 + 16) * 1 + 30;
const Q = new Bitmap(SW, SH);

Q.fill(0, 0, SW, SH, BG);
SK.forEach((k, i) =>
{
    const x = 10 + i * (sw + 10);

    Q.fill(x, 10, sw, sh, CARD);
    Q.blit(syms[k], x + 10 + (sb.w - syms[k].w) * S4 / 2, 20 + (sb.h - syms[k].h) * S4 / 2, S4);
    // 릴 칸 크기(2배)
    const rw = sb.w * 2 + 12;
    const rx = x + (sw - rw) / 2;
    const ry = sh + 30;

    Q.fill(rx, ry, rw, sb.h * 2 + 12, reelBg[k] ?? [ 0xf3, 0xe6, 0xc8 ]);
    Q.blit(syms[k], rx + 6 + (sb.w - syms[k].w), ry + 6 + (sb.h - syms[k].h), 2);
});
writeFileSync(resolve(ROOT, 'docs/art/symbols-preview.png'), Q.toPNG());

console.log(`딜러 ${ids.length}장 → public/sprites/dealers/, 심볼 ${SK.length}장 → public/sprites/symbols/, 미리보기 → docs/art/`);
for (const id of ORDER) { const b = bounds([ cells[id][0] ]); console.log(`  ${id} ${b.w}×${b.h}`); }
