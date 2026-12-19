// 둥지 화면 같은 "판 밖" 씬이 쓰는 그리기 도구 모음.
// Game 씬의 같은 이름 도구(text·panel·button·openModal·closeModal·flash·jackpot·coins)와 모양·사용법이 같아서,
// 도감·모프 슬롯·설명서 창(morphScreens.js, manualScreen.js)을 그대로 띄울 수 있다.
// 쓰는 법: Object.assign(씬클래스.prototype, UI_KIT). 씬에는 this.L.W(화면 가로), this.ui, this.modalLayer, this.fx 레이어가 있어야 한다.
import { FONT, FONT_BIG } from '../fonts';
import { sfx } from '../audio/sfx';

export const H = 720; // 설계 기준 높이. 태블릿(4:3)에서는 실제 게임 높이가 이보다 크다(screen.js) → sceneH()

// ---------- 화면 배율에 맞춘 글씨·버튼 크기 ----------
// 게임은 높이 720(게임 좌표)으로 그리고 화면 크기에 맞춰 줄이거나 키운다. 폰 가로 화면(높이 360~411)에서는
// 게임 1픽셀이 실제 화면 약 0.5픽셀이라, 게임 좌표 13px 글씨가 실제로는 6~7px로 보여 읽기 힘들다.
// 그래서 글씨·버튼은 "실제 화면에서의 크기"를 기준으로 최소 크기를 지킨다.
export const MIN_TEXT_PX = 12; // 실제 화면에서 가장 작은 글씨 (CSS px)
export const MIN_TAP_PX = 40; // 실제 화면에서 손가락으로 누르기 쉬운 버튼 크기 (CSS px)

// 지금 게임 높이 (보통 720, 태블릿 4:3이면 최대 960)
export const sceneH = (scene) => Math.round(scene.scale.height) || H;

// 게임 1픽셀이 실제 화면에서 몇 픽셀인지 (폰 가로 0.5 정도, 1920×1080 PC 1.5)
export function screenScale (scene)
{
    const s = scene.scale;
    const k = s.displaySize.height / s.height;

    return k > 0 ? k : 1;
}

// 글씨 크기(게임 좌표) → 실제 화면에서 MIN_TEXT_PX 이상 보이는 크기.
// 큰 화면(PC)에서는 그대로, 작은 화면에서만 커진다. 작은 글씨가 가장 많이 커지고, 제목 같은 큰 글씨는 조금만
// 커져서 크기 차이(제목 > 본문)는 남는다.
export function fs (scene, size)
{
    const min = MIN_TEXT_PX / screenScale(scene);

    return Math.ceil(Math.max(size, min + (size - MIN_TEXT_PX) * 0.35));
}

// 버튼 크기(게임 좌표) → 실제 화면에서 MIN_TAP_PX 이상 되는 크기
export function tapSize (scene, n = 0)
{
    return Math.max(n, Math.ceil(MIN_TAP_PX / screenScale(scene)));
}

// 작은 화면인지: 게임이 실제 화면에 줄어서 보이는 곳(폰 가로, 태블릿, 작은 노트북 창).
// 이런 화면은 글씨·버튼이 커지므로 배치를 넉넉하게 바꾼다. 게임 1픽셀이 실제 0.95픽셀보다 작으면
export const isSmall = (scene) => screenScale(scene) < 0.95;

// 색 (Game.js와 같은 값)
export const C = {
    page: 0x120d0a, pan: 0x2b2119, pan2: 0x1d150f, bev: 0x5c4632, edge: 0x0b0705,
    ink: '#f7eddb', mut: '#b9a68a', amb: '#ffc04a', cream: '#ffe2a8'
};

// 키프레임 사이를 직선으로 이어서 값 구하기. frames = [[위치0~1, 값], ...]
export function along (p, frames)
{
    for (let i = 1; i < frames.length; i++)
    {
        const [ p0, v0 ] = frames[i - 1];
        const [ p1, v1 ] = frames[i];

        if (p <= p1) return v0 + (v1 - v0) * ((p - p0) / (p1 - p0));
    }

    return frames[frames.length - 1][1];
}

