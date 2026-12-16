// 스테이지 배경 3종(숲·사막·동굴) × 낮·밤. 전장 크기 224×126(게임의 전장 1픽셀 = 그림 1픽셀).
// 배경은 벌레·딜러보다 눈에 덜 띄게 채도·밝기를 낮춘다. 외곽선 없이 색 3단계(밝음·기본·어둠)만 쓴다.
// 자리(battle.js와 같음): 땅 높이 GY=66, 벌레 줄 LANE(발 높이), 딜러 칸 COLX(가운데), 왼쪽 끝 = 둥지(알), 오른쪽 끝 = 벌레 나오는 입구.
// - 딜러 9칸: 왼쪽 판(숲 코르크 판·사막 납작 바위·동굴 매끈한 바닥) 위에 칸마다 둥근 받침
// - 벌레 길: 줄마다 밟아 다져진 띠(주변 바닥과 밝기가 조금 다름)
import { tones } from '../hero-art/paint.mjs';
import { Bitmap } from '../hero-art/png.mjs';
import { hash, noise } from '../dealer-art/parts.mjs';

export const FW = 224;
export const FH = 126;
const GY = 66;
const LANE = [ 86, 104, 122 ];
const COLX = [ 22, 42, 62 ];
const ZONE = 76; // 딜러 판 오른쪽 끝
const PATH0 = 80; // 벌레 길 시작(크레 앞)
const PATH1 = 204; // 벌레 길 끝(입구)

// 색 3단계 [밝음, 기본, 어둠]
const T3 = (hex) => tones(hex).slice(0, 3);
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

class Canvas
{
    constructor () { this.b = new Bitmap(FW, FH); }
    px (x, y, c) { if (c) this.b.set(Math.round(x), Math.round(y), c.length === 4 ? c : [ ...c, 255 ]); }
    get (x, y) { const k = (y * FW + x) * 4; return [ ...this.b.data.subarray(k, k + 3) ]; }
    rect (x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); }
    // 위에서 아래로 색 띠(바둑판 섞기로 부드럽게)
    vgrad (y0, y1, cols, x0 = 0, x1 = FW)
    {
        for (let y = y0; y < y1; y++)
        {
            const t = (y - y0) / Math.max(1, y1 - y0 - 1) * (cols.length - 1);
            const i = Math.min(cols.length - 2, Math.floor(t));
            const f = t - i;

            for (let x = x0; x < x1; x++) this.px(x, y, ((x + y) % 2 ? f > 0.5 : f > 0.25 && f < 0.75 ? (x % 2 === 0) : f >= 0.75) ? cols[i + 1] : cols[i]);
        }
    }

    ellipse (cx, cy, rx, ry, c, fn)
    {
        for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
        {
            for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
            {
                const nx = (x + 0.5 - cx) / rx;
                const ny = (y + 0.5 - cy) / ry;

                if (nx * nx + ny * ny <= 1) this.px(x, y, fn ? fn(x, y, nx, ny) : c);
            }
        }
    }

    poly (pts, c)
    {
        const ys = pts.map((p) => p[1]);
        const xs = pts.map((p) => p[0]);

        for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
        {
            for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++)
            {
                let inside = false;

                for (let i = 0, j = pts.length - 1; i < pts.length; j = i++)
                {
                    const [ xi, yi ] = pts[i];
                    const [ xj, yj ] = pts[j];

                    if ((yi > y + 0.5) !== (yj > y + 0.5) && x + 0.5 < (xj - xi) * (y + 0.5 - yi) / (yj - yi) + xi) inside = !inside;
                }

                if (inside) this.px(x, y, typeof c === 'function' ? c(x, y) : c);
            }
        }
    }
}

