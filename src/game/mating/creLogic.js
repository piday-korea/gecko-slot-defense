// 크레 메이팅·알·내 크레 목록·둥지 크레 교체 규칙 (기획서 10.20). 화면 그리기는 하지 않는다(화면은 scenes/matingScreen.js).
// 숫자는 src/data/mating.json, 유전 계산은 genetics.js.
//
// 크레 "개체"는 두 종류:
//   도감 크레  id "f:모프id" — 도감에 있는 모프마다 처음부터 한 마리. 레벨은 지금처럼 도감(SV.dex)에 멈춰 둔 레벨. 그림은 도감 그대로
//   부화한 크레 id "c번호"  — SV.cres에 저장. 부화 뒤 실제 시간으로 자라고(growHours), 성체가 되면 둥지 크레가 될 수 있다
// 둥지 크레 = SV.nestCre가 있으면 그 부화한 크레, 없으면 지금 모프(SV.morph)의 도감 크레. 둥지 크레의 레벨은 늘 SV.lv.
import BATTLE from '../../data/battle.json';
import { SV, saveSV, stageIndex } from '../save';
import { UNLOCK_LV, targetLevel, recordBest, morphName } from '../morph/morphLogic';
import { customName, forgetCre } from '../dress/dressLogic';
import { MATING as CFG, breed, newSeed, founderGenome, founderPattern, morphOf, lookOf, creName, nameParts, visibleTraits, offspringOdds } from './genetics';

const HOUR = 3600 * 1000;
const STAGE_AT = (name) => BATTLE.stages.findIndex((s) => s.name === name);
const ADULT = BATTLE.stages.length - 1;

export const EGGS = CFG.eggs;
export const STORAGE_MAX = CFG.storageMax;
export const UNLOCK = CFG.unlock;
export const now = () => Date.now();

// "07:42:10" (남은 시간)
export function hms (ms)
{
    const s = Math.max(0, Math.ceil(ms / 1000));
    const p = (n) => String(n).padStart(2, '0');

    return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
}

