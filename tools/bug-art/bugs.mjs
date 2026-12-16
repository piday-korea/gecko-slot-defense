// 벌레(적) 15종의 모양·색. 머리가 왼쪽(둥지 쪽)을 본다(벌레는 오른쪽 입구에서 왼쪽 둥지로 기어 옴).
// 각 벌레: cell [가로, 세로] 칸 크기, pal(색 이름 → 색), draw(P, F) = 동작 F일 때 붓 P로 그리기.
// F: s = 다리 위치(-1·0·1, 걷기 3칸), bob = 몸이 1칸 들림, sp = 특수 동작 칸(점프·돌진·소환·거미줄), hit = 하얗게 번쩍
// 크기(실제 그림, 외곽선 포함): 잡몹 약 18~22 × 8~12 (딜러 26~35보다 작게), 특수 벌레 약 22~27,
// 보스 약 44~58 × 22~34 (잡몹의 2~3배). 바닥 줄은 칸 아래에서 3칸 위(G).
import { BASE, LIGHT, DARK, OUT, hash } from './kit.mjs';

const SMALL = [ 32, 24 ];
const BIG = [ 64, 40 ];
export const groundOf = (cell) => cell[1] - 3;

const G = groundOf(SMALL); // 21
const GB = groundOf(BIG); // 37

// 다리 한 줄(1픽셀 선). far = 먼 다리(몸 뒤, 외곽선 색)
const legL = (P, pts, key, far) => P.line(pts, key, far ? OUT : DARK, { under: far });
// 굵은 다리(보스용, 외곽선 있음)
const legS = (P, pts, key, far) => P.stroke(pts, key, { g: far ? 'far' : 'leg' });

// 반짝임 + 모양
function sparkle (P, x, y, c = [ 255, 255, 255 ], c2 = [ 255, 240, 170 ])
{
    P.dot(x, y, c);
    for (const [ dx, dy ] of [ [ 1, 0 ], [ -1, 0 ], [ 0, 1 ], [ 0, -1 ] ]) P.dot(x + dx, y + dy, c2);
}

// ---- 귀뚜라미 모양(황금 귀뚜라미와 같이 씀): 긴 더듬이 2개, 굵은 뒷다리, 등에 접힌 날개 ----
function cricket (P, F)
{
    const y = -F.bob;
    const s = F.s;

    // 먼 다리(몸 뒤)
    legL(P, [ [ 9, 18 + y ], [ 8, 20 ], [ 7 - s, G ] ], 'l', true);
    legL(P, [ [ 13, 19 + y ], [ 14, 20 ], [ 15 + s, G ] ], 'l', true);
    legL(P, [ [ 20, 14 + y ], [ 22, 18 ], [ 23 + s, G ] ], 'l', true);
    P.ellipse(16, 16.6 + y, 6, 3.0, 'b'); // 배
    P.ellipse(9.8, 15.8 + y, 2.3, 2.6, 'b'); // 앞가슴
    P.ellipse(6.3, 16 + y, 2.5, 2.5, 'h'); // 머리
    P.ellipse(16.4, 14.6 + y, 5.8, 1.6, 'w'); // 등에 접힌 날개
    P.line([ [ 12, 14 + y ], [ 21, 14 + y ] ], 'w', LIGHT); // 날개맥
    // 굵은 뒷다리 허벅지
    P.stroke([ [ 13, 18 + y, 1.4 ], [ 17, 15.4 + y, 1.3 ], [ 20.6, 13.4 + y, 0.9 ] ], 'f', { g: 'leg' });
    legL(P, [ [ 21, 13 + y ], [ 22, 17 ], [ 23 - s, 20 ], [ 24 - s, G ] ], 'l');
    // 가까운 다리
    legL(P, [ [ 8, 18 + y ], [ 6, 19 ], [ 5 + s, G ] ], 'l');
    legL(P, [ [ 12, 19 + y ], [ 12, 20 ], [ 11 - s, G ] ], 'l');
    P.line([ [ 22, 16 + y ], [ 24, 15 + y ] ], 'l', DARK); // 꼬리털
    // 긴 더듬이 2개: 하나는 등 위로 길게 휘어 뒤로, 하나는 앞으로
    P.line([ [ 5, 14 + y ], [ 5, 11 + y ], [ 7, 9 + y ], [ 12, 8 + y ], [ 18, 8 + y ], [ 23, 9 + y ], [ 25, 11 + y ] ], 'l', DARK);
    P.line([ [ 4, 14 + y ], [ 3, 12 + y ], [ 2, 11 + y ] ], 'l', DARK);
    P.set(5, 15 + y, 'h', { t: OUT }); // 눈
}

// ---- 몸이 마디로 된 애벌레(밀웜·누에): 마디가 물결처럼 들썩이며 기어감 ----
function wavy (i, F, amp = 0.7) { return Math.round(Math.sin(i * 0.9 - (F.s + 1) * 2.1) * amp); }