// 레이어(this.add.layer) 안의 것을 모두 지운다(다시 그리기 전에).
// 레이어의 removeAll(true)는 "지우기"가 아니라 "목록에서만 빼기"라서, 빠진 것들이 씬에 남아 있다가
// 씬을 떠날 때(출발 등) 오류가 나서 화면이 멈췄다. 그래서 하나씩 destroy로 확실히 지운다.
export function clearLayer (layer)
{
    for (const o of [ ...layer.list ]) o.destroy();
}

// 흐린(못 누르는) 버튼을 눌렀을 때: "삑" 소리 + 버튼이 살짝 흔들리고 + 버튼 위에 이유를 잠깐 띄운다.
// c = 버튼 컨테이너, w = 버튼 폭, why = 띄울 문구(예: "슈퍼푸드가 2개 모자라요"). Game 씬 버튼도 같이 쓴다
export function blockedTap (scene, c, w, why)
{
    sfx.no();

    if (c.whyText) c.whyText.destroy();

    // 문구는 버튼 바로 위, 버튼과 같은 곳(창 컨테이너나 겹)에 넣는다. 버튼 안에 넣으면 흐린 버튼과 같이 흐려져서 따로 둔다
    const t = scene.add.text((c.shakeX0 ?? c.x) + w / 2, c.y - 6, why, {
        fontFamily: FONT, fontSize: `${fs(scene, 16)}px`, color: '#ffd0c4', align: 'center',
        backgroundColor: '#2a0f0b', padding: { x: 12, y: 6 }
    }).setOrigin(0.5, 1);
    const p = c.parentContainer || c.displayList;
    const hw = t.width / 2;

    // 화면 밖으로 나가지 않게 (창 컨테이너·겹은 화면 왼쪽 위가 0,0)
    t.x = Math.max(8 + hw, Math.min(scene.scale.width - 8 - hw, t.x));

    if (p && p !== scene.sys.displayList && p.add) p.add(t);
    c.whyText = t;

    // 흔들기 (흔드는 중에 또 누르면 흔들기 전 제자리에서 다시)
    const x0 = c.shakeX0 ?? c.x;

    scene.tweens.killTweensOf(c);
    c.x = x0;
    c.shakeX0 = x0;
    scene.tweens.add({ targets: c, x: x0 + 4, duration: 40, yoyo: true, repeat: 2, onComplete: () => { c.x = x0; c.shakeX0 = undefined; } });
    scene.tweens.add({
        targets: t, y: t.y - 10, alpha: { from: 1, to: 0 }, delay: 1100, duration: 400,
        onComplete: () => { if (c.whyText === t) c.whyText = null; t.destroy(); }
    });
}

