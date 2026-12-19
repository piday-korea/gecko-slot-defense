// "테스트용 저장" 내용 (npm run make-test-save). 마스터 코드(tools/master-save, 모든 것 해제)와 별개로,
// 다른 테스터에게 줘도 되는 "중반 진행도 + 메이팅·숲을 바로 해 볼 수 있는" 저장이다.
//
//   - Lv100 성체 2마리(노멀·릴리화이트) → 메이팅 열림
//   - 첫 해칭 끝남 → 뉴칼레도니아 숲 열림 + 부화 개체 몇 마리(노멀×릴리 아기들, 성장 단계 섞음)
//   - 인큐베이터에 알 1개 (코드를 만든 시각에 이미 12시간이 지난 알 → 불러오면 바로 [부화!])
//   - 나머지는 중반: 숲·사막 클리어(동굴은 아직), 슬롯 강화 중간, 도감 4종, 둥지 재화 조금
//
// 숫자(레벨·재화·기록)는 이 파일의 MID 한곳에서 바꾼다. 게임 규칙 숫자(최대 레벨·부화 시간 등)는 src/data에서 읽는다.
// 게임 코드(src/)는 이 파일을 불러오지 않는다 → 빌드 결과(dist)에 들어가지 않는다.

export const MID = {
    // 도감: 모프id → 레벨. 둥지 크레는 첫 번째 모프. Lv100 두 마리가 메이팅 해금 조건(mating.json unlock)
    dex: { normal: 100, lilly: 100, cappuccino: 34, superdal: 12 },
    runs: 58,
    bestBy: { forest: 20, desert: 20, cave: 7 }, // 동굴은 아직 못 깸
    cleared: [ 'forest', 'desert' ],
    endless: { forest: 26 },
    slotLv: { dealer: 6, skill: 5 },
    nestGold: 2400,
    nestSf: 36,
    deco: [ 'moss', 'cork' ], // 산 꾸미기 (켜짐)
    outfits: [ 'banana', 'bowtie', 'goggles', 'eggHat' ], // 가진 옷 (고글 = 첫 보스, 알껍데기 모자 = 첫 해칭 업적)
    wear: { head: 'banana', neck: 'bowtie' }, // 둥지 크레가 입은 옷
    adViews: 2,
    dealers: [ 'leo', 'gar', 'tok', 'day', 'cha', 'bea', 'btg', 'corn', 'bal', 'sul', 'vei' ], // 딜러 도감(뽑아 본 딜러)
    bugStages: [ 'forest', 'desert' ], // 만난 벌레 = 이 스테이지 벌레 + 동굴 잡몹
    // 부화 개체: 노멀 × 릴리화이트 아기들. lilly = 릴리 형질 수(0 노멀, 1 릴리화이트), age = 부화 뒤 지난 시간(시간)
    hatched: [ { lilly: 1, age: 80 }, { lilly: 0, age: 30 }, { lilly: 1, age: 10 }, { lilly: 0, age: 2 } ],
    egg: { lilly: 1 } // 인큐베이터 알 1개 (부화 대기)
};

const HOUR = 3600 * 1000;

// sv = 게임의 새 저장 기본값(save.js SV)을 복사한 것. ctx = { data, gen, now }
export function apply (sv, { data, gen, now })
{
    const ids = Object.keys(MID.dex);
    const first = ids[0];

    // 도감·둥지 크레
    for (const m of ids) sv.dex[m] = { n: 1, best: MID.dex[m], lv: MID.dex[m], exp: 0 };
    sv.morph = first;
    sv.lv = MID.dex[first];
    sv.exp = 0;
    sv.nestCre = null;
    sv.unlocked = Object.values(MID.dex).some((l) => l >= data.battle.stages[data.battle.stages.length - 2].upTo + 1); // 성체 도달 = 모프 슬롯 열림

    // 모프 수집 보너스 도장 (도달한 단계만큼)
    for (const m of ids) sv.stamps[m] = data.collection.steps.filter((s) => MID.dex[m] > upToBefore(data, s.stage)).length;

    // 기록
    sv.runs = MID.runs;
    sv.bestBy = { ...MID.bestBy };
    sv.best = Math.max(...Object.values(MID.bestBy));
    for (const s of MID.cleared) sv.cleared[s] = true;
    sv.endless = { ...MID.endless };
    sv.prepOpen = true;
    sv.feedOpen = true;
    sv.slotLv = { ...MID.slotLv };

    // 도감(딜러·벌레)
    for (const id of MID.dealers) sv.seenDl[id] = 3;
    sv.seenBug = {};
    for (const [ id, e ] of Object.entries(data.enemies))
    {
        if (!e || !e.hp) continue;
        if (MID.bugStages.includes(e.stage) || (e.stage === 'cave' && !e.boss)) sv.seenBug[id] = 10;
    }

    // 꾸미기·옷·광고
    for (const id of MID.deco) { sv.deco.own[id] = true; sv.deco.on[id] = true; }
    for (const id of MID.outfits) sv.dress.own[id] = true;
    sv.dress.wear[`f:${first}`] = { ...MID.wear };
    sv.ads = { day: '', used: {}, total: MID.adViews };

    // 메이팅·숲: 노멀 × 릴리화이트 아기들
    const par = [ 'f:normal', 'f:lilly' ];
    const parName = [ '노멀', '릴리화이트' ];
    const baby = (lilly) =>
    {
        const seed = gen.newSeed();
        const g = lilly ? { lilly } : {};

        return { seed, g, pat: gen.founderPattern(seed) };
    };

    sv.cres = MID.hatched.map((h, i) => ({ id: `c${i + 1}`, ...baby(h.lilly), par, parName, born: now - h.age * HOUR }));
    sv.nextCre = sv.cres.length + 1;

    const eg = baby(MID.egg.lilly);
    const laid = now - data.mating.eggs.hatchHours * HOUR;

    sv.eggs = [ { id: `e${sv.nextCre++}`, laid, hatch: now, child: { seed: eg.seed, g: eg.g, pat: eg.pat, lethal: gen.isLethal(eg.g) }, par, parName } ];
    sv.mateOpen = true;
    sv.forestOpen = true;
    sv.forestNoticed = true;

    // 지갑·시계
    sv.nestGold = MID.nestGold;
    sv.nestSf = MID.nestSf;
    sv.lastSeen = now;
    sv.offMin = 0;
}

// 성장 단계 이름 바로 앞 단계의 마지막 레벨 (아성체 → 20)
function upToBefore (data, stageName)
{
    const st = data.battle.stages;
    const i = st.findIndex((s) => s.name === stageName);

    return i > 0 ? st[i - 1].upTo : 0;
}
