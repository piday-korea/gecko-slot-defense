// 하늘의 용 화면 (기획서 10.19): 합체 버튼, 고르기, 합체 연출, 하늘에 떠 있는 용, 브레스 연출.
// 규칙(합체 조건·세기·브레스 피해)은 battle/battle.js, 숫자는 data/battle.json의 dragon.
// 용은 격자 칸을 차지하지 않고 전장 하늘에 뜬다. 전장 위 글자(웨이브·보스)·정보 패널·알림 글자·먹이 버프 칩과
// 겹치지 않는 빈 하늘로 천천히 옮겨 가고, 빈 곳이 없으면 잠깐 화면 위로 비켜 난다(브레스는 계속 위에서 쏨).
import BATTLE from '../../data/battle.json';
import { COLX, LANE, FW, DL, speciesName } from '../battle/battle';
import { DRAGON_FRAME, dragonKey } from '../art/dragonArt';
import { confirmBox, tapSize, isSmall } from './uiKit';
import { sfx } from '../audio/sfx';

const DG = BATTLE.dragon;
const GOLD = [ 0xffd36b, 0xe09b1d ];
const OFF = [ 0x3b2c20, 0x3b2c20 ];

// 합체 연출 시간 (화면 시간, 배속·멈춤과 상관없이 같은 길이)
const GLOW = 0.45; // ① 합칠 딜러들(battle.json dragon.need마리)이 제자리에서 빛남
const GATHER = 1.0; // ② 한 점으로 모임
const BURST = 1.25; // ③ 번쩍
const RISE = 2.1; // ④ 용이 위로 솟음 → 끝
const SPEED = 110; // 빈 하늘로 옮겨 갈 때 속도 (전장 픽셀/초)
const BOB = 1; // 떠다니며 위아래로 흔들리는 폭

const label = {
    count: (n) => `3성 ${DG.need}마리 합체 (현재 ${Math.min(n, DG.need)}/${DG.need})`,
    pick: (k) => `고른 ${DG.need}마리 합체 (${k}/${DG.need})`,
    done: '하늘의 용 출전 중'
};

// 버튼 만들기 (전장 아래 시너지 줄 오른쪽 끝). 고르기 중에는 왼쪽에 [취소]
export function buildDragonBtn (scene)
{
    const size = 13;
    const w = Math.max(...[ label.count(0), label.pick(0), label.done ].map((s) => scene.textW(s, size))) + 28;
    const cw = scene.textW('취소', size) + 40;

    scene.dragonBtnW = w;
    scene.dragonCancelW = cw;
    // 전장 위 겹(over)에 둔다: 흐린 버튼을 눌렀을 때 버튼 위로 뜨는 이유 글자가 전장 그림에 가려지지 않게
    scene.dragonBtn = scene.button(0, 0, w, dragonBtnH(scene), label.count(0), () => pressDragon(scene), { size, parent: scene.over });
    scene.dragonCancel = scene.button(0, 0, cw, dragonBtnH(scene), '취소', () => endPick(scene), { size, parent: scene.over });
    scene.dragonCancel.c.setVisible(false);
    scene.dragonPick = null;
    scene.dragonIntro = null;
    scene.dragonPos = null;
    placeDragonBtn(scene);
}

// 버튼 높이: 시너지 줄 높이 안에서, 폰에서도 손가락 크기 이상
function dragonBtnH (scene)
{
    return Math.max(36, scene.synH - 12, isSmall(scene) ? tapSize(scene) : 0);
}

// 버튼 자리 (화면 크기가 바뀌면 다시)
export function placeDragonBtn (scene)
{
    const L = scene.L;
    const h = dragonBtnH(scene);
    const top = L.SY + L.SH;
    const room = L.RIGHT.y + L.FIELD_H - 4 - top; // 전장 아래 ~ 전장 판 안쪽 아래 끝
    const y = Math.round(top + Math.max(2, (room - h) / 2));
    const x = L.SX + L.SW - scene.dragonBtnW;

    scene.dragonBtn.c.setPosition(x, y);
    scene.dragonCancel.c.setPosition(x - 6 - scene.dragonCancelW, y);
}

