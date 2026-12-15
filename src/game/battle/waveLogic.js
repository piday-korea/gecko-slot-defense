// 웨이브 곤충 줄 만들기 (battle.js buildWave가 쓴다).
// JSON을 인자로 받아서, 화면 없이도(예: 난이도 비교 계산) 그대로 돌려 볼 수 있게 따로 뺐다.
// 숫자는 모두 waves.json·enemies.json에 있다.

// 벌레 한 번 뽑힐 때의 실제 체력 합: 떼(swarm)는 마릿수만큼, 되살아남(revive)은 기대값만큼 더한다
export function effHp (T)
{
    const n = T.swarm || 1;
    const r = T.revive ? 1 + T.revive.chance * T.revive.hp : 1;

    return T.hp * n * r;
}

// 보통 숲 웨이브의 잡몹 하나 (0~1 숫자 r로 mix를 위에서부터 맞춤)
function forestPick (w, W, r)
{
    const mix = W.mix.find((x) => w >= x.fromWave && r < x.below);

    return mix ? mix.bug : W.defaultBug;
}

// 새 벌레 시험(?test=bugs): newShare 확률로 새 벌레, 아니면 보통 숲 벌레
function testPick (w, W, rnd)
{
    const T = W.testBugs;
    const pool = T.mix.filter((x) => w >= x.fromWave);

    if (pool.length && rnd() < T.newShare)
    {
        let r = rnd() * pool.reduce((a, x) => a + x.weight, 0);

        for (const x of pool)
        {
            r -= x.weight;
            if (r < 0) return x.bug;
        }

        return pool[pool.length - 1].bug;
    }

    return forestPick(w, W, rnd());
}

// 웨이브 w의 곤충 줄: [ { t 벌레 키, m 체력 배수, mm 그 웨이브 잡몹 체력 배수(보스가 부르는 벌레에 씀) } ]
// o.em = 무한 모드 추가 배수(없으면 1), o.test = 새 벌레 시험, o.rnd = 0~1 난수 함수(없으면 Math.random)
export function buildQueue (w, W, EN, o = {})
{
    const rnd = o.rnd || Math.random;
    const em = o.em || 1;
    const m = (1 + W.hpPerWave * (w - 1)) * em;
    const bm = (1 + W.bossHpPerWave * (w - 1)) * em; // 보스 체력 배수 (잡몹과 따로)
    const boss = w % W.boss.every === 0;
    const n = Math.ceil(W.baseCount + w * W.perWave);
    const count = boss ? Math.floor(n * W.bossWaveFactor) : n;
    let q = [];

    for (let i = 0; i < count; i++) q.push(forestPick(w, W, rnd()));

    // 새 벌레 시험: 보통 줄의 총 체력을 예산으로 다시 뽑기
    if (o.test)
    {
        const budget = q.reduce((a, t) => a + effHp(EN[t]), 0);
        let sum = 0;

        q = [];
        while (sum < budget)
        {
            const t = testPick(w, W, rnd);

            q.push(t);
            sum += effHp(EN[t]);
        }

        // 마지막 하나가 예산을 반 넘게 넘치면 빼서 평균이 보통 웨이브와 같게
        const last = effHp(EN[q[q.length - 1]]);

        if (q.length > 1 && sum - budget > last / 2) q.pop();
    }

    const gb = W.goldBug;

    if (w >= gb.fromWave && rnd() < gb.chance) q.splice(Math.floor(q.length / 2), 0, gb.bug);
    const q2 = q.map((t) => ({ t, m, mm: m }));

    if (boss)
    {
        const big = w % W.boss.bigEvery === 0;
        const fb = big ? W.boss.bigBoss : W.boss.boss;

        if (o.test)
        {
            // 10웨이브마다 차례로 바꿈 (5·10웨이브 = 첫째, 15·20웨이브 = 둘째 …), 체력은 원래 숲 보스와 같게
            const list = big ? W.testBugs.bigBoss : W.testBugs.boss;
            const nb = list[Math.floor((w - 1) / W.boss.bigEvery) % list.length];

            q2.push({ t: nb, m: bm * EN[fb].hp / EN[nb].hp, mm: m });
        }
        else q2.push({ t: fb, m: bm, mm: m });
    }

    return q2;
}
