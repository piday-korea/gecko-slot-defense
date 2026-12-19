// 메이팅 창 (기획서 10.20): 둥지 [메이팅] → 탭 두 개
//   [메이팅]  왼쪽 = 인큐베이터(알 최대 6개, 남은 시간 "07:42:10", 다 되면 [부화]) / 오른쪽 = 부모 두 마리 고르기 + 예상 결과 확률 + [메이팅!]
//   [내 크레] 둥지 크레·도감 크레·부화한 크레 목록 (이름·무늬 그림·헷·부모·부화일·성장 단계) + [둥지로] [놓아주기]
// 규칙·숫자는 mating/creLogic.js, mating/genetics.js, data/mating.json. 씬에 text·button·openModal·closeModal·toast(uiKit.js, Nest.js)가 있어야 한다.
// 남은 시간 글자는 1초마다 바뀐다(창이 닫히면 멈춤). 작은 화면(폰)은 글씨가 커지므로 오른쪽·목록은 끌어서 본다(scrollView).
import { initSound, sfx } from '../audio/sfx';
import { SV, saveSV } from '../save';
import BATTLE from '../../data/battle.json';
import MATING from '../../data/mating.json';
import { heroIconKey } from '../art/morphArt';
import { ensureCreArt, creIconKey } from '../art/creArt';
import { wearSig } from '../dress/dressLogic';
import { C, confirmBox, isSmall, sceneH, tapSize, scrollView, fs } from './uiKit';
import { josa } from '../josa';
import { morphName } from '../morph/morphLogic';
import {
    EGGS, STORAGE_MAX, view, allCres, adults, mateBlock, hasLethalRisk, pairOdds, mate, eggLeft, hatchEgg,
    canRelease, release, canMoveToNest, moveToNest, hms, dateStr, hatchedCount, TEST_MATING, skipTime, cutEgg
} from '../mating/creLogic';
import { showRewarded } from '../../ads/adService';
import { PLACES, adLeft, SOLD_OUT } from '../../ads/adLimits';

const PINK = '#ff9fc8'; // 헷 표시 색 (헷이 가치라서 눈에 띄게)
const CARD = 0x3a2e24;
const stName = (st) => BATTLE.stages[st].name;
const MATE_GROW = MATING.growHours;

// 상태: tab 0 메이팅 / 1 내 크레, a·b = 고른 부모 id
const state = { tab: 0, a: null, b: null };

// 개체 아이콘 그림 키 (도감 크레는 도감 그림, 부화한 크레는 개체 무늬 그림). 옷을 입었으면 옷 입은 그림(기획서 10.22)
function iconKey (scene, v)
{
    if (v.founder && !wearSig(v.id)) return heroIconKey(v.morph, v.stage, 0);
    ensureCreArt(scene, v, v.stage);

    return creIconKey(v.id, v.stage);
}

// 상자(w×h) 가운데에 그림 맞춰 넣기
function fitImage (scene, parent, key, cx, cy, w, h)
{
    const im = scene.add.image(cx, cy, key);

    im.setScale(Math.min(w / im.width, h / im.height, 3));
    parent.add(im);

    return im;
}

function box (scene, parent, x, y, w, h, fill = CARD)
{
    const g = scene.add.graphics();

    g.fillStyle(C.edge).fillRect(x, y, w, h);
    g.fillStyle(fill).fillRect(x + 3, y + 3, w - 6, h - 6);
    parent.add(g);

    return g;
}

// 성장 줄: "성체 · Lv.71" / "아성체 · 성체까지 47:12:03"
function growLine (v)
{
    if (v.level !== null) return `${stName(v.stage)} · Lv.${v.level}`;
    const next = BATTLE.stages.find((s, i) => i > v.stage && Object.prototype.hasOwnProperty.call(MATE_GROW, s.name));

    return v.adult ? stName(v.stage) : `${stName(v.stage)} · ${next ? next.name : '성체'}까지 ${hms(v.growLeft)}`;
}

