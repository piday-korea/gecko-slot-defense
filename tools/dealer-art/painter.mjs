// 딜러·심볼용 붓: 도형(타원·다각형·굵은 선)으로 "어느 칸에 어떤 색 이름"을 찍고,
// 마지막에 그림체 규칙(docs/ART_STYLE.md)대로 명암 3단계와 1픽셀 외곽선을 넣어 Bitmap으로 만든다.
// - 빛은 왼쪽 위: 위·왼쪽 윤곽은 밝음, 아래·오른쪽 윤곽은 어둠
// - 먼 다리(g: 'far')는 통째로 어둠
// - 외곽선은 검정이 아니라 옆 칸 색과 같은 계열의 가장 어두운 색(tones의 4번째)
import { tones } from '../hero-art/paint.mjs';
import { Bitmap } from '../hero-art/png.mjs';

export const LIGHT = 0;
export const BASE = 1;
export const DARK = 2;
export const OUT = 3;

const WHITE = [ 255, 255, 255 ];
const HIT_OUT = [ 200, 204, 220 ];

export class Painter
{
    constructor (w = 48, h = 48)
    {
        this.w = w;
        this.h = h;
        this.k = new Array(w * h).fill(null); // 색 이름
        this.t = new Int8Array(w * h).fill(-1); // 정해 둔 명암(-1 = 자동)
        this.g = new Array(w * h).fill(null); // 무리 이름(명암 계산용): 'far' 먼 다리, 'leg' 앞다리 …
    }

    has (x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.k[y * this.w + x] !== null; }
    key (x, y) { return this.has(x, y) ? this.k[y * this.w + x] : null; }
    grp (x, y) { return this.has(x, y) ? this.g[y * this.w + x] : null; }

    // o: { t 명암 고정, g 무리, under 빈칸에만 }
    set (x, y, k, o = {})
    {
        x = Math.round(x); y = Math.round(y);
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
        const i = y * this.w + x;

        if (o.under && this.k[i] !== null) return;
        if (o.only && !o.only(this.k[i], this.g[i])) return;
        this.k[i] = k;
        this.t[i] = o.t ?? -1;
        this.g[i] = o.g ?? 'm';
    }

    clear (x, y)
    {
        if (!this.has(x, y)) return;
        const i = y * this.w + x;

        this.k[i] = null; this.t[i] = -1; this.g[i] = null;
    }

