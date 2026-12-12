// 판 밖에 남는 기록을 이 브라우저(localStorage)에 저장한다.
// 크레 레벨·경험치·판 수·최고 웨이브 + 현재 모프·도감(얻은 모프, 뽑아 본 딜러)·누적 보너스·모프 코인.
// v4 프로토타입과 같은 저장 이름을 써서, 프로토타입에서 키운 크레가 이어진다(새 칸은 기본값으로 채움).
import BATTLE from '../data/battle.json';
import MORPHS from '../data/morphs.json';

const KEY = 'gecko-slot-defense-v1';

// dex = 도감: { 모프id: { n: 얻은 횟수, best: 그 모프로 찍은 최고 레벨 } }
// bonus = 모프 교체로 쌓인 크레 공격력 보너스(0.213 = +21.3%), coins = 모프 코인, unlocked = 성체 선물을 받았는지
// seenDl = 딜러 도감: { 딜러id: 슬롯에서 뽑은 횟수 }, autoSkill = 스킬 자동 사용 켜짐/꺼짐
export const SV = { lv: 1, exp: 0, runs: 0, best: 0, morph: MORPHS.startMorph, dex: {}, bonus: 0, coins: 0, unlocked: false, seenDl: {}, autoSkill: false };

try
{
    const o = JSON.parse(localStorage.getItem(KEY) || 'null');

    if (o && o.lv) Object.assign(SV, o);
}
catch (e) { /* 저장된 것이 없거나 깨졌으면 처음부터 */ }

// 처음 모프(노멀)는 처음부터 도감에 있다
if (!SV.dex || typeof SV.dex !== 'object') SV.dex = {};
if (!SV.dex[SV.morph]) SV.dex[SV.morph] = { n: 1, best: SV.lv };
if (!SV.seenDl || typeof SV.seenDl !== 'object') SV.seenDl = {};

export const saveSV = () =>
{
    try { localStorage.setItem(KEY, JSON.stringify(SV)); }
    catch (e) { /* 저장 못 해도 게임은 계속 */ }
};

// 확인용: 주소 뒤에 ?test=adult → 성체 레벨 + 모프 코인
try
{
    const url = new URL(window.location.href);

    if (url.searchParams.get('test') === 'adult')
    {
        // 한 번만 적용: 주소에서 지워 두어 새로고침해도 다시 바뀌지 않게
        url.searchParams.delete('test');
        window.history.replaceState(null, '', url);
        SV.lv = Math.max(SV.lv, MORPHS.testLevel);
        SV.exp = 0;
        SV.coins = Math.max(SV.coins, MORPHS.testCoins);
        SV.unlocked = true;
        saveSV();
    }
}
catch (e) { /* 주소를 못 읽어도 계속 */ }

// 레벨 l에서 다음 레벨까지 필요한 경험치
export const need = (l) => BATTLE.levels.base + l * BATTLE.levels.perLevel;

// 성장 단계 번호 (0 베이비 · 1 아성체 · 2 준성체 · 3 성체)
export const stageIndex = (l) =>
{
    const i = BATTLE.stages.findIndex((s) => l <= s.upTo);

    return i < 0 ? BATTLE.stages.length - 1 : i;
};

// 성장 단계 이름 (베이비·아성체·준성체·성체)
export const stageName = (l) => BATTLE.stages[stageIndex(l)].name;
