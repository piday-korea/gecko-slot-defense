// 설명서 창: 기본 규칙 / 슬롯 심볼 / 당첨 줄 / 딜러·시너지 / 성장·모프 / 확률 정보 / 먹이주기 / 벌레.
// 확률 정보는 지금 슬롯 강화 레벨 기준으로 계산한다(기획서 10.2, slot/upgradeLogic.js).
// 문구는 src/data/manual.json, 숫자는 각 JSON(slot·battle·dealers·morphs·skills·waves)을 직접 읽어 채운다.
// Game 씬의 팝업 도구(openModal·button·text)를 빌려 쓴다. 열려 있는 동안 전투는 멈춘다.
import MANUAL from '../../data/manual.json';
import SLOT from '../../data/slot.json';
import BATTLE from '../../data/battle.json';
import DEALERS from '../../data/dealers.json';
import MORPHS from '../../data/morphs.json';
import SKILLS from '../../data/skills.json';
import WAVES from '../../data/waves.json';
import ENEMIES from '../../data/enemies.json';
import NEST from '../../data/nest.json';
import COLLECTION from '../../data/collection.json';
import FEED from '../../data/feed.json';
import DAILY from '../../data/daily.json';
import EGG from '../../data/egg.json';
import MATING from '../../data/mating.json';
import STAGES from '../../data/stages.json';
import { SV } from '../save';
import { stageOpen, lockText } from '../battle/stageLogic';
import { DL, EN, BUG_IDS, speciesName } from '../battle/battle';
import { heroIconKey } from '../art/morphArt';
import { oddsTable } from '../morph/morphLogic';
import { feedOdds, buffDesc, BUFF } from '../feed/feedLogic';
import { eggChoices, randomOdds } from '../slot/eggLogic';
import { fs, isSmall, sceneH, tapSize, scrollView } from './uiKit';
import { reelWeights } from '../slot/slotLogic';
import { FOREST, forestTotals, eggWeightMult } from '../forest/forestLogic';
import OUTFITS from '../../data/outfits.json';
import ADS from '../../data/ads.json';
import { slotLv, summonTable, skillOpts, skillUnlockLv, speciesUnlockLv, GOLD_LEVELS, RAINBOW_LEVELS } from '../slot/upgradeLogic';

const INK = '#f7eddb';
const MUT = '#b9a68a';
const AMB = '#ffc04a';
const GRN = '#9be36b';
const EDGE = 0x0b0705;
const CARD = 0x3b2c20;

const MW0 = 1180; // 창 크기 (큰 화면). 작은 화면(폰)은 화면만큼 크게 하고 내용을 끌어서 본다(scrollView)
const MH0 = 700;
const TOP_Y = 112; // 탭 아래 내용이 시작하는 곳 (창 위에서부터)

const DATA = { slot: SLOT, battle: BATTLE, dealers: DEALERS, morphs: MORPHS, skills: SKILLS, waves: WAVES, nest: NEST, collection: COLLECTION, feed: FEED, enemies: ENEMIES, stages: STAGES, daily: DAILY, egg: EGG, mating: MATING, forest: FOREST, outfits: OUTFITS, ads: ADS };

// 소수 둘째 자리까지, 끝의 0은 지움 (0.15 → 15, 0.003 → 0.3)
const tidy = (v) => String(+v.toFixed(2));

// "{slot.spinCost.base}" 같은 자리표시를 JSON 값으로 채운다
export function fill (str)
{
    return str.replace(/\{(?:(pct|down|per):)?([\w.]+)\}/g, (all, fmt, path) =>
    {
        const v = path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), DATA);

        if (v === undefined) return all;
        if (fmt === 'pct') return tidy((v - 1) * 100);
        if (fmt === 'down') return tidy((1 - v) * 100);
        if (fmt === 'per') return tidy(v * 100);

        return String(v);
    });
}

const below = (t, gap = 0) => t.y + t.height + gap; // 글(위쪽 기준) 바로 아래 y

// 확률 표시: 소수점 둘째 자리
const p2 = (v) => `${v.toFixed(2)}%`;

// 그림을 정해진 상자 크기에 맞춰 넣기
function icon (scene, c, key, x, y, w, h)
{
    const im = scene.add.image(x, y, key);

    im.setScale(Math.min(w / im.width, h / im.height));
    c.add(im);

    return im;
}

function box (scene, c, x, y, w, h, fill = CARD)
{
    const g = scene.add.graphics();

    c.add(g);

    return boxDraw(g, x, y, w, h, fill);
}

// 이미 만든 그래픽에 상자 그리기 (글 높이를 잰 뒤 상자 크기를 정할 때: 그래픽은 글보다 먼저 만들어 둔다)
function boxDraw (g, x, y, w, h, fill = CARD)
{
    g.fillStyle(EDGE).fillRect(x, y, w, h);
    g.fillStyle(fill).fillRect(x + 3, y + 3, w - 6, h - 6);

    return g;
}

// 카드 격자: cols칸씩 줄을 지어 draw(i, x, y, cw)로 글을 그리고(아래 끝 y를 돌려줌), 줄 높이(가장 긴 카드, 최소 minH)에
// 맞춰 back(g, i, x, y, cw, ch)로 바탕을 그린다. 다 그린 아래 y를 돌려준다
function grid (scene, c, x, y, w, n, cols, gap, minH, draw, back)
{
    const cw = Math.floor((w - gap * (cols - 1)) / cols);

    for (let r = 0; r < n; r += cols)
    {
        const idx = [];

        for (let i = r; i < Math.min(n, r + cols); i++) idx.push(i);

        const gs = idx.map(() => { const g = scene.add.graphics(); c.add(g); return g; });
        let ch = minH;

        idx.forEach((i, k) => { ch = Math.max(ch, Math.ceil(draw(i, x + k * (cw + gap), y, cw) - y + 12)); });
        idx.forEach((i, k) => back(gs[k], i, x + k * (cw + gap), y, cw, ch));
        y += ch + gap;
    }

    return y;
}

// 표 그리기. cols = [{ x, w, align }], rows = [[글자...]], 머리줄·합계줄은 색을 다르게
// 작은 화면은 글씨가 커지므로 칸 자리·줄 높이도 글씨만큼 늘린다(maxW = 쓸 수 있는 폭, 넘지 않게)
function table (scene, c, x, y, cols0, head, rows, total, rowH0 = 26, maxW = 0)
{
    const w0 = cols0[cols0.length - 1].x + cols0[cols0.length - 1].w;
    const k = Math.max(1, Math.min(fs(scene, 14) / 14, maxW ? maxW / w0 : 99));
    const cols = cols0.map((cl) => ({ ...cl, x: Math.round(cl.x * k), w: Math.round(cl.w * k) }));
    const rowH = Math.max(rowH0, fs(scene, 14) + 8);

    const line = (cells, color, size) =>
    {
        cells.forEach((t, i) =>
        {
            const col = cols[i];
            const tx = col.align === 'right' ? x + col.x + col.w : x + col.x;

            scene.text(c, tx, y, String(t), size, color, { shadow: 0 }).setOrigin(col.align === 'right' ? 1 : 0, 0);
        });
        y += rowH;
    };

    const width = cols[cols.length - 1].x + cols[cols.length - 1].w;
    const g = scene.add.graphics();

    c.add(g);
    line(head, MUT, 13);
    g.fillStyle(0x5c4632).fillRect(x, y - 5, width, 2);
    rows.forEach((r) => line(r, INK, 14));

    if (total)
    {
        g.fillStyle(0x5c4632).fillRect(x, y - 5, width, 2);
        line(total, AMB, 14);
    }

    return y;
}

