import { AUTO, Game, Scale } from 'phaser';
import { Boot } from './scenes/Boot';
import { Title } from './scenes/Title';
import { Game as GameScene } from './scenes/Game';

// 게임 설정 안내: https://docs.phaser.io/api-documentation/typedef/types-core#gameconfig
const config = {
    type: AUTO,
    width: 1280,
    height: 720,
    parent: 'game-container',
    backgroundColor: '#1d2b1f',
    pixelArt: true,
    scale: {
        mode: Scale.FIT,
        autoCenter: Scale.CENTER_BOTH
    },
    scene: [
        Boot,
        Title,
        GameScene
    ]
};

const StartGame = (parent) => {
    return new Game({ ...config, parent });
};

export default StartGame;
