// 알 보너스 화면 (기획서 3장 "알 보너스"): 알 고르기 → 5번 톡톡(캔들링) → 부화 → 무료 스핀 → 총 보상.
// 규칙·숫자는 slot/eggLogic.js(egg.json), 이 파일은 그리기와 터치만 맡는다.
// 진행 상태는 전투 상태 S.egg에 둔다: { phase: 'wait'|'pick'|'spin'|'done', eggs, after, ... }
//   S.egg가 있는 동안 전투(벌레·딜러·스킬)는 멈춘다(Game.update). 'spin' 단계에서만 슬롯이 무료로 돌아간다.
// 알 그림: tools/ui-art/eggs.mjs (egg-모프, eggcrack-모프-1~4, eggtop-·eggbot-모프, 20×26)
import { FONT, FONT_BIG } from '../fonts';
import { fs, sceneH, tapSize, isSmall } from './uiKit';
import { sfx } from '../audio/sfx';
import { heroKey } from '../art/morphArt';
import { morphName } from '../morph/morphLogic';
import { EGG, eggChoices, rollRandom, anyRoll, spinScale } from '../slot/eggLogic';
import { TEST } from '../save';

const ROW_SC = 5; // 아래 줄 알 (100×130)
const RND_SC = 6; // 위 랜덤 알 (120×156)
const BIG_SC = 9; // 고른 알 (180×234)
const BABY_SC = 6; // 아기 크레
const CY = 320; // 고른 알이 놓이는 높이(가운데)
const ROW_Y = 455; // 아래 줄 알 가운데 높이
const ROW_GAP = 214; // 아래 줄 알 사이 간격 (손가락으로 누르기 쉽게 넓게)
const RND_Y = 178; // 랜덤 알 가운데 높이

const INK = '#f7eddb';
const MUT = '#b9a68a';
const AMB = '#ffc04a';

function txt (scene, parent, x, y, str, size, color, big = false)
{
    const t = scene.add.text(x, y, str, {
        fontFamily: big ? FONT_BIG : FONT, fontSize: `${fs(scene, size)}px`, color, align: 'center',
        stroke: '#000', strokeThickness: big ? 6 : 4
    }).setOrigin(0.5);

    parent.add(t);

    return t;
}

// 알 보너스 시작: "보너스!" 연출 → 잠깐 뒤 알 고르기. 전투는 지금부터 멈춘다.
// after = 알 보너스가 끝난 뒤 이어서 돌릴 무료 스핀(판 시작 무료 스핀 중에 알이 떴을 때)
export function startEggBonus (scene, eggs)
{
    const S = scene.S;

    S.egg = { phase: 'wait', eggs, after: S.fs };
    S.fs = 0;
    scene.jackpot('알 보너스!');
    scene.time.delayedCall(500, () => sfx.eggBonus()); // 잭팟 소리 뒤에 알이 굴러오는 소리
    scene.refreshHud();
    scene.time.delayedCall(1400, () => { if (scene.S === S && !S.over && S.egg) openEggPick(scene); });
}