// "2026.12.18" (부화일)
export function dateStr (ms)
{
    const d = new Date(ms);

    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

// ---------- 개체 보기 ----------
// 도감 크레 기록(시드·숨은 무늬). 처음 볼 때 만든다(저장은 부른 쪽이)
function founderRec (m)
{
    if (!SV.founders[m])
    {
        const seed = newSeed();

        SV.founders[m] = { seed, pat: founderPattern(seed) };
    }

    return SV.founders[m];
}

// 부화한 크레의 시간 성장 단계 (둥지에서 레벨을 받은 적이 없을 때)
function timeStage (born)
{
    const age = now() - born;
    let st = 0;
    let next = null;

    for (const [ name, h ] of Object.entries(CFG.growHours))
    {
        const at = STAGE_AT(name);

        if (age >= h * HOUR) st = Math.max(st, at);
        else if (next === null || h * HOUR - age < next) next = h * HOUR - age;
    }

    return { st, left: st >= ADULT ? 0 : next };
}

// 개체 하나를 화면·규칙에서 쓰기 좋은 모양으로
// name = 지어 준 이름(기획서 10.22)이 있으면 그 이름, 없으면 원래 이름(autoName: 무늬+모프). custom = 지어 준 이름인지
// { id, founder, morph(도감 모프), look(그림), g, pat, seed, name, autoName, custom, traits, hets, par, parName, born, inNest, level, stage, adult, growLeft }
export function view (id)
{
    if (id.startsWith('f:'))
    {
        const m = id.slice(2);

        if (!SV.dex[m]) return null;
        const f = founderRec(m);
        const inNest = !SV.nestCre && SV.morph === m;
        const level = inNest ? SV.lv : targetLevel(m);
        const g = founderGenome(m);

        return {
            id, founder: true, morph: m, look: m, g, pat: f.pat, seed: f.seed, name: customName(id) || morphName(m), autoName: morphName(m), custom: !!customName(id), traits: visibleTraits(g), hets: [],
            par: null, parName: null, born: null, inNest, level, stage: stageIndex(level), adult: level >= UNLOCK_LV, growLeft: 0
        };
    }

    const c = SV.cres.find((x) => x.id === id);

    if (!c) return null;
    const inNest = SV.nestCre === id;
    const level = inNest ? SV.lv : c.lv ?? null;
    const ts = level === null ? timeStage(c.born) : { st: stageIndex(level), left: 0 };

    return {
        id, founder: false, morph: morphOf(c.g), look: lookOf(c.g), g: c.g, pat: c.pat, seed: c.seed, name: customName(id) || creName(c.g, c.pat),
        autoName: creName(c.g, c.pat), custom: !!customName(id),
        traits: visibleTraits(c.g), hets: nameParts(c.g).hets, par: c.par, parName: c.parName, born: c.born, inNest, level,
        stage: ts.st, adult: ts.st >= ADULT, growLeft: ts.left
    };
}

// 모든 개체: 둥지 크레 → 도감 크레(도감 순서) → 부화한 크레(최근 부화 먼저)
export function allCres ()
{
    const list = [
        ...Object.keys(SV.dex).map((m) => view(`f:${m}`)),
        ...[ ...SV.cres ].sort((a, b) => b.born - a.born).map((c) => view(c.id))
    ].filter(Boolean);

    return [ ...list.filter((v) => v.inNest), ...list.filter((v) => !v.inNest) ];
}

export const hatchedCount = () => SV.cres.length;

// ---------- 해금 ----------
// Lv.100 크레 수 (도감 크레 + 부화한 크레)
export const topCount = () => allCres().filter((v) => v.level !== null && v.level >= UNLOCK.level).length;

// 메이팅이 열렸는지 (조건을 처음 채우면 저장해 두고 계속 열림)
export function mateOpen ()
{
    if (!SV.mateOpen && topCount() >= UNLOCK.count)
    {
        SV.mateOpen = true;
        saveSV();
    }

    return SV.mateOpen;
}

// ---------- 메이팅 ----------
export const adults = () => allCres().filter((v) => v.adult);
export const freeSlots = () => EGGS.incubatorMax - SV.eggs.length;

// 고른 두 마리로 메이팅할 수 있는지: null = 됨, 아니면 이유
export function mateBlock (aId, bId)
{
    if (!mateOpen()) return `Lv.${UNLOCK.level} 성체 ${UNLOCK.count}마리가 필요해요`;
    if (!aId || !bId) return '성체 두 마리를 골라 주세요';
    if (aId === bId) return '서로 다른 두 마리를 골라 주세요';
    const a = view(aId);
    const b = view(bId);

    if (!a || !b || !a.adult || !b.adult) return '성체만 메이팅할 수 있어요';
    if (freeSlots() < EGGS.perMating) return `인큐베이터가 꽉 찼어요 (빈칸 ${EGGS.perMating}개 필요)`;

    return null;
}

// 릴리끼리처럼 일부 알이 부화하지 못하는 짝인지 (메이팅 전 경고)
export const hasLethalRisk = (aId, bId) => pairOdds(aId, bId).some((o) => o.lethal);

// 고른 짝의 아기 겉모습 확률 (무늬 앞말 빼고)
export function pairOdds (aId, bId)
{
    const a = view(aId);
    const b = view(bId);

    return a && b ? offspringOdds(a, b) : [];
}

// 메이팅: 알 EGGS.perMating개를 인큐베이터에. 아기 유전자는 지금 정해 둔다(새로고침해도 안 바뀜). 반환 = 새 알 목록
export function mate (aId, bId, rng = Math.random)
{
    if (mateBlock(aId, bId)) return [];
    const a = view(aId);
    const b = view(bId);
    const t = now();
    const eggs = [];

    for (let i = 0; i < EGGS.perMating; i++)
    {
        const child = breed(a, b, rng);

        eggs.push({
            id: `e${SV.nextCre++}`, laid: t, hatch: t + EGGS.hatchHours * HOUR,
            child: { seed: newSeed(), g: child.g, pat: child.pat, lethal: child.lethal },
            par: [ a.id, b.id ], parName: [ a.name, b.name ]
        });
    }

    SV.eggs.push(...eggs);
    saveSV();

    return eggs;
}

export const eggLeft = (e) => Math.max(0, e.hatch - now());

// 광고 보상(기획서 10.23): 알 하나의 남은 부화 시간을 hours시간 줄인다 (남은 시간보다 크면 바로 부화 가능). 저장함
export function cutEgg (eggId, hours)
{
    const e = SV.eggs.find((x) => x.id === eggId);

    if (!e || eggLeft(e) <= 0) return false;
    e.hatch = Math.max(now(), e.hatch - hours * HOUR);
    saveSV();

    return true;
}

// 알 깨기: { ok, lethal, cre(view), newMorph } 또는 { why }
export function hatchEgg (eggId)
{
    const i = SV.eggs.findIndex((e) => e.id === eggId);

    if (i < 0) return { why: '알이 없어요' };
    const e = SV.eggs[i];

    if (eggLeft(e) > 0) return { why: `${hms(eggLeft(e))} 뒤에 부화해요` };

    if (e.child.lethal)
    {
        SV.eggs.splice(i, 1);
        saveSV();

        return { ok: true, lethal: true };
    }

    if (SV.cres.length >= STORAGE_MAX) return { why: `내 크레가 꽉 찼어요 (${STORAGE_MAX}마리). 놓아주기로 자리를 만들어 주세요` };

    const c = { id: `c${SV.nextCre++}`, seed: e.child.seed, g: e.child.g, pat: e.child.pat, par: e.par, parName: e.parName, born: e.hatch };
    const m = morphOf(c.g);
    let newMorph = false;

    SV.eggs.splice(i, 1);
    SV.cres.push(c);

    // 처음 나온 모프는 도감에 "얻음"으로 기록 (그 모프의 도감 크레는 Lv.1부터, 모프 수집 보너스는 평소처럼)
    if (!SV.dex[m])
    {
        SV.dex[m] = { n: 1, best: 0, lv: 1 };
        newMorph = true;
    }

    saveSV();

    return { ok: true, cre: view(c.id), newMorph };
}

// ---------- 놓아주기 · 둥지로 ----------
export const canRelease = (v) => v && !v.founder && !v.inNest;

export function release (id)
{
    const v = view(id);

    if (!canRelease(v)) return false;
    SV.cres = SV.cres.filter((c) => c.id !== id);
    forgetCre(id); // 그 크레의 옷차림·이름·교감 (산 옷은 남음, 기획서 10.22)
    saveSV();

    return true;
}

export const canMoveToNest = (v) => v && v.adult && !v.inNest;

// 성체를 둥지 크레로: 지금 둥지 크레의 레벨·경험치는 그 개체(도감 크레면 도감)에 멈춰 두고 목록으로 돌아간다
export function moveToNest (id)
{
    const v = view(id);

    if (!canMoveToNest(v)) return false;

    recordBest();
    if (SV.nestCre)
    {
        const cur = SV.cres.find((c) => c.id === SV.nestCre);

        if (cur) { cur.lv = SV.lv; cur.exp = SV.exp; }
    }
    else
    {
        const d = SV.dex[SV.morph];

        d.lv = SV.lv;
        d.exp = SV.exp;
    }

    if (v.founder)
    {
        const d = SV.dex[v.morph];
        const lv = targetLevel(v.morph);

        SV.nestCre = null;
        SV.morph = v.morph;
        SV.lv = lv;
        SV.exp = d.lv === lv ? (d.exp || 0) : 0;
    }
    else
    {
        const c = SV.cres.find((x) => x.id === id);
        const d = SV.dex[v.morph] || (SV.dex[v.morph] = { n: 1, best: 0, lv: 1 });

        // 같은 모프의 도감 크레 레벨을 지금 값으로 멈춰 둔다(부화한 크레가 올린 최고 레벨이 도감 크레 레벨로 번지지 않게)
        if (d.lv === undefined) d.lv = targetLevel(v.morph);
        SV.nestCre = id;
        SV.morph = v.morph;
        SV.lv = c.lv ?? UNLOCK_LV;
        SV.exp = c.exp || 0;
    }

    recordBest();
    saveSV();

    return true;
}

// 둥지 크레가 부화한 크레면 그 개체 (둥지 화면 그림·이름용), 아니면 null
export const nestIndividual = () => (SV.nestCre ? view(SV.nestCre) : null);
// 둥지 크레 (부화한 크레든 도감 크레든) — 옷·이름·교감은 이 크레 id로 (기획서 10.22)
export const nestCreView = () => nestIndividual() || view(`f:${SV.morph}`);

// ---------- 개발용 확인 (?test=mating, 개발 화면에서만) ----------
// 도감 크레 여러 마리를 Lv.100으로 + 부화한 성체(헷 등)를 넣는다. 메이팅 창에 [시간 건너뛰기]가 생긴다
export const TEST_MATING = { on: false };

// 시간 건너뛰기: 알은 바로 부화할 수 있게, 자라는 중인 크레는 다음 단계로
export function skipTime ()
{
    for (const e of SV.eggs) e.hatch = Math.min(e.hatch, now());
    for (const c of SV.cres)
    {
        if (c.lv != null || SV.nestCre === c.id) continue;
        const ts = timeStage(c.born);

        if (ts.left) c.born -= ts.left;
    }
    saveSV();
}

if (import.meta.env.DEV) try
{
    const url = new URL(window.location.href);

    if (url.searchParams.get('test') === 'mating')
    {
        url.searchParams.delete('test');
        window.history.replaceState(null, '', url);
        TEST_MATING.on = true;

        const T = CFG.test;

        for (const m of T.morphs)
        {
            const d = SV.dex[m] || (SV.dex[m] = { n: 1, best: 0 });

            d.best = Math.max(d.best || 0, T.level);
            d.lv = T.level;
            d.exp = 0;
            if (!SV.nestCre && SV.morph === m) { SV.lv = T.level; SV.exp = 0; }
        }

        const born = now() - CFG.growHours[BATTLE.stages[ADULT].name] * HOUR;

        for (const g of T.adults)
        {
            const seed = newSeed();

            SV.cres.push({ id: `c${SV.nextCre++}`, seed, g: { ...g }, pat: founderPattern(seed), par: null, parName: [ '확인용', '확인용' ], born });
        }
        saveSV();
    }
    // 새로고침해도 이 탭에서는 [시간 건너뛰기]가 남게 (저장 코드에는 안 담기는 이름)
    if (TEST_MATING.on) sessionStorage.setItem('gecko-test-mating', '1');
    else if (sessionStorage.getItem('gecko-test-mating')) TEST_MATING.on = true;
}
catch (e) { /* 주소를 못 읽어도 계속 */ }
