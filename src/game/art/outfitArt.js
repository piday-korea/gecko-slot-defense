// 옷입히기·쓰다듬기(기획서 10.22)에 쓰는 작은 그림: 하트(교감) + 전투 화면 머리 옷.
// 모두 코드로 찍은 픽셀(docs/ART_STYLE.md 19장). 외부·AI 이미지 없음.
import { drawOutfits } from '../../../tools/hero-art/outfitPaint.mjs';
import { tones } from '../../../tools/hero-art/paint.mjs';
import { Bitmap } from '../../../tools/hero-art/bitmap.mjs';
import { HERO_BOX } from './morphArt';

const CELL = 48;

// ---------- 하트 (7×6) ----------
// 'heart' 꽉 찬 분홍 하트, 'heart-empty' 빈 하트(어두운 회갈색). 같은 붓: 명암 3단계 + 같은 계열 어두운 외곽선
const HEART = [
    '.##.##.',
    '#######',
    '#######',
    '.#####.',
    '..###..',
    '...#...'
];

function heartCanvas (hex)
{
    const T = tones(hex);
    const W = 9;
    const H = 8;
    const cv = document.createElement('canvas');

    cv.width = W;
    cv.height = H;
    const g = cv.getContext('2d');
    const on = (x, y) => HEART[y] && HEART[y][x] === '#';
    const put = (x, y, c) => { g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; g.fillRect(x, y, 1, 1); };

    // 외곽선 먼저 (한 칸 밖), 그다음 안쪽
    for (let y = -1; y <= HEART.length; y++) for (let x = -1; x <= 7; x++)
    {
        if (on(x, y)) continue;
        if (on(x + 1, y) || on(x - 1, y) || on(x, y + 1) || on(x, y - 1)) put(x + 1, y + 1, T[3]);
    }
    for (let y = 0; y < HEART.length; y++) for (let x = 0; x < 7; x++)
    {
        if (!on(x, y)) continue;
        const t = !on(x, y - 1) || !on(x - 1, y) ? 0 : !on(x, y + 1) || !on(x + 1, y) ? 2 : 1;

        put(x + 1, y + 1, T[t]);
    }
    put(2, 2, [ 255, 255, 255 ]); // 반짝임

    return cv;
}

export function ensureHeartTex (scene)
{
    if (!scene.textures.exists('heart')) scene.textures.addCanvas('heart', heartCanvas('#F0607A'));
    if (!scene.textures.exists('heart-empty')) scene.textures.addCanvas('heart-empty', heartCanvas('#5C4A3C'));
}

// ---------- 전투 화면 머리 옷 ----------
// 전투 크레(도감 모프 그림 시트)의 동작마다 머리 옷만 따로 찍어 둔다. 크레 그림과 같은 칸 좌표라서,
// 크레 그림의 아래·가운데를 기준으로 같은 자리에 겹치면 딱 맞는다.
const FRAMES = [ 'idle0', 'idle1', 'atk0', 'atk1', 'hit' ]; // HERO_FRAME 순서
const hatKey = (id, st, f) => `bhat-${id}-${st}-${f}`;
const hatOff = {};

// 반환 = { key(f), dx(f, heroW), dy(f, heroH) } 또는 null(머리 옷 없음). dx·dy = 크레 그림 왼쪽 위에서 옷 그림 왼쪽 위까지
export function ensureBattleHat (scene, morph, st, headId)
{
    const box = HERO_BOX[`${morph}-${st}`];

    if (!headId || !box) return null;

    FRAMES.forEach((frame, f) =>
    {
        const k = hatKey(headId, st, f);

        if (scene.textures.exists(k)) return;
        const bmp = drawOutfits(new Bitmap(CELL, CELL), st, frame, { head: headId }, 'head');
        let x0 = CELL, y0 = CELL, x1 = -1, y1 = -1;

        for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++)
        {
            if (!bmp.data[(y * CELL + x) * 4 + 3]) continue;
            x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
        }
        if (x1 < 0) { x0 = y0 = 0; x1 = y1 = 0; }
        const w = x1 - x0 + 1;
        const h = y1 - y0 + 1;
        const cv = document.createElement('canvas');

        cv.width = w;
        cv.height = h;
        const g = cv.getContext('2d');
        const img = g.createImageData(w, h);

        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
        {
            const i = ((y0 + y) * CELL + x0 + x) * 4;

            img.data.set(bmp.data.subarray(i, i + 4), (y * w + x) * 4);
        }
        g.putImageData(img, 0, 0);
        scene.textures.addCanvas(k, cv);
        // 크레 그림 아래끝(box.y + box.h)에서 옷 위끝까지, 크레 그림 왼쪽(box.x)에서 옷 왼쪽까지
        hatOff[k] = { dx: x0 - box.x, up: box.y + box.h - y0 };
    });

    return {
        key: (f) => hatKey(headId, st, f),
        // 크레 그림이 (hx, hy) 왼쪽 위, 높이 heroH로 그려질 때 옷 그림의 왼쪽 위 (파이어업 그림은 위로 커도 아래끝이 같음)
        at: (f, hx, hy, heroH) => { const o = hatOff[hatKey(headId, st, f)]; return { x: hx + o.dx, y: hy + heroH - o.up }; }
    };
}
