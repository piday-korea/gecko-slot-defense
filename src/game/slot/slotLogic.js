// 슬롯 규칙: 릴 결과 만들기 → 당첨 찾기 → 보상 정하기.
// 화면과 상관없는 계산만 있다. 숫자(확률·당첨표)는 전부 src/data/slot.json에서 읽는다.
// v4 프로토타입(prototype/gecko-slot-defense-v4-landscape.html)의 genGrid / evalGrid / resolve와 같은 규칙이다.
// 전설 심볼 비중과 계열 안 소환 비중은 딜러 슬롯 레벨에 따른다(슬롯 강화, upgradeLogic.js).
import SLOT from '../../data/slot.json';
import { symbolWeights, summonTable } from './upgradeLogic';

const WILD = SLOT.wildSymbol;
const EGG = SLOT.eggSymbol;
const FAMILIES = Object.keys(SLOT.familyRank);

export const isFamily = (s) => FAMILIES.includes(s);

// 비중(weight)대로 하나 뽑기. skip(k)가 true인 것은 빼고 뽑는다.
function pickWeighted (table, rng, skip)
{
    const keys = Object.keys(table);
    let total = 0;

    for (const k of keys) if (!skip || !skip(k)) total += table[k].weight;

    let r = rng() * total;

    for (const k of keys)
    {
        if (skip && skip(k)) continue;
        r -= table[k].weight;
        if (r < 0) return k;
    }

    return keys[0];
}

// 숲 버프(알비노, 기획서 10.21): 알 심볼 비중 배수. 판이 시작될 때 battle.js newRun이 정한다(버프 없으면 1)
let eggWeightMult = 1;

export const setEggWeightMult = (m) => { eggWeightMult = m > 0 ? m : 1; };

// 릴 심볼 비중: 슬롯 강화 레벨 비중(upgradeLogic.js) + 숲 버프 알 비중. eggMult를 주면 그 값으로(확률 공개 화면용)
export function reelWeights (eggMult = eggWeightMult)
{
    const table = symbolWeights();

    if (eggMult === 1) return table;

    return { ...table, [EGG]: { ...table[EGG], weight: table[EGG].weight * eggMult } };
}

// 5릴 × 3줄 결과를 만든다. grid[릴][줄] = 심볼 키
export function genGrid (rng = Math.random)
{
    const grid = [];
    const table = reelWeights();

    for (let i = 0; i < SLOT.reels; i++)
    {
        const noWild = (k) => k === WILD && SLOT.wildBlockedReels.includes(i);
        const pick = (skip) => pickWeighted(table, rng, skip);
        let col = [];

        for (let r = 0; r < SLOT.rows; r++) col.push(pick(noWild));

        // 같은 심볼이 2~3칸 이어지는 "스택"
        if (rng() < SLOT.stackChance)
        {
            const s = pick((k) => noWild(k) || k === EGG);
            const n = rng() < SLOT.stack3Chance ? 3 : 2;
            const start = n === 3 ? 0 : Math.floor(rng() * 2);

            for (let j = start; j < start + n; j++) col[j] = s;
        }

        // 가운데 릴이 크레 와일드로 가득 차기
        if (SLOT.fullWildReels.includes(i) && rng() < SLOT.fullWildChance)
        {
            col = col.map(() => WILD);
        }

        // 알은 릴마다 최대 maxEggsPerReel개
        let eggs = 0;

        col = col.map((s) =>
        {
            if (s === EGG)
            {
                eggs++;
                if (eggs > SLOT.maxEggsPerReel) return pick((k) => noWild(k) || k === EGG);
            }

            return s;
        });

        grid.push(col);
    }

    return grid;
}

// 당첨 찾기: 20개 라인마다 왼쪽부터 같은 심볼(와일드는 무엇이든 대신)이 3개 이상이면 당첨
export function evalGrid (grid)
{
    const hits = [];

    SLOT.lines.forEach((line, li) =>
    {
        const s0 = grid[0][line[0]];

        if (s0 === EGG) return;

        let count = 1;

        for (let i = 1; i < SLOT.reels; i++)
        {
            const s = grid[i][line[i]];

            if (s === s0 || s === WILD) count++;
            else break;
        }

        if (count >= 3) hits.push({ line: li, symbol: s0, count });
    });

    let eggs = 0;

    grid.forEach((col) => col.forEach((s) => { if (s === EGG) eggs++; }));

    const fullWild = (i) => grid[i].every((s) => s === WILD);

    return {
        hits,
        eggs,
        awake: SLOT.awakeReels.every(fullWild),
        big: SLOT.bigAwakeReels.every(fullWild)
    };
}

