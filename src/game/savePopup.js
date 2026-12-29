// 저장 옮기기 창: [저장 내보내기] / [저장 불러오기] (타이틀 화면 버튼으로 연다. 판 진행 중에는 열 수 없다)
// 코드 만들기·읽기·되돌리기는 saveTransfer.js가 맡고, 여기는 화면만 그린다.
//
// 게임 그림(캔버스) 위에 웹페이지 요소(HTML)로 띄운다(배너 팝업 bannerPopup.js와 같은 방식). 이유:
// - 휴대폰에서 길게 눌러 붙여넣기·복사가 되려면 진짜 입력칸(<textarea>)이어야 한다.
// 크기는 게임 좌표(높이 720)로 정하고, 화면 높이에 맞춰 통째로 줄이거나 키운다.
// 창을 닫거나 화면(씬)이 바뀌면 closeSavePopup()으로 입력칸까지 통째로 없앤다(Title 씬이 shutdown 때 부름).
import { exportCode, decode, importCode, hasBackup, undoImport } from './saveTransfer';

const PANEL_W = 780;

let root = null; // 떠 있는 창(없으면 null)

// 크기는 게임 좌표(높이 720)로 적고 통째로 줄이는데, 폰에서는 반쯤으로 줄어 글씨·버튼이 너무 작아진다.
// 그래서 글씨·버튼 크기는 max(원래 크기, 실제 화면 12px·40px이 되는 크기)로 적는다. --k = 줄이는 배율(fit에서 넣음)
const CSS = `
.sp-root { position: absolute; inset: 0; z-index: 11; overflow: hidden; touch-action: manipulation;
  font-family: Galmuri11, sans-serif; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; }
.sp-dim { position: absolute; inset: 0; background: rgba(8, 5, 3, 0.78); }
.sp-stage { position: absolute; left: 0; top: 0; height: 720px; transform-origin: 0 0;
  display: flex; align-items: center; justify-content: center; }
.sp-panel { position: relative; width: ${PANEL_W}px; box-sizing: border-box; padding: 0 28px 26px;
  background: #2b2119; border: 4px solid #5c4632; box-shadow: 0 0 0 4px #0b0705, 0 12px 40px rgba(0,0,0,.6);
  display: flex; flex-direction: column; gap: 14px; color: #f7eddb; }
.sp-head { height: 72px; display: flex; align-items: center; color: #ffc04a;
  font-family: Galmuri14, Galmuri11, sans-serif; font-size: 28px; }
.sp-x { position: absolute; right: -24px; top: -24px; width: 100px; height: 100px; padding: 0; margin: 0;
  border: 0; background: transparent; cursor: pointer; display: flex; align-items: center; justify-content: center; }
.sp-x span { width: max(56px, calc(40px / var(--k, 1))); height: max(56px, calc(40px / var(--k, 1))); box-sizing: border-box; background: #3b2c20; border: 3px solid #5c4632;
  color: #f7eddb; font-size: 30px; line-height: 1; display: flex; align-items: center; justify-content: center; font-family: Galmuri14, Galmuri11, sans-serif; }
.sp-x:active span { background: #5c4632; }
.sp-text { font-size: max(20px, calc(12px / var(--k, 1))); line-height: 1.5; color: #f7eddb; white-space: pre-line; }
.sp-text b { color: #ffc04a; font-weight: normal; }
.sp-code { display: block; width: 100%; height: 190px; box-sizing: border-box; margin: 0; padding: 12px 14px; resize: none;
  background: #120d0a; color: #ffe2a8; border: 3px solid #5c4632; outline: none; border-radius: 0;
  font-family: monospace; font-size: max(18px, calc(12px / var(--k, 1))); line-height: 1.35; word-break: break-all; overflow-y: auto;
  -webkit-user-select: text; user-select: text; -webkit-touch-callout: default; touch-action: pan-y; }
.sp-code:focus { border-color: #ffc04a; }
.sp-code::placeholder { color: #8a7660; font-family: Galmuri11, sans-serif; }
.sp-row { display: flex; gap: 14px; }
.sp-btn { flex: 1; height: max(68px, calc(40px / var(--k, 1))); padding: 0 10px; border: 3px solid #0b0705; background: #3b2c20; color: #f7eddb;
  font-family: Galmuri11, sans-serif; font-size: max(22px, calc(12px / var(--k, 1))); cursor: pointer; box-shadow: inset 0 3px 0 rgba(255,255,255,.13), inset 0 -3px 0 rgba(0,0,0,.4); }
.sp-btn:active { transform: translateY(1px); }
.sp-btn.sp-main { background: linear-gradient(#ffd36b, #e09b1d); color: #3a1d00; }
.sp-btn:disabled { opacity: 0.4; cursor: default; }
.sp-msg { min-height: 30px; font-size: max(20px, calc(12px / var(--k, 1))); line-height: 1.5; color: #b9a68a; }
.sp-msg.sp-bad { color: #ff9c8a; }
.sp-msg.sp-good { color: #9be38a; }
.sp-ask { position: absolute; inset: 0; background: rgba(8, 5, 3, 0.82); display: flex; align-items: center; justify-content: center; }
.sp-askbox { width: 600px; box-sizing: border-box; padding: 28px; background: #2b2119; border: 4px solid #5c4632;
  box-shadow: 0 0 0 4px #0b0705; display: flex; flex-direction: column; gap: 20px; }
.sp-askbox .sp-head { height: auto; }
`;

