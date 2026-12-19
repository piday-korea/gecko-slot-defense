// 일일 콘텐츠(기획서 10.8)와 둥지 꾸미기(기획서 10.2-1)의 규칙. 화면은 그리지 않는다(dailyScreen.js, decoScreen.js가 그림).
// - 하루: 기기 시간 날짜(YYYY-MM-DD)가 저장된 날짜보다 뒤면 미션·일일 보스 횟수를 새로 한다.
// - 오프라인 보상: 마지막으로 게임을 켜 둔 시간(lastSeen)부터 지난 시간을 쌓아 두었다가 둥지에서 받는다. 시계를 되돌렸으면 0.
// - 꾸미기: 한 번 사면 영구, 켜고 끌 수 있음. 겉모습만 바뀐다.
// 숫자는 모두 daily.json에 있다. 저장 칸: SV.daily, SV.deco, SV.lastSeen, SV.offMin (save.js)
import DAILY from '../../data/daily.json';
import ENEMIES from '../../data/enemies.json';
import { SV, saveSV, addExp } from '../save';
import { stageOpen, stageBosses, bestWaveSum, STAGE_LIST } from '../battle/stageLogic';
import { recordBest, grantAdultGift } from '../morph/morphLogic';
import { claimFor } from '../morph/collection';

const M = DAILY.missions;
const B = DAILY.boss;
const O = DAILY.offline;
const D = DAILY.deco;

export { DAILY };

// ---------- 하루 ----------
const pad = (n) => String(n).padStart(2, '0');

// 기기 시간 기준 오늘 날짜 글자 (예: 2026-12-16). 글자로 비교해도 날짜 순서와 같다
export function dayKey (d = new Date())
{
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// 저장 칸이 없거나 깨졌으면 빈 하루로
function ensure ()
{
    if (!SV.daily || typeof SV.daily !== 'object') SV.daily = {};
    const d = SV.daily;

    if (typeof d.day !== 'string') d.day = '';
    if (!Array.isArray(d.missions)) d.missions = [];
    if (!(d.bossUsed >= 0)) d.bossUsed = 0;
    if (!(d.bossExtra >= 0)) d.bossExtra = 0; // 광고로 늘린 오늘 도전 수 (기획서 10.23)

    return d;
}

export const missionsOpen = () => SV.lv >= M.unlockLv;
export const bossOpen = () => !!(SV.cleared && SV.cleared[B.unlockClear]);
export const dailyOpen = () => missionsOpen() || bossOpen();

// 오늘 낼 수 있는 미션 (아직 안 열린 기능의 미션은 뺌)
function eligible ()
{
    return M.list.filter((x) => !x.need || (x.need === 'feed' && SV.feedOpen) || (x.need === 'boss' && bossOpen()));
}

function rollMissions ()
{
    const pool = eligible().slice();
    const out = [];

    while (out.length < M.perDay && pool.length)
    {
        const x = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];

        out.push({ id: x.id, n: 0, got: false });
    }

    return out;
}

// 날짜가 바뀌었으면 새 하루로. 크레 Lv5가 오늘 처음 되었으면 그때 미션을 준다. 바뀐 게 있으면 저장
export function refreshDay ()
{
    const d = ensure();
    const today = dayKey();
    let changed = false;

    if (today > d.day)
    {
        d.day = today;
        d.missions = [];
        d.allGot = false;
        d.bossUsed = 0;
        d.bossExtra = 0;
        changed = true;
    }

    if (!d.missions.length && missionsOpen())
    {
        d.missions = rollMissions();
        changed = d.missions.length > 0 || changed;
    }

    if (changed) saveSV();

    return d;
}

// ---------- 일일 미션 ----------
export const missionDef = (id) => M.list.find((x) => x.id === id);
export const missionText = (def) => def.text.replace('{n}', def.target.toLocaleString());

// 오늘 미션 목록 [{ def, n 진행, target, done 다 했는지, got 보상 받았는지 }]
export function missions ()
{
    return refreshDay().missions.map((m) =>
    {
        const def = missionDef(m.id);

        return def ? { def, n: Math.min(m.n, def.target), target: def.target, done: m.n >= def.target, got: m.got } : null;
    }).filter(Boolean);
}

// 미션 진행 더하기. kind = kill·spin·wave·feed·boss·merge·cast. wave는 가장 높은 값을 남긴다. 저장은 하지 않음(save = true면 저장)
export function addProgress (kind, n, save = false)
{
    if (!n) return;

    const d = refreshDay();

    for (const m of d.missions)
    {
        const def = missionDef(m.id);

        if (!def || def.kind !== kind) continue;
        m.n = kind === 'wave' ? Math.max(m.n, n) : m.n + n;
    }

    if (save) saveSV();
}

