// 보조 딜러 16종의 모양·색·무늬. 오른쪽을 본다(곤충이 오른쪽에서 옴).
// 각 딜러: pal(색 이름 → 색), olAs(외곽선 색 바꾸기), draw(P, F) = 동작 F일 때 붓 P로 그리기.
// 크기(실제 그림): 일반 약 24~28, 레어·에픽 조금 더, 전설 약 32~36 픽셀 너비. 전장 칸 간격(가로 20·세로 18)에 맞췄다.
import { GY, BASE, LIGHT, DARK, OUT, hash, noise, follow, fourLegs, leg, eye } from './parts.mjs';

const MOUTH_IN = '#9A3A48';

// ---- 공통: 네 발 도마뱀 ----
// s: body{x,y,rx,ry} head{x,y,rx,ry,snout(앞으로 더 나온 주둥이 길이), sy(주둥이 높이 비율)} tail[[x,y,r]…] legs{fx,bx,r,toes,spread,kneeOut,top}
// keys: b 몸, h 머리, t 꼬리, l 다리
function lizard (P, F, s)
{
    const k = { b: 'b', h: 'h', t: 't', l: 'l', ...s.keys };
    const bx = s.body.x + F.dx;
    const by = s.body.y + F.dy - F.br * 0.5;
    const bry = s.body.ry + F.br * 0.5;
    const hx = s.head.x + F.dx + F.hx;
    const hy = s.head.y + F.dy + F.hy;
    const L = { ...s.legs, top: s.legs.top ?? s.body.y + s.body.ry - 1, F };

    if (!s.noLegs) fourLegs(P, k.l, 'far', L);
    // tk: 꼬리 길이 배수(몸 쪽 첫 점 기준으로 줄임)
    const tail = s.tail && s.tail.map(([ x, y, r ]) => [ s.tail[0][0] + (x - s.tail[0][0]) * (s.tk ?? 1), y, r ]);

    if (tail) P.stroke(follow(tail, F.dx, F.dy), k.t, { g: 'tail' });
    P.ellipse(bx, by, s.body.rx, bry, k.b, { g: 'body' });
    // 목: 몸과 머리 사이를 메움
    P.stroke([ [ bx + s.body.rx * 0.6, by - 0.3, Math.min(bry, s.head.ry) * 0.9 ], [ hx - s.head.rx * 0.3, hy + 0.3, s.head.ry * 0.85 ] ], k.b, { g: 'body' });
    P.ellipse(hx, hy, s.head.rx, s.head.ry, k.h, { g: 'head' });
    const sn = s.head.snout ?? 2;
    const sy = s.head.sy ?? 0.65;

    if (sn > 0) P.ellipse(hx + s.head.rx * 0.45 + sn * 0.5, hy + s.head.ry * (1 - sy) * 0.6, s.head.rx * 0.55 + sn * 0.5, s.head.ry * sy, k.h, { g: 'head' });
    if (!s.noLegs) fourLegs(P, k.l, 'near', L);

    return { bx, by, bry, hx, hy, tip: Math.round(hx + s.head.rx + sn), k };
}

// 입선(코끝 → 눈 아래). open이면 아래턱을 벌린다(입 안 색)
function mouth (P, hx, my, tip, key, open, len = 4)
{
    const x0 = Math.round(hx - 1);

    if (open)
    {
        for (let x = x0; x <= tip + 1; x++)
        {
            const d = (x - x0) / Math.max(1, tip - x0); // 앞으로 갈수록 크게 벌림

            if (P.has(x, my)) P.set(x, my, 'mi', { t: BASE, g: 'head' });
            if (d > 0.4 && P.has(x, my + 1)) P.set(x, my + 1, 'mi', { t: DARK, g: 'head' });
        }

        P.clear(tip, my); P.clear(tip + 1, my);
        P.clear(tip, my + 1);

        return;
    }

    for (let x = Math.max(x0, tip - len - 2); x < tip; x++) if (P.has(x, my)) P.set(x, my, key, { t: OUT, g: 'head' });
}

const legsCommon = { r: 1.1, toes: 2, spread: 2, kneeOut: 1.5 };

