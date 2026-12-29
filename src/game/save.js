// 판 밖에 남는 기록을 이 브라우저(localStorage)에 저장한다.
// 크레 레벨·경험치·판 수·최고 웨이브 + 현재 모프·도감(얻은 모프, 뽑아 본 딜러)·누적 보너스 + 둥지 지갑(둥지 골드·둥지 슈퍼푸드).
// v4 프로토타입과 같은 저장 이름을 써서, 프로토타입에서 키운 크레가 이어진다(새 칸은 기본값으로 채움).
import BATTLE from '../data/battle.json';
import MORPHS from '../data/morphs.json';
import NEST from '../data/nest.json';
import FEED from '../data/feed.json';
import WAVES from '../data/waves.json';

export const KEY = 'gecko-slot-defense-v1';
const VERSION = 2; // 2 = 새 경험치 공식 + 둥지 지갑(모프 코인 → 둥지 슈퍼푸드)

// 레벨 l에서 다음 레벨까지 필요한 경험치: base + l × perLevel + l² × perLevelSq (반올림, 기획서 10.11)
const L = BATTLE.levels;

export const need = (l) => Math.round(L.base + l * L.perLevel + l * l * L.perLevelSq);

// 예전 공식 (예전 저장을 옮길 때만)
const oldNeed = (l) => BATTLE.oldLevels.base + l * BATTLE.oldLevels.perLevel;

// dex = 도감: { 모프id: { n: 얻은 횟수, best: 그 모프로 찍은 최고 레벨, lv·exp: 다른 모프로 바꿀 때 멈춰 둔 레벨·경험치 } }
// bonus = 예전 규칙(모프 교체)으로 쌓인 크레 공격력 보너스(0.213 = +21.3%). 이제 늘지 않고 그대로 남는다(기획서 10.3)
// stamps = 모프 수집 보너스 도장: { 모프id: 받은 도장 수(0~3) } (morph/collection.js), unlocked = 성체 선물을 받았는지
// seenDl = 딜러 도감: { 딜러id: 슬롯에서 뽑은 횟수 }, autoSkill = 스킬 자동 사용 켜짐/꺼짐, autoSpinN = 마지막에 고른 슬롯 자동 돌리기 횟수(없으면 slot.json autoSpin.default)
// nestGold·nestSf = 둥지 골드·둥지 슈퍼푸드(판이 끝나도 쌓임), prepOpen = 출발 준비가 열렸는지, v = 저장 형식 번호
// feedOpen = 먹이주기가 열렸는지(보스 첫 처치), buffs = 먹이주기로 받은 다음 판 버프 id 목록(판이 시작되면 비움, feed/feedLogic.js)
// cleared = 처음 깬 스테이지 { 스테이지id: true }, endless = 무한 모드 스테이지별 최고 웨이브 { 스테이지id: 웨이브 } (기획서 10.9)
// slotLv = 슬롯 강화 레벨 { dealer, skill } (1~10, slot/upgradeLogic.js). 예전 저장도 둘 다 Lv1에서 시작
// bestBy = 스테이지별 최고 웨이브 { 스테이지id: 웨이브 } (마지막 웨이브까지만, 기획서 10.5). best는 모든 스테이지 중 최고
// seenBug = 벌레 도감: { 벌레id: 잡은 수 } (키가 있으면 만난 벌레, 처음 만나면 화면 위에 안내를 한 번 띄움)
// daily = 일일 콘텐츠 { day 날짜, missions [{ id, n 진행, got 받음 }], allGot 다 함 보너스 받음, bossUsed 오늘 일일 보스 도전 수 } (daily/dailyLogic.js)
// lastSeen = 마지막으로 게임이 켜져 있던 시간(ms), offMin = 쌓인 오프라인 보상 시간(분), deco = 둥지 꾸미기 { own 산 것, on 켠 것 }
// 메이팅(기획서 10.20, mating/creLogic.js): cres = 부화한 크레 목록 [{ id, seed, g 유전자, pat 무늬, par 부모 id 2개, parName 부모 이름 2개, born 부화 시각(ms), lv·exp 둥지에서 키운 레벨 }],
//   eggs = 인큐베이터 알 [{ id, laid·hatch 낳은·부화 시각(ms), child { seed, g, pat, lethal }, par, parName }], founders = 도감 크레의 시드·숨은 무늬 { 모프id: { seed, pat } },
//   nestCre = 지금 둥지 크레가 부화한 크레면 그 id(도감 크레면 null), nextCre = 다음 개체 번호, mateOpen = 메이팅이 열렸는지(한 번 열리면 계속)
// 뉴칼레도니아 숲(기획서 10.21, forest/forestLogic.js): forestOpen = 숲이 열렸는지(메이팅 알 첫 부화, 한 번 열리면 계속), forestNoticed = "열렸어요" 알림을 보여 줬는지. 서식 마릿수는 저장하지 않고 cres에서 센다
// 옷입히기·교감·이름(기획서 10.22, dress/dressLogic.js): dress = { own 가진 옷, wear 크레마다 옷차림, name 크레마다 이름, bond 크레마다 교감 }. 예전 저장에는 없어도 된다
// 보상형 광고(기획서 10.23, src/ads/adLimits.js): ads = { day 한국 날짜, used { 자리: 오늘 본 횟수 }, total 누적 시청 수 }, settings = { adSound 광고 영상 소리 기본 켜기 }. daily.bossExtra = 광고로 늘린 오늘 일일 보스 도전 수. 예전 저장에는 없어도 된다
// leftRun = 판 도중에 페이지를 떠났을 때 정산할 판 기록 (없으면 칸 자체가 없음, battle.js saveLeftRun·settleLeftRun). 예전 저장에는 없어도 된다
export const SV = {
    lv: 1, exp: 0, runs: 0, best: 0, morph: MORPHS.startMorph, dex: {}, stamps: {}, bonus: 0, unlocked: false, seenDl: {}, seenBug: undefined, autoSkill: false,
    nestGold: 0, nestSf: 0, prepOpen: false, feedOpen: false, buffs: [], slotLv: { dealer: 1, skill: 1 }, cleared: {}, endless: {}, bestBy: {},
    daily: {}, lastSeen: 0, offMin: 0, deco: { own: {}, on: {} },
    cres: [], eggs: [], founders: {}, nestCre: null, nextCre: 1, mateOpen: false, dress: { own: {}, wear: {}, name: {}, bond: {} }, v: VERSION
};

