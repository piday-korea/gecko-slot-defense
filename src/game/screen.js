// 폰 화면 맞추기: 게임 칸 크기 정하기, 전체 화면, 아이폰 "홈 화면에 추가" 안내, 세로일 때 멈춤.
// 게임 크기(게임 좌표)는 화면 비율에 따라 정한다. 늘 정수로 맞춰서 도트 그림이 흐려지거나 1픽셀씩 어긋나지 않게 한다.
//  - 16:9보다 넓은 화면(폰·PC 와이드): 높이 720, 가로 1280(16:9) ~ 1680(21:9). 늘어난 가로는 오른쪽 전장이 받는다.
//  - 16:9보다 좁은 화면(태블릿 4:3 등): 가로 1280, 높이 720 ~ 960(4:3). 늘어난 높이는 각 화면이 판을 길게 늘여 채운다.
// 4:3 ~ 21:9 안이면 빈칸 없이 꽉 차고, 그보다 더 길쭉한 화면만 남는 쪽에 바탕색 여백이 생긴다.
// 노치·홈바(안전 영역)는 index.html의 #safe 여백이 피해 주고, 게임은 그 안에서만 그린다.

export const BASE_W = 1280;
export const BASE_H = 720;
const MAX_W = 1680; // 21:9
const MAX_H = 960; // 4:3
const MIN_ASPECT = BASE_W / MAX_H; // 4:3. 이보다 좁으면 위아래에 여백
const MAX_ASPECT = MAX_W / BASE_H; // 21:9. 이보다 넓으면 양옆에 여백
const A2HS_KEY = 'gecko-slot-defense-a2hs'; // 아이폰 안내를 본 적 있는지 (게임 저장과 따로)

let game = null;

// 아이폰·아이패드인지 (아이패드는 PC처럼 보이는 경우도 있어 터치로 한 번 더 확인)
export const isIOS = () =>
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// 홈 화면에 추가한 앱으로 실행 중인지
export const isStandalone = () =>
    window.navigator.standalone === true ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: standalone)').matches;

// 화면(창)이 세로로 길쭉한지. 예전에는 터치 폰만 봤는데(pointer: coarse), 터치로 안 잡히는 기기·PC 창을 세로로 줄이면
// 안내 없이 게임이 세로 크기로 바뀌며 찌그러져 보였다 → 창 비율만 본다 (index.html #rotate 안내와 같은 조건)
const portraitQuery = window.matchMedia('(orientation: portrait)');

// 화면(칸) 비율에 맞는 게임 크기(정수). 16:9보다 넓으면 가로를, 좁으면 세로를 늘린다
export function gameSizeFor (w, h)
{
    const a = Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, w / h));

    if (a >= BASE_W / BASE_H) return { w: Math.min(MAX_W, Math.round(BASE_H * a)), h: BASE_H };

    return { w: BASE_W, h: Math.min(MAX_H, Math.round(BASE_W / a)) };
}

let size = { w: BASE_W, h: BASE_H }; // 지금 게임 크기 (main.js가 처음 만들 때 읽음)

export const currentGameSize = () => ({ ...size });

// #safe(안전 영역 안) 크기를 재서 #game-container 크기와 게임 크기를 정한다
function fitContainer ()
{
    const safe = document.getElementById('safe');
    const box = document.getElementById('game-container');

    if (!safe || !box) return;

    const cs = getComputedStyle(safe);
    const w = Math.floor(safe.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
    const h = Math.floor(safe.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom));

    if (w <= 0 || h <= 0) return;
    // 세로인 동안은 "가로로 돌려 주세요" 안내가 덮고 있으니 게임 크기를 바꾸지 않는다(가로로 돌아오면 다시 맞춤)
    if (game && portraitQuery.matches) return;

    let bw = w;
    let bh = h;

    if (w / h > MAX_ASPECT) bw = Math.round(h * MAX_ASPECT);
    else if (w / h < MIN_ASPECT) bh = Math.round(w / MIN_ASPECT);

    box.style.width = `${bw}px`;
    box.style.height = `${bh}px`;

    size = gameSizeFor(bw, bh);

    if (!game) return;

    const gs = game.scale.gameSize;

    if (gs.width !== size.w || gs.height !== size.h) game.scale.setGameSize(size.w, size.h);
    else game.scale.refresh();
}

// 세로가 되면 판(Game)을 잠깐 멈추고, 가로로 돌아오면 이어서 (안내 화면 뒤에서 곤충이 오지 않게)
function onOrientation ()
{
    if (!game) return;

    const sm = game.scene;

    if (portraitQuery.matches)
    {
        if (sm.isActive('Game')) { sm.pause('Game'); game.portraitPaused = true; }
    }
    else if (game.portraitPaused)
    {
        game.portraitPaused = false;
        if (sm.isPaused('Game')) sm.resume('Game');
    }
}

// 게임을 만들기 전에 한 번: 칸 크기 맞추기와 화면 변화 감시
export function setupScreen ()
{
    fitContainer();

    const refit = () => { fitContainer(); onOrientation(); };

    window.addEventListener('resize', refit);
    window.addEventListener('orientationchange', () => setTimeout(refit, 200));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', refit);
    portraitQuery.addEventListener('change', refit);
    document.addEventListener('fullscreenchange', () => setTimeout(refit, 100));
}

// 게임이 만들어지면 연결 (세로 멈춤, 크기 다시 재기)
export function attachGame (g)
{
    game = g;
    fitContainer();
    onOrientation();
}

// 전체 화면 + 가로 고정 시도 (안드로이드 크롬). 터치(손가락을 뗄 때) 안에서 불러야 브라우저가 허락한다.
// 되면 true, 이 기기에서 안 되면 false
export function tryFullscreen (scene)
{
    if (isStandalone() || scene.scale.isFullscreen) return true;
    if (!scene.scale.fullscreen.available) return false;

    scene.scale.startFullscreen();

    const o = window.screen && window.screen.orientation;

    if (o && o.lock) o.lock('landscape').catch(() => {});

    return true;
}

// 아이폰 "홈 화면에 추가" 안내 (HTML 창). force = 본 적 있어도 다시 보여 주기
export function showA2hsGuide (force = false)
{
    const el = document.getElementById('a2hs');

    if (!el) return;

    if (!force)
    {
        if (!isIOS() || isStandalone()) return;

        try { if (localStorage.getItem(A2HS_KEY)) return; }
        catch (e) { /* 저장 못 쓰면 그냥 보여 줌 */ }
    }

    el.classList.add('show');

    const ok = document.getElementById('a2hs-ok');

    ok.onclick = (ev) =>
    {
        ev.stopPropagation();
        el.classList.remove('show');

        try { localStorage.setItem(A2HS_KEY, '1'); }
        catch (e) { /* 무시 */ }
    };
}
