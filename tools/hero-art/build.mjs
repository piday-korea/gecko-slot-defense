// 크레 그림 만들기: `npm run art:hero`
// 모프마다 스프라이트 시트 1장(public/sprites/hero/모프id.png)과, 14종 미리보기(docs/art/morphs-preview.png)를 만든다.
// 시트 배치: 칸 48×48, 가로 5칸 = 대기0·대기1·공격0·공격1·맞음, 세로 8줄 = 성장 단계 4개 × (꼬리 있음 / 꼬리 없음(프로그버트))
// 외부 그림·AI 그림 없이, 이 폴더의 코드가 픽셀을 직접 찍는다. 규칙은 docs/ART_STYLE.md.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CELL, FRAMES, STAGES } from './geckoShape.mjs';
import { LOOKS } from './morphLooks.mjs';
import { drawCell } from './paint.mjs';
import { Bitmap } from './png.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const MORPHS = JSON.parse(readFileSync(resolve(ROOT, 'src/data/morphs.json'), 'utf8')).morphs;
const OUT = resolve(ROOT, 'public/sprites/hero');

mkdirSync(OUT, { recursive: true });
mkdirSync(resolve(ROOT, 'docs/art'), { recursive: true });

const cells = {};

for (const m of MORPHS)
{
    const look = LOOKS[m.id];

    if (!look) throw new Error(`모프 색이 없음: ${m.id}`);
    const sheet = new Bitmap(CELL * FRAMES.length, CELL * STAGES.length * 2);

    cells[m.id] = [];
    STAGES.forEach((_, st) =>
    {
        for (const frog of [ 0, 1 ])
        {
            FRAMES.forEach((f, i) =>
            {
                const c = drawCell(look, st, f, !!frog);

                sheet.blit(c, i * CELL, (st * 2 + frog) * CELL);
                if (!frog) (cells[m.id][st] ||= [])[i] = c;
            });
        }
    });
    writeFileSync(resolve(OUT, `${m.id}.png`), sheet.toPNG());
}

// ---- 미리보기 ----
// 그림이 실제로 차지하는 영역
function bounds (list)
{
    let x0 = CELL, y0 = CELL, x1 = -1, y1 = -1;

    for (const b of list)
    {
        for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++)
        {
            if (!b.data[(y * CELL + x) * 4 + 3]) continue;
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
        const k = ((y + r.y) * CELL + x + r.x) * 4;

        if (b.data[k + 3]) o.set(x, y, [ ...b.data.subarray(k, k + 4) ]);
    }

    return o;
}

// 3×5 숫자 글꼴
const DIGITS = [ '111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111' ];

function number (bmp, n, x, y, sc, rgb)
{
    [ ...String(n) ].forEach((d, k) =>
    {
        [ ...DIGITS[+d] ].forEach((bit, i) => { if (bit === '1') bmp.fill(x + (k * 4 + i % 3) * sc, y + Math.floor(i / 3) * sc, sc, sc, rgb); });
    });
}

const BG = [ 0x2b, 0x21, 0x19 ];
const CARD = [ 0x3a, 0x2e, 0x24 ];
const INK = [ 0xf3, 0xe6, 0xc8 ];
const SC = 4;
const adultBox = bounds(MORPHS.map((m) => cells[m.id][3][0]));
const cw = adultBox.w * SC + 24;
const ch = adultBox.h * SC + 44;
const COLS = 7;
const gridH = Math.ceil(MORPHS.length / COLS) * (ch + 12) + 12;

// 아래쪽: 노멀 모프의 성장 단계 4개 × 동작 5칸
const SC2 = 3;
const stripRow = CELL * SC2 + 8;
const W = Math.max(COLS * (cw + 12) + 12, FRAMES.length * (CELL * SC2 + 8) + 60);
const H = gridH + 20 + STAGES.length * stripRow + 12;
const P = new Bitmap(W, H);

P.fill(0, 0, W, H, BG);
MORPHS.forEach((m, i) =>
{
    const x = 12 + (i % COLS) * (cw + 12);
    const y = 12 + Math.floor(i / COLS) * (ch + 12);

    P.fill(x, y, cw, ch, CARD);
    number(P, i + 1, x + 6, y + 6, 3, INK);
    P.blit(crop(cells[m.id][3][0], adultBox), x + 12, y + 32, SC);
});

const ref = MORPHS[0].id;

STAGES.forEach((_, st) =>
{
    const y = gridH + 20 + st * stripRow;

    number(P, st + 1, 16, y + CELL * SC2 / 2 - 8, 3, INK);
    FRAMES.forEach((f, i) =>
    {
        const x = 60 + i * (CELL * SC2 + 8);

        P.fill(x, y, CELL * SC2, CELL * SC2, CARD);
        P.blit(cells[ref][st][i], x, y, SC2);
    });
});

writeFileSync(resolve(ROOT, 'docs/art/morphs-preview.png'), P.toPNG());
console.log(`시트 ${MORPHS.length}장 → public/sprites/hero/, 미리보기 → docs/art/morphs-preview.png (성체 실제 크기 ${adultBox.w}×${adultBox.h})`);
