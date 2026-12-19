// 일일 창(기획서 10.8)과 오프라인 보상 받기 창. 둥지 씬이 띄운다(text·button·openModal·closeModal 도구 사용, upgradeScreen.js와 같은 방식).
// 일일 창: 왼쪽 = 일일 미션 3개(진행 막대 + [받기]), 오른쪽 = 일일 보스 사냥(오늘의 보스, 남은 횟수, 보상 표, [도전!]).
// 잠긴 칸은 자물쇠 + 열리는 조건. 숫자는 daily.json(dailyLogic.js)에서 읽는다.
import { initSound, sfx } from '../audio/sfx';
import { SV } from '../save';
import { C, isSmall, sceneH, tapSize } from './uiKit';
import { josa } from '../josa';
import { stageById } from '../battle/stageLogic';
import WAVES from '../../data/waves.json';
import {
    DAILY, missionsOpen, bossOpen, missions, missionText, claimMission,
    bossLeft, bossToday, addBossTry, todayBoss, offlinePending, claimOffline
} from '../daily/dailyLogic';
import { showRewarded } from '../../ads/adService';
import { PLACES, adLeft, leftTag, SOLD_OUT } from '../../ads/adLimits';

const MW0 = 1180; // 창 크기 (큰 화면)
const MH0 = 640;
const WEEK = [ '일', '월', '화', '수', '목', '금', '토' ];

const num = (hex) => parseInt(hex.slice(1), 16);
const below = (t, gap = 0) => t.y + t.height + gap; // 글(위쪽 기준) 바로 아래 y

// 카드 바탕 (검은 테두리 + 색 판)
function card (scene, c, x, y, w, h, col)
{
    const g = scene.add.graphics();

    c.add(g);
    g.fillStyle(C.edge).fillRect(x, y, w, h);
    g.fillStyle(0x5c4632).fillRect(x + 3, y + 3, w - 6, h - 6);
    g.fillStyle(col).fillRect(x + 6, y + 6, w - 12, h - 12);

    return g;
}

// 잠긴 칸: 자물쇠 + 조건
function locked (scene, c, g, x, y, w, h, line1, line2)
{
    if (scene.drawLock) scene.drawLock(g, x + w / 2, y + h / 2 - 50);
    scene.text(c, x + w / 2, y + h / 2 + 4, line1, 20, C.cream, { shadow: 0, align: 'center', wrap: w - 60 }).setOrigin(0.5, 0);
    if (line2) scene.text(c, x + w / 2, y + h / 2 + 40, line2, 15, C.mut, { shadow: 0, align: 'center', wrap: w - 60 }).setOrigin(0.5, 0);
}