// 개체 한 줄 설명: "모프 릴리화이트 · 헷 아잔틱 초초"
const hetLine = (v) => v.hets.map((h) => `헷 ${h}`).join(' · ');
// "Lv.100" (둥지에서 레벨을 받은 적 없는 부화한 크레는 성장 단계 이름)
const lvText = (v) => (v.level !== null ? `Lv.${v.level}` : stName(v.stage));

export function openMating (scene, opts = {})
{
    if (opts.tab !== undefined) state.tab = opts.tab;
    if (scene.modal) { scene.modal.destroy(); scene.modal = null; }

    // 고른 부모가 사라졌거나(놓아주기) 성체가 아니면 비움
    for (const k of [ 'a', 'b' ]) { const v = state[k] && view(state[k]); if (!v || !v.adult) state[k] = null; }

    const small = isSmall(scene);
    const MW = small ? Math.max(1180, Math.min(scene.L.W - 40, 1500)) : 1180;
    const MH = small ? Math.min(sceneH(scene) - 16, 704) : 660;
    const m = scene.openModal(MW, MH);
    const c = m.c;
    const bh = tapSize(scene, 56);
    const ticks = []; // 1초마다 바꿀 글자들
    const timer = scene.time.addEvent({ delay: 1000, loop: true, callback: () => { for (const f of ticks) f(); } });

    c.once('destroy', () => timer.remove());
    saveSV(); // 도감 크레 시드를 처음 만들었을 수 있음

    const title = scene.text(c, m.x + 32, m.y + 18 + bh / 2, '메이팅', 28, C.amb, { big: true }).setOrigin(0, 0.5);
    let tx = title.x + title.width + 28;

    [ '메이팅', `내 크레 ${hatchedCount()}/${STORAGE_MAX}` ].forEach((label, i) =>
    {
        const on = state.tab === i;
        const w = scene.textW(label, 17) + 40;

        scene.button(tx, m.y + 18, w, bh, label, () => { initSound(scene); if (!on) openMating(scene, { tab: i }); }, {
            parent: c, size: 17, color: on ? '#2a1700' : C.ink, bg: on ? 0xe0b060 : 0x2f2419
        });
        tx += w + 10;
    });

    scene.button(m.x + MW - 32 - 150, m.y + 18, 150, bh, '닫기', () => { initSound(scene); scene.closeModal(); }, { parent: c, size: 18 });

    const top = m.y + 18 + bh + 16;
    const area = { x: m.x + 32, y: top, w: MW - 64, h: m.y + MH - 24 - top };

    if (state.tab === 0) matingTab(scene, c, area, ticks, small);
    else listTab(scene, c, area, ticks, small);
}

// 인큐베이터 알 칸의 [광고 보고 3시간 단축] (기획서 10.23). 글자가 칸보다 길면 글씨를 줄이고, 그래도 길면 짧은 글자로
function eggAdButton (scene, c, e, x, y, w, h)
{
    const AP = PLACES.egg;
    const can = adLeft('egg') > 0;
    let label = can ? `광고 보고 ${AP.cutHours}시간 단축` : SOLD_OUT;
    let size = 15;

    while (size > 12 && scene.textW(label, size) > w - 16) size--;
    if (scene.textW(label, size) > w - 16 && can) label = `광고 -${AP.cutHours}시간`;

    const b = scene.button(x, y, w, h, label, async () =>
    {
        initSound(scene);
        const ok = await showRewarded('egg');

        if (!ok || !scene.sys.isActive()) return;
        cutEgg(e.id, AP.cutHours);
        if (scene.modal) openMating(scene); // 남은 시간·버튼 다시 그림
        if (scene.toast) scene.toast(eggLeft(e) > 0 ? `부화 시간이 ${AP.cutHours}시간 줄었어요!` : '부화 준비 완료!');
    }, can ? { parent: c, size, color: '#1d2a10', bg: 0x9be36b, up: true } : { parent: c, size, color: '#8a7a66', bg: 0x241b14, up: true });

    if (!can) b.setEnabled(false, `${SOLD_OUT} · 광고 단축은 하루 ${AP.perDay}번`);

    return b;
}

