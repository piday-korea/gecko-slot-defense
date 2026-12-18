// 모프 14종의 색과 무늬. 색 이름: base 바탕 · dark 어두운 무늬 · light 밝은 무늬 · head 머리 (+ 모프별 특징 색)
// 무늬 함수는 칸 하나의 정보(부위·등/옆구리 위치·몸 기준 좌표)를 받아 "어느 색으로 칠할지" 이름을 돌려준다.
// 밝음·기본·어둠 3단계와 외곽선 색은 paint.mjs가 이 색에서 자동으로 만든다.

// 같은 자리면 늘 같은 값이 나오는 0~1 난수
export const hash = (x, y, s = 0) =>
{
    let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;

    h = Math.imul(h ^ (h >>> 13), 1274126177);

    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// 부드러운 얼룩용 난수(가까운 자리끼리 값이 비슷함)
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

// g: { trunk, head, body, tail, leg, toe, far, band(0 등 ~ 1 배), u, v(성체 단위 몸 좌표), px, py(칸 단위 몸 좌표), tailFar(꼬리 끝쪽) }
const isSide = (g, a, b) => (g.body || g.tail) && g.band >= a && g.band <= b;

export const LOOKS = {
    // 1 노멀: 등에 크림 조각, 옆구리 진갈 얼룩과 크림 반점, 꼬리 분홍빛 크림
    normal: {
        c: { base: '#B8602A', dark: '#5A3218', light: '#F2D3A8', head: '#B8602A', tail: '#F0C8B0', eye: '#C8923A' },
        pat (g)
        {
            if (g.head) return 'head';
            if (g.tail && g.tailFar) return 'tail';
            if (g.body && g.band < 0.34 && noise(g.u / 2.6, 0.5, 11) > 0.45) return 'light';
            if (isSide(g, 0.42, 0.9))
            {
                if (hash(Math.floor(g.u / 1.6), Math.floor(g.v / 1.6), 12) < 0.16 && (g.px + g.py) % 2) return 'light';
                if (noise(g.u / 2.4, g.v / 1.8, 13) > 0.6) return 'dark';
            }
            if (g.leg && noise(g.u / 2, g.v / 2, 14) > 0.7) return 'dark';

            return 'base';
        }
    },
    // 2 슈퍼달마시안: 머리·다리·꼬리까지 온몸에 검은 점 많이
    superdal: {
        c: { base: '#D8C3A0', dark: '#1E1A16', light: '#EDE0C8', head: '#C89A62', eye: '#B88A4A' },
        pat (g)
        {
            const dot = hash(g.px, g.py, 21) < 0.24 && hash(g.px - 1, g.py, 21) >= 0.24 && hash(g.px, g.py - 1, 21) >= 0.24;

            if (dot && !g.toe) return 'dark';
            if (g.head) return 'head';
            if (g.body && g.band < 0.3) return 'light';

            return 'base';
        }
    },
    // 3 카푸치노: 주황빨강 머리, 진초콜릿 몸, 등에 크림 줄, 옆구리 큰 크림 반점, 크림 입술
    cappuccino: {
        c: { base: '#3E2214', dark: '#2A160C', light: '#F3E6B8', head: '#C45A28', lip: '#F4EBD0', eye: '#D8963A' },
        pat (g)
        {
            if (g.lip) return 'lip';
            if (g.head) return 'head';
            if ((g.body || g.tail) && g.top <= 2 && g.band < 0.3) return 'light';
            // 옆구리 큰 크림 반점 3개(몸 기준 자리)
            if (g.body && g.band > 0.4 && g.band < 0.9 && [ [ -9.5, 7.6 ], [ -3, 7.2 ], [ 3, 8.4 ] ].some(([ a, b ]) => ((g.u - a) / 2.1) ** 2 + ((g.v - b) / 1.5) ** 2 < 1)) return 'light';
            if (g.leg && noise(g.u / 2, g.v / 2, 32) > 0.66) return 'dark';

            return 'base';
        }
    },
    // 4 세이블: 넓은 크림 등(몸 위쪽 2/3), 옆구리는 검정과 진한 녹슨 갈색, 다리는 크림인데 발끝만 검정
    //   (카푸치노·프라푸치노와 헷갈리지 않게: 무늬 없는 넓은 크림 + 새까만 발끝)
    sable: {
        c: { base: '#F0E2C0', dark: '#1F1712', light: '#F0E2C0', head: '#B06A30', rust: '#6B3A1E', eye: '#E0A040' },
        pat (g)
        {
            if (g.toe) return 'dark';
            if (g.head) return 'head';
            if (g.leg) return g.far ? 'rust' : 'base';
            if ((g.body || g.tail) && g.band >= 0.6) return noise(g.u / 2.2, g.v / 1.4, 42) > 0.55 ? 'rust' : 'dark';

            return 'base';
        }
    },
    // 5 릴리화이트: 거의 흰 몸, 옆구리에 노랑·올리브 얼룩, 회색 눈
    lilly: {
        c: { base: '#F6F5EC', dark: '#A8964E', light: '#E8DC9A', head: '#EDE3B8', eye: '#B9B3AE' },
        pat (g)
        {
            if (g.head) return 'head';
            if (isSide(g, 0.4, 1))
            {
                const n = noise(g.u / 2.4, g.v / 1.7, 51);

                if (n > 0.66) return 'dark';
                if (n > 0.42) return 'light';
            }
            if (g.leg && noise(g.u / 1.6, g.v / 1.6, 52) > 0.58) return 'light';

            return 'base';
        }
    },
    // 6 아잔틱: 흑백만(노랑·빨강 없음), 옆구리에 흰 가로 줄
    axanthic: {
        c: { base: '#3A3A3C', dark: '#1C1C1E', light: '#EDEDED', head: '#6E6762', eye: '#A3A3A3', lash: '#D6D6D6' },
        pat (g)
        {
            if (g.head) return 'head';
            if ((g.body || g.tail) && g.band >= 0.52 && g.band <= 0.78) return 'light';
            if (g.body && g.band > 0.85) return 'dark';

            return 'base';
        }
    },
    // 7 초초: 온몸 진한 적갈, 옆구리에 작은 크림 반점
    choco: {
        c: { base: '#B04A1E', dark: '#6A2A14', light: '#E8C98A', head: '#A8441C', eye: '#E0A848' },
        pat (g)
        {
            if (g.head) return 'head';
            if (isSide(g, 0.4, 0.9) && hash(Math.floor(g.px / 2), Math.floor(g.py / 2), 71) < 0.22 && g.px % 2 === 0 && g.py % 2 === 0) return 'light';
            if ((g.body || g.tail) && g.band < 0.2) return 'dark';

            return 'base';
        }
    },
    // 8 릴리세이블: 연노랑 몸에 라벤더 회색 반점, 라벤더 머리, 분홍빛 눈
    lillysable: {
        c: { base: '#F3E7A6', dark: '#9C8F9E', light: '#F3E7A6', head: '#C9BFCB', eye: '#E0A0B4' },
        pat (g)
        {
            if (g.head) return 'head';
            if ((g.body || g.tail || g.leg) && noise(g.u / 1.7, g.v / 1.5, 81) > 0.6) return 'dark';

            return 'base';
        }
    },
    // 9 프라푸치노: 적갈 머리, 등은 크림·노랑에 갈색 조각, 꼬리 크림
    //   (세이블과 헷갈리지 않게: 등 크림 위 갈색 조각을 크게, 꼬리는 전부 크림, 옆구리는 검정이 아닌 적갈)
    frappuccino: {
        c: { base: '#6E3520', dark: '#4A2214', light: '#F2E6A8', head: '#A8644E', eye: '#D89A48' },
        pat (g)
        {
            if (g.head) return 'head';
            if (g.tail) return 'light';
            if (g.body && g.band < 0.55) return noise(g.u / 1.8, g.v / 1.4, 91) > 0.56 ? 'dark' : 'light';

            return 'base';
        }
    },
    // 10 릴리아잔틱: 흰 등과 흰 꼬리, 옆구리에 반듯한 흑갈 띠, 아래 배는 다시 흰색
    lillyaxanthic: {
        c: { base: '#F7F6F0', dark: '#2E2018', light: '#F7F6F0', head: '#7A6A5E', eye: '#8C8480' },
        pat (g)
        {
            if (g.head) return 'head';
            if (g.body && g.band >= 0.42 && g.band <= 0.8) return 'dark';

            return 'base';
        }
    },
    // 11 릴리초초: 크림 몸, 붉은 자주 머리, 다리·옆구리 붉은 얼룩
    lillychoco: {
        c: { base: '#F2E8CC', dark: '#A85A4E', light: '#F2E8CC', head: '#9A4A4A', eye: '#D88A58' },
        pat (g)
        {
            if (g.head) return 'head';
            if (g.leg) return noise(g.u / 1.4, g.v / 1.4, 111) > 0.35 ? 'dark' : 'base';
            if (isSide(g, 0.38, 1) && noise(g.u / 2.2, g.v / 1.6, 112) > 0.5) return 'dark';

            return 'base';
        }
    },
    // 12 파이드: 회보라 몸에 노란 점, 분홍 발, 노란 꼬리
    pied: {
        c: { base: '#9A8C8E', dark: '#6E6466', light: '#D9C25A', head: '#CFC3C3', foot: '#E7A3B5', eye: '#C89A48' },
        pat (g)
        {
            if (g.toe) return 'foot';
            if (g.leg && g.v < 2.6) return 'foot';
            if (g.tail && g.tailFar) return 'light';
            if (g.head) return 'head';
            if ((g.body || g.leg) && hash(g.px, g.py, 121) < 0.17 && hash(g.px - 1, g.py, 121) >= 0.17) return 'light';
            if (g.body && g.band > 0.6 && noise(g.u / 2.5, g.v / 2, 122) > 0.55) return 'dark';

            return 'base';
        }
    },
    // 13 픽셀: 크림 등, 진갈색 짧은 대시·점이 깨진 픽셀처럼 온몸에 흩어짐
    //   (노멀과 헷갈리지 않게: 등 크림을 넓게, 대시를 촘촘하게)
    pixel: {
        c: { base: '#C8792E', dark: '#6A2E12', light: '#EFD9B4', head: '#C8792E', eye: '#E0A848' },
        pat (g)
        {
            if (!g.toe)
            {
                const cx = Math.floor(g.px / 3);
                const r = hash(cx, g.py, 131);

                if (r < 0.3 && ((g.px % 3 + 3) % 3) < (r < 0.1 ? 1 : 2)) return 'dark';
            }
            if (g.head) return 'head';
            if ((g.body || g.tail) && g.band < 0.5) return 'light';

            return 'base';
        }
    },
    // 14 알비노: 새하얀 몸, 눈만 빨강
    albino: {
        c: { base: '#FAF7F2', dark: '#FAF7F2', light: '#FFFFFF', head: '#FAF7F2', eye: '#D2202A' },
        pat (g)
        {
            if (g.head) return 'head';

            return 'base';
        }
    }
};

// 도감 14종에는 없는 "슈퍼" 그림 2종 (메이팅으로만 나옴, 기획서 10.20). 도감에는 카푸치노·세이블로 기록된다.
// build.mjs의 시트에는 넣지 않고, 게임 안에서 개체 그림을 그릴 때(src/game/art/creArt.js)와 미리보기(individual-preview.mjs)에서만 쓴다.
export const EXTRA_LOOKS = {
    // 슈퍼 카푸치노: 투명한 느낌의 검정. 가장자리·배 쪽이 비쳐 보이듯 밝고, 등에 은은한 광택 점
    supercap: {
        c: { base: '#2A2624', dark: '#1E1A18', light: '#5A524C', gloss: '#8A807A', head: '#302B28', eye: '#C8923A', lash: '#5A524C' },
        patScale: 0.5,
        pat (g)
        {
            if (g.toe) return 'light';
            if (g.head) return g.bot <= 1 ? 'light' : 'head';
            if ((g.body || g.tail) && g.band >= 0.72) return 'light';
            if ((g.body || g.tail) && (g.top <= 1 || g.bot <= 1)) return 'light';
            if (g.tail && g.tailFar && noise(g.u / 2, g.v, 151) > 0.5) return 'light';
            if (g.body && g.band > 0.18 && g.band < 0.34 && hash(Math.floor(g.px / 3), g.py, 152) < 0.2 && g.px % 3 === 0) return 'gloss';
            if (g.leg && g.v < 2.4) return 'light';

            return 'base';
        }
    },
    // 슈퍼 세이블: 무늬가 거의 없는 깔끔한 검정. 볏·눈 주변만 살짝 밝게
    supersable: {
        c: { base: '#1E1C1C', dark: '#121010', light: '#3A3634', head: '#1E1C1C', eye: '#3A3634', lash: '#3A3634' },
        patScale: 0.2,
        pat (g)
        {
            if (g.toe || g.far) return 'dark';
            if (g.head) return g.top <= 2 ? 'light' : 'head';
            if ((g.body || g.tail) && g.top <= 1) return 'light';
            if ((g.body || g.tail) && g.band >= 0.85) return 'dark';

            return 'base';
        }
    }
};
