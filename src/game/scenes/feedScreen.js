// 먹이주기 창 (기획서 10.7, 10.2-1): 둥지 슈퍼푸드나 둥지 골드로 크레에게 먹이를 주고 다음 판 버프 1개를 받는다.
// 둥지 씬이 띄운다(text·button·openModal·closeModal 도구 사용, prepScreen.js와 같은 방식).
// 버프 표시 칩(buffChip·buffChipRow)은 둥지·출발 준비 창·게임 화면이 같이 쓴다.
// 규칙·숫자는 feed/feedLogic.js와 src/data/feed.json에 있다. 여기서는 그리기와 연출만 한다.
import { initSound, sfx } from '../audio/sfx';
import { SV, need, stageName, stageIndex } from '../save';
import { heroKey } from '../art/morphArt';
import { gainLine } from '../morph/collection';
import { FONT } from '../fonts';
import { C, fs, isSmall, sceneH, tapSize } from './uiKit';
import { josa } from '../josa';
import BATTLE from '../../data/battle.json';
import { KINDS, MAX_BUFFS, BUFF, GRADE, buffList, buffDesc, groupBuffs, canFeed, feedOdds, feed } from '../feed/feedLogic';

const num = (hex) => parseInt(hex.slice(1), 16);

// ---------- 버프 칩: [아이콘 | 설명] 한 칸 ----------
// 반환: 칩 컨테이너(c.chipW = 폭). onTap이 있으면 눌렀을 때 부름
export function buffChip (scene, id, n, opts = {})
{
    const b = BUFF[id];
    const g = GRADE[b.grade];
    const h = opts.h || 40;
    const size = opts.size || 14;
    const c = scene.add.container(0, 0);
    const bg = scene.add.graphics();
    const ic = scene.add.image(6, h / 2, 'buff-' + id).setOrigin(0, 0.5);

    ic.setScale(Math.max(1, Math.floor((h - 8) / ic.height)));

    // iconOnly = 자리가 아주 좁을 때 아이콘(+ 겹친 수)만. 같은 버프 여러 개는 칩 하나로 묶고(효과는 더한 값) 어느 모양이든 "×2"를 붙인다
    // (긴 설명에 ×가 없으면 버프 3/3인데 칩이 2개라 하나가 빠진 것처럼 보였다)
    const many = n > 1 ? ` ×${n}` : '';
    const label = opts.iconOnly ? many.trim() : opts.short ? `${b.name}${many}` : `${buffDesc(id, n)}${many}`;
    const t = scene.add.text(6 + ic.displayWidth + 8, h / 2, label, { fontFamily: FONT, fontSize: `${fs(scene, size)}px`, color: C.ink }).setOrigin(0, 0.5);
    const w = label ? Math.ceil(t.x + t.width + 10) : Math.ceil(6 + ic.displayWidth + 6);

    bg.fillStyle(C.edge, opts.alpha ?? 1).fillRect(0, 0, w, h);
    bg.fillStyle(0x2b2119, opts.alpha ?? 1).fillRect(2, 2, w - 4, h - 4);
    bg.fillStyle(num(g.color)).fillRect(2, h - 5, w - 4, 3);
    c.add([ bg, ic, t ]);
    c.chipW = w; // (w·h라는 이름은 Phaser가 쓰는 값이라 피함)
    c.chipH = h;

    if (opts.onTap)
    {
        const z = scene.add.zone(0, 0, w, h).setOrigin(0).setInteractive();

        z.on('pointerdown', () => opts.onTap(id, n));
        c.add(z);
    }

    return c;
}

