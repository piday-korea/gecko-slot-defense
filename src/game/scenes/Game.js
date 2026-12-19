import { Scene } from 'phaser';
import { FONT, FONT_BIG } from '../fonts';
import { initSound, isMuted, setMuted, sfx, startTick, stopTick } from '../audio/sfx';
import { setPauseDuck } from '../audio/audioCore';
import { playBgm, bgmFor } from '../audio/bgm';
import { openSettings } from './settingsScreen';
import { SLOT, genGrid, evalGrid, isFamily, resolveSpin, spinCost, symbolLabel, randomSymbol, fullBoardField, addPitySummon } from '../slot/slotLogic';
import { Battle, DL, SK, EN, FW, FH, LANE, COLX, HXC, FRONT, cx, speciesName } from '../battle/battle';
import { bugColor, bugFrameOffset } from '../art/bugArt';
import { SV, saveSV, need, stageName, stageIndex, TEST } from '../save';
import { ENDLESS, endlessBest } from '../battle/endlessLogic';
import { HERO_FRAME, heroKey, heroIconKey, babyKey, fireKey, FIRE_PAD, ensureSkillTextures } from '../art/morphArt';
import { ensureBattleHat } from '../art/outfitArt';
import { wearForArt } from '../dress/dressLogic';
import { nestCreView } from '../mating/creLogic';
import { DEALER_FRAME } from '../art/dealerArt';
import { morphName, slotOpen, UNLOCK_LV } from '../morph/morphLogic';
import { openDex } from './morphScreens';
import { totalsLine, gainLine } from '../morph/collection';
import { openManual } from './manualScreen';
import { startEggBonus, openEggSummary } from './eggScreen';
import { EGG, retriggerSpins, lastSpinPity } from '../slot/eggLogic';
import { openPrep, prepCost } from './prepScreen';
import { blockedTap, fs, sceneH, tapSize, isSmall } from './uiKit';
import { buffChip } from './feedScreen';
import { buffList, groupBuffs, buffDesc, BUFF } from '../feed/feedLogic';
import { maxSkillSlots } from '../slot/upgradeLogic';
import { tryFullscreen, showA2hsGuide, isIOS, isStandalone } from '../screen';
import DEALERS from '../../data/dealers.json';
import SKILLS from '../../data/skills.json';
import WAVES from '../../data/waves.json';
import BATTLE from '../../data/battle.json';
import NEST from '../../data/nest.json';
import DAILY from '../../data/daily.json';
import { stageById, waveRecord } from '../battle/stageLogic';
import { josa } from '../josa';
import { showRewarded, closeAd } from '../../ads/adService';
import { PLACES as AD_PLACES, adLeft, leftTag, SOLD_OUT } from '../../ads/adLimits';
import { buildDragonBtn, placeDragonBtn, updateDragonBtn, synergyRoom, dragonFieldTap, dragonInfoTap, startDragonIntro, resetDragonUi, drawDragon, placeTestDragon } from './dragonUi';

// 게임 씬: v4 프로토타입의 슬롯(5릴 20라인 파충류 슬롯)과 디펜스 전투를 옮겼다.
// 화면 배치: 위 상단 바, 왼쪽 슬롯 캐비닛(v4 폭의 3/4), 오른쪽 전장 + 아래 스킬 막대.
// 전투 규칙은 battle/battle.js, 이 파일은 화면 그리기와 터치 처리를 맡는다.

// ---------- 화면 배치 (높이 720 기준 픽셀) ----------
// 높이는 보통 720이고, 가로(W)는 폰 화면 비율에 따라 1280~1680 사이로 늘어난다(main.js, screen.js).
// 태블릿(4:3)처럼 16:9보다 좁으면 가로 1280에 높이가 960까지 늘어나고, 늘어난 높이는 양쪽 판이 길어져서 채운다.
// 왼쪽 슬롯 캐비닛은 가로와 상관없이 고정이고, 늘어난 가로는 오른쪽 전장이 받는다.
// 폰처럼 작은 화면(SMALL, uiKit isSmall)에서는 글씨가 커지므로 캐비닛을 v4 크기(SLOT_K 1)로 키우고,
// 위·아래 막대와 버튼을 손가락 크기(tapSize)로 키운다. 큰 화면(PC)의 배치는 예전 그대로.
let SMALL = false;
let TAP = 0; // 손가락으로 누르기 쉬운 최소 크기 (게임 좌표)
// 슬롯 캐비닛은 v4(500px)의 3/4 폭. 릴·심볼·레버도 같은 비율(SLOT_K)로 줄인다.
let SLOT_K = 0.75;
let TOP_H = 46;
let LEFT = { x: 6, y: 58, w: Math.round(500 * SLOT_K), h: 656 };
let BAR_H = 66;
let AUTO_W = 100; // 자동 스킬 버튼 폭
const QUIT_W = 190; // 무한 모드 [그만하기 · 정산] 버튼 (손가락으로 누르기 쉽게)
let QUIT_H = 56;
// 벌레 특수 능력 표시(enemies.json mark): 전장 픽셀로 그리는 작은 기호. '#' = 칠하는 칸
const MARK = {
    armor: { c: '#c8ccd6', r: [ '###', '###', '.#.' ] }, // 방패
    fly: { c: '#bfe6ff', r: [ '#.#', '###' ] }, // 날개
    hop: { c: '#9be36b', r: [ '.#.', '#.#', '.#.', '#.#' ] }, // 위로 겹화살
    revive: { c: '#ff8fc0', r: [ '#.#', '###', '.#.' ] }, // 하트
    swarm: { c: '#c890ff', r: [ '#.#.#' ] }, // 점 3개
    summon: { c: '#ffe14a', r: [ '#.#.#', '#####' ] }, // 왕관
    split: { c: '#ffd23f', r: [ '#.#', '.#.', '#.#' ] }, // 가위표
    web: { c: '#f2f2f2', r: [ '#.#.#', '.###.', '##.##', '.###.', '#.#.#' ] } // 거미줄
};

let S, SYM_H, REEL_W, REELS_W, WIN_W, WIN_H, LEVER_W, MACH_W, MACH_X, BULB_Y, MARQ_Y, WIN_Y, REEL_X, REEL_Y, OUT_Y, SPIN_Y, SPIN_H;
const REEL_GAP = 2;
const WIN_PAD = 7; // 릴 창 테두리 + 안쪽 여백
const LEVER_GAP = 6;
const SYM_FONT = 14; // 심볼 이름 글자 (폰에서도 읽히게 줄이지 않음)
let AUTOSPIN_W = 112;
// 자동 돌리기가 잠깐 기다릴 때 결과 문구 자리에 보여 줄 이유 (Game.setAutoHold)
const AUTO_HOLD_TEXT = {
    gold: '자동 · 골드 부족으로 대기 중',
    place: '자동 · 배치 대기 중 (교체하거나 먹이로)',
    card: '자동 · 스킬 카드 선택 대기 중'
}; // [자동] 돌리기 버튼 폭 (돌리기 버튼 오른쪽)
const AUTOSPIN_GAP = 8; // [돌리기]와 [자동] 사이

// 화면 크기에 따라 캐비닛·막대 크기를 정한다 (씬을 만들 때 한 번, 높이가 바뀌면 캐비닛 높이만 다시)
// small = 폰처럼 작은 화면, tap = 손가락 최소 크기(게임 좌표), h = 게임 높이
function setMetrics (small, tap, h, w)
{
    SMALL = small;
    TAP = tap;
    // 캐비닛을 키우는 건 가로가 넉넉한 폰(20:9)만. 태블릿(가로 1280)은 전장·아래 막대 자리가 모자라서 그대로
    SLOT_K = small && w >= 1500 ? 1 : 0.75;
    TOP_H = small ? Math.max(46, tap + 10) : 46;
    LEFT = { x: 6, y: 6 + TOP_H + 6, w: Math.round(500 * SLOT_K), h: h - TOP_H - 18 };
    BAR_H = small ? Math.max(66, tap + 14) : 66;
    QUIT_H = Math.max(56, tap);
    S = Math.round(96 * SLOT_K); // 심볼 한 칸 높이
    SYM_H = S; // (전투 상태도 S라고 부르는 곳에서 쓰는 같은 값)
    REEL_W = Math.round(80 * SLOT_K);
    REELS_W = SLOT.reels * REEL_W + (SLOT.reels - 1) * REEL_GAP;
    WIN_W = REELS_W + 2 * WIN_PAD;
    WIN_H = S * SLOT.rows + 2 * WIN_PAD;
    LEVER_W = Math.round(30 * SLOT_K);
    MACH_W = WIN_W + LEVER_GAP + LEVER_W;
    MACH_X = LEFT.x + Math.round((LEFT.w - MACH_W) / 2);
    BULB_Y = LEFT.y + 20; // 위쪽 여백을 줄여 슬롯을 위로
    MARQ_Y = BULB_Y + 18;
    WIN_Y = MARQ_Y + 36;
    REEL_X = MACH_X + WIN_PAD;
    REEL_Y = WIN_Y + WIN_PAD;
    OUT_Y = WIN_Y + WIN_H + 10;
    SPIN_H = small ? Math.max(60, tap) : 60; // 폰에서도 누르기 쉬운 높이
    SPIN_Y = OUT_Y + (small ? 62 : 72);
    AUTOSPIN_W = small ? 130 : 112;
}

setMetrics(false, 0, 720, 1280);

// 전장: v4의 224×126 전장을 확대해서 보여 준다. 전장 그림은 화면 밖(FX0) 자리에 그리고 전용 카메라로 비춘다.
// 전장의 크기(224×126)는 규칙이라 그대로 두고, 화면이 넓어지면 확대 배율(Z)만 커진다.
const FX0 = 4000;
const GY = 66;

// 화면 가로 W에 맞춘 배치. 가로가 바뀌면(전체 화면 켜기·화면 돌리기) 다시 계산해서 relayout()으로 옮긴다.
function computeLayout (W, synH = 46)
{
    const TOP = { x: 6, y: 6, w: W - 12, h: TOP_H };
    const rx = LEFT.x + LEFT.w + 6;
    const RIGHT = { x: rx, y: LEFT.y, w: W - 6 - rx, h: LEFT.h };
    const FIELD_H = RIGHT.h - BAR_H - 6;
    const SYN_H = synH; // 전장 아래 시너지 칩 한 줄 자리
    const SW = Math.min(RIGHT.w - 24, Math.round((FIELD_H - 24 - SYN_H) * 16 / 9));
    const SH = Math.round(SW * FH / FW);

    return {
        W, H: LEFT.y + LEFT.h + 6, TOP, RIGHT, FIELD_H, SW, SH,
        SX: RIGHT.x + Math.round((RIGHT.w - SW) / 2),
        SY: RIGHT.y + Math.round((FIELD_H - SYN_H - SH) / 2),
        Z: SW / FW,
        BAR_Y: RIGHT.y + FIELD_H + 6,
        XP_R: TOP.w - 410 // 크레 레벨 글자·경험치 막대의 오른쪽 끝 (상단 버튼 줄 왼쪽, 버튼을 놓을 때 다시 정함)
    };
}

// ---------- 색 (v4 CSS와 같은 값) ----------
const C = {
    page: 0x120d0a, pan: 0x2b2119, pan2: 0x1d150f, bev: 0x5c4632, edge: 0x0b0705,
    ink: '#f7eddb', mut: '#b9a68a', amb: '#ffc04a', pink: 0xff4f8b, cream: '#ffe2a8',
    reel: 0xd8ccb4, wild: 0xffd27a, egg: 0xf5c3d6
};
// 당첨 줄을 한 줄씩 보여 주는 시간(ms). 화면 연출 값
const LINE_SHOW_MS = 650;
// 헛클릭 표시(빨간 네모·칸 흔들림)가 보이는 시간(초). 화면 연출 값
const MISS_SEC = 0.35;
const LINE_COLORS = [ 0xff4f8b, 0xffc04a, 0x7dff9a, 0x6fc8ff, 0xc98bff, 0xff8a4a ];
const SYMBOL_BG = { wd: C.wild, eg: C.egg };
const CAB_GRAD = [ 0x4a1f1a, 0x2b1310 ];
const CAB_GRAD_FS = [ 0x3b2a7a, 0x1b1240 ];
const SPIN_GRAD = [ 0xffd36b, 0xe09b1d ];
const SPIN_GRAD_FS = [ 0xff9fd0, 0xc2185b ];

// '#rrggbb' 또는 '#rrggbbaa' 글자 색을 Phaser 숫자 색 + 투명도로
const colorCache = {};

function hexColor (c)
{
    if (!colorCache[c])
    {
        const n = parseInt(c.slice(1, 7), 16);
        const a = c.length > 7 ? parseInt(c.slice(7, 9), 16) / 255 : 1;

        colorCache[c] = [ n, a ];
    }

    return colorCache[c];
}

// CSS cubic-bezier와 같은 움직임 곡선
function cubicBezier (x1, y1, x2, y2)
{
    const bx = (t) => 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
    const by = (t) => 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;

    return (x) =>
    {
        if (x <= 0) return 0;
        if (x >= 1) return 1;

        let lo = 0;
        let hi = 1;

        for (let i = 0; i < 30; i++)
        {
            const mid = (lo + hi) / 2;

            if (bx(mid) < x) lo = mid;
            else hi = mid;
        }

        return by((lo + hi) / 2);
    };
}

const REEL_EASE = cubicBezier(0.2, 0.55, 0.25, 1.03); // 끝에서 살짝 넘어갔다 돌아옴
const COIN_EASE = cubicBezier(0.2, 0.6, 0.6, 1);

// 키프레임 사이를 직선으로 이어서 값 구하기. frames = [[위치0~1, 값], ...]
function along (p, frames)
{
    for (let i = 1; i < frames.length; i++)
    {
        const [ p0, v0 ] = frames[i - 1];
        const [ p1, v1 ] = frames[i];

        if (p <= p1) return v0 + (v1 - v0) * ((p - p0) / (p1 - p0));
    }

    return frames[frames.length - 1][1];
}

export class Game extends Scene
{
    constructor ()
    {
        super('Game');
    }

    // 둥지에서 넘겨받는 것: stage = 고른 스테이지 id, prep = 출발 준비로 산 것 { gold, nest, sf } (이번 판에만)
    // daily = 일일 보스 사냥이면 { boss, name, stage, big } (기획서 10.8, daily/dailyLogic.js todayBoss)
    init (data)
    {
        this.daily = (data && data.daily) || null;
        this.stageId = stageById(this.daily ? this.daily.stage : data && data.stage).id;
        this.prep = (data && data.prep) || null;
    }

    create ()
    {
        this.busy = false;
        this.hatSt = undefined; // 전투 머리 옷: 판마다 둥지 옷차림으로 다시 (drawField)
        this.mergeFx = []; // 딜러 합체 연출 (화면 시간 기준, 배속·멈춤과 상관없이 같은 길이)
        this.spinning = false;
        this.jackpotOn = false;
        this.modal = null;
        this.endArm = false;
        setMetrics(isSmall(this), tapSize(this), sceneH(this), this.scale.width);
        AUTO_W = Math.max(100, this.textW('자동 스킬 끔', 13) + 20);
        this.synH = SMALL ? fs(this, 12) + fs(this, 10) + 24 : 46; // 시너지 칩 줄 높이 (칩 + 위아래 여백)
        this.L = computeLayout(this.scale.width, this.synH);

        this.battle = new Battle({
            banner: (t) => this.showBanner(t),
            waveClear: (w, b) => this.showBanner(`클리어! 골드 +${b}`),
            flash: (c, a) => this.flash(c, a),
            shake: (fieldOnly) => (fieldOnly ? this.fieldCam.shake(400, 0.006) : this.shake()),
            jackpot: (t) => this.jackpot(t),
            combo: (t) => this.jackpot(t, { x: this.L.SX + this.L.SW / 2, y: this.L.SY + this.L.SH / 2 }),
            coins: (n) => this.coins(n),
            openReplace: (k, lv) => this.openReplace(k, lv),
            onEnd: (r) => this.showEnd(r),
            downed: () => this.openRevive(), // 둥지가 무너졌을 때 광고 부활을 물을지 (기획서 10.23)
            autoCast: (i) => this.flashSkill(i),
            newBug: (t) => this.newBug(t),
            endlessChoice: () => this.openEndlessChoice(),
            merge: (m) => this.mergeFx.push({ ...m, t0: this.lastT || 0 }),
            dragon: (m) => startDragonIntro(this, m), // 하늘의 용 합체 연출 (dragonUi.js)
            size: (t) => { const img = this.textures.get(`bug-${t}-0`).getSourceImage(); return { w: img.width, h: img.height }; },
            bugColor: (t) => bugColor(t)
        });

        // 여러 겹으로 나눠 그린다: 화면(ui) / 릴(창 크기로 잘라 보이게) / 전장(확대) / 전장 위 글자(over) / 효과 / 팝업 창(맨 위)
        this.ui = this.add.layer();
        this.reelLayer = this.add.layer();
        this.fieldLayer = this.add.layer();
        this.over = this.add.layer();
        this.fx = this.add.layer();
        this.modalLayer = this.add.layer();

        const reelCam = this.cameras.add(REEL_X, REEL_Y, REELS_W, S * SLOT.rows).setScroll(REEL_X, REEL_Y);

        this.fieldCam = this.cameras.add(this.L.SX, this.L.SY, this.L.SW, this.L.SH).setZoom(this.L.Z).centerOn(FX0 + FW / 2, FH / 2);
        const fxCam = this.cameras.add(0, 0, this.L.W, this.L.H);

        this.fxCam = fxCam;
        const top = [ this.over, this.fx, this.modalLayer ];

        this.cameras.main.setBackgroundColor(C.page).ignore([ this.reelLayer, this.fieldLayer, ...top ]);
        reelCam.ignore([ this.ui, this.fieldLayer, ...top ]);
        this.fieldCam.ignore([ this.ui, this.reelLayer, ...top ]);
        fxCam.ignore([ this.ui, this.reelLayer, this.fieldLayer ]);
        this.allCams = [ this.cameras.main, reelCam, this.fieldCam, fxCam ];

        this.S = this.battle.newRun();
        ensureSkillTextures(this, SV.morph); // 알 낳기 새끼 크레·파이어업 크레 그림 (지금 모프)

        this.buildTopBar();
        this.buildCabinet();
        this.buildField();
        this.buildBar();
        this.buildReels();
        this.buildFx();

        // 화면 가로가 바뀌면(전체 화면 켜고 끄기, 화면 돌리기) 판은 그대로 두고 배치만 옮긴다
        const onResize = (size) => this.relayout(size.width, size.height);

        this.scale.on('resize', onResize);
        this.events.once('shutdown', () => this.scale.off('resize', onResize));
        this.events.once('shutdown', closeAd); // 화면이 바뀌면 떠 있는 광고 영상을 멈추고 없앤다
        this.events.once('shutdown', () => setPauseDuck(false)); // 멈춘 채 화면을 떠나도 소리는 원래대로

        // 판 도중 페이지를 떠나면(새로고침·창 닫기·다른 앱으로 전환) 지금까지의 판 기록을 저장해 둔다.
        // 다음에 켜면 그 기록으로 정산한다(battle.js saveLeftRun·settleLeftRun). 첫 웨이브 전이면 아무것도 쓰지 않은 채로 남는다
        const onVis = () => { if (document.visibilityState === 'hidden') this.battle.saveLeftRun(); };
        const onPageHide = () => this.battle.saveLeftRun();

        document.addEventListener('visibilitychange', onVis);
        window.addEventListener('pagehide', onPageHide);
        this.events.once('shutdown', () =>
        {
            document.removeEventListener('visibilitychange', onVis);
            window.removeEventListener('pagehide', onPageHide);
        });

        this.input.on('pointerdown', (pointer, over) =>
        {
            initSound(this);
            if (!over.length) this.fieldTap(pointer);
        });

        // 스페이스바: 알 보너스 화면이면 알 고르기·톡(두드리기), 아니면 [돌리기] 버튼을 누른 것과 똑같이 (골드 부족·돌아가는 중 같은 규칙 그대로).
        // 그 밖의 창(스킬 카드·설명서·교체 창·정산 등)이 떠 있으면 아무것도 하지 않는다. 꾹 누르고 있어도 한 번만.
        // ← → : 알 고르기 화면에서 고를 알 옮기기
        // 브라우저가 스페이스바로 화면을 내리거나, 눌려 있던 다른 버튼을 누르지 않게 기본 동작을 막는다(addCapture + preventDefault)
        if (this.input.keyboard)
        {
            const kb = this.input.keyboard;

            kb.addCapture('SPACE');
            this.events.once('shutdown', () => kb.removeCapture('SPACE'));
            kb.on('keyup-SPACE', (ev) => ev.preventDefault());
            kb.on('keydown-SPACE', (ev) =>
            {
                ev.preventDefault();
                if (ev.repeat) return;
                initSound(this);
                if (this.S.paused) return; // 멈춤(일시정지) 중에는 스페이스바도 막음
                if (this.eggUi) { this.eggUi.key(); return; }
                if (this.modal) return;
                if (this.autoSpin) { this.autoSpinBtn.press(); return; } // 자동 돌리기 중이면 "멈춤"
                this.spinBtn.press();
            });
            kb.on('keydown-LEFT', () => { if (this.eggUi && this.eggUi.move) this.eggUi.move(-1); });
            kb.on('keydown-RIGHT', () => { if (this.eggUi && this.eggUi.move) this.eggUi.move(1); });
        }

        // 둥지에서 산 출발 준비는 이 첫 판에만. [다시 하기]는 restart()에서 준비 창을 다시 띄운다
        this.startRun(this.prep || {});
        this.prep = null;
    }

    // 새 판 시작 (v4 newRun). prep = 출발 준비로 산 것.
    // 둥지에서 먹이주기로 받은 버프는 판이 시작될 때 모두 꺼내 쓴다(다음 1판만, 기획서 10.7)
    startRun (prep = {})
    {
        // 일일 보스 사냥에서는 먹이 버프·출발 준비를 쓰지 않는다(버프는 다음 일반 판에 남음)
        // 버프는 여기서 효과만 읽고, 저장에서 지우는 것은 첫 웨이브가 시작될 때(battle.js commitRun)
        const buffs = this.daily ? [] : buffList();

        const stage = stageById(this.stageId);

        this.battle.rewardMult = stage.rewardMult;
        this.S = this.battle.newRun(this.daily ? {} : prep, buffs, stage.id, this.daily);
        this.S.prepCost = this.daily ? 0 : prepCost(prep); // 출발 준비 둥지 골드도 첫 웨이브가 시작될 때 낸다
        this.time.delayedCall(150, () => this.showBanner(this.daily ? `일일 보스 · ${this.daily.name}` : `${stage.name} 출격!`));

        // 확인용 ?test=endless: 무한 모드 직전 웨이브에서 시작 (한 번만, waves.json endless)
        if (TEST.endless)
        {
            TEST.endless = false;
            this.S.wave = ENDLESS.testStartWave;
            this.S.gold = ENDLESS.testGold;
            this.time.delayedCall(400, () => this.showBanner(`확인용: 웨이브 ${ENDLESS.testStartWave + 1}부터`));
        }

        // 확인용 ?test=egg (·?test=albino): 판을 시작하자마자 알 보너스 (한 번만, egg.json testEggs)
        if (TEST.egg)
        {
            TEST.egg = false;
            const S0 = this.S;

            this.time.delayedCall(900, () => { if (this.S === S0 && !S0.over && !S0.egg) startEggBonus(this, EGG.testEggs); });
        }

        // 확인용 ?test=skills: 알 낳기·파이어업을 바로 써 볼 수 있게 (한 번만, skills.json test)
        if (TEST.skills)
        {
            const lv = TEST.skills;

            TEST.skills = 0;
            for (const k of [ 'egg', 'fire' ]) this.S.sk.push({ k, lv, cdT: 0 });
            this.S.gold += SKILLS.test.gold;
            this.S.sf += SKILLS.test.sf;
            this.time.delayedCall(400, () => this.showBanner(`확인용: 알 낳기·파이어업 Lv.${lv}`));
        }

        // 확인용 ?test=dragon (&n=6): 판을 시작하자마자 3성 딜러 n마리 (한 번만, battle.json dragon.testDealers)
        if (TEST.dragon)
        {
            placeTestDragon(this, TEST.dragon);
            TEST.dragon = 0;
        }

        this.sfShown = null; // 새 판 시작 숫자에는 +N을 띄우지 않음
        this.mergeFx = [];
        resetDragonUi(this);
        this.renderBuffs();
        if (buffs.length) this.time.delayedCall(400, () => this.showBanner(`먹이 버프 ${buffs.length}개 적용!`));
        this.out.setText('레버를 당겨요. 왼쪽부터 같은 계열 3개가 이어지면 소환!');
        this.clearHits();
        this.infoSig = null;
        this.skSig = null;
        this.userPaused = false;
        setPauseDuck(false);
        this.lostSfx = false; // 이번 판에 패배 소리를 냈는지 (둥지가 무너질 때 한 번)
        this.drawPauseUi();
        this.pauseBtn.setLabel('멈춤');
        this.disarm();
        this.spdBtn.setLabel('×' + this.S.speed);
        this.refreshHud();
    }