// ---------- 메이팅 탭 ----------
function matingTab (scene, c, A, ticks, small)
{
    const LW = Math.round(A.w * 0.46);
    const RX = A.x + LW + 28;
    const RW = A.x + A.w - RX;

    // ---- 왼쪽: 인큐베이터 ----
    const it = scene.text(c, A.x, A.y, `인큐베이터 ${SV.eggs.length}/${EGGS.incubatorMax}`, 20, C.amb, { shadow: 0 });
    const sub = scene.text(c, A.x, it.y + it.height + 4, `알은 ${EGGS.hatchHours}시간 뒤 부화해요 (게임을 꺼도 시간은 흘러요)`, 13, C.mut, { shadow: 0, wrap: LW });
    let gy = sub.y + sub.height + 10;

    if (TEST_MATING.on)
    {
        const sb = tapSize(scene, 40);

        scene.button(A.x + LW - 210, A.y - 4, 210, sb, '시간 건너뛰기(확인용)', () => { initSound(scene); skipTime(); openMating(scene); }, { parent: c, size: 13, bg: 0x5a2a5a });
        gy = Math.max(gy, A.y + sb + 4);
    }

    const COLS = 3;
    const GAP = 12;
    const sw = Math.floor((LW - GAP * (COLS - 1)) / COLS);
    const sh = Math.floor((A.y + A.h - gy - GAP) / 2);
    const hb = tapSize(scene, 44);

    for (let i = 0; i < EGGS.incubatorMax; i++)
    {
        const x = A.x + (i % COLS) * (sw + GAP);
        const y = gy + Math.floor(i / COLS) * (sh + GAP);
        const e = SV.eggs[i];

        box(scene, c, x, y, sw, sh, e ? 0x3f3226 : 0x2a211a);
        if (!e)
        {
            scene.text(c, x + sw / 2, y + sh / 2, '빈칸', 15, '#6f6050', { shadow: 0 }).setOrigin(0.5);
            continue;
        }

        const egg = scene.add.image(x + sw / 2, y + 12, 'egg-normal').setOrigin(0.5, 0);

        egg.setScale(Math.max(1, Math.min(3, Math.floor((sh - hb - fs(scene, 15) - 40) / egg.height))));
        c.add(egg);
        const tt = scene.text(c, x + sw / 2, egg.y + egg.displayHeight + 6, '', 15, C.ink, { shadow: 0 }).setOrigin(0.5, 0);
        const btn = scene.button(x + 8, y + sh - 8 - hb, sw - 16, hb, '부화!', () =>
        {
            initSound(scene);
            doHatch(scene, e.id);
        }, { parent: c, size: 16, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ] });
        // 아직 안 된 알: 같은 자리에 [광고 보고 3시간 단축] (기획서 10.23, 하루 3회). 다 되면 [부화!]로 바뀐다
        const adBtn = eggAdButton(scene, c, e, x + 8, y + sh - 8 - hb, sw - 16, hb);
        const upd = () =>
        {
            if (!tt.active) return;
            const left = eggLeft(e);

            tt.setText(left > 0 ? hms(left) : '부화 준비 완료!');
            tt.setColor(left > 0 ? C.ink : C.amb);
            btn.setEnabled(left <= 0, `${hms(left)} 뒤에 부화해요`);
            btn.c.setVisible(left <= 0);
            adBtn.c.setVisible(left > 0);
            if (left <= 0) adBtn.setEnabled(false); // 안 보이는 버튼은 눌리지 않게
            if (left <= 0 && !egg.wiggle) // 다 된 알은 살짝 흔들림
            {
                egg.wiggle = true;
                scene.tweens.add({ targets: egg, angle: { from: -6, to: 6 }, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            }
        };

        upd();
        ticks.push(upd);
    }

    // ---- 오른쪽: 부모 고르기 (작은 화면은 끌어서 봄) ----
    const sv = scrollView(scene, c, RX, A.y, RW, A.h);
    const R = sv.c;
    const pt = scene.text(R, RX, A.y, '부모 고르기 (성체만)', 20, C.amb, { shadow: 0 });
    const cardY = pt.y + pt.height + 10;
    const CW = Math.floor((RW - 16 - 12) / 2);
    let cardH = 0;
    const cards = [];

    [ 'a', 'b' ].forEach((k, i) =>
    {
        const x = RX + i * (CW + 12);
        const v = state[k] && view(state[k]);
        const g = box(scene, R, x, cardY, CW, 10, v ? 0x463626 : 0x2a211a);
        let y = cardY + 12;

        scene.text(R, x + 12, y, `부모 ${i + 1}`, 14, C.mut, { shadow: 0 });
        y += fs(scene, 14) + 8;

        if (v)
        {
            fitImage(scene, R, iconKey(scene, v), x + CW / 2, y + 40, CW - 24, 76);
            y += 86;
            const nt = scene.text(R, x + 12, y, v.name, 16, C.ink, { shadow: 0, wrap: CW - 24 });

            y = nt.y + nt.height + 4;
            const lt = scene.text(R, x + 12, y, `${v.founder ? '도감 크레' : '부화한 크레'} · ${lvText(v)}`, 13, C.mut, { shadow: 0, wrap: CW - 24 });

            y = lt.y + lt.height + 4;
            if (v.hets.length) { const h = scene.text(R, x + 12, y, hetLine(v), 13, PINK, { shadow: 0, wrap: CW - 24 }); y = h.y + h.height + 4; }
        }
        else
        {
            const t = scene.text(R, x + CW / 2, y + 40, '눌러서 고르기', 16, C.mut, { shadow: 0 }).setOrigin(0.5);

            y = t.y + 60;
        }

        cards.push({ g, x, k, v, bottom: y + 8 });
    });

    cardH = Math.max(160, ...cards.map((o) => o.bottom - cardY));
    for (const o of cards)
    {
        o.g.clear();
        o.g.fillStyle(C.edge).fillRect(o.x, cardY, CW, cardH);
        o.g.fillStyle(o.v ? 0x463626 : 0x2a211a).fillRect(o.x + 3, cardY + 3, CW - 6, cardH - 6);
        // 카드 전체를 누르면 고르기 창 (끌기와 헷갈리지 않게 손을 뗄 때)
        const z = scene.add.zone(o.x, cardY, CW, cardH).setOrigin(0).setInteractive();
        let down = false;

        z.on('pointerdown', (p) => { down = p.y; });
        z.on('pointerup', (p) => { if (down !== false && Math.abs(p.y - down) < 12) { initSound(scene); openPicker(scene, o.k); } down = false; });
        R.add(z);
    }

    let y = cardY + cardH + 14;
    const block = mateBlock(state.a, state.b);
    const mb = scene.button(RX, y, RW - 16, tapSize(scene, 60), `메이팅! (알 ${EGGS.perMating}개)`, () =>
    {
        initSound(scene);
        if (hasLethalRisk(state.a, state.b))
        {
            confirmBox(scene, c, {
                title: '잠깐!',
                text: '릴리화이트끼리는 일부 알이 부화하지 못해요(슈퍼 릴리). 그래도 메이팅할까요?',
                yes: '메이팅', onYes: () => doMate(scene)
            });
        }
        else doMate(scene);
    }, { parent: R, size: 20, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ], up: true });

    mb.setEnabled(!block, block);
    y += tapSize(scene, 60) + 8;
    if (block) { const bt = scene.text(R, RX, y, block, 14, '#ffb0a0', { shadow: 0, wrap: RW - 16 }); y = bt.y + bt.height + 8; }

    // 예상 결과 (확률 공개)
    if (state.a && state.b)
    {
        const ot = scene.text(R, RX, y + 4, '예상 결과 (알 하나마다)', 17, C.amb, { shadow: 0 });

        y = ot.y + ot.height + 6;
        const odds = pairOdds(state.a, state.b);

        for (const o of odds.slice(0, 8))
        {
            const pt2 = scene.text(R, RX + RW - 24, y, `${+(o.p * 100).toFixed(1)}%`, 14, o.lethal ? '#ff8f7a' : C.amb, { shadow: 0 }).setOrigin(1, 0);
            const lt = scene.text(R, RX + 8, y, o.label, 14, o.lethal ? '#ff8f7a' : C.ink, { shadow: 0, wrap: RW - 40 - pt2.width });

            y = lt.y + Math.max(lt.height, pt2.height) + 4;
        }
        if (odds.length > 8) { const t = scene.text(R, RX + 8, y, `그 밖 ${odds.length - 8}가지 ${+(odds.slice(8).reduce((s, o) => s + o.p, 0) * 100).toFixed(1)}%`, 13, C.mut, { shadow: 0 }); y = t.y + t.height + 4; }
        const nt = scene.text(R, RX, y + 4, '이름 앞 무늬(할리퀸·핀스트라이프 등)는 부모 무늬를 섞어 개체마다 달라져요.', 13, C.mut, { shadow: 0, wrap: RW - 16 });

        y = nt.y + nt.height;
    }
    else
    {
        const nt = scene.text(R, RX, y + 4, `성체 두 마리를 고르면 아기가 어떤 모습일지 확률을 보여 줘요.\n처음에는 도감 모프가 한 마리씩이라 서로 다른 모프끼리 짝지어요. 부화한 크레가 자라면 같은 모프끼리도(헷 × 헷 등) 돼요.`, 13, C.mut, { shadow: 0, wrap: RW - 16 });

        y = nt.y + nt.height;
    }

    sv.done(y + 8);
}