try
{
    const o = JSON.parse(localStorage.getItem(KEY) || 'null');

    if (o && o.lv)
    {
        Object.assign(SV, o);
        if (!o.v) upgradeOld();

        // 먹이주기가 생기기 전 저장: 보스 기록이 없으니 최고 기록으로 첫 보스를 넘겼는지 본다 (feed.json unlock)
        if (o.feedOpen === undefined && SV.best >= FEED.unlock.oldSaveBestWave) SV.feedOpen = true;

        // 스테이지별 최고 기록이 생기기 전 저장: 그때는 숲뿐이었으니 최고 기록을 숲 기록으로
        if (!o.bestBy || typeof o.bestBy !== 'object') SV.bestBy = { forest: Math.min(SV.best || 0, WAVES.totalWaves) };
    }
}
catch (e) { /* 저장된 것이 없거나 깨졌으면 처음부터 */ }

// 예전 저장(형식 번호 없음)을 지금 형식으로 옮긴다. 레벨은 그대로 둔다.
function upgradeOld ()
{
    // 남은 경험치: 경험치 막대가 찬 비율을 그대로 새 공식에 옮김
    if (SV.lv >= L.max) SV.exp = 0;
    else
    {
        const ratio = Math.min(1, Math.max(0, (SV.exp || 0) / oldNeed(SV.lv)));

        SV.exp = Math.min(need(SV.lv) - 1, Math.round(ratio * need(SV.lv)));
    }

    // 모프 코인 → 둥지 슈퍼푸드
    SV.nestSf = (SV.nestSf || 0) + Math.floor((SV.coins || 0) * NEST.migrate.coinToSuperfood);
    delete SV.coins;

    // 출발 준비: 예전 최고 기록이 열리는 웨이브 이상이면 이미 열린 것으로
    if (SV.best >= NEST.prep.unlockWave) SV.prepOpen = true;

    SV.v = VERSION;
    saveSV();
}

