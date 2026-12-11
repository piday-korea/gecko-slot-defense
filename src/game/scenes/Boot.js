import { Scene } from 'phaser';
import { loadFonts } from '../fonts';
import { registerTextures } from '../art/pixelArt';
import { registerMorphTextures } from '../art/morphArt';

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

        // 나중에 여기에서 this.load.image(...) 등으로 그림·소리를 불러온다.
    }

    create ()
    {
        // 도트 그림을 텍스처로 만들고, 글꼴이 준비되면 제목 화면으로 간다.
        registerTextures(this);
        registerMorphTextures(this);
        loadFonts().then(() => this.scene.start('Title'));
    }
}
