// 부화한 크레의 개체 그림 (기획서 10.20, docs/ART_STYLE.md 17장) + 옷 입은 크레 (기획서 10.22, 19장).
// 도감 크레 그림(시트, morphArt.js)과 같은 코드(tools/hero-art/paint.mjs)로, 개체 고유 번호(시드)와 무늬 세기를 넣어
// 게임 안에서 바로 픽셀을 찍는다. 같은 개체는 늘 같은 시드라 다시 열어도 같은 모습이다. 외부·AI 이미지 없음.
// 옷은 그 위에 tools/hero-art/outfitPaint.mjs로 그려 그림 안에 같이 굽는다(걷기·뒤집기·기울기에 옷이 같이 움직임).
// 그림 키에 옷차림 글자(wearSig)가 들어가서, 옷을 바꾸면 새 그림을 만든다.
// 필요할 때 성장 단계 하나씩만 만든다(목록 아이콘·둥지 대기 2칸, 둥지 크레는 쓰다듬기 반응 3칸 더).
import { drawCell } from '../../../tools/hero-art/paint.mjs';
import { individualLook, lookById } from '../../../tools/hero-art/individual.mjs';
import { drawOutfits } from '../../../tools/hero-art/outfitPaint.mjs';
import { wearSig, wearForArt } from '../dress/dressLogic';

const CELL = 48;
const MOODS = [ 'blink', 'wag0', 'wag1' ]; // 쓰다듬기 반응 칸 (눈 감기 · 꼬리 살랑 2칸)

const sigOf = (id) => wearSig(id) || '-';

// 둥지 그림(1배): f = 0 대기0 · 1 대기1 · 'blink' · 'wag0' · 'wag1'
export const creTexKey = (id, st, f) => `cre-${id}-${st}-${sigOf(id)}-${f}`;
export const creIconKey = (id, st) => `creicon-${id}-${st}-${sigOf(id)}`; // 목록 아이콘(그림만 꼭 맞게 2배)

const boxes = new Map(); // 그림 키 앞부분 → 자른 상자 (반응 칸도 같은 상자로 잘라 흔들리지 않게)

export function bounds (bmps)
{
    let x0 = CELL, y0 = CELL, x1 = -1, y1 = -1;

    for (const b of bmps)
    {
        for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++)
        {
            if (!b.data[(y * CELL + x) * 4 + 3]) continue;
            x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
        }
    }

    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// 그림 한 칸(Bitmap)의 box 영역을 sc배 캔버스로
export function cut (bmp, box, sc = 1)
{
    const cv = document.createElement('canvas');

    cv.width = box.w * sc;
    cv.height = box.h * sc;
    const g = cv.getContext('2d');
    const img = g.createImageData(box.w, box.h);

    for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++)
    {
        const sx = box.x + x;
        const sy = box.y + y;

        if (sx < 0 || sy < 0 || sx >= CELL || sy >= CELL) continue;
        img.data.set(bmp.data.subarray((sy * CELL + sx) * 4, (sy * CELL + sx) * 4 + 4), (y * box.w + x) * 4);
    }

    if (sc === 1) g.putImageData(img, 0, 0);
    else
    {
        const tmp = document.createElement('canvas');

        tmp.width = box.w;
        tmp.height = box.h;
        tmp.getContext('2d').putImageData(img, 0, 0);
        g.imageSmoothingEnabled = false;
        g.drawImage(tmp, 0, 0, box.w * sc, box.h * sc);
    }

    return cv;
}

// 크레 색·무늬: 도감 크레는 도감 그림과 똑같이(모프 기본 그림), 부화한 크레는 개체 무늬
const lookOfCre = (cre) => (cre.founder ? lookById(cre.look) : individualLook(cre.look, cre.seed, cre.pat));

// 옷 입은 크레 한 칸 (Bitmap 48×48). wear를 주면 그 옷차림, 없으면 그 크레의 지금 옷차림
export function dressedCell (cre, st, frame, wear = null)
{
    return drawOutfits(drawCell(lookOfCre(cre), st, frame, false), st, frame, wear || wearForArt(cre.id));
}

