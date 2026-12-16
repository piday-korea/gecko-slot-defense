// 먹이주기 규칙 (기획서 10.7, 10.2-1): 둥지 슈퍼푸드나 둥지 골드로 크레에게 먹이를 주면 다음 판에만 쓰이는 랜덤 버프 1개.
// 화면 그리기는 하지 않는다(feedScreen.js). 숫자(비용·경험치·확률·버프)는 전부 src/data/feed.json에서 읽는다.
// 저장: SV.buffs = 받은 버프 id 목록(최대 maxBuffs개), SV.feedOpen = 열렸는지. 버프는 판이 시작될 때 takeBuffs()로 꺼내 비운다.
import FEED from '../../data/feed.json';
import SLOT from '../../data/slot.json';
import { SV, saveSV, addExp, stageName } from '../save';
import { recordBest, grantAdultGift } from '../morph/morphLogic';
import { claimFor } from '../morph/collection';
import { symbolWeights, summonTable } from '../slot/upgradeLogic';
import { addProgress } from '../daily/dailyLogic';

export const KINDS = FEED.kinds;
export const MAX_BUFFS = FEED.maxBuffs;
export const BUFF = Object.fromEntries(FEED.buffs.map((b) => [ b.id, b ]));
export const GRADE = Object.fromEntries(FEED.grades.map((g, i) => [ g.id, { ...g, rank: i } ]));

export const feedOpen = () => !!SV.feedOpen;
export const buffList = () => SV.buffs.filter((id) => BUFF[id]);
export const slotsFull = () => buffList().length >= MAX_BUFFS;

// 버프 설명 한 줄. n = 몇 개 겹쳤는지(같은 버프는 효과를 더함)
export function buffDesc (id, n = 1)
{
    const b = BUFF[id];
    const v = b.value * n;
    const shown = FEED.pctEffects.includes(b.effect) ? +(v * 100).toFixed(1) : v;

    return b.desc.replace('{v}', shown);
}

// 같은 버프를 묶어서 [ { id, n } ] (처음 받은 순서)
export function groupBuffs (ids = buffList())
{
    const out = [];

    for (const id of ids)
    {
        if (!BUFF[id]) continue;
        const g = out.find((x) => x.id === id);

        if (g) g.n++;
        else out.push({ id, n: 1 });
    }

    return out;
}

// 버프 효과 합계 (전투가 읽는 값). 같은 버프는 더한다
export function buffTotals (ids = [])
{
    const t = { heroAtk: 0, startGold: 0, nestHp: 0, skillCd: 0, freeCard: 0, dealerSpd: 0, star2: 0, expBonus: 0, freeSpins: 0 };

    for (const id of ids) if (BUFF[id]) t[BUFF[id].effect] += BUFF[id].value;

    return t;
}

// 이 먹이로 지금 먹일 수 있는지. 못 하면 이유 문구
export function canFeed (kind)
{
    const K = KINDS[kind];

    if (!feedOpen()) return { ok: false, why: '보스를 처음 잡으면 열려요' };
    if (slotsFull()) return { ok: false, why: `버프 칸 ${MAX_BUFFS}개가 꽉 찼어요. 다음 판에서 쓰면 비워져요` };
    const short = K.cost - (SV[K.wallet] || 0);

    if (short > 0) return { ok: false, why: kind === 'sf' ? `둥지 슈퍼푸드가 ${short}개 모자라요` : `둥지 골드가 ${short.toLocaleString()} 모자라요` };

    return { ok: true };
}

// 확률표: 이 먹이로 각 버프가 나올 확률(%) [ { id, grade, chance } ] (같은 등급 안에서는 똑같이 나눔)
export function feedOdds (kind)
{
    const grades = KINDS[kind].grades.map((g) => GRADE[g]);
    const tot = grades.reduce((a, g) => a + g.chance, 0);
    const rows = [];

    for (const g of grades)
    {
        const list = FEED.buffs.filter((b) => b.grade === g.id);
        const gc = g.chance / tot * 100;

        for (const b of list) rows.push({ id: b.id, grade: g, gradeChance: gc, chance: gc / list.length });
    }

    return rows;
}

// 버프 하나 뽑기 (rng 주입 가능)
export function rollBuff (kind, rng = Math.random)
{
    const rows = feedOdds(kind);
    let r = rng() * 100;

    for (const row of rows)
    {
        r -= row.chance;
        if (r < 0) return row.id;
    }

    return rows[rows.length - 1].id;
}

// 먹이 주기: 재화를 쓰고 버프 1개 + 크레 경험치. 결과 { ok, id, exp, before, after, grew, col, gift } (못 하면 { ok: false, why })
export function feed (kind, rng = Math.random)
{
    const chk = canFeed(kind);

    if (!chk.ok) return chk;

    const K = KINDS[kind];
    const id = rollBuff(kind, rng);
    const before = SV.lv;
    const beforeStage = stageName(before);

    SV[K.wallet] -= K.cost;
    SV.buffs = [ ...buffList(), id ];
    addExp(K.exp);
    recordBest();

    // 먹이로 성장 단계가 올라도 모프 수집 보너스·성체 선물은 정산 때와 똑같이 받는다
    const col = claimFor(SV.morph, SV.lv);
    const gift = grantAdultGift();

    addProgress('feed', 1); // 일일 미션: 먹이주기
    saveSV();

    return { ok: true, id, exp: K.exp, before, after: SV.lv, grew: stageName(SV.lv) !== beforeStage, col, gift };
}

// 판이 시작될 때: 버프를 모두 꺼내 쓰고 비운다 (다음 1판만, 기획서 10.13-8)
export function takeBuffs ()
{
    const ids = buffList();

    if (SV.buffs.length)
    {
        SV.buffs = [];
        saveSV();
    }

    return ids;
}

// ★2 딜러 버프: 슬롯 심볼 비중으로 계열(전설 등 제외) → 그 계열 소환 비중으로 딜러 id
// 소환 비중은 딜러 슬롯 레벨을 따른다(아직 안 열린 리키에너스 등은 안 나옴)
export function rollStar2Dealer (rng = Math.random)
{
    const W = symbolWeights();
    const fams = Object.keys(SLOT.summon).filter((f) => !FEED.star2.excludeFamilies.includes(f) && W[f] && W[f].weight > 0);
    const pick = (list, w) =>
    {
        const tot = list.reduce((a, x) => a + w(x), 0);
        let r = rng() * tot;

        for (const x of list)
        {
            r -= w(x);
            if (r < 0) return x;
        }

        return list[list.length - 1];
    };
    const f = pick(fams, (k) => W[k].weight);

    return pick(summonTable(f).filter((s) => s.weight > 0), (s) => s.weight).id;
}

export const STAR2_STAR = FEED.star2.star;
export const MIN_SKILL_CD = FEED.minSkillCd;
