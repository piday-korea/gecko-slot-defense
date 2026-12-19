import { Scene } from 'phaser';
import { initSound, sfx } from '../audio/sfx';
import { playBgm, bgmFor } from '../audio/bgm';
import { SV, saveSV, need, stageName, stageIndex } from '../save';
import { heroKey, HERO_FRAME } from '../art/morphArt';
import { morphName, gradeOf, slotOpen, UNLOCK_LV } from '../morph/morphLogic';
import { openMorphSlot, openDex } from './morphScreens';
import { pendingRetro, clearRetro, totals, totalsLine, gainLine } from '../morph/collection';
import { openManual } from './manualScreen';
import { openPrep } from './prepScreen';
import { josa } from '../josa';
import { LEFT_RUN } from '../battle/battle';
import { openUpgrade } from './upgradeScreen';
import { upgradeOpen, slotLv } from '../slot/upgradeLogic';
import { openFeed, buffChipRow } from './feedScreen';
import { feedOpen, MAX_BUFFS, buffList } from '../feed/feedLogic';
import { UI_KIT, C, along, clearLayer, fs, sceneH, tapSize, isSmall } from './uiKit';
import { endlessOpen, endlessBest, endlessBestList } from '../battle/endlessLogic';
import { stageOpen, lockText, stageBest, waveRecord } from '../battle/stageLogic';
import BATTLE from '../../data/battle.json';
import STAGES from '../../data/stages.json';
import NEST from '../../data/nest.json';
import WAVES from '../../data/waves.json';
import { openDaily, openOffline } from './dailyScreen';
import { openDeco } from './decoScreen';
import { drawRoom, drawGoldBorder } from './nestRoom';
import { iconLeft, openCredits, PROMO } from './promo';
import { openBanners } from '../bannerPopup';
import { mateOpen, topCount, UNLOCK, nestIndividual, nestCreView, EGGS as MATE_EGGS } from '../mating/creLogic';
import { nameParts } from '../mating/genetics';
import { openMating } from './matingScreen';
import { openForest } from './forestScreen';
import { ensureForestIcon } from '../art/forestArt';
import { FOREST, forestOpen, forestNoticePending, markForestNoticed, habitatList, MORPH_IDS } from '../forest/forestLogic';
import { ensureCreArt, ensureCreMoods, creTexKey } from '../art/creArt';
import { ensureHeartTex } from '../art/outfitArt';
import { openDress } from './dressScreen';
import { openPhoto } from './photoCard';
import { openNamePopup, closeNamePopup } from '../namePopup';
import { closeAd } from '../../ads/adService';
import { BOND, BOND_MAX, bondLv, todayCount, bondToNext, pet, reactions, claimAchievements, customName, setName, OUTFITS } from '../dress/dressLogic';
import { DAILY, DECO, refreshDay, dailyOpen, missionsOpen, bossOpen, bossLeft, claimableCount, hasDailyAlert, decoOpen, decoOwned, decoOn, offlinePending } from '../daily/dailyLogic';

// 둥지(로비) 씬: 판과 판 사이에 머무는 곳 (기획서 10.1).
// 배치(#44): 위 바 = "둥지" 제목 + 작은 [도감] [설명서] + 오른쪽 둥지 지갑(둥지 골드·둥지 슈퍼푸드).
// 가운데 크레 판 = 왼쪽 크레 그림, 가운데 글자 줄(모프·레벨·경험치·교감·성장·수집 보너스·먹이 버프),
// 오른쪽 세로 줄 [배너] [기록] [만든 사람]. 오른쪽 아래 모서리에 큰 [출격](아래 버튼 줄보다 위로 올라옴, 폰을 가로로 쥔 오른손 엄지 자리).
// 아래 버튼 줄 7개: [모프 슬롯] [슬롯 강화] [먹이주기] [일일] [메이팅] [숲] [꾸미기]. 버튼 아래 작은 글은 한 줄(버튼 폭에 맞는 가장 긴 문구).
// [출격]은 스테이지 고르기 → (열렸으면) 출발 준비 → 게임, [도감]·[모프 슬롯]·[설명서]는 기존 창을 그대로 띄운다.
// [기록]은 스테이지별 최고 기록·무한 모드 최고 기록 창(openRecords)을 띄운다. [블로그] [인스타그램]은 [만든 사람] 창 안에 있다.
// [먹이주기]는 보스를 처음 잡으면 열리고 먹이주기 창(feedScreen.js)을 띄운다. 받은 버프는 크레 정보 아래에 보인다.
// [슬롯 강화]는 출발 준비와 같은 조건(웨이브 5 도달)에 열리고 슬롯 강화 창(upgradeScreen.js)을 띄운다.
// [일일]은 크레 Lv5(미션) 또는 숲 첫 클리어(일일 보스)에 열리고 일일 창(dailyScreen.js)을 띄운다. 받을 게 있으면 빨간 점.
// [메이팅]은 Lv.100 크레 2마리에 열리고 메이팅·인큐베이터·내 크레 창(matingScreen.js)을 띄운다. 잠겨 있으면 "Lv100 성체 2마리 필요 (현재 n/2)".
// [숲](뉴칼레도니아 숲)은 메이팅 알이 처음 부화하면 열리고 숲 창(forestScreen.js, 기획서 10.21)을 띄운다. 잠겨 있으면 "첫 해칭 시 해제". 처음 열리면 알림 한 번.
// 둥지 크레가 부화한 크레면(기획서 10.20) 그 개체 무늬 그림(creArt.js)과 개체 이름을 보여 준다.
// 크레 판 위쪽 [옷장] [이름] [사진](기획서 10.22): 옷입히기(dressScreen.js) · 이름 짓기(HTML 입력칸, namePopup.js) · 사진 카드(photoCard.js).
// 크레를 누르거나 문지르면 쓰다듬기: 하트 + 눈 감기, 교감 단계가 오르면 꼬리 살랑·폴짝·비비기·반짝 반응이 늘어난다. 교감 줄은 경험치 막대 아래.
// [꾸미기]는 숲 첫 클리어에 열리고 꾸미기 창(decoScreen.js)을 띄운다. 켜 둔 장식은 크레 판(사육장, nestRoom.js)에 보이고, 황금 테두리는 화면 둘레에(기획서 10.2-1).
// 크레 판은 유리 사육장 안(nestRoom.js): 크레가 가끔 좌우로 걷거나 나뭇가지에 올라갔다 내려온다(heroLife).
// 버튼·지갑·경험치 막대 옆 아이콘은 art/uiArt.js 그림(2배)이다.
// 둥지에 들어올 때 오프라인 보상이 쌓여 있으면 받기 창을 띄운다(기획서 10.8).
// 높이는 늘 720, 가로는 1280~1680. 가로가 바뀌면 바탕 화면을 다시 그린다.

const PAD = 6;
const TOP_H = 52; // 위 바 높이 (작은 화면은 [도감] [설명서]가 손가락 크기라 더 높아짐 → this.topH)
// 아래 버튼 높이 (손가락으로 누르기 쉽게, 기획서 최소 64). 작은 화면(폰)은 글씨가 커서 [아이콘 이름] 한 줄 + 설명 한 줄이 들어가는 높이
let ROW_H = 96;
let ROW_PANEL_H = ROW_H + 36;
const GAP = 12;
const SIDE_W = 200; // 오른쪽 세로 줄([배너] [기록] [만든 사람]) 폭. 작은 화면은 SIDE_W_SMALL
const SIDE_W_SMALL = 260;
const GO_LIFT = 48; // [출격]이 아래 버튼 줄 판보다 위로 올라오는 높이

const num = (hex) => parseInt(hex.slice(1), 16);
const stageName0 = (id) => (STAGES.stages.find((s) => s.id === id) || STAGES.stages[0]).name; // 스테이지 이름

export class Nest extends Scene
{
    constructor ()
    {
        super('Nest');
    }

