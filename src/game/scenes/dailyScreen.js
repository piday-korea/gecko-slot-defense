// 일일 창(기획서 10.8)과 오프라인 보상 받기 창. 둥지 씬이 띄운다(text·button·openModal·closeModal 도구 사용, upgradeScreen.js와 같은 방식).
// 일일 창: 왼쪽 = 일일 미션 3개(진행 막대 + [받기]), 오른쪽 = 일일 보스 사냥(오늘의 보스, 남은 횟수, 보상 표, [도전!]).
// 잠긴 칸은 자물쇠 + 열리는 조건. 숫자는 daily.json(dailyLogic.js)에서 읽는다.
import { initSound, sfx } from '../audio/sfx';
import { SV } from '../save';
import { C } from './uiKit';
import { josa } from '../josa';
import { stageById } from '../battle/stageLogic';
import WAVES from '../../data/waves.json';
import {
    DAILY, missionsOpen, bossOpen, missions, missionText, claimMission,
    bossLeft, todayBoss, offlinePending, claimOffline
} from '../daily/dailyLogic';

const MW = 1180;
const MH = 640;
const WEEK = [ '일', '월', '화', '수', '목', '금', '토' ];

const num = (hex) => parseInt(hex.slice(1), 16);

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

    const m = scene.openModal(MW, MH);
    const c = m.c;
    const now = new Date();

    scene.text(c, m.x + 32, m.y + 24, '일일', 28, C.amb, { big: true });
    scene.text(c, m.x + 32, m.y + 68, `오늘 ${now.getMonth() + 1}월 ${now.getDate()}일 (${WEEK[now.getDay()]}) · 미션과 보스 횟수는 기기 시간 자정에 새로 바뀌어요.`, 14, C.mut, { shadow: 0 });
    scene.text(c, m.x + MW - 32 - 170, m.y + 22, `둥지 골드 ${SV.nestGold.toLocaleString()}`, 18, C.amb, { shadow: 0 }).setOrigin(1, 0);
    scene.text(c, m.x + MW - 32 - 170, m.y + 48, `둥지 슈퍼푸드 ${SV.nestSf.toLocaleString()}`, 16, '#ff8fc0', { shadow: 0 }).setOrigin(1, 0);
    scene.button(m.x + MW - 32 - 150, m.y + 18, 150, 64, '닫기', () =>
    {
        initSound(scene);
        scene.closeModal();
        if (opts.onClose) opts.onClose();
    }, { parent: c, size: 18 });

    const CW = (MW - 64 - 24) / 2;
    const CH = MH - 112 - 28;

    missionCard(scene, c, m.x + 32, m.y + 112, CW, CH, opts);
    bossCard(scene, c, m.x + 32 + CW + 24, m.y + 112, CW, CH, opts);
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

    scene.text(c, x + 22, y + 52, `미션마다 둥지 골드 ${M.gold} + 슈퍼푸드 ${M.sf} · 세 개 모두 하면 슈퍼푸드 +${M.allSf} 더!`, 13, C.cream, { shadow: 0, wrap: w - 44 });

    const list = missions();
    const RH = 112;
    const BW = 132;

    if (!list.length) scene.text(c, x + 22, y + 100, '오늘 낼 수 있는 미션이 없어요', 16, C.mut, { shadow: 0 });

    list.forEach((ms, i) =>
    {
        const ry = y + 84 + i * RH;
        const bx = x + w - 22 - BW;
        const barW = bx - 16 - (x + 22);

        g.fillStyle(0x000000, 0.25).fillRect(x + 14, ry, w - 28, RH - 10);
        scene.text(c, x + 26, ry + 12, missionText(ms.def), 18, ms.got ? C.mut : C.ink, { shadow: 0 });

        // 진행 막대
        const p = ms.n / ms.target;
        const by = ry + 46;

        g.fillStyle(C.edge).fillRect(x + 22, by, barW, 26);
        g.fillStyle(0x3b2c20).fillRect(x + 25, by + 3, barW - 6, 20);
        g.fillStyle(ms.done ? 0x9be36b : 0xffc04a).fillRect(x + 25, by + 3, Math.round((barW - 6) * p), 20);
        scene.text(c, x + 22 + barW / 2, by + 13, `${ms.n.toLocaleString()} / ${ms.target.toLocaleString()}`, 14, C.ink, { shadow: 2 }).setOrigin(0.5);

        const label = ms.got ? '받았어요' : ms.done ? '받기' : '진행 중';
        const b = scene.button(bx, ry + 14, BW, 72, label, () =>
        {
            initSound(scene);
            const r = claimMission(i);

            if (!r.ok) { sfx.no(); return; }

            sfx.drop();
            if (scene.coins) scene.coins(18, bx + BW / 2, ry + 50);
            if (scene.refreshBack) scene.refreshBack(); // 받은 골드·슈퍼푸드를 창 뒤 둥지 화면에도 바로
            openDaily(scene, opts);
            if (scene.toast) scene.toast(`둥지 골드 +${r.gold} · 슈퍼푸드 +${r.sf}${r.all ? `\n세 개 모두 완료! 슈퍼푸드 +${r.all} 더` : ''}`);
        }, ms.done && !ms.got
            ? { parent: c, size: 20, color: '#2a1700', grad: [ 0xffd36b, 0xe09b1d ] }
            : { parent: c, size: 16, color: '#8a7a66', bg: 0x241b14 });

        if (!ms.done || ms.got) b.setEnabled(false);
    });

    const done = list.length && list.every((x) => x.got);

    scene.text(c, x + w / 2, y + h - 34, done ? `오늘 미션 완료! (보너스 슈퍼푸드 +${M.allSf} 받음)` : '미션은 판이 끝날 때 진행돼요 (먹이주기는 바로)', 14, done ? '#9be36b' : C.mut, { shadow: 0 }).setOrigin(0.5, 0);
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

    // 보스 그림 (왼쪽 위 상자)
    const ix = x + 22;
    const iy = y + 60;
    const IW = 170;
    const IH = 130;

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

    const tx = ix + IW + 20;

    scene.text(c, tx, iy, `오늘(${WEEK[now.getDay()]})의 보스`, 14, C.mut, { shadow: 0 });
    scene.text(c, tx, iy + 22, boss.name, 34, C.ink, { big: true });
    scene.text(c, tx, iy + 70, `${st.name}${boss.big ? ' · 큰 보스' : ''} · ${BD.waves}웨이브 짧은 판`, 14, C.cream, { shadow: 0 });
    scene.text(c, tx, iy + 92, boss.swapped ? '아직 안 연 스테이지라 숲 보스로 바뀌었어요' : `요일마다 보스가 바뀌어요`, 13, boss.swapped ? '#ffb36b' : C.mut, { shadow: 0, wrap: x + w - 22 - tx });

    // 보상 표
    let ry = iy + IH + 18;

    scene.text(c, x + 22, ry, '버틴 웨이브에 따른 보상', 15, C.amb, { shadow: 0 });
    ry += 26;
    BD.rewards.forEach((r, i) =>
    {
        scene.text(c, x + 40, ry, `${i + 1}웨이브`, 15, C.ink, { shadow: 0 });
        scene.text(c, x + 150, ry, `둥지 골드 ${r.gold}`, 15, C.amb, { shadow: 0 });
        scene.text(c, x + 320, ry, `슈퍼푸드 ${r.sf}`, 15, '#ff8fc0', { shadow: 0 });
        ry += 24;
    });
    ry += 6;
    scene.text(c, x + 22, ry, `시작 골드 ${josa(BD.startGold, '으로')} 딜러를 빠르게 깔고 싸워요. 크레 경험치는 보통 판처럼 받아요. 먹이 버프·출발 준비는 쓰지 않고 다음 보통 판에 남아요.`, 13, C.mut, { shadow: 0, wrap: w - 44 });

    // 남은 횟수 + [도전!]
    const by = y + h - 22 - 76;

    scene.text(c, x + 22, by + 10, `오늘 남은 도전`, 15, C.mut, { shadow: 0 });
    scene.text(c, x + 22, by + 34, `${left} / ${BD.perDay}`, 30, left ? C.amb : '#8a7a66', { big: true });

    const bw = w - 44 - 170;
    const b = scene.button(x + w - 22 - bw, by, bw, 76, left ? '도전!' : '내일 다시', () =>
    {
        initSound(scene);
        // 여기서는 남은 횟수만 본다. 횟수는 첫 웨이브가 실제로 시작될 때 쓴다(battle.js commitRun)
        if (!bossOpen() || bossLeft() <= 0) { sfx.no(); return; }
        scene.closeModal();
        if (opts.onBoss) opts.onBoss(boss);
    }, left ? { parent: c, size: 26, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ] } : { parent: c, size: 18, color: '#8a7a66', bg: 0x241b14 });

    if (!left) b.setEnabled(false, `오늘 도전을 다 했어요 · 자정에 다시 ${BD.perDay}번`);
}

