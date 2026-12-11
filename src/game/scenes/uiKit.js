// 둥지 화면 같은 "판 밖" 씬이 쓰는 그리기 도구 모음.
// Game 씬의 같은 이름 도구(text·panel·button·openModal·closeModal·flash·jackpot·coins)와 모양·사용법이 같아서,
// 도감·모프 슬롯·설명서 창(morphScreens.js, manualScreen.js)을 그대로 띄울 수 있다.
// 쓰는 법: Object.assign(씬클래스.prototype, UI_KIT). 씬에는 this.L.W(화면 가로), this.ui, this.modalLayer, this.fx 레이어가 있어야 한다.
import { FONT, FONT_BIG } from '../fonts';
import { sfx } from '../audio/sfx';

export const H = 720;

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

export const UI_KIT = {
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
    // style: size 글자 크기, color 글자 색, bg 바탕색, grad 바탕 그라데이션, parent 넣을 곳, up 뗄 때 실행
    button (x, y, w, h, label, onPress, style = {})
    {
        const c = this.add.container(x, y);
        const g = this.add.graphics();
        const t = this.add.text(w / 2, h / 2, label, {
            fontFamily: FONT, fontSize: `${style.size || 15}px`, color: style.color || C.ink, align: 'center'
        }).setOrigin(0.5);
        let enabled = true;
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
            t.y = h / 2 + (down ? 1 : 0);
            c.alpha = enabled ? 1 : 0.45;
        };

        const hit = this.add.zone(0, 0, w, h).setOrigin(0).setInteractive();

        c.add([ g, t, hit ]);
        hit.on('pointerdown', () =>
        {
            if (!enabled) return;
            down = true;
            draw();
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
            setEnabled: (v) => { if (enabled !== v) { enabled = v; draw(); } },
            setLabel: (s) => { if (t.text !== s) t.setText(s); }
        };
    },

    // 화면 가운데 팝업 판. 뒤를 막는 검은 막이 터치를 받아서 아래는 눌리지 않는다.
    openModal (w, h)
    {
        const c = this.add.container(0, 0);
        const back = this.add.rectangle(-2000, 0, this.L.W + 4000, H, 0x000000, 0.8).setOrigin(0).setInteractive();
        const g = this.add.graphics();
        const x = Math.round((this.L.W - w) / 2);
        const y = Math.round((H - h) / 2);

        this.panel(g, x, y, w, h);
        c.add([ back, g ]);
        this.modalLayer.add(c);
        this.modal = c;

        return { c, x, y };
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
        this.flashRect = this.add.rectangle(-2000, 0, this.L.W + 4000, H, 0xffffff).setOrigin(0).setAlpha(0);
        this.jkText = this.add.text(this.L.W / 2, H * 0.4, '', {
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
                t.y = H * 0.4 - along(p, [ [ 0, 0 ], [ 0.7, 0 ], [ 1, 0.2 ] ]) * t.height;
            }
        });

        this.coins(36, at ? at.x : this.L.W / 2, at ? at.y : H / 2);
    },

    // 동전 튀기기
    coins (n, x0, y0)
    {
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