    create ()
    {
        this.modal = null;
        this.S = { paused: false }; // 도감·설명서 창이 읽는 "멈춤" 값 (둥지에는 전투가 없어 늘 false)
        this.L = { W: this.scale.width };

        this.cameras.main.setBackgroundColor(C.page);

        // 겹: 바탕 화면(ui) / 효과(fx) / 팝업(modalLayer) / 알림(맨 위)
        this.ui = this.add.layer();
        this.fx = this.add.layer();
        this.modalLayer = this.add.layer();
        this.toastLayer = this.add.layer();

        this.buildFx();
        this.buildToast();
        this.draw();
        playBgm(bgmFor('nest')); // 둥지 곡 (기획서 10.24)

        // 창을 닫으면(도감에서 모프를 바꿨을 수도 있으니) 둥지를 다시 그린다.
        // 수집 보너스 알림을 닫은 뒤에 오프라인 보상이 남아 있으면 이어서 띄운다
        this.onModalClosed = () =>
        {
            playBgm(bgmFor('nest')); // 뉴칼레도니아 숲 창을 닫으면 둥지 곡으로 (같은 곡이면 그대로 이어짐)
            closeNamePopup();
            this.draw();
            this.checkOutfitAchieve(); // 창 안에서 첫 해칭 등을 이뤘을 수도
            if (this.offlineNext && !this.modal) { this.offlineNext = false; this.showOffline(); }
            if (!this.modal) this.showForestNotice();
        };
        // 창 안에서 둥지 골드·슈퍼푸드를 쓰면(슬롯 강화·먹이주기·꾸미기) 창 뒤의 둥지 화면도 바로 새 값으로 다시 그린다
        this.refreshBack = () => this.draw();

        // 이미 키워 둔 모프의 수집 보너스를 처음 받았으면 한 번 알려 준다 (기획서 10.3 소급 지급)
        if (pendingRetro.length)
        {
            this.offlineNext = !!offlinePending();
            this.openRetro();
        }
        else this.showOffline();
        if (!this.modal) this.showForestNotice();

        const onResize = (size) =>
        {
            this.L.W = size.width;
            this.jkText.x = size.width / 2;
            this.jkText.y = sceneH(this) * 0.4;
            this.draw();
        };

        this.scale.on('resize', onResize);
        this.events.once('shutdown', () => this.scale.off('resize', onResize));
        this.events.once('shutdown', closeNamePopup); // 이름 입력칸(HTML)은 화면이 바뀌면 꼭 없앤다
        this.events.once('shutdown', closeAd); // 광고 영상(HTML video)도 화면이 바뀌면 멈추고 없앤다 (기획서 10.23)
        this.time.delayedCall(700, () => this.checkOutfitAchieve());
        this.input.on('pointerdown', () => initSound(this));

        // 지난번에 판 도중 페이지를 떠났으면 게임을 켤 때 그 판을 정산했다(main.js settleLeftRun). 한 번만 알려 준다
        const left = LEFT_RUN.result;

        if (left)
        {
            LEFT_RUN.result = null;
            this.time.delayedCall(400, () => this.toast(`지난 판을 정산했어요 · 경험치 +${left.tot.toLocaleString()} · 둥지 골드 +${left.nest.gold.toLocaleString()}`));
        }
    }

    // 오프라인 보상 받기 창 (쌓인 게 있을 때만). 받으면 둥지를 다시 그려 지갑·레벨을 바꾼다
    showOffline ()
    {
        openOffline(this, (r) =>
        {
            this.draw();
            this.toast(`둥지 골드 +${r.gold.toLocaleString()} 받았어요!`);
        });
    }

    // "뉴칼레도니아가 열렸어요!" (메이팅 알이 처음 부화한 뒤 한 번, 기획서 10.21)
    showForestNotice ()
    {
        if (!forestNoticePending()) return;
        markForestNoticed();

        const W = isSmall(this) ? 900 : 620;
        const m = this.openModal(W, 300);
        const bh = tapSize(this, 52);
        const below = (t, gap) => t.y + t.height + gap;
        let y = m.y + 24;

        sfx.forestOpen();
        this.flash(0xc8ffb0, 0.35);
        y = below(this.text(m.c, m.x + 28, y, FOREST.unlock.notice, 26, '#9be36b', { big: true }), 10);
        y = below(this.text(m.c, m.x + 28, y, '부화한 크레들이 뉴칼레도니아 숲에 살기 시작했어요. 모프마다 크레가 많이 살수록(1·3·5·10마리) 그 모프의 숲 버프가 세져요. 숲 버프는 본게임·무한 모드·일일 보스에 모두 들어가요.', 15, C.ink, { shadow: 0, wrap: W - 56 }), 16);

        const bw = (W - 56 - 12) / 2;

        this.button(m.x + 28, y, bw, bh, '좋아요', () => this.closeModal(), { parent: m.c, size: 17 });
        this.button(m.x + 28 + bw + 12, y, bw, bh, '숲에 가 보기', () => openForest(this), { parent: m.c, size: 17, color: '#1d2a10', bg: 0x9be36b });
        this.fitModal(m, y + bh + 22 - m.y);
    }

    // ---------- 바탕 화면 ----------
    draw ()
    {
        this.stopHeroLife();
        if (this.loopFx) this.tweens.killTweensOf(this.loopFx); // 반딧불·빨간 점 깜빡임
        this.loopFx = [];
        clearLayer(this.ui);
        refreshDay(); // 자정이 지났으면 일일 미션·보스 횟수를 새로

        const W = this.L.W;
        const g = this.add.graphics();

        this.small = isSmall(this); // 폰·태블릿처럼 글씨가 커지는 화면이면 배치를 넉넉하게
        // 작은 화면 아래 버튼 = [아이콘 이름] 한 줄 + 설명 한 줄이 들어가는 높이 (손가락 크기 이상)
        ROW_H = this.small ? Math.max(tapSize(this), fs(this, 20) + fs(this, 13) + 34) : 96;
        ROW_PANEL_H = ROW_H + (this.small ? 20 : 36);
        this.topH = Math.max(TOP_H, tapSize(this, 40) + 12); // 위 바: 작은 [도감] [설명서]가 손가락 크기로 들어가게
        this.ui.add(g);

        // 오른쪽 세로 줄 자리(sideX~) · [출격] 자리 (크레 판·아래 버튼 줄이 같이 쓴다)
        const H = sceneH(this); // 보통 720, 태블릿(4:3)은 더 큼 → 가운데 크레 판이 길어진다
        const sideW = this.small ? SIDE_W_SMALL : SIDE_W;

        this.sideX = W - PAD - 24 - sideW;
        this.sideW = sideW;

        const rowY = H - PAD - ROW_PANEL_H;
        const goX = this.sideX;
        const goY = rowY - GO_LIFT;

        this.goY = goY;
        // 알림(토스트) 자리: 아래 버튼 줄 위에 겹쳐 가운데 (크레 판의 경험치 막대·교감 줄과 판 아래쪽 "다음 판 버프" 줄을 가리지 않게).
        // 잠긴 버튼을 눌렀을 때 그 줄 위에 잠깐 뜨고, 터치는 막지 않는다
        // (메이팅·숲·옷장처럼 창이 떠 있을 때는 예전 자리 bottom 그대로: 그 창들의 알림 위치는 이미 맞춰 둠)
        this.toastAt = { x: (PAD + goX - 8) / 2, bottom: rowY - 10, mid: rowY + ROW_PANEL_H / 2, maxW: goX - 8 - PAD - 24 };

        // 위 바: "둥지" + 작은 [도감] [설명서] ··· 지갑
        const TH = this.topH;

        this.panel(g, PAD, PAD, W - PAD * 2, TH);
        const nt = this.text(this.ui, PAD + 18, PAD + TH / 2, '둥지', 24, C.amb, { big: true }).setOrigin(0, 0.5);

        this.drawWallet(W - PAD - 20, PAD + TH / 2);
        this.drawTopButtons(nt.x + nt.width + 20, PAD + TH / 2);

        // 가운데 크레 판
        const heroY = PAD + TH + PAD;
        const heroH = rowY - PAD - heroY;

        this.panel(g, PAD, heroY, W - PAD * 2, heroH, [ 0x2f3a22, 0x2b2119 ]);
        this.drawHero(g, heroY, heroH);

        // 아래 버튼 줄 ([출격] 왼쪽까지)
        this.panel(g, PAD, rowY, goX - 8 - PAD, ROW_PANEL_H);
        this.drawButtons(rowY + (ROW_PANEL_H - ROW_H) / 2, PAD, goX - 8);

        // 오른쪽 아래 모서리 큰 [출격]
        this.drawGo(goX, goY, W - PAD - goX, H - PAD - goY);

        // 둥지 꾸미기 [황금 테두리]: 화면 전체 둘레 (판 바깥 여백)
        if (decoOn('gold')) drawGoldBorder(this, this.ui, W, H);
    }

