import { Scene } from 'phaser';

// 게임 씬: 지금은 자리만 잡아 둔 빈 화면이다.
export class Game extends Scene
{
    constructor ()
    {
        super('Game');
    }

    create ()
    {
        const { width, height } = this.scale;

        this.add.text(width / 2, height / 2, '게임 화면', {
            fontFamily: 'sans-serif', fontSize: 48, color: '#ffffff'
        }).setOrigin(0.5);
    }
}
