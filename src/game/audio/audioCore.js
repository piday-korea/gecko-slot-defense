// 소리의 바탕 (기획서 10.24): 브라우저 소리 장치(Web Audio) 하나를 만들고, 효과음·배경음악 길을 나눠 볼륨을 건다.
// - 폰 브라우저는 첫 터치 전에는 소리를 막는다 → 화면 어디든 처음 누르면(손가락을 뗄 때 포함) 소리를 깨운다.
// - 탭을 바꾸거나 화면이 꺼지면 소리 장치를 멈추고(배경음악도 그 자리에서 멈춤), 돌아오면 이어서 낸다.
// - 광고 영상이 나오는 동안에도 멈춘다(holdAudio('ad')).
// - [멈춤](일시정지) 중에는 배경음악을 작게, 효과음은 막는다(setPauseDuck).
// - 볼륨·켜짐은 SV.settings에 저장된다(localStorage 같은 칸이라 저장 코드에도 담김).
// 숫자(기본 볼륨·크기·겹침 제한)는 src/data/sound.json 한곳.
import SOUND from '../../data/sound.json';
import { SV, saveSV } from '../save';

let ctx = null;
let sfxBus = null; // 효과음 → 압축기(겹쳐도 안 깨지게) → 효과음 볼륨 → 스피커
let bgmBus = null; // 배경음악 → 배경음악 볼륨 → 스피커
let noiseBuf = null; // 치익 소리용 잡음 1초 (한 번 만들어 계속 씀)
let paused = false; // [멈춤] 중인지
const holds = new Set(); // 소리를 멈춘 까닭들: 'hidden'(탭 바꿈·화면 꺼짐), 'ad'(광고 영상)
const listeners = new Set(); // 소리 장치가 켜졌을 때 알려 줄 곳 (배경음악 시작 등)

export { SOUND };

// ---------- 설정 (SV.settings에 저장) ----------
// bgmVol·sfxVol: 0~100, bgmOn·sfxOn: 켜짐. 예전 저장에는 없어서 sound.json settings 값으로 시작
export function soundPrefs ()
{
    if (!SV.settings || typeof SV.settings !== 'object') SV.settings = {};
    const s = SV.settings;
    const D = SOUND.settings;

    for (const k of [ 'bgmVol', 'sfxVol' ])
    {
        if (typeof s[k] !== 'number' || !(s[k] >= 0 && s[k] <= 100)) s[k] = D[k];
    }

    for (const k of [ 'bgmOn', 'sfxOn' ])
    {
        if (typeof s[k] !== 'boolean') s[k] = D[k];
    }

    return s;
}

// 설정 하나 바꾸기: 바로 소리에 반영. save가 false면 저장은 미룬다(슬라이더를 끄는 동안)
export function setPref (key, value, save = true)
{
    const s = soundPrefs();

    s[key] = (key === 'bgmVol' || key === 'sfxVol') ? Math.round(Math.max(0, Math.min(100, value))) : !!value;
    applyVolumes();
    if (save) saveSV();
}

export const saveSoundPrefs = () => saveSV();

// 판 안 [소리 켬/끔]: 배경음악·효과음이 둘 다 꺼져 있으면 "끔"
export const isMuted = () => { const s = soundPrefs(); return !s.bgmOn && !s.sfxOn; };

// 둘 다 끄거나 둘 다 켠다 (볼륨 숫자는 그대로 기억)
export function setMuted (m)
{
    const s = soundPrefs();

    s.bgmOn = !m;
    s.sfxOn = !m;
    applyVolumes();
    saveSV();
}

// 슬라이더 값(0~100) → 실제 크기 (작은 쪽을 섬세하게)
const level = (v) => Math.pow(v / 100, SOUND.curve);

