// 모프 화면: 모프 슬롯(세 번째 슬롯), 도감(모프·딜러·벌레), 확률 공개, 교체 확인.
// Game 씬의 팝업 도구(openModal·button·text·panel)와 잭팟 연출(jackpot)을 그대로 빌려 쓴다.
// 규칙(확률·슈퍼푸드·교체)은 morph/morphLogic.js, 숫자는 src/data/morphs.json.
import { FONT } from '../fonts';
import { fs } from './uiKit';
import { sfx, startTick, stopTick } from '../audio/sfx';
import { SV, stageName } from '../save';
import { josa } from '../josa';
import { morphKey, morphSilKey } from '../art/morphArt';
import { DL, EN, BUG_IDS, speciesName, dealerStats } from '../battle/battle';
import STAGES from '../../data/stages.json';
import DEALERS from '../../data/dealers.json';
import {
    GRADES, GRADE, MORPH, SPIN_COST, morphName, gradeOf, morphsOfGrade, randomFace,
    spinMorph, swapMorph, targetLevel, oddsTable
} from '../morph/morphLogic';
import { STEPS, stampsOf, totals, totalsLine, gradeProgress, pctStr, LABEL } from '../morph/collection';

const INK = '#f7eddb';
const MUT = '#b9a68a';
const AMB = '#ffc04a';
const PAN = 0x2b2119;
const EDGE = 0x0b0705;

const num = (hex) => parseInt(hex.slice(1), 16);
const pct = (v) => `${+v.toFixed(2)}%`;

// 지금 떠 있는 팝업을 지우고 새 팝업을 연다 (closeModal은 부르지 않음: 화면을 갈아 끼우는 것)
function swapModal (scene, w, h)
{
    if (scene.modal) { scene.modal.destroy(); scene.modal = null; }

    return scene.openModal(w, h);
}

// 효과 겹을 팝업 위로 올리거나(모프 창에서 잭팟이 보이게) 원래대로
const fxOnTop = (scene, on) => scene.fx.setDepth(on ? 1 : 0);

// 모프 그림 한 칸: 등급색 테두리 + 그림 (got = 얻었는지, 아니면 실루엣)
function morphCard (scene, parent, x, y, w, h, id, got, scale)
{
    const G = gradeOf(id);
    const g = scene.add.graphics();
    const col = num(G.color);

    g.fillStyle(EDGE).fillRect(x, y, w, h);
    g.fillStyle(col, got ? 1 : 0.35).fillRect(x + 2, y + 2, w - 4, h - 4);
    g.fillStyle(got ? 0x3b2c20 : 0x241b14).fillRect(x + 5, y + 5, w - 10, h - 10);
    g.fillStyle(col, got ? 0.18 : 0.06).fillRect(x + 5, y + 5, w - 10, h - 10);
    parent.add(g);

    // 전설·신화는 테두리 빛이 깜빡인다
    if (got && G.rank >= GRADE.legendary.rank)
    {
        const glow = scene.add.graphics();

        glow.lineStyle(4, col, 1).strokeRect(x - 2, y - 2, w + 4, h + 4);
        parent.add(glow);
        scene.tweens.add({ targets: glow, alpha: 0.15, duration: 420, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [ 3 ] });
    }

    const img = scene.add.image(x + w / 2, y + h / 2, got ? morphKey(id) : morphSilKey(id)).setScale(scale);

    parent.add(img);

    return { g, img };
}