// ---- 공통: 바닥(딜러 판 + 받침 9개 + 벌레 길 3줄) ----
// S: soil 바닥 색, zone 딜러 판 색, pad 받침 색, path 벌레 길 색, top 바닥 윗줄(이끼·모래톱 등)
function ground (C, S, seed)
{
    const soil = T3(S.soil);
    const zone = T3(S.zone);
    const pad = T3(S.pad);
    const path = T3(S.path);
    const top = T3(S.top);

    // 바닥 흙: 잔잔한 얼룩
    for (let y = GY; y < FH; y++)
    {
        for (let x = 0; x < FW; x++)
        {
            const n = noise(x / 7, y / 4, seed) + hash(x, y, seed) * 0.35;

            C.px(x, y, n > 1.12 ? soil[0] : n < 0.3 ? soil[2] : soil[1]);
        }
    }

    // 바닥 윗줄(땅과 배경 경계)
    for (let x = 0; x < FW; x++)
    {
        const h = 2 + Math.round(noise(x / 5, 1, seed + 3) * 2);

        for (let y = 0; y < h; y++) C.px(x, GY + y, y === 0 ? top[0] : y === h - 1 ? top[2] : top[1]);
    }

    // 벌레 길: 줄마다 다져진 띠(발 높이 LANE 기준 위 4칸 ~ 아래 1칸), 가장자리는 들쭉날쭉
    for (const L of LANE)
    {
        for (let x = PATH0; x < Math.min(FW, PATH1 + 8); x++)
        {
            const fade = x < PATH0 + 6 ? (x - PATH0) / 6 : 1;
            const up = 4 + Math.round(noise(x / 6, L, seed + 5) * 1.6);
            const dn = 1 + Math.round(noise(x / 5, L + 9, seed + 6) * 1.2);

            for (let y = L - up; y <= Math.min(FH - 1, L + dn); y++)
            {
                const edge = y === L - up || y === L + dn;

                if (edge && hash(x, y, seed + 7) > 0.55 * fade) continue;
                if (!edge && hash(x, y, seed + 8) > fade) continue;
                C.px(x, y, edge ? path[2] : hash(x, y, seed + 9) < 0.1 ? path[0] : path[1]);
            }
        }
    }

    // 딜러 판: 왼쪽 판(둥지 오른쪽 ~ ZONE), 위·왼쪽은 밝게, 아래·오른쪽 가장자리는 어둡게
    const zy0 = GY + 8;

    for (let y = zy0; y < FH; y++)
    {
        for (let x = 12; x < ZONE; x++)
        {
            const edgeR = x >= ZONE - 2 - Math.round(hash(0, y, seed) * 1);

            if (x >= ZONE - 1 && hash(x, y, seed + 2) > 0.5) continue;
            let c = zone[1];

            if (y === zy0 || x === 12) c = zone[0];
            else if (edgeR) c = zone[2];
            else if (S.grain && (y - zy0) % S.grain === 0 && hash(x >> 3, y, seed + 4) > 0.3) c = zone[2]; // 판 결(줄)
            else if (hash(x, y, seed + 11) < 0.06) c = zone[2];
            C.px(x, y, c);
        }
    }

    // 받침 9개: 칸마다 둥근 받침(딜러 발 높이에 맞춤)
    for (const L of LANE)
    {
        for (const X of COLX)
        {
            C.ellipse(X, L - 0.5, 9.5, 3.2, null, (x, y, nx, ny) => (ny < -0.35 && nx < 0.6 ? pad[0] : ny > 0.4 || nx > 0.75 ? pad[2] : pad[1]));
        }
    }
}

// 둥지(왼쪽 끝): 바닥재 + 알 3개 (기존 자리 그대로)
function nest (C, S, seed)
{
    const bed = T3(S.bed);

    for (let i = 0; i < 70; i++)
    {
        const x = Math.floor(hash(i, 1, seed) * 14);
        const y = GY + 8 + Math.floor(hash(i, 2, seed) * (FH - GY - 10));

        C.rect(x, y, 2 + Math.floor(hash(i, 3, seed) * 4), 1, bed[i % 3]);
    }

    const egg = T3('#E6DCC2');

    for (const [ x, y ] of [ [ 3, LANE[1] - 2 ], [ 8, LANE[1] ], [ 5, LANE[1] - 7 ] ])
    {
        C.ellipse(x + 2, y + 2.5, 2.2, 2.9, null, (px, py, nx, ny) => (nx < -0.2 && ny < -0.2 ? egg[0] : nx > 0.4 || ny > 0.5 ? egg[2] : egg[1]));
    }
}

