// [옷장] 창 (기획서 10.22): 둥지 크레에게 옷을 입히고 벗기고, 둥지 상점에서 산다. 옷은 능력치가 없는 순수 꾸미기.
// 왼쪽 = 지금 옷차림 미리보기(그 크레의 성장 단계 그대로) + 부위별 입은 옷 + [모두 벗기]
// 오른쪽 = 탭(전체·머리·얼굴·목·등) + 옷 카드(그림·이름·얻는 방법·[입기]/[벗기]/[사기]/잠김). 좁으면 끌어서 본다.
// 옷 목록·가격은 src/data/outfits.json, 저장·규칙은 dress/dressLogic.js, 그림은 tools/hero-art/outfitPaint.mjs.
import { initSound, sfx } from '../audio/sfx';
import { SV } from '../save';
import { C, confirmBox, isSmall, sceneH, tapSize, scrollView } from './uiKit';
import { creCanvas } from '../art/creArt';
import { nestCreView } from '../mating/creLogic';
import {
    OUTFITS, ITEMS, SLOTS, itemById, owns, ownedCount, wearOf, isWearing, putOn, takeOff, takeOffAll, buy, howText,
    TEST_DRESS, testBondUp, bondLv
} from '../dress/dressLogic';

const state = { tab: 'all', off: 0 };
const PREV_KEY = 'dress-prev';

// 캔버스를 텍스처로 (같은 키가 있으면 바꿔 끼움)
function canvasTex (scene, key, cv)
{
    if (scene.textures.exists(key)) scene.textures.remove(key);
    scene.textures.addCanvas(key, cv);

    return key;
}

// 옷 카드 그림: 이 크레(성체 크기로, 옷이 잘 보이게)가 그 옷 하나만 입은 모습. 크레·옷마다 한 번만 만든다
function iconTex (scene, cre, it)
{
    const key = `dicon-${cre.id}-${it.id}`;

    if (!scene.textures.exists(key)) scene.textures.addCanvas(key, creCanvas(cre, 3, 1, { [it.slot]: it.id }));

    return key;
}

// 상자 안에 정수 배로 꼭 맞게
function fit (scene, parent, key, cx, cy, w, h, maxSc = 8)
{
    const im = scene.add.image(cx, cy, key);
    const sc = Math.max(1, Math.min(maxSc, Math.floor(Math.min(w / im.width, h / im.height))));

    im.setScale(sc);
    parent.add(im);

    return im;
}