// 시너지 칩이 쓸 수 있는 폭 (합체 버튼 자리를 뺌)
export const synergyRoom = (scene) => scene.L.SW - (scene.dragonBtnW || 0) - 10;

// 매 프레임: 버튼 글자·밝기
export function updateDragonBtn (scene)
{
    const S = scene.S;
    const B = scene.battle;
    const btn = scene.dragonBtn;
    const n = B.dragonCands().length;
    const P = scene.dragonPick;

    if (P)
    {
        // 고른 딜러가 사라졌으면(먹이로 바꾸기·교체) 빼고, 고를 수 없게 되면 고르기를 끝냄
        scene.dragonPick = P.filter((d) => S.dl.includes(d));
        if (!B.dragonCanMerge() || S.pending) endPick(scene); // 새 딜러를 들고 있으면 배치가 먼저
    }

    const pick = scene.dragonPick;
    let on;

    if (S.dragonUsed)
    {
        btn.setLabel(label.done);
        on = false;
        btn.setEnabled(false, '합체는 한 판에 한 번만 할 수 있어요');
    }
    else if (pick)
    {
        btn.setLabel(label.pick(pick.length));
        on = pick.length === DG.need;
        btn.setEnabled(on && !S.over, `합칠 3성 딜러를 ${DG.need}마리 눌러 골라요 (지금 ${pick.length}마리)`);
    }
    else
    {
        btn.setLabel(label.count(n));
        on = n >= DG.need && !S.over;
        btn.setEnabled(on, S.over ? null : `3성 딜러가 ${DG.need}마리 있어야 해요 (지금 ${n}마리)`);
    }

    btn.setGrad(on ? GOLD : OFF, on ? '#3a1d00' : '#f7eddb');
    scene.dragonCancel.c.setVisible(!!pick);
    scene.synRow.setVisible(!pick); // 고르는 동안은 [취소] 자리
}

// 합체 버튼을 눌렀을 때: 3성이 딱 need마리(battle.json dragon.need)면 확인 창, 더 많으면 필드에서 need마리 고르기
function pressDragon (scene)
{
    const S = scene.S;
    const B = scene.battle;

    if (scene.modal || S.over) return;

    if (scene.dragonPick)
    {
        if (scene.dragonPick.length === DG.need) summon(scene, scene.dragonPick);

        return;
    }

    const cands = B.dragonCands();

    if (!B.dragonCanMerge()) return;

    if (cands.length > DG.need)
    {
        if (S.pending) { scene.showBanner('먼저 새 딜러를 배치하거나 먹이로 바꿔요'); sfx.no(); return; }
        scene.dragonPick = [];
        S.sel = null;
        scene.showBanner(`합칠 3성 딜러 ${DG.need}마리를 눌러 골라요`);

        return;
    }

    // 딱 need마리: 확인하고 합체 (되돌릴 수 없으니 한 번 묻는다). 확인 창이 떠 있는 동안 전투는 멈춤
    const was = S.paused;
    const names = cands.map((d) => speciesName(d.t)).join(', ');
    const box = confirmBox(scene, scene.modalLayer, {
        title: '하늘의 용 합체',
        text: `3성 ${names}\n${DG.need}마리를 합쳐 하늘의 용을 불러요.\n${DG.need}칸은 빈칸이 되고, 합체는 한 판에 한 번만 할 수 있어요.`,
        yes: '합체!',
        onYes: () => summon(scene, cands)
    });

    S.paused = true;
    scene.modal = box;
    box.once('destroy', () =>
    {
        if (scene.S !== S) return;
        S.paused = was;
        if (scene.modal === box) scene.modal = null;
    });
}

function endPick (scene)
{
    scene.dragonPick = null;
}

function summon (scene, list)
{
    endPick(scene);
    if (!scene.battle.summonDragon(list)) sfx.no();
}