// opts.onClose() = 닫을 때(둥지 다시 그리기), opts.onBoss(boss) = [도전!]을 눌렀을 때(횟수는 이미 씀)
export function openDaily (scene, opts = {})
{
    if (scene.modal) { scene.modal.destroy(); scene.modal = null; } // 창만 갈아 끼움

    // 작은 화면(폰)은 글씨가 커서 창을 화면에 맞춰 크게 (글은 실제 높이만큼 차례로 쌓는다)
    const small = isSmall(scene);
    const MW = small ? Math.max(MW0, Math.min(scene.L.W - 40, 1500)) : MW0;
    const MH = small ? Math.min(sceneH(scene) - 16, 704) : MH0;
    const m = scene.openModal(MW, MH);
    const c = m.c;
    const now = new Date();
    const xb = tapSize(scene, 64); // 닫기 버튼 높이

    const tt = scene.text(c, m.x + 32, m.y + 24, '일일', 28, C.amb, { big: true });
    const g1 = scene.text(c, m.x + MW - 32 - 170, m.y + 22, `둥지 골드 ${SV.nestGold.toLocaleString()}`, 18, C.amb, { shadow: 0 }).setOrigin(1, 0);
    const g2 = scene.text(c, g1.x, Math.max(m.y + 48, below(g1, 2)), `둥지 슈퍼푸드 ${SV.nestSf.toLocaleString()}`, 16, '#ff8fc0', { shadow: 0 }).setOrigin(1, 0);
    const sub = scene.text(c, m.x + 32, Math.max(m.y + 68, below(tt, 6)), `오늘 ${now.getMonth() + 1}월 ${now.getDate()}일 (${WEEK[now.getDay()]}) · 미션과 보스 횟수는 기기 시간 자정에 새로 바뀌어요.`, 14, C.mut, { shadow: 0 });

    // 돈 글자와 겹치면 그 왼쪽까지만 쓰고 줄을 바꾼다
    if (sub.y < below(g2) && sub.x + sub.width > g1.x - Math.max(g1.width, g2.width) - 16)
    {
        sub.setWordWrapWidth(g1.x - Math.max(g1.width, g2.width) - 24 - sub.x, true);
    }
    scene.button(m.x + MW - 32 - 150, m.y + 18, 150, xb, '닫기', () =>
    {
        initSound(scene);
        scene.closeModal();
        if (opts.onClose) opts.onClose();
    }, { parent: c, size: 18 });

    const top = Math.max(112, below(sub, 14) - m.y, below(g2, 12) - m.y, 18 + xb + 12); // 카드 위쪽
    const CW = (MW - 64 - 24) / 2;
    const CH = MH - top - 28;

    missionCard(scene, c, m.x + 32, m.y + top, CW, CH, opts);
    bossCard(scene, c, m.x + 32 + CW + 24, m.y + top, CW, CH, opts);
}

// ---------- 일일 미션 ----------
function missionCard (scene, c, x, y, w, h, opts)
{
    const M = DAILY.missions;
    const g = card(scene, c, x, y, w, h, 0x2f3a22);

    scene.text(c, x + 22, y + 18, '일일 미션', 22, C.amb, { big: true });

    if (!missionsOpen())
    {
        locked(scene, c, g, x, y, w, h, `크레 ${josa(`Lv.${M.unlockLv}`, '가')} 되면 열려요`, `지금 Lv.${SV.lv}`);

        return;
    }

    const ht = scene.text(c, x + 22, y + 52, `미션마다 둥지 골드 ${M.gold} + 슈퍼푸드 ${M.sf} · 세 개 모두 하면 슈퍼푸드 +${M.allSf} 더!`, 13, C.cream, { shadow: 0, wrap: w - 44 });

    const list = missions();
    const BW = 132;
    const BH = tapSize(scene, 72);
    let ry = Math.max(y + 84, below(ht, 10));

    if (!list.length) scene.text(c, x + 22, ry + 16, '오늘 낼 수 있는 미션이 없어요', 16, C.mut, { shadow: 0 });

    list.forEach((ms, i) =>
    {
        const bx = x + w - 22 - BW;
        const barW = bx - 16 - (x + 22);
        const mt = scene.text(c, x + 26, ry + 12, missionText(ms.def), 18, ms.got ? C.mut : C.ink, { shadow: 0, wrap: barW });

        // 진행 막대 (미션 글 아래)
        const p = ms.n / ms.target;
        const by = Math.max(ry + 46, below(mt, 6));
        const RH = Math.max(112, by + 26 + 12 - ry + 10, BH + 28 + 10); // 한 줄 높이 (아래 10은 줄 사이)

        g.fillStyle(0x000000, 0.25).fillRect(x + 14, ry, w - 28, RH - 10);
        g.fillStyle(C.edge).fillRect(x + 22, by, barW, 26);
        g.fillStyle(0x3b2c20).fillRect(x + 25, by + 3, barW - 6, 20);
        g.fillStyle(ms.done ? 0x9be36b : 0xffc04a).fillRect(x + 25, by + 3, Math.round((barW - 6) * p), 20);
        scene.text(c, x + 22 + barW / 2, by + 13, `${ms.n.toLocaleString()} / ${ms.target.toLocaleString()}`, 14, C.ink, { shadow: 2 }).setOrigin(0.5);

        const label = ms.got ? '받았어요' : ms.done ? '받기' : '진행 중';
        const bty = ry + Math.round((RH - 10 - BH) / 2);
        const b = scene.button(bx, bty, BW, BH, label, () =>
        {
            initSound(scene);
            const r = claimMission(i);

            if (!r.ok) { sfx.no(); return; }

            sfx.drop();
            if (scene.coins) scene.coins(18, bx + BW / 2, bty + BH / 2);
            if (scene.refreshBack) scene.refreshBack(); // 받은 골드·슈퍼푸드를 창 뒤 둥지 화면에도 바로
            openDaily(scene, opts);
            if (scene.toast) scene.toast(`둥지 골드 +${r.gold} · 슈퍼푸드 +${r.sf}${r.all ? `\n세 개 모두 완료! 슈퍼푸드 +${r.all} 더` : ''}`);
        }, ms.done && !ms.got
            ? { parent: c, size: 20, color: '#2a1700', grad: [ 0xffd36b, 0xe09b1d ] }
            : { parent: c, size: 16, color: '#8a7a66', bg: 0x241b14 });

        if (!ms.done || ms.got) b.setEnabled(false);
        ry += RH;
    });

    const done = list.length && list.every((x) => x.got);

    scene.text(c, x + w / 2, y + h - 18, done ? `오늘 미션 완료! (보너스 슈퍼푸드 +${M.allSf} 받음)` : '미션은 판이 끝날 때 진행돼요 (먹이주기는 바로)', 14, done ? '#9be36b' : C.mut, { shadow: 0, align: 'center', wrap: w - 44 }).setOrigin(0.5, 1);
}

