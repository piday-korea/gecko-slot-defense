// 크레 이름 짓기 창 (기획서 10.22). 게임 그림(캔버스) 위에 웹페이지 요소(HTML)로 띄운다(저장 옮기기 창 savePopup.js와 같은 방식).
// 이유: 폰에서 한글 입력(자판·글자 조합)이 잘 되려면 진짜 입력칸(<input>)이어야 한다.
// 크기는 게임 좌표(높이 720)로 정하고 화면 높이에 맞춰 통째로 줄이거나 키운다. 글씨·버튼은 실제 화면 12px·40px 이상.
// 창을 닫거나 화면(씬)이 바뀌면 closeNamePopup()으로 입력칸까지 통째로 없앤다(Nest 씬이 shutdown 때 부름).
import { NAME_MAX, nameLen, cleanName } from './dress/dressLogic';

let root = null;

const CSS = `
.np-root { position: absolute; inset: 0; z-index: 12; overflow: hidden; touch-action: manipulation;
  font-family: Galmuri11, sans-serif; -webkit-tap-highlight-color: transparent; }
.np-dim { position: absolute; inset: 0; background: rgba(8, 5, 3, 0.78); }
.np-stage { position: absolute; left: 0; top: 0; height: 720px; transform-origin: 0 0;
  display: flex; align-items: flex-start; justify-content: center; }
.np-panel { position: relative; margin-top: 60px; width: max(640px, calc(380px / var(--k, 1))); max-width: 96%; box-sizing: border-box; padding: 22px 28px 26px;
  background: #2b2119; border: 4px solid #5c4632; box-shadow: 0 0 0 4px #0b0705, 0 12px 40px rgba(0,0,0,.6);
  display: flex; flex-direction: column; gap: 14px; color: #f7eddb; }
.np-head { color: #ffc04a; font-family: Galmuri14, Galmuri11, sans-serif; font-size: max(28px, calc(16px / var(--k, 1))); }
.np-text { font-size: max(18px, calc(12px / var(--k, 1))); line-height: 1.5; color: #b9a68a; }
.np-in { display: block; width: 100%; box-sizing: border-box; margin: 0; padding: 10px 14px; height: max(64px, calc(40px / var(--k, 1)));
  background: #120d0a; color: #ffe2a8; border: 3px solid #5c4632; outline: none; border-radius: 0;
  font-family: Galmuri11, sans-serif; font-size: max(28px, calc(16px / var(--k, 1))); -webkit-user-select: text; user-select: text; }
.np-in:focus { border-color: #ffc04a; }
.np-in::placeholder { color: #8a7660; }
.np-count { align-self: flex-end; font-size: max(18px, calc(12px / var(--k, 1))); color: #b9a68a; }
.np-count.np-over { color: #ff9c8a; }
.np-row { display: flex; gap: 12px; }
.np-btn { flex: 1; height: max(64px, calc(40px / var(--k, 1))); padding: 0 8px; border: 3px solid #0b0705; background: #3b2c20; color: #f7eddb;
  font-family: Galmuri11, sans-serif; font-size: max(20px, calc(12px / var(--k, 1))); cursor: pointer; box-shadow: inset 0 3px 0 rgba(255,255,255,.13), inset 0 -3px 0 rgba(0,0,0,.4); }
.np-btn:active { transform: translateY(1px); }
.np-btn.np-main { background: linear-gradient(#ffd36b, #e09b1d); color: #3a1d00; }
`;

function el (tag, cls, text)
{
    const e = document.createElement(tag);

    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;

    return e;
}

function btn (label, cls, onClick)
{
    const b = el('button', cls ? `np-btn ${cls}` : 'np-btn', label);

    b.type = 'button';
    b.addEventListener('click', onClick);

    return b;
}

export const isNamePopupOpen = () => !!root;

// opts = { current 지금 지어 준 이름(없으면 ''), autoName 원래 이름, onSave(이름 — 빈 글이면 원래 이름으로) }
export function openNamePopup (opts)
{
    closeNamePopup();

    const box = document.getElementById('game-container');

    if (!box) return;
    if (!document.getElementById('np-style'))
    {
        const s = document.createElement('style');

        s.id = 'np-style';
        s.textContent = CSS;
        document.head.appendChild(s);
    }
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';

    root = el('div', 'np-root');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', '이름 짓기');
    // 창에서 누른 손가락·키보드가 뒤쪽 게임에 닿지 않게
    [ 'mousedown', 'mouseup', 'touchstart', 'touchend', 'touchmove', 'pointerdown', 'pointerup', 'wheel', 'keydown', 'keyup' ]
        .forEach((t) => root.addEventListener(t, (e) => e.stopPropagation()));
    root.appendChild(el('div', 'np-dim'));

    const stage = el('div', 'np-stage');
    const panel = el('div', 'np-panel');
    const input = el('input', 'np-in');
    const count = el('div', 'np-count');

    input.type = 'text';
    input.value = opts.current || '';
    input.placeholder = opts.autoName || '이름';
    input.setAttribute('enterkeyhint', 'done');
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('autocapitalize', 'off');
    input.spellcheck = false;
    // maxlength는 한글 조합 중에 글자를 잘라 먹는 폰이 있어서 쓰지 않고, 글자 수만 보여 주다가 저장할 때 자른다
    const update = () =>
    {
        const n = nameLen(input.value.trim());

        count.textContent = `${n} / ${NAME_MAX}`;
        count.className = n > NAME_MAX ? 'np-count np-over' : 'np-count';
    };
    let composing = false;

    input.addEventListener('compositionstart', () => { composing = true; });
    input.addEventListener('compositionend', () => { composing = false; update(); });
    input.addEventListener('input', update);
    update();

    const save = () =>
    {
        opts.onSave(cleanName(input.value));
        closeNamePopup();
    };

    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !composing && !e.isComposing) { e.preventDefault(); save(); } });

    const row = el('div', 'np-row');

    row.append(
        btn('원래 이름으로', '', () => { opts.onSave(''); closeNamePopup(); }),
        btn('취소', '', closeNamePopup),
        btn('저장', 'np-main', save)
    );
    panel.append(
        el('div', 'np-head', '이름 짓기'),
        el('div', 'np-text', `최대 ${NAME_MAX}글자 · 비워 두면 원래 이름(${opts.autoName})으로 보여요`),
        input, count, row
    );
    stage.appendChild(panel);
    root.appendChild(stage);
    box.appendChild(root);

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
    root.cleanup = () => { if (ro) ro.disconnect(); else window.removeEventListener('resize', fit); };

    setTimeout(() => { if (root) input.focus(); }, 50);
}

// 창 닫기 (입력칸까지 통째로 없앤다). 떠 있지 않으면 아무것도 안 함
export function closeNamePopup ()
{
    if (!root) return;
    const r = root;

    root = null;
    r.cleanup();
    r.remove();
}