// ---------- 모프 슬롯 ----------
// back = 돌아갈 화면(둥지)
export function openMorphSlot (scene, back)
{
    const MW = 720;
    const MH = 560;
    const m = swapModal(scene, MW, MH);
    const c = m.c;
    const CELL = 150;
    const GAP = 24;
    const rx0 = m.x + Math.round((MW - (CELL * 3 + GAP * 2)) / 2);
    const ry = m.y + 132;
    let spinning = false;

    fxOnTop(scene, true);

    scene.text(c, m.x + 28, m.y + 22, '모프 슬롯', 26, AMB, { big: true });
    scene.text(c, m.x + 28, m.y + 62, `같은 모프 3개가 맞으면 그 모프를 얻어요 · 한 번 둥지 슈퍼푸드 ${SPIN_COST}개`, 13, MUT, { shadow: 0 });

    const coinText = scene.text(c, m.x + MW - 28, m.y + 30, '', 17, AMB, { shadow: 0 }).setOrigin(1, 0);
    const showCoins = () => coinText.setText(`둥지 슈퍼푸드 ${SV.nestSf}`);

    showCoins();

    // 릴 창 3개: 검은 창 + 그 안에서 위에서 아래로 미끄러지는 모프 칸
    const reels = [];
    const under = scene.add.container(0, 0);

    c.add(under);

    for (let i = 0; i < 3; i++)
    {
        const x = rx0 + i * (CELL + GAP);
        const frame = scene.add.graphics();

        frame.fillStyle(0x5c4632).fillRect(x - 6, ry - 6, CELL + 12, CELL + 12);
        frame.fillStyle(0x000000).fillRect(x - 3, ry - 3, CELL + 6, CELL + 6);
        under.add(frame);

        const cell = scene.add.container(x, ry);

        under.add(cell);
        reels.push({ x, cell, face: null });
    }

    // 칸이 창 밖으로 삐져나온 부분을 가리는 덮개(팝업 바탕색)
    const cover = scene.add.graphics();

    cover.fillStyle(PAN).fillRect(rx0 - 10, ry - 46, CELL * 3 + GAP * 2 + 20, 40);
    cover.fillStyle(PAN).fillRect(rx0 - 10, ry + CELL + 6, CELL * 3 + GAP * 2 + 20, 30);
    cover.fillStyle(0x5c4632);
    for (const r of reels) { cover.fillRect(r.x - 6, ry - 6, CELL + 12, 3); cover.fillRect(r.x - 6, ry + CELL + 3, CELL + 12, 3); }
    c.add(cover);

    // 칸 안의 그림·글자는 한 번만 만들고, 돌 때는 내용만 바꾼다
    for (const r of reels)
    {
        r.g = scene.add.graphics();
        r.img = scene.add.image(CELL / 2, CELL * 0.45, '__DEFAULT').setScale(1.5);
        r.gradeT = scene.add.text(CELL / 2, 8, '', { fontFamily: FONT, fontSize: `${fs(scene, 12)}px`, color: '#2a1a0e' }).setOrigin(0.5, 0);
        r.nameT = scene.add.text(CELL / 2, CELL - 10, '', { fontFamily: FONT, fontSize: `${fs(scene, 15)}px`, color: '#2a1a0e' }).setOrigin(0.5, 1);
        r.cell.add([ r.g, r.img, r.gradeT, r.nameT ]);
    }

    const setFace = (r, id) =>
    {
        const G = gradeOf(id);

        r.face = id;
        r.g.clear();
        r.g.fillStyle(0xd8ccb4).fillRect(0, 0, CELL, CELL);
        r.g.fillStyle(num(G.color), 0.35).fillRect(0, 0, CELL, CELL);
        r.g.lineStyle(5, num(G.color)).strokeRect(2.5, 2.5, CELL - 5, CELL - 5);
        r.img.setTexture(morphKey(id));
        r.gradeT.setText(G.name);
        r.nameT.setText(morphName(id));
    };

    reels.forEach((r) => setFace(r, randomFace()));

    const reachG = scene.add.graphics();

    c.add(reachG);

    const out = scene.text(c, m.x + MW / 2, ry + CELL + 40, '버튼을 눌러 돌려요!', 17, '#ffe2a8', { align: 'center', wrap: MW - 60 }).setOrigin(0.5, 0);

    // 버튼들
    const by = m.y + MH - 70;
    const spinBtn = scene.button(m.x + 28, by, 260, 48, `돌리기 · 슈퍼푸드 ${SPIN_COST}`, () => spin(), {
        parent: c, size: 17, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ]
    });
    const navBtns = [
        scene.button(m.x + 300, by, 120, 48, '확률 보기', () => { fxOnTop(scene, false); openOdds(scene, () => openMorphSlot(scene, back)); }, { parent: c, size: 14 }),
        scene.button(m.x + 430, by, 110, 48, '도감', () => { fxOnTop(scene, false); openDex(scene, { canSwap: true, back: () => openMorphSlot(scene, back) }); }, { parent: c, size: 14 }),
        scene.button(m.x + 550, by, 142, 48, '돌아가기', () => { fxOnTop(scene, false); back(); }, { parent: c, size: 14 })
    ];
    const setBusy = (b) =>
    {
        spinning = b;
        spinBtn.setEnabled(!b && SV.nestSf >= SPIN_COST, b ? null : `둥지 슈퍼푸드가 ${SPIN_COST - SV.nestSf}개 모자라요`);
        navBtns.forEach((n) => n.setEnabled(!b));
    };

    setBusy(false);
    if (SV.nestSf < SPIN_COST) out.setText(`둥지 슈퍼푸드가 모자라요. 판에서 보스를 잡거나 승리하면 모여요.`);

    function spin ()
    {
        if (spinning || !c.scene) return;

        const res = spinMorph();

        if (!res.ok)
        {
            sfx.no();
            out.setText(res.why === 'superfood' ? '둥지 슈퍼푸드가 모자라요' : '성체가 되면 열려요');

            return;
        }

        setBusy(true);
        showCoins();
        sfx.lever();
        startTick();
        out.setText('두근두근…');

        // 앞 두 릴이 같으면 세 번째 릴을 오래 돌려 긴장감(리치)
        const reach = res.faces[0] === res.faces[1];
        const stops = [ 900, 1300, reach ? 3300 : 1700 ];
        const t0 = scene.time.now;
        let stopped = 0;

        reels.forEach((r, i) =>
        {
            const ev = scene.time.addEvent({
                delay: 70,
                loop: true,
                callback: () =>
                {
                    if (!c.scene) { ev.remove(); return; }

                    if (scene.time.now - t0 < stops[i])
                    {
                        setFace(r, randomFace());
                        r.cell.y = ry - 40;
                        scene.tweens.add({ targets: r.cell, y: ry, duration: 60 });

                        return;
                    }

                    ev.remove();
                    scene.tweens.killTweensOf(r.cell);
                    setFace(r, res.faces[i]);
                    r.cell.y = ry;
                    scene.tweens.add({ targets: r.cell, y: ry + 6, duration: 90, yoyo: true, ease: 'Stepped', easeParams: [ 2 ] });
                    sfx.stop(i);

                    if (i === 1 && reach)
                    {
                        sfx.reach();
                        reachG.clear().lineStyle(4, 0xff4f8b).strokeRect(reels[2].x - 4, ry - 4, CELL + 8, CELL + 8);
                        scene.tweens.add({ targets: reachG, alpha: 0.2, duration: 100, yoyo: true, repeat: 15 });
                    }

                    if (++stopped === 3) { stopTick(); reachG.clear(); done(res); }
                }
            });
        });
    }

    function done (res)
    {
        if (!c.scene) return;

        if (!res.result)
        {
            out.setText(res.faces[0] === res.faces[1] ? '아깝다! 하나가 달랐어요' : '꽝! 다시 돌려 봐요');
            sfx.no();
            setBusy(false);

            return;
        }

        const G = gradeOf(res.result);

        // 맞음: 기존 슬롯과 같은 잭팟 연출 (등급 이름으로)
        scene.jackpot(`${G.name}!`, { x: m.x + MW / 2, y: ry + CELL / 2 });
        scene.flash(num(G.color), 0.4);

        if (!res.isNew)
        {
            out.setText(`${morphName(res.result)} [${G.name}] · 이미 있는 모프라 둥지 슈퍼푸드 ${res.refund}개를 돌려받았어요`);
            showCoins();
            setBusy(false);

            return;
        }

        out.setText(`새 모프! ${morphName(res.result)} [${G.name}] · 도감에 기록했어요. 이 모프로 ${josa(STEPS[0].stage, '가')} 되면 수집 보너스!`);
        scene.time.delayedCall(1300, () =>
        {
            if (!c.scene) return;
            fxOnTop(scene, false);
            openGot(scene, res.result, back);
        });
    }
}