// 처음 모프(노멀)는 처음부터 도감에 있다
if (!SV.dex || typeof SV.dex !== 'object') SV.dex = {};
if (!SV.dex[SV.morph]) SV.dex[SV.morph] = { n: 1, best: SV.lv };
if (!SV.seenDl || typeof SV.seenDl !== 'object') SV.seenDl = {};
// 벌레 도감이 생기기 전 저장: 이미 한 판 이상 했으면 최고 웨이브까지 나왔을 숲 벌레는 만난 것으로 (처음 안내를 다시 띄우지 않게)
if (!SV.seenBug || typeof SV.seenBug !== 'object')
{
    SV.seenBug = {};
    if (SV.runs > 0)
    {
        const met = [ WAVES.defaultBug ];

        for (const x of WAVES.mix) if (SV.best >= x.fromWave) met.push(x.bug);
        if (SV.best >= WAVES.goldBug.fromWave) met.push(WAVES.goldBug.bug);
        if (SV.best >= WAVES.boss.every) met.push(WAVES.boss.boss);
        if (SV.best >= WAVES.boss.bigEvery) met.push(WAVES.boss.bigBoss);
        for (const k of met) SV.seenBug[k] = 0;
    }
}
if (!Array.isArray(SV.buffs)) SV.buffs = [];
if (!SV.slotLv || typeof SV.slotLv !== 'object') SV.slotLv = {};
for (const k of [ 'dealer', 'skill' ]) if (!(SV.slotLv[k] >= 1)) SV.slotLv[k] = 1;
if (!SV.cleared || typeof SV.cleared !== 'object') SV.cleared = {};
if (!SV.endless || typeof SV.endless !== 'object') SV.endless = {};
// 무한 모드가 생기기 전 저장: 그때는 숲뿐이었으니 최고 기록이 마지막 웨이브면 숲을 깬 것으로 본다
if (SV.best >= WAVES.totalWaves) SV.cleared.forest = true;
if (!SV.bestBy || typeof SV.bestBy !== 'object') SV.bestBy = {};
// 메이팅이 생기기 전 저장: 빈 목록으로 (mating/creLogic.js)
if (!Array.isArray(SV.cres)) SV.cres = [];
if (!Array.isArray(SV.eggs)) SV.eggs = [];
if (!SV.founders || typeof SV.founders !== 'object') SV.founders = {};
if (SV.nestCre && !SV.cres.some((c) => c.id === SV.nestCre)) SV.nestCre = null;
if (!(SV.nextCre >= 1)) SV.nextCre = 1;

// 크레 경험치를 더하고 레벨업 (최고 레벨이면 경험치 0). 저장은 부른 쪽이 한다
export function addExp (n)
{
    SV.exp += n;
    while (SV.lv < L.max && SV.exp >= need(SV.lv))
    {
        SV.exp -= need(SV.lv);
        SV.lv++;
    }

    if (SV.lv >= L.max) SV.exp = 0;
}

// 저장 코드로 불러오기·되돌리기를 한 직후(새로 시작하기 바로 전)에는 저장을 막는다.
// 안 막으면 페이지를 떠날 때 저장(일일 시계 등)이 방금 넣은 진행도를 지금 화면의 옛 기록으로 덮어쓴다 (saveTransfer.js)
let frozen = false;

export function freezeSave () { frozen = true; }

// 저장할 때마다 불러 줄 함수 (구글 계정 연동이 "바뀐 게 있다"를 아는 데 씀, cloud/cloudSave.js)
let savedHook = null;

export function onSaved (fn) { savedHook = fn; }

export function saveSV ()
{
    if (frozen) return;
    try { localStorage.setItem(KEY, JSON.stringify(SV)); }
    catch (e) { /* 저장 못 해도 게임은 계속 */ }
    if (savedHook) savedHook();
}

// 확인용 표시 (저장하지 않음). endless = 다음 판을 무한 모드 확인용 웨이브에서 시작 (battle.js newRun이 한 번 쓰고 끔)
// egg = 다음 판 시작하자마자 알 보너스(알 고르기)를 띄움 (Game.startRun이 한 번 쓰고 끔), eggAlbino = 랜덤 알이 늘 알비노
// skills = 다음 판을 알 낳기·파이어업 이 레벨로 시작 (0 = 끔, Game.startRun이 한 번 쓰고 끔, skills.json test)
// dragon = 다음 판을 3성 딜러 이 마릿수로 시작 (0 = 끔, Game.startRun이 한 번 쓰고 끔, battle.json dragon.testDealers)
export const TEST = { endless: false, egg: false, eggAlbino: false, skills: 0, dragon: 0 };