// ---- 숲: 나무, 덩굴, 이끼 낀 바닥. 초록·갈색 ----
function forest ()
{
    const C = new Canvas();
    const sky = [ '#1C2C26', '#20322A', '#24382C', '#283E2E', '#2C4430', '#304832' ].map((h) => T3(h)[1]);

    C.vgrad(0, GY + 4, sky);
    // 먼 나무줄기(흐린 실루엣) + 숲 사이로 들어오는 희미한 빛
    const far = T3('#34443A');

    for (const [ x, w ] of [ [ 8, 6 ], [ 46, 5 ], [ 70, 7 ], [ 100, 4 ], [ 142, 6 ], [ 166, 5 ] ]) C.rect(x, 0, w, GY, far[1]);
    for (let y = 0; y < GY; y++) for (let x = 0; x < FW; x++) if ((x - y * 0.5 + 400) % 60 < 6 && (x + y) % 3 === 0) C.px(x, y, mix(C.get(x, y), [ 120, 140, 110 ], 0.12));
    // 가까운 나무 2그루(껍질 결)
    const bark = T3('#4E3C2C');

    for (const [ x, w ] of [ [ 118, 16 ], [ 178, 12 ] ])
    {
        for (let y = 0; y < GY + 3; y++)
        {
            for (let i = 0; i < w + (y > GY - 6 ? (GY - y + 6) * 0.6 : 0); i++)
            {
                const xx = x + i - (y > GY - 6 ? (y - GY + 6) * 0.3 : 0);
                const c = i < 2 ? bark[0] : i > w - 3 ? bark[2] : (i + Math.floor(y / 5)) % 5 === 0 || hash(i, y, 4) < 0.08 ? bark[2] : bark[1];

                C.px(xx, y, c);
            }
        }
    }

    // 위쪽 나뭇잎 덩어리(어두운 초록)
    const leaf = T3('#36532E');

    for (let i = 0; i < 26; i++)
    {
        const cx = hash(i, 0, 21) * FW;
        const cy = hash(i, 1, 21) * 12 - 2;
        const r = 5 + hash(i, 2, 21) * 7;

        C.ellipse(cx, cy, r * 1.4, r, null, (x, y, nx, ny) => (hash(x, y, 22) < 0.15 ? null : ny < -0.3 ? leaf[0] : ny > 0.4 ? leaf[2] : leaf[1]));
    }

    // 늘어진 덩굴 + 잎
    const vine = T3('#3E5A30');

    for (const vx of [ 26, 88, 156, 204 ])
    {
        const len = 30 + (vx * 7) % 22;

        for (let y = 4; y < len; y++)
        {
            const x = vx + Math.round(Math.sin(y / 5) * 1.5);

            C.px(x, y, vine[2]);
            if (y % 7 === 3)
            {
                const d = (y % 14 === 3) ? 1 : -1;

                C.ellipse(x + d * 3, y + 1, 2.6, 1.5, null, (px, py, nx, ny) => (ny < 0 ? vine[0] : vine[1]));
            }
        }
    }

    // 바닥 근처 풀·고사리(배경 쪽)
    const fern = T3('#3C5632');

    for (let x = 0; x < FW; x += 3)
    {
        const h = 2 + Math.round(noise(x / 9, 2, 31) * 6);

        for (let y = 0; y < h; y++) C.px(x + (y % 2), GY - y, y === h - 1 ? fern[0] : fern[1]);
    }

    ground(C, { soil: '#4A3A2A', zone: '#5C4834', pad: '#4E5A34', path: '#6A563E', top: '#4E6436', grain: 4 }, 41);
    // 이끼 낀 바닥: 길 밖에 이끼 덩어리
    const moss = T3('#4C6234');

    for (let i = 0; i < 26; i++)
    {
        const x = ZONE + 6 + hash(i, 0, 51) * (PATH1 - ZONE - 10);
        const y = GY + 4 + hash(i, 1, 51) * (FH - GY - 6);

        if (LANE.some((L) => y > L - 7 && y < L + 3)) continue;
        C.ellipse(x, y, 3 + hash(i, 2, 51) * 3, 1.4, null, (px, py, nx, ny) => (hash(px, py, 52) < 0.2 ? null : ny < 0 ? moss[0] : moss[1]));
    }

    // 입구: 쓰러진 통나무 속 구멍(벌레가 나오는 곳)
    const log = T3('#4A3626');

    C.rect(200, GY - 12, 24, FH - GY + 12, log[1]);
    C.rect(200, GY - 12, 24, 2, log[0]);
    C.rect(200, GY - 12, 2, FH - GY + 12, log[0]);
    for (let y = GY - 8; y < FH; y += 7) C.rect(202, y, 3, 1, log[2]);
    C.ellipse(216, GY + 30, 8.5, 26, [ 14, 10, 8 ]);
    C.rect(208, GY + 30, 17, FH - GY - 30, [ 14, 10, 8 ]);
    nest(C, { bed: '#6A5038' }, 61);

    return C.b;
}