// ---------- 창 ----------
// st = { tab, sub, was }: 탭을 바꾸면 창을 다시 그린다(was = 열기 전 멈춤 상태를 이어 감)
export function openManual (scene, st = {})
{
    const S = scene.S;

    if (scene.modal && st.was === undefined) return;

    const was = st.was !== undefined ? st.was : S.paused;
    const tab = st.tab || 0;

    if (scene.modal) { scene.modal.destroy(); scene.modal = null; }

    const small = isSmall(scene);
    const MW = small ? Math.max(MW0, Math.min(scene.L.W - 40, 1560)) : MW0;
    const MH = small ? sceneH(scene) - 16 : MH0;
    const m = scene.openModal(MW, MH);
    const c = m.c;
    const xb = small ? tapSize(scene, 48) : 48; // 닫기·탭 버튼 높이

    S.paused = true;

    const tt = scene.text(c, m.x + 28, m.y + 20, MANUAL.title, 24, AMB, { big: true });

    scene.button(m.x + MW - 200, m.y + 16, 172, xb, '닫기', () => { S.paused = was; scene.closeModal(); }, { parent: c, size: 15 });

    // 탭: 큰 화면은 닫기 버튼 왼쪽까지 나눠 쓴 한 줄. 작은 화면은 글자 폭에 맞춰 여러 줄로
    let top;

    if (small)
    {
        const th = tapSize(scene, 42);
        let tx = m.x + 28;
        let ty = Math.max(below(tt, 10), m.y + 16 + xb + 8);

        MANUAL.tabs.forEach((label, i) =>
        {
            const on = i === tab;
            const bw = scene.textW(label, 15) + 28;

            if (tx + bw > m.x + MW - 28) { tx = m.x + 28; ty += th + 6; }
            scene.button(tx, ty, bw, th, label, () => { if (!on) openManual(scene, { tab: i, was }); }, {
                parent: c, size: 15, color: on ? '#2a1700' : INK, bg: on ? 0xffc04a : 0x3b2c20
            });
            tx += bw + 6;
        });
        top = ty + th + 12;
    }
    else
    {
        const step = Math.min(172, Math.floor((MW - 28 - 216) / MANUAL.tabs.length));

        MANUAL.tabs.forEach((label, i) =>
        {
            const on = i === tab;

            scene.button(m.x + 28 + i * step, m.y + 64, step - 8, 42, label, () => { if (!on) openManual(scene, { tab: i, was }); }, {
                parent: c, size: step < 100 ? 14 : 15, color: on ? '#2a1700' : INK, bg: on ? 0xffc04a : 0x3b2c20
            });
        });
        top = m.y + TOP_Y + 10;
    }

    // 내용: 작은 화면은 끌어서 보는 칸 안에 (오른쪽 스크롤 막대 자리 16은 비움)
    // 일일·꾸미기 탭은 칸이 4개(2×2)보다 많으면(옷입히기·광고) 큰 화면에서도 끌어서 본다
    // 큰 화면도 내용이 창보다 길면(기본 규칙의 팁이 늘어난 경우 등) 끌어서 본다. 내용이 창 안에 들어가면 scrollView는 아무것도 안 함
    const scroll = small || (tab === 9 && MANUAL.daily.sections.length > 4);
    const sv = scrollView(scene, c, m.x + 12, top - 6, MW - 24, m.y + MH - 18 - (top - 6));
    const ctx = { scene, c: sv.c, x: m.x + 28, y: top, w: MW - 56 - (scroll ? 16 : 0), h: MH - TOP_Y - 30, was, tab, sub: st.sub || 0, small };

    [ basicTab, symbolTab, linesTab, synergyTab, skillsTab, growthTab, oddsTab, feedTab, bugTab, dailyTab ][tab](ctx);
    // 끝까지 내렸을 때 마지막 줄이 창 아래 테두리에 붙어 잘려 보이지 않게 여백을 넉넉히 (전: 16)
    sv.done(sv.bottom() + 40);

    // 만든 사람 (manual.json 맨 끝 credit): [닫기] 버튼 왼쪽에 작게. 탭 내용이 창 아래까지 차도 겹치지 않는 자리
    scene.text(c, m.x + MW - 216, m.y + 16 + xb / 2, MANUAL.credit, 13, MUT, { shadow: 0 }).setOrigin(1, 0.5);
}

// ---------- 기본 규칙 ----------
function basicTab ({ scene, c, x, y, w, small })
{
    const B = MANUAL.basic;
    const n = B.flow.length;
    const cols = small ? 2 : n; // 작은 화면은 2칸씩 두 줄
    const GAP = 34;
    const cw = Math.floor((w - GAP * (cols - 1)) / cols);
    let ty;

    if (small)
    {
        ty = grid(scene, c, x, y, w, n, cols, GAP, 200, (i, bx, by) =>
        {
            const f = B.flow[i];

            icon(scene, c, f.icon, bx + cw / 2, by + 46, 90, 60);
            const t1 = scene.text(c, bx + cw / 2, by + 86, f.title, 16, AMB, { shadow: 0, align: 'center', wrap: cw - 28 }).setOrigin(0.5, 0);
            const t2 = scene.text(c, bx + 14, below(t1, 6), fill(f.text), 13, INK, { shadow: 0, wrap: cw - 28 }).setLineSpacing(3);

            if (i % cols < cols - 1 && i < n - 1) scene.text(c, bx + cw + GAP / 2, by + 46, '▶', 20, AMB, { shadow: 0 }).setOrigin(0.5);

            return below(t2);
        }, (g, i, bx, by, w2, ch) => boxDraw(g, bx, by, w2, ch)) + 10;
    }
    else
    {
        const ch = 200;

        B.flow.forEach((f, i) =>
        {
            const bx = x + i * (cw + GAP);

            box(scene, c, bx, y, cw, ch);
            icon(scene, c, f.icon, bx + cw / 2, y + 46, 90, 60);
            scene.text(c, bx + cw / 2, y + 86, f.title, 16, AMB, { shadow: 0 }).setOrigin(0.5, 0);
            scene.text(c, bx + 14, y + 114, fill(f.text), 13, INK, { shadow: 0, wrap: cw - 28 }).setLineSpacing(3);

            if (i < n - 1) scene.text(c, bx + cw + GAP / 2, y + ch / 2, '▶', 20, AMB, { shadow: 0 }).setOrigin(0.5);
        });
        ty = y + ch + 22;
    }

    for (const t of B.tips)
    {
        const tt = scene.text(c, x + 22, ty, fill(t), 13, INK, { shadow: 0, wrap: w - 30 }).setLineSpacing(2);

        scene.text(c, x + 4, ty, '•', 13, AMB, { shadow: 0 });
        ty += tt.height + 7;
    }
}

