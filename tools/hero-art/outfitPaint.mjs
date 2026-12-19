// 크레 옷 그림 (기획서 10.22, docs/ART_STYLE.md 19장). 외부·AI 이미지 없이 코드가 픽셀을 찍는다.
// 크레 몸 모양은 모프·개체 무늬와 상관없이 "성장 단계 + 동작"으로만 정해진다(geckoShape.mjs). 그래서 옷 자리도
// 그 모양 코드(rasterize)에서 머리 꼭대기·눈·목·등 자리를 그대로 읽어 붙이고, 크기도 단계마다 몸 크기에 맞춰 바뀐다.
// 그림체: 겹(물건)마다 명암 3단계(빛은 왼쪽 위) + 같은 계열의 어두운 1픽셀 외곽선 (paint.mjs tones).
// 브라우저(게임, src/game/art/creArt.js)와 Node(미리보기, outfit-preview.mjs)가 같이 쓴다.
import { CELL, PART, rasterize } from './geckoShape.mjs';
import { tones } from './paint.mjs';

// 그리는 순서: 등 → 목 → 얼굴 → 머리 (앞에 오는 것이 나중)
export const SLOT_ORDER = [ 'back', 'neck', 'face', 'head' ];

const SKIN = new Set([ PART.BODY, PART.HEAD, PART.EYE, PART.MOUTH ]);
const inCell = (x, y) => x >= 0 && y >= 0 && x < CELL && y < CELL;

// ---------- 붓 ----------
// pts = [[x, y], ...] 한 겹을 칠한다. o.flat = 명암 없이 기본색만, o.line = 외곽선 없음, o.tone = 쓸 단계(0 밝음 1 기본 2 어둠)
function layer (bmp, pts, hex, o = {})
{
    const T = tones(hex);
    const set = new Set();

    for (const [ x, y ] of pts) if (inCell(x, y)) set.add(y * CELL + x);
    const has = (x, y) => inCell(x, y) && set.has(y * CELL + x);

    for (const i of set)
    {
        const x = i % CELL;
        const y = Math.floor(i / CELL);
        let t = 1;

        if (o.tone !== undefined) t = o.tone;
        else if (!o.flat)
        {
            if (!has(x, y - 1) || !has(x - 1, y)) t = 0;
            else if (!has(x, y + 1) || !has(x + 1, y)) t = 2;
        }
        bmp.set(x, y, T[t]);
    }

    if (o.line === false) return;
    for (const i of set)
    {
        const x = i % CELL;
        const y = Math.floor(i / CELL);

        for (const [ dx, dy ] of [ [ 0, 1 ], [ 0, -1 ], [ 1, 0 ], [ -1, 0 ] ]) if (!has(x + dx, y + dy)) bmp.set(x + dx, y + dy, T[3]);
    }
}

const dot = (bmp, x, y, hex, t = 1) => { if (inCell(x, y)) bmp.set(x, y, tones(hex)[t]); };

function ellipse (cx, cy, rx, ry, keep = () => true)
{
    const out = [];

    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
    {
        for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++)
        {
            if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1 && keep(x, y)) out.push([ x, y ]);
        }
    }

    return out;
}

function rect (x, y, w, h)
{
    const out = [];

    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push([ x + i, y + j ]);

    return out;
}

// 다각형 안 칸들 (칸 가운데 기준)
function poly (P)
{
    const xs = P.map((p) => p[0]);
    const ys = P.map((p) => p[1]);
    const out = [];

    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
    {
        for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++)
        {
            const px = x + 0.5;
            const py = y + 0.5;
            let inside = false;

            for (let i = 0, j = P.length - 1; i < P.length; j = i++)
            {
                const [ xi, yi ] = P[i];
                const [ xj, yj ] = P[j];

                if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
            }
            if (inside) out.push([ x, y ]);
        }
    }

    return out;
}

// 1픽셀 선 (a → b)
function line (ax, ay, bx, by)
{
    const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1);
    const out = [];

    for (let i = 0; i <= n; i++) out.push([ Math.round(ax + (bx - ax) * i / n), Math.round(ay + (by - ay) * i / n) ]);

    return out;
}

