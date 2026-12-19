// 크레 옷 미리보기: `npm run art:outfits` (기획서 10.22, docs/ART_STYLE.md 19장)
//   docs/art/outfits-preview.png        옷 23종을 성체 노멀에 하나씩 (4배, 순서는 src/data/outfits.json)
//   docs/art/outfits-stages-preview.png 베이비·아성체·준성체·성체(줄)마다 같은 옷차림 5벌(칸) + 여러 모프·동작
//   docs/art/outfits-ad-preview.png     광고 보상 옷 3종(기획서 10.23): 줄 = 성장 단계, 칸 = 3D 안경 · 감독 베레모 · 필름 망토 · 셋 다
// 게임 안의 옷 그림은 PNG가 아니라 게임이 같은 코드(outfitPaint.mjs)로 그때그때 그린다.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CELL } from './geckoShape.mjs';
import { drawCell } from './paint.mjs';
import { drawOutfits } from './outfitPaint.mjs';
import { lookById, individualLook } from './individual.mjs';
import { Bitmap } from './png.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const DATA = JSON.parse(readFileSync(resolve(ROOT, 'src/data/outfits.json'), 'utf8'));
const BG = [ 43, 33, 25, 255 ];
const CARD = [ 58, 46, 36, 255 ];
const EDGE = [ 11, 7, 5, 255 ];
const BOX = { x: 2, y: 14, w: 44, h: 34 }; // 칸 안에서 크레 + 옷이 들어가는 곳

mkdirSync(resolve(ROOT, 'docs/art'), { recursive: true });

function dressed (look, st, frame, wear)
{
    return drawOutfits(drawCell(look, st, frame, false), st, frame, wear);
}

function card (P, bmp, x, y, sc)
{
    P.fill(x, y, BOX.w * sc + 12, BOX.h * sc + 12, EDGE);
    P.fill(x + 3, y + 3, BOX.w * sc + 6, BOX.h * sc + 6, CARD);
    const cut = new Bitmap(BOX.w, BOX.h);

    for (let j = 0; j < BOX.h; j++) for (let i = 0; i < BOX.w; i++)
    {
        const k = ((BOX.y + j) * CELL + BOX.x + i) * 4;

        if (bmp.data[k + 3]) cut.set(i, j, [ ...bmp.data.subarray(k, k + 4) ]);
    }
    P.blit(cut, x + 6, y + 6, sc);
}

// ---- 1) 옷 23종 ----
{
    const items = DATA.items;
    const COLS = 5;
    const SC = 4;
    const cw = BOX.w * SC + 12;
    const ch = BOX.h * SC + 12;
    const rows = Math.ceil(items.length / COLS);
    const W = 16 + COLS * (cw + 12);
    const H = 16 + rows * (ch + 12);
    const P = new Bitmap(W, H);

    P.fill(0, 0, W, H, BG);
    items.forEach((it, i) =>
    {
        card(P, dressed(lookById('normal'), 3, 'idle0', { [it.slot]: it.id }), 16 + (i % COLS) * (cw + 12), 16 + Math.floor(i / COLS) * (ch + 12), SC);
    });
    writeFileSync(resolve(ROOT, 'docs/art/outfits-preview.png'), P.toPNG());
}

// ---- 2) 성장 단계별 옷 위치 ----
{
    const sets = [
        { head: 'cricketHat', face: 'roundGlasses', neck: 'bowtie', back: 'backpack' },
        { head: 'crown', face: 'heartShades', neck: 'piNecklace', back: 'rainbowCape' },
        { head: 'hibiscus', face: 'goggles', neck: 'scarf', back: 'leafCape' },
        { head: 'eggHat', face: 'starShades', neck: 'bell', back: 'dragonWings' },
        { head: 'ribbon', face: null, neck: 'clover', back: 'cricketBag' }
    ];
    const looks = [ lookById('normal'), lookById('lilly'), individualLook('axanthic', 12345, { pin: 0.8 }), lookById('choco'), lookById('supercap') ];
    const SC = 3;
    const cw = BOX.w * SC + 12;
    const ch = BOX.h * SC + 12;
    const frames = [ 'idle1', 'atk1', 'blink', 'wag0' ];
    const W = 16 + sets.length * (cw + 12);
    const H = 16 + (4 + 1) * (ch + 12);
    const P = new Bitmap(W, H);

    P.fill(0, 0, W, H, BG);
    for (let st = 0; st < 4; st++)
    {
        sets.forEach((w, i) => card(P, dressed(looks[i], st, 'idle0', w), 16 + i * (cw + 12), 16 + st * (ch + 12), SC));
    }
    // 맨 아래 줄: 동작이 바뀌어도 옷이 따라가는지 (성체)
    frames.forEach((f, i) => card(P, dressed(looks[i], 3, f, sets[i]), 16 + i * (cw + 12), 16 + 4 * (ch + 12), SC));
    writeFileSync(resolve(ROOT, 'docs/art/outfits-stages-preview.png'), P.toPNG());
}

// ---- 3) 광고 보상 옷 3종 (단계마다) ----
{
    const sets = [ { face: 'glasses3d' }, { head: 'beret' }, { back: 'filmCape' }, { head: 'beret', face: 'glasses3d', back: 'filmCape' } ];
    const looks = [ lookById('normal'), lookById('lilly'), lookById('choco'), lookById('axanthic') ];
    const SC = 4;
    const cw = BOX.w * SC + 12;
    const ch = BOX.h * SC + 12;
    const W = 16 + sets.length * (cw + 12);
    const H = 16 + 4 * (ch + 12);
    const P = new Bitmap(W, H);

    P.fill(0, 0, W, H, BG);
    for (let st = 0; st < 4; st++) sets.forEach((w, i) => card(P, dressed(looks[i], st, 'idle0', w), 16 + i * (cw + 12), 16 + st * (ch + 12), SC));
    writeFileSync(resolve(ROOT, 'docs/art/outfits-ad-preview.png'), P.toPNG());
}

console.log('미리보기 → docs/art/outfits-preview.png, docs/art/outfits-stages-preview.png, docs/art/outfits-ad-preview.png');