// 새 모프 획득 창: 지금 교체 / 나중에
function openGot (scene, id, back)
{
    const m = swapModal(scene, 560, 380);
    const G = gradeOf(id);

    scene.text(m.c, m.x + 28, m.y + 22, '새 모프 획득!', 24, AMB, { big: true });
    morphCard(scene, m.c, m.x + 28, m.y + 70, 180, 140, id, true, 2);
    scene.text(m.c, m.x + 228, m.y + 78, morphName(id), 22, INK, { big: true });
    scene.text(m.c, m.x + 228, m.y + 112, `${G.name} 등급`, 15, G.color, { shadow: 0 });
    scene.text(m.c, m.x + 228, m.y + 142, `도감에 기록했어요. 이 모프는 베이비(Lv.1)부터 자라요. ${STEPS.map((st) => st.stage).join('·')}에 처음 도달할 때마다 수집 보너스를 받아요.`, 13, MUT, { shadow: 0, wrap: 300 });

    swapButtons(scene, m, id, back, () => openMorphSlot(scene, back), '나중에');
}

// 교체 / 취소 버튼 + 이어 키울 레벨 안내
function swapButtons (scene, m, id, back, cancel, cancelLabel)
{
    const lv = targetLevel(id);
    const info = `지금 ${morphName(SV.morph)} ${josa(`Lv.${SV.lv}`, '은')} 이 레벨 그대로 도감에 멈춰 두고, 다시 꺼내면 이어서 키워요.`;

    scene.text(m.c, m.x + 28, m.y + 236, info, 13, AMB, { shadow: 0, wrap: 500 });

    scene.button(m.x + 28, m.y + 300, 220, 48, `지금 교체 (Lv.${lv}부터)`, () =>
    {
        swapMorph(id);
        sfx.lvl();
        scene.flash(0xffffff, 0.6);
        back();
    }, { parent: m.c, size: 15, color: '#2a1700', bg: 0xffc04a });
    scene.button(m.x + 258, m.y + 300, 140, 48, cancelLabel, cancel, { parent: m.c, size: 15 });
}

