// "모든 것 해제" 저장에 넣을 내용 목록 (개발자용, npm run make-master-save)
//
// ★ 새 기능이 생기면 이 파일만 고치면 된다 ★
//   - 아래 UNLOCKS 목록에 { name: '화면에 보일 이름', apply (sv, ctx) { ... } } 를 하나 더 넣는다.
//   - sv = 크레 본 저장(save.js의 SV와 같은 모양). 처음에는 게임의 "새 저장 기본값"이 들어 있어서,
//     새 저장 칸이 생겨도 기본값은 저절로 채워진다. 여기서는 "해제된 값"으로 바꾸기만 하면 된다.
//   - ctx = { data: src/data/*.json, gen: 유전 규칙(genetics.js), now: 지금 시각(ms) }
//   - 숫자(최대 레벨·옷 목록·보관 한도…)는 되도록 data에서 읽는다. 그래야 json이 바뀌어도 저절로 맞는다.
//   - 게임에 없는 것(저장 칸이 따로 없는 것)은 SKIPPED에 이유와 함께 적는다.
//
// 게임 코드(src/)는 이 파일을 불러오지 않는다 → 빌드 결과(dist)에 들어가지 않는다.

// 넉넉히 넣을 재화 (원하면 여기 숫자만 바꾸면 된다)
export const WALLET = { nestGold: 500000, nestSf: 50000 };

// 모프마다 부화 개체 마릿수를 숲 버프 단계 숫자(forest.json tiers: 1·3·5·10)에서 차례로 돌려 가며 고른다.
// 0(서식 없음)도 섞어서 "아직 살지 않아요" 칸도 확인할 수 있게. 합계가 보관 한도(mating.json storageMax)를 넘으면 멈춘다
const HABITAT_CYCLE = (tiers) => [ tiers[tiers.length - 1], ...tiers.slice(0, -1).reverse(), 0 ]; // 10·5·3·1·0 …

// 부화 개체의 나이 (시간). 베이비·아성체·성체가 섞이게 (mating.json growHours 기준으로 고름)
const AGES = (grow) => [ 1, grow['아성체'] + 1, grow['성체'] + 1, grow['성체'] + 48 ];

const HOUR = 3600 * 1000;
const keysOf = (o) => Object.keys(o).filter((k) => !k.startsWith('_'));

