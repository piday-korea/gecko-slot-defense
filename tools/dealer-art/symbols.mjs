// 슬롯 심볼 8종: 계열 대표 동물의 얼굴·실루엣. 칸 32×24(릴 그림 자리 비율과 비슷), 딜러와 같은 그림체.
// 게코 = 레오파드 얼굴, 도마뱀 = 비어디드 드래곤 얼굴(턱수염), 뱀 = 콘스네이크 S자, 카멜레온 = 투구 머리,
// 거북 = 설카타 돔 등껍질, 전설 = 악어 얼굴 + 금색 테두리, 크레 와일드 = 크레 얼굴 + 반짝임, 알 = 점박이 알
import { BASE, LIGHT, DARK, OUT, hash, eye } from './parts.mjs';

const W = 32;
const H = 24;
const MOUTH_IN = '#9A3A48';

// 반짝임(+ 모양 4방향 빛), 외곽선 없이 마지막에 Bitmap에 직접 찍는다
function sparkle (bmp, x, y, big)
{
    const c = [ 255, 255, 255 ];
    const y2 = [ 255, 236, 140 ];

    bmp.set(x, y, c);
    for (const [ dx, dy ] of [ [ 1, 0 ], [ -1, 0 ], [ 0, 1 ], [ 0, -1 ] ]) bmp.set(x + dx, y + dy, y2);
    if (big) for (const [ dx, dy ] of [ [ 2, 0 ], [ -2, 0 ], [ 0, 2 ], [ 0, -2 ] ]) bmp.set(x + dx, y + dy, y2);
}

// 입선: (x0 → x1, y), 끝은 위로 살짝(웃는 입)
function smile (P, x0, x1, y, key)
{
    for (let x = x0; x <= x1; x++) if (P.has(x, y)) P.set(x, y, key, { t: OUT });
    if (P.has(x1 + 1, y - 1)) P.set(x1 + 1, y - 1, key, { t: OUT });
}

