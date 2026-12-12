import { Scene } from 'phaser';
import { initSound, sfx } from '../audio/sfx';
import { SV, saveSV, need, stageName, stageIndex } from '../save';
import { heroKey } from '../art/morphArt';
import { morphName, gradeOf, slotOpen, UNLOCK_LV } from '../morph/morphLogic';
import { openMorphSlot, openDex } from './morphScreens';
import { openManual } from './manualScreen';
import { UI_KIT, C, H, along } from './uiKit';
import BATTLE from '../../data/battle.json';
import STAGES from '../../data/stages.json';
import NEST from '../../data/nest.json';

// 둥지(로비) 씬: 판과 판 사이에 머무는 곳 (기획서 10.1).
// 가운데에 지금 키우는 크레(모프·등급·레벨·성장 단계·경험치), 아래에 버튼 줄.
// 위 바 오른쪽에 둥지 지갑(둥지 골드·둥지 슈퍼푸드).
// [출격]은 스테이지 고르기 → (열렸으면) 출발 준비 → 게임, [도감]·[모프 슬롯]·[설명서]는 기존 창을 그대로 띄운다.
// [슬롯 강화]·[먹이주기]·[일일]은 아직 자리만 있고 누르면 "준비 중" 알림.
// 높이는 늘 720, 가로는 1280~1680. 가로가 바뀌면 바탕 화면을 다시 그린다.

const PAD = 6;
const TOP_H = 52;
const ROW_H = 96; // 아래 버튼 높이 (손가락으로 누르기 쉽게, 기획서 최소 64)
const ROW_PANEL_H = ROW_H + 36;
const GAP = 12;

const num = (hex) => parseInt(hex.slice(1), 16);

export class Nest extends Scene
{
    constructor ()
    {
        super('Nest');
    }

    create ()
    {
        this.modal = null;
        this.S = { paused: false }; // 도감·설명서 창이 읽는 "멈춤" 값 (둥지에는 전투가 없어 늘 false)
        this.L = { W: this.scale.width };

        this.cameras.main.setBackgroundColor(C.page);

        // 겹: 바탕 화면(ui) / 효과(fx) / 팝업(modalLayer) / 알림(맨 위)
        this.ui = this.add.layer();
        this.fx = this.add.layer();
        this.modalLayer = this.add.layer();
        this.toastLayer = this.add.layer();

        this.buildFx();
        this.buildToast();
        this.draw();

        // 창을 닫으면(도감에서 모프를 바꿨을 수도 있으니) 둥지를 다시 그린다
        this.onModalClosed = () => this.draw();

        const onResize = (size) =>
        {
            this.L.W = size.width;
            this.jkText.x = size.width / 2;
            this.draw();
        };

        this.scale.on('resize', onResize);
        this.events.once('shutdown', () => this.scale.off('resize', onResize));
        this.input.on('pointerdown', () => initSound(this));
    }

    // ---------- 바탕 화면 ----------
    draw ()
    {
        if (this.heroImg) this.tweens.killTweensOf(this.heroImg);
        this.ui.removeAll(true);

        const W = this.L.W;
        const g = this.add.graphics();

        this.ui.add(g);

        // 위 바
        this.panel(g, PAD, PAD, W - PAD * 2, TOP_H);
        this.text(this.ui, PAD + 18, PAD + TOP_H / 2, '둥지', 24, C.amb, { big: true }).setOrigin(0, 0.5);
        this.text(this.ui, PAD + 90, PAD + TOP_H / 2, '크레가 쉬는 곳 · 준비가 되면 출격!', 15, C.mut, { shadow: 0 }).setOrigin(0, 0.5);
        this.drawWallet(W - PAD - 20, PAD + TOP_H / 2);

        // 가운데 크레 판
        const rowY = H - PAD - ROW_PANEL_H;
        const heroY = PAD + TOP_H + PAD;
        const heroH = rowY - PAD - heroY;

        this.panel(g, PAD, heroY, W - PAD * 2, heroH, [ 0x2f3a22, 0x2b2119 ]);
        this.drawHero(g, heroY, heroH);

        // 아래 버튼 줄
        this.panel(g, PAD, rowY, W - PAD * 2, ROW_PANEL_H);
        this.drawButtons(rowY + (ROW_PANEL_H - ROW_H) / 2);
    }

