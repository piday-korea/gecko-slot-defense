// 개체마다 다른 크레 무늬 (기획서 10.20, docs/ART_STYLE.md 17장).
// 모프 그림(morphLooks.mjs)을 바탕으로 두고, 개체 고유 번호(시드)와 무늬 세기(pat: 할리퀸·핀스트라이프 등 0~1)로
//   1) 바탕 얼룩 자리를 시드만큼 옮기고(같은 모프라도 얼룩 자리가 다름)
//   2) 무늬를 세기만큼 덧칠한다(핀 줄·할리퀸 옆구리·화이트월·달마시안 점·타이거 줄·플레임 등)
// 반환하는 look은 paint.mjs drawCell에 그대로 넣는다. 게임(src/game/art/creArt.js)과 미리보기가 같이 쓴다.
import { LOOKS, EXTRA_LOOKS, hash, noise } from './morphLooks.mjs';

export const lookById = (id) => LOOKS[id] || EXTRA_LOOKS[id] || LOOKS.normal;

// 무늬 색: 모프의 밝은·어두운 무늬 색. 바탕과 같으면(세이블 등) 대신 쓸 크림·진갈
const CREAM = '#F3E9CF';
const DEEP = '#3A2A20';

export function individualLook (lookId, seed, pat = {})
{
    const base = lookById(lookId);
    const c = base.c;
    const k = base.patScale ?? 1; // 슈퍼 세이블처럼 깔끔해야 하는 그림은 무늬를 약하게
    const s = (seed % 9973) + 1000; // 무늬 난수 씨앗
    const du = ((seed >>> 8) % 97) / 97 * 14; // 바탕 얼룩을 옮길 거리
    const dp = (seed >>> 4) % 7;
    const P = (id) => Math.max(0, Math.min(1, (pat[id] || 0) * k));
    const pin = P('pin');
    const harl = P('harl');
    const wall = P('wall');
    const dot = P('dot');
    const tiger = P('tiger');
    const flame = P('flame');

    return {
        c: {
            ...c,
            pl: c.light && c.light !== c.base ? c.light : CREAM,
            pd: c.dark && c.dark !== c.base ? c.dark : DEEP
        },
        pat (g)
        {
            const trunk = g.body || (g.tail && !g.tailFar);

            // 달마시안 점: 온몸(발끝 빼고)에 흩어진 진한 점
            if (dot > 0 && !g.toe && hash(g.px + dp, g.py, s) < dot * 0.1 && hash(g.px + dp - 1, g.py, s) >= dot * 0.1) return 'pd';
            if (!g.head)
            {
                // 핀스트라이프: 등 양옆을 따라 크림 돌기 줄 (세기 = 줄이 이어진 길이)
                if (pin > 0 && trunk && g.band >= 0.1 && g.band <= 0.26 && noise(g.u / 3.2 + du, 0.5, s + 1) < pin * 1.15 - 0.05) return 'pl';
                // 화이트월: 옆구리 아래(배 바로 위)를 따라 흰 벽
                if (wall > 0 && g.body && g.band >= 0.8 && noise(g.u / 2.6 + du, 1.5, s + 2) < wall * 1.2 - 0.1) return 'pl';
                // 할리퀸: 옆구리·다리에 크림 얼룩
                if (harl > 0 && (g.body || g.tail || g.leg) && !g.toe && g.band >= 0.34 && noise(g.u / 2 + du, g.v / 1.6, s + 3) > 1 - harl * 0.55) return 'pl';
                // 타이거: 옆구리 세로 줄
                if (tiger > 0 && trunk && g.band >= 0.3 && g.band <= 0.85 && ((g.u + du + noise(g.u, g.v, s + 4) * 1.6) % 3.2 + 3.2) % 3.2 < tiger * 1.1) return 'pd';
                // 플레임: 등 위 불꽃 모양 크림
                if (flame > 0 && g.body && g.band < 0.36 && noise(g.u / 1.5 + du, g.v / 1.2, s + 5) > 1 - flame * 0.6) return 'pl';
            }

            // 바탕 모프 무늬 (얼룩 자리를 시드만큼 옮김)
            return base.pat({ ...g, u: g.u + du, px: g.px + Math.round(du * 2) });
        }
    };
}