    // 둥지 지갑: 오른쪽 끝(rx)부터 왼쪽으로 "둥지 슈퍼푸드 N", "둥지 골드 N"
    drawWallet (rx, cy)
    {
        let x = rx;

        for (const [ label, val, col ] of [ [ '둥지 슈퍼푸드', SV.nestSf, '#ff8fc0' ], [ '둥지 골드', SV.nestGold, C.amb ] ])
        {
            const v = this.text(this.ui, x, cy, val.toLocaleString(), 22, col, { big: true }).setOrigin(1, 0.5);
            const l = this.text(this.ui, v.x - v.width - 8, cy, label, 15, C.ink, { shadow: 0 }).setOrigin(1, 0.5);
            const ic = this.add.image(l.x - l.width - 6, cy, label === '둥지 골드' ? 'cur-nestGold' : 'cur-sf').setOrigin(1, 0.5).setScale(2);

            this.ui.add(ic);
            x = ic.x - ic.displayWidth - 24;
        }

        return x + 24; // 지갑의 왼쪽 끝
    }

    drawHero (g, top, h)
    {
        const W = this.L.W;
        const mid = top + h / 2;

        // 왼쪽: 크레 그림. 크기는 성체 그림이 상자에 꽉 차는 배율로 고정해서, 어릴수록 작게 보인다.
        const small = this.small;
        const boxW = Math.min(520, W * (small ? 0.3 : 0.4));
        const boxH = h - 80;
        const hx = PAD + 30 + boxW / 2;
        const adult = this.textures.get(heroKey(SV.morph, BATTLE.stages.length - 1, 0, 0)).getSourceImage();
        const sc = Math.max(1, Math.floor(Math.min(boxW / adult.width, boxH / adult.height)));
        const floorY = mid + boxH / 2 - 10;

        // 가운데 글자 줄 자리 (사육장 그림이 글자를 가리지 않게 먼저 계산). 오른쪽 세로 줄 왼쪽까지
        const x = PAD + 60 + boxW;
        const px = this.sideX;
        const barW = Math.min(620, px - 24 - x);

        // 사육장(벽·바닥재·은신처·그릇·나뭇가지 + 켜 둔 장식). 크레·글자보다 뒤
        const room = drawRoom(this, this.ui, { x: PAD + 9, y: top + 9, w: W - PAD * 2 - 18, h: h - 18 }, { heroX: hx, floorY, textX: x, textR: x + barW });

        this.loopFx.push(...room.anim);

        // 크레 그림자 + 크레
        this.heroShadow = this.add.ellipse(hx, floorY, boxW * 0.75, 26, 0x000000, 0.25);
        this.ui.add(this.heroShadow);
        this.heroImg = this.add.image(hx, floorY, this.heroTex(stageIndex(SV.lv), HERO_FRAME.idle0)).setOrigin(0.5, 1).setScale(sc);
        this.ui.add(this.heroImg);
        this.heroLife({ hx, floorY, sc, climb: room.climb });
        this.setupPetting();

        // 크레 판 위쪽: [옷장] [이름] [사진] (기획서 10.22). 크레 그림 상자 폭 안, 사육장 위 테 바로 아래
        {
            const bh = tapSize(this, 44);
            const gap = 8;
            const bw = Math.floor(Math.min(small ? 150 : 130, (boxW - gap * 2) / 3));
            const by = top + 36;
            const list = [
                [ '옷장', () => openDress(this), 0x5a3a7a ],
                [ '이름', () => this.openNameEdit(), 0x2e4a7a ],
                [ '사진', () => openPhoto(this), 0x7a4a1e ]
            ];

            list.forEach(([ label, fn, bg ], i) =>
            {
                this.button(PAD + 30 + i * (bw + gap), by, bw, bh, label, () => { initSound(this); if (!this.modal) fn(); }, { size: 17, bg, color: '#ffffff' });
            });
        }

        // 글자 줄의 판·막대는 사육장 그림 앞에 (g는 사육장보다 먼저 그려져서 따로)
        g = this.add.graphics();
        this.ui.add(g);

        // 오른쪽: 이름·등급·레벨·단계·경험치
        const G = gradeOf(SV.morph);
        let y = top + (small ? 28 : 40);

        if (!small) // 작은 화면은 자리가 모자라서 머리글은 뺀다 (이름이 바로 크레)
        {
            this.text(this.ui, x, y, '지금 키우는 크레', 16, C.mut, { shadow: 0 });
            y += 32;
        }
        const ind = nestIndividual(); // 둥지 크레가 부화한 크레면 개체 이름 (큰 글씨는 그림 모프 이름, 아래 줄에 전체 이름)
        const cv = nestCreView();
        const myName = cv ? customName(cv.id) : ''; // 지어 준 이름(기획서 10.22)이 있으면 큰 글씨는 그 이름, 아래 줄에 원래 이름

        // 등급 딱지
        const tag = this.text(this.ui, 0, 0, G.name, 20, '#1a120c', { shadow: 0 });
        const tw = tag.width + 24;
        let nameSize = 52;
        let nameT = this.text(this.ui, x, y, myName || (ind ? nameParts(ind.g).main : morphName(SV.morph)), nameSize, C.ink, { big: true });

        // 긴 이름은 등급 딱지와 함께 글자 줄 폭에 들어가게 글씨를 줄인다
        while (nameSize > 28 && nameT.width + 20 + tw > barW)
        {
            nameSize -= 4;
            const str = nameT.text;

            nameT.destroy();
            nameT = this.text(this.ui, x, y, str, nameSize, C.ink, { big: true });
        }
        const tx = x + nameT.width + 20;
        const ty = y + nameT.height / 2 - 18;

        g.fillStyle(C.edge).fillRect(tx, ty, tw, 36);
        g.fillStyle(num(G.color)).fillRect(tx + 3, ty + 3, tw - 6, 30);
        tag.setPosition(tx + 12, ty + 18).setOrigin(0, 0.5);
        y += nameT.height + (small ? 4 : 14);
        const subName = myName ? (ind ? ind.autoName : morphName(SV.morph)) : ind ? ind.name : null;

        if (subName && subName !== nameT.text)
        {
            const it = this.text(this.ui, x, y - (small ? 0 : 8), subName, 18, C.cream, { shadow: 0, wrap: barW });

            y = it.y + it.height + 8;
        }

        const lvT = this.text(this.ui, x, y, `Lv.${SV.lv}  ·  ${stageName(SV.lv)}`, 34, C.amb, { big: true });

        y += small ? lvT.height + 10 : 56;

        // 경험치 막대
        const max = SV.lv >= BATTLE.levels.max;
        const p = max ? 1 : Math.min(1, SV.exp / need(SV.lv));

        g.fillStyle(C.edge).fillRect(x, y, barW, 34);
        g.fillStyle(0x3b2c20).fillRect(x + 3, y + 3, barW - 6, 28);
        g.fillStyle(0x9be36b).fillRect(x + 3, y + 3, Math.round((barW - 6) * p), 28);
        g.fillStyle(0xffffff, 0.2).fillRect(x + 3, y + 3, Math.round((barW - 6) * p), 4);
        this.text(this.ui, x + barW / 2, y + 17, max ? '최고 레벨!' : `경험치 ${Math.floor(SV.exp)} / ${need(SV.lv)}`, 16, C.ink, { shadow: 2 }).setOrigin(0.5);
        this.ui.add(this.add.image(x, y + 17, 'cur-exp').setScale(2)); // 막대 왼쪽 끝에 경험치 아이콘
        y += 50;

        // 교감 줄 (기획서 10.22): "교감 ♥♥♡♡♡ 2단계 · 오늘 3/10"
        y += this.drawBondLine(x, y, barW) + (small ? 6 : 10);

        // 다음 성장 단계 안내
        const si = stageIndex(SV.lv);
        const next = BATTLE.stages[si + 1];
        const nextNote = next ? `${josa(`Lv.${BATTLE.stages[si].upTo + 1}`, '이')} 되면 ${josa(next.name, '으로')} 자라요` : '다 자란 성체예요';

        // 작은 화면은 글씨가 커서 줄이 모자라므로 "몇 판째"를 이 줄 끝에 붙인다
        y += Math.max(30, this.text(this.ui, x, y, small ? `${nextNote}  ·  ${SV.runs}판째` : nextNote, 16, C.cream, { shadow: 0, wrap: barW }).height + 6);

        const t = totals();
        const has = Object.values(t).some((v) => v > 0);
        const bonus = (has ? `수집 보너스 ${totalsLine(t)}  ·  ` : '') + (SV.bonus ? `예전 누적 보너스 공격 +${(SV.bonus * 100).toFixed(1)}%  ·  ` : '');

        // 한 줄씩 아래로 쌓는다 (글이 길어 두 줄이 되어도 다음 줄과 겹치지 않게 실제 높이만큼 내림)
        const line = (str, size, color) =>
        {
            const t = this.text(this.ui, x, y, str, size, color, { shadow: 0, wrap: barW });

            y += t.height + 6;
        };

        if (bonus) line(small ? bonus.replace(/ {2}· {2}$/, '') : `${bonus}${SV.runs}판째`, 15, C.mut);
        else if (!small) line(`${SV.runs}판째`, 15, C.mut);
        // (최고 기록·무한 모드 최고 기록은 오른쪽 [기록] 창으로 옮겼다, #44)

        // 오른쪽 세로 줄: [배너] [기록] [만든 사람] (손가락 크기, [출격] 위까지)
        this.drawSide(px, top + 20, this.sideW, this.goY - 16 - (top + 20));

        // 다음 판 먹이 버프 (판 아래쪽에 고정, 홍보 칸 왼쪽까지). 칩 높이는 글씨에 맞춤
        if (feedOpen())
        {
            const chipH = Math.max(40, fs(this, 14) + 14);
            const by = top + h - 24 - chipH;
            const right = px - 24 - x;

            const bt = this.text(this.ui, x, by - 6, `다음 판 버프 ${buffList().length}/${MAX_BUFFS}  ·  다음 판이 시작되면 모두 쓰여요`, 14, C.cream, { shadow: 0 }).setOrigin(0, 1);

            if (bt.width > right) bt.setText(`다음 판 버프 ${buffList().length}/${MAX_BUFFS}`); // 좁으면 짧게
            if (bt.y - bt.height < y) bt.setVisible(false); // 위 글과 겹치면 제목은 빼고 칩만 (칩에 버프 이름이 보임)
            buffChipRow(this, this.ui, x, by, { h: chipH, maxW: right, plate: true, empty: small ? '아직 없어요' : '아직 없어요 · [먹이주기]에서 먹이를 주면 받아요' });
        }
    }