function doMate (scene)
{
    const eggs = mate(state.a, state.b);

    if (!eggs.length) { sfx.no(); return; }
    sfx.mate(); // 두근두근 → 뽕(알 낳기)
    scene.time.delayedCall(1100, () => sfx.lay());
    scene.flash(0xfff3c0, 0.35);
    if (scene.toast) scene.toast(`알 ${eggs.length}개를 낳았어요! ${EGGS.hatchHours}시간 뒤에 부화해요`);
    openMating(scene);
}

function doHatch (scene, eggId)
{
    const r = hatchEgg(eggId);

    if (!r.ok) { sfx.no(); if (scene.toast) scene.toast(r.why); return; }

    openMating(scene);
    if (r.lethal)
    {
        sfx.no();
        infoBox(scene, '부화하지 못했어요', [ '이 알은 슈퍼 릴리(릴리화이트 × 릴리화이트에서 약 25%)라서 깨어나지 못했어요.' ]);

        return;
    }

    const v = r.cre;

    sfx.hatch();
    scene.flash(0xffe066, 0.5);
    scene.cameras.main.shake(300, 0.005);
    infoBox(scene, '팡! 부화했어요!', [
        v.name,
        `모프 ${v.traits.join(' · ') || '노멀'}${v.hets.length ? `  ·  ${hetLine(v)}` : ''}`,
        `부모 ${v.parName.join(' × ')}`,
        r.newMorph ? `새 모프! 도감에 ${josa(morphName(v.morph), '이')} 기록됐어요` : null,
        `[내 크레]에 보관했어요. ${MATING.growHours['성체']}시간 뒤 성체가 되면 둥지 크레로 데려올 수 있어요.`
    ].filter(Boolean), iconKey(scene, v));
}