// 교체 확인 (도감에서)
function openSwapConfirm (scene, id, back, cancel)
{
    const m = swapModal(scene, 560, 380);
    const G = gradeOf(id);

    scene.text(m.c, m.x + 28, m.y + 22, '모프 교체', 24, AMB, { big: true });
    morphCard(scene, m.c, m.x + 28, m.y + 70, 180, 140, id, true, 2);
    scene.text(m.c, m.x + 228, m.y + 78, `${morphName(SV.morph)} → ${morphName(id)}`, 18, INK, { shadow: 0 });
    scene.text(m.c, m.x + 228, m.y + 112, `${G.name} 등급`, 15, G.color, { shadow: 0 });
    const lv = targetLevel(id);

    scene.text(m.c, m.x + 228, m.y + 142, lv > 1
        ? `${josa(morphName(id), '은')} 예전에 멈춰 둔 Lv.${lv} · ${stageName(lv)}부터 이어서 자라요.`
        : `${josa(morphName(id), '은')} 베이비(Lv.1)부터 자라요.`, 13, MUT, { shadow: 0, wrap: 300 });

    swapButtons(scene, m, id, back, cancel, '취소');
}

// ---------- 도감 ----------
// 탭 세 개: 모프(얻은 모프, SV.dex) / 딜러(뽑아 본 보조 딜러, SV.seenDl) / 벌레(만난 벌레, SV.seenBug)
// opts.canSwap: 교체 버튼을 보여 줄지(판과 판 사이에서만), opts.back: 돌아갈 화면(없으면 팝업 닫기)
// opts.tab: 'morph' | 'dealer' | 'bug'. opts.was: 판 중에 열었을 때 열기 전의 멈춤 상태(탭을 바꿔도 이어 감)
export function openDex (scene, opts = {})
{
    const S = scene.S;
    const MW = 1160;
    const MH = 700;
    const fromRun = !opts.back;
    const tab = opts.tab || 'morph';

    if (fromRun && scene.modal && opts.was === undefined) return;

    const was = opts.was !== undefined ? opts.was : S.paused;
    const m = swapModal(scene, MW, MH);
    const c = m.c;
    const gotM = Object.keys(SV.dex).filter((k) => MORPH[k]).length;
    const gotD = Object.keys(DL).filter((k) => SV.seenDl[k]).length;
    const gotB = BUG_IDS.filter((k) => k in SV.seenBug).length;

    if (fromRun) S.paused = true;

    scene.text(c, m.x + 28, m.y + 20, '도감', 24, AMB, { big: true });
    scene.text(c, m.x + 110, m.y + 28, `수집률 · 모프 ${gotM}/${Object.keys(MORPH).length} · 딜러 ${gotD}/${Object.keys(DL).length} · 벌레 ${gotB}/${BUG_IDS.length}`, 15, INK, { shadow: 0 });

    const close = () =>
    {
        if (fromRun) { S.paused = was; scene.closeModal(); }
        else opts.back();
    };
    const go = (t) => openDex(scene, { ...opts, tab: t, was: fromRun ? was : undefined });

    // 탭 버튼 (고른 탭은 밝은 색)
    [ [ 'morph', `모프 ${gotM}/${Object.keys(MORPH).length}` ], [ 'dealer', `딜러 ${gotD}/${Object.keys(DL).length}` ], [ 'bug', `벌레 ${gotB}/${BUG_IDS.length}` ] ].forEach(([ id, label ], i) =>
    {
        const on = id === tab;

        scene.button(m.x + 28 + i * 116, m.y + 58, 110, 42, label, () => { if (!on) go(id); }, {
            parent: c, size: 15, color: on ? '#2a1700' : INK, bg: on ? 0xffc04a : 0x3b2c20
        });
    });

    if (tab === 'morph') dexMorphs(scene, m, opts);
    else if (tab === 'dealer') dexDealers(scene, m, MW);
    else dexBugs(scene, m, MW);

    const note = tab === 'dealer'
        ? '슬롯에서 한 번이라도 뽑은 딜러가 기록돼요.'
        : tab === 'bug' ? '전장에서 한 번이라도 만난 벌레가 기록돼요. 사막·동굴 벌레는 그 스테이지에서 만나요.'
        : fromRun ? '모프 교체는 둥지의 도감에서 할 수 있어요.' : '얻은 모프는 언제든 다시 고를 수 있어요(멈춰 둔 레벨부터 이어서).';

    scene.text(c, m.x + 28, m.y + MH - 44, note, 13, MUT, { shadow: 0 });
    scene.button(m.x + MW - 200, m.y + 18, 172, 48, fromRun ? '닫기' : '돌아가기', close, { parent: c, size: 15 });
}