// 위아래로 끌어서(또는 마우스 휠로) 보는 칸. 작은 화면에서 글씨가 커져 창 안에 다 안 들어갈 때 쓴다.
// 쓰는 법: const sv = scrollView(scene, 창컨테이너, x, y, w, h) → sv.c에 평소처럼 (화면 좌표로) 그린 뒤 sv.done()
// 칸 밖은 가림막(Mask 필터)으로 안 보이고, 칸 밖으로 나간 버튼은 눌리지 않는다. 내용이 칸보다 작으면 그냥 그대로.
// 칸 안 버튼은 손가락을 떼는 순간 눌리게(style.up) 만들면 끌기와 헷갈리지 않는다.
export function scrollView (scene, parent, x, y, w, h)
{
    const c = scene.add.container(0, 0);
    const bar = scene.add.graphics();
    let off = 0;
    let max = 0;
    let drag = null; // { py: 누른 곳 y, off0: 그때 off }

    parent.add([ c, bar ]);

    const inView = (p) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;

    // 칸 밖으로 나간 버튼은 못 누르게 (뒤의 검은 막 위로 나와도 안 눌리게). 반쯤 걸친 버튼도 안 눌림(위 탭 버튼과 헷갈리지 않게)
    const clip = () =>
    {
        const walk = (list) =>
        {
            for (const o of list)
            {
                if (o.input && o.getBounds)
                {
                    const b = o.getBounds();

                    o.input.enabled = b.top >= y - 2 && b.bottom <= y + h + 2;
                }
                if (o.list) walk(o.list);
            }
        };

        walk(c.list);
    };

    const set = (v) =>
    {
        off = Math.max(0, Math.min(max, Math.round(v)));
        c.y = -off;
        clip();
        bar.clear();
        if (max <= 0) return;

        // 오른쪽 스크롤 막대 (어디쯤 보고 있는지)
        const bh = Math.max(30, Math.round(h * h / (h + max)));
        const by = y + Math.round((h - bh) * off / max);

        bar.fillStyle(0x000000, 0.35).fillRect(x + w - 6, y, 6, h);
        bar.fillStyle(0xffc04a, 0.8).fillRect(x + w - 6, by, 6, bh);
    };

    const onDown = (p) => { if (max > 0 && inView(p)) drag = { py: p.y, off0: off }; };
    const onMove = (p) => { if (drag && p.isDown) set(drag.off0 - (p.y - drag.py)); };
    const onUp = () => { drag = null; };
    const onWheel = (p, objs, dx, dy) => { if (max > 0 && inView(p)) set(off + dy * 0.6); };

    scene.input.on('pointerdown', onDown);
    scene.input.on('pointermove', onMove);
    scene.input.on('pointerup', onUp);
    scene.input.on('wheel', onWheel);
    c.once('destroy', () =>
    {
        scene.input.off('pointerdown', onDown);
        scene.input.off('pointermove', onMove);
        scene.input.off('pointerup', onUp);
        scene.input.off('wheel', onWheel);
    });

    return {
        c,
        // 다 그린 뒤: 내용 맨 아래(bottom, 화면 좌표)를 주면 끌 수 있는 길이를 정한다
        done (bottom)
        {
            max = Math.max(0, Math.ceil(bottom - (y + h)));

            if (max > 0 && c.enableFilters)
            {
                const mg = scene.make.graphics({ add: false });

                mg.fillStyle(0xffffff).fillRect(x, y, w, h);
                c.enableFilters();
                c.filters.external.addMask(mg);
                c.once('destroy', () => mg.destroy());
            }
            set(0);

            return max;
        },
        // 지금 끌어 내린 만큼 / 그만큼 내려서 보기 (창을 다시 그려도 보던 자리 그대로 두려고, done 뒤에)
        offset: () => off,
        scrollTo: (v) => set(v),
        // 내용 맨 아래 y: 칸 안 글·그림 중 가장 아래 (그래픽은 크기를 몰라 빼고 잰다)
        bottom ()
        {
            let b = y;
            const walk = (list) =>
            {
                for (const o of list)
                {
                    if (o.list) { walk(o.list); continue; }
                    if (o.type === 'Graphics' || !o.getBounds) continue;
                    b = Math.max(b, o.getBounds().bottom);
                }
            };

            walk(c.list);

            return b;
        }
    };
}

// 확인 창: 지금 떠 있는 창(parent 컨테이너) 위에 작은 확인 판을 덮는다. [취소]는 확인 판만 닫는다.
// opts = { title, text, yes: 확인 버튼 글자, onYes }. 씬에 text·panel·button 도구가 있어야 한다(둥지·게임 씬)
export function confirmBox (scene, parent, opts)
{
    const W = scene.L.W;
    const small = isSmall(scene);
    const MW = small ? 820 : 560; // 작은 화면은 글씨가 커서 넓게
    const bh = tapSize(scene, 64);
    const c = scene.add.container(0, 0);
    const back = scene.add.rectangle(-2000, -2000, W + 4000, sceneH(scene) + 4000, 0x000000, 0.6).setOrigin(0).setInteractive();
    const g = scene.add.graphics();
    const x = Math.round((W - MW) / 2);

    c.add([ back, g ]);
    parent.add(c);

    // 글을 먼저 (창 위쪽 0 기준으로) 쌓아서 높이를 잰 뒤, 화면 가운데로 옮기고 판을 그린다
    const tt = scene.text(c, x + 32, 26, opts.title || '확인', 24, C.amb, { big: true });
    const bt = scene.text(c, x + 32, Math.max(72, tt.y + tt.height + 12), opts.text, 18, C.ink, { shadow: 0, wrap: MW - 64 });
    const by0 = Math.max(250 - 32 - 64, bt.y + bt.height + 20);
    const MH = by0 + bh + 32;
    const y = Math.round((sceneH(scene) - MH) / 2);

    tt.y += y;
    bt.y += y;
    scene.panel(g, x, y, MW, MH);

    const bw = (MW - 64 - 16) / 2;
    const by = y + by0;

    scene.button(x + 32, by, bw, bh, '취소', () => c.destroy(), { parent: c, size: 18 });
    scene.button(x + 32 + bw + 16, by, bw, bh, opts.yes || '확인', () =>
    {
        c.destroy();
        opts.onYes();
    }, { parent: c, size: 18, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ] });

    return c;
}

