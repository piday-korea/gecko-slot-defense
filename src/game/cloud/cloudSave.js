// 구글 계정 저장 연동 (기획서 10.25): 로그인해 두면 진행도를 구글 쪽 저장 공간에 저절로 올리고, 다른 기기에서 이어받는다.
// - 평소 저장은 지금처럼 이 기기(localStorage)에 한다. 인터넷이 없거나 로그인을 안 해도 게임은 똑같이 된다.
// - 올리기: 진행도가 바뀌면 uploadGapSec초에 한 번까지, 화면을 끄거나 다른 앱으로 갈 때는 바로. 판 도중 기록(leftRun)은 판이 끝난 뒤 올린다.
// - 이어받기: 게임을 켤 때·로그인할 때·한참 만에 돌아왔을 때 구글 쪽이 더 새것이면 받아서 새로 시작한다(판 도중에는 하지 않음).
// - 두 기기에서 따로 진행해 양쪽이 다 바뀌었으면 절대 저절로 덮어쓰지 않고, 어느 쪽으로 할지 물어본다.
// 숫자와 Firebase 주소는 src/data/cloud.json. 주소가 비어 있으면 이 기능은 통째로 꺼지고 예전 화면 그대로다.
import CLOUD from '../../data/cloud.json';
import { SV, onSaved } from '../save';
import { snapshot, decode, printOf, applyCloud, keepBackup, CLOUD_KEY } from '../saveTransfer';

const EMU = import.meta.env.DEV && new URLSearchParams(window.location.search).has('emulator');
const CONFIG = EMU ? { apiKey: 'demo', authDomain: 'demo.firebaseapp.com', projectId: 'demo-gecko', appId: 'demo' } : CLOUD.firebase;

export const cloudOn = !!(CONFIG.apiKey && CONFIG.projectId);

// status: 'off' 로그아웃 · 'busy' 확인 중 · 'ok' 저장됨 · 'wait' 이어받기 기다림 · 'conflict' 골라야 함 · 'error' 연결 안 됨 · 'old' 게임이 옛 버전
export const cloud = { status: 'off', user: null, at: 0, remote: null, local: null };

let fire = null;
let loading = null;
let canReload = () => false; // 지금 새로 시작해도 되는 화면인지 (cloudUi.js가 정함)
let askUser = () => {};
let running = null;
let changed = false;
let lastTry = 0;
let fromLogin = false;
const watchers = new Set();

export function watchCloud (fn) { watchers.add(fn); return () => watchers.delete(fn); }

function set (status, more)
{
    Object.assign(cloud, { status }, more);
    watchers.forEach((fn) => fn());
}

// ---------- 이 기기의 연동 기록 { on 로그인해 둠, device 기기 번호, uid, rev 마지막으로 맞춘 번호, print 그때 진행도 지문, at } ----------
function meta ()
{
    try { return JSON.parse(localStorage.getItem(CLOUD_KEY)) || {}; }
    catch (e) { return {}; }
}

function setMeta (o)
{
    const m = { ...meta(), ...o };

    if (!m.device) m.device = Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem(CLOUD_KEY, JSON.stringify(m));

    return m;
}

const linked = (m) => m.uid === cloud.user.uid && m.rev > 0;

// ---------- 연결 ----------
export function loadCloud ()
{
    if (!cloudOn) return Promise.reject(new Error('off'));
    if (!loading)
    {
        loading = import('./cloudFire').then((f) =>
        {
            fire = f.connect(CONFIG, onUser, EMU);
            if (EMU) window.__cloud = { cloud, sync, choose, fire, signOutCloud };

            return fire;
        });
        loading.catch(() => { loading = null; }); // 인터넷이 돌아오면 다시 해 볼 수 있게
    }

    return loading;
}

function onUser (user)
{
    cloud.user = user;
    if (!user) { set('off', { remote: null, local: null }); return; }
    setMeta({ on: true });
    sync();
}

export function startCloud (opts)
{
    if (!cloudOn) return;
    canReload = opts.canReload;
    askUser = opts.askUser;
    onSaved(() => { changed = true; });

    const boot = () => { if (meta().on && !fire) { set('busy'); loadCloud().catch(() => set('error')); } };
    let hiddenAt = 0;

    boot();
    setInterval(tick, 3000);
    window.addEventListener('online', () => { boot(); if (cloud.user && cloud.status === 'error') sync(); });
    document.addEventListener('visibilitychange', () =>
    {
        if (document.hidden) { hiddenAt = Date.now(); upload(); return; }
        if (cloud.user && cloud.status !== 'conflict' && Date.now() - hiddenAt > CLOUD.recheckAfterHiddenSec * 1000) sync();
    });
}

