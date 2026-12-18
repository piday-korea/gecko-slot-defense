// 홍보·광고 배너 팝업 (배너 목록은 src/data/banners.json, 사용법은 docs/BANNERS.md).
// - 타이틀 화면에 들어오면 한 번 뜬다(게임을 켤 때마다 한 번). [오늘 하루 보지 않기]를 체크하고 닫으면 그날(기기 자정 기준)은 안 뜬다.
// - 둥지의 [배너] 버튼으로 언제든 다시 연다.
// - 전투 화면(Game 씬)에서는 절대 뜨지 않는다: 전투 중에는 열지 않고, 열려 있다가 전투가 시작되면 바로 닫는다.
//
// 게임 그림(캔버스) 위에 웹페이지 요소(HTML)로 띄운다. 이유:
// - 게임 캔버스는 높이 720으로 그린 뒤 폰 화면에 맞춰 늘이는데(픽셀 모드라 계단처럼 늘어남),
//   HTML 그림은 폰 화면 해상도 그대로 부드럽게 그려져서 2배 크기로 만든 배너가 선명하게 보인다.
// - 링크가 진짜 링크(<a>)라서 폰 브라우저에서도 새 탭이 잘 열린다.
// 크기는 게임 좌표(높이 720)로 정하고, 화면 높이에 맞춰 통째로 줄이거나 키운다.
import DATA from '../data/banners.json';

const HIDE_KEY = 'gecko-slot-defense-banner-hide'; // [오늘 하루 보지 않기]를 누른 날짜 (게임 저장과 따로)
const SMALL_PER_PAGE = 4; // 한 페이지 = 위 큰 칸 1개 + 아래 작은 칸 4개(2×2)

// 화면 크기(게임 좌표, 높이 720 기준)
const PAD = 24;
const BORDER = 4;
const INNER_W = 652; // 배너 칸 폭
const PANEL_W = INNER_W + PAD * 2 + BORDER * 2; // 708
const BIG_H = Math.round(INNER_W / 3.2); // 큰 칸 652×204 (가로:세로 = 3.2:1)
const GAP = 12;
const SMALL_W = (INNER_W - GAP) / 2; // 작은 칸 320×100
const SMALL_H = SMALL_W / 3.2;
const HEAD_H = 72;
const FOOT_H = 64;
const X_SIZE = 100; // [X] 누르는 범위(손가락용으로 넉넉히, 판 밖으로 조금 삐져나옴). 보이는 칸은 이보다 작다

let root = null; // 떠 있는 팝업(없으면 null)
let autoShown = false; // 이번에 게임을 켠 뒤 자동으로 띄운 적 있는지

