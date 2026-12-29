// 구글 계정 저장 연동의 화면 (기획서 10.25): 타이틀 [구글 로그인] 창과 "어느 진행도로 할까요?" 창.
// 저장 옮기기 창(savePopup.js)과 같은 틀을 쓴다. 언제 올리고 받을지는 cloudSave.js.
import { openFrame, isSavePopupOpen, el, btn, setMsg } from '../savePopup';
import { isBannerOpen } from '../bannerPopup';
import { SV } from '../save';
import { cloud, startCloud, watchCloud, loadCloud, cloudReady, signInCloud, signOutCloud, sync, choose } from './cloudSave';

const when = (ms) => (ms ? new Date(ms).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');

// 타이틀 버튼 글씨
export const cloudLabel = () => ({
    off: '구글 로그인', conflict: '진행도 고르기', error: '구글 저장 멈춤', old: '새로 고침 필요', busy: '구글 확인 중'
}[cloud.status] || '구글 저장 켜짐');

const STATE = {
    busy: () => [ '구글 저장을 확인하고 있어요…' ],
    ok: () => [ cloud.at ? `저장돼 있어요. 마지막 저장: ${when(cloud.at)}` : '연결됐어요. 한 판 하면 저절로 저장돼요.', 'good' ],
    wait: () => [ '다른 기기의 진행도를 곧 이어받아요. 창을 닫아 주세요.' ],
    error: () => [ '지금은 구글에 연결할 수 없어요. 이 기기에는 저장되고 있고, 연결되면 저절로 올라가요.', 'bad' ],
    old: () => [ '더 새 버전의 게임에서 저장했어요. 게임을 새로 고침해 주세요.', 'bad' ],
    conflict: () => [ '두 기기의 진행도가 달라요. [진행도 고르기]를 눌러 주세요.', 'bad' ]
};

// 카톡·인스타 등 앱 안에서 열린 창에서는 구글이 로그인을 막는다
const inApp = () => /KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(inapp|Line\/|; wv\)/i.test(navigator.userAgent);

function why (e)
{
    const c = (e && e.code) || '';

    if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return '로그인을 끝내지 않았어요. 다시 눌러 주세요.';
    if (c === 'auth/popup-blocked') return '브라우저가 로그인 창을 막았어요. 팝업을 허용하거나 크롬·사파리에서 열어 주세요.';
    if (c === 'auth/network-request-failed') return '인터넷 연결을 확인하고 다시 눌러 주세요.';

    return `로그인하지 못했어요. (${c || '알 수 없는 오류'})`;
}

let stop = null;

// 로그인 창. note = 처음에 보여 줄 말
export function openAccount (note = '')
{
    const panel = openFrame('구글 계정으로 저장');

    if (!panel) return;

    const text = el('div', 'sp-text');
    const msg = el('div', 'sp-msg');
    const row = el('div', 'sp-row');
    let signing = false;
    let wasIn = false;

    const draw = () =>
    {
        if (!panel.isConnected) { if (stop) stop(); stop = null; return; }
        row.replaceChildren();

        if (!cloud.user)
        {
            if (wasIn) setMsg(msg, ''); // 로그인돼 있을 때의 "저장돼 있어요"를 지움
            wasIn = false;
            text.textContent = '구글 계정으로 로그인하면 진행도가 저절로 저장되고,\n다른 기기에서 같은 계정으로 로그인해 이어서 할 수 있어요.\n로그인하지 않아도 게임은 그대로 할 수 있어요.';

            const b = btn(cloudReady() ? '구글로 로그인' : '준비하는 중…', 'sp-main', async () =>
            {
                signing = true;
                b.disabled = true;
                setMsg(msg, '로그인 창에서 계정을 골라 주세요.');
                try { await signInCloud(); }
                catch (e) { setMsg(msg, why(e), 'bad'); }
                signing = false;
                draw();
            });

            b.disabled = signing || !cloudReady() || inApp();
            row.append(b);

            return;
        }

        wasIn = true;
        text.textContent = `${cloud.user.email}\n로그인돼 있어요. 진행도는 저절로 저장돼요.`;
        setMsg(msg, ...(note && cloud.status === 'ok' ? [ note, 'good' ] : (STATE[cloud.status] || STATE.busy)()));

        const now = cloud.status === 'conflict'
            ? btn('진행도 고르기', 'sp-main', openChoose)
            : btn('지금 저장', 'sp-main', () => { note = ''; sync(); });

        now.disabled = cloud.status === 'busy' || cloud.status === 'wait';
        row.append(btn('로그아웃', '', async () =>
        {
            try { await signOutCloud(); setMsg(msg, '로그아웃했어요. 이 기기의 진행도는 그대로 있어요.'); }
            catch (e) { setMsg(msg, '로그아웃하지 못했어요. 다시 눌러 주세요.', 'bad'); }
        }), now);
    };

    panel.append(text, row, msg);
    if (stop) stop();
    stop = watchCloud(draw);
    draw();

    if (inApp()) setMsg(msg, '이 앱 안에서는 구글 로그인이 안 돼요. 메뉴에서 "다른 브라우저로 열기"를 눌러 크롬이나 사파리로 열어 주세요.', 'bad');
    else if (!cloudReady())
    {
        loadCloud().then(draw, () => setMsg(msg, '인터넷 연결을 확인하고 창을 다시 열어 주세요.', 'bad'));
    }
}

// 양쪽이 다 바뀌었을 때
function openChoose ()
{
    const r = cloud.remote;
    const panel = r && openFrame('어느 진행도로 할까요?');

    if (!panel) return;

    const msg = el('div', 'sp-msg');
    const row = el('div', 'sp-row');
    const pick = async (which) =>
    {
        row.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        setMsg(msg, '바꾸는 중…');

        const ok = await choose(which);

        if (panel.isConnected) openAccount(ok ? '이 기기의 진행도로 저장했어요.' : '');
    };

    row.append(btn(`구글 저장 (Lv.${r.lv})`, '', () => pick('cloud')), btn(`이 기기 (Lv.${SV.lv})`, '', () => pick('device')));
    panel.append(
        el('div', 'sp-text', `이 기기와 구글에 저장된 진행도가 서로 달라요.\n\n구글 저장: 크레 Lv.${r.lv}${r.at ? ` · ${when(r.at)}에 저장` : ''}\n이 기기: 크레 Lv.${SV.lv}\n\n고르지 않은 쪽은 [설정] → [저장 불러오기]의 [되돌리기]로 한 번 되살릴 수 있어요.`),
        row, msg
    );
}

// 게임을 켤 때 한 번 (main.js)
export function setupCloud (game)
{
    const calm = () => [ 'Title', 'Nest' ].some((k) => game.scene.isActive(k) && !game.scene.getScene(k).modal);
    let asked = null;

    startCloud({
        canReload: () => calm() && (!isSavePopupOpen() || game.scene.isActive('Title')),
        // 고르기 창은 한 번만 저절로 띄운다. 닫았으면 타이틀 [진행도 고르기]로 다시 연다
        askUser: () =>
        {
            if (asked === cloud.remote || !calm() || isBannerOpen()) return;
            asked = cloud.remote;
            openChoose();
        }
    });
}
