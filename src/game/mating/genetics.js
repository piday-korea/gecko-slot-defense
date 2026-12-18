// 크레 유전 규칙 (기획서 10.20). 화면·저장은 건드리지 않는 순수 계산만 한다.
// 숫자(확률·형질 목록·모프 정하는 순서)는 전부 src/data/mating.json 한곳에서 읽는다.
//
// 유전자(g) = { 형질id: 개수 } (없는 형질은 칸이 없음 = 0개)
//   dom(우성: 릴리화이트·파이드)  1개 이상이면 보임. 릴리화이트 2개(슈퍼)는 알이 부화하지 못함
//   inc(불완전 우성: 카푸치노·세이블) 1개 = 보통, 2개 = 슈퍼(그림만 따로, 도감에는 같은 모프)
//   rec(열성: 아잔틱·초초·픽셀·알비노) 2개라야 보임, 1개 = 헷(겉으로 안 보임)
//   poly(패턴: 슈퍼달마시안) 0/1, 부모가 가진 수에 따라 확률로 나타남
// 개체 무늬(pat) = { 무늬id: 세기 0~1 } — 할리퀸·핀스트라이프 등. 모프가 아니라 그림과 이름 앞말에만 쓴다.
import CFG from '../../data/mating.json';
import MORPHS from '../../data/morphs.json';

export const MATING = CFG;
export const GENES = CFG.genes;
export const GENE = Object.fromEntries(GENES.map((g) => [ g.id, g ]));
export const PATTERNS = CFG.patterns.list;
const MORPH_NAME = Object.fromEntries(MORPHS.morphs.map((m) => [ m.id, m.name ]));