export const UNLOCKS = [
    {
        name: '도감 모프 전부 Lv100 성체 (둥지 크레도 Lv100)',
        apply (sv, { data })
        {
            const max = data.battle.levels.max;

            for (const m of data.morphs.morphs) sv.dex[m.id] = { n: 1, best: max, lv: max, exp: 0 };
            sv.morph = data.morphs.startMorph;
            sv.nestCre = null;
            sv.lv = max;
            sv.exp = 0;
            sv.unlocked = true; // 모프 슬롯 열림 + 성체 선물 받음
        }
    },
    {
        name: '모프 수집 보너스 도장 전부 (모프마다 아성체·준성체·성체)',
        apply (sv, { data })
        {
            for (const m of data.morphs.morphs) sv.stamps[m.id] = data.collection.steps.length;
        }
    },
    {
        name: '모든 스테이지 클리어 + 스테이지별 최고 웨이브',
        apply (sv, { data })
        {
            const w = data.waves.totalWaves;

            for (const s of data.stages.stages) { sv.cleared[s.id] = true; sv.bestBy[s.id] = w; }
            sv.best = w;
            sv.runs = Math.max(sv.runs, 100);
        }
    },
    {
        name: '무한 모드 해제 (스테이지별 최고 기록 = 업적 "무한 모드 50웨이브" 기준)',
        apply (sv, { data })
        {
            const w = data.outfits.achieve.endless50.wave;

            for (const s of data.stages.stages) if (s.endless) sv.endless[s.id] = w;
        }
    },
    {
        name: '둥지 기능 열림 (출발 준비 · 먹이주기)',
        apply (sv)
        {
            sv.prepOpen = true;
            sv.feedOpen = true; // = 업적 "첫 보스 처치"
        }
    },
    {
        name: '슬롯 강화 최대 (딜러·스킬 슬롯)',
        apply (sv, { data })
        {
            sv.slotLv = { dealer: data.upgrades.maxLevel, skill: data.upgrades.maxLevel };
        }
    },
    {
        name: '딜러 도감 · 벌레 도감 전부',
        apply (sv, { data })
        {
            for (const id of keysOf(data.dealers.dealers)) sv.seenDl[id] = Math.max(sv.seenDl[id] || 0, 1);
            sv.seenBug = sv.seenBug || {};
            for (const id of keysOf(data.enemies)) if (data.enemies[id] && data.enemies[id].hp) sv.seenBug[id] = Math.max(sv.seenBug[id] || 0, 1);
        }
    },
    {
        name: '둥지 꾸미기 전부 (산 것 + 켜짐)',
        apply (sv, { data })
        {
            for (const it of data.daily.deco.items) { sv.deco.own[it.id] = true; sv.deco.on[it.id] = true; }
        }
    },
    {
        name: '메이팅 · 뉴칼레도니아 해제 + 모프마다 부화 개체 (숲 버프 단계 섞음, 보관 한도 안)',
        apply (sv, { data, gen, now })
        {
            const M = data.mating;
            const cycle = HABITAT_CYCLE(data.forest.tiers);
            const ages = AGES(M.growHours);
            const recs = M.genes.filter((g) => g.type === 'rec').map((g) => g.id);
            let k = 0;

            sv.cres = [];
            data.morphs.morphs.forEach((m, i) =>
            {
                const want = cycle[i % cycle.length];

                for (let j = 0; j < want && sv.cres.length < M.storageMax; j++)
                {
                    const g = gen.founderGenome(m.id);
                    // 짝수 번째 개체는 그 모프가 겉으로 안 가진 열성 형질 하나를 헷으로 (헷 표시 확인용)
                    const het = recs.filter((r) => !g[r])[(i + j) % 4];

                    if (j % 2 === 1 && het) g[het] = 1;
                    // 카푸치노·세이블은 한 마리씩 슈퍼로 (슈퍼 그림 확인용, 도감·숲에서는 같은 모프)
                    for (const gid of [ 'cap', 'sable' ]) if (j === 2 && g[gid] === 1 && Object.keys(g).length <= 2) g[gid] = 2;
                    if (gen.morphOf(g) !== m.id) throw new Error(`부화 개체 유전자가 ${m.id}가 아니에요: ${JSON.stringify(g)}`);

                    const seed = gen.newSeed();

                    sv.cres.push({
                        id: `c${sv.cres.length + 1}`, seed, g, pat: gen.founderPattern(seed), par: null, parName: [ '개발용', '개발용' ],
                        born: now - ages[k++ % ages.length] * HOUR
                    });
                }
            });
            sv.nextCre = sv.cres.length + 1;
            sv.eggs = [];
            sv.mateOpen = true;
            sv.forestOpen = true; // = 업적 "첫 해칭"
            sv.forestNoticed = true;
        }
    },
    {
        name: '옷 전부 (상점·업적·교감·광고 보상 옷 포함)',
        apply (sv, { data })
        {
            for (const it of data.outfits.items) sv.dress.own[it.id] = true;
        }
    },
    {
        name: '광고 누적 시청 수 = 광고 옷 마지막 단계 (설정 창 "다음 옷까지"도 끝)',
        apply (sv, { data })
        {
            const top = Math.max(0, ...data.outfits.items.filter((i) => i.how === 'ad').map((i) => i.views));

            sv.ads = { day: '', used: {}, total: top };
        }
    },
    {
        name: '교감 최대 (도감 크레 + 부화 개체 모두 최고 단계)',
        apply (sv, { data })
        {
            const L = data.outfits.bond.levels;
            const pt = L[L.length - 1].need;
            const ids = [ ...data.morphs.morphs.map((m) => `f:${m.id}`), ...sv.cres.map((c) => c.id) ];

            for (const id of ids) sv.dress.bond[id] = { pt, day: '', n: 0 };
        }
    },
    {
        name: '업적 전부 (첫 보스 처치 · 첫 해칭 · 도감 완성 · 무한 모드 50웨이브: 위 기록으로 모두 이룸)',
        apply (sv, { data })
        {
            // 업적은 따로 저장하지 않고 기록으로 판단한다(dressLogic.js ACH). 위 항목이 조건을 채웠는지 여기서 확인만 한다
            const ok = {
                firstBoss: !!sv.feedOpen,
                firstHatch: sv.cres.length > 0 || !!sv.forestOpen,
                dexFull: data.morphs.morphs.every((m) => sv.dex[m.id]),
                endless50: Object.values(sv.endless).some((w) => w >= data.outfits.achieve.endless50.wave)
            };

            for (const k of keysOf(data.outfits.achieve)) if (!ok[k]) throw new Error(`업적 "${k}" 조건을 확인하는 줄을 unlocks.mjs에 넣어 주세요`);
        }
    },
    {
        name: `둥지 골드 ${WALLET.nestGold.toLocaleString()} · 둥지 슈퍼푸드 ${WALLET.nestSf.toLocaleString()}`,
        apply (sv, { now })
        {
            sv.nestGold = WALLET.nestGold;
            sv.nestSf = WALLET.nestSf;
            sv.lastSeen = now; // 오프라인 보상이 터무니없이 쌓이지 않게
            sv.offMin = 0;
        }
    }
];

// 지금 게임에 따로 저장 칸이 없어서 넣지 않은 것 (화면에 함께 알려 준다)
export const SKIPPED = [
    '모든 스킬: 스킬은 판마다 새로 얻는 것(로그라이크)이라 판 밖 저장 칸이 없음 → 대신 스킬 슬롯 Lv10으로 꼬리 자르기까지 7종이 모두 나옴',
    '업적 저장 칸: 따로 없음(기록으로 판단) → 위 기록으로 4개 모두 이룬 상태'
];