// 지금 걸린 버프를 한 줄로 (layer에 넣음). 버프가 없으면 empty 문구. 반환 = 마지막 x
export function buffChipRow (scene, layer, x, y, opts = {})
{
    const groups = groupBuffs(opts.ids || buffList());
    const maxW = opts.maxW || 9999;
    let cx = x;

    if (!groups.length)
    {
        if (opts.empty)
        {
            const t = scene.add.text(x + (opts.plate ? 12 : 0), y + (opts.h || 40) / 2, opts.empty, { fontFamily: FONT, fontSize: `${fs(scene, 14)}px`, color: opts.plate ? C.cream : C.mut }).setOrigin(0, 0.5);

            // plate = 잔디·바닥 그림 위에 놓일 때: 글자 뒤에 어두운 판을 깔아 읽히게 (둥지 크레 판)
            if (opts.plate)
            {
                const ph = Math.max(t.height + 10, Math.min(opts.h || 40, t.height + 16));

                layer.add(scene.add.rectangle(x, t.y, Math.min(t.width + 24, maxW), ph, 0x0b0705, 0.8).setOrigin(0, 0.5).setStrokeStyle(2, 0x5c4632, 0.9));
            }
            layer.add(t);
        }

        return x;
    }

    // 버프가 서로 다른 종류로 3개여도 칩이 모두 보이게: 다 들어가면 긴 설명, 아니면 모두 짧은 이름, 그래도 넘치면 아이콘만
    // (예전에는 칩마다 따로 줄여서, 넘친 마지막 칩이 [출격] 버튼 밑으로 들어가 안 보였다)
    const GAP = 8;
    const build = (o) => groups.map((gr) => buffChip(scene, gr.id, gr.n, { ...opts, ...o }));
    const total = (list) => list.reduce((a, ch) => a + ch.chipW, 0) + GAP * (list.length - 1);
    let chips = build({});

    for (const o of opts.short ? [ { iconOnly: true } ] : [ { short: true }, { iconOnly: true } ])
    {
        if (total(chips) <= maxW) break;
        chips.forEach((ch) => ch.destroy());
        chips = build(o);
    }

    for (const chip of chips)
    {
        chip.setPosition(cx, y);
        layer.add(chip);
        cx += chip.chipW + GAP;
    }

    return cx;
}

// ---------- 먹이주기 창 ----------
const MW = 1120;
const MH = 620;