export const UI_KIT = {
    text (layer, x, y, str, size, color, opts = {})
    {
        const t = this.add.text(x, y, str, {
            fontFamily: opts.big ? FONT_BIG : FONT,
            fontSize: `${fs(this, size)}px`,
            color,
            align: opts.align || 'left',
            shadow: { offsetX: opts.shadow ?? 2, offsetY: opts.shadow ?? 2, color: '#000', fill: true },
            wordWrap: opts.wrap ? { width: opts.wrap, useAdvancedWrap: true } : undefined
        });

        layer.add(t);

        return t;
    },

    // 글자 폭 재기 (버튼 폭을 글자에 맞출 때). size는 text()와 같은 기준 크기
    textW (str, size, big = false)
    {
        const t = this.add.text(0, 0, str, { fontFamily: big ? FONT_BIG : FONT, fontSize: `${fs(this, size)}px` });
        const w = Math.ceil(t.width);

        t.destroy();

        return w;
    },

    // 검은 테두리 + 나무 테두리 두 겹 + 모서리 깎기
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
    },

    // 누르는 버튼(터치·마우스 모두). 반환값의 setEnabled / setLabel로 상태를 바꾼다.
    // setEnabled(false, 이유)로 흐리게 하면, 눌렀을 때 버튼 위에 그 이유를 잠깐 띄운다(blockedTap).
    // style: size 글자 크기, color 글자 색, bg 바탕색, grad 바탕 그라데이션, parent 넣을 곳, up 뗄 때 실행, ty 글자 세로 자리(기본 가운데), quiet 누르는 소리 없음
    button (x, y, w, h, label, onPress, style = {})
    {
        const c = this.add.container(x, y);
        const g = this.add.graphics();
        const t = this.add.text(w / 2, h / 2, label, {
            fontFamily: FONT, fontSize: `${fs(this, style.size || 15)}px`, color: style.color || C.ink, align: 'center'
        }).setOrigin(0.5);
        let enabled = true;
        let why = null; // 흐릴 때 눌러서 보여 줄 이유
        let down = false;

        const draw = () =>
        {
            if (!c.scene) return;
            g.clear();
            g.fillStyle(C.edge).fillRect(0, 0, w, h);

            if (style.grad) g.fillGradientStyle(style.grad[0], style.grad[0], style.grad[1], style.grad[1], 1);
            else g.fillStyle(style.bg ?? 0x3b2c20);

            g.fillRect(3, 3, w - 6, h - 6);
            g.fillStyle(0xffffff, 0.13).fillRect(3, 3, w - 6, 3);
            g.fillStyle(0x000000, 0.4).fillRect(3, h - 6, w - 6, 3);
            if (down) g.fillStyle(0x000000, 0.4).fillRect(3, 3, w - 6, 3);
            t.y = (style.ty ?? h / 2) + (down ? 1 : 0);
            c.alpha = enabled ? 1 : 0.45;
        };

        const hit = this.add.zone(0, 0, w, h).setOrigin(0).setInteractive();

        c.add([ g, t, hit ]);
        hit.on('pointerdown', () =>
        {
            if (!enabled) { if (why) blockedTap(this, c, w, why); return; }
            down = true;
            draw();
            if (!style.quiet) sfx.tap(); // 판 밖 버튼 누르는 소리 (기획서 10.24, 아주 짧고 작게)
            if (!style.up) onPress();
        });
        hit.on('pointerup', () =>
        {
            const was = down;

            down = false;
            draw();
            if (style.up && was && enabled) onPress();
        });
        hit.on('pointerout', () => { down = false; draw(); });
        draw();
        (style.parent || this.ui).add(c);

        return {
            c,
            t,
            setEnabled: (v, reason = null) => { why = v ? null : reason; if (enabled !== v) { enabled = v; draw(); } },
            setLabel: (s) => { if (t.text !== s) t.setText(s); }
        };
    },

    // 화면 가운데 팝업 판. 뒤를 막는 검은 막이 터치를 받아서 아래는 눌리지 않는다.
    openModal (w, h)
    {
        const c = this.add.container(0, 0);
        const back = this.add.rectangle(-2000, -2000, this.L.W + 4000, sceneH(this) + 4000, 0x000000, 0.8).setOrigin(0).setInteractive();
        const g = this.add.graphics();
        const x = Math.round((this.L.W - w) / 2);
        const y = Math.max(0, Math.round((sceneH(this) - h) / 2));

        this.panel(g, x, y, w, h);
        c.add([ back, g ]);
        this.modalLayer.add(c);
        this.modal = c;

        return { c, x, y, w, h };
    },

    // 다 그린 팝업을 실제 내용 높이(h)에 맞춘다: 판을 다시 그리고 화면 가운데로 옮긴다 (안의 것도 같이)
    // 글씨 크기가 화면마다 달라서, 글을 차례로 쌓은 뒤 높이를 정할 때 쓴다. m = openModal이 돌려준 것
    fitModal (m, h)
    {
        const g = m.c.list[1];
        const ny = Math.max(0, Math.round((sceneH(this) - h) / 2));
        const dy = ny - m.y;

        g.clear();
        this.panel(g, m.x, ny, m.w, h);
        for (const o of m.c.list.slice(2)) o.y += dy;
        m.y = ny;
        m.h = h;

        return m;
    },

    closeModal ()
    {
        if (this.modal) this.modal.destroy();
        this.modal = null;
        if (this.onModalClosed) this.onModalClosed();
    },

    // 효과 겹(fx)에 번쩍임·큰 글자를 준비한다 (create에서 한 번)
    buildFx ()
    {
        this.flashRect = this.add.rectangle(-2000, -2000, this.L.W + 4000, sceneH(this) + 4000, 0xffffff).setOrigin(0).setAlpha(0);
        this.jkText = this.add.text(this.L.W / 2, sceneH(this) * 0.4, '', {
            fontFamily: FONT_BIG, fontSize: '100px', color: '#ffe066',
            stroke: '#000', strokeThickness: 6,
            shadow: { offsetX: 5, offsetY: 5, color: '#c2185b', fill: true, stroke: true }
        }).setOrigin(0.5).setAlpha(0);
        this.fx.add([ this.jkText, this.flashRect ]);
    },

    flash (color, alpha)
    {
        this.tweens.killTweensOf(this.flashRect);
        this.flashRect.setFillStyle(color).setAlpha(alpha);
        this.tweens.add({ targets: this.flashRect, alpha: 0, duration: 300, ease: 'Stepped', easeParams: [ 4 ] });
    },

    // 잭팟: 번쩍 + 흔들림 + 큰 글자 + 동전. at = { x, y } 동전이 튀는 곳
    jackpot (label, at)
    {
        sfx.jackpot();
        this.cameras.main.shake(400, 0.006);
        this.flash(0xffe066, 0.5);

        const t = this.jkText;

        t.x = this.L.W / 2;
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
                t.y = sceneH(this) * 0.4 - along(p, [ [ 0, 0 ], [ 0.7, 0 ], [ 1, 0.2 ] ]) * t.height;
            }
        });

        this.coins(36, at ? at.x : this.L.W / 2, at ? at.y : sceneH(this) / 2);
    },

    // 동전 튀기기 (둥지 골드 아이콘)
    coins (n, x0, y0)
    {
        for (let i = 0; i < n; i++)
        {
            const c = this.add.image(x0, y0, 'cur-nestGold'); // 둥지 화면 = 둥지 골드
            this.fx.add(c);

            const vx = (Math.random() - 0.5) * 380;
            const vy = -160 - Math.random() * 260;

            this.tweens.addCounter({
                from: 0,
                to: 1,
                duration: 1100 + Math.random() * 500,
                onUpdate: (tw) =>
                {
                    const p = tw.getValue();

                    c.x = x0 + along(p, [ [ 0, 0 ], [ 0.35, vx * 0.6 ], [ 1, vx ] ]);
                    c.y = y0 + along(p, [ [ 0, 0 ], [ 0.35, vy * 0.6 ], [ 1, vy * 0.2 + 340 ] ]);
                    c.alpha = along(p, [ [ 0, 1 ], [ 0.35, 1 ], [ 1, 0 ] ]);
                },
                onComplete: () => c.destroy()
            });
        }
    }
};