// 전장을 눌렀을 때(고르기 중): 3성 딜러를 눌러 고르기/빼기. 처리했으면 true
export function dragonFieldTap (scene, c, r)
{
    const P = scene.dragonPick;

    if (!P) return false;

    const d = c >= 0 && r >= 0 ? scene.battle.occ(c, r) : null;

    if (!d || d.star < DG.star)
    {
        scene.showBanner(d ? '3성 딜러만 고를 수 있어요' : `합칠 3성 딜러 ${DG.need}마리를 눌러 골라요`);
        sfx.no();

        return true;
    }

    const i = P.indexOf(d);

    if (i >= 0) P.splice(i, 1);
    else if (P.length < DG.need) { P.push(d); sfx.place(); }
    else { scene.showBanner(`이미 ${DG.need}마리를 골랐어요 · 고른 딜러를 다시 누르면 빠져요`); sfx.no(); }

    return true;
}

// 하늘의 용을 눌렀을 때: 세기 안내. 처리했으면 true
export function dragonInfoTap (scene, lx, ly)
{
    const S = scene.S;
    const P = scene.dragonPos;

    if (!S.dragon || !P || scene.dragonIntro) return false;

    const sz = scene.texSize(dragonKey(0));

    if (lx < P.x || lx > P.x + sz.w || ly < P.y || ly > P.y + sz.h) return false;

    const B = scene.battle;
    const one = Math.round(B.dragonBreathTotal(1));
    const four = Math.round(B.dragonBreathTotal(DG.hitMult.length));

    scene.showBanner(`하늘의 용 · ${DG.cooldown}초마다 브레스\n한 번에 총 ${one.toLocaleString()} ~ ${four.toLocaleString()} 피해를 맞은 곤충이 나눠 받아요`);

    return true;
}

// 합체 순간 (battle.js summonDragon이 부름): 화면 흔들림 + 연출 시작
export function startDragonIntro (scene, m)
{
    scene.dragonIntro = { from: m.from, t0: scene.lastT || 0, S: scene.S, burst: false };
    scene.dragonPos = null;
    scene.shake();
    sfx.dragonMerge();
    scene.showBanner('하늘의 용 합체!');
}

// 판이 새로 시작될 때
export function resetDragonUi (scene)
{
    scene.dragonPick = null;
    scene.dragonIntro = null;
    scene.dragonPos = null;
}

// ---------- 그리기 (Game.drawField가 매 프레임 부름) ----------
// 전장 좌표로 바꾼 "피해야 할 상자"들: 전장 위 글자, 보스 체력 막대, 먹이 버프 칩, 정보 패널, 알림 글자, 새 벌레 안내, 알 보너스 글자
function avoidBoxes (scene)
{
    const L = scene.L;
    const out = [];
    const add = (x, y, w, h) => out.push({ x: (x - L.SX) / L.Z, y: (y - L.SY) / L.Z, w: w / L.Z, h: h / L.Z });
    const addB = (o, grow = 0) => { const b = o.getBounds(); add(b.x, b.y - grow, b.width, b.height + grow * 2); };

    for (const t of [ scene.wvText, scene.bossName, scene.endlessText, scene.eggText, scene.eggSub ]) if (t.text && t.visible) addB(t);
    if (scene.bossName.text) add(L.SX + 8, scene.bossName.y + 22, Math.round(L.SW * 0.4) + 4, 12);
    if (scene.buffBox && scene.buffBox.list.length) addB(scene.buffBox);
    if (scene.info && scene.infoBox) add(scene.infoBox.x, scene.infoBox.y, scene.infoBox.w, scene.infoBox.h);
    if (scene.banner.alpha > 0.01 && scene.banner.text) addB(scene.banner, scene.banner.height * 0.25);
    if (scene.bugNote.alpha > 0.01) addB(scene.bugNote);

    return out;
}

