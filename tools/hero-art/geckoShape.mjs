// 크레 몸 모양을 도형(타원·막대)으로 정해 두고, 48×48 칸에 "어느 부위인지"를 찍는다.
// 성장 단계는 같은 도형을 크기만 바꿔 찍는다(베이비는 머리를 더 크게). 동작(숨쉬기·덮치기)은 도형 위치만 옮긴다.
// 좌표: 성체 기준 단위, 오른쪽이 +x(머리 쪽), 위가 +y. 발바닥이 y=0.

export const CELL = 48;
const GROUND = CELL - 2; // 발바닥이 닿는 줄 (맨 아랫줄은 외곽선 자리)

// 성장 단계: s = 몸 크기, hs = 머리 크기(몸 대비), tail = 꼬리 길이 비율, bl = 몸통 길이 비율
export const STAGES = [
    { name: '베이비', s: 0.52, hs: 1.5, tail: 0.8, bl: 0.84 },
    { name: '아성체', s: 0.66, hs: 1.28, tail: 0.88, bl: 0.9 },
    { name: '준성체', s: 0.8, hs: 1.12, tail: 0.95, bl: 0.96 },
    { name: '성체',   s: 0.94, hs: 1.0, tail: 1.0, bl: 1.0 }
];

// 동작 5칸: 대기 2(숨쉬기) · 공격 2(웅크림 → 앞으로 덮치기) · 맞음 1(대기 1과 같은 모양, 하얗게 칠함)
export const FRAMES = [ 'idle0', 'idle1', 'atk0', 'atk1', 'hit' ];
const POSES = {
    idle0: {},
    idle1: { breath: 1, hy: 0.6 },
    atk0: { bx: -1.2, by: -1.1, hx: -1.6, hy: -1.6, tailDrop: 0.6 },
    atk1: { bx: 2.2, by: 0.9, hx: 4.4, hy: 1.6, fl: [ 3.4, 2.6 ], bl2: [ -1.4, 0 ], mouth: 1 },
    // 둥지 쓰다듬기 반응(기획서 10.22): 눈 감기(대기0 모양, 눈만 paint.mjs가 감은 눈으로) · 꼬리 살랑(꼬리 끝을 올렸다 내림)
    // 시트(FRAMES)에는 넣지 않아서 npm run art:hero 결과는 그대로다
    blink: {},
    wag0: { tailDrop: -1.6 },
    wag1: { tailDrop: 1.0 }
};

// 부위 번호
export const PART = { EMPTY: 0, TAIL: 1, FARLEG: 2, BODY: 3, LEG: 4, TOE: 5, FARTOE: 6, HEAD: 7, EYE: 8, CREST: 9, LASH: 10, MOUTH: 11 };

const TAIL_PATH = [ [ -12.5, 9.0, 2.3 ], [ -16.6, 8.4, 2.0 ], [ -19.7, 9.6, 1.65 ], [ -21.1, 12.4, 1.35 ], [ -20.1, 15.2, 1.05 ], [ -17.9, 16.0, 0.85 ] ];
// 다리: 어깨 → 팔꿈치 → 손목 (반지름), 발가락 끝 3개(손목 기준)
const LEGS = {
    farFront: { pts: [ [ 4.0, 8.0, 1.2 ], [ 6.2, 4.8, 0.95 ], [ 5.6, 1.4, 0.85 ] ], toes: [ [ -2.1, -0.6 ], [ 0.2, -0.85 ], [ 2.4, -0.5 ] ] },
    farBack: { pts: [ [ -5.0, 7.8, 1.3 ], [ -3.6, 4.6, 1.0 ], [ -6.2, 1.4, 0.85 ] ], toes: [ [ -2.2, -0.5 ], [ 0.0, -0.85 ], [ 2.2, -0.6 ] ] },
    front: { pts: [ [ 7.2, 8.2, 1.35 ], [ 10.0, 5.0, 1.1 ], [ 10.8, 1.4, 0.95 ] ], toes: [ [ -2.2, -0.6 ], [ 0.3, -0.85 ], [ 2.6, -0.3 ] ] },
    back: { pts: [ [ -9.6, 8.0, 1.5 ], [ -8.0, 4.6, 1.15 ], [ -11.2, 1.4, 0.95 ] ], toes: [ [ -2.4, -0.5 ], [ 0.0, -0.85 ], [ 2.3, -0.6 ] ] }
};
const NECK = [ 6, 10.6 ]; // 머리 크기를 바꿀 때 기준점

const inEllipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

function distSeg (px, py, ax, ay, bx, by)
{
    const vx = bx - ax;
    const vy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy || 1)));

    return { d: Math.hypot(px - (ax + vx * t), py - (ay + vy * t)), t };
}

// 굵기가 변하는 막대(점 목록) 안인지. 점은 [x, y, r] (칸 단위)
function inPath (x, y, pts)
{
    for (let i = 0; i < pts.length - 1; i++)
    {
        const [ ax, ay, ar ] = pts[i];
        const [ bx, by, br ] = pts[i + 1];
        const { d, t } = distSeg(x, y, ax, ay, bx, by);

        if (d <= ar + (br - ar) * t) return true;
    }

    return false;
}