// ---------- 오프라인 보상 받기 창 ----------
// 둥지에 들어올 때 받을 게 있으면 띄운다. onDone() = 받은 뒤(둥지 다시 그리기)
export function openOffline (scene, onDone)
{
    const p = offlinePending();

    if (!p) return false;

    const W = 640;
    const Hh = 400;
    const m = scene.openModal(W, Hh);
    const c = m.c;
    const hh = Math.floor(p.min / 60);
    const mm = p.min % 60;
    const maxH = DAILY.offline.maxHours;

    scene.text(c, m.x + W / 2, m.y + 28, '자리 비운 동안', 28, C.amb, { big: true }).setOrigin(0.5, 0);
    scene.text(c, m.x + W / 2, m.y + 76, `크레가 혼자 사냥했어요 · ${hh ? `${hh}시간 ` : ''}${mm}분${p.min >= maxH * 60 ? ` (최대 ${maxH}시간)` : ''}`, 16, C.cream, { shadow: 0 }).setOrigin(0.5, 0);
    scene.text(c, m.x + W / 2, m.y + 120, `둥지 골드 +${p.gold.toLocaleString()}`, 40, C.amb, { big: true }).setOrigin(0.5, 0);
    scene.text(c, m.x + W / 2, m.y + 184, `크레 경험치 +${p.exp.toLocaleString()}   ·   둥지 슈퍼푸드 +${p.sf}`, 18, C.ink, { shadow: 0 }).setOrigin(0.5, 0);
    scene.text(c, m.x + W / 2, m.y + 220, `시간당 골드 ${DAILY.offline.goldBase} + 스테이지별 최고 웨이브 합 × ${DAILY.offline.goldPerWave} · 최대 ${maxH}시간까지 쌓여요`, 13, C.mut, { shadow: 0, align: 'center', wrap: W - 60 }).setOrigin(0.5, 0);

    scene.button(m.x + (W - 240) / 2, m.y + Hh - 32 - 76, 240, 76, '받기', () =>
    {
        initSound(scene);
        const r = claimOffline();

        scene.closeModal();
        if (!r) return;
        sfx.drop();
        if (scene.coins) scene.coins(30, scene.L.W / 2, 360);
        if (r.after > r.before) scene.time.delayedCall(300, () => sfx.lvl());
        if (onDone) onDone(r);
    }, { parent: c, size: 26, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ] });

    return true;
}