// ---------- 일일 보스 사냥 ----------
function bossCard (scene, c, x, y, w, h, opts)
{
    const BD = DAILY.boss;
    const g = card(scene, c, x, y, w, h, 0x3a2430);

    scene.text(c, x + 22, y + 18, '일일 보스 사냥', 22, C.amb, { big: true });

    if (!bossOpen())
    {
        locked(scene, c, g, x, y, w, h, `${stageById(BD.unlockClear).name} ${WAVES.totalWaves}웨이브를 클리어하면 열려요`, '');

        return;
    }

    const boss = todayBoss();
    const st = stageById(boss.stage);
    const left = bossLeft();
    const now = new Date();

    // 오른쪽 글 (보스 이름 등). 그림 상자 높이는 글 높이에 맞춘다
    const ix = x + 22;
    const iy = y + 60;
    const IW = 170;
    const tx = ix + IW + 20;
    const tw = x + w - 22 - tx;
    const t1 = scene.text(c, tx, iy, `오늘(${WEEK[now.getDay()]})의 보스`, 14, C.mut, { shadow: 0 });
    const t2 = scene.text(c, tx, Math.max(iy + 22, below(t1, 2)), boss.name, 34, C.ink, { big: true });
    const t3 = scene.text(c, tx, Math.max(iy + 70, below(t2, 4)), `${st.name}${boss.big ? ' · 큰 보스' : ''} · ${BD.waves}웨이브 짧은 판`, 14, C.cream, { shadow: 0, wrap: tw });
    const t4 = scene.text(c, tx, Math.max(iy + 92, below(t3, 2)), boss.swapped ? '아직 안 연 스테이지라 숲 보스로 바뀌었어요' : `요일마다 보스가 바뀌어요`, 13, boss.swapped ? '#ffb36b' : C.mut, { shadow: 0, wrap: tw });
    const IH = Math.max(130, below(t4) - iy);

    // 보스 그림 (왼쪽 위 상자)
    g.fillStyle(C.edge).fillRect(ix, iy, IW, IH);
    g.fillStyle(num(st.color)).fillRect(ix + 3, iy + 3, IW - 6, IH - 6);
    g.fillStyle(0x000000, 0.3).fillRect(ix + 3, iy + 3, IW - 6, IH - 6);

    const key = `bug-${boss.id}-0`;

    if (scene.textures.exists(key))
    {
        const src = scene.textures.get(key).getSourceImage();
        const sc = Math.max(1, Math.floor(Math.min((IW - 20) / src.width, (IH - 20) / src.height)));
        const img = scene.add.image(ix + IW / 2, iy + IH / 2, key).setScale(sc);

        c.add(img);
    }

    // 보상 표 (칸 자리는 글자 폭에 맞춘다)
    let ry = iy + IH + 18;
    const rt = scene.text(c, x + 22, ry, '버틴 웨이브에 따른 보상', 15, C.amb, { shadow: 0 });

    ry = Math.max(ry + 26, below(rt, 4));
    const c1 = x + 40;
    const c2 = Math.max(x + 150, c1 + scene.textW(`${BD.rewards.length}웨이브`, 15) + 20);
    const c3 = Math.max(x + 320, c2 + Math.max(...BD.rewards.map((r) => scene.textW(`둥지 골드 ${r.gold}`, 15))) + 20);

    const rTop = rt.y;
    const tRight = c3 + Math.max(...BD.rewards.map((r) => scene.textW(`슈퍼푸드 ${r.sf}`, 15))); // 표 오른쪽 끝

    BD.rewards.forEach((r, i) =>
    {
        const rw = scene.text(c, c1, ry, `${i + 1}웨이브`, 15, C.ink, { shadow: 0 });

        scene.text(c, c2, ry, `둥지 골드 ${r.gold}`, 15, C.amb, { shadow: 0 });
        scene.text(c, c3, ry, `슈퍼푸드 ${r.sf}`, 15, '#ff8fc0', { shadow: 0 });
        ry = Math.max(ry + 24, below(rw, 2));
    });

    // 남은 횟수 + [도전!]: 큰 화면은 카드 아래쪽. 작은 화면은 글씨가 커서 자리가 모자라니 보상 표 오른쪽에
    const BH = tapSize(scene, 76);
    const sideW = x + w - 22 - (tRight + 24);
    const side = isSmall(scene) && sideW >= 160;
    let bx;
    let by;
    let bw;

    if (side)
    {
        const lt = scene.text(c, tRight + 24 + sideW / 2, rTop, `오늘 남은 도전 ${left} / ${bossToday()}`, 15, left ? C.amb : '#8a7a66', { shadow: 0, align: 'center', wrap: sideW }).setOrigin(0.5, 0);

        bx = tRight + 24;
        by = below(lt, 8);
        bw = sideW;
        ry = Math.max(ry, by + BH + 4);
    }
    else
    {
        by = y + h - 22 - BH;
        bw = w - 44 - 170;
        bx = x + w - 22 - bw;

        const lt = scene.text(c, x + 22, by + 10, `오늘 남은 도전`, 15, C.mut, { shadow: 0 });

        scene.text(c, x + 22, Math.max(by + 34, below(lt, 2)), `${left} / ${bossToday()}`, 30, left ? C.amb : '#8a7a66', { big: true });
    }

    ry += 6;
    scene.text(c, x + 22, ry, `시작 골드 ${josa(BD.startGold, '으로')} 딜러를 빠르게 깔고 싸워요. 크레 경험치는 보통 판처럼 받아요. 먹이 버프·출발 준비는 쓰지 않고 다음 보통 판에 남아요.`, 13, C.mut, { shadow: 0, wrap: w - 44 });

    if (left)
    {
        scene.button(bx, by, bw, BH, '도전!', () =>
        {
            initSound(scene);
            // 여기서는 남은 횟수만 본다. 횟수는 첫 웨이브가 실제로 시작될 때 쓴다(battle.js commitRun)
            if (!bossOpen() || bossLeft() <= 0) { sfx.no(); return; }
            scene.closeModal();
            if (opts.onBoss) opts.onBoss(boss);
        }, { parent: c, size: 26, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ] });

        return;
    }

    // 횟수를 다 썼으면: [광고 보고 +1] (기획서 10.23, 하루 1회). 광고도 다 봤으면 흐린 "오늘은 다 봤어요"
    const AP = PLACES.dailyBoss;
    const canAd = adLeft('dailyBoss') > 0;
    const label = canAd ? `광고 보고 +${AP.tries}\n${leftTag('dailyBoss')}` : SOLD_OUT;
    let size = 18;

    while (size > 12 && Math.max(...label.split('\n').map((l) => scene.textW(l, size))) > bw - 16) size--;
    const b = scene.button(bx, by, bw, BH, label, async () =>
    {
        initSound(scene);
        const ok = await showRewarded('dailyBoss');

        if (!ok || !scene.sys.isActive()) return;
        addBossTry(AP.tries);
        openDaily(scene, opts); // 남은 횟수·[도전!]으로 다시 그림
        if (scene.toast) scene.toast(`일일 보스 도전 +${AP.tries}!`);
    }, canAd ? { parent: c, size, color: '#3a1d00', bg: 0x9be36b, up: true } : { parent: c, size, color: '#8a7a66', bg: 0x241b14, up: true });

    if (!canAd) b.setEnabled(false, `${SOLD_OUT} · 자정에 다시 ${BD.perDay}번`);
}