// ---------- 자리 재기 ----------
function measure (st, frame)
{
    const R = rasterize(st, frame);
    const { at, eye, geo, s } = R;
    const skinTop = (x) => { for (let y = 0; y < CELL; y++) if (SKIN.has(at(x, y))) return y; return -1; };
    const skinBot = (x, from) => { let y = from; while (y + 1 < CELL && SKIN.has(at(x, y + 1))) y++; return y; };
    const h0 = geo.head[0];
    const k = s * geo.hs; // 머리 크기
    const u = k / 0.94; // 머리 옷 크기 배율 (성체 = 1)
    const su = s / 0.94; // 몸 옷 크기 배율 (성체 = 1, 베이비 약 0.55)

    return { R, at, eye, geo, s, h0, k, u, su, skinTop, skinBot };
}

// 목 띠: 목 둘레(목 타원 앞쪽)에 비스듬한 띠. 반환 = { pts, throat: [x, y] 띠 맨 아래(목 앞), nape: [x, y] 띠 맨 위(목 뒤) }
function collar (M, bw)
{
    const { geo, at } = M;
    const nx = geo.neck.cx + geo.neck.rx * 0.45;
    const ny = geo.neck.cy;
    const pts = [];
    let throat = null;
    let nape = null;

    // 목 높이만 (아래로 너무 내려가면 가슴·앞다리를 덮으므로 목 타원 위아래 안쪽)
    for (let y = Math.floor(ny - geo.neck.ry - 1); y <= Math.ceil(ny + geo.neck.ry * 0.9); y++)
    {
        const cx = nx + (y - ny) * 0.45; // 아래로 갈수록 앞(머리 쪽)으로 기운 띠
        const x0 = Math.round(cx - bw / 2);

        for (let x = x0; x < x0 + bw; x++)
        {
            if (!SKIN.has(at(x, y)) && at(x, y) !== PART.CREST) continue;
            pts.push([ x, y ]);
            if (!nape || y < nape[1]) nape = [ x, y ];
            if (!throat || y > throat[1] || (y === throat[1] && x > throat[0])) throat = [ x, y ];
        }
    }

    return { pts, throat: throat || [ Math.round(nx), Math.round(ny) ], nape: nape || [ Math.round(nx), Math.round(ny) ] };
}

// 등 위를 덮는 망토 모양: 목 뒤 x0 → 등 끝 x1까지 몸 윗선(크레스트 포함)부터 두께 t
function drape (M, x0, x1, t)
{
    const pts = [];

    for (let x = Math.round(x1); x <= Math.round(x0); x++)
    {
        const top = M.skinTop(x);

        if (top < 0) continue;
        const f = (x - x1) / Math.max(1, x0 - x1); // 0 등 끝 ~ 1 목
        const th = Math.max(1, Math.round(t * (0.7 + 0.6 * Math.sin(Math.PI * Math.min(1, f * 1.15)))) + (x % 3 === 0 ? 1 : 0));

        for (let y = top - 1; y <= top + th; y++) pts.push([ x, y ]);
    }

    return pts;
}

