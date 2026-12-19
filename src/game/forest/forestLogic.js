// 뉴칼레도니아 숲 · 모프별 서식 버프 규칙 (기획서 10.21). 화면 그리기는 하지 않는다(화면은 scenes/forestScreen.js).
// 숫자(단계 마릿수·버프 수치)는 전부 src/data/forest.json.
//
// 서식으로 세는 것: 부화로 태어난 크레(SV.cres)만. 도감 크레(원조 14종)는 세지 않는다. [내 크레] 목록에 있든 둥지 크레든 다 센다.
// 겉모습 모프(genetics.js morphOf) 기준: 헷은 그 열성 모프로 안 세고, 슈퍼 카푸치노·슈퍼 세이블은 카푸치노·세이블로 센다.
// 저장: SV.forestOpen = 숲이 열렸는지(한 번 열리면 계속), SV.forestNoticed = "열렸어요" 알림을 보여 줬는지.
import FOREST from '../../data/forest.json';
import MORPHS from '../../data/morphs.json';
import FEED from '../../data/feed.json';
import BATTLE from '../../data/battle.json';
import MATING from '../../data/mating.json';
import { SV, saveSV } from '../save';
import { morphOf, newSeed, founderPattern, founderGenome } from '../mating/genetics';

export { FOREST };
export const TIERS = FOREST.tiers;
export const MAX_TIER = TIERS.length;
export const MORPH_IDS = MORPHS.morphs.map((m) => m.id).filter((id) => FOREST.buffs[id]);
export const buffOf = (m) => FOREST.buffs[m];

// ---------- 해금 ----------
// 메이팅 알이 처음 부화하면 열림 (예전 저장에 이미 부화한 크레가 있어도 열림)
export function forestOpen ()
{
    if (!SV.forestOpen && SV.cres.length > 0)
    {
        SV.forestOpen = true;
        saveSV();
    }

    return !!SV.forestOpen;
}

// "뉴칼레도니아가 열렸어요!" 알림을 아직 안 보여 줬으면 true (보여 주면 markForestNoticed)
export const forestNoticePending = () => forestOpen() && !SV.forestNoticed;

export function markForestNoticed ()
{
    SV.forestNoticed = true;
    saveSV();
}

// ---------- 마릿수·단계 ----------
// 모프마다 서식 마릿수 { 모프id: n }
export function habitatCounts ()
{
    const out = Object.fromEntries(MORPH_IDS.map((m) => [ m, 0 ]));

    for (const c of SV.cres)
    {
        const m = morphOf(c.g);

        if (m in out) out[m]++;
    }

    return out;
}

// 마릿수 → 단계 (0 = 버프 없음, 1~MAX_TIER)
export function tierOf (n)
{
    let t = 0;

    TIERS.forEach((need, i) => { if (n >= need) t = i + 1; });

    return t;
}

// 다음 단계까지 필요한 마릿수 (최대면 null)
export const nextNeed = (n) => (tierOf(n) >= MAX_TIER ? null : TIERS[tierOf(n)]);

// 버프 수치 (단계 t, 0이면 0)
export const buffValue = (m, t) => (t > 0 ? FOREST.buffs[m].values[t - 1] : 0);

// 수치를 화면 글자로: 0.04 → "4", 0.005 → "0.5", 8 → "8"
const shown = (b, v) => (b.pct ? String(+(v * 100).toFixed(1)) : String(v));

// 버프 설명 한 줄 ("슬롯 비용 -4%"). 단계 t (0이면 1단계 값으로 미리보기)
export function buffDesc (m, t, short = false)
{
    const b = FOREST.buffs[m];

    return (short && b.short ? b.short : b.desc).replace('{v}', shown(b, b.values[Math.max(1, t) - 1]));
}

// 모프마다 화면용 정보 [ { id, n, tier, value, desc, next } ] (도감 순서)
export function habitatList ()
{
    const cnt = habitatCounts();

    return MORPH_IDS.map((m) =>
    {
        const n = cnt[m];
        const tier = tierOf(n);

        return { id: m, n, tier, value: buffValue(m, tier), desc: buffDesc(m, tier), next: nextNeed(n), buff: FOREST.buffs[m] };
    });
}

// ---------- 전투가 읽는 합계 ----------
// { exp, startGold, killGold, spinDisc, skillCd, goldBug, eggChance, dealerAtk, dealerSpd, bossDmg, feedBoost, nestHp, nestGold, dailyDmg }
export const EMPTY = Object.freeze(Object.fromEntries(Object.values(FOREST.buffs).map((b) => [ b.effect, 0 ])));

export function forestTotals ()
{
    const t = { ...EMPTY };

    for (const h of habitatList()) t[h.buff.effect] += h.value;

    return t;
}

// 켜진 버프만 (출발 준비 요약 등): [ "딜러 공격력 +4%", ... ], short면 짧은 글 [ "딜러 공격 +4%", ... ]
export const activeDescs = (short = false) => habitatList().filter((h) => h.tier > 0).map((h) => (short ? buffDesc(h.id, h.tier, true) : h.desc));

// 알 심볼 비중 배수 (알 보너스 확률 +x → 비중 ×(1 + x × eggWeightPerChance))
export const eggWeightMult = (F) => 1 + (F ? F.eggChance : 0) * FOREST.eggWeightPerChance;

// 프라푸치노: 먹이주기 버프 합계(feedLogic buffTotals 결과)를 키운다. 개수 버프는 그대로, 시작 골드·둥지 체력은 반올림
export function boostFeed (B, F)
{
    const k = F ? F.feedBoost : 0;

    if (!k) return B;
    const out = { ...B };

    for (const e of FOREST.feedBoostEffects)
    {
        if (!out[e]) continue;
        out[e] = FEED.pctEffects.includes(e) ? out[e] * (1 + k) : Math.round(out[e] * (1 + k));
    }

    return out;
}

// ---------- 개발용 확인 (?test=forest, 개발 화면에서만) ----------
// 둥지 크레가 아닌 부화한 크레를 비우고, 모프마다 test.counts 마릿수를 차례로 넣는다. &n=100이면 보관함이 꽉 찰 때까지
if (import.meta.env.DEV) try
{
    const url = new URL(window.location.href);

    if (url.searchParams.get('test') === 'forest')
    {
        const fill = Number(url.searchParams.get('n')) || 0;

        url.searchParams.delete('test');
        url.searchParams.delete('n');
        window.history.replaceState(null, '', url);

        const HOUR = 3600 * 1000;
        const adultH = MATING.growHours[BATTLE.stages[BATTLE.stages.length - 1].name];
        const counts = FOREST.test.counts;
        let k = 0;
        const add = (m) =>
        {
            const seed = newSeed();
            // 부화 시각을 섞어서 베이비·아성체·성체가 고루 (성체가 조금 더 많게)
            const age = [ 1, 30, adultH + 1, adultH + 5 ][k++ % 4] * HOUR;

            SV.cres.push({ id: `c${SV.nextCre++}`, seed, g: founderGenome(m), pat: founderPattern(seed), par: null, parName: [ '확인용', '확인용' ], born: Date.now() - age });
        };

        SV.cres = SV.cres.filter((c) => c.id === SV.nestCre);
        MORPH_IDS.forEach((m, i) => { for (let j = 0; j < counts[i % counts.length]; j++) add(m); });
        for (let i = 0; SV.cres.length < Math.min(fill, MATING.storageMax); i++) add(MORPH_IDS[i % MORPH_IDS.length]);
        SV.forestOpen = true;
        SV.forestNoticed = false;
        saveSV();
    }
}
catch (e) { /* 주소를 못 읽어도 계속 */ }
