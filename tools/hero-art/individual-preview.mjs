// 메이팅 그림 미리보기: `npm run art:mating`
//   docs/art/mating-supers-preview.png  — 위: 카푸치노 · 슈퍼 카푸치노 · 세이블 · 슈퍼 세이블 (성체, 크게) / 아래: 같은 넷의 베이비·아성체
//   docs/art/mating-individuals-preview.png — 같은 모프(아잔틱·노멀·릴리화이트·슈퍼 카푸치노) 6마리씩, 개체 고유 번호(시드)와 무늬 세기만 다름
// 게임 안 그림(src/game/art/creArt.js)과 같은 코드(paint.mjs + individual.mjs)로 그린다. 외부·AI 이미지 없음.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CELL } from './geckoShape.mjs';
import { drawCell } from './paint.mjs';
import { Bitmap } from './png.mjs';
import { individualLook, lookById } from './individual.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const BG = [ 0x2b, 0x21, 0x19 ];
const CARD = [ 0x3a, 0x2e, 0x24 ];
const INK = [ 0xf3, 0xe6, 0xc8 ];
const DIGITS = [ '111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111' ];

function number (bmp, n, x, y, sc, rgb)
{
    [ ...String(n) ].forEach((d, k) =>
    {
        [ ...DIGITS[+d] ].forEach((bit, i) => { if (bit === '1') bmp.fill(x + (k * 4 + i % 3) * sc, y + Math.floor(i / 3) * sc, sc, sc, rgb); });
    });
}

// 같은 시드면 같은 수가 나오는 난수
function rng (seed)
{
    let a = seed >>> 0;

    return () =>
    {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);

        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// 그림 영역만 잘라 sc배로 카드에 붙이기 (성체 그림 기준 x 8~44, y 14~40)
const BOX = { x: 2, y: 12, w: 44, h: 30 };

function card (P, cell, x, y, sc, label)
{
    P.fill(x, y, BOX.w * sc + 16, BOX.h * sc + 30, CARD);
    if (label !== undefined) number(P, label, x + 6, y + 6, 3, INK);
    const crop = new Bitmap(BOX.w, BOX.h);

    for (let j = 0; j < BOX.h; j++) for (let i = 0; i < BOX.w; i++)
    {
        const k = ((j + BOX.y) * CELL + i + BOX.x) * 4;

        if (cell.data[k + 3]) crop.set(i, j, [ ...cell.data.subarray(k, k + 4) ]);
    }
    P.blit(crop, x + 8, y + 24, sc);
}

// ---- 1) 슈퍼 비교 ----
{
    const ids = [ 'cappuccino', 'supercap', 'sable', 'supersable' ];
    const SC = 6;
    const cw = BOX.w * SC + 16;
    const ch = BOX.h * SC + 30;
    const SC2 = 3;
    const cw2 = BOX.w * SC2 + 16;
    const ch2 = BOX.h * SC2 + 30;
    const W = 16 + ids.length * (cw + 16);
    const H = 16 + ch + 16 + ch2 + 16;
    const P = new Bitmap(W, H);

    P.fill(0, 0, W, H, BG);
    ids.forEach((id, i) =>
    {
        const x = 16 + i * (cw + 16);

        card(P, drawCell(lookById(id), 3, 'idle0', false), x, 16, SC, i + 1);
        [ 0, 1 ].forEach((st, j) => card(P, drawCell(lookById(id), st, 'idle0', false), x + j * (cw2 + 8), 16 + ch + 16, SC2));
    });
    writeFileSync(resolve(ROOT, 'docs/art/mating-supers-preview.png'), P.toPNG());
}

// ---- 2) 같은 모프, 다른 개체 ----
{
    const rows = [ 'axanthic', 'normal', 'lilly', 'supercap' ];
    const N = 6;
    const SC = 3;
    const cw = BOX.w * SC + 16;
    const ch = BOX.h * SC + 30;
    const W = 16 + N * (cw + 12);
    const H = 16 + rows.length * (ch + 12);
    const P = new Bitmap(W, H);
    const r = rng(20261218);
    const ids = [ 'pin', 'harl', 'wall', 'dot', 'tiger', 'flame' ];

    P.fill(0, 0, W, H, BG);
    rows.forEach((id, row) =>
    {
        for (let i = 0; i < N; i++)
        {
            const seed = Math.floor(r() * 4294967296) >>> 0;
            const pat = Object.fromEntries(ids.map((p) => [ p, Math.round(r() * r() * 100) / 100 ]));

            pat[ids[i]] = 0.9; // 칸마다 한 가지 무늬를 세게(무엇이 어떻게 보이는지 보려고)
            card(P, drawCell(individualLook(id, seed, pat), 3, 'idle0', false), 16 + i * (cw + 12), 16 + row * (ch + 12), SC, row + 1);
        }
    });
    writeFileSync(resolve(ROOT, 'docs/art/mating-individuals-preview.png'), P.toPNG());
}

console.log('미리보기 → docs/art/mating-supers-preview.png, docs/art/mating-individuals-preview.png');