// ---------- 슬롯 심볼 ----------
function symbolTab ({ scene, c, x, y, w, small })
{
    const T = MANUAL.symbols;
    const keys = Object.keys(SLOT.symbols);
    const half = Math.ceil(keys.length / 2);
    const cw = Math.floor((w - 16) / 2);
    const ch = 72;
    const fillOf = (k) => (k === SLOT.wildSymbol ? 0x5a4520 : k === SLOT.eggSymbol ? 0x4a2c3a : CARD);

    const it = scene.text(c, x, y, fill(T.intro), 14, MUT, { shadow: 0, wrap: w });

    y = small ? below(it, 10) : y + 30;

    if (small)
    {
        // 작은 화면: 2칸씩 줄을 지어, 줄 높이는 글 높이만큼
        const end = grid(scene, c, x, y, w, keys.length, 2, 16, ch, (i, bx, by, cw2) =>
        {
            const k = keys[i];

            icon(scene, c, 'sym-' + k, bx + 40, by + 36, 58, 50);
            const t1 = scene.text(c, bx + 80, by + 10, SLOT.symbols[k].name, 15, AMB, { shadow: 0, wrap: cw2 - 92 });
            const t2 = scene.text(c, bx + 80, below(t1, 2), fill(T[keys[i]] || ''), 12, INK, { shadow: 0, wrap: cw2 - 92 });

            return below(t2);
        }, (g, i, bx, by, cw2, h) => boxDraw(g, bx, by, cw2, h, fillOf(keys[i])));

        scene.text(c, x, end, fill(T.note), 13, MUT, { shadow: 0, wrap: w });

        return;
    }

    keys.forEach((k, i) =>
    {
        const bx = x + (i < half ? 0 : cw + 16);
        const by = y + (i % half) * (ch + 6);

        box(scene, c, bx, by, cw, ch, fillOf(k));
        icon(scene, c, 'sym-' + k, bx + 40, by + ch / 2, 58, 50);
        scene.text(c, bx + 80, by + 10, SLOT.symbols[k].name, 15, AMB, { shadow: 0 });
        scene.text(c, bx + 80, by + 32, fill(T[k] || ''), 12, INK, { shadow: 0, wrap: cw - 92 });
    });

    scene.text(c, x, y + half * (ch + 6) + 6, fill(T.note), 13, MUT, { shadow: 0, wrap: w });
}

// ---------- 당첨 줄 ----------
// 위: slot.json의 당첨 줄을 작은 5×3 격자 그림으로 전부 / 아래: 당첨·꽝 예시 (manual.json lines.examples)
const LINE_COL = [ 0xff4f8b, 0xffc04a, 0x7dff9a, 0x6fc8ff, 0xc98bff, 0xff8a4a ];

function linesTab ({ scene, c, x, y, w, small })
{
    const T = MANUAL.lines;
    const g = scene.add.graphics();
    const n = SLOT.lines.length;
    const perRow = Math.ceil(n / 2);
    const GAP = 8;
    const bw = Math.floor((w - GAP * (perRow - 1)) / perRow);
    const cw = 16;
    const chh = 13;

    const intro = scene.text(c, x, y, fill(T.intro), 14, INK, { shadow: 0, wrap: w }).setLineSpacing(3);

    y += intro.height + 10;
    const lt = scene.text(c, x, y, T.listTitle, 14, AMB, { shadow: 0 });

    y = small ? below(lt, 6) : y + 24;
    const LBL = small ? fs(scene, 13) + 10 : 26; // 줄 상자 안 "1번" 글자 자리
    const bh = small ? LBL + SLOT.rows * (chh + 2) + 8 : 78;

    SLOT.lines.forEach((line, li) =>
    {
        const bx = x + (li % perRow) * (bw + GAP);
        const by = y + Math.floor(li / perRow) * (bh + GAP);
        const gx = bx + Math.round((bw - (SLOT.reels * (cw + 2) - 2)) / 2);
        const gy = by + LBL;
        const col = LINE_COL[li % LINE_COL.length];

        box(scene, c, bx, by, bw, bh);
        scene.text(c, bx + bw / 2, by + 6, `${li + 1}번`, 13, AMB, { shadow: 0 }).setOrigin(0.5, 0);

        for (let i = 0; i < SLOT.reels; i++)
        {
            for (let r = 0; r < SLOT.rows; r++)
            {
                g.fillStyle(line[i] === r ? col : 0x1a120c).fillRect(gx + i * (cw + 2), gy + r * (chh + 2), cw, chh);
            }
        }

        // 1번 릴 칸에 시작 표시(흰 점)
        g.fillStyle(0xffffff).fillRect(gx + cw / 2 - 2, gy + line[0] * (chh + 2) + chh / 2 - 2, 4, 4);
    });
    c.add(g); // 상자들 위에 그리도록 나중에 넣음

    y += 2 * (bh + GAP) + 10;

    // 당첨·꽝 예시
    const ex = T.examples;
    const EGAP = 16;
    const ew = Math.floor((w - EGAP * (ex.length - 1)) / ex.length);
    const sw = 44;
    const sh = 36;

    const ETOP = small ? fs(scene, 15) + 18 : 34; // 예시 상자 안 제목 자리
    let eBottom = y;

    ex.forEach((e, k) =>
    {
        const bx = x + k * (ew + EGAP);
        const gw = SLOT.reels * sw;
        const gx = bx + Math.round((ew - gw) / 2);
        const gy = y + ETOP;
        const line = SLOT.lines[e.line - 1];
        const mark = e.win ? 0x9be36b : 0xff5a4a;
        const bg = scene.add.graphics();

        c.add(bg);
        scene.text(c, bx + 14, y + 9, e.title, 15, e.win ? GRN : '#ff8a7a', { shadow: 0, wrap: ew - 28 });

        const eg = scene.add.graphics();

        c.add(eg);
        eg.fillStyle(EDGE).fillRect(gx - 3, gy - 3, gw + 6, SLOT.rows * sh + 6);

        e.grid.forEach((row, r) => row.forEach((k2, i) =>
        {
            const onLine = line[i] === r;
            const counted = onLine && i < e.count;

            eg.fillStyle(k2 === SLOT.wildSymbol ? 0x5a4520 : k2 === SLOT.eggSymbol ? 0x4a2c3a : 0x2a1f16).fillRect(gx + i * sw + 1, gy + r * sh + 1, sw - 2, sh - 2);
            if (counted) eg.lineStyle(3, mark).strokeRect(gx + i * sw + 2.5, gy + r * sh + 2.5, sw - 5, sh - 5);
            icon(scene, c, 'sym-' + k2, gx + i * sw + sw / 2, gy + r * sh + sh / 2, sw - 10, sh - 8);
        }));

        // 줄 긋기 (당첨이면 초록, 꽝이면 빨강 점선 느낌으로 옅게)
        const lg = scene.add.graphics();

        c.add(lg);
        lg.lineStyle(3, mark, e.win ? 0.9 : 0.6);
        lg.beginPath();
        line.forEach((r, i) => (i ? lg.lineTo(gx + i * sw + sw / 2, gy + r * sh + sh / 2) : lg.moveTo(gx + sw / 2, gy + r * sh + sh / 2)));
        lg.strokePath();

        const et = scene.text(c, bx + ew / 2, gy + SLOT.rows * sh + 8, e.text, 13, INK, { shadow: 0, wrap: ew - 24, align: 'center' }).setOrigin(0.5, 0);
        const eh = small ? Math.max(ETOP + SLOT.rows * sh + 50, below(et, 10) - y) : 34 + SLOT.rows * sh + 50;

        boxDraw(bg, bx, y, ew, eh, e.win ? 0x2f4020 : 0x40221f);
        eBottom = Math.max(eBottom, y + eh);
    });

    y = small ? eBottom + 10 : y + 34 + SLOT.rows * sh + 50 + 10;
    scene.text(c, x, y, fill(T.tip), 13, MUT, { shadow: 0, wrap: w });
}