function addCss ()
{
    if (document.getElementById('sp-style')) return;

    const s = document.createElement('style');

    s.id = 'sp-style';
    s.textContent = CSS;
    document.head.appendChild(s);
}

export function el (tag, cls, text)
{
    const e = document.createElement(tag);

    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;

    return e;
}

export function btn (label, cls, onClick)
{
    const b = el('button', cls ? `sp-btn ${cls}` : 'sp-btn', label);

    b.type = 'button';
    b.addEventListener('click', onClick);

    return b;
}

// 터치 폰인지 (손가락으로 누르는 화면)
const isTouch = () => window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

export const isSavePopupOpen = () => !!root;

// 창 틀(어두운 막 + 판 + [X])을 만들고 판을 돌려준다
export function openFrame (title)
{
    closeSavePopup();

    const box = document.getElementById('game-container');

    if (!box) return null;

    addCss();
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';

    root = el('div', 'sp-root');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', title);

    // 창에서 누른 손가락·마우스·키보드가 뒤쪽 게임("탭하면 시작")에 닿지 않게 여기서 막는다
    [ 'mousedown', 'mouseup', 'touchstart', 'touchend', 'touchmove', 'pointerdown', 'pointerup', 'wheel', 'keydown', 'keyup' ]
        .forEach((t) => root.addEventListener(t, (e) => e.stopPropagation()));

    root.appendChild(el('div', 'sp-dim'));

    const stage = el('div', 'sp-stage');
    const panel = el('div', 'sp-panel');
    const x = el('button', 'sp-x');

    x.type = 'button';
    x.setAttribute('aria-label', '닫기');
    x.appendChild(el('span', '', '✕'));
    x.addEventListener('click', closeSavePopup);

    panel.append(el('div', 'sp-head', title), x);
    stage.appendChild(panel);
    root.appendChild(stage);
    box.appendChild(root);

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

    root.cleanup = () =>
    {
        if (ro) ro.disconnect();
        else window.removeEventListener('resize', fit);
    };

    return panel;
}

