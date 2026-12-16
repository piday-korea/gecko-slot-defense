// 둥지 화면(사육장) 그림 조각 + 꾸미기 5종 + 꾸미기 미리보기 + 카드 테두리 + 타이틀 조각.
// 둥지 판은 화면 가로(1280~1680)에 따라 폭이 바뀌어서, 한 장짜리 그림 대신 "조각"을 만들고 게임이 4배로 키워 붙인다
// (벽·바닥은 가로로 이어 붙이는 무늬, 은신처·그릇·나뭇가지·코르크·덩굴은 한 장씩).
// 배경 조각은 스테이지 배경처럼 외곽선 없이 색 3단계만 쓰고, 크레가 잘 보이게 채도를 낮춘다(docs/ART_STYLE.md 13장).
import { Painter, LIGHT, BASE, DARK, OUT, Bitmap, Flat, T3, icon, sparkle, paste, tones } from './kit.mjs';
import { hash, noise } from '../dealer-art/parts.mjs';

// ---- 공통: Painter로 모양을 칠하고(명암 자동) 외곽선은 빼고, 채도를 낮춘 배경 조각 ----
const gray = (c) => (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11);

export function desat (bmp, k = 0.35, dark = 0.06)
{
    for (let i = 0; i < bmp.data.length; i += 4)
    {
        if (!bmp.data[i + 3]) continue;
        const g = gray(bmp.data.subarray(i, i + 3));

        for (let c = 0; c < 3; c++) bmp.data[i + c] = Math.round((bmp.data[i + c] + (g - bmp.data[i + c]) * k) * (1 - dark));
    }

    return bmp;
}

export function prop (w, h, pal, draw, o = {})
{
    const P = new Painter(w, h);

    draw(P);
    const b = P.render({ pal: { white: '#FFFFFF', ...pal } });

    // 외곽선 칸 지우기(배경 조각은 외곽선 없음)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!P.has(x, y)) b.set(x, y, [ 0, 0, 0, 0 ]);

    return desat(b, o.desat ?? 0.35, o.dark ?? 0.06);
}

// ---------- 사육장 벽(뒤판): 64×128, 가로로 이어 붙임. 따뜻한 어두운 코르크 판 ----------
export function wall ()
{
    const W = 64;
    const H = 128;
    const F = new Flat(W, H);
    const [ l, b, d ] = T3('#4E4232');
    const deep = T3('#3A3126')[2];
    // 가로로 이어 붙여도 끊기지 않는 값 노이즈(가로 칸 번호를 32칸 폭에 맞게 감음)
    const vnoise = (x, y, size, s) =>
    {
        const fx = x / size;
        const fy = y / size;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const tx = fx - x0;
        const ty = fy - y0;
        const sm = (t) => t * t * (3 - 2 * t);
        const m = W / size;
        const n = (cx, cy) => hash(((cx % m) + m) % m, cy, s);
        const a = n(x0, y0);
        const c = n(x0 + 1, y0);
        const e = n(x0, y0 + 1);
        const f = n(x0 + 1, y0 + 1);

        return a + (c - a) * sm(tx) + (e - a) * sm(ty) + (a - c - e + f) * sm(tx) * sm(ty);
    };

    for (let y = 0; y < H; y++)
    {
        for (let x = 0; x < W; x++)
        {
            // 코르크 판: 큰 얼룩(8칸) + 잔 무늬(4칸)
            const v = vnoise(x, y, 8, 1) * 0.65 + vnoise(x, y, 4, 2) * 0.35;
            let c = b;

            // 진한 칸·밝은 칸은 바둑판으로 섞어 부드럽게(배경이라 대비를 낮춤)
            if (v < 0.22 && (x + y) % 2 === 0) c = d;
            else if (v < 0.14) c = d;
            else if (v > 0.8 && (x + y) % 2 === 0) c = l;
            F.px(x, y, c);
        }
    }

    // 위쪽 그늘(뚜껑 아래): 아래로 갈수록 성기게 섞기
    for (let y = 0; y < 12; y++) for (let x = 0; x < W; x++) if (y < 4 || (y < 8 && (x + y) % 2 === 0) || (y < 12 && (x + y) % 4 === 0)) F.px(x, y, deep);

    return F.b;
}

