// 폰 화면 맞추기: 게임 칸 크기 정하기, 전체 화면, 아이폰 "홈 화면에 추가" 안내, 세로일 때 멈춤.
// 화면 높이는 늘 720(게임 좌표)이고, 가로는 화면 비율에 따라 1280(16:9) ~ 1680(21:9) 사이로 늘어난다.
// 노치·홈바(안전 영역)는 index.html의 #safe 여백이 피해 주고, 게임은 그 안에서만 그린다.

const MIN_ASPECT = 16 / 9; // 이보다 좁으면(태블릿) 위아래에 여백
const MAX_ASPECT = 1680 / 720; // 이보다 넓으면 양옆에 여백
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

// 터치 폰을 세로로 들고 있는지 (PC 창이 세로로 길쭉한 것은 제외)
const portraitQuery = window.matchMedia('(orientation: portrait) and (pointer: coarse)');

// #safe(안전 영역 안) 크기를 재서 #game-container 크기를 정한다
function fitContainer ()
{
    const safe = document.getElementById('safe');
    const box = document.getElementById('game-container');

    if (!safe || !box) return;

    const cs = getComputedStyle(safe);
    const w = safe.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const h = safe.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);

    if (w <= 0 || h <= 0) return;

    let bw = w;
    let bh = h;

    if (w / h > MAX_ASPECT) bw = Math.floor(h * MAX_ASPECT);
    else if (w / h < MIN_ASPECT) bh = Math.floor(w / MIN_ASPECT);

    box.style.width = `${bw}px`;
    box.style.height = `${bh}px`;

    if (game) game.scale.refresh();
}

// 세로로 들면 게임을 잠깐 멈추고, 가로로 돌리면 이어서 (안내 화면 뒤에서 곤충이 오지 않게)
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
