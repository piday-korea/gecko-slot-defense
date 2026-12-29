import { AUTO, Game, Scale } from 'phaser';
import { Boot } from './scenes/Boot';
import { Title } from './scenes/Title';
import { Nest } from './scenes/Nest';
import { Game as GameScene } from './scenes/Game';
import { setupScreen, attachGame, showA2hsGuide, currentGameSize } from './screen';
import { startSeenClock } from './daily/dailyLogic';
import { settleLeftRun } from './battle/battle';
import { setAdGame, setAdTestSkip } from '../ads/adService';
import { resetAdDay, claimAdOutfits } from '../ads/adLimits';
import { saveSV } from './save';
import { setupAudio } from './audio/audioCore';
import { setupCloud } from './cloud/cloudUi';

// 게임 설정 안내: https://docs.phaser.io/api-documentation/typedef/types-core#gameconfig
const config = {
    type: AUTO,
    width: 1280,
    height: 720,
    parent: 'game-container',
    backgroundColor: '#1d2b1f',
    pixelArt: true,
    // 소리는 Phaser 소리 기능 대신 audio/audioCore.js가 직접 만든다(음원 파일 없이 코드로, 기획서 10.24)
    audio: { noAudio: true },
    // 게임 크기(정수)는 screen.js가 화면 비율에 맞춰 정하고(16:9보다 넓으면 가로, 좁으면 세로를 늘림),
    // 그 크기를 칸에 꼭 맞게 확대·축소한다(FIT). 노치·홈바 피하기는 screen.js와 index.html이 맡는다.
    scale: {
        mode: Scale.FIT,
        autoCenter: Scale.CENTER_BOTH,
        autoRound: true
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
    setupAudio(); // 첫 터치에 소리 켜기 · 탭을 바꾸면 소리 멈춤 (기획서 10.24)
    startSeenClock(); // 오프라인 보상용: 게임이 켜져 있는 시간을 남김 (기획서 10.8)
    settleLeftRun(); // 지난번에 판 도중 페이지를 떠났으면 그때까지의 보상을 정산 (둥지 화면이 한 번 알려 줌)

    const { w, h } = currentGameSize();
    const game = new Game({ ...config, width: w, height: h, parent });

    attachGame(game);
    setAdGame(game); // 보상형 광고(src/ads/adService.js)가 영상을 보는 동안 게임을 멈출 때 씀
    if (claimAdOutfits().length) saveSV(); // 누적 시청 수로 받을 광고 옷이 남아 있으면 (예전 저장·불러온 저장)

    // 확인용 주소 ?test=ads (개발 화면에서만): 광고 하루 횟수를 초기화 + 영상 화면에 [영상 건너뛰기(확인용)] 버튼.
    // 새로고침할 때마다 다시 초기화되도록 주소에 남겨 둔다
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).get('test') === 'ads')
    {
        resetAdDay();
        setAdTestSkip(true);
    }

    if (import.meta.env.DEV) window.__game = game; // 개발 화면에서만: 화면 크기별 확인 도구가 씬을 열 때 쓴다
    setupCloud(game); // 구글 계정 저장 연동 (기획서 10.25)
    showA2hsGuide();

    return game;
};

export default StartGame;
