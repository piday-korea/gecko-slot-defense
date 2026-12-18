// 하늘의 용(기획서 10.19) 그림 만들기: `npm run art:dragon`
// - public/sprites/dragon/dragon.png : 칸 64×44, 가로 3칸 = 대기0(날개 위)·대기1(날개 아래)·브레스(입 벌림)
// - docs/art/dragon-preview.png : 미리보기 (4배 + 게임 크기로 전장 하늘에 띄운 모습)
// 외부 그림·AI 그림 없이 딜러와 같은 붓(tools/dealer-art/painter.mjs)으로 픽셀을 찍는다. 규칙은 docs/ART_STYLE.md.
// 크레스티드 게코 분위기: 눈 위 속눈썹 돌기 4개(가운데가 길고 뒤로 기움) + 머리에서 꼬리 시작까지 2칸마다 크레스트 돌기
// + 크고 둥근 눈(세로 동공, 왼쪽 위 반짝임) + 웃는 입선 + 넓적한 발가락 끝 빨판 + 위로 말린 꼬리. 오른쪽(곤충 쪽)을 본다.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Painter, LIGHT, BASE, DARK, OUT } from '../dealer-art/painter.mjs';
import { Bitmap } from '../hero-art/png.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const W = 64;
const H = 44;
const OUT_DIR = resolve(ROOT, 'public/sprites/dragon');

mkdirSync(OUT_DIR, { recursive: true });

// 색: 몸 = 진홍, 배 = 크림, 돌기(속눈썹·크레스트) = 금색, 날개 막 = 살구빛 분홍, 눈 = 금빛 노랑
const PAL = {
    white: '#FFFFFF', b: '#C8413A', c: '#F2DDB0', r: '#F2C14E', w: '#F6B08A', eye: '#F5D04A', mi: '#7A2A36'
};

// 동작: wing = 날개 모양(0 위, 1 아래), dy = 몸 높이(날개를 내리면 1칸 떠오름), open = 입 벌림, hx = 머리 앞으로
const FRAMES = [
    { name: 'idle0', wing: 0, dy: 0, open: 0, hx: 0 },
    { name: 'idle1', wing: 1, dy: -1, open: 0, hx: 0 },
    { name: 'breath', wing: 0, dy: 0, open: 1, hx: 1 }
];

// 날개: 어깨(sx, sy)에서 펼친 막(다각형) + 날개 뼈(몸 색 어둠 단계 선). far = 먼 날개(통째로 어둠, 몸 뒤)
function wing (P, F, sx, sy, far)
{
    const g = far ? 'far' : 'wing';
    const o = far ? -3 : 0; // 먼 날개는 조금 뒤로
    const pts = F.wing === 0
        ? [ [ sx + o, sy ], [ sx - 9 + o, sy - 10 ], [ sx - 14 + o, sy - 15 ], [ sx - 6 + o, sy - 13 ], [ sx - 2 + o, sy - 17 ], [ sx + 2 + o, sy - 12 ], [ sx + 7 + o, sy - 14 ], [ sx + 6 + o, sy - 5 ], [ sx + 6 + o, sy ] ]
        : [ [ sx + o, sy ], [ sx - 12 + o, sy - 5 ], [ sx - 18 + o, sy - 7 ], [ sx - 10 + o, sy - 9 ], [ sx - 5 + o, sy - 12 ], [ sx - 1 + o, sy - 9 ], [ sx + 4 + o, sy - 11 ], [ sx + 6 + o, sy - 4 ], [ sx + 6 + o, sy ] ];

    P.poly(pts, 'w', { g });

    // 날개 뼈: 어깨 → 각 끝
    const tips = F.wing === 0 ? [ [ -14, -15 ], [ -2, -17 ], [ 7, -14 ] ] : [ [ -18, -7 ], [ -5, -12 ], [ 4, -11 ] ];
    const elbow = F.wing === 0 ? [ sx - 3 + o, sy - 7 ] : [ sx - 4 + o, sy - 4 ];

    P.stroke([ [ sx + 3 + o, sy, 1 ], [ elbow[0], elbow[1], 0.8 ] ], 'b', { g, t: far ? DARK : BASE });
    for (const [ dx, dy ] of tips) P.stroke([ [ elbow[0], elbow[1], 0.6 ], [ sx + dx + o, sy + dy, 0.5 ] ], 'b', { g, t: DARK });
}

