import { AUTO, Game, Scale } from 'phaser';
import { Boot } from './scenes/Boot';
import { Title } from './scenes/Title';
import { Nest } from './scenes/Nest';
import { Game as GameScene } from './scenes/Game';
import { setupScreen, attachGame, showA2hsGuide } from './screen';

// 게임 설정 안내: https://docs.phaser.io/api-documentation/typedef/types-core#gameconfig
const config = {
    type: AUTO,
    width: 1280,
    height: 720,
    parent: 'game-container',
    backgroundColor: '#1d2b1f',
    pixelArt: true,
    // 높이 720은 그대로, 화면이 더 넓으면 가로를 늘려 꽉 채운다(EXPAND).
    // 가로가 늘어나는 한도(21:9)와 노치·홈바 피하기는 screen.js와 index.html이 맡는다.
    scale: {
        mode: Scale.EXPAND,
        autoCenter: Scale.CENTER_BOTH
    },
    scene: [
        Boot,
        Title,
        Nest,
        GameScene
    ]
};

const StartGame = (parent) => {
    setupScreen();

    const game = new Game({ ...config, parent });

    attachGame(game);
    showA2hsGuide();

    return game;
};

export default StartGame;