    // 위 바 "둥지" 옆 작은 [도감] [설명서] (cx = 왼쪽 끝, cy = 가운데). 높이는 손가락 크기(tapSize)
    drawTopButtons (x, cy)
    {
        const bh = tapSize(this, 40);
        const list = [
            [ '도감', 'nb-dex', () => openDex(this, { canSwap: true, back: () => this.closeModal() }) ],
            [ '설명서', 'nb-manual', () => openManual(this) ]
        ];

        for (const [ label, ic, fn ] of list)
        {
            const sc = bh >= 60 ? 2 : 1; // 아이콘(20×20): 버튼이 낮은 큰 화면은 1배, 손가락 크기로 커진 작은 화면은 2배
            const bw = Math.max(bh, this.textW(label, 16) + 20 * sc + 6 + 24); // 글자 + 아이콘 + 여백
            const b = this.button(x, cy - bh / 2, bw, bh, label, () => { initSound(this); if (!this.modal) fn(); }, { size: 16, bg: 0x2f4a3a });
            const im = this.add.image(0, bh / 2, ic).setScale(sc);
            const span = im.displayWidth + 6 + b.t.width;

            im.x = (bw - span) / 2 + im.displayWidth / 2;
            b.t.x = im.x + im.displayWidth / 2 + 6 + b.t.width / 2;
            b.c.addAt(im, 1);
            x += bw + 8;
        }

        return x;
    }

    // 오른쪽 세로 줄 [배너] [기록] [만든 사람]: 영역(x, y, w, h) 위쪽부터 손가락 크기로 쌓는다
    drawSide (x, y, w, h)
    {
        const items = [
            { label: PROMO.bannerButton, run: () => openBanners(this.game), icon: 'pb-banner' },
            { label: '기록', run: () => this.openRecords() },
            { label: PROMO.creditsButton, run: () => openCredits(this), icon: 'pb-credits' }
        ];
        const gap = 10;
        const min = tapSize(this, 44);
        const bh = Math.max(min, Math.min(Math.round(min * 1.3), Math.floor((h - gap * (items.length - 1)) / items.length)));

        items.forEach((it, i) =>
        {
            const b = this.button(x, y + i * (bh + gap), w, bh, it.label, () =>
            {
                initSound(this);
                if (!this.modal) it.run(); // 다른 창이 떠 있으면 무시
            }, { size: 16, up: true, bg: 0x2f4a3a });

            if (it.icon) iconLeft(this, b, w, bh, it.icon);
        });
    }

    // 오른쪽 아래 모서리 큰 [출격] (눈에 제일 띄는 금색, 아이콘 3배 + 큰 글씨)
    drawGo (x, y, w, h)
    {
        const b = this.button(x, y, w, h, '출격', () => { initSound(this); if (!this.modal) this.openStages(); }, {
            size: 38, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ]
        });
        const im = this.add.image(0, h / 2, 'nb-go').setScale(this.small ? 3 : 4).setOrigin(0.5);
        const span = im.displayWidth + 12 + b.t.width;