// 다리 하나 (나는 중이라 아래로 늘어뜨림) + 발가락 끝 둥근 빨판 3개
function leg (P, hip, foot, far)
{
    const g = far ? 'far' : 'leg';

    P.stroke([ [ hip[0], hip[1], 1.6 ], [ (hip[0] + foot[0]) / 2 + 1, (hip[1] + foot[1]) / 2, 1.2 ], [ foot[0], foot[1], 1 ] ], 'b', { g });
    for (const dx of [ -1, 1, 3 ]) P.set(foot[0] + dx, foot[1] + 2, 'c', { g, t: far ? DARK : LIGHT });
}

function draw (F)
{
    const P = new Painter(W, H);
    const y = F.dy;
    const hx = 49 + F.hx;
    const hy = 15 + y + (F.open ? 1 : 0);

    // 먼 날개·먼 다리 (몸 뒤)
    wing(P, F, 31, 20 + y, true);
    leg(P, [ 26, 29 + y ], [ 25, 33 + y ], true);
    leg(P, [ 38, 28 + y ], [ 40, 31 + y ], true);

    // 꼬리: 몸 뒤에서 아래로 내려갔다가 위로 동그랗게 말림 (크레스티드 게코 꼬리처럼 끝이 가늘게)
    P.stroke([ [ 22, 26 + y, 4 ], [ 15, 30 + y, 3.2 ], [ 9, 30 + y, 2.4 ], [ 5, 26 + y, 1.8 ], [ 5, 21 + y, 1.3 ], [ 8, 18 + y, 1 ] ], 'b', { g: 'tail' });

    // 몸통 + 목 + 머리 (넓적한 세모꼴 머리, 주둥이 둥글게)
    P.ellipse(30, 25 + y, 11, 6.5, 'b', { g: 'body' });
    P.stroke([ [ 37, 23 + y, 4.6 ], [ 42, 19 + y, 3.8 ], [ hx - 4, hy + 1, 3.6 ] ], 'b', { g: 'body' });
    P.ellipse(hx, hy, 6, 4.6, 'b', { g: 'head' });
    P.ellipse(hx + 5, hy + 1, 4, 3.4, 'b', { g: 'head' });

    // 배: 몸 아래쪽 크림 (목 아래까지)
    P.recolor((x, yy, k, g) => (k === 'b' && (g === 'body') && yy >= 27 + y && x > 21 ? 'c' : null));
    P.recolor((x, yy, k, g) => (k === 'b' && g === 'body' && x >= 38 && yy >= 22 + y + Math.round((x - 38) * -0.6) + 3 ? 'c' : null));

    // 가까운 날개·다리 (몸 앞)
    wing(P, F, 33, 20 + y, false);
    leg(P, [ 25, 29 + y ], [ 23, 34 + y ], false);
    leg(P, [ 37, 29 + y ], [ 39, 32 + y ], false);

    // 크레스트: 머리 뒤(눈 뒤)에서 목·등을 지나 꼬리 시작까지, 2칸마다 1칸 돌기
    for (let x = 20; x <= hx - 3; x += 2)
    {
        let top = -1;

        for (let yy = 0; yy < H; yy++) if (P.has(x, yy) && [ 'body', 'head' ].includes(P.grp(x, yy))) { top = yy; break; }
        if (top > 0) P.set(x, top - 1, 'r', { g: 'crest', t: x % 4 ? BASE : LIGHT });
    }

    // 속눈썹 돌기 4개 (눈 위, 가운데 것이 길고 뒤로 기움)
    const ex = hx + 1;
    const ey = hy - 2;

    P.set(ex - 2, ey - 1, 'r', { g: 'crest', t: LIGHT });
    P.set(ex - 1, ey - 2, 'r', { g: 'crest', t: LIGHT }); P.set(ex - 2, ey - 3, 'r', { g: 'crest', t: LIGHT });
    P.set(ex + 1, ey - 2, 'r', { g: 'crest', t: BASE }); P.set(ex, ey - 3, 'r', { g: 'crest', t: BASE }); P.set(ex - 1, ey - 4, 'r', { g: 'crest', t: LIGHT });
    P.set(ex + 2, ey - 1, 'r', { g: 'crest', t: BASE }); P.set(ex + 2, ey - 2, 'r', { g: 'crest', t: DARK });

    // 크고 둥근 눈: 가장자리 어둠, 세로 동공, 왼쪽 위 흰 반짝임
    P.stamp(ex - 2, ey - 1, [ '.ooo.', 'owlpo', 'olepd', 'oeepd', '.odd.' ], { w: [ 'white', BASE ], l: [ 'eye', LIGHT ], e: [ 'eye', BASE ], d: [ 'eye', DARK ], o: [ 'b', OUT ], p: [ 'mi', OUT ] }, { g: 'eye' });

    // 입: 코끝에서 눈 아래로 웃는 입선. 브레스 때는 아래턱을 벌림(입 안 색)
    const tip = Math.round(hx + 8);
    const my = hy + 2;

    if (F.open)
    {
        for (let x = ex; x <= tip + 1; x++)
        {
            P.set(x, my, 'mi', { t: BASE, g: 'head' });
            if (x > ex + 1) P.set(x, my + 1, 'mi', { t: DARK, g: 'head' });
            if (x > ex + 3) P.set(x, my + 2, 'b', { g: 'jaw' }); // 아래턱이 내려감
        }

        P.clear(tip + 1, my); P.clear(tip, my);
        P.clear(tip + 1, my + 1);
        P.set(tip - 1, my + 1, 'white', { t: BASE, g: 'head' }); // 송곳니
        P.set(tip - 3, my + 1, 'white', { t: BASE, g: 'head' });
    }
    else
    {
        for (let x = ex + 1; x < tip; x++) P.set(x, my - (x === tip - 1 ? 1 : 0), 'b', { t: OUT, g: 'head' });
        P.set(ex, my - 1, 'b', { t: OUT, g: 'head' }); // 입꼬리가 올라감
    }

    P.set(tip - 1, hy - 1, 'b', { t: OUT, g: 'head' }); // 콧구멍

    return P.render({ pal: PAL, sep: [ 'wing', 'body', 'leg' ] });
}