    // ---------- 그리기 도우미 ----------
    text (layer, x, y, str, size, color, opts = {})
    {
        const t = this.add.text(x, y, str, {
            fontFamily: opts.big ? FONT_BIG : FONT,
            fontSize: `${fs(this, size)}px`,
            color,
            align: opts.align || 'left',
            shadow: { offsetX: opts.shadow ?? 2, offsetY: opts.shadow ?? 2, color: '#000', fill: true },
            wordWrap: opts.wrap ? { width: opts.wrap, useAdvancedWrap: true } : undefined
        });

        layer.add(t);

        return t;
    }

    // 글자 폭 재기 (버튼 폭을 글자에 맞출 때). size는 text()와 같은 기준 크기
    textW (str, size, big = false)
    {
        const t = this.add.text(0, 0, str, { fontFamily: big ? FONT_BIG : FONT, fontSize: `${fs(this, size)}px` });
        const w = Math.ceil(t.width);

        t.destroy();

        return w;
    }

    // v4의 .px 판: 검은 테두리 + 나무 테두리 두 겹 + 모서리 깎기
    panel (g, x, y, w, h, fill)
    {
        g.fillStyle(C.edge).fillRect(x, y, w, h);
        g.fillStyle(C.bev).fillRect(x + 3, y + 3, w - 6, h - 6);
        g.fillStyle(C.pan2).fillRect(x + 6, y + 6, w - 12, h - 12);

        if (Array.isArray(fill)) g.fillGradientStyle(fill[0], fill[0], fill[1], fill[1], 1);
        else g.fillStyle(fill ?? C.pan);

        g.fillRect(x + 9, y + 9, w - 18, h - 18);

        g.fillStyle(C.page);

        for (const [ cx, cy ] of [ [ x, y ], [ x + w - 3, y ], [ x, y + h - 3 ], [ x + w - 3, y + h - 3 ] ])
        {
            g.fillRect(cx, cy, 3, 3);
        }
    }

    // 누르는 버튼(터치·마우스 모두). 반환값의 setEnabled / setLabel로 상태를 바꾼다.
    // style: size 글자 크기, color 글자 색, bg 바탕색, grad 바탕 그라데이션, parent 넣을 곳, up 뗄 때 실행(전체 화면용)
    button (x, y, w, h, label, onPress, style = {})
    {
        const c = this.add.container(x, y);
        const g = this.add.graphics();
        const t = this.add.text(w / 2, h / 2, label, {
            fontFamily: FONT, fontSize: `${fs(this, style.size || 15)}px`, color: style.color || C.ink, align: 'center'
        }).setOrigin(0.5);
        let enabled = true;
        let why = null; // 흐릴 때 눌러서 보여 줄 이유 (setEnabled(false, 이유))
        let down = false;

        const draw = () =>
        {
            if (!c.scene) return; // 이미 지워진 버튼
            g.clear();
            g.fillStyle(C.edge).fillRect(0, 0, w, h);

            if (style.grad) g.fillGradientStyle(style.grad[0], style.grad[0], style.grad[1], style.grad[1], 1);
            else g.fillStyle(style.bg ?? 0x3b2c20);

            g.fillRect(3, 3, w - 6, h - 6);
            g.fillStyle(0xffffff, 0.13).fillRect(3, 3, w - 6, 3);
            g.fillStyle(0x000000, 0.4).fillRect(3, h - 6, w - 6, 3);
            if (down) g.fillStyle(0x000000, 0.4).fillRect(3, 3, w - 6, 3);
            t.y = h / 2 + (down ? 1 : 0);
            c.alpha = enabled ? 1 : 0.45;
        };

        // 누르는 영역 (컨테이너 대신 투명한 영역에 터치를 받는다)
        const hit = this.add.zone(0, 0, w, h).setOrigin(0).setInteractive();

        c.add([ g, t, hit ]);
        hit.on('pointerdown', () =>
        {
            if (!enabled) { if (why) blockedTap(this, c, w, why); return; }
            down = true;
            draw();
            if (!style.up) onPress();
        });
        hit.on('pointerup', () =>
        {
            const was = down;

            down = false;
            draw();
            if (style.up && was && enabled) onPress();
        });
        hit.on('pointerout', () => { down = false; draw(); });
        draw();
        (style.parent || this.ui).add(c);

        return {
            c,
            t,
            setEnabled: (v, reason = null) => { why = v ? null : reason; if (enabled !== v) { enabled = v; draw(); } },
            setLabel: (s) => { if (t.text !== s) t.setText(s); },
            // 손가락·마우스 없이 누르기 (키보드 단축키용): 눌렀을 때와 똑같이 흐리면 이유를 띄우고, 아니면 실행 + 잠깐 눌린 모양
            press: () =>
            {
                if (!c.scene) return;
                if (!enabled) { if (why) blockedTap(this, c, w, why); return; }
                down = true;
                draw();
                this.time.delayedCall(90, () => { down = false; draw(); });
                onPress();
            },
            setGrad: (grad, color) =>
            {
                if (style.grad === grad) return;
                style.grad = grad;
                t.setColor(color);
                draw();
            }
        };
    }

    // ---------- 상단 바 ----------
    buildTopBar ()
    {
        const g = this.add.graphics();

        this.topG = g;
        this.ui.add(g);
        this.panel(g, this.L.TOP.x, this.L.TOP.y, this.L.TOP.w, this.L.TOP.h);

        const cy = this.L.TOP.y + this.L.TOP.h / 2;

        // 폰에서는 글씨가 커져서 제목을 빼고 자원·버튼만 (제목은 타이틀·둥지 화면에 있음)
        if (!SMALL) this.text(this.ui, this.L.TOP.x + 18, cy, '크레 슬롯 디펜스', 20, C.amb, { big: true }).setOrigin(0, 0.5);

        // 자원: 이름(흰색) 또는 아이콘(2배, art/uiArt.js) + 값(황동색). 골드·둥지 체력·슈퍼푸드는 아이콘이 이름 자리를 씀(자리는 그대로)
        const res = (x, label, icon) =>
        {
            const l = icon ? this.add.image(x, cy, icon).setOrigin(0, 0.5).setScale(2) : this.text(this.ui, x, cy, label, 15, C.ink, { shadow: 0 }).setOrigin(0, 0.5);

            if (icon) this.ui.add(l);

            return this.text(this.ui, x + (icon ? l.displayWidth : l.width) + 6, cy, '', 15, C.amb, { shadow: 0 }).setOrigin(0, 0.5);
        };

        // 자원 자리: 큰 화면은 예전 자리 그대로, 작은 화면은 실제 글자 폭(가장 긴 값 기준)만큼 차례로 띄운다
        // 둥지 칸은 체력 + 거북 보호막(파란 "+100")까지 들어가게 넉넉히 잡는다 (예전: "38 +100진형"처럼 붙어 보임)
        const nestW = this.textW('999', 15) + 6 + this.textW('+999', 13);
        let rx = [ 190, 280, 385, 465, 585 ];

        if (SMALL)
        {
            let x = 18;

            rx = [ [ 32, '99999' ], [ 32, null ], [ this.textW('진형', 15), '9/9' ], [ 32, '99' ], [ this.textW('웨이브', 15), '20/20' ] ].map(([ lw, v ]) =>
            {
                const at = x;

                x += lw + 6 + (v === null ? nestW : this.textW(v, 15)) + 14;

                return at;
            });
        }
        else
        {
            // 큰 화면: 예전 자리 그대로 두되, 둥지 칸이 모자라면 오른쪽 칸들을 그만큼 민다
            const push = rx[1] + 32 + 6 + nestW + 18 - rx[2];

            if (push > 0) for (let i = 2; i < rx.length; i++) rx[i] += push;
        }

        this.goldText = res(this.L.TOP.x + rx[0], '골드', 'cur-gold');
        this.nestText = res(this.L.TOP.x + rx[1], '둥지', 'cur-nestHp');
        // 거북 보호막 (둥지 체력 옆, 파란색 작은 글씨)
        this.barText = this.text(this.ui, 0, cy, '', 13, '#78c8ff', { shadow: 0 }).setOrigin(0, 0.5);
        this.dlText = res(this.L.TOP.x + rx[2], '진형');
        this.sfText = res(this.L.TOP.x + rx[3], '슈퍼푸드', 'cur-sf');
        this.waveText = res(this.L.TOP.x + rx[4], '웨이브');

        // 크레 레벨·경험치 막대 (글자는 위 바의 위쪽, 막대는 아래쪽)
        const th = this.L.TOP.h;

        this.xpY = this.L.TOP.y + (SMALL ? Math.round(th * 0.66) : 28); // 경험치 막대 위쪽 끝
        this.profText = this.text(this.ui, this.L.TOP.x + this.L.XP_R, this.L.TOP.y + (SMALL ? Math.round(th * 0.34) : 17), '', 13, C.ink, { shadow: 0 }).setOrigin(1, 0.5);
        this.xpG = this.add.graphics();
        this.ui.add(this.xpG);
        this.xpIcon = this.add.image(0, this.xpY + 5, 'cur-exp').setOrigin(1, 0.5); // 경험치 막대 왼쪽 (글자 아래)
        this.ui.add(this.xpIcon);

        // 버튼 줄 (오른쪽부터): 판 끝내기 · 전체 화면 · 소리 · 설명서 · 도감. 높이 36(폰은 손가락 크기 TAP)
        // 폭은 글자가 들어가는 만큼 (폰에서 글씨가 커져도 버튼 밖으로 넘치지 않게)
        const by = this.L.TOP.y + 5;
        const bh = SMALL ? TAP : 36;
        const bw = (w, label) => Math.max(w, this.textW(label, 13) + 20);

        this.topBtns = [];
        const top = (w, label, fn, style) =>
        {
            const b = this.button(0, by, bw(w, label), bh, label, fn, { size: 13, ...style });

            this.topBtns.push([ b, bw(w, label) ]);

            return b;
        };

        this.endBtn = top(88, '판 끝내기', () => this.endPress());
        this.fullBtn = top(88, '전체 화면', () => this.toggleFull(), { up: true });
        // [소리 켬/끔]: 배경음악·효과음을 함께 끄고 켠다. [설정]의 켜짐/꺼짐과 같은 값이라 저장된다 (기획서 10.24)
        this.muteBtn = top(72, isMuted() ? '소리 끔' : '소리 켬', () =>
        {
            initSound(this);
            setMuted(!isMuted());
            this.drawMuteBtn();
        });
        this.manualBtn = top(72, '설명서', () => { initSound(this); if (!this.modal) openManual(this); }, { bg: 0x2f4a3a });
        this.dexBtn = top(60, '도감', () => { initSound(this); if (!this.modal) openDex(this); }, { bg: 0x2f4a3a });
        this.placeTopButtons();
    }

    // 상단 버튼 줄을 오른쪽 끝에 붙인다 (가로가 바뀌면 다시 부름)
    placeTopButtons ()
    {
        let bx = this.L.TOP.x + this.L.TOP.w - 9;

        for (const [ b, w ] of this.topBtns)
        {
            bx -= w;
            b.c.x = bx;
            bx -= 4;
        }

        // 레벨 글자·경험치 막대는 버튼 줄 왼쪽에 (큰 화면은 예전 자리 그대로)
        if (SMALL) this.L.XP_R = bx - 16 - this.L.TOP.x;
        this.profText.x = this.L.TOP.x + this.L.XP_R;
        this.xpIcon.x = this.L.TOP.x + this.L.XP_R - 106;
        this.xpShown = null; // 경험치 막대도 새 자리에 다시 그리기
    }

    // v4 판 끝내기: 한 번 누르면 "정말?", 3초 안에 한 번 더 누르면 정산
    endPress ()
    {
        if (this.S.over) return;

        if (!this.endArm)
        {
            this.endArm = true;
            this.endBtn.setLabel('정말?');
            this.endArmT = this.time.delayedCall(3000, () => { this.endArmT = null; this.endArm = false; this.endBtn.setLabel('판 끝내기'); });

            return;
        }

        this.disarm();
        this.battle.endRun(false);
    }

    // "정말?" 확인 상태(판 끝내기·무한 모드 그만하기)를 풀고, 3초 뒤 되돌리는 타이머도 지운다.
    // 확인하거나 새 판이 시작될 때 부른다 (예전에는 타이머가 남아 있다가 다음 판의 확인을 엉뚱하게 풀었음)
    disarm ()
    {
        if (this.endArmT) { this.endArmT.remove(); this.endArmT = null; }
        if (this.quitArmT) { this.quitArmT.remove(); this.quitArmT = null; }
        this.endArm = false;
        this.quitArm = false;
        if (this.endBtn) this.endBtn.setLabel('판 끝내기');
        if (this.quitBtn) this.quitBtn.setLabel('그만하기 · 정산');
    }

    toggleFull ()
    {
        if (this.scale.isFullscreen) { this.scale.stopFullscreen(); return; }
        if (isStandalone()) { this.showBanner('이미 전체 화면으로 실행 중이에요'); return; }
        if (tryFullscreen(this)) return;

        // 아이폰처럼 전체 화면이 안 되는 곳: 홈 화면에 추가하는 방법 안내
        if (isIOS()) showA2hsGuide(true);
        else this.showBanner('여기서는 전체 화면을 쓸 수 없어요');
    }

    // ---------- 왼쪽: 슬롯 캐비닛 ----------
    buildCabinet ()
    {
        this.cabG = this.add.graphics();
        this.ui.add(this.cabG);
        this.cabFs = false;
        this.panel(this.cabG, LEFT.x, LEFT.y, LEFT.w, LEFT.h, CAB_GRAD);

        // 전구 줄
        this.bulbs = this.add.graphics();
        this.ui.add(this.bulbs);
        this.drawBulbs(0);

        // 간판
        const mid = LEFT.x + LEFT.w / 2;

        const mq1 = this.text(this.ui, 0, MARQ_Y + 13, '파충류 슬롯', 20, C.cream, { big: true }).setOrigin(0, 0.5);
        const mq2 = this.text(this.ui, 0, MARQ_Y + 14, '20라인 · 크레 와일드 · 알 보너스', 12, '#ffe2a8b0', { shadow: 0 }).setOrigin(0, 0.5);

        // 폰에서는 글씨가 커져 한 줄에 안 들어가면 작은 설명(장식 문구)을 뺀다
        if (mq1.width + 8 + mq2.width > LEFT.w - 24) mq2.setVisible(false).setText('');
        const mqX = Math.round(mid - (mq1.width + (mq2.width ? 8 + mq2.width : 0)) / 2);

        mq1.x = mqX;
        mq2.x = mqX + mq1.width + 8;

        // 릴 창 틀
        const wg = this.add.graphics();

        this.ui.add(wg);
        wg.fillStyle(C.bev).fillRect(MACH_X - 3, WIN_Y - 3, WIN_W + 6, WIN_H + 6);
        wg.fillStyle(0x000000).fillRect(MACH_X, WIN_Y, WIN_W, WIN_H);
        wg.fillStyle(C.edge).fillRect(MACH_X + 3, WIN_Y + 3, WIN_W - 6, WIN_H - 6);

        // 레버
        this.leverX = MACH_X + WIN_W + LEVER_GAP;
        this.lever = this.add.graphics();
        this.ui.add(this.lever);
        this.drawLever(false);

        const zone = this.add.zone(this.leverX - 6, WIN_Y, LEVER_W + 12, WIN_H).setOrigin(0).setInteractive();

        zone.on('pointerdown', () => this.pull());
        this.ui.add(zone);

        // 결과 문구 (돌리기 버튼 위 칸의 가운데)
        this.out = this.text(this.ui, mid, Math.round((OUT_Y + SPIN_Y) / 2) - 3, '레버를 당겨요. 왼쪽부터 같은 계열 3개가 이어지면 소환!', 15, C.cream, {
            align: 'center', wrap: LEFT.w - 30, shadow: 1
        }).setOrigin(0.5);

        // 돌리기 버튼 + 오른쪽 [자동] 버튼 (누르면 횟수 고르기, 자동 중에는 "자동 23/50 · 멈춤"이고 누르면 바로 멈춤)
        const spinW = MACH_W - AUTOSPIN_W - AUTOSPIN_GAP;

        this.spinBtn = this.button(MACH_X, SPIN_Y, spinW, SPIN_H, '', () => this.pull(), {
            size: 18, color: '#3a1d00', grad: SPIN_GRAD
        });
        this.autoSpin = null; // 자동 돌리기 중이면 { n 고른 횟수, done 돌린 횟수 }
        this.autoSpinBtn = this.button(MACH_X + spinW + AUTOSPIN_GAP, SPIN_Y, AUTOSPIN_W, SPIN_H, '자동', () =>
        {
            initSound(this);
            if (this.autoSpin) this.stopAutoSpin('');
            else this.openAutoSpinPicker();
        }, { size: 15, color: '#3a1d00', grad: SPIN_GRAD });

        // 돌리기 가격 안내 (#16 규칙: 기본 + 돌린 횟수 + 웨이브, 상한 없음). 숫자는 refreshHud에서 채움
        this.costNote = this.text(this.ui, MACH_X + MACH_W / 2, SPIN_Y + SPIN_H + 8, '', 12, C.mut, { align: 'center', shadow: 0 }).setOrigin(0.5, 0);

        // 키보드가 있는 PC에서만 버튼 오른쪽 아래에 작게 "Space" (스페이스바로도 돌릴 수 있다는 표시)
        if (this.sys.game.device.os.desktop && !SMALL)
        {
            this.spinBtn.c.add(this.add.text(spinW - 10, SPIN_H - 7, 'Space', {
                fontFamily: FONT, fontSize: `${fs(this, 11)}px`, color: '#3a1d00', backgroundColor: '#ffffff55', padding: { x: 4, y: 1 }
            }).setOrigin(1, 1).setAlpha(0.8));
        }
    }

    // 무료 스핀·사냥 보너스 중에는 캐비닛이 보라색 (v4 .cab.fs)
    setCabFs (on)
    {
        if (this.cabFs === on) return;
        this.cabFs = on;
        this.cabG.clear();
        this.panel(this.cabG, LEFT.x, LEFT.y, LEFT.w, LEFT.h, on ? CAB_GRAD_FS : CAB_GRAD);
        this.spinBtn.setGrad(on ? SPIN_GRAD_FS : SPIN_GRAD, on ? '#ffffff' : '#3a1d00');
    }

    drawBulbs (phase)
    {
        const g = this.bulbs;
        const n = 13;
        const x0 = LEFT.x + 22;
        const step = (LEFT.w - 44 - 8) / (n - 1);

        g.clear();

        for (let i = 0; i < n; i++)
        {
            const lit = phase !== 0 && (i % 2 === 0) === (phase === 1);

            if (lit)
            {
                g.fillStyle(0xffd36b, 0.5).fillRect(x0 + i * step - 3, BULB_Y - 3, 14, 14);
                g.fillStyle(0xfff3b0).fillRect(x0 + i * step, BULB_Y, 8, 8);
            }
            else g.fillStyle(0xffd36b, 0.27).fillRect(x0 + i * step, BULB_Y, 8, 8);
        }
    }

    drawLever (pulled)
    {
        const g = this.lever;
        const x = this.leverX;
        const y = WIN_Y;
        const h = WIN_H;

        const k = (v) => Math.round(v * LEVER_W / 30); // v4 레버(폭 30) 숫자를 지금 폭에 맞게

        g.clear();
        // 레일
        g.fillStyle(0x555555).fillRect(x + k(10), y + 16, k(10), h - 32);
        g.fillStyle(0x111111).fillRect(x + k(12), y + 18, k(6), h - 36);
        // 막대
        const stickH = Math.round(h * (pulled ? 0.12 : 0.46));

        g.fillStyle(0xbbbbbb).fillRect(x + k(11), y + 10, k(8), stickH);
        g.fillStyle(0x777777).fillRect(x + k(16), y + 10, k(3), stickH);
        // 손잡이
        const ky = y + (pulled ? Math.round(h * 0.62) : 0);
        const n = LEVER_W;
        const b = k(3);
        const hl = k(4);

        g.fillStyle(0x000000).fillRect(x, ky - b, n, n);
        g.fillStyle(0xe33b3b).fillRect(x + b, ky, n - 2 * b, n - 2 * b);
        g.fillStyle(0xff8a8a).fillRect(x + b, ky, n - 2 * b, hl).fillRect(x + b, ky, hl, n - 2 * b);
        g.fillStyle(0x9a1d1d).fillRect(x + b, ky + n - 2 * b - hl, n - 2 * b, hl).fillRect(x + n - b - hl, ky, hl, n - 2 * b);
    }

    // ---------- 오른쪽: 전장 ----------
    buildField ()
    {
        this.fieldG = this.add.graphics();
        this.ui.add(this.fieldG);
        this.drawFieldPanels();

        // 전장 그림 (전장 카메라가 확대해서 보여 줌)
        const L = this.fieldLayer;

        // 스테이지마다 배경 그림이 다름(낮·밤 두 장, art/bugArt.js). 밤 웨이브에는 밤 그림으로 바꾼다(drawField)
        this.fieldBgKey = 'field-bg-' + stageById(this.stageId).id;
        this.fieldBg = this.add.image(FX0, 0, this.fieldBgKey).setOrigin(0).setDepth(0);
        L.add(this.fieldBg);
        this.gUnder = this.add.graphics().setDepth(1);
        this.gOver = this.add.graphics().setDepth(1000);
        this.gNight = this.add.graphics().setDepth(2000);
        this.gTop = this.add.graphics().setDepth(2600);
        L.add([ this.gUnder, this.gOver, this.gNight, this.gTop ]);
        this.pool = [];
        this.floats = [];

        // 전장 위 글자: 웨이브, 보스 체력, 사냥 안내
        this.wvText = this.text(this.over, this.L.SX + 10, this.L.SY + 8, '', 15, C.ink);
        this.bossName = this.text(this.over, this.L.SX + 10, this.L.SY + 30, '', 15, C.ink);
        // 무한 모드 기록 줄 (웨이브 줄과 겹치지 않게 따로 한 줄. 보스 이름·체력 막대는 그만큼 아래로)
        this.endlessText = this.text(this.over, this.L.SX + 10, this.L.SY + 30, '', 15, C.amb);
        this.bossG = this.add.graphics();
        this.over.add(this.bossG);
        // 알 보너스 무료 스핀 중: 남은 횟수·배율을 크게 + 지금까지 받은 것
        this.eggText = this.text(this.over, this.L.SX + this.L.SW / 2, this.L.SY + this.L.SH * 0.1, '', 34, C.amb, { align: 'center', big: true }).setOrigin(0.5, 0).setStroke('#000000', 6);
        this.eggSub = this.text(this.over, this.L.SX + this.L.SW / 2, this.L.SY + this.L.SH * 0.1 + 50, '', 16, C.cream, { align: 'center' }).setOrigin(0.5, 0).setStroke('#000000', 4);

        // 무한 모드: 쉬는 시간에만 보이는 [그만하기 · 정산] (전장 오른쪽 아래, 손가락 크기)
        this.quitBtn = this.button(0, 0, QUIT_W, QUIT_H, '그만하기 · 정산', () => this.quitEndless(), {
            parent: this.over, size: 16, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ]
        });
        this.quitBtn.c.setVisible(false);
        this.placeEndless();