// ---------- 시드(고유 번호)로 늘 같은 순서가 나오는 난수 ----------
export function rngFrom (seed)
{
    let a = seed >>> 0;

    return () =>
    {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);

        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export const newSeed = () => Math.floor(Math.random() * 4294967296) >>> 0;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const r2 = (v) => Math.round(v * 100) / 100;

// 부모 한쪽이 그 형질을 넘겨줄 확률 (2개 가진 부모는 늘, 1개는 alleleChance, 없으면 0)
const passChance = (n) => (n >= 2 ? 1 : n === 1 ? CFG.alleleChance : 0);

const polyChance = (x, y) =>
{
    const n = (x ? 1 : 0) + (y ? 1 : 0);

    return n === 2 ? CFG.polyChance.both : n === 1 ? CFG.polyChance.one : CFG.polyChance.none;
};

// 형질이 겉으로 보이는지
export function shows (g, id)
{
    const n = g[id] || 0;

    return GENE[id].type === 'rec' ? n >= 2 : n >= 1;
}

const isSuper = (g, id) => GENE[id].type === 'inc' && (g[id] || 0) >= 2;

// ---------- 아기 만들기 ----------
// a, b = 부모 { g, pat }. 반환 { g, pat, lethal } (lethal = 부화하지 못하는 알)
export function breed (a, b, rng = Math.random)
{
    const g = {};

    for (const gene of GENES)
    {
        const x = a.g[gene.id] || 0;
        const y = b.g[gene.id] || 0;
        const v = gene.type === 'poly'
            ? (rng() < polyChance(x, y) ? 1 : 0)
            : (rng() < passChance(x) ? 1 : 0) + (rng() < passChance(y) ? 1 : 0);

        if (v) g[gene.id] = v;
    }

    const pat = {};

    for (const p of PATTERNS)
    {
        const mid = ((a.pat[p.id] || 0) + (b.pat[p.id] || 0)) / 2;

        pat[p.id] = r2(clamp01(mid + (rng() * 2 - 1) * CFG.patterns.spread));
    }

    return { g, pat, lethal: isLethal(g) };
}

export const isLethal = (g) => GENES.some((gene) => gene.lethalSuper && (g[gene.id] || 0) >= 2);

// ---------- 도감 크레 ----------
export const founderGenome = (morph) => ({ ...(CFG.founders[morph] || {}) });

// 도감 크레의 숨은 무늬 세기 (그림은 도감 그대로, 아기에게만 물려줌). 시드로 정해서 늘 같다
export function founderPattern (seed)
{
    const rng = rngFrom(seed ^ 0x5bd1e995);
    const pat = {};

    for (const p of PATTERNS) pat[p.id] = r2(rng() * CFG.patterns.founderMax);

    return pat;
}

// ---------- 겉모습 ----------
// 도감 모프 칸 (mating.json morphs에서 먼저 맞는 것)
function morphEntry (g)
{
    return CFG.morphs.find((m) => m.needs.every((id) => shows(g, id))) || CFG.morphs[CFG.morphs.length - 1];
}

// 도감에 기록하는 모프 id (슈퍼 카푸치노 → 카푸치노)
export const morphOf = (g) => morphEntry(g).id;

// 그림 id: 도감 모프 id, 단 카푸치노·세이블만 가진 슈퍼는 따로 그린 그림(supercap·supersable)
export function lookOf (g)
{
    const m = morphEntry(g);

    if (m.needs.length === 1 && isSuper(g, m.needs[0])) return GENE[m.needs[0]].superLook;

    return m.id;
}

const traitName = (g, id) => (isSuper(g, id) ? GENE[id].superName : GENE[id].name);

// 이름 앞말(개체 무늬): 기준을 넘은 것 중 센 것부터
export function patternPrefixes (pat, g = {})
{
    return PATTERNS
        .filter((p) => (pat[p.id] || 0) >= p.at && !(p.id === 'dot' && shows(g, 'dal')))
        .sort((a, b) => (pat[b.id] || 0) - (pat[a.id] || 0))
        .slice(0, CFG.patterns.maxPrefix)
        .map((p) => (p.strongAt && pat[p.id] >= p.strongAt ? p.strongName : p.name));
}

// 이름 조각: { main 그림 모프 이름, extras 함께 보이는 다른 형질, hets 헷 형질 이름 }
export function nameParts (g)
{
    const m = morphEntry(g);
    const single = m.needs.length === 1;
    // 조합 모프(릴리세이블 등)가 품은 형질은 이름에서 빼되, 슈퍼는 따로 적는다
    const covered = new Set(m.needs.filter((id) => single || !isSuper(g, id)));
    const main = single && isSuper(g, m.needs[0]) ? GENE[m.needs[0]].superName : MORPH_NAME[m.id];
    const extras = GENES.filter((gene) => shows(g, gene.id) && !covered.has(gene.id)).map((gene) => traitName(g, gene.id));
    const hets = GENES.filter((gene) => gene.type === 'rec' && g[gene.id] === 1).map((gene) => gene.name);

    return { main, extras, hets };
}

// 무늬 앞말 없는 이름 (예: "릴리화이트 파이드 헷 초초") — 확률표·통계용
export function geneName (g)
{
    const { main, extras, hets } = nameParts(g);

    return [ ...extras, main, ...hets.map((h) => `헷 ${h}`) ].join(' ');
}

// 개체 이름 (예: "풀핀 화이트월 아잔틱", "할리퀸 릴리화이트 헷 초초")
export const creName = (g, pat) => [ ...patternPrefixes(pat, g), geneName(g) ].join(' ');

// 겉으로 보이는 형질 이름 목록 (목록 화면 "모프" 줄)
export const visibleTraits = (g) => GENES.filter((gene) => shows(g, gene.id)).map((gene) => traitName(g, gene.id));

// ---------- 확률 미리보기 (메이팅 창, 확률 공개) ----------
// 부모 둘의 아기 겉모습(무늬 앞말 빼고) 확률을 정확히 계산: [ { label, p, lethal } ] 큰 것부터
export function offspringOdds (a, b)
{
    // 형질마다 아기가 가질 개수의 확률
    const per = GENES.map((gene) =>
    {
        const x = a.g[gene.id] || 0;
        const y = b.g[gene.id] || 0;

        if (gene.type === 'poly')
        {
            const p = polyChance(x, y);

            return [ [ 0, 1 - p ], [ 1, p ] ].filter((o) => o[1] > 0);
        }

        const pa = passChance(x);
        const pb = passChance(y);

        return [ [ 0, (1 - pa) * (1 - pb) ], [ 1, pa * (1 - pb) + (1 - pa) * pb ], [ 2, pa * pb ] ].filter((o) => o[1] > 0);
    });
    const out = new Map();
    const walk = (i, g, p) =>
    {
        if (i === GENES.length)
        {
            const lethal = isLethal(g);
            const label = lethal ? '부화하지 못함' : geneName(g);
            const o = out.get(label) || { label, p: 0, lethal };

            o.p += p;
            out.set(label, o);

            return;
        }

        for (const [ v, q ] of per[i])
        {
            const ng = v ? { ...g, [GENES[i].id]: v } : g;

            walk(i + 1, ng, p * q);
        }
    };

    walk(0, {}, 1);

    return [ ...out.values() ].sort((x, y) => y.p - x.p);
}