// ---- 사막: 모래 언덕, 선인장, 바위. 황토·주황 ----
function desert (isNight)
{
    const C = new Canvas();
    const sky = [ '#C8A47A', '#C29C70', '#BA9266', '#B08A5E', '#A88258', '#A07A52' ].map((h) => T3(h)[1]);

    C.vgrad(0, GY + 4, sky);
    // 흐린 해
    if (!isNight)
    {
        C.ellipse(168, 14, 8, 8, T3('#E0C89A')[0]);
        C.ellipse(168, 14, 5, 5, [ 236, 220, 184 ]);
    }
    // 먼 바위 언덕(메사) + 모래 언덕 두 겹
    const mesa = T3('#9A6E4C');

    C.poly([ [ 20, GY ], [ 30, 30 ], [ 62, 28 ], [ 70, 40 ], [ 78, GY ] ], mesa[2]);
    C.poly([ [ 30, 30 ], [ 62, 28 ], [ 63, 31 ], [ 31, 33 ] ], mesa[1]);
    C.poly([ [ 120, GY ], [ 126, 42 ], [ 150, 40 ], [ 156, GY ] ], mesa[2]);
    const dune1 = T3('#B88E5E');
    const dune2 = T3('#AA8052');

    for (let x = 0; x < FW; x++)
    {
        const h1 = Math.round(14 + Math.sin(x / 23) * 6 + Math.sin(x / 9) * 2);
        const h2 = Math.round(7 + Math.sin(x / 15 + 2) * 4);

        for (let y = GY - h1; y < GY; y++) C.px(x, y, y === GY - h1 ? dune1[0] : (x + y) % 9 === 0 ? dune1[2] : dune1[1]);
        for (let y = GY - h2; y < GY; y++) C.px(x, y, y === GY - h2 ? dune2[0] : dune2[1]);
    }

    // 선인장(채도 낮은 초록)
    const cac = T3('#5E7048');
    const cactus = (x, h) =>
    {
        const body = (cx, y0, y1, w) =>
        {
            for (let y = y0; y < y1; y++) for (let i = 0; i < w; i++) C.px(cx + i, y, i === 0 ? cac[0] : i === w - 1 ? cac[2] : (i === 2 && y % 3 === 0) ? cac[2] : cac[1]);
        };

        body(x, GY - h, GY, 5);
        body(x - 5, GY - h + 9, GY - h + 12, 5);
        body(x - 5, GY - h + 3, GY - h + 10, 3);
        body(x + 5, GY - h + 13, GY - h + 16, 4);
        body(x + 6, GY - h + 6, GY - h + 14, 3);
    };

    for (const [ x, h ] of [ [ 36, 24 ], [ 98, 16 ], [ 150, 28 ], [ 190, 18 ] ]) cactus(x, h);
    ground(C, { soil: '#B08858', zone: '#A08060', pad: '#8E7050', path: '#BC9868', top: '#C49C68', grain: 0 }, 71);
    // 모래 물결 무늬(길 밖)
    const rip = T3('#B08858');

    for (let y = GY + 6; y < FH; y += 4)
    {
        for (let x = ZONE + 4; x < PATH1; x++)
        {
            if (LANE.some((L) => y > L - 6 && y < L + 3)) continue;
            if (Math.sin(x / 4 + y * 1.7) > 0.7) C.px(x, y + Math.round(Math.sin(x / 6)), rip[0]);
        }
    }

    // 바위(길 밖)
    const rock = T3('#8A6C52');

    for (const [ x, y, r ] of [ [ 112, 95, 3 ], [ 160, 113, 2.5 ], [ 140, 77, 2.2 ], [ 186, 95, 2 ] ])
    {
        C.ellipse(x, y, r * 1.5, r, null, (px, py, nx, ny) => (nx < -0.2 && ny < 0 ? rock[0] : ny > 0.3 || nx > 0.5 ? rock[2] : rock[1]));
    }

    // 입구: 큰 바위 틈
    const boulder = T3('#8C6A4E');

    C.ellipse(214, GY + 6, 16, 22, null, (x, y, nx, ny) => (nx < -0.5 || ny < -0.7 ? boulder[0] : (hash(x, y, 81) < 0.07 ? boulder[2] : boulder[1])));
    C.rect(198, GY + 6, 26, FH - GY - 6, boulder[1]);
    C.rect(198, GY + 6, 2, FH - GY - 6, boulder[0]);
    C.ellipse(217, GY + 30, 7.5, 24, [ 30, 20, 14 ]);
    C.rect(210, GY + 30, 15, FH - GY - 30, [ 30, 20, 14 ]);
    nest(C, { bed: '#8E6E4C' }, 91);

    return C.b;
}