export function openDress (scene, opts = {})
{
    if (scene.modal) { scene.modal.destroy(); scene.modal = null; }

    const cre = nestCreView();
    const small = isSmall(scene);
    const W = scene.L.W;
    const MW = small ? Math.min(W - 16, 1640) : Math.min(W - 40, 1220);
    const MH = small ? sceneH(scene) - 12 : Math.min(sceneH(scene) - 40, 660);
    const m = scene.openModal(MW, MH);
    const c = m.c;
    const xb = tapSize(scene, 56);
    const reopen = () => openDress(scene, opts);
    const changed = () => { if (scene.refreshBack) scene.refreshBack(); };

    // 머리 줄: 제목 · 둥지 골드 · [닫기] (확인용 버튼)
    const title = scene.text(c, m.x + 28, m.y + 22, `옷장 · ${cre.name}`, small ? 24 : 28, C.amb, { big: true });
    const closeB = scene.button(m.x + MW - 28 - 140, m.y + 16, 140, xb, '닫기', () => { initSound(scene); scene.closeModal(); if (opts.onClose) opts.onClose(); }, { parent: c, size: 18 });
    const gold = scene.text(c, closeB.c.x - 20, m.y + 16 + xb / 2, `둥지 골드 ${SV.nestGold.toLocaleString()}  ·  옷 ${ownedCount()}/${ITEMS.length}`, 17, C.amb, { shadow: 0 }).setOrigin(1, 0.5);

    if (TEST_DRESS.on && import.meta.env.DEV)
    {
        const tw = small ? 250 : 220;

        scene.button(gold.x - gold.width - 16 - tw, m.y + 16, tw, xb, `교감 올리기(확인용) ${bondLv(cre.id)}단계`, () =>
        {
            const r = testBondUp(cre.id);

            if (scene.toast) scene.toast(`교감 ${r.lv}단계${r.items.length ? ` · ${r.items.map((i) => i.name).join(', ')}` : ''}`);
            changed();
            reopen();
        }, { parent: c, size: 13, bg: 0x6a2e5a, color: '#ffffff' });
    }
    if (title.x + title.width > gold.x - gold.width - 12) title.setWordWrapWidth(Math.max(200, gold.x - gold.width - 24 - title.x), true);

    const top = m.y + Math.max(title.y + title.height - m.y, 16 + xb) + 14;
    const bottom = m.y + MH - 22;

    // ---------- 왼쪽: 미리보기 ----------
    const PW = small ? Math.min(360, Math.floor(MW * 0.26)) : 320;
    const lx = m.x + 28;
    const g = scene.add.graphics();

    c.add(g);
    const bh = tapSize(scene, 52);
    const ph = Math.min(220, Math.max(120, (bottom - top) - bh - 12 - SLOTS.length * (small ? 30 : 26) - 20));

    g.fillStyle(C.edge).fillRect(lx, top, PW, ph);
    g.fillStyle(0x2f3a22).fillRect(lx + 3, top + 3, PW - 6, ph - 6);
    g.fillStyle(0x5a4632).fillRect(lx + 3, top + ph - 26, PW - 6, 23); // 바닥
    const pk = canvasTex(scene, PREV_KEY, creCanvas(cre, cre.stage));
    const pim = fit(scene, c, pk, lx + PW / 2, top + ph / 2, PW - 24, ph - 30);

    pim.setOrigin(0.5, 1).setY(top + ph - 14);

    let y = top + ph + 10;
    const w = wearOf(cre.id);

    for (const s of SLOTS)
    {
        const it = itemById(w[s.id]);
        const t = scene.text(c, lx, y, `${s.name}  ${it && owns(it.id) ? it.name : '-'}`, 15, it ? C.cream : C.mut, { shadow: 0, wrap: PW });

        y = t.y + t.height + 4;
    }
    const offB = scene.button(lx, Math.max(y + 6, bottom - bh), PW, bh, '모두 벗기', () =>
    {
        initSound(scene);
        takeOffAll(cre.id);
        sfx.place();
        changed();
        reopen();
    }, { parent: c, size: 17 });

    if (!Object.keys(w).length) offB.setEnabled(false, '입은 옷이 없어요');

    // ---------- 오른쪽: 탭 + 카드 ----------
    const rx = lx + PW + 24;
    const RW = m.x + MW - 28 - rx;
    const tabs = [ { id: 'all', name: '전체' }, ...SLOTS ];
    const tg = 8;
    const tabW = Math.floor((RW - tg * (tabs.length - 1)) / tabs.length);
    const tabH = tapSize(scene, 46);

    tabs.forEach((t, i) =>
    {
        const on = state.tab === t.id;
        const n = ITEMS.filter((it) => t.id === 'all' || it.slot === t.id).length;

        scene.button(rx + i * (tabW + tg), top, tabW, tabH, `${t.name} ${n}`, () => { initSound(scene); state.tab = t.id; state.off = 0; reopen(); },
            on ? { parent: c, size: 16, color: '#2a1700', bg: 0xffc04a } : { parent: c, size: 16 });
    });

    const gy = top + tabH + 12;
    const sv = scrollView(scene, c, rx, gy, RW, bottom - gy);
    const R = sv.c;
    const list = ITEMS.filter((it) => state.tab === 'all' || it.slot === state.tab);
    const GAP = 12;
    const cols = Math.max(2, Math.floor((RW - 14 + GAP) / ((small ? 230 : 196) + GAP)));
    const CW = Math.floor((RW - 14 - GAP * (cols - 1)) / cols);
    const cbh = tapSize(scene, 48);
    const IH = small ? 110 : 96;
    let rowY = gy;
    let rowH = 0;

    list.forEach((it, i) =>
    {
        const col = i % cols;

        if (col === 0 && i) { rowY += rowH + GAP; rowH = 0; }
        const x = rx + col * (CW + GAP);
        const cy = rowY;
        const own = owns(it.id);
        const wearing = own && isWearing(cre.id, it.id);
        const cg = scene.add.graphics();

        R.add(cg);
        // 그림
        const iconBox = { x: x + 10, y: cy + 10, w: CW - 20, h: IH };

        fit(scene, R, iconTex(scene, cre, it), iconBox.x + iconBox.w / 2, iconBox.y + iconBox.h / 2, iconBox.w - 8, iconBox.h - 8, 4);
        if (!own) { const lk = scene.add.image(iconBox.x + iconBox.w - 14, iconBox.y + 14, 'lock').setScale(2); R.add(lk); }

        // 이름 · 부위 · 얻는 방법
        const nt = scene.text(R, x + CW / 2, iconBox.y + IH + 8, it.name, 17, C.ink, { shadow: 0, align: 'center', wrap: CW - 16 }).setOrigin(0.5, 0);
        const slotName = SLOTS.find((s) => s.id === it.slot).name;
        const st = scene.text(R, x + CW / 2, nt.y + nt.height + 2, own ? (wearing ? `${slotName} · 입는 중` : `${slotName} · 가진 옷`) : `${slotName} · ${howText(it)}`, 13,
            wearing ? '#9be36b' : own ? C.cream : it.how === 'shop' ? C.amb : '#9fd0ff', { shadow: 0, align: 'center', wrap: CW - 16 }).setOrigin(0.5, 0);
        const by = st.y + st.height + 8;
        const bw = CW - 20;
        const bx = x + 10;

        if (wearing)
        {
            scene.button(bx, by, bw, cbh, '벗기', () => { initSound(scene); takeOff(cre.id, it.slot); sfx.place(); state.off = sv.offset(); changed(); reopen(); }, { parent: R, size: 17, up: true });
        }
        else if (own)
        {
            scene.button(bx, by, bw, cbh, '입기', () => { initSound(scene); putOn(cre.id, it.id); sfx.dress(); state.off = sv.offset(); changed(); reopen(); },
                { parent: R, size: 17, color: '#1d2a10', bg: 0x9be36b, up: true });
        }
        else if (it.how === 'shop')
        {
            const doBuy = () =>
            {
                const r = buy(it.id);

                if (!r.ok) { sfx.no(); if (scene.toast && r.why === 'gold') scene.toast('둥지 골드가 모자라요'); return; }
                putOn(cre.id, it.id); // 사면 바로 입혀 줌
                sfx.buy();
                scene.time.delayedCall(250, () => sfx.dress());
                state.off = sv.offset();
                changed();
                reopen();
                if (scene.jackpot) scene.jackpot(it.name, { x: x + CW / 2, y: cy + IH / 2 });
            };
            const b = scene.button(bx, by, bw, cbh, `사기 · ${it.cost.toLocaleString()}`, () =>
            {
                initSound(scene);
                if (it.cost >= OUTFITS.confirmFrom)
                {
                    confirmBox(scene, c, {
                        title: `${it.name} 사기`,
                        text: `둥지 ${it.cost.toLocaleString()}골드로 살까요? 산 옷은 모든 크레가 같이 입을 수 있어요.\n(둥지 골드 ${SV.nestGold.toLocaleString()} → 산 뒤 ${(SV.nestGold - it.cost).toLocaleString()})`,
                        yes: '사기',
                        onYes: doBuy
                    });

                    return;
                }
                doBuy();
            }, { parent: R, size: 16, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ], up: true });

            b.setEnabled(SV.nestGold >= it.cost, `둥지 골드가 ${(it.cost - SV.nestGold).toLocaleString()} 모자라요`);
        }
        else
        {
            const b = scene.button(bx, by, bw, cbh, '아직 잠김', () => {}, { parent: R, size: 15, color: '#8a7a66', bg: 0x241b14, up: true });

            b.setEnabled(false, `얻는 방법: ${howText(it)}`);
        }

        const ch = by + cbh + 10 - cy;

        rowH = Math.max(rowH, ch);
        cg.fillStyle(C.edge).fillRect(x, cy, CW, ch);
        cg.fillStyle(wearing ? 0x9be36b : own ? 0xc89a4a : 0x5c4632).fillRect(x + 3, cy + 3, CW - 6, ch - 6);
        cg.fillStyle(0x2b2119).fillRect(x + 6, cy + 6, CW - 12, ch - 12);
        cg.fillStyle(0x221a13).fillRect(iconBox.x, iconBox.y, iconBox.w, iconBox.h);
    });

    // 한 줄 카드들의 높이가 다르면 마지막 카드 기준이라, 줄 높이를 다시 맞추지는 않는다(배경만 각자)
    sv.done(rowY + rowH + 16);
    if (state.off) sv.scrollTo(state.off);
}