// anim = 방금 먹인 결과(연출용). 창을 다시 그릴 때 넘긴다
export function openFeed (scene, anim = null)
{
    if (scene.modal) { scene.modal.destroy(); scene.modal = null; } // 창만 갈아 끼움

    // 작은 화면(폰)은 글씨가 커서 창을 화면에 맞춰 크게, 칸·버튼도 글씨에 맞춰 높게
    const small = isSmall(scene);
    const W = small ? Math.min(1500, scene.L.W - 40) : Math.min(MW, scene.L.W - 24);
    const H = small ? Math.min(sceneH(scene) - 16, 704) : MH;
    const m = scene.openModal(W, H);
    const c = m.c;
    const list = buffList();
    const xb = tapSize(scene, 64); // 닫기 버튼 높이

    scene.text(c, m.x + 32, m.y + 24, '먹이주기', 28, C.amb, { big: true });
    const sub = scene.text(c, m.x + 32, m.y + (small ? 24 + 40 : 66), '먹이를 주면 다음 판에만 쓰이는 버프 1개를 받아요. 판이 시작되면 모두 쓰여요.', 14, C.mut, { shadow: 0, wrap: W - 64 - (small ? 180 : 0) });

    // 지갑 (오른쪽 위)
    const wt = scene.text(c, m.x + W - 200, m.y + 30, `둥지 골드 ${SV.nestGold.toLocaleString()}`, 18, C.amb, { shadow: 0 }).setOrigin(1, 0);

    scene.text(c, wt.x - wt.width - 24, m.y + 30, `둥지 슈퍼푸드 ${SV.nestSf.toLocaleString()}`, 18, '#ff8fc0', { shadow: 0 }).setOrigin(1, 0);
    scene.button(m.x + W - 32 - 150, m.y + 18, 150, xb, '닫기', () => scene.closeModal(), { parent: c, size: 18 });

    // ----- 왼쪽: 크레 -----
    const LW = 340;
    const lx = m.x + 32;
    const ly = Math.max(m.y + 100, sub.y + sub.height + 12, m.y + 18 + xb + 10);
    const LH = 360;
    const g = scene.add.graphics();

    c.add(g);
    g.fillStyle(C.edge).fillRect(lx, ly, LW, LH);
    g.fillGradientStyle(0x2f3a22, 0x2f3a22, 0x2b2119, 0x2b2119, 1).fillRect(lx + 3, ly + 3, LW - 6, LH - 6);

    const floorY = ly + LH - 90;
    const hero = scene.add.image(lx + LW / 2, floorY, heroKey(SV.morph, stageIndex(SV.lv), 0, 0)).setOrigin(0.5, 1);
    // 크기는 예전처럼 도감 그림 칸으로 정하고, 그림은 둥지와 같은 둥지 크레 그림(입은 옷·개체 무늬 그대로, 기획서 10.22)
    const sc = Math.max(1, Math.floor(Math.min((LW - 60) / hero.width, (LH - 140) / hero.height)));

    if (scene.heroTex) hero.setTexture(scene.heroTex(stageIndex(SV.lv), 0));

    g.fillStyle(0x000000, 0.25).fillEllipse(lx + LW / 2, floorY, LW * 0.6, 20);
    hero.setScale(sc);
    c.add(hero);

    const bob = scene.tweens.add({ targets: hero, y: floorY - 6, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // 레벨·경험치
    const max = SV.lv >= BATTLE.levels.max;
    const p = max ? 1 : Math.min(1, SV.exp / need(SV.lv));
    const bx = lx + 20;
    const by = ly + LH - 64;
    const bw = LW - 40;

    scene.text(c, bx, by - 6, `크레 Lv.${SV.lv} · ${stageName(SV.lv)}`, 16, C.ink, { shadow: 0 }).setOrigin(0, 1);
    g.fillStyle(C.edge).fillRect(bx, by + 4, bw, 22);
    g.fillStyle(0x3b2c20).fillRect(bx + 2, by + 6, bw - 4, 18);
    g.fillStyle(0x9be36b).fillRect(bx + 2, by + 6, Math.round((bw - 4) * p), 18);
    scene.text(c, bx + bw / 2, by + 15, max ? '최고 레벨!' : `경험치 ${Math.floor(SV.exp)} / ${need(SV.lv)}`, 13, C.ink, { shadow: 1 }).setOrigin(0.5);

    // ----- 오른쪽: 버프 칸 3개 -----
    const rx = lx + LW + 24;
    const RW = m.x + W - 32 - rx;
    const SH = small ? Math.max(76, fs(scene, 18) + fs(scene, 15) + 30) : 76; // 버프 칸 높이 (이름 줄 + 설명 줄)
    let y = ly;

    const ht = scene.text(c, rx, y, `다음 판 버프  ${list.length} / ${MAX_BUFFS}`, 18, C.amb, { shadow: 0 });

    scene.text(c, rx + RW, y + 2, '같은 버프는 효과가 더해져요', 13, C.mut, { shadow: 0 }).setOrigin(1, 0);
    y += Math.max(32, ht.height + 8);

    const reveal = anim ? list.length - 1 : -1;
    let revealCard = null;

    for (let i = 0; i < MAX_BUFFS; i++)
    {
        const sy = y + i * (SH + 8);
        const id = list[i];
        const card = scene.add.container(rx + RW / 2, sy + SH / 2);
        const cg = scene.add.graphics();

        card.add(cg);
        c.add(card);
        cg.fillStyle(C.edge).fillRect(-RW / 2, -SH / 2, RW, SH);

        if (!id)
        {
            cg.fillStyle(0x1d150f).fillRect(-RW / 2 + 3, -SH / 2 + 3, RW - 6, SH - 6);
            card.add(scene.add.text(0, 0, '빈 칸', { fontFamily: FONT, fontSize: `${fs(scene, 15)}px`, color: '#6e5d4a' }).setOrigin(0.5));
            continue;
        }

        const B = BUFF[id];
        const G = GRADE[B.grade];

        cg.fillStyle(0x3b2c20).fillRect(-RW / 2 + 3, -SH / 2 + 3, RW - 6, SH - 6);
        cg.fillStyle(num(G.color)).fillRect(-RW / 2 + 3, -SH / 2 + 3, 8, SH - 6);

        const ic = scene.add.image(-RW / 2 + 22, 0, 'buff-' + id).setOrigin(0, 0.5).setScale(3);
        const tagT = scene.add.text(0, 0, G.name, { fontFamily: FONT, fontSize: `${fs(scene, 13)}px`, color: '#1a120c' }).setOrigin(0.5);
        const tagW = tagT.width + 16;
        const tagH = Math.max(24, tagT.height + 4);
        const tx = -RW / 2 + 22 + ic.displayWidth + 16;
        const ny = -SH / 2 + 10 + tagH / 2; // 이름 줄 가운데

        cg.fillStyle(C.edge).fillRect(tx, -SH / 2 + 10, tagW, tagH);
        cg.fillStyle(num(G.color)).fillRect(tx + 2, -SH / 2 + 12, tagW - 4, tagH - 4);
        tagT.setPosition(tx + tagW / 2, ny);
        card.add([ ic, tagT,
            scene.add.text(tx + tagW + 10, ny, B.name, { fontFamily: FONT, fontSize: `${fs(scene, 18)}px`, color: C.ink }).setOrigin(0, 0.5),
            scene.add.text(tx, SH / 2 - 8, buffDesc(id), { fontFamily: FONT, fontSize: `${fs(scene, 15)}px`, color: C.cream }).setOrigin(0, 1)
        ]);

        if (i === reveal) revealCard = card;
    }

    y += MAX_BUFFS * (SH + 8) + 6;

    // ----- 먹이 버튼 2개 -----
    const BW = Math.floor((RW - 16) / 2);
    const subOf = (kind) => `${kind === 'sf' ? '둥지 슈퍼푸드' : '둥지 골드'} ${KINDS[kind].cost} · ${KINDS[kind].grades.map((gid) => GRADE[gid].name).join('·')} 버프 · 경험치 +${KINDS[kind].exp}`;
    const subStyle = (kind) => ({ fontFamily: FONT, fontSize: `${fs(scene, 12)}px`, color: kind === 'sf' ? '#ffd6ea' : '#5a3300', align: 'center',
        wordWrap: small ? { width: BW - 16, useAdvancedWrap: true } : undefined });
    // 작은 화면: 버튼 이름 + 설명(줄 바꿈된 실제 높이)이 들어가게 버튼 높이를 잰다 (두 버튼 중 높은 쪽)
    const NH = fs(scene, 20) + 4; // 버튼 이름 한 줄 높이
    const subH = small ? Math.max(...[ 'sf', 'gold' ].map((k) => { const t = scene.add.text(0, 0, subOf(k), subStyle(k)); const h = t.height; t.destroy(); return h; })) : 0;
    const BH = small ? Math.max(80, 10 + NH + 4 + subH + 10) : 80;
    const btns = [];

    [ 'sf', 'gold' ].forEach((kind, i) =>
    {
        const chk = canFeed(kind);
        const x = rx + i * (BW + 16);
        const label = kind === 'sf' ? '슈퍼푸드로 먹이기' : '골드로 먹이기';
        const sub = subOf(kind);
        // 버튼 이름 자리(ty)는 버튼에 넘긴다(누를 때 다시 그려도 같은 자리)
        const ty = small ? 10 + NH / 2 : BH / 2 - 12;
        const b = scene.button(x, y, BW, BH, label, () => doFeed(kind), {
            parent: c, size: 20, ty, ...(kind === 'sf' ? { color: '#ffffff', bg: 0x7a2e5a } : { color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ] })
        });

        if (small) b.c.add(scene.add.text(BW / 2, 10 + NH + 4, sub, subStyle(kind)).setOrigin(0.5, 0));
        else b.c.add(scene.add.text(BW / 2, BH / 2 + 18, sub, subStyle(kind)).setOrigin(0.5));
        b.setEnabled(chk.ok, chk.why);
        btns.push({ b, ok: chk.ok, why: chk.why });

        if (!chk.ok) scene.text(c, x + BW / 2, y + BH + 6, chk.why, 12, '#ff9a8a', { shadow: 0, align: 'center', wrap: BW }).setOrigin(0.5, 0);
    });

    // 확률 공개 (자세한 표는 설명서 > 확률 정보 > 먹이주기)
    const oddsLine = (kind) =>
    {
        const seen = new Map();

        for (const r of feedOdds(kind)) seen.set(r.grade.name, r.gradeChance);

        return [ ...seen ].map(([ n, v ]) => `${n} ${+v.toFixed(1)}%`).join(' · ');
    };

    scene.text(c, m.x + 32, m.y + H - (small ? 14 : 44), `확률 · 슈퍼푸드: ${oddsLine('sf')}  /  골드: ${oddsLine('gold')}  ·  같은 등급 안에서는 똑같이 나눠요. 버프별 확률은 설명서 > 확률 정보 > 먹이주기`, 12, C.mut, { shadow: 0, wrap: W - 64 }).setOrigin(0, small ? 1 : 0);

    // ----- 연출 -----
    let busy = false;

    function doFeed (kind)
    {
        initSound(scene);
        if (busy) return;

        const r = feed(kind);

        if (!r.ok) { sfx.no(); return; }

        if (scene.refreshBack) scene.refreshBack(); // 창 뒤 둥지 화면의 지갑·버프도 바로 바꿈

        openFeed(scene, r); // 새 버프가 들어간 모습으로 다시 그리고, 그 창에서 연출
    }

    if (!anim) return;

    // 먹는 동안은 버튼을 막음
    busy = true;
    for (const x of btns) x.b.setEnabled(false);
    if (revealCard) revealCard.setScale(0, 1);

    // 1) 크레가 먹음: 냠냠 흔들림 + 하트
    bob.pause();
    hero.y = floorY;
    sfx.slurp();
    scene.tweens.add({ targets: hero, scaleX: sc * 1.12, scaleY: sc * 0.9, duration: 90, yoyo: true, repeat: 3, onRepeat: () => sfx.chew() });
    scene.tweens.add({ targets: hero, x: hero.x + 6, duration: 60, yoyo: true, repeat: 5 });

    for (let i = 0; i < 6; i++) heart(scene, c, lx + LW / 2 + (Math.random() - 0.5) * 160, floorY - hero.displayHeight * 0.6, i * 90);

    // 경험치 글자
    const xt = scene.text(c, lx + LW / 2, floorY - hero.displayHeight - 10, `경험치 +${anim.exp}${anim.after > anim.before ? '  레벨 업!' : ''}`, 18, '#9be36b', { shadow: 2 }).setOrigin(0.5, 1);

    scene.tweens.add({ targets: xt, y: xt.y - 30, alpha: { from: 1, to: 0 }, delay: 700, duration: 900 });

    // 2) 버프 카드가 "팡" 뒤집힘
    scene.time.delayedCall(700, () =>
    {
        if (!c.scene) return;
        bob.resume();

        const B = BUFF[anim.id];
        const G = GRADE[B.grade];

        if (revealCard)
        {
            scene.tweens.add({ targets: revealCard, scaleX: 1, duration: 220, ease: 'Back.easeOut' });

            const fl = scene.add.rectangle(revealCard.x, revealCard.y, RW, SH, 0xffffff).setAlpha(0.8);

            c.add(fl);
            scene.tweens.add({ targets: fl, alpha: 0, scaleX: 1.08, scaleY: 1.3, duration: 380, onComplete: () => fl.destroy() });
        }

        if (G.rank >= 2) { sfx.jackpot(); scene.cameras.main.shake(300, 0.005); }
        else if (G.rank === 1) sfx.sparkle();
        else sfx.win();

        // 받은 버프 큰 글자
        const big = scene.text(c, m.x + W / 2, m.y + H / 2, `${G.name}! ${B.name}`, 44, G.color, { big: true, shadow: 4 }).setOrigin(0.5).setScale(0.3);

        scene.tweens.add({ targets: big, scale: 1, duration: 260, ease: 'Back.easeOut' });
        scene.tweens.add({ targets: big, alpha: 0, y: big.y - 30, delay: 1100, duration: 400, onComplete: () => big.destroy() });

        // 먹이로 성장했으면 함께 알림 (수집 보너스 도장·성체 선물)
        const extra = [];

        if (anim.grew) extra.push(`${josa(stageName(anim.after), '으로')} 성장!`);
        for (const gg of anim.col || []) extra.push(gainLine(gg));
        if (anim.gift) extra.push(`성체 달성! 모프 슬롯이 열렸어요 · 둥지 슈퍼푸드 +${anim.gift}`);
        if (extra.length) scene.text(c, lx, ly + LH + 10, extra.join('\n'), 13, '#9be36b', { shadow: 0, wrap: LW });
    });

    scene.time.delayedCall(1300, () =>
    {
        if (!c.scene) return;
        busy = false;
        for (const x of btns) x.b.setEnabled(x.ok, x.why);
    });
}

// 도트 하트가 위로 떠오르며 사라짐
function heart (scene, layer, x, y, delay)
{
    const h = scene.add.graphics();

    h.fillStyle(C.edge).fillRect(-8, -6, 6, 4).fillRect(2, -6, 6, 4).fillRect(-10, -4, 20, 8).fillRect(-8, 4, 16, 4).fillRect(-4, 8, 8, 4);
    h.fillStyle(0xff5a8a).fillRect(-7, -4, 4, 2).fillRect(3, -4, 4, 2).fillRect(-8, -2, 16, 6).fillRect(-6, 4, 12, 2).fillRect(-2, 6, 4, 4);
    h.fillStyle(0xffc0d4).fillRect(-6, -2, 2, 2);
    h.setPosition(x, y).setAlpha(0).setScale(1.5);
    layer.add(h);
    scene.tweens.add({
        targets: h, y: y - 90 - Math.random() * 40, alpha: { from: 1, to: 0 }, delay, duration: 900, ease: 'Sine.easeOut',
        onComplete: () => h.destroy()
    });
}

