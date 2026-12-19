// 효과음 (기획서 10.24): 파일 없이 코드로 만드는 8비트 소리. 소리 모양(높이·길이·크기)은 src/data/sound.json의 sfx.
// 쓰는 법: sfx.win(), sfx.stop(릴 번호) 처럼 sound.json의 이름을 그대로 부른다.
// - 같은 소리는 sfx마다 max개까지만 동시에, 전체는 limit.total개까지 (많이 겹쳐도 시끄럽지 않게)
// - gap(ms)보다 빨리 또 부르면 건너뜀
// - 효과음 끔·볼륨 0·탭 바꿈·광고 중에는 아예 만들지 않는다. [멈춤] 중에는 ui 소리(버튼·삑)만
import { SOUND, getCtx, sfxIn, noise as noiseBuf, sfxAllowed, isMuted, setMuted } from './audioCore';

export { isMuted, setMuted };

// 예전 코드 호환: 버튼마다 부르던 "소리 깨우기". 이제 첫 터치 처리는 audioCore가 화면 전체에서 맡는다
export function initSound () { getCtx(); }

const S = SOUND.sfx;
const playing = {}; // 이름 → 지금 울리는 소리들이 끝나는 시각 목록
let all = []; // 전체 효과음이 끝나는 시각 목록
const lastAt = {}; // 이름 → 마지막으로 낸 시각(ms)

// 음 하나: f 높이, d 길이, w 파형, v 크기, slide 끝 높이 배율, t 시작 시각
function tone (ac, out, f, d, w, v, slide, t)
{
    const o = ac.createOscillator();
    const g = ac.createGain();

    o.type = w || 'square';
    o.frequency.setValueAtTime(f, t);
    if (slide && slide !== 1) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + d + 0.03);
}

// 치익 잡음: d 길이, v 크기, hp 이보다 낮은 소리를 깎음(0이면 그대로)
function hiss (ac, out, d, v, t, hp)
{
    const s = ac.createBufferSource();
    const g = ac.createGain();

    s.buffer = noiseBuf();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);

    if (hp)
    {
        const f = ac.createBiquadFilter();

        f.type = 'highpass';
        f.frequency.value = hp;
        s.connect(f).connect(g);
    }
    else s.connect(g);

    g.connect(out);
    s.start(t, Math.random() * 0.5);
    s.stop(t + d + 0.02);
}

// 효과음 이름 → 소리 내기. i = 번호(릴 순서 등, sound.json semi만큼 음이 올라감)
export function play (name, i)
{
    const P = S[name];

    if (!P || !sfxAllowed(P.ui)) return;

    const now = performance.now();

    if (P.gap && now - (lastAt[name] || -1e9) < P.gap) return;

    const ac = getCtx();
    const t0 = ac.currentTime;

    // 겹침 제한: 이미 끝난 것은 지우고 센다
    all = all.filter((e) => e > t0);
    const mine = (playing[name] || []).filter((e) => e > t0);

    if (mine.length >= (P.max || SOUND.limit.perSound) || all.length >= SOUND.limit.total) { playing[name] = mine; return; }

    lastAt[name] = now;
    const out = sfxIn();
    const k = P.semi && i ? Math.pow(2, (P.semi * i) / 12) : 1;
    let end = 0;

    for (const [ f, d, w, v, slide, t = 0, rnd = 0 ] of P.tones || [])
    {
        tone(ac, out, (f + Math.random() * rnd) * k, d, w, v, slide, t0 + t);
        end = Math.max(end, t + d);
    }

    for (const q of P.seq || [])
    {
        const list = [];

        for (let r = 0; r < (q.repeat || 1); r++) list.push(...q.n);
        list.forEach((f, j) =>
        {
            const t = (q.t || 0) + j * q.gap;

            tone(ac, out, (f + Math.random() * (q.rnd || 0)) * k, q.d, q.w, q.v, q.slide, t0 + t);
            end = Math.max(end, t + q.d);
        });
    }

    for (const [ d, v, t = 0, hp = 0 ] of P.noise || [])
    {
        hiss(ac, out, d, v, t0 + t, hp);
        end = Math.max(end, t + d);
    }

    mine.push(t0 + end);
    playing[name] = mine;
    all.push(t0 + end);
}

// sfx.이름(번호) 으로 부를 수 있게 sound.json의 이름마다 만든다
export const sfx = {};

for (const name of Object.keys(S)) sfx[name] = (i) => play(name, i);

// 크레 스킬 사용 소리 (스킬마다 다르게: sound.json skill_스킬id, 없으면 반짝)
export const skillSfx = (k) => play(S['skill_' + k] ? 'skill_' + k : 'sparkle');

// 딜러 공격 소리: 딜러 능력(dealers.json)에 맞춰 sound.json dealerAttack 순서대로
export function dealerAttackSfx (D)
{
    for (const [ flag, name ] of SOUND.dealerAttack)
    {
        if (flag === 'default' || D[flag]) { play(name); return; }
    }
}

// 릴이 도는 동안 따다닥 소리
let tickTimer = null;

export const startTick = () => { if (!tickTimer) tickTimer = setInterval(sfx.tick, 75); };
export const stopTick = () => { clearInterval(tickTimer); tickTimer = null; };