// ---------- 스킬 ----------
// 스킬 7종을 2열 카드로: 아이콘(3배) · 이름 · 대기시간 · 설명 · 자동 스킬 조건. 숫자는 skills.json
function skillsTab ({ scene, c, x, y, w, small })
{
    const T = MANUAL.skills;
    const keys = Object.keys(SKILLS.skills);
    const half = Math.ceil(keys.length / 2);
    const cw = Math.floor((w - 16) / 2);
    const ch = 104;

    const it = scene.text(c, x, y, fill(T.intro), 14, MUT, { shadow: 0, wrap: w });

    y = small ? below(it, 10) : y + 30;

    // 카드 안 글: 이름 · 대기시간 · 설명 · 자동 스킬 조건 (작은 화면은 차례로 쌓아서 아래 끝 y를 돌려줌)
    const card = (k, bx, by, cw2) =>
    {
        const K = SKILLS.skills[k];

        if (scene.textures.exists('skill-' + k)) c.add(scene.add.image(bx + 36, by + 36, 'skill-' + k).setScale(3));
        const cd = K.cd ? scene.text(c, bx + cw2 - 12, by + 12, T.cd.replace('{cd}', K.cd), 12, MUT, { shadow: 0 }).setOrigin(1, 0) : null;
        const nm = scene.text(c, bx + 70, by + 10, K.name, 15, AMB, { shadow: 0, wrap: small ? cw2 - 82 - (cd ? cd.width + 8 : 0) : undefined });
        const ds = scene.text(c, bx + 70, small ? below(nm, 4) : by + 32, fill(T.list[k] || K.tip), 12, INK, { shadow: 0, wrap: cw2 - 82 }).setLineSpacing(1);
        const au = scene.text(c, bx + 14, small ? Math.max(by + 72, below(ds, 6)) : by + ch - 20, fill(T.auto[k] || ''), 11, MUT, { shadow: 0, wrap: small ? cw2 - 28 : undefined });

        return below(au);
    };

    if (small)
    {
        const end = grid(scene, c, x, y, w, keys.length, 2, 16, ch, (i, bx, by, cw2) => card(keys[i], bx, by, cw2), (g, i, bx, by, cw2, h) => boxDraw(g, bx, by, cw2, h));

        scene.text(c, x, end, fill(T.note), 13, MUT, { shadow: 0, wrap: w });

        return;
    }

    keys.forEach((k, i) =>
    {
        const bx = x + (i < half ? 0 : cw + 16);
        const by = y + (i % half) * (ch + 6);

        box(scene, c, bx, by, cw, ch);
        card(k, bx, by, cw);
    });

    scene.text(c, x, y + half * (ch + 6) + 4, fill(T.note), 13, MUT, { shadow: 0, wrap: w });
}

// ---------- 딜러·시너지 ----------
// 왼쪽: 계열·출신지 시너지 / 오른쪽: 딜러 역할·등급·둥지 보호·★ 배수. 글 높이에 맞춰 아래로 쌓는다
function synergyTab ({ scene, c, x, y, w, small })
{
    const T = MANUAL.synergy;
    const famMembers = (f) => Object.keys(DL).filter((k) => DL[k].family === f).map(speciesName).join(', ');
    const orgMembers = (o) => Object.keys(DL).filter((k) => DL[k].origin === o).map(speciesName).join(', ');
    const GAP = 24;
    // 작은 화면은 글씨가 커서 한 줄(왼쪽 내용 다음에 오른쪽 내용)로, 이름 칸 폭은 글자에 맞춘다
    const lw = small ? w : Math.floor((w - GAP) * 0.55);
    const rw = small ? w : w - GAP - lw;
    const rx = small ? x : x + lw + GAP;
    const lab = (list, size, def) => (small ? Math.max(def, ...list.map((l) => scene.textW(l, size) + 24)) : def);
    const famX = lab(Object.values(DEALERS.families), 13, 90);
    const orgX = lab(Object.values(DEALERS.origins), 13, 120);
    const roleX = lab(T.roles.map((r) => speciesName(r.id)), 13, 120);
    const grX = lab(Object.values(DEALERS.grades).map((G) => G.name), 13, 70);
    const title = (tx, ty, str) => { const t = scene.text(c, tx, ty, str, 17, AMB, { shadow: 0 }); return small ? below(t, 6) : ty + 28; };
    let ly = y;

    // 왼쪽: 계열
    ly = small ? title(x, ly, T.familyTitle) : (scene.text(c, x, ly, T.familyTitle, 17, AMB, { shadow: 0 }), ly + 26);
    ly += scene.text(c, x, ly, fill(T.family), 13, GRN, { shadow: 0, wrap: lw }).height + 6;

    for (const f in DEALERS.families)
    {
        const l = scene.text(c, x + 10, ly, DEALERS.families[f], 13, INK, { shadow: 0 });

        ly += Math.max(19, l.height + 3, scene.text(c, x + famX, ly, famMembers(f), 12, MUT, { shadow: 0, wrap: lw - famX }).height + 3);
    }

    // 왼쪽: 출신지
    ly += 10;
    ly = title(x, ly, fill(T.originTitle));

    for (const o in DEALERS.origins)
    {
        scene.text(c, x + 10, ly, DEALERS.origins[o], 13, INK, { shadow: 0 });

        const t1 = scene.text(c, x + orgX, ly, fill(T.origins[o] || ''), 13, GRN, { shadow: 0, wrap: lw - orgX });
        const t2 = scene.text(c, x + orgX, ly + t1.height + 2, orgMembers(o) + (o === 'nc' ? ', 크레' : ''), 12, MUT, { shadow: 0, wrap: lw - orgX });

        ly += t1.height + t2.height + 10;
    }

    // 오른쪽: 딜러 역할 (작은 화면은 왼쪽 내용 아래)
    let ry = small ? ly + 14 : y;

    ry = title(rx, ry, T.rolesTitle);

    for (const r of T.roles)
    {
        scene.text(c, rx + 10, ry, speciesName(r.id), 13, INK, { shadow: 0 });
        ry += scene.text(c, rx + roleX, ry, fill(r.text), 13, GRN, { shadow: 0, wrap: rw - roleX }).height + 8;
    }

    // 오른쪽: 등급
    ry += 8;
    ry = title(rx, ry, T.gradesTitle);

    for (const gid in DEALERS.grades)
    {
        const G = DEALERS.grades[gid];
        const l = scene.text(c, rx + 10, ry, G.name, 13, G.color, { shadow: 0 });

        ry += Math.max(19, l.height + 3, scene.text(c, rx + grX, ry, Object.keys(DL).filter((k) => DL[k].grade === gid).map(speciesName).join(', '), 12, MUT, { shadow: 0, wrap: rw - grX }).height + 4);
    }

    // 오른쪽: 둥지 보호·★ 배수·화면 안내
    ry += 12;
    ry += scene.text(c, rx, ry, fill(T.guard), 13, INK, { shadow: 0, wrap: rw }).height + 8;
    ry += scene.text(c, rx, ry, fill(T.star), 13, INK, { shadow: 0, wrap: rw }).height + 8;
    scene.text(c, rx, ry, fill(T.tapTip), 12, MUT, { shadow: 0, wrap: rw });
}