// 모프 탭: 등급별 한 줄. 얻은 모프는 그림+이름+최고 레벨+수집 도장 3칸, 못 얻은 모프는 실루엣+"???"
// 위쪽에 지금 받고 있는 수집 보너스 합계, 등급 이름 아래에 그 등급 진행(얻은 수/전체)
function dexMorphs (scene, m, opts)
{
    const c = m.c;
    const CW = 236;
    const CH = 74;
    const ROW = CH + 8;
    const x0 = m.x + 120;
    const t = totals();
    let y = m.y + 140;

    scene.text(c, m.x + 376, m.y + 62, `지금 크레 ${morphName(SV.morph)} Lv.${SV.lv} ${stageName(SV.lv)}` +
        (SV.bonus ? ` · 예전 누적 보너스 공격 +${(SV.bonus * 100).toFixed(1)}%` : ''), 13, MUT, { shadow: 0 });
    scene.text(c, m.x + 376, m.y + 82, `수집 보너스 합계: ${totalsLine(t)}`, 14, '#9be36b', { shadow: 0 });
    scene.text(c, m.x + 28, m.y + 110, `도장: 모프마다 ${STEPS.map((st) => `${st.stage}(${LABEL[st.key]} ${pctStr(st.value)})`).join(' · ')}에 처음 도달하면 1칸. 높은 등급일수록 보너스가 커요.`, 12, MUT, { shadow: 0 });

    for (const G of GRADES)
    {
        const gp = gradeProgress(G.id);

        scene.text(c, m.x + 28, y + CH / 2 - 10, G.name, 17, G.color, { big: true }).setOrigin(0, 0.5);
        scene.text(c, m.x + 28, y + CH / 2 + 14, `${gp.got}/${gp.all}`, 13, gp.got === gp.all ? '#9be36b' : MUT, { shadow: 0 }).setOrigin(0, 0.5);

        morphsOfGrade(G.id).forEach((mo, i) =>
        {
            const x = x0 + i * (CW + 8);
            const d = SV.dex[mo.id];
            const has = !!d;

            morphCard(scene, c, x, y, 88, CH, mo.id, has, 1);
            scene.text(c, x + 94, y + 4, has ? mo.name : '???', 14, has ? INK : '#6b5a48', { shadow: 0 });

            if (!has) return;

            const cur = mo.id === SV.morph;
            const lv = cur ? SV.lv : targetLevel(mo.id);

            scene.text(c, x + 94, y + 22, `Lv.${lv} · 최고 ${Math.max(d.best || 0, cur ? SV.lv : 0)}`, 11, MUT, { shadow: 0 });

            // 수집 도장 3칸 (받으면 등급색)
            const n = stampsOf(mo.id);
            const sg = scene.add.graphics();

            c.add(sg);
            STEPS.forEach((st, k) =>
            {
                const sx = x + 94 + k * 24;
                const sy = y + 40;
                const on = k < n;

                sg.fillStyle(EDGE).fillRect(sx, sy, 22, 22);
                sg.fillStyle(on ? num(G.color) : 0x241b14).fillRect(sx + 2, sy + 2, 18, 18);
                scene.text(c, sx + 11, sy + 11, st.short, 11, on ? '#2a1a0e' : '#6b5a48', { shadow: 0 }).setOrigin(0.5);
            });

            if (cur) scene.text(c, x + 170, y + 46, '지금', 12, '#9be36b', { shadow: 0 });
            else if (opts.canSwap)
            {
                scene.button(x + 170, y + 38, 60, 32, '교체', () => openSwapConfirm(scene, mo.id, opts.back, () => openDex(scene, opts)), {
                    parent: c, size: 12, color: '#2a1700', bg: 0xffc04a
                });
            }
        });

        y += ROW;
    }
}