// ---- 동굴: 어두운 바위벽, 종유석, 희미한 빛. 회색·보라 ----
function cave ()
{
    const C = new Canvas();
    const wall = T3('#2E2A38');
    const wall2 = T3('#363244');

    // 바위벽: 큰 얼룩 + 틈
    for (let y = 0; y < GY + 4; y++)
    {
        for (let x = 0; x < FW; x++)
        {
            const n = noise(x / 14, y / 9, 101);
            const c = n > 0.66 ? wall2[1] : n < 0.22 ? wall[2] : wall[1];

            C.px(x, y, c);
        }
    }

    // 희미한 빛(바위 틈에서 비치는 보랏빛)
    for (let y = 0; y < GY; y++)
    {
        for (let x = 0; x < FW; x++)
        {
            const d = Math.hypot((x - 96) / 34, (y - 26) / 24);

            if (d < 1 && (x + y) % 2 === 0) C.px(x, y, mix(C.get(x, y), [ 120, 104, 160 ], 0.16 * (1 - d)));
        }
    }

    // 종유석(천장에서 아래로)
    const st = T3('#403A4E');

    for (let i = 0; i < 18; i++)
    {
        const x = 4 + i * 12.5 + hash(i, 0, 111) * 4;
        const len = 6 + hash(i, 1, 111) * 14;
        const w = 2 + hash(i, 2, 111) * 3;

        C.poly([ [ x - w, -1 ], [ x + w, -1 ], [ x + 0.5, len ] ], (px) => (px < x - w * 0.4 ? st[0] : px > x + w * 0.3 ? st[2] : st[1]));
    }

    // 석순·바위 기둥(배경)
    for (const [ x, w ] of [ [ 54, 12 ], [ 134, 16 ], [ 176, 10 ] ])
    {
        for (let y = 0; y < GY + 2; y++)
        {
            for (let i = 0; i < w; i++) C.px(x + i, y, i < 2 ? wall2[0] : i > w - 3 ? wall[2] : (y + i * 3) % 11 === 0 ? wall[2] : wall2[1]);
        }
    }

    // 희미하게 빛나는 보라 결정
    const cr = T3('#6A5A90');

    for (const [ x, y ] of [ [ 22, 58 ], [ 92, 60 ], [ 160, 56 ], [ 196, 61 ] ])
    {
        C.poly([ [ x, y + 6 ], [ x + 1.5, y ], [ x + 3, y + 6 ] ], (px) => (px < x + 1.5 ? cr[0] : cr[1]));
        C.poly([ [ x + 2, y + 6 ], [ x + 4, y + 2 ], [ x + 5.5, y + 6 ] ], cr[2]);
    }

    ground(C, { soil: '#383442', zone: '#454052', pad: '#3A3646', path: '#4E4A5C', top: '#4A4558', grain: 0 }, 121);
    // 바닥 자갈(길 밖)
    const peb = T3('#4E4A5A');

    for (let i = 0; i < 40; i++)
    {
        const x = ZONE + 4 + hash(i, 0, 131) * (PATH1 - ZONE - 6);
        const y = GY + 5 + hash(i, 1, 131) * (FH - GY - 6);

        if (LANE.some((L) => y > L - 7 && y < L + 3)) continue;
        C.px(x, y, peb[0]); C.px(x + 1, y, peb[1]);
    }

    // 입구: 어두운 굴
    C.ellipse(216, GY + 22, 11, 32, null, (x, y, nx) => (nx < -0.8 ? wall2[0] : [ 10, 8, 14 ]));
    C.rect(205, GY + 22, 20, FH - GY - 22, [ 10, 8, 14 ]);
    nest(C, { bed: '#5A5060' }, 141);

    return C.b;
}

