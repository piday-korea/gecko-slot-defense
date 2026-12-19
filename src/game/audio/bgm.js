// 배경음악 (기획서 10.24): sound.json tracks의 악보를 코드로 연주하는 8비트 반복 곡.
// - playBgm('nest') 처럼 곡 이름을 부르면, 지금 곡은 작아지고 새 곡은 커지면서 넘어간다(sound.json fade초).
// - 같은 곡을 다시 부르면 그대로 이어서 연주한다.
// - 소리 장치가 멈추면(탭 바꿈·광고) 연주도 그 자리에서 멈추고, 돌아오면 이어서 연주한다.
// 악보 글자: C5·F#4·Bb3 = 음, - = 앞 음 늘이기, . = 쉼, 드럼 k 쿵 · s 착 · h 츠. 한 칸 = 8분음표.
import { SOUND, getCtx, bgmIn, noise as noiseBuf } from './audioCore';

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const LOOK = 0.2; // 이만큼(초) 앞까지 미리 예약
const TICK = 50; // 예약을 몇 ms마다 살필지

// "F#4" → 높이(Hz). 못 읽으면 0
function freq (s)
{
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(s);

    if (!m) return 0;
    const n = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;

    return 440 * Math.pow(2, (n - 69) / 12);
}

// 곡 악보 → 칸마다 낼 소리 목록 (한 번만 만들어 둠)
const built = {};

function build (id)
{
    if (built[id]) return built[id];
    const T = SOUND.tracks[id];

    if (!T) return null;

    const steps = [];
    let at = 0;

    for (const key of T.order)
    {
        const pat = T.pat[key];
        const toks = {};
        let len = 16;

        for (const ch of Object.keys(pat))
        {
            toks[ch] = pat[ch].trim().split(/\s+/);
            len = Math.max(len, toks[ch].length);
        }

        for (let i = 0; i < len; i++) steps.push([]);

        for (const ch of Object.keys(toks))
        {
            const tk = toks[ch];
            const get = (i) => tk[i % tk.length];

            for (let i = 0; i < len; i++)
            {
                const s = get(i);

                if (s === '.' || s === '-') continue;

                if (ch === 'drum')
                {
                    for (const d of s) if (SOUND.drums[d]) steps[at + i].push({ ch, drum: d });
                    continue;
                }

                let hold = 1;

                while (i + hold < len && get(i + hold) === '-') hold++;
                const f = freq(s);

                if (f) steps[at + i].push({ ch, f, hold });
            }
        }

        at += len;
    }

    built[id] = { T, steps, dur: 60 / T.bpm / 2 };

    return built[id];
}

let cur = null; // 지금 곡 { id, B, out 곡 볼륨, pos 다음 칸, next 다음 칸 시각, timer }
let wanted = null; // 마지막으로 부른 곡 이름

// 칸 하나 연주
function playStep (ac, P, out, ev, t)
{
    const I = P.T.inst[ev.ch] || {};

    if (ev.drum)
    {
        const D = SOUND.drums[ev.drum];
        const v = D.v * (I.v ?? 1);
        const g = ac.createGain();

        g.gain.setValueAtTime(v, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + D.d);
        g.connect(out);

        if (D.f)
        {
            const o = ac.createOscillator();

            o.type = 'triangle';
            o.frequency.setValueAtTime(D.f, t);
            o.frequency.exponentialRampToValueAtTime(D.to, t + D.d);
            o.connect(g);
            o.start(t);
            o.stop(t + D.d + 0.02);
        }
        else
        {
            const s = ac.createBufferSource();
            const f = ac.createBiquadFilter();

            s.buffer = noiseBuf();
            f.type = 'highpass';
            f.frequency.value = D.hp || 1000;
            s.connect(f).connect(g);
            s.start(t, Math.random() * 0.5);
            s.stop(t + D.d + 0.02);
        }

        return;
    }

    const note = (when, vol) =>
    {
        const d = Math.max(0.03, (ev.hold - 1 + (I.gate ?? 0.8)) * P.dur);
        const o = ac.createOscillator();
        const g = ac.createGain();
        const v = I.v ?? 0.05;

        o.type = I.w || 'square';
        o.frequency.setValueAtTime(ev.f, when);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(v * vol, when + 0.006);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v * vol * (I.decay ?? 0.5)), when + d);
        g.gain.linearRampToValueAtTime(0.0001, when + d + 0.03);
        o.connect(g).connect(out);
        o.start(when);
        o.stop(when + d + 0.05);
    };

    note(t, 1);
    if (I.echo) note(t + I.echo[0] * P.dur, I.echo[1]); // 메아리 (동굴)
}

// 미리 예약하기: 소리 장치 시계가 멈춰 있으면(탭 바꿈·첫 터치 전) 예약도 멈춘다
function pump (tr)
{
    const ac = getCtx();

    if (!ac || ac.state !== 'running') return;
    const P = tr.B;

    // 한참 밀렸으면(화면이 멈췄다 풀림) 지금부터 다시
    if (tr.next < ac.currentTime - 0.1) tr.next = ac.currentTime + 0.05;

    while (tr.next < ac.currentTime + LOOK)
    {
        for (const ev of P.steps[tr.pos]) playStep(ac, P, tr.out, ev, tr.next);
        tr.pos = (tr.pos + 1) % P.steps.length;
        tr.next += P.dur;
    }
}

// 곡 끝내기 (fade초에 걸쳐 작아진 뒤 멈춤)
function fadeOut (tr, fade)
{
    const ac = getCtx();
    const t = ac.currentTime;

    tr.out.gain.cancelScheduledValues(t);
    tr.out.gain.setValueAtTime(tr.out.gain.value, t);
    tr.out.gain.linearRampToValueAtTime(0, t + fade);
    setTimeout(() =>
    {
        clearInterval(tr.timer);
        tr.out.disconnect();
    }, fade * 1000 + 300);
}

// 곡 바꾸기. id가 없거나 sound.json에 없으면 멈춤
export function playBgm (id)
{
    wanted = id || null;
    if (cur && cur.id === wanted) return;

    const ac = getCtx();

    if (!ac) return;
    const fade = SOUND.fade;

    if (cur) { fadeOut(cur, fade); cur = null; }

    const B = wanted ? build(wanted) : null;

    if (!B) return;

    const out = ac.createGain();
    const t = ac.currentTime;

    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(1, t + fade);
    out.connect(bgmIn());

    const tr = { id: wanted, B, out, pos: 0, next: t + 0.05 };

    tr.timer = setInterval(() => pump(tr), TICK);
    cur = tr;
    pump(tr);
}

export const stopBgm = () => playBgm(null);
export const currentBgm = () => wanted;

// 장면 이름 → 곡 이름 (sound.json scenes)
export const bgmFor = (scene) => SOUND.scenes[scene] || null;
