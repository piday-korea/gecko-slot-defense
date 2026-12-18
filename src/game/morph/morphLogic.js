// 모프 가챠(모프 슬롯)와 모프 교체 규칙. 화면 그리기는 하지 않는다.
// 숫자(확률·가격·슈퍼푸드)는 전부 src/data/morphs.json에서 읽는다. 모프 슬롯은 둥지 슈퍼푸드(SV.nestSf)로 돌린다.
import MORPHS from '../../data/morphs.json';
import BATTLE from '../../data/battle.json';
import { SV, saveSV } from '../save';

export const GRADES = MORPHS.grades;
export const MORPH_LIST = MORPHS.morphs;
export const MORPH = Object.fromEntries(MORPH_LIST.map((m) => [ m.id, m ]));
export const GRADE = Object.fromEntries(GRADES.map((g, i) => [ g.id, { ...g, rank: i } ]));
export const SPIN_COST = MORPHS.spinCost;

export const morphName = (id) => (MORPH[id] ? MORPH[id].name : id);
export const gradeOf = (id) => GRADE[MORPH[id].grade];
export const morphsOfGrade = (g) => MORPH_LIST.filter((m) => m.grade === g);

// 성체가 시작되는 레벨 = 성체 바로 앞 단계의 upTo + 1 (지금은 71)
export const UNLOCK_LV = (() =>
{
    const i = BATTLE.stages.findIndex((s) => s.name === MORPHS.unlockStage);

    return i <= 0 ? 1 : BATTLE.stages[i - 1].upTo + 1;
})();

export const isAdult = (lv = SV.lv) => lv >= UNLOCK_LV;

// 모프 슬롯이 열렸는지 (한 번 성체가 되면 계속 열림)
export const slotOpen = () => SV.unlocked || isAdult();

// 한 번 돌린 결과 정하기: null = 꽝, 아니면 모프 id. 확률은 morphs.json 표 그대로.
export function rollMorph (rng = Math.random)
{
    let r = rng() * 100;

    if (r < MORPHS.missChance) return null;
    r -= MORPHS.missChance;

    for (const g of GRADES)
    {
        if (r < g.chance)
        {
            const list = morphsOfGrade(g.id);

            return list[Math.floor(rng() * list.length)].id;
        }

        r -= g.chance;
    }

    // 소수점 오차로 끝까지 온 경우: 가장 낮은 등급
    return morphsOfGrade(GRADES[0].id)[0].id;
}

// 릴에 보이는 아무 모프 (등급이 높을수록 덜 보이게, 등급 확률 비중)
export function randomFace (rng = Math.random)
{
    const tot = GRADES.reduce((a, g) => a + g.chance, 0);
    let r = rng() * tot;

    for (const g of GRADES)
    {
        if (r < g.chance)
        {
            const list = morphsOfGrade(g.id);

            return list[Math.floor(rng() * list.length)].id;
        }

        r -= g.chance;
    }

    return MORPH_LIST[0].id;
}

// 릴 3개가 멈출 모프: 맞으면 셋 다 같게, 꽝이면 셋이 다 같지는 않게(가끔 앞 2개만 같아 "아깝다")
export function reelFaces (result, rng = Math.random)
{
    if (result) return [ result, result, result ];

    const a = randomFace(rng);
    const b = rng() < 0.35 ? a : randomFace(rng);
    let c = randomFace(rng);

    while (a === b && c === a) c = randomFace(rng);

    return [ a, b, c ];
}

// 돌리기: 둥지 슈퍼푸드를 쓰고 결과를 정해 저장한다. 반환 { ok, result, faces, isNew, refund }
export function spinMorph (rng = Math.random)
{
    if (!slotOpen()) return { ok: false, why: 'locked' };
    if (SV.nestSf < SPIN_COST) return { ok: false, why: 'superfood' };

    SV.nestSf -= SPIN_COST;

    const result = rollMorph(rng);
    let isNew = false;
    let refund = 0;

    if (result)
    {
        const d = SV.dex[result];

        if (d) { d.n++; refund = MORPHS.superfood.dupRefund; SV.nestSf += refund; }
        else { SV.dex[result] = { n: 1, best: 0 }; isNew = true; }
    }

    saveSV();

    return { ok: true, result, faces: reelFaces(result, rng), isNew, refund };
}

// 이 모프로 바꾸면 몇 레벨부터 키우는지: 예전에 멈춰 둔 레벨(lv), 없으면 최고 레벨(best), 처음 얻은 모프는 Lv.1 (기획서 10.13-6)
// 예전 저장에는 lv가 없지만, 예전 규칙은 바꿀 때마다 Lv.1로 돌아갔으므로 마지막 레벨 = 최고 레벨이다
export function targetLevel (id)
{
    const d = SV.dex[id];

    if (!d) return 1;

    return Math.max(1, d.lv || d.best || 1);
}

// 모프 교체: 지금 모프의 레벨·경험치를 도감에 멈춰 두고, 고른 모프가 멈춰 있던 레벨·경험치로 이어서 키운다.
// 예전 규칙의 공격력 누적 보너스(SV.bonus)는 더 늘지 않는다(모프 수집 보너스로 대체, 기획서 10.3). 이전 모프는 도감에 그대로 남는다.
// 둥지 크레가 부화한 크레(SV.nestCre, 기획서 10.20)였으면: 그 개체에 레벨·경험치를 멈춰 두고 목록으로 돌려보낸다(같은 모프의 도감 크레로도 바꿀 수 있음)
export function swapMorph (id)
{
    if (!SV.dex[id] || (id === SV.morph && !SV.nestCre)) return false;

    recordBest();

    const cur = SV.nestCre ? (SV.cres || []).find((c) => c.id === SV.nestCre) : SV.dex[SV.morph];

    if (cur) { cur.lv = SV.lv; cur.exp = SV.exp; }
    SV.nestCre = null;

    const d = SV.dex[id];
    const lv = targetLevel(id);

    SV.morph = id;
    SV.lv = lv;
    SV.exp = d.lv === lv ? (d.exp || 0) : 0;
    recordBest();
    saveSV();

    return true;
}

// 지금 모프로 찍은 최고 레벨을 도감에 적기
export function recordBest ()
{
    const d = SV.dex[SV.morph] || (SV.dex[SV.morph] = { n: 1, best: 0 });

    d.best = Math.max(d.best || 0, SV.lv);
}

// 판이 끝날 때: 성체를 처음 달성했으면 모프 슬롯을 열고 둥지 슈퍼푸드 선물. 준 양을 돌려준다(저장은 부른 쪽이 한다).
export function grantAdultGift ()
{
    if (SV.unlocked || !isAdult()) return 0;

    SV.unlocked = true;
    SV.nestSf += MORPHS.superfood.unlockGift;

    return MORPHS.superfood.unlockGift;
}

// 확률 공개 표: [ { grade, name, chance, each, morphs } ], 꽝 포함
export function oddsTable ()
{
    return {
        miss: MORPHS.missChance,
        rows: GRADES.map((g) =>
        {
            const list = morphsOfGrade(g.id);

            return { grade: g, chance: g.chance, each: g.chance / list.length, morphs: list };
        })
    };
}
