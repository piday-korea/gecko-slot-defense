// 부위 지도(geckoShape)에 모프 색·무늬를 칠하고, 왼쪽 위 빛 명암(밝음·기본·어둠 3단계)과 1픽셀 외곽선을 넣는다.
import { CELL, PART, rasterize } from './geckoShape.mjs';
import { Bitmap } from './bitmap.mjs';

// ---- 색 계산 (HSL) ----
const hex2rgb = (h) => [ 1, 3, 5 ].map((i) => parseInt(h.slice(i, i + 2), 16));

function rgb2hsl ([ r, g, b ])
{
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const l = (mx + mn) / 2;
    let h = 0;
    let s = 0;

    if (mx !== mn)
    {
        const d = mx - mn;

        s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
        h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
        h /= 6;
    }

    return [ h, s, l ];
}

function hsl2rgb ([ h, s, l ])
{
    if (!s) return [ l, l, l ].map((v) => Math.round(v * 255));
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const f = (t) =>
    {
        t = (t + 1) % 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;

        return p;
    };

    return [ f(h + 1 / 3), f(h), f(h - 1 / 3) ].map((v) => Math.round(v * 255));
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 한 색 → [밝음, 기본, 어둠, 외곽선]. 외곽선은 같은 계열에서 가장 어둡게(검정 아님)
export function tones (hex)
{
    const [ h, s, l ] = rgb2hsl(hex2rgb(hex));
    const lightL = l > 0.9 ? Math.min(1, l + 0.05) : clamp(l + 0.13, 0, 0.96);
    const darkL = l < 0.2 ? l * 0.62 : l - 0.15;
    const outL = l < 0.2 ? l * 0.45 : clamp(l * 0.5 - 0.04, 0.05, 0.62);

    return [
        hsl2rgb([ h, clamp(s - 0.04, 0, 1), lightL ]),
        hex2rgb(hex),
        hsl2rgb([ (h - 0.01 + 1) % 1, clamp(s + 0.06, 0, 1), darkL ]),
        hsl2rgb([ (h - 0.015 + 1) % 1, clamp(s + (l > 0.85 ? 0.05 : 0.12), 0, l > 0.85 ? 0.25 : 1), outL ])
    ];
}

const SKIN = new Set([ PART.TAIL, PART.BODY, PART.HEAD, PART.EYE, PART.MOUTH ]);
const LIGHT = 0;
const BASE = 1;
const DARK = 2;
const OUTLINE = 3;
const WHITE = [ 255, 255, 255 ];
const HIT_OUT = [ 200, 204, 220 ];
const MOUTH_IN = '#9A3A48';

// 한 칸 그리기 → Bitmap(48×48)
export function drawCell (look, stageIndex, frame, noTail)
{
    const R = rasterize(stageIndex, frame, { noTail });
    const { part, at, eye, anchors, s } = R;
    const T = {};
    const tone = (key) => (T[key] ||= tones(look.c[key] || look.c.base));
    const keyAt = new Array(CELL * CELL).fill(null);
    const toneAt = new Uint8Array(CELL * CELL).fill(BASE);
    const run = (x, y, dy) => { let n = 0; while (SKIN.has(at(x, y + n * dy))) n++; return n; };

    // 1) 칸마다 색 이름과 명암 단계 정하기
    for (let y = 0; y < CELL; y++)
    {
        for (let x = 0; x < CELL; x++)
        {
            const p = part[y * CELL + x];

            if (!p || p === PART.EYE || p === PART.CREST || p === PART.LASH) continue;
            const isHead = p === PART.HEAD || p === PART.MOUTH;
            const [ ax, ay ] = isHead ? anchors.head : anchors.body;
            const top = run(x, y, -1);
            const bot = run(x, y, 1);
            const g = {
                head: isHead, body: p === PART.BODY, tail: p === PART.TAIL,
                leg: p === PART.LEG || p === PART.FARLEG, toe: p === PART.TOE || p === PART.FARTOE, far: p === PART.FARLEG || p === PART.FARTOE,
                top, bot, band: SKIN.has(p) ? (top - 0.5) / Math.max(1, top + bot - 1) : 1,
                px: x - ax, py: y - ay, u: (x - ax) / s, v: (ay - y) / s,
                tailFar: p === PART.TAIL && (x - anchors.body[0]) / s < -15,
                lip: isHead && x >= eye.x - 1 && y > Math.round(eye.cy + eye.ry) + 1 && bot <= 1
            };
            let key = look.pat(g);

            if (p === PART.MOUTH) key = isHead && at(x, y - 1) === PART.MOUTH ? 'mouthIn' : key;
            keyAt[y * CELL + x] = key;

            // 명암: 위·왼쪽 윤곽은 밝게, 아래·오른쪽 윤곽은 어둡게
            let t = BASE;
            const out = (dx, dy) => !at(x + dx, y + dy);

            if (SKIN.has(p))
            {
                if (top === 1 || (out(-1, 0) && top <= 2)) t = LIGHT;
                if (bot === 1 || (bot === 2 && s >= 0.85 && !isHead) || out(1, 0) && bot <= 2) t = DARK;
                if (p === PART.MOUTH) t = OUTLINE;
            }
            else if (g.far) t = DARK;
            else if (p === PART.LEG)
            {
                const nb = [ [ 0, -1 ], [ -1, 0 ], [ 1, 0 ] ].map(([ dx, dy ]) => at(x + dx, y + dy));

                // 몸 위에 겹친 다리의 테두리는 어둡게(몸과 구분)
                if (nb.some((q) => q === PART.BODY || q === PART.TAIL || q === PART.HEAD)) t = DARK;
                else if (out(-1, 0) || out(0, -1)) t = LIGHT;
                else if (out(1, 0) || out(0, 1)) t = DARK;
            }
            else if (p === PART.TOE) t = out(-1, 0) ? LIGHT : BASE;
            toneAt[y * CELL + x] = t;
        }
    }

    // 2) 크레스트·속눈썹: 바로 아래 칸 색의 밝은 단계
    for (let y = CELL - 1; y >= 0; y--)
    {
        for (let x = 0; x < CELL; x++)
        {
            const p = part[y * CELL + x];

            if (p !== PART.CREST && p !== PART.LASH) continue;
            let key = keyAt[(y + 1) * CELL + x] || keyAt[(y + 1) * CELL + x + 1] || keyAt[(y + 2) * CELL + x + 1] || 'head';

            if (p === PART.LASH && look.c.lash) key = 'lash';
            keyAt[y * CELL + x] = key;
            toneAt[y * CELL + x] = LIGHT;
        }
    }

    const bmp = new Bitmap(CELL, CELL);
    const hit = frame === 'hit';
    const colorOf = (i) =>
    {
        const k = keyAt[i];

        if (k === 'mouthIn') return tones(MOUTH_IN)[BASE];

        return tone(k)[toneAt[i]];
    };

    // 3) 칠하기 (눈은 따로)
    for (let y = 0; y < CELL; y++)
    {
        for (let x = 0; x < CELL; x++)
        {
            const i = y * CELL + x;

            if (!part[i]) continue;
            if (hit) { bmp.set(x, y, WHITE); continue; }
            if (part[i] !== PART.EYE) { bmp.set(x, y, colorOf(i)); continue; }

            // 크고 둥근 눈: 가장자리는 어두운 단계, 가운데 세로 동공, 왼쪽 위 흰 반짝임
            const E = tone('eye');
            const nx = (x + 0.5 - eye.cx) / eye.rx;
            const ny = (y + 0.5 - eye.cy) / eye.ry;
            const r = Math.hypot(nx, ny);
            let c = E[BASE];

            if (r > 0.72) c = E[DARK];
            else if (nx < -0.1 && ny < -0.1) c = E[LIGHT];
            if (Math.abs(x + 0.5 - eye.cx) <= 0.6 && Math.abs(ny) < 0.8) c = E[OUTLINE];
            bmp.set(x, y, c);
        }
    }

    // 감은 눈(쓰다듬기 반응 'blink'): 눈 자리를 머리 색으로 덮고, 위로 볼록한 웃는 눈선(^)을 외곽선 색으로
    if (frame === 'blink')
    {
        const Hd = tone('head');
        const y0 = Math.round(eye.cy);

        for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) if (part[y * CELL + x] === PART.EYE) bmp.set(x, y, Hd[y < y0 ? LIGHT : BASE]);
        for (let x = Math.floor(eye.cx - eye.rx); x <= Math.floor(eye.cx + eye.rx); x++)
        {
            const y = y0 + (Math.abs(x + 0.5 - eye.cx) > eye.rx * 0.45 ? 1 : 0);

            if (part[y * CELL + x] === PART.EYE) bmp.set(x, y, Hd[OUTLINE]);
        }
    }
    else if (!hit)
    {
        const hx = Math.floor(eye.cx - eye.rx * 0.45);
        const hy = Math.floor(eye.cy - eye.ry * 0.45);

        if (part[hy * CELL + hx] === PART.EYE) bmp.set(hx, hy, WHITE);
    }

    // 4) 외곽선 1픽셀: 옆 칸 색과 같은 계열의 가장 어두운 색
    for (let y = 0; y < CELL; y++)
    {
        for (let x = 0; x < CELL; x++)
        {
            if (at(x, y)) continue;
            const nb = [ [ 0, 1 ], [ 0, -1 ], [ -1, 0 ], [ 1, 0 ] ].map(([ dx, dy ]) => [ x + dx, y + dy ]).filter(([ a, b ]) => at(a, b));

            if (!nb.length) continue;
            if (hit) { bmp.set(x, y, HIT_OUT); continue; }
            const [ a, b ] = nb[0];
            const i = b * CELL + a;
            const k = part[i] === PART.EYE ? 'head' : keyAt[i] === 'mouthIn' ? 'head' : keyAt[i];

            bmp.set(x, y, tone(k)[OUTLINE]);
        }
    }

    return bmp;
}