// 판이 끝날 때 한 번에 (battle.js endRun)
export function addRunProgress (S)
{
    addProgress('kill', S.kills);
    addProgress('spin', S.rolls);
    if (!S.daily) addProgress('wave', S.wave);
    addProgress('merge', S.merges);
    addProgress('cast', S.casts);
}

// 미션 i의 보상 받기. 세 개를 모두 받으면 다 함 보너스도 같이. 결과 { ok, gold, sf, all } (못 받으면 { ok: false })
export function claimMission (i)
{
    const d = refreshDay();
    const m = d.missions[i];
    const def = m && missionDef(m.id);

    if (!def || m.got || m.n < def.target) return { ok: false };

    m.got = true;
    SV.nestGold += M.gold;
    SV.nestSf += M.sf;

    let all = 0;

    if (!d.allGot && d.missions.every((x) => x.got))
    {
        d.allGot = true;
        all = M.allSf;
        SV.nestSf += all;
    }

    saveSV();

    return { ok: true, gold: M.gold, sf: M.sf, all };
}

export const claimableCount = () => missions().filter((m) => m.done && !m.got).length;

// ---------- 일일 보스 ----------
export const bossLeft = () => { const d = refreshDay(); return Math.max(0, B.perDay + d.bossExtra - d.bossUsed); };

// 오늘 도전 수 (기본 + 광고로 늘린 것)
export const bossToday = () => B.perDay + refreshDay().bossExtra;

// 광고를 끝까지 보면 오늘 도전 +n (기획서 10.23, 하루 횟수는 src/ads/adLimits.js가 셈)
export function addBossTry (n)
{
    refreshDay().bossExtra += n;
    saveSV();
}

// 이 보스가 큰 보스(같은 자리 숲 보스 = 사마귀)인지
const isBig = (id) => STAGE_LIST.some((s) => stageBosses(s.id).bigBoss === id);

// 오늘의 보스 { id, boss, name, stage, big, swapped 안 연 스테이지라 숲 보스로 바꿨는지 }
// 이 값을 그대로 전투(Game.js → battle.js newRun의 daily)에 넘긴다. 전투는 보스 키를 boss 칸에서 읽으므로 id와 같은 값을 boss에도 둔다
// (예전에는 boss 칸이 없어서 첫 웨이브를 만들 때 보스를 못 찾아 웨이브가 시작되지 않았음)
export function todayBoss ()
{
    let id = B.week[new Date().getDay()];

    // 무작위 요일: 열린 스테이지 보스 중 그날 하루 같은 것 (날짜 글자로 고름)
    if (id === 'random')
    {
        const pool = [];

        for (const s of STAGE_LIST) if (stageOpen(s.id)) pool.push(stageBosses(s.id).boss, stageBosses(s.id).bigBoss);

        const key = dayKey();
        let h = 0;

        for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
        id = pool[h % pool.length];
    }

    const big = isBig(id);
    let stage = ENEMIES[id].stage;
    let swapped = false;

    if (!stageOpen(stage))
    {
        const f = stageBosses('forest');

        id = big ? f.bigBoss : f.boss;
        stage = 'forest';
        swapped = true;
    }

    return { id, boss: id, name: ENEMIES[id].name, stage, big, swapped };
}

// 도전 시작(첫 웨이브가 시작될 때, battle.js commitRun): 횟수 1을 쓰고 미션 진행 +1. 남은 횟수가 없으면 false
export function useBossTry ()
{
    if (!bossOpen() || bossLeft() <= 0) return false;

    refreshDay().bossUsed++;
    addProgress('boss', 1);
    saveSV();

    return true;
}

// 버틴 웨이브 수에 따른 보상 { gold, sf } (0웨이브면 0)
export function bossReward (cleared)
{
    const r = cleared > 0 ? B.rewards[Math.min(cleared, B.rewards.length) - 1] : null;

    return r ? { gold: r.gold, sf: r.sf } : { gold: 0, sf: 0 };
}

// ---------- 오프라인 보상 ----------
// 게임이 켜져 있다는 표시를 남긴다. 지난 표시에서 minMinutes분 넘게 지났으면 그동안을 자리 비운 시간으로 쌓는다(최대 maxHours).
// 지금 시간이 지난 표시보다 과거면(시계를 되돌림) 쌓아 둔 것을 0으로.
export function touchSeen (save = true)
{
    const now = Date.now();
    const last = SV.lastSeen;

    if (!(SV.offMin >= 0)) SV.offMin = 0;

    if (typeof last === 'number' && last > 0)
    {
        const gap = (now - last) / 60000;

        if (gap < 0) SV.offMin = 0;
        else if (gap >= O.minMinutes && SV.runs > 0) SV.offMin = Math.min(O.maxHours * 60, SV.offMin + gap);
    }

    SV.lastSeen = now;
    if (save) saveSV();
}

