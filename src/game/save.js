// 판 밖에 남는 기록(크레 레벨·경험치·판 수·최고 웨이브)을 이 브라우저(localStorage)에 저장한다.
// v4 프로토타입과 같은 저장 이름을 써서, 프로토타입에서 키운 크레가 이어진다.
import BATTLE from '../data/battle.json';

const KEY = 'gecko-slot-defense-v1';

export const SV = { lv: 1, exp: 0, runs: 0, best: 0 };

try
{
    const o = JSON.parse(localStorage.getItem(KEY) || 'null');

    if (o && o.lv) Object.assign(SV, o);
}
catch (e) { /* 저장된 것이 없거나 깨졌으면 처음부터 */ }

export const saveSV = () =>
{
    try { localStorage.setItem(KEY, JSON.stringify(SV)); }
    catch (e) { /* 저장 못 해도 게임은 계속 */ }
};

// 레벨 l에서 다음 레벨까지 필요한 경험치
export const need = (l) => BATTLE.levels.base + l * BATTLE.levels.perLevel;

// 성장 단계 이름 (베이비·아성체·준성체·성체)
export const stageName = (l) => (BATTLE.stages.find((s) => l <= s.upTo) || BATTLE.stages[BATTLE.stages.length - 1]).name;