// cre = view() 결과 { id, founder, look(그림 id), seed, pat }. st = 성장 단계 번호. 이미 있으면 다시 만들지 않는다
export function ensureCreArt (scene, cre, st)
{
    if (scene.textures.exists(creIconKey(cre.id, st))) return;

    // 가운데·바닥은 옷을 벗은 그림으로 정하고(옷이 바뀌어도 크레 자리가 그대로), 자르는 크기는 옷까지 넉넉하게
    const look = lookOfCre(cre);
    const wear = wearForArt(cre.id);
    const naked = drawCell(look, st, 'idle0', false);
    const cells = [ 'idle0', 'idle1' ].map((f) => drawOutfits(drawCell(look, st, f, false), st, f, wear));
    const u = bounds(cells);
    const idle = bounds([ naked ]);
    const mid = idle.x + idle.w / 2;
    const half = Math.ceil(Math.max(mid - u.x, u.x + u.w - mid)) + 1; // 꼬리 살랑 칸이 잘리지 않게 1칸 여유
    const y0 = Math.min(u.y, idle.y) - 1;
    const box = { x: Math.floor(mid - half), y: y0, w: half * 2, h: idle.y + idle.h - y0 };

    boxes.set(`${cre.id}-${st}-${sigOf(cre.id)}`, box);
    cells.forEach((c, f) => { if (!scene.textures.exists(creTexKey(cre.id, st, f))) scene.textures.addCanvas(creTexKey(cre.id, st, f), cut(c, box)); });
    scene.textures.addCanvas(creIconKey(cre.id, st), cut(cells[0], bounds([ cells[0] ]), 2));
}

// 쓰다듬기 반응 칸(눈 감기·꼬리 살랑)까지. 둥지 크레만 쓴다
export function ensureCreMoods (scene, cre, st)
{
    ensureCreArt(scene, cre, st);
    if (scene.textures.exists(creTexKey(cre.id, st, MOODS[MOODS.length - 1]))) return;
    const box = boxes.get(`${cre.id}-${st}-${sigOf(cre.id)}`);

    if (!box) return;
    for (const f of MOODS) if (!scene.textures.exists(creTexKey(cre.id, st, f))) scene.textures.addCanvas(creTexKey(cre.id, st, f), cut(dressedCell(cre, st, f), box));
}

// 그림만 꼭 맞게 자른 캔버스 (옷장 카드·사진 카드). wear를 주면 그 옷차림으로
export function creCanvas (cre, st, sc = 1, wear = null, frame = 'idle0')
{
    const c = dressedCell(cre, st, frame, wear);

    return cut(c, bounds([ c ]), sc);
}

// 타이틀 화면 크레(노멀 성체, 8배) 옷 입힌 그림: 그림은 늘 노멀이고 옷은 지금 둥지 크레 옷차림을 그대로 입힌다.
// 둥지 크레가 옷을 안 입었으면 null (도감 그림 heroKey를 그대로 씀). 대기 2칸은 같은 상자로 잘라 숨쉴 때 흔들리지 않게,
// 가운데·바닥은 옷 벗은 그림 기준(도감 그림과 같은 자리에 서게)
export function ensureTitleHero (scene, st, wear)
{
    const sig = Object.keys(wear).sort().map((k) => `${k}:${wear[k]}`).join('.');

    if (!sig) return null;
    const key = (f) => `titlehero-${st}-${sig}-${f}`;

    if (!scene.textures.exists(key(1)))
    {
        const base = { founder: true, look: 'normal' };
        const naked = drawCell(lookOfCre(base), st, 'idle0', false);
        const cells = [ 'idle0', 'idle1' ].map((f) => dressedCell(base, st, f, wear));
        const u = bounds(cells);
        const idle = bounds([ naked ]);
        const mid = idle.x + idle.w / 2;
        const half = Math.ceil(Math.max(mid - u.x, u.x + u.w - mid));
        const box = { x: Math.floor(mid - half), y: u.y, w: half * 2, h: idle.y + idle.h - u.y };

        cells.forEach((c, f) => { if (!scene.textures.exists(key(f))) scene.textures.addCanvas(key(f), cut(c, box)); });
    }

    return key;
}
