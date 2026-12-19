// 둥지 크레 옷입히기 · 쓰다듬기(교감) · 이름 (기획서 10.22). 숫자·옷 목록은 src/data/outfits.json 한곳.
// 저장(SV.dress, localStorage 같은 칸이라 저장 코드(10.18)에도 그대로 담김):
//   own  = 가진 옷 { 옷id: true }  (모든 크레가 같이 씀)
//   wear = 크레마다 옷차림 { 크레id: { head, face, neck, back } }  (크레id = 도감 크레 'f:모프' · 부화한 크레 'c숫자')
//   name = 크레마다 지어 준 이름 { 크레id: '이름' }
//   bond = 크레마다 교감 { 크레id: { pt 누적 점수, day 오늘 날짜, n 오늘 오른 횟수 } }
// 예전 저장에는 dress가 없어서 빈 값으로 시작한다. 능력치는 전혀 없다.
import DATA from '../../data/outfits.json';
import MORPHS from '../../data/morphs.json';
import { SV, saveSV } from '../save';

// 광고를 끝까지 본 누적 횟수 (src/ads/adLimits.js가 SV.ads.total에 셈)
const adViews = () => (SV.ads && SV.ads.total >= 0 ? SV.ads.total : 0);

export const OUTFITS = DATA;
export const ITEMS = DATA.items;
export const SLOTS = DATA.slots;
export const BOND = DATA.bond;
export const NAME_MAX = DATA.name.maxLen;

const itemById = (id) => ITEMS.find((i) => i.id === id);

export { itemById };

// ---------- 저장 칸 준비 (예전 저장 · 깨진 값) ----------
function norm ()
{
    const d = SV.dress && typeof SV.dress === 'object' ? SV.dress : {};

    for (const k of [ 'own', 'wear', 'name', 'bond' ]) if (!d[k] || typeof d[k] !== 'object') d[k] = {};
    SV.dress = d;

    return d;
}

norm();

const D = () => SV.dress || norm();

// ---------- 옷 ----------
export const owns = (id) => !!D().own[id];
export const ownedCount = () => ITEMS.filter((i) => owns(i.id)).length;

export function wearOf (creId)
{
    const w = D().wear[creId];

    return w && typeof w === 'object' ? w : {};
}

// 그림 키에 넣는 옷차림 글자 (옷을 바꾸면 그림을 새로 만들도록). 안 입었으면 ''
export function wearSig (creId)
{
    const w = wearOf(creId);

    return SLOTS.map((s) => (owns(w[s.id]) ? w[s.id] : '')).join('.').replace(/^\.+$/, '');
}

// 실제로 그릴 옷차림 (가진 옷만)
export function wearForArt (creId)
{
    const w = wearOf(creId);
    const out = {};

    for (const s of SLOTS) if (owns(w[s.id])) out[s.id] = w[s.id];

    return out;
}

export const isWearing = (creId, id) => { const it = itemById(id); return !!it && wearOf(creId)[it.slot] === id; };

// 입기 (그 부위에 있던 옷은 벗겨짐). 가진 옷만
export function putOn (creId, id)
{
    const it = itemById(id);

    if (!it || !owns(id)) return false;
    D().wear[creId] = { ...wearOf(creId), [it.slot]: id };
    saveSV();

    return true;
}

export function takeOff (creId, slot)
{
    const w = { ...wearOf(creId) };

    delete w[slot];
    if (Object.keys(w).length) D().wear[creId] = w;
    else delete D().wear[creId];
    saveSV();
}

export function takeOffAll (creId)
{
    delete D().wear[creId];
    saveSV();
}

// 상점에서 사기 (둥지 골드). { ok, why: 'gold' | 'how' | 'own' }
export function buy (id)
{
    const it = itemById(id);

    if (!it || it.how !== 'shop') return { ok: false, why: 'how' };
    if (owns(id)) return { ok: false, why: 'own' };
    if (SV.nestGold < it.cost) return { ok: false, why: 'gold' };
    SV.nestGold -= it.cost;
    D().own[id] = true;
    saveSV();

    return { ok: true };
}

// 얻는 방법 글 (옷장 카드 아래)
export function howText (it)
{
    if (it.how === 'shop') return `둥지 골드 ${it.cost.toLocaleString()}`;
    if (it.how === 'achieve') return `업적: ${DATA.achieve[it.achieve].name}`;
    if (it.how === 'bond') return `교감 ${it.bondLv}단계 보상`;
    if (it.how === 'ad') return `광고 ${it.views}회 시청 (지금 ${Math.min(it.views, adViews())}회)`; // 기획서 10.23

    return '';
}

// ---------- 업적 옷 (저장 기록으로 판단해서 예전 저장도 바로 받음) ----------
const ACH = {
    firstBoss: () => !!SV.feedOpen, // 먹이주기는 보스를 처음 잡으면 열림 (예전 저장도 같은 기준으로 열려 있음)
    firstHatch: () => (Array.isArray(SV.cres) && SV.cres.length > 0) || !!SV.forestOpen,
    dexFull: () => MORPHS.morphs.every((m) => SV.dex && SV.dex[m.id]),
    endless50: () => Object.values(SV.endless || {}).some((w) => w >= DATA.achieve.endless50.wave)
};

export const achieved = (key) => !!(ACH[key] && ACH[key]());

// 새로 이룬 업적의 옷을 받는다. 받은 옷 목록을 돌려줌 (둥지 화면이 알림)
export function claimAchievements ()
{
    const got = [];

    for (const it of ITEMS)
    {
        if (it.how !== 'achieve' || owns(it.id) || !achieved(it.achieve)) continue;
        D().own[it.id] = true;
        got.push(it);
    }
    if (got.length) saveSV();

    return got;
}

