// 저장 코드: 이 기기의 진행도를 글자 코드로 내보내고, 다른 기기에서 붙여 넣어 불러온다(서버·로그인 없음).
//
// 무엇을 담나: localStorage에서 이름이 "gecko-slot-defense"로 시작하는 칸 전부(지갑·크레·스킬·업그레이드·도감·일일·꾸미기·설정…).
//   칸 이름을 하나하나 적지 않고 앞글자로 찾기 때문에, 앞으로 저장 칸이 새로 생겨도(이름만 같은 앞글자로 지으면) 저절로 같이 담긴다.
//   단, 그 기기에만 맞는 칸(DEVICE_ONLY: 아이폰 "홈 화면에 추가" 안내를 봤는지, 배너 "오늘 하루 보지 않기")과
//   되돌리기용 백업 칸은 뺀다.
//
// 코드 모양: CRE<형식 번호>.<내용>.<체크섬>
//   내용 = { 칸 이름: 저장된 글자 그대로 } 를 JSON → UTF-8 → base64url(주소에 써도 안전한 글자들)로 바꾼 것
//   체크섬 = 내용 글자의 CRC32(8자리 16진수). 한 글자라도 빠지거나 바뀌면 맞지 않아서 "망가진 코드"로 거절한다.
//
// 예전 코드도 불러와진다: 저장 글자를 그대로 옮기기 때문에, 예전 형식의 저장은 게임을 새로 시작할 때
//   save.js가 평소처럼 지금 형식으로 옮긴다(기존 저장 전환과 같은 길). 코드 모양 자체를 바꿀 일이 생기면
//   FORMAT을 올리고 decode의 readers에 예전 형식 읽는 법을 남겨 둔다.
import { KEY, freezeSave } from './save';

const PREFIX = 'gecko-slot-defense';
const BACKUP_KEY = 'gecko-slot-defense-transfer-backup'; // 불러오기 직전 이 기기 저장 (되돌리기 한 번용, 코드와 같은 모양)
const DONE_KEY = 'gecko-slot-defense-transfer-done'; // 새로 시작한 뒤 "불러왔어요/되돌렸어요"를 알려 주기 (sessionStorage)
export const CLOUD_KEY = 'gecko-slot-defense-cloud'; // 구글 계정 연동 기록 (이 기기에만, cloud/cloudSave.js)
const DEVICE_ONLY = [ 'gecko-slot-defense-a2hs', 'gecko-slot-defense-banner-hide', CLOUD_KEY ];
const FORMAT = 1; // 코드 형식 번호
const HEAD = 'CRE';

// 코드에 담을 칸인지
const isGameKey = (k) => typeof k === 'string' && k.startsWith(PREFIX) && k !== BACKUP_KEY && k !== DONE_KEY && !DEVICE_ONLY.includes(k);

// ---------- 글자 바꾸기 도구 ----------
let crcTable = null;

function crc32 (str)
{
    if (!crcTable)
    {
        crcTable = new Uint32Array(256);
        for (let n = 0; n < 256; n++)
        {
            let c = n;

            for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
            crcTable[n] = c >>> 0;
        }
    }

    let crc = 0xffffffff;

    for (let i = 0; i < str.length; i++) crc = crcTable[(crc ^ str.charCodeAt(i)) & 0xff] ^ (crc >>> 8);

    return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

function toB64url (text)
{
    const bytes = new TextEncoder().encode(text);
    let bin = '';

    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));

    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url (s)
{
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = new Uint8Array(bin.length);

    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

// ---------- 지금 기기 저장 읽기·쓰기 ----------
function readAll ()
{
    const data = {};

    for (let i = 0; i < localStorage.length; i++)
    {
        const k = localStorage.key(i);

        if (isGameKey(k)) data[k] = localStorage.getItem(k);
    }

    return data;
}

// 이 기기의 게임 칸을 모두 지우고 data로 바꾼다. 실패하면(저장 공간 부족 등) 원래대로 돌려 놓고 false
function writeAll (data)
{
    const before = readAll();
    const put = (d) =>
    {
        for (const k of Object.keys(readAll())) localStorage.removeItem(k);
        for (const [ k, v ] of Object.entries(d)) localStorage.setItem(k, v);
    };

    try { put(data); return true; }
    catch (e)
    {
        try { put(before); }
        catch (e2) { /* 되돌리기도 안 되면 할 수 있는 게 없다 */ }

        return false;
    }
}

// ---------- 코드 만들기·읽기 ----------
function encode (data)
{
    const body = toB64url(JSON.stringify(data));

    return `${HEAD}${FORMAT}.${body}.${crc32(body)}`;
}

// 형식 번호별 "내용 → { 칸 이름: 글자 }" 읽는 법 (형식을 바꾸면 예전 것을 여기 남겨 둔다)
const readers = {
    1: (body) => JSON.parse(fromB64url(body))
};

// 코드 읽기. 결과 { ok: true, data } 또는 { ok: false, why: 'bad' | 'newer' }
export function decode (code)
{
    try
    {
        // 카톡 등에서 줄바꿈·띄어쓰기·보이지 않는 글자(폭 없는 빈칸)가 끼어들 수 있어서 모두 뺀다.
        // 코드 앞뒤에 다른 글(예: "내 저장 코드:")이 붙어 와도 코드 부분만 찾아 읽는다
        const s = String(code || '').replace(/[\s\u200b-\u200d\u2060\ufeff]+/g, '');
        const m = /CRE(\d+)\.([A-Za-z0-9_-]+)\.([0-9a-f]{8})(?![0-9a-z])/i.exec(s);

        if (!m) return { ok: false, why: 'bad' };

        const fmt = parseInt(m[1], 10);

        if (fmt > FORMAT) return { ok: false, why: 'newer' };
        if (!readers[fmt] || crc32(m[2]) !== m[3].toLowerCase()) return { ok: false, why: 'bad' };

        const data = readers[fmt](m[2]);

        if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, why: 'bad' };

        // 칸 이름·값 확인: 게임 칸만, 값은 글자
        for (const [ k, v ] of Object.entries(data))
        {
            if (!isGameKey(k) || typeof v !== 'string') return { ok: false, why: 'bad' };
        }

        // 크레 저장(본 저장)이 있고 읽을 수 있어야 한다
        const main = JSON.parse(data[KEY] || 'null');

        if (!main || typeof main !== 'object' || !(main.lv >= 1)) return { ok: false, why: 'bad' };

        return { ok: true, data, lv: main.lv };
    }
    catch (e)
    {
        return { ok: false, why: 'bad' };
    }
}