// 딜러 탭: 16종 카드 (4줄 × 4칸). 뽑아 본 딜러는 그림·이름·계열·출신지·능력, 아니면 실루엣+"???"
function dexDealers (scene, m, MW)
{
    const c = m.c;
    const ids = Object.keys(DL);
    const cols = 4;
    const GAP = 10;
    const CW = Math.floor((MW - 56 - GAP * (cols - 1)) / cols);
    const CH = 126;

    ids.forEach((id, i) =>
    {
        const D = DL[id];
        const n = SV.seenDl[id] || 0;
        const x = m.x + 28 + (i % cols) * (CW + GAP);
        const y = m.y + 112 + Math.floor(i / cols) * (CH + 6);
        const g = scene.add.graphics();

        g.fillStyle(EDGE).fillRect(x, y, CW, CH);
        g.fillStyle(n ? 0x3b2c20 : 0x241b14).fillRect(x + 3, y + 3, CW - 6, CH - 6);
        c.add(g);

        const img = scene.add.image(x + 44, y + 44, (n ? 'rep-' : 'repsil-') + id);

        img.setScale(Math.min(76 / img.width, 64 / img.height));
        c.add(img);

        if (!n)
        {
            scene.text(c, x + 92, y + 12, '???', 16, '#6b5a48', { shadow: 0 });
            scene.text(c, x + 92, y + 38, '아직 못 뽑았어요', 12, '#6b5a48', { shadow: 0 });

            return;
        }

        // ★1·시너지 없는 기본 능력치 (게임 안 정보 창과 같은 계산)
        const st = dealerStats({ t: id, star: 1 }, null);
        const G = DEALERS.grades[D.grade];
        const stat = D.wall
            ? `보호막 ${DEALERS.wallPerStar} (웨이브마다)`
            : `공격 ${D.dmg} · ${D.rate}초마다 · 사거리 ${D.range >= 999 ? '전체' : D.range}`;
        const special = st.special.filter((t) => !t.startsWith('웨이브마다'));

        scene.text(c, x + 92, y + 10, speciesName(id), 15, AMB, { shadow: 0 });
        scene.text(c, x + 92, y + 32, `${DEALERS.families[D.family]} · ${DEALERS.origins[D.origin]}`, 12, '#9be36b', { shadow: 0 });

        const gt = scene.add.text(x + 92, y + 50, G.name, { fontFamily: FONT, fontSize: `${fs(scene, 11)}px`, color: '#1a120c', backgroundColor: G.color, padding: { x: 4, y: 1 } });

        c.add(gt);
        scene.text(c, x + 92 + gt.width + 6, y + 51, `${n}번 뽑음`, 11, MUT, { shadow: 0 });
        scene.text(c, x + 10, y + 74, stat, 12, INK, { shadow: 0, wrap: CW - 20 });
        scene.text(c, x + 10, y + 92, special.length ? special.join(' · ') : D.tip, 11, special.length ? '#ffd9a0' : MUT, { shadow: 0, wrap: CW - 20 }).setLineSpacing(1);
    });
}

