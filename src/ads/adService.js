// 보상형 광고를 띄우는 곳은 여기 한 군데뿐이다 (기획서 10.23).
// 게임 코드는 showRewarded('자리이름')만 부른다:
//   const ok = await showRewarded('double');   // 끝까지 보면 true, 중간에 닫으면 false
// 자리이름 = src/data/ads.json places의 키 (double 판 끝 2배 · revive 부활 · dailyBoss 일일 보스 +1 · egg 알 단축).
// 하루 횟수·누적 시청 수·광고 보상 옷은 adLimits.js가 센다(끝까지 봤을 때 여기서 recordView를 부름).
//
// ───────────────────────────────────────────────────────────────────────────
// [나중에 안드로이드 앱(AdMob)으로 바꿀 때]
// 이 파일 안의 playAd() 하나만 바꾸면 된다. 나머지 게임 코드는 그대로 둔다.
//   1) 앱으로 포장(예: Capacitor)하고 AdMob 플러그인(예: @capacitor-community/admob)을 넣는다.
//   2) playAd(place) 안에서 웹 영상(playPromoVideo) 대신 AdMob 보상형 광고를 띄운다:
//        await AdMob.prepareRewardVideoAd({ adId: '보상형 광고 단위 ID' });
//        const reward = await AdMob.showRewardVideoAd();   // 끝까지 보면 보상 이벤트가 온다
//        return !!reward;                                  // 보상을 받았으면 true, 닫았으면 false
//      ★ AdMob으로 바꿀 땐 끝까지 본 경우에만 보상: 보상 이벤트가 왔을 때만 true, 못 불러왔거나
//        중간에 닫으면 false ("광고를 불러오지 못했어요" 안내). fallbackWait()의 대기 후 보상은 웹 전용이다.
//   3) AdMob 광고는 앱 위에 따로 뜨므로 게임 일시정지(pauseGame/resumeGame)는 그대로 쓰면 된다.
//   4) 광고 단위 ID는 ads.json에 칸을 하나 만들어 두고 읽는다(코드에 직접 쓰지 않음).
// ───────────────────────────────────────────────────────────────────────────
//
// 지금(웹)은 만든 사람의 홍보 영상(public/ads/promo-01.mp4)을 보여 준다:
// - 세로 영상을 가운데에 맞추고 양옆은 어둡게. 처음엔 소리 꺼짐(설정 "광고 영상 소리 기본 켜기"면 켜짐), 오른쪽 위 [소리 켜기].
// - 끝까지 보면 [보상 받기] + [인스타 보러 가기](새 창). 중간에 [닫기]를 누르면 "끝까지 봐야 보상을 받아요. 닫을까요?"
// - 영상이 안 불러와지면 3초 대기 화면으로 대신하고 보상은 준다.
// - 재생 중에는 게임(Phaser)을 통째로 멈춘다. 닫으면 다시 이어진다.
// - 영상(HTML video)은 닫을 때·화면이 바뀔 때(closeAd) 확실히 멈추고 없앤다.
import ADS from '../data/ads.json';
import { adLeft, recordView, settings, PLACES } from './adLimits';
import { holdAudio, releaseAudio } from '../game/audio/audioCore';
import { sfx } from '../game/audio/sfx';

const V = ADS.video;

let game = null; // Phaser 게임 (일시정지용, game/main.js가 넣어 줌)
let current = null; // 지금 떠 있는 광고 { finish(ok) }

// 확인용(?test=ads, 개발 화면에서만): 영상 화면에 [건너뛰기(확인용)] 버튼
let testSkip = false;

export function setAdGame (g) { game = g; }
export function setAdTestSkip (on) { testSkip = !!on; }
export const isAdOpen = () => !!current;

// ---------- 게임 일시정지 ----------
// 영상이 나오는 동안 게임 소리(효과음·배경음악)도 멈춘다 (기획서 10.24)
function pauseGame ()
{
    holdAudio('ad');
    if (game && !game.isPaused) game.pause();
}

function resumeGame ()
{
    if (game && game.isPaused) game.resume();
    releaseAudio('ad');
}

// ---------- 밖에서 부르는 것 ----------
// 보상형 광고 하나. 끝까지 보면 true, 중간에 닫거나 볼 수 없으면 false
export async function showRewarded (place)
{
    if (current || !PLACES[place] || adLeft(place) <= 0) return false;

    pauseGame();
    let ok = false;

    try { ok = await playAd(place); }
    catch (e) { ok = false; }
    finally { resumeGame(); }

    if (ok)
    {
        sfx.adReward();
        const got = recordView(place); // 오늘 횟수 +1, 누적 +1, 광고 보상 옷

        if (got.length) toast(`새 옷을 받았어요: ${got.map((i) => i.name).join(', ')}! (옷장에서 입어 보세요)`);
    }

    return ok;
}

