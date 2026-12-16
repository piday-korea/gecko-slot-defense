import { Scene } from 'phaser';
import { tryFullscreen } from '../screen';
import { SV } from '../save';
import { UI_KIT, C } from './uiKit';
import { FONT } from '../fonts';
import { PROMO, bannerImage, linkButtons } from './promo';

// 제목 화면: 아무 곳이나 탭(또는 클릭)하면 둥지로 넘어간다.
// 단, 한 판도 안 해 본 첫 실행은 바로 숲 1판(맛보기)으로 들어가고, 그 판이 끝나면 둥지로 간다(기획서 10.1).
// 폰(터치)에서는 이 첫 탭 때 전체 화면 + 가로 고정을 시도한다(안드로이드 크롬).
// 아래쪽: 홍보 배너 + [블로그] [인스타그램] 버튼(promo.js), 맨 아래 작은 글씨로 "개발자: k.pi_day".
// 버튼·배너를 누르면 시작하지 않는다(버튼은 링크만 새 탭으로 연다).
export class Title extends Scene
{
    constructor ()
    {
        super('Title');
    }

    create ()
    {
        const title = this.add.text(0, 0, '크레 슬롯 디펜스', {
            fontFamily: 'sans-serif', fontSize: 72, fontStyle: 'bold', color: '#ffffff',
            stroke: '#000000', strokeThickness: 8
        }).setOrigin(0.5);

        const hint = this.add.text(0, 0, '화면을 탭하면 시작', {
            fontFamily: 'sans-serif', fontSize: 32, color: '#ffe08a'
        }).setOrigin(0.5);

        const credit = this.add.text(0, 0, PROMO.creditLine, {
            fontFamily: FONT, fontSize: '14px', color: C.mut
        }).setOrigin(0.5, 1);

        // 홍보 칸(배너 + 링크 버튼). 화면 가로가 바뀌면 다시 그린다
        this.modal = null;
        this.ui = this.add.layer();
        this.L = { W: this.scale.width };

        // 화면 가로가 바뀌어도 가운데에
        const place = () =>
        {
            const { width, height } = this.scale;

            this.L.W = width;
            title.setPosition(width / 2, height / 2 - 100);
            hint.setPosition(width / 2, height / 2 + 10);
            credit.setPosition(width / 2, height - 10);
            this.drawPromo(width, height);
        };

        place();
        this.scale.on('resize', place);
        this.events.once('shutdown', () => this.scale.off('resize', place));

        this.tweens.add({ targets: hint, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });

        // 손가락을 뗄 때 시작: 브라우저는 이때만 전체 화면을 허락한다
        // (배너·버튼 위에서 뗀 손가락은 시작으로 치지 않는다)
        let started = false;

        this.input.on('pointerup', (pointer, over) => {
            if (started || over.length) return;
            started = true;
            if (pointer.wasTouch) tryFullscreen(this);
            this.scene.start(SV.runs > 0 ? 'Nest' : 'Game');
        });
    }

    // 아래쪽 가운데: 배너(있으면) 위, [블로그] [인스타그램] 아래, 그 밑에 개발자 글씨
    drawPromo (width, height)
    {
        this.ui.removeAll(true);

        const BW = 320; // 버튼 줄 폭
        const BH = 48; // 버튼 높이 (손가락으로 누르기 쉽게)
        const by = height - 34 - BH;
        const top = height / 2 + 50; // "화면을 탭하면 시작" 글자 아래부터
        const img = bannerImage(this, this.ui, 0, 0, 360, Math.min(150, by - 10 - top));

        if (img)
        {
            img.setPosition(Math.round((width - img.displayWidth) / 2), by - 10 - img.displayHeight);
            img.setInteractive(); // 배너를 눌러도 시작되지 않게 (손가락 받기만)
        }

        linkButtons(this, this.ui, Math.round((width - BW) / 2), by, BW, BH, { size: 17 });
    }
}

Object.assign(Title.prototype, UI_KIT);