// 용이 갈 자리(왼쪽 위 모서리, 전장 좌표): 피할 상자와 안 겹치는 하늘 중 지금 자리에서 가깝고 기본 자리(왼쪽 위)에 가까운 곳.
// 땅 위 딜러 ★·날아다니는 벌레를 가리지 않게 용 아래 끝은 하늘 안(maxBottom)까지만. 빈 곳이 없으면 화면 위로 비켜 남
function pickSpot (scene, w, h, cur)
{
    const boxes = avoidBoxes(scene);
    const maxBottom = 62;
    const home = { x: 64, y: 1 };
    let best = null;
    let bestCost = Infinity;

    for (let y = 1; y + h + BOB <= maxBottom; y += 3)
    {
        for (let x = 2; x + w <= FW - 2; x += 3)
        {
            const hit = boxes.some((b) => x - 2 < b.x + b.w && x + w + 2 > b.x && y - BOB - 1 < b.y + b.h && y + h + BOB + 1 > b.y);

            if (hit) continue;

            const cost = Math.hypot(x - cur.x, y - cur.y) + 0.3 * Math.hypot(x - home.x, y - home.y);

            if (cost < bestCost) { bestCost = cost; best = { x, y }; }
        }
    }

    return best || { x: cur.x, y: -h - 10 };
}

// 하늘의 용 그리기: 합체 연출 → 하늘에서 떠다니기 + 브레스
export function drawDragon (scene, t, a2)
{
    const S = scene.S;
    const G = S.dragon;
    const I = scene.dragonIntro && scene.dragonIntro.S === S ? scene.dragonIntro : null;
    const go = scene.gTop;
    const R = (c, x, y, w, h) => scene.rect(go, c, x, y, w, h);

    drawPick(scene, t, a2);

    if (!G) { scene.dragonIntro = null; scene.dragonPos = null; return; }

    const sz = scene.texSize(dragonKey(0));
    const dt = Math.min(0.1, Math.max(0, t - (scene.dragonT ?? t)));

    scene.dragonT = t;
    if (!scene.dragonPos) scene.dragonPos = pickSpot(scene, sz.w, sz.h, { x: 64, y: 1 });

    // 빈 하늘로 천천히 옮겨 감
    const P = scene.dragonPos;
    const goal = pickSpot(scene, sz.w, sz.h, P);
    const dx = goal.x - P.x;
    const dy = goal.y - P.y;
    const dist = Math.hypot(dx, dy);
    const step = SPEED * dt * (I ? 0 : 1);

    if (dist <= step) { P.x = goal.x; P.y = goal.y; }
    else { P.x += dx / dist * step; P.y += dy / dist * step; }

    // 브레스 중(쏜 뒤 0.5초)이면 입 벌린 그림
    const br = S.fx.find((f) => f.k === 'breath');
    const breathing = br && br.t > br.T - 0.5;
    const frame = breathing ? DRAGON_FRAME.breath : Math.floor(t * 2.6) % 2 ? DRAGON_FRAME.idle1 : DRAGON_FRAME.idle0;
    const bob = Math.round(Math.sin(t * 1.7) * BOB);
    let x = Math.round(P.x);
    let y = Math.round(P.y) + bob;
    let alpha = 1;

    if (I)
    {
        const k = t - I.t0;
        const gx = COLX[1];
        const gy = LANE[1] - 6;

        drawGather(scene, I, k, gx, gy, a2);
        if (k < BURST) return; // 아직 용이 안 나옴

        if (k < RISE)
        {
            const p = (k - BURST) / (RISE - BURST);
            const q = 1 - (1 - p) * (1 - p);

            x = Math.round(gx - sz.w / 2 + (P.x - (gx - sz.w / 2)) * q);
            y = Math.round(gy - sz.h + (P.y - (gy - sz.h)) * q);
            alpha = Math.min(1, p * 3);

            // 솟아오르는 반짝이 꼬리
            for (let i = 0; i < 8; i++)
            {
                const s = (i / 8 + t * 2) % 1;

                R('#ffe14a' + a2((1 - s) * (1 - p)), Math.round(x + sz.w / 2 + Math.sin(i * 2.3 + t * 9) * 10), Math.round(y + sz.h + s * 18), 2, 2);
            }
        }
        else
        {
            scene.dragonIntro = null;
            G.hold = false; // 연출이 끝나면 브레스 시작 (battle.js stepDragon)
        }
    }

    scene.spr(dragonKey(frame), x, y, 1500, alpha);

    // 브레스: 입에서 불줄기가 쏟아져 맨 앞 적부터 뒤로 range칸을 태움
    if (br) drawBreath(scene, br, x + sz.w - 3, y + 16, t, a2);
}