    rect (x, y, w, h, k, o) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, k, o); }

    // 채운 타원 (칸 가운데 기준)
    ellipse (cx, cy, rx, ry, k, o)
    {
        for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
        {
            for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++)
            {
                const nx = (x + 0.5 - cx) / rx;
                const ny = (y + 0.5 - cy) / ry;

                if (nx * nx + ny * ny <= 1) this.set(x, y, k, o);
            }
        }
    }

    // 채운 다각형 [[x,y],…]
    poly (pts, k, o)
    {
        const ys = pts.map((p) => p[1]);
        const xs = pts.map((p) => p[0]);

        for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
        {
            for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++)
            {
                const px = x + 0.5;
                const py = y + 0.5;
                let inside = false;

                for (let i = 0, j = pts.length - 1; i < pts.length; j = i++)
                {
                    const [ xi, yi ] = pts[i];
                    const [ xj, yj ] = pts[j];

                    if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
                }

                if (inside) this.set(x, y, k, o);
            }
        }
    }

    // 굵기가 변하는 선: pts = [[x, y, 반지름], …]
    stroke (pts, k, o)
    {
        for (let s = 0; s < pts.length - 1; s++)
        {
            const [ x0, y0, r0 ] = pts[s];
            const [ x1, y1, r1 ] = pts[s + 1];
            const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 4));

            for (let i = 0; i <= n; i++)
            {
                const a = i / n;
                const cx = x0 + (x1 - x0) * a;
                const cy = y0 + (y1 - y0) * a;
                const r = Math.max(0.5, r0 + (r1 - r0) * a);

                for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r); y++)
                {
                    for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r); x++)
                    {
                        const dx = x + 0.5 - cx;
                        const dy = y + 0.5 - cy;

                        if (dx * dx + dy * dy <= r * r + 0.15) this.set(x, y, k, o);
                    }
                }
            }
        }
    }

    // 글자 지도 찍기: rows = ['ab.', …], map = { a: [색, 명암] 또는 색 }
    stamp (x, y, rows, map, o = {})
    {
        rows.forEach((row, j) => [ ...row ].forEach((ch, i) =>
        {
            if (ch === '.' || ch === ' ') return;
            if (ch === '_') { this.clear(x + i, y + j); return; }
            const m = map[ch];

            if (!m) return;
            const [ k, t ] = Array.isArray(m) ? m : [ m, -1 ];

            this.set(x + i, y + j, k, { ...o, t });
        }));
    }

    // 이미 칠한 칸의 색 이름을 바꾸기 (무늬). fn(x, y, 색, 무리) → 새 색 이름 또는 [색, 명암] 또는 없음
    recolor (fn)
    {
        for (let y = 0; y < this.h; y++)
        {
            for (let x = 0; x < this.w; x++)
            {
                const i = y * this.w + x;

                if (this.k[i] === null) continue;
                const r = fn(x, y, this.k[i], this.g[i]);

                if (!r) continue;
                if (Array.isArray(r)) { this.k[i] = r[0]; this.t[i] = r[1]; }
                else this.k[i] = r;
            }
        }
    }

    // pal: 색 이름 → '#hex'. olAs: 외곽선을 칠할 때 이 색 이름은 다른 색 이름으로 본다(검은 띠 옆 외곽선이 새까매지지 않게)
    // sep: 이 무리끼리는 서로를 "바깥"으로 본다(볼파이톤 똬리처럼 겹친 몸 사이에 명암 경계가 생김)
    render ({ pal, olAs = {}, hit = false, thick = [], sep = [] })
    {
        const T = {};
        const tone = (k) => (T[k] ||= tones(pal[k] ?? '#ff00ff'));
        const bmp = new Bitmap(this.w, this.h);
        const thickSet = new Set(thick);
        // 명암 계산에서 "바깥"으로 보는 칸: 빈칸, 그리고(먼 다리가 아닌 칸에게) 먼 다리
        const sepSet = new Set(sep);
        const outside = (x, y, g) =>
        {
            if (!this.has(x, y)) return true;
            const q = this.grp(x, y);

            if (g !== 'far' && q === 'far') return true;

            return sepSet.has(g) && sepSet.has(q) && q !== g;
        };

        for (let y = 0; y < this.h; y++)
        {
            for (let x = 0; x < this.w; x++)
            {
                const i = y * this.w + x;

                if (this.k[i] === null) continue;
                if (hit) { bmp.set(x, y, WHITE); continue; }
                const g = this.g[i];
                let t = this.t[i];

                if (t < 0)
                {
                    if (g === 'far') t = DARK;
                    else
                    {
                        t = BASE;
                        const up = outside(x, y - 1, g);
                        const dn = outside(x, y + 1, g);
                        const lf = outside(x - 1, y, g);
                        const rt = outside(x + 1, y, g);

                        if (up || (lf && !dn)) t = LIGHT;
                        if (dn || rt || (thickSet.has(g) && outside(x, y + 2, g))) t = DARK;
                        // 앞다리가 몸 위에 겹친 테두리는 어둡게(몸과 구분)
                        if (g === 'leg')
                        {
                            const other = [ [ 0, -1 ], [ -1, 0 ], [ 1, 0 ] ].some(([ dx, dy ]) => this.has(x + dx, y + dy) && ![ 'leg', 'far' ].includes(this.grp(x + dx, y + dy)));

                            if (other) t = DARK;
                        }
                    }
                }

                bmp.set(x, y, tone(this.k[i])[t]);
            }
        }

        // 외곽선 1픽셀
        for (let y = 0; y < this.h; y++)
        {
            for (let x = 0; x < this.w; x++)
            {
                if (this.has(x, y)) continue;
                const nb = [ [ 0, 1 ], [ 0, -1 ], [ -1, 0 ], [ 1, 0 ] ].filter(([ dx, dy ]) => this.has(x + dx, y + dy));

                if (!nb.length) continue;
                if (hit) { bmp.set(x, y, HIT_OUT); continue; }
                const keys = nb.map(([ dx, dy ]) => this.key(x + dx, y + dy));
                const k = keys.find((q) => !(q in olAs)) ?? olAs[keys[0]];

                bmp.set(x, y, tone(k)[OUT]);
            }
        }

        return bmp;
    }
}
