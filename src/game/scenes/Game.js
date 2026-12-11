import { Scene } from 'phaser';
import { FONT, FONT_BIG } from '../fonts';
import { initSound, isMuted, setMuted, sfx, startTick, stopTick } from '../audio/sfx';
import { SLOT, genGrid, resolveSpin, spinCost, symbolLabel, randomSymbol } from '../slot/slotLogic';

// 게임 씬: v4 프로토타입의 슬롯 부분(5릴 20라인 파충류 슬롯)을 옮겼다.
// 화면 배치도 v4와 같다: 위 상단 바, 왼쪽 40% 슬롯 캐비닛, 오른쪽 60% 전장(지금은 배경만).
// 전투·육성은 아직 없고, 슬롯 결과를 화면에 보여 주는 데까지만 한다.

// ---------- 화면 배치 (1280x720 기준 픽셀) ----------
const W = 1280;
const H = 720;
const TOP = { x: 6, y: 6, w: 1268, h: 46 };
const LEFT = { x: 6, y: 58, w: 500, h: 656 };
const RIGHT = { x: 512, y: 58, w: 762, h: 656 };
const BAR_H = 58;

const S = 96; // 심볼 한 칸 높이
const REEL_W = 80;
const REEL_GAP = 3;
const REELS_W = SLOT.reels * REEL_W + (SLOT.reels - 1) * REEL_GAP; // 412
const WIN_W = REELS_W + 2 * (6 + 4); // 테두리 6 + 안쪽 여백 4
const WIN_H = S * SLOT.rows + 2 * (6 + 4);
const LEVER_W = 30;
const MACH_X = LEFT.x + Math.round((LEFT.w - (WIN_W + 8 + LEVER_W)) / 2);
const STACK_H = 8 + 10 + 26 + 10 + WIN_H + 10 + 44 + 8 + 52;
const BULB_Y = LEFT.y + Math.round((LEFT.h - STACK_H) / 2);
const MARQ_Y = BULB_Y + 18;
const WIN_Y = MARQ_Y + 36;
const REEL_X = MACH_X + 10;
const REEL_Y = WIN_Y + 10;
const OUT_Y = WIN_Y + WIN_H + 10;
const SPIN_Y = OUT_Y + 52;

// ---------- 색 (v4 CSS와 같은 값) ----------
const C = {
    page: 0x120d0a, pan: 0x2b2119, pan2: 0x1d150f, bev: 0x5c4632, edge: 0x0b0705,
    ink: '#f7eddb', mut: '#b9a68a', amb: '#ffc04a', pink: 0xff4f8b, cream: '#ffe2a8',
    reel: 0xd8ccb4, wild: 0xffd27a, egg: 0xf5c3d6
};
const LINE_COLORS = [ 0xff4f8b, 0xffc04a, 0x7dff9a, 0x6fc8ff, 0xc98bff, 0xff8a4a ];
const SYMBOL_BG = { wd: C.wild, eg: C.egg };

// CSS cubic-bezier와 같은 움직임 곡선
function cubicBezier (x1, y1, x2, y2)
{
    const bx = (t) => 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
    const by = (t) => 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;

    return (x) =>
    {
        if (x <= 0) return 0;
        if (x >= 1) return 1;

        let lo = 0;
        let hi = 1;

        for (let i = 0; i < 30; i++)
        {
            const mid = (lo + hi) / 2;

            if (bx(mid) < x) lo = mid;
            else hi = mid;
        }

        return by((lo + hi) / 2);
    };
}

const REEL_EASE = cubicBezier(0.2, 0.55, 0.25, 1.03); // 끝에서 살짝 넘어갔다 돌아옴
const COIN_EASE = cubicBezier(0.2, 0.6, 0.6, 1);

