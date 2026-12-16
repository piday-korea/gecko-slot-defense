// 스테이지(기획서 10.5): 열렸는지, 잠긴 카드 문구, 스테이지별 최고 웨이브, 무한 모드에서 섞을 보스.
// 숫자는 stages.json(열리는 조건·배수·밤 주기)과 waves.json(웨이브 수·스테이지 보스).
import STAGES from '../../data/stages.json';
import WAVES from '../../data/waves.json';
import { SV } from '../save';

export const STAGE_LIST = STAGES.stages;

// 스테이지 찾기 (없으면 첫 스테이지 = 숲)
export const stageById = (id) => STAGE_LIST.find((s) => s.id === id) || STAGE_LIST[0];

// 이 스테이지를 고를 수 있는지: 열리는 조건(unlock.clear 스테이지 첫 클리어)이 없거나 채웠으면
export function stageOpen (id)
{
    const st = stageById(id);

    return !st.unlock || !!(SV.cleared && SV.cleared[st.unlock.clear]);
}

// 잠긴 카드 문구 (예: "숲 20웨이브 클리어")
export function lockText (st)
{
    if (!st.unlock) return '';

    return `${stageById(st.unlock.clear).name} ${WAVES.totalWaves}웨이브 클리어`;
}

// 웨이브 기록 문구 (모든 화면이 같은 말을 쓴다). 기록 = 끝까지 버틴 마지막 웨이브:
// 웨이브 도중에 둥지가 무너지면 그 웨이브는 세지 않는다 (22웨이브 도중 → 21웨이브까지 버팀)
export const waveRecord = (n) => (n > 0 ? `${n}웨이브까지 버팀` : '기록 없음');

// 이 스테이지의 최고 웨이브 (무한 모드는 따로, 마지막 웨이브까지만)
export const stageBest = (id) => (SV.bestBy && SV.bestBy[id]) || 0;

// 스테이지별 최고 웨이브 합 (오프라인 보상 "최고 클리어 웨이브 합"에 쓸 값, 기획서 10.8)
export const bestWaveSum = () => STAGE_LIST.reduce((a, s) => a + stageBest(s.id), 0);

// 이 스테이지의 보스 { boss, bigBoss } (숲은 waves.json 최상위, 사막·동굴은 waves.json stages)
export function stageBosses (id)
{
    const R = WAVES.stages[id];

    return R ? R.boss : { boss: WAVES.boss.boss, bigBoss: WAVES.boss.bigBoss };
}

// 무한 모드에서 섞을 보스: 지금 스테이지 + 처음 깬 스테이지들의 보스 (기획서 10.9)
export function endlessBossPool (id)
{
    const ids = STAGE_LIST.filter((s) => s.id === id || (SV.cleared && SV.cleared[s.id])).map((s) => s.id);
    const pool = { boss: [], bigBoss: [] };

    for (const sid of ids)
    {
        const b = stageBosses(sid);

        pool.boss.push(b.boss);
        pool.bigBoss.push(b.bigBoss);
    }

    return pool;
}