// 화면이 바뀔 때·페이지를 떠날 때: 떠 있는 광고를 보상 없이 닫고 영상을 없앤다
export function closeAd ()
{
    if (current) current.finish(false);
}

// ---------- 광고 하나 보여 주기 (AdMob으로 바꿀 곳) ----------
// eslint-disable-next-line no-unused-vars
function playAd (place)
{
    // [AdMob으로 바꿀 자리] 앱에서는 여기서 AdMob 보상형 광고를 띄우고 true/false를 돌려준다 (맨 위 설명).
    return playPromoVideo();
}

// ---------- 웹: 홍보 영상 화면 ----------
// 크기는 게임 좌표(높이 720)로 정하고 화면 높이에 맞춰 통째로 줄인다(savePopup.js와 같은 방식).
// 글씨·버튼은 max(원래 크기, 실제 화면 12px·40px이 되는 크기). --k = 줄이는 배율
const CSS = `
.ad-root { position: absolute; inset: 0; z-index: 20; overflow: hidden; touch-action: manipulation; background: #050302;
  font-family: Galmuri11, sans-serif; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; }
.ad-video { position: absolute; left: 50%; top: 0; height: 100%; width: auto; max-width: 100%; transform: translateX(-50%);
  object-fit: contain; background: #000; }
.ad-side { position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(ellipse at center, rgba(0,0,0,0) 30%, rgba(0,0,0,.55) 100%); }
.ad-stage { position: absolute; left: 0; top: 0; height: 720px; transform-origin: 0 0; pointer-events: none; }
.ad-stage > * { pointer-events: auto; }
.ad-top { position: absolute; right: 18px; top: 18px; display: flex; gap: 12px; }
.ad-btn { height: max(56px, calc(40px / var(--k, 1))); min-width: max(56px, calc(40px / var(--k, 1))); padding: 0 18px; box-sizing: border-box;
  border: 3px solid #0b0705; background: rgba(43, 33, 25, .92); color: #f7eddb; cursor: pointer;
  font-family: Galmuri11, sans-serif; font-size: max(20px, calc(12px / var(--k, 1)));
  box-shadow: inset 0 3px 0 rgba(255,255,255,.13), inset 0 -3px 0 rgba(0,0,0,.4); }
.ad-btn:active { transform: translateY(1px); }
.ad-btn.ad-main { background: linear-gradient(#ffd36b, #e09b1d); color: #3a1d00; }
.ad-btn.ad-insta { background: linear-gradient(#c13584, #e1306c 50%, #f77737); color: #fff; }
.ad-left { position: absolute; left: 18px; top: 18px; padding: 10px 16px; background: rgba(18, 13, 10, .82); border: 3px solid #5c4632;
  color: #ffc04a; font-size: max(20px, calc(12px / var(--k, 1))); }
.ad-end { position: absolute; left: 0; right: 0; bottom: 40px; display: flex; flex-direction: column; align-items: center; gap: 14px; }
.ad-end .ad-btn { width: max(380px, calc(240px / var(--k, 1))); height: max(76px, calc(48px / var(--k, 1))); font-size: max(26px, calc(14px / var(--k, 1))); }
.ad-wait { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px;
  color: #f7eddb; font-size: max(24px, calc(13px / var(--k, 1))); text-align: center; line-height: 1.5; }
.ad-wait b { color: #ffc04a; font-weight: normal; font-family: Galmuri14, Galmuri11, sans-serif; font-size: max(64px, calc(24px / var(--k, 1))); }
.ad-ask { position: absolute; inset: 0; background: rgba(8, 5, 3, 0.82); display: flex; align-items: center; justify-content: center; }
.ad-askbox { width: 620px; box-sizing: border-box; padding: 28px; background: #2b2119; border: 4px solid #5c4632;
  box-shadow: 0 0 0 4px #0b0705; display: flex; flex-direction: column; gap: 22px; color: #f7eddb;
  font-size: max(22px, calc(12px / var(--k, 1))); line-height: 1.5; }
.ad-row { display: flex; gap: 14px; }
.ad-row .ad-btn { flex: 1; height: max(68px, calc(40px / var(--k, 1))); }
.ad-test { position: absolute; left: 18px; bottom: 18px; background: #3a2a6a; }
.ad-toast { position: absolute; left: 50%; top: 18%; transform: translateX(-50%); z-index: 21; max-width: 80%; padding: 14px 22px;
  background: rgba(18, 13, 10, .94); border: 3px solid #ffc04a; color: #ffe2a8; font-family: Galmuri11, sans-serif;
  font-size: max(18px, 12px); text-align: center; pointer-events: none; transition: opacity .4s; }
`;

