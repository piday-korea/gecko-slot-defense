// 벌레·먹이 심볼·스테이지 배경 그림 만들기: `npm run art:bugs`
// - public/sprites/bugs/벌레id.png : 벌레마다 1장, 가로 7칸 = 걷기0·걷기1·걷기2·맞음·죽음0·죽음1·특수
// - public/sprites/symbols/f1.png·f2.png·f3.png : 슬롯 먹이 심볼(귀뚜라미·밀웜·누에, 칸 32×24)
// - public/sprites/stages/스테이지id.png·스테이지id-night.png : 전장 배경(224×126) 낮·밤
// - docs/art/enemies-preview.png, docs/art/symbols-preview.png, docs/art/stages-preview.png : 미리보기
// 외부 그림·AI 그림 없이, 이 폴더의 코드가 픽셀을 직접 찍는다. 규칙은 docs/ART_STYLE.md.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BugPainter, scaledPainter, flipOver, dissolve, glow, bounds } from './kit.mjs';
import { BUGS, FRAMES, groundOf } from './bugs.mjs';
import { stageBitmaps, FW, FH } from './stages.mjs';
import { Bitmap } from '../hero-art/png.mjs';
import { Painter } from '../dealer-art/painter.mjs';
import { DEALERS } from '../dealer-art/dealers.mjs';
import { FRAMES as DFRAMES } from '../dealer-art/parts.mjs';
import { SYMBOLS } from '../dealer-art/symbols.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const ENEMIES = JSON.parse(readFileSync(resolve(ROOT, 'src/data/enemies.json'), 'utf8'));
const STAGES = JSON.parse(readFileSync(resolve(ROOT, 'src/data/stages.json'), 'utf8')).stages;
const OUT_B = resolve(ROOT, 'public/sprites/bugs');
const OUT_S = resolve(ROOT, 'public/sprites/symbols');
const OUT_ST = resolve(ROOT, 'public/sprites/stages');

for (const d of [ OUT_B, OUT_S, OUT_ST, resolve(ROOT, 'docs/art') ]) mkdirSync(d, { recursive: true });

const IDS = Object.keys(ENEMIES).filter((k) => ENEMIES[k] && ENEMIES[k].hp);
const REVIVE_GLOW = [ 255, 143, 192 ];

// 벌레 한 칸(그림 함수가 그리는 칸)
function paintBug (b, F, P)
{
    P = P || new BugPainter(b.cell[0], b.cell[1]);
    b.draw(P, F);

    return P;
}

const render = (b, P, F) => P.paint({ pal: { white: '#FFFFFF', ...b.pal }, olAs: b.olAs, hit: !!F.hit, sep: b.sep });

// ---- 벌레 시트 ----
const cells = {};

for (const id of IDS)
{
    const b = BUGS[id];

    if (!b) throw new Error(`벌레 그림이 없음: ${id}`);
    const [ w, h ] = b.cell;
    const G = groundOf(b.cell);
    const fr = FRAMES.map((F) => (F.name.startsWith('die') ? null : render(b, paintBug(b, F), F)));

    fr[4] = flipOver(fr[0], G);
    fr[5] = dissolve(fr[0], G);
    // 바퀴벌레의 특수 칸 = 되살아남(분홍 빛 테두리 + 반짝임)
    if (id === 'roach') fr[6] = glow(fr[0], REVIVE_GLOW, [ [ 3, 8, [ 255, 255, 255 ] ], [ 24, 11, [ 255, 255, 255 ] ], [ 14, 9, [ 255, 220, 236 ] ] ]);
    const sheet = new Bitmap(w * FRAMES.length, h);

    fr.forEach((c, i) => sheet.blit(c, i * w, 0));
    writeFileSync(resolve(OUT_B, `${id}.png`), sheet.toPNG());
    cells[id] = fr;
}

// ---- 먹이 심볼: 같은 그림 함수를 칸 32×24에 맞게 키워서 그림(선·점은 그대로 1픽셀) ----
const FOOD = { f1: 'cri', f2: 'mw', f3: 'silk' };
const SW = 32;
const SH = 24;
const syms = {};

for (const [ k, id ] of Object.entries(FOOD))
{
    const b = BUGS[id];
    const F = FRAMES[1];
    const r = bounds([ render(b, paintBug(b, F), F) ]);
    const s = Math.min((SW - 2) / r.w, (SH - 4) / r.h, 1.5);
    const ox = (SW - r.w * s) / 2 - r.x * s;
    const oy = (SH - r.h * s) / 2 - r.y * s;
    const P = new BugPainter(SW, SH);

    b.draw(scaledPainter(P, s, ox, oy), F);
    syms[k] = render(b, P, F);
    writeFileSync(resolve(OUT_S, `${k}.png`), syms[k].toPNG());
}

// ---- 스테이지 배경 ----
const bgs = {};

for (const st of STAGES)
{
    bgs[st.id] = stageBitmaps(st.id);
    writeFileSync(resolve(OUT_ST, `${st.id}.png`), bgs[st.id].day.toPNG());
    writeFileSync(resolve(OUT_ST, `${st.id}-night.png`), bgs[st.id].night.toPNG());
}

// ---- 미리보기 ----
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

const hex = (h) => [ 1, 3, 5 ].map((i) => parseInt(h.slice(i, i + 2), 16));
const dealerCell = (id) => { const P = new Painter(48, 48); DEALERS[id].draw(P, DFRAMES[0]); return P.render({ pal: { white: '#FFFFFF', ...DEALERS[id].pal }, olAs: DEALERS[id].olAs, thick: DEALERS[id].thick, sep: DEALERS[id].sep }); };

