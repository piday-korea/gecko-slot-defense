// 벌레 그림용 붓: 딜러용 Painter(명암 3단계 + 같은 계열 외곽선)에
// 1픽셀 "선"(가는 다리·더듬이·날개맥)과 "점"(반짝임)을 더한다.
// 가는 다리를 외곽선까지 두르면 작은 벌레에서 너무 굵어지므로, 다리·더듬이는 몸 색의 어두운 단계로 1픽셀 선을 긋는다.
import { Painter, LIGHT, BASE, DARK, OUT } from '../dealer-art/painter.mjs';
import { tones } from '../hero-art/paint.mjs';
import { Bitmap } from '../hero-art/png.mjs';

export { LIGHT, BASE, DARK, OUT };
export { hash, noise } from '../dealer-art/parts.mjs';

const HIT_OUT = [ 200, 204, 220 ];
const WHITE = [ 255, 255, 255 ];

export class BugPainter extends Painter
{
    constructor (w, h)
    {
        super(w, h);
        this.lines = [];
        this.dots = [];
    }

    // 1픽셀 선: pts = [[x,y],…], t = 명암 단계(기본 어둠), o.under = 빈칸에만(몸 뒤로 가는 먼 다리)
    line (pts, key, t = DARK, o = {})
    {
        this.lines.push({ pts, key, t, under: !!o.under, keepHit: !!o.keepHit });
    }

    // 점 하나를 마지막에 직접 찍기(반짝임 등). rgb = [r,g,b] 또는 색 이름 + 명암
    dot (x, y, c, t = BASE)
    {
        this.dots.push({ x: Math.round(x), y: Math.round(y), c, t });
    }

    paint ({ pal, olAs = {}, hit = false, thick = [], sep = [] })
    {
        const bmp = this.render({ pal, olAs, hit, thick, sep });
        const T = {};
        const tone = (k) => (T[k] ||= tones(pal[k] ?? '#ff00ff'));

        for (const L of this.lines)
        {
            const c = hit ? HIT_OUT : tone(L.key)[L.t];

            for (let s = 0; s < L.pts.length - 1; s++)
            {
                for (const [ x, y ] of bres(L.pts[s], L.pts[s + 1]))
                {
                    if (x < 0 || y < 0 || x >= bmp.w || y >= bmp.h) continue;
                    if (L.under && bmp.data[(y * bmp.w + x) * 4 + 3]) continue;
                    bmp.set(x, y, c);
                }
            }
        }

        if (!hit)
        {
            for (const d of this.dots)
            {
                const c = Array.isArray(d.c) ? d.c : tone(d.c)[d.t];

                bmp.set(d.x, d.y, c);
            }
        }

        return bmp;
    }
}

// 두 점 사이 1픽셀 선(브레젠험)
function bres ([ x0, y0 ], [ x1, y1 ])
{
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const out = [];
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;

    for (;;)
    {
        out.push([ x0, y0 ]);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * e;

        if (e2 >= dy) { e += dy; x0 += sx; }
        if (e2 <= dx) { e += dx; y0 += sy; }
    }

    return out;
}

// ---- 그림 한 칸을 바꿔 만드는 동작 ----
// 그림이 있는 영역
export function bounds (list)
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

const px = (b, x, y) => { const k = (y * b.w + x) * 4; return [ ...b.data.subarray(k, k + 4) ]; };

// 죽음 0: 뒤집혀 발라당(위아래 뒤집고 바닥에 붙임, 다리가 위로)
export function flipOver (src, groundY)
{
    const r = bounds([ src ]);
    const o = new Bitmap(src.w, src.h);
    const sh = groundY - (r.y + r.h - 1); // 바닥에 닿게

    for (let y = 0; y < r.h; y++) for (let x = 0; x < src.w; x++)
    {
        const c = px(src, x, r.y + y);

        if (c[3]) o.set(x, r.y + r.h - 1 - y + sh, c);
    }

    return o;
}

// 죽음 1: 납작해지며 흩어짐(아래로 눌리고, 바둑판 모양으로 반만 남긴 어두운 그림)
export function dissolve (src, groundY)
{
    const r = bounds([ src ]);
    const o = new Bitmap(src.w, src.h);
    const nh = Math.max(2, Math.round(r.h * 0.55));

    for (let y = 0; y < nh; y++) for (let x = 0; x < src.w; x++)
    {
        const sy = r.y + Math.floor(y * r.h / nh);
        const c = px(src, x, sy);

        if (!c[3] || (x + y) % 2) continue;
        o.set(x, groundY - nh + 1 + y, [ Math.round(c[0] * 0.7), Math.round(c[1] * 0.7), Math.round(c[2] * 0.7), 255 ]);
    }

    return o;
}

// 바깥 테두리 칸만 다른 색으로(되살아남 연출: 분홍 빛 테두리)
export function glow (src, rgb, extra = [])
{
    const o = new Bitmap(src.w, src.h);

    o.data.set(src.data);
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++)
    {
        if (src.data[(y * src.w + x) * 4 + 3]) continue;
        const near = [ [ 1, 0 ], [ -1, 0 ], [ 0, 1 ], [ 0, -1 ] ].some(([ dx, dy ]) =>
        {
            const a = x + dx;
            const b = y + dy;

            return a >= 0 && b >= 0 && a < src.w && b < src.h && src.data[(b * src.w + a) * 4 + 3];
        });

        if (near) o.set(x, y, rgb);
    }

    for (const [ x, y, c ] of extra) o.set(x, y, c);

    return o;
}

// 하얗게 번쩍인 그림 위 점(반짝임) 표시용
export const SPARK = WHITE;

// 같은 그림을 k배 크게 그리는 붓(슬롯 먹이 심볼용). 좌표·반지름만 키우고, 선·점은 그대로 1픽셀이라
// 촘촘함(한 칸 = 1픽셀)과 그림체가 같다. (ox, oy) = 옮길 거리
export function scaledPainter (P, k, ox = 0, oy = 0)
{
    const X = (x) => x * k + ox;
    const Y = (y) => y * k + oy;
    const pt = ([ x, y, r ]) => (r === undefined ? [ X(x), Y(y) ] : [ X(x), Y(y), r * k ]);

    return {
        set: (x, y, key, o) => P.set(X(x), Y(y), key, o),
        has: (x, y) => P.has(Math.round(X(x)), Math.round(Y(y))),
        rect: (x, y, w, h, key, o) => P.rect(Math.round(X(x)), Math.round(Y(y)), Math.round(w * k), Math.round(h * k), key, o),
        ellipse: (cx, cy, rx, ry, key, o) => P.ellipse(X(cx), Y(cy), rx * k, ry * k, key, o),
        poly: (pts, key, o) => P.poly(pts.map(pt), key, o),
        stroke: (pts, key, o) => P.stroke(pts.map(pt), key, o),
        line: (pts, key, t, o) => P.line(pts.map(pt), key, t, o),
        dot: (x, y, c, t) => P.dot(X(x), Y(y), c, t),
        recolor: (fn) => P.recolor((x, y, kk, g) => fn(Math.round((x - ox) / k), Math.round((y - oy) / k), kk, g))
    };
}