// 판 위에 덮는 확인 창. [취소]는 확인 창만 닫는다
function ask (panel, title, text, yes, onYes)
{
    const wrap = el('div', 'sp-ask');
    const boxEl = el('div', 'sp-askbox');
    const row = el('div', 'sp-row');

    row.append(
        btn('취소', '', () => wrap.remove()),
        btn(yes, 'sp-main', () => { wrap.remove(); onYes(); })
    );
    boxEl.append(el('div', 'sp-head', title), el('div', 'sp-text', text), row);
    wrap.appendChild(boxEl);
    panel.appendChild(wrap);
}

export function setMsg (msg, text, kind)
{
    msg.textContent = text;
    msg.className = kind ? `sp-msg sp-${kind}` : 'sp-msg';
}

// [저장 내보내기]
export function openExport ()
{
    const panel = openFrame('저장 내보내기');

    if (!panel) return;

    const code = exportCode();
    const msg = el('div', 'sp-msg');

    if (!code)
    {
        panel.append(el('div', 'sp-text', '아직 저장된 진행도가 없어요. 한 판 해 본 뒤에 내보낼 수 있어요.'), btn('닫기', 'sp-main', closeSavePopup));

        return;
    }

    const area = el('textarea', 'sp-code');

    area.value = code;
    area.readOnly = true;
    area.spellcheck = false;
    area.setAttribute('aria-label', '저장 코드');
    // 칸을 누르면 코드 전체를 골라 둔다 (길게 눌러 복사하기 쉽게)
    const selectAll = () => { area.focus(); area.setSelectionRange(0, area.value.length); };

    area.addEventListener('focus', () => setTimeout(selectAll, 0));

    const copy = btn('복사', 'sp-main', async () =>
    {
        let ok = false;

        try
        {
            if (navigator.clipboard && window.isSecureContext)
            {
                await navigator.clipboard.writeText(code);
                ok = true;
            }
        }
        catch (e) { ok = false; }

        if (!ok)
        {
            // 예전 방식: 칸의 글자를 골라서 복사
            try { selectAll(); ok = document.execCommand('copy'); }
            catch (e) { ok = false; }
        }

        if (ok) setMsg(msg, '복사했어요! 이제 다른 기기로 보내세요.', 'good');
        else setMsg(msg, '복사가 안 됐어요. 위 칸을 길게 눌러 전체 선택한 뒤 직접 복사해 주세요.', 'bad');
    });

    const guide = el('div', 'sp-text');

    guide.innerHTML = '<b>카톡 "나에게 보내기"</b> 등으로 다른 기기에 옮기세요.<br>다른 기기의 타이틀 화면에서 <b>[저장 불러오기]</b>에 붙여 넣으면 돼요.';
    setMsg(msg, '복사가 안 되면 위 칸을 길게 눌러 직접 복사할 수 있어요.');

    const row = el('div', 'sp-row');

    row.append(copy);
    panel.append(guide, area, row, msg);
}