// 키프레임 사이를 직선으로 이어서 값 구하기. frames = [[위치0~1, 값], ...]
function along (p, frames)
{
    for (let i = 1; i < frames.length; i++)
    {
        const [ p0, v0 ] = frames[i - 1];
        const [ p1, v1 ] = frames[i];

        if (p <= p1) return v0 + (v1 - v0) * ((p - p0) / (p1 - p0));
    }

    return frames[frames.length - 1][1];
}

export class Game extends Scene
{
    constructor ()
    {
        super('Game');
    }

    create ()
    {
        this.gold = SLOT.startGold;
        this.spins = 0;
        this.busy = false;
        this.spinning = false;
        this.jackpotOn = false;

        // 세 겹으로 나눠 그린다: 화면(ui) / 릴(창 크기로 잘라 보이게) / 효과(맨 위)
        this.ui = this.add.layer();
        this.reelLayer = this.add.layer();
        this.fx = this.add.layer();

        const reelCam = this.cameras.add(REEL_X, REEL_Y, REELS_W, S * SLOT.rows).setScroll(REEL_X, REEL_Y);
        const fxCam = this.cameras.add(0, 0, W, H);

        this.cameras.main.setBackgroundColor(C.page).ignore([ this.reelLayer, this.fx ]);
        reelCam.ignore([ this.ui, this.fx ]);
        fxCam.ignore([ this.ui, this.reelLayer ]);
        this.allCams = [ this.cameras.main, reelCam, fxCam ];

        this.buildTopBar();
        this.buildCabinet();
        this.buildField();
        this.buildReels();
        this.buildFx();

        this.input.on('pointerdown', () => initSound(this));
    }

    // ---------- 그리기 도우미 ----------
    text (layer, x, y, str, size, color, opts = {})
    {
        const t = this.add.text(x, y, str, {
            fontFamily: opts.big ? FONT_BIG : FONT,
            fontSize: `${size}px`,
            color,
            align: opts.align || 'left',
            shadow: { offsetX: opts.shadow ?? 2, offsetY: opts.shadow ?? 2, color: '#000', fill: true },
            wordWrap: opts.wrap ? { width: opts.wrap, useAdvancedWrap: true } : undefined
        });

        layer.add(t);

        return t;
    }

    // v4의 .px 판: 검은 테두리 + 나무 테두리 두 겹 + 모서리 깎기
    panel (g, x, y, w, h, fill)
    {
        g.fillStyle(C.edge).fillRect(x, y, w, h);
        g.fillStyle(C.bev).fillRect(x + 3, y + 3, w - 6, h - 6);
        g.fillStyle(C.pan2).fillRect(x + 6, y + 6, w - 12, h - 12);

        if (Array.isArray(fill)) g.fillGradientStyle(fill[0], fill[0], fill[1], fill[1], 1);
        else g.fillStyle(fill ?? C.pan);

        g.fillRect(x + 9, y + 9, w - 18, h - 18);

        g.fillStyle(C.page);

        for (const [ cx, cy ] of [ [ x, y ], [ x + w - 3, y ], [ x, y + h - 3 ], [ x + w - 3, y + h - 3 ] ])
        {
            g.fillRect(cx, cy, 3, 3);
        }
    }