// ---------- 바닥재(코코 흙) / 이끼 바닥: 32×16, 위 가장자리는 울퉁불퉁 ----------
function floorTile (kind)
{
    const W = 32;
    const H = 16;
    const F = new Flat(W, H);
    const moss = kind === 'moss';
    const [ l, b, d ] = moss ? T3('#4E7A36') : T3('#73513A');
    const spk = moss ? T3('#8CBF52') : T3('#A07A56');
    const peb = T3('#8A8478');

    for (let x = 0; x < W; x++)
    {
        // 윗면 높이: 32칸마다 반복되는 울퉁불퉁
        const top = Math.round(2 + Math.sin(x / W * Math.PI * 4) * 1 + (hash(x, 0, moss ? 21 : 11) < 0.25 ? -1 : 0));

        for (let y = top; y < H; y++)
        {
            let c = y === top ? l : b;

            if (y > top + 1 && hash(x, y, 4) < 0.18) c = d;
            if (y > top && hash(x, y, 6) < (moss ? 0.12 : 0.08)) c = spk[moss ? 0 : 1];
            if (y >= H - 4 && (x + y) % 2 === 0) c = d;
            F.px(x, y, c);
        }

        // 이끼: 위로 솟은 풀 송이
        if (moss && hash(x, 1, 31) < 0.3) { F.px(x, top - 1, spk[0]); if (hash(x, 2, 32) < 0.4) F.px(x, top - 2, spk[1]); }
    }

    // 흙: 작은 자갈
    if (!moss)
    {
        for (const [ px, py ] of [ [ 5, 8 ], [ 18, 11 ], [ 27, 7 ] ])
        {
            F.px(px, py, peb[0]); F.px(px + 1, py, peb[1]); F.px(px, py + 1, peb[1]); F.px(px + 1, py + 1, peb[2]);
        }
    }

    return F.b;
}

export const soil = () => floorTile('soil');
export const mossFloor = () => floorTile('moss');

// ---------- 유리 사육장 틀: 세로 기둥 4×16, 위 테 16×5 (이어 붙임) ----------
export function frameV ()
{
    const F = new Flat(4, 16);
    const [ l, b, d ] = T3('#56605A');

    for (let y = 0; y < 16; y++) { F.px(0, y, l); F.px(1, y, b); F.px(2, y, b); F.px(3, y, d); }
    F.px(1, 4, l);

    return F.b;
}

export function frameH ()
{
    const F = new Flat(16, 5);
    const [ l, b, d ] = T3('#56605A');

    for (let x = 0; x < 16; x++) { F.px(x, 0, l); F.px(x, 1, b); F.px(x, 2, b); F.px(x, 3, d); F.px(x, 4, d); }
    // 뚜껑 망(구멍 줄)
    for (let x = 1; x < 16; x += 4) F.px(x, 2, d);

    return F.b;
}

// ---------- 은신처: 반으로 자른 코르크 통(아치) 30×18 ----------
export const hide = () => prop(30, 18, { k: '#8A6648', h: '#2E241C', m: '#5E7A3E' }, (P) =>
{
    P.ellipse(15, 18, 15, 17.5, 'k');
    P.ellipse(15, 18.5, 8, 10, 'h', { t: BASE });
    // 껍질 결(세로 홈)
    P.recolor((x, y, k) => (k === 'k' && hash(x, Math.floor(y / 2), 41) < 0.22 ? [ 'k', DARK ] : null));
    // 위에 작은 이끼
    P.ellipse(9, 2.5, 3, 1.4, 'm');
}, { desat: 0.3 });

// ---------- 먹이 그릇(주황 과일 퓨레) / 물그릇(파란 물) 16×8 ----------
export const foodBowl = () => prop(16, 8, { p: '#B07A50', f: '#E8902A' }, (P) =>
{
    P.poly([ [ 0, 2.5 ], [ 16, 2.5 ], [ 14, 8 ], [ 2, 8 ] ], 'p');
    P.ellipse(8, 2.4, 6.6, 2.2, 'f');
    P.ellipse(6.5, 1.4, 2.6, 1.2, 'f', { t: LIGHT });
}, { desat: 0.25 });