// ---------- 성장·모프 ----------
function growthTab ({ scene, c, x, y, w, small })
{
    const T = MANUAL.growth;
    const n = BATTLE.stages.length;
    const GAP = 12;
    const cw = Math.floor((w - GAP * (n - 1)) / n);

    const st = scene.text(c, x, y, fill(T.stageTitle), 17, AMB, { shadow: 0, wrap: w });

    y = small ? below(st, 8) : y + 30;

    // 단계 상자 (작은 화면은 이름이 길면 두 줄, 상자 높이도 그만큼)
    let bh = 120;
    const gs = BATTLE.stages.map(() => { const g = scene.add.graphics(); c.add(g); return g; });

    BATTLE.stages.forEach((s, i) =>
    {
        const from = i === 0 ? 1 : BATTLE.stages[i - 1].upTo + 1;
        const bx = x + i * (cw + GAP);

        icon(scene, c, heroIconKey(SV.morph, i, 0), bx + cw / 2, y + 44, 120, 60);
        const t = scene.text(c, bx + cw / 2, y + 82, `${s.name} · Lv.${from}~${s.upTo}`, 15, s.name === MORPHS.unlockStage ? AMB : INK, { shadow: 0, align: 'center', wrap: small ? cw - 16 : undefined }).setOrigin(0.5, 0);

        if (small) bh = Math.max(bh, below(t, 10) - y);
    });
    BATTLE.stages.forEach((s, i) => boxDraw(gs[i], x + i * (cw + GAP), y, cw, bh, s.name === MORPHS.unlockStage ? 0x4a3a1a : CARD));

    y += bh + 12;
    const ln = scene.text(c, x, y, fill(T.levelNote), 14, MUT, { shadow: 0, wrap: w });

    y = small ? below(ln, 12) : y + 40;
    const mt = scene.text(c, x, y, T.morphTitle, 17, AMB, { shadow: 0 });

    y = small ? below(mt, 8) : y + 30;

    for (const t of T.morph)
    {
        const tt = scene.text(c, x + 22, y, fill(t), 14, INK, { shadow: 0, wrap: w - 30 }).setLineSpacing(3);

        scene.text(c, x + 4, y, '•', 14, AMB, { shadow: 0 });
        y += tt.height + 10;
    }
}

// ---------- 확률 정보 ----------
function oddsTab (ctx)
{
    const { scene, c, x, y, w, was, tab, sub, small } = ctx;
    // 작은 탭: 큰 화면은 150 간격 한 줄, 작은 화면은 글자 폭에 맞춰 (넘치면 다음 줄). 끌기와 헷갈리지 않게 손을 뗄 때 눌림
    const bh = small ? tapSize(scene, 36) : 36;
    let bx = x;
    let by = y;

    MANUAL.odds.subtabs.forEach((label, i) =>
    {
        const on = i === sub;
        const bw = small ? scene.textW(label, 13) + 24 : 142;

        if (small && bx + bw > x + w) { bx = x; by += bh + 6; }
        scene.button(small ? bx : x + i * 150, by, bw, bh, label, () => { if (!on) openManual(scene, { tab, sub: i, was }); }, {
            parent: c, size: 13, color: on ? '#2a1700' : INK, bg: on ? 0xe0b060 : 0x2f2419, up: small
        });
        bx += bw + 8;
    });

    const at = { ...ctx, y: small ? by + bh + 14 : y + 50 };

    [ oddsSymbols, oddsEgg, oddsSummon, oddsSkill, oddsMorph, oddsFeed ][sub](at);
}

// 슬롯 심볼: 가중치 / 합계. 와일드가 안 나오는 릴은 와일드를 빼고 다시 나눈다. 전설 심볼 비중은 지금 딜러 슬롯 레벨 기준,
// 알 심볼 비중은 지금 숲 버프(알비노, 기획서 10.21) 포함
export function symbolOdds ()
{
    const W = reelWeights(eggWeightMult(forestTotals()));
    const keys = Object.keys(W);
    const all = keys.reduce((a, k) => a + W[k].weight, 0);
    const noWild = all - W[SLOT.wildSymbol].weight;

    return keys.map((k) => ({
        k,
        name: W[k].name,
        weight: W[k].weight,
        mid: W[k].weight / all * 100,
        edge: k === SLOT.wildSymbol ? 0 : W[k].weight / noWild * 100
    }));
}

// 확률 표 위에 붙는 "지금 슬롯 레벨 기준" 문구
const lvNote = (kind) => fill(MANUAL.odds.levelNote).replace('{kind}', kind === 'dealer' ? '딜러' : '스킬').replace('{lv}', slotLv(kind));