// ---------- 오프라인 보상 받기 창 ----------
// 둥지에 들어올 때 받을 게 있으면 띄운다. onDone() = 받은 뒤(둥지 다시 그리기)
export function openOffline (scene, onDone)
{
    const p = offlinePending();

    if (!p) return false;

    const W = isSmall(scene) ? 900 : 640; // 작은 화면은 글씨가 커서 넓게
    const m = scene.openModal(W, 400);
    const c = m.c;
    const hh = Math.floor(p.min / 60);
    const mm = p.min % 60;
    const maxH = DAILY.offline.maxHours;
    const BH = tapSize(scene, 76);

    // 글은 위에서부터 실제 높이만큼 쌓고, 창 높이를 마지막에 맞춘다
    const t1 = scene.text(c, m.x + W / 2, m.y + 28, '자리 비운 동안', 28, C.amb, { big: true }).setOrigin(0.5, 0);
    const t2 = scene.text(c, m.x + W / 2, Math.max(m.y + 76, below(t1, 8)), `크레가 혼자 사냥했어요 · ${hh ? `${hh}시간 ` : ''}${mm}분${p.min >= maxH * 60 ? ` (최대 ${maxH}시간)` : ''}`, 16, C.cream, { shadow: 0, align: 'center', wrap: W - 60 }).setOrigin(0.5, 0);
    const t3 = scene.text(c, m.x + W / 2, Math.max(m.y + 120, below(t2, 12)), `둥지 골드 +${p.gold.toLocaleString()}`, 40, C.amb, { big: true }).setOrigin(0.5, 0);
    const t4 = scene.text(c, m.x + W / 2, Math.max(m.y + 184, below(t3, 10)), `크레 경험치 +${p.exp.toLocaleString()}   ·   둥지 슈퍼푸드 +${p.sf}`, 18, C.ink, { shadow: 0, align: 'center', wrap: W - 60 }).setOrigin(0.5, 0);
    const t5 = scene.text(c, m.x + W / 2, Math.max(m.y + 220, below(t4, 8)), `시간당 골드 ${DAILY.offline.goldBase} + 스테이지별 최고 웨이브 합 × ${DAILY.offline.goldPerWave} · 최대 ${maxH}시간까지 쌓여요`, 13, C.mut, { shadow: 0, align: 'center', wrap: W - 60 }).setOrigin(0.5, 0);
    const by = Math.max(m.y + 400 - 32 - 76, below(t5, 16));

    scene.button(m.x + (W - 240) / 2, by, 240, BH, '받기', () =>
    {
        initSound(scene);
        const r = claimOffline();

        scene.closeModal();
        if (!r) return;
        sfx.drop();
        if (scene.coins) scene.coins(30, scene.L.W / 2, sceneH(scene) / 2);
        if (r.after > r.before) scene.time.delayedCall(300, () => sfx.lvl());
        if (onDone) onDone(r);
    }, { parent: c, size: 26, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ] });
    scene.fitModal(m, by + BH + 32 - m.y);

    return true;
}
