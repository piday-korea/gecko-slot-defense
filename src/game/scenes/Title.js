import { Scene } from 'phaser';
import { tryFullscreen } from '../screen';
import { SV } from '../save';
import { UI_KIT, C, clearLayer, fs, tapSize, isSmall } from './uiKit';
import { FONT, FONT_BIG } from '../fonts';
import { heroKey, HERO_FRAME } from '../art/morphArt';
import { PROMO, linkButtons } from './promo';
import { autoOpenBanners, isBannerOpen } from '../bannerPopup';
import { openExport, openImport, isSavePopupOpen, closeSavePopup } from '../savePopup';
import { takeTransferDone } from '../saveTransfer';
import { settings, setAdSound, adTotal, nextAdOutfit } from '../../ads/adLimits';

// 제목 화면: 아무 곳이나 탭(또는 클릭)하면 둥지로 넘어간다.
// 단, 한 판도 안 해 본 첫 실행은 바로 숲 1판(맛보기)으로 들어가고, 그 판이 끝나면 둥지로 간다(기획서 10.1).
// 폰(터치)에서는 이 첫 탭 때 전체 화면 + 가로 고정을 시도한다(안드로이드 크롬).
// 아래쪽: [블로그] [인스타그램] 버튼(promo.js), 맨 아래 작은 글씨로 "개발자: k.pi_day".
// 버튼을 누르면 시작하지 않는다(버튼은 링크만 새 탭으로 연다).
// 들어오면 홍보·광고 배너 팝업이 한 번 뜬다(bannerPopup.js). 팝업이 떠 있는 동안에는 시작하지 않는다.
// 가운데: "크레 슬롯 디펜스" 글자 아래에 크레(노멀 성체) 도트 그림을 크게(숨쉬기 동작), 코르크 받침 위에.
// 오른쪽 위: [저장 내보내기] [저장 불러오기] (다른 기기로 진행도 옮기기, savePopup.js). 판 밖인 이 화면에서만 연다.
// 왼쪽 위: [설정] (광고 영상 소리 기본 켜기, 기획서 10.23).
// 불러오기·되돌리기를 하면 게임이 새로 시작되고, 이 화면에서 결과를 알려 주는 불러오기 창이 다시 뜬다(그때는 배너 팝업을 띄우지 않음).
// 뒤에는 흐린 슬롯 릴(title-reels)과 몰려오는 벌레 실루엣(art/uiArt.js, art/bugArt.js 그림).
export class Title extends Scene
{
    constructor ()
    {
        super('Title');
    }

    create ()
    {
        // 뒤 그림: 흐린 슬롯 릴 + 벌레 실루엣(오른쪽에서 몰려옴)
        const reels = this.add.image(0, 0, 'title-reels').setScale(4).setAlpha(0.32);
        const BUGS = [ [ 'stag', 4, 0.2 ], [ 'cri', 2, 0.24 ], [ 'mw', 2, 0.2 ], [ 'man', 4, 0.16 ], [ 'cri', 2, 0.18 ], [ 'wasp', 2, 0.2 ] ];
        const bugs = BUGS.map(([ id, sc, a ]) => this.add.image(0, 0, 'bugsil-' + id).setScale(sc).setAlpha(a).setOrigin(0.5, 1));

        // 크레(노멀 성체) + 코르크 받침
        const HERO_SC = 8;
        const perch = this.add.image(0, 0, 'title-perch').setScale(4).setOrigin(0.5, 0);
        const hero = this.add.image(0, 0, heroKey('normal', 3, 0, HERO_FRAME.idle0)).setScale(HERO_SC).setOrigin(0.5, 1);
        let breath = 0;

        this.time.addEvent({ delay: 520, loop: true, callback: () => { breath ^= 1; hero.setTexture(heroKey('normal', 3, 0, breath ? HERO_FRAME.idle1 : HERO_FRAME.idle0)); } });

        const title = this.add.text(0, 0, '크레 슬롯 디펜스', {
            fontFamily: FONT_BIG, fontSize: fs(this, 76), color: '#ffc04a',
            stroke: '#3a1d00', strokeThickness: 10,
            shadow: { offsetX: 0, offsetY: 6, color: '#120a06', fill: true, stroke: true }
        }).setOrigin(0.5);

        const hint = this.add.text(0, 0, '화면을 탭하면 시작', {
            fontFamily: FONT, fontSize: fs(this, 30), color: '#ffe08a', stroke: '#120a06', strokeThickness: 6
        }).setOrigin(0.5);

        const credit = this.add.text(0, 0, PROMO.creditLine, {
            fontFamily: FONT, fontSize: `${fs(this, 14)}px`, color: C.mut
        }).setOrigin(0.5, 1);

        // 홍보 칸(링크 버튼). 화면 가로가 바뀌면 다시 그린다
        this.modal = null;
        this.ui = this.add.layer();
        this.modalLayer = this.add.layer(); // [설정] 창
        // 창의 [닫기]를 뗀 그 손가락이 "탭하면 시작"으로 이어지지 않게 닫은 시각을 남긴다
        this.onModalClosed = () => { this.modalShutT = this.time.now; };
        this.L = { W: this.scale.width };

        // 화면 가로가 바뀌어도 가운데에
        const place = () =>
        {
            const { width, height } = this.scale;

            this.L.W = width;
            const cx = width / 2;
            const feet = height / 2 + 105; // 크레 발 높이

            title.setPosition(cx, 112);
            reels.setPosition(cx, feet - 110);
            hero.setPosition(cx, feet);
            perch.setPosition(cx, feet - 8);
            // 벌레: 오른쪽 길(받침 높이)과 위아래 줄에 흩어져 왼쪽(크레)을 향해
            const spots = [ [ 0.79, feet + 20 ], [ 0.9, feet + 10 ], [ 0.72, feet + 70 ], [ 0.14, feet - 150 ], [ 0.86, feet - 140 ], [ 0.2, feet + 60 ] ];

            bugs.forEach((b, i) => b.setPosition(Math.round(width * spots[i][0]), spots[i][1]));
            hint.setPosition(cx, feet + 92);
            credit.setPosition(width / 2, height - 10);
            this.drawPromo(width, height);
        };

        place();
        this.scale.on('resize', place);
        this.events.once('shutdown', () => this.scale.off('resize', place));

        // 저장 옮기기 창은 화면을 떠날 때 입력칸까지 확실히 없앤다
        this.events.once('shutdown', closeSavePopup);

        const done = takeTransferDone(); // 방금 저장을 불러오거나 되돌려서 새로 시작했는지

        if (done) openImport(done);
        else autoOpenBanners(this.game); // 배너 팝업 (오늘 하루 보지 않기를 했으면 안 뜸)

        this.tweens.add({ targets: hint, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });

        // 손가락을 뗄 때 시작: 브라우저는 이때만 전체 화면을 허락한다
        // (배너·버튼 위에서 뗀 손가락은 시작으로 치지 않는다)
        let started = false;

        this.input.on('pointerup', (pointer, over) => {
            if (started || over.length || this.modal || isBannerOpen() || isSavePopupOpen()) return;
            if (this.time.now - (this.modalShutT ?? -1e9) < 300) return;
            started = true;
            if (pointer.wasTouch) tryFullscreen(this);
            this.scene.start(SV.runs > 0 ? 'Nest' : 'Game');
        });
    }

