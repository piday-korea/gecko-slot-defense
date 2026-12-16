// 둥지 꾸미기(기획서 10.2-1): [꾸미기] 창.
// 장식은 둥지 화면 겉모습만 바꾼다(능력치 없음). 한 번 사면 영구, 켜고 끌 수 있다. 가격은 daily.json deco.
// 둥지 화면에 장식을 그리는 것은 nestRoom.js(사육장). 창 안의 미리보기는 작은 사육장 그림(deco-prev-장식id, art/uiArt.js)을 3배로.
import { initSound, sfx } from '../audio/sfx';
import { SV } from '../save';
import { C, confirmBox } from './uiKit';
import WAVES from '../../data/waves.json';
import { stageById } from '../battle/stageLogic';
import { DAILY, DECO, decoOpen, decoOwned, decoOn, buyDeco, toggleDeco } from '../daily/dailyLogic';

// ---------- [꾸미기] 창 ----------
const MW = 1180;
const MH = 600;

export function openDeco (scene, opts = {})
{
    if (scene.modal) { scene.modal.destroy(); scene.modal = null; }

    const m = scene.openModal(MW, MH);
    const c = m.c;

    scene.text(c, m.x + 32, m.y + 24, '둥지 꾸미기', 28, C.amb, { big: true });
    scene.text(c, m.x + 32, m.y + 68, '둥지 화면 겉모습만 바뀌어요(능력치는 그대로). 한 번 사면 계속 남고, 켜고 끌 수 있어요.', 14, C.mut, { shadow: 0 });
    scene.text(c, m.x + MW - 32 - 170, m.y + 34, `둥지 골드 ${SV.nestGold.toLocaleString()}`, 20, C.amb, { shadow: 0 }).setOrigin(1, 0);
    scene.button(m.x + MW - 32 - 150, m.y + 18, 150, 64, '닫기', () =>
    {
        initSound(scene);
        scene.closeModal();
        if (opts.onClose) opts.onClose();
    }, { parent: c, size: 18 });

    const n = DECO.length;
    const GAP = 16;
    const CW = Math.floor((MW - 64 - GAP * (n - 1)) / n);
    const CH = MH - 112 - 28;
    const open = decoOpen();

    DECO.forEach((it, i) =>
    {
        const x = m.x + 32 + i * (CW + GAP);
        const y = m.y + 112;
        const own = decoOwned(it.id);
        const on = decoOn(it.id);
        const g = scene.add.graphics();

        c.add(g);
        g.fillStyle(C.edge).fillRect(x, y, CW, CH);
        g.fillStyle(on ? 0xffc04a : 0x5c4632).fillRect(x + 3, y + 3, CW - 6, CH - 6);
        g.fillStyle(0x2b2119).fillRect(x + 6, y + 6, CW - 12, CH - 12);

        // 미리보기 (작은 둥지 판)
        const px = x + 14;
        const py = y + 14;
        const pw = CW - 28;
        const ph = 150;

        g.fillStyle(C.edge).fillRect(px, py, pw, ph);
        g.fillStyle(0x2b2119).fillRect(px + 2, py + 2, pw - 4, ph - 4);
        c.add(scene.add.image(px + pw / 2, py + ph / 2, 'deco-prev-' + it.id).setScale(3));

        scene.text(c, x + CW / 2, py + ph + 14, it.name, 19, C.ink, { big: true, align: 'center', wrap: CW - 20 }).setOrigin(0.5, 0);
        scene.text(c, x + CW / 2, py + ph + 48, it.desc, 13, C.cream, { shadow: 0, align: 'center', wrap: CW - 24 }).setOrigin(0.5, 0);
        scene.text(c, x + CW / 2, py + ph + 100, own ? (on ? '켜져 있어요' : '꺼져 있어요') : `둥지 골드 ${it.cost.toLocaleString()}`, 15, own ? (on ? '#9be36b' : C.mut) : C.amb, { shadow: 0 }).setOrigin(0.5, 0);

        const bx = x + 14;
        const by = y + CH - 14 - 72;
        const bw = CW - 28;

        if (!open)
        {
            scene.button(bx, by, bw, 72, `${stageById(DAILY.deco.unlockClear).name} 클리어에 열림`, () => { sfx.no(); if (scene.toast) scene.toast(`${stageById(DAILY.deco.unlockClear).name} ${WAVES.totalWaves}웨이브를 클리어하면 열려요`); }, { parent: c, size: 14, color: '#8a7a66', bg: 0x241b14 });
        }
        else if (own)
        {
            scene.button(bx, by, bw, 72, on ? '끄기' : '켜기', () =>
            {
                initSound(scene);
                toggleDeco(it.id);
                sfx.place();
                openDeco(scene, opts);
            }, on ? { parent: c, size: 20 } : { parent: c, size: 20, color: '#2a1700', bg: 0x9be36b });
        }
        else
        {
            const can = SV.nestGold >= it.cost;
            const doBuy = () =>
            {
                const r = buyDeco(it.id);

                if (!r.ok) { sfx.no(); if (scene.toast && r.why === 'gold') scene.toast('둥지 골드가 모자라요'); return; }

                sfx.merge();
                if (scene.refreshBack) scene.refreshBack(); // 창 뒤 둥지 화면의 골드·장식도 바로 바꿈
                openDeco(scene, opts);
                if (scene.jackpot) scene.jackpot(it.name, { x: x + CW / 2, y: py + ph / 2 });
            };

            // 골드가 모자라면 흐린 버튼, 누르면 "둥지 골드가 N 모자라요" (슬롯 강화와 같은 방식)
            const b = scene.button(bx, by, bw, 72, `사기 · ${it.cost.toLocaleString()}`, () =>
            {
                initSound(scene);

                // 비싼 장식(daily.json deco.confirmFrom 이상)은 한 번 더 물어본다
                if (it.cost >= DAILY.deco.confirmFrom)
                {
                    confirmBox(scene, c, {
                        title: `${it.name} 사기`,
                        text: `둥지 ${it.cost.toLocaleString()}골드로 살까요?\n(둥지 골드 ${SV.nestGold.toLocaleString()} → 산 뒤 ${(SV.nestGold - it.cost).toLocaleString()})`,
                        yes: '사기',
                        onYes: doBuy
                    });

                    return;
                }

                doBuy();
            }, { parent: c, size: 20, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ] });

            b.setEnabled(can, `둥지 골드가 ${(it.cost - SV.nestGold).toLocaleString()} 모자라요`);
        }
    });
}
