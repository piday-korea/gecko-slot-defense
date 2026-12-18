// 모프 화면: 모프 슬롯(세 번째 슬롯), 도감(모프·딜러·벌레), 확률 공개, 교체 확인.
// Game 씬의 팝업 도구(openModal·button·text·panel)와 잭팟 연출(jackpot)을 그대로 빌려 쓴다.
// 규칙(확률·슈퍼푸드·교체)은 morph/morphLogic.js, 숫자는 src/data/morphs.json.
import { FONT } from '../fonts';
import { fs, isSmall, sceneH, tapSize, scrollView } from './uiKit';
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
const below = (t, gap = 0) => t.y + t.height + gap; // 글(위쪽 기준) 바로 아래 y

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
    // 작은 화면(폰)은 글씨가 커서 창·릴 칸을 크게 (릴 자리는 돌리는 연출이 쓰므로 창을 열 때 정한다)
    const small = isSmall(scene);
    const MW = small ? 1100 : 720;
    const MH = small ? Math.min(sceneH(scene) - 16, 720) : 560;
    const m = swapModal(scene, MW, MH);
    const c = m.c;
    const CELL = small ? 210 : 150;
    const GAP = 24;
    const rx0 = m.x + Math.round((MW - (CELL * 3 + GAP * 2)) / 2);
    let spinning = false;

    fxOnTop(scene, true);

    const tt = scene.text(c, m.x + 28, m.y + 22, '모프 슬롯', 26, AMB, { big: true });
    const coinText = scene.text(c, m.x + MW - 28, m.y + 30, '', 17, AMB, { shadow: 0 }).setOrigin(1, 0);
    const showCoins = () => coinText.setText(`둥지 슈퍼푸드 ${SV.nestSf}`);

    showCoins();

    const sub = scene.text(c, m.x + 28, Math.max(m.y + 62, below(tt, 6)), `같은 모프 3개가 맞으면 그 모프를 얻어요 · 한 번 둥지 슈퍼푸드 ${SPIN_COST}개`, 13, MUT, { shadow: 0, wrap: MW - 56 });
    const ry = Math.max(m.y + 132, below(sub, 50)); // 릴 위쪽 (위 40은 내려오는 칸을 가리는 덮개 자리)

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
        r.img = scene.add.image(CELL / 2, CELL * 0.45, '__DEFAULT').setScale(small ? 2 : 1.5);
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

    // 버튼들 (작은 화면은 손가락 크기 높이, 폭은 글자에 맞춰 왼쪽부터)
    const bh = small ? tapSize(scene, 48) : 48;
    const by = m.y + MH - (small ? 22 + bh : 70);
    const bws = small
        ? [ scene.textW(`돌리기 · 슈퍼푸드 ${SPIN_COST}`, 17) + 32, ...[ '확률 보기', '도감', '돌아가기' ].map((l) => Math.max(110, scene.textW(l, 14) + 32)) ]
        : [ 260, 120, 110, 142 ];
    const bxs = small ? bws.reduce((a, w, i) => [ ...a, i ? a[i - 1] + bws[i - 1] + 12 : m.x + 28 ], []) : [ m.x + 28, m.x + 300, m.x + 430, m.x + 550 ];
    const spinBtn = scene.button(bxs[0], by, bws[0], bh, `돌리기 · 슈퍼푸드 ${SPIN_COST}`, () => spin(), {
        parent: c, size: 17, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ]
    });
    const navBtns = [
        scene.button(bxs[1], by, bws[1], bh, '확률 보기', () => { fxOnTop(scene, false); openOdds(scene, () => openMorphSlot(scene, back)); }, { parent: c, size: 14 }),
        scene.button(bxs[2], by, bws[2], bh, '도감', () => { fxOnTop(scene, false); openDex(scene, { canSwap: true, back: () => openMorphSlot(scene, back) }); }, { parent: c, size: 14 }),
        scene.button(bxs[3], by, bws[3], bh, '돌아가기', () => { fxOnTop(scene, false); back(); }, { parent: c, size: 14 })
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

// 새 모프 획득 창 / 교체 확인 창의 공통 틀: 제목 + 모프 그림 + 오른쪽 글 3줄 + 교체·취소 버튼.
// 글은 실제 높이만큼 차례로 쌓고, 창 높이는 마지막에 맞춘다(작은 화면은 창을 넓게)
function swapWindow (scene, id, title, lines, back, cancel, cancelLabel)
{
    const small = isSmall(scene);
    const W = small ? 900 : 560;
    const m = swapModal(scene, W, 380);
    const tt = scene.text(m.c, m.x + 28, m.y + 22, title, 24, AMB, { big: true });
    const cy = Math.max(m.y + 70, below(tt, 12));
    const tw = W - 228 - 28;
    let y = cy + 8;

    morphCard(scene, m.c, m.x + 28, cy, 180, 140, id, true, 2);
    lines.forEach(([ str, size, color, big ], i) =>
    {
        const t = scene.text(m.c, m.x + 228, Math.max(y, [ cy + 8, cy + 42, cy + 72 ][i] ?? y), str, size, color, { shadow: big ? 2 : 0, big, wrap: i === 2 ? (small ? tw : 300) : tw });

        y = below(t, 6);
    });

    swapButtons(scene, m, id, back, cancel, cancelLabel, Math.max(m.y + 236, cy + 140 + 16, y + 10));
}

// 새 모프 획득 창: 지금 교체 / 나중에
function openGot (scene, id, back)
{
    const G = gradeOf(id);

    swapWindow(scene, id, '새 모프 획득!', [
        [ morphName(id), 22, INK, true ],
        [ `${G.name} 등급`, 15, G.color ],
        [ `도감에 기록했어요. 이 모프는 베이비(Lv.1)부터 자라요. ${STEPS.map((st) => st.stage).join('·')}에 처음 도달할 때마다 수집 보너스를 받아요.`, 13, MUT ]
    ], back, () => openMorphSlot(scene, back), '나중에');
}

// 교체 / 취소 버튼 + 이어 키울 레벨 안내 (iy = 안내 글 위쪽)
function swapButtons (scene, m, id, back, cancel, cancelLabel, iy)
{
    const small = isSmall(scene);
    const lv = targetLevel(id);
    const info = `지금 ${morphName(SV.morph)} ${josa(`Lv.${SV.lv}`, '은')} 이 레벨 그대로 도감에 멈춰 두고, 다시 꺼내면 이어서 키워요.`;
    const it = scene.text(m.c, m.x + 28, iy, info, 13, AMB, { shadow: 0, wrap: m.w - 56 });
    const bh = small ? tapSize(scene, 48) : 48;
    const by = Math.max(m.y + 300, below(it, 14));
    const yes = `지금 교체 (Lv.${lv}부터)`;
    const w1 = small ? Math.max(220, scene.textW(yes, 15) + 32) : 220;
    const w2 = small ? Math.max(140, scene.textW(cancelLabel, 15) + 32) : 140;

    scene.button(m.x + 28, by, w1, bh, yes, () =>
    {
        swapMorph(id);
        sfx.lvl();
        scene.flash(0xffffff, 0.6);
        back();
    }, { parent: m.c, size: 15, color: '#2a1700', bg: 0xffc04a });
    scene.button(m.x + 28 + w1 + 10, by, w2, bh, cancelLabel, cancel, { parent: m.c, size: 15 });
    if (small || by + bh + 32 > m.y + m.h) scene.fitModal(m, by + bh + 32 - m.y);
}

// 교체 확인 (도감에서)
function openSwapConfirm (scene, id, back, cancel)
{
    const G = gradeOf(id);
    const lv = targetLevel(id);

    swapWindow(scene, id, '모프 교체', [
        [ `${morphName(SV.morph)} → ${morphName(id)}`, 18, INK ],
        [ `${G.name} 등급`, 15, G.color ],
        [ lv > 1
            ? `${josa(morphName(id), '은')} 예전에 멈춰 둔 Lv.${lv} · ${stageName(lv)}부터 이어서 자라요.`
            : `${josa(morphName(id), '은')} 베이비(Lv.1)부터 자라요.`, 13, MUT ]
    ], back, cancel, '취소');
}

// ---------- 도감 ----------
// 탭 세 개: 모프(얻은 모프, SV.dex) / 딜러(뽑아 본 보조 딜러, SV.seenDl) / 벌레(만난 벌레, SV.seenBug)
// opts.canSwap: 교체 버튼을 보여 줄지(판과 판 사이에서만), opts.back: 돌아갈 화면(없으면 팝업 닫기)
// opts.tab: 'morph' | 'dealer' | 'bug'. opts.was: 판 중에 열었을 때 열기 전의 멈춤 상태(탭을 바꿔도 이어 감)
export function openDex (scene, opts = {})
{
    const S = scene.S;
    const small = isSmall(scene);
    // 작은 화면(폰)은 글씨가 커서 창을 화면만큼 크게, 내용은 위아래로 끌어서 본다(scrollView)
    const MW = small ? Math.max(1160, Math.min(scene.L.W - 40, 1560)) : 1160;
    const MH = small ? sceneH(scene) - 16 : 700;
    const fromRun = !opts.back;
    const tab = opts.tab || 'morph';

    if (fromRun && scene.modal && opts.was === undefined) return;

    const was = opts.was !== undefined ? opts.was : S.paused;
    const m = swapModal(scene, MW, MH);
    const c = m.c;
    const gotM = Object.keys(SV.dex).filter((k) => MORPH[k]).length;
    const gotD = Object.keys(DL).filter((k) => SV.seenDl[k]).length;
    const gotB = BUG_IDS.filter((k) => k in SV.seenBug).length;
    const xb = tapSize(scene, 48); // 닫기·탭 버튼 높이
    const closeW = small ? Math.max(172, scene.textW('돌아가기', 15) + 32) : 172;

    if (fromRun) S.paused = true;

    const tt = scene.text(c, m.x + 28, m.y + 20, '도감', 24, AMB, { big: true });
    const sum = scene.text(c, tt.x + tt.width + 24, m.y + 28, `수집률 · 모프 ${gotM}/${Object.keys(MORPH).length} · 딜러 ${gotD}/${Object.keys(DL).length} · 벌레 ${gotB}/${BUG_IDS.length}`, 15, INK, { shadow: 0, wrap: MW - 28 - closeW - 24 - (tt.width + 52) });

    const close = () =>
    {
        if (fromRun) { S.paused = was; scene.closeModal(); }
        else opts.back();
    };
    const go = (t) => openDex(scene, { ...opts, tab: t, was: fromRun ? was : undefined });

    // 탭 버튼 (고른 탭은 밝은 색). 작은 화면은 글자 폭에 맞춘 폭
    const tabY = small ? Math.max(below(tt, 8), below(sum, 8), m.y + 18 + xb + 8) : m.y + 58;
    let tx = m.x + 28;

    [ [ 'morph', `모프 ${gotM}/${Object.keys(MORPH).length}` ], [ 'dealer', `딜러 ${gotD}/${Object.keys(DL).length}` ], [ 'bug', `벌레 ${gotB}/${BUG_IDS.length}` ] ].forEach(([ id, label ]) =>
    {
        const on = id === tab;
        const bw = small ? Math.max(110, scene.textW(label, 15) + 28) : 110;

        scene.button(tx, tabY, bw, small ? xb : 42, label, () => { if (!on) go(id); }, {
            parent: c, size: 15, color: on ? '#2a1700' : INK, bg: on ? 0xffc04a : 0x3b2c20
        });
        tx += bw + 6;
    });

    const note = tab === 'dealer'
        ? '슬롯에서 한 번이라도 뽑은 딜러가 기록돼요.'
        : tab === 'bug' ? '전장에서 한 번이라도 만난 벌레가 기록돼요. 사막·동굴 벌레는 그 스테이지에서 만나요.'
        : fromRun ? '모프 교체는 둥지의 도감에서 할 수 있어요.' : '얻은 모프는 언제든 다시 고를 수 있어요(멈춰 둔 레벨부터 이어서).';

    const nt = scene.text(c, m.x + 28, m.y + MH - (small ? 20 : 28), note, 13, MUT, { shadow: 0, wrap: MW - 56 }).setOrigin(0, 1);

    // 내용: 큰 화면은 예전 자리 그대로, 작은 화면은 탭 아래 ~ 아래 안내 글 위를 끌어서 보는 칸으로
    const top = small ? tabY + xb + 10 : m.y + 112;
    let sv = null;
    let into = c;

    if (small)
    {
        sv = scrollView(scene, c, m.x + 12, top, MW - 24, nt.y - nt.height - 8 - top);
        into = sv.c;
    }

    const ctx = { scene, c: into, m, MW, top, small, tabX: tx };

    if (tab === 'morph') dexMorphs(ctx, opts);
    else if (tab === 'dealer') dexDealers(ctx);
    else dexBugs(ctx);

    if (sv) sv.done(sv.bottom() + 12);
    scene.button(m.x + MW - 28 - closeW, m.y + 18, closeW, xb, fromRun ? '닫기' : '돌아가기', close, { parent: c, size: 15 });
}

// 모프 탭: 등급별 한 줄. 얻은 모프는 그림+이름+최고 레벨+수집 도장 3칸, 못 얻은 모프는 실루엣+"???"
// 위쪽에 지금 받고 있는 수집 보너스 합계, 등급 이름 아래에 그 등급 진행(얻은 수/전체)
function dexMorphs ({ scene, c, m, MW, top, small, tabX }, opts)
{
    const t = totals();
    const ST = small ? fs(scene, 11) + 10 : 22; // 도장 한 칸 크기 (글자가 들어가게)
    const NAME = 94; // 그림 오른쪽 글 시작
    const x0 = m.x + (small ? 28 + Math.max(92, scene.textW('유니크', 17, true) + 16) : 120);
    const CW = small ? Math.floor((m.x + MW - 40 - x0 - 8 * 3) / 4) : 236;
    const swapW = small ? Math.max(60, scene.textW('교체', 12) + 20) : 60;
    const swapH = small ? tapSize(scene, 32) : 32;

    // 위 안내 3줄: 큰 화면은 탭 오른쪽, 작은 화면은 칸 맨 위에 차례로
    const lx = small ? m.x + 28 : m.x + 376;
    const l1 = scene.text(c, lx, small ? top : m.y + 62, `지금 크레 ${morphName(SV.morph)} Lv.${SV.lv} ${stageName(SV.lv)}` +
        (SV.bonus ? ` · 예전 누적 보너스 공격 +${(SV.bonus * 100).toFixed(1)}%` : ''), 13, MUT, { shadow: 0, wrap: small ? MW - 70 : undefined });
    const l2 = scene.text(c, lx, small ? below(l1, 2) : m.y + 82, `수집 보너스 합계: ${totalsLine(t)}`, 14, '#9be36b', { shadow: 0, wrap: small ? MW - 70 : undefined });
    const l3 = scene.text(c, m.x + 28, small ? below(l2, 4) : m.y + 110, `도장: 모프마다 ${STEPS.map((st) => `${st.stage}(${LABEL[st.key]} ${pctStr(st.value)})`).join(' · ')}에 처음 도달하면 1칸. 높은 등급일수록 보너스가 커요.`, 12, MUT, { shadow: 0, wrap: small ? MW - 70 : undefined });
    let y = small ? below(l3, 12) : m.y + 140;

    void tabX;

    for (const G of GRADES)
    {
        const gp = gradeProgress(G.id);
        const rowTop = y;
        let rowH = 74;
        const later = []; // 줄 높이가 정해진 뒤 그릴 것 (그림 칸)
        const idx = c.list.length; // 이 줄이 시작되는 그리기 순서

        morphsOfGrade(G.id).forEach((mo, i) =>
        {
            const x = x0 + i * (CW + 8);
            const d = SV.dex[mo.id];
            const has = !!d;
            const nm = scene.text(c, x + NAME, y + 4, has ? mo.name : '???', 14, has ? INK : '#6b5a48', { shadow: 0, wrap: small ? CW - NAME - 4 : undefined });

            later.push({ x, id: mo.id, has });
            if (!has) { rowH = Math.max(rowH, below(nm, 6) - y); return; }

            const cur = mo.id === SV.morph;
            const lv = cur ? SV.lv : targetLevel(mo.id);
            const lt = scene.text(c, x + NAME, small ? below(nm, 2) : y + 22, `Lv.${lv} · 최고 ${Math.max(d.best || 0, cur ? SV.lv : 0)}`, 11, MUT, { shadow: 0 });

            // 수집 도장 3칸 (받으면 등급색)
            const n = stampsOf(mo.id);
            const sg = scene.add.graphics();
            const sy = small ? below(lt, 4) : y + 40;

            c.add(sg);
            STEPS.forEach((st, k) =>
            {
                const sx = x + NAME + k * (ST + 2);
                const on = k < n;

                sg.fillStyle(EDGE).fillRect(sx, sy, ST, ST);
                sg.fillStyle(on ? num(G.color) : 0x241b14).fillRect(sx + 2, sy + 2, ST - 4, ST - 4);
                scene.text(c, sx + ST / 2, sy + ST / 2, st.short, 11, on ? '#2a1a0e' : '#6b5a48', { shadow: 0 }).setOrigin(0.5);
            });

            const ax = x + NAME + 3 * (ST + 2) + 4; // 도장 오른쪽

            if (cur) scene.text(c, small ? ax : x + 170, small ? sy + ST / 2 : y + 46, '지금', 12, '#9be36b', { shadow: 0 }).setOrigin(0, small ? 0.5 : 0);
            else if (opts.canSwap)
            {
                const by = small ? sy + Math.round((ST - swapH) / 2) : y + 38;

                scene.button(small ? ax : x + 170, by, swapW, swapH, '교체', () => openSwapConfirm(scene, mo.id, opts.back, () => openDex(scene, opts)), {
                    parent: c, size: 12, color: '#2a1700', bg: 0xffc04a, up: small
                });
            }
            rowH = Math.max(rowH, sy + Math.max(ST, !cur && opts.canSwap ? swapH : 0) + 6 - y);
        });

        // 그림 칸은 줄 높이에 맞춰서 (글보다 뒤에 그리지만, 이 줄 글들 아래 순서로 옮겨서 글이 위에 보이게)
        for (const L of later)
        {
            const n0 = c.list.length;

            morphCard(scene, c, L.x, rowTop, 88, rowH, L.id, L.has, 1);
            c.list.slice(n0).forEach((o, k) => c.moveTo(o, idx + k));
        }

        const gn = scene.text(c, m.x + 28, y + rowH / 2 - 10, G.name, 17, G.color, { big: true }).setOrigin(0, 0.5);
        const gc = scene.text(c, m.x + 28, y + rowH / 2 + 14, `${gp.got}/${gp.all}`, 13, gp.got === gp.all ? '#9be36b' : MUT, { shadow: 0 }).setOrigin(0, 0.5);

        if (small) { gn.y = y + rowH / 2 - gc.height / 2; gc.y = gn.y + gn.height / 2 + gc.height / 2 + 2; }

        y += rowH + 8;
    }
}

// 카드 격자 (딜러·벌레 탭 공용): 카드마다 draw(x, y, w)가 글을 그리고 아래 끝 y를 돌려준다.
// 한 줄의 높이는 그 줄에서 가장 긴 카드에 맞춘다(큰 화면은 예전처럼 126 고정)
function cardGrid ({ scene, c, m, MW, top, small }, ids, bg)
{
    const cols = small ? 3 : 4;
    const GAP = 10;
    const CW = Math.floor((MW - 56 - (small ? 16 : 0) - GAP * (cols - 1)) / cols);
    let y = top;

    for (let r = 0; r < ids.length; r += cols)
    {
        const row = ids.slice(r, r + cols);
        const gs = row.map(() => { const g = scene.add.graphics(); c.add(g); return g; });
        let CH = 126;

        row.forEach((id, i) =>
        {
            const x = m.x + 28 + i * (CW + GAP);
            const b = bg.draw(id, x, y, CW);

            if (small) CH = Math.max(CH, Math.ceil(b - y + 10));
        });
        row.forEach((id, i) => bg.back(gs[i], id, m.x + 28 + i * (CW + GAP), y, CW, CH));
        y += CH + 6;
    }
}

// 딜러 탭: 16종 카드 (4줄 × 4칸, 작은 화면은 3칸). 뽑아 본 딜러는 그림·이름·계열·출신지·능력, 아니면 실루엣+"???"
function dexDealers (ctx)
{
    const { scene, c, small } = ctx;

    cardGrid(ctx, Object.keys(DL), {
        back: (g, id, x, y, CW, CH) =>
        {
            g.fillStyle(EDGE).fillRect(x, y, CW, CH);
            g.fillStyle(SV.seenDl[id] ? 0x3b2c20 : 0x241b14).fillRect(x + 3, y + 3, CW - 6, CH - 6);
        },
        draw: (id, x, y, CW) =>
        {
            const D = DL[id];
            const n = SV.seenDl[id] || 0;
            const img = scene.add.image(x + 44, y + 44, (n ? 'rep-' : 'repsil-') + id);

            img.setScale(Math.min(76 / img.width, 64 / img.height));
            c.add(img);

            if (!n)
            {
                const q = scene.text(c, x + 92, y + 12, '???', 16, '#6b5a48', { shadow: 0 });
                const t = scene.text(c, x + 92, Math.max(y + 38, below(q, 2)), '아직 못 뽑았어요', 12, '#6b5a48', { shadow: 0, wrap: CW - 100 });

                return below(t);
            }

            // ★1·시너지 없는 기본 능력치 (게임 안 정보 창과 같은 계산)
            const st = dealerStats({ t: id, star: 1 }, null);
            const G = DEALERS.grades[D.grade];
            const stat = D.wall
                ? `보호막 ${DEALERS.wallPerStar} (웨이브마다)`
                : `공격 ${D.dmg} · ${D.rate}초마다 · 사거리 ${D.range >= 999 ? '전체' : D.range}`;
            const special = st.special.filter((t) => !t.startsWith('웨이브마다'));
            const tw = CW - 100;
            const t1 = scene.text(c, x + 92, y + 10, speciesName(id), 15, AMB, { shadow: 0, wrap: small ? tw : undefined });
            const t2 = scene.text(c, x + 92, small ? below(t1, 2) : y + 32, `${DEALERS.families[D.family]} · ${DEALERS.origins[D.origin]}`, 12, '#9be36b', { shadow: 0, wrap: small ? tw : undefined });
            const gy = small ? below(t2, 4) : y + 50;
            const gt = scene.add.text(x + 92, gy, G.name, { fontFamily: FONT, fontSize: `${fs(scene, 11)}px`, color: '#1a120c', backgroundColor: G.color, padding: { x: 4, y: 1 } });

            c.add(gt);
            scene.text(c, x + 92 + gt.width + 6, gy + 1, `${n}번 뽑음`, 11, MUT, { shadow: 0 });

            const s1 = scene.text(c, x + 10, small ? Math.max(y + 84, below(gt, 8)) : y + 74, stat, 12, INK, { shadow: 0, wrap: CW - 20 });
            const s2 = scene.text(c, x + 10, small ? below(s1, 4) : y + 92, special.length ? special.join(' · ') : D.tip, 11, special.length ? '#ffd9a0' : MUT, { shadow: 0, wrap: CW - 20 }).setLineSpacing(1);

            return below(s2);
        }
    });
}

// 벌레 탭: 숲·사막·동굴 벌레 카드 (4칸씩, 작은 화면은 3칸). 만난 벌레는 그림·이름·스테이지·능력치·특징·잡은 수, 아니면 실루엣+"???"
function dexBugs (ctx)
{
    const { scene, c, small } = ctx;
    const stageOf = (id) => STAGES.stages.find((st) => st.id === id) || { name: id, color: '#555555' };

    cardGrid(ctx, BUG_IDS, {
        back: (g, id, x, y, CW, CH) =>
        {
            g.fillStyle(EDGE).fillRect(x, y, CW, CH);
            g.fillStyle(id in SV.seenBug ? 0x3b2c20 : 0x241b14).fillRect(x + 3, y + 3, CW - 6, CH - 6);
            g.fillStyle(num(stageOf(EN[id].stage).color)).fillRect(x + 3, y + 3, 4, CH - 6); // 스테이지 색 띠
        },
        draw: (id, x, y, CW) =>
        {
            const T = EN[id];
            const met = id in SV.seenBug;
            const st = stageOf(T.stage);
            const img = scene.add.image(x + 48, y + 40, (met ? 'bugd-' : 'bugsil-') + id);

            img.setScale(Math.min(76 / img.width, 52 / img.height));
            c.add(img);

            const tw = CW - 106;
            let ty = y + 70;
            const tx = [];

            if (met)
            {
                const t1 = scene.text(c, x + 96, y + 10, T.name, 15, AMB, { shadow: 0, wrap: small ? tw : undefined });
                const t2 = scene.text(c, x + 96, small ? below(t1, 2) : y + 32, `체력 ${T.hp} · 속도 ${T.speed}`, 12, INK, { shadow: 0, wrap: small ? tw : undefined });
                const t3 = scene.text(c, x + 96, small ? below(t2, 2) : y + 50, `골드 ${T.gold} · 잡은 수 ${SV.seenBug[id] || 0}`, 11, MUT, { shadow: 0, wrap: small ? tw : undefined });

                tx.push(t3);
            }
            else
            {
                const q = scene.text(c, x + 96, y + 12, '???', 16, '#6b5a48', { shadow: 0 });

                tx.push(scene.text(c, x + 96, Math.max(y + 38, below(q, 2)), '아직 못 만났어요', 12, '#6b5a48', { shadow: 0, wrap: tw }));
            }

            if (small) ty = Math.max(ty, below(tx[0], 6));

            const tag = scene.add.text(x + 14, ty, T.boss ? `${st.name} · 보스` : st.name, {
                fontFamily: FONT, fontSize: `${fs(scene, 11)}px`, color: '#1a120c', backgroundColor: T.boss ? '#ff8a6a' : st.color, padding: { x: 4, y: 1 }
            });

            c.add(tag);
            if (!met) return below(tag);

            const d = scene.text(c, x + 14, small ? below(tag, 4) : y + 92, T.desc, 11, T.mark ? '#ffd9a0' : MUT, { shadow: 0, wrap: CW - 24 }).setLineSpacing(1);

            return below(d);
        }
    });
}

// ---------- 확률 공개 ----------
function openOdds (scene, back)
{
    const T = oddsTable();
    const small = isSmall(scene);
    const W = small ? 1100 : 720;
    const m = swapModal(scene, W, 520);
    const c = m.c;
    // 칸 자리: 큰 화면은 예전 그대로, 작은 화면은 글자 폭에 맞춘다
    const w0 = small ? Math.max(...[ '결과', '꽝', ...T.rows.map((r) => r.grade.name) ].map((l) => scene.textW(l, 14))) + 24 : 122;
    const w1 = small ? Math.max(...[ '확률', pct(T.miss), ...T.rows.map((r) => pct(r.chance)) ].map((l) => scene.textW(l, 14))) + 24 : 110;
    const xs = [ m.x + 28, m.x + 28 + w0, m.x + 28 + w0 + w1 ];
    let y = m.y + 22;

    const tt = scene.text(c, xs[0], y, '모프 슬롯 확률 공개', 24, AMB, { big: true });

    y = Math.max(y + 44, below(tt, 6));
    const st = scene.text(c, xs[0], y, '한 번 돌릴 때의 확률이에요. 같은 등급 안에서는 모프마다 똑같이 나눠요.', 12, MUT, { shadow: 0, wrap: W - 56 });

    y = Math.max(y + 30, below(st, 8));

    const row = (a, b, cc, color) =>
    {
        const t0 = scene.text(c, xs[0], y, a, 14, color || INK, { shadow: 0 });

        scene.text(c, xs[1], y, b, 14, color || INK, { shadow: 0 });
        const t2 = scene.text(c, xs[2], y, cc, 13, color || INK, { shadow: 0, wrap: small ? m.x + W - 28 - xs[2] : 420 });

        y = Math.max(y + 40, below(t2, 8), below(t0, 8));
    };

    row('결과', '확률', '모프(각각의 확률)', MUT);
    for (const r of T.rows) row(r.grade.name, pct(r.chance), r.morphs.map((x) => `${x.name} ${pct(r.each)}`).join(', '), r.grade.color);
    row('꽝', pct(T.miss), '3개가 맞지 않음', MUT);

    const bh = small ? tapSize(scene, 44) : 44;
    const by = Math.max(m.y + 520 - 64, y + 8);

    scene.button(m.x + W - 200, by, 172, bh, '돌아가기', back, { parent: c, size: 15 });
    if (by + bh + 20 > m.y + 520) scene.fitModal(m, by + bh + 20 - m.y);
}