// 이 기기의 진행도를 코드로. 저장이 없거나 못 읽으면 null
export function exportCode ()
{
    try
    {
        const data = readAll();

        if (!data[KEY]) return null;

        return encode(data);
    }
    catch (e)
    {
        return null;
    }
}

// 게임을 새로 시작 (페이지 새로 고침). 그 전에 저장을 막아서 방금 넣은 진행도가 덮어써지지 않게
function restart (what)
{
    freezeSave();
    try { sessionStorage.setItem(DONE_KEY, what); }
    catch (e) { /* 알림만 못 띄울 뿐 */ }
    window.location.reload();
}

// 불러오기: 지금 저장을 백업해 두고, 코드의 저장으로 바꾼 뒤 새로 시작. 실패하면 { ok: false, why }
export function importCode (code)
{
    const r = decode(code);

    if (!r.ok) return r;

    try
    {
        const cur = readAll();

        // 지금 기기에 저장이 있으면 백업 (없으면 예전 백업도 지움: 되돌릴 게 없음)
        if (cur[KEY]) localStorage.setItem(BACKUP_KEY, encode(cur));
        else localStorage.removeItem(BACKUP_KEY);
    }
    catch (e)
    {
        return { ok: false, why: 'storage' };
    }

    if (!writeAll(r.data)) return { ok: false, why: 'storage' };

    restart('import');

    return { ok: true };
}

// 되돌리기할 백업이 있는지
export function hasBackup ()
{
    try { return decode(localStorage.getItem(BACKUP_KEY)).ok; }
    catch (e) { return false; }
}

// 되돌리기: 불러오기 바로 전 저장으로 돌아가고 새로 시작 (한 번만: 백업은 지움)
export function undoImport ()
{
    let r;

    try { r = decode(localStorage.getItem(BACKUP_KEY)); }
    catch (e) { return { ok: false, why: 'storage' }; }

    if (!r.ok) return { ok: false, why: 'nobackup' };
    if (!writeAll(r.data)) return { ok: false, why: 'storage' };

    try { localStorage.removeItem(BACKUP_KEY); }
    catch (e) { /* 지우지 못해도 진행도는 돌아왔다 */ }

    restart('undo');

    return { ok: true };
}

// ---------- 구글 계정 연동용 (cloud/cloudSave.js) ----------
// 켜 두기만 해도 바뀌는 칸(founders는 도감 크레의 무늬 번호를 처음 볼 때 저절로 만드는 것): 이것만 다르면 "진행도가 바뀌었다"고 보지 않는다
const IDLE = [ 'lastSeen', 'offMin', 'daily', 'ads', 'settings', 'leftRun', 'founders' ];

// 칸 순서와 상관없이 같은 내용이면 같은 글자
const sorted = (v) => (v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map((k) => [ k, sorted(v[k]) ]))
    : Array.isArray(v) ? v.map(sorted) : v);

// 진행도 지문: 두 저장이 같은 진행도인지 견주는 짧은 글자
export function printOf (data)
{
    const main = JSON.parse(data[KEY]);

    for (const k of IDLE) delete main[k];

    return crc32(toB64url(JSON.stringify(sorted({ ...data, [KEY]: main }))));
}

// 이 기기의 지금 진행도 { code, print, lv, fresh 아직 아무것도 안 했는지 }. 저장이 없으면 null
export function snapshot ()
{
    const data = readAll();

    if (!data[KEY]) return null;

    const main = JSON.parse(data[KEY]);
    const fresh = !(main.runs > 0) && !(main.lv > 1) && !(main.best > 0) && !(main.cres && main.cres.length) && !main.leftRun;

    return { code: encode(data), print: printOf(data), lv: main.lv, fresh };
}

// [되돌리기]용으로 이 저장 코드를 남겨 둔다
export function keepBackup (code)
{
    try { localStorage.setItem(BACKUP_KEY, code); }
    catch (e) { /* 못 남겨도 진행도는 그대로 */ }
}

// 구글에서 받은 저장으로 바꾸고 새로 시작. onWritten(지문) = 바꾼 직후 연동 기록을 남길 때
export function applyCloud (code, what, onWritten)
{
    const r = decode(code);

    if (!r.ok) return false;

    try
    {
        const cur = readAll();

        if (cur[KEY]) keepBackup(encode(cur));
        if (!writeAll(r.data)) return false;
        freezeSave();
        onWritten(printOf(r.data));
    }
    catch (e) { return false; }

    restart(what);

    return true;
}

// 새로 시작한 직후 한 번: 방금 불러왔는지('import')·되돌렸는지('undo')·구글에서 이어받았는지('cloud'·'cloud-login'), 아니면 null
export function takeTransferDone ()
{
    try
    {
        const v = sessionStorage.getItem(DONE_KEY);

        sessionStorage.removeItem(DONE_KEY);

        return v;
    }
    catch (e)
    {
        return null;
    }
}