// 고르기 중: 고를 수 있는 3성은 노란 테두리가 깜빡, 고른 딜러는 흰 테두리 + 번호
function drawPick (scene, t, a2)
{
    const P = scene.dragonPick;

    if (!P) return;

    const go = scene.gTop;
    const R = (c, x, y, w, h) => scene.rect(go, c, x, y, w, h);

    for (const d of scene.S.dl)
    {
        if (d.star < DG.star) continue;

        const on = P.includes(d);
        const col = on ? '#ffffff' : '#ffe14a' + a2(0.5 + 0.5 * Math.sin(t * 8));
        const x = COLX[d.c] - 10;
        const y = LANE[d.r] - 16;

        R(col, x, y, 20, 1); R(col, x, y + 18, 20, 1); R(col, x, y + 1, 1, 17); R(col, x + 19, y + 1, 1, 17);
        if (on)
        {
            R('#ffffff33', x + 1, y + 1, 18, 17);
            R('#000000', x + 14, y + 12, 5, 5); // 체크 표시 바탕
            R('#7dff9a', x + 15, y + 14, 1, 1); R('#7dff9a', x + 16, y + 15, 1, 1); R('#7dff9a', x + 17, y + 13, 1, 2);
        }
    }
}

// 합체 연출 ①~③: 합칠 딜러들이 제자리에서 빛나고 → 한 점으로 모이고 → 번쩍
function drawGather (scene, I, k, gx, gy, a2)
{
    const go = scene.gTop;
    const R = (c, x, y, w, h) => scene.rect(go, c, x, y, w, h);

    if (k < GATHER)
    {
        const p = k < GLOW ? 0 : (k - GLOW) / (GATHER - GLOW);
        const q = p * p;

        for (const s of I.from)
        {
            const sx = COLX[s.c];
            const sy = LANE[s.r] - 6;
            const x = sx + (gx - sx) * q;
            const y = sy + (gy - sy) * q;
            const key = `dl-${s.kind}-0`;
            const sz = scene.texSize(key);
            const pulse = 0.5 + 0.5 * Math.sin(k * 30);

            // 딜러 그림(점점 옅어짐) + 하얀 빛 + 노란 테두리
            scene.spr(key, Math.round(x - sz.w / 2), Math.round(y + 6 - sz.h + 1), 1400, 1 - 0.7 * p);
            R('#ffffff' + a2(0.35 + 0.4 * pulse * (1 - p)), Math.round(x) - 6, Math.round(y) - 5, 12, 10);
            R('#ffe14a' + a2(1 - p * 0.5), Math.round(x) - 7, Math.round(y) - 6, 14, 1);
            R('#ffe14a' + a2(1 - p * 0.5), Math.round(x) - 7, Math.round(y) + 5, 14, 1);
            // 모이는 꼬리 점
            if (p > 0) R('#ffe14a' + a2(0.8 * (1 - p)), Math.round(sx + (gx - sx) * q * 0.5), Math.round(sy + (gy - sy) * q * 0.5), 2, 2);
        }
    }
    else if (k < BURST + 0.35)
    {
        // 번쩍: 흰 빛 + 퍼지는 별빛 고리 (처음 한 번만 화면 번쩍·전장 흔들림)
        if (!I.burst)
        {
            I.burst = true;
            scene.flash('#ffffff', 0.55);
            scene.fieldCam.shake(300, 0.008);
            sfx.dragonBurst();
        }

        const g = (k - GATHER) / (BURST + 0.35 - GATHER);
        const r = Math.round(4 + 26 * g);

        R('#ffffff' + a2(0.8 * (1 - g)), gx - 8, gy - 8, 16, 16);
        for (let i = 0; i < 16; i++)
        {
            const an = i / 16 * 6.283;

            R((i % 2 ? '#ffe14a' : '#ffffff') + a2(1 - g), Math.round(gx + Math.cos(an) * r), Math.round(gy + Math.sin(an) * r * 0.6), 2, 2);
        }
    }
}