    // 아래쪽 가운데: [블로그] [인스타그램], 그 밑에 개발자 글씨 (배너 그림은 팝업으로 옮김) + 오른쪽 위 저장 옮기기 버튼
    drawPromo (width, height)
    {
        clearLayer(this.ui);

        // 버튼 높이·폭은 손가락 크기와 글자 폭에 맞춘다 (폰에서 글씨가 커져도 넘치지 않게)
        const BH = tapSize(this, 48); // 버튼 높이 (손가락으로 누르기 쉽게)
        const BW = Math.max(320, (this.textW('인스타그램', 17) + 32) * 2 + 8); // 버튼 줄 폭
        const by = height - 10 - fs(this, 14) - 10 - BH; // 맨 아래 개발자 글씨 위

        linkButtons(this, this.ui, Math.round((width - BW) / 2), by, BW, BH, { size: 17 });

        // 오른쪽 위: 저장 옮기기 (손가락으로 누르기 쉬운 크기)
        const SW = Math.max(196, this.textW('저장 불러오기', 19) + 28);
        const SH = tapSize(this, 60);
        const sx = width - 16 - SW * 2 - 10;

        this.button(sx, 16, SW, SH, '저장 내보내기', () => openExport(), { size: 19, up: true });
        this.button(sx + SW + 10, 16, SW, SH, '저장 불러오기', () => openImport(), { size: 19, up: true });

        // 왼쪽 위: [설정]
        this.button(16, 16, Math.max(120, this.textW('설정', 19) + 48), SH, '설정', () => this.openSettings(), { size: 19, up: true });
    }

    // [설정] 창: 광고 영상 소리 기본 켜기 (기획서 10.23). 저장은 SV.settings (저장 코드에도 담김)
    openSettings ()
    {
        if (this.modal || isBannerOpen() || isSavePopupOpen()) return;
        const small = isSmall(this);
        const MW = small ? Math.min(this.L.W - 40, 900) : 640;
        const m = this.openModal(MW, 400);
        const c = m.c;
        const x0 = m.x + 32;
        const bh = tapSize(this, 56);
        let y = m.y + 26;

        y += this.text(c, x0, y, '설정', 28, C.amb, { big: true }).height + 18;

        // 광고 영상 소리 기본 켜기 [켬/끔]
        const tw = Math.max(130, this.textW('켜짐', 18) + 60);
        const lt = this.text(c, x0, y, '광고 영상 소리 기본 켜기', 19, C.ink, { shadow: 0, wrap: MW - 64 - tw - 20 });
        const draw = () => tb.setLabel(settings().adSound ? '켜짐' : '꺼짐');
        const tb = this.button(m.x + MW - 32 - tw, y + Math.min(0, (lt.height - bh) / 2), tw, bh, '', () =>
        {
            setAdSound(!settings().adSound);
            draw();
        }, { parent: c, size: 18, up: true });

        draw();
        y += Math.max(lt.height, bh) + 10;
        y += this.text(c, x0, y, '켜 두면 광고 영상이 소리와 함께 시작해요(브라우저가 막으면 소리 없이 시작). 영상 화면 오른쪽 위에서 언제든 켜고 끌 수 있어요.', 14, C.mut, { shadow: 0, wrap: MW - 64 }).height + 16;

        // 광고 누적 시청 수 + 다음 광고 옷
        const nx = nextAdOutfit();

        y += this.text(c, x0, y, `광고를 끝까지 본 횟수 ${adTotal()}회${nx ? ` · 다음 옷 "${nx.item.name}"까지 ${nx.left}회` : ' · 광고 옷을 모두 받았어요'}`, 15, C.cream, { shadow: 0, wrap: MW - 64 }).height + 20;

        this.fitModal(m, y + bh + 26 - m.y);
        this.button(m.x + MW - 32 - 160, m.y + m.h - 26 - bh, 160, bh, '닫기', () => this.closeModal(), { parent: c, size: 18, up: true });
    }
}

Object.assign(Title.prototype, UI_KIT);
