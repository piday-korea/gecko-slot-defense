// 둥지 꾸미기(기획서 10.2-1): 장식 그림 그리기 + [꾸미기] 창.
// 장식은 둥지 화면 겉모습만 바꾼다(능력치 없음). 한 번 사면 영구, 켜고 끌 수 있다. 가격은 daily.json deco.
// 그림은 지금 방식대로 코드로 그린 도트(이끼 바닥·코르크 가지·늘어진 덩굴·깜빡이는 반딧불·황금 테두리).
// drawDeco는 둥지 크레 판 배경(Nest.js)과 창 안의 미리보기가 같이 쓴다.
import { initSound, sfx } from '../audio/sfx';
import { SV } from '../save';
import { C, confirmBox } from './uiKit';
import WAVES from '../../data/waves.json';
import { stageById } from '../battle/stageLogic';
import { DAILY, DECO, decoOpen, decoOwned, decoOn, buyDeco, toggleDeco } from '../daily/dailyLogic';

// 늘 같은 자리에 나오도록 하는 간단한 0~1 숫자 (i번째)
const rnd = (i) =>
{
    const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;

    return v - Math.floor(v);
};

// 장식 하나 그리기. g = 그래픽(크레 그림보다 먼저 그려지는 것), layer = 반딧불을 넣을 겹
// r = { x, y, w, h 판 안쪽, hw 크레가 있는 왼쪽 부분 폭 }. 반환: 깜빡이는 물체 목록(다시 그릴 때 트윈을 멈추려고)
export function drawDeco (scene, g, layer, id, r)
{
    const { x, y, w, h } = r;
    const hw = r.hw || w;
    const u = Math.max(2, Math.round(h / 90)); // 도트 한 칸 크기
    const anim = [];

    if (id === 'moss')
    {
        // 크레 발밑(왼쪽 부분) 바닥에 이끼: 진한 바탕 + 울퉁불퉁한 윗면 + 밝은 잎 점 (오른쪽 글자는 가리지 않게)
        const mh = Math.max(u * 4, Math.round(h * 0.06));
        const top = y + h - mh;
        const mw = Math.min(w, hw);

        g.fillStyle(0x2f5a23).fillRect(x, top, mw, mh);
        for (let i = 0, px = x; px < x + mw - u * 3; i++, px += u * 3)
        {
            const bump = Math.floor(rnd(i) * 3) * u;

            g.fillStyle(0x3f7a2c).fillRect(px, top - bump, u * 3, bump + u);
            if (rnd(i + 50) < 0.5) g.fillStyle(0x7fc24a).fillRect(px + u, top - bump, u, u);
            if (rnd(i + 90) < 0.25) g.fillStyle(0xb6e36a).fillRect(px, top + u * 2, u, u);
        }
    }
    else if (id === 'cork')
    {
        // 크레 뒤로 비스듬히 지나가는 굵은 코르크 가지 + 작은 곁가지
        const x0 = x + hw * 0.02;
        const y0 = y + h * 0.82;
        const x1 = x + hw * 1.02;
        const y1 = y + h * 0.3;
        const n = Math.ceil((x1 - x0) / (u * 2));
        const th = u * 7;

        for (let i = 0; i <= n; i++)
        {
            const px = x0 + (x1 - x0) * (i / n);
            const py = y0 + (y1 - y0) * (i / n);

            g.fillStyle(0x3b2414).fillRect(px - u, py - th / 2 - u, u * 3, th + u * 2);
            g.fillStyle(0x8a5a32).fillRect(px, py - th / 2, u * 2, th);
            g.fillStyle(0xb07a46).fillRect(px, py - th / 2, u * 2, u);
            if (rnd(i) < 0.3) g.fillStyle(0x5e3a1e).fillRect(px, py - th / 2 + u * (2 + Math.floor(rnd(i + 7) * 4)), u * 2, u);
        }

        // 곁가지
        const bx = x0 + (x1 - x0) * 0.6;
        const by = y0 + (y1 - y0) * 0.6;

        for (let i = 0; i < 8; i++)
        {
            g.fillStyle(0x3b2414).fillRect(bx + i * u * 2 - u, by - th / 2 - i * u * 2 - u, u * 3, u * 4);
            g.fillStyle(0x8a5a32).fillRect(bx + i * u * 2, by - th / 2 - i * u * 2, u * 2, u * 2);
        }

        g.fillStyle(0x5fae3a).fillRect(bx + u * 16, by - th / 2 - u * 18, u * 3, u * 2);
    }
    else if (id === 'vine')
    {
        // 위에서 늘어진 덩굴: 크레 쪽 여러 줄 + 오른쪽 끝 두 줄 (글자는 가리지 않게)
        const xs = [ 0.04, 0.2, 0.44, 0.66, 0.86 ].map((f) => x + hw * f);

        if (w > hw * 1.5) xs.push(x + w - u * 14, x + w - u * 5);

        xs.forEach((vx, k) =>
        {
            const len = h * (0.25 + rnd(k + 3) * 0.35);
            let px = vx;

            for (let i = 0, py = y; py < y + len; i++, py += u * 2)
            {
                px += Math.round(Math.sin(i * 0.6 + k) * 0.6) * u;
                g.fillStyle(0x24451c).fillRect(px, py, u * 2, u * 2);

                if (i % 3 === 1)
                {
                    const side = i % 6 === 1 ? 1 : -1;

                    const lx = side > 0 ? px + u * 2 : px - u * 3;

                    g.fillStyle(0x4f9a34).fillRect(lx, py, u * 3, u * 2);
                    g.fillStyle(0x86d05a).fillRect(side > 0 ? lx + u * 2 : lx, py, u, u);
                }
            }
        });
    }
    else if (id === 'fly')
    {
        // 반딧불: 크레 쪽과 오른쪽 끝에서 노란 불빛이 천천히 깜빡임 (가운데 글자 위는 피함)
        const count = 8;
        const side = w > hw * 1.5 ? Math.min(u * 30, w * 0.08) : 0; // 오른쪽 끝 띠 폭

        for (let i = 0; i < count; i++)
        {
            const right = side && i % 4 === 3;
            const fx = right ? x + w - side + rnd(i * 3 + 1) * (side - u * 4) : x + u * 4 + rnd(i * 3 + 1) * (Math.min(w, hw) - u * 8);
            const fy = y + u * 4 + rnd(i * 3 + 2) * (h * 0.75);
            const glow = scene.add.rectangle(fx, fy, u * 5, u * 5, 0xe8ff7a, 0.25);
            const dot = scene.add.rectangle(fx, fy, u * 2, u * 2, 0xfbffc2, 1);

            layer.add([ glow, dot ]);
            anim.push(glow, dot);
            scene.tweens.add({
                targets: [ glow, dot ], alpha: 0.1, y: fy - u * 3,
                duration: 900 + rnd(i * 3 + 3) * 900, delay: rnd(i + 40) * 1200,
                yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
            });
        }
    }
    else if (id === 'gold')
    {
        // 황금 테두리: 두꺼운 금색 띠 + 밝은 윗줄 + 모서리 보석
        const t = u * 3;

        g.fillStyle(0x8a5a00).fillRect(x, y, w, t).fillRect(x, y + h - t, w, t).fillRect(x, y, t, h).fillRect(x + w - t, y, t, h);
        g.fillStyle(0xffc93c).fillRect(x + u, y + u, w - u * 2, u).fillRect(x + u, y + h - t + u, w - u * 2, u)
            .fillRect(x + u, y + u, u, h - u * 2).fillRect(x + w - t + u, y + u, u, h - u * 2);
        g.fillStyle(0xfff3b0);
        for (let px = x + u * 6; px < x + w - u * 6; px += u * 12) g.fillRect(px, y + u, u, u).fillRect(px, y + h - t + u, u, u);

        for (const [ cx, cy ] of [ [ x, y ], [ x + w - t * 2, y ], [ x, y + h - t * 2 ], [ x + w - t * 2, y + h - t * 2 ] ])
        {
            g.fillStyle(0x5a3a00).fillRect(cx, cy, t * 2, t * 2);
            g.fillStyle(0xffd84a).fillRect(cx + u, cy + u, t * 2 - u * 2, t * 2 - u * 2);
            g.fillStyle(0xff5a8a).fillRect(cx + u * 2, cy + u * 2, t * 2 - u * 4, t * 2 - u * 4);
        }
    }

    return anim;
}

// 켜진 장식을 정해진 순서로 모두 그리기 (테두리는 맨 나중)
export function drawDecos (scene, g, layer, r)
{
    let anim = [];

    for (const it of DECO) if (decoOn(it.id)) anim = anim.concat(drawDeco(scene, g, layer, it.id, r));

    return anim;
}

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
        g.fillGradientStyle(0x2f3a22, 0x2f3a22, 0x2b2119, 0x2b2119, 1).fillRect(px + 2, py + 2, pw - 4, ph - 4);
        const pg = scene.add.graphics();

        c.add(pg);
        const anim = drawDeco(scene, pg, c, it.id, { x: px + 2, y: py + 2, w: pw - 4, h: ph - 4, hw: pw - 4 });

        if (anim.length) c.once('destroy', () => scene.tweens.killTweensOf(anim)); // 창을 닫으면 반딧불 깜빡임도 멈춤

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
