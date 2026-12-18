// 부화한 크레의 개체 그림 (기획서 10.20, docs/ART_STYLE.md 17장).
// 도감 크레 그림(시트, morphArt.js)과 같은 코드(tools/hero-art/paint.mjs)로, 개체 고유 번호(시드)와 무늬 세기를 넣어
// 게임 안에서 바로 픽셀을 찍는다. 같은 개체는 늘 같은 시드라 다시 열어도 같은 모습이다. 외부·AI 이미지 없음.
// 필요할 때 성장 단계 하나씩만 만든다(목록 아이콘·둥지 대기 2칸).
import { drawCell } from '../../../tools/hero-art/paint.mjs';
import { individualLook } from '../../../tools/hero-art/individual.mjs';

const CELL = 48;

export const creTexKey = (id, st, f) => `cre-${id}-${st}-${f}`; // 둥지 그림(1배, 대기0·대기1)
export const creIconKey = (id, st) => `creicon-${id}-${st}`; // 목록 아이콘(그림만 꼭 맞게 2배)

function bounds (bmps)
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
function cut (bmp, box, sc = 1)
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

// cre = { id, look(그림 id), seed, pat }. st = 성장 단계 번호. 이미 있으면 다시 만들지 않는다
export function ensureCreArt (scene, cre, st)
{
    if (scene.textures.exists(creIconKey(cre.id, st))) return;

    const look = individualLook(cre.look, cre.seed, cre.pat);
    const cells = [ drawCell(look, st, 'idle0', false), drawCell(look, st, 'idle1', false) ];
    // 두 칸을 같은 크기로 자르고, 서 있는 그림(대기0)의 가운데가 텍스처 가운데에 오게 (morphArt.js와 같은 방식)
    const u = bounds(cells);
    const idle = bounds([ cells[0] ]);
    const mid = idle.x + idle.w / 2;
    const half = Math.ceil(Math.max(mid - u.x, u.x + u.w - mid));
    const box = { x: Math.floor(mid - half), y: u.y, w: half * 2, h: u.h };

    cells.forEach((c, f) => { if (!scene.textures.exists(creTexKey(cre.id, st, f))) scene.textures.addCanvas(creTexKey(cre.id, st, f), cut(c, box)); });
    scene.textures.addCanvas(creIconKey(cre.id, st), cut(cells[0], idle, 2));
}