// 점 목록을 길이 비율 f만큼만 남기기 (짧은 꼬리)
function cutPath (pts, f)
{
    const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
    let left = seg.reduce((a, b) => a + b, 0) * f;
    const out = [ pts[0] ];

    for (let i = 0; i < seg.length; i++)
    {
        if (left >= seg[i]) { out.push(pts[i + 1]); left -= seg[i]; continue; }
        const t = left / seg[i];

        out.push(pts[i].map((v, k) => v + (pts[i + 1][k] - v) * t));
        break;
    }

    return out;
}

const CENTER = {};

function centerX (st)
{
    if (CENTER[st] !== undefined) return CENTER[st];
    let x0 = CELL;
    let x1 = 0;

    for (const f of [ 'idle0', 'atk1' ])
    {
        const { at } = rasterize(st, f, { ox: CELL / 2 });

        for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) if (at(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    }

    return (CENTER[st] = CELL / 2 + Math.round((CELL - 1 - x1 - x0) / 2));
}

// 한 칸(48×48) 찍기. 결과: part(부위), lx/ly(무늬용 몸 기준 칸 좌표), head·body 기준점
export function rasterize (stageIndex, frame, opt = {})
{
    const ST = STAGES[stageIndex];
    const P = POSES[frame === 'hit' ? 'idle0' : frame];
    const s = ST.s;
    const hs = ST.hs;
    const bx = P.bx || 0;
    const by = P.by || 0;
    const hx = P.hx || 0;
    const hy = P.hy || 0;
    const br = P.breath || 0;
    // 가운데 맞춤: 대기 + 덮치기 그림을 합친 폭이 칸 가운데에 오게(덮칠 때도 칸 밖으로 안 나감)
    const OX = opt.ox ?? centerX(stageIndex);

    // 성체 단위 → 칸 좌표
    const X = (dx) => OX + dx * s;
    const Y = (dy) => GROUND + 0.5 - dy * s;
    // 머리 부위: 목 기준으로 hs배
    const HX = (dx) => X(NECK[0] + (dx - NECK[0]) * hs + hx);
    const HY = (dy) => Y(NECK[1] + (dy - NECK[1]) * hs + hy);
    const minR = (r, m = 0.72) => Math.max(r * s, m);

    const body = { cx: X(-3 * ST.bl + bx), cy: Y(9.4 + by + br * 0.3), rx: 11.6 * ST.bl * s, ry: (4.9 + br * 0.55) * s };
    const neck = { cx: X(4.6 + bx * 0.6 + hx * 0.4), cy: Y(10.8 + by * 0.6 + hy * 0.4 + br * 0.3), rx: 4.6 * s * Math.sqrt(hs), ry: 4.4 * s * Math.sqrt(hs) };
    const head = [
        { cx: HX(11), cy: HY(13.5), rx: 6.4 * s * hs, ry: 5.5 * s * hs },
        { cx: HX(15.4), cy: HY(12.4), rx: 3.8 * s * hs, ry: 3.5 * s * hs },
        { cx: HX(12.6), cy: HY(10.5), rx: 5.2 * s * hs, ry: 2.6 * s * hs }
    ];
    const eye = { cx: HX(12.4), cy: HY(14.2), rx: Math.max(2.6 * s * hs, 1.6), ry: Math.max(2.45 * s * hs, 1.5) };

    const tailPts = opt.noTail ? null : cutPath(TAIL_PATH, ST.tail).map(([ dx, dy, r ], i) =>
    {
        const root = dx > -13;
        const lift = (P.tailDrop || 0) * (i / 5);

        return [ X(dx * (root ? ST.bl : 1) + (root ? bx : bx * 0.5)), Y(dy + (root ? by : by * 0.5) - lift), minR(r, i > 3 ? 0.55 : 0.7) ];
    });

    // 다리: 어깨는 몸과 함께 움직이고, 발은 바닥에 붙어 있다(덮치기 때 앞다리만 들어 뻗음)
    const leg = (L, near, front) =>
    {
        const off = front ? (near ? P.fl : null) : (near ? P.bl2 : null);
        const shiftX = bx * (front ? 0.9 : 0.6);
        const shiftY = by;
        const pts = L.pts.map(([ dx, dy, r ], i) =>
        {
            const k = i === 0 ? 1 : i === 1 ? 0.55 : 0;
            const fx = off && i > 0 ? off[0] * (i === 2 ? 1 : 0.6) : 0;
            const fy = off && i > 0 ? off[1] * (i === 2 ? 1 : 0.6) : 0;

            return [ X(dx * ST.bl + shiftX * k + fx), Y(dy + shiftY * k + fy), minR(r, near ? 0.8 : 0.7) ];
        });
        const [ wx, wy ] = [ pts[2][0], pts[2][1] ];
        const toeR = Math.max(0.95 * s, 0.62);
        // 발가락 끝은 넓적한 원(빨판). 어린 단계는 발가락 사이를 조금 좁힌다
        const toes = L.toes.map(([ tx, ty ]) => [ wx + tx * Math.max(s, 0.68), wy - ty * Math.max(s, 0.68), toeR ]);

        return { pts, toes };
    };

    const legs = {
        farFront: leg(LEGS.farFront, false, true), farBack: leg(LEGS.farBack, false, false),
        front: leg(LEGS.front, true, true), back: leg(LEGS.back, true, false)
    };

    const part = new Uint8Array(CELL * CELL);
    const at = (x, y) => (x < 0 || y < 0 || x >= CELL || y >= CELL ? 0 : part[y * CELL + x]);
    const put = (x, y, p) => { if (x >= 0 && y >= 0 && x < CELL && y < CELL) part[y * CELL + x] = p; };

    for (let y = 0; y < CELL; y++)
    {
        for (let x = 0; x < CELL; x++)
        {
            const px = x + 0.5;
            const py = y + 0.5;
            const inToes = (L) => L.toes.some(([ tx, ty, r ]) => Math.hypot(px - tx, py - ty) <= r);
            let p = 0;

            if (inPath(px, py, legs.farFront.pts) || inPath(px, py, legs.farBack.pts)) p = PART.FARLEG;
            if (inToes(legs.farFront) || inToes(legs.farBack)) p = PART.FARTOE;
            if (tailPts && inPath(px, py, tailPts)) p = PART.TAIL;
            // 가까운 다리는 몸통 아래에서 나온다(어깨는 몸에 가려짐)
            if (inPath(px, py, legs.front.pts) || inPath(px, py, legs.back.pts)) p = PART.LEG;
            if (inToes(legs.front) || inToes(legs.back)) p = PART.TOE;
            if (inEllipse(px, py, body.cx, body.cy, body.rx, body.ry) || inEllipse(px, py, neck.cx, neck.cy, neck.rx, neck.ry)) p = PART.BODY;
            if (head.some((e) => inEllipse(px, py, e.cx, e.cy, e.rx, e.ry))) p = PART.HEAD;
            if (inEllipse(px, py, eye.cx, eye.cy, eye.rx, eye.ry)) p = PART.EYE;
            put(x, y, p);
        }
    }

    // 눈 위치(칸)
    const ex = Math.floor(eye.cx);
    const ey = Math.floor(eye.cy);
    const top = (x) => { for (let y = 0; y < CELL; y++) if (at(x, y)) return y; return -1; };

    // 입: 코끝에서 눈 아래까지 한 줄(웃는 입선). 덮치기 때는 벌린 입
    const my = Math.round(HY(11.2));

    for (let x = ex - 1; x < CELL; x++)
    {
        if (at(x, my) !== PART.HEAD || at(x + 1, my) !== PART.HEAD) continue;
        put(x, my, PART.MOUTH);
        if (P.mouth && x > ex + 1) put(x, my + 1, PART.MOUTH);
    }

    // 속눈썹 돌기: 눈 위 머리 윤곽에서 위·뒤로 솟은 짧은 가시 3~4개
    const nLash = stageIndex >= 2 ? 4 : 3;
    const lashCols = [];
    const step = stageIndex === 0 ? 2 : 2;
    const x0 = ex - Math.floor((nLash - 1) * step / 2);

    for (let i = 0; i < nLash; i++)
    {
        const cx = x0 + i * step;
        const t = top(cx);
        const tall = stageIndex === 0 ? 1 : (i === 0 || i === nLash - 1 ? 1 : 2);

        if (t < 0) continue;
        lashCols.push(cx);
        put(cx, t - 1, PART.LASH);
        if (tall > 1) put(cx - 1, t - 2, PART.LASH);
    }

    // 크레스트: 속눈썹 뒤부터 등 끝(꼬리 시작)까지 윤곽 위에 2칸마다 1칸짜리 돌기
    const crestEnd = Math.round(X(-11 * ST.bl + bx));

    for (let x = Math.min(...lashCols) - 2; x >= crestEnd; x -= 2)
    {
        const t = top(x);

        if (t < 1) continue;
        const below = at(x, t);

        if (below !== PART.BODY && below !== PART.HEAD) continue;
        put(x, t - 1, PART.CREST);
    }

    // 무늬 기준점: 몸 부위는 몸통 위치, 머리는 머리 위치를 따라 움직인다
    const anchors = {
        body: [ Math.round(X(bx)), Math.round(Y(by)) ],
        head: [ Math.round(X(hx)), Math.round(Y(hy)) ]
    };

    // 옷 자리(기획서 10.22, tools/hero-art/outfitPaint.mjs): 몸통·목·머리 타원을 그대로 넘긴다
    const geo = { body, neck, head, hs };

    return { part, at, eye: { x: ex, y: ey, cx: eye.cx, cy: eye.cy, rx: eye.rx, ry: eye.ry }, anchors, s, X, Y, geo };
}