const cells = FRAMES.map(draw);
const sheet = new Bitmap(W * cells.length, H);

cells.forEach((c, i) => sheet.blit(c, i * W, 0));
writeFileSync(resolve(OUT_DIR, 'dragon.png'), sheet.toPNG());

// ---- 미리보기: 위 = 3칸 4배, 아래 = 게임 크기(전장 1배)를 3배로 키운 하늘 ----
const SC = 4;
const FS = 3;
const skyW = 140;
const skyH = 60;
const PW = Math.max(cells.length * (W * SC + 12) + 12, skyW * FS + 24);
const PH = H * SC + 24 + skyH * FS + 24;
const prev = new Bitmap(PW, PH);

prev.fill(0, 0, PW, PH, [ 0x2b, 0x21, 0x19 ]);
cells.forEach((c, i) =>
{
    prev.fill(12 + i * (W * SC + 12), 12, W * SC, H * SC, [ 0x3a, 0x2e, 0x24 ]);
    prev.blit(c, 12 + i * (W * SC + 12), 12, SC);
});

const sky = new Bitmap(skyW, skyH);

sky.fill(0, 0, skyW, skyH, [ 0x3d, 0x5a, 0x2c ]);
sky.fill(0, 50, skyW, 10, [ 0x5a, 0x40, 0x28 ]);
sky.blit(cells[0], 4, 4);
sky.blit(cells[2], 70, 4);
prev.blit(sky, 12, H * SC + 36, FS);
writeFileSync(resolve(ROOT, 'docs/art/dragon-preview.png'), prev.toPNG());

console.log('하늘의 용 3칸 → public/sprites/dragon/dragon.png, 미리보기 → docs/art/dragon-preview.png');
