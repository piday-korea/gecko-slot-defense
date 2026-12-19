// 테스트용 저장 코드 만들기: `npm run make-test-save`
// (마스터 코드 tools/master-save와 별개. 다른 테스터에게 줘도 되는 중반 진행도, 내용은 state.mjs)
//
// 하는 일 (master-save와 같은 방식)
//   1) 게임의 "새 저장 기본값"(src/game/save.js의 SV)을 가져온다
//   2) state.mjs대로 중반 진행도 + 메이팅·숲을 넣는다
//   3) 게임의 진짜 저장 코드 함수(src/game/saveTransfer.js exportCode)로 코드를 만든다
//   4) 게임의 진짜 읽기 함수(decode)로 다시 읽어서 맞는지 확인한다
//   5) 화면에 출력 + tools/test-save/output/test-save-code.txt 에 저장 (.gitignore라 저장소에 안 올라감)
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import { MID, apply } from './state.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT_DIR = resolve(import.meta.dirname, 'output');
const OUT_FILE = resolve(OUT_DIR, 'test-save-code.txt');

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

const DATA_DIR = resolve(ROOT, 'src/data');
const data = Object.fromEntries(readdirSync(DATA_DIR).filter((f) => f.endsWith('.json'))
    .map((f) => [ f.replace(/\.json$/, ''), JSON.parse(readFileSync(resolve(DATA_DIR, f), 'utf8')) ]));

const server = await createServer({ root: ROOT, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });

try
{
    const save = await server.ssrLoadModule('/src/game/save.js');
    const gen = await server.ssrLoadModule('/src/game/mating/genetics.js');
    const sv = structuredClone(save.SV);
    const now = Date.now();

    apply(sv, { data, gen, now });

    // 넣은 내용이 규칙에 맞는지 몇 가지 확인
    const top = Object.values(sv.dex).filter((d) => d.lv >= data.mating.unlock.level).length;

    if (top < data.mating.unlock.count) throw new Error(`Lv${data.mating.unlock.level} 크레가 ${top}마리뿐이에요`);
    if (!sv.cres.length) throw new Error('부화 개체가 없어요 (숲이 열리지 않음)');
    if (sv.eggs.length !== 1) throw new Error('알이 1개가 아니에요');

    store.clear();
    store.set(save.KEY, JSON.stringify(sv));

    const transfer = await server.ssrLoadModule('/src/game/saveTransfer.js');
    const code = transfer.exportCode();
    const check = code && transfer.decode(code);

    if (!check || !check.ok || check.data[save.KEY] !== JSON.stringify(sv)) throw new Error('만든 코드를 게임이 읽지 못해요');

    mkdirSync(OUT_DIR, { recursive: true });
    writeFileSync(OUT_FILE, `${code}\n`);

    const names = Object.fromEntries(data.morphs.morphs.map((m) => [ m.id, m.name ]));
    const st = data.stages.stages.map((s) => `${s.name} ${sv.cleared[s.id] ? '클리어' : `최고 ${sv.bestBy[s.id] || 0}웨이브`}`).join(' · ');

    console.log('\n=== 테스트용 저장 코드 (테스터에게 줘도 됨) ===\n');
    console.log(`  ✔ 도감 크레: ${Object.entries(MID.dex).map(([ m, l ]) => `${names[m]} Lv${l}`).join(' · ')} (둥지 크레 = ${names[sv.morph]})`);
    console.log(`  ✔ 메이팅 열림 (Lv${data.mating.unlock.level} 성체 ${top}마리)`);
    console.log(`  ✔ 첫 해칭 끝남 → 뉴칼레도니아 숲 열림, 부화 개체 ${sv.cres.length}마리 (노멀 × 릴리화이트 아기, 성장 단계 섞음)`);
    console.log(`  ✔ 인큐베이터 알 1개: 불러오면 바로 [부화!] (코드를 만든 시각에 12시간이 지난 알)`);
    console.log(`  ✔ 스테이지: ${st}, 무한 모드 숲 최고 ${MID.endless.forest}웨이브`);
    console.log(`  ✔ 슬롯 강화 딜러 Lv${MID.slotLv.dealer} · 스킬 Lv${MID.slotLv.skill}, 출발 준비·먹이주기 열림`);
    console.log(`  ✔ 둥지 골드 ${MID.nestGold.toLocaleString()} · 둥지 슈퍼푸드 ${MID.nestSf}, 꾸미기 ${MID.deco.length}개, 옷 ${MID.outfits.length}벌`);
    console.log(`\n코드 길이 ${code.length.toLocaleString()}자 · 게임의 읽기 함수로 확인 완료`);
    console.log('파일: tools/test-save/output/test-save-code.txt\n');
    console.log(code);
    console.log('');
}
finally
{
    await server.close();
}
