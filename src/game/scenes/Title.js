import { Scene } from 'phaser';

// 제목 화면: 아무 곳이나 탭(또는 클릭)하면 게임 화면으로 넘어간다.
export class Title extends Scene
{
    constructor ()
    {
        super('Title');
    }

    create ()
    {
        const { width, height } = this.scale;

        this.add.text(width / 2, height / 2 - 60, '크레 슬롯 디펜스', {
            fontFamily: 'sans-serif', fontSize: 72, fontStyle: 'bold', color: '#ffffff',
            stroke: '#000000', strokeThickness: 8
        }).setOrigin(0.5);

        const hint = this.add.text(width / 2, height / 2 + 80, '화면을 탭하면 시작', {
            fontFamily: 'sans-serif', fontSize: 32, color: '#ffe08a'
        }).setOrigin(0.5);

        this.tweens.add({ targets: hint, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });

        this.input.once('pointerdown', () => {
            this.scene.start('Game');
        });
    }
}