    // 둥지 지갑: 오른쪽 끝(rx)부터 왼쪽으로 "둥지 슈퍼푸드 N", "둥지 골드 N"
    drawWallet (rx, cy)
    {
        let x = rx;

        for (const [ label, val, col ] of [ [ '둥지 슈퍼푸드', SV.nestSf, '#ff8fc0' ], [ '둥지 골드', SV.nestGold, C.amb ] ])
        {
            const v = this.text(this.ui, x, cy, val.toLocaleString(), 22, col, { big: true }).setOrigin(1, 0.5);
            const l = this.text(this.ui, v.x - v.width - 8, cy, label, 15, C.ink, { shadow: 0 }).setOrigin(1, 0.5);

            x = l.x - l.width - 28;
        }
    }

    drawHero (g, top, h)
    {
        const W = this.L.W;
        const mid = top + h / 2;

        // 왼쪽: 크레 그림. 크기는 성체 그림이 상자에 꽉 차는 배율로 고정해서, 어릴수록 작게 보인다.
        const boxW = Math.min(520, W * 0.4);
        const boxH = h - 80;
        const hx = PAD + 30 + boxW / 2;
        const adult = this.textures.get(heroKey(SV.morph, BATTLE.stages.length - 1, 0, 0)).getSourceImage();
        const sc = Math.max(1, Math.floor(Math.min(boxW / adult.width, boxH / adult.height)));
        const floorY = mid + boxH / 2 - 10;

        g.fillStyle(0x000000, 0.25).fillEllipse(hx, floorY, boxW * 0.75, 26);

        this.heroImg = this.add.image(hx, floorY, heroKey(SV.morph, stageIndex(SV.lv), 0, 0)).setOrigin(0.5, 1).setScale(sc);
        this.ui.add(this.heroImg);
        // 통통 튀기
        this.tweens.add({ targets: this.heroImg, y: floorY - 8, scaleY: sc * 1.04, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

        // 오른쪽: 이름·등급·레벨·단계·경험치
        const x = PAD + 60 + boxW;
        const barW = Math.min(620, W - PAD - 40 - x);
        const G = gradeOf(SV.morph);
        let y = top + 40;

        this.text(this.ui, x, y, '지금 키우는 크레', 16, C.mut, { shadow: 0 });
        y += 32;
        const nameT = this.text(this.ui, x, y, morphName(SV.morph), 52, C.ink, { big: true });

        // 등급 딱지
        const tag = this.text(this.ui, 0, 0, G.name, 20, '#1a120c', { shadow: 0 });
        const tw = tag.width + 24;
        const tx = x + nameT.width + 20;
        const ty = y + nameT.height / 2 - 18;

        g.fillStyle(C.edge).fillRect(tx, ty, tw, 36);
        g.fillStyle(num(G.color)).fillRect(tx + 3, ty + 3, tw - 6, 30);
        tag.setPosition(tx + 12, ty + 18).setOrigin(0, 0.5);
        y += nameT.height + 14;

        this.text(this.ui, x, y, `Lv.${SV.lv}  ·  ${stageName(SV.lv)}`, 34, C.amb, { big: true });
        y += 56;

        // 경험치 막대
        const max = SV.lv >= BATTLE.levels.max;
        const p = max ? 1 : Math.min(1, SV.exp / need(SV.lv));

        g.fillStyle(C.edge).fillRect(x, y, barW, 34);
        g.fillStyle(0x3b2c20).fillRect(x + 3, y + 3, barW - 6, 28);
        g.fillStyle(0x9be36b).fillRect(x + 3, y + 3, Math.round((barW - 6) * p), 28);
        g.fillStyle(0xffffff, 0.2).fillRect(x + 3, y + 3, Math.round((barW - 6) * p), 4);
        this.text(this.ui, x + barW / 2, y + 17, max ? '최고 레벨!' : `경험치 ${Math.floor(SV.exp)} / ${need(SV.lv)}`, 16, C.ink, { shadow: 2 }).setOrigin(0.5);
        y += 50;

        // 다음 성장 단계 안내
        const si = stageIndex(SV.lv);
        const next = BATTLE.stages[si + 1];
        const nextNote = next ? `Lv.${BATTLE.stages[si].upTo + 1}이 되면 ${next.name}(으)로 자라요` : '다 자란 성체예요';

        this.text(this.ui, x, y, nextNote, 16, C.cream, { shadow: 0 });
        y += 30;

        const bonus = SV.bonus ? `누적 보너스 공격력 +${(SV.bonus * 100).toFixed(1)}%  ·  ` : '';

        this.text(this.ui, x, y, `${bonus}최고 기록 ${SV.best}웨이브  ·  ${SV.runs}판째`, 15, C.mut, { shadow: 0, wrap: barW });
    }

    drawButtons (y)
    {
        const W = this.L.W;
        // [출격]은 다른 버튼의 1.6배 폭. 넓은 화면에서는 너무 커지지 않게 한도를 두고 가운데 정렬
        const inner = W - PAD * 2 - 36;
        const unit = Math.min(190, Math.floor((inner - GAP * 6) / 7.6));
        const goW = Math.floor(unit * 1.6);
        const total = goW + unit * 6 + GAP * 6;
        let x = Math.round((W - total) / 2);
        const open = slotOpen();

        const btn = (w, label, onPress, style = {}, sub) =>
        {
            const b = this.button(x, y, w, ROW_H, label, () => { initSound(this); if (!this.modal) onPress(); }, { size: 20, ...style });

            if (sub)
            {
                b.t.y -= 12;
                b.c.add(this.add.text(w / 2, ROW_H / 2 + 18, sub, { fontFamily: b.t.style.fontFamily, fontSize: '13px', color: C.mut }).setOrigin(0.5));
            }

            x += w + GAP;

            return b;
        };
        const soon = () => this.toast('준비 중이에요');
        const dim = { bg: 0x241b14, color: '#8a7a66' };

        btn(goW, '출격', () => this.openStages(), { size: 30, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ] });
        btn(unit, '도감', () => openDex(this, { canSwap: true, back: () => this.closeModal() }), { bg: 0x2f4a3a });
        btn(unit, '모프 슬롯', () =>
        {
            if (slotOpen()) openMorphSlot(this, () => this.closeModal());
            else { sfx.no(); this.toast(`성체(Lv.${UNLOCK_LV})가 되면 열려요`); }
        }, open ? { bg: 0x7a2e5a, color: '#ffffff' } : dim, open ? null : '성체에 열림');
        btn(unit, '설명서', () => openManual(this), { bg: 0x2f4a3a });
        btn(unit, '슬롯 강화', soon, dim, '준비 중');
        btn(unit, '먹이주기', soon, dim, '준비 중');
        btn(unit, '일일', soon, dim, '준비 중');
    }

    // ---------- 출격: 스테이지 고르기 ----------
    openStages ()
    {
        const list = STAGES.stages;
        const CW = 230;
        const CH = 260;
        const CG = 20;
        const MW = CW * list.length + CG * (list.length - 1) + 64;
        const MH = CH + 180;
        const m = this.openModal(MW, MH);
        const c = m.c;

        this.text(c, m.x + 32, m.y + 24, '어디로 출격할까요?', 26, C.amb, { big: true });
        this.button(m.x + MW - 32 - 150, m.y + 18, 150, 56, '닫기', () => this.closeModal(), { parent: c, size: 18 });

        list.forEach((st, i) =>
        {
            const x = m.x + 32 + i * (CW + CG);
            const y = m.y + 96;
            const g = this.add.graphics();
            const col = num(st.color);

            c.add(g);
            g.fillStyle(C.edge).fillRect(x, y, CW, CH);
            g.fillStyle(st.open ? 0xffc04a : 0x5c4632).fillRect(x + 3, y + 3, CW - 6, CH - 6);
            g.fillStyle(col, st.open ? 1 : 0.35).fillRect(x + 7, y + 7, CW - 14, CH - 14);
            if (!st.open) g.fillStyle(0x000000, 0.45).fillRect(x + 7, y + 7, CW - 14, CH - 14);

            this.text(c, x + CW / 2, y + 30, st.name, 34, st.open ? C.ink : '#8a7a66', { big: true }).setOrigin(0.5, 0);
            this.text(c, x + CW / 2, y + 86, st.desc, 14, st.open ? C.cream : '#8a7a66', { shadow: 0, align: 'center', wrap: CW - 24 }).setOrigin(0.5, 0);

            if (st.open)
            {
                this.text(c, x + CW / 2, y + 130, `최고 기록 ${SV.best}웨이브`, 14, C.ink, { shadow: 0 }).setOrigin(0.5, 0);
                this.button(x + 20, y + CH - 84, CW - 40, 64, '출발!', () => this.depart(st), {
                    parent: c, size: 22, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ]
                });
            }
            else
            {
                this.drawLock(g, x + CW / 2, y + 150);
                this.text(c, x + CW / 2, y + 190, st.lock, 14, C.cream, { shadow: 0, align: 'center', wrap: CW - 24 }).setOrigin(0.5, 0);
                if (st.recLv) this.text(c, x + CW / 2, y + 220, `권장 Lv.${st.recLv}`, 13, C.mut, { shadow: 0 }).setOrigin(0.5, 0);

                // 잠긴 카드를 누르면 조건 알림
                const z = this.add.zone(x, y, CW, CH).setOrigin(0).setInteractive();

                z.on('pointerdown', () => { sfx.no(); this.toast(`${st.name}: ${st.lock}`); });
                c.add(z);
            }
        });
    }