export const waterBowl = () =>
{
    const b = prop(16, 8, { p: '#8C9498', w: '#4E92BE' }, (P) =>
    {
        P.poly([ [ 0, 2 ], [ 16, 2 ], [ 14, 8 ], [ 2, 8 ] ], 'p');
        P.ellipse(8, 2.6, 6.6, 1.6, 'w', { t: BASE });
    }, { desat: 0.25 });

    for (const x of [ 4, 5, 6 ]) b.set(x, 2, [ 230, 244, 255, 255 ]);

    return b;
};

// ---------- 나뭇가지: 왼쪽 아래 → 오른쪽 위, 140×64. 크레가 올라서는 선(윗면) 정보 BRANCH ----------
export const BRANCH = { w: 140, h: 64, x0: 3, y0: 58, x1: 136, y1: 8, r: 2.6 };

export const branch = () => prop(BRANCH.w, BRANCH.h, { w: '#8A6444', l: '#5E8A3E' }, (P) =>
{
    const { x0, y0, x1, y1, r } = BRANCH;
    const pts = [];

    for (let i = 0; i <= 10; i++)
    {
        const t = i / 10;

        pts.push([ x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI * 2) * 1.2, r + (1 - t) * 0.8 ]);
    }

    P.stroke(pts, 'w');
    // 곁가지 2개
    P.stroke([ [ 46, 41, 1.4 ], [ 52, 30, 1.1 ], [ 50, 24, 0.7 ] ], 'w');
    P.stroke([ [ 98, 24, 1.3 ], [ 106, 30, 1 ], [ 113, 31, 0.6 ] ], 'w');
    // 마디·껍질 무늬
    P.recolor((x, y, k) => (k === 'w' && hash(x >> 1, y, 51) < 0.12 ? [ 'w', DARK ] : null));
    // 잎 몇 장
    for (const [ lx, ly ] of [ [ 50, 22 ], [ 54, 25 ], [ 114, 30 ], [ 110, 33 ] ]) P.ellipse(lx, ly, 2.2, 1.2, 'l');
}, { desat: 0.3 });

// ---------- 꾸미기: 코르크 나무 기둥 16×140 (아래가 바닥, 위는 판 높이에 맞게 잘라 씀) ----------
export const corkTrunk = () => prop(16, 140, { k: '#946C48', h: '#3A2A1E', m: '#5E7A3E' }, (P) =>
{
    for (let y = 0; y < 140; y++)
    {
        const wob = Math.round(Math.sin(y / 9) * 1 + (hash(0, y >> 2, 61) < 0.3 ? 1 : 0));
        const flare = y > 128 ? Math.round((y - 128) / 3) : 0; // 밑동이 퍼짐
        const x0 = 2 + wob - flare;
        const x1 = 13 + wob + flare;

        for (let x = x0; x <= x1; x++) P.set(x, y, 'k');
    }

    // 껍질 결(세로 홈)과 옹이 구멍
    P.recolor((x, y, k) => (k === 'k' && (x + (y >> 3)) % 4 === 0 && hash(x, y >> 1, 62) < 0.6 ? [ 'k', DARK ] : null));
    P.ellipse(8, 52, 2.2, 3, 'h', { t: BASE });
    P.ellipse(9, 96, 1.6, 2.2, 'h', { t: BASE });
    P.ellipse(6, 76, 2.5, 1.2, 'm');
}, { desat: 0.25 });

// ---------- 꾸미기: 덩굴 (위 테를 따라 이어지는 줄 48×10 + 늘어진 줄기 긴 것 12×46 / 짧은 것 12×22) ----------
const leaf = (P, x, y, side) =>
{
    P.ellipse(x + side * 1.4, y, 2, 1.2, 'l');
    P.set(x + side * 2, y, 'l', { t: LIGHT });
};

