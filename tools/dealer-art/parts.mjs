// 딜러 그림에 같이 쓰는 몸 부위(다리·꼬리·눈)와 동작(프레임) 정보.
import { LIGHT, BASE, DARK, OUT } from './painter.mjs';

export { LIGHT, BASE, DARK, OUT };

export const GY = 39; // 발바닥 줄(칸 안 y)

// 동작 5칸: 대기0·대기1(숨쉬기)·공격0(웅크림)·공격1(덮치기)·맞음(대기0을 하얗게)
// dx·dy 몸 이동, hx·hy 머리 추가 이동, br 숨쉬기(몸이 위로 1칸 부풂), reach 앞발 뻗기, open 입 벌림
export const FRAMES = [
    { name: 'idle0', dx: 0, dy: 0, hx: 0, hy: 0, br: 0, reach: 0, open: 0 },
    { name: 'idle1', dx: 0, dy: 0, hx: 0, hy: -1, br: 1, reach: 0, open: 0 },
    { name: 'atk0', dx: -1, dy: 1, hx: -1, hy: 1, br: 0, reach: 0, open: 0, crouch: 1 },
    { name: 'atk1', dx: 2, dy: -1, hx: 2, hy: 0, br: 0, reach: 2, open: 1 },
    { name: 'hit', dx: 0, dy: 0, hx: 0, hy: 0, br: 0, reach: 0, open: 0, hit: 1 }
];

// 같은 자리면 늘 같은 값이 나오는 0~1 난수 (morphLooks와 같은 방식)
export const hash = (x, y, s = 0) =>
{
    let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;

    h = Math.imul(h ^ (h >>> 13), 1274126177);

    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function noise (x, y, s = 0)
{
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sm = (t) => t * t * (3 - 2 * t);
    const a = hash(x0, y0, s);
    const b = hash(x0 + 1, y0, s);
    const c = hash(x0, y0 + 1, s);
    const d = hash(x0 + 1, y0 + 1, s);

    return a + (b - a) * sm(fx) + (c - a) * sm(fy) + (a - b - c + d) * sm(fx) * sm(fy);
}

// 꼬리: 몸 쪽 첫 점은 몸과 같이 움직이고, 끝으로 갈수록 덜 움직인다
export const follow = (pts, dx, dy) => pts.map(([ x, y, r ], i) =>
{
    const a = 1 - i / Math.max(1, pts.length - 1);

    return [ x + dx * a, y + dy * a, r ];
});

// 다리 하나: 엉덩이(hx, hy) → 무릎/팔꿈치(kx, ky) → 발목(fx, GY-1) + 발가락(앞으로 toes칸)
// o.far = 먼 다리(통째로 어둠), r = 굵기(반지름)
export function leg (P, key, hip, knee, foot, r, o = {})
{
    const g = o.far ? 'far' : 'leg';
    const pts = [ [ hip[0], hip[1], r * 1.15 ], [ knee[0], knee[1], r ], [ foot[0], foot[1], r * 0.85 ] ];

    P.stroke(pts, key, { g });
    const toes = o.toes ?? 2;
    const fy = Math.round(foot[1]);

    for (let i = 0; i <= toes; i++) P.set(Math.round(foot[0]) + i, Math.max(fy, GY), key, { g });
    if (o.claw) P.set(Math.round(foot[0]) + toes + 1, GY, o.claw, { g, t: DARK });
}

// 네 발 도마뱀 기본 다리: 앞다리(fx)·뒷다리(bx). which = 'far'(먼 다리 둘) / 'near'(가까운 다리 둘). top = 다리가 붙는 y, F = 동작
export function fourLegs (P, key, which, { fx, bx, top, r = 1.1, spread = 2, toes = 2, F, kneeOut = 1.5, claw })
{
    const reach = F.reach || 0;
    const sx = F.dx;
    const sy = F.dy;

    if (which === 'far')
    {
        leg(P, key, [ fx + sx + spread, top + sy ], [ fx + sx + spread - kneeOut, top + sy + 2 ], [ fx + spread + reach, GY - 1 ], r * 0.9, { far: true, toes, claw });
        leg(P, key, [ bx + sx + spread, top + sy ], [ bx + sx + spread + kneeOut, top + sy + 2 ], [ bx + spread - 1, GY - 1 ], r * 0.9, { far: true, toes, claw });

        return;
    }

    leg(P, key, [ bx + sx, top + sy ], [ bx + sx + kneeOut, top + sy + 2 ], [ bx - 1, GY - 1 ], r, { toes, claw });
    // 덮칠 때 앞발은 들어서 앞으로 뻗는다
    if (reach) leg(P, key, [ fx + sx, top + sy ], [ fx + sx + 2, top + sy + 1 ], [ fx + sx + 2 + reach, GY - 3 ], r, { toes, claw });
    else leg(P, key, [ fx + sx, top + sy ], [ fx + sx - kneeOut, top + sy + 2 ], [ fx, GY - 1 ], r, { toes, claw });
}

// 눈 찍기. kind: 'round3'(3×3) 'round4'(4×4) 'big5'(5×5 큰 검은 눈) 'sleepy'(졸린 눈, 눈꺼풀) 'turret'(카멜레온 원뿔 눈) 'dot2'(뱀)
// 색 이름: eye(눈동자 바탕), lid(눈꺼풀 = 머리 색), 'white'(반짝임)
const E = { w: [ 'white', BASE ], l: [ 'eye', LIGHT ], e: [ 'eye', BASE ], d: [ 'eye', DARK ], p: [ 'eye', OUT ] };

export const EYES = {
    round3: [ 'wep', 'epd', 'dpd' ],
    round4: [ '.ed.', 'wepd', 'eepd', '.dd.' ],
    slit4: [ 'wled', 'lepd', 'eepd', 'ddpd' ],
    big5: [ '.ppp.', 'pwwpp', 'pwppp', 'ppppp', '.ppp.' ],
    sleepy: [ 'kkkk', 'lepd' ],
    dot2: [ 'wp', 'pd' ]
};

export function eye (P, x, y, kind, lidKey = 'h')
{
    P.stamp(Math.round(x), Math.round(y), EYES[kind], { ...E, k: [ lidKey, OUT ] }, { g: 'eye' });
}
