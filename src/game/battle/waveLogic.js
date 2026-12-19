// 웨이브 곤충 줄 만들기 (battle.js buildWave가 쓴다).
// JSON을 인자로 받아서, 화면 없이도(예: 난이도 비교 계산) 그대로 돌려 볼 수 있게 따로 뺐다.
// 숫자는 모두 waves.json·enemies.json·stages.json에 있다.

// 벌레 한 번 뽑힐 때의 실제 체력 합: 떼(swarm)는 마릿수만큼, 되살아남(revive)은 기대값만큼 더한다
export function effHp (T)
{
    const n = T.swarm || 1;
    const r = T.revive ? 1 + T.revive.chance * T.revive.hp : 1;

    return T.hp * n * r;
}

// 잡몹 하나 (0~1 숫자 r로 mix를 위에서부터 맞춤, toWave가 있는 줄은 그 웨이브까지만). R = 숲(waves.json 최상위) 또는 waves.json stages.사막·동굴
// budget = 사막·동굴의 체력 예산용 숲 줄을 만드는 중(forestOnly 줄은 빼서, 숲에만 있는 변화가 사막·동굴 총 체력을 키우지 않게)
function pick (w, R, r, budget = false)
{
    const mix = R.mix.find((x) => !(budget && x.forestOnly) && w >= x.fromWave && !(x.toWave && w > x.toWave) && r < x.below);

    return mix ? mix.bug : R.defaultBug;
}

// 웨이브 w의 곤충 줄: [ { t 벌레 키, m 체력 배수, mm 그 웨이브 잡몹 체력 배수(보스가 부르는 벌레에 씀) } ]
// o.stage = 스테이지 { id, hpMult, rampWaves } (없으면 숲), o.em = 무한 모드 추가 배수(없으면 1)
// o.bossPool = 무한 모드에서 섞을 보스 { boss: [키…], bigBoss: [키…] } (없으면 그 스테이지 보스만)
// o.rnd = 0~1 난수 함수(없으면 Math.random)
// o.goldBugAdd = 황금 귀뚜라미 확률에 더할 값 (숲 버프 픽셀, 기획서 10.21)
export function buildQueue (w, W, EN, o = {})
{
    const rnd = o.rnd || Math.random;
    const em = o.em || 1;
    const st = o.stage || { id: 'forest', hpMult: 1 };
    const R = (W.stages && W.stages[st.id]) || null; // 사막·동굴 규칙 (숲이면 null)
    // 스테이지 체력 배수: rampWaves가 있으면 1웨이브부터 rampWaves웨이브까지 1 → hpMult로 서서히 (그 뒤는 hpMult 그대로)
    const full = st.hpMult || 1;
    const sm = st.rampWaves > 0 ? 1 + (full - 1) * Math.min(1, w / st.rampWaves) : full;
    const m = (1 + W.hpPerWave * (w - 1)) * em * sm;
    const bm = (1 + W.bossHpPerWave * (w - 1)) * em * sm; // 보스 체력 배수 (잡몹과 따로)
    const boss = w % W.boss.every === 0;
    const n = Math.ceil(W.baseCount + w * W.perWave);
    const count = boss ? Math.floor(n * W.bossWaveFactor) : n;
    let q = [];

    // 먼저 숲 줄 (숲은 이것이 그대로 웨이브)
    for (let i = 0; i < count; i++) q.push(pick(w, W, rnd(), !!R));

    // 사막·동굴: 숲 줄의 총 체력을 예산으로 그 스테이지 벌레를 다시 뽑기
    if (R)
    {
        const budget = q.reduce((a, t) => a + effHp(EN[t]), 0);
        let sum = 0;

        q = [];
        while (sum < budget)
        {
            const t = pick(w, R, rnd());

            q.push(t);
            sum += effHp(EN[t]);
        }

        // 마지막 하나가 예산을 반 넘게 넘치면 빼서 평균이 숲 웨이브와 같게
        const last = effHp(EN[q[q.length - 1]]);

        if (q.length > 1 && sum - budget > last / 2) q.pop();
    }

    const gb = W.goldBug;

    if (w >= gb.fromWave && rnd() < gb.chance + (o.goldBugAdd || 0)) q.splice(Math.floor(q.length / 2), 0, gb.bug);
    const q2 = q.map((t) => ({ t, m, mm: m }));

    if (boss)
    {
        const big = w % W.boss.bigEvery === 0;
        const key = big ? 'bigBoss' : 'boss';
        const fb = W.boss[key]; // 같은 자리 숲 보스 (체력 기준)
        const pool = o.bossPool && o.bossPool[key] && o.bossPool[key].length ? o.bossPool[key] : null;
        const nb = pool ? pool[Math.floor(rnd() * pool.length)] : R ? R.boss[key] : fb;

        // 체력 = 같은 자리 숲 보스 체력 × 배수 (보스마다 기본 체력이 달라도 스테이지 곡선을 따름)
        q2.push({ t: nb, m: nb === fb ? bm : bm * EN[fb].hp / EN[nb].hp, mm: m });
    }

    return q2;
}

// 일일 보스 사냥 웨이브 i(1부터)의 줄 (기획서 10.8): 호위 잡몹 조금 + 보스 한 마리.
// DB = daily.json boss. 웨이브 i는 일반 판 eqWaves[i-1] 웨이브의 세기로 친다:
//   잡몹 체력 = 그 웨이브 잡몹 배수 × 스테이지 hpMult, 보스 체력 = 같은 자리 숲 보스 체력 × 그 웨이브 보스 배수 × hpMult.
//   단, 보스 체력은 같은 웨이브 일반 판 보스의 DB.hpCapVsNormal배를 넘지 않는다(#46).
// o.stage = { id, hpMult, rampWaves }, o.boss = 보스 키, o.big = 큰 보스 자리인지, o.rnd = 난수 함수
export function buildDailyQueue (i, W, EN, DB, o)
{
    const rnd = o.rnd || Math.random;
    const st = o.stage || { id: 'forest', hpMult: 1 };
    const R = (W.stages && W.stages[st.id]) || W;
    const sm = st.hpMult || 1;
    const eq = DB.eqWaves[Math.min(i, DB.eqWaves.length) - 1];
    const m = (1 + W.hpPerWave * (eq - 1)) * sm;
    const bm = (1 + W.bossHpPerWave * (eq - 1)) * sm;
    const n = DB.escortBase + i * DB.escortPerWave;
    const q = [];

    for (let k = 0; k < n; k++) q.push({ t: pick(eq, R, rnd()), m, mm: m });

    const fb = o.big ? W.boss.bigBoss : W.boss.boss; // 같은 자리 숲 보스 (체력 기준)
    let hp = EN[fb].hp * bm;

    // 상한(#46): 같은 스테이지 일반 판 eq웨이브 보스 체력 × hpCapVsNormal을 넘지 않게.
    // 일반 판 보스 = 그 웨이브 자리(보스/큰 보스)의 숲 보스 체력 × 보스 배수 × 서서히 붙는 스테이지 배수(rampWaves)
    if (DB.hpCapVsNormal > 0)
    {
        const nfb = eq % W.boss.bigEvery === 0 ? W.boss.bigBoss : W.boss.boss;
        const ramp = st.rampWaves > 0 ? 1 + (sm - 1) * Math.min(1, eq / st.rampWaves) : sm;
        const normal = EN[nfb].hp * (1 + W.bossHpPerWave * (eq - 1)) * ramp;

        hp = Math.min(hp, normal * DB.hpCapVsNormal);
    }

    q.push({ t: o.boss, m: hp / EN[o.boss].hp, mm: m });

    return q;
}