        // 시너지 칩 줄 (전장 아래): 켜진 시너지는 밝게, 하나만 더 놓으면 켜지는 시너지는 흐리게. 누르면 설명
        this.synRow = this.add.container(this.L.SX, this.L.SY + this.L.SH + 6);
        this.ui.add(this.synRow);
        this.synSig = null;

        // 하늘의 용 합체 버튼 (시너지 줄 오른쪽 끝, dragonUi.js)
        buildDragonBtn(this);

        // 정보 패널 (v4 .info): 소환 대기 / 고른 딜러 / 크레
        this.info = null;
        this.infoSig = null;

        // 가운데 알림 글자 (v4 banner)
        this.banner = this.text(this.over, this.L.SX + this.L.SW / 2, this.L.SY + this.L.SH * 0.4, '', 30, '#ffffff', { big: true, shadow: 3, align: 'center' })
            .setOrigin(0.5).setAlpha(0);

        // 처음 보는 벌레 안내 띠 (전장 위쪽, 가운데 알림 글자와 겹치지 않게)
        this.bugNote = this.add.container(0, 0).setAlpha(0);
        this.over.add(this.bugNote);
        this.bugQ = [];
        this.bugNoteOn = false;
        this.placeBugNote();
    }

    placeBugNote ()
    {
        this.bugNote.setPosition(this.L.SX + Math.round(this.L.SW / 2), this.L.SY + Math.round(this.L.SH * 0.2));
    }

    // 처음 만난 벌레: "새 벌레: 이름 - 특징"을 한 번만 띄움 (한꺼번에 여럿이면 차례로)
    newBug (t)
    {
        this.bugQ.push(t);
        if (!this.bugNoteOn) this.nextBugNote();
    }

    nextBugNote ()
    {
        const t = this.bugQ.shift();
        const c = this.bugNote;

        if (!t)
        {
            this.bugNoteOn = false;

            return;
        }

        this.bugNoteOn = true;
        c.removeAll(true);

        const T = EN[t];
        const txt = this.text(c, 0, 0, `새 벌레: ${T.name} - ${T.desc}`, 18, '#fff6d8', { shadow: 2, wrap: this.L.SW - 140 }).setOrigin(0, 0.5);
        const img = this.add.image(0, 0, 'bugd-' + t);

        img.setScale(Math.min(52 / img.width, 34 / img.height));

        const iw = img.displayWidth;
        const w = Math.round(iw + txt.width + 44);
        const h = Math.max(48, Math.round(txt.height + 16));
        const g = this.add.graphics();

        g.fillStyle(0x0b0705, 0.92).fillRect(-w / 2, -h / 2, w, h);
        g.lineStyle(2, EN[t].boss ? 0xff5a4a : 0xffc04a).strokeRect(-w / 2, -h / 2, w, h);
        img.setPosition(-w / 2 + 14 + iw / 2, 0);
        txt.setPosition(-w / 2 + 14 + iw + 12, 0);
        c.add([ g, img ]);
        c.bringToTop(txt);

        this.tweens.killTweensOf(c);
        c.setAlpha(0);
        this.tweens.chain({
            targets: c,
            tweens: [
                { alpha: 1, duration: 200 },
                { alpha: 1, duration: 2600 },
                { alpha: 0, duration: 300 }
            ],
            onComplete: () => this.nextBugNote()
        });
    }

    // 전장 판과 아래 막대 판 그리기 (가로가 바뀌면 다시 그림)
    drawFieldPanels ()
    {
        const g = this.fieldG;
        const L = this.L;

        g.clear();
        this.panel(g, L.RIGHT.x, L.RIGHT.y, L.RIGHT.w, L.FIELD_H);
        this.panel(g, L.RIGHT.x, L.BAR_Y, L.RIGHT.w, BAR_H);
        g.fillStyle(0x000000).fillRect(L.SX, L.SY, L.SW, L.SH);

        this.stage = { x: L.SX, y: L.SY, w: L.SW, h: L.SH };
    }

    // ---------- 전장 아래 막대: 스킬 4칸 + 버튼 ----------
    buildBar ()
    {
        const y = this.L.BAR_Y + 7;
        const size = BAR_H - 14;

        this.skSlots = [];

        // 칸 수는 스킬 슬롯 레벨에 따름 (Lv10이면 +1, 슬롯 강화). 판 사이에 둥지에서만 바뀌니 씬을 만들 때 한 번 정한다
        for (let i = 0; i < maxSkillSlots(); i++)
        {
            const x = this.L.RIGHT.x + 14 + i * (size + 6);
            const c = this.add.container(x, y);
            const bg = this.add.graphics();
            const icon = this.add.image(size / 2, size / 2 - 1, '__DEFAULT').setScale(2);
            const lv = this.add.text(size - 3, 1, '', { fontFamily: FONT, fontSize: `${fs(this, 10)}px`, color: C.amb, shadow: { offsetX: 1, offsetY: 1, color: '#000', fill: true } }).setOrigin(1, 0);
            const nm = this.add.text(size / 2, size - 1, '', { fontFamily: FONT, fontSize: `${fs(this, 10)}px`, color: C.ink, shadow: { offsetX: 1, offsetY: 1, color: '#000', fill: true } }).setOrigin(0.5, 1);
            const mask = this.add.graphics();
            const shine = this.add.rectangle(3, 3, size - 6, size - 6, 0xffffff).setOrigin(0).setAlpha(0); // 자동으로 썼을 때 반짝
            const hit = this.add.zone(0, 0, size, size).setOrigin(0).setInteractive();

            hit.on('pointerdown', () => { if (!this.S.paused) this.battle.cast(i); }); // 멈춤 중에는 스킬을 못 씀
            c.add([ bg, icon, lv, nm, mask, shine, hit ]);
            this.ui.add(c);
            this.skSlots.push({ c, bg, icon, lv, nm, mask, shine, size, ready: null });
        }

        // 스킬 자동 사용 토글 (배속 버튼 왼쪽, 자리는 placeBarButtons). 켜짐/꺼짐은 저장해서 다음 판에도 이어진다
        this.autoGlow = this.add.graphics();
        this.autoGlow.lineStyle(3, 0xfff3b0).strokeRect(-2, -2, AUTO_W + 4, size + 4).setPosition(0, y);
        this.autoBtn = this.button(0, y, AUTO_W, size, '', () => this.toggleAuto(), { size: 13 });
        this.autoBtn.t.setWordWrapWidth(AUTO_W - 12, true).setAlign('center');
        this.ui.add(this.autoGlow);
        this.showAuto();

        // 폭은 글자가 들어가는 만큼 (폰에서 글씨가 커져도 넘치지 않게)
        const bw = (w, label) => Math.max(w, this.textW(label, 13) + 20);

        this.barW = { pause: bw(70, '멈춤'), spd: bw(56, '×3'), wave: bw(150, '다음 · 30초'), card: bw(120, '스킬 카드 무료 1') };
        this.pauseBtn = this.button(0, y, this.barW.pause, size, '멈춤', () => this.setPause(!this.userPaused), { size: 13 });
        this.spdBtn = this.button(0, y, this.barW.spd, size, '×1', () =>
        {
            const sp = BATTLE.speeds;
            const S = this.S;

            S.speed = sp[(sp.indexOf(S.speed) + 1) % sp.length];
            this.spdBtn.setLabel('×' + S.speed);
        }, { size: 13 });
        this.waveBtn = this.button(0, y, this.barW.wave, size, '첫 웨이브', () => this.battle.startWave(), {
            size: 13, color: '#2a1700', bg: 0xffc04a
        });
        this.cardBtn = this.button(0, y, this.barW.card, size, '스킬 카드', () => this.openCards(false), { size: 13, bg: 0x7a2e5a });
        this.placeBarButtons();
    }

    // [멈춤] 일시정지 켜기/끄기. 멈춘 동안: 전투·스킬·슬롯 돌리기·자동 돌리기·스페이스바가 모두 멈추고,
    // 화면을 어둡게 덮은 "일시정지" + [계속하기]가 뜬다. 자동 돌리기는 그 자리에서 기다렸다가 계속하면 이어서 돈다.
    // (S.paused는 설명서·스킬 카드 같은 창이 열려도 켜진다. userPaused는 [멈춤]으로 직접 멈춘 것만)
    setPause (on)
    {
        const S = this.S;

        if (S.over && on) return;
        initSound(this);
        this.userPaused = on;
        S.paused = on;
        setPauseDuck(on); // 멈춘 동안 배경음악은 작게, 효과음은 멈춤 (기획서 10.24)
        this.pauseBtn.setLabel(on ? '계속' : '멈춤');
        this.drawPauseUi();
        if (!on) this.autoNext();
    }

    // 일시정지 덮개 (직접 멈췄을 때만). 팝업 창과 같은 겹에 두어, 그 위로 뜨는 창은 덮개보다 위에 보인다
    drawPauseUi ()
    {
        if (this.pauseUi) { this.pauseUi.destroy(); this.pauseUi = null; }
        if (!this.userPaused) return;

        const W = this.L.W;
        const H = this.L.H;
        const c = this.add.container(0, 0);
        // 덮개는 화면보다 넉넉히: 멈춘 채 화면 가로가 바뀌어도 빈틈이 안 생기게 (뒤 화면 터치도 막음)
        const back = this.add.rectangle(-2000, -2000, W + 4000, H + 4000, 0x000000, 0.65).setOrigin(0).setInteractive();

        c.add(back);
        this.text(c, W / 2, H / 2 - 70, '일시정지', 56, C.amb, { big: true, shadow: 4 }).setOrigin(0.5);
        const cb = tapSize(this, 76);

        this.button(Math.round(W / 2 - 130), H / 2 + 10, 260, cb, '계속하기', () => this.setPause(false), {
            parent: c, size: 24, color: '#3a1d00', grad: SPIN_GRAD
        });
        // [설정]: 타이틀 화면과 같은 설정 창 (배경음악·효과음 볼륨, 기획서 10.24)
        const sb = tapSize(this, 56);

        this.button(Math.round(W / 2 - 100), H / 2 + 10 + cb + 14, 200, sb, '설정', () =>
        {
            if (this.modal) return;
            openSettings(this, { onClose: () => this.drawMuteBtn() });
        }, { parent: c, size: 19, up: true });
        this.modalLayer.add(c);
        this.pauseUi = c;
    }

    // [소리 켬/끔] 글자를 지금 설정에 맞게
    drawMuteBtn ()
    {
        if (this.muteBtn) this.muteBtn.setLabel(isMuted() ? '소리 끔' : '소리 켬');
    }

    // 배경음악: 스테이지 곡(일일 보스는 일일 보스 곡), 보스가 전장에 있으면 보스전 곡, 판이 끝나면 멈춤 (기획서 10.24)
    updateBgm ()
    {
        const S = this.S;
        let id = null;

        if (!S.over)
        {
            if (S.daily) id = bgmFor('daily');
            else if (S.en.some((e) => e.boss && !e.dead)) id = bgmFor('boss');
            else id = bgmFor(this.stageId);
        }

        if (id !== this.bgmNow) { this.bgmNow = id; playBgm(id); }
    }

    // 스킬 자동 사용 켜기/끄기
    toggleAuto ()
    {
        initSound(this);
        SV.autoSkill = !SV.autoSkill;
        saveSV();
        sfx.stop(SV.autoSkill ? 2 : 0);
        this.showAuto();
    }

    // 자동 버튼 모양: 켜지면 금색 + 테두리가 깜빡이며 빛남
    showAuto ()
    {
        const on = !!SV.autoSkill;

        this.autoBtn.setLabel(on ? '자동 스킬 켬' : '자동 스킬 끔');
        this.autoBtn.setGrad(on ? SPIN_GRAD : [ 0x3b2c20, 0x3b2c20 ], on ? '#3a1d00' : C.ink);
        this.tweens.killTweensOf(this.autoGlow);
        this.autoGlow.setVisible(on).setAlpha(1);
        if (on) this.tweens.add({ targets: this.autoGlow, alpha: 0.15, duration: 450, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [ 3 ] });
    }

    // 자동으로 쓴 스킬 칸을 잠깐 반짝
    flashSkill (i)
    {
        const slot = this.skSlots[i];

        if (!slot) return;

        this.tweens.killTweensOf(slot.shine);
        slot.shine.setAlpha(0.8);
        this.tweens.add({ targets: slot.shine, alpha: 0, duration: 450, ease: 'Stepped', easeParams: [ 4 ] });
    }

    // 아래 막대 오른쪽 버튼들을 전장 판 오른쪽 끝에 붙인다 (가로가 바뀌면 다시 부름)
    placeBarButtons ()
    {
        const r = this.L.RIGHT.x + this.L.RIGHT.w - 14;

        // 오른쪽부터: 멈춤 · 배속 · 자동 스킬 · 웨이브 · 스킬 카드 (사이 6)
        const W = this.barW;

        this.pauseBtn.c.x = r - W.pause;
        this.spdBtn.c.x = this.pauseBtn.c.x - 6 - W.spd;
        this.autoBtn.c.x = this.spdBtn.c.x - 6 - AUTO_W;
        this.autoGlow.x = this.autoBtn.c.x;
        this.waveBtn.c.x = this.autoBtn.c.x - 6 - W.wave;
        this.cardBtn.c.x = this.waveBtn.c.x - 6 - W.card;
    }

    // 이번 판 먹이 버프: 전장 오른쪽 위에 [아이콘 | 설명] 칩을 세로로. 누르면 설명 알림
    renderBuffs ()
    {
        if (this.buffBox) this.buffBox.destroy();
        this.buffBox = this.add.container(0, 0);
        this.over.add(this.buffBox);

        const groups = groupBuffs(this.S.buffIds || []);
        let y = 0;

        for (const gr of groups)
        {
            const chip = buffChip(this, gr.id, gr.n, {
                h: 34, size: 13, alpha: 0.85,
                onTap: (id, n) => this.showBanner(`먹이 버프 · ${BUFF[id].name}\n${buffDesc(id, n)}`)
            });

            chip.setPosition(-chip.chipW, y);
            this.buffBox.add(chip);
            y += chip.chipH + 4;
        }

        this.placeBuffs();
    }

    placeBuffs ()
    {
        if (this.buffBox) this.buffBox.setPosition(this.L.SX + this.L.SW - 8, this.L.SY + 8);
    }

    // 무한 모드 [그만하기] 자리 (전장 오른쪽 아래, 가로가 바뀌면 다시 부름)
    placeEndless ()
    {
        const L = this.L;

        this.quitBtn.c.setPosition(L.SX + L.SW - 10 - QUIT_W, L.SY + L.SH - 10 - QUIT_H);
    }

    // 화면 크기가 바뀌었을 때: 판·릴·전투 상태는 그대로 두고, 크기에 따라 달라지는 것만 옮긴다
    // (가로가 바뀌면 전장이 넓어지고, 태블릿처럼 높이가 바뀌면 양쪽 판이 길어진다. 글씨 크기는 판을 시작할 때 정한 그대로)
    relayout (W, Hh = this.L.H)
    {
        W = Math.round(W);
        Hh = Math.round(Hh);
        if (!this.L || (W === this.L.W && Hh === this.L.H)) return;

        const dx = W - this.L.W;
        const dy = Hh - this.L.H;

        if (dy)
        {
            LEFT.h = Hh - TOP_H - 18;
            this.cabFs = null; // 캐비닛 판을 새 높이로 다시 그리기
            this.setCabFs(this.S.fs > 0 || !!this.S.egg);
            this.cabFlash.setSize(LEFT.w, LEFT.h);
        }

        const L = this.L = computeLayout(W, this.synH);

        // 상단 바
        this.topG.clear();
        this.panel(this.topG, L.TOP.x, L.TOP.y, L.TOP.w, L.TOP.h);
        this.placeTopButtons();

        // 전장 판·카메라·전장 위 글자
        this.drawFieldPanels();
        this.fieldCam.setViewport(L.SX, L.SY, L.SW, L.SH).setZoom(L.Z).centerOn(FX0 + FW / 2, FH / 2);
        this.wvText.setPosition(L.SX + 10, L.SY + 8);
        this.bossName.setPosition(L.SX + 10, L.SY + 30);
        this.endlessText.setPosition(L.SX + 10, L.SY + 30);
        this.eggText.setPosition(L.SX + L.SW / 2, L.SY + L.SH * 0.1);
        this.eggSub.setPosition(L.SX + L.SW / 2, L.SY + L.SH * 0.1 + 50);
        this.placeEndless();
        this.synRow.setPosition(L.SX, L.SY + L.SH + 6);
        this.synSig = null;
        placeDragonBtn(this);
        this.placeBanner();
        this.placeBugNote();
        this.placeBuffs();
        this.infoSig = null; // 정보 카드는 다음 갱신 때 새 자리에 다시 만든다
        this.placeBarButtons();

        // 카메라·효과
        this.cameras.main.setSize(W, Hh);
        this.fxCam.setSize(W, Hh);
        this.flashRect.setSize(W, Hh);
        this.jkText.setPosition(W / 2, Hh * 0.4);

        // 아래 막대의 스킬 칸·버튼 높이 자리
        const by = L.BAR_Y + 7;

        this.skSlots.forEach((sl) => { sl.c.y = by; });
        for (const b of [ this.autoBtn, this.pauseBtn, this.spdBtn, this.waveBtn, this.cardBtn ]) b.c.y = by;
        this.autoGlow.y = by;

        // 떠 있는 팝업·일시정지 덮개는 가운데로 (크기 변화의 절반만큼)
        if (this.modal) { this.modal.x += Math.round(dx / 2); this.modal.y += Math.round(dy / 2); }
        if (this.pauseUi) { this.pauseUi.x += Math.round(dx / 2); this.pauseUi.y += Math.round(dy / 2); }
    }

    // ---------- 릴 ----------
    buildReels ()
    {
        this.strips = [];
        this.visible = genGrid();

        for (let i = 0; i < SLOT.reels; i++)
        {
            const strip = this.add.container(this.reelX(i), REEL_Y);

            this.reelLayer.add(strip);
            this.strips.push({ c: strip, cells: [] });
            this.fillStrip(i, this.visible[i]);
        }

        // 위아래 그늘
        const shade = this.add.graphics();
        const sh = S * SLOT.rows;
        const fade = Math.round(sh * 0.22);

        for (let i = 0; i < SLOT.reels; i++)
        {
            const x = this.reelX(i);

            shade.fillGradientStyle(0, 0, 0, 0, 0.44, 0.44, 0, 0).fillRect(x, REEL_Y, REEL_W, fade);
            shade.fillGradientStyle(0, 0, 0, 0, 0, 0, 0.44, 0.44).fillRect(x, REEL_Y + sh - fade, REEL_W, fade);
        }

        this.reelLayer.add(shade);

        this.reachG = this.add.graphics();
        this.linesG = this.add.graphics();
        // 지금 보여 주는 당첨 줄 이름 (릴 위 가운데)
        this.lineLabel = this.add.text(REEL_X + REELS_W / 2, REEL_Y + 4, '', {
            fontFamily: FONT, fontSize: `${fs(this, 13)}px`, color: '#ffffff', backgroundColor: '#000000c0', padding: { x: 6, y: 3 }
        }).setOrigin(0.5, 0).setVisible(false);
        this.reelLayer.add([ this.reachG, this.linesG, this.lineLabel ]);
        this.reach = -1;
        this.hits = [];
        this.lineTimer = null;
    }

    reelX (i)
    {
        return REEL_X + i * (REEL_W + REEL_GAP);
    }

    // 심볼 한 칸: 바탕 + 그림 + 이름
    makeCell (k, y)
    {
        const bg = this.add.rectangle(0, y, REEL_W, S, SYMBOL_BG[k] ?? C.reel).setOrigin(0);
        const img = this.add.image(REEL_W / 2, y + S * 0.4, 'sym-' + k);
        const scale = Math.min((REEL_W - 6) / img.width, (S * 0.56) / img.height);

        img.setScale(scale);

        const label = this.add.text(REEL_W / 2, y + S * 0.84, symbolLabel(k), {
            fontFamily: FONT, fontSize: `${fs(this, SYM_FONT)}px`, color: '#2a1a0e'
        }).setOrigin(0.5);

        // 폰에서 글씨가 커져 칸보다 긴 이름(귀뚜라미)은 가로만 살짝 좁힌다 (높이는 그대로라 읽힘)
        if (label.width > REEL_W - 4) label.setScale((REEL_W - 4) / label.width, 1);

        return { k, bg, parts: [ bg, img, label ] };
    }

    fillStrip (i, symbols)
    {
        const st = this.strips[i];

        st.c.removeAll(true);
        st.cells = symbols.map((k, j) =>
        {
            const cell = this.makeCell(k, j * S);

            st.c.add(cell.parts);

            return cell;
        });
    }

    // v4 spinReels: 릴을 돌리고 왼쪽부터 하나씩 멈춘다
    spinReels (grid, done)
    {
        const eggsBefore = (n) => grid.slice(0, n).reduce((a, col) => a + col.filter((s) => s === SLOT.eggSymbol).length, 0);
        const durs = [ 700, 900, 1100, 1300, 1500 ];

        // 알이 2개 보이면 "리치": 뒤 릴을 더 오래 돌려 긴장감
        if (eggsBefore(3) >= 2) { durs[3] += 1200; durs[4] += 2400; }
        else if (eggsBefore(4) >= 2) durs[4] += 1800;

        this.clearHits();
        this.spinning = true;
        this.jackpotOn = false;
        startTick();

        grid.forEach((final, i) =>
        {
            const n = 10 + i * 4 + Math.round((durs[i] - 700 - i * 200) / 90);
            const arr = this.visible[i].slice();

            for (let j = 0; j < n; j++) arr.push(randomSymbol(i));
            arr.push(...final);

            const st = this.strips[i];

            this.fillStrip(i, arr);
            st.c.y = REEL_Y;
            this.tweens.add({
                targets: st.c,
                y: REEL_Y - (arr.length - 3) * S,
                duration: durs[i],
                ease: REEL_EASE,
                onComplete: () => this.stopReel(i, grid, eggsBefore, done)
            });
        });
    }

    stopReel (i, grid, eggsBefore, done)
    {
        const st = this.strips[i];

        this.fillStrip(i, grid[i]);
        st.c.y = REEL_Y;
        // 멈출 때 통통
        this.tweens.add({ targets: st.c, y: REEL_Y + 4, duration: 90, yoyo: true, ease: 'Stepped', easeParams: [ 2 ] });
        sfx.stop(i);

        if (this.reach === i) this.setReach(-1);
        if (grid[i].includes(SLOT.eggSymbol)) sfx.egg();

        if (i + 1 < SLOT.reels && eggsBefore(i + 1) >= 2)
        {
            this.setReach(i + 1);
            sfx.reach();
        }

        if (i === SLOT.reels - 1)
        {
            this.visible = grid;
            this.spinning = false;
            stopTick();
            done();
        }
    }

    setReach (i)
    {
        this.reach = i;
        this.reachG.clear();
    }

    // 당첨 라인과 당첨 칸 깜빡임.
    // 당첨 줄이 여러 개면 한 줄씩 차례로 굵게 그어 보여 주고(그 줄의 칸만 깜빡임 + "N번 줄 · 3연속"),
    // 다 보여 주면 모든 줄을 그어 둔 채 다음 스핀까지 남긴다.
    showLines (grid, hits)
    {
        const lineCells = (h) => SLOT.lines[h.line].slice(0, h.count).map((r, i) => this.strips[i].cells[r]);
        const eggCells = [];
        const totalEggs = grid.flat().filter((s) => s === SLOT.eggSymbol).length;

        if (totalEggs >= SLOT.eggBonusMin)
        {
            grid.forEach((col, i) => col.forEach((s, r) =>
            {
                if (s === SLOT.eggSymbol) eggCells.push(this.strips[i].cells[r]);
            }));
        }

        const step = (j) =>
        {
            this.lineTimer = null;
            this.resetHitCells();

            if (j >= hits.length)
            {
                this.drawLines(hits, -1);
                this.lineLabel.setVisible(false);
                this.hits = hits.flatMap(lineCells).concat(eggCells);

                return;
            }

            const h = hits[j];

            this.drawLines(hits, j);
            this.hits = lineCells(h);
            // 이름표는 줄을 가리지 않게: 줄이 위쪽에 있으면 릴 아래쪽에, 아니면 위쪽에
            const rows = SLOT.lines[h.line];
            const high = rows.reduce((a, r) => a + r, 0) / rows.length < 1;

            this.lineLabel.setText(`${h.line + 1}번 줄 · ${h.count}연속${hits.length > 1 ? `  (${j + 1}/${hits.length})` : ''}`)
                .setOrigin(0.5, high ? 1 : 0).setY(high ? REEL_Y + S * SLOT.rows - 4 : REEL_Y + 4).setVisible(true);
            this.lineTimer = this.time.delayedCall(LINE_SHOW_MS, () => step(j + 1));
        };

        step(0);
    }

    // 당첨 줄 긋기. now = 지금 보여 주는 줄 번호(그 줄만 굵게, 나머지는 옅게), -1이면 모두 보통 굵기
    drawLines (hits, now)
    {
        const g = this.linesG;

        g.clear();
        hits.forEach((h, j) =>
        {
            if (now >= 0 && j !== now) return;

            const line = SLOT.lines[h.line];
            const pts = line.map((r, i) => [ this.reelX(i) + REEL_W / 2, REEL_Y + r * S + S / 2 ]);
            const path = (w, color, alpha) =>
            {
                g.lineStyle(w, color, alpha);
                g.beginPath();
                pts.forEach(([ x, y ], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
                g.strokePath();
            };

            if (now >= 0) path(10, 0x000000, 0.6);
            path(now >= 0 ? 6 : 4, LINE_COLORS[j % LINE_COLORS.length], 1);

            // 이어진 칸(왼쪽부터 count개)에 점을 찍어 어디까지 이어졌는지 보이게
            if (now >= 0)
            {
                for (let i = 0; i < h.count; i++)
                {
                    g.fillStyle(0x000000).fillCircle(pts[i][0], pts[i][1], 8);
                    g.fillStyle(LINE_COLORS[j % LINE_COLORS.length]).fillCircle(pts[i][0], pts[i][1], 6);
                }
            }
        });
    }

    // 깜빡이던 칸을 원래 색으로
    resetHitCells ()
    {
        for (const cell of this.hits)
        {
            if (cell.bg.active) cell.bg.setFillStyle(SYMBOL_BG[cell.k] ?? C.reel).setStrokeStyle();
        }

        this.hits = [];
    }

    clearHits ()
    {
        if (this.lineTimer) { this.lineTimer.remove(); this.lineTimer = null; }
        this.resetHitCells();
        this.linesG.clear();
        if (this.lineLabel) this.lineLabel.setVisible(false);
    }

    // ---------- 돌리기 ----------
    pull ()
    {
        initSound(this);

        const S = this.S;

        if (S.over || S.paused || this.busy || this.eggBusy() || this.modal) return; // 멈춤 중에는 돌리지 않음

        if (S.pending)
        {
            this.showBanner('먼저 소환한 파충류를 배치하세요');
            sfx.no();

            return;
        }

        const free = S.fs > 0;

        if (!free)
        {
            const cost = spinCost(S.spins, S.wave, S.forest ? S.forest.spinDisc : 0);

            if (S.gold >= cost) S.gold -= cost;
            else if (!SLOT.testFreeSpin)
            {
                this.showBanner('골드가 부족해요');
                sfx.no();

                return;
            }

            S.spins++;
        }
        else S.fs--;

        S.rolls++; // 일일 미션: 슬롯 돌리기 (무료 포함)

        this.busy = true;
        this.drawLever(true);
        this.time.delayedCall(260, () => this.drawLever(false));
        sfx.lever();
        this.out.setText('두근두근…');
        this.refreshHud();

        // 꽝 보정(slot.json pity): 딜러가 안 나온 유료 스핀이 pity번 이어졌으면 이번 유료 스핀은 딜러가 나오는 결과로
        // 알 보너스 마지막 스핀 보장(egg.json lastSpinPity, #46): 파이드 알 무료 스핀이 모두 꽝이었으면 마지막 스핀에 딜러가 안 나와도 ★1 딜러 1마리 (showResult)
        const egg = free && S.egg && S.egg.phase === 'spin' ? S.egg : null;
        const eggPity = lastSpinPity(egg, S.fs);
        const forced = eggPity ? 'egg' : !free && SLOT.pity > 0 && S.miss >= SLOT.pity;
        let grid = genGrid();

        if (forced === true) for (let i = 0; i < 1000 && !evalGrid(grid).hits.some((h) => isFamily(h.symbol)); i++) grid = genGrid();

        this.time.delayedCall(150, () => this.spinReels(grid, () =>
        {
            this.busy = false;
            if (this.S !== S || S.over) return;
            this.showResult(grid, free, forced);
            this.refreshHud();
        }));
    }

    // v4 resolve: 결과를 정하고 전투에 반영한다
    showResult (grid, free, forced = false)
    {
        const S = this.S;
        // 딜러 칸이 가득 찼으면 필드에 있는 종류 중에서만 소환 (합체 재료가 되게, slot.json fullBoard, #46)
        const field = fullBoardField(S.dl, DEALERS.maxDealers, DEALERS.maxStar);
        const r = resolveSpin(grid, Math.random, { free, mult: S.fsMult, field });

        // 알 보너스 마지막 스핀 보장(forced === 'egg', egg.json lastSpinPity): 스핀은 평소대로 돌리고, 딜러가 안 나왔으면 ★1 딜러 1마리를 더 준다(최소 보상)
        const eggPity = forced === 'egg' && !r.best;

        if (eggPity) addPitySummon(r, Math.random, field);
        const AW = BATTLE.awake;

        // 꽝 보정 세기: 딜러가 나오면(무료 스핀 포함) 0으로, 딜러 없는 유료 스핀이면 +1
        if (r.best) S.miss = 0;
        else if (!free) S.miss++;
        if (eggPity) this.showBanner('마지막 스핀 보장! ★1 딜러가 나왔어요');
        else if (forced === true && r.best) this.showBanner('꽝 보정! 딜러가 나왔어요');

        S.gold += r.gold;
        S.food += r.food;
        if (free) S.fsGold += r.gold;

        // 알 보너스 무료 스핀이면 총 보상에 더한다 (끝나면 openEggSummary가 보여 줌)
        const E = free && S.egg && S.egg.phase === 'spin' ? S.egg : null;

        if (E)
        {
            E.gold += r.gold;
            E.food += r.food;
            if (r.best) E.dealers++;
        }

        this.showLines(grid, r.hits);

        // 소환 → 배치 대기
        if (r.best)
        {
            S.pending = { t: r.summon.id, star: r.summon.star };
            S.sel = null;

            // 딜러 도감에 기록
            SV.seenDl[r.summon.id] = (SV.seenDl[r.summon.id] || 0) + 1;
            saveSV();

            // 칸이 꽉 찼어도 같은 딜러·같은 ★이 모여 있으면 바로 합체 (배치 대기 없음)
            if (this.battle.full()) this.battle.mergePending();

            if (r.jackpot) this.jackpot(r.best.symbol === SLOT.jackpotFamily ? '전설!' : '잭팟!');
            else if (r.best.count === 4) { sfx.win(); this.coins(12); }
            else sfx.win();
        }

        // 크레 와일드 → 각성 / 대각성 (무료 스핀 중에는 없음)
        if (!free && r.big)
        {
            S.awakeT = AW.bigSeconds;
            sfx.awake();
            this.jackpot('대각성!');
            S.cardSoon = true; // 카드 창이 뜰 때까지 자동 돌리기는 기다림 (멈추지 않음)
            this.time.delayedCall(900, () => { if (this.S === S) this.openCards(true); });
        }
        else if (!free && r.awake)
        {
            S.awakeT = AW.seconds;
            sfx.awake();
            this.flash(0xffd98a, 0.5);
            this.showBanner(`크레 각성! ${AW.seconds}초간 공격력 ${AW.mult}배`);
        }

        // 알 3개 이상 → 알 보너스(알 고르기 → 무료 스핀, scenes/eggScreen.js).
        // 알 보너스 무료 스핀 중이면 처음 횟수의 1/retriggerDiv만큼 같은 배율로 추가 (egg.json)
        if (r.eggBonus)
        {
            if (E)
            {
                const add = retriggerSpins(E.base);

                S.fs += add;
                E.spins += add;
                this.showBanner(`알 ${r.eggs}개! 무료 스핀 +${add}`);
                sfx.drop();
            }
            else { this.stopAutoSpin('알 보너스! 알을 직접 골라요'); startEggBonus(this, r.eggs); } // 유료 스핀, 또는 판 시작 무료 스핀 중 (남은 무료 스핀은 알 보너스 뒤로)
        }

        this.out.setText(r.messages.join(' · '));

        // 알 보너스가 아닌 무료 스핀(판 시작 무료 스핀 등)이 끝났을 때
        if (free && S.fs === 0 && !S.egg)
        {
            this.time.delayedCall(900, () =>
            {
                if (this.S !== S) return;
                this.showBanner(`무료 스핀 끝! 골드 +${S.fsGold}`);
                S.fsMult = 1;
            });
        }

        this.autoNext();
        if (this.autoSpin) this.nextAutoSpin();
    }

    // ---------- 슬롯 자동 돌리기 (slot.json autoSpin) ----------
    // 횟수 고르기 창: 10 / 30 / 50 / 100 / 200회. 마지막에 고른 횟수는 저장해서 다음에도 밝게 표시
    openAutoSpinPicker ()
    {
        const S = this.S;

        if (S.over || S.paused || this.modal) return;

        const A = SLOT.autoSpin;
        const last = SV.autoSpinN || A.default;
        const bw = Math.max(96, this.textW('100회', 18) + 24);
        const bh = tapSize(this, 64);
        const gap = 10;
        const w = A.counts.length * (bw + gap) - gap + 56;
        const m = this.openModal(w, 250);
        const c = m.c;
        let y = m.y + 28;

        y += this.text(c, m.x + w / 2, y, '자동 돌리기', 22, C.amb, { big: true }).setOrigin(0.5, 0).height + 8;
        y += this.text(c, m.x + w / 2, y, '몇 번 돌릴까요? 무료 스핀은 따로 돌고 이어서 돌아요.\n골드 부족·칸 가득·스킬 카드는 기다렸다가 이어서 돌고, 알 보너스가 뜨면 멈춰요.', 13, C.mut, { align: 'center', shadow: 0, wrap: w - 48 }).setOrigin(0.5, 0).height + 16;

        A.counts.forEach((n, i) =>
        {
            const on = n === last;

            this.button(m.x + 28 + i * (bw + gap), y, bw, bh, `${n}회`, () =>
            {
                this.closeModal();
                this.startAutoSpin(n);
            }, { parent: c, size: 18, color: on ? '#3a1d00' : C.ink, ...(on ? { grad: SPIN_GRAD } : { bg: 0x3b2c20 }) });
        });
        y += bh + 12;

        const ch = tapSize(this, 44);

        this.button(m.x + w / 2 - 70, y, 140, ch, '취소', () => this.closeModal(), { parent: c, size: 15 });
        this.fitModal(m, y + ch + 24 - m.y);
    }

    startAutoSpin (n)
    {
        SV.autoSpinN = n;
        saveSV();
        this.autoSpin = { n, done: 0, hold: null }; // hold = 잠깐 대기 이유 (gold / place / card), 풀리면 저절로 이어 돎
        this.showAutoSpin();
        this.nextAutoSpin(60);
    }

    // 자동 돌리기가 잠깐 기다리는 이유. 직접 [멈춤]을 누른 것과 달리 끄지 않고, 이유가 풀리면 저절로 이어서 돈다.
    // gold = 골드가 스핀 값보다 적음 / place = 딜러 칸이 다 차서 배치(교체·먹이) 대기 / card = 스킬 카드 고르는 중(수동 스킬만)
    setAutoHold (h)
    {
        const A = this.autoSpin;

        if (!A || A.hold === h) return;
        A.hold = h;
        this.showAutoSpin();
        if (h) this.out.setText(AUTO_HOLD_TEXT[h]);
        else if (Object.values(AUTO_HOLD_TEXT).includes(this.out.text)) this.out.setText('');
    }

    // 자동 멈춤. reason = 짧은 이유(빈 글자면 직접 멈춤, null이면 알림 없이)
    stopAutoSpin (reason = null)
    {
        if (!this.autoSpin) return;
        if (this.autoSpin.hold && Object.values(AUTO_HOLD_TEXT).includes(this.out.text)) this.out.setText('');
        this.autoSpin = null;
        if (this.autoTimer) { this.autoTimer.remove(); this.autoTimer = null; }
        this.showAutoSpin();
        if (reason !== null) this.showBanner(reason ? `자동 멈춤 · ${reason}` : '자동 돌리기 멈춤');
    }

    showAutoSpin ()
    {
        const A = this.autoSpin;

        if (!this.autoSpinBtn) return;
        this.autoSpinBtn.setLabel(A ? `자동 ${A.done}/${A.n}\n${A.hold ? '대기 · 멈춤' : '멈춤'}` : '자동');
        this.autoSpinBtn.setGrad(A ? SPIN_GRAD_FS : SPIN_GRAD, A ? '#ffffff' : '#3a1d00');
    }

    // 다음 자동 스핀 예약: 결과를 본 뒤 gapMs(배속만큼 짧게)
    nextAutoSpin (ms)
    {
        if (!this.autoSpin) return;
        if (this.autoTimer) this.autoTimer.remove();
        this.autoTimer = this.time.delayedCall(ms ?? SLOT.autoSpin.gapMs / this.S.speed, () => { this.autoTimer = null; this.autoSpinTick(); });
    }

    autoSpinTick ()
    {
        const A = this.autoSpin;
        const S = this.S;
        const wait = () => this.nextAutoSpin(250);

        if (!A) return;
        if (S.over) { this.stopAutoSpin(null); return; }

        // 기다림: 릴이 도는 중, 멈춤(일시정지·설정), 부활 광고·설명서·스킬 카드 같은 창, 대각성 카드가 곧 뜸.
        // 창이 닫히면 그대로 이어서 돈다. 스킬 카드 창(수동 스킬)이면 이유를 보여 줌
        if (this.busy || S.paused || this.modal || S.cardSoon)
        {
            if (this.modal && this.modal.autoHold) this.setAutoHold(this.modal.autoHold);
            wait();

            return;
        }
        if (S.egg) { this.stopAutoSpin('알 보너스! 알을 직접 골라요'); return; }

        // 새 딜러: 칸이 다 찼으면 직접 교체·먹이로 바꿀 때까지 기다림(배치 대기), 빈 칸이 있으면 알아서 놓기
        if (S.pending)
        {
            if (this.battle.full()) { this.setAutoHold('place'); wait(); return; }
            this.setAutoHold(null);
            this.autoPlace();
            this.nextAutoSpin(300 / S.speed);

            return;
        }

        // ×1에서는 당첨 줄을 다 보여 준 뒤에
        if (this.lineTimer && S.speed === 1) { wait(); return; }

        // 무료 스핀이 남았으면 그것부터 돌림(횟수에 안 셈). 판 시작 무료 스핀처럼 아직 안 돌기 시작한 것도
        if (S.fs > 0) { this.setAutoHold(null); this.pull(); if (!this.busy) wait(); return; }

        if (A.done >= A.n) { this.stopAutoSpin(`${A.n}회 다 돌렸어요`); return; }

        // 골드가 모자라면 끄지 않고 기다림: 전투로 골드가 스핀 값만큼 모이면 저절로 이어 돎
        if (S.gold < spinCost(S.spins, S.wave, S.forest ? S.forest.spinDisc : 0) && !SLOT.testFreeSpin) { this.setAutoHold('gold'); wait(); return; }

        this.setAutoHold(null);
        A.done++;
        this.showAutoSpin();
        this.pull();
    }

    // 자동 돌리기 중 새 딜러를 빈 칸에: 근접 딜러는 앞 칸(오른쪽)부터, 원거리는 뒤 칸(왼쪽)부터, 줄은 가운데부터
    autoPlace ()
    {
        const S = this.S;
        const D = DL[S.pending.t];
        const cols = D.melee ? [ 2, 1, 0 ] : [ 0, 1, 2 ];

        for (const c of cols) for (const r of [ 1, 0, 2 ])
        {
            if (this.battle.occ(c, r)) continue;
            this.battle.place(c, r);
            this.refreshHud();

            return;
        }
    }

    // 무료 스핀이 남아 있으면 1.1초 뒤 저절로 돌림 (배치 대기·팝업·멈춤이면 기다림)
    autoNext ()
    {
        const S = this.S;

        if (S.fs <= 0 || S.over) return;

        this.time.delayedCall(1100, () =>
        {
            if (this.S !== S || S.fs <= 0 || S.over) return;
            if (this.busy || S.pending || this.eggBusy() || this.modal || S.paused || this.lineTimer) { this.autoNext(); return; }
            this.pull();
        });
    }

    // 알 보너스 중이라 슬롯을 직접 돌릴 수 없을 때 (알 고르기·부화·총 보상 창). 무료 스핀 단계는 아님
    eggBusy ()
    {
        const E = this.S.egg;

        return !!E && E.phase !== 'spin';
    }

    refreshHud ()
    {
        const S = this.S;
        const cost = spinCost(S.spins, S.wave, S.forest ? S.forest.spinDisc : 0);
        const canPay = S.gold >= cost || SLOT.testFreeSpin;

        // 가격이 오르는 이유를 짧게: 가격 = 기본 + 돌린 횟수 몫 + 웨이브 몫 (slot.json spinCost)
        const SC = SLOT.spinCost;
        const bySpin = Math.floor(S.spins / SC.addEvery) * SC.add;
        const full = spinCost(S.spins, S.wave); // 숲 할인(아잔틱) 전 가격
        const disc = full - cost;
        const dTxt = disc > 0 ? (SMALL ? ` - ${disc}` : ` - 숲 할인 ${disc}`) : '';
        // 폰은 글씨가 커서 같은 뜻을 짧게 (캐비닛 폭 안에 두 줄)
        const note = SMALL
            ? `가격 ${cost} = 기본 ${SC.base} + ${bySpin} + ${full - SC.base - bySpin}${dTxt}\n${SC.addEvery}번마다 +${SC.add} · 웨이브마다 +${SC.perWave || 0}`
            : `가격 ${cost} = 기본 ${SC.base} + 돌린 횟수 ${bySpin} + 웨이브 ${full - SC.base - bySpin}${dTxt}\n${SC.addEvery}번 돌릴 때마다 +${SC.add}, 웨이브마다 +${SC.perWave || 0} (상한 없음)`;

        if (this.costNote.text !== note) this.costNote.setText(note);

        this.spinBtn.setLabel(this.eggBusy() ? '알 보너스 중' : S.pending ? '먼저 배치하세요' : S.fs > 0 ? `무료 스핀 ${S.fs}회 · ×${S.fsMult}` : `돌리기 · ${cost} 골드`);
        // 골드가 모자라 흐릴 때 누르면 얼마나 모자란지 알려 줌
        const short = !this.busy && !S.over && !S.pending && !this.eggBusy() && S.fs <= 0 && !canPay ? `골드가 ${cost - S.gold} 모자라요` : null;

        this.spinBtn.setEnabled(!(this.busy || S.over || S.pending || this.eggBusy() || (S.fs <= 0 && !canPay)), short);
        this.setCabFs(S.fs > 0 || !!S.egg);
    }

    // ---------- 연출 ----------
    buildFx ()
    {
        this.flashRect = this.add.rectangle(0, 0, this.L.W, this.L.H, 0xffffff).setOrigin(0).setAlpha(0);
        this.cabFlash = this.add.rectangle(LEFT.x, LEFT.y, LEFT.w, LEFT.h, 0xffffff).setOrigin(0).setAlpha(0).setBlendMode('ADD');
        this.jkText = this.add.text(this.L.W / 2, this.L.H * 0.4, '', {
            fontFamily: FONT_BIG, fontSize: '100px', color: '#ffe066',
            stroke: '#000', strokeThickness: 6,
            shadow: { offsetX: 5, offsetY: 5, color: '#c2185b', fill: true, stroke: true }
        }).setOrigin(0.5).setAlpha(0);
        this.fx.add([ this.cabFlash, this.jkText, this.flashRect ]);
    }

    flash (color, alpha)
    {
        this.tweens.killTweensOf(this.flashRect);
        this.flashRect.setFillStyle(color).setAlpha(alpha);
        this.tweens.add({ targets: this.flashRect, alpha: 0, duration: 300, ease: 'Stepped', easeParams: [ 4 ] });
    }

    shake ()
    {
        for (const cam of this.allCams) cam.shake(400, 0.006);
    }

    // v4 jackpot: 전구 빠르게, 캐비닛 번쩍, 화면 흔들림, 큰 글자, 코인
    // at = { x, y } 동전이 튀는 곳(생략하면 파충류 슬롯 릴 창 가운데)
    jackpot (label, at)
    {
        this.jackpotOn = true;
        sfx.jackpot();
        this.shake();
        this.flash(0xffe066, 0.5);

        this.tweens.killTweensOf(this.cabFlash);
        this.cabFlash.setAlpha(0);
        this.tweens.add({ targets: this.cabFlash, alpha: 0.35, duration: 50, yoyo: true, repeat: 9, ease: 'Stepped', easeParams: [ 1 ] });

        const t = this.jkText;

        t.setText(label);
        this.tweens.killTweensOf(t);
        this.tweens.addCounter({
            from: 0,
            to: 1,
            duration: 1600,
            onUpdate: (tw) =>
            {
                const p = Math.floor(tw.getValue() * 16) / 16;

                t.setAlpha(along(p, [ [ 0, 0 ], [ 0.2, 1 ], [ 0.7, 1 ], [ 1, 0 ] ]));
                t.setScale(along(p, [ [ 0, 0.3 ], [ 0.2, 1.15 ], [ 0.7, 1 ], [ 1, 1 ] ]));
                t.y = this.L.H * 0.4 - along(p, [ [ 0, 0 ], [ 0.7, 0 ], [ 1, 0.2 ] ]) * t.height;
            }
        });

        this.coins(36, at && at.x, at && at.y);
    }

    // 동전 튀기기 (x0, y0 생략하면 릴 창 가운데에서)
    coins (n, x0 = MACH_X + WIN_W / 2, y0 = WIN_Y + WIN_H / 2)
    {

        for (let i = 0; i < n; i++)
        {
            const c = this.add.image(x0, y0, 'cur-gold'); // 판 안 골드 동전
            this.fx.add(c);

            const vx = (Math.random() - 0.5) * 380;
            const vy = -160 - Math.random() * 260;

            this.tweens.addCounter({
                from: 0,
                to: 1,
                duration: 1100 + Math.random() * 500,
                onUpdate: (tw) =>
                {
                    const p = COIN_EASE(tw.getValue());

                    c.x = x0 + along(p, [ [ 0, 0 ], [ 0.35, vx * 0.6 ], [ 1, vx ] ]);
                    c.y = y0 + along(p, [ [ 0, 0 ], [ 0.35, vy * 0.6 ], [ 1, vy * 0.2 + 340 ] ]);
                    c.alpha = along(p, [ [ 0, 1 ], [ 0.35, 1 ], [ 1, 0 ] ]);
                },
                onComplete: () => c.destroy()
            });
        }
    }

    // 전장 가운데 알림 (v4 banner)
    showBanner (str, ms = 1800)
    {
        const b = this.banner;

        b.setText(str);
        this.placeBanner();
        this.over.bringToTop(b); // 정보창(딜러 설명)이 나중에 그려져도 안내 글자가 가려지지 않게
        this.tweens.killTweensOf(b);
        this.tweens.addCounter({
            from: 0,
            to: 1,
            duration: ms,
            onUpdate: (tw) =>
            {
                const p = Math.floor(tw.getValue() * 12) / 12;

                b.setAlpha(along(p, [ [ 0, 0 ], [ 0.15, 1 ], [ 0.75, 1 ], [ 1, 0 ] ]));
                b.y = this.bannerY + along(p, [ [ 0, 0.2 ], [ 0.15, 0 ], [ 0.75, 0 ], [ 1, -0.2 ] ]) * b.height;
            }
        });
    }

    // 가운데 알림 글자 자리: 정보 패널(전장 오른쪽 위)이 떠 있으면 겹치지 않게 그 왼쪽 빈 곳 가운데로,
    // 왼쪽이 너무 좁으면 정보 패널 아래로. 글이 길면 그 폭에서 줄을 바꾼다. 알림을 띄울 때·정보 패널이 바뀔 때·화면 가로가 바뀔 때 부름
    placeBanner ()
    {
        const b = this.banner;
        const L = this.L;
        const PAD = 10;
        const box = this.info ? this.infoBox : null;
        let x0 = L.SX + PAD;
        let x1 = L.SX + L.SW - PAD;
        let y = L.SY + L.SH * 0.4;

        if (box && box.x - PAD - x0 >= 240) x1 = box.x - PAD;

        b.setWordWrapWidth(Math.max(120, x1 - x0), true);

        if (box && x1 > box.x)
        {
            // 왼쪽이 좁아 패널 아래로: 패널 아래 빈 곳 가운데 (전장 아래로 넘치지 않게)
            const top = box.y + box.h + PAD;
            const bottom = L.SY + L.SH - PAD;

            y = Math.min(bottom - b.height / 2, Math.max(top + b.height / 2, (top + bottom) / 2));
        }

        b.x = Math.round((x0 + x1) / 2);
        this.bannerY = Math.round(y);
        if (b.alpha === 0) b.y = this.bannerY;
    }

    // 매 프레임: 전투 진행 → 전장 그리기 → 숫자 갱신, 그리고 전구 깜빡임·리치 테두리·당첨 칸 깜빡임
    update (time, delta)
    {
        const S = this.S;
        const dt = Math.min(0.05, delta / 1000);

        this.updateBgm();

        if (!S.paused && !S.over)
        {
            // 알 보너스 중(알 고르기·부화·무료 스핀)에는 전투를 멈춘다
            if (!S.egg) for (let i = 0; i < S.speed && !S.over && !S.paused; i++) this.battle.step(dt); // 도중에 멈추면(부활 묻기) 그 자리에서
        }

        // 알 보너스 무료 스핀을 다 돌렸고 당첨 줄·배치·창이 끝났으면 총 보상
        const E = S.egg;

        if (E && E.phase === 'spin' && S.fs <= 0 && !this.busy && !S.pending && !this.lineTimer && !this.modal && !S.over)
        {
            E.phase = 'ending';
            this.time.delayedCall(700, () => { if (this.S === S && S.egg === E && !S.over) { E.phase = 'spin'; openEggSummary(this); } });
        }

        this.autoCardTick(dt);
        this.drawField(time / 1000);
        this.hud();

        if (this.jackpotOn) this.drawBulbs(Math.floor(time / 80) % 2 ? 1 : 2);
        else if (this.spinning) this.drawBulbs(Math.floor(time / 150) % 2 ? 1 : 2);
        else this.drawBulbs(0);

        if (this.reach >= 0)
        {
            const g = this.reachG;

            g.clear();
            g.lineStyle(3, Math.floor(time / 100) % 2 ? 0xffffff : C.pink);
            g.strokeRect(this.reelX(this.reach) + 1.5, REEL_Y + 1.5, REEL_W - 3, SYM_H * SLOT.rows - 3);
        }

        const on = Math.floor(time / 150) % 2 === 1;

        for (const cell of this.hits)
        {
            if (!cell.bg.active) continue;
            if (on) cell.bg.setFillStyle(0xffffff).setStrokeStyle(3, C.pink);
            else cell.bg.setFillStyle(SYMBOL_BG[cell.k] ?? C.reel).setStrokeStyle();
        }
    }

    // ---------- 전장 그리기 (v4 draw) ----------
    // 전장 좌표 (x, y)에 사각형
    rect (g, c, x, y, w, h)
    {
        const [ n, a ] = hexColor(c);

        g.fillStyle(n, a).fillRect(FX0 + x, y, w, h);
    }

    // 그림 하나 (돌려 쓰는 이미지 묶음에서 꺼냄)
    spr (key, x, y, depth, alpha = 1)
    {
        let im = this.pool[this.pi++];

        if (!im)
        {
            im = this.add.image(0, 0, key).setOrigin(0);
            this.fieldLayer.add(im);
            this.pool.push(im);
        }

        if (im.texture.key !== key) im.setTexture(key);
        if (im.flipX) im.setFlipX(false);

        return im.setPosition(FX0 + x, y).setDepth(depth).setAlpha(alpha).setVisible(true);
    }

    texSize (key)
    {
        const img = this.textures.get(key).getSourceImage();

        return { w: img.width, h: img.height };
    }

    drawField (t)
    {
        const S = this.S;
        const gu = this.gUnder;
        const go = this.gOver;
        const R = (g, c, x, y, w, h) => this.rect(g, c, x, y, w, h);

        this.pi = 0;
        gu.clear();
        go.clear();
        this.gNight.clear();
        this.gTop.clear();

        // 딜러 칸 (3×3). 평소에도 빈 칸은 옅은 바탕 + 테두리로 보이고,
        // 새 딜러를 들고 있으면 놓을 수 있는 칸(꽉 찼으면 교체할 수 있는 기존 딜러 칸)이 반짝인다.
        // 놓을 수 없는 곳을 누르면 칸들이 잠깐 흔들린다(missFx).
        this.lastT = t;
        const miss = this.missFx && t - this.missFx.t < MISS_SEC ? this.missFx : null;
        const full = this.battle.full();
        const glow = 0.5 + 0.5 * Math.sin(t * 7); // 0~1 숨 쉬듯
        const shakeX = miss && miss.shake ? Math.round(Math.sin((t - miss.t) * 70) * 1.5 * (1 - (t - miss.t) / MISS_SEC)) : 0;
        const a2 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');

        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
        {
            const occ = this.battle.occ(c, r);
            const x = COLX[c] - 10 + shakeX;
            const y = LANE[r] - 16;
            const box = (g, fill, edge) =>
            {
                if (fill) R(g, fill, x + 1, y + 1, 18, 17);
                R(g, edge, x, y, 20, 1); R(g, edge, x, y + 18, 20, 1);
                R(g, edge, x, y + 1, 1, 17); R(g, edge, x + 19, y + 1, 1, 17);
            };

            if (S.pending && (!occ || full))
            {
                const col = full ? '#ff4f8b' : '#ffc04a';

                box(occ ? go : gu, col + a2(0.12 + 0.28 * glow), Math.floor(t * 4) % 2 ? col : '#ffffff');
            }
            else if (!occ)
            {
                box(gu, '#ffffff12', '#ffffff40');
            }
        }

        // 헛클릭 자리: 빨간 네모가 퍼지며 사라짐
        if (miss)
        {
            const k = (t - miss.t) / MISS_SEC;
            const half = Math.round(4 + 6 * k);
            const col = '#ff3b3b' + a2(1 - k);

            R(go, col, miss.x - half, miss.y - half, half * 2, 1);
            R(go, col, miss.x - half, miss.y + half, half * 2 + 1, 1);
            R(go, col, miss.x - half, miss.y - half, 1, half * 2);
            R(go, col, miss.x + half, miss.y - half, 1, half * 2);
        }

        // 거북 보호막
        if (S.barrier > 0)
        {
            gu.fillStyle(0x78c8ff, 0.25 + 0.1 * Math.sin(t * 4)).fillRect(FX0 + FRONT - 4, GY + 6, 2, FH - GY - 8);
        }

        // 보조 딜러
        // 동작 그림: 대기 2칸(숨쉬기, 칸마다 박자를 조금씩 엇갈림), 공격 2칸(웅크림 → 덮치기), 거미줄에 묶이는 순간 맞음 1칸(하얗게 번쩍)
        for (const d of S.dl)
        {
            const D = DL[d.t];
            const df = d.webT > 0 && (d.webMax || 0) - d.webT < 0.12 ? DEALER_FRAME.hit
                : d.sq > 0 ? (d.sq > 0.08 ? DEALER_FRAME.atk0 : DEALER_FRAME.atk1)
                    : Math.floor(t * 2 + d.c * 0.37 + d.r * 0.61) % 2 ? DEALER_FRAME.idle1 : DEALER_FRAME.idle0;
            const key = `dl-${d.t}-${df}`;
            const sz = this.texSize(key);
            const x = Math.round(COLX[d.c] - sz.w / 2 + (d.sq > 0 && D.melee ? 3 : 0));
            const y = Math.round(LANE[d.r] - sz.h + 1 - (d.sq > 0 ? 1 : 0));

            this.spr(key, x, y, 10 + LANE[d.r]);

            // 등급(★): 그 칸 발밑 가운데에 검은 판 + 노란 점. 모든 그림보다 위 겹(gOver)이라 옆·아래 칸 그림이 커도 가려지지 않고,
            // 머리 위가 아니라 자기 칸 안(발밑)이라 위 칸 딜러 것과 헷갈리지 않는다. 맨 아래 줄도 전장 안에 들어감
            const sy = LANE[d.r] - 2;
            const sx0 = COLX[d.c] - d.star * 2;

            R(go, '#000000', sx0 - 1, sy - 1, d.star * 4 + 1, 5);
            for (let i = 0; i < d.star; i++) R(go, '#ffd23f', sx0 + i * 4, sy, 3, 3);

            // 파이어업 중: ★ 왼쪽에 작은 불꽃 (공격하는 딜러만)
            if (S.fire && !D.wall) this.drawFlame(go, sx0 - 7, sy - 2, t + d.c * 0.3 + d.r * 0.7);

            if (S.sel === d && D.range) R(go, '#ffc04a88', COLX[d.c], LANE[d.r] + 2, Math.min(FW, D.range), 1);

            // 왕거미 거미줄에 묶임: 흰 그물 + 남은 시간 막대
            if (d.webT > 0)
            {
                const wx = COLX[d.c];
                const wy = LANE[d.r] - Math.round(sz.h / 2);

                for (let i = -5; i <= 5; i += 2) { R(go, '#f2f2f2bb', wx + i, wy - 5, 1, 11); R(go, '#f2f2f2bb', wx - 5, wy + i, 11, 1); }
                R(go, '#000000', wx - 6, y - 9, 13, 3);
                R(go, '#f2f2f2', wx - 5, y - 8, Math.ceil(11 * d.webT / (d.webMax || 1)), 1);
            }
        }

        this.drawMerge(t, a2);
        drawDragon(this, t, a2); // 하늘의 용 (합체 연출·떠다니기·브레스, dragonUi.js)

        // 곤충 (그리는 동안 목록이 바뀌어도 건너뛰지 않게 복사본을 돈다)
        for (const e of [ ...S.en ])
        {
            const T = EN[e.t];
            const held = e.stunT > 0 || e.grabT > 0;
            // 벌레 동작 그림: 걷기 3칸(0·1·2·1 순서), 맞으면 하얗게 번쩍, 특수 능력을 쓰는 순간은 특수 칸
            // (메뚜기·꼽등이 점프, 장수풍뎅이 돌진, 말벌 여왕 부르기, 왕거미 거미줄, 바퀴벌레 되살아남)
            if (T.revive && e.revived && e.revAt === undefined) e.revAt = t;
            const special = (T.hop && e.air > 0) || e.chargeT > 0 ||
                (T.summon && e.sumT > T.summon.every - 0.6 && e.x < 200) || (T.web && e.webT > T.web.every - 0.6 && e.x < 200) ||
                (e.revAt !== undefined && t - e.revAt < 0.6);
            const frame = special ? 'sp' : e.hurt > 0 ? 'hit' : held ? 0 : [ 0, 1, 2, 1 ][Math.floor(e.wob) % 4];
            const key = `bug-${e.t}-${frame}`;
            const sz = this.texSize(key);
            const x = Math.round(e.x) - (bugFrameOffset[key] || 0) + (e.grabT > 0 ? Math.floor(t * 20) % 2 : 0); // 붙잡히면 버둥버둥
            // 비행: 땅에서 떠 있음(살랑살랑), 점프: 포물선
            const lift = (T.fly ? 7 + Math.round(Math.sin(e.wob * 0.8)) : 0) + (e.air > 0 ? Math.round(Math.sin(Math.PI * (1 - e.air / (e.airT || 1))) * 9) : 0);
            const y = Math.round(e.y - sz.h + 1 - lift - (e.x <= e.stopX && !held && !lift ? Math.floor(e.wob * 1.5) % 2 : 0));
            const invuln = e.air > 0 && T.hop && T.hop.invuln;

            if (lift) R(gu, '#00000055', x + 2, Math.round(e.y), Math.max(2, sz.w - 4), 1); // 땅 그림자
            this.spr(key, x, y, 10 + e.y, invuln ? 0.5 : 1);
            if (invuln) { R(go, '#cfe8ff', x - 1, y - 1, 1, 1); R(go, '#cfe8ff', x + sz.w, y + 2, 1, 1); R(go, '#cfe8ff', x + 2, y + sz.h, 1, 1); }
            if (T.fly && Math.floor(t * 12) % 2) R(go, '#ffffffaa', x + Math.round(sz.w / 2) - 2, y, 4, 1); // 날갯짓
            if (e.chargeT > 0) for (let i = 0; i < 3; i++) R(go, '#ff6b5a', x + sz.w + 1 + (Math.floor(t * 20) + i) % 3, y + 4 + i * 4, 5, 1); // 돌진

            // 특수 능력 표시: 체력 막대 오른쪽(보스는 머리 위)에 작은 기호
            const mk = T.mark && !(T.mark === 'revive' && e.revived) ? MARK[T.mark] : null;

            if (mk)
            {
                const bw = Math.max(10, sz.w - 2);
                const mx = e.boss ? x + Math.round(sz.w / 2) - 2 : x + bw + 4;
                const my = e.boss ? y - 6 : y - 5;

                R(go, '#000000', mx - 1, my - 1, mk.r[0].length + 2, mk.r.length + 2);
                mk.r.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') R(go, mk.c, mx + i, my + j, 1, 1); });
            }

            if (e.poi && Math.floor(t * 6) % 2) { R(go, '#b6ff6a', x + 2, y - 1, 1, 1); R(go, '#b6ff6a', x + sz.w - 3, y + 1, 1, 1); }
            if (EN[e.t].runsAway && Math.floor(t * 6) % 2) { R(go, '#fff6b0', x - 2, y - 2, 1, 1); R(go, '#fff6b0', x + sz.w + 1, y + 2, 1, 1); }

            if (!e.boss)
            {
                const bw = Math.max(10, sz.w - 2);
                const p = Math.max(0, e.hp / e.max);

                R(go, '#000000', x + 1, y - 4, bw + 2, 3);
                R(go, EN[e.t].runsAway ? '#ffd23f' : e.poi ? '#b6ff6a' : '#9be36b', x + 2, y - 3, Math.ceil(bw * p), 1);
            }

            // 가고일에게 붙잡힘: 양옆 갈색 손 + 머리 위 남은 시간 막대 + 가고일과 잇는 점선
            if (e.grabT > 0)
            {
                const ex = Math.round(e.x);
                const hy = y + Math.round(sz.h / 2);

                R(go, '#000000', ex - 3, hy - 3, 3, 6);
                R(go, '#f0a070', ex - 2, hy - 2, 2, 4);
                R(go, '#000000', ex + sz.w, hy - 3, 3, 6);
                R(go, '#f0a070', ex + sz.w, hy - 2, 2, 4);

                const bw = Math.max(8, sz.w);
                const p = Math.max(0, e.grabT / (e.grabMax || 1));

                R(go, '#000000', ex - 1, y - 8, bw + 2, 3);
                R(go, '#f0a070', ex, y - 7, Math.ceil(bw * p), 1);

                const d = e.grabBy;

                if (d && S.dl.includes(d))
                {
                    const x1 = COLX[d.c] + 6;
                    const y1 = LANE[d.r] - 6;
                    const x2 = ex;
                    const y2 = hy;
                    const n = Math.max(1, Math.floor(Math.hypot(x2 - x1, y2 - y1) / 4));

                    for (let i = 1; i < n; i += 2) R(go, '#f0a07099', Math.round(x1 + (x2 - x1) * i / n), Math.round(y1 + (y2 - y1) * i / n), 1, 1);
                }
            }

            if (e.stunT > 0)
            {
                for (let i = 0; i < 3; i++)
                {
                    const a = t * 6 + i * 2.1;

                    R(go, '#ffe66d', Math.round(cx(e) + Math.cos(a) * 6), Math.round(y - 3 + Math.sin(a) * 2), 2, 2);
                }
            }
        }

        // 크레
        // 크레 동작 그림: 대기 2칸(숨쉬기), 공격 2칸(웅크림 → 덮치기), 둥지가 갉힐 때 맞음 1칸(하얗게 번쩍)
        if (this.heroNest !== undefined && S.nest < this.heroNest && t - (this.heroHitAt ?? -9) > 1.2) this.heroHitAt = t;
        this.heroNest = S.nest;
        const frog = S.frog ? 1 : 0;
        const hf = Math.floor(t * 3) % 2;
        const hframe = t - (this.heroHitAt ?? -9) < 0.1 ? HERO_FRAME.hit
            : S.sq > 0 ? (S.sq > 0.11 ? HERO_FRAME.atk0 : HERO_FRAME.atk1)
                : hf ? HERO_FRAME.idle1 : HERO_FRAME.idle0;
        const fired = S.fire && this.textures.exists(fireKey(SV.morph, 0, 0, 0));
        const hkey = (fired ? fireKey : heroKey)(SV.morph, stageIndex(SV.lv), frog, hframe);
        const hs = this.texSize(hkey);
        let hx = HXC - hs.w / 2;
        let hy = LANE[1] - hs.h + 1; // 파이어업 그림은 크레스트가 선 만큼 위로 FIRE_PAD칸 크다(발 위치는 같음)

        if (S.jump)
        {
            const p = 1 - S.jump.t / S.jump.T;
            const arc = Math.sin(p * Math.PI);
            const tx = S.jump.x - hs.w / 2;

            hx = hx + (tx - hx) * arc;
            hy = hy - arc * 20;
        }

        if (S.awakeT > 0)
        {
            const c0 = Math.floor(t * 8) % 2 ? '#ffd98a' : '#ff8a4a';
            const rx = Math.round(hx);
            const ry = Math.round(hy);

            R(gu, c0, rx - 1, ry + hs.h - 3, hs.w + 2, 2);
            R(gu, c0, rx + 4, ry - 2, 2, 2);
            R(gu, c0, rx + hs.w - 8, ry - 3, 2, 2);
        }

        // 파이어업: 몸 주변에 붉은 기운이 아래에서 위로 일렁임 (뒤쪽은 크레 뒤, 앞쪽 몇 개는 크레 앞)
        if (fired)
        {
            const rx = Math.round(hx);
            const ry = Math.round(hy) + FIRE_PAD;
            const fade = Math.min(1, S.fire.t / 0.6); // 끝날 때 서서히

            for (let i = 0; i < 12; i++)
            {
                const k = ((t * 1.6 + i * 0.37) % 1);
                const fx = rx + 1 + Math.round((i / 11) * (hs.w - 2) + Math.sin(t * 5 + i) * 1.5);
                const fy = ry + hs.h - 2 - Math.round(k * (hs.h + 4));
                const col = k < 0.35 ? '#ffb13b' : k < 0.7 ? '#ff5a2a' : '#c8202a';

                R(i % 3 ? gu : go, col + a2((1 - k) * 0.9 * fade), fx, fy, i % 2 ? 2 : 1, 2);
            }

        }

        this.spr(hkey, Math.round(hx), Math.round(hy), 10 + LANE[1] + 0.5);

        // 둥지에서 입힌 머리 옷 (기획서 10.22, 머리 부위만). 크레 그림과 같은 칸 자리라 아래끝을 맞춰 겹친다
        const hst = stageIndex(SV.lv);

        if (this.hatSt !== hst) { this.hatSt = hst; this.battleHat = ensureBattleHat(this, SV.morph, hst, wearForArt(nestCreView().id).head); }
        if (this.battleHat)
        {
            const hp = this.battleHat.at(hframe, Math.round(hx), Math.round(hy), hs.h);

            this.spr(this.battleHat.key(hframe), hp.x, hp.y, 10 + LANE[1] + 0.51);
        }

        // 알 낳기: 새끼 크레들 (지금 모프를 그대로 작게). 달릴 때 통통 뛰고, 물 때 덮치기 그림
        for (const k of S.kids)
        {
            if (k.hatch > 0) continue;
            const f = k.atk > 0 ? 2 : Math.floor(t * 8 + k.ph) % 2;
            const key = babyKey(SV.morph, f);

            if (!this.textures.exists(key)) continue;
            const ks = this.texSize(key);
            const hop = k.atk > 0 ? 0 : Math.round(Math.abs(Math.sin(t * 14 + k.ph)) * 2);
            const fade = k.life < 0.3 ? k.life / 0.3 : 1;

            this.spr(key, Math.round(k.x - ks.w / 2), Math.round(k.y - ks.h + 1 - hop), 10 + k.y + 0.2, fade).setFlipX(k.face < 0);
        }

        // 꼬리 미끼
        if (S.decoy > 0) this.spr('tail', FRONT + 4, LANE[1] - 8 + (Math.floor(t * 10) % 2), 10 + LANE[1] + 1);

        // 탄
        for (const p of S.pr)
        {
            R(go, '#000000', Math.round(p.x) - 1, Math.round(p.y) - 1, p.s + 2, p.s + 2);
            R(go, p.c, Math.round(p.x), Math.round(p.y), p.s, p.s);
        }

        // 효과: 혀, 저격선, 고리, 물기, 조각
        for (const f of S.fx)
        {
            const a = f.t / f.T;

            if (f.k === 'tongue' || f.k === 'line')
            {
                const x1 = f.k === 'line' ? f.x1 : HXC + 14;
                const y1 = f.k === 'line' ? f.y1 : LANE[1] - 10;
                const n = Math.max(1, Math.ceil(Math.hypot(f.x2 - x1, f.y2 - y1) / 2));
                const c0 = f.c || '#ff6b9a';

                for (let i = 0; i <= n; i++)
                {
                    const q = i / n;

                    R(go, c0, Math.round(x1 + (f.x2 - x1) * q), Math.round(y1 + (f.y2 - y1) * q), 2, f.w || 1);
                }

                R(go, c0, Math.round(f.x2) - 1, Math.round(f.y2) - 1, 3, 3);
            }
            else if (f.k === 'ring')
            {
                const r = Math.round(f.r * (1.1 - a * 0.6));

                for (let i = 0; i < 16; i++)
                {
                    const an = i / 16 * 6.283;

                    R(go, f.c, Math.round(f.x + Math.cos(an) * r), Math.round(f.y + Math.sin(an) * r * 0.5), 2, 2);
                }
            }
            else if (f.k === 'egg')
            {
                // 알 낳기: 크림색 점박이 알이 톡 놓였다가 금이 가며 깨짐 → 껍데기 조각
                const p = 1 - a; // 0 → 1
                const hatch = SK.egg.hatch / f.T;
                const x = Math.round(f.x);
                const y = Math.round(f.y);

                if (p < hatch)
                {
                    const wob = p > hatch * 0.5 ? (Math.floor(t * 30) % 2 ? 1 : -1) : 0;
                    const ex = x - 3 + wob;
                    const ey = y - 8 - (p < 0.12 ? Math.round((0.12 - p) * 40) : 0);

                    R(go, '#b89a6a', ex + 1, ey, 5, 1); R(go, '#b89a6a', ex, ey + 1, 1, 6); R(go, '#b89a6a', ex + 6, ey + 1, 1, 6); R(go, '#b89a6a', ex + 1, ey + 7, 5, 1);
                    R(go, '#fff4dc', ex + 1, ey + 1, 5, 6);
                    R(go, '#e8d6b0', ex + 4, ey + 4, 2, 3); // 아래·오른쪽 어둠
                    R(go, '#ffffff', ex + 2, ey + 2, 1, 1); // 반짝
                    R(go, '#9bc77a', ex + 3, ey + 3, 1, 1); R(go, '#9bc77a', ex + 2, ey + 5, 1, 1);
                    if (p > hatch * 0.5) { R(go, '#8a6a3a', ex + 2, ey + 3, 1, 1); R(go, '#8a6a3a', ex + 3, ey + 4, 1, 1); R(go, '#8a6a3a', ex + 4, ey + 3, 1, 1); }
                }
                else
                {
                    const q = (p - hatch) / (1 - hatch);

                    for (let i = 0; i < 4; i++)
                    {
                        const dx = [ -1, 1, -1, 1 ][i] * (2 + Math.round(q * 6));
                        const dy = -4 - Math.round(Math.sin(q * Math.PI) * (5 + i)) + (i > 1 ? 2 : 0);

                        R(go, '#fff4dc' + a2(1 - q), x + dx, y + dy, 2, 2);
                        R(go, '#b89a6a' + a2(1 - q), x + dx, y + dy + 2, 2, 1);
                    }
                }
            }
            else if (f.k === 'kidfly')
            {
                // 보스에게 튕겨 나간 새끼 크레 (포물선 + 사라짐)
                const e = f.T - f.t;
                const key = babyKey(SV.morph, 0);

                if (this.textures.exists(key))
                {
                    const ks = this.texSize(key);

                    this.spr(key, Math.round(f.x + f.vx * e - ks.w / 2), Math.round(f.y + f.vy * e + 140 * e * e - ks.h), 10 + f.y + 0.2, a).setFlipX(true);
                }
            }
            else if (f.k === 'bite' && f.small)
            {
                const x = Math.round(f.x);
                const y = Math.round(f.y);

                R(go, '#ffffff', x - 1, y - 2, 1, 1); R(go, '#ffffff', x + 1, y - 2, 1, 1);
                R(go, '#ffffff', x - 1, y + 1, 1, 1); R(go, '#ffffff', x + 1, y + 1, 1, 1);
            }
            else if (f.k === 'bite')
            {
                const sz = f.big ? 6 : 4;
                const x = Math.round(f.x);
                const y = Math.round(f.y);

                for (let i = -sz; i <= sz; i += 2)
                {
                    R(go, '#ffffff', x + i, y - sz + Math.abs(i) / 2, 1, 2);
                    R(go, '#ffffff', x + i, y + sz - Math.abs(i) / 2 - 2, 1, 2);
                }
            }
            else if (f.k === 'px') R(go, f.c, Math.round(f.x), Math.round(f.y), 2, 2);
            else if (f.k === 'die')
            {
                // 죽음 2칸: 뒤집혀 발라당 → 납작하게 흩어짐
                const key = `bug-${f.b}-${a > 0.5 ? 'die0' : 'die1'}`;
                const sz = this.texSize(key);

                this.spr(key, Math.round(f.x) - (bugFrameOffset[key] || 0), Math.round(f.y - sz.h + 1), 10 + f.y);
            }
        }

        // 밤 웨이브: 배경을 밤 그림(어둡고 푸른 색 + 달·별, 동굴은 반딧불)으로. 벌레·딜러는 어둡게 하지 않아 또렷하게 보인다
        const bgKey = this.fieldBgKey + (this.battle.isNight() ? '-night' : '');

        if (this.fieldBg.texture.key !== bgKey) this.fieldBg.setTexture(bgKey);

        for (let i = this.pi; i < this.pool.length; i++) this.pool[i].setVisible(false);

        this.drawFloats();
    }

    // 파이어업 작은 불꽃 (5×5, 끝이 좌우로 흔들림). (x, y) = 왼쪽 위. 외곽선은 같은 계열의 진한 밤색
    drawFlame (g, x, y, t)
    {
        const rows = Math.floor(t * 8) % 2
            ? [ '..o..', '.oro.', 'oryro', 'orYro', '.ooo.' ]
            : [ '...o.', '.oro.', 'oryro', 'orYro', '.ooo.' ];
        const col = { o: '#8a2412', r: '#ff5a2a', y: '#ffb13b', Y: '#ffe066' };

        rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (col[row[i]]) this.rect(g, col[row[i]], x + i, y + j, 1, 1); });
    }

    // 딜러 합체 연출 (약 0.7초): ① 합쳐지는 딜러들이 결과 칸으로 미끄러져 모이고 ② 결과 칸이 번쩍 빛난다.
    // 실제 합체는 이미 끝난 상태이고, 이건 보여 주기만 한다. 시간은 화면 시간(t)이라 배속·멈춤 중에도 같은 길이
    drawMerge (t, a2)
    {
        const SLIDE = 0.35; // 모이는 시간
        const GLOW0 = 0.28; // 빛나기 시작
        const END = 0.7;    // 끝
        const go = this.gOver;
        const R = (g, c, x, y, w, h) => this.rect(g, c, x, y, w, h);

        this.mergeFx = this.mergeFx.filter((f) => t - f.t0 < END);

        for (const f of this.mergeFx)
        {
            const k = t - f.t0;
            const tx = COLX[f.to.c];
            const ty = LANE[f.to.r];

            // ① 모이기: 짝 딜러가 제자리 → 결과 칸 (점점 빨라지며 옅어짐) + 출발 칸 테두리
            if (k < SLIDE)
            {
                const p = k / SLIDE;
                const q = p * p;

                for (const s of f.from)
                {
                    if (s.c === f.to.c && s.r === f.to.r) continue;

                    const key = `dl-${s.kind}-0`;
                    const sz = this.texSize(key);
                    const x = COLX[s.c] + (tx - COLX[s.c]) * q;
                    const y = LANE[s.r] + (ty - LANE[s.r]) * q;
                    const edge = '#ffe14a' + a2(1 - p);
                    const bx = COLX[s.c] - 10;
                    const by = LANE[s.r] - 16;

                    R(go, edge, bx, by, 20, 1); R(go, edge, bx, by + 18, 20, 1);
                    R(go, edge, bx, by + 1, 1, 17); R(go, edge, bx + 19, by + 1, 1, 17);
                    this.spr(key, Math.round(x - sz.w / 2), Math.round(y - sz.h + 1), 400, 1 - 0.4 * p);
                    // 꼬리 점
                    R(go, '#ffe14a' + a2(0.8 * (1 - p)), Math.round(COLX[s.c] + (tx - COLX[s.c]) * q * 0.6), Math.round(LANE[s.r] - 6 + (ty - LANE[s.r]) * q * 0.6), 2, 2);
                }
            }

            // ② 결과 칸이 번쩍: 흰 칸이 밝았다가 옅어지고, 노란 테두리 + 퍼지는 별빛
            if (k >= GLOW0)
            {
                const g = Math.min(1, (k - GLOW0) / (END - GLOW0));
                const bx = tx - 10;
                const by = ty - 16;
                const edge = Math.floor(t * 16) % 2 ? '#ffe14a' : '#ffffff';
                const sp = Math.round(4 + 10 * g);

                R(go, '#ffffff' + a2(0.75 * (1 - g)), bx + 1, by + 1, 18, 17);
                R(go, edge, bx - 1, by - 1, 22, 1); R(go, edge, bx - 1, by + 19, 22, 1);
                R(go, edge, bx - 1, by, 1, 19); R(go, edge, bx + 20, by, 1, 19);

                for (const [ dx, dy ] of [ [ -1, -1 ], [ 1, -1 ], [ -1, 1 ], [ 1, 1 ], [ 0, -1.3 ], [ 0, 1.3 ], [ -1.4, 0 ], [ 1.4, 0 ] ])
                {
                    R(go, '#ffe14a' + a2(1 - g), Math.round(tx + dx * sp) - 1, Math.round(ty - 7 + dy * sp * 0.7) - 1, 2, 2);
                }
            }
        }
    }

    // 떠오르는 숫자 (+골드, 피해, 슈퍼푸드)
    drawFloats ()
    {
        const list = this.S.fl;

        for (let i = 0; i < Math.max(list.length, this.floats.length); i++)
        {
            let tx = this.floats[i];
            const f = list[i];

            if (!f) { if (tx) tx.setVisible(false); continue; }

            if (!tx)
            {
                tx = this.text(this.over, 0, 0, '', 20, '#ffffff').setOrigin(0.5, 1);
                this.floats.push(tx);
            }

            const str = String(f.txt);

            if (tx.text !== str) tx.setText(str);
            tx.setColor(f.c).setPosition(this.L.SX + f.x * this.L.Z, this.L.SY + f.y * this.L.Z).setVisible(true);
        }
    }

    // 상단 슈퍼푸드 숫자 옆에 잠깐 떠올랐다 사라지는 글자 (+1, -1, 무료)
    popSf (str, color)
    {
        const t = this.sfText;
        const x = t.x + Math.max(t.width, 10) + 6;
        const p = this.text(this.ui, x, t.y, str, 16, color, { shadow: 0 }).setOrigin(0, 0.5).setStroke('#000000', 4);

        this.tweens.add({ targets: p, y: t.y - 14, alpha: 0, delay: 500, duration: 700, onComplete: () => p.destroy() });
    }

    // ---------- 숫자·버튼 갱신 (v4 hud) ----------
    hud ()
    {
        const S = this.S;
        const B = this.battle;
        const set = (t, v) => { v = String(v); if (t.text !== v) t.setText(v); };

        set(this.goldText, S.gold);
        set(this.nestText, Math.ceil(S.nest));
        set(this.barText, S.barrier > 0 ? `+${Math.ceil(S.barrier)}` : '');
        this.barText.x = this.nestText.x + this.nestText.width + 6;
        this.nestText.setColor(S.nest <= BATTLE.nestLowWarn ? '#ff5a4a' : C.amb);
        set(this.dlText, `${S.dl.length}/${DEALERS.maxDealers}`);
        set(this.sfText, S.sf);

        // 슈퍼푸드가 늘거나 줄면 숫자 옆에 +N / -N을 띄운다 (새 판 첫 화면은 빼고)
        if (this.sfShown !== undefined && this.sfShown !== null && this.sfShown !== S.sf)
        {
            const d = S.sf - this.sfShown;

            this.popSf(d > 0 ? `+${d}` : `${d}`, d > 0 ? '#ff8fc0' : '#ff5a4a');
        }

        this.sfShown = S.sf;
        set(this.waveText, S.endless ? `무한 ${S.wave}` : `${Math.min(S.wave, S.lastWave)}/${S.lastWave}`); // 3/3·20/20을 넘겨 보이지 않게

        // 크레 레벨·경험치
        set(this.profText, `${S.frog ? '프로그버트' : '크레'} Lv.${SV.lv} · ${stageName(SV.lv)}`);
        const xp = SV.lv >= BATTLE.levels.max ? 1 : SV.exp / need(SV.lv);

        if (this.xpShown !== xp)
        {
            this.xpShown = xp;
            this.xpG.clear();
            this.xpG.fillStyle(C.bev).fillRect(this.L.TOP.x + this.L.XP_R - 104, this.xpY, 104, 10);
            this.xpG.fillStyle(0x000000).fillRect(this.L.TOP.x + this.L.XP_R - 102, this.xpY + 2, 100, 6);
            this.xpG.fillStyle(0x9be36b).fillRect(this.L.TOP.x + this.L.XP_R - 102, this.xpY + 2, Math.round(100 * xp), 6);
        }

        // 전장 위 글자
        const left = S.queue.length + S.en.length;

        const eb = S.endless ? endlessBest(S.stage) : 0;
        const endlessTag = S.endless ? '무한 모드 · ' : '';
        const dy = S.endless ? 22 : 0; // 무한 모드 기록 줄만큼 보스 줄을 내림

        // 무한 모드: "지금 n웨이브 / 최고 m웨이브". 최고 기록은 판이 끝날 때 저장(지금처럼)하므로 여기서는 저장된 값을 보여 주고,
        // 끝까지 버틴 웨이브가 그보다 많아지면 "기록 경신 중!"을 붙인다
        set(this.endlessText, S.endless
            ? `지금 ${S.wave}웨이브 / ${eb ? `최고 ${eb}웨이브` : '최고 기록 없음 · 첫 도전!'}${eb && S.wave - (S.active ? 1 : 0) > eb ? ' · 기록 경신 중!' : ''}`
            : '');
        this.bossName.y = this.L.SY + 30 + dy;

        const stName = S.daily ? `일일 보스 ${S.daily.name}` : stageById(S.stage).name; // 지금 스테이지 이름 (늘 보이게, 일일 보스면 보스 이름)

        set(this.wvText, !S.wave ? stName : `${stName} · ${endlessTag}${B.isNight() ? '밤' : '낮'} · 웨이브 ${S.wave}${S.active ? ' · 남은 곤충 ' + left : ''}${S.awakeT > 0 ? ' · 크레 각성 ' + Math.ceil(S.awakeT) + '초' : ''}`);

        const bs = S.en.find((e) => e.boss);

        this.bossG.clear();
        set(this.bossName, bs ? EN[bs.t].name : '');

        if (bs)
        {
            const bw = Math.round(this.L.SW * 0.4);

            this.bossG.fillStyle(C.bev).fillRect(this.L.SX + 8, this.L.SY + 52 + dy, bw + 4, 12);
            this.bossG.fillStyle(0x000000).fillRect(this.L.SX + 10, this.L.SY + 54 + dy, bw, 8);
            this.bossG.fillStyle(0xff5a4a).fillRect(this.L.SX + 10, this.L.SY + 54 + dy, Math.round(bw * Math.max(0, bs.hp / bs.max)), 8);
        }

        // 알 보너스 무료 스핀: 남은 횟수와 배율을 크게
        const eg = S.egg && (S.egg.phase === 'spin' || S.egg.phase === 'ending') ? S.egg : null;

        set(this.eggText, eg ? `무료 스핀 ${S.fs}회 · ×${S.fsMult}` : '');
        set(this.eggSub, eg ? `받은 골드 +${eg.gold} · 먹이 +${eg.food} · 딜러 ${eg.dealers}마리  (알 보너스 동안 전투는 멈춰요)` : '');
        // 무한 모드: 글자 색·[그만하기](쉬는 시간에만)
        this.wvText.setColor(S.endless ? C.amb : C.ink);
        this.quitBtn.c.setVisible(S.endless && !S.active && !S.over && !this.modal);

        // 아래 막대 버튼
        this.waveBtn.setEnabled(!S.active && !S.over && !S.choosing && !(S.daily && (S.wave >= S.lastWave || S.en.length > 0)));
        this.waveBtn.setLabel(S.over ? '종료' : S.active ? '전투 중' : S.choosing ? '고르는 중' : S.wave === 0 ? '첫 웨이브' : `다음 · ${Math.ceil(Math.max(0, S.breakT))}초`);
        // 먹이 버프 "첫 스킬 카드 무료"가 남아 있으면 슈퍼푸드 없이도 열 수 있음
        this.cardBtn.setLabel(S.freeCards > 0 ? `스킬 카드 무료 ${S.freeCards}` : `스킬 카드 ${S.sf}/${SKILLS.cardMax}`); // 몇 장까지 모이는지 같이 (#45)
        // 흐릴 때 누르면 이유: 슈퍼푸드가 모자람 / 모든 스킬이 최고 레벨(뽑을 카드가 없음)
        const noCard = !this.battle.hasCards();
        const cardWhy = S.over ? null : noCard ? '모든 스킬이 최고 레벨이에요' : `슈퍼푸드가 ${SKILLS.cardCost - S.sf}개 모자라요`;

        this.cardBtn.setEnabled((S.sf >= SKILLS.cardCost || S.freeCards > 0) && !S.over && !noCard, cardWhy);

        // 시너지 칩, 하늘의 용 합체 버튼
        this.renderSynergy();
        updateDragonBtn(this);

        this.refreshHud();
        this.renderSkills();
        this.renderInfo();
        this.placeEggText();
    }

    // 알 보너스 무료 스핀 글자("무료 스핀 15회", "받은 골드…")를 딜러 정보 판에 가리지 않는 자리로.
    // 정보 판(오른쪽 위)이 있으면 그 왼쪽 빈 곳 가운데, 왼쪽이 너무 좁으면 판 아래. 글이 자리보다 넓으면 줄을 바꾸고(큰 글자는 줄임)
    placeEggText ()
    {
        const t = this.eggText;
        const sub = this.eggSub;

        if (!t.text) return;

        const L = this.L;
        const PAD = 10;
        const box = this.info ? this.infoBox : null;
        let x0 = L.SX + PAD;
        let x1 = L.SX + L.SW - PAD;
        let y = L.SY + L.SH * 0.1;

        if (box)
        {
            if (box.x - PAD - x0 >= 260) x1 = box.x - PAD;
            else y = box.y + box.h + PAD;
        }

        const w = x1 - x0;

        t.setScale(1);
        t.setScale(Math.min(1, w / Math.max(1, t.width)));
        sub.setWordWrapWidth(w, true);
        t.setPosition(Math.round((x0 + x1) / 2), Math.round(y));
        sub.setPosition(t.x, Math.round(y + t.displayHeight + 6));
    }

    // 시너지 칩 줄: 아이콘 + 이름·숫자(지금/다음 단계) + 효과. 켜짐 = 밝게·초록 테두리, 하나만 더 = 흐리게.
    // 가로가 모자라면 효과 줄을 빼고, 그래도 넘치면 남은 개수만 "+N"으로. 바뀐 게 있을 때만 다시 만든다
    renderSynergy ()
    {
        const list = this.battle.synergyList();
        const sig = list.map((x) => `${x.id}${x.count}${x.on ? 1 : 0}${x.near ? 1 : 0}`).join() + '|' + this.L.SW;

        if (sig === this.synSig) return;
        this.synSig = sig;

        const row = this.synRow;

        row.removeAll(true);

        // 칩 높이·글자 자리는 글씨 크기에 맞춘다 (폰에서는 글씨가 커서 칩도 커짐, 큰 화면은 예전 그대로 36)
        const F1 = fs(this, 12);
        const F2 = fs(this, 10);
        const CH = Math.max(36, F1 + F2 + 10);
        const GAP = 6;
        const IC = Math.round(CH * 0.72); // 아이콘 자리
        const TX = IC + 8; // 글자 시작
        const maxW = synergyRoom(this); // 오른쪽 끝은 하늘의 용 합체 버튼 자리
        const label = (x) => `${x.label} ${x.pct ? x.count + '%' : x.on && x.count >= x.need ? x.count : x.count + '/' + x.need}`;
        const effect = (x) => (x.on ? x.text : '+1이면 ' + x.next);

        if (!list.length)
        {
            row.add(this.add.text(0, 10, '시너지 없음 · 같은 계열 2마리, 같은 출신지 2종(뉴칼레도니아는 크레 포함)을 모으면 켜져요', {
                fontFamily: FONT, fontSize: `${fs(this, 12)}px`, color: C.mut, wordWrap: { width: maxW, useAdvancedWrap: true }
            }));

            return;
        }

        // 칩 하나 크기 재기 (compact = 효과 줄 없이)
        // 가로가 모자라면 먼저 흐린 칩(하나만 더)부터 효과 줄을 빼고, 켜진 칩만으로도 모자라면 모두 뺀다
        const measure = (x, compact) =>
        {
            const t1 = this.add.text(0, 0, label(x), { fontFamily: FONT, fontSize: `${fs(this, 12)}px` });
            const w1 = t1.width;

            t1.destroy();
            if (compact) return TX + w1 + 8;

            const t2 = this.add.text(0, 0, effect(x), { fontFamily: FONT, fontSize: `${fs(this, 10)}px` });
            const w2 = t2.width;

            t2.destroy();

            return TX + Math.max(w1, w2) + 8;
        };

        const total = (ws) => ws.reduce((a, b) => a + b + GAP, 0) - GAP;
        let compact = list.map(() => false);
        let widths = list.map((x) => measure(x, false));

        if (total(widths) > maxW)
        {
            compact = list.map((x) => !x.on);
            widths = list.map((x, i) => measure(x, compact[i]));
        }

        // 켜진 칩만으로도 넘치면 모두 효과 줄을 뺀다 (흐린 칩이 넘치는 건 "+N"으로 묶음)
        if (total(widths.filter((w, i) => list[i].on)) + 46 > maxW)
        {
            compact = list.map(() => true);
            widths = list.map((x) => measure(x, true));
        }

        // 몇 개까지 들어가는지 (못 들어가면 마지막에 "+N" 칩 자리를 남긴다)
        const MORE_W = Math.max(40, F1 * 2 + 12);
        let k = 0;
        let used = 0;

        while (k < list.length && used + widths[k] <= maxW) used += widths[k++] + GAP;
        if (k < list.length) while (k > 0 && used + MORE_W > maxW) used -= widths[--k] + GAP;

        let x0 = 0;

        list.slice(0, k).forEach((x, i) =>
        {
            const w = widths[i];
            const c = this.add.container(x0, 0);
            const g = this.add.graphics();

            g.fillStyle(x.on ? 0x9be36b : C.edge).fillRect(0, 0, w, CH);
            g.fillStyle(x.on ? 0x2f3d22 : 0x2a2019).fillRect(2, 2, w - 4, CH - 4);
            c.add(g);

            const im = this.add.image(4 + IC / 2, CH / 2, x.icon);
            const ly = compact[i] ? Math.round((CH - F1) / 2) - 1 : Math.round((CH - F1 - F2 - 2) / 2) - 1;

            im.setScale(Math.min((IC - 10) / im.width, (IC - 10) / im.height));
            c.add(im);
            c.add(this.add.text(TX, ly, label(x), { fontFamily: FONT, fontSize: `${F1}px`, color: x.on ? '#ffffff' : C.mut }));
            if (!compact[i]) c.add(this.add.text(TX, ly + F1 + 2, effect(x), { fontFamily: FONT, fontSize: `${F2}px`, color: x.on ? '#9be36b' : C.mut }));
            c.setAlpha(x.on ? 1 : 0.45);

            const z = this.add.zone(0, 0, w, CH).setOrigin(0).setInteractive();

            z.on('pointerdown', () => this.showSynergyTip(`${label(x)}\n${x.on ? x.text + (x.next ? '\n하나 더 모으면: ' + x.next : '') : '하나만 더 모으면: ' + x.next}`));
            c.add(z);
            row.add(c);
            x0 += w + GAP;
        });

        if (k < list.length)
        {
            const rest = list.slice(k);
            const g = this.add.graphics();

            g.fillStyle(C.edge).fillRect(x0, 0, MORE_W, CH);
            g.fillStyle(0x3b2c20).fillRect(x0 + 2, 2, MORE_W - 4, CH - 4);
            row.add(g);
            row.add(this.add.text(x0 + MORE_W / 2, CH / 2, '+' + rest.length, { fontFamily: FONT, fontSize: `${fs(this, 13)}px`, color: C.ink }).setOrigin(0.5));

            const z = this.add.zone(x0, 0, MORE_W, CH).setOrigin(0).setInteractive();

            z.on('pointerdown', () => this.showSynergyTip(rest.map((r) => `${label(r)}: ${effect(r)}`).join('\n')));
            row.add(z);
        }
    }

    // 시너지 칩을 눌렀을 때: 전장 아래쪽에 설명 말풍선 잠깐
    showSynergyTip (str)
    {
        if (this.synTip) this.synTip.destroy();

        const L = this.L;
        const t = this.add.text(0, 0, str, { fontFamily: FONT, fontSize: `${fs(this, 13)}px`, color: C.ink, lineSpacing: 4, wordWrap: { width: Math.min(520, L.SW - 40), useAdvancedWrap: true } });
        const w = t.width + 24;
        const h = t.height + 18;
        const c = this.add.container(L.SX + 6, L.SY + L.SH - h - 6);
        const g = this.add.graphics();

        g.fillStyle(C.edge, 0.92).fillRect(0, 0, w, h);
        g.lineStyle(2, 0x9be36b).strokeRect(1, 1, w - 2, h - 2);
        t.setPosition(12, 9);
        c.add([ g, t ]);
        this.over.add(c);
        this.synTip = c;
        this.tweens.add({ targets: c, alpha: 0, delay: 2600, duration: 400, onComplete: () => { c.destroy(); if (this.synTip === c) this.synTip = null; } });
    }

    // 스킬 4칸: 쿨타임 가림막, 쓸 수 있으면 테두리
    renderSkills ()
    {
        const S = this.S;
        const sig = S.sk.map((s) => s.k + s.lv + (s.used ? 'u' : '')).join();
        const rebuild = sig !== this.skSig;

        this.skSig = sig;

        this.skSlots.forEach((slot, i) =>
        {
            const s = S.sk[i];
            const n = slot.size;

            if (!s)
            {
                if (rebuild)
                {
                    slot.bg.clear();
                    slot.bg.fillStyle(C.edge).fillRect(0, 0, n, n);
                    slot.bg.fillStyle(0x221a14).fillRect(3, 3, n - 6, n - 6);
                    slot.icon.setVisible(false);
                    slot.lv.setText('');
                    slot.nm.setText('빈 칸').setColor('#6b5a48').setY(n / 2 + 6);
                    slot.mask.clear();
                    slot.ready = null;
                }

                return;
            }

            const K = SK[s.k];
            const p = s.used ? 1 : K.cd ? Math.max(0, s.cdT / K.cd) : 0;
            const ready = !K.passive && p === 0 && !S.over;

            if (rebuild)
            {
                slot.icon.setTexture('skill-' + s.k).setVisible(true);
                slot.lv.setText(K.ult ? '궁' : 'Lv' + s.lv);
                slot.nm.setText(s.used ? '사용함' : K.short).setColor(C.ink).setY(n - 1);
                slot.ready = null;
            }

            if (slot.ready !== ready)
            {
                slot.ready = ready;
                slot.bg.clear();
                slot.bg.fillStyle(C.edge).fillRect(0, 0, n, n);
                slot.bg.fillStyle(ready ? 0x5a3d6e : 0x3a3046).fillRect(3, 3, n - 6, n - 6);
                if (ready) slot.bg.lineStyle(2, 0xffc04a).strokeRect(4, 4, n - 8, n - 8);
            }

            slot.mask.clear();
            if (p > 0) slot.mask.fillStyle(0x000000, 0.7).fillRect(3, 3 + (n - 6) * (1 - p), n - 6, (n - 6) * p);
        });
    }

    // 딜러 정보 글: 계열·출신지 / 공격력·공격 속도·사거리 / 특수 능력 / 이 딜러가 들어가는 시너지
    dealerDesc (d)
    {
        const D = DL[d.t];
        const st = this.battle.dealerStats(d);
        const lines = [ `${DEALERS.families[D.family]} · ${DEALERS.origins[D.origin]} · ${D.tip}` ];

        if (!D.wall)
        {
            const range = D.range >= 999 ? '전체' : D.range;

            lines.push(`공격력 ${st.dmg.toFixed(st.dmg < 10 ? 1 : 0)} · ${st.rate.toFixed(2)}초마다 (초당 ${(1 / st.rate).toFixed(1)}번) · 사거리 ${range}`);
        }

        if (st.special.length) lines.push('특수: ' + st.special.join(' · '));

        const syn = this.battle.synergyList().filter((x) => x.id === D.family || x.id === D.origin);

        lines.push('시너지: ' + (syn.length
            ? syn.map((x) => `${x.label} ${x.count}/${x.on && !x.near ? x.count : x.need}${x.on ? ' 켜짐(' + x.text + ')' : ' 꺼짐'}`).join(' · ')
            : '없음'));

        return lines.join('\n');
    }

    // 정보 패널 (v4 renderInfo): 바뀐 게 있을 때만 다시 만든다
    renderInfo ()
    {
        const S = this.S;
        const B = this.battle;
        let sig = '';
        let icon = null;
        let name = '';
        let desc = '';
        let btns = [];
        let grade = null;

        if (S.pending)
        {
            const D = DL[S.pending.t];

            sig = 'p' + S.pending.t + S.pending.star;
            icon = 'rep-' + S.pending.t;
            name = `${speciesName(S.pending.t)} ${'★'.repeat(S.pending.star)}`;
            grade = DEALERS.grades[D.grade];
            desc = this.dealerDesc(S.pending) + '\n' +
                (B.full() ? '칸이 꽉 찼어요 · 기존 딜러를 눌러 교체하거나, 먹이로 바꾸세요' : `전장 왼쪽 빛나는 칸을 눌러 배치${D.melee ? ' (근접은 오른쪽 칸 추천)' : ''}`);
            sig += B.full() ? 'f' : '';
            btns = [ [ `먹이로 · +${D.food * DEALERS.foodMult[S.pending.star - 1]}`, () => { B.feedPending(); this.autoNext(); } ] ];
        }
        else if (S.sel === 'hero')
        {
            icon = heroIconKey(SV.morph, stageIndex(SV.lv), S.frog ? 1 : 0);
            name = `${S.frog ? '프로그버트' : '크레'} Lv.${SV.lv} · ${stageName(SV.lv)}`;
            desc = `모프 ${morphName(SV.morph)} · 공격력 ${(BATTLE.hero.damage * B.heroMult()).toFixed(1)}${(SV.bonus || 0) + B.col.atk ? ` (영구 보너스 +${(((SV.bonus || 0) + B.col.atk) * 100).toFixed(1)}%)` : ''}${S.awakeT > 0 ? ' · 각성 중' : ''} · 둥지 앞 고정`;
            sig = 'h' + icon + name + desc;
            btns = [ [ '도감', () => openDex(this, { canSwap: false }) ], [ '닫기', () => { S.sel = null; } ] ];
        }
        else if (S.sel)
        {
            const d = S.sel;
            const D = DL[d.t];

            if (!S.dl.includes(d)) S.sel = null; // 합체로 사라진 딜러
            else
            {
                icon = 'rep-' + d.t;
                name = `${speciesName(d.t)} ${'★'.repeat(d.star)}`;
                grade = DEALERS.grades[D.grade];
                desc = this.dealerDesc(d);
                sig = 'd' + S.dl.indexOf(d) + d.t + d.star + desc;
                btns = [ [ `먹이로 · +${B.foodOf(d)}`, () => B.feedSelected() ], [ '닫기', () => { S.sel = null; } ] ];
            }
        }

        if (sig === this.infoSig) return;
        this.infoSig = sig;

        if (this.info) { this.info.destroy(); this.info = null; }
        if (!sig) { this.placeBanner(); return; }

        // 전장 안 오른쪽 위. 좁은 화면에서도 전장 밖으로 넘치지 않게 폭·높이를 전장에 맞춘다
        // 폰에서는 글씨가 커서 판을 넓게 (전장의 60%까지). 큰 화면은 예전처럼 400
        const w = Math.min(SMALL ? Math.max(400, Math.round(this.L.SW * 0.62)) : 400, this.L.SW - 12);
        const c = this.add.container(this.L.SX + this.L.SW - w - 6, this.L.SY + 6);
        const g = this.add.graphics();
        const im = this.add.image(46, 46, icon);

        im.setScale(Math.min(66 / im.width, 60 / im.height));

        const nt = this.add.text(92, 16, name, { fontFamily: FONT, fontSize: `${fs(this, 15)}px`, color: C.amb });
        const parts = [ g, im, nt ];

        // 등급 딱지
        if (grade)
        {
            const gt = this.add.text(92 + nt.width + 10, 17, grade.name, { fontFamily: FONT, fontSize: `${fs(this, 11)}px`, color: '#1a120c', backgroundColor: grade.color, padding: { x: 5, y: 1 } });

            parts.push(gt);
        }

        const ty = Math.max(40, 16 + nt.height + 6); // 설명 글 시작 (이름 줄 아래)
        const dt = this.add.text(92, ty, desc, {
            fontFamily: FONT, fontSize: `${fs(this, 12)}px`, color: C.ink, lineSpacing: 3, wordWrap: { width: w - 110, useAdvancedWrap: true }
        });
        const maxH = this.L.SH - 12;
        const bh = SMALL ? TAP : 36; // 아래 버튼 높이 (폰은 손가락 크기)
        let by = Math.max(84, ty + dt.height + 8);

        // 글이 너무 길면(좁은 화면) 줄 간격을 줄인다 (글씨는 읽을 수 있는 크기 그대로)
        if (by + bh + 12 > maxH)
        {
            dt.setLineSpacing(0);
            by = Math.max(84, ty + dt.height + 8);
        }

        const h = Math.min(maxH, by + bh + 12);

        by = h - bh - 12;
        parts.push(dt);
        c.add(parts);
        this.panel(g, 0, 0, w, h);
        this.over.add(c);

        let bx = w - 14;

        for (let i = btns.length - 1; i >= 0; i--)
        {
            const [ label, fn ] = btns[i];
            const bw = Math.max(label.length * 12 + 24, this.textW(label, 12) + 24);

            bx -= bw;
            this.button(bx, by, bw, bh, label, () => { fn(); this.infoSig = null; }, { size: 12, parent: c });
            bx -= 6;
        }

        this.info = c;
        this.infoBox = { x: c.x, y: c.y, w, h };
        this.placeBanner(); // 알림 글자가 정보 패널과 겹치지 않게 자리 다시 잡기
    }

    // ---------- 전장 터치 (v4 boardTap) ----------
    fieldTap (pointer)
    {
        const S = this.S;
        const lx = (pointer.x - this.L.SX) / this.L.Z;
        const ly = (pointer.y - this.L.SY) / this.L.Z;

        if (lx < 0 || ly < 0 || lx > FW || ly > FH || S.over || this.modal) return;

        const B = this.battle;
        const c = COLX.findIndex((x) => Math.abs(lx - x) <= 10);
        const r = LANE.findIndex((y) => ly >= y - 14 && ly <= y + 3);

        // 헛클릭 표시: 누른 자리에 빨간 네모. shake = 배치해야 하는데 잘못 눌렀으면 칸들도 흔들림
        const missAt = (shake) => { this.missFx = { x: lx, y: ly, t: this.lastT || 0, shake }; };

        // 하늘의 용: 합칠 3성 고르기 중이면 고르기, 용을 누르면 세기 안내 (dragonUi.js)
        if (dragonFieldTap(this, c, r)) return;
        if (!S.pending && dragonInfoTap(this, lx, ly)) return;

        if (c >= 0 && r >= 0)
        {
            if (S.pending)
            {
                const o = B.occ(c, r);
                const P = S.pending;
                const same = o && o.t === P.t; // 대기 중인 딜러와 같은 종류를 눌렀는지

                if (!o) { B.place(c, r); this.autoNext(); }
                // 합체 우선(기획서 3장): 같은 딜러·같은 ★이 합체 수만큼 모이면 칸이 남아 있어도 눌러서 바로 합체
                else if (same && o.star === P.star && B.mergePending()) this.autoNext();
                else
                {
                    // 같은 종류인데 합체가 안 되면 이유를 알려 준다 (★이 다르거나, 아직 마릿수가 모자람)
                    const why = !same ? null
                        : P.star >= DEALERS.maxStar ? `${josa(`★${P.star}`, '은')} 더 합체할 수 없어요`
                            : o.star !== P.star ? `합체는 같은 ★끼리만 돼요 (★${P.star} ${DEALERS.mergeCount}마리)`
                                : `합체하려면 ★${P.star} ${DEALERS.mergeCount}마리가 필요해요 (지금 ${B.sameOnBoard().length + 1}마리)`;

                    if (B.full()) this.openSwapDealer(c, r, why);
                    else { this.showBanner(why || '이미 자리가 찼어요'); sfx.no(); missAt(true); }
                }

                return;
            }

            S.sel = B.occ(c, r) || null;
            if (!S.sel) missAt(false);

            return;
        }

        if (S.pending)
        {
            this.showBanner(B.full() ? '기존 딜러를 눌러 교체하거나, 먹이로 바꾸세요' : '빛나는 칸을 눌러 배치해요');
            sfx.no();
            missAt(true);

            return;
        }

        S.sel = Math.abs(lx - HXC) < 20 && ly > LANE[1] - 26 && ly < LANE[1] + 3 ? 'hero' : null;
        if (!S.sel) missAt(false);
    }

    // ---------- 팝업 창 ----------
    // 화면 가운데 판을 띄운다. 뒤를 막는 검은 막이 터치를 받아서 아래는 눌리지 않는다.
    openModal (w, h)
    {
        const c = this.add.container(0, 0);
        // 뒤 막은 화면보다 넉넉히 깐다: 도중에 화면 가로가 바뀌어 팝업이 옮겨져도 빈틈이 안 생기게
        const back = this.add.rectangle(-2000, -2000, this.L.W + 4000, sceneH(this) + 4000, 0x000000, 0.8).setOrigin(0).setInteractive();
        const g = this.add.graphics();
        const x = Math.round((this.L.W - w) / 2);
        const y = Math.max(0, Math.round((sceneH(this) - h) / 2));

        this.panel(g, x, y, w, h);
        c.add([ back, g ]);
        this.modalLayer.add(c);
        this.modal = c;

        return { c, x, y, w, h };
    }

    // 다 그린 팝업을 실제 내용 높이(h)에 맞춘다: 판을 다시 그리고 화면 가운데로 옮긴다 (안의 것도 같이)
    // 글씨 크기가 화면마다 달라서, 글을 차례로 쌓은 뒤 높이를 정할 때 쓴다
    fitModal (m, h)
    {
        const g = m.c.list[1];
        const ny = Math.max(0, Math.round((this.L.H - h) / 2));
        const dy = ny - m.y;

        g.clear();
        this.panel(g, m.x, ny, m.w, h);
        for (const o of m.c.list.slice(2)) o.y += dy;
        m.y = ny;
        m.h = h;

        return m;
    }

    closeModal ()
    {
        if (this.modal) this.modal.destroy();
        this.modal = null;
        this.autoNext();

        // 미뤄 둔 대각성 무료 카드 (그새 다른 창이 또 열리면 다음 닫힐 때로)
        const S = this.S;

        if (S.freeCardWait > 0)
        {
            this.time.delayedCall(300, () =>
            {
                if (this.S !== S || S.over || this.modal || !(S.freeCardWait > 0)) return;
                S.freeCardWait--;
                this.openCards(true);
            });
        }
    }

    // 자동 스킬이 켜져 있으면 쌓인 스킬 카드도 한 장씩 차례로 쓴다 (#45, skills.json autoCardGap 간격).
    // 창이 떠 있거나 멈춤·알 보너스·고르는 중에는 기다린다. 슬롯 자동 돌리기는 멈추지 않는다(창을 띄우지 않으니까)
    autoCardTick (dt)
    {
        const S = this.S;

        if (!SV.autoSkill || S.over || S.paused || S.egg || S.choosing || this.modal || this.eggUi) return;
        if (!(S.sf >= SKILLS.cardCost || S.freeCards > 0)) { this.autoCardT = Math.min(this.autoCardT || 0, SKILLS.autoCardGap / 2); return; }

        this.autoCardT = (this.autoCardT || 0) - dt;
        if (this.autoCardT > 0) return;
        this.autoCardT = SKILLS.autoCardGap;
        if (!this.battle.hasCards()) return;

        const pick = this.battle.autoCardPick(this.battle.cardChoices());

        // 교체를 직접 골라야 하는 카드만 나왔으면 이번엔 쓰지 않고(값도 안 냄) 조금 뒤에 다시 뽑아 본다
        if (!pick) { this.autoCardT = SKILLS.autoCardGap * 3; return; }

        if (S.freeCards > 0) S.freeCards--;
        else S.sf -= SKILLS.cardCost;
        if (pick.kind === 'gold' || pick.kind === 'rainbow') sfx.lvl();
        this.showBanner(`자동 스킬 카드 · ${this.battle.giveSkill(pick.k, pick.n)}`);
    }

    // 스킬 카드 3장 중 하나 고르기 (v4 openCards). free = 대각성 보상(슈퍼푸드 안 씀)
    openCards (free)
    {
        const S = this.S;

        S.cardSoon = false;
        initSound(this);
        if (S.over) return;

        // 대각성 무료 카드가 다른 창과 겹치면 버리지 않고 미뤄 뒀다가 창이 닫히면 띄운다
        if (this.modal)
        {
            if (free) { S.freeCardWait = (S.freeCardWait || 0) + 1; S.cardSoon = true; }

            return;
        }

        // 모든 스킬이 최고 레벨이라 뽑을 카드가 없으면: 값을 받지 않는다 (대각성 무료 카드는 먹이로 바꿔 줌)
        if (!this.battle.hasCards())
        {
            sfx.no();
            if (free)
            {
                S.food += SKILLS.foodDiscardNew;
                this.showBanner(`모든 스킬이 최고 레벨이에요 · 먹이 +${SKILLS.foodDiscardNew}`);
            }
            else this.showBanner('모든 스킬이 최고 레벨이에요');

            return;
        }

        const buffFree = !free && S.freeCards > 0; // 먹이 버프: 첫 스킬 카드 무료

        if (!free && !buffFree && S.sf < SKILLS.cardCost)
        {
            this.showBanner('슈퍼푸드가 없어요');
            sfx.no();

            return;
        }

        const ch = this.battle.cardChoices();
        const was = S.paused;
        // 폰처럼 글씨가 크게 커지는 화면에서는 카드를 정수 배(2배)로 키운다 (카드 테두리 도트 그림도 같은 배율)
        const kc = Math.max(1, Math.min(2, Math.round(fs(this, 15) / 15)));
        const cw = 170 * kc;
        const chH = 220 * kc;
        const xs = tapSize(this, 50); // 닫기(X) 크기 (손가락으로 누르기 쉽게)
        const head = kc > 1 ? 40 + fs(this, 23) + fs(this, 12) : 90; // 카드 위 제목·설명 자리
        // 카드가 1~2장뿐이어도 제목이 들어가게 창 폭은 최소 460, 카드는 가운데 정렬
        const w = Math.max(460 * kc, ch.length * (cw + 10) + 50);
        const cx0 = Math.round((w - (ch.length * (cw + 10) - 10)) / 2);
        const m = this.openModal(w, head + chH + 30);

        // 자동 돌리기는 끄지 않고 이 창이 닫힐 때까지 기다림. 수동 스킬이면 "스킬 카드 선택 대기 중" (자동 스킬은 카드를 알아서 쓰니 안 띄움)
        if (!SV.autoSkill) m.c.autoHold = 'card';
        // 카드 종류별 모양 (금 = 스킬 +2레벨, 무지개 = 원하는 스킬 +3레벨, 슬롯 강화)
        const LOOK = {
            normal: { bg: 0x3a3046 },
            gold: { bg: 0x6a4a10, tag: '금 카드', color: '#ffd36b' },
            rainbow: { bg: 0x2a3a6a, tag: '무지개 카드', color: '#9ef0ff' }
        };

        S.paused = true;
        this.text(m.c, m.x + 24, m.y + 22, free ? '크레 대각성! 스킬 하나 고르기' : '스킬 카드 · 하나 고르기', 23, C.amb, { big: true });

        // 닫기(X): 고르지 않고 닫음 (값은 카드를 고를 때 내므로 슈퍼푸드·무료 카드는 그대로). 손가락으로 누르기 쉽게 50×50.
        // 대각성 무료 카드는 닫으면 사라지는 선물이라 닫기 버튼을 두지 않는다
        if (!free) this.button(m.x + w - xs - 12, m.y + 8, xs, xs, 'X', () => { this.closeModal(); S.paused = was; }, { parent: m.c, size: 22 });
        this.text(m.c, m.x + 24, m.y + (kc > 1 ? 30 + fs(this, 23) : 58), `${free ? '무료로 하나 골라요.' : buffFree ? '먹이 버프로 무료예요!' : `슈퍼푸드 ${SKILLS.cardCost}개를 써요.`} 같은 스킬을 고르면 레벨이 올라요.`, 12, C.mut, { shadow: 0 });

        const pay = () =>
        {
            if (buffFree) S.freeCards--;
            else if (!free) S.sf -= SKILLS.cardCost;
            // 무료 카드는 슈퍼푸드가 줄지 않으니, 왜 그대로인지 숫자 옆에 알려 줌
            if (free || buffFree) this.popSf('무료', '#9be36b');
        };

        ch.forEach((card, i) =>
        {
            const look = LOOK[card.kind];
            const bx = m.x + cx0 + i * (cw + 10);
            const b = this.button(bx, m.y + head, cw, chH, '', () =>
            {
                pay();
                this.closeModal();

                // 무지개: 값은 냈고, 이어서 올릴 스킬을 고른다
                if (card.kind === 'rainbow') { this.openRainbow(card.n, was); return; }

                S.paused = was;
                if (card.kind === 'gold') sfx.lvl();
                this.showBanner(this.battle.giveSkill(card.k, card.n));
            }, { parent: m.c, bg: look.bg });

            // 카드 등급 테두리(일반·금·무지개, 2배 도트 그림)
            b.c.addAt(this.add.image(0, 0, 'card-' + card.kind).setOrigin(0).setScale(2 * kc), 1);

            if (card.kind === 'rainbow')
            {
                b.c.add([
                    this.add.image(cw / 2, 52 * kc, 'rainbow-star').setScale(3 * kc),
                    this.add.text(cw / 2, 90 * kc, look.tag, { fontFamily: FONT, fontSize: `${fs(this, 15)}px`, color: look.color }).setOrigin(0.5, 0),
                    this.add.text(cw / 2, 124 * kc, `원하는 스킬을 골라\n+${card.n}레벨`, { fontFamily: FONT, fontSize: `${fs(this, 13)}px`, color: C.ink, align: 'center', lineSpacing: 3 }).setOrigin(0.5, 0)
                ]);

                return;
            }

            const K = SK[card.k];
            const ex = S.sk.find((s) => s.k === card.k);
            const lvTxt = K.ult ? (ex ? '이미 있음' : '궁극기') : ex ? `Lv.${ex.lv} → ${Math.min(SKILLS.maxLevel, ex.lv + card.n)}` : (card.n > 1 ? `새 스킬 Lv.${card.n}` : '새 스킬');

            b.c.add([
                this.add.image(cw / 2, 40 * kc, 'skill-' + card.k).setScale(3 * kc),
                this.add.text(cw / 2, 76 * kc, K.name, { fontFamily: FONT, fontSize: `${fs(this, 15)}px`, color: C.amb, align: 'center', wordWrap: { width: cw - 16, useAdvancedWrap: true } }).setOrigin(0.5, 0),
                this.add.text(cw / 2, 100 * kc, lvTxt, { fontFamily: FONT, fontSize: `${fs(this, 13)}px`, color: C.ink }).setOrigin(0.5, 0),
                this.add.text(cw / 2, 124 * kc, K.tip, { fontFamily: FONT, fontSize: `${fs(this, 12)}px`, color: C.mut, align: 'center', lineSpacing: 3, wordWrap: { width: cw - 16 * kc, useAdvancedWrap: true } }).setOrigin(0.5, 0)
            ]);
            if (look.tag) b.c.add(this.add.text(cw / 2, 194 * kc, `${look.tag} · +${card.n}레벨`, { fontFamily: FONT, fontSize: `${fs(this, 13)}px`, color: look.color }).setOrigin(0.5, 0));
        });
    }

    // 무지개 카드: 올릴 스킬 고르기 (궁극기는 레벨이 없어 빼고, 이미 최고 레벨인 스킬도 뺌). 값은 이미 냈다
    openRainbow (n, was)
    {
        const S = this.S;
        const pool = this.battle.cardPool();
        const list = Object.keys(pool).filter((k) =>
        {
            const ex = S.sk.find((s) => s.k === k);

            return !SK[k].ult && !(ex && ex.lv >= SKILLS.maxLevel);
        });

        if (!list.length)
        {
            S.paused = was;
            S.food += SKILLS.foodDiscardNew;
            this.showBanner(`올릴 스킬이 없어요 · 먹이 +${SKILLS.foodDiscardNew}`);

            return;
        }

        const labels = list.map((k) =>
        {
            const ex = S.sk.find((s) => s.k === k);

            return `${SK[k].name}  ${ex ? `Lv.${ex.lv} → ${Math.min(SKILLS.maxLevel, ex.lv + n)}` : `새 스킬 Lv.${Math.min(SKILLS.maxLevel, n)}`}`;
        });
        const bw = Math.max(300, ...labels.map((l) => this.textW(l, 15) + 24));
        const bh = tapSize(this, 64);
        const cols = list.length > 3 ? 2 : 1;
        const w = cols * (bw + 12) + 36;
        const m = this.openModal(w, 400);
        let y0 = m.y + 22;

        S.paused = true;
        y0 += this.text(m.c, m.x + 24, y0, `무지개 카드 · 스킬 +${n}레벨`, 23, '#9ef0ff', { big: true }).height + 8;
        y0 += this.text(m.c, m.x + 24, y0, '올리고 싶은 스킬을 하나 골라요. 없는 스킬이면 새로 얻어요.', 12, C.mut, { shadow: 0, wrap: w - 48 }).height + 14;

        list.forEach((k, i) =>
        {
            const label = labels[i];
            const x = m.x + 24 + (i % cols) * (bw + 12);
            const y = y0 + Math.floor(i / cols) * (bh + 10);

            this.button(x, y, bw, bh, label, () =>
            {
                S.paused = was;
                this.closeModal();
                sfx.lvl();
                this.showBanner(this.battle.giveSkill(k, n));
            }, { parent: m.c, size: 15, bg: 0x2a3a6a });
        });
        this.fitModal(m, y0 + Math.ceil(list.length / cols) * (bh + 10) + 14 - m.y);
    }

    // 딜러 칸이 꽉 찼을 때 교체 배치 확인: (c, r) 칸의 딜러를 먹이로 바꾸고 그 자리에 새 딜러
    // note = 창 아래에 덧붙일 한 줄 (예: 같은 딜러인데 합체가 안 되는 이유)
    openSwapDealer (c, r, note = null)
    {
        const S = this.S;
        const B = this.battle;
        const old = B.occ(c, r);

        if (!old || !S.pending || this.modal) return;

        const was = S.paused;
        const MW = SMALL ? 760 : 520;
        const m = this.openModal(MW, 230);
        const oldName = `${speciesName(old.t)} ${'★'.repeat(old.star)}`;
        const newName = `${speciesName(S.pending.t)} ${'★'.repeat(S.pending.star)}`;
        const done = () => { S.paused = was; this.closeModal(); };
        const bh = tapSize(this, 52);
        let y = m.y + 22;

        S.paused = true;
        y += this.text(m.c, m.x + 24, y, '딜러 교체', 23, C.amb, { big: true }).height + 12;
        y += this.text(m.c, m.x + 24, y, `${josa(oldName, '을')} 먹이(+${B.foodOf(old)})로 바꾸고 교체할까요?\n그 자리에 ${josa(newName, '이')} 들어가요.`, 14, C.ink, { shadow: 0, wrap: MW - 50 }).height + 10;
        if (note) y += this.text(m.c, m.x + 24, y, note, 14, C.amb, { shadow: 0, wrap: MW - 50 }).height + 10;
        y += 6;
        this.button(m.x + 24, y, 220, bh, '교체', () =>
        {
            const food = B.replaceAt(c, r);

            done();
            this.showBanner(`교체! 먹이 +${food}`);
        }, { parent: m.c, size: 16, color: '#2a1700', bg: 0xffc04a });
        this.button(m.x + 256, y, 140, bh, '취소', done, { parent: m.c, size: 16 });
        this.fitModal(m, y + bh + 24 - m.y);
    }

    // 스킬 칸이 가득 찼을 때 바꿀 칸 고르기 (v4 openReplace)
    openReplace (k, lv)
    {
        const S = this.S;
        const was = S.paused;
        const K = SK[k];
        const n = S.sk.length + 1;
        const MW = SMALL ? 760 : 520;
        const bh = tapSize(this, 40);
        const m = this.openModal(MW, 130 + n * 46);
        let y = m.y + 22;

        if (!SV.autoSkill) m.c.autoHold = 'card'; // 스킬 카드 고르기의 이어짐: 자동 돌리기는 기다렸다가 이어 돎
        S.paused = true;
        y += this.text(m.c, m.x + 24, y, '스킬 칸이 가득 찼어요', 23, C.amb, { big: true }).height + 8;
        y += this.text(m.c, m.x + 24, y, `새 스킬 ${josa(K.name, '을')} 어느 칸과 바꿀까요? 버린 스킬은 먹이가 돼요.`, 13, C.ink, { shadow: 0, wrap: MW - 50 }).height + 12;

        const pick = (i) =>
        {
            this.battle.replaceSkill(i, k, lv);
            S.paused = was;
            this.closeModal();
        };

        // 폰에서는 버튼이 손가락 크기라 높아서, 칸이 많으면 두 줄(2열)로 놓는다
        const cols = SMALL && n > 3 ? 2 : 1;
        const bw = Math.round((MW - 48 - (cols - 1) * 8) / cols);
        const at = (i) => [ m.x + 24 + (i % cols) * (bw + 8), y + Math.floor(i / cols) * (bh + 6) ];

        S.sk.forEach((s, i) =>
        {
            this.button(...at(i), bw, bh, `${SK[s.k].name} Lv.${s.lv}${s.used ? ' (사용함)' : ''} 버리기`, () => pick(i), { parent: m.c, size: 14 });
        });
        this.button(...at(S.sk.length), bw, bh, `새 스킬 버리기 · 먹이 +${SKILLS.foodDiscardNew}`, () => pick(-1), {
            parent: m.c, size: 14, color: '#2a1700', bg: 0xffc04a
        });
        this.fitModal(m, y + Math.ceil(n / cols) * (bh + 6) + 18 - m.y);
    }

    // ---------- 무한 모드 (기획서 10.9) ----------
    // 마지막 웨이브를 깼을 때: "정산하기 / 계속 버티기"
    openEndlessChoice ()
    {
        this.stopAutoSpin('계속 버틸지 골라요');
        if (this.modal) { this.modal.destroy(); this.modal = null; }
        sfx.lvl();

        const S = this.S;
        const MW = SMALL ? 1000 : 600;
        const m = this.openModal(MW, 380);
        const x0 = m.x + 32;
        const best = endlessBest(S.stage);
        let y = m.y + 26;

        y += this.text(m.c, x0, y, `${WAVES.totalWaves}웨이브 클리어!`, 28, C.amb, { big: true }).height + 16;
        y += this.text(m.c, x0, y, '둥지를 지켰어요. 여기서 정산할까요, 아니면 무한 모드로 계속 버틸까요?', 15, C.ink, { shadow: 0, wrap: MW - 64 }).height + 12;
        y += this.text(m.c, x0, y, `· 계속 버티면 승리 보상은 지금 확정돼요 (둥지가 무너져도 받아요).\n· 곤충 체력이 웨이브마다 ×${ENDLESS.hpGrowth}씩 더 늘어요.\n· 쉬는 시간에 [그만하기]로 언제든 정산할 수 있어요.\n· ${ENDLESS.sfEvery}웨이브 더 버틸 때마다 둥지 슈퍼푸드 +${ENDLESS.sfAmount}`, 14, C.cream, { shadow: 0, wrap: MW - 64 }).height + 12;
        y += this.text(m.c, x0, y, best ? `무한 최고 ${waveRecord(best)}` : '무한 최고 기록 없음 · 첫 도전!', 15, '#9be36b', { shadow: 0 }).height + 18;

        const bw = (MW - 64 - 16) / 2;
        const bh = tapSize(this, 68);
        this.fitModal(m, y + bh + 32 - m.y);
        this.button(x0, m.y + m.h - 32 - bh, bw, bh, '정산하기', () => { this.closeModal(); this.battle.endRun(true); }, { parent: m.c, size: 20 });
        this.button(x0 + bw + 16, m.y + m.h - 32 - bh, bw, bh, '계속 버티기', () => { this.closeModal(); this.battle.goEndless(); }, {
            parent: m.c, size: 22, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ]
        });
    }

    // 무한 모드 쉬는 시간의 [그만하기 · 정산]: 한 번 더 눌러 확인
    quitEndless ()
    {
        const S = this.S;

        if (!S.endless || S.active || S.over || this.modal) return;

        if (!this.quitArm)
        {
            this.quitArm = true;
            this.quitBtn.setLabel('정말 정산할까요?');
            this.quitArmT = this.time.delayedCall(3000, () => { this.quitArmT = null; this.quitArm = false; this.quitBtn.setLabel('그만하기 · 정산'); });

            return;
        }

        this.disarm();
        this.battle.endRun(true);
    }

    // 판 끝 정산 화면 (v4 endRun): 게임오버 / 승리 / 판 종료
    // 모프 슬롯·도감에서 돌아올 때도 다시 부른다(again = true면 소리 없이)
    showEnd (r, again)
    {
        // 승리·패배 소리 (다시 보여 줄 때는 안 냄). 패배는 둥지가 무너질 때(부활 묻기) 이미 났으면 다시 안 냄
        if (!again)
        {
            if (r.win) sfx.victory();
            else if (r.lost && !this.lostSfx) sfx.defeat();
        }

        this.stopAutoSpin(null);
        if (this.modal) { this.modal.destroy(); this.modal = null; }
        this.lastEnd = r;

        const open = slotOpen();
        const colN = r.col && r.col.length ? r.col.length + 2 : 0; // 제목 + 받은 도장들 + 합계
        const en = r.endless; // 무한 모드 결과 { wave, best, prev, isNew, sf } (아니면 null)
        // 작은 화면(폰)은 글씨가 커서 한 줄로 쌓으면 화면을 넘는다 → 두 칸으로 나눈다
        // (왼쪽: 기록·경험치 표·레벨, 오른쪽: 수집 보너스·둥지 지갑·안내·버튼). 줄 높이는 실제 글자 높이만큼
        const two = SMALL;
        const colW = two ? Math.min(660, Math.floor((this.L.W - 120) / 2)) : 504;
        const MW = two ? colW * 2 + 28 * 3 : 560;
        const m = this.openModal(MW, 600);
        const x0 = m.x + 28;
        let cx = x0; // 지금 쓰는 칸의 왼쪽
        const x1 = () => cx + Math.round(colW * 0.7);
        const x2 = () => cx + colW;
        let y = m.y + 22;
        let colTop = y;
        let colBottom = 0;
        const gap = two ? 4 : 0;
        // 한 줄 쓰고 실제 높이만큼 내림 (min = 예전 줄 간격, 큰 화면은 예전과 같은 자리)
        const line = (str, size, color, min, dx = 0, opts = {}) =>
        {
            const t = this.text(m.c, cx + dx, y, str, size, color, { shadow: 0, wrap: colW - dx, ...opts });

            y += Math.max(min, t.height + gap);

            return t;
        };

        const dl = this.S.daily; // 일일 보스 사냥 결과면 { name … }
        const title = dl ? `일일 보스 ${dl.name} · ${r.nest.waves}/${this.S.lastWave}웨이브` : en ? (r.lost ? '무한 모드 · 둥지가 무너졌어요' : '무한 모드 끝') : r.win ? '둥지를 지켰어요!' : r.lost ? '둥지가 무너졌어요' : '판 종료';

        line(title, 23, C.amb, 44, 0, { big: true, shadow: 2 });
        colTop = y;

        // 이번 기록과 최고 기록: 둘 다 "끝까지 버틴 마지막 웨이브" (waveRecord, 둥지·출격 화면과 같은 문구)
        const rec = r.record;
        const midNote = rec.mid ? ` (${rec.at}웨이브 도중 ${r.lost ? '무너짐' : '끝냄'})` : '';
        const isNew = en ? en.isNew : rec.isNew;

        line(`이번 기록  ${waveRecord(rec.cleared)}${midNote}`, 15, C.ink, 24);

        // 일일 보스 사냥은 스테이지 최고 기록에 들어가지 않으니 최고 기록 줄 대신 안내
        const bestY = y;
        const bestT = line(rec.daily ? '일일 보스 사냥은 최고 기록에 들어가지 않아요' : `${en ? '무한 최고' : '최고 기록'}  ${waveRecord(en ? en.best : rec.best)}`, 15, isNew ? '#9be36b' : C.cream, 30);

        // 새 기록이면 최고 기록 줄 바로 옆에 "새 기록!"이 반짝 (제목과 겹치지 않게)
        if (isNew)
        {
            const badge = this.text(m.c, bestT.x + bestT.width + 12, bestY + bestT.height / 2, '새 기록!', 17, '#ffe14a', { big: true, shadow: 2 }).setOrigin(0, 0.5);

            this.tweens.add({ targets: badge, scale: 1.12, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            if (!again && en) this.time.delayedCall(150, () => this.jackpot('최고 기록!'));
        }

        const row = (a, b, c, color) =>
        {
            const t = this.text(m.c, cx, y, a, 13, color || C.ink, { shadow: 0 });

            this.text(m.c, x1(), y, b, 13, color || C.ink, { shadow: 0 }).setOrigin(1, 0);
            this.text(m.c, x2(), y, c, 13, color || C.ink, { shadow: 0 }).setOrigin(1, 0);
            y += Math.max(24, t.height + gap);
        };

        row('항목', '기록', '경험치', C.mut);
        for (const [ a, b, c ] of r.rows) row(a, b, '+' + Math.round(c));
        row('합계', '', '+' + r.tot, C.amb);
        y += 8;

        line(`크레 Lv.${r.before} → Lv.${r.after} · ${stageName(r.after)}`, 15, C.ink, 26);

        if (r.grew) line(`${josa(stageName(r.after), '으로')} 성장했어요!`, 15, C.amb, 26);

        // 지금 모프·누적 보너스
        const bonus = SV.bonus ? ` · 예전 누적 보너스 +${(SV.bonus * 100).toFixed(1)}%` : '';

        line(`지금 크레: ${morphName(SV.morph)} Lv.${SV.lv} · ${stageName(SV.lv)}${bonus}`, 13, C.ink, 24);

        // 두 칸이면 여기서 오른쪽 칸으로
        if (two)
        {
            colBottom = y;
            cx = x0 + colW + 28;
            y = colTop;
        }

        // 모프 수집 보너스: 이번 판에 새로 받은 도장
        if (colN)
        {
            line('수집 보너스 획득!', 15, '#9be36b', 22);
            for (const g of r.col) line(gainLine(g), 13, '#9be36b', 22, 16);
            line(`지금 합계: ${totalsLine()}`, 12, C.mut, 22, 16);
        }

        // 둥지 지갑: 이번 판에 둥지로 가져간 양 + 계산식 (판 안 골드·슈퍼푸드는 옮기지 않음)
        const n = r.nest;
        const NR = NEST.reward;
        const parts = [ `웨이브 ${n.waves}×${NR.goldPerWave}`, `보스 ${n.bosses}×${NR.goldPerBoss}` ];

        if (n.win) parts.push(`승리 ${NR.goldWin}`);

        const DR = DAILY.boss.rewards;
        const formula = n.daily
            ? `일일 보스 보상 · 버틴 웨이브 ${DR.map((x, i) => `${i + 1}: ${x.gold}`).join(' / ')}`
            : parts.join(' + ') + (n.mult !== 1 ? ` (×${n.mult})` : '');

        const dbl = r.doubled ? AD_PLACES.double.mult : 1; // 광고 2배를 받았으면 (기획서 10.23)
        const dblTag = dbl > 1 ? ` ×${dbl} = +${n.gold * dbl} (광고)` : '';

        line(`둥지 골드 +${n.gold}${n.forestGold ? ` (숲 버프 +${n.forestGold})` : ''}${dblTag}  → 보유 ${SV.nestGold}`, 15, C.amb, 22);
        line(formula, 12, C.mut, 20, 16);
        const sfNote = n.daily ? `일일 보스 · 버틴 웨이브 ${DR.map((x, i) => `${i + 1}: ${x.sf}`).join(' / ')}` : `보스 ${NR.sfPerBoss}개씩${n.win ? ` + 승리 ${NR.sfWin}개` : ''}${en ? ` + 무한 ${en.sf}개` : ''}`;

        line(`둥지 슈퍼푸드 +${n.sf}${dbl > 1 ? ` ×${dbl} = +${n.sf * dbl}` : ''}  → 보유 ${SV.nestSf}   (${sfNote})`, 13, '#ff8fc0', 22);
        line('판 안에서 남긴 골드·슈퍼푸드는 둥지로 가져가지 않아요.', 12, C.mut, 22);

        if (r.gift) line(`성체 달성! 모프 슬롯이 열렸어요 · 선물 둥지 슈퍼푸드 +${r.gift}`, 13, '#9be36b', 22);
        if (r.prepOpened) line(`웨이브 ${NEST.prep.unlockWave} 도달! 이제 출격 전에 "출발 준비"를 할 수 있어요.`, 13, '#9be36b', 22);
        if (r.feedOpened) line('첫 보스 처치! 이제 둥지에서 "먹이주기"를 할 수 있어요.', 13, '#9be36b', 22);

        // 모프 교체(도감)와 모프 슬롯은 둥지에 있다
        const note = open
            ? '둥지의 모프 슬롯에서 같은 모프 3개를 맞추면 그 모프를 얻어요. 모프 교체는 둥지의 도감에서.'
            : `성체(Lv.${UNLOCK_LV})가 되면 둥지에서 모프 슬롯이 열려요. ${SV.runs}판째`;

        line(note, 12, C.mut, 0, 0, { wrap: two ? colW : 500 });

        // 버튼은 마지막 칸 아래 (두 칸이면 오른쪽 칸 아래)
        const bh = tapSize(this, 48);
        const by = y + 18;
        // [광고 보고 2배] (기획서 10.23): 받은 둥지 골드·슈퍼푸드가 있을 때만. 판마다 1회, 하루 횟수는 ads.json
        const showDbl = n.gold + n.sf > 0;
        const dh = showDbl ? bh + 10 : 0;

        this.fitModal(m, Math.max(colBottom, by + dh + bh) - m.y + 18);
        const bY = m.y + m.h - 18 - bh;

        if (showDbl) this.doubleButton(r, m, cx, bY - dh, 372, bh);

        this.button(cx, bY, 200, bh, '둥지로', () => this.scene.start('Nest'), { parent: m.c, size: 17, color: '#2a1700', bg: 0xffc04a });
        if (!dl) this.button(cx + 212, bY, 160, bh, '다시 하기', () => this.restart(), { parent: m.c, size: 15 }); // 일일 보스는 둥지에서 다시 도전

        if (!again && r.after > r.before) this.time.delayedCall(300, () => sfx.lvl());
    }

    // 정산 화면 [광고 보고 2배]: 끝까지 보면 이번 판 둥지 골드·둥지 슈퍼푸드를 (배수 - 1)번 더 준다. 크레 경험치는 그대로
    doubleButton (r, m, x, y, w, h)
    {
        const AP = AD_PLACES.double;
        const n = r.nest;

        if (r.doubled)
        {
            this.button(x, y, w, h, `${AP.mult}배 받았어요!`, () => {}, { parent: m.c, size: 16, color: '#1d2a10', bg: 0x9be36b }).setEnabled(false, '이 판은 이미 받았어요');

            return;
        }

        const can = adLeft('double') > 0;
        const label = can ? `광고 보고 ${AP.mult}배 (골드 +${n.gold * (AP.mult - 1)} · 슈퍼푸드 +${n.sf * (AP.mult - 1)})` : SOLD_OUT;
        let size = 16;

        while (size > 12 && this.textW(label, size) > w - 16) size--;
        const b = this.button(x, y, w, h, label, async () =>
        {
            initSound(this);
            if (r.doubled) return;
            const ok = await showRewarded('double');

            if (!ok || r.doubled || this.lastEnd !== r || !this.sys.isActive()) return;
            r.doubled = true;
            SV.nestGold += n.gold * (AP.mult - 1);
            SV.nestSf += n.sf * (AP.mult - 1);
            saveSV();
            this.showEnd(r, true);
            sfx.coin();
        }, can ? { parent: m.c, size, color: '#1d2a10', bg: 0x9be36b, up: true } : { parent: m.c, size, color: '#8a7a66', bg: 0x241b14, up: true });

        if (can) b.t.setText(`${label}\n${leftTag('double')}`).setAlign('center').setFontSize(`${fs(this, Math.min(size, 13))}px`);
        if (!can) b.setEnabled(false, `${SOLD_OUT} · 광고 2배는 하루 ${AP.perDay}번`);
    }

    // 둥지가 무너졌을 때 (battle.js 둥지 체력 0): 광고 부활을 물을 수 있으면 전투를 멈추고 창을 띄우고 true.
    // 일일 보스 · 이번 판에 이미 부활함 → false (battle.js가 바로 정산)
    openRevive ()
    {
        const S = this.S;
        const AP = AD_PLACES.revive;

        if (!S || S.over || S.daily || S.revives >= AP.perRun) return false;

        sfx.defeat();
        this.lostSfx = true;
        // 자동 돌리기는 끄지 않음: 부활 창이 떠 있는 동안 기다렸다가, 부활하면 이어 돎 (정산하면 showEnd에서 꺼짐)
        if (this.modal) { this.modal.destroy(); this.modal = null; }
        S.paused = true;

        const small = SMALL;
        const MW = small ? Math.min(this.L.W - 40, 900) : 600;
        const m = this.openModal(MW, 420);
        const x0 = m.x + 32;
        const hp = Math.max(1, Math.round(S.nestStart * AP.nestRatio));
        let y = m.y + 26;

        y += this.text(m.c, x0, y, '둥지가 무너졌어요', 26, C.amb, { big: true, shadow: 2 }).height + 14;
        y += this.text(m.c, x0, y, `광고를 끝까지 보면 다시 일어나요.\n· 둥지 체력 ${hp}으로 회복\n· 전장의 잡몹은 사라지고, 보스는 입구 끝으로 밀려나요\n· 부활은 한 판에 ${AP.perRun}번`, 15, C.ink, { shadow: 0, wrap: MW - 64 }).height + 20;

        const bh = tapSize(this, 56);
        const bw = Math.floor((MW - 64 - 14) / 2);

        this.fitModal(m, y + bh + 26 - m.y);
        const by = m.y + m.h - 26 - bh;
        const can = adLeft('revive') > 0;
        const settle = () =>
        {
            if (S.over || this.S !== S) return;
            this.closeModal();
            S.downed = false;
            S.paused = false;
            this.battle.endRun(false);
        };

        const b = this.button(x0, by, bw, bh, can ? `광고 보고 부활\n${leftTag('revive')}` : SOLD_OUT, async () =>
        {
            initSound(this);
            const ok = await showRewarded('revive');

            if (!ok || this.S !== S || S.over || !S.downed) return;
            this.closeModal();
            this.battle.revive(AP.nestRatio);
            this.lostSfx = false;
            S.paused = !!this.userPaused;
            this.flash(0x9be36b, 0.35);
            this.showBanner(`부활! 둥지 체력 ${Math.ceil(S.nest)}`, AP.bannerSeconds * 1000);
            sfx.lvl();
        }, can ? { parent: m.c, size: 16, color: '#1d2a10', bg: 0x9be36b, up: true } : { parent: m.c, size: 16, color: '#8a7a66', bg: 0x241b14, up: true });

        if (can) b.t.setAlign('center');
        else b.setEnabled(false, `${SOLD_OUT} · 광고 부활은 하루 ${AP.perDay}번`);
        this.button(x0 + bw + 14, by, bw, bh, '정산하기', settle, { parent: m.c, size: 17 });

        return true;
    }

    // 정산의 [다시 하기]: 출발 준비가 열렸으면 둥지에서처럼 준비 창을 거쳐 같은 스테이지를 다시 시작
    restart ()
    {
        this.stopAutoSpin(null);
        const go = (prep) =>
        {
            this.closeModal();
            this.startRun(prep || {});
        };

        if (!SV.prepOpen) { go(null); return; }

        const st = stageById(this.stageId);

        openPrep(this, st, {}, { onStart: go, onBack: () => this.showEnd(this.lastEnd, true) });
    }
}