// 밤: 같은 그림을 어둡고 푸르게 + 달·별(숲·사막) / 반딧불(동굴)
function night (day, id)
{
    const n = new Bitmap(FW, FH);

    for (let i = 0; i < FW * FH; i++)
    {
        const [ r, g, b ] = day.data.subarray(i * 4, i * 4 + 3);
        const y = Math.floor(i / FW);
        const k = y >= GY ? 0.62 : 0.5; // 바닥은 덜 어둡게(길·칸이 보이게)

        n.data.set([ Math.round(r * k * 0.82), Math.round(g * k * 0.9), Math.min(255, Math.round(b * k * 1.15 + 14)), 255 ], i * 4);
    }

    const C = { px: (x, y, c) => n.set(Math.round(x), Math.round(y), c) };

    if (id !== 'cave')
    {
        // 달(오른쪽 위, 예전 밤 연출과 같은 자리) + 별
        for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (x * x + y * y <= 22 && !((x - 2) ** 2 + (y + 1) ** 2 <= 14)) C.px(FW - 22 + x, 12 + y, [ 236, 230, 196 ]);
        for (let i = 0; i < 26; i++)
        {
            const x = Math.floor(hash(i, 0, 151) * FW);
            const y = Math.floor(hash(i, 1, 151) * 40);

            if (id === 'forest' && y > 14) continue;
            C.px(x, y, i % 3 ? [ 150, 156, 190 ] : [ 220, 222, 240 ]);
        }
    }
    else
    {
        for (const [ x, y ] of [ [ 20, 18 ], [ 44, 40 ], [ 90, 12 ], [ 112, 46 ], [ 160, 28 ], [ 208, 14 ], [ 100, 30 ], [ 30, 54 ] ])
        {
            for (const [ dx, dy ] of [ [ 1, 0 ], [ -1, 0 ], [ 0, 1 ], [ 0, -1 ] ]) C.px(x + dx, y + dy, [ 70, 96, 60 ]);
            C.px(x, y, [ 210, 240, 150 ]);
        }
    }

    return n;
}

export const STAGE_BG = { forest, desert, cave };

export function stageBitmaps (id)
{
    const day = STAGE_BG[id](false);

    return { day, night: night(STAGE_BG[id](true), id) };
}
