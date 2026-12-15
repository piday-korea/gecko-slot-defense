// 슬롯 강화 규칙 (기획서 10.2): 딜러 슬롯·스킬 슬롯 레벨(1~10)과 그 레벨에서 바뀌는 값.
// 화면 그리기는 하지 않는다(scenes/upgradeScreen.js). 숫자는 전부 src/data/upgrades.json에서 읽는다.
// 저장: SV.slotLv = { dealer, skill }. 열림 조건은 출발 준비와 같다(SV.prepOpen).
import UP from '../../data/upgrades.json';
import SLOT from '../../data/slot.json';
import DEALERS from '../../data/dealers.json';
import SKILLS from '../../data/skills.json';
import { SV, saveSV } from '../save';

export { UP };
export const MAX_LV = UP.maxLevel;
export const KIND_NAME = { dealer: '딜러 슬롯', skill: '스킬 슬롯' };

export const upgradeOpen = () => !!SV.prepOpen;
export const slotLv = (kind) => Math.min(MAX_LV, Math.max(1, SV.slotLv[kind] || 1));

// 레벨 lv의 값 (lv를 안 주면 지금 레벨)
export const dealerOpts = (lv = slotLv('dealer')) => UP.dealer.levels[Math.min(MAX_LV, lv) - 1];
export const skillOpts = (lv = slotLv('skill')) => UP.skill.levels[Math.min(MAX_LV, lv) - 1];

// 다음 레벨로 올리는 비용 (최고 레벨이면 null)
export const upgradeCost = (kind) =>
{
    const lv = slotLv(kind);

    return lv >= MAX_LV ? null : UP.cost[lv - 1];
};

// 강화: 둥지 골드를 쓰고 바로 한 레벨 올린다. 못 하면 이유 문구, 되면 null
export function tryUpgrade (kind)
{
    const cost = upgradeCost(kind);

    if (cost === null) return '이미 최고 레벨이에요';
    if (SV.nestGold < cost) return '둥지 골드가 모자라요';

    SV.nestGold -= cost;
    SV.slotLv[kind] = slotLv(kind) + 1;
    saveSV();

    return null;
}

// ---------- 딜러 슬롯 ----------
const LG = SLOT.jackpotFamily;

// 릴 심볼 비중 (전설 심볼 비중만 딜러 슬롯 레벨에 따름). { 심볼: { ...심볼, weight } }
export function symbolWeights (lv = slotLv('dealer'))
{
    const out = {};

    for (const k in SLOT.symbols) out[k] = k === LG ? { ...SLOT.symbols[k], weight: dealerOpts(lv).lgWeight } : SLOT.symbols[k];

    return out;
}

// 이 딜러가 소환 후보에 들어가는 딜러 슬롯 레벨 (제한 없으면 1)
export const speciesUnlockLv = (id) => UP.dealer.unlockSpecies[id] || 1;

// 계열 안 소환 표: 등급 배수를 곱하고, 아직 안 열린 딜러는 비중 0. [ { id, name, weight, base, locked } ]
export function summonTable (family, lv = slotLv('dealer'))
{
    const gm = dealerOpts(lv).gradeMult;

    return SLOT.summon[family].map((s) =>
    {
        const locked = lv < speciesUnlockLv(s.id);
        const grade = DEALERS.dealers[s.id] && DEALERS.dealers[s.id].grade;
        const weight = locked ? 0 : +(s.weight * (gm[grade] || 1)).toFixed(2);

        return { id: s.id, name: s.name, base: s.weight, weight, locked };
    });
}

// ---------- 스킬 슬롯 ----------
export const skillUnlockLv = (k) => UP.skill.unlockSkills[k] || 1;
export const skillOpen = (k, lv = slotLv('skill')) => lv >= skillUnlockLv(k);
export const maxSkillSlots = (lv = slotLv('skill')) => SKILLS.maxSlots + skillOpts(lv).extraSlots;
export const GOLD_LEVELS = UP.skill.goldLevels;
export const RAINBOW_LEVELS = UP.skill.rainbowLevels;