// 기기 날짜 "2026-12-16"
function today ()
{
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');

    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function hiddenToday ()
{
    try { return localStorage.getItem(HIDE_KEY) === today(); }
    catch (e) { return false; }
}

function setHiddenToday (on)
{
    try
    {
        if (on) localStorage.setItem(HIDE_KEY, today());
        else localStorage.removeItem(HIDE_KEY);
    }
    catch (e) { /* 저장이 막힌 브라우저: 그냥 넘어간다 */ }
}

// 지금 보여 줄 배너: 시작일 전·종료일 지난 것은 뺀다(그날 포함). 순서(order) 작은 것부터
export function activeBanners ()
{
    const t = today();

    return (DATA.banners || [])
        .filter((b) => b && b.image && b.link)
        .filter((b) => (!b.start || b.start <= t) && (!b.end || t <= b.end))
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

// 페이지 나누기: 페이지마다 큰 칸용 1개 + 작은 칸용 4개를 순서대로 채운다. 빈 칸은 만들지 않는다
function makePages (list)
{
    const bigs = list.filter((b) => b.big);
    const smalls = list.filter((b) => !b.big);
    const n = Math.max(bigs.length, Math.ceil(smalls.length / SMALL_PER_PAGE));
    const pages = [];

    for (let i = 0; i < n; i++)
    {
        pages.push({ big: bigs[i] || null, smalls: smalls.slice(i * SMALL_PER_PAGE, (i + 1) * SMALL_PER_PAGE) });
    }

    return pages;
}

// 한 페이지 배너들이 차지하는 높이
function pageHeight (pg)
{
    const rows = Math.ceil(pg.smalls.length / 2);
    const smallH = rows ? rows * SMALL_H + (rows - 1) * GAP : 0;

    return (pg.big ? BIG_H : 0) + (pg.big && rows ? GAP : 0) + smallH;
}

// 글씨·버튼 크기는 max(원래 크기, 실제 화면 12px·40px이 되는 크기)로 적는다(폰에서 반쯤으로 줄어도 읽고 누를 수 있게).
// --k = 줄이는 배율(fit에서 넣음)
const CSS = `
.bp-root { position: absolute; inset: 0; z-index: 10; overflow: hidden; touch-action: manipulation;
  font-family: Galmuri11, sans-serif; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; }
.bp-dim { position: absolute; inset: 0; background: rgba(8, 5, 3, 0.72); }
.bp-stage { position: absolute; left: 0; top: 0; height: 720px; transform-origin: 0 0;
  display: flex; align-items: center; justify-content: center; }
.bp-panel { position: relative; width: ${PANEL_W}px; box-sizing: border-box; padding: 0 ${PAD}px;
  background: #2b2119; border: ${BORDER}px solid #5c4632; box-shadow: 0 0 0 4px #0b0705, 0 12px 40px rgba(0,0,0,.6);
  display: flex; flex-direction: column; }
.bp-head { height: ${HEAD_H}px; display: flex; align-items: center; color: #ffc04a;
  font-family: Galmuri14, Galmuri11, sans-serif; font-size: 24px; }
.bp-x { position: absolute; right: -24px; top: -24px; width: ${X_SIZE}px; height: ${X_SIZE}px; padding: 0; margin: 0;
  border: 0; background: transparent; cursor: pointer; display: flex; align-items: center; justify-content: center; }
.bp-x span { width: max(56px, calc(40px / var(--k, 1))); height: max(56px, calc(40px / var(--k, 1))); box-sizing: border-box; background: #3b2c20; border: 3px solid #5c4632;
  color: #f7eddb; font-size: 30px; line-height: 1; display: flex; align-items: center; justify-content: center; font-family: Galmuri14, Galmuri11, sans-serif; }
.bp-x:active span { background: #5c4632; }
.bp-body { flex: 1 0 auto; display: flex; flex-direction: column; gap: ${GAP}px; }
.bp-smalls { display: flex; flex-wrap: wrap; justify-content: center; gap: ${GAP}px; }
.bp-cell { position: relative; display: block; overflow: hidden; background: #1d150f; outline: 2px solid #0b0705;
  text-decoration: none; cursor: pointer; }
.bp-cell img { display: block; width: 100%; height: 100%; object-fit: cover; image-rendering: auto; }
.bp-cell .bp-alt { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  padding: 8px; box-sizing: border-box; color: #ffe2a8; font-size: max(16px, calc(12px / var(--k, 1))); text-align: center; }
.bp-big { width: ${INNER_W}px; height: ${BIG_H}px; }
.bp-small { width: ${SMALL_W}px; height: ${SMALL_H}px; }
.bp-tag { position: absolute; left: 6px; top: 6px; padding: 2px 6px; font-size: max(12px, calc(12px / var(--k, 1))); line-height: 1.3;
  color: #fff; background: rgba(0, 0, 0, 0.55); border-radius: 3px; pointer-events: none; }
.bp-tag.bp-dev { background: rgba(47, 74, 58, 0.85); }
.bp-empty { color: #b9a68a; font-size: max(18px, calc(12px / var(--k, 1))); text-align: center; padding: 40px 0; }
.bp-foot { height: max(${FOOT_H}px, calc(48px / var(--k, 1))); display: flex; align-items: center; justify-content: space-between; }
.bp-check { display: flex; align-items: center; gap: 10px; height: max(56px, calc(40px / var(--k, 1))); padding-right: 12px; color: #f7eddb;
  font-size: max(17px, calc(12px / var(--k, 1))); cursor: pointer; }
.bp-check input { width: max(30px, calc(20px / var(--k, 1))); height: max(30px, calc(20px / var(--k, 1))); margin: 0; accent-color: #ffc04a; cursor: pointer; }
.bp-pager { display: flex; align-items: center; gap: 6px; color: #f7eddb; font-size: max(18px, calc(12px / var(--k, 1))); }
.bp-pager button { width: max(56px, calc(40px / var(--k, 1))); height: max(52px, calc(40px / var(--k, 1))); border: 3px solid #5c4632; background: #3b2c20; color: #f7eddb;
  font-size: 20px; font-family: inherit; cursor: pointer; padding: 0; }
.bp-pager button:disabled { opacity: 0.35; cursor: default; }
.bp-pager span { min-width: 56px; text-align: center; }
`;

function addCss ()
{
    if (document.getElementById('bp-style')) return;

    const s = document.createElement('style');

    s.id = 'bp-style';
    s.textContent = CSS;
    document.head.appendChild(s);
}

function el (tag, cls, text)
{
    const e = document.createElement(tag);

    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;

    return e;
}

// 배너 한 칸 (누르면 링크를 새 탭으로)
function cell (b, cls)
{
    const a = el('a', `bp-cell ${cls}`);

    a.href = b.link;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.title = b.title || '';

    const img = el('img');

    img.alt = b.title || '';
    img.draggable = false;
    img.decoding = 'async';
    img.onerror = () => { img.remove(); a.appendChild(el('div', 'bp-alt', b.title || b.link)); };
    img.src = b.image;
    a.appendChild(img);

    const isAd = b.type !== '개발자';

    a.appendChild(el('span', isAd ? 'bp-tag' : 'bp-tag bp-dev', isAd ? '광고' : '개발자'));

    return a;
}

const battleOn = (game) => game.scene.isActive('Game') || game.scene.isPaused('Game');

export const isBannerOpen = () => !!root;

// 타이틀 화면에서 부른다: 오늘 숨기기를 안 했고, 보여 줄 배너가 있고, 이번 실행에서 아직 안 띄웠으면 띄운다
export function autoOpenBanners (game)
{
    if (autoShown) return;
    autoShown = true;
    if (hiddenToday() || !activeBanners().length) return;
    openBanners(game);
}

// 팝업 열기 (둥지 [배너] 버튼, 타이틀 자동)
export function openBanners (game)
{
    if (root || battleOn(game)) return;

    const box = document.getElementById('game-container');

    if (!box) return;

    addCss();
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';

    const pages = makePages(activeBanners());
    let page = 0;

    root = el('div', 'bp-root');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', DATA.popupTitle);

    // 팝업에서 누른 손가락·마우스가 뒤쪽 게임(타이틀 "탭하면 시작", 둥지 버튼)에 닿지 않게 여기서 막는다.
    // (링크 열기는 click이라 그대로 된다)
    [ 'mousedown', 'mouseup', 'touchstart', 'touchend', 'touchmove', 'pointerdown', 'pointerup', 'wheel' ]
        .forEach((t) => root.addEventListener(t, (e) => e.stopPropagation()));

    root.appendChild(el('div', 'bp-dim'));

    const stage = el('div', 'bp-stage');
    const panel = el('div', 'bp-panel');
    const head = el('div', 'bp-head', DATA.popupTitle);
    const x = el('button', 'bp-x');
    const body = el('div', 'bp-body');
    const foot = el('div', 'bp-foot');

    x.type = 'button';
    x.setAttribute('aria-label', '닫기');
    x.appendChild(el('span', '', '✕'));

    // 아래쪽: [오늘 하루 보지 않기] 체크 + 페이지 넘기기
    const check = el('label', 'bp-check');
    const box1 = el('input');

    box1.type = 'checkbox';
    box1.checked = hiddenToday();
    check.appendChild(box1);
    check.appendChild(el('span', '', DATA.hideTodayLabel));

    const pager = el('div', 'bp-pager');
    const prev = el('button', '', '◀');
    const num = el('span');
    const next = el('button', '', '▶');

    prev.type = next.type = 'button';
    prev.setAttribute('aria-label', '이전 페이지');
    next.setAttribute('aria-label', '다음 페이지');
    pager.append(prev, num, next);
    foot.append(check, pager);

    // 배너 칸 높이는 페이지 중 가장 큰 것에 맞춰 둔다(페이지를 넘겨도 [X]·버튼 위치가 안 흔들리게)
    body.style.minHeight = `${Math.max(0, ...pages.map(pageHeight))}px`;

    const draw = () =>
    {
        body.replaceChildren();

        const pg = pages[page];

        if (!pg) body.appendChild(el('div', 'bp-empty', DATA.emptyText));
        else
        {
            if (pg.big) body.appendChild(cell(pg.big, 'bp-big'));
            if (pg.smalls.length)
            {
                const g = el('div', 'bp-smalls');

                pg.smalls.forEach((b) => g.appendChild(cell(b, 'bp-small')));
                body.appendChild(g);
            }
        }

        pager.style.visibility = pages.length > 1 ? 'visible' : 'hidden';
        num.textContent = `${page + 1}/${pages.length}`;
        prev.disabled = page <= 0;
        next.disabled = page >= pages.length - 1;
    };

    prev.addEventListener('click', () => { if (page > 0) { page--; draw(); } });
    next.addEventListener('click', () => { if (page < pages.length - 1) { page++; draw(); } });
    x.addEventListener('click', () =>
    {
        setHiddenToday(box1.checked);
        closeBanners();
    });

    panel.append(head, x, body, foot);
    stage.appendChild(panel);
    root.appendChild(stage);
    box.appendChild(root);
    draw();

    // 화면 높이 720 기준으로 그린 것을 실제 게임 칸 크기에 맞춰 줄이거나 키운다
    const fit = () =>
    {
        const w = box.clientWidth;
        const h = box.clientHeight;

        if (!w || !h) return;

        const k = h / 720;

        stage.style.width = `${w / k}px`;
        stage.style.transform = `scale(${k})`;
        stage.style.setProperty('--k', k);
    };

    fit();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;

    if (ro) ro.observe(box);
    else window.addEventListener('resize', fit);

    // 전투가 시작되면 바로 닫는다(전투 중에는 절대 안 뜨게)
    const gameScene = game.scene.getScene('Game');
    const onBattle = () => closeBanners();

    if (gameScene) gameScene.sys.events.once('start', onBattle);

    root.cleanup = () =>
    {
        if (ro) ro.disconnect();
        else window.removeEventListener('resize', fit);
        if (gameScene) gameScene.sys.events.off('start', onBattle);
    };
}

export function closeBanners ()
{
    if (!root) return;

    const r = root;

    root = null;
    r.cleanup();
    r.remove();
}