// ---------- 이름 ----------
// 글자 수는 한글 한 글자 = 1 (이모지 등도 한 글자로)
export const nameLen = (s) => Array.from(s || '').length;

export function cleanName (s)
{
    const t = String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();

    return Array.from(t).slice(0, NAME_MAX).join('');
}

export const customName = (creId) => D().name[creId] || '';

// 빈 이름이면 지운다 (기존 이름으로 돌아감)
export function setName (creId, s)
{
    const n = cleanName(s);

    if (n) D().name[creId] = n;
    else delete D().name[creId];
    saveSV();

    return n;
}

// ---------- 교감 ----------
const today = () =>
{
    const d = new Date();

    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

function bondRec (creId)
{
    const b = D().bond[creId];

    return b && typeof b === 'object' ? b : { pt: 0, day: '', n: 0 };
}

// 단계 (1부터). 점수로 정해짐
export function bondLv (creId)
{
    const pt = bondRec(creId).pt || 0;
    let lv = 1;

    BOND.levels.forEach((L, i) => { if (pt >= L.need) lv = i + 1; });

    return lv;
}

export const BOND_MAX = BOND.levels.length;
export const todayCount = (creId) => { const b = bondRec(creId); return b.day === today() ? b.n : 0; };
export const bondPt = (creId) => bondRec(creId).pt || 0;
// 다음 단계까지 남은 점수 (최고 단계면 0)
export function bondToNext (creId)
{
    const lv = bondLv(creId);

    return lv >= BOND_MAX ? 0 : BOND.levels[lv].need - bondPt(creId);
}

// 지금 단계까지 열린 반응들 (blink, wag, ...)
export const reactions = (creId) => BOND.levels.slice(0, bondLv(creId)).map((L) => L.react);

// 교감 단계 보상 옷 (그 단계에 처음 오른 크레가 있으면 받음, 모든 크레가 같이 씀)
function bondRewards (lv)
{
    const got = [];

    for (const it of ITEMS)
    {
        if (it.how !== 'bond' || owns(it.id) || lv < it.bondLv) continue;
        D().own[it.id] = true;
        got.push(it);
    }

    return got;
}

// 너무 자주 누르면 쉬고 싶어 함 (저장하지 않음: 다시 켜면 풀림)
const taps = {}; // 크레id → 최근 누른 시각들
const restUntil = {}; // 크레id → 이 시각까지 쉬는 중
const lastGain = {}; // 크레id → 마지막으로 센 시각

export const resting = (creId) => (restUntil[creId] || 0) > Date.now();

// 한 번 쓰다듬기. 반환 { kind: 'gain' | 'full'(오늘 다 함) | 'rest'(쉬는 중) | 'tooFast'(빨라서 안 셈) | 'stressed'(방금 쉬고 싶어짐), lvUp, items }
export function pet (creId, nowMs = Date.now())
{
    if (resting(creId)) return { kind: 'rest' };

    const S = BOND.spam;
    const list = (taps[creId] || []).filter((t) => nowMs - t < S.seconds * 1000);

    list.push(nowMs);
    taps[creId] = list;
    if (list.length > S.taps)
    {
        restUntil[creId] = nowMs + S.restSeconds * 1000;
        taps[creId] = [];

        return { kind: 'stressed' };
    }

    if (nowMs - (lastGain[creId] || 0) < BOND.minGapMs) return { kind: 'tooFast' };
    lastGain[creId] = nowMs;

    const b = { ...bondRec(creId) };

    if (b.day !== today()) { b.day = today(); b.n = 0; }
    if (b.n >= BOND.perDay) return { kind: 'full' };

    const before = bondLv(creId);

    b.n++;
    b.pt = (b.pt || 0) + BOND.perPet;
    D().bond[creId] = b;
    const after = bondLv(creId);
    const items = after > before ? bondRewards(after) : [];

    saveSV();

    return { kind: 'gain', lvUp: after > before ? after : 0, items };
}

// 크레를 놓아주면 그 크레의 옷차림·이름·교감만 지운다 (산 옷은 남음)
export function forgetCre (creId)
{
    const d = D();

    delete d.wear[creId];
    delete d.name[creId];
    delete d.bond[creId];
}

// ---------- 개발용 확인 (?test=dress, 개발 화면에서만) ----------
// 모든 옷을 지급하고, 옷장 창에 [교감 단계 올리기(확인용)] 버튼이 생긴다
export const TEST_DRESS = { on: false };

// 확인용: 다음 단계 점수로 올리고(보상 옷도), 오늘 횟수와 쉬는 시간을 비운다
export function testBondUp (creId)
{
    const lv = bondLv(creId);
    const b = { ...bondRec(creId) };

    if (lv < BOND_MAX) b.pt = BOND.levels[lv].need;
    b.day = '';
    b.n = 0;
    D().bond[creId] = b;
    delete restUntil[creId];
    const items = bondRewards(bondLv(creId));

    saveSV();

    return { lv: bondLv(creId), items };
}

if (import.meta.env.DEV) try
{
    const url = new URL(window.location.href);

    if (url.searchParams.get('test') === 'dress')
    {
        url.searchParams.delete('test');
        window.history.replaceState(null, '', url);
        TEST_DRESS.on = true;
        for (const it of ITEMS) D().own[it.id] = true;
        saveSV();
    }
    // 새로고침해도 이 탭에서는 확인용 버튼이 남게 (저장 코드에는 안 담기는 이름)
    if (TEST_DRESS.on) sessionStorage.setItem('gecko-test-dress', '1');
    else if (sessionStorage.getItem('gecko-test-dress')) TEST_DRESS.on = true;
}
catch (e) { /* 주소를 못 읽어도 계속 */ }