// 확인용: 주소 뒤에 ?test=adult → 성체 레벨 + 둥지 슈퍼푸드
//         ?test=endless → 숲을 깬 것으로 + 다음 판을 waves.json endless.testStartWave 웨이브 직후에서 시작
//         ?test=stages → 숲·사막을 깬 것으로 저장 (사막·동굴과 그 무한 모드가 바로 열림)
//         ?test=egg → 다음 판을 시작하자마자 알 보너스(알 고르기)가 뜸 (저장은 안 바뀜)
//         ?test=albino → ?test=egg와 같고, 랜덤 알을 고르면 반드시 알비노
//         ?test=skills (&lv=1~5) → 다음 판을 알 낳기·파이어업 그 레벨(없으면 1)로 시작 + 판 안 골드·슈퍼푸드 조금 (저장은 안 바뀜)
//         ?test=dragon (&n=6) → 다음 판을 3성 딜러 5마리(n이 있으면 n마리, 최대 6)로 시작 → 하늘의 용 합체를 바로 해 볼 수 있음 (저장은 안 바뀜)
//         ?test=mating → 도감 크레 몇 종을 Lv100으로 + 헷을 가진 성체를 [내 크레]에 넣음 → 메이팅을 바로 해 볼 수 있고 메이팅 창에 [시간 건너뛰기] 버튼 (mating.json test, 저장이 바뀜)
// 개발 화면(npm run dev)에서만 작동한다. 실제 사이트(npm run build로 만든 것)에서는 ?test= 주소를 무시한다.
if (import.meta.env.DEV) try
{
    const url = new URL(window.location.href);

    if (url.searchParams.get('test') === 'stages')
    {
        url.searchParams.delete('test');
        window.history.replaceState(null, '', url);
        SV.cleared.forest = true;
        SV.cleared.desert = true;
        saveSV();
    }

    if (url.searchParams.get('test') === 'endless')
    {
        url.searchParams.delete('test');
        window.history.replaceState(null, '', url);
        SV.cleared.forest = true;
        TEST.endless = true;
        saveSV();
    }

    if ([ 'egg', 'albino' ].includes(url.searchParams.get('test')))
    {
        TEST.egg = true;
        TEST.eggAlbino = url.searchParams.get('test') === 'albino';
        url.searchParams.delete('test');
        window.history.replaceState(null, '', url);
    }

    if (url.searchParams.get('test') === 'skills')
    {
        TEST.skills = Math.max(1, Math.min(5, parseInt(url.searchParams.get('lv'), 10) || 1));
        url.searchParams.delete('test');
        url.searchParams.delete('lv');
        window.history.replaceState(null, '', url);
    }

    if (url.searchParams.get('test') === 'dragon')
    {
        TEST.dragon = Math.max(1, Math.min(6, parseInt(url.searchParams.get('n'), 10) || 5));
        url.searchParams.delete('test');
        url.searchParams.delete('n');
        window.history.replaceState(null, '', url);
    }

    if (url.searchParams.get('test') === 'adult')
    {
        // 한 번만 적용: 주소에서 지워 두어 새로고침해도 다시 바뀌지 않게
        url.searchParams.delete('test');
        window.history.replaceState(null, '', url);
        SV.lv = Math.max(SV.lv, MORPHS.testLevel);
        SV.exp = 0;
        SV.nestSf = Math.max(SV.nestSf, MORPHS.testSuperfood);
        SV.unlocked = true;
        saveSV();
    }
}
catch (e) { /* 주소를 못 읽어도 계속 */ }

// 성장 단계 번호 (0 베이비 · 1 아성체 · 2 준성체 · 3 성체)
export const stageIndex = (l) =>
{
    const i = BATTLE.stages.findIndex((s) => l <= s.upTo);

    return i < 0 ? BATTLE.stages.length - 1 : i;
};

// 성장 단계 이름 (베이비·아성체·준성체·성체)
export const stageName = (l) => BATTLE.stages[stageIndex(l)].name;