// 알림 판 (창 위에 덮음) + [좋아요]
function infoBox (scene, title, lines, icon)
{
    const W = scene.L.W;
    const MW = isSmall(scene) ? 860 : 600;
    const parent = scene.modal;
    const cc = scene.add.container(0, 0);
    const back = scene.add.rectangle(-2000, -2000, W + 4000, sceneH(scene) + 4000, 0x000000, 0.6).setOrigin(0).setInteractive();
    const g = scene.add.graphics();
    const x = Math.round((W - MW) / 2);
    const bh = tapSize(scene, 56);

    cc.add([ back, g ]);
    parent.add(cc);

    let y = 26;
    const tt = scene.text(cc, x + 32, y, title, 26, C.amb, { big: true });

    y = tt.y + tt.height + 12;
    let im = null;

    if (icon)
    {
        im = scene.add.image(x + MW / 2, y + 60, icon);
        im.setScale(Math.min((MW - 120) / im.width, 110 / im.height, 4));
        cc.add(im);
        scene.tweens.add({ targets: im, scale: { from: 0, to: im.scale }, duration: 360, ease: 'Back.easeOut' });
        y += 130;
    }

    lines.forEach((s, i) =>
    {
        const t = scene.text(cc, x + 32, y, s, i === 0 && icon ? 20 : 15, i === 0 && icon ? C.ink : C.cream, { shadow: 0, wrap: MW - 64 });

        y = t.y + t.height + 8;
    });

    y += 8;
    const MH = y + bh + 28;
    const top = Math.max(0, Math.round((sceneH(scene) - MH) / 2));

    for (const o of cc.list.slice(2)) o.y += top;
    scene.panel(g, x, top, MW, MH);
    scene.button(x + MW - 32 - 180, top + y, 180, bh, '좋아요', () => { initSound(scene); cc.destroy(); }, { parent: cc, size: 18, color: '#2a1700', bg: 0xffc04a });
}

