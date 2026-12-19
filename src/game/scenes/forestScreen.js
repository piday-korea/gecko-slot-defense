// 뉴칼레도니아 숲 창 (기획서 10.21): 둥지 [뉴칼레도니아] → 화면 전체를 덮는 숲.
//   나무 14그루 = 모프마다 자기 나무(뒷줄 7 · 앞줄 7). 서식하는 모프 나무에는 크레가 최대 3마리(가장 최근에 부화한 순서) 앉아 있고,
//   나무 아래 이름판에 "아잔틱 3마리" + 버프 내용 + 단계 칸(■■□□). 아직 서식하지 않는 모프는 흐린 실루엣 나무와 "?".
//   위 줄 [받는 버프]: 지금 받는 버프 전체를 한눈에. 나무를 누르면 그 모프 크레 목록(matingScreen.js creList 재사용: [둥지로] [놓아주기]).
// 그림은 art/forestArt.js(코드로 찍은 픽셀, 바탕은 한 장으로 구워 둠). 움직이는 것은 덩굴(살짝 흔들림)·햇살(천천히 밝아졌다 어두워짐)·크레뿐.
// 규칙·숫자는 forest/forestLogic.js, data/forest.json. 씬에 text·button·openModal·closeModal·toast(uiKit.js, Nest.js)가 있어야 한다.
import { initSound, sfx } from '../audio/sfx';
import { playBgm, bgmFor } from '../audio/bgm';
import { SV } from '../save';
import { C, isSmall, sceneH, tapSize, scrollView, fs } from './uiKit';
import { morphName } from '../morph/morphLogic';
import { morphKey, morphSilKey } from '../art/morphArt';
import { ensureCreArt, creTexKey } from '../art/creArt';
import { makeForestBg, ensureVine, U } from '../art/forestArt';
import { view, hatchedCount, STORAGE_MAX } from '../mating/creLogic';
import { morphOf } from '../mating/genetics';
import { creList } from './matingScreen';
import { FOREST, MORPH_IDS, MAX_TIER, TIERS, habitatList, buffDesc } from '../forest/forestLogic';

const GREEN = '#9be36b';
const BG_KEY = 'forest-bg';
const PER_ROW = Math.ceil(MORPH_IDS.length / 2);

// 그 모프로 서식하는 부화한 크레 id (최근 부화 먼저)
const cresOf = (m) => SV.cres.filter((c) => morphOf(c.g) === m).sort((a, b) => b.born - a.born);

// 단계 칸 ■■□□ 그리기 (g 그래픽, 가운데 cx, 위 y, 칸 크기 s)
function pips (g, cx, y, s, tier)
{
    const gap = Math.max(3, Math.round(s / 4));
    const w = MAX_TIER * s + (MAX_TIER - 1) * gap;
    let x = Math.round(cx - w / 2);

    for (let i = 0; i < MAX_TIER; i++, x += s + gap)
    {
        g.fillStyle(0x0b0705).fillRect(x, y, s, s);
        g.fillStyle(i < tier ? 0x9be36b : 0x3a3328).fillRect(x + 2, y + 2, s - 4, s - 4);
        if (i < tier) g.fillStyle(0xd8f7b0).fillRect(x + 2, y + 2, s - 4, 2);
    }

    return w;
}

