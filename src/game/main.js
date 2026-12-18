import { AUTO, Game, Scale } from 'phaser';
import { Boot } from './scenes/Boot';
import { Title } from './scenes/Title';
import { Nest } from './scenes/Nest';
import { Game as GameScene } from './scenes/Game';
import { setupScreen, attachGame, showA2hsGuide } from './screen';
import { startSeenClock } from './daily/dailyLogic';
import { settleLeftRun } from './battle/battle';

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
    startSeenClock(); // 오프라인 보상용: 게임이 켜져 있는 시간을 남김 (기획서 10.8)
    settleLeftRun(); // 지난번에 판 도중 페이지를 떠났으면 그때까지의 보상을 정산 (둥지 화면이 한 번 알려 줌)

    const game = new Game({ ...config, parent });

    attachGame(game);
    showA2hsGuide();

    return game;
};

export default StartGame;