export const BUGS = {
    // 귀뚜라미: 갈색·흑갈
    cri: {
        cell: SMALL, pal: { b: '#7A5232', h: '#5A3A22', w: '#4A3324', f: '#8A6440', l: '#5A3A22' }, olAs: { w: 'b', f: 'b' },
        draw: cricket
    },

    // 황금 귀뚜라미: 같은 모양, 금색 + 반짝임
    gold: {
        cell: SMALL, pal: { b: '#E8B830', h: '#C8922A', w: '#C89A26', f: '#F0C850', l: '#9A6E1C' }, olAs: { w: 'b', f: 'b' },
        draw (P, F)
        {
            cricket(P, F);
            const y = -F.bob;
            const k = F.s + 1;

            sparkle(P, [ 14, 19, 11 ][k], [ 13, 12, 14 ][k] + y);
            P.dot([ 20, 12, 17 ][k], [ 17, 18, 15 ][k] + y, [ 255, 255, 255 ]);
        }
    },

    // 밀웜: 노란 갈색 마디 몸, 길쭉, 아주 작은 다리
    mw: {
        cell: SMALL, pal: { b: '#C8963C', h: '#8A5A24', l: '#7A4E1E', sg: '#A87830' }, olAs: { sg: 'b' },
        draw (P, F)
        {
            const pts = [];

            for (let i = 0; i <= 8; i++) pts.push([ 6 + i * 1.9, 18.4 + wavy(i, F, 0.6), i > 6 ? 2.0 - (i - 6) * 0.4 : 2.0 ]);
            P.stroke(pts, 'b');
            P.ellipse(5.2, 18.6 + wavy(0, F, 0.6), 2.2, 2.0, 'h');
            // 마디 줄
            P.recolor((x, y, k) => (k === 'b' && x > 7 && x < 22 && x % 2 === 0 ? [ 'sg', -1 ] : null));
            // 작은 다리 3쌍(머리 바로 뒤)
            for (const x of [ 7, 9, 11 ]) legL(P, [ [ x, 20 ], [ x - (F.s === 0 ? 0 : F.s * (x === 9 ? -1 : 1)), G ] ], 'l');
            P.set(4, 18 + wavy(0, F, 0.6), 'h', { t: OUT });
        }
    },

    // 누에: 흰·연회색 통통한 마디 몸, 머리 쪽 작은 검은 무늬, 꼬리 뿔
    silk: {
        cell: SMALL, pal: { b: '#E6E2D8', h: '#CFC8B8', sg: '#C8C1B2', m: '#4A4440', l: '#A89E8C' }, olAs: { sg: 'b', m: 'b' },
        draw (P, F)
        {
            const pts = [];
            const R = [ 2.4, 3.2, 3.8, 4.0, 4.0, 3.8, 3.3, 2.6 ];

            for (let i = 0; i < R.length; i++) pts.push([ 7 + i * 2, G - R[i] + 0.6 + Math.min(0, wavy(i, F, 0.9)), R[i] ]);
            P.stroke(pts, 'b', { g: 'body' });
            P.ellipse(5.2, 18.8, 2.1, 2.1, 'h'); // 작은 머리
            P.set(21, 16 + Math.min(0, wavy(7, F, 0.9)), 'b', { t: DARK }); // 꼬리 뿔(작은 돌기)
            P.recolor((x, y, k) => (k === 'b' && x > 8 && x < 22 && (x - 9) % 3 === 0 ? [ 'sg', -1 ] : null));
            // 머리 쪽 검은 무늬(눈 모양 반달 무늬 한 쌍)
            P.set(9, 15, 'm', { t: BASE }); P.set(10, 15, 'm', { t: BASE }); P.set(10, 14, 'm', { t: BASE });
            P.set(4, 18, 'm', { t: BASE });
            // 배다리(아래 작은 돌기)
            for (const x of [ 9, 12, 16, 19 ]) P.set(x, G, 'l', { t: DARK });
        }
    },

    // 메뚜기: 연두·황토, 아주 큰 뒷다리(점프 능력), 짧은 더듬이. 특수 칸 = 뒷다리를 쭉 편 점프
    hop: {
        cell: SMALL, pal: { b: '#8DB04C', h: '#7EA444', w: '#B09A58', f: '#BCD070', l: '#56702C' }, olAs: { w: 'b', f: 'b' },
        draw (P, F)
        {
            const j = F.sp ? 1 : 0;
            const y = -F.bob - j * 2;
            const s = F.s;
            const tilt = j; // 점프할 때 머리가 들림

            legL(P, [ [ 9, 17 + y ], [ 8, 19 + y * j ], [ 7 - s, G - j * 3 ] ], 'l', true);
            legL(P, [ [ 13, 18 + y ], [ 14, 20 + y * j ], [ 15 + s, G - j * 3 ] ], 'l', true);
            P.stroke([ [ 10, 15 + y - tilt, 2.6 ], [ 18, 15.6 + y, 2.3 ], [ 24, 16 + y + tilt, 1.5 ] ], 'b'); // 몸
            P.ellipse(6.6, 14.2 + y - tilt, 2.8, 3.1, 'h'); // 머리
            P.poly([ [ 10, 12.6 + y - tilt ], [ 22, 12.8 + y ], [ 27, 14.8 + y + tilt ], [ 23, 15.6 + y + tilt ], [ 11, 15.2 + y ] ], 'w'); // 날개
            P.line([ [ 12, 14 + y ], [ 24, 14 + y + tilt ] ], 'w', DARK);
            if (!j)
            {
                // 접힌 아주 큰 뒷다리(드럼스틱 모양 허벅지가 등 위로 솟음)
                P.stroke([ [ 13.5, 17 + y, 1.9 ], [ 18.5, 13.5 + y, 1.7 ], [ 23.5, 10.5 + y, 1.0 ] ], 'f', { g: 'leg' });
                for (const [ x, yy ] of [ [ 16, 15 ], [ 18, 14 ], [ 20, 12 ] ]) { P.dot(x, yy + y, 'l', BASE); P.dot(x + 1, yy + y + 1, 'l', BASE); } // 허벅지 줄무늬
                legL(P, [ [ 24, 10 + y ], [ 24, 15 ], [ 25 - s, 19 ], [ 27 - s, G ] ], 'l');
            }
            else
            {
                // 점프: 뒷다리를 뒤로 쭉 폄
                P.stroke([ [ 15, 16 + y, 1.9 ], [ 21, 15 + y, 1.6 ], [ 25, 15 + y, 1.0 ] ], 'f', { g: 'leg' });
                legL(P, [ [ 25, 15 + y ], [ 28, 18 ], [ 30, 21 ] ], 'l');
            }

            legL(P, [ [ 8, 17 + y ], [ 6, 19 + y * j ], [ 5 + s, G - j * 3 ] ], 'l');
            legL(P, [ [ 12, 18 + y ], [ 12, 20 + y * j ], [ 11 - s, G - j * 3 ] ], 'l');
            // 짧은 더듬이
            P.line([ [ 5, 12 + y - tilt ], [ 4, 9 + y - tilt ], [ 3, 8 + y - tilt ] ], 'l', DARK);
            P.line([ [ 7, 11 + y - tilt ], [ 7, 9 + y - tilt ] ], 'l', DARK);
            // 큰 겹눈
            P.set(5, 13 + y - tilt, 'h', { t: OUT }); P.set(5, 14 + y - tilt, 'h', { t: OUT });
        }
    },

    // 거저리: 검고 윤기 나는 딱정벌레, 단단한 등(갑옷)
    meal: {
        cell: SMALL, pal: { b: '#3A3640', h: '#34303A', s: '#8C8CA0', l: '#24202A' }, olAs: { s: 'b' },
        draw (P, F)
        {
            const y = -F.bob;
            const s = F.s;

            legL(P, [ [ 9, 18 + y ], [ 8, 20 ], [ 7 - s, G ] ], 'l', true);
            legL(P, [ [ 14, 19 + y ], [ 15, 20 ], [ 16 + s, G ] ], 'l', true);
            legL(P, [ [ 19, 19 + y ], [ 21, 20 ], [ 23 - s, G ] ], 'l', true);
            P.ellipse(16.4, 15.8 + y, 7.6, 4.0, 'b', { g: 'shell' }); // 딱지날개
            P.ellipse(8.6, 16.4 + y, 2.6, 2.7, 'b', { g: 'neck' }); // 앞가슴
            P.ellipse(5.2, 17.2 + y, 2.0, 1.9, 'h', { g: 'head' });
            // 딱지날개 가장자리 줄 + 윤기 줄
            P.line([ [ 10, 17 + y ], [ 23, 17 + y ] ], 'b', DARK);
            P.dot(12, 13 + y, 's', LIGHT); P.dot(13, 13 + y, 's', LIGHT); P.dot(14, 12 + y, 's', LIGHT); P.dot(15, 12 + y, 's', BASE); P.dot(17, 12 + y, 's', DARK);
            P.dot(8, 15 + y, 's', BASE);
            legL(P, [ [ 8, 19 + y ], [ 6, 20 ], [ 5 + s, G ] ], 'l');
            legL(P, [ [ 13, 20 + y ], [ 13, G ], [ 12 - s, G ] ], 'l');
            legL(P, [ [ 18, 20 + y ], [ 19, G ], [ 20 + s, G ] ], 'l');
            // 짧은 구슬 더듬이
            P.line([ [ 4, 16 + y ], [ 3, 14 + y ], [ 2, 13 + y ] ], 'l', BASE);
        },
        sep: [ 'shell', 'neck', 'head' ]
    },

    // 말벌: 노랑·검정 줄무늬, 날개, 배 끝 침. 날아다님(걷기 3칸 = 날갯짓)
    wasp: {
        cell: SMALL, pal: { y: '#E6B82E', k: '#3A3026', wg: '#D4E2EA', l: '#5A4A2A' }, olAs: { wg: 'wg' },
        draw (P, F)
        {
            const y = -F.bob;
            const k = F.s + 1;

            // 먼 날개
            const wy = [ 8.5, 10, 11.5 ][k];
            const wr = [ 1.5, 1.3, 1.1 ][k];

            P.ellipse(15, wy + 1.4 + y, 4.6, wr, 'wg', { g: 'far' });
            // 매달린 다리
            legL(P, [ [ 9, 15 + y ], [ 9, 18 + y ], [ 8, 19 + y ] ], 'l', true);
            legL(P, [ [ 11, 15 + y ], [ 12, 18 + y ], [ 13, 19 + y ] ], 'l', true);
            P.ellipse(18, 14.4 + y, 5.6, 3.1, 'y', { g: 'abd' }); // 배
            P.recolor((x, yy, c, g) => (g === 'abd' && (x === 16 || x === 17 || x === 20 || x === 21) ? [ 'k', -1 ] : null));
            P.stroke([ [ 13, 13.6 + y, 0.8 ], [ 12, 13.4 + y, 0.8 ] ], 'k'); // 잘록한 허리
            P.ellipse(10, 13 + y, 2.7, 2.6, 'k', { g: 'th' }); // 가슴
            P.dot(9, 11 + y, 'y', BASE); P.dot(11, 11 + y, 'y', BASE);
            P.ellipse(5.8, 13.2 + y, 2.4, 2.5, 'y', { g: 'hd' }); // 머리(노란 얼굴)
            P.rect(5, 11 + y, 3, 1, 'k', { t: BASE, g: 'hd' });
            P.set(5, 12 + y, 'k', { t: BASE, g: 'hd' }); // 겹눈
            P.line([ [ 23, 15 + y ], [ 25, 16 + y ] ], 'k', DARK); // 침
            // 가까운 날개
            P.ellipse(14, wy + y, 5.2, wr, 'wg', { g: 'wing' });
            legL(P, [ [ 8, 15 + y ], [ 7, 18 + y ], [ 7, 19 + y ] ], 'l');
            legL(P, [ [ 13, 16 + y ], [ 15, 19 + y ], [ 16, 19 + y ] ], 'l');
            P.line([ [ 5, 11 + y ], [ 3, 8 + y ], [ 2, 7 + y ] ], 'k', DARK); // 더듬이
        },
        sep: [ 'abd', 'th', 'hd', 'wing' ]
    },

    // 꼽등이: 연갈색 등이 굽은 몸, 아주 긴 더듬이와 다리, 날개 없음. 특수 칸 = 점프(점프 중 무적)
    cav: {
        cell: SMALL, pal: { b: '#B08A62', h: '#9A7650', sp: '#86663F', l: '#6E5034' }, olAs: { sp: 'b' },
        draw (P, F)
        {
            const j = F.sp ? 1 : 0;
            const y = -F.bob - j * 2;
            const s = F.s;
            const fy = G - j * 3;

            // 먼 긴 다리
            legL(P, [ [ 10, 18 + y ], [ 8, 15 + y ], [ 5 - s, fy ] ], 'l', true);
            legL(P, [ [ 14, 19 + y ], [ 16, 16 + y ], [ 18 + s, fy ] ], 'l', true);
            // 굽은 등: 높이 솟은 등 + 뒤로 좁아지는 배 + 고개 숙인 머리
            P.ellipse(13.4, 16 + y, 5.4, 4.6, 'b', { g: 'body' });
            P.ellipse(19.4, 17.6 + y, 3.6, 2.6, 'b', { g: 'body' });
            P.ellipse(7.6, 17.8 + y, 2.3, 2.6, 'h', { g: 'body' });
            // 등의 마디 줄 + 얼룩
            P.recolor((x, yy, k, g) => (g === 'body' && k === 'b' && ((x === 12 || x === 15 || x === 18) && yy - y < 16 || hash(x, yy - y, 3) < 0.12) ? [ 'sp', -1 ] : null));
            if (!j)
            {
                P.stroke([ [ 16, 18.5 + y, 1.2 ], [ 19.5, 14 + y, 1.1 ], [ 22.5, 12 + y, 0.7 ] ], 'b', { g: 'leg' }); // 뒷다리 허벅지
                legL(P, [ [ 23, 12 + y ], [ 24, 17 ], [ 25 - s, G ] ], 'l');
            }
            else
            {
                P.stroke([ [ 17, 18 + y, 1.2 ], [ 21, 17 + y, 1.0 ], [ 24, 17 + y, 0.7 ] ], 'b', { g: 'leg' });
                legL(P, [ [ 24, 17 + y ], [ 26, 19 ], [ 28, 21 ] ], 'l');
            }

            // 가까운 긴 다리(무릎이 높이 솟음)
            legL(P, [ [ 9, 19 + y ], [ 6, 15 + y ], [ 3 + s, fy ] ], 'l');
            legL(P, [ [ 13, 20 + y ], [ 13, 16 + y ], [ 14 - s, fy ] ], 'l');
            // 아주 긴 더듬이: 하나는 등 위로 크게 휘어 꼬리 너머까지, 하나는 앞으로 바닥까지
            P.line([ [ 6, 16 + y ], [ 5, 11 + y ], [ 7, 7 + y ], [ 11, 5 + y ], [ 17, 5 + y ], [ 22, 7 + y ], [ 25, 10 + y ] ], 'l', DARK);
            P.line([ [ 6, 18 + y ], [ 4, 17 + y ], [ 2, 18 + y ], [ 1, 20 + y ] ], 'l', DARK);
            P.set(7, 17 + y, 'h', { t: OUT });
        }
    },

    // 바퀴벌레: 윤기 나는 적갈색 납작한 타원 몸, 긴 더듬이, 가시 달린 다리. 특수 칸 = 되살아남(분홍 빛)
    roach: {
        cell: SMALL, pal: { b: '#7E3418', p: '#A8643A', h: '#4A2010', l: '#4A2010', g: '#E8B090' }, olAs: { p: 'b', g: 'b' },
        draw (P, F)
        {
            const y = -F.bob;
            const s = F.s;

            legL(P, [ [ 9, 19 + y ], [ 7, 20 ], [ 5 - s, G ] ], 'l', true);
            legL(P, [ [ 14, 19 + y ], [ 16, 20 ], [ 17 + s, G ] ], 'l', true);
            legL(P, [ [ 18, 19 + y ], [ 21, 20 ], [ 23 - s, G ] ], 'l', true);
            P.ellipse(14.6, 17.4 + y, 8, 2.9, 'b', { g: 'shell' }); // 납작한 날개 몸
            P.ellipse(7.4, 17.2 + y, 3.1, 2.4, 'p', { g: 'pro' }); // 앞가슴 방패(밝은 테)
            P.set(7, 17 + y, 'h', { t: BASE, g: 'pro' }); P.set(8, 17 + y, 'h', { t: BASE, g: 'pro' });
            P.ellipse(4.3, 18.6 + y, 1.6, 1.4, 'h', { g: 'hd' });
            P.line([ [ 11, 16 + y ], [ 21, 16 + y ] ], 'b', DARK); // 날개 겹친 줄
            P.dot(12, 15 + y, 'g', BASE); P.dot(13, 15 + y, 'g', BASE); P.dot(16, 15 + y, 'g', DARK); // 윤기
            // 가시 달린 다리
            legL(P, [ [ 8, 20 + y ], [ 6, G ], [ 4 + s, G ] ], 'l');
            legL(P, [ [ 13, 20 + y ], [ 14, G ], [ 13 - s, G ] ], 'l');
            legL(P, [ [ 17, 20 + y ], [ 20, 20 + y ], [ 23 + s, G ] ], 'l');
            P.dot(19, 19 + y, 'l', DARK); P.dot(21, 19 + y, 'l', DARK); P.dot(5, 19 + y, 'l', DARK);
            P.line([ [ 22, 17 + y ], [ 24, 16 + y ] ], 'l', DARK); // 꼬리털
            // 긴 더듬이(하나는 등 위로 뒤로, 하나는 앞으로)
            P.line([ [ 4, 17 + y ], [ 3, 13 + y ], [ 6, 10 + y ], [ 11, 9 + y ], [ 15, 9 + y ] ], 'l', DARK);
            P.line([ [ 3, 18 + y ], [ 2, 16 + y ], [ 1, 14 + y ] ], 'l', DARK);
        },
        sep: [ 'shell', 'pro', 'hd' ]
    },

    // 새끼거미: 왕거미의 새끼(검정 + 노란 점), 동그란 배, 다리 8개. 3마리씩 떼로 와서 작게
    spid: {
        cell: SMALL, pal: { k: '#34303C', y: '#D8B030', l: '#2A2630', e: '#E06048' }, olAs: { y: 'k' },
        draw (P, F)
        {
            const y = -F.bob;
            const s = F.s;

            // 먼 다리 4개
            legL(P, [ [ 7, 17 + y ], [ 4, 13 + y ], [ 2 - s, G ] ], 'l', true);
            legL(P, [ [ 8, 17 + y ], [ 7, 13 + y ], [ 6 + s, G ] ], 'l', true);
            legL(P, [ [ 9, 17 + y ], [ 12, 13 + y ], [ 13 - s, G ] ], 'l', true);
            legL(P, [ [ 10, 17 + y ], [ 15, 13 + y ], [ 18 + s, G ] ], 'l', true);
            P.ellipse(13.2, 16.4 + y, 3.8, 3.2, 'k', { g: 'abd' }); // 배
            P.ellipse(7.8, 17.4 + y, 2.4, 2.1, 'k', { g: 'ceph' }); // 머리가슴
            P.dot(12, 15 + y, 'y', BASE); P.dot(14, 15 + y, 'y', BASE); P.dot(13, 17 + y, 'y', BASE); P.dot(15, 17 + y, 'y', DARK);
            P.dot(6, 16 + y, 'e', LIGHT); // 눈
            // 가까운 다리 4개(무릎이 몸보다 높음)
            legL(P, [ [ 7, 18 + y ], [ 4, 14 + y ], [ 1 + s, G ] ], 'l', false);
            legL(P, [ [ 8, 18 + y ], [ 6, 15 + y ], [ 5 - s, G ] ], 'l', false);
            legL(P, [ [ 9, 18 + y ], [ 11, 14 + y ], [ 12 + s, G ] ], 'l', false);
            legL(P, [ [ 10, 18 + y ], [ 16, 13 + y ], [ 19 - s, G ] ], 'l', false);
        },
        sep: [ 'abd', 'ceph' ]
    },

    // ---- 보스 ----
    // 사슴벌레: 검은 갈색 광택, 아주 큰 집게 턱
    stag: {
        cell: BIG, boss: true, pal: { b: '#3E2618', h: '#36200F', j: '#6A4426', s: '#9A7860', l: '#2A1A0E' }, olAs: { s: 'b' },
        draw (P, F)
        {
            const y = -F.bob;
            const s = F.s;

            // 먼 다리
            legS(P, [ [ 19, 31 + y, 0.8 ], [ 15, 34, 0.7 ], [ 13 - s, GB, 0.6 ] ], 'l', true);
            legS(P, [ [ 30, 32 + y, 0.8 ], [ 32, 35, 0.7 ], [ 33 + s, GB, 0.6 ] ], 'l', true);
            legS(P, [ [ 40, 32 + y, 0.8 ], [ 45, 34, 0.7 ], [ 48 - s, GB, 0.6 ] ], 'l', true);
            // 먼 쪽 집게 턱
            P.stroke([ [ 11, 29 + y, 1.4 ], [ 7, 30 + y, 1.3 ], [ 3.5, 29 + y, 1.1 ], [ 2, 26.5 + y, 0.8 ], [ 3, 25 + y, 0.6 ] ], 'j', { g: 'far' });
            P.ellipse(37, 27.4 + y, 13, 6.8, 'b', { g: 'shell' }); // 딱지날개
            P.ellipse(21.5, 27 + y, 5.6, 5.4, 'b', { g: 'pro' }); // 앞가슴
            P.ellipse(13.6, 27.2 + y, 4.6, 3.8, 'h', { g: 'hd' }); // 넓적한 머리
            // 아주 큰 집게 턱(가까운 쪽): 앞으로 뻗어 위로 휨 + 안쪽 이빨
            P.stroke([ [ 11, 25.5 + y, 1.8 ], [ 7, 23.5 + y, 1.6 ], [ 3.5, 20.5 + y, 1.4 ], [ 2.5, 17 + y, 1.1 ], [ 4, 14.5 + y, 0.8 ], [ 6.5, 14 + y, 0.6 ] ], 'j', { g: 'jaw' });
            P.stroke([ [ 4, 20 + y, 0.7 ], [ 7, 19.5 + y, 0.5 ] ], 'j', { g: 'jaw' }); // 안쪽 이빨
            // 딱지날개 가운데 줄·광택
            P.line([ [ 26, 29 + y ], [ 49, 29 + y ] ], 'b', DARK);
            for (const [ x, yy, t ] of [ [ 30, 22, LIGHT ], [ 31, 22, LIGHT ], [ 32, 22, BASE ], [ 34, 22, BASE ], [ 37, 21, DARK ], [ 19, 23, LIGHT ], [ 20, 23, BASE ], [ 12, 25, BASE ] ]) P.dot(x, yy + y, 's', t);
            // 가까운 다리
            legS(P, [ [ 18, 31 + y, 0.9 ], [ 13, 33, 0.8 ], [ 10 + s, GB, 0.7 ] ], 'l');
            legS(P, [ [ 29, 32 + y, 0.9 ], [ 29, 35, 0.8 ], [ 27 - s, GB, 0.7 ] ], 'l');
            legS(P, [ [ 39, 32 + y, 0.9 ], [ 43, 34, 0.8 ], [ 45 + s, GB, 0.7 ] ], 'l');
            // 짧게 꺾인 더듬이
            P.line([ [ 14, 24 + y ], [ 14, 21 + y ], [ 11, 20 + y ] ], 'l', DARK);
            P.set(12, 26 + y, 'h', { t: OUT, g: 'hd' }); P.dot(12, 25 + y, 's', LIGHT); // 눈
        },
        sep: [ 'shell', 'pro', 'hd', 'jaw' ]
    },

    // 사마귀: 초록, 삼각형 머리, 낫 모양 앞다리
    man: {
        cell: BIG, boss: true, pal: { b: '#6A9E3A', h: '#7AAE44', w: '#93BA5C', e: '#C8B040', l: '#4A7426' }, olAs: { w: 'b', e: 'h' },
        draw (P, F)
        {
            const y = -F.bob;
            const s = F.s;

            // 먼 다리(가운데·뒤)
            legS(P, [ [ 26, 31 + y, 0.6 ], [ 30, 27 + y, 0.6 ], [ 33 + s, GB, 0.5 ] ], 'l', true);
            legS(P, [ [ 30, 32 + y, 0.6 ], [ 39, 28 + y, 0.6 ], [ 45 - s, GB, 0.5 ] ], 'l', true);
            // 배 + 날개
            P.stroke([ [ 25, 30.6 + y, 3.0 ], [ 35, 31 + y, 3.5 ], [ 44, 31.4 + y, 2.6 ], [ 49, 31.6 + y, 1.4 ] ], 'b', { g: 'abd' });
            P.poly([ [ 24, 27.6 + y ], [ 40, 27.4 + y ], [ 50, 30 + y ], [ 44, 31.4 + y ], [ 26, 31 + y ] ], 'w', { g: 'wing' });
            P.line([ [ 27, 29 + y ], [ 45, 30 + y ] ], 'w', DARK);
            // 길게 선 앞가슴
            P.stroke([ [ 25, 30 + y, 2.0 ], [ 21, 23 + y, 1.5 ], [ 18, 17 + y, 1.5 ] ], 'b', { g: 'pro' });
            // 삼각형 머리 + 양쪽 큰 겹눈
            P.poly([ [ 10.5, 12 + y ], [ 21, 10.5 + y ], [ 18, 16.5 + y ], [ 14.5, 18 + y ] ], 'h', { g: 'hd' });
            P.ellipse(11.6, 12.6 + y, 1.6, 1.6, 'e', { g: 'hd' });
            P.ellipse(19.6, 11.4 + y, 1.6, 1.6, 'e', { g: 'hd' });
            P.dot(11, 12 + y, [ 255, 255, 255 ]);
            // 낫 모양 앞다리: 허벅지(가시) + 접힌 종아리
            const raise = F.s === 1 ? -1 : 0;

            P.stroke([ [ 18, 18 + y, 1.6 ], [ 12.5, 23 + y + raise, 1.5 ] ], 'b', { g: 'leg' });
            P.stroke([ [ 12, 23 + y + raise, 1.0 ], [ 9.5, 19.5 + y + raise, 0.9 ], [ 10, 16.5 + y + raise, 0.6 ] ], 'h', { g: 'leg' });
            for (const [ x, yy ] of [ [ 13, 21 ], [ 15, 20 ], [ 11, 20 ] ]) P.dot(x, yy + y + raise, 'l', DARK);
            // 가까운 다리(가운데·뒤)
            legS(P, [ [ 25, 32 + y, 0.7 ], [ 27, 28 + y, 0.6 ], [ 29 - s, GB, 0.5 ] ], 'l');
            legS(P, [ [ 31, 33 + y, 0.7 ], [ 37, 29 + y, 0.6 ], [ 42 + s, GB, 0.5 ] ], 'l');
            // 가는 더듬이
            P.line([ [ 13, 11 + y ], [ 10, 6 + y ], [ 7, 3 + y ] ], 'l', DARK);
            P.line([ [ 15, 11 + y ], [ 14, 6 + y ], [ 12, 2 + y ] ], 'l', BASE);
        },
        sep: [ 'abd', 'wing', 'pro', 'hd', 'leg' ]
    },

    // 장수풍뎅이: 적갈·흑갈 광택, 머리의 큰 뿔. 특수 칸 = 돌진(뿔을 앞으로 내림)
    rhino: {
        cell: BIG, boss: true, pal: { b: '#5E2A16', h: '#42200F', j: '#4A2412', s: '#B07050', l: '#30160A' }, olAs: { s: 'b' },
        draw (P, F)
        {
            const c = F.sp ? 1 : 0;
            const y = -F.bob + c;
            const s = F.s;

            legS(P, [ [ 19, 31 + y, 0.9 ], [ 15, 34, 0.8 ], [ 13 - s, GB, 0.6 ] ], 'l', true);
            legS(P, [ [ 30, 32 + y, 0.9 ], [ 32, 35, 0.8 ], [ 34 + s, GB, 0.6 ] ], 'l', true);
            legS(P, [ [ 40, 32 + y, 0.9 ], [ 46, 34, 0.8 ], [ 49 - s, GB, 0.6 ] ], 'l', true);
            P.ellipse(37, 26.6 + y, 12.5, 8.2, 'b', { g: 'shell' }); // 둥근 딱지날개
            P.ellipse(22.5, 26.6 + y, 6.2, 6.4, 'b', { g: 'pro' }); // 앞가슴
            P.stroke([ [ 21, 21 + y, 1.2 ], [ 17.5, 20 + y, 0.9 ], [ 15.5, 20.5 + y, 0.6 ] ], 'j', { g: 'pro' }); // 앞가슴 작은 뿔
            P.ellipse(14.4, 29 + y, 3.8, 3.4, 'h', { g: 'hd' }); // 머리(낮게)
            // 머리의 큰 뿔: 위로 휘고 끝이 두 갈래 / 돌진할 때는 앞으로
            if (!c)
            {
                P.stroke([ [ 13, 28 + y, 2.1 ], [ 9, 25 + y, 1.8 ], [ 6.5, 20.5 + y, 1.5 ], [ 7, 16 + y, 1.1 ], [ 9, 13.5 + y, 0.7 ] ], 'j', { g: 'horn' });
                P.stroke([ [ 7, 16 + y, 0.8 ], [ 4.5, 14.5 + y, 0.6 ] ], 'j', { g: 'horn' });
            }
            else
            {
                P.stroke([ [ 13, 29 + y, 2.1 ], [ 8, 28 + y, 1.8 ], [ 3.5, 26 + y, 1.4 ], [ 1.5, 23 + y, 0.9 ] ], 'j', { g: 'horn' });
                P.stroke([ [ 4, 26 + y, 0.8 ], [ 1.5, 27 + y, 0.6 ] ], 'j', { g: 'horn' });
            }

            P.line([ [ 27, 29 + y ], [ 49, 29 + y ] ], 'b', DARK);
            for (const [ x, yy, t ] of [ [ 31, 20, LIGHT ], [ 32, 20, LIGHT ], [ 33, 20, BASE ], [ 35, 19, BASE ], [ 38, 19, DARK ], [ 20, 22, LIGHT ], [ 21, 22, BASE ] ]) P.dot(x, yy + y, 's', t);
            legS(P, [ [ 18, 31 + y, 1.0 ], [ 13, 33, 0.9 ], [ 10 + s, GB, 0.7 ] ], 'l');
            legS(P, [ [ 29, 32 + y, 1.0 ], [ 29, 35, 0.9 ], [ 27 - s, GB, 0.7 ] ], 'l');
            legS(P, [ [ 39, 32 + y, 1.0 ], [ 44, 34, 0.9 ], [ 46 + s, GB, 0.7 ] ], 'l');
            // 다리 가시
            P.dot(12, 32, 'l', LIGHT); P.dot(44, 33, 'l', LIGHT);
            P.set(13, 29 + y, 'h', { t: OUT, g: 'hd' });
        },
        sep: [ 'shell', 'pro', 'hd', 'horn' ]
    },

    // 말벌 여왕: 큰 말벌(주황·검정), 큰 날개, 긴 배와 침. 날아다님. 특수 칸 = 말벌 부르기(날개 활짝 + 배를 듦)
    queen: {
        cell: BIG, boss: true, pal: { o: '#D88C2C', k: '#3A2C22', y: '#E8C048', wg: '#D4E2EA', l: '#5A4024' }, olAs: { wg: 'wg' },
        draw (P, F)
        {
            const sm = F.sp ? 1 : 0;
            const y = -F.bob;
            const k = sm ? 0 : F.s + 1;
            const wy = [ 14, 17, 20 ][k] - sm * 2;
            const curl = sm * 2;

            P.ellipse(26, wy + 2.6 + y, 9.5, sm ? 3.4 : 2.6, 'wg', { g: 'far' }); // 먼 날개
            legS(P, [ [ 16, 26 + y, 0.6 ], [ 15, 30 + y, 0.5 ], [ 13, 32 + y, 0.5 ] ], 'l', true);
            legS(P, [ [ 20, 26 + y, 0.6 ], [ 22, 30 + y, 0.5 ], [ 24, 32 + y, 0.5 ] ], 'l', true);
            // 긴 배(검은 띠), 끝에 침
            P.stroke([ [ 24, 23.5 + y, 4.2 ], [ 31, 24.5 + y, 5.4 ], [ 38, 25.5 + y - curl * 0.5, 4.2 ], [ 43, 26.5 + y - curl, 2.2 ] ], 'o', { g: 'abd' });
            P.recolor((x, yy, c, g) => (g === 'abd' && [ 27, 28, 33, 34, 39, 40 ].includes(x) ? [ 'k', -1 ] : null));
            P.line([ [ 44, 27 + y - curl ], [ 47, 28 + y - curl ] ], 'k', DARK);
            P.stroke([ [ 21, 22.5 + y, 1.6 ], [ 19, 22 + y, 1.6 ] ], 'k'); // 허리
            P.ellipse(16, 22 + y, 4.6, 4.4, 'k', { g: 'th' }); // 가슴
            P.dot(14, 19 + y, 'o', BASE); P.dot(15, 19 + y, 'o', BASE); P.dot(18, 19 + y, 'o', BASE);
            P.ellipse(9.2, 22.4 + y, 3.6, 3.8, 'y', { g: 'hd' }); // 머리(노란 얼굴)
            P.rect(7, 19 + y, 5, 2, 'k', { t: BASE, g: 'hd' });
            P.rect(7, 21 + y, 2, 2, 'k', { t: BASE, g: 'hd' }); // 겹눈
            P.dot(7, 21 + y, [ 255, 255, 255 ]);
            P.set(6, 25 + y, 'k', { t: OUT, g: 'hd' }); P.set(7, 25 + y, 'k', { t: OUT, g: 'hd' }); // 큰 턱
            P.ellipse(24, wy + y, 10.5, sm ? 3.6 : 2.8, 'wg', { g: 'wing' }); // 가까운 날개
            P.line([ [ 16, wy + y ], [ 32, wy + y + 1 ] ], 'wg', DARK); // 날개맥
            legS(P, [ [ 14, 26 + y, 0.7 ], [ 12, 30 + y, 0.6 ], [ 12, 33 + y, 0.5 ] ], 'l');
            legS(P, [ [ 19, 27 + y, 0.7 ], [ 22, 31 + y, 0.6 ], [ 25, 33 + y, 0.5 ] ], 'l');
            P.line([ [ 8, 19 + y ], [ 5, 14 + y ], [ 2, 12 + y ] ], 'k', DARK);
            P.line([ [ 10, 18 + y ], [ 9, 13 + y ], [ 7, 10 + y ] ], 'k', BASE);
        },
        sep: [ 'abd', 'th', 'hd', 'wing' ]
    },

    // 대왕 지네: 적갈 마디 몸이 아주 김, 마디마다 노란 다리, 머리 집게
    centi: {
        cell: BIG, boss: true, pal: { b: '#8A3018', d: '#5E1E10', h: '#4A1A0C', j: '#2E140A', y: '#E0B030', l: '#B08020' }, olAs: { d: 'b', y: 'l' },
        draw (P, F)
        {
            const ph = (F.s + 1) * 2.1;
            const N = 12;
            const segY = (i) => 30 + Math.round(Math.sin(i * 0.8 - ph) * 0.9);

            // 먼 다리(마디마다)
            for (let i = 0; i < N; i++)
            {
                const x = 11 + i * 4;
                const sw = (i + F.s) % 2 ? 1 : -1;

                P.line([ [ x + 1, segY(i) + 2 ], [ x + 2, segY(i) + 4 ], [ x + 3 + sw, GB - 1 ] ], 'y', DARK, { under: true });
            }

            // 몸 마디(진한 등판과 밝은 마디를 번갈아)
            for (let i = N - 1; i >= 0; i--)
            {
                const x = 11 + i * 4;
                const r = i === N - 1 ? 2.0 : 2.8;

                P.ellipse(x, segY(i), 2.6, r, i % 2 ? 'd' : 'b', { g: 's' + (i % 2) });
            }

            // 꼬리 끝 더듬이 모양 다리
            P.line([ [ 11 + N * 4 - 2, segY(N - 1) ], [ 11 + N * 4 + 1, segY(N - 1) + 3 ] ], 'y', DARK);
            P.ellipse(6.6, 30.4, 3.4, 2.8, 'h', { g: 'hd' }); // 머리
            // 머리 집게(독 발톱)
            P.stroke([ [ 6, 33, 1.0 ], [ 3, 34, 0.8 ], [ 1.5, 32, 0.6 ] ], 'j', { g: 'jaw' });
            P.stroke([ [ 8, 33, 0.8 ], [ 6, 35, 0.6 ], [ 4, 35, 0.5 ] ], 'j', { g: 'far' });
            // 가까운 노란 다리(마디마다)
            for (let i = 0; i < N; i++)
            {
                const x = 11 + i * 4;
                const sw = (i + F.s) % 2 ? -1 : 1;

                P.line([ [ x, segY(i) + 2 ], [ x + 1, segY(i) + 4 ], [ x + 1 + sw, GB ] ], 'y', BASE);
            }

            // 더듬이
            P.line([ [ 5, 28 ], [ 2, 24 ], [ 1, 21 ] ], 'y', DARK);
            P.line([ [ 7, 28 ], [ 6, 24 ], [ 7, 21 ] ], 'y', DARK);
            P.set(5, 29, 'h', { t: LIGHT, g: 'hd' });
        },
        sep: [ 's0', 's1', 'hd', 'jaw' ]
    },

    // 왕거미: 검정·노랑 무늬 큰 배, 긴 다리 8개. 특수 칸 = 거미줄 쏘기(앞다리를 들고 하얀 줄)
    widow: {
        cell: BIG, boss: true, pal: { k: '#2E2834', c: '#3E3646', y: '#D8B028', l: '#2A2430', e: '#E05A48', web: '#E8EEF2' }, olAs: { y: 'k' },
        draw (P, F)
        {
            const w = F.sp ? 1 : 0;
            const y = -F.bob;
            const s = F.s;

            // 먼 다리 4개(배 뒤)
            legS(P, [ [ 20, 26 + y, 0.6 ], [ 13, 16 + y, 0.6 ], [ 6 - s, GB, 0.5 ] ], 'l', true);
            legS(P, [ [ 21, 27 + y, 0.6 ], [ 17, 18 + y, 0.6 ], [ 13 + s, GB, 0.5 ] ], 'l', true);
            legS(P, [ [ 23, 28 + y, 0.6 ], [ 29, 17 + y, 0.6 ], [ 35 - s, GB, 0.5 ] ], 'l', true);
            legS(P, [ [ 24, 28 + y, 0.6 ], [ 40, 14 + y, 0.6 ], [ 52 + s, GB, 0.5 ] ], 'l', true);
            // 뒤쪽 가까운 다리 2개(배 아래로)
            legS(P, [ [ 24, 29 + y, 0.8 ], [ 30, 23 + y, 0.7 ], [ 34 + s, GB, 0.6 ] ], 'l');
            legS(P, [ [ 25, 29 + y, 0.8 ], [ 42, 25 + y, 0.7 ], [ 49 - s, GB, 0.6 ] ], 'l');
            // 큰 배 + 노란 무늬
            P.ellipse(36, 22 + y, 10.5, 8.6, 'k', { g: 'abd' });
            P.recolor((x, yy, k, g) =>
            {
                if (g !== 'abd') return null;
                const dx = x - 36;
                const dy = yy - y - 22;
                const band = Math.abs(dy + Math.abs(dx) * 0.35 - 0.5);

                return (band < 0.7 && Math.abs(dx) < 8) || (Math.abs(dy - 4.5) < 0.6 && Math.abs(dx) < 5) || (Math.abs(dy + 4.5) < 0.6 && Math.abs(dx) < 4) ? [ 'y', -1 ] : null;
            });
            P.ellipse(20.4, 26.6 + y, 5, 4.2, 'c', { g: 'ceph' }); // 머리가슴
            P.dot(16, 24 + y, 'e', LIGHT); P.dot(17, 23 + y, 'e', BASE); P.dot(18, 24 + y, 'e', BASE); // 눈
            // 앞쪽 가까운 다리 2개(거미줄 쏠 때 위로 듦)
            if (!w)
            {
                legS(P, [ [ 18, 27 + y, 0.8 ], [ 11, 17 + y, 0.7 ], [ 3 + s, GB, 0.6 ] ], 'l');
                legS(P, [ [ 19, 28 + y, 0.8 ], [ 15, 20 + y, 0.7 ], [ 10 - s, GB, 0.6 ] ], 'l');
            }
            else
            {
                legS(P, [ [ 18, 27 + y, 0.8 ], [ 12, 15 + y, 0.7 ], [ 4, 10 + y, 0.6 ] ], 'l');
                legS(P, [ [ 19, 28 + y, 0.8 ], [ 14, 19 + y, 0.7 ], [ 6, 17 + y, 0.6 ] ], 'l');
                // 하얀 거미줄 가닥
                P.line([ [ 15, 27 + y ], [ 8, 26 ], [ 1, 24 ] ], 'web', BASE);
                P.line([ [ 15, 28 + y ], [ 7, 30 ], [ 1, 31 ] ], 'web', BASE);
                P.line([ [ 4, 23 ], [ 3, 32 ] ], 'web', LIGHT);
            }

            // 다리 마디의 노란 고리
            for (const [ x, yy ] of [ [ 11, 17 ], [ 15, 20 ], [ 30, 23 ], [ 42, 25 ] ]) if (!w || x > 20) P.dot(x, yy + y, 'y', BASE);
        },
        sep: [ 'abd', 'ceph' ]
    }
};

// 동작 칸: 걷기 3칸, 맞음(걷기0을 하얗게), 죽음 2칸(뒤집힘 → 납작하게 흩어짐, build.mjs가 만듦), 특수 1칸
export const FRAMES = [
    { name: 'walk0', s: -1, bob: 0 },
    { name: 'walk1', s: 0, bob: 1 },
    { name: 'walk2', s: 1, bob: 0 },
    { name: 'hit', s: -1, bob: 0, hit: 1 },
    { name: 'die0' },
    { name: 'die1' },
    { name: 'sp', s: 0, bob: 0, sp: 1 }
];