    // 누르는 버튼(터치·마우스 모두). 반환값의 setEnabled / setLabel로 상태를 바꾼다.
    button (x, y, w, h, label, onPress, style = {})
    {
        const c = this.add.container(x, y);
        const g = this.add.graphics();
        const t = this.add.text(w / 2, h / 2, label, {
            fontFamily: FONT, fontSize: `${style.size || 15}px`, color: style.color || C.ink
        }).setOrigin(0.5);
        let enabled = true;
        let down = false;

        const draw = () =>
        {
            g.clear();
            g.fillStyle(C.edge).fillRect(0, 0, w, h);

            if (style.grad) g.fillGradientStyle(style.grad[0], style.grad[0], style.grad[1], style.grad[1], 1);
            else g.fillStyle(style.bg ?? 0x3b2c20);

            g.fillRect(3, 3, w - 6, h - 6);
            g.fillStyle(0xffffff, 0.13).fillRect(3, 3, w - 6, 3);
            g.fillStyle(0x000000, 0.4).fillRect(3, h - 6, w - 6, 3);
            if (down) g.fillStyle(0x000000, 0.4).fillRect(3, 3, w - 6, 3);
            t.y = h / 2 + (down ? 1 : 0);
            c.alpha = enabled ? 1 : 0.45;
        };

        // 누르는 영역 (컨테이너 대신 투명한 영역에 터치를 받는다)
        const hit = this.add.zone(0, 0, w, h).setOrigin(0).setInteractive();

        c.add([ g, t, hit ]);
        hit.on('pointerdown', () =>
        {
            if (!enabled) return;
            down = true;
            draw();
            onPress();
        });
        hit.on('pointerup', () => { down = false; draw(); });
        hit.on('pointerout', () => { down = false; draw(); });
        draw();
        this.ui.add(c);

        return {
            setEnabled: (v) => { if (enabled !== v) { enabled = v; draw(); } },
            setLabel: (s) => { if (t.text !== s) t.setText(s); }
        };
    }

    // ---------- 상단 바 ----------
    buildTopBar ()
    {
        const g = this.add.graphics();

        this.ui.add(g);
        this.panel(g, TOP.x, TOP.y, TOP.w, TOP.h);

        const cy = TOP.y + TOP.h / 2;

        this.text(this.ui, TOP.x + 18, cy, '크레 슬롯 디펜스', 20, C.amb, { big: true }).setOrigin(0, 0.5);
        this.text(this.ui, TOP.x + 230, cy, '골드', 16, C.ink, { shadow: 0 }).setOrigin(0, 0.5);
        this.goldText = this.text(this.ui, TOP.x + 272, cy, '', 16, C.amb, { shadow: 0 }).setOrigin(0, 0.5);

        this.muteBtn = this.button(TOP.x + TOP.w - 104, TOP.y + 7, 92, 32, '소리 켬', () =>
        {
            initSound(this);
            setMuted(!isMuted());
            this.muteBtn.setLabel(isMuted() ? '소리 끔' : '소리 켬');
        }, { size: 13 });
    }