// ---------- 옷 23종 (광고 보상 3종: beret · glasses3d · filmCape, 기획서 10.23) ----------
// 각 함수: (bmp, M) → 그 자리에 그린다. 색은 그림체 규칙의 "기본색" (밝음·어둠·외곽선은 tones가 만든다)
const ITEMS = {
    // ===== 머리 =====
    banana (bmp, M)
    {
        const bx = Math.round(M.h0.cx - M.h0.rx * 0.5);
        const by = M.skinTop(bx);
        const L = Math.max(4, Math.round(6 * M.u));
        const pts = [];

        for (let i = 0; i < L; i++)
        {
            const x = bx - Math.floor(L / 2) + i;
            const lift = Math.round(Math.abs(i - (L - 1) / 2) * 1.4 / (L / 2) * 1.2); // 양 끝이 올라간 바나나

            pts.push([ x, by - 1 - lift ], [ x, by - lift ]);
        }
        layer(bmp, pts, '#F2D23C');
        dot(bmp, bx - Math.floor(L / 2), by - 1 - 1, '#6B4A20', 2);
        dot(bmp, bx - Math.floor(L / 2) + L - 1, by - 1 - 1, '#6B4A20', 2);
    },

    ribbon (bmp, M)
    {
        const rx = Math.round(M.h0.cx - M.h0.rx * 0.45);
        const ry = M.skinTop(rx) - 1;
        const w = Math.max(3, Math.round(4 * M.u));
        const h = Math.max(2, Math.round(3 * M.u));
        const left = poly([ [ rx, ry + 0.5 ], [ rx - w, ry - h / 2 - 0.5 ], [ rx - w, ry + h / 2 + 1.5 ] ]);
        const right = poly([ [ rx + 1, ry + 0.5 ], [ rx + 1 + w, ry - h / 2 - 0.5 ], [ rx + 1 + w, ry + h / 2 + 1.5 ] ]);

        layer(bmp, [ ...left, ...right ], '#E0444E');
        layer(bmp, rect(rx - 1, ry - 1, 3, 3), '#C8303C');
    },

    cricketHat (bmp, M)
    {
        const w = Math.max(6, Math.round(10 * M.u));
        const h = Math.max(3, Math.round(4.5 * M.u));
        const cx = M.h0.cx - M.h0.rx * 0.1;
        const by = M.skinTop(Math.round(cx)) + 1;
        const dome = ellipse(cx, by, w / 2, h, (x, y) => y < by);

        layer(bmp, dome, '#8A6A3A');
        // 마디 줄 2개(어두운 단계)
        for (const f of [ -0.25, 0.15 ])
        {
            const x = Math.round(cx + f * w);

            for (let y = by - h + 1; y < by; y++) if (dome.some(([ a, b ]) => a === x && b === y)) dot(bmp, x, y, '#8A6A3A', 2);
        }
        // 앞쪽 귀뚜라미 눈 2개 + 더듬이 (1픽셀 선)
        const fx = Math.round(cx + w / 2 - 2);
        const fy = by - Math.max(2, Math.round(h * 0.55));

        dot(bmp, fx, fy, '#2E2218', 1);
        dot(bmp, fx - 2, fy - 1, '#2E2218', 1);
        for (const [ x, y ] of line(fx - 1, by - h, fx + Math.round(4 * M.u), by - h - Math.round(4 * M.u))) dot(bmp, x, y, '#5A4024', 2);
        for (const [ x, y ] of line(fx - 3, by - h, fx - 1 + Math.round(2 * M.u), by - h - Math.round(5 * M.u))) dot(bmp, x, y, '#5A4024', 2);
    },

    hibiscus (bmp, M)
    {
        // 머리 위를 따라 잎 화관 + 뒤쪽에 큰 꽃
        const x0 = Math.round(M.h0.cx - M.h0.rx * 0.85);
        const x1 = Math.round(M.eye.cx + 1);
        const leaves = [];

        for (let x = x0; x <= x1; x++)
        {
            const t = M.skinTop(x);

            if (t < 0) continue;
            leaves.push([ x, t - 1 ]);
            if ((x - x0) % 3 === 1) leaves.push([ x, t - 2 ]);
        }
        layer(bmp, leaves, '#5FA84A');
        const fx = Math.round(M.h0.cx - M.h0.rx * 0.55);
        const fy = M.skinTop(fx) - Math.max(2, Math.round(2.5 * M.u));
        const r = Math.max(1.6, 2.6 * M.u);
        const petals = [];

        for (let a = 0; a < 5; a++)
        {
            const ang = -Math.PI / 2 + a * Math.PI * 2 / 5;

            petals.push(...ellipse(fx + 0.5 + Math.cos(ang) * r * 0.75, fy + 0.5 + Math.sin(ang) * r * 0.75, r * 0.62, r * 0.62));
        }
        layer(bmp, petals, '#F0607A');
        dot(bmp, fx, fy, '#F6D04A', 0);
        if (r > 2) dot(bmp, fx + 1, fy, '#F6D04A', 1);
    },

    eggHat (bmp, M)
    {
        const w = Math.max(6, Math.round(9 * M.u));
        const h = Math.max(3, Math.round(5 * M.u));
        const cx = M.h0.cx - M.h0.rx * 0.1;
        const by = M.skinTop(Math.round(cx)) + 1;
        // 알 위 반쪽을 모자처럼 + 아래 끝은 깨진 지그재그
        const shell = ellipse(cx, by, w / 2, h, (x, y) => y < by - ((Math.round(x) % 2 + 2) % 2));

        layer(bmp, shell, '#F3EAD3');
        // 갈색 점
        const spots = [ [ -0.2, 0.55 ], [ 0.18, 0.75 ], [ 0.05, 0.4 ] ];

        for (const [ fx, fy ] of spots) dot(bmp, Math.round(cx + fx * w), Math.round(by - fy * h), '#B08050', 1);
    },

    crown (bmp, M)
    {
        const w = Math.max(5, Math.round(7 * M.u));
        const cx = Math.round(M.h0.cx - M.h0.rx * 0.15);
        const by = M.skinTop(cx);
        const x0 = cx - Math.floor(w / 2);
        const band = rect(x0, by - 2, w, 2);
        const spikes = [];
        const n = w >= 7 ? 3 : 2;

        for (let i = 0; i < n; i++)
        {
            const sx = Math.round(x0 + (w - 1) * i / (n - 1));
            const hh = i === 1 && n === 3 ? 3 : 2;

            spikes.push(...rect(sx, by - 2 - hh, 1, hh));
            if (hh === 3) spikes.push([ sx - 1, by - 3 ], [ sx + 1, by - 3 ]);
        }
        layer(bmp, [ ...band, ...spikes ], '#F2C04A');
        dot(bmp, cx, by - 2, '#E0404A', 0);
        if (w >= 7) { dot(bmp, x0 + 1, by - 1, '#4A8AE0', 1); dot(bmp, x0 + w - 2, by - 1, '#4A8AE0', 1); }
    },

    // 광고 보상(15회): 비스듬히 쓴 검붉은 베레모 + 위 꼭지 + 옆에 금색 별 핀
    beret (bmp, M)
    {
        const w = Math.max(6, Math.round(10 * M.u));
        const h = Math.max(2, Math.round(3 * M.u));
        const cx = M.h0.cx - M.h0.rx * 0.2;
        const by = M.skinTop(Math.round(cx)) + 1;
        // 납작한 타원을 뒤로 기울여(뒤쪽이 조금 더 내려옴) 머리 위에 얹는다
        const cap = ellipse(cx, by - h * 0.6, w / 2, h, (x, y) => y < by - (x < cx ? 0 : 1));

        layer(bmp, cap, '#8A2A3A');
        // 띠(아래 테두리, 어두운 단계)
        for (const [ x, y ] of cap) if (!cap.some(([ a, b ]) => a === x && b === y + 1)) dot(bmp, x, y, '#8A2A3A', 2);
        // 꼭지
        const top = Math.min(...cap.map(([ , y ]) => y));
        const tx = Math.round(cx + 1);

        dot(bmp, tx, top - 1, '#5A1A26', 1);
        dot(bmp, tx, top - 2, '#5A1A26', 2);
        // 금색 별 핀 (앞쪽 옆, 작은 + 모양)
        const sx = Math.round(cx + w * 0.28);
        const sy = Math.round(by - h * 0.6);

        dot(bmp, sx, sy, '#F6C83C', 0);
        if (M.u > 0.8) { dot(bmp, sx - 1, sy, '#F6C83C', 1); dot(bmp, sx + 1, sy, '#F6C83C', 1); dot(bmp, sx, sy - 1, '#F6C83C', 1); dot(bmp, sx, sy + 1, '#F6C83C', 2); }
    },

    // ===== 얼굴 =====
    roundGlasses (bmp, M)
    {
        const { eye } = M;
        const r = eye.rx + 1.1;
        const ring = ellipse(eye.cx, eye.cy, r, eye.ry + 1.1, (x, y) => ((x + 0.5 - eye.cx) / (r - 1)) ** 2 + ((y + 0.5 - eye.cy) / (eye.ry + 0.1)) ** 2 > 1);
        const ay = Math.round(eye.cy - 1);
        const arm = line(Math.round(eye.cx - r) - 1, ay, Math.round(M.h0.cx - M.h0.rx * 0.75), ay + 1);

        layer(bmp, [ ...ring, ...arm ], '#3E2618', { line: false, flat: true });
        dot(bmp, Math.round(eye.cx + r), Math.round(eye.cy), '#3E2618', 1); // 코 쪽 다리
        dot(bmp, Math.round(eye.cx - eye.rx * 0.3), Math.round(eye.cy - eye.ry * 0.5), '#FFFFFF', 1);
    },

    heartShades (bmp, M)
    {
        const { eye } = M;
        const s = Math.max(2.6, eye.rx + 1.2);
        const cx = eye.cx;
        const cy = eye.cy + 0.3;
        // 하트: 위 두 동그라미 + 아래 뾰족
        const heart = [
            ...ellipse(cx - s * 0.45, cy - s * 0.3, s * 0.55, s * 0.55),
            ...ellipse(cx + s * 0.45, cy - s * 0.3, s * 0.55, s * 0.55),
            ...poly([ [ cx - s, cy - s * 0.25 ], [ cx + s, cy - s * 0.25 ], [ cx, cy + s * 0.95 ] ])
        ];
        const ay = Math.round(eye.cy - 1);

        layer(bmp, line(Math.round(cx - s) - 1, ay, Math.round(M.h0.cx - M.h0.rx * 0.75), ay + 1), '#B8304E', { line: false, flat: true });
        layer(bmp, heart, '#E8436A');
        dot(bmp, Math.round(cx - s * 0.5), Math.round(cy - s * 0.45), '#FFFFFF', 1);
    },

    starShades (bmp, M)
    {
        const { eye } = M;
        const R = Math.max(3, eye.rx + 2);
        const P = [];

        for (let i = 0; i < 10; i++)
        {
            const ang = -Math.PI / 2 + i * Math.PI / 5;
            const rr = i % 2 ? R * 0.5 : R;

            P.push([ eye.cx + Math.cos(ang) * rr, eye.cy + 0.3 + Math.sin(ang) * rr ]);
        }
        const ay = Math.round(eye.cy - 1);

        layer(bmp, line(Math.round(eye.cx - R * 0.6) - 1, ay, Math.round(M.h0.cx - M.h0.rx * 0.75), ay + 1), '#B88A20', { line: false, flat: true });
        layer(bmp, poly(P), '#F6C83C');
        layer(bmp, ellipse(eye.cx, eye.cy + 0.3, R * 0.35, R * 0.35), '#3A4A7A', { line: false, flat: true });
        dot(bmp, Math.round(eye.cx - 1), Math.round(eye.cy - 1), '#FFFFFF', 1);
    },

    goggles (bmp, M)
    {
        const { eye } = M;
        const rx = eye.rx + 1.6;
        const ry = eye.ry + 1.6;
        // 머리 둘레 끈 (눈 높이에서 뒤통수까지)
        const sy = Math.round(eye.cy - 1);
        const strap = [];

        for (let x = Math.round(M.h0.cx - M.h0.rx * 0.95); x < Math.round(eye.cx); x++) strap.push([ x, sy ], [ x, sy + 1 ]);
        layer(bmp, strap, '#4A3A2A', { flat: true });
        layer(bmp, ellipse(eye.cx, eye.cy, rx, ry), '#8A5A30');
        layer(bmp, ellipse(eye.cx, eye.cy, rx - 1.3, ry - 1.3), '#7AD0C8', { line: false });
        dot(bmp, Math.round(eye.cx - 1), Math.round(eye.cy - 1), '#FFFFFF', 1);
    },

    // 광고 보상(5회): 흰 종이 테 + 빨강 렌즈(가까운 눈) · 코 쪽으로 살짝 보이는 파랑 렌즈(먼 눈)
    glasses3d (bmp, M)
    {
        const { eye } = M;
        const rx = Math.max(1, Math.round(eye.rx));
        const ry = Math.max(1, Math.round(eye.ry * 0.8));
        const ex = Math.round(eye.cx);
        const ey = Math.round(eye.cy);
        const ay = ey - ry;
        const W = (rx + 1) * 2 + 1; // 가까운 렌즈 칸(테 포함)
        const x0 = ex - rx - 1;

        // 다리 (머리 뒤로 흰 1픽셀 선)
        layer(bmp, line(x0 - 1, ay, Math.round(M.h0.cx - M.h0.rx * 0.75), ay + 1), '#F3EFE6', { line: false, flat: true });
        // 흰 종이 테: 가까운 렌즈 + 코 쪽 다리 + 먼 렌즈 한 줄 (외곽선 없이 1픽셀 테)
        layer(bmp, rect(x0, ey - ry - 1, W + 3, ry * 2 + 3), '#F3EFE6', { line: false, flat: true });
        layer(bmp, rect(x0 + 1, ey - ry, W - 2, ry * 2 + 1), '#E0444E', { line: false }); // 빨강 (가까운 눈)
        layer(bmp, rect(x0 + W + 1, ey - ry, 1, ry * 2 + 1), '#4A8AE0', { line: false }); // 파랑 (먼 눈이 코 쪽으로 살짝)
        dot(bmp, x0 + 1, ey - ry, '#FFFFFF', 1); // 반짝임
    },

    // ===== 목 =====
    bowtie (bmp, M)
    {
        const c = collar(M, 1);
        const [ tx, ty ] = c.throat;
        const w = Math.max(2, Math.round(3 * M.su));
        const h = Math.max(1, Math.round(2 * M.su));

        layer(bmp, c.pts, '#2E3460', { flat: true, line: false });
        layer(bmp, [
            ...poly([ [ tx + 0.5, ty + 1.5 ], [ tx - w + 0.5, ty + 0.5 - h ], [ tx - w + 0.5, ty + 2.5 + h ] ]),
            ...poly([ [ tx + 0.5, ty + 1.5 ], [ tx + w + 0.5, ty + 0.5 - h ], [ tx + w + 0.5, ty + 2.5 + h ] ])
        ], '#34407A');
        layer(bmp, [ [ tx, ty + 1 ] ], '#4A5AA8', { line: false });
    },

    scarf (bmp, M)
    {
        const bw = Math.max(2, Math.round(3 * M.su));
        const c = collar(M, bw);
        const [ nx, ny ] = c.nape;
        const L = Math.max(3, Math.round(6 * M.su));
        // 뒤로 날리는 꼬리: 목 뒤에서 등 위로 비스듬히
        const tail = [];

        for (let i = 1; i <= L; i++) { const y = ny + Math.round(i * 0.5); tail.push([ nx - i, y ], [ nx - i, y + 1 ]); }
        layer(bmp, [ ...c.pts, ...tail ], '#D0503A');
        // 체크무늬: 어두운 단계 칸을 엇갈려
        for (const [ x, y ] of [ ...c.pts, ...tail ]) if ((x + y) % 3 === 0) dot(bmp, x, y, '#D0503A', 2);
    },

    bell (bmp, M)
    {
        const c = collar(M, Math.max(1, Math.round(1.6 * M.su)));
        const [ tx, ty ] = c.throat;
        const r = Math.max(1.2, 1.8 * M.su);

        layer(bmp, c.pts, '#C83A3A');
        layer(bmp, ellipse(tx + 0.5, ty + 1 + r, r, r), '#F0C040');
        dot(bmp, tx, Math.round(ty + 1 + r * 1.4), '#8A5A10', 2);
    },

    piNecklace (bmp, M)
    {
        const c = collar(M, 1);
        const [ tx, ty ] = c.throat;

        layer(bmp, c.pts, '#E8C050', { flat: true, line: false });
        // π: 위 가로줄 + 다리 두 개 (작은 단계는 3칸 폭)
        const w = M.su > 0.75 ? 4 : 3;
        const x0 = tx - Math.floor(w / 2);
        const y0 = ty + 2;
        const pi = [ ...rect(x0, y0, w, 1), [ x0 + 1, y0 + 1 ], [ x0 + w - 1, y0 + 1 ], [ x0 + 1, y0 + 2 ], [ x0 + w - 1, y0 + 2 ] ];

        if (w === 4) pi.push([ x0 + w - 1, y0 + 3 ]); // 오른쪽 다리 끝이 살짝 길게
        layer(bmp, [ [ tx, ty + 1 ], ...pi ], '#E8C050');
    },

    clover (bmp, M)
    {
        const c = collar(M, 1);
        const [ tx, ty ] = c.throat;

        layer(bmp, c.pts, '#5A8A3A', { flat: true, line: false });
        const cy = ty + 3;
        const big = M.su > 0.75;
        const leaf = big
            ? [ ...rect(tx - 2, cy - 1, 2, 2), ...rect(tx + 1, cy - 1, 2, 2), ...rect(tx - 1, cy - 2, 2, 1), ...rect(tx - 1, cy + 1, 2, 2), [ tx, cy ] ]
            : [ [ tx, cy - 1 ], [ tx - 1, cy ], [ tx + 1, cy ], [ tx, cy + 1 ], [ tx, cy ] ];

        layer(bmp, [ [ tx, ty + 1 ], ...leaf ], '#4CAF50');
    },

    // ===== 등 =====
    backpack (bmp, M)
    {
        const { geo, su } = M;
        const w = Math.max(4, Math.round(8 * su));
        const h = Math.max(3, Math.round(6 * su));
        const cx = Math.round(geo.body.cx + geo.body.rx * 0.1);
        const bot = M.skinTop(cx) + Math.round(h * 0.4);
        const x0 = cx - Math.floor(w / 2);
        const y0 = bot - h;
        const bag = rect(x0, y0, w, h).filter(([ x, y ]) => !((x === x0 || x === x0 + w - 1) && (y === y0 || y === bot - 1)));

        // 어깨끈 (가방 앞 아래 → 몸 옆)
        layer(bmp, line(x0 + w - 1, bot - 1, x0 + w, bot + Math.max(1, Math.round(3 * su))), '#2E4A6A', { flat: true, line: false });
        layer(bmp, bag, '#5A9AD8');
        // 덮개 (위 1/3, 어두운 단계) + 단추
        for (let x = x0 + 1; x < x0 + w - 1; x++) dot(bmp, x, y0 + Math.max(1, Math.round(h * 0.35)), '#5A9AD8', 2);
        dot(bmp, cx, y0 + Math.max(1, Math.round(h * 0.35)) + 1, '#F6D04A', 1);
    },

    leafCape (bmp, M)
    {
        const { geo, su } = M;
        const c = collar(M, 1);
        const x0 = c.nape[0];
        const x1 = geo.body.cx - geo.body.rx * 0.8;
        const pts = drape(M, x0, x1, 2.4 * su + 0.6);
        const tip = Math.round(x1);
        const ty = M.skinTop(tip);

        pts.push([ tip - 1, ty ], [ tip - 2, ty + 1 ], [ tip - 1, ty + 1 ]);
        layer(bmp, pts, '#5FA84A');
        // 잎맥 (가운데 줄, 밝은 단계)
        for (let x = tip; x < x0; x++) { const t = M.skinTop(x); if (t >= 0 && x % 2) dot(bmp, x, t + 1, '#5FA84A', 0); }
        layer(bmp, [ [ x0, c.nape[1] ], [ x0 + 1, c.nape[1] ] ], '#7A5A30');
    },

    cricketBag (bmp, M)
    {
        const { geo, su } = M;
        const w = Math.max(5, Math.round(9 * su));
        const h = Math.max(2, Math.round(4 * su));
        const cx = geo.body.cx + geo.body.rx * 0.05;
        const bot = M.skinTop(Math.round(cx)) + Math.round(h * 0.5);
        const body = ellipse(cx, bot - h / 2, w / 2, h / 2 + 0.4);
        const head = ellipse(cx + w / 2 + 0.6, bot - h / 2 - 0.3, Math.max(1.2, h / 2), Math.max(1.2, h / 2));

        layer(bmp, line(Math.round(cx + w / 2), bot, Math.round(cx + w / 2) + 1, bot + Math.max(1, Math.round(3 * su))), '#5A4024', { flat: true, line: false });
        layer(bmp, body, '#8A6A3A');
        layer(bmp, head, '#7A5A32');
        // 접힌 뒷다리 (ㅅ자) + 더듬이
        const kx = Math.round(cx - w * 0.15);

        for (const [ x, y ] of line(kx - Math.round(2 * su), bot - h, kx + Math.round(2 * su), bot - h - Math.max(1, Math.round(2 * su)))) dot(bmp, x, y, '#5A4024', 2);
        const hx = Math.round(cx + w / 2 + 1);
        const hy = Math.round(bot - h);

        for (const [ x, y ] of line(hx, hy, hx + Math.round(3 * su), hy - Math.round(3 * su) - 1)) dot(bmp, x, y, '#5A4024', 2);
        dot(bmp, hx + 1, Math.round(bot - h / 2) - 1, '#2E2218', 1);
    },

    dragonWings (bmp, M)
    {
        const { geo, su } = M;
        const sx = geo.body.cx + geo.body.rx * 0.3;
        const sy = M.skinTop(Math.round(sx)) + 0.5;
        const H = 9 * su + 2;
        const Wd = 8 * su + 2;
        const wing = (ox, oy) => [
            [ sx + ox, sy + oy ], [ sx + ox - Wd * 0.35, sy + oy - H ], [ sx + ox - Wd * 0.75, sy + oy - H * 0.8 ],
            [ sx + ox - Wd, sy + oy - H * 0.45 ], [ sx + ox - Wd * 0.8, sy + oy - H * 0.3 ], [ sx + ox - Wd * 0.62, sy + oy - H * 0.1 ],
            [ sx + ox - Wd * 0.4, sy + oy - H * 0.15 ], [ sx + ox - Wd * 0.2, sy + oy + 0.5 ]
        ];

        layer(bmp, poly(wing(2, -1)), '#D88A78', { tone: 2 }); // 먼 날개 (어둠 단계)
        layer(bmp, poly(wing(0, 0)), '#F2A08A');
        // 날개 뼈 (몸 색 진홍)
        const top = [ sx - Wd * 0.35, sy - H ];

        for (const [ x, y ] of line(Math.round(sx), Math.round(sy), Math.round(top[0]), Math.round(top[1]))) dot(bmp, x, y, '#C8283A', 1);
        for (const [ x, y ] of line(Math.round(top[0]), Math.round(top[1]), Math.round(sx - Wd), Math.round(sy - H * 0.45))) dot(bmp, x, y, '#C8283A', 1);
        for (const [ x, y ] of line(Math.round(top[0]), Math.round(top[1]), Math.round(sx - Wd * 0.62), Math.round(sy - H * 0.1))) dot(bmp, x, y, '#C8283A', 2);
        dot(bmp, Math.round(top[0]), Math.round(top[1]) - 1, '#F2C04A', 0); // 금색 발톱
    },

    // 광고 보상(30회): 등을 덮는 검은 필름 띠 망토. 위아래 가장자리에 흰 네모 구멍, 아래 끝에 빨간 안감
    filmCape (bmp, M)
    {
        const { geo, su } = M;
        const c = collar(M, 1);
        const x0 = c.nape[0];
        const x1 = geo.body.cx - geo.body.rx * 0.85;
        const pts = drape(M, x0, x1, 2.6 * su + 1);
        const tip = Math.round(x1);
        const ty = M.skinTop(tip);

        pts.push([ tip - 1, ty ], [ tip - 1, ty + 1 ], [ tip - 2, ty + 2 ]);
        layer(bmp, pts, '#34343C');
        // 칸마다 맨 위·맨 아래 줄 찾기
        const col = new Map();

        for (const [ x, y ] of pts)
        {
            const v = col.get(x) || [ y, y ];

            col.set(x, [ Math.min(v[0], y), Math.max(v[1], y) ]);
        }
        for (const [ x, [ top, bot ] ] of col)
        {
            if (bot - top >= 3)
            {
                dot(bmp, x, bot, '#C8303C', 1); // 빨간 안감 (아래 끝)
                if (x % 3 === 0) { dot(bmp, x, top + 1, '#F3EFE6', 1); dot(bmp, x, bot - 1, '#F3EFE6', 1); } // 필름 구멍
            }
            else if (x % 3 === 0) dot(bmp, x, top + 1, '#F3EFE6', 1);
        }
        layer(bmp, rect(x0, c.nape[1], 2, 2), '#8A8A94');
    },

    rainbowCape (bmp, M)
    {
        const { geo, su } = M;
        const c = collar(M, 1);
        const x0 = c.nape[0];
        const x1 = geo.body.cx - geo.body.rx * 0.85;
        const pts = drape(M, x0, x1, 2.6 * su + 0.8);
        const tip = Math.round(x1);
        const ty = M.skinTop(tip);

        pts.push([ tip - 1, ty ], [ tip - 1, ty + 1 ], [ tip - 2, ty + 2 ]);
        const RB = [ '#E8434A', '#F2913A', '#F6D04A', '#5FBF5A', '#4A8AE0', '#9A5AD0' ];

        layer(bmp, pts, '#9A5AD0'); // 외곽선은 보라 계열
        for (const [ x, y ] of pts)
        {
            const col = RB[((Math.floor((x * 0.5 + y) / 1.5) % 6) + 6) % 6];
            const up = !pts.some(([ a, b ]) => a === x && b === y - 1);

            dot(bmp, x, y, col, up ? 0 : 1);
        }
        layer(bmp, rect(x0, c.nape[1], 2, 2), '#F2C04A');
    }
};

export const OUTFIT_IDS = Object.keys(ITEMS);

// 크레 한 칸(bmp, 48×48)에 입은 옷을 그린다. wear = { head, face, neck, back } (옷 id, 없으면 비움)
// frame = 크레 동작 이름(idle0·idle1·atk0·atk1·hit·blink·wag0·wag1). only = 이 부위만(전투 화면 머리 등)
export function drawOutfits (bmp, st, frame, wear, only = null)
{
    if (!wear) return bmp;
    const M = measure(st, frame === 'hit' ? 'idle0' : frame);

    for (const slot of SLOT_ORDER)
    {
        if (only && slot !== only) continue;
        const fn = ITEMS[wear[slot]];

        if (fn) fn(bmp, M);
    }

    return bmp;
}
