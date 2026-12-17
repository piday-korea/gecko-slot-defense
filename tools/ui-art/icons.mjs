// 아이콘 그림: 스킬 5종, 먹이 버프 9종, 재화 5종, 자물쇠, 둥지 버튼 10종, 홍보 버튼 2종, 꼬리 미끼, 무지개 별.
// 칸: 스킬·버프·재화·자물쇠 16×16(게임에서 정수 배로 키움), 둥지 버튼 20×20, 홍보 버튼 12×12.
// 스킬·버프 = 색 배지(스킬 색·버프 등급 색) 위에 그림 한 겹. 재화·버튼 = 배지 없이 물건 그림.
// 모두 그림체 규칙: 빛은 왼쪽 위, 한 색 3단계, 외곽선은 같은 계열의 더 어두운 색(검정 없음).
import { icon, badge, sparkle, LIGHT, BASE, DARK, OUT } from './kit.mjs';
import { hash } from '../dealer-art/parts.mjs';

const S = 16;

// 스킬·버프 배지 겹: 14×14 둥근 네모
const badgeLayer = (color) => ({ pal: { b: color }, draw: (P) => badge(P, 1, 1, 14, 14, 'b') });

// ---------- 스킬 7종 (skills.json 색) ----------
export const SKILL_ICONS = {
    // 점프 덮치기: 크림색 포물선 화살표가 벌레(초록 점)에게 내리꽂힘
    jump: (color) => icon(S, S, [
        badgeLayer(color),
        {
            pal: { w: '#FFF4DC' },
            draw (P)
            {
                P.stroke([ [ 3, 12, 0.7 ], [ 4, 7, 0.7 ], [ 7, 4, 0.7 ], [ 10, 5.5, 0.7 ], [ 11, 8, 0.7 ] ], 'w');
                P.poly([ [ 8.5, 8 ], [ 13.5, 8 ], [ 11, 11.5 ] ], 'w');
            }
        },
        { pal: { g: '#7FCB4E' }, draw: (P) => P.stamp(9, 12, [ '.gg.', 'gggg' ], { g: 'g' }) }
    ]),

    // 혀 날름: 크레 입에서 분홍 혀가 길게 나와 끝이 동그랗게
    tongue: (color) => icon(S, S, [
        badgeLayer(color),
        {
            pal: { t: '#C81E4A' },
            draw (P)
            {
                P.stroke([ [ 2.5, 12.5, 1.3 ], [ 5, 10, 1.1 ], [ 8, 9.5, 0.9 ], [ 10.5, 7, 0.8 ] ], 't');
                P.ellipse(11.6, 5.4, 2.1, 2.1, 't');
            },
            post: (b) => { b.set(11, 4, [ 255, 190, 210 ]); b.set(4, 10, [ 255, 160, 185 ]); }
        },
        { pal: { g: '#7FCB4E' }, draw: (P) => P.stamp(12, 2, [ 'gg', 'g.' ], { g: 'g' }) }
    ]),

    // 속눈썹 반짝임: 크림색 눈 + 눈 위 가시 3개 + 반짝
    lash: (color) => icon(S, S, [
        badgeLayer(color),
        {
            pal: { e: '#FFF4DC', p: '#5A3A1E', s: '#C97A2A' },
            draw (P)
            {
                P.ellipse(7, 9.5, 3.6, 3, 'e');
                P.rect(7, 8, 1, 3, 'p', { t: BASE });
                P.set(6, 8, 'e', { t: LIGHT });
                P.stamp(3, 3, [ '.s.s..s', '..s.s.s', '..sss..' ], { s: 's' });
            },
            post: (b) => sparkle(b, 12, 4, false)
        }
    ]),

    // 밤의 사냥꾼: 크림색 초승달 + 작은 별
    night: (color) => icon(S, S, [
        badgeLayer(color),
        {
            pal: { m: '#FFF0B8' },
            draw (P)
            {
                P.ellipse(7, 8.5, 4.6, 4.6, 'm');
                P.ellipse(9.6, 6.6, 3.8, 3.8, 'm');
                P.recolor((x, y) => null);
                // 오려 내기
                for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
                {
                    const dx = x + 0.5 - 9.8;
                    const dy = y + 0.5 - 6.4;

                    if (dx * dx + dy * dy <= 3.7 * 3.7) P.clear(x, y);
                }
            },
            post: (b) => { sparkle(b, 12, 11, false, [ 255, 255, 255 ], [ 255, 240, 184 ]); b.set(12, 3, [ 255, 240, 184 ]); }
        }
    ]),

    // 꼬리 자르기(궁극기): 꿈틀거리는 꼬리 조각 + 하얀 자른 금
    tail: (color) => icon(S, S, [
        badgeLayer(color),
        {
            pal: { t: '#F2A04A' },
            draw (P)
            {
                P.stroke([ [ 4, 5, 1.7 ], [ 7, 7, 1.5 ], [ 7, 10, 1.2 ], [ 10, 11.5, 0.9 ], [ 12, 10, 0.6 ] ], 't');
                P.recolor((x, y) => ((x + y) % 4 === 0 ? [ 't', DARK ] : null));
            }
        },
        {
            pal: { w: '#FFFFFF' },
            draw (P) { P.stamp(2, 2, [ 'w...', '.w..', '..w.', '...w' ], { w: 'w' }); }
        }
    ]),

    // 알 낳기: 금이 간 크림색 점박이 알에서 새끼 크레가 옆얼굴을 내밂(넓적한 머리 + 큰 눈 + 속눈썹 돌기 + 웃는 입)
    egg: (color) => icon(S, S, [
        badgeLayer(color),
        {
            pal: { e: '#FFF4DC', s: '#9BC77A' },
            draw (P)
            {
                P.ellipse(7.5, 10.2, 4.6, 4.4, 'e');
                P.set(5, 12, 's', { t: BASE });
                P.set(9, 13, 's', { t: BASE });
                // 깨진 윗부분 (지그재그로 오려 냄)
                for (let x = 2; x < 14; x++) for (let y = 0; y < 16; y++) if (y < 9 + ((x % 2) ? 0 : 1)) P.clear(x, y);
            }
        },
        {
            pal: { h: '#F2A04A' },
            draw (P)
            {
                P.ellipse(7.2, 7.4, 4.4, 2.4, 'h');
                P.rect(9, 7, 3, 2, 'h');
                P.stamp(4, 3, [ 'h.h.h' ], { h: 'h' }); // 속눈썹 돌기
            },
            post: (b) =>
            {
                b.set(8, 6, [ 74, 40, 18 ]); b.set(9, 6, [ 74, 40, 18 ]); b.set(8, 7, [ 74, 40, 18 ]); b.set(9, 7, [ 30, 16, 8 ]); // 큰 눈
                b.set(8, 6, [ 255, 255, 255 ]); // 반짝
                b.set(10, 9, [ 150, 70, 30 ]); b.set(11, 9, [ 150, 70, 30 ]); // 웃는 입
            }
        }
    ]),

    // 파이어업: 주황 불꽃 + 노란 속불
    fire: (color) => icon(S, S, [
        badgeLayer(color),
        {
            pal: { f: '#FFA43A' },
            draw (P)
            {
                P.poly([ [ 8, 2 ], [ 12, 8 ], [ 12.5, 11 ], [ 10.5, 14 ], [ 5.5, 14 ], [ 3.5, 11 ], [ 4, 8 ], [ 6, 9 ], [ 6.5, 5 ] ], 'f');
            }
        },
        {
            pal: { y: '#FFE066' },
            draw (P) { P.poly([ [ 8, 7 ], [ 10.5, 11 ], [ 9.5, 13.5 ], [ 6.5, 13.5 ], [ 5.5, 11 ] ], 'y'); },
            post: (b) => b.set(8, 11, [ 255, 255, 240 ])
        }
    ])
};