    // ---------- 왼쪽: 슬롯 캐비닛 ----------
    buildCabinet ()
    {
        const g = this.add.graphics();

        this.ui.add(g);
        this.panel(g, LEFT.x, LEFT.y, LEFT.w, LEFT.h, [ 0x4a1f1a, 0x2b1310 ]);

        // 전구 줄
        this.bulbs = this.add.graphics();
        this.ui.add(this.bulbs);
        this.drawBulbs(0);

        // 간판
        const mid = LEFT.x + LEFT.w / 2;

        this.text(this.ui, mid - 8, MARQ_Y + 13, '파충류 슬롯', 20, C.cream, { big: true }).setOrigin(1, 0.5);
        this.text(this.ui, mid + 2, MARQ_Y + 14, '20라인 · 크레 와일드 · 알 보너스', 13, '#ffe2a8b0', { shadow: 0 }).setOrigin(0, 0.5);

        // 릴 창 틀
        const wg = this.add.graphics();

        this.ui.add(wg);
        wg.fillStyle(C.bev).fillRect(MACH_X - 3, WIN_Y - 3, WIN_W + 6, WIN_H + 6);
        wg.fillStyle(0x000000).fillRect(MACH_X, WIN_Y, WIN_W, WIN_H);
        wg.fillStyle(C.edge).fillRect(MACH_X + 3, WIN_Y + 3, WIN_W - 6, WIN_H - 6);

        // 레버
        this.leverX = MACH_X + WIN_W + 8;
        this.lever = this.add.graphics();
        this.ui.add(this.lever);
        this.drawLever(false);

        const zone = this.add.zone(this.leverX - 6, WIN_Y, LEVER_W + 12, WIN_H).setOrigin(0).setInteractive();

        zone.on('pointerdown', () => this.pull());
        this.ui.add(zone);

        // 결과 문구
        this.out = this.text(this.ui, mid, OUT_Y + 22, '레버를 당겨요. 왼쪽부터 같은 계열 3개가 이어지면 소환!', 15, C.cream, {
            align: 'center', wrap: LEFT.w - 40, shadow: 1
        }).setOrigin(0.5);

        // 돌리기 버튼
        this.spinBtn = this.button(MACH_X, SPIN_Y, WIN_W + 8 + LEVER_W, 52, '', () => this.pull(), {
            size: 17, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ]
        });
        this.refreshHud();
    }

    drawBulbs (phase)
    {
        const g = this.bulbs;
        const n = 13;
        const x0 = LEFT.x + 22;
        const step = (LEFT.w - 44 - 8) / (n - 1);

        g.clear();

        for (let i = 0; i < n; i++)
        {
            const lit = phase !== 0 && (i % 2 === 0) === (phase === 1);

            if (lit)
            {
                g.fillStyle(0xffd36b, 0.5).fillRect(x0 + i * step - 3, BULB_Y - 3, 14, 14);
                g.fillStyle(0xfff3b0).fillRect(x0 + i * step, BULB_Y, 8, 8);
            }
            else g.fillStyle(0xffd36b, 0.27).fillRect(x0 + i * step, BULB_Y, 8, 8);
        }
    }

    drawLever (pulled)
    {
        const g = this.lever;
        const x = this.leverX;
        const y = WIN_Y;
        const h = WIN_H;

        g.clear();
        // 레일
        g.fillStyle(0x555555).fillRect(x + 10, y + 16, 10, h - 32);
        g.fillStyle(0x111111).fillRect(x + 12, y + 18, 6, h - 36);
        // 막대
        const stickH = Math.round(h * (pulled ? 0.12 : 0.46));

        g.fillStyle(0xbbbbbb).fillRect(x + 11, y + 10, 8, stickH);
        g.fillStyle(0x777777).fillRect(x + 16, y + 10, 3, stickH);
        // 손잡이
        const ky = y + (pulled ? Math.round(h * 0.62) : 0);

        g.fillStyle(0x000000).fillRect(x, ky - 3, 30, 30);
        g.fillStyle(0xe33b3b).fillRect(x + 3, ky, 24, 24);
        g.fillStyle(0xff8a8a).fillRect(x + 3, ky, 24, 4).fillRect(x + 3, ky, 4, 24);
        g.fillStyle(0x9a1d1d).fillRect(x + 3, ky + 20, 24, 4).fillRect(x + 23, ky, 4, 24);
    }

    // ---------- 오른쪽: 전장 자리 ----------
    buildField ()
    {
        const g = this.add.graphics();
        const fieldH = RIGHT.h - BAR_H - 6;

        this.ui.add(g);
        this.panel(g, RIGHT.x, RIGHT.y, RIGHT.w, fieldH);
        this.panel(g, RIGHT.x, RIGHT.y + fieldH + 6, RIGHT.w, BAR_H);

        // 16:9 사육장 배경 (v4 그림 그대로, 아직 유닛·적은 없음)
        const sw = Math.min(RIGHT.w - 24, (fieldH - 24) * 16 / 9);
        const sh = sw * 9 / 16;
        const sx = RIGHT.x + (RIGHT.w - sw) / 2;
        const sy = RIGHT.y + (fieldH - sh) / 2;

        this.stage = { x: sx, y: sy, w: sw, h: sh };
        this.ui.add(this.add.image(sx, sy, 'field-bg').setOrigin(0).setDisplaySize(sw, sh));

        this.text(this.ui, RIGHT.x + 20, RIGHT.y + fieldH + 6 + BAR_H / 2, '전장 · 스킬은 다음 작업에서 옮겨요', 13, C.mut, { shadow: 0 }).setOrigin(0, 0.5);

        // 소환 결과 정보 패널 (v4 .info)
        this.info = this.add.container(sx + sw - 366, sy + 6).setVisible(false);
        const ig = this.add.graphics();

        this.panel(ig, 0, 0, 360, 96);
        this.infoIcon = this.add.image(46, 48, '__DEFAULT').setOrigin(0.5);
        this.infoName = this.add.text(92, 18, '', { fontFamily: FONT, fontSize: '15px', color: C.amb });
        this.infoDesc = this.add.text(92, 42, '', {
            fontFamily: FONT, fontSize: '12px', color: C.ink, lineSpacing: 4, wordWrap: { width: 255, useAdvancedWrap: true }
        });
        this.info.add([ ig, this.infoIcon, this.infoName, this.infoDesc ]);
        this.ui.add(this.info);

        // 가운데 알림 글자 (v4 banner)
        this.banner = this.text(this.ui, sx + sw / 2, sy + sh * 0.4, '', 30, '#ffffff', { big: true, shadow: 3, align: 'center' })
            .setOrigin(0.5).setAlpha(0);
    }

    // ---------- 릴 ----------
    buildReels ()
    {
        this.strips = [];
        this.visible = genGrid();

        for (let i = 0; i < SLOT.reels; i++)
        {
            const strip = this.add.container(this.reelX(i), REEL_Y);

            this.reelLayer.add(strip);
            this.strips.push({ c: strip, cells: [] });
            this.fillStrip(i, this.visible[i]);
        }

        // 위아래 그늘
        const shade = this.add.graphics();
        const sh = S * SLOT.rows;
        const fade = Math.round(sh * 0.22);

        for (let i = 0; i < SLOT.reels; i++)
        {
            const x = this.reelX(i);

            shade.fillGradientStyle(0, 0, 0, 0, 0.44, 0.44, 0, 0).fillRect(x, REEL_Y, REEL_W, fade);
            shade.fillGradientStyle(0, 0, 0, 0, 0, 0, 0.44, 0.44).fillRect(x, REEL_Y + sh - fade, REEL_W, fade);
        }

        this.reelLayer.add(shade);

        this.reachG = this.add.graphics();
        this.linesG = this.add.graphics();
        this.reelLayer.add([ this.reachG, this.linesG ]);
        this.reach = -1;
        this.hits = [];
    }

    reelX (i)
    {
        return REEL_X + i * (REEL_W + REEL_GAP);
    }

    // 심볼 한 칸: 바탕 + 그림 + 이름
    makeCell (k, y)
    {
        const bg = this.add.rectangle(0, y, REEL_W, S, SYMBOL_BG[k] ?? C.reel).setOrigin(0);
        const img = this.add.image(REEL_W / 2, y + S * 0.42, 'sym-' + k);
        const scale = Math.min((REEL_W - 6) / img.width, (S * 0.58) / img.height);

        img.setScale(scale);

        const label = this.add.text(REEL_W / 2, y + S * 0.84, symbolLabel(k), {
            fontFamily: FONT, fontSize: '12px', color: '#2a1a0e'
        }).setOrigin(0.5);

        return { k, bg, parts: [ bg, img, label ] };
    }

    fillStrip (i, symbols)
    {
        const st = this.strips[i];

        st.c.removeAll(true);
        st.cells = symbols.map((k, j) =>
        {
            const cell = this.makeCell(k, j * S);

            st.c.add(cell.parts);

            return cell;
        });
    }

    // v4 spinReels: 릴을 돌리고 왼쪽부터 하나씩 멈춘다
    spinReels (grid, done)
    {
        const eggsBefore = (n) => grid.slice(0, n).reduce((a, col) => a + col.filter((s) => s === SLOT.eggSymbol).length, 0);
        const durs = [ 700, 900, 1100, 1300, 1500 ];

        // 알이 2개 보이면 "리치": 뒤 릴을 더 오래 돌려 긴장감
        if (eggsBefore(3) >= 2) { durs[3] += 1200; durs[4] += 2400; }
        else if (eggsBefore(4) >= 2) durs[4] += 1800;

        this.clearHits();
        this.spinning = true;
        this.jackpotOn = false;
        startTick();

        grid.forEach((final, i) =>
        {
            const n = 10 + i * 4 + Math.round((durs[i] - 700 - i * 200) / 90);
            const arr = this.visible[i].slice();

            for (let j = 0; j < n; j++) arr.push(randomSymbol(i));
            arr.push(...final);

            const st = this.strips[i];

            this.fillStrip(i, arr);
            st.c.y = REEL_Y;
            this.tweens.add({
                targets: st.c,
                y: REEL_Y - (arr.length - 3) * S,
                duration: durs[i],
                ease: REEL_EASE,
                onComplete: () => this.stopReel(i, grid, eggsBefore, done)
            });
        });
    }

    stopReel (i, grid, eggsBefore, done)
    {
        const st = this.strips[i];

        this.fillStrip(i, grid[i]);
        st.c.y = REEL_Y;
        // 멈출 때 통통
        this.tweens.add({ targets: st.c, y: REEL_Y + 4, duration: 90, yoyo: true, ease: 'Stepped', easeParams: [ 2 ] });
        sfx.stop(i);

        if (this.reach === i) this.setReach(-1);
        if (grid[i].includes(SLOT.eggSymbol)) sfx.egg();

        if (i + 1 < SLOT.reels && eggsBefore(i + 1) >= 2)
        {
            this.setReach(i + 1);
            sfx.reach();
        }

        if (i === SLOT.reels - 1)
        {
            this.visible = grid;
            this.spinning = false;
            stopTick();
            done();
        }
    }

    setReach (i)
    {
        this.reach = i;
        this.reachG.clear();
    }

    // 당첨 라인과 당첨 칸 깜빡임
    showLines (grid, hits)
    {
        const g = this.linesG;

        g.clear();
        hits.forEach((h, j) =>
        {
            const line = SLOT.lines[h.line];

            g.lineStyle(4, LINE_COLORS[j % LINE_COLORS.length]);
            g.beginPath();
            line.forEach((r, i) =>
            {
                const x = this.reelX(i) + REEL_W / 2;
                const y = REEL_Y + r * S + S / 2;

                if (i === 0) g.moveTo(x, y);
                else g.lineTo(x, y);
            });
            g.strokePath();

            for (let i = 0; i < h.count; i++) this.hits.push(this.strips[i].cells[line[i]]);
        });

        const totalEggs = grid.flat().filter((s) => s === SLOT.eggSymbol).length;

        if (totalEggs >= SLOT.eggBonusMin)
        {
            grid.forEach((col, i) => col.forEach((s, r) =>
            {
                if (s === SLOT.eggSymbol) this.hits.push(this.strips[i].cells[r]);
            }));
        }
    }

    clearHits ()
    {
        for (const cell of this.hits)
        {
            if (cell.bg.active) cell.bg.setFillStyle(SYMBOL_BG[cell.k] ?? C.reel).setStrokeStyle();
        }

        this.hits = [];
        this.linesG.clear();
    }

    // ---------- 돌리기 ----------
    pull ()
    {
        initSound(this);

        if (this.busy) return;

        const cost = spinCost(this.spins);

        if (this.gold >= cost) this.gold -= cost;
        else if (!SLOT.testFreeSpin)
        {
            this.showBanner('골드가 부족해요');
            sfx.no();

            return;
        }

        this.spins++;
        this.busy = true;
        this.info.setVisible(false);
        this.drawLever(true);
        this.time.delayedCall(260, () => this.drawLever(false));
        sfx.lever();
        this.out.setText('두근두근…');
        this.refreshHud();

        const grid = genGrid();

        this.time.delayedCall(150, () => this.spinReels(grid, () =>
        {
            this.busy = false;
            this.showResult(grid);
            this.refreshHud();
        }));
    }

    // v4 resolve: 결과를 정하고 화면에 보여 준다
    showResult (grid)
    {
        const r = resolveSpin(grid);

        this.gold += r.gold;
        this.showLines(grid, r.hits);

        if (r.best)
        {
            if (r.jackpot) this.jackpot(r.best.symbol === SLOT.jackpotFamily ? '전설!' : '잭팟!');
            else if (r.best.count === 4) { sfx.win(); this.coins(12); }
            else sfx.win();

            this.showSummon(r.summon);
        }

        if (r.big) { sfx.awake(); this.jackpot('대각성!'); }
        else if (r.awake) { sfx.awake(); this.flash(0xffd98a, 0.5); this.showBanner('크레 각성!'); }

        if (r.freeSpins) this.jackpot('보너스!');

        this.out.setText(r.messages.join(' · '));
    }

    showSummon (s)
    {
        const fam = SLOT.symbols[s.family].name;

        this.infoIcon.setTexture('rep-' + s.id);
        this.infoIcon.setScale(Math.min(66 / this.infoIcon.width, 60 / this.infoIcon.height));
        this.infoName.setText(`${s.name} ${'★'.repeat(s.star)}`);
        this.infoDesc.setText(`${fam} 계열 · ${s.count}연속으로 소환\n배치는 전투를 옮길 때 추가돼요`);
        this.info.setVisible(true);
    }

    refreshHud ()
    {
        const cost = spinCost(this.spins);
        const free = this.gold < cost && SLOT.testFreeSpin;

        this.goldText.setText(String(this.gold));
        this.spinBtn.setLabel(`돌리기 · ${cost} 골드${free ? ' (테스트: 무료)' : ''}`);
        this.spinBtn.setEnabled(!this.busy && (this.gold >= cost || SLOT.testFreeSpin));
    }

    // ---------- 연출 ----------
    buildFx ()
    {
        this.flashRect = this.add.rectangle(0, 0, W, H, 0xffffff).setOrigin(0).setAlpha(0);
        this.cabFlash = this.add.rectangle(LEFT.x, LEFT.y, LEFT.w, LEFT.h, 0xffffff).setOrigin(0).setAlpha(0).setBlendMode('ADD');
        this.jkText = this.add.text(W / 2, H * 0.4, '', {
            fontFamily: FONT_BIG, fontSize: '100px', color: '#ffe066',
            stroke: '#000', strokeThickness: 6,
            shadow: { offsetX: 5, offsetY: 5, color: '#c2185b', fill: true, stroke: true }
        }).setOrigin(0.5).setAlpha(0);
        this.fx.add([ this.cabFlash, this.jkText, this.flashRect ]);
    }

    flash (color, alpha)
    {
        this.tweens.killTweensOf(this.flashRect);
        this.flashRect.setFillStyle(color).setAlpha(alpha);
        this.tweens.add({ targets: this.flashRect, alpha: 0, duration: 300, ease: 'Stepped', easeParams: [ 4 ] });
    }

    shake ()
    {
        for (const cam of this.allCams) cam.shake(400, 0.006);
    }

    // v4 jackpot: 전구 빠르게, 캐비닛 번쩍, 화면 흔들림, 큰 글자, 코인
    jackpot (label)
    {
        this.jackpotOn = true;
        sfx.jackpot();
        this.shake();
        this.flash(0xffe066, 0.5);

        this.tweens.killTweensOf(this.cabFlash);
        this.cabFlash.setAlpha(0);
        this.tweens.add({ targets: this.cabFlash, alpha: 0.35, duration: 50, yoyo: true, repeat: 9, ease: 'Stepped', easeParams: [ 1 ] });

        const t = this.jkText;

        t.setText(label);
        this.tweens.killTweensOf(t);
        this.tweens.addCounter({
            from: 0,
            to: 1,
            duration: 1600,
            onUpdate: (tw) =>
            {
                const p = Math.floor(tw.getValue() * 16) / 16;

                t.setAlpha(along(p, [ [ 0, 0 ], [ 0.2, 1 ], [ 0.7, 1 ], [ 1, 0 ] ]));
                t.setScale(along(p, [ [ 0, 0.3 ], [ 0.2, 1.15 ], [ 0.7, 1 ], [ 1, 1 ] ]));
                t.y = H * 0.4 - along(p, [ [ 0, 0 ], [ 0.7, 0 ], [ 1, 0.2 ] ]) * t.height;
            }
        });

        this.coins(36);
    }

    // 동전 튀기기
    coins (n)
    {
        const x0 = MACH_X + WIN_W / 2;
        const y0 = WIN_Y + WIN_H / 2;

        for (let i = 0; i < n; i++)
        {
            const c = this.add.graphics();

            c.fillStyle(0x000000).fillRect(-7, -7, 14, 14);
            c.fillStyle(0xffc02e).fillRect(-5, -5, 10, 10);
            c.fillStyle(0xfff3b0).fillRect(-5, -5, 2, 8).fillRect(-5, -5, 8, 2);
            c.fillStyle(0xb87a00).fillRect(3, -3, 2, 8).fillRect(-3, 3, 8, 2);
            c.setPosition(x0, y0);
            this.fx.add(c);

            const vx = (Math.random() - 0.5) * 380;
            const vy = -160 - Math.random() * 260;

            this.tweens.addCounter({
                from: 0,
                to: 1,
                duration: 1100 + Math.random() * 500,
                onUpdate: (tw) =>
                {
                    const p = COIN_EASE(tw.getValue());

                    c.x = x0 + along(p, [ [ 0, 0 ], [ 0.35, vx * 0.6 ], [ 1, vx ] ]);
                    c.y = y0 + along(p, [ [ 0, 0 ], [ 0.35, vy * 0.6 ], [ 1, vy * 0.2 + 340 ] ]);
                    c.alpha = along(p, [ [ 0, 1 ], [ 0.35, 1 ], [ 1, 0 ] ]);
                },
                onComplete: () => c.destroy()
            });
        }
    }

    // 전장 가운데 알림 (v4 banner)
    showBanner (str)
    {
        const b = this.banner;
        const y0 = this.stage.y + this.stage.h * 0.4;

        b.setText(str);
        this.tweens.killTweensOf(b);
        this.tweens.addCounter({
            from: 0,
            to: 1,
            duration: 1800,
            onUpdate: (tw) =>
            {
                const p = Math.floor(tw.getValue() * 12) / 12;

                b.setAlpha(along(p, [ [ 0, 0 ], [ 0.15, 1 ], [ 0.75, 1 ], [ 1, 0 ] ]));
                b.y = y0 + along(p, [ [ 0, 0.2 ], [ 0.15, 0 ], [ 0.75, 0 ], [ 1, -0.2 ] ]) * b.height;
            }
        });
    }

    // 매 프레임: 전구 깜빡임, 리치 테두리, 당첨 칸 깜빡임
    update (time)
    {
        if (this.jackpotOn) this.drawBulbs(Math.floor(time / 80) % 2 ? 1 : 2);
        else if (this.spinning) this.drawBulbs(Math.floor(time / 150) % 2 ? 1 : 2);
        else this.drawBulbs(0);

        if (this.reach >= 0)
        {
            const g = this.reachG;

            g.clear();
            g.lineStyle(3, Math.floor(time / 100) % 2 ? 0xffffff : C.pink);
            g.strokeRect(this.reelX(this.reach) + 1.5, REEL_Y + 1.5, REEL_W - 3, S * SLOT.rows - 3);
        }

        const on = Math.floor(time / 150) % 2 === 1;

        for (const cell of this.hits)
        {
            if (!cell.bg.active) continue;
            if (on) cell.bg.setFillStyle(0xffffff).setStrokeStyle(3, C.pink);
            else cell.bg.setFillStyle(SYMBOL_BG[cell.k] ?? C.reel).setStrokeStyle();
        }
    }
}