    // 스테이지를 골랐을 때: 출발 준비가 열렸으면 준비 창, 아니면 바로 시작
    depart (st)
    {
        if (SV.prepOpen) this.openPrep(st, {});
        else this.scene.start('Game', { stage: st.id });
    }

    // ---------- 출발 준비 (기획서 10.2-1) ----------
    // 이번 판에만 쓰이는 준비물을 둥지 골드로 산다. 항목마다 판당 1번. pick = { 항목id: true } 담은 것
    openPrep (st, pick)
    {
        const items = NEST.prep.items;
        const RH = 76;
        const MW = 760;
        const MH = 250 + items.length * (RH + 10);

        if (this.modal) { this.modal.destroy(); this.modal = null; } // 창만 갈아 끼움 (둥지는 다시 그리지 않음)

        const m = this.openModal(MW, MH);
        const c = m.c;
        const total = items.reduce((a, it) => a + (pick[it.id] ? it.cost : 0), 0);
        const left = SV.nestGold - total;

        this.text(c, m.x + 32, m.y + 24, `출발 준비 · ${st.name}`, 26, C.amb, { big: true });
        this.text(c, m.x + 32, m.y + 66, '이번 판에만 쓰여요. 항목마다 한 번씩 살 수 있어요.', 14, C.mut, { shadow: 0 });
        this.text(c, m.x + MW - 32, m.y + 30, `둥지 골드 ${SV.nestGold.toLocaleString()}`, 18, C.amb, { shadow: 0 }).setOrigin(1, 0);

        items.forEach((it, i) =>
        {
            const y = m.y + 100 + i * (RH + 10);
            const on = !!pick[it.id];
            const g = this.add.graphics();

            c.add(g);
            g.fillStyle(C.edge).fillRect(m.x + 32, y, MW - 64, RH);
            g.fillStyle(on ? 0x4a3a1c : 0x3b2c20).fillRect(m.x + 35, y + 3, MW - 70, RH - 6);
            if (on) g.lineStyle(3, 0xffc04a).strokeRect(m.x + 36, y + 4, MW - 72, RH - 8);

            this.text(c, m.x + 56, y + RH / 2, `${it.name} +${it.add}`, 20, C.ink, { shadow: 0 }).setOrigin(0, 0.5);
            this.text(c, m.x + MW - 260, y + RH / 2, `${it.cost.toLocaleString()} 골드`, 17, C.amb, { shadow: 0 }).setOrigin(1, 0.5);

            const b = this.button(m.x + MW - 32 - 200, y + 8, 188, RH - 16, on ? '담음 (빼기)' : '담기', () =>
            {
                initSound(this);
                this.openPrep(st, { ...pick, [it.id]: !on });
            }, { parent: c, size: 17, color: on ? '#3a1d00' : C.ink, bg: on ? 0xffc04a : 0x2f4a3a });

            // 남은 골드로 못 사면 담을 수 없음 (이미 담은 것은 뺄 수 있음)
            b.setEnabled(on || left >= it.cost);
        });

        const by = m.y + MH - 88;
        const go = this.button(m.x + 32, by, 300, 64, total ? `준비하고 출발 · ${total.toLocaleString()} 골드` : '준비하고 출발', () =>
        {
            const prep = {};

            for (const it of items) if (pick[it.id]) prep[it.id] = it.add;

            SV.nestGold -= total;
            saveSV();
            this.scene.start('Game', { stage: st.id, prep });
        }, { parent: c, size: 17, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ] });

