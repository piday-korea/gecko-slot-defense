// 슬롯 강화 창 (기획서 10.2): 둥지에서 딜러 슬롯·스킬 슬롯 레벨을 둥지 골드로 바로 올린다.
// 두 슬롯을 카드 두 장으로 나란히 보여 준다: 지금 레벨(10칸), 지금 효과, 다음 레벨에서 바뀌는 점, 비용, [강화] 버튼.
// 둥지 골드가 모자라면 버튼이 흐려지고 얼마나 모자란지 적는다. 숫자는 upgrades.json(upgradeLogic.js)에서 읽는다.
// 씬에 text·button·openModal·closeModal(uiKit.js)이 있으면 띄울 수 있다.
import { initSound, sfx } from '../audio/sfx';
import { SV } from '../save';
import { C, confirmBox, isSmall, sceneH, tapSize } from './uiKit';
import {
    MAX_LV, KIND_NAME, slotLv, dealerOpts, skillOpts, upgradeCost, tryUpgrade,
    speciesUnlockLv, skillUnlockLv, maxSkillSlots, UP, GOLD_LEVELS, RAINBOW_LEVELS
} from '../slot/upgradeLogic';

const MW0 = 1180; // 창 크기 (큰 화면). 작은 화면(폰)은 글씨가 커서 화면에 맞춰 더 크게
const MH0 = 640;
const pct = (v) => `${+(v * 100).toFixed(1)}%`;
const mult = (v) => (v === 1 ? '보통' : `×${v}`);

// 지금 레벨에서 켜져 있는 효과 (한 줄씩)
function nowLines (kind)
{
    const lv = slotLv(kind);

    if (kind === 'dealer')
    {
        const o = dealerOpts(lv);
        const leaLv = speciesUnlockLv('lea');

        return [
            o.lgWeight ? `전설 심볼 비중 ${o.lgWeight}` : '전설 심볼 안 나옴',
            lv >= leaLv ? '리키에너스 소환 가능' : `리키에너스 소환 안 됨 (Lv.${leaLv}부터)`,
            `딜러 비중  레어 ${mult(o.gradeMult.rare)} · 에픽 ${mult(o.gradeMult.epic)} · 전설 ${mult(o.gradeMult.legendary)}`,
            o.startFreeSpins ? `판 시작 무료 스핀 ${o.startFreeSpins}회` : '판 시작 무료 스핀 없음'
        ];
    }

    const o = skillOpts(lv);
    const tailLv = skillUnlockLv('tail');

    return [
        `스킬 카드 선택지 ${o.choices}장 · 스킬 칸 ${maxSkillSlots(lv)}칸`,
        lv >= tailLv ? '꼬리 자르기(궁극기) 나옴' : `꼬리 자르기 안 나옴 (Lv.${tailLv}부터)`,
        `금 카드(+${GOLD_LEVELS}레벨) ${o.goldChance ? pct(o.goldChance) : '없음'} · 무지개 카드(+${RAINBOW_LEVELS}레벨) ${o.rainbowChance ? pct(o.rainbowChance) : '없음'}`,
        o.startSf ? `판 시작 슈퍼푸드 +${o.startSf}` : '판 시작 슈퍼푸드 보너스 없음'
    ];
}

// opts.onClose() = 닫을 때 (둥지 다시 그리기 등). flashKind = 방금 강화한 슬롯(번쩍 연출)
export function openUpgrade (scene, opts = {}, flashKind = null)
{
    if (scene.modal) { scene.modal.destroy(); scene.modal = null; } // 창만 갈아 끼움

    const small = isSmall(scene);
    const MW = small ? Math.max(MW0, Math.min(scene.L.W - 40, 1420)) : MW0;
    const MH = small ? Math.min(sceneH(scene) - 16, 704) : MH0;
    const m = scene.openModal(MW, MH);
    const c = m.c;
    const xb = tapSize(scene, 64); // 닫기 버튼 높이

    scene.text(c, m.x + 32, m.y + 24, '슬롯 강화', 28, C.amb, { big: true });
    const gt = scene.text(c, m.x + MW - 32 - 170, m.y + 34, `둥지 골드 ${SV.nestGold.toLocaleString()}`, 20, C.amb, { shadow: 0 }).setOrigin(1, 0);
    const sub = scene.text(c, m.x + 32, m.y + (small ? 24 + 40 : 68), `둥지 골드로 슬롯을 올리면 영구로 좋아져요. 기다리지 않고 바로 올라요. (최고 Lv.${MAX_LV})`, 14, C.mut, { shadow: 0, wrap: MW - 64 });

    if (small && sub.y < m.y + 18 + xb) sub.setWordWrapWidth(gt.x - gt.width - 24 - m.x - 32, true); // 닫기·골드 글자 옆이면 그 앞까지
    scene.button(m.x + MW - 32 - 150, m.y + 18, 150, xb, '닫기', () =>
    {
        initSound(scene);
        scene.closeModal();
        if (opts.onClose) opts.onClose();
    }, { parent: c, size: 18 });

    // 카드 위치: 설명 글·닫기 버튼 아래 (글이 두 줄이 되어도 겹치지 않게)
    const top = Math.max(112, sub.y + sub.height + 14 - m.y, 18 + xb + 12);
    const CW = (MW - 64 - 24) / 2;
    const CH = MH - top - 28;

    [ 'dealer', 'skill' ].forEach((kind, i) => drawCard(scene, c, m.x + 32 + i * (CW + 24), m.y + top, CW, CH, kind, opts, flashKind === kind));
}

