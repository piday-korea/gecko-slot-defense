// 개발자용 "모든 것 해제" 저장 코드 만들기: `npm run make-master-save`
//
// 하는 일
//   1) 게임의 "새 저장 기본값"(src/game/save.js의 SV)을 그대로 가져온다
//   2) unlocks.mjs 목록대로 "해제된 값"으로 바꾼다 (새 기능이 생기면 unlocks.mjs만 고치면 됨)
//   3) 게임의 진짜 저장 코드 함수(src/game/saveTransfer.js exportCode)로 코드를 만든다 → 형식(#35)이 늘 게임과 같다
//   4) 게임의 진짜 읽기 함수(decode)로 다시 읽어서 맞는지 확인한다
//   5) 화면에 출력 + tools/master-save/output/master-save-code.txt 에 저장 (이 폴더는 .gitignore라 저장소에 안 올라감)
//
// 게임 코드(src/)는 이 폴더를 불러오지 않는다 → 빌드 결과(dist)에 들어가지 않는다.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import { UNLOCKS, SKIPPED } from './unlocks.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT_DIR = resolve(import.meta.dirname, 'output');
const OUT_FILE = resolve(OUT_DIR, 'master-save-code.txt');

// 게임 모듈은 브라우저 저장소(localStorage)를 읽으므로, 컴퓨터 메모리에 흉내 낸 저장소를 만들어 둔다
const store = new Map();

globalThis.localStorage = {
    get length () { return store.size; },
    key: (i) => [ ...store.keys() ][i] ?? null,
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
    clear: () => store.clear()
};

// src/data/*.json 전부 { 파일이름: 내용 }
const DATA_DIR = resolve(ROOT, 'src/data');
const data = Object.fromEntries(readdirSync(DATA_DIR).filter((f) => f.endsWith('.json'))
    .map((f) => [ f.replace(/\.json$/, ''), JSON.parse(readFileSync(resolve(DATA_DIR, f), 'utf8')) ]));

const server = await createServer({ root: ROOT, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });

try
{
    // 1) 빈 저장소에서 save.js를 불러오면 SV = 새 저장 기본값
    const save = await server.ssrLoadModule('/src/game/save.js');
    const gen = await server.ssrLoadModule('/src/game/mating/genetics.js');
    const sv = structuredClone(save.SV);

    // 2) 해제 목록 적용
    const ctx = { data, gen, now: Date.now() };

    for (const u of UNLOCKS) u.apply(sv, ctx);

    // 3) 흉내 저장소에 넣고 게임의 내보내기 함수로 코드 만들기
    store.clear();
    store.set(save.KEY, JSON.stringify(sv));

    const transfer = await server.ssrLoadModule('/src/game/saveTransfer.js');
    const code = transfer.exportCode();

    // 4) 게임의 읽기 함수로 확인
    const check = code && transfer.decode(code);

    if (!check || !check.ok || check.data[save.KEY] !== JSON.stringify(sv)) throw new Error('만든 코드를 게임이 읽지 못해요');

    // 5) 출력·저장
    mkdirSync(OUT_DIR, { recursive: true });
    writeFileSync(OUT_FILE, `${code}\n`);

    const habit = {};

    for (const c of sv.cres) { const m = gen.morphOf(c.g); habit[m] = (habit[m] || 0) + 1; }

    console.log('\n=== 모든 것 해제 저장 코드 (개발자용) ===\n');
    console.log('넣은 것:');
    for (const u of UNLOCKS) console.log(`  ✔ ${u.name}`);
    console.log(`     부화 개체 ${sv.cres.length}마리 (한도 ${data.mating.storageMax}): ${data.morphs.morphs.map((m) => `${m.name} ${habit[m.id] || 0}`).join(' · ')}`);
    console.log('\n건너뛴 것 (지금 게임에 저장 칸이 없음):');
    for (const s of SKIPPED) console.log(`  - ${s}`);
    console.log(`\n코드 길이 ${code.length.toLocaleString()}자 · 게임의 읽기 함수로 확인 완료`);
    console.log(`파일: tools/master-save/output/master-save-code.txt\n`);
    console.log(code);
    console.log('');
}
finally
{
    await server.close();
}
