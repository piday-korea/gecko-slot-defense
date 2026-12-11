import { Scene } from 'phaser';
import { tryFullscreen } from '../screen';
import { SV } from '../save';

// 제목 화면: 아무 곳이나 탭(또는 클릭)하면 둥지로 넘어간다.
// 단, 한 판도 안 해 본 첫 실행은 바로 숲 1판(맛보기)으로 들어가고, 그 판이 끝나면 둥지로 간다(기획서 10.1).
// 폰(터치)에서는 이 첫 탭 때 전체 화면 + 가로 고정을 시도한다(안드로이드 크롬).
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

        // 화면 가로가 바뀌어도 가운데에
        const place = () =>
        {
            const { width, height } = this.scale;

            title.setPosition(width / 2, height / 2 - 60);
            hint.setPosition(width / 2, height / 2 + 80);
        };

        place();
        this.scale.on('resize', place);
        this.events.once('shutdown', () => this.scale.off('resize', place));

        this.tweens.add({ targets: hint, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });

        // 손가락을 뗄 때 시작: 브라우저는 이때만 전체 화면을 허락한다
        this.input.once('pointerup', (pointer) => {
            if (pointer.wasTouch) tryFullscreen(this);
            this.scene.start(SV.runs > 0 ? 'Nest' : 'Game');
        });
    }
}