// ---------- 부모 고르기 창 ----------
function openPicker (scene, k)
{
    const other = k === 'a' ? state.b : state.a;
    const list = adults().filter((v) => v.id !== other);
    const W = scene.L.W;
    const small = isSmall(scene);
    const MW = small ? Math.min(W - 60, 1100) : 820;
    const MH = Math.min(sceneH(scene) - 30, 640);
    const cc = scene.add.container(0, 0);
    const back = scene.add.rectangle(-2000, -2000, W + 4000, sceneH(scene) + 4000, 0x000000, 0.6).setOrigin(0).setInteractive();
    const g = scene.add.graphics();
    const x = Math.round((W - MW) / 2);
    const y = Math.round((sceneH(scene) - MH) / 2);
    const bh = tapSize(scene, 52);

    cc.add([ back, g ]);
    scene.modal.add(cc);
    scene.panel(g, x, y, MW, MH);
    scene.text(cc, x + 28, y + 18 + bh / 2, `부모 ${k === 'a' ? 1 : 2} 고르기 · 성체 ${list.length}마리`, 22, C.amb, { big: true }).setOrigin(0, 0.5);
    scene.button(x + MW - 28 - 140, y + 18, 140, bh, '닫기', () => { initSound(scene); cc.destroy(); }, { parent: cc, size: 17 });

    const top = y + 18 + bh + 12;
    const sv = scrollView(scene, cc, x + 24, top, MW - 48, y + MH - 20 - top);
    const R = sv.c;
    let ry = top;
    const rw = MW - 48 - 14;

    if (!list.length) scene.text(R, x + 28, ry, '고를 수 있는 성체가 없어요. 부화한 크레는 성체가 되면 고를 수 있어요.', 15, C.mut, { shadow: 0, wrap: rw });

    for (const v of list)
    {
        const IW = 110;
        const objs = [];
        const nt = scene.text(R, x + 24 + IW + 20, ry + 10, v.name, 17, state[k] === v.id ? C.amb : C.ink, { shadow: 0, wrap: rw - IW - 40 });
        const info = [ `${v.founder ? '도감 크레' : '부화한 크레'} · ${lvText(v)}`, v.inNest ? '둥지 크레' : null ].filter(Boolean).join(' · ');
        const lt = scene.text(R, nt.x, nt.y + nt.height + 4, info, 13, C.mut, { shadow: 0, wrap: rw - IW - 40 });
        let bottom = lt.y + lt.height;

        objs.push(nt, lt);
        if (v.hets.length) { const h = scene.text(R, nt.x, bottom + 4, hetLine(v), 13, PINK, { shadow: 0 }); bottom = h.y + h.height; objs.push(h); }
        const rh = Math.max(tapSize(scene, 70), bottom + 10 - ry);

        scene.button(x + 24, ry, rw, rh, '', () =>
        {
            state[k] = v.id;
            cc.destroy();
            openMating(scene);
        }, { parent: R, bg: state[k] === v.id ? 0x5a4a2a : 0x2f2419, up: true });
        // 글·그림은 버튼 위로 (누르기는 버튼이 받음)
        objs.push(fitImage(scene, R, iconKey(scene, v), x + 24 + 10 + IW / 2, ry + rh / 2, IW, rh - 12));
        for (const o of objs) R.bringToTop(o);
        ry += rh + 8;
    }

    sv.done(ry);
}