export const DEALERS = {
    // 1 레오파드 게코: 선명한 주황, 무늬 거의 없음, 오돌토돌한 돌기, 굵고 마디진 꼬리, 눈꺼풀 있는 졸린 눈
    leo: {
        pal: { b: '#F28A1E', h: '#F28A1E', t: '#F28A1E', l: '#F28A1E', lt: '#F7B040', eye: '#4A3424', white: '#FFF4D8', mi: MOUTH_IN },
        draw (P, F)
        {
            const s = {
                body: { x: 21.8, y: 32.5, rx: 5.6, ry: 3.2 },
                head: { x: 29, y: 30.5, rx: 4, ry: 3.1, snout: 1.6 },
                // 당근 모양 굵은 꼬리
                tail: [ [ 15.5, 33, 2.5 ], [ 12.5, 33.8, 2.8 ], [ 10, 35, 2.2 ], [ 8, 36, 1.3 ], [ 6.8, 36.5, 0.6 ] ],
                legs: { ...legsCommon, fx: 25, bx: 18.5 },
                tk: 0.56
            };
            const { hx, hy, tip, bx, by } = lizard(P, F, s);

            P.recolor((x, y, k, g) =>
            {
                // 꼬리 마디: 2칸마다 어두운 고리
                if (g === 'tail' && x < 17 && x % 2 === 0 && P.has(x, y - 1)) return [ 't', DARK ];
                // 돌기: 등·옆구리에 밝은 점과 어두운 점
                if ((g === 'body' || g === 'tail') && y < by + 2)
                {
                    const h = hash(x, y, 3);

                    if (h < 0.18 && (x + y) % 2 === 0) return [ 'lt', LIGHT ];
                    if (h > 0.86 && (x + y) % 2) return [ 'b', DARK ];
                }
                if (g === 'body' && y >= by + 2 && hash(x, y, 4) < 0.3) return [ 'lt', BASE ];

                return null;
            });
            eye(P, hx, hy - 1.5, 'sleepy', 'h');
            // 눈꺼풀: 눈 위가 볼록
            P.stamp(Math.round(hx), Math.round(hy - 2.5), [ '.ll.' ], { l: [ 'lt', LIGHT ] }, { g: 'head' });
            mouth(P, hx, Math.round(hy + 1.5), tip, 'h', F.open);
        }
    },

    // 2 가고일 게코: 회백색 바탕, 등 따라 주황·적갈 줄무늬, 머리 뒤 작은 돌기
    gar: {
        pal: { b: '#D9D2C8', h: '#D9D2C8', t: '#D9D2C8', l: '#D9D2C8', st: '#C2541E', eye: '#C8923A', mi: MOUTH_IN },
        olAs: { st: 'b' },
        draw (P, F)
        {
            const s = {
                body: { x: 21.5, y: 32.5, rx: 5.8, ry: 3.3 },
                head: { x: 29.3, y: 30.2, rx: 4.4, ry: 3.4, snout: 1.6 },
                tail: [ [ 15, 33, 2.2 ], [ 11.5, 34, 1.9 ], [ 8.5, 35.4, 1.4 ], [ 6.5, 36.4, 0.8 ], [ 5.5, 36.8, 0.5 ] ],
                legs: { ...legsCommon, fx: 25.5, bx: 18.5 },
                tk: 0.5
            };
            const { hx, hy, tip, by } = lizard(P, F, s);

            // 등 따라 굵은 줄무늬 두 줄(등줄 + 옆줄), 꼬리까지
            P.recolor((x, y, k, g) =>
            {
                if (g !== 'body' && g !== 'tail') return null;
                const a = P.has(x, y - 1) && !P.has(x, y - 2);
                const b = P.has(x, y - 1) && P.has(x, y - 2) && !P.has(x, y - 3);

                if ((a || b) && hash(Math.floor(x / 3), 1, 8) > 0.15 && x > 9) return 'st';
                if (g === 'body' && y === Math.round(by + 0.5) && (x + 1) % 4 !== 0) return 'st';

                return null;
            });
            // 머리 뒤 작은 돌기 두 개
            P.stamp(Math.round(hx - 3), Math.round(hy - 4), [ '.x.x', 'xxxx' ], { x: 'h' }, { g: 'head', under: true });
            eye(P, hx - 0.5, hy - 1.8, 'round3', 'h');
            mouth(P, hx, Math.round(hy + 1.7), tip, 'h', F.open);
        }
    },

    // 3 토케이 게코: 하늘빛 회청색에 주황 점 촘촘, 큰 머리, 노란 눈
    tok: {
        pal: { b: '#9FB7D6', h: '#9FB7D6', t: '#9FB7D6', l: '#9FB7D6', sp: '#F08A24', eye: '#D9A53A', mi: MOUTH_IN },
        olAs: { sp: 'b' },
        draw (P, F)
        {
            const s = {
                body: { x: 21, y: 32.5, rx: 6.3, ry: 3.4 },
                head: { x: 29.6, y: 29.8, rx: 5.4, ry: 4.2, snout: 1.4, sy: 0.7 },
                tail: [ [ 14.5, 33, 2.3 ], [ 11, 34, 2 ], [ 8, 35.3, 1.5 ], [ 5.5, 36.3, 0.9 ], [ 4.5, 36.7, 0.5 ] ],
                legs: { ...legsCommon, fx: 25, bx: 18, r: 1.2 },
                tk: 0.5
            };
            const { hx, hy, tip } = lizard(P, F, s);

            // 주황 점: 2칸 간격 격자에서 고르게 촘촘히(머리·다리 포함)
            P.recolor((x, y, k, g) =>
            {
                if (g === 'eye') return null;
                // 엇갈린 격자(가로 3칸·세로 2칸)에 하나씩 → 줄이 아니라 점으로 보이게
                if (y % 2 === 0 && (x + (y % 4 === 0 ? 0 : 2)) % 3 === 0 && hash(x, y, 31) < 0.9) return 'sp';

                return null;
            });
            eye(P, hx - 1, hy - 2.2, 'slit4', 'h');
            mouth(P, hx - 0.5, Math.round(hy + 2.2), tip, 'h', F.open, 6);
        }
    },

    // 4 데이 게코: 형광 초록, 등에 빨간 점·줄, 옆구리 검은 점, 날씬한 몸
    day: {
        pal: { b: '#3CC43C', h: '#3CC43C', t: '#3CC43C', l: '#3CC43C', r: '#D8402A', k: '#1A1A1A', eye: '#C8A040', mi: MOUTH_IN },
        olAs: { k: 'b', r: 'b' },
        draw (P, F)
        {
            const s = {
                body: { x: 21.5, y: 32, rx: 6, ry: 2.6 },
                head: { x: 29.9, y: 30.4, rx: 3.6, ry: 2.6, snout: 2.4, sy: 0.6 },
                tail: [ [ 14.5, 32.4, 1.8 ], [ 10.5, 33.4, 1.5 ], [ 7, 34.8, 1.1 ], [ 4.5, 36, 0.6 ], [ 3, 36.6, 0.5 ] ],
                legs: { ...legsCommon, fx: 25.5, bx: 18, r: 0.95, kneeOut: 2 },
                tk: 0.42
            };
            const { hx, hy, tip, by } = lizard(P, F, s);
            const top = (x) => { let y = 0; while (y < 48 && !P.has(x, y)) y++; return y; };

            P.recolor((x, y, k, g) =>
            {
                if (g !== 'body' && g !== 'tail' && g !== 'head') return null;
                const t = top(x);

                // 등: 빨간 점(꼬리 시작 쪽은 빨간 줄)
                if (g !== 'head' && y === t + 1 && x >= 15 && x <= 26 && (x % 3 !== 0 || x < 16)) return 'r';
                if (g === 'body' && y === t && x % 3 === 1) return 'r';
                // 옆구리 검은 점
                if (g === 'body' && y === Math.round(by + 1) && x % 3 === 0 && x > 15 && x < 27) return 'k';
                // 코끝 → 눈 빨간 줄
                if (g === 'head' && y === t + 1 && x >= hx) return 'r';

                return null;
            });
            eye(P, hx - 1, hy - 1.6, 'round3', 'h');
            mouth(P, hx, Math.round(hy + 1.4), tip, 'h', F.open);
        }
    },

    // 5 납테일 게코: 주황·적갈에 흰 점 촘촘, 아주 큰 검은 눈, 짧고 둥근 꼬리, 긴 다리
    knob: {
        pal: { b: '#D06A3A', h: '#D06A3A', t: '#D06A3A', l: '#D06A3A', w: '#F4EDE4', eye: '#2A1C1A', mi: MOUTH_IN },
        olAs: { w: 'b', eye: 'h' },
        draw (P, F)
        {
            const s = {
                body: { x: 21.5, y: 30.5, rx: 5.8, ry: 3.2 },
                head: { x: 30.5, y: 28.4, rx: 4.6, ry: 3.6, snout: 1, sy: 0.7 },
                // 짧고 둥근 꼬리 + 끝의 작은 혹
                tail: [ [ 16, 31, 2.6 ], [ 13.5, 31.8, 2.7 ], [ 12, 32.5, 1.6 ], [ 10.6, 33, 1.1 ] ],
                legs: { ...legsCommon, fx: 26, bx: 18, r: 1, kneeOut: 2.5, top: 32.5 }
            };
            const { hx, hy, tip } = lizard(P, F, s);

            P.ellipse(9.6 + F.dx * 0.3, 32.6 + F.dy * 0.3, 1.4, 1.3, 't', { g: 'tail' });
            P.recolor((x, y, k, g) =>
            {
                if (g === 'eye' || g === 'far') return null;
                if ((x * 3 + y * 5) % 7 === 0 || ((x * 3 + y * 5) % 7 === 3 && hash(x, y, 50) < 0.5)) return 'w';

                return null;
            });
            eye(P, hx - 2, hy - 2.8, 'big5', 'h');
            mouth(P, hx + 1, Math.round(hy + 2), tip, 'h', F.open, 3);
        }
    },

    // 6 차화 게코: 갈색·이끼색 얼룩, 흰 조각, 둥글게 말린 꼬리
    cha: {
        pal: { b: '#6B4A2E', h: '#6B4A2E', t: '#6B4A2E', l: '#6B4A2E', m: '#7C7A44', w: '#D8D2BE', eye: '#A89A58', mi: MOUTH_IN },
        olAs: { w: 'b', m: 'b' },
        draw (P, F)
        {
            const s = {
                body: { x: 22.5, y: 32, rx: 6.5, ry: 3.5 },
                head: { x: 30.6, y: 29.8, rx: 4.6, ry: 3.6, snout: 1.6 },
                tail: [ [ 16.5, 32.6, 2.4 ], [ 14, 33.6, 2 ] ],
                legs: { ...legsCommon, fx: 26.5, bx: 19, r: 1.2 }
            };
            const { hx, hy, tip } = lizard(P, F, s);
            // 말린 꼬리: 뒤로 가다가 위로 돌돌 말림
            const pts = [];
            const cx = 12.4 + F.dx * 0.5;
            const cy = 31.6 + F.dy * 0.5;

            for (let i = 0; i <= 14; i++)
            {
                const a = Math.PI * 0.45 + i / 14 * Math.PI * 1.75;
                const rr = 3.4 - i * 0.14;

                pts.push([ cx + Math.cos(a) * rr * 1.05, cy + Math.sin(a) * rr, 1.7 - i * 0.08 ]);
            }

            P.stroke([ [ 15.5, 33.6 + F.dy * 0.6, 2 ], ...pts ], 't', { g: 'tail' });
            P.recolor((x, y, k, g) =>
            {
                if (g === 'eye' || g === 'far') return null;
                const n = noise(x / 2.6, y / 2.2, 61);

                if (n > 0.62) return 'm';
                if (g !== 'head' && noise(x / 2.2, y / 1.6, 62) > 0.78 && y < 34) return 'w';

                return null;
            });
            eye(P, hx - 0.5, hy - 1.8, 'round3', 'h');
            mouth(P, hx, Math.round(hy + 1.8), tip, 'h', F.open);
        }
    },

    // 7 리키에너스(전설): 이끼 초록에 분홍·적갈 가로 띠, 거대하고 두꺼운 몸, 짧은 꼬리
    lea: {
        pal: { b: '#6E8A3A', h: '#6E8A3A', t: '#6E8A3A', l: '#6E8A3A', bd: '#C6766E', eye: '#C8B048', mi: MOUTH_IN },
        olAs: { bd: 'b' },
        thick: [ 'body' ],
        draw (P, F)
        {
            const s = {
                body: { x: 21.5, y: 30.3, rx: 8.8, ry: 4.9 },
                head: { x: 32.2, y: 28, rx: 5.8, ry: 4.3, snout: 2, sy: 0.7 },
                tail: [ [ 12.5, 31, 4 ], [ 9, 32.6, 3.2 ], [ 6.5, 34.2, 2 ], [ 5.2, 35, 1 ] ],
                tk: 0.45,
                legs: { ...legsCommon, fx: 27, bx: 16.5, r: 1.9, toes: 3, top: 33.5, kneeOut: 1.5 }
            };
            const { hx, hy, tip } = lizard(P, F, s);

            // 몸을 가로지르는 띠(옆에서 보면 세로 띠), 가장자리는 조금 들쭉날쭉
            P.recolor((x, y, k, g) =>
            {
                if (g !== 'body' && g !== 'tail') return null;
                const w = (x + Math.round(noise(x / 2, y / 2, 71) * 2)) % 6;

                if (x > 9 && x < 30 && w < 2) return 'bd';

                return null;
            });
            P.recolor((x, y, k, g) => (g === 'head' && y < hy - 1 && (x + y) % 5 === 0 ? 'bd' : null));
            eye(P, hx - 0.5, hy - 2.2, 'round4', 'h');
            mouth(P, hx - 1, Math.round(hy + 2.6), tip, 'h', F.open, 6);
        }
    },

    // 8 비어디드 드래곤: 거의 흰 크림, 턱 밑과 옆구리에 가시 돌기, 넓적한 몸
    bea: {
        pal: { b: '#EDE6D6', h: '#EDE6D6', t: '#EDE6D6', l: '#EDE6D6', sp: '#CBB894', eye: '#5A3E24', mi: MOUTH_IN },
        draw (P, F)
        {
            const s = {
                body: { x: 21, y: 33, rx: 6.5, ry: 3 },
                head: { x: 28.8, y: 31, rx: 4.2, ry: 3, snout: 1.8, sy: 0.55 },
                tail: [ [ 13.5, 33.6, 2.1 ], [ 10, 34.8, 1.6 ], [ 6.8, 36, 1 ], [ 4.5, 36.8, 0.5 ] ],
                legs: { ...legsCommon, fx: 25.5, bx: 17.5, r: 1.2, claw: 'sp' },
                tk: 0.42
            };
            const { hx, hy, tip, bx, by } = lizard(P, F, s);
            const X = Math.round(hx);
            const Y = Math.round(hy);

            // 턱수염: 턱 밑 주머니 + 아래로 뾰족한 가시
            P.poly([ [ X - 3.5, Y + 1 ], [ X + 2.5, Y + 2 ], [ X + 0.5, Y + 4.2 ], [ X - 3, Y + 4.2 ] ], 'sp', { g: 'head' });
            P.stamp(X - 4, Y + 4, [ 'x.x.x.', '.x.x..' ], { x: 'sp' }, { g: 'head' });
            // 머리 뒤 가시
            P.stamp(X - 3, Y - 4, [ 'x.x', 'xxx' ], { x: 'sp' }, { g: 'head', under: true });
            // 옆구리 가시 줄(몸 가운데 높이, 2칸마다) + 등 가장자리 작은 돌기
            const fy = Math.round(by + 0.6);

            for (let x = Math.round(bx - 6); x <= Math.round(bx + 5); x += 2) P.set(x, fy, 'sp', { t: DARK, g: 'body' });
            for (let x = Math.round(bx - 6); x <= Math.round(bx + 5); x += 2)
            {
                let y = 0;

                while (y < 48 && !P.has(x, y)) y++;
                P.set(x, y - 1, 'sp', { g: 'body' });
            }

            P.recolor((x, y, k, g) => (g === 'tail' && x % 3 === 0 && P.has(x, y - 1) && !P.has(x, y - 2) ? [ 'sp', BASE ] : null));
            eye(P, hx - 0.5, hy - 1.6, 'round3', 'h');
            mouth(P, hx, Math.round(hy + 1.3), tip, 'h', F.open, 5);
        }
    },

    // 9 블루텅 스킨크: 주황·검정 굵은 가로 띠, 연한 머리, 매끈한 비늘, 짧은 다리. 공격 때 파란 혀
    btg: {
        pal: { b: '#C9762E', h: '#D9B89A', t: '#C9762E', l: '#C9762E', k: '#1E1E1E', tg: '#3D5BD9', eye: '#2E2018', mi: '#3D5BD9' },
        olAs: { k: 'b', tg: 'tg' },
        draw (P, F)
        {
            const s = {
                body: { x: 21, y: 34, rx: 7.4, ry: 2.9 },
                head: { x: 30, y: 33.2, rx: 3.8, ry: 2.7, snout: 1.3, sy: 0.7 },
                tail: [ [ 12, 34.6, 2.5 ], [ 8.5, 35.7, 1.9 ], [ 6, 36.6, 1.1 ], [ 4.8, 37, 0.5 ] ],
                tk: 0.5,
                legs: { ...legsCommon, fx: 26, bx: 16, r: 0.85, kneeOut: 1, toes: 1, top: 36 }
            };
            const { hx, hy, tip } = lizard(P, F, s);

            // 굵은 띠: 3칸 주황 / 3칸 검정 (다리 빼고)
            P.recolor((x, y, k, g) => ((g === 'body' || g === 'tail') && x < hx - 3 && Math.floor((x + 1) / 3) % 2 === 0 ? 'k' : null));
            eye(P, hx - 0.5, hy - 1.4, 'dot2', 'h');
            const my = Math.round(hy + 1.2);

            mouth(P, hx, my, tip, 'h', F.open, 4);
            // 파란 혀: 공격 때 크게 내밂
            if (F.open) P.stamp(tip, my, [ 'tttt', 'ttt.' ], { t: [ 'tg', BASE ] }, { g: 'head' });
        }
    },

    // 10 베일드 카멜레온: 연두·초록에 주황·갈색 세로 띠, 높은 투구 머리, 돌출된 눈, 말린 꼬리. 공격 때 혀를 길게
    vei: {
        pal: { b: '#6FBF7A', h: '#6FBF7A', t: '#6FBF7A', l: '#6FBF7A', bd: '#C8813A', eye: '#B8D85A', tg: '#E8909A', mi: MOUTH_IN },
        olAs: { bd: 'b', tg: 'tg', eye: 'h' },
        draw (P, F)
        {
            const bx = 20 + F.dx;
            const by = 31 + F.dy - F.br * 0.5;
            const hx = 28.5 + F.dx + F.hx;
            const hy = 29.6 + F.dy + F.hy;
            const L = { fx: 24, bx: 16.5, r: 0.9, toes: 1, spread: 2, kneeOut: 1, top: 33.8, F };

            fourLegs(P, 'l', 'far', L);
            // 말린 꼬리: 몸 뒤에서 아래로 돌돌
            const pts = [ [ bx - 5, by + 1, 1.8 ] ];
            const cx = 11.2 + F.dx * 0.4;
            const cy = 34.6 + F.dy * 0.5;

            for (let i = 0; i <= 14; i++)
            {
                const a = -Math.PI * 0.55 - i / 14 * Math.PI * 1.7;
                const rr = 3 - i * 0.12;

                pts.push([ cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1.4 - i * 0.07 ]);
            }

            P.stroke(pts, 't', { g: 'tail' });
            // 옆으로 납작하고 높은 몸
            P.ellipse(bx, by, 6.4, 3.9 + F.br * 0.5, 'b', { g: 'body' });
            P.stroke([ [ bx + 4, by - 0.5, 3 ], [ hx - 1, hy + 0.5, 2.6 ] ], 'b', { g: 'body' });
            // 투구(높은 볏) → 머리 → 주둥이
            P.poly([ [ hx - 4.5, hy + 0.5 ], [ hx - 3, hy - 5.8 ], [ hx - 1, hy - 5.2 ], [ hx + 2.6, hy - 1.5 ], [ hx + 1, hy + 1 ] ], 'h', { g: 'head' });
            P.ellipse(hx, hy, 4, 3.2, 'h', { g: 'head' });
            P.ellipse(hx + 2.8, hy + 0.8, 2.4, 2, 'h', { g: 'head' });
            // 등 볏(톱니)
            for (let x = Math.round(bx - 5); x <= Math.round(bx + 4); x += 2)
            {
                let y = 0;

                while (y < 48 && !P.has(x, y)) y++;
                P.set(x, y - 1, 'b', { g: 'body' });
            }

            fourLegs(P, 'l', 'near', L);
            // 세로 띠
            P.recolor((x, y, k, g) => (g === 'body' && (x + 1) % 4 === 0 && x < hx - 3 ? 'bd' : null));
            P.recolor((x, y, k, g) => (g === 'head' && y < hy - 2 && (x + y) % 4 === 0 ? 'bd' : null));
            // 돌출된 원뿔 눈: 둥근 비늘 덩이 + 작은 눈동자
            const ex = Math.round(hx + 0.4);
            const ey = Math.round(hy - 2.2);

            P.stamp(ex - 1, ey - 1, [ '.ddd.', 'dllld', 'dleep', 'deeed', '.ddd.' ], { d: [ 'eye', DARK ], l: [ 'eye', LIGHT ], e: [ 'eye', BASE ], p: [ 'eye', OUT ] }, { g: 'eye' });
            P.set(ex + 3, ey, 'white', { t: BASE, g: 'eye' }); // 눈동자 옆 반짝임
            const my = Math.round(hy + 2);
            const tip = Math.round(hx + 5.2);

            mouth(P, hx, my, tip, 'h', 0, 4);
            // 공격: 혀를 길게(칸 끝까지) 뻗고 끝은 둥근 혹
            if (F.open)
            {
                P.stroke([ [ tip, my, 0.6 ], [ 45, my - 1, 0.6 ] ], 'tg', { g: 'tongue', t: BASE });
                P.ellipse(45.5, my - 1, 1.6, 1.6, 'tg', { g: 'tongue' });
            }
        }
    },

    // 11 뿔도마뱀: 회갈·황토에 짙은 반점, 머리 뒤 뿔, 납작하고 둥근 몸, 가시
    hor: {
        pal: { b: '#9A8A6E', h: '#9A8A6E', t: '#9A8A6E', l: '#9A8A6E', d: '#4A3E30', hn: '#D8CBA8', eye: '#3A2E22', mi: MOUTH_IN },
        olAs: { d: 'b', hn: 'b' },
        draw (P, F)
        {
            const s = {
                body: { x: 20.5, y: 33.4, rx: 8.2, ry: 3.3 },
                head: { x: 29.5, y: 31.8, rx: 3.6, ry: 2.8, snout: 0.8, sy: 0.7 },
                tail: [ [ 13, 34, 1.9 ], [ 10, 35.2, 1.3 ], [ 7.6, 36.2, 0.8 ], [ 6.4, 36.6, 0.5 ] ],
                legs: { ...legsCommon, fx: 25.5, bx: 16.5, r: 1.1, top: 35.5 },
                tk: 0.7
            };
            const { hx, hy, tip, bx, by } = lizard(P, F, s);

            // 짙은 반점: 등 위 2줄로 나란히(2×2 덩이 + 뒤쪽 밝은 테)
            const spots = [ [ -5, -2 ], [ -1, -2.5 ], [ 3, -2 ], [ -6.5, 0.5 ], [ -2.5, 0 ], [ 1.5, 0.3 ] ];

            for (const [ ox, oy ] of spots)
            {
                const sx = Math.round(bx + ox);
                const sy = Math.round(by + oy);

                P.stamp(sx - 1, sy, [ 'ldd', 'ldd' ], { d: [ 'd', BASE ], l: [ 'hn', BASE ] }, { g: 'body', only: (k, g) => g === 'body' });
            }

            // 뿔 왕관: 머리 뒤로 부챗살처럼 뻗은 뾰족한 뿔 5개(사이가 비어 하나하나 보이게)
            P.stamp(Math.round(hx - 6), Math.round(hy - 6), [
                '..x.x...',
                'x..x.x..',
                '.x.xxx.x',
                '..xxxxx.'
            ], { x: [ 'hn', LIGHT ] }, { g: 'horn', under: true });
            // 옆구리 가시(아래 가장자리) + 등 가시
            for (let x = Math.round(bx - 7); x <= Math.round(bx + 6); x += 2)
            {
                let y = 47;

                while (y > 0 && !(P.has(x, y) && P.grp(x, y) === 'body')) y--;
                // 옆 가시: 몸 아래 가장자리에서 바깥(아래 뒤쪽)으로 삐죽
                if (y > 0 && !P.has(x - 1, y + 1)) P.set(x - 1, y + 1, 'hn', { g: 'spk', t: BASE });
                let t = 0;

                while (t < 48 && !P.has(x, t)) t++;
                if (x % 4 === 0) P.set(x, t - 1, 'hn', { g: 'spk' });
            }

            eye(P, hx - 0.5, hy - 1.4, 'round3', 'h');
            mouth(P, hx, Math.round(hy + 1.3), tip, 'h', F.open, 3);
        }
    },

    // 12 사바나 모니터(전설): 회갈·모래색에 연한 둥근 고리 무늬, 길고 굵은 꼬리, 큰 몸
    mon: {
        pal: { b: '#8E8676', h: '#8E8676', t: '#8E8676', l: '#8E8676', rg: '#B9AE96', eye: '#3A3226', tg: '#C86A7A', mi: MOUTH_IN },
        olAs: { rg: 'b' },
        thick: [ 'body' ],
        draw (P, F)
        {
            const s = {
                body: { x: 22, y: 31, rx: 8, ry: 4.4 },
                head: { x: 33, y: 28.6, rx: 4, ry: 2.9, snout: 2.4, sy: 0.6 },
                tail: [ [ 13.5, 32, 3.4 ], [ 9.5, 33.6, 2.8 ], [ 6, 35.2, 2 ], [ 3.5, 36.4, 1.1 ], [ 2.4, 36.8, 0.5 ] ],
                tk: 0.5,
                legs: { ...legsCommon, fx: 26.5, bx: 16.5, r: 1.6, toes: 3, top: 34, kneeOut: 2, claw: 'rg' }
            };
            const { hx, hy, tip } = lizard(P, F, s);

            // 연한 둥근 고리: 엇갈린 격자(가로 7·세로 5)를 중심으로 마름모 고리(가운데는 바탕색, 고리끼리 떨어지게)
            P.recolor((x, y, k, g) =>
            {
                if (g !== 'body' && g !== 'tail') return null;
                const row = Math.round((y - 3) / 5);
                const sh = (row % 2) * 3.5;
                const cx = Math.round((x - sh) / 7) * 7 + Math.round(sh);
                const d = Math.abs(x - cx) + Math.abs(y - (row * 5 + 3));

                return d === 2 && y < 35 ? 'rg' : null;
            });
            eye(P, hx - 0.5, hy - 1.4, 'round3', 'h');
            mouth(P, hx, Math.round(hy + 1.3), tip, 'h', F.open, 6);
            // 혀 날름(대기1)
            if (F.br) P.stamp(tip + 1, Math.round(hy + 1.3), [ 'tt.t', '..t.' ], { t: [ 'tg', BASE ] }, { g: 'tongue' });
        }
    },

    // 13 콘스네이크: 주황에 붉은 안장 무늬(흰 테두리), 가늘고 긴 몸, 빨간 눈
    corn: {
        pal: { b: '#E86A2E', h: '#E86A2E', s: '#D23E1E', w: '#F6E2C8', eye: '#D8202A', mi: MOUTH_IN },
        olAs: { s: 'b', w: 'b' },
        draw (P, F)
        {
            const ph = F.br ? Math.PI * 0.5 : 0;
            // 바닥을 기는 S자 몸 + 들어 올린 머리
            const hx = 30.5 + F.dx + F.hx * 1.5;
            const hy = 31.6 + F.dy + F.hy;
            const pts = [];

            for (let x = 10; x <= 25; x += 1)
            {
                const r = x < 14 ? 0.5 + (x - 10) * 0.32 : 1.75;

                pts.push([ x + (x > 14 ? F.dx * (x - 14) / 11 : 0), 36.9 + Math.sin(x / 3.2 + ph) * 1.3 * (x < 22 ? 1 : (25 - x) / 3), r ]);
            }

            pts.push([ 27 + F.dx, 35.5 + F.dy * 0.5, 1.7 ], [ hx - 3, hy + 1.6, 1.6 ]);
            P.stroke(pts, 'b', { g: 'body' });
            P.ellipse(hx, hy, 2.9, 2, 'h', { g: 'head' });
            P.ellipse(hx + 1.8, hy + 0.4, 1.8, 1.5, 'h', { g: 'head' });
            // 안장 무늬: 붉은 덩이 + 흰 테두리(위쪽 2/3)
            P.recolor((x, y, k, g) =>
            {
                if (g !== 'body') return null;
                let t = y;

                while (P.has(x, t - 1)) t--;
                if (y - t > 2) return null;
                const m = (x + 1) % 5;

                if (m >= 1 && m <= 3 && y - t <= 2) return x > 13 ? 's' : null;
                if (x > 13) return 'w';

                return null;
            });
            P.recolor((x, y, k, g) => (g === 'head' && y < hy - 0.5 && (x % 3 === 0) ? 's' : null));
            const tip = Math.round(hx + 3.6);

            eye(P, hx - 0.2, hy - 1.2, 'dot2', 'h');
            mouth(P, hx, Math.round(hy + 1), tip, 'h', F.open, 3);
        }
    },

    // 14 볼파이톤: 레몬 노랑에 흰 물결 띠, 두껍고 짧은 몸, 대기 때 둥글게 말려 있음
    bal: {
        pal: { b: '#F4D23A', h: '#F4D23A', w: '#F8F0D8', eye: '#2A2016', mi: MOUTH_IN },
        olAs: { w: 'b' },
        sep: [ 'c1', 'c2', 'c3', 'head' ],
        draw (P, F)
        {
            const up = F.br * 0.5;
            const strike = F.open;

            // 똬리 3층(아래가 가장 넓다)
            P.ellipse(21 + F.dx * 0.3, 36, 10.4, 3, 'b', { g: 'c1' });
            P.ellipse(20.5 + F.dx * 0.5, 32.4 + F.dy * 0.5 - up * 0.5, 8.8, 2.8, 'b', { g: 'c2' });
            P.ellipse(20 + F.dx * 0.7, 29 + F.dy - up, 6.6, 2.6 + up * 0.5, 'b', { g: 'c3' });
            // 꼬리 끝(앞쪽 아래로 삐죽)
            P.stroke([ [ 30, 37.6, 1.2 ], [ 32.5, 38.2, 0.5 ] ], 'b', { g: 'c1' });
            // 머리: 꼭대기 똬리 위(공격 땐 앞으로 쭉 뻗음)
            const hx = strike ? 37.5 : 27.5 + F.dx + F.hx;
            const hy = strike ? 29.4 : 26.4 + F.dy + F.hy - up;

            if (strike) P.stroke([ [ 25, 29, 2 ], [ 31, 29.4, 1.9 ], [ hx - 2, hy + 0.4, 1.8 ] ], 'b', { g: 'c3' });
            else P.stroke([ [ 24.5, 28.2 + F.dy - up, 1.8 ], [ hx - 1.5, hy + 0.5, 1.7 ] ], 'b', { g: 'c3' });
            P.ellipse(hx, hy, 2.8, 2, 'h', { g: 'head' });
            P.ellipse(hx + 1.6, hy + 0.5, 1.8, 1.5, 'h', { g: 'head' });
            // 흰 물결 띠: 몸을 가로지르는 구불구불한 띠
            P.recolor((x, y, k, g) =>
            {
                if (![ 'c1', 'c2', 'c3' ].includes(g)) return null;
                const off = { c1: 0, c2: 2, c3: 1 }[g];
                const m = (x + off + Math.round(Math.sin(y * 1.4) * 1)) % 6;

                return m === 0 || (m === 1 && hash(x, y, 141) < 0.5) ? 'w' : null;
            });
            P.recolor((x, y, k, g) => (g === 'head' && y < hy - 0.5 && x < hx ? 'w' : null));
            const tip = Math.round(hx + 3.4);

            eye(P, hx, hy - 1, 'dot2', 'h');
            mouth(P, hx, Math.round(hy + 1), tip, 'h', F.open, 3);
        }
    },

    // 15 설카타 육지거북: 황갈·모래색 돔 등껍질, 육각 판마다 겹 줄, 판 경계 진갈, 굵은 비늘 다리
    sul: {
        pal: { b: '#B08A5A', e: '#6A4A2A', sk: '#C9A878', eye: '#2A1E14', mi: MOUTH_IN },
        olAs: { e: 'b' },
        draw (P, F)
        {
            const up = F.br;
            const sx = F.dx * 0.5;
            const sy = F.dy;
            const cy = 34.5 + sy;
            const hx = 33.5 + F.dx + F.hx * 1.2;
            const hy = 33.5 + F.dy + F.hy * 0.5;

            // 먼 다리
            P.stroke([ [ 29 + sx, cy, 1.6 ], [ 30.5, 38, 1.6 ] ], 'sk', { g: 'far' });
            P.stroke([ [ 16 + sx, cy, 1.6 ], [ 17, 38, 1.6 ] ], 'sk', { g: 'far' });
            // 목·머리·꼬리
            P.stroke([ [ 29 + sx, cy - 0.5, 2 ], [ hx - 2, hy + 0.3, 1.8 ] ], 'sk', { g: 'neck' });
            P.ellipse(hx, hy, 3, 2.4, 'sk', { g: 'head' });
            P.ellipse(hx + 1.5, hy + 0.5, 1.8, 1.8, 'sk', { g: 'head' });
            P.stroke([ [ 12.6 + sx, cy + 0.5, 1 ], [ 10.6 + sx, cy + 1.5, 0.5 ] ], 'sk', { g: 'neck' });
            // 돔 등껍질 + 아래 가장자리 판 줄
            const scx = 21.5 + sx;
            const top = cy - 9 - up * 0.5;

            P.ellipse(scx, cy, 10, cy - top, 'b', { g: 'shell' });
            for (let y = Math.ceil(cy); y < 48; y++) for (let x = 0; x < 48; x++) if (P.grp(x, y) === 'shell') P.clear(x, y);
            P.rect(Math.round(scx - 9.5), Math.round(cy), 20, 1, 'b', { g: 'shell' });
            // 판: 위 줄(등판 3개) + 옆 줄(옆판 4개), 판 사이 경계는 진갈, 판 안에 겹 줄
            const C = [ [ scx - 4.6, cy - 6.6 ], [ scx, cy - 7.4 ], [ scx + 4.6, cy - 6.6 ], [ scx - 7.4, cy - 2.2 ], [ scx - 2.7, cy - 2.6 ], [ scx + 2.3, cy - 2.6 ], [ scx + 7, cy - 2.2 ] ];

            P.recolor((x, y, k, g) =>
            {
                if (g !== 'shell') return null;
                const px = x + 0.5;
                const py = y + 0.5;

                if (y >= Math.round(cy)) return (x - Math.round(scx)) % 3 === 0 ? [ 'e', BASE ] : null;
                const ds = C.map(([ a, b ]) => Math.hypot((px - a) * 0.95, (py - b) * 1.25)).sort((a, b) => a - b);

                if (ds[1] - ds[0] < 1.05) return [ 'e', BASE ];
                if (ds[0] > 1.6 && ds[0] < 2.6) return [ 'b', DARK ];

                return null;
            });
            // 가까운 다리: 굵은 기둥 + 비늘
            P.stroke([ [ 27 + sx, cy, 1.9 ], [ 28.5, 37.8, 1.9 ] ], 'sk', { g: 'leg' });
            P.stroke([ [ 15 + sx, cy, 1.9 ], [ 15, 37.8, 1.9 ] ], 'sk', { g: 'leg' });
            P.recolor((x, y, k, g) => (g === 'leg' && (x + y) % 2 === 0 && hash(x, y, 151) < 0.6 ? [ 'sk', LIGHT ] : null));
            const tip = Math.round(hx + 3.2);

            eye(P, hx, hy - 1, 'dot2', 'sk');
            mouth(P, hx, Math.round(hy + 1.2), tip, 'sk', F.open, 3);
        }
    },

    // 16 악어(전설): 회갈·올리브, 꼬리에 짙은 가로 띠, 등 울퉁불퉁 비늘판, 길쭉한 주둥이와 이빨, 긴 꼬리
    croc: {
        pal: { b: '#6E6A52', h: '#6E6A52', t: '#6E6A52', l: '#6E6A52', bd: '#3E3A2E', tooth: '#F2ECD8', eye: '#D8B040', mi: MOUTH_IN },
        olAs: { bd: 'b', tooth: 'h' },
        thick: [ 'body' ],
        draw (P, F)
        {
            const s = {
                body: { x: 21.5, y: 34.2, rx: 8, ry: 3.2 },
                head: { x: 30.5, y: 33.4, rx: 3.6, ry: 2.6, snout: 0 },
                tail: [ [ 13, 34.8, 2.7 ], [ 9, 35.8, 2.2 ], [ 5.5, 36.6, 1.5 ], [ 3, 37.2, 0.9 ], [ 1.8, 37.4, 0.5 ] ],
                tk: 0.55,
                legs: { ...legsCommon, fx: 26.5, bx: 16, r: 1.3, top: 36.5, kneeOut: 2, claw: 'bd' }
            };
            const { hx, hy } = lizard(P, F, s);
            const X = hx;
            const Y = hy;
            const tip = Math.round(X + 8);

            // 길쭉한 주둥이(위턱·아래턱), 공격 때 쩍 벌림
            if (F.open)
            {
                P.stroke([ [ X + 1, Y - 0.2, 1.8 ], [ X + 7.6, Y - 3, 1 ] ], 'h', { g: 'head' });
                P.stroke([ [ X + 1, Y + 1.6, 1.4 ], [ X + 7.6, Y + 2.6, 0.9 ] ], 'h', { g: 'head' });
                P.poly([ [ X + 1, Y + 0.6 ], [ X + 8, Y - 1.6 ], [ X + 8, Y + 1.4 ] ], 'mi', { g: 'head', t: BASE });
                for (let i = 2; i <= 6; i += 2)
                {
                    P.set(X + i, Y - 0.2 - i * 0.33 + 1, 'tooth', { t: BASE, g: 'tooth' });
                    P.set(X + i + 1, Y + 1 + i * 0.12, 'tooth', { t: BASE, g: 'tooth' });
                }
            }
            else
            {
                P.stroke([ [ X + 1, Y + 0.2, 2.2 ], [ X + 7.6, Y + 0.8, 1.3 ] ], 'h', { g: 'head' });
                const my = Math.round(Y + 0.9);

                for (let x = Math.round(X); x < tip; x++) P.set(x, my, 'h', { t: OUT, g: 'head' });
                // 이빨: 입선 위아래로 엇갈려 삐죽
                for (let x = Math.round(X + 2); x < tip - 1; x += 2) P.set(x, my + ((x / 2) % 2 ? 1 : -1), 'tooth', { t: BASE, g: 'tooth' });
                P.set(tip - 1, my - 2, 'h', { g: 'head' }); // 콧구멍 혹
            }

            // 등 비늘판: 2칸마다 볼록, 꼬리엔 짙은 띠
            for (let x = 7; x <= Math.round(X); x += 2)
            {
                let y = 0;

                while (y < 48 && !P.has(x, y)) y++;
                if (y < 48 && [ 'body', 'tail' ].includes(P.grp(x, y))) P.set(x, y - 1, 'b', { g: P.grp(x, y), t: x % 4 ? LIGHT : DARK });
            }

            P.recolor((x, y, k, g) => (g === 'tail' && x < 15 && (x + 1) % 4 < 2 ? 'bd' : null));
            P.recolor((x, y, k, g) => (g === 'body' && hash(x, y, 161) < 0.12 ? [ 'b', DARK ] : null));
            // 머리 위 볼록한 눈
            P.stamp(Math.round(X - 1), Math.round(Y - 3.4), [ '.hh.', 'hlep', '.dd.' ], { h: [ 'h', -1 ], l: [ 'eye', LIGHT ], e: [ 'eye', BASE ], p: [ 'eye', OUT ], d: [ 'h', DARK ] }, { g: 'head' });
        }
    }
};