// 벌레 탭: 숲·사막·동굴 벌레 카드 (4칸씩). 만난 벌레는 그림·이름·스테이지·능력치·특징·잡은 수, 아니면 실루엣+"???"
function dexBugs (scene, m, MW)
{
    const c = m.c;
    const cols = 4;
    const GAP = 10;
    const CW = Math.floor((MW - 56 - GAP * (cols - 1)) / cols);
    const CH = 126;
    const stageOf = (id) => STAGES.stages.find((st) => st.id === id) || { name: id, color: '#555555' };

    BUG_IDS.forEach((id, i) =>
    {
        const T = EN[id];
        const met = id in SV.seenBug;
        const st = stageOf(T.stage);
        const x = m.x + 28 + (i % cols) * (CW + GAP);
        const y = m.y + 112 + Math.floor(i / cols) * (CH + 6);
        const g = scene.add.graphics();

        g.fillStyle(EDGE).fillRect(x, y, CW, CH);
        g.fillStyle(met ? 0x3b2c20 : 0x241b14).fillRect(x + 3, y + 3, CW - 6, CH - 6);
        g.fillStyle(num(st.color)).fillRect(x + 3, y + 3, 4, CH - 6); // 스테이지 색 띠
        c.add(g);

        const img = scene.add.image(x + 48, y + 40, (met ? 'bugd-' : 'bugsil-') + id);

        img.setScale(Math.min(76 / img.width, 52 / img.height));
        c.add(img);

        const tag = scene.add.text(x + 14, y + 70, T.boss ? `${st.name} · 보스` : st.name, {
            fontFamily: FONT, fontSize: `${fs(scene, 11)}px`, color: '#1a120c', backgroundColor: T.boss ? '#ff8a6a' : st.color, padding: { x: 4, y: 1 }
        });

        c.add(tag);

        if (!met)
        {
            scene.text(c, x + 96, y + 12, '???', 16, '#6b5a48', { shadow: 0 });
            scene.text(c, x + 96, y + 38, '아직 못 만났어요', 12, '#6b5a48', { shadow: 0, wrap: CW - 106 });

            return;
        }

        scene.text(c, x + 96, y + 10, T.name, 15, AMB, { shadow: 0 });
        scene.text(c, x + 96, y + 32, `체력 ${T.hp} · 속도 ${T.speed}`, 12, INK, { shadow: 0 });
        scene.text(c, x + 96, y + 50, `골드 ${T.gold} · 잡은 수 ${SV.seenBug[id] || 0}`, 11, MUT, { shadow: 0 });
        scene.text(c, x + 14, y + 92, T.desc, 11, T.mark ? '#ffd9a0' : MUT, { shadow: 0, wrap: CW - 24 }).setLineSpacing(1);
    });
}

// ---------- 확률 공개 ----------
function openOdds (scene, back)
{
    const T = oddsTable();
    const m = swapModal(scene, 720, 520);
    const c = m.c;
    const xs = [ m.x + 28, m.x + 150, m.x + 260 ];
    let y = m.y + 22;

    scene.text(c, xs[0], y, '모프 슬롯 확률 공개', 24, AMB, { big: true });
    y += 44;
    scene.text(c, xs[0], y, '한 번 돌릴 때의 확률이에요. 같은 등급 안에서는 모프마다 똑같이 나눠요.', 12, MUT, { shadow: 0 });
    y += 30;

    const row = (a, b, cc, color) =>
    {
        scene.text(c, xs[0], y, a, 14, color || INK, { shadow: 0 });
        scene.text(c, xs[1], y, b, 14, color || INK, { shadow: 0 });
        scene.text(c, xs[2], y, cc, 13, color || INK, { shadow: 0, wrap: 420 });
        y += 40;
    };

    row('결과', '확률', '모프(각각의 확률)', MUT);
    for (const r of T.rows) row(r.grade.name, pct(r.chance), r.morphs.map((x) => `${x.name} ${pct(r.each)}`).join(', '), r.grade.color);
    row('꽝', pct(T.miss), '3개가 맞지 않음', MUT);

    scene.button(m.x + 720 - 200, m.y + 520 - 64, 172, 44, '돌아가기', back, { parent: c, size: 15 });
}