// [저장 불러오기]. done = 방금 새로 시작했다면 'import'(불러옴) 또는 'undo'(되돌림)
export function openImport (done = null)
{
    const panel = openFrame('저장 불러오기');

    if (!panel) return;

    const area = el('textarea', 'sp-code');
    const msg = el('div', 'sp-msg');

    area.style.height = '150px'; // 위에 [붙여넣기] 줄이 있어서 내보내기 칸보다 조금 낮게 (폰 가로 화면에 다 들어가게)
    area.placeholder = '여기에 저장 코드를 붙여 넣으세요 (칸을 길게 누르면 "붙여넣기"가 나와요)';
    area.spellcheck = false;
    area.autocomplete = 'off';
    area.setAttribute('autocapitalize', 'off');
    area.setAttribute('autocorrect', 'off');
    area.setAttribute('aria-label', '저장 코드 붙여 넣기');
    // 폰에서는 글자판(키보드)을 띄우지 않는다: 가로 화면에서 글자판이 화면을 거의 다 가리고 게임 칸이 작아져서.
    // 길게 눌러 "붙여넣기"는 그대로 된다
    if (isTouch()) area.setAttribute('inputmode', 'none');
    area.addEventListener('input', () => setMsg(msg, ''));

    // 위 줄: [붙여넣기] + 안내. 클립보드를 못 읽는 브라우저·권한을 막은 경우에도 버튼은 늘 보이고,
    // 누르면 "아래 칸에 직접 붙여넣어 주세요"로 안내한다(입력칸은 늘 보임, 길게 눌러 붙여넣기)
    const pasteRow = el('div', 'sp-row');
    const hint = el('div', 'sp-msg');
    const pasteFail = () =>
    {
        setMsg(hint, '바로 붙여넣기가 안 돼요. 아래 칸을 길게 눌러 직접 붙여넣어 주세요.', 'bad');
        try { area.focus(); }
        catch (e) { /* 그대로 */ }
    };

    pasteRow.append(btn('붙여넣기', '', async () =>
    {
        let text = '';

        try
        {
            if (navigator.clipboard && navigator.clipboard.readText && window.isSecureContext) text = await navigator.clipboard.readText();
        }
        catch (e) { text = ''; }

        if (!text || !text.trim()) { pasteFail(); return; }
        area.value = text.trim();
        setMsg(hint, '붙여 넣었어요. 아래 [불러오기]를 누르세요.', 'good');
        setMsg(msg, '');
    }));
    area.addEventListener('input', () => setMsg(hint, ''));
    setMsg(hint, '[붙여넣기]가 안 되면 아래 칸을 길게 눌러 직접 붙여 넣을 수 있어요.');

    const row = el('div', 'sp-row');

    row.append(btn('불러오기', 'sp-main', () =>
    {
        const r = decode(area.value);

        if (!r.ok)
        {
            setMsg(msg, r.why === 'newer'
                ? '더 새 버전의 게임에서 만든 코드예요. 이 기기의 게임을 새로 고침한 뒤 다시 해 주세요.'
                : '코드가 올바르지 않아요. 빠진 글자 없이 전부 붙여 넣었는지 확인해 주세요.', 'bad');

            return;
        }

        ask(panel, '덮어쓰기 확인', `지금 기기의 진행도가 덮어써져요. 계속할까요?\n(불러올 진행도: 크레 Lv.${r.lv})`, '계속', () =>
        {
            const res = importCode(area.value);

            if (!res.ok) setMsg(msg, res.why === 'storage' ? '이 기기에 저장하지 못했어요. 아무것도 바뀌지 않았어요.' : '코드가 올바르지 않아요.', 'bad');
            else setMsg(msg, '불러오는 중…', 'good');
        });
    }));

    // [되돌리기]: 바로 전 불러오기 이전으로 (한 번)
    if (hasBackup())
    {
        row.append(btn('되돌리기', '', () =>
        {
            ask(panel, '되돌리기 확인', '마지막으로 불러오기 전의 진행도로 돌아가요. 계속할까요?\n(되돌리기는 한 번만 할 수 있어요)', '되돌리기', () =>
            {
                const res = undoImport();

                if (!res.ok) setMsg(msg, '되돌리지 못했어요. 아무것도 바뀌지 않았어요.', 'bad');
                else setMsg(msg, '되돌리는 중…', 'good');
            });
        }));
    }

    if (done === 'import') setMsg(msg, '불러왔어요! 잘못 불러왔으면 [되돌리기]로 바로 전 상태로 돌아갈 수 있어요.', 'good');
    else if (done === 'undo') setMsg(msg, '불러오기 전 진행도로 되돌렸어요.', 'good');
    else setMsg(msg, '다른 기기에서 [저장 내보내기]로 만든 코드를 붙여 넣으세요.');

    panel.append(pasteRow, hint, area, row, msg);
}

// 창 닫기 (입력칸까지 통째로 없앤다). 떠 있지 않으면 아무것도 안 함
export function closeSavePopup ()
{
    if (!root) return;

    const r = root;

    root = null;
    r.cleanup();
    r.remove();
}