export const SYMBOLS = {
    // 게코: 레오파드 게코 얼굴(주황, 오돌토돌, 졸린 눈꺼풀, 웃는 입)
    gk: {
        w: W, h: H,
        pal: { b: '#F28A1E', lt: '#F7B040', eye: '#5A4632' },
        olAs: { lt: 'b', eye: 'b' },
        draw (P)
        {
            P.ellipse(6, 20, 9, 6, 'b'); // 어깨·몸
            P.ellipse(16, 11.5, 10, 7.5, 'b');
            P.ellipse(24, 13.5, 7, 5.6, 'b');
            P.recolor((x, y) => (y < 17 && hash(x, y, 7) < 0.14 && (x + y) % 2 ? [ 'lt', LIGHT ] : null));
            P.recolor((x, y) => (y > 18 && hash(x, y, 8) < 0.2 ? [ 'b', DARK ] : null));
            // 졸린 눈: 볼록한 눈꺼풀 아래 가는 눈
            P.stamp(16, 3, [ '..llll..', '.lbbbbl.', 'lbbbbbbl', 'kkkkkkkk', 'dwllppld', '.dddddd.' ], { l: [ 'lt', LIGHT ], b: [ 'b', BASE ], k: [ 'b', OUT ], e: [ 'eye', BASE ], p: [ 'eye', OUT ], d: [ 'eye', DARK ], w: [ 'white', BASE ] });
            smile(P, 14, 29, 15, 'b');
            P.set(29, 11, 'b', { t: OUT }); // 콧구멍
        }
    },

    // 도마뱀: 비어디드 드래곤 얼굴(크림, 세모 머리, 가시 턱수염, 머리 뒤 가시)
    lz: {
        w: W, h: H,
        pal: { b: '#EDE6D6', sp: '#B9A47E', eye: '#5A3E24' },
        olAs: { eye: 'b' },
        draw (P)
        {
            P.poly([ [ 1, 12 ], [ 12, 5 ], [ 23, 6.5 ], [ 31, 12 ], [ 30, 15.5 ], [ 16, 16 ], [ 2, 18 ] ], 'b');
            P.ellipse(4, 20, 7, 5, 'b');
            // 턱수염: 넓은 주머니 + 가시
            P.poly([ [ 6, 14.5 ], [ 27, 15 ], [ 22, 20.5 ], [ 9, 21 ] ], 'sp');
            P.stamp(7, 20, [ 'x.x.x.x.x.x.x', '.x...x...x...' ], { x: 'sp' });
            P.stamp(24, 16, [ 'x.', '.x', 'x.' ], { x: 'sp' });
            // 머리 뒤·눈 위 가시
            P.stamp(3, 6, [ '..x...x', '.xx..xx', 'xxx.xxx' ], { x: 'sp' }, { under: true });
            P.stamp(14, 3, [ 'x.x.x', 'xxxxx' ], { x: 'sp' }, { under: true });
            eye(P, 17, 8, 'round3', 'b');
            smile(P, 15, 29, 14, 'b');
            P.set(29, 11, 'b', { t: OUT });
        }
    },

    // 뱀: 콘스네이크 S자 몸 + 들어 올린 머리, 붉은 안장, 빨간 눈, 갈라진 혀
    sn: {
        w: W, h: H,
        pal: { b: '#E86A2E', s: '#D23E1E', w: '#F6E2C8', eye: '#D8202A', tg: '#D8202A' },
        olAs: { s: 'b', w: 'b', tg: 'tg' },
        draw (P)
        {
            const pts = [];

            for (let i = 0; i <= 30; i++)
            {
                const a = i / 30;
                const x = 2 + a * 19;
                const y = 18.5 + Math.sin(a * Math.PI * 2.2) * 2.6;

                pts.push([ x, y, a < 0.15 ? 0.6 + a * 10 : 2.2 ]);
            }

            pts.push([ 22, 13, 2.2 ], [ 21.5, 8.5, 2.1 ]);
            P.stroke(pts, 'b', { g: 'body' });
            P.ellipse(23.5, 6.8, 3.8, 2.8, 'b', { g: 'head' });
            P.ellipse(26.5, 7.4, 2.6, 2.1, 'b', { g: 'head' });
            P.recolor((x, y, k, g) =>
            {
                if (g !== 'body') return null;
                const m = (x + y + 40) % 6;

                if (m >= 1 && m <= 3) return 's';
                if (m === 0 || m === 4) return 'w';

                return null;
            });
            P.recolor((x, y, k, g) => (g === 'head' && y < 6 && x % 3 === 0 ? 's' : null));
            eye(P, 23, 5, 'dot2', 'b');
            smile(P, 23, 28, 8, 'b');
            // 갈라진 혀
            P.stamp(29, 8, [ 'tt.', '..t', '.t.' ], { t: [ 'tg', BASE ] }, { g: 'tongue' });
        }
    },

    // 카멜레온: 높은 투구 머리 + 돌출된 원뿔 눈 + 말린 꼬리
    ch: {
        w: W, h: H,
        pal: { b: '#6FBF7A', bd: '#C8813A', eye: '#6FBF7A' },
        olAs: { bd: 'b' },
        draw (P)
        {
            // 말린 꼬리(왼쪽 아래)
            const pts = [];

            for (let i = 0; i <= 16; i++)
            {
                const a = -Math.PI * 0.2 - i / 16 * Math.PI * 1.8;
                const rr = 4 - i * 0.16;

                pts.push([ 6 + Math.cos(a) * rr, 17.5 + Math.sin(a) * rr, 1.8 - i * 0.07 ]);
            }

            P.stroke([ [ 12, 17, 2.4 ], ...pts ], 'b', { g: 'body' });
            P.ellipse(14, 17, 6, 5, 'b', { g: 'body' });
            // 투구 + 머리 + 주둥이
            P.poly([ [ 12, 14 ], [ 14, 0.5 ], [ 18, 2 ], [ 26, 10 ], [ 22, 16 ] ], 'b', { g: 'head' });
            P.ellipse(22, 13, 6, 5, 'b', { g: 'head' });
            P.ellipse(26.5, 14.5, 4.2, 3.4, 'b', { g: 'head' });
            P.recolor((x, y, k, g) => (g === 'body' && x > 8 && (x + 1) % 4 === 0 ? 'bd' : null));
            P.recolor((x, y, k, g) => (g === 'head' && y < 9 && (x + y) % 4 === 0 ? 'bd' : null));
            // 원뿔 눈: 비늘 덩이 + 작은 눈동자
            P.stamp(19, 8, [ '.eeee.', 'eeeeee', 'eeeepw', 'eeeepe', 'eeeeee', '.eeee.' ], { e: [ 'eye', -1 ], p: [ 'eye', OUT ], w: [ 'white', BASE ] }, { g: 'eye' });
            // 아래로 내려간 입
            for (let x = 19; x <= 30; x++) if (P.has(x, 16)) P.set(x, 16, 'b', { t: OUT });
        }
    },

    // 거북: 설카타 돔 등껍질(육각 판 + 겹 줄) + 머리
    tu: {
        w: W, h: H,
        pal: { b: '#B08A5A', e: '#6A4A2A', sk: '#C9A878', eye: '#2A1E14' },
        olAs: { e: 'b' },
        draw (P)
        {
            P.stroke([ [ 23, 17, 2 ], [ 23.5, 21.5, 2 ] ], 'sk', { g: 'far' });
            P.stroke([ [ 24, 15, 2.4 ], [ 27, 13.5, 2.2 ] ], 'sk', { g: 'neck' });
            P.ellipse(27.5, 13, 3.4, 2.8, 'sk', { g: 'head' });
            P.ellipse(13.5, 17, 12.5, 13, 'b', { g: 'shell' });
            for (let y = 17; y < H; y++) for (let x = 0; x < W; x++) if (P.grp(x, y) === 'shell') P.clear(x, y);
            P.rect(1, 17, 25, 2, 'b', { g: 'shell' });
            const C = [ [ 8, 8 ], [ 14, 6.2 ], [ 20, 8 ], [ 4, 14 ], [ 10.5, 13.6 ], [ 17, 13.6 ], [ 23, 14 ] ];

            P.recolor((x, y, k, g) =>
            {
                if (g !== 'shell') return null;
                if (y >= 17) return y === 18 || x % 3 === 0 ? [ 'e', BASE ] : null;
                const ds = C.map(([ a, b ]) => Math.hypot(x + 0.5 - a, (y + 0.5 - b) * 1.2)).sort((a, b) => a - b);

                if (ds[1] - ds[0] < 1.1) return [ 'e', BASE ];
                if (ds[0] > 1.5 && ds[0] < 2.6) return [ 'b', DARK ];

                return null;
            });
            P.stroke([ [ 6, 19, 2.2 ], [ 6, 21.5, 2.2 ] ], 'sk', { g: 'leg' });
            P.stroke([ [ 20, 19, 2.2 ], [ 20.5, 21.5, 2.2 ] ], 'sk', { g: 'leg' });
            P.recolor((x, y, k, g) => (g === 'leg' && (x + y) % 2 === 0 ? [ 'sk', LIGHT ] : null));
            eye(P, 27, 11, 'dot2', 'sk');
            smile(P, 27, 30, 14, 'sk');
        }
    },

    // 전설: 악어 얼굴(쩍 벌린 입·이빨) + 금색 테두리
    lg: {
        w: W, h: H,
        pal: { b: '#6E6A52', tooth: '#F2ECD8', eye: '#D8B040', mi: MOUTH_IN, gd: '#F2C230' },
        olAs: { tooth: 'b', mi: 'b' },
        draw (P)
        {
            // 금색 테두리(두 줄, 모서리 보석)
            for (let x = 0; x < W; x++) { P.set(x, 0, 'gd', { g: 'frame' }); P.set(x, 1, 'gd', { g: 'frame', t: DARK }); P.set(x, H - 1, 'gd', { g: 'frame', t: DARK }); P.set(x, H - 2, 'gd', { g: 'frame', t: LIGHT }); }
            for (let y = 0; y < H; y++) { P.set(0, y, 'gd', { g: 'frame', t: LIGHT }); P.set(1, y, 'gd', { g: 'frame', t: DARK }); P.set(W - 1, y, 'gd', { g: 'frame', t: DARK }); P.set(W - 2, y, 'gd', { g: 'frame', t: LIGHT }); }
            for (const [ x, y ] of [ [ 0, 0 ], [ W - 2, 0 ], [ 0, H - 2 ], [ W - 2, H - 2 ] ]) P.stamp(x, y, [ 'ab', 'bc' ], { a: [ 'white', BASE ], b: [ 'gd', LIGHT ], c: [ 'gd', BASE ] }, { g: 'frame' });
            // 악어 머리: 위턱(올라감)·아래턱, 이빨
            P.ellipse(8, 13, 6, 5.5, 'b', { g: 'head' });
            P.stroke([ [ 8, 10.5, 3.4 ], [ 27, 6, 1.8 ] ], 'b', { g: 'head' });
            P.stroke([ [ 8, 16, 2.8 ], [ 27, 18, 1.6 ] ], 'b', { g: 'head' });
            P.poly([ [ 9, 13 ], [ 28, 8.2 ], [ 28, 16.6 ] ], 'mi', { g: 'mouth', t: BASE });
            for (let x = 12; x <= 26; x += 3)
            {
                P.set(x, Math.round(11.8 - (x - 12) * 0.25), 'tooth', { t: BASE, g: 'tooth' });
                P.set(x + 1, Math.round(15 + (x - 12) * 0.1), 'tooth', { t: BASE, g: 'tooth' });
            }

            // 등 비늘판 볼록 + 볼록한 눈
            P.stamp(5, 3, [ '.hh.', 'hlep', 'hddh' ], { h: [ 'b', -1 ], l: [ 'eye', LIGHT ], e: [ 'eye', BASE ], p: [ 'eye', OUT ], d: [ 'b', DARK ] }, { g: 'head' });
            P.set(26, 4, 'b', { g: 'head' }); // 콧구멍 혹
            P.recolor((x, y, k, g) => (g === 'head' && k === 'b' && hash(x, y, 171) < 0.12 ? [ 'b', DARK ] : null));
        }
    },

    // 크레 와일드: 크레스티드 게코(노멀) 정면 얼굴 — 양옆 큰 눈, 눈 위 속눈썹 돌기, 넓게 웃는 입 + 반짝임
    wd: {
        w: W, h: H,
        pal: { b: '#B8602A', lt: '#F2D3A8', eye: '#C8923A' },
        olAs: { lt: 'b' },
        draw (P)
        {
            P.ellipse(16, 14.5, 12, 8, 'b');
            P.ellipse(16, 10, 8, 6, 'b');
            // 크레스트: 정수리 → 눈 위로 이어지는 돌기 줄
            P.stamp(9, 3, [ '..x.x.x.x.x..', '.x.........x.' ], { x: [ 'lt', LIGHT ] }, { under: true });
            P.recolor((x, y) => (y < 8 && (x === 10 || x === 21) ? [ 'lt', BASE ] : null));
            // 양옆으로 튀어나온 큰 눈 + 위 속눈썹 돌기 3개(가운데가 김)
            for (const [ ex, lash ] of [ [ 2, [ '..x..', '.x.x.', 'x.x.x' ] ], [ 25, [ '..x..', '.x.x.', 'x.x.x' ] ] ])
            {
                // 동공은 가운데 세로, 반짝임은 늘 왼쪽 위(빛 방향)
                P.stamp(ex, 9, [ '.ddd.', 'dwpld', 'dlped', 'dlepd', '.ddd.' ], { d: [ 'eye', DARK ], w: [ 'white', BASE ], l: [ 'eye', LIGHT ], e: [ 'eye', BASE ], p: [ 'eye', OUT ] });
                P.stamp(ex, 5, lash, { x: [ 'lt', LIGHT ] }, { under: true });
            }

            // 넓게 웃는 입 + 콧구멍
            for (let x = 7; x <= 25; x++) P.set(x, x < 10 || x > 22 ? 18 : 19, 'b', { t: OUT });
            P.set(14, 14, 'b', { t: OUT });
            P.set(18, 14, 'b', { t: OUT });
        },
        post (bmp)
        {
            sparkle(bmp, 3, 3, true);
            sparkle(bmp, 29, 2, false);
            sparkle(bmp, 30, 21, false);
            sparkle(bmp, 2, 21, false);
        }
    },

    // 알: 크림색 알 + 갈색 점, 왼쪽 위 빛
    eg: {
        w: W, h: H,
        pal: { b: '#F6ECD6', s: '#C9A46A' },
        olAs: { s: 'b' },
        draw (P)
        {
            P.ellipse(16, 12.2, 7.6, 10.6, 'b');
            P.recolor((x, y) =>
            {
                if (hash(x, y, 181) < 0.1 && hash(x - 1, y, 181) >= 0.1 && hash(x, y - 1, 181) >= 0.1) return [ 's', BASE ];
                if (x >= 11 && x <= 12 && y >= 4 && y <= 7) return [ 'white', BASE ];

                return null;
            });
        }
    }
};
