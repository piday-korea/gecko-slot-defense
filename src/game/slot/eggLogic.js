// 알 보너스 규칙 (기획서 3장 "알 보너스"): 알 고르기 → 횟수·배율 정하기 → 무료 스핀.
// 화면과 상관없는 계산만 있다. 숫자는 전부 src/data/egg.json에서 읽는다.
import EGG from '../../data/egg.json';
import { morphName } from '../morph/morphLogic';

export { EGG };

const tot = (o) => Object.values(o).reduce((a, v) => a + v, 0);

// 비중표에서 하나 뽑기 → 키(숫자)
function pickKey (table, rng)
{
    let r = rng() * tot(table);

    for (const k of Object.keys(table))
    {
        r -= table[k];
        if (r < 0) return +k;
    }

    return +Object.keys(table)[0];
}

// 알 개수에 따른 횟수 배수 (5개 이상은 5개로)
export const spinScale = (eggs) => EGG.spinScaleByEggs[Math.min(5, Math.max(3, eggs))] || 1;
export const scaledSpins = (spins, eggs) => Math.ceil(spins * spinScale(eggs));

// 고를 수 있는 알 5종 (알 개수 반영): [{ id, morph, name, spins, mult }]
export const eggChoices = (eggs) => EGG.eggs.map((e) => ({ ...e, name: morphName(e.morph), spins: scaledSpins(e.spins, eggs) }));

// 랜덤 알을 깼을 때: { spins, mult, morph, albino }
export function rollRandom (eggs, rng = Math.random)
{
    const R = EGG.random;

    if (rng() < R.albinoChance) return { spins: scaledSpins(EGG.albino.spins, eggs), mult: EGG.albino.mult, morph: EGG.albino.morph, albino: true };

    const mult = pickKey(R.mult, rng);

    return { spins: scaledSpins(pickKey(R.spins, rng), eggs), mult, morph: R.morphByMult[mult], albino: false };
}

// 랜덤 알 연출용: 아무 횟수·배율 하나 (확률과 상관없이 고르게)
export function anyRoll (rng = Math.random)
{
    const s = Object.keys(EGG.random.spins);
    const m = Object.keys(EGG.random.mult);

    return { spins: +s[Math.floor(rng() * s.length)], mult: +m[Math.floor(rng() * m.length)] };
}

// 마지막 스핀 보장(#46, egg.json lastSpinPity): 이 알 보너스 E의 다음 무료 스핀이 마지막인데 지금까지 모두 꽝(딜러·골드 0)이면 true.
// left = 이번 스핀을 빼고 남은 무료 스핀 수
export function lastSpinPity (E, left)
{
    const P = EGG.lastSpinPity;

    return !!(P && E && P.morphs.includes(E.morph) && left <= 0 && !E.gold && !E.dealers);
}

// 무료 스핀 중 알이 또 떴을 때 더하는 횟수
export const retriggerSpins = (base) => Math.ceil(base / EGG.retriggerDiv);

// 설명서 확률 표: 랜덤 알의 횟수·배율·알비노 확률(%)과 15회×16배 같은 조합 확률
export function randomOdds ()
{
    const R = EGG.random;
    const rest = 1 - R.albinoChance;
    const ts = tot(R.spins);
    const tm = tot(R.mult);
    const spins = Object.keys(R.spins).map((k) => ({ v: +k, weight: R.spins[k], chance: R.spins[k] / ts * 100 }));
    const mult = Object.keys(R.mult).map((k) => ({ v: +k, weight: R.mult[k], chance: R.mult[k] / tm * 100, morph: morphName(R.morphByMult[k]) }));
    const topS = spins[spins.length - 1];
    const topM = mult[mult.length - 1];

    return {
        albino: R.albinoChance * 100,
        rest: rest * 100,
        spins,
        mult,
        top: { spins: topS.v, mult: topM.v, chance: topS.chance / 100 * topM.chance / 100 * rest * 100 }
    };
}