// ---------- 내 크레 탭 ----------
function listTab (scene, c, A, ticks, small)
{
    const head = scene.text(c, A.x, A.y, `부화한 크레 ${hatchedCount()}/${STORAGE_MAX}  ·  도감 크레는 세지 않아요  ·  헷은 겉모습이 노멀이어도 분홍색으로 적어요`, 14, C.mut, { shadow: 0, wrap: A.w });
    const top = head.y + head.height + 10;

    creList(scene, c, { x: A.x, y: top, w: A.w, h: A.y + A.h - top }, allCres(), ticks, small, () => openMating(scene, { tab: 1 }), { full: true });
}

// 크레 목록 (끌어서 봄): 이름·개체 그림·헷·부모·부화일·성장 단계 + [둥지로] [놓아주기](확인 창).
// [내 크레] 탭과 뉴칼레도니아 숲의 모프별 목록(forestScreen.js)이 같이 쓴다.
// A = 목록 칸 { x, y, w, h }, list = view() 목록, reopen() = 바뀐 뒤 창을 다시 그리는 함수, o.full = 보관함 꽉 참 안내를 보일지
export function creList (scene, c, A, list, ticks, small, reopen, o = {})
{
    const top = A.y;
    const sv = scrollView(scene, c, A.x, top, A.w, A.h);
    const R = sv.c;
    const IW = small ? 150 : 130;
    const BW = small ? 220 : 150;
    const bh = tapSize(scene, 48);
    const TW = A.w - 14 - IW - BW - 48;
    let y = top;

    for (const v of list)
    {
        const g = scene.add.graphics();

        R.add(g);
        const tx = A.x + IW + 24;
        let ty = y + 10;
        const nt = scene.text(R, tx, ty, v.name, 18, C.ink, { shadow: 0, wrap: TW });
        const badge = v.inNest ? '둥지 크레' : v.founder ? '도감 크레' : null;

        ty = nt.y + nt.height + 4;
        if (v.custom) { const at = scene.text(R, tx, ty - 2, v.autoName, 13, C.mut, { shadow: 0, wrap: TW }); ty = at.y + at.height + 4; } // 지어 준 이름 아래 원래 이름
        if (badge) { const bt = scene.text(R, tx, ty, badge, 13, v.inNest ? C.amb : '#9fd0ff', { shadow: 0 }); ty = bt.y + bt.height + 4; }
        const mt = scene.text(R, tx, ty, `모프 ${v.traits.join(' · ') || '노멀'}`, 14, C.cream, { shadow: 0, wrap: TW });

        ty = mt.y + mt.height + 2;
        const ht = scene.text(R, tx, ty, v.hets.length ? hetLine(v) : '헷 없음', 14, v.hets.length ? PINK : C.mut, { shadow: 0, wrap: TW });

        ty = ht.y + ht.height + 2;
        const pt = scene.text(R, tx, ty, v.founder ? '부모 - (도감에서 얻은 크레)' : `부모 ${v.parName.join(' × ')}  ·  부화 ${dateStr(v.born)}`, 13, C.mut, { shadow: 0, wrap: TW });

        ty = pt.y + pt.height + 2;
        const gt = scene.text(R, tx, ty, `성장 ${growLine(v)}`, 14, v.adult ? '#9be36b' : C.ink, { shadow: 0, wrap: TW });

        ty = gt.y + gt.height;
        if (!v.adult && v.level === null)
        {
            const st0 = v.stage;

            ticks.push(() =>
            {
                if (!gt.active) return;
                const nv = view(v.id);

                if (!nv) return;
                if (nv.stage !== st0) { reopen(); return; } // 자랐으면 그림까지 다시
                gt.setText(`성장 ${growLine(nv)}`);
            });
        }

        // 오른쪽 버튼
        let by = y + 10;
        const bx = A.x + A.w - 14 - BW - 10;

        if (!v.inNest)
        {
            const nb = scene.button(bx, by, BW, bh, '둥지로', () =>
            {
                initSound(scene);
                const cur = allCres().find((o) => o.inNest);

                confirmBox(scene, c, {
                    title: '둥지 크레 바꾸기',
                    text: `${josa(v.name, '을')} 둥지 크레로 데려올까요?\n지금 둥지 크레(${cur ? cur.name : '-'})는 [내 크레]로 돌아가요. 레벨은 각자 멈춰 둔 곳부터 이어져요.${v.founder || v.level !== null ? '' : `\n처음 둥지에 오면 성체 Lv.${BATTLE.stages[BATTLE.stages.length - 2].upTo + 1}부터 키워요.`}`,
                    yes: '데려오기',
                    onYes: () =>
                    {
                        if (!moveToNest(v.id)) { sfx.no(); return; }
                        sfx.lvl();
                        if (scene.refreshBack) scene.refreshBack();
                        if (scene.toast) scene.toast(`${josa(v.name, '이')} 둥지 크레가 됐어요!`);
                        reopen();
                    }
                });
            }, { parent: R, size: 16, bg: 0x2e6a5a, color: '#ffffff', up: true });

            if (!canMoveToNest(v)) nb.setEnabled(false, v.adult ? '이미 둥지 크레예요' : '성체가 되면 데려올 수 있어요');
            by += bh + 8;
        }

        if (canRelease(v))
        {
            scene.button(bx, by, BW, bh, '놓아주기', () =>
            {
                initSound(scene);
                confirmBox(scene, c, {
                    title: '놓아주기',
                    text: `${josa(v.name, '을')} 숲으로 놓아줄까요?\n놓아준 크레는 다시 돌아오지 않아요.`,
                    yes: '놓아주기',
                    onYes: () =>
                    {
                        if (state.a === v.id) state.a = null;
                        if (state.b === v.id) state.b = null;
                        release(v.id);
                        if (scene.toast) scene.toast(`${josa(v.name, '을')} 놓아줬어요`);
                        reopen();
                    }
                });
            }, { parent: R, size: 16, bg: 0x6a2e2e, color: '#ffffff', up: true });
            by += bh + 8;
        }

        const rh = Math.max(110, ty + 10 - y, by + 2 - y);

        g.fillStyle(C.edge).fillRect(A.x, y, A.w - 14, rh);
        g.fillStyle(v.inNest ? 0x4a3a1a : CARD).fillRect(A.x + 3, y + 3, A.w - 20, rh - 6);
        g.fillStyle(0x221a13).fillRect(A.x + 10, y + 10, IW, rh - 20);
        fitImage(scene, R, iconKey(scene, v), A.x + 10 + IW / 2, y + rh / 2, IW - 12, rh - 32);
        y += rh + 8;
    }

    if (o.full && hatchedCount() >= STORAGE_MAX) scene.text(R, A.x, y, `보관함이 꽉 찼어요. 다 된 알은 놓아주기로 자리를 만들면 부화할 수 있어요.`, 14, '#ffb0a0', { shadow: 0, wrap: A.w - 20 });

    sv.done(y + 30);
}
