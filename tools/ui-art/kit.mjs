// 아이콘·둥지 그림용 붓 모음.
// - icon(): 여러 겹(바탕 배지 → 그림 → 작은 그림)을 Painter로 따로 그려 겹친다.
//   겹마다 그림체 규칙(명암 3단계 + 같은 계열 어두운 1픽셀 외곽선, docs/ART_STYLE.md)이 그대로 들어간다.
// - Flat: 외곽선 없이 색 3단계만 쓰는 배경용 캔버스(스테이지 배경과 같은 방식).
import { Painter, LIGHT, BASE, DARK, OUT } from '../dealer-art/painter.mjs';
import { tones } from '../hero-art/paint.mjs';
import { Bitmap } from '../hero-art/png.mjs';

export { Painter, LIGHT, BASE, DARK, OUT, tones, Bitmap };

// 겹 그리기. layers = [{ pal, draw(P), olAs?, post?(bmp) }]
export function icon (w, h, layers)
{
    const out = new Bitmap(w, h);

    for (const L of layers)
    {
        if (L.draw)
        {
            const P = new Painter(w, h);

            L.draw(P);
            out.blit(P.render({ pal: { white: '#FFFFFF', ...L.pal }, olAs: L.olAs || {}, thick: L.thick || [] }), 0, 0);
        }

        if (L.post) L.post(out);
    }

    return out;
}

// 반짝임 + 모양(외곽선 없이 직접 찍음)
export function sparkle (bmp, x, y, big = false, core = [ 255, 255, 255 ], arm = [ 255, 236, 140 ])
{
    bmp.set(x, y, core);
    for (const [ dx, dy ] of [ [ 1, 0 ], [ -1, 0 ], [ 0, 1 ], [ 0, -1 ] ]) bmp.set(x + dx, y + dy, arm);
    if (big) for (const [ dx, dy ] of [ [ 2, 0 ], [ -2, 0 ], [ 0, 2 ], [ 0, -2 ] ]) bmp.set(x + dx, y + dy, arm);
}

// 둥근 모서리 배지(아이콘 바탕): (x, y)부터 w×h, 모서리 한 칸씩 깎음
export function badge (P, x, y, w, h, key)
{
    P.rect(x, y, w, h, key);
    for (const [ cx, cy ] of [ [ x, y ], [ x + w - 1, y ], [ x, y + h - 1 ], [ x + w - 1, y + h - 1 ] ]) P.clear(cx, cy);
}

// 글자 지도로 찍기(색 이름만, 명암은 자동). rows의 '.'은 빈칸
export function grid (P, x, y, rows, map, o)
{
    P.stamp(x, y, rows, map, o);
}

// 다른 그림 붙이기(빈칸 건너뜀), 알파 a(0~255)로 바꿔 붙이기도 가능
export function paste (dst, src, x, y, sc = 1, alpha = null)
{
    for (let j = 0; j < src.h; j++)
    {
        for (let i = 0; i < src.w; i++)
        {
            const k = (j * src.w + i) * 4;

            if (!src.data[k + 3]) continue;
            const c = [ ...src.data.subarray(k, k + 4) ];

            if (alpha !== null) c[3] = alpha;
            dst.fill(x + i * sc, y + j * sc, sc, sc, c);
        }
    }
}

// 좌우 뒤집기
export function mirror (src)
{
    const o = new Bitmap(src.w, src.h);

    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++)
    {
        const k = (y * src.w + x) * 4;

        if (src.data[k + 3]) o.set(src.w - 1 - x, y, [ ...src.data.subarray(k, k + 4) ]);
    }

    return o;
}

// 그림이 있는 영역만 잘라내기
export function trim (src)
{
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;

    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++)
    {
        if (!src.data[(y * src.w + x) * 4 + 3]) continue;
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }

    const o = new Bitmap(x1 - x0 + 1, y1 - y0 + 1);

    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++)
    {
        const k = ((y + y0) * src.w + x + x0) * 4;

        if (src.data[k + 3]) o.set(x, y, [ ...src.data.subarray(k, k + 4) ]);
    }

    return o;
}

// 외곽선 없는 배경용 캔버스: 색 이름 → [밝음, 기본, 어둠]
export const T3 = (hex) => tones(hex).slice(0, 3);

export class Flat
{
    constructor (w, h) { this.b = new Bitmap(w, h); this.w = w; this.h = h; }
    px (x, y, c, a = 255) { if (c) this.b.set(Math.round(x), Math.round(y), [ c[0], c[1], c[2], a ]); }
    has (x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.b.data[(y * this.w + x) * 4 + 3] > 0; }
    rect (x, y, w, h, c, a) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c, a); }
}