// 브레스: ① 입 → 땅으로 불줄기 ② 범위(맨 앞 적 ~ range칸)가 불바다
function drawBreath (scene, f, mx, my, t, a2)
{
    const go = scene.gTop;
    const R = (c, x, y, w, h) => scene.rect(go, c, x, y, w, h);
    const p = 1 - f.t / f.T; // 0 → 1
    const tx = (f.x0 + f.x1) / 2;
    const ty = 100;
    const cols = [ '#fff3a0', '#ffb13b', '#ff5a2a', '#c8202a' ];

    if (!f.seen)
    {
        f.seen = true;
        scene.fieldCam.shake(180, 0.004);
    }

    // ① 불줄기 (처음 0.45): 입에서 범위 가운데로 뻗음, 끝으로 갈수록 굵어짐
    if (p < 0.45)
    {
        const reach = Math.min(1, p / 0.2);
        const n = 26;

        for (let i = 0; i < n * reach; i++)
        {
            const q = i / n;
            const wob = Math.sin(t * 40 + i * 1.7) * (1 + q * 3);
            const x = Math.round(mx + (tx - mx) * q + wob * 0.5);
            const y = Math.round(my + (ty - my) * q + wob);
            const s = 1 + Math.round(q * 3);

            R(cols[(i + Math.floor(t * 20)) % 3] + a2(1 - p), x, y, s, s);
        }
    }

    // ② 불바다 (0.15 ~ 끝): 범위 안 세 줄 위로 불꽃이 아래에서 위로 일렁이며 사라짐
    if (p > 0.15)
    {
        const q = (p - 0.15) / 0.85;
        const w = f.x1 - f.x0 + 12;

        for (let i = 0; i < 40; i++)
        {
            const k = (i * 0.618 + t * 1.8) % 1;
            const x = Math.round(f.x0 - 4 + ((i * 37) % 97) / 97 * w);
            const base = LANE[i % 3] + 2;
            const y = Math.round(base - k * 16);

            R(cols[Math.min(3, Math.floor(k * 4))] + a2((1 - k) * (1 - q)), x, y, i % 2 ? 2 : 1, 2);
        }

        R('#ff5a2a' + a2(0.35 * (1 - q)), Math.round(f.x0) - 4, LANE[0] - 14, Math.round(w), LANE[2] - LANE[0] + 18);
    }
}

// ---------- 확인용 ?test=dragon (개발 화면에서만, save.js TEST.dragon) ----------
// 판을 시작하자마자 battle.json dragon.testDealers의 앞에서 n마리를 ★3으로 빈 칸에 놓는다
export function placeTestDragon (scene, n)
{
    const B = scene.battle;
    const S = scene.S;
    const ids = DG.testDealers.filter((id) => DL[id]).slice(0, n);

    for (const id of ids)
    {
        let spot = null;

        for (let c = 0; c < COLX.length && !spot; c++) for (let r = 0; r < LANE.length && !spot; r++) if (!B.occ(c, r)) spot = [ c, r ];
        if (!spot) break;
        S.pending = { t: id, star: DG.star };
        B.place(spot[0], spot[1]);
    }

    scene.time.delayedCall(400, () => scene.showBanner(`확인용: 3성 ${ids.length}마리`));
}