// 쌓인 오프라인 보상 { min 분, gold, exp, sf } (받을 게 없으면 null)
export function offlinePending ()
{
    const min = Math.floor(SV.offMin || 0);

    if (min < O.minMinutes || SV.runs <= 0) return null;

    const h = min / 60;

    return {
        min,
        gold: Math.floor(h * (O.goldBase + bestWaveSum() * O.goldPerWave)),
        exp: Math.floor(h * O.expPerHour),
        sf: Math.floor(h / O.sfEveryHours)
    };
}

// 받기: 둥지 지갑 + 크레 경험치 (먹이주기처럼 성장 도장·성체 선물도 챙김). 결과 { ...보상, before, after }
export function claimOffline ()
{
    const p = offlinePending();

    if (!p) return null;

    const before = SV.lv;

    SV.offMin = 0;
    SV.nestGold += p.gold;
    SV.nestSf += p.sf;
    addExp(p.exp);
    recordBest();
    claimFor(SV.morph, SV.lv);
    grantAdultGift();
    saveSV();

    return { ...p, before, after: SV.lv };
}

// 게임이 켜져 있는 동안 몇십 초마다, 그리고 화면을 벗어나거나 돌아올 때 표시를 남긴다 (main.js에서 한 번)
export function startSeenClock ()
{
    touchSeen();
    setInterval(() => touchSeen(), O.saveEverySec * 1000);
    document.addEventListener('visibilitychange', () => touchSeen());
    window.addEventListener('pagehide', () => touchSeen());
}

// [일일] 버튼 빨간 점: 받을 미션 보상이 있거나, 오늘 일일 보스 도전이 남아 있으면
export const hasDailyAlert = () => (missionsOpen() && claimableCount() > 0) || (bossOpen() && bossLeft() > 0);

// ---------- 둥지 꾸미기 ----------
export const DECO = D.items;
export const decoOpen = () => !!(SV.cleared && SV.cleared[D.unlockClear]);

function decoSave ()
{
    if (!SV.deco || typeof SV.deco !== 'object') SV.deco = {};
    if (!SV.deco.own || typeof SV.deco.own !== 'object') SV.deco.own = {};
    if (!SV.deco.on || typeof SV.deco.on !== 'object') SV.deco.on = {};

    return SV.deco;
}

export const decoOwned = (id) => !!decoSave().own[id];
export const decoOn = (id) => decoOwned(id) && !!decoSave().on[id];

// 사기: 둥지 골드를 쓰고 바로 켬. 결과 { ok, why }
export function buyDeco (id)
{
    const it = DECO.find((x) => x.id === id);

    if (!it || !decoOpen()) return { ok: false, why: 'lock' };
    if (decoOwned(id)) return { ok: false, why: 'own' };
    if (SV.nestGold < it.cost) return { ok: false, why: 'gold' };

    SV.nestGold -= it.cost;
    decoSave().own[id] = true;
    decoSave().on[id] = true;
    saveSV();

    return { ok: true };
}

// 켜기/끄기 (산 것만)
export function toggleDeco (id)
{
    if (!decoOwned(id)) return;
    decoSave().on[id] = !decoSave().on[id];
    saveSV();
}

// ---------- 확인용 주소 ----------
// ?test=daily → 저장된 날짜를 어제로 + 마지막 접속을 몇 시간 전으로 (하루가 지난 상태)
// ?test=deco  → 숲을 깬 것으로 + 둥지 골드를 넉넉히
// 개발 화면(npm run dev)에서만 작동한다. 실제 사이트에서는 ?test= 주소를 무시한다.
if (import.meta.env.DEV) try
{
    const url = new URL(window.location.href);
    const t = url.searchParams.get('test');

    if (t === 'daily' || t === 'deco')
    {
        url.searchParams.delete('test');
        window.history.replaceState(null, '', url);

        if (t === 'daily')
        {
            const y = new Date();

            y.setDate(y.getDate() - 1);
            ensure().day = dayKey(y);
            SV.lastSeen = Date.now() - DAILY.test.offlineHours * 3600000;
        }
        else
        {
            SV.cleared.forest = true;
            SV.nestGold = Math.max(SV.nestGold, DAILY.test.decoGold);
        }

        saveSV();
    }
}
catch (e) { /* 주소를 못 읽어도 계속 */ }
