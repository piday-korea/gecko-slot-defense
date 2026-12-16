// 알 보너스(알 고르기·캔들링)의 알 그림 7종 + 금 4단계 + 깨진 껍데기 위·아래 조각.
// 색은 크레 모프 색(tools/hero-art/morphLooks.mjs)을 그대로 쓰고, 그 모프의 무늬를 알 껍데기에 옮긴다.
// 그림체: 명암 3단계(빛은 왼쪽 위) + 같은 계열 어두운 1픽셀 외곽선(docs/ART_STYLE.md). 칸 20×26.
import { Painter, BASE, LIGHT, DARK, tones, Bitmap } from './kit.mjs';
import { LOOKS, hash, noise } from '../hero-art/morphLooks.mjs';

export const EGG_W = 20;
export const EGG_H = 26;
const CX = 9.5;
const CY = 14.5;

// 알 모양 안인지: 위는 좁고(뾰족) 아래는 넓게
function inEgg (x, y)
{
    const dy = y - CY;
    const ry = dy < 0 ? 12.6 : 10.6;
    const rx = dy < 0 ? 8.0 - (-dy / 12.6) * 1.4 : 8.6;
    const u = (x - CX) / rx;
    const v = dy / ry;

    return u * u + v * v <= 1;
}

// 둥글게 보이는 명암: 왼쪽 위는 밝음, 오른쪽 아래는 어둠
function shade (x, y)
{
    const d = (x - CX) * 0.55 + (y - CY) * 0.85;

    if (d < -6.5) return LIGHT;
    if (d > 5.5) return DARK;

    return BASE;
}

const L = (id) => LOOKS[id].c;

// 알마다: 팔레트 + 무늬(칸 → 색 이름)
const EGGS = {
    normal: {
        pal: { b: L('normal').base, d: L('normal').dark, l: L('normal').light },
        pat: (x, y) =>
        {
            if (y < 11 && noise(x / 3.2, y / 3, 11) > 0.52) return 'l'; // 등 크림 조각
            if (y > 9 && noise(x / 2.6, y / 2.4, 13) > 0.62) return 'd'; // 옆구리 진갈 얼룩
            if (hash(x, y, 12) < 0.05) return 'l';

            return 'b';
        }
    },
    lilly: {
        pal: { b: L('lilly').base, d: L('lilly').dark, l: L('lilly').light },
        olAs: { l: 'b', d: 'b' },
        pat: (x, y) =>
        {
            if (y > 12 && noise(x / 3, y / 2.6, 101) > 0.55) return 'l'; // 아래쪽 노란 크림
            if (hash(x, y, 102) < 0.045) return 'd'; // 드문 점
            return 'b';
        }
    },
    axanthic: {
        pal: { b: L('axanthic').base, d: L('axanthic').dark, l: L('axanthic').light },
        olAs: { l: 'b' },
        pat: (x, y) =>
        {
            if (Math.abs(y - 9 - Math.sin(x / 2) * 1.2) < 1.3) return 'l'; // 흰 띠
            if (y > 13 && noise(x / 2.4, y / 2.4, 117) > 0.6) return 'l';
            if (noise(x / 2.2, y / 2.2, 118) > 0.72) return 'd';
            return 'b';
        }
    },
    choco: {
        pal: { b: L('choco').base, d: L('choco').dark, l: L('choco').light },
        pat: (x, y) =>
        {
            if (noise(x / 2.8, y / 2.8, 127) > 0.6) return 'd';
            if (hash(x, y, 128) < 0.05 && y < 18) return 'l'; // 작은 크림 점
            return 'b';
        }
    },
    pied: {
        pal: { b: L('pied').base, d: L('pied').dark, l: L('pied').light, w: '#F4F1EE' },
        olAs: { w: 'b' },
        pat: (x, y) =>
        {
            if (noise(x / 4, y / 4, 186) > 0.5 || y > 19) return 'w'; // 큰 흰 조각
            if (hash(x, y, 187) < 0.08) return 'l'; // 노란 반점
            if (noise(x / 2, y / 2, 188) > 0.7) return 'd';
            return 'b';
        }
    },
    albino: {
        pal: { b: L('albino').base, p: '#F2C9CF' },
        olAs: { p: 'b' },
        pat: (x, y) => (y > 15 && noise(x / 3, y / 3, 221) > 0.45 ? 'p' : 'b') // 분홍빛
    },
    random: {
        pal: { b: '#7A5AB0', q: '#FFD23F', s: '#B79CE6' },
        olAs: { q: 'b', s: 'b' },
        pat: (x, y) => (hash(x, y, 301) < 0.06 ? 's' : 'b')
    }
};

