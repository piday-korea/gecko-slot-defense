// 무한 모드(기획서 10.9): 스테이지 첫 클리어 기록, 무한 모드가 열렸는지, 스테이지별 무한 최고 웨이브.
// 숫자는 waves.json endless, 어느 스테이지에 무한 모드가 있는지는 stages.json endless.
import WAVES from '../../data/waves.json';
import STAGES from '../../data/stages.json';
import { SV } from '../save';

export const ENDLESS = WAVES.endless;

const stageOf = (id) => STAGES.stages.find((s) => s.id === id);

// 이 스테이지를 처음 깼는지
export const isCleared = (id) => !!(SV.cleared && SV.cleared[id]);

// 이 스테이지의 무한 모드가 열렸는지 (그 스테이지 첫 클리어)
export const endlessOpen = (id) => !!(stageOf(id) && stageOf(id).endless) && isCleared(id);

// 이 스테이지의 무한 최고 웨이브 (없으면 0)
export const endlessBest = (id) => (SV.endless && SV.endless[id]) || 0;

// 하나라도 무한 기록이 있으면 { 스테이지 이름, 웨이브 } 목록 (둥지 화면용)
export const endlessBestList = () => STAGES.stages.filter((s) => endlessOpen(s.id)).map((s) => ({ name: s.name, wave: endlessBest(s.id) }));

// 웨이브 w의 무한 체력 배수 (fromWave 전에는 1)
export const endlessHpMult = (w) => (w >= ENDLESS.fromWave ? Math.pow(ENDLESS.hpGrowth, w - ENDLESS.fromWave + 1) : 1);

// 정산 때 무한 구간에서 받는 둥지 슈퍼푸드: (버틴 웨이브 - 마지막 웨이브)의 sfEvery웨이브마다 sfAmount
export const endlessSf = (cleared) => Math.max(0, Math.floor((cleared - WAVES.totalWaves) / ENDLESS.sfEvery)) * ENDLESS.sfAmount;

// 무한 최고 기록 갱신. 새 기록이면 true (저장은 부른 쪽이 한다)
export function recordEndless (id, wave)
{
    if (wave <= endlessBest(id)) return false;
    SV.endless[id] = wave;

    return true;
}
