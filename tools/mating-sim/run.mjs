// 메이팅 분포 확인: `npm run sim:mating` — 조합마다 1,000번 알을 낳아 나온 겉모습을 센다(무늬 앞말 제외).
// 유전 규칙 코드(src/game/mating/genetics.js)를 그대로 불러 쓴다. 결과는 표(마크다운)로 출력.
import { resolve } from 'node:path';
import { createServer } from 'vite';

const ROOT = resolve(import.meta.dirname, '../..');
const N = 1000;
const server = await createServer({ root: ROOT, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
const G = await server.ssrLoadModule('/src/game/mating/genetics.js');
const P = (g) => ({ g, pat: {} });
const F = (m) => P(G.founderGenome(m));

const CASES = [
    [ '릴리화이트 × 노멀', F('lilly'), F('normal') ],
    [ '아잔틱 × 노멀', F('axanthic'), F('normal') ],
    [ '헷 아잔틱 × 아잔틱', P({ ax: 1 }), F('axanthic') ],
    [ '릴리화이트 × 아잔틱', F('lilly'), F('axanthic') ],
    [ '헷 아잔틱 × 헷 아잔틱', P({ ax: 1 }), P({ ax: 1 }) ],
    [ '릴리화이트 × 릴리화이트', F('lilly'), F('lilly') ],
    [ '카푸치노 × 노멀', F('cappuccino'), F('normal') ],
    [ '카푸치노 × 카푸치노', F('cappuccino'), F('cappuccino') ],
    [ '슈퍼 카푸치노 × 노멀', P({ cap: 2 }), F('normal') ],
    [ '세이블 × 세이블', F('sable'), F('sable') ],
    [ '릴리화이트 × 카푸치노', F('lilly'), F('cappuccino') ],
    [ '파이드 × 파이드', F('pied'), F('pied') ],
    [ '슈퍼달마시안 × 노멀', F('superdal'), F('normal') ]
];

let seed = 12345;
const rng = G.rngFrom(seed);

for (const [ title, a, b ] of CASES)
{
    const count = new Map();

    for (let i = 0; i < N; i++)
    {
        const c = G.breed(a, b, rng);
        const k = c.lethal ? '부화하지 못함(치사)' : G.geneName(c.g);

        count.set(k, (count.get(k) || 0) + 1);
    }

    const odds = new Map(G.offspringOdds(a, b).map((o) => [ o.lethal ? '부화하지 못함(치사)' : o.label, o.p ]));

    console.log(`\n**${title}** (${N}번)\n\n| 결과 | 나온 수 | 비율 | 이론값 |\n|---|---:|---:|---:|`);
    for (const [ k, n ] of [ ...count ].sort((x, y) => y[1] - x[1])) console.log(`| ${k} | ${n} | ${(n / N * 100).toFixed(1)}% | ${((odds.get(k) || 0) * 100).toFixed(0)}% |`);
}

await server.close();