// ---------- 알 고르기 + 캔들링 + 부화 ----------
export function openEggPick (scene)
{
    const S = scene.S;
    const E = S.egg;

    // 다른 창(스킬 카드 등)이 떠 있으면 닫힐 때까지 기다린다
    if (scene.modal) { scene.time.delayedCall(300, () => { if (scene.S === S && !S.over && S.egg === E) openEggPick(scene); }); return; }

    E.phase = 'pick';
    const c = scene.add.container(0, 0);
    // 뒤 막(터치를 받아 아래 화면이 눌리지 않게, 고른 뒤에는 화면 어디를 눌러도 "톡")
    const back = scene.add.rectangle(-2000, -2000, scene.L.W + 4000, sceneH(scene) + 4000, 0x0a081e, 0.93).setOrigin(0).setInteractive();
    // 가운데 기준. 태블릿처럼 화면이 720보다 높으면 위아래 가운데로
    const root = scene.add.container(Math.round(scene.L.W / 2), Math.round((sceneH(scene) - 720) / 2));
    // 작은 화면(폰)은 글씨가 커서 아래 줄 알 사이를 화면 폭에 맞춰 넓힌다
    const gap = isSmall(scene) ? Math.max(ROW_GAP, Math.min(290, Math.floor((scene.L.W - 60) / 5))) : ROW_GAP;

    c.add([ back, root ]);
    scene.modalLayer.add(c);
    scene.modal = c;

    const scale = spinScale(E.eggs);
    const small = isSmall(scene); // 글씨가 커지는 작은 화면: 제목 두 줄을 조금 위로 (랜덤 알 테두리와 겹치지 않게)
    const title = txt(scene, root, 0, small ? 28 : 40, '알 보너스! 알을 하나 골라요', 32, AMB, true);
    const sub = txt(scene, root, 0, small ? 66 : 80, scale > 1 ? `알 ${E.eggs}개라서 무료 스핀 횟수 ×${scale}!` : '횟수가 많으면 딜러가 많이, 배율이 크면 골드·먹이가 많이 나와요', 15, scale > 1 ? '#9be36b' : MUT);
    const hint = txt(scene, root, 0, 690, '알을 눌러 골라요 · ← → 키로 옮기고 스페이스바로 골라도 돼요', 14, MUT);

    // 고를 수 있는 것: 0 = 랜덤 알, 1~5 = 아래 줄
    const items = [ { id: 'random', random: true, x: 0, y: RND_Y, sc: RND_SC } ]
        .concat(eggChoices(E.eggs).map((e, i) => ({ ...e, x: (i - 2) * gap, y: ROW_Y, sc: ROW_SC })));
    const hl = scene.add.graphics();

    root.add(hl);

    for (const it of items)
    {
        it.img = scene.add.image(it.x, it.y, 'egg-' + it.id).setScale(it.sc);
        const ly = it.y + 13 * it.sc + 16;
        // 줄 간격은 글씨 크기에 맞춘다 (폰에서 글씨가 커져도 겹치지 않게). 랜덤 알 글은 알 오른쪽에 왼쪽 맞춤
        const rx = it.x + 13 * it.sc + 24;
        const r1 = fs(scene, 22);
        const r2 = fs(scene, 20);

        it.labels = it.random
            ? [ txt(scene, root, rx, it.y - r1, '랜덤 알', 22, '#d9c6ff'), txt(scene, root, rx, it.y + 6, '?회 × ?배', 20, INK), txt(scene, root, rx, it.y + 12 + r2, `알비노가 나올 수도…`, 13, MUT) ]
            : [ txt(scene, root, it.x, ly, `${it.name} 알`, 16, MUT), txt(scene, root, it.x, ly + Math.max(26, fs(scene, 16) / 2 + fs(scene, 22) / 2 + 8), `${it.spins}회 × ${it.mult}배`, 22, INK) ];
        if (it.random) it.labels.forEach((t) => t.setOrigin(0, 0.5));
        root.add(it.img);
        // 누르는 영역: 그림보다 넉넉하게 (폰에서 손가락으로)
        const zw = it.random ? 300 : gap - 14;
        const zh = it.random ? 200 : 13 * it.sc * 2 + 80;
        const zone = scene.add.zone(it.random ? it.x + 70 : it.x, it.random ? it.y : it.y + 30, zw, zh).setInteractive();

        root.add(zone);
        it.zone = zone;
        zone.on('pointerover', () => { if (ui.phase === 'pick') { ui.cursor = items.indexOf(it); drawHl(); } });
        zone.on('pointerdown', () => choose(items.indexOf(it)));
    }

    const ui = { phase: 'pick', cursor: 0, n: 0 };

    scene.eggUi = ui;

    function drawHl ()
    {
        hl.clear();
        if (ui.phase !== 'pick') return;
        const it = items[ui.cursor];
        const w = 20 * it.sc + 24;
        const h = 26 * it.sc + 24;

        hl.lineStyle(4, 0xffc04a).strokeRect(it.x - w / 2, it.y - h / 2, w, h);
    }

    drawHl();
    // 알이 살짝 숨쉬듯 흔들림
    items.forEach((it, i) => scene.tweens.add({ targets: it.img, angle: { from: -3, to: 3 }, duration: 700 + i * 60, yoyo: true, repeat: -1, ease: 'Sine.InOut' }));

    // 고른 알 + 캔들링 겹(빛·속 그림자·금)
    let sel = null;
    let glow = null;
    let shadow = null;
    let crack = null;
    let counter = null;
    let rollT = null;

    function choose (i)
    {
        if (ui.phase !== 'pick') return;
        ui.phase = 'move';
        sel = items[i];
        sfx.place();
        drawHl();

        for (const it of items)
        {
            scene.tweens.killTweensOf(it.img);
            it.zone.disableInteractive();
            scene.tweens.add({ targets: it.labels, alpha: 0, duration: 200 });
            if (it !== sel) scene.tweens.add({ targets: it.img, alpha: 0, duration: 200 });
        }

        sel.img.setAngle(0);
        title.setText(sel.random ? '랜덤 알!' : `${sel.name} 알 · ${sel.spins}회 × ${sel.mult}배`);
        sub.setText(`알을 ${EGG.taps}번 톡톡 두드려 깨요!`).setColor(INK);
        hint.setText('화면 어디든 눌러요 · 스페이스바도 돼요');

        scene.tweens.add({
            targets: sel.img, x: 0, y: CY, scale: BIG_SC, duration: 450, ease: 'Back.Out',
            onComplete: () =>
            {
                // 캔들링: 알 속을 비추는 빛(더하기 섞기) + 아기 크레 그림자 + 금
                glow = scene.add.graphics().setBlendMode('ADD').setAlpha(0);
                glow.fillStyle(0xffd27a, 0.7).fillEllipse(0, CY + 12, 20 * BIG_SC * 0.62, 26 * BIG_SC * 0.56);
                glow.fillStyle(0xfff0c0, 0.8).fillEllipse(0, CY + 12, 20 * BIG_SC * 0.32, 26 * BIG_SC * 0.3);
                shadow = scene.add.image(0, CY + 24, heroKey(sel.random ? 'normal' : sel.morph, 0, 0, 0)).setScale(4).setAlpha(0);
                shadow.setTint(0x3a1d08);
                crack = scene.add.image(0, CY, `eggcrack-${sel.id}-1`).setScale(BIG_SC).setVisible(false);
                root.add([ shadow, glow, crack ]);
                counter = txt(scene, root, 0, CY + 26 * BIG_SC / 2 + 40, `톡! 0 / ${EGG.taps}`, 26, AMB, true);
                ui.phase = 'tap';
                // 고른 뒤에는 화면 어디를 눌러도 톡
                back.on('pointerdown', () => tap());
                sel.img.setInteractive().on('pointerdown', () => tap());
            }
        });
    }

    // 톡: 1~(taps-1)번째는 캔들링 + 금, 마지막에 부화
    function tap ()
    {
        if (ui.phase !== 'tap') return;
        ui.n++;
        counter.setText(`톡! ${ui.n} / ${EGG.taps}`);
        const pieces = [ sel.img, crack ];

        scene.tweens.killTweensOf(pieces);
        pieces.forEach((p) => { p.x = 0; p.setScale(BIG_SC); });
        scene.tweens.add({ targets: pieces, x: { from: -10, to: 10 }, duration: 45, yoyo: true, repeat: 2, onComplete: () => pieces.forEach((p) => { p.x = 0; }) });
        scene.tweens.add({ targets: pieces, scale: BIG_SC * 1.06, duration: 80, yoyo: true });

        if (ui.n < EGG.taps)
        {
            sfx.egg();
            // 빛이 번쩍 비쳤다가, 두드릴수록 더 밝게 남는다
            const rest = 0.06 + 0.06 * ui.n;

            scene.tweens.killTweensOf([ glow, shadow ]);
            glow.setAlpha(0.6);
            scene.tweens.add({ targets: glow, alpha: rest, duration: 600 });
            if (!sel.random)
            {
                shadow.setAlpha(0.6);
                scene.tweens.add({ targets: shadow, alpha: 0.15 + 0.05 * ui.n, duration: 600 });
            }

            const k = Math.min(4, Math.ceil(ui.n * 4 / (EGG.taps - 1)));

            crack.setTexture(`eggcrack-${sel.id}-${k}`).setVisible(true);

            return;
        }

        ui.phase = 'hatch';
        glow.setAlpha(0.8);
        sfx.sparkle();

        if (!sel.random) { hatch({ spins: sel.spins, mult: sel.mult, morph: sel.morph, albino: false }); return; }

        // 랜덤 알: 결과를 먼저 정하고, 횟수 × 배율이 슬롯처럼 돌다가 멈춘다
        const res = rollRandom(E.eggs);

        if (TEST.eggAlbino) Object.assign(res, { spins: Math.ceil(EGG.albino.spins * scale), mult: EGG.albino.mult, morph: EGG.albino.morph, albino: true });
        counter.setText('?회 × ?배');
        let step = 0;
        const STEPS = 22;
        const next = () =>
        {
            step++;
            if (step >= STEPS)
            {
                counter.setText(`${res.spins}회 × ${res.mult}배`).setColor(res.albino ? '#ff5a6a' : AMB);
                scene.tweens.add({ targets: counter, scale: { from: 1.5, to: 1 }, duration: 300, ease: 'Back.Out' });
                sfx.win();
                rollT = scene.time.delayedCall(450, () => hatch(res));

                return;
            }

            const r = anyRoll();

            counter.setText(`${Math.ceil(r.spins * scale)}회 × ${r.mult}배`);
            sfx.tick();
            scene.tweens.add({ targets: [ sel.img, crack ], x: { from: -4, to: 4 }, duration: 30, yoyo: true, onComplete: () => { sel.img.x = 0; crack.x = 0; } });
            rollT = scene.time.delayedCall(45 + step * step * 0.35, next);
        };

        next();
    }

    // 부화: 껍데기가 위·아래로 갈라지고 아기 크레가 뿅
    function hatch (res)
    {
        ui.phase = 'hatched';
        ui.res = res;
        [ sel.img, crack, shadow ].forEach((o) => o.setVisible(false));
        scene.tweens.add({ targets: glow, alpha: 0, duration: 500 });

        const top = scene.add.image(0, CY, 'eggtop-' + sel.id).setScale(BIG_SC);
        const bot = scene.add.image(0, CY, 'eggbot-' + sel.id).setScale(BIG_SC);

        root.add([ bot, top ]);
        scene.tweens.add({ targets: top, x: -130, y: CY - 170, angle: -50, alpha: 0, duration: 800, ease: 'Quad.Out' });
        scene.tweens.add({ targets: bot, y: CY + 40, alpha: 0, delay: 350, duration: 650 });

        // 반짝이 조각
        for (let i = 0; i < 16; i++)
        {
            const a = i / 16 * Math.PI * 2;
            const p = scene.add.rectangle(0, CY, 8, 8, i % 2 ? 0xffe066 : 0xffffff);

            root.add(p);
            scene.tweens.add({ targets: p, x: Math.cos(a) * 220, y: CY + Math.sin(a) * 170, alpha: 0, duration: 750, ease: 'Quad.Out', onComplete: () => p.destroy() });
        }

        const baby = scene.add.image(0, CY + 60, heroKey(res.morph, 0, 0, 0)).setOrigin(0.5, 1).setScale(0);

        root.add(baby);
        scene.tweens.add({ targets: baby, scale: BABY_SC, duration: 380, ease: 'Back.Out' });
        scene.tweens.add({ targets: baby, y: CY - 10, duration: 260, yoyo: true, ease: 'Quad.Out' });
        // 숨쉬기(대기 0·1)
        let f = 0;

        scene.time.addEvent({ delay: 380, loop: true, callback: () => { if (baby.active) baby.setTexture(heroKey(res.morph, 0, 0, (f = 1 - f))); } });

        sfx.drop();
        scene.time.delayedCall(200, () => sfx.win());
        title.setText(`${morphName(res.morph)}!`).setColor(res.albino ? '#ffffff' : AMB);
        scene.tweens.add({ targets: title, scale: { from: 1.6, to: 1 }, duration: 350, ease: 'Back.Out' });
        sub.setText(`무료 스핀 ${res.spins}회 · 골드·먹이 ×${res.mult}`).setColor(INK);
        counter.setText(`${res.spins}회 × ${res.mult}배`);
        hint.setText('곧 무료 스핀이 저절로 돌아가요');

        if (res.albino) albinoFx(baby);

        scene.time.delayedCall(res.albino ? 3600 : 1900, () => startSpins(res));
    }

    // 알비노: 화면 전체가 하얗게 번쩍 + 빨간 눈 반짝임 + "알비노!!"
    function albinoFx (baby)
    {
        const white = scene.add.rectangle(-2000, -2000, scene.L.W + 4000, sceneH(scene) + 4000, 0xffffff, 1).setOrigin(0);

        c.add(white);
        scene.tweens.add({ targets: white, alpha: 0, duration: 1400, ease: 'Quad.In', onComplete: () => white.destroy() });
        scene.shake();
        sfx.jackpot();

        const big = txt(scene, root, 0, CY - 150, '알비노!!', 72, '#ff4a5a', true).setAlpha(0);

        scene.tweens.add({ targets: big, alpha: 1, scale: { from: 0.3, to: 1.1 }, duration: 500, delay: 300, ease: 'Back.Out' });
        scene.tweens.add({ targets: big, scale: 1.2, duration: 300, delay: 800, yoyo: true, repeat: -1 });

        // 빨간 눈 찾기: 아기 크레 그림에서 빨간 칸
        const key = baby.texture.key;
        const src = scene.textures.get(key).getSourceImage();
        let eye = null;

        try
        {
            for (let y = 0; y < src.height && !eye; y++) for (let x = 0; x < src.width && !eye; x++)
            {
                const p = scene.textures.getPixel(x, y, key);

                if (p && p.alpha > 0 && p.red > 150 && p.green < 90 && p.blue < 90) eye = { x, y };
            }
        }
        catch (e) { /* 못 찾으면 대략 머리 자리 */ }

        if (!eye) eye = { x: Math.round(src.width * 0.75), y: Math.round(src.height * 0.3) };
        const ex = (eye.x + 0.5 - src.width / 2) * BABY_SC;
        const spark = scene.add.graphics();

        spark.fillStyle(0xffffff).fillRect(-3, -3, 6, 6);
        spark.fillStyle(0xff3040).fillRect(-12, -2, 8, 4).fillRect(4, -2, 8, 4).fillRect(-2, -12, 4, 8).fillRect(-2, 4, 4, 8);
        root.add(spark);
        spark.setAlpha(0);
        // 아기가 뿅 튀어 오른 뒤의 자리에 맞춘다 (origin 0.5, 1)
        scene.time.delayedCall(650, () =>
        {
            spark.setPosition(ex, baby.y - (src.height - eye.y - 0.5) * BABY_SC);
            scene.tweens.add({ targets: spark, alpha: { from: 0, to: 1 }, scale: { from: 0.4, to: 1.4 }, duration: 260, yoyo: true, repeat: -1 });
        });
    }

    // 무료 스핀 시작: 창을 닫고 알 보너스 무료 스핀으로
    function startSpins (res)
    {
        if (scene.S !== S || S.over || S.egg !== E || ui.phase === 'closed') return;
        ui.phase = 'closed';
        if (rollT) rollT.remove();
        Object.assign(E, { phase: 'spin', base: res.spins, spins: res.spins, mult: res.mult, morph: res.morph, albino: res.albino, random: !!sel.random, gold: 0, food: 0, dealers: 0 });
        S.fs = res.spins;
        S.fsMult = res.mult;
        S.fsGold = 0;
        scene.eggUi = null;
        scene.closeModal();
        scene.showBanner(`무료 스핀 ${res.spins}회 · 보상 ×${res.mult}`);
        scene.refreshHud();
    }

    // 키보드(스페이스바·화살표)
    ui.key = () => { if (ui.phase === 'pick') choose(ui.cursor); else tap(); };
    ui.move = (d) => { if (ui.phase !== 'pick') return; ui.cursor = (ui.cursor + d + items.length) % items.length; drawHl(); sfx.tick(); };
}