function oddsSymbols ({ scene, c, x, y, w, small })
{
    const rows = symbolOdds();
    const reelsWith = [];
    const reelsWithout = [];

    for (let i = 0; i < SLOT.reels; i++) (SLOT.wildBlockedReels.includes(i) ? reelsWithout : reelsWith).push(i + 1);

    const em = eggWeightMult(forestTotals());
    const forestNote = em !== 1 ? ` ${fill(MANUAL.odds.forestEggNote).replace('{mult}', +em.toFixed(3))}` : '';
    const nt = scene.text(c, x, y, `${lvNote('dealer')} ${fill(MANUAL.odds.symbolNote)}${forestNote}`, 13, MUT, { shadow: 0, wrap: w });

    const cols = [ { x: 0, w: 160 }, { x: 170, w: 90, align: 'right' }, { x: 280, w: 160, align: 'right' }, { x: 460, w: 160, align: 'right' } ];
    // 위 설명 글이 세 줄이 되어도 표 제목(심볼·비중…)과 겹치지 않게, 큰 화면에서도 글 아래에 둔다
    const ty = Math.max(y + 50, below(nt, 12));

    table(scene, c, x, ty, cols,
        [ '심볼', '비중', `${reelsWith.join('·')}번 릴`, `${reelsWithout.join('·')}번 릴` ],
        rows.map((r) => [ r.name, +r.weight.toFixed(2), p2(r.mid), p2(r.edge) ]),
        [ '합계', +rows.reduce((a, r) => a + r.weight, 0).toFixed(2), p2(rows.reduce((a, r) => a + r.mid, 0)), p2(rows.reduce((a, r) => a + r.edge, 0)) ]);
}

// 알 보너스: 고르는 알 5종(+ 알비노) / 랜덤 알의 횟수·배율 확률 (egg.json)
function oddsEgg ({ scene, c, x, y, w, small })
{
    const T = MANUAL.odds;
    const R = randomOdds();
    const note = scene.text(c, x, y, fill(T.eggNote), 13, MUT, { shadow: 0, wrap: w });
    const rn = fill(T.eggRandomNote).replace('{albino}', tidy(R.albino)).replace('{rest}', tidy(R.rest))
        .replace('{topS}', R.top.spins).replace('{topM}', R.top.mult).replace('{top}', R.top.chance.toFixed(2));
    const ny = y + note.height + 8;
    const rnote = scene.text(c, x, ny, rn, 13, INK, { shadow: 0, wrap: w });
    const ty0 = ny + rnote.height + 14;
    // 큰 화면은 표 3개를 나란히(colW), 작은 화면은 글씨가 커서 위아래로 쌓는다(표 폭은 큰 화면 colW 기준으로 늘림)
    const colW = Math.floor(((small ? 1124 : w) - 40) / 3);
    const eggs = eggChoices(SLOT.eggBonusMin).map((e) => [ `${e.name} 알`, `${e.spins}회`, `×${e.mult}` ])
        .concat([ [ `${MORPHS.morphs.find((m) => m.id === EGG.albino.morph).name} (랜덤 알에서만)`, `${EGG.albino.spins}회`, `×${EGG.albino.mult}` ] ]);
    const parts = [
        (tx, ty) => table(scene, c, tx, ty, [ { x: 0, w: colW - 110 }, { x: colW - 100, w: 45, align: 'right' }, { x: colW - 45, w: 45, align: 'right' } ],
            [ '알', '횟수', '배율' ], eggs, null, 24, small ? w : 0),
        (tx, ty) => table(scene, c, tx, ty, [ { x: 0, w: 70 }, { x: 80, w: 70, align: 'right' }, { x: 160, w: colW - 160, align: 'right' } ],
            [ '횟수', '비중', '확률' ], R.spins.map((r) => [ `${r.v}회`, r.weight, p2(r.chance) ]),
            [ '합계', R.spins.reduce((a, r) => a + r.weight, 0), p2(R.spins.reduce((a, r) => a + r.chance, 0)) ], 24, small ? w : 0),
        (tx, ty) => table(scene, c, tx, ty, [ { x: 0, w: 50 }, { x: 55, w: 90 }, { x: 150, w: 40, align: 'right' }, { x: 195, w: colW - 195, align: 'right' } ],
            [ '배율', '아기 크레', '비중', '확률' ], R.mult.map((r) => [ `×${r.v}`, r.morph, r.weight, p2(r.chance) ]),
            [ '합계', '', R.mult.reduce((a, r) => a + r.weight, 0), p2(R.mult.reduce((a, r) => a + r.chance, 0)) ], 24, small ? w : 0)
    ];
    let ty = ty0;

    T.eggTitles.forEach((s, i) =>
    {
        const tx = small ? x : x + i * (colW + 20);
        const hd = scene.text(c, tx, ty, s, 15, AMB, { shadow: 0 });
        const end = parts[i](tx, small ? below(hd, 8) : ty0 + 28);

        if (small) ty = end + 14;
    });
}

// 계열 안 소환 확률 (지금 딜러 슬롯 레벨의 등급 배수·잠금 적용)
export function summonOdds ()
{
    return Object.keys(SLOT.summon).map((f) =>
    {
        const list = summonTable(f);
        const tot = list.reduce((a, s) => a + s.weight, 0);

        return {
            f,
            name: DEALERS.families[f],
            rows: list.map((s) => ({ id: s.id, name: s.name, locked: s.locked, weight: s.weight, chance: tot ? s.weight / tot * 100 : 0 }))
        };
    });
}

function oddsSummon ({ scene, c, x, y, w, small })
{
    const fams = summonOdds();
    const half = Math.ceil(fams.length / 2);

    const nt = scene.text(c, x, y, `${lvNote('dealer')} ${fill(MANUAL.odds.summonNote)}`, 13, MUT, { shadow: 0, wrap: w });

    // 두 줄로 나눠 그리되, 각 계열 줄 수가 비슷하게 (게코가 길어서 왼쪽에 게코 + 짧은 계열)
    const left = [ fams[0], ...fams.slice(half + 1) ];
    const right = fams.slice(1, half + 1);
    const cols = [ { x: 0, w: 200 }, { x: 210, w: 70, align: 'right' }, { x: 290, w: 130, align: 'right' } ];

    // 작은 화면: 두 무리를 위아래로 (글씨가 커서 나란히 놓으면 겹침)
    let sy = Math.max(y + 40, below(nt, 12));

    [ left, right ].forEach((group, gi) =>
    {
        let ty = sy;
        const gx = small ? x : x + gi * (w / 2 + 10);

        for (const F of group)
        {
            const ft = scene.text(c, gx, ty, `${F.name} 계열`, 15, AMB, { shadow: 0 });

            ty = small ? below(ft, 6) : ty + 24;
            ty = table(scene, c, gx, ty, cols, [ '딜러', '비중', '확률' ],
                F.rows.map((r) => [ r.locked ? fill(MANUAL.odds.lockedName).replace('{name}', r.name).replace('{lv}', speciesUnlockLv(r.id)) : r.name, tidy(r.weight), p2(r.chance) ]),
                [ '합계', tidy(F.rows.reduce((a, r) => a + r.weight, 0)), p2(F.rows.reduce((a, r) => a + r.chance, 0)) ], 22, small ? w : 0) + 8;
        }
        sy = ty + 6;
    });
}