function tick ()
{
    if (!cloud.user || running) return;
    if (cloud.status === 'wait') { if (canReload()) sync(); return; }
    if (cloud.status === 'conflict') { askUser(); return; }
    if (Date.now() - lastTry < CLOUD.uploadGapSec * 1000) return;
    if (cloud.status === 'error') sync();
    else if (changed) upload();
}

// 이 기기에서 바뀐 것만 올린다 (구글 쪽을 먼저 읽지 않아도 되는 가벼운 길)
function upload ()
{
    if (!cloud.user || running || cloud.status !== 'ok' || SV.leftRun) return;
    changed = false;
    const s = snapshot();

    if (!s || s.print === meta().print) return;
    sync(true);
}

// ---------- 맞추기 ----------
export function sync (light = false)
{
    if (!cloud.user || !fire) return Promise.resolve();
    if (!running)
    {
        lastTry = Date.now();
        running = doSync(light).catch(() => { if (cloud.user) set('error'); }).finally(() => { running = null; });
    }

    return running;
}

async function doSync (light)
{
    const uid = cloud.user.uid;

    if (!light) set('busy');

    if (light && linked(meta()) && await push(uid, meta().rev)) return;

    const remote = await fire.read(uid);

    if (!cloud.user || cloud.user.uid !== uid) return;

    const m = meta();
    const mine = snapshot(); // 읽는 동안에도 게임이 저장할 수 있어서 이제 다시 본다
    const link = linked(m);

    if (!remote)
    {
        if (!mine || SV.leftRun) set('ok');
        else if (!await push(uid, 0)) set('error');

        return;
    }

    const theirs = decode(remote.code);

    if (!theirs.ok) { set(theirs.why === 'newer' ? 'old' : 'error'); return; }

    const dirty = !!mine && !(link && mine.print === m.print);
    const same = !!mine && mine.print === printOf(theirs.data);

    if (same || (link && m.rev === remote.rev && !dirty)) { done(uid, remote.rev, printOf(theirs.data), remote.at); return; }

    // 구글 쪽이 내가 마지막으로 맞춘 그대로이거나, 마지막으로 올린 것이 바로 이 기기면 이어서 올린다
    // (올리자마자 화면이 꺼지면 올렸다는 답을 못 받을 수 있다)
    if (link && (m.rev === remote.rev || remote.device === m.device))
    {
        if (SV.leftRun) { setMeta({ rev: remote.rev }); set('ok', { at: remote.at }); changed = true; return; }
        if (!await push(uid, remote.rev)) set('error');

        return;
    }

    if (!dirty || mine.fresh)
    {
        if (canReload()) pull(uid, remote);
        else set('wait');

        return;
    }

    set('conflict', { remote, local: { lv: mine.lv } });
    askUser();
}

function done (uid, rev, print, at)
{
    setMeta({ uid, rev, print, at });
    set('ok', { at, remote: null, local: null });
}

async function push (uid, base)
{
    const s = snapshot();

    if (!s) return false;

    const rev = await fire.write(uid, { code: s.code, lv: s.lv, device: setMeta({}).device }, base);

    if (!rev) return false;
    if (cloud.user && cloud.user.uid === uid) done(uid, rev, s.print, Date.now());

    return true;
}

function pull (uid, remote)
{
    const ok = applyCloud(remote.code, fromLogin ? 'cloud-login' : 'cloud', (print) => setMeta({ uid, rev: remote.rev, print, at: remote.at }));

    if (!ok) set('error');
}

// 양쪽이 다 바뀌었을 때 고른 쪽으로. which = 'cloud' | 'device'. 버린 쪽은 [되돌리기]용으로 남겨 둔다
export async function choose (which)
{
    const { remote, user } = cloud;

    if (!remote || !user || running) return false;
    if (which === 'cloud') { pull(user.uid, remote); return true; }

    set('busy');
    running = (async () =>
    {
        const ok = await push(user.uid, remote.rev);

        if (ok) keepBackup(remote.code);

        return ok;
    })().catch(() => false).finally(() => { running = null; });

    const ok = await running;

    if (!ok) { set('busy'); await sync(); } // 그사이 다른 기기가 또 올렸거나 연결이 끊김: 처음부터 다시 확인

    return ok;
}

// ---------- 로그인·로그아웃 ----------
export const cloudReady = () => !!fire;

export async function signInCloud ()
{
    fromLogin = true;
    await fire.signIn();
}

export async function signOutCloud ()
{
    if (running) await running;
    await fire.signOut();
    fromLogin = false;
    setMeta({ on: false });
}