// ---------- 무료 스핀이 다 끝난 뒤: 총 보상 ----------
export function openEggSummary (scene)
{
    const S = scene.S;
    const E = S.egg;

    if (!E || scene.modal) return;
    E.phase = 'done';
    const bh = tapSize(scene, 56); // 버튼 높이 (손가락 크기)
    const MW = isSmall(scene) ? 720 : 540;
    const m = scene.openModal(MW, 304 + bh);
    const cx = m.x + MW / 2;
    const lines = [
        [ `${E.random ? `랜덤 알 → ${morphName(E.morph)}` : `${morphName(E.morph)} 알`} · ${E.spins}회 × ${E.mult}배`, MUT, 16 ],
        [ `골드 +${E.gold}`, '#ffe066', 26 ],
        [ `먹이 +${E.food}  (판이 끝나면 크레 경험치)`, '#9be36b', 18 ],
        [ `딜러 ${E.dealers}마리 소환`, INK, 18 ]
    ];

    txt(scene, m.c, cx, m.y + 48, '알 보너스 끝!', 32, AMB, true);
    lines.forEach(([ s, col, size ], i) => txt(scene, m.c, cx, m.y + 100 + i * 42, s, size, col));

    const done = () =>
    {
        if (scene.S !== S || S.egg !== E) return;
        S.egg = null;
        S.fsMult = 1;
        S.fs = E.after || 0;
        scene.eggUi = null;
        scene.closeModal();
        scene.showBanner('전투 다시 시작!');
        scene.refreshHud();
    };

    scene.button(cx - 150, m.y + 280, 300, bh, '전투로 돌아가기', done, { parent: m.c, size: 18, grad: [ 0xffd36b, 0xe09b1d ], color: '#2a1700' });
    scene.eggUi = { key: done };
    sfx.win();
}