export const vineTop = () => prop(48, 10, { s: '#3E6A2A', l: '#5E9E3A' }, (P) =>
{
    const ys = (x) => 3 + Math.sin(x / 48 * Math.PI * 2) * 2;

    for (let x = 0; x < 48; x++) { P.set(x, Math.round(ys(x)), 's'); P.set(x, Math.round(ys(x)) + 1, 's'); }
    for (const [ x, s ] of [ [ 4, 1 ], [ 11, -1 ], [ 18, 1 ], [ 26, -1 ], [ 33, 1 ], [ 41, -1 ] ]) leaf(P, x, Math.round(ys(x)) + (s > 0 ? 3 : -1), s);
}, { desat: 0.2, dark: 0.02 });

const strand = (len, seed) => prop(12, len, { s: '#3E6A2A', l: '#5E9E3A' }, (P) =>
{
    let x = 6;

    for (let y = 0; y < len - 1; y++)
    {
        if (y % 6 === 5) x += hash(seed, y, 71) < 0.5 ? -1 : 1;
        x = Math.max(4, Math.min(8, x));
        P.set(x, y, 's');
        if (y % 5 === 2) leaf(P, x, y, (y / 5) % 2 ? 1 : -1);
    }

    P.ellipse(x, len - 2, 1.6, 1.2, 'l');
}, { desat: 0.2, dark: 0.02 });

export const vineLong = () => strand(46, 1);
export const vineShort = () => strand(22, 2);

// ---------- 꾸미기: 반딧불 5×5 (노란 빛 + 반투명 둘레) ----------
export function firefly ()
{
    const F = new Flat(5, 5);

    for (const [ x, y ] of [ [ 2, 0 ], [ 0, 2 ], [ 4, 2 ], [ 2, 4 ], [ 1, 1 ], [ 3, 1 ], [ 1, 3 ], [ 3, 3 ] ]) F.px(x, y, [ 232, 255, 122 ], 70);
    for (const [ x, y ] of [ [ 1, 2 ], [ 3, 2 ], [ 2, 1 ], [ 2, 3 ] ]) F.px(x, y, [ 240, 255, 150 ], 200);
    F.px(2, 2, [ 255, 255, 220 ]);

    return F.b;
}

// ---------- 꾸미기: 황금 테두리 (화면 전체 둘레, 2배로 키움) ----------
// 가로 띠 8×3, 세로 띠 3×8 (이어 붙임), 모서리 장식 12×12, 가운데 보석 7×5
const [ GL, GB, GD ] = T3('#F2B43A');
const GO = tones('#F2B43A')[3];

export function goldH ()
{
    const F = new Flat(8, 3);

    for (let x = 0; x < 8; x++) { F.px(x, 0, GL); F.px(x, 1, GB); F.px(x, 2, GD); }
    F.px(3, 1, GL);
    F.px(7, 1, GD);

    return F.b;
}

export function goldV ()
{
    const F = new Flat(3, 8);

    for (let y = 0; y < 8; y++) { F.px(0, y, GL); F.px(1, y, GB); F.px(2, y, GD); }
    F.px(1, 3, GL);
    F.px(1, 7, GD);

    return F.b;
}

export const goldCorner = () => icon(12, 12, [
    {
        pal: { g: '#F2B43A' },
        draw (P)
        {
            P.rect(1, 1, 10, 3, 'g');
            P.rect(1, 1, 3, 10, 'g');
            P.ellipse(5.5, 5.5, 3.2, 3.2, 'g');
        }
    },
    { pal: { r: '#FF5A8A' }, draw: (P) => P.ellipse(5.5, 5.5, 1.8, 1.8, 'r'), post: (b) => b.set(4, 4, [ 255, 255, 255 ]) }
]);

export const goldGem = () => icon(9, 7, [
    { pal: { g: '#F2B43A' }, draw: (P) => P.poly([ [ 0.5, 3.5 ], [ 4.5, 0.5 ], [ 8.5, 3.5 ], [ 4.5, 6.5 ] ], 'g') },
    { pal: { r: '#FF5A8A' }, draw: (P) => P.rect(4, 3, 1, 1, 'r', { t: LIGHT }) }
]);