// 스킬 카드: 지금 스킬 슬롯 레벨에서 카드 한 장에 각 스킬이 나올 확률(처음 뽑는 장 기준) + 금·무지개 카드 확률
export function skillCardOdds ()
{
    const o = skillOpts();
    const open = Object.keys(SKILLS.skills).filter((k) => slotLv('skill') >= skillUnlockLv(k));
    const tot = open.reduce((a, k) => a + SKILLS.skills[k].weight, 0);
    const notRainbow = 1 - o.rainbowChance;

    return {
        o,
        rows: Object.keys(SKILLS.skills).map((k) =>
        {
            const S = SKILLS.skills[k];
            const on = open.includes(k);
            const ch = on ? S.weight / tot * notRainbow : 0;
            const gold = on && !S.ult ? ch * o.goldChance : 0;

            return { k, name: S.name, locked: !on, weight: on ? S.weight : 0, normal: (ch - gold) * 100, gold: gold * 100 };
        }),
        rainbow: o.rainbowChance * 100
    };
}

function oddsSkill ({ scene, c, x, y, w })
{
    const T = skillCardOdds();
    const note = fill(MANUAL.odds.skillNote)
        .replace('{choices}', T.o.choices).replace('{gold}', tidy(T.o.goldChance * 100)).replace('{rainbow}', tidy(T.o.rainbowChance * 100))
        .replace('{goldLv}', GOLD_LEVELS).replace('{rainbowLv}', RAINBOW_LEVELS);

    const nt = scene.text(c, x, y, `${lvNote('skill')} ${note}`, 13, MUT, { shadow: 0, wrap: w });

    const cols = [ { x: 0, w: 240 }, { x: 250, w: 70, align: 'right' }, { x: 340, w: 130, align: 'right' }, { x: 490, w: 130, align: 'right' } ];
    const rows = T.rows.map((r) => [
        r.locked ? fill(MANUAL.odds.lockedName).replace('{name}', r.name).replace('{lv}', skillUnlockLv(r.k)) : r.name,
        r.weight, p2(r.normal), p2(r.gold)
    ]);

    rows.push([ '무지개 카드 (원하는 스킬)', '', p2(T.rainbow), '' ]);
    table(scene, c, x, y + Math.max(60, nt.height + 16), cols, [ '카드', '비중', '보통 카드', '금 카드' ], rows,
        [ '합계', '', p2(T.rows.reduce((a, r) => a + r.normal + r.gold, 0) + T.rainbow), '' ], 30, w);
}

function oddsMorph ({ scene, c, x, y, w, small })
{
    const T = oddsTable();

    const nt = scene.text(c, x, y, fill(MANUAL.odds.morphNote), 13, MUT, { shadow: 0, wrap: w });
    const ty = Math.max(y + 40, below(nt, 12));

    // 등급별
    const gcols = [ { x: 0, w: 120 }, { x: 130, w: 60, align: 'right' }, { x: 200, w: 120, align: 'right' } ];
    const grows = T.rows.map((r) => [ r.grade.name, r.morphs.length + '종', p2(r.chance) ]);

    grows.push([ '꽝', '', p2(T.miss) ]);
    table(scene, c, x, ty, gcols, [ '등급', '모프 수', '확률' ], grows,
        [ '합계', '', p2(T.rows.reduce((a, r) => a + r.chance, 0) + T.miss) ], 28, w / 2 - 60);

    // 모프별
    const mcols = [ { x: 0, w: 90 }, { x: 100, w: 160 }, { x: 270, w: 120, align: 'right' } ];
    const mrows = [];

    for (const r of T.rows) for (const mo of r.morphs) mrows.push([ r.grade.name, mo.name, p2(r.each) ]);
    mrows.push([ '꽝', '3개가 맞지 않음', p2(T.miss) ]);

    table(scene, c, x + w / 2 - 40, ty, mcols, [ '등급', '모프', '확률' ], mrows,
        [ '합계', '', p2(T.rows.reduce((a, r) => a + r.each * r.morphs.length, 0) + T.miss) ], 24, w / 2 + 40);
}

// ---------- 먹이주기 (기획서 10.7, 10.2-1) ----------
// 버프별 확률 표: 등급 · 버프 · 효과 · 슈퍼푸드 먹이 확률 · 골드 먹이 확률
function feedTable (scene, c, x, y, rowH = 28, maxW = 0)
{
    const sf = Object.fromEntries(feedOdds('sf').map((r) => [ r.id, r.chance ]));
    const gold = Object.fromEntries(feedOdds('gold').map((r) => [ r.id, r.chance ]));
    const cols = [ { x: 0, w: 56 }, { x: 64, w: 140 }, { x: 212, w: 260 }, { x: 480, w: 110, align: 'right' }, { x: 600, w: 100, align: 'right' } ];
    const gname = Object.fromEntries(FEED.grades.map((g) => [ g.id, g.name ]));
    const rows = FEED.buffs.map((b) => [ gname[b.grade], BUFF[b.id].name, buffDesc(b.id), p2(sf[b.id] || 0), p2(gold[b.id] || 0) ]);
    const sum = (o) => Object.values(o).reduce((a, v) => a + v, 0);

    return table(scene, c, x, y, cols, [ '등급', '버프', '효과', '슈퍼푸드 먹이', '골드 먹이' ], rows, [ '합계', '', '', p2(sum(sf)), p2(sum(gold)) ], rowH, maxW);
}

function oddsFeed ({ scene, c, x, y, w, small })
{
    const nt = scene.text(c, x, y, fill(MANUAL.odds.feedNote), 13, MUT, { shadow: 0, wrap: w });

    feedTable(scene, c, x, Math.max(y + 50, below(nt, 12)), 28, w);
}

function feedTab ({ scene, c, x, y, w, small })
{
    const T = MANUAL.feed;
    const LW = small ? w : 380; // 작은 화면은 규칙 아래에 표

    const rt = scene.text(c, x, y, T.rulesTitle, 17, AMB, { shadow: 0 });

    let ty = small ? below(rt, 8) : y + 32;

    for (const t of T.rules)
    {
        const tt = scene.text(c, x + 22, ty, fill(t), 14, INK, { shadow: 0, wrap: LW - 30 }).setLineSpacing(3);

        scene.text(c, x + 4, ty, '•', 14, AMB, { shadow: 0 });
        ty += tt.height + 10;
    }

    if (small)
    {
        const bt = scene.text(c, x, ty + 8, T.buffsTitle, 17, AMB, { shadow: 0 });
        const nt = scene.text(c, x, below(bt, 6), fill(MANUAL.odds.feedNote), 13, MUT, { shadow: 0, wrap: w });

        feedTable(scene, c, x, below(nt, 12), 30, w);

        return;
    }

    const rx = x + LW + 30;

    scene.text(c, rx, y, T.buffsTitle, 17, AMB, { shadow: 0 });
    scene.text(c, rx, y + 30, fill(MANUAL.odds.feedNote), 13, MUT, { shadow: 0, wrap: w - LW - 30 });
    feedTable(scene, c, rx, y + 92, 30);
}