// ---------- 먹이 버프 9종 (feed.json icon, 바탕 = 등급 색) ----------
const glyph = (pal, draw, post) => ({ pal, draw, post });

export const BUFF_ICONS = {
    // 공격: 발톱 자국 세 줄
    atk: () => glyph({ w: '#FFF4DC' }, (P) =>
    {
        for (const ox of [ 0, 3, 6 ]) P.stroke([ [ 4 + ox, 4, 0.5 ], [ 3 + ox, 8, 0.6 ], [ 1.5 + ox + 1, 12, 0.5 ] ], 'w');
    }),
    // 골드: 동전
    gold: () => glyph({ c: '#F6C838' }, (P) =>
    {
        P.ellipse(8, 8, 4.6, 4.6, 'c');
        P.rect(7, 5, 2, 6, 'c', { t: DARK });
    }),
    // 둥지 체력: 하트
    nest: () => glyph({ r: '#F0506A' }, (P) =>
    {
        P.stamp(3, 4, [ '.rr.rr.', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...' ], { r: 'r' });
    }),
    // 스킬 대기시간: 시계
    cd: () => glyph({ w: '#FFF4DC', h: '#5A4632' }, (P) =>
    {
        P.ellipse(8, 8.5, 4.8, 4.8, 'w');
        P.rect(8, 5, 1, 4, 'h', { t: BASE });
        P.rect(9, 8, 2, 1, 'h', { t: BASE });
    }),
    // 스킬 카드: 카드 한 장
    card: () => glyph({ w: '#FFF4DC', s: '#8F7CFF' }, (P) =>
    {
        P.rect(4, 3, 8, 10, 'w');
        P.rect(6, 5, 4, 3, 's');
        P.rect(6, 9, 4, 1, 's', { t: DARK });
    }),
    // 공격 속도: 겹화살(»)
    spd: () => glyph({ w: '#FFF4DC' }, (P) =>
    {
        P.stamp(3, 4, [ 'w...w..', '.w...w.', '..w...w', '.w...w.', 'w...w..' ], { w: 'w' });
    }),
    // 별(★2 딜러)
    star: () => glyph({ y: '#FFE14A' }, (P) =>
    {
        P.stamp(3, 3, [ '....y....', '...yyy...', 'yyyyyyyyy', '.yyyyyyy.', '..yyyyy..', '.yyy.yyy.', '.yy...yy.' ], { y: 'y' });
    }),
    // 경험치: 위 화살표
    exp: () => glyph({ g: '#B8F08A' }, (P) =>
    {
        P.stamp(3, 3, [ '....g....', '...ggg...', '..ggggg..', '.ggggggg.', '...ggg...', '...ggg...', '...ggg...' ], { g: 'g' });
    }),
    // 무료 스핀: 릴 창 3칸
    spin: () => glyph({ w: '#FFF4DC', r: '#E5483F' }, (P) =>
    {
        P.rect(3, 4, 10, 8, 'w');
        for (const x of [ 4, 7, 10 ]) P.rect(x, 6, 2, 4, 'r');
    })
};

export const buffIcon = (kind, color) =>
{
    const g = (BUFF_ICONS[kind] || BUFF_ICONS.spin)();

    return icon(S, S, [ badgeLayer(color), g ]);
};

// ---------- 재화 5종 (배지 없음) ----------
export const CURRENCY = {
    // 판 안 골드: 동그란 동전 + 가운데 세로 홈 + 반짝
    gold: () => icon(S, S, [
        {
            pal: { c: '#F6C838' },
            draw (P)
            {
                P.ellipse(8, 8.5, 6, 6, 'c');
                P.ellipse(8, 8.5, 3.6, 3.6, 'c', { t: DARK });
                P.ellipse(8, 8.5, 2.6, 2.6, 'c', { t: BASE });
                P.rect(7, 6, 2, 5, 'c', { t: LIGHT });
            },
            post: (b) => b.set(4, 5, [ 255, 255, 255 ])
        }
    ]),

    // 둥지 골드: 금괴 두 개(네모난 모양) + 초록 잎(둥지 표시). 동그란 판 안 골드와 모양이 다름
    nestGold: () => icon(S, S, [
        { pal: { g: '#E9A126' }, draw: (P) => { P.poly([ [ 4, 5+4.5 ], [ 4+1, 5 ], [ 4+6, 5 ], [ 4+7, 5+4.5 ] ], 'g'); P.rect(4+1, 5+1, 5, 1, 'g', { t: LIGHT }); }, post: (b) => b.set(4+2, 5+1, [ 255, 248, 214 ]) },
        { pal: { g: '#E9A126' }, draw: (P) => { P.poly([ [ 0, 10+4.5 ], [ 0+1, 10 ], [ 0+6, 10 ], [ 0+7, 10+4.5 ] ], 'g'); P.rect(0+1, 10+1, 5, 1, 'g', { t: LIGHT }); }, post: (b) => b.set(0+2, 10+1, [ 255, 248, 214 ]) },
        { pal: { g: '#E9A126' }, draw: (P) => { P.poly([ [ 8, 10+4.5 ], [ 8+1, 10 ], [ 8+6, 10 ], [ 8+7, 10+4.5 ] ], 'g'); P.rect(8+1, 10+1, 5, 1, 'g', { t: LIGHT }); }, post: (b) => b.set(8+2, 10+1, [ 255, 248, 214 ]) },
        { pal: { l: '#6FBF4A' }, draw: (P) => P.stamp(11, 0, [ '.ll', 'll.', 'l..' ], { l: 'l' }) }
    ]),

    // 슈퍼푸드: 분홍 열매(용과처럼) + 초록 잎 + 반짝
    sf: () => icon(S, S, [
        {
            pal: { l: '#6FBF4A' },
            draw (P) { P.stamp(5, 1, [ 'l...l', '.l.l.', '..l..' ], { l: 'l' }); }
        },
        {
            pal: { p: '#FF6FA8', s: '#FFE3EE' },
            draw (P)
            {
                P.ellipse(8, 9.5, 5.5, 5.2, 'p');
                for (const [ x, y ] of [ [ 6, 8 ], [ 9, 7 ], [ 10, 11 ], [ 7, 12 ], [ 11, 9 ] ]) P.set(x, y, 'p', { t: DARK });
            },
            post: (b) => sparkle(b, 5, 7, false, [ 255, 255, 255 ], [ 255, 214, 230 ])
        }
    ]),

    // 경험치(크레 먹이): 초록 보석(마름모) + 반짝
    exp: () => icon(S, S, [
        {
            pal: { g: '#7ED957' },
            draw (P)
            {
                P.poly([ [ 8, 1.5 ], [ 14.5, 8 ], [ 8, 14.5 ], [ 1.5, 8 ] ], 'g');
                P.poly([ [ 8, 4 ], [ 11, 8 ], [ 8, 12 ], [ 5, 8 ] ], 'g', { t: LIGHT });
                P.poly([ [ 8, 8 ], [ 11, 8 ], [ 8, 12 ] ], 'g', { t: BASE });
            },
            post: (b) => b.set(6, 6, [ 255, 255, 255 ])
        }
    ]),

    // 둥지 체력: 나뭇가지 둥지 안의 크림색 알 + 빨간 하트
    nestHp: () => icon(S, S, [
        {
            pal: { e: '#F4E8CC' },
            draw (P) { P.ellipse(8, 7.5, 4.2, 5.4, 'e'); }
        },
        {
            pal: { n: '#9A6A3A' },
            draw (P)
            {
                P.poly([ [ 1, 9.5 ], [ 15, 9.5 ], [ 13, 14.5 ], [ 3, 14.5 ] ], 'n');
                P.recolor((x, y) => (y >= 10 && (x + y * 2) % 3 === 0 ? [ 'n', DARK ] : null));
            }
        },
        {
            pal: { r: '#F0506A' },
            draw (P) { P.stamp(6, 4, [ 'r.r', 'rrr', '.r.' ], { r: 'r' }); }
        }
    ])
};

// ---------- 자물쇠(잠긴 것) ----------
export const lockIcon = () => icon(S, S, [
    {
        pal: { s: '#B9B2A6' },
        draw (P)
        {
            P.rect(4, 1, 8, 2, 's');
            P.rect(4, 1, 2, 7, 's');
            P.rect(10, 1, 2, 7, 's');
        }
    },
    {
        pal: { g: '#F2B43A' },
        draw (P)
        {
            P.rect(2, 7, 12, 8, 'g');
            P.rect(7, 9, 2, 4, 'g', { t: OUT });
        }
    }
]);

// ---------- 둥지 버튼 아이콘 (20×20) ----------
const B = 20;

export const NEST_BUTTONS = {
    // 출격: 깃대 + 펄럭이는 주황 깃발
    go: () => icon(B, B, [
        { pal: { p: '#8A5A32' }, draw: (P) => { P.rect(4, 2, 2, 17, 'p'); P.ellipse(5, 2, 1.6, 1.6, 'p'); } },
        {
            pal: { f: '#FF8A2A' },
            draw (P)
            {
                P.poly([ [ 6, 3 ], [ 17, 4.5 ], [ 13.5, 7.5 ], [ 17.5, 11 ], [ 6, 11.5 ] ], 'f');
                P.recolor((x, y) => (y >= 9 && x < 14 ? [ 'f', DARK ] : null));
            },
            post: (b) => { b.set(9, 6, [ 255, 248, 214 ]); b.set(10, 6, [ 255, 248, 214 ]); b.set(9, 7, [ 255, 248, 214 ]); }
        }
    ]),

    // 도감: 초록 표지 책 + 크림색 크레 발자국
    dex: () => icon(B, B, [
        { pal: { pg: '#F4E8CC' }, draw: (P) => { P.rect(5, 3, 12, 15, 'pg'); } },
        {
            pal: { c: '#3E8A58', f: '#FFE2A8' },
            draw (P)
            {
                P.rect(3, 2, 12, 15, 'c');
                P.rect(3, 2, 2, 15, 'c', { t: DARK });
                P.stamp(7, 6, [ 'f.f.f', '.fff.', '.fff.', '..f..' ], { f: 'f' });
            }
        }
    ]),

    // 모프 슬롯: 분홍 슬롯 상자 + 릴 3칸(알 무늬) + 레버
    morph: () => icon(B, B, [
        { pal: { l: '#B9B2A6', k: '#F0506A' }, draw: (P) => { P.rect(17, 5, 1, 7, 'l'); P.ellipse(17.5, 4, 1.6, 1.6, 'k'); } },
        {
            pal: { m: '#B04A8A', w: '#FFF4DC', e: '#E9A126' },
            draw (P)
            {
                P.rect(1, 4, 15, 13, 'm');
                P.rect(3, 7, 11, 6, 'w', { t: BASE });
                for (const x of [ 4, 8, 12 ]) P.ellipse(x + 0.5, 10, 1.2, 1.7, 'e', { t: BASE });
                P.rect(6, 7, 1, 6, 'm', { t: OUT });
                P.rect(10, 7, 1, 6, 'm', { t: OUT });
            },
            post: (b) => sparkle(b, 3, 3, false)
        }
    ]),

    // 설명서: 펼친 책 + 줄
    manual: () => icon(B, B, [
        {
            pal: { p: '#F4E8CC', c: '#3E8A58' },
            draw (P)
            {
                P.poly([ [ 1, 5 ], [ 10, 6.5 ], [ 19, 5 ], [ 19, 17 ], [ 10, 18.5 ], [ 1, 17 ] ], 'c');
                P.poly([ [ 2, 4 ], [ 9.5, 5.5 ], [ 9.5, 16.5 ], [ 2, 15 ] ], 'p');
                P.poly([ [ 10.5, 5.5 ], [ 18, 4 ], [ 18, 15 ], [ 10.5, 16.5 ] ], 'p');
                for (const y of [ 8, 10, 12 ]) { P.rect(4, y, 4, 1, 'p', { t: DARK }); P.rect(12, y, 4, 1, 'p', { t: DARK }); }
            }
        }
    ]),

    // 슬롯 강화: 파란 릴 창 + 초록 위 화살표
    upgrade: () => icon(B, B, [
        {
            pal: { m: '#3E6AB0', w: '#FFF4DC', r: '#E5483F' },
            draw (P)
            {
                P.rect(1, 7, 13, 11, 'm');
                P.rect(3, 9, 9, 7, 'w', { t: BASE });
                for (const x of [ 4, 7, 10 ]) P.rect(x, 11, 1, 3, 'r', { t: BASE });
            }
        },
        {
            pal: { g: '#7ED957' },
            draw (P) { P.stamp(12, 1, [ '..g..', '.ggg.', 'ggggg', '.ggg.', '.ggg.', '.ggg.' ], { g: 'g' }); }
        }
    ]),

    // 먹이주기: 갈색 그릇 + 주황 먹이(과일 퓨레) + 잎
    feed: () => icon(B, B, [
        {
            pal: { f: '#FFA040' },
            draw (P) { P.ellipse(10, 10, 7, 4, 'f'); P.ellipse(9, 8, 3, 2, 'f'); }
        },
        {
            pal: { l: '#6FBF4A' },
            draw (P) { P.stamp(11, 3, [ '..ll', '.lll', 'll..' ], { l: 'l' }); }
        },
        {
            pal: { b: '#B07A46' },
            draw (P)
            {
                P.poly([ [ 1.5, 11 ], [ 18.5, 11 ], [ 15, 18 ], [ 5, 18 ] ], 'b');
            },
            post: (b) => { b.set(4, 12, [ 255, 236, 200 ]); b.set(5, 12, [ 255, 236, 200 ]); }
        }
    ]),

    // 일일: 달력(빨간 머리 + 고리) + 초록 체크
    daily: () => icon(B, B, [
        {
            pal: { p: '#F4E8CC', r: '#E5483F' },
            draw (P)
            {
                P.rect(2, 4, 16, 14, 'p');
                P.rect(2, 4, 16, 4, 'r');
            }
        },
        { pal: { s: '#B9B2A6' }, draw: (P) => { P.rect(5, 2, 2, 4, 's'); P.rect(13, 2, 2, 4, 's'); } },
        { pal: { g: '#4FAE3A' }, draw: (P) => { P.stamp(5, 10, [ '.......gg', '......gg.', 'gg...gg..', '.gg.gg...', '..ggg....' ], { g: 'g' }); } }
    ]),

    // 꾸미기: 화분 + 잎 + 꽃
    deco: () => icon(B, B, [
        {
            pal: { l: '#5FAE3A' },
            draw (P)
            {
                P.rect(9, 6, 2, 7, 'l');
                P.ellipse(6, 8, 3.2, 1.8, 'l');
                P.ellipse(14, 6, 3.2, 1.8, 'l');
            }
        },
        { pal: { f: '#FF8FC0' }, draw: (P) => { P.ellipse(10, 4, 2.4, 2.4, 'f'); }, post: (b) => b.set(10, 4, [ 255, 236, 140 ]) },
        {
            pal: { p: '#C8643A' },
            draw (P) { P.poly([ [ 4, 12.5 ], [ 16, 12.5 ], [ 14.5, 19 ], [ 5.5, 19 ] ], 'p'); P.rect(3, 12, 14, 2, 'p'); }
        }
    ])
};

// ---------- 홍보 칸 작은 버튼 아이콘 (12×12): 배너, 만든 사람 ----------
export const PROMO_ICONS = {
    // 배너: 노란 확성기
    banner: () => icon(12, 12, [
        {
            pal: { y: '#FFC04A', r: '#E5483F' },
            draw (P)
            {
                P.poly([ [ 1, 4 ], [ 4, 4 ], [ 10, 1 ], [ 10, 11 ], [ 4, 8 ], [ 1, 8 ] ], 'y');
                P.rect(1, 4, 3, 4, 'r');
            }
        }
    ]),
    // 만든 사람: 연필(노란 몸 + 분홍 지우개 + 나무 끝)
    credits: () => icon(12, 12, [
        {
            pal: { y: '#FFC04A', p: '#FF8FC0', w: '#E8C08A' },
            draw (P)
            {
                P.stroke([ [ 3, 9, 1.6 ], [ 8, 4, 1.6 ] ], 'y');
                P.stroke([ [ 8.6, 3.4, 1.6 ], [ 9.8, 2.2, 1.6 ] ], 'p');
                P.poly([ [ 1, 11 ], [ 1.2, 8 ], [ 4, 10.8 ] ], 'w');
            }
        }
    ])
};

// ---------- 꼬리 미끼(전장): 잘린 꼬리 조각 (기존 'tail' 크기와 비슷하게 8×5) ----------
export const tailDecoy = () => icon(10, 7, [
    {
        pal: { t: '#C08A4E' },
        draw (P)
        {
            P.stroke([ [ 1.5, 1.8, 1.1 ], [ 4, 3, 1 ], [ 6.5, 4, 0.8 ], [ 8.5, 4.8, 0.5 ] ], 't');
            P.recolor((x, y) => (x % 3 === 2 ? [ 't', DARK ] : null));
        }
    }
]);

// ---------- 무지개 카드 큰 별 (16×16, 카드에서 3배) ----------
export const rainbowStar = () =>
{
    const b = icon(S, S, [
        {
            pal: { y: '#FFE14A' },
            draw (P)
            {
                P.stamp(1, 1, [
                    '......yy......',
                    '......yy......',
                    '.....yyyy.....',
                    'yyyyyyyyyyyyyy',
                    '.yyyyyyyyyyyy.',
                    '..yyyyyyyyyy..',
                    '...yyyyyyyy...',
                    '...yyyyyyyy...',
                    '..yyyyyyyyyy..',
                    '..yyyy..yyyy..',
                    '.yyy......yyy.',
                    '.yy........yy.'
                ], { y: 'y' });
            }
        }
    ]);
    // 줄마다 무지개 색으로 물들이기(밝음·기본·어둠 비율 유지)
    const BAND = [ [ 255, 110, 110 ], [ 255, 176, 72 ], [ 255, 230, 90 ], [ 120, 220, 120 ], [ 110, 190, 255 ], [ 180, 140, 255 ] ];

    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++)
    {
        const k = (y * S + x) * 4;

        if (!b.data[k + 3]) continue;
        const band = BAND[Math.min(BAND.length - 1, Math.floor((y + x * 0.3) / 3))];
        const lum = (b.data[k] + b.data[k + 1] + b.data[k + 2]) / (3 * 230);

        for (let c = 0; c < 3; c++) b.data[k + c] = Math.max(0, Math.min(255, Math.round(band[c] * lum)));
    }

    sparkle(b, 12, 3, false);

    return b;
};

export { hash };