// ---------- 소리 장치 ----------
export function getCtx ()
{
    if (ctx) return ctx;

    const AC = window.AudioContext || window.webkitAudioContext;

    if (!AC) return null;

    try { ctx = new AC(); }
    catch (e) { return null; }

    const P = SOUND.compressor;
    const comp = ctx.createDynamicsCompressor();

    comp.threshold.value = P.threshold;
    comp.knee.value = P.knee;
    comp.ratio.value = P.ratio;
    comp.attack.value = P.attack;
    comp.release.value = P.release;

    sfxBus = ctx.createGain();
    bgmBus = ctx.createGain();
    sfxBus.gain.value = 0;
    bgmBus.gain.value = 0;
    comp.connect(sfxBus);
    sfxBus.connect(ctx.destination);
    bgmBus.connect(ctx.destination);
    sfxBus.input = comp; // 효과음은 압축기로 넣는다

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const a = noiseBuf.getChannelData(0);

    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;

    applyVolumes(true);
    ctx.onstatechange = () => { if (ctx.state === 'running') for (const f of listeners) f(); };

    return ctx;
}

export const sfxIn = () => (getCtx() ? sfxBus.input : null);
export const bgmIn = () => (getCtx() ? bgmBus : null);
export const noise = () => (getCtx() ? noiseBuf : null);
export const isRunning = () => !!ctx && ctx.state === 'running' && !holds.size;
export const onRunning = (f) => listeners.add(f);

// 효과음을 낼 수 있는지 (꺼짐·볼륨 0·멈춤 중이면 아예 만들지 않아 가볍게). ui = 일시정지 중에도 나는 소리
export function sfxAllowed (ui)
{
    const s = soundPrefs();

    if (!s.sfxOn || s.sfxVol <= 0 || holds.size) return false;
    if (paused && !ui) return false;

    return !!getCtx();
}

// 볼륨을 소리에 반영 (부드럽게 바꿔서 "틱" 소리가 안 나게)
export function applyVolumes (now = false)
{
    if (!ctx) return;
    const s = soundPrefs();
    const sv = s.sfxOn ? SOUND.master.sfx * level(s.sfxVol) : 0;
    const bv = s.bgmOn ? SOUND.master.bgm * level(s.bgmVol) * (paused ? SOUND.pauseDuck : 1) : 0;
    const t = ctx.currentTime;

    for (const [ bus, v ] of [ [ sfxBus, sv ], [ bgmBus, bv ] ])
    {
        bus.gain.cancelScheduledValues(t);
        if (now) bus.gain.setValueAtTime(v, t);
        else bus.gain.setTargetAtTime(v, t, 0.05);
    }
}

// [멈춤] 일시정지: 배경음악 작게, 효과음 막기
export function setPauseDuck (on)
{
    if (paused === !!on) return;
    paused = !!on;
    applyVolumes();
}

// 소리 멈추기·다시 내기 (까닭별로. 까닭이 하나라도 남아 있으면 멈춘 채)
export function holdAudio (why)
{
    holds.add(why);
    if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
}

export function releaseAudio (why)
{
    holds.delete(why);
    wake();
}

// 소리 장치 깨우기 (멈춘 까닭이 없을 때만)
function wake ()
{
    if (!ctx || holds.size) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

// 첫 터치: 손가락을 누를 때·뗄 때·클릭·키보드 어느 때든 깨운다.
// (안드로이드 크롬·삼성 인터넷은 손가락을 "뗄 때"만 소리를 허락하고, 아이폰은 그때 아주 짧은 무음을 한 번 내야 열린다)
let primed = false;

function unlock ()
{
    if (!getCtx()) return;
    wake();

    if (!primed && ctx.state === 'running')
    {
        primed = true;
        const b = ctx.createBufferSource();

        b.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        b.connect(ctx.destination);
        b.start(0);
    }
}

// 게임을 켤 때 한 번 (main.js)
export function setupAudio ()
{
    for (const ev of [ 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'click', 'keydown' ])
    {
        document.addEventListener(ev, unlock, { capture: true, passive: true });
    }

    const vis = () =>
    {
        if (document.visibilityState === 'hidden') holdAudio('hidden');
        else releaseAudio('hidden');
    };

    document.addEventListener('visibilitychange', vis);
    window.addEventListener('pagehide', () => holdAudio('hidden'));
    window.addEventListener('pageshow', vis);
    vis();
}