        go.setEnabled(total > 0 && total <= SV.nestGold);
        this.button(m.x + 344, by, 220, 64, '준비 없이 출발', () => this.scene.start('Game', { stage: st.id }), { parent: c, size: 17 });
        this.button(m.x + MW - 32 - 150, by, 150, 64, '뒤로', () => { this.closeModal(); this.openStages(); }, { parent: c, size: 17 });
    }

    // 도트 자물쇠 (가운데 cx, 위 cy)
    drawLock (g, cx, cy)
    {
        g.fillStyle(C.edge).fillRect(cx - 14, cy - 22, 28, 6).fillRect(cx - 14, cy - 22, 6, 22).fillRect(cx + 8, cy - 22, 6, 22);
        g.fillStyle(0xb9b2a6).fillRect(cx - 11, cy - 19, 22, 3).fillRect(cx - 11, cy - 19, 3, 19).fillRect(cx + 8, cy - 19, 3, 19);
        g.fillStyle(C.edge).fillRect(cx - 20, cy - 2, 40, 30);
        g.fillStyle(0xffc04a).fillRect(cx - 17, cy + 1, 34, 24);
        g.fillStyle(0xfff3b0).fillRect(cx - 17, cy + 1, 34, 3);
        g.fillStyle(C.edge).fillRect(cx - 3, cy + 8, 6, 10);
    }

    // ---------- 알림 (화면 가운데에 잠깐 떴다 사라짐) ----------
    buildToast ()
    {
        this.toastText = this.text(this.toastLayer, 0, 0, '', 26, C.amb, { big: true, align: 'center' }).setOrigin(0.5).setAlpha(0);
        this.toastText.setBackgroundColor('#0b0705').setPadding(24, 14, 24, 14);
    }

    toast (str)
    {
        const t = this.toastText;
        const y0 = H * 0.45;

        t.setText(str);
        t.x = this.L.W / 2;
        this.tweens.killTweensOf(t);
        this.tweens.addCounter({
            from: 0,
            to: 1,
            duration: 1500,
            onUpdate: (tw) =>
            {
                const p = tw.getValue();

                t.setAlpha(along(p, [ [ 0, 0 ], [ 0.1, 1 ], [ 0.8, 1 ], [ 1, 0 ] ]));
                t.y = y0 - along(p, [ [ 0, 0 ], [ 0.1, 10 ], [ 1, 24 ] ]);
            }
        });
    }
}

Object.assign(Nest.prototype, UI_KIT);