export const EGG_IDS = Object.keys(EGGS);

// "?" 무늬 (랜덤 알)
const QMARK = [
    '.qqq.',
    'qq.qq',
    '...qq',
    '..qq.',
    '..q..',
    '.....',
    '..q..'
];

function eggPainter (id)
{
    const E = EGGS[id];
    const P = new Painter(EGG_W, EGG_H);

    for (let y = 0; y < EGG_H; y++) for (let x = 0; x < EGG_W; x++) if (inEgg(x, y)) P.set(x, y, 'b');
    P.recolor((x, y) => [ E.pat(x, y), shade(x, y) ]);
    // 왼쪽 위 반짝임
    P.recolor((x, y) => (x >= 5 && x <= 6 && y >= 6 && y <= 9 && !(x === 6 && y === 9) ? [ 'white', BASE ] : null));
    if (id === 'random') P.stamp(8, 10, QMARK, { q: [ 'q', BASE ] });

    return { P, E };
}

export function egg (id)
{
    const { P, E } = eggPainter(id);

    return P.render({ pal: { white: '#FFFFFF', ...E.pal }, olAs: E.olAs || {} });
}

// 금이 가는 선: 위 가운데에서 시작해 점점 커진다 (단계 1~4). 칸 좌표 목록
// 가로 지그재그(4단계 = 알을 한 바퀴): 가운데에서 왼쪽으로, 그다음 오른쪽으로
const ZIG = [ [ 9, 11 ], [ 8, 12 ], [ 7, 11 ], [ 6, 12 ], [ 5, 11 ], [ 4, 12 ], [ 3, 11 ], [ 2, 12 ], [ 1, 12 ],
    [ 10, 12 ], [ 11, 11 ], [ 12, 12 ], [ 13, 11 ], [ 14, 12 ], [ 15, 11 ], [ 16, 12 ], [ 17, 12 ], [ 0, 12 ], [ 18, 12 ], [ 19, 12 ] ];
const ZIG_Y = new Map(ZIG);

function crackPts (k)
{
    const down = [ [ 9, 5 ], [ 9, 6 ], [ 10, 7 ], [ 10, 8 ], [ 9, 9 ], [ 9, 10 ] ];
    const branch = [ [ 6, 13 ], [ 6, 14 ], [ 13, 13 ], [ 14, 14 ], [ 11, 6 ], [ 12, 5 ], [ 4, 10 ], [ 15, 10 ] ];
    const n = [ 0, 3, 9, 15, ZIG.length ][k];

    return [ ...down.slice(0, Math.min(down.length, 2 + k)), ...ZIG.slice(0, n), ...(k >= 3 ? branch.slice(0, k === 3 ? 4 : 8) : []) ];
}

// 금 겹(알 위에 겹쳐 그림): 알의 외곽선 색 선 + 바로 아래 밝은 칸(파인 홈처럼 보이게)
export function crack (id, k)
{
    const b = new Bitmap(EGG_W, EGG_H);
    const [ lt, , , out ] = tones(EGGS[id].pal.b);
    const pts = crackPts(k);
    const on = new Set(pts.map(([ x, y ]) => x + ',' + y));

    for (const [ x, y ] of pts)
    {
        if (!inEgg(x, y)) continue;
        b.set(x, y, out);
        if (inEgg(x, y + 1) && !on.has(x + ',' + (y + 1))) b.set(x, y + 1, lt);
    }

    return b;
}

// 깨진 껍데기: 4단계 금의 가로 지그재그를 기준으로 위·아래 조각 (금 칸은 양쪽에 외곽선 색으로)
export function halves (id)
{
    const full = egg(id);
    const top = new Bitmap(EGG_W, EGG_H);
    const bot = new Bitmap(EGG_W, EGG_H);
    const col = tones(EGGS[id].pal.b)[3];

    for (let y = 0; y < EGG_H; y++) for (let x = 0; x < EGG_W; x++)
    {
        const k = (y * EGG_W + x) * 4;

        if (!full.data[k + 3]) continue;
        const line = ZIG_Y.get(x) ?? 12;
        const c = [ ...full.data.subarray(k, k + 4) ];

        if (y < line) top.set(x, y, c);
        else if (y === line) { top.set(x, y, col); bot.set(x, y, col); }
        else bot.set(x, y, c);
    }

    return { top, bot };
}