function drawCard (scene, c, x, y, w, h, kind, opts, flash)
{
    const lv = slotLv(kind);
    const max = lv >= MAX_LV;
    const cost = upgradeCost(kind);
    const g = scene.add.graphics();
    const levels = kind === 'dealer' ? UP.dealer.levels : UP.skill.levels;

    c.add(g);
    g.fillStyle(C.edge).fillRect(x, y, w, h);
    g.fillStyle(kind === 'dealer' ? 0x3a2a1c : 0x2e2438).fillRect(x + 3, y + 3, w - 6, h - 6);

    // 제목 + 레벨
    scene.text(c, x + 22, y + 16, KIND_NAME[kind], 24, C.ink, { big: true });
    const lvT = scene.text(c, x + w - 22, y + 16, `Lv.${lv}`, 30, C.amb, { big: true }).setOrigin(1, 0);

    // 레벨 10칸 (글씨가 커지면 그만큼 아래로)
    const py = Math.max(y + 62, lvT.y + lvT.height + 6);
    const pw = (w - 44 - 9 * 4) / MAX_LV;

    for (let i = 0; i < MAX_LV; i++)
    {
        const px = x + 22 + i * (pw + 4);

        g.fillStyle(C.edge).fillRect(px, py, pw, 18);
        g.fillStyle(i < lv ? (kind === 'dealer' ? 0xffc04a : 0xc58bff) : 0x3b2c20).fillRect(px + 2, py + 2, pw - 4, 14);
    }

    // 지금 효과
    let ty = py + 34;

    // 줄은 실제 글 높이만큼 내린다 (두 줄이 되어도 다음 줄과 겹치지 않게). min = 큰 화면의 예전 줄 간격
    ty += Math.max(26, scene.text(c, x + 22, ty, '지금 효과', 15, C.cream, { shadow: 0 }).height + 4);

    for (const line of nowLines(kind))
    {
        ty += Math.max(24, scene.text(c, x + 32, ty, `· ${line}`, 14, C.ink, { shadow: 0, wrap: w - 54 }).height + 2);
    }

    // 다음 레벨에서 바뀌는 점
    ty += 10;
    const ng = scene.add.graphics();

    c.add(ng);
    const t1 = scene.text(c, x + 28, ty, max ? '최고 레벨이에요!' : `다음 Lv.${lv + 1}`, 17, max ? '#9be36b' : C.amb, { shadow: 0 });
    const t2 = max
        ? scene.text(c, x + 28, ty + Math.max(30, t1.height + 4), '모든 효과가 열렸어요.', 14, C.mut, { shadow: 0 })
        : scene.text(c, x + 28, ty + Math.max(28, t1.height + 4), levels[lv].desc, 15, '#9be36b', { shadow: 0, wrap: w - 56 });

    ng.fillStyle(0x000000, 0.3).fillRect(x + 16, ty - 6, w - 32, Math.max(82, t2.y + t2.height + 10 - ty + 6));
    c.moveAbove(ng, g); // 카드 판 바로 위, 글자 아래

    // 강화 버튼 (아래에 고정)
    const bh = tapSize(scene, 72);
    const by = y + h - bh - 34;
    const short = max ? 0 : cost - SV.nestGold;
    const doUpgrade = () =>
    {
        const err = tryUpgrade(kind);

        if (err) { sfx.no(); return; }

        sfx.lvl();
        if (scene.refreshBack) scene.refreshBack(); // 창 뒤 둥지 화면의 골드도 바로 바꿈
        openUpgrade(scene, opts, kind);
    };
    const b = scene.button(x + 22, by, w - 44, bh, max ? '최고 레벨' : `강화 · 둥지 골드 ${cost.toLocaleString()}`, () =>
    {
        initSound(scene);

        // 비싼 강화(upgrades.json confirmFrom 이상)는 한 번 더 물어본다
        if (cost >= UP.confirmFrom)
        {
            confirmBox(scene, c, {
                title: `${KIND_NAME[kind]} Lv.${lv} → Lv.${lv + 1}`,
                text: `둥지 ${cost.toLocaleString()}골드로 강화할까요?\n(둥지 골드 ${SV.nestGold.toLocaleString()} → 강화 후 ${(SV.nestGold - cost).toLocaleString()})`,
                yes: '강화하기',
                onYes: doUpgrade
            });

            return;
        }

        doUpgrade();
    }, max ? { parent: c, size: 20 } : { parent: c, size: 20, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ] });

    b.setEnabled(!max && short <= 0, max ? '이미 최고 레벨이에요' : `둥지 골드가 ${short.toLocaleString()} 모자라요`);
    if (!max && short > 0) scene.text(c, x + w / 2, by + bh + 8, `둥지 골드가 ${short.toLocaleString()} 모자라요`, 14, '#ff8a7a', { shadow: 0 }).setOrigin(0.5, 0);

    // 방금 강화한 카드: 번쩍 + 위로 떠오르는 글자
    if (flash)
    {
        const f = scene.add.rectangle(x, y, w, h, 0xffffff, 0.8).setOrigin(0);
        const t = scene.text(c, x + w / 2, y + h / 2, `Lv.${lv}!`, 56, C.amb, { big: true }).setOrigin(0.5);

        c.add(f);
        c.bringToTop(t);
        scene.tweens.add({ targets: f, alpha: 0, duration: 450, ease: 'Quad.easeOut', onComplete: () => f.destroy() });
        scene.tweens.add({ targets: t, y: t.y - 60, alpha: 0, delay: 250, duration: 700, onComplete: () => t.destroy() });
    }
}

