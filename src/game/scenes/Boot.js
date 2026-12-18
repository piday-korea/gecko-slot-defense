import { Scene } from 'phaser';
import { loadFonts } from '../fonts';
import { loadUiArt, registerUiTextures } from '../art/uiArt';
import { loadMorphSheets, registerMorphTextures } from '../art/morphArt';
import { loadDealerArt, registerDealerTextures } from '../art/dealerArt';
import { loadBugArt, registerBugTextures } from '../art/bugArt';
import { loadDragonArt, registerDragonTextures } from '../art/dragonArt';
import { loadPromo } from './promo';

// 로딩 씬: 그림·글꼴을 준비하는 동안 진행 막대를 보여 주고, 끝나면 제목 화면으로 간다.
export class Boot extends Scene
{
    constructor ()
    {
        super('Boot');
    }

    preload ()
    {
        const { width, height } = this.scale;
        const barWidth = 468;

        this.add.rectangle(width / 2, height / 2, barWidth, 32).setStrokeStyle(1, 0xffffff);
        const bar = this.add.rectangle(width / 2 - barWidth / 2 + 4, height / 2, 4, 28, 0xffffff).setOrigin(0, 0.5);

        this.load.on('progress', (progress) => {
            bar.width = 4 + (barWidth - 8) * progress;
        });

        // 그림 파일: 홍보 배너(타이틀·둥지 아래쪽, promo.js). 파일이 없으면 배너만 빠진다
        loadPromo(this);
        // 크레 그림 시트(모프 14종, public/sprites/hero/)
        loadMorphSheets(this);
        // 딜러 그림 시트(16종, public/sprites/dealers/)와 슬롯 심볼(public/sprites/symbols/)
        loadDealerArt(this);
        // 벌레 그림 시트(public/sprites/bugs/), 먹이 심볼, 스테이지 배경(public/sprites/stages/)
        loadBugArt(this);
        // 아이콘·둥지 사육장·꾸미기·카드 테두리·타이틀 조각(public/sprites/ui/ui.png)
        loadUiArt(this);
        // 하늘의 용(public/sprites/dragon/)
        loadDragonArt(this);
    }

    create ()
    {
        // 도트 그림을 텍스처로 만들고, 글꼴이 준비되면 제목 화면으로 간다.
        registerUiTextures(this);
        registerMorphTextures(this);
        registerDealerTextures(this);
        registerBugTextures(this);
        registerDragonTextures(this);
        loadFonts().then(() => this.scene.start('Title'));
    }
}