// ---------- 스킬 카드 테두리 3종 (카드 170×220의 절반 85×110, 게임에서 2배) ----------
const CW = 85;
const CH = 110;

function ring (P, key, t = 3)
{
    for (let y = 1; y < CH - 1; y++) for (let x = 1; x < CW - 1; x++)
    {
        if (x < 1 + t || y < 1 + t || x >= CW - 1 - t || y >= CH - 1 - t) P.set(x, y, key);
    }
    for (const [ cx, cy ] of [ [ 1, 1 ], [ CW - 2, 1 ], [ 1, CH - 2 ], [ CW - 2, CH - 2 ] ]) P.clear(cx, cy);
}

export const cardFrame = (kind) =>
{
    if (kind === 'normal')
    {
        return icon(CW, CH, [ { pal: { f: '#8A7AA0' }, draw: (P) => ring(P, 'f', 2) } ]);
    }

    if (kind === 'gold')
    {
        return icon(CW, CH, [
            { pal: { f: '#F2B43A' }, draw: (P) => ring(P, 'f', 3) },
            {
                pal: { g: '#F2B43A' },
                draw (P)
                {
                    for (const [ cx, cy ] of [ [ 5, 5 ], [ CW - 6, 5 ], [ 5, CH - 6 ], [ CW - 6, CH - 6 ] ]) P.ellipse(cx + 0.5, cy + 0.5, 3.4, 3.4, 'g');
                }
            },
            {
                pal: { r: '#FF5A8A' },
                draw (P) { for (const [ cx, cy ] of [ [ 5, 5 ], [ CW - 6, 5 ], [ 5, CH - 6 ], [ CW - 6, CH - 6 ] ]) P.ellipse(cx + 0.5, cy + 0.5, 1.6, 1.6, 'r'); }
            }
        ]);
    }

    // 무지개: 테두리를 둘레를 따라 무지개 색으로, 네 모서리에 반짝임
    const b = icon(CW, CH, [ { pal: { f: '#E0E0E0' }, draw: (P) => ring(P, 'f', 3) } ]);
    const BAND = [ [ 255, 110, 110 ], [ 255, 176, 72 ], [ 255, 230, 90 ], [ 120, 220, 120 ], [ 110, 190, 255 ], [ 180, 140, 255 ] ];
    const per = 2 * (CW + CH);

    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++)
    {
        const k = (y * CW + x) * 4;

        if (!b.data[k + 3]) continue;
        // 둘레 위치(왼쪽 위에서 시계 방향)
        const pos = y < 6 ? x : x >= CW - 6 ? CW + y : y >= CH - 6 ? CW + CH + (CW - x) : 2 * CW + CH + (CH - y);
        const band = BAND[Math.floor(pos / per * 18) % BAND.length];
        const lum = (b.data[k] + b.data[k + 1] + b.data[k + 2]) / (3 * 224);

        for (let c = 0; c < 3; c++) b.data[k + c] = Math.max(0, Math.min(255, Math.round(band[c] * lum)));
    }

    for (const [ x, y ] of [ [ 3, 3 ], [ CW - 4, 3 ], [ 3, CH - 4 ], [ CW - 4, CH - 4 ] ]) sparkle(b, x, y, true);

    return b;
};

// ---------- 타이틀: 크레가 서 있는 코르크 받침 80×10 ----------
export const perch = () => prop(80, 10, { k: '#946C48', m: '#5E7A3E' }, (P) =>
{
    P.stroke([ [ 2, 5, 3.6 ], [ 40, 4.4, 4 ], [ 77, 5, 3.6 ] ], 'k');
    P.recolor((x, y, k) => (k === 'k' && (x + y) % 5 === 0 && hash(x, y, 81) < 0.7 ? [ 'k', DARK ] : null));
    P.ellipse(14, 1.6, 4, 1.4, 'm');
    P.ellipse(60, 1.4, 3, 1.2, 'm');
}, { desat: 0.15, dark: 0 });

export { Bitmap, paste, OUT, BASE };