// 계열 안에서 소환될 종류 뽑기 (딜러 슬롯 레벨의 등급 배수·잠금 적용)
function pickSpecies (family, rng)
{
    const list = summonTable(family);
    const table = {};

    list.forEach((s, i) => { table[i] = s; });

    return list[+pickWeighted(table, rng)];
}

// 한 번 돌린 결과를 정리한다: 소환·골드·먹이·알 보너스·각성과 화면에 띄울 문구
// opts.free = 무료 스핀(각성 없음), opts.mult = 무료 스핀 보상 배수(골드·먹이에만, 딜러 소환에는 안 곱함)
export function resolveSpin (grid, rng = Math.random, opts = {})
{
    const free = !!opts.free;
    const mult = free ? (opts.mult || 1) : 1;
    const r = evalGrid(grid);
    const P = SLOT.payout;
    let gold = 0;
    let food = 0;
    let best = null;

    // 가장 좋은 계열 당첨 하나만 소환 (연속 수가 많은 것, 같으면 순위가 높은 것)
    for (const h of r.hits)
    {
        if (!isFamily(h.symbol)) continue;
        if (!best || h.count > best.count || (h.count === best.count && SLOT.familyRank[h.symbol] > SLOT.familyRank[best.symbol])) best = h;
    }

    // 나머지 당첨은 골드·먹이로
    for (const h of r.hits)
    {
        if (h === best) continue;

        if (isFamily(h.symbol))
        {
            gold += P.familyGoldPerMatch * h.count;
            food += P.familyFoodPerMatch * h.count;
        }
        else
        {
            const v = SLOT.symbols[h.symbol].gold[h.count - 3];

            gold += v;
            food += v;
        }
    }

    gold = Math.round(gold * P.goldFactor) * mult;
    food *= mult;

    const messages = [];
    let summon = null;

    if (best)
    {
        const sp = pickSpecies(best.symbol, rng);
        const star = best.count - 2;

        summon = { id: sp.id, name: sp.name, family: best.symbol, star, count: best.count };
        messages.push(`${best.count}연속! ${sp.name} ${'★'.repeat(star)}`);
    }

    if (gold) messages.push(`골드 +${gold}${mult > 1 ? ' (×' + mult + ')' : ''}`);
    if (!best && !gold && r.eggs < SLOT.eggBonusMin && !r.awake) messages.push('꽝! 다음엔 이어질 거예요');
    if (!free && r.big) messages.push('크레 대각성!');
    else if (!free && r.awake) messages.push('크레 각성!');

    // 알이 eggBonusMin개 이상이면 알 보너스(알 고르기 → 무료 스핀, slot/eggLogic.js). 무료 스핀 중이면 횟수 추가
    const eggBonus = r.eggs >= SLOT.eggBonusMin;

    if (eggBonus && !free) messages.push(`알 ${r.eggs}개! 알 보너스`);

    const jackpot = !!best && (best.count === SLOT.jackpotCount || best.symbol === SLOT.jackpotFamily);

    return { ...r, free, mult, best, summon, gold, food, eggBonus, jackpot, messages };
}

// 지금 한 번 돌리는 가격: 돌린 횟수와 지금 웨이브에 따라 오른다
// disc = 숲 버프(아잔틱) 할인 비율(0.04 = -4%): 할인한 값을 반올림, 최소 1
export function spinCost (spins, wave = 1, disc = 0)
{
    const base = SLOT.spinCost.base + Math.floor(spins / SLOT.spinCost.addEvery) * SLOT.spinCost.add
        + Math.floor(Math.max(0, wave - 1) * (SLOT.spinCost.perWave || 0));

    return disc > 0 ? Math.max(1, Math.round(base * (1 - disc))) : base;
}

// 릴에 표시할 이름
export const symbolLabel = (k) => SLOT.symbols[k].short || SLOT.symbols[k].name;

// 연출용: 돌아가는 동안 지나가는 아무 심볼 하나
export const randomSymbol = (reel, rng = Math.random) =>
    pickWeighted(reelWeights(), rng, (k) => k === WILD && SLOT.wildBlockedReels.includes(reel));

export { SLOT };
