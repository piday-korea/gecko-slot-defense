// 효과음: 파일 없이 코드로 소리를 만든다(v4 프로토타입과 같은 소리).
// Phaser가 쓰는 Web Audio를 함께 쓰므로, 첫 터치 뒤에 소리가 난다.
let ctx = null;
let muted = false;
let tickTimer = null;

export function initSound (scene)
{
    if (!ctx && scene.sound && scene.sound.context) ctx = scene.sound.context;
}

export const isMuted = () => muted;
export const setMuted = (m) => { muted = m; };

// 삑 소리 하나: f = 높이(Hz), d = 길이(초), slide = 끝 높이 배율, delay = 늦게 시작(초)
function tone (f, d, type, v, slide, delay)
{
    if (!ctx || muted) return;
    if (ctx.state === 'suspended') ctx.resume();

    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();

    o.type = type || 'square';
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
    g.gain.setValueAtTime(v || 0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + d + 0.03);
}

// 치익 하는 잡음
function noise (d, v, delay)
{
    if (!ctx || muted) return;

    const t = ctx.currentTime + (delay || 0);
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * d), ctx.sampleRate);
    const a = b.getChannelData(0);

    for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length);

    const s = ctx.createBufferSource();
    const g = ctx.createGain();

    s.buffer = b;
    g.gain.value = v;
    s.connect(g).connect(ctx.destination);
    s.start(t);
}

export const sfx = {
    tick: () => tone(1300 + Math.random() * 400, 0.025, 'square', 0.02),
    lever: () => { tone(220, 0.08, 'square', 0.08, 0.6); noise(0.08, 0.08); },
    stop: (i) => { tone(220 - i * 20, 0.12, 'triangle', 0.2, 0.5); noise(0.05, 0.07); },
    egg: () => tone(1200, 0.12, 'triangle', 0.08, 1.5),
    reach: () => { for (let i = 0; i < 10; i++) tone(380 + i * 70, 0.13, 'sawtooth', 0.035, 1, i * 0.14); },
    win: () => [523, 659, 784].forEach((f, i) => tone(f, 0.16, 'square', 0.05, 1, i * 0.08)),
    jackpot: () =>
    {
        [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.2, 'square', 0.06, 1, i * 0.09));
        for (let i = 0; i < 14; i++) tone(2000 + Math.random() * 2500, 0.05, 'sine', 0.03, 1, 0.7 + i * 0.05);
        noise(0.4, 0.06, 0.7);
    },
    awake: () => { for (let i = 0; i < 12; i++) tone(200 + i * 90, 0.1, 'sawtooth', 0.05, 1, i * 0.05); },
    no: () => tone(160, 0.12, 'square', 0.05, 0.8)
};

// 릴이 도는 동안 따다닥 소리
export const startTick = () => { if (!tickTimer) tickTimer = setInterval(sfx.tick, 75); };
export const stopTick = () => { clearInterval(tickTimer); tickTimer = null; };
