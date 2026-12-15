// 모프 수집 보너스 (기획서 10.3): 모프마다 아성체·준성체·성체에 처음 도달하면 도장 1칸 = 계정 전체 영구 보너스.
// 화면 그리기는 하지 않는다. 숫자(단계별 보너스·등급 배수)는 전부 src/data/collection.json에서 읽는다.
// 저장에는 도장 수만 남긴다: SV.stamps = { 모프id: 받은 도장 수(0~3) }. 보너스 합계는 늘 도장에서 다시 계산한다.
import COL from '../../data/collection.json';
import BATTLE from '../../data/battle.json';
import { SV, saveSV, stageIndex } from '../save';
import { MORPH, MORPH_LIST, morphName, morphsOfGrade } from './morphLogic';

export const STEPS = COL.steps.map((s) => ({ ...s, at: BATTLE.stages.findIndex((b) => b.name === s.stage) }));
export const LABEL = COL.labels;
export const KEYS = Object.keys(COL.labels);

const mult = (id) => COL.gradeMult[MORPH[id].grade] || 1;

// 이 모프·이 도장에서 받는 보너스 양 (0.024 = +2.4%)
export const stepValue = (id, i) => STEPS[i].value * mult(id);

// 이 레벨이면 받아야 할 도장 수
const dueStamps = (lv) =>
{
    const si = stageIndex(Math.max(1, lv || 0));

    return STEPS.filter((s) => s.at >= 0 && si >= s.at).length;
};

export const stampsOf = (id) => (SV.stamps && SV.stamps[id]) || 0;

// 모프 id가 레벨 lv에 도달했을 때: 아직 안 받은 도장만 새로 준다(같은 도장을 두 번 받지 않음).
// 반환 = 새로 받은 도장 목록 [ { morph, step, key, value } ]. 저장은 부른 쪽이 한다.
export function claimFor (id, lv)
{
    if (!MORPH[id]) return [];

    const had = stampsOf(id);
    const due = dueStamps(lv);
    const got = [];

    for (let i = had; i < due; i++) got.push({ morph: id, step: STEPS[i].stage, key: STEPS[i].key, value: stepValue(id, i) });
    if (due > had) SV.stamps[id] = due;

    return got;
}

// 도감의 모든 모프를 기록된 최고 레벨(지금 모프는 지금 레벨도)로 소급 지급. 새로 받은 목록을 돌려준다.
export function claimAll ()
{
    let got = [];

    for (const id of Object.keys(SV.dex))
    {
        const d = SV.dex[id];
        const lv = Math.max(d.best || 0, d.lv || 0, id === SV.morph ? SV.lv : 0);

        got = got.concat(claimFor(id, lv));
    }

    return got;
}

// 지금 받고 있는 보너스 합계 { atk, dealer, exp }
export function totals ()
{
    const t = Object.fromEntries(KEYS.map((k) => [ k, 0 ]));

    for (const m of MORPH_LIST)
    {
        const n = stampsOf(m.id);

        for (let i = 0; i < n && i < STEPS.length; i++) t[STEPS[i].key] += stepValue(m.id, i);
    }

    for (const k of KEYS) t[k] = Math.round(t[k] * 10000) / 10000;

    return t;
}

// 등급 진행: 그 등급에서 얻은 모프 수 / 전체 수
export function gradeProgress (g)
{
    const list = morphsOfGrade(g);

    return { got: list.filter((m) => SV.dex[m.id]).length, all: list.length };
}

export const pctStr = (v) => `+${+(v * 100).toFixed(1)}%`;

// 보너스 합계 한 줄: "크레 공격 +4.4% · 딜러 피해 +2% · 크레 경험치 +5%"
export const totalsLine = (t = totals()) => KEYS.map((k) => `${LABEL[k]} ${pctStr(t[k])}`).join(' · ');

// 새로 받은 도장 하나의 문구: "노멀 아성체 · 크레 공격 +2%"
export const gainLine = (g) => `${morphName(g.morph)} ${g.step} · ${LABEL[g.key]} ${pctStr(g.value)}`;

// 저장을 불러온 뒤 한 번: 이미 키운 모프의 도장을 소급 지급하고, 둥지에서 한 번 알려 줄 목록에 담아 둔다
if (!SV.stamps || typeof SV.stamps !== 'object') SV.stamps = {};

export let pendingRetro = claimAll();

if (pendingRetro.length) saveSV();

// 둥지가 알림을 띄운 뒤 비운다
export const clearRetro = () => { pendingRetro = []; };