// 벌레 미리보기: 스테이지별 줄. 왼쪽 번호(표 순서), 동작 7칸(걷기3·맞음·죽음2·특수)을 3배로.
// 아래: 게임과 같은 크기(1배)를 3배로 확대해 스테이지 배경 위에 딜러(레오파드)와 나란히
const ORDER = [ 'cri', 'gold', 'mw', 'silk', 'stag', 'man', 'hop', 'meal', 'wasp', 'rhino', 'queen', 'cav', 'roach', 'spid', 'centi', 'widow' ].filter((id) => IDS.includes(id));
const SC = 3;
const rows = ORDER.map((id) => ({ id, w: BUGS[id].cell[0], h: BUGS[id].cell[1] }));
const PW = Math.max(...rows.map((r) => 40 + FRAMES.length * (r.w * SC + 6)), 3 * (FW * 2 + 10) + 10);
const fieldY = rows.reduce((a, r) => a + r.h * SC + 6, 10) + 10;
const PH = fieldY + FH * 2 + 20;
const E = new Bitmap(PW, PH);

E.fill(0, 0, PW, PH, BG);
let yy = 10;

rows.forEach((r, i) =>
{
    const st = STAGES.find((s) => s.id === ENEMIES[r.id].stage);

    E.fill(4, yy, 4, r.h * SC, hex(st.color));
    number(E, i + 1, 12, yy + r.h * SC / 2 - 7, 3, INK);
    cells[r.id].forEach((c, f) =>
    {
        const x = 40 + f * (r.w * SC + 6);

        E.fill(x, yy, r.w * SC, r.h * SC, CARD);
        E.blit(c, x, yy, SC);
    });
    yy += r.h * SC + 6;
});

// 게임 크기 비교(스테이지마다: 딜러 1마리 + 그 스테이지 벌레), 2배
const LEO = crop(dealerCell('leo'), bounds([ dealerCell('leo') ]));

STAGES.forEach((st, i) =>
{
    const F = new Bitmap(FW, FH);

    F.blit(bgs[st.id].day, 0, 0);
    F.blit(LEO, 42 - Math.floor(LEO.w / 2), 104 - LEO.h + 1);
    const list = ORDER.filter((id) => ENEMIES[id].stage === st.id);
    const small = list.filter((id) => !BUGS[id].boss);
    const big = list.filter((id) => BUGS[id].boss);
    let x = 86;

    small.forEach((id, k) =>
    {
        const c = crop(cells[id][0], bounds([ cells[id][0] ]));
        const lane = k % 2 ? 122 : 86;

        F.blit(c, x, lane - c.h + 1);
        if (k % 2) x += 30;
    });
    x = 92;
    big.forEach((id) =>
    {
        const c = crop(cells[id][0], bounds([ cells[id][0] ]));

        F.blit(c, x, 106 - c.h + 1);
        x += c.w + 4;
    });
    E.blit(F, 10 + i * (FW * 2 + 10), fieldY, 2);
});
writeFileSync(resolve(ROOT, 'docs/art/enemies-preview.png'), E.toPNG());

// 심볼 미리보기(파충류 계열·크레 와일드·알 + 먹이 3종): 위 = 4배, 아래 = 릴 칸처럼 2배
const all = {};

for (const [ k, s ] of Object.entries(SYMBOLS))
{
    const P = new Painter(s.w, s.h);

    s.draw(P);
    all[k] = P.render({ pal: { white: '#FFFFFF', ...s.pal }, olAs: s.olAs, thick: s.thick });
    if (s.post) s.post(all[k]);
}

Object.assign(all, syms);
const SK = Object.keys(all);
const S4 = 4;
const cw = SW * S4 + 20;
const ch = SH * S4 + 20;
const reelBg = { wd: [ 0xff, 0xe6, 0x9a ], eg: [ 0xf6, 0xec, 0xd6 ] };
const QW = SK.length * (cw + 10) + 10;
const QH = ch + 20 + SH * 2 + 16 + 30;
const Q = new Bitmap(QW, QH);

Q.fill(0, 0, QW, QH, BG);
SK.forEach((k, i) =>
{
    const x = 10 + i * (cw + 10);
    const s = all[k];

    Q.fill(x, 10, cw, ch, CARD);
    Q.blit(s, x + 10 + (SW - s.w) * S4 / 2, 20 + (SH - s.h) * S4 / 2, S4);
    const rw = SW * 2 + 12;

    Q.fill(x + (cw - rw) / 2, ch + 30, rw, SH * 2 + 12, reelBg[k] ?? [ 0xf3, 0xe6, 0xc8 ]);
    Q.blit(s, x + (cw - rw) / 2 + 6 + (SW - s.w), ch + 36 + (SH - s.h), 2);
});
writeFileSync(resolve(ROOT, 'docs/art/symbols-preview.png'), Q.toPNG());

// 배경 미리보기: 왼쪽 낮, 오른쪽 밤, 3배
const B3 = 3;
const Z = new Bitmap(2 * FW * B3 + 30, STAGES.length * (FH * B3 + 10) + 10);

Z.fill(0, 0, Z.w, Z.h, BG);
STAGES.forEach((st, i) =>
{
    Z.blit(bgs[st.id].day, 10, 10 + i * (FH * B3 + 10), B3);
    Z.blit(bgs[st.id].night, 20 + FW * B3, 10 + i * (FH * B3 + 10), B3);
});
writeFileSync(resolve(ROOT, 'docs/art/stages-preview.png'), Z.toPNG());

console.log(`벌레 ${IDS.length}장 → public/sprites/bugs/, 먹이 심볼 3장 → public/sprites/symbols/, 배경 ${STAGES.length * 2}장 → public/sprites/stages/, 미리보기 → docs/art/`);
for (const id of ORDER) { const r = bounds([ cells[id][0] ]); console.log(`  ${id} ${r.w}×${r.h}`); }