function addCss ()
{
    if (document.getElementById('ad-style')) return;

    const s = document.createElement('style');

    s.id = 'ad-style';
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

function btn (label, cls, onClick)
{
    const b = el('button', cls ? `ad-btn ${cls}` : 'ad-btn', label);

    b.type = 'button';
    b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });

    return b;
}

// 화면 위에 잠깐 뜨는 알림 (광고 옷을 받았을 때)
function toast (msg)
{
    const box = document.getElementById('game-container');

    if (!box) return;
    addCss();
    const t = el('div', 'ad-toast', msg);

    box.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; }, 2600);
    setTimeout(() => t.remove(), 3100);
}

function playPromoVideo ()
{
    return new Promise((resolve) =>
    {
        const box = document.getElementById('game-container');

        if (!box) { resolve(false); return; }

        addCss();
        if (getComputedStyle(box).position === 'static') box.style.position = 'relative';

        const root = el('div', 'ad-root');

        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-label', '광고');
        // 누른 손가락·키보드가 뒤쪽 게임에 닿지 않게
        [ 'mousedown', 'mouseup', 'touchstart', 'touchend', 'touchmove', 'pointerdown', 'pointerup', 'wheel', 'keydown', 'keyup' ]
            .forEach((t) => root.addEventListener(t, (e) => e.stopPropagation()));

        const video = el('video', 'ad-video');
        const sound = settings().adSound;

        video.muted = !sound;
        video.defaultMuted = !sound;
        video.playsInline = true; // 아이폰·안드로이드에서 전체 화면으로 튀어나가지 않게
        video.setAttribute('playsinline', '');
        video.setAttribute('webkit-playsinline', '');
        video.setAttribute('disablepictureinpicture', '');
        video.setAttribute('controlslist', 'nodownload nofullscreen noremoteplayback');
        video.preload = 'auto';
        video.controls = false;
        video.src = V.src;

        const stage = el('div', 'ad-stage');
        const left = el('div', 'ad-left', '보상까지 …');
        const top = el('div', 'ad-top');
        const soundBtn = btn('', '', () =>
        {
            video.muted = !video.muted;
            if (!video.muted && video.paused && !ended && !waiting) video.play().catch(() => {});
            drawSound();
        });
        const closeBtn = btn('✕ 닫기', '', () => askClose());

        top.append(soundBtn, closeBtn);
        stage.append(left, top);
        root.append(video, el('div', 'ad-side'), stage);
        box.appendChild(root);

        let ended = false; // 끝까지 봤는지 (대기 화면을 다 기다린 것도)
        let waiting = false; // 영상 대신 대기 화면 중인지
        let started = false; // 영상이 실제로 재생되기 시작했는지
        let asking = null;
        let loadT = null;
        let waitT = null;
        let done = false;

        const drawSound = () => { soundBtn.textContent = video.muted ? '🔇 소리 켜기' : '🔊 소리 끄기'; };

        drawSound();

        // 줄이는 배율 (높이 720 기준)
        const fit = () =>
        {
            const w = box.clientWidth;
            const h = box.clientHeight;

            if (!w || !h) return;
            const k = h / 720;

            stage.style.width = `${w / k}px`;
            stage.style.transform = `scale(${k})`;
            root.style.setProperty('--k', k);
        };

        fit();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;

        if (ro) ro.observe(box);
        else window.addEventListener('resize', fit);

        // 다른 앱으로 갔다가 돌아오면 이어서 재생 (폰 브라우저는 숨기면 영상을 멈춤)
        const onVis = () =>
        {
            if (document.visibilityState === 'visible' && !ended && !waiting && !asking && started) video.play().catch(() => {});
        };
        const onHide = () => finish(false); // 페이지를 떠나면 보상 없이 닫음

        document.addEventListener('visibilitychange', onVis);
        window.addEventListener('pagehide', onHide);

        // 닫기 (ok = 보상을 받을지). 영상을 확실히 멈추고 없앤다
        function finish (ok)
        {
            if (done) return;
            done = true;
            clearTimeout(loadT);
            clearInterval(waitT);
            try
            {
                video.pause();
                video.removeAttribute('src');
                video.load(); // 내려받기·재생을 완전히 끊는다
            }
            catch (e) { /* 이미 없어졌으면 그대로 */ }
            video.remove();
            if (ro) ro.disconnect();
            else window.removeEventListener('resize', fit);
            document.removeEventListener('visibilitychange', onVis);
            window.removeEventListener('pagehide', onHide);
            root.remove();
            current = null;
            resolve(ok);
        }

        current = { finish };

        // 끝까지 봤을 때: [보상 받기] [인스타 보러 가기]
        function showEnd ()
        {
            if (ended || done) return;
            ended = true;
            clearTimeout(loadT);
            if (asking) { asking.remove(); asking = null; }
            left.textContent = '보상을 받을 수 있어요!';
            closeBtn.style.display = 'none'; // 다 봤으니 [보상 받기]로만 닫음
            const end = el('div', 'ad-end');

            end.append(
                btn('보상 받기', 'ad-main', () => finish(true)),
                btn('인스타 보러 가기', 'ad-insta', () => window.open(V.instagram, '_blank', 'noopener,noreferrer'))
            );
            stage.appendChild(end);
        }

        // 영상을 못 불러오면: 3초 대기 화면으로 대신하고 보상은 준다
        // [웹 전용] 홍보 영상을 못 불러오면 잠깐 기다린 뒤 보상을 그대로 준다 (웹엔 진짜 광고가 없어서).
        // AdMob으로 바꿀 땐 끝까지 본 경우에만 보상 — 이 대기 보상은 쓰지 않는다 (맨 위 설명 2번).
        function fallbackWait ()
        {
            if (waiting || ended || done) return;
            waiting = true;
            clearTimeout(loadT);
            try { video.pause(); } catch (e) { /* 그대로 */ }
            video.style.display = 'none';
            soundBtn.style.display = 'none';
            let n = V.fallbackSeconds;
            const w = el('div', 'ad-wait');
            const num = el('b', '', String(n));

            w.append(el('div', '', '광고 영상을 불러오지 못했어요.\n잠깐만 기다리면 보상을 받을 수 있어요.'), num);
            w.firstChild.style.whiteSpace = 'pre-line';
            stage.insertBefore(w, stage.firstChild);
            left.textContent = `보상까지 ${n}초`;
            waitT = setInterval(() =>
            {
                if (asking) return; // 닫을까 물어보는 동안은 멈춤
                n -= 1;
                num.textContent = String(Math.max(0, n));
                left.textContent = `보상까지 ${Math.max(0, n)}초`;
                if (n <= 0)
                {
                    clearInterval(waitT);
                    w.remove();
                    showEnd();
                }
            }, 1000);
        }

        // 중간에 닫으려 하면 확인
        function askClose ()
        {
            if (ended) { finish(true); return; }
            if (asking) return;
            const wasPlaying = !video.paused;

            video.pause();
            asking = el('div', 'ad-ask');
            const b = el('div', 'ad-askbox');
            const row = el('div', 'ad-row');

            row.append(
                btn('계속 보기', 'ad-main', () =>
                {
                    asking.remove();
                    asking = null;
                    if (wasPlaying && !waiting) video.play().catch(() => {});
                }),
                btn('닫기', '', () => finish(false))
            );
            b.append(el('div', '', '끝까지 봐야 보상을 받아요. 닫을까요?'), row);
            asking.appendChild(b);
            stage.appendChild(asking);
        }

        // 남은 시간 표시
        video.addEventListener('timeupdate', () =>
        {
            if (ended || waiting || !video.duration || !isFinite(video.duration)) return;
            left.textContent = `보상까지 ${Math.max(0, Math.ceil(video.duration - video.currentTime))}초`;
        });
        video.addEventListener('playing', () => { started = true; clearTimeout(loadT); });
        video.addEventListener('ended', () => showEnd());
        video.addEventListener('error', () => { if (!started) fallbackWait(); });

        // 확인용: 영상 건너뛰기 (개발 화면 ?test=ads 에서만)
        if (testSkip) stage.appendChild(btn('영상 건너뛰기(확인용)', 'ad-test', () => { if (!waiting) showEnd(); }));

        // 정해진 시간 안에 재생이 시작되지 않으면 대기 화면으로
        loadT = setTimeout(() => { if (!started) fallbackWait(); }, V.loadTimeoutSeconds * 1000);

        // 재생. 소리를 켠 채로 자동 재생이 막히면(브라우저 정책) 소리를 끄고 다시 시도
        const p = video.play();

        if (p && p.catch)
        {
            p.catch(() =>
            {
                if (done || waiting) return;
                if (!video.muted)
                {
                    video.muted = true;
                    drawSound();
                    video.play().catch(() => { if (!started && video.error) fallbackWait(); });
                }
            });
        }
    });
}
