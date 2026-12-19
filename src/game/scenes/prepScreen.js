// 출발 준비 창 (기획서 10.2-1): 판을 시작하기 전에 둥지 골드로 이번 판에만 쓰이는 준비물을 산다.
// 둥지(스테이지 고른 뒤)와 게임(정산의 [다시 하기]) 두 곳에서 같은 창을 띄운다.
// 두 씬 모두 text·button·openModal·closeModal 도구를 가지고 있어서 그대로 쓴다.
// opts.onStart(prep) = 출발할 때 (prep = { 항목id: 더하는 양 }, 준비 없이면 null), opts.onBack() = [뒤로]
import { initSound } from '../audio/sfx';
import { SV } from '../save';
import { C, fs, tapSize, isSmall } from './uiKit';
import NEST from '../../data/nest.json';
import { buffChipRow } from './feedScreen';
import { feedOpen } from '../feed/feedLogic';
import { forestOpen, activeDescs } from '../forest/forestLogic';

// 출발 준비로 담은 것(prep = { 항목id: 더하는 양 })의 둥지 골드 합계
export function prepCost (prep)
{
    return prep ? NEST.prep.items.reduce((a, it) => a + (prep[it.id] ? it.cost : 0), 0) : 0;
}

// 이번 판에만 쓰이는 준비물을 둥지 골드로 산다. 항목마다 판당 1번. pick = { 항목id: true } 담은 것
export function openPrep (scene, st, pick, opts)
{
    const items = NEST.prep.items;
    // 작은 화면(폰)은 글씨가 커서 창을 넓게, 버튼은 손가락 크기(tapSize)로
    const small = isSmall(scene);
    const bh = tapSize(scene, 64); // 아래 버튼 높이
    const RH = Math.max(76, tapSize(scene, 60) + 16); // 항목 한 줄 높이 (안의 [담기] 버튼 + 위아래 8)
    const MW = small ? 1040 : 760;
    const chipH = Math.max(40, fs(scene, 14) + 14);
    const BUFF_H = feedOpen() ? chipH + 24 : 0; // 먹이 버프 줄 (먹이주기가 열렸을 때만)
    const top = small ? 30 + fs(scene, 26) + fs(scene, 14) + 22 : 96; // 제목·설명 아래
    // 숲 버프 요약 (뉴칼레도니아가 열렸을 때만, 기획서 10.21). 줄바꿈된 높이를 먼저 잰다
    const fDescs = activeDescs(true);
    const fLine = forestOpen() ? `숲 버프  ${fDescs.length ? fDescs.join(' · ') : '없음 · 메이팅으로 부화한 크레가 숲에 살면 받아요'}` : null;
    let FOREST_H = 0;

    if (fLine)
    {
        const tmp = scene.add.container(0, 0);

        FOREST_H = scene.text(tmp, 0, 0, fLine, 14, '#9be36b', { shadow: 0, wrap: MW - 64 }).height + 12;
        tmp.destroy();
    }

    const MH = top + 4 + BUFF_H + FOREST_H + items.length * (RH + 10) + 24 + bh + 24;
    const BW = small ? [ 440, 280, 180 ] : [ 300, 220, 150 ]; // 아래 버튼 폭: 준비하고 출발 · 준비 없이 출발 · 뒤로

    if (scene.modal) { scene.modal.destroy(); scene.modal = null; } // 창만 갈아 끼움 (뒤 화면은 다시 그리지 않음)

    const m = scene.openModal(MW, MH);
    const c = m.c;
    const total = items.reduce((a, it) => a + (pick[it.id] ? it.cost : 0), 0);
    const left = SV.nestGold - total;

    scene.text(c, m.x + 32, m.y + 24, `출발 준비 · ${st.name}`, 26, C.amb, { big: true });
    scene.text(c, m.x + 32, m.y + (small ? 30 + fs(scene, 26) : 66), '이번 판에만 쓰여요. 항목마다 한 번씩 살 수 있어요.', 14, C.mut, { shadow: 0 });
    scene.text(c, m.x + MW - 32, m.y + 30, `둥지 골드 ${SV.nestGold.toLocaleString()}`, 18, C.amb, { shadow: 0 }).setOrigin(1, 0);

    // 이번 판에 쓰일 먹이 버프 (둥지에서 먹이주기로 받은 것)
    if (BUFF_H)
    {
        const lt = scene.text(c, m.x + 32, m.y + top + chipH / 2, '먹이 버프', 15, C.cream, { shadow: 0 }).setOrigin(0, 0.5);

        buffChipRow(scene, c, lt.x + lt.width + 14, m.y + top, { h: chipH, maxW: MW - 64 - lt.width - 14, empty: '없음 · 둥지의 [먹이주기]에서 받을 수 있어요' });
    }

    if (fLine) scene.text(c, m.x + 32, m.y + top + BUFF_H, fLine, 14, '#9be36b', { shadow: 0, wrap: MW - 64 });

    items.forEach((it, i) =>
    {
        const y = m.y + top + 4 + BUFF_H + FOREST_H + i * (RH + 10);
        const on = !!pick[it.id];
        const g = scene.add.graphics();

        c.add(g);
        g.fillStyle(C.edge).fillRect(m.x + 32, y, MW - 64, RH);
        g.fillStyle(on ? 0x4a3a1c : 0x3b2c20).fillRect(m.x + 35, y + 3, MW - 70, RH - 6);
        if (on) g.lineStyle(3, 0xffc04a).strokeRect(m.x + 36, y + 4, MW - 72, RH - 8);

        scene.text(c, m.x + 56, y + RH / 2, `${it.name} +${it.add}`, 20, C.ink, { shadow: 0 }).setOrigin(0, 0.5);
        scene.text(c, m.x + MW - (small ? 300 : 260), y + RH / 2, `${it.cost.toLocaleString()} 골드`, 17, C.amb, { shadow: 0 }).setOrigin(1, 0.5);

        const b = scene.button(m.x + MW - 32 - (small ? 240 : 200), y + 8, small ? 228 : 188, RH - 16, on ? '담음 (빼기)' : '담기', () =>
        {
            initSound(scene);
            openPrep(scene, st, { ...pick, [it.id]: !on }, opts);
        }, { parent: c, size: 17, color: on ? '#3a1d00' : C.ink, bg: on ? 0xffc04a : 0x2f4a3a });

        // 남은 골드로 못 사면 담을 수 없음 (이미 담은 것은 뺄 수 있음)
        b.setEnabled(on || left >= it.cost, `둥지 골드가 ${(it.cost - left).toLocaleString()} 모자라요`);
    });

    const by = m.y + MH - 24 - bh;
    const go = scene.button(m.x + 32, by, BW[0], bh, total ? `준비하고 출발 · ${total.toLocaleString()} 골드` : '준비하고 출발', () =>
    {
        const prep = {};

        for (const it of items) if (pick[it.id]) prep[it.id] = it.add;

        // 둥지 골드는 여기서 빼지 않고, 첫 웨이브가 실제로 시작될 때 뺀다(battle.js commitRun).
        // 그 전에 새로고침하거나 창을 닫으면 둥지 골드가 그대로 남는다
        scene.scene.start('Game', { stage: st.id, prep });
    }, { parent: c, size: 17, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ] });

    go.setEnabled(total > 0 && total <= SV.nestGold, total > 0 ? `둥지 골드가 ${(total - SV.nestGold).toLocaleString()} 모자라요` : '먼저 준비물을 담아 주세요');
    scene.button(m.x + 44 + BW[0], by, BW[1], bh, '준비 없이 출발', () => opts.onStart(null), { parent: c, size: 17 });
    scene.button(m.x + MW - 32 - BW[2], by, BW[2], bh, '뒤로', () => opts.onBack(), { parent: c, size: 17 });
}