// ---------- 벌레 ----------
// 스테이지(숲·사막·동굴)마다 한 칸: 그림 + 이름 + 체력·속도·골드 + 특징. 숫자는 enemies.json
function bugTab ({ scene, c, x, y, w, small })
{
    const B = MANUAL.bugs;
    const intro = scene.text(c, x, y, fill(B.intro), 13, MUT, { shadow: 0, wrap: w }).setLineSpacing(2);
    const top = y + intro.height + 12;
    const GAP = 12;
    const cw = Math.floor((w - GAP * (STAGES.stages.length - 1)) / STAGES.stages.length);

    const gs = [];
    let maxY = top;

    // 작은 화면은 글이 길어져서 상자 높이를 가장 긴 칸에 맞추고(끌어서 봄), 능력치는 이름 아래 줄에
    STAGES.stages.forEach((st, i) =>
    {
        const bx = x + i * (cw + GAP);
        const ids = BUG_IDS.filter((k) => EN[k].stage === st.id);

        if (small) { const g = scene.add.graphics(); c.add(g); gs.push(g); }
        else box(scene, c, bx, top, cw, MH0 - TOP_Y - 30 - (top - y) - 4);
        const sn = scene.text(c, bx + 14, top + 10, st.name, 17, st.color === '#3f7a3a' ? GRN : AMB, { shadow: 0 });
        const sx = small ? sn.x + sn.width + 12 : bx + 70;
        const so = scene.text(c, sx, top + 14, stageOpen(st.id) ? B.stageNote[st.id] || '' : `${lockText(st)}하면 열려요`, 12, MUT, { shadow: 0, wrap: small ? bx + cw - 14 - sx : undefined });
        const sd = scene.text(c, bx + 14, small ? Math.max(below(sn, 6), below(so, 6)) : top + 36, fill((B.stageText && B.stageText[st.id]) || ''), 12, INK, { shadow: 0, wrap: cw - 28 }).setLineSpacing(1);

        let ry = small ? below(sd, 10) : top + 46 + sd.height;

        for (const k of ids)
        {
            const T = EN[k];

            icon(scene, c, 'bugd-' + k, bx + 38, ry + 18, 52, 32);
            const nm = scene.text(c, bx + 72, ry, `${T.name}${T.boss ? ' (보스)' : ''}`, 14, T.boss ? '#ff9a7a' : AMB, { shadow: 0 });

            // 체력은 이 스테이지 배수까지 곱한 1웨이브 값 (숲 기준 값 × 배수). 웨이브가 지날수록 더 늘어난다
            const hp = st.hpMult === 1 ? `${T.hp}` : `${+(T.hp * st.hpMult).toFixed(1)} (${T.hp}×${st.hpMult})`;

            const sl = small
                ? scene.text(c, bx + 72, below(nm, 2), `체력 ${hp} · 속도 ${T.speed} · 골드 ${T.gold}`, 11, MUT, { shadow: 0, wrap: cw - 84 })
                : scene.text(c, nm.x + nm.width + 8, ry + 2, `체력 ${hp} · 속도 ${T.speed} · 골드 ${T.gold}`, 11, MUT, { shadow: 0 });
            const tt = scene.text(c, bx + 72, small ? below(sl, 2) : ry + 19, fill((B.text && B.text[k]) || T.desc), 12, INK, { shadow: 0, wrap: cw - 84 }).setLineSpacing(1);

            ry = small ? Math.max(ry + 44, below(tt, 10)) : ry + Math.max(44, tt.height + 26);
        }
        maxY = Math.max(maxY, ry);
    });

    if (small) gs.forEach((g, i) => boxDraw(g, x + i * (cw + GAP), top, cw, maxY - top + 4));
}

// ---------- 일일·꾸미기 (기획서 10.8, 10.2-1) ----------
// 네 칸(2×2): 일일 미션 · 일일 보스 사냥 · 오프라인 보상 · 둥지 꾸미기. 숫자는 daily.json
// 칸이 더 있으면(옷입히기 10.22 · 광고 10.23) 큰 화면도 작은 화면처럼 글 높이만큼 쌓고 끌어서 본다
function dailyTab ({ scene, c, x, y, w, small })
{
    const T = MANUAL.daily;
    const intro = scene.text(c, x, y, fill(T.intro), 13, MUT, { shadow: 0, wrap: w }).setLineSpacing(2);
    const top = y + intro.height + 12;
    const GAP = 14;
    const cw = Math.floor((w - GAP) / 2);
    const ch = Math.floor((MH0 - TOP_Y - 30 - (top - y) - 4 - GAP) / 2);

    // 작은 화면, 또는 칸이 4개보다 많을 때: 2칸씩, 줄 높이는 글 높이만큼 (끌어서 봄)
    if (small || T.sections.length > 4)
    {
        grid(scene, c, x, top, w, T.sections.length, 2, GAP, 100, (i, bx, by, cw2) =>
        {
            const sec = T.sections[i];
            const st = scene.text(c, bx + 14, by + 10, sec.title, 17, AMB, { shadow: 0 });
            let ty = below(st, 8);

            for (const t of sec.rules)
            {
                const tt = scene.text(c, bx + 32, ty, fill(t), 13, INK, { shadow: 0, wrap: cw2 - 46 }).setLineSpacing(2);

                scene.text(c, bx + 16, ty, '•', 13, AMB, { shadow: 0 });
                ty += tt.height + 6;
            }

            return ty;
        }, (g, i, bx, by, cw2, h) => boxDraw(g, bx, by, cw2, h));

        return;
    }

    T.sections.forEach((sec, i) =>
    {
        const bx = x + (i % 2) * (cw + GAP);
        const by = top + Math.floor(i / 2) * (ch + GAP);
        let ty = by + 40;

        box(scene, c, bx, by, cw, ch);
        scene.text(c, bx + 14, by + 10, sec.title, 17, AMB, { shadow: 0 });

        for (const t of sec.rules)
        {
            const tt = scene.text(c, bx + 32, ty, fill(t), 13, INK, { shadow: 0, wrap: cw - 46 }).setLineSpacing(2);

            scene.text(c, bx + 16, ty, '•', 13, AMB, { shadow: 0 });
            ty += tt.height + 6;
        }
    });
}