        if (span <= w - 12)
        {
            im.x = (w - span) / 2 + im.displayWidth / 2;
            b.t.x = im.x + im.displayWidth / 2 + 12 + b.t.width / 2;
            b.c.addAt(im, 1);
        }
        else im.destroy();
    }

    // [기록] 창: 스테이지별 최고 기록(열린 스테이지만) + 무한 모드 최고 기록 (기획서 10.9, 10.14)
    // 기록 = 끝까지 버틴 마지막 웨이브 (waveRecord, 모든 화면 같은 문구)
    openRecords ()
    {
        const small = isSmall(this);
        const MW = small ? 900 : 600;
        const m = this.openModal(MW, 400);
        const c = m.c;
        const bh = tapSize(this, 52);
        const L = m.x + 32;
        const below = (t, gap) => t.y + t.height + gap;

        const title = this.text(c, L, m.y + 24, '기록', 26, C.amb, { big: true });

        this.button(m.x + MW - 32 - 150, m.y + 18, 150, bh, '닫기', () => this.closeModal(), { parent: c, size: 18 });
        let y = Math.max(below(title, 0), m.y + 18 + bh) + 18;

        // 이름 칸 폭을 맞춰 두 칸으로 (이름 · 기록)
        const rows = (list, color) =>
        {
            const nameW = Math.max(...list.map((r) => this.textW(r.name, 17))) + 28;

            for (const r of list)
            {
                const n = this.text(c, L + 12, y, r.name, 17, C.ink, { shadow: 0 });

                this.text(c, L + 12 + nameW, y, r.rec, 17, color, { shadow: 0, wrap: MW - 64 - 12 - nameW });
                y = below(n, 10);
            }
        };

        y = below(this.text(c, L, y, '최고 기록', 20, C.cream, { big: true }), 10);
        rows(STAGES.stages.filter((st) => stageOpen(st.id)).map((st) => ({ name: st.name, rec: waveRecord(stageBest(st.id)) })), C.cream);

        y += 14;
        y = below(this.text(c, L, y, '무한 모드 최고 기록', 20, C.amb, { big: true }), 10);
        const eb = endlessBestList();

        if (eb.length) rows(eb.map((e) => ({ name: e.name, rec: waveRecord(e.wave) })), C.amb);
        else y = below(this.text(c, L + 12, y, '스테이지를 처음 깨면 무한 모드가 열려요', 16, C.mut, { shadow: 0, wrap: MW - 76 }), 10);

        this.fitModal(m, y + 20 - m.y);
    }

    // 아래 버튼 줄 7개: left~right(판 안쪽 여백 18) 안에 가운데로
    drawButtons (y, left, right)
    {
        const gap = this.small ? 6 : GAP;
        const N = 7;
        const inner = right - left - 36;
        const unit = Math.min(190, Math.floor((inner - gap * (N - 1)) / N));
        const total = unit * N + gap * (N - 1);
        let x = Math.round(left + (right - left - total) / 2);
        const open = slotOpen();

        // 버튼: 위에 아이콘(2배, 잠겨 있으면 자물쇠), 가운데 이름, 아래 작은 설명 한 줄. 
        // 작은 화면(폰): 글씨가 커서 [아이콘 이름]을 한 줄로 위에, 설명은 그 아래 한 줄
        // sub = 설명 문구 또는 [긴 문구, 짧은 문구, ...] → 버튼 폭에 들어가는 가장 앞(긴) 문구를 고른다
        const small = this.small;
        const subSize = 13;
        const pickSub = (sub, w) =>
        {
            if (!sub) return null;
            const list = Array.isArray(sub) ? sub : [ sub ];

            return list.find((s) => this.textW(s, subSize) <= w - 10) || list[list.length - 1];
        };
        const btn = (w, label, onPress, style = {}, subIn, ic, locked) =>
        {
            const sub = pickSub(subIn, w);
            const ty = small ? (sub ? ROW_H / 2 - fs(this, subSize) / 2 - 4 : ROW_H / 2) : ic ? (sub ? 60 : 66) : sub ? ROW_H / 2 - 12 : undefined;
            const b = this.button(x, y, w, ROW_H, label, () => { initSound(this); if (!this.modal) onPress(); }, { size: 20, ty, ...style });

            if (ic && small)
            {
                const im = this.add.image(0, ty, locked ? 'lock' : ic).setScale(locked ? 2 : style.icScale || 2).setOrigin(0.5);
                const span = im.displayWidth + 8 + b.t.width;

                if (span <= w - 8)
                {
                    im.x = (w - span) / 2 + im.displayWidth / 2;
                    b.t.x = im.x + im.displayWidth / 2 + 8 + b.t.width / 2;
                    b.c.addAt(im, 1);
                }
                else im.destroy(); // 이름이 길면 아이콘은 빼고 이름만
            }
            else if (ic)
            {
                b.c.addAt(this.add.image(w / 2, 26, locked ? 'lock' : ic).setScale(locked ? 2 : style.icScale || 2), 1);
            }

            if (sub)
            {
                const sy = small ? ty + fs(this, 20) / 2 + 4 : ic ? 82 : ROW_H / 2 + 18;

                b.c.add(this.add.text(w / 2, sy, sub, { fontFamily: b.t.style.fontFamily, fontSize: `${fs(this, subSize)}px`, color: C.mut }).setOrigin(0.5, small ? 0 : 0.5));
            }

            x += w + gap;

            return b;
        };
        const dim = { bg: 0x241b14, color: '#8a7a66' };

        btn(unit, '모프 슬롯', () =>
        {
            if (slotOpen()) openMorphSlot(this, () => this.closeModal());
            else { sfx.no(); this.toast(`성체(Lv.${UNLOCK_LV})가 되면 열려요`); }
        }, open ? { bg: 0x7a2e5a, color: '#ffffff' } : dim, open ? null : '성체에 열림', 'nb-morph', !open);
        const uOpen = upgradeOpen();
        const dLv = slotLv('dealer');
        const sLv = slotLv('skill');

        btn(unit, '슬롯 강화', () =>
        {
            if (upgradeOpen()) openUpgrade(this);
            else { sfx.no(); this.toast(`아무 판에서나 웨이브 ${NEST.prep.unlockWave}에 도달하면 열려요`); }
        }, uOpen ? { bg: 0x2e4a7a, color: '#ffffff' } : dim,
        uOpen ? [ `딜러 Lv${dLv} · 스킬 Lv${sLv}`, `딜러${dLv} · 스킬${sLv}`, `딜러 Lv${dLv}` ] : [ `웨이브 ${NEST.prep.unlockWave}에 열림`, `웨이브 ${NEST.prep.unlockWave}` ], 'nb-upgrade', !uOpen);
        const fOpen = feedOpen();

        btn(unit, '먹이주기', () =>
        {
            if (feedOpen()) openFeed(this);
            else { sfx.no(); this.toast('보스를 처음 잡으면 열려요'); }
        }, fOpen ? { bg: 0x7a4a1e, color: '#ffffff' } : dim, fOpen ? `버프 ${buffList().length}/${MAX_BUFFS}` : [ '보스 처치로 열림', '보스 처치' ], 'nb-feed', !fOpen);
        // 일일: 미션(크레 Lv5) 또는 일일 보스(숲 첫 클리어)가 열리면. 받을 게 있으면 빨간 점 (기획서 10.8)
        const dOpen = dailyOpen();
        const BD = DAILY.boss;
        const dParts = [ missionsOpen() && claimableCount() ? `보상 ${claimableCount()}개` : null, bossOpen() ? `보스 ${bossLeft()}/${BD.perDay}` : null ].filter(Boolean);
        const dSub = !dOpen ? `Lv.${DAILY.missions.unlockLv}에 열림` : dParts.length ? [ dParts.join(' · '), ...dParts ] : '미션 진행 중';
        const db = btn(unit, '일일', () =>
        {
            if (dailyOpen()) openDaily(this, { onBoss: (boss) => this.scene.start('Game', { daily: boss }) });
            else { sfx.no(); this.toast(`크레 ${josa(`Lv.${DAILY.missions.unlockLv}`, '가')} 되거나 ${josa(stageName0(BD.unlockClear), '을')} 클리어하면 열려요`); }
        }, dOpen ? { bg: 0x2e6a5a, color: '#ffffff' } : dim, dSub, 'nb-daily', !dOpen);

        if (dOpen && hasDailyAlert()) this.redDot(db.c, unit);

        // 메이팅: Lv.100 크레 2마리에 열림 (기획서 10.20). 잠겨 있으면 몇 마리 모았는지 (자세한 조건은 누르면 알림)
        const mOpen = mateOpen();
        const have = Math.min(topCount(), UNLOCK.count);
        const mLock = `Lv${UNLOCK.level} 성체 ${UNLOCK.count}마리 필요 (현재 ${have}/${UNLOCK.count})`;
        const eggsReady = SV.eggs.filter((e) => e.hatch <= Date.now()).length;
        const mb = btn(unit, '메이팅', () =>
        {
            if (mateOpen()) openMating(this);
            else { sfx.no(); this.toast(`${mLock} — Lv.${UNLOCK.level} 크레가 ${UNLOCK.count}마리 있으면 열려요`); }
        }, mOpen ? { bg: 0x7a3a3a, color: '#ffffff', icScale: 1.5 } : dim,
        mOpen ? (SV.eggs.length ? `알 ${SV.eggs.length}/${MATE_EGGS.incubatorMax}` : `내 크레 ${SV.cres.length}`) : [ `Lv${UNLOCK.level} 성체 ${have}/${UNLOCK.count}`, `Lv${UNLOCK.level} ${have}/${UNLOCK.count}`, `${have}/${UNLOCK.count}` ], 'egg-lilly', !mOpen);

        if (mOpen && eggsReady) this.redDot(mb.c, unit);

        // 숲(뉴칼레도니아 숲): 메이팅 알이 처음 부화하면 열림 (기획서 10.21). 버튼 이름은 짧게 "숲", 여는 화면 제목은 "뉴칼레도니아 숲"
        const nOpen = forestOpen();

        ensureForestIcon(this);
        btn(unit, '숲', () =>
        {
            if (forestOpen()) openForest(this);
            else { sfx.no(); this.toast(`${FOREST.unlock.lockText} — 메이팅 알이 처음 부화하면 열려요`); }
        }, nOpen ? { bg: 0x2f5a2a, color: '#ffffff' } : dim,
        nOpen ? `버프 ${habitatList().filter((h) => h.tier > 0).length}/${MORPH_IDS.length}` : [ FOREST.unlock.lockText, '첫 해칭' ], 'nb-forest', !nOpen);

        // 꾸미기: 숲 첫 클리어에 열림 (기획서 10.2-1)
        const kOpen = decoOpen();

        btn(unit, '꾸미기', () =>
        {
            if (decoOpen()) openDeco(this);
            else { sfx.no(); this.toast(`${stageName0(DAILY.deco.unlockClear)} ${WAVES.totalWaves}웨이브를 클리어하면 열려요`); }
        }, kOpen ? { bg: 0x5a3a7a, color: '#ffffff' } : dim, kOpen ? `장식 ${DECO.filter((d) => decoOwned(d.id)).length}/${DECO.length}` : [ `${stageName0(DAILY.deco.unlockClear)} 클리어에 열림`, `${stageName0(DAILY.deco.unlockClear)} 클리어` ], 'nb-deco', !kOpen);
    }

    // 버튼 오른쪽 위 빨간 점 (받을 게 있음). 살짝 커졌다 작아짐
    redDot (c, w)
    {
        const d = this.add.graphics();

        d.fillStyle(C.edge).fillRect(-11, -11, 22, 22);
        d.fillStyle(0xff3b3b).fillRect(-8, -8, 16, 16);
        d.fillStyle(0xffb0a0).fillRect(-8, -8, 6, 4);
        d.setPosition(w - 8, 8);
        c.add(d);
        this.loopFx.push(d);
        this.tweens.add({ targets: d, scale: 1.25, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    // ---------- 출격: 스테이지 고르기 ----------
    openStages ()
    {
        const list = STAGES.stages;
        // 작은 화면(폰)은 글씨가 커서 카드를 크게 (글은 위에서부터 실제 높이만큼 쌓는다)
        const small = isSmall(this);
        const CW = small ? Math.min(420, Math.floor((this.L.W - 140) / list.length)) : 230;
        const CH = small ? 450 : 260;
        const CG = 20;
        const MW = CW * list.length + CG * (list.length - 1) + 64;
        const bh = tapSize(this, 56);
        const head = small ? bh + 34 : 96; // 카드 위 제목 줄
        const MH = small ? head + CH + 30 : CH + 180;
        const m = this.openModal(MW, MH);
        const c = m.c;

        this.text(c, m.x + 32, m.y + 24, '어디로 출격할까요?', 26, C.amb, { big: true });
        this.button(m.x + MW - 32 - 150, m.y + 18, 150, bh, '닫기', () => this.closeModal(), { parent: c, size: 18 });

        list.forEach((st, i) =>
        {
            const open = stageOpen(st.id); // 열리는 조건(stages.json unlock)을 채웠는지
            const x = m.x + 32 + i * (CW + CG);
            const y = m.y + head;
            const g = this.add.graphics();
            const col = num(st.color);

            c.add(g);
            g.fillStyle(C.edge).fillRect(x, y, CW, CH);
            g.fillStyle(open ? 0xffc04a : 0x5c4632).fillRect(x + 3, y + 3, CW - 6, CH - 6);
            g.fillStyle(col, open ? 1 : 0.35).fillRect(x + 7, y + 7, CW - 14, CH - 14);
            if (!open) g.fillStyle(0x000000, 0.45).fillRect(x + 7, y + 7, CW - 14, CH - 14);

            // 카드 글: 큰 화면은 예전 자리 그대로(at), 작은 화면은 위 글의 실제 높이만큼 내려서 쌓는다
            let ty = y + 30;
            const put = (at, str, size, color, opts = {}) =>
            {
                const t = this.text(c, x + CW / 2, small ? ty : y + at, str, size, color, { shadow: 0, align: 'center', wrap: CW - 24, ...opts }).setOrigin(0.5, 0);

                ty = t.y + t.height + 6;

                return t;
            };

            put(30, st.name, 34, open ? C.ink : '#8a7a66', { big: true, shadow: 2 });
            ty += small ? 6 : 0;
            put(80, st.desc, 14, open ? C.cream : '#8a7a66');
            // 벌레 체력·정산 보상 배수 (숲은 ×1이라 '기본')
            const mults = st.hpMult === 1 && st.rewardMult === 1 ? '기본 난이도' : `벌레 체력 ×${st.hpMult} · 보상 ×${st.rewardMult}`;

            put(102, mults, 13, open ? '#ffe9b0' : '#8a7a66');

            if (open)
            {
                // 최고 기록 = 끝까지 버틴 마지막 웨이브 (waveRecord, 모든 화면 같은 문구)
                put(124, `최고 ${waveRecord(stageBest(st.id))}`, 14, C.ink);
                put(146, !endlessOpen(st.id) ? '깨면 무한 모드가 열려요' : `무한 최고 ${waveRecord(endlessBest(st.id))}`, 14,
                    endlessOpen(st.id) ? '#ffe14a' : C.cream, { wrap: CW - 20 });
                const gb = tapSize(this, 64);

                this.button(x + 20, y + CH - 20 - gb, CW - 40, gb, '출발!', () => this.depart(st), {
                    parent: c, size: 22, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ]
                });
            }
            else
            {
                this.drawLock(g, x + CW / 2, small ? ty + 14 : y + 150);
                ty += 60;
                put(190, lockText(st), 14, C.cream);
                if (st.recLv) put(220, `권장 Lv.${st.recLv}`, 13, C.mut);

                // 잠긴 카드를 누르면 조건 알림
                const z = this.add.zone(x, y, CW, CH).setOrigin(0).setInteractive();

                z.on('pointerdown', () => { sfx.no(); this.toast(`${st.name}: ${lockText(st)}하면 열려요`); });
                c.add(z);
            }
        });
    }

    // 스테이지를 골랐을 때: 출발 준비가 열렸으면 준비 창, 아니면 바로 시작
    depart (st)
    {
        const go = (prep) => this.scene.start('Game', { stage: st.id, prep });

        if (!SV.prepOpen) { go(null); return; }

        openPrep(this, st, {}, { onStart: go, onBack: () => { this.closeModal(); this.openStages(); } });
    }

    // 자물쇠 그림(3배, art/uiArt.js 'lock'). g와 같은 곳(창 컨테이너)에 넣는다. 가운데 cx, 위 cy 근처
    drawLock (g, cx, cy)
    {
        const im = this.add.image(cx, cy + 3, 'lock').setScale(3);

        (g.parentContainer || this.ui).add(im);

        return im;
    }

    // 둥지 크레 그림 키: 부화한 크레면 개체 무늬 그림(만들어 두고), 아니면 도감 모프 그림
    // 옷을 입었거나 쓰다듬기 반응 칸(f = 'blink' 등)이면 도감 크레도 같은 코드로 그린 그림(옷 포함, 기획서 10.22)
    heroTex (st, f)
    {
        const v = nestCreView();

        if (!v) return heroKey(SV.morph, st, 0, f);
        if (typeof f === 'string') ensureCreMoods(this, v, st);
        else ensureCreArt(this, v, st);

        return creTexKey(v.id, st, f);
    }

    // ---------- 크레 움직임 (사육장 안) ----------
    // 가만히 숨쉬다가(통통 튀기) 가끔 좌우로 몇 걸음 걷거나, 나뭇가지에 올라가 잠깐 쉬고 내려온다.
    // 걸을 때는 대기0·대기1 그림을 번갈아 보여 주고 가는 쪽을 본다. 자리는 크레 그림 상자 안(글자 줄을 가리지 않음)
    heroLife ({ hx, floorY, sc, climb })
    {
        this.lifeArgs = { hx, floorY, sc, climb }; // 쓰다듬기 반응이 끝나면 다시 시작
        const img = this.heroImg;
        const sh = this.heroShadow;
        const st = stageIndex(SV.lv);
        const key = (f) => this.heroTex(st, f);
        const life = { timers: [], stepT: null };
        const later = (ms, fn) =>
        {
            life.timers = life.timers.filter((t) => t.getProgress() < 1);
            life.timers.push(this.time.delayedCall(ms, fn));
        };

        this.life = life;

        const bob = () =>
        {
            this.tweens.killTweensOf(img);
            img.setTexture(key(HERO_FRAME.idle0));
            this.tweens.add({ targets: img, y: img.y - 8, scaleY: sc * 1.04, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        };
        // 걷는 동안 그림 번갈아
        const steps = (on) =>
        {
            if (life.stepT) { life.stepT.remove(); life.stepT = null; }
            if (on) life.stepT = this.time.addEvent({ delay: 170, loop: true, callback: () => img.setTexture(key(img.texture.key === key(0) ? HERO_FRAME.idle1 : HERO_FRAME.idle0)) });
            else img.setTexture(key(HERO_FRAME.idle0));
        };
        const move = (tx, ty, angle, ms, done) =>
        {
            this.tweens.killTweensOf(img);
            img.setScale(sc).setFlipX(tx < img.x - 1);
            steps(true);
            this.tweens.add({ targets: img, x: tx, y: ty, angle, duration: ms, ease: 'Sine.easeInOut', onComplete: () => { steps(false); done(); } });
            this.tweens.add({ targets: sh, x: tx, alpha: ty < floorY - 4 ? 0.4 : 1, duration: ms, ease: 'Sine.easeInOut' });
        };
        const rest = () =>
        {
            img.setFlipX(false);
            bob();
            later(3500 + Math.random() * 4000, act);
        };
        const act = () =>
        {
            const onBranch = img.y < floorY - 4;

            if (onBranch) { move(hx, floorY, 0, 1300, rest); return; }
            if (climb && Math.random() < 0.35) { move(climb.x, climb.y, climb.angle, 1500, () => { img.setFlipX(false); bob(); later(3000 + Math.random() * 2500, act); }); return; }

            const tx = hx + (Math.abs(img.x - hx) > 10 ? 0 : (Math.random() < 0.5 ? -1 : 1) * (24 + Math.random() * 26));

            move(tx, floorY, 0, 1100 + Math.abs(tx - img.x) * 12, rest);
        };

        bob();
        later(2500 + Math.random() * 2000, act);
    }

    stopHeroLife ()
    {
        if (this.heroImg) this.tweens.killTweensOf(this.heroImg);
        if (this.heroShadow) this.tweens.killTweensOf(this.heroShadow);
        if (!this.life) return;
        for (const t of this.life.timers) t.remove();
        if (this.life.stepT) this.life.stepT.remove();
        this.life = null;
    }

    // ---------- 옷 · 쓰다듬기 · 이름 (기획서 10.22) ----------
    // 업적 옷을 새로 받았으면 알려 준다 (예전 저장에서 이미 이룬 업적도 처음 들어올 때 한 번)
    checkOutfitAchieve ()
    {
        const got = claimAchievements();

        if (!got.length || !this.scene.isActive()) return;
        sfx.lvl();
        this.toast(`새 옷을 받았어요! ${got.map((i) => `${i.name}(${OUTFITS.achieve[i.achieve].name})`).join(', ')}`);
    }

    openNameEdit ()
    {
        const v = nestCreView();

        if (!v) return;
        openNamePopup({
            current: customName(v.id),
            autoName: v.autoName,
            onSave: (n) =>
            {
                const saved = setName(v.id, n);

                this.draw();
                this.toast(saved ? `이름: ${saved}` : '원래 이름으로 돌아왔어요');
            }
        });
    }

    // 교감 줄: "교감 ♥♥♡♡♡ 2단계 · 오늘 3/10". 높이를 돌려준다. 쓰다듬으면 refreshBond()로 그 자리에서 바뀜
    drawBondLine (x, y, w)
    {
        const v = nestCreView();

        if (!v) return 0;
        ensureHeartTex(this);
        const hsc = this.small ? 3 : 2;
        const label = this.text(this.ui, x, y, '교감', 16, C.cream, { shadow: 0 });
        const cy = y + label.height / 2;
        const hearts = [];
        let hx = x + label.width + 10;

        for (let i = 0; i < BOND_MAX; i++)
        {
            const im = this.add.image(hx, cy, 'heart').setOrigin(0, 0.5).setScale(hsc);

            this.ui.add(im);
            hearts.push(im);
            hx += im.displayWidth + 2;
        }
        const t = this.text(this.ui, hx + 8, cy, '', 15, C.cream, { shadow: 0 }).setOrigin(0, 0.5);

        this.bondUi = { hearts, t, w: w - (hx + 8 - x) };
        this.refreshBond();

        return Math.max(label.height, hearts[0].displayHeight) + 2;
    }

    refreshBond ()
    {
        const v = nestCreView();
        const b = this.bondUi;

        if (!v || !b || !b.t.active) return;
        const lv = bondLv(v.id);
        const n = todayCount(v.id);

        b.hearts.forEach((im, i) => im.setTexture(i < lv ? 'heart' : 'heart-empty'));
        const next = bondToNext(v.id);
        const long = `${lv}단계 · 오늘 ${n}/${BOND.perDay}${next ? ` · 다음 단계까지 ${next}` : ' · 최고 단계!'}`;

        b.t.setText(long);
        if (b.t.width > b.w) b.t.setText(`${lv}단계 · 오늘 ${n}/${BOND.perDay}`);
    }

    // 크레 그림을 누르거나 문지르면 쓰다듬기. 문지르기는 BOND.rubPx만큼 끌 때마다 한 번 더
    setupPetting ()
    {
        const img = this.heroImg;

        img.setInteractive({ useHandCursor: true });
        let last = null;
        let dist = 0;

        img.on('pointerdown', (p) => { if (this.modal) return; last = { x: p.x, y: p.y }; dist = 0; this.petHero(); });
        img.on('pointermove', (p) =>
        {
            if (!last || !p.isDown || this.modal) return;
            dist += Math.hypot(p.x - last.x, p.y - last.y);
            last = { x: p.x, y: p.y };
            if (dist >= BOND.rubPx) { dist = 0; this.petHero(); }
        });
        const up = () => { last = null; };

        img.on('pointerup', up);
        img.on('pointerout', up);
    }

    // 하트 n개를 크레 머리 위에서 띄움
    hearts (n, big = false)
    {
        const img = this.heroImg;

        ensureHeartTex(this);
        const dir = img.flipX ? -1 : 1;
        const hx = img.x + dir * img.displayWidth * 0.28;
        const hy = img.y - img.displayHeight * 0.9;

        for (let i = 0; i < n; i++)
        {
            const h = this.add.image(hx + (Math.random() - 0.5) * 60, hy, 'heart').setScale(big ? 5 : 4);

            this.fx.add(h);
            this.tweens.add({
                targets: h, y: hy - 70 - Math.random() * 50, x: h.x + (Math.random() - 0.5) * 40, alpha: 0,
                delay: i * 90, duration: 900 + Math.random() * 300, ease: 'Sine.easeOut', onComplete: () => h.destroy()
            });
        }
    }

    // 크레 위 말풍선 글 (잠깐 떴다 사라짐)
    bubble (str)
    {
        const img = this.heroImg;
        const t = this.text(this.fx, img.x, img.y - img.displayHeight - 30, str, 18, '#ffe2a8', { shadow: 0, align: 'center' }).setOrigin(0.5, 1);

        t.setBackgroundColor('#1d150f').setPadding(12, 8, 12, 8);
        t.x = Math.max(PAD + t.width / 2 + 8, t.x);
        this.tweens.add({ targets: t, y: t.y - 16, alpha: { from: 1, to: 0 }, delay: 1300, duration: 500, onComplete: () => t.destroy() });
    }

    // 쓰다듬기 한 번: 교감 기록 + 반응(눈 감기 + 열린 반응 하나). 너무 자주 누르면 쉬고 싶어 함
    petHero ()
    {
        const v = nestCreView();
        const img = this.heroImg;

        if (!v || !img || !img.active || !this.lifeArgs) return;
        const r = pet(v.id);
        const { sc, floorY } = this.lifeArgs;
        const st = stageIndex(SV.lv);

        if (r.kind === 'stressed' || r.kind === 'rest')
        {
            // 고개를 돌리고(반대쪽을 봄) 잠깐 가만히
            if (r.kind === 'stressed') { sfx.no(); this.restTold = Date.now(); this.bubble('조금 쉬고 싶어 해요'); }
            else if (!this.restTold || Date.now() - this.restTold > 2500) { this.restTold = Date.now(); this.bubble('지금은 쉬는 중이에요'); }
            this.reactHero((done) =>
            {
                img.setTexture(this.heroTex(st, 0)).setFlipX(!img.flipX);
                this.tweens.add({ targets: img, x: img.x + (img.flipX ? -8 : 8), duration: 220, yoyo: true });
                this.time.delayedCall(1600, done);
            });

            return;
        }

        const lv = bondLv(v.id);
        const unlocked = reactions(v.id).filter((k) => k !== 'blink');
        const extra = unlocked.length ? unlocked[Math.floor(Math.random() * unlocked.length)] : null;

        this.hearts(r.kind === 'gain' ? (lv >= 4 ? 5 : 3) : 1, r.lvUp > 0);
        if (r.kind === 'full' && (!this.fullTold || Date.now() - this.fullTold > 4000)) { this.fullTold = Date.now(); this.bubble('오늘은 충분히 교감했어요'); }
        if (r.kind === 'gain') sfx.pet(); // 뽀용 (하트)
        this.refreshBond();

        this.reactHero((done) =>
        {
            const blink = () => { img.setTexture(this.heroTex(st, 'blink')); this.time.delayedCall(700, done); };

            img.setScale(sc);
            if (extra === 'wag')
            {
                let k = 0;
                const ev = this.time.addEvent({ delay: 140, repeat: 4, callback: () => { img.setTexture(this.heroTex(st, k++ % 2 ? 'wag1' : 'wag0')); if (k >= 5) { ev.remove(); blink(); } } });

                this.reactEv = ev;
            }
            else if (extra === 'hop')
            {
                img.setTexture(this.heroTex(st, 'blink'));
                this.tweens.add({ targets: img, y: img.y - 22, duration: 170, yoyo: true, ease: 'Quad.easeOut', onComplete: blink });
            }
            else if (extra === 'nuzzle')
            {
                img.setTexture(this.heroTex(st, 'blink'));
                this.tweens.add({ targets: img, angle: img.angle + (img.flipX ? 9 : -9), duration: 260, yoyo: true, repeat: 1, ease: 'Sine.easeInOut', onComplete: () => this.time.delayedCall(200, done) });
            }
            else if (extra === 'sparkle')
            {
                this.hearts(3, true);
                this.flash(0xffe0f0, 0.15);
                blink();
            }
            else blink();
        }, floorY);

        if (r.lvUp)
        {
            sfx.jackpot();
            this.flash(0xffc0d8, 0.3);
            const newReact = { wag: '꼬리 살랑', hop: '폴짝', nuzzle: '고개 비비기', sparkle: '반짝반짝' }[BOND.levels[r.lvUp - 1].react];

            this.time.delayedCall(300, () => this.toast(`교감 ${r.lvUp}단계!${newReact ? ` 새 반응: ${newReact}` : ''}${r.items.length ? ` · 새 옷: ${r.items.map((i) => i.name).join(', ')}` : ''}`));
        }
    }

    // 반응 하나를 돌린다: 걷기·숨쉬기를 멈추고 → play(done) → 끝나면 다시 사육장 움직임. 반응 중에 또 쓰다듬으면 앞 반응은 끊고 새로
    reactHero (play)
    {
        const img = this.heroImg;
        const { sc, floorY } = this.lifeArgs;

        this.stopHeroLife();
        if (this.reactEv) { this.reactEv.remove(); this.reactEv = null; }
        if (this.reactT) this.reactT.remove();
        this.tweens.killTweensOf(img);
        img.setScale(sc);
        if (img.y > floorY - 12) img.y = floorY; // 바닥에서 숨쉬던 중이면 바닥으로 (나뭇가지 위면 그대로)
        const token = {};

        this.reactToken = token;
        play(() =>
        {
            if (this.reactToken !== token || !img.active) return;
            this.reactToken = null;
            img.setTexture(this.heroTex(stageIndex(SV.lv), HERO_FRAME.idle0));
            this.heroLife(this.lifeArgs);
        });
        // 혹시 끝 신호가 안 와도 다시 움직이게
        this.reactT = this.time.delayedCall(3500, () =>
        {
            if (this.reactToken !== token || !img.active) return;
            this.reactToken = null;
            this.heroLife(this.lifeArgs);
        });
    }

    // ---------- 수집 보너스 소급 알림 ----------
    // 지금까지 키운 모프가 이미 도달한 성장 단계의 도장을 한 번에 받았을 때
    openRetro ()
    {
        const list = pendingRetro;
        const shown = list.slice(0, 8);
        const more = list.length - shown.length;
        const W = isSmall(this) ? 900 : 620; // 작은 화면은 글씨가 커서 넓게
        const mh = 210 + shown.length * 26 + (more > 0 ? 26 : 0);
        const m = this.openModal(W, mh);
        const below = (t, gap) => t.y + t.height + gap;
        let y = m.y + 22;

        clearRetro();
        sfx.lvl();
        // 글은 실제 높이만큼 차례로 쌓고(큰 화면은 예전 간격 그대로), 창 높이는 마지막에 맞춘다
        y = Math.max(y + 44, below(this.text(m.c, m.x + 28, y, '수집 보너스 획득!', 24, C.amb, { big: true }), 8));
        y = Math.max(y + 30, below(this.text(m.c, m.x + 28, y, '지금까지 키운 모프가 도달한 성장 단계만큼 도장을 받았어요.', 13, C.mut, { shadow: 0, wrap: W - 56 }), 8));

        for (const g of shown) y = Math.max(y + 26, below(this.text(m.c, m.x + 44, y, gainLine(g), 15, '#9be36b', { shadow: 0, wrap: W - 72 }), 4));
        if (more > 0) y = Math.max(y + 26, below(this.text(m.c, m.x + 44, y, `그 밖에 ${more}개 더`, 13, C.mut, { shadow: 0 }), 4));

        const tt = this.text(m.c, m.x + 28, y + 6, `지금 합계: ${totalsLine()}`, 14, C.ink, { shadow: 0, wrap: W - 56 });
        const bh = tapSize(this, 48);
        const by = Math.max(m.y + mh - 64, below(tt, 14));

        this.button(m.x + W - 168, by, 140, bh, '좋아요', () => this.closeModal(), { parent: m.c, size: 16, color: '#2a1700', bg: 0xffc04a });
        if (by + bh + 16 > m.y + mh) this.fitModal(m, by + bh + 16 - m.y);
    }

    // ---------- 알림 (아래 버튼 줄 바로 위에 잠깐 떴다 사라짐) ----------
    // 예전에는 화면 가운데(높이 45%)라서 크레 판의 경험치 막대·교감 줄을 덮었다 → 버튼 줄 위로 옮김.
    // 바탕 상자는 글자 크기에 맞춰 따로 그린다(글이 길면 줄을 바꾸고, 상자는 가장 긴 줄 폭 + 여백)
    buildToast ()
    {
        this.toastBox = this.add.graphics();
        this.toastText = this.text(this.toastLayer, 0, 0, '', 26, C.amb, { big: true, align: 'center' }).setOrigin(0.5);
        this.toastLayer.addAt(this.toastBox, 0);
        this.toastBox.setAlpha(0);
        this.toastText.setAlpha(0);
    }

    toast (str)
    {
        const t = this.toastText;
        const box = this.toastBox;
        const at = this.toastAt || { x: this.L.W / 2, bottom: sceneH(this) * 0.6, maxW: this.L.W - 80 };
        const PX = 24;
        const PY = 14;

        t.setWordWrapWidth(null);
        t.setText(str);
        if (t.width > at.maxW - PX * 2) t.setWordWrapWidth(at.maxW - PX * 2, true);

        const bw = Math.ceil(t.width) + PX * 2;
        const bh = Math.ceil(t.height) + PY * 2;
        const y0 = at.mid !== undefined && !this.modal ? at.mid + 6 : at.bottom - bh / 2; // 떠오르며 12 올라가니 끝날 때 가운데보다 조금 위

        box.clear();
        box.fillStyle(0x0b0705, 0.94).fillRect(-bw / 2, -bh / 2, bw, bh);
        box.lineStyle(3, 0x5c4632, 1).strokeRect(-bw / 2, -bh / 2, bw, bh);
        t.x = at.x;
        box.x = at.x;
        this.tweens.killTweensOf(t);
        this.tweens.addCounter({
            from: 0,
            to: 1,
            duration: 1500,
            onUpdate: (tw) =>
            {
                const p = tw.getValue();
                const a = along(p, [ [ 0, 0 ], [ 0.1, 1 ], [ 0.8, 1 ], [ 1, 0 ] ]);

                t.setAlpha(a);
                box.setAlpha(a);
                t.y = y0 - along(p, [ [ 0, 0 ], [ 0.1, 6 ], [ 1, 12 ] ]);
                box.y = t.y;
            }
        });
    }
}

Object.assign(Nest.prototype, UI_KIT);