// ---------- 숲 ----------
export function openForest (scene)
{
    if (scene.modal) { scene.modal.destroy(); scene.modal = null; }
    playBgm(bgmFor('newcal')); // 숲 곡 (창을 닫으면 둥지가 둥지 곡으로 되돌림, 기획서 10.24)

    const W = scene.L.W;
    const H = sceneH(scene);
    const small = isSmall(scene);
    const m = scene.openModal(W, H);
    const c = m.c;
    const anim = []; // 멈출 트윈 대상
    const timers = [];
    const bh = tapSize(scene, 52);
    const list = habitatList();
    const active = list.filter((h) => h.tier > 0).length;

    // 숲은 화면 전체를 덮으니 뒤 화면(둥지)은 그리지 않는다 (느려지지 않게). 창이 닫히면 다시 보임
    const backUi = scene.ui;

    if (backUi) backUi.setVisible(false);
    c.once('destroy', () =>
    {
        for (const t of timers) t.remove();
        scene.tweens.killTweensOf(anim);
        if (backUi && backUi.scene) backUi.setVisible(true);
    });

    // 숲 칸 (판 테두리 안쪽, 위 줄 아래)
    const HEAD = bh + 20;
    const fx = 9;
    const fy = 9 + HEAD;
    const fw = W - 18;
    const fh = H - 9 - fy;

    // 이름판 높이: 이름 줄 + (큰 화면) 버프 줄 + 단계 칸
    const pipS = Math.max(12, fs(scene, 12));
    const showDesc = true;
    const labelH = fs(scene, 15) + (showDesc ? fs(scene, 13) + 4 : 0) + pipS + 22;
    const bandH = fh / 2;
    const colW = fw / PER_ROW;
    const reach = Math.min(colW * 0.42, 76);
    const spots = list.map((h, i) =>
    {
        const row = i < PER_ROW ? 0 : 1;
        const k = row ? i - PER_ROW : i;
        const top = fy + row * bandH;
        const ground = Math.round(top + bandH - labelH - 10);
        const tz = ground - top;

        return {
            ...h, row, top, ground, tz, reach, x: Math.round(fx + (k + (row ? 0.62 : 0.38)) * colW), mid: Math.round(fx + (k + 0.5) * colW),
            perchR: Math.round(ground - tz * 0.3), perchL: Math.round(ground - tz * 0.56), on: h.n > 0, trunkTop: fy
        };
    });
    const grounds = [ spots[0].ground, spots[PER_ROW].ground ];

    // 1) 바탕 (한 장)
    makeForestBg(scene, BG_KEY, fw, fh, spots.map((s) => ({ ...s, x: s.x - fx, ground: s.ground - fy, top: 0, perchL: s.perchL - fy, perchR: s.perchR - fy })), grounds.map((y) => y - fy));
    c.add(scene.add.image(fx, fy, BG_KEY).setOrigin(0).setScale(U).setCrop(0, 0, Math.ceil(fw / U), Math.ceil(fh / U)));

    // 2) 은은한 햇살 (왼쪽 위에서 비스듬히, 더하기 섞기)
    const rays = scene.add.graphics().setBlendMode('ADD');

    for (let i = 0; i < 4; i++)
    {
        const x0 = fx + fw * (0.08 + i * 0.24);
        const wTop = 26 + (i % 2) * 18;
        const slant = fh * 0.45;

        rays.fillStyle(0xfff0b8, 0.05 + (i % 2) * 0.02);
        rays.fillPoints([ { x: x0, y: fy }, { x: x0 + wTop, y: fy }, { x: x0 + wTop * 2.4 + slant, y: fy + fh }, { x: x0 + slant, y: fy + fh } ], true);
    }
    c.add(rays);
    anim.push(rays);
    scene.tweens.add({ targets: rays, alpha: { from: 0.55, to: 1 }, duration: 4200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // 3) 늘어진 덩굴 (살짝 흔들림)
    const nVine = Math.round(fw / 120);

    for (let i = 0; i < nVine; i++)
    {
        const r = (Math.sin(i * 91.7) + 1) / 2;
        const len = 14 + Math.round(r * 26);
        const vk = ensureVine(scene, len, i % 4);
        const v = scene.add.image(fx + (i + 0.5) * fw / nVine + (r - 0.5) * 40, fy + 6 * U, vk).setOrigin(0.5, 0).setScale(U).setAngle(-2);

        c.add(v);
        anim.push(v);
        scene.tweens.add({ targets: v, angle: 2, duration: 2600 + r * 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: r * 1200 });
    }

    // 4) 나무마다 크레(최대 3마리) · 실루엣 · 이름판 · 누르는 곳
    const cres = []; // { img, kind: 'R' | 'L' | 'T', st, id, x0, y0, lo, hi }
    const CS = 2; // 크레 그림 배율

    for (const s of spots)
    {
        if (s.on)
        {
            cresOf(s.id).slice(0, FOREST.view.maxCresPerTree).forEach((cr, k) =>
            {
                const v = view(cr.id);

                if (!v) return;
                ensureCreArt(scene, v, v.stage);
                const img = scene.add.image(0, 0, creTexKey(v.id, v.stage, 0)).setOrigin(0.5, 1).setScale(CS);
                const hw = img.displayWidth / 2;
                const o = { img, id: v.id, st: v.stage, f: 0 };

                if (k === 0) // 오른쪽 아래 가지
                {
                    Object.assign(o, { kind: 'R', lo: s.x + 16 + hw, hi: Math.min(s.x + 14 + s.reach - hw * 0.4, fx + fw - 4 - hw) });
                    o.hi = Math.max(o.lo, o.hi);
                    img.setPosition(Math.max(o.lo, Math.min(o.hi, s.x + 16 + s.reach * 0.5)), s.perchR + 1);
                }
                else if (k === 1) // 왼쪽 위 가지 (왼쪽을 봄)
                {
                    Object.assign(o, { kind: 'L', lo: Math.max(s.x - 14 - s.reach + hw * 0.4, fx + 4 + hw), hi: s.x - 16 - hw });
                    o.lo = Math.min(o.lo, o.hi);
                    img.setFlipX(true).setPosition(Math.max(o.lo, Math.min(o.hi, s.x - 16 - s.reach * 0.5)), s.perchL + 1);
                }
                else // 줄기를 타고 오르는 중 (머리가 위, 줄기 왼쪽 면에 붙음)
                {
                    const lo = s.top + hw + 30;
                    const hi = s.perchL - hw - 8;

                    Object.assign(o, { kind: 'T', lo, hi: Math.max(lo, hi) });
                    img.setAngle(-90).setPosition(s.x - 13, Math.round((o.lo + o.hi) / 2));
                }
                c.add(img);
                anim.push(img);
                cres.push(o);
            });
        }
        else
        {
            // 아직 없음: 흐린 실루엣 크레 + "?"
            if (scene.textures.exists(morphSilKey(s.id)))
            {
                const sil = scene.add.image(s.x + 16 + s.reach * 0.5, s.perchR + 1, morphSilKey(s.id)).setOrigin(0.5, 1).setAlpha(0.45);

                sil.setScale(Math.min(1, (s.reach - 6) / sil.width));
                c.add(sil);
            }
            const q = scene.text(c, s.x, s.perchL - 6, '?', 34, '#c9d6b8', { big: true }).setOrigin(0.5, 1).setAlpha(0.8);

            anim.push(q);
        }

        // 이름판
        const pw = Math.min(colW - 12, 260);
        const px = Math.round(s.mid - pw / 2); // 이름판은 칸 가운데 (나무는 앞뒤 줄이 엇갈리게 조금 옆에)
        const lx = s.mid;
        const py = s.ground + 8;
        const g = scene.add.graphics();

        c.add(g);
        g.fillStyle(0x0b0705, 0.92).fillRect(px, py, pw, labelH);
        g.fillStyle(s.on ? 0x3b2c1e : 0x262420, 0.95).fillRect(px + 3, py + 3, pw - 6, labelH - 6);
        g.fillStyle(0xffffff, 0.08).fillRect(px + 3, py + 3, pw - 6, 2);

        const name = s.on ? `${morphName(s.id)} ${s.n}마리` : '?';
        const nt = scene.text(c, lx, py + 7, name, 15, s.on ? C.cream : C.mut, { shadow: 0, align: 'center' }).setOrigin(0.5, 0);

        if (nt.width > pw - 8) nt.setText(s.on ? `${morphName(s.id)} ${s.n}` : '?'); // 좁으면 "마리"를 뺌
        if (nt.width > pw - 8) nt.setScale((pw - 8) / nt.width);
        let ty = nt.y + nt.height + 2;

        if (showDesc)
        {
            const dt = scene.text(c, lx, ty, s.on ? s.desc : '아직 살지 않아요', 13, s.on ? GREEN : '#8a8478', { shadow: 0, align: 'center' }).setOrigin(0.5, 0);

            if (dt.width > pw - 8 && s.on) dt.setText(buffDesc(s.id, s.tier, true)); // 좁으면 짧은 글 ("스킬 대기 -2%")
            if (dt.width > pw - 8) dt.setScale((pw - 8) / dt.width); // 그래도 넘치면 조금만 줄임
            ty += fs(scene, 13) + 4;
        }
        pips(g, lx, Math.round(ty + 2), pipS, s.tier);

        // 누르는 곳: 나무 + 이름판
        const z = scene.add.zone(Math.round(s.mid - colW / 2), s.top, colW, py + labelH - s.top).setOrigin(0).setInteractive();

        c.add(z);
        z.on('pointerup', () =>
        {
            initSound(scene);
            if (s.on) openForestList(scene, s.id);
            else { sfx.no(); scene.toast('아직 이 나무에 사는 크레가 없어요 · 메이팅으로 부화시키면 버프가 생겨요'); }
        });
    }

    // 5) 크레 움직임: 숨쉬기(대기 0·1) + 가끔 천천히 기어가기 / 고개 돌리기 (한 번에 한두 마리만)
    timers.push(scene.time.addEvent({
        delay: 650, loop: true, callback: () =>
        {
            for (const o of cres) { if (Math.random() < 0.5) continue; o.f = 1 - o.f; if (o.img.active) o.img.setTexture(creTexKey(o.id, o.st, o.f)); }
        }
    }));
    const [ e0, e1 ] = FOREST.view.moveEvery;
    const act = () =>
    {
        if (cres.length)
        {
            const o = cres[Math.floor(Math.random() * cres.length)];
            const im = o.img;

            if (im.active && !scene.tweens.isTweening(im))
            {
                if (o.kind === 'T')
                {
                    if (Math.random() < 0.6 && o.hi > o.lo)
                    {
                        const to = o.lo + Math.random() * (o.hi - o.lo);

                        scene.tweens.add({ targets: im, y: Math.round(to), duration: 900 + Math.abs(to - im.y) * 30, ease: 'Sine.easeInOut' });
                    }
                    else scene.tweens.add({ targets: im, angle: -90 + (Math.random() < 0.5 ? -10 : 10), duration: 300, yoyo: true, hold: 900 });
                }
                else if (Math.random() < 0.55 && o.hi > o.lo)
                {
                    const to = o.lo + Math.random() * (o.hi - o.lo);

                    im.setFlipX(to < im.x);
                    scene.tweens.add({ targets: im, x: Math.round(to), duration: 900 + Math.abs(to - im.x) * 40, ease: 'Sine.easeInOut' });
                }
                else im.setFlipX(!im.flipX); // 고개 돌리기
            }
        }
        timers.push(scene.time.delayedCall((e0 + Math.random() * (e1 - e0)) * 1000 / Math.max(1, Math.sqrt(cres.length / 6)), act));
    };

    act();

    // 6) 위 줄: 제목 · 요약 · [받는 버프] · [닫기]
    const hg = scene.add.graphics();

    hg.fillStyle(0x15110c).fillRect(9, 9, W - 18, HEAD);
    hg.fillStyle(0x000000, 0.35).fillRect(9, 9 + HEAD - 3, W - 18, 3);
    c.add(hg);
    const tt = scene.text(c, 32, 9 + HEAD / 2, '뉴칼레도니아 숲', 26, C.amb, { big: true }).setOrigin(0, 0.5);
    const closeW = small ? 170 : 150;
    const buffW = scene.textW(`받는 버프 ${active}/${MORPH_IDS.length}`, 17) + 40;
    const bx = W - 32 - closeW - 12 - buffW;

    scene.button(bx, 9 + (HEAD - bh) / 2, buffW, bh, `받는 버프 ${active}/${MORPH_IDS.length}`, () => { initSound(scene); openBuffPanel(scene, c); }, {
        parent: c, size: 17, color: '#1d2a10', bg: 0x9be36b
    });
    scene.button(W - 32 - closeW, 9 + (HEAD - bh) / 2, closeW, bh, '닫기', () => { initSound(scene); scene.closeModal(); }, { parent: c, size: 18 });

    const sub = scene.text(c, tt.x + tt.width + 20, 9 + HEAD / 2, `부화한 크레 ${hatchedCount()}마리가 살아요 · 나무를 누르면 목록`, 14, C.mut, { shadow: 0 }).setOrigin(0, 0.5);

    if (sub.x + sub.width > bx - 12) sub.setText(`크레 ${hatchedCount()}마리`);
    if (sub.x + sub.width > bx - 12) sub.setVisible(false);

    return m;
}

// ---------- 받는 버프 한눈에 (숲 위에 덮는 판) ----------
function openBuffPanel (scene, parent)
{
    const W = scene.L.W;
    const H = sceneH(scene);
    const small = isSmall(scene);
    const MW = Math.min(W - 40, small ? 1300 : 980);
    const MH = Math.min(H - 24, small ? 700 : 660);
    const bh = tapSize(scene, 52);
    const c = scene.add.container(0, 0);
    const back = scene.add.rectangle(-2000, -2000, W + 4000, H + 4000, 0x000000, 0.6).setOrigin(0).setInteractive();
    const g = scene.add.graphics();
    const x = Math.round((W - MW) / 2);
    const y = Math.round((H - MH) / 2);
    const list = habitatList();

    c.add([ back, g ]);
    parent.add(c);
    scene.panel(g, x, y, MW, MH);

    scene.text(c, x + 28, y + 18 + bh / 2, '받는 숲 버프', 24, C.amb, { big: true }).setOrigin(0, 0.5);
    scene.button(x + MW - 28 - 150, y + 18, 150, bh, '닫기', () => { initSound(scene); c.destroy(); }, { parent: c, size: 18 });

    const info = scene.text(c, x + 28, y + 18 + bh + 10,
        `부화한 크레만 세요(도감 크레는 빼고) · 겉모습 모프 기준, 헷은 안 셈 · ${TIERS.join('·')}마리에서 1~${MAX_TIER}단계 · 본게임·무한 모드·일일 보스 모두`,
        13, C.mut, { shadow: 0, wrap: MW - 56 });
    const top = info.y + info.height + 10;
    const sv = scrollView(scene, c, x + 20, top, MW - 40, y + MH - 18 - top);
    const R = sv.c;
    const rowH = Math.max(46, fs(scene, 15) + 22);
    const IW = 70;
    let ry = top;

    for (const h of list)
    {
        const rg = scene.add.graphics();

        R.add(rg);
        rg.fillStyle(h.tier ? 0x2e3a22 : 0x261f18).fillRect(x + 24, ry, MW - 62, rowH - 4);
        const key = SV.dex[h.id] && scene.textures.exists(morphKey(h.id)) ? morphKey(h.id) : morphSilKey(h.id);

        if (scene.textures.exists(key))
        {
            const im = scene.add.image(x + 24 + IW / 2, ry + (rowH - 4) / 2, key);

            im.setScale(Math.min((IW - 8) / im.width, (rowH - 10) / im.height));
            if (!h.tier) im.setAlpha(0.5);
            R.add(im);
        }
        const cy = ry + (rowH - 4) / 2;
        const nt = scene.text(R, x + 24 + IW + 8, cy, `${morphName(h.id)} ${h.n}마리`, 15, h.tier ? C.cream : C.mut, { shadow: 0 }).setOrigin(0, 0.5);
        const pw = pips(rg, Math.max(nt.x + nt.width + 16, x + 24 + IW + (small ? 330 : 230)) + 40, Math.round(cy - 7), 14, h.tier);
        const dx = Math.max(nt.x + nt.width + 16, x + 24 + IW + (small ? 330 : 230)) + pw + 24;
        const txt = h.tier
            ? `${h.desc}  (${h.tier}단계${h.next ? ` · ${h.next}마리면 다음 단계` : ' · 최대'})`
            : `${buffDesc(h.id, 1)}  (${TIERS[0]}마리부터)`;

        scene.text(R, dx, cy, txt, 14, h.tier ? GREEN : '#8a8478', { shadow: 0, wrap: x + MW - 40 - dx }).setOrigin(0, 0.5);
        ry += rowH;
    }

    sv.done(ry + 6);

    return c;
}

// ---------- 모프를 눌렀을 때: 그 모프 크레 목록 ----------
export function openForestList (scene, morph)
{
    if (scene.modal) { scene.modal.destroy(); scene.modal = null; }
    playBgm(bgmFor('newcal'));

    const h = habitatList().find((x) => x.id === morph);

    if (!h || h.n <= 0) { openForest(scene); return; } // 다 놓아줬으면 숲으로

    const small = isSmall(scene);
    const MW = small ? Math.max(1180, Math.min(scene.L.W - 40, 1500)) : 1180;
    const MH = small ? Math.min(sceneH(scene) - 16, 704) : 660;
    const m = scene.openModal(MW, MH);
    const c = m.c;
    const bh = tapSize(scene, 56);
    const ticks = [];
    const timer = scene.time.addEvent({ delay: 1000, loop: true, callback: () => { for (const f of ticks) f(); } });

    c.once('destroy', () => timer.remove());

    const tt = scene.text(c, m.x + 32, m.y + 18 + bh / 2, `${morphName(morph)} · ${h.n}마리`, 28, C.amb, { big: true }).setOrigin(0, 0.5);
    const backW = small ? 190 : 160;

    scene.button(m.x + MW - 32 - backW, m.y + 18, backW, bh, '숲으로', () => { initSound(scene); openForest(scene); }, { parent: c, size: 18 });

    const bl = scene.text(c, tt.x + tt.width + 24, m.y + 18 + bh / 2, `${h.desc} (${h.tier}단계)${h.next ? ` · ${h.next}마리면 다음 단계` : ' · 최대 단계'}`, 16, GREEN, { shadow: 0 }).setOrigin(0, 0.5);

    if (bl.x + bl.width > m.x + MW - 32 - backW - 12) bl.setText(`${h.desc} (${h.tier}단계)`);

    const top = m.y + 18 + bh + 12;
    const head = scene.text(c, m.x + 32, top,
        `부화한 크레 ${hatchedCount()}/${STORAGE_MAX} · 놓아주면 마릿수와 버프 단계가 바로 바뀌어요 · 성체는 둥지 크레로 데려올 수 있어요`, 14, C.mut, { shadow: 0, wrap: MW - 64 });
    const ly = head.y + head.height + 10;
    const list = cresOf(morph).map((cr) => view(cr.id)).filter(Boolean);
    // 둥지 크레를 맨 위로
    const sorted = [ ...list.filter((v) => v.inNest), ...list.filter((v) => !v.inNest) ];

    creList(scene, c, { x: m.x + 32, y: ly, w: MW - 64, h: m.y + MH - 24 - ly }, sorted, ticks, small, () => openForestList(scene, morph));

    return m;
}
