// 만든 사람 표시와 [블로그] [인스타그램] 버튼, [만든 사람] 창(배너 그림 포함).
// 타이틀 화면과 둥지 화면 아래쪽에만 그린다. 전투 화면(Game 씬)에서는 쓰지 않는다.
// 홍보·광고 배너 팝업은 따로: ../bannerPopup.js
// 문구·링크·배너 경로는 src/data/promo.json에 있다.
// 버튼은 UI_KIT의 button(손가락을 뗄 때 실행)을 쓴다. 폰 브라우저는 "손가락을 뗄 때"에만 새 탭 열기를 허락하기 때문.
import { Textures } from 'phaser';
import PROMO from '../../data/promo.json';
import { initSound } from '../audio/sfx';
import { C, isSmall, sceneH, tapSize } from './uiKit';

export { PROMO };

export const BANNER_KEY = 'piday-banner';

// Boot 씬 preload에서 한 번. 파일이 없어도 게임은 그대로 시작하고 배너만 빠진다
export function loadPromo (scene)
{
    scene.load.image(BANNER_KEY, PROMO.banner);
}

export const hasBanner = (scene) => scene.textures.exists(BANNER_KEY);

// 링크를 새 탭으로 (게임 화면은 그대로 둔다)
export function openLink (url)
{
    window.open(url, '_blank', 'noopener,noreferrer');
}

// 배너 그림을 (x, y) 왼쪽 위 기준으로, 가로 maxW·세로 maxH 안에 비율 그대로 맞춰 넣는다. 그림이 없으면 null
export function bannerImage (scene, layer, x, y, maxW, maxH)
{
    if (!hasBanner(scene) || maxW < 8 || maxH < 8) return null;

    const img = scene.add.image(x, y, BANNER_KEY).setOrigin(0, 0);
    const sc = Math.min(maxW / img.width, maxH / img.height);

    img.setScale(sc);

    // 배너를 누르면 인스타그램을 새 탭으로 (promo.json bannerLink). 마우스를 올리면 손가락 커서.
    // 배너 위에서 눌렀다가 배너 위에서 뗄 때 연다(폰 브라우저는 손가락을 뗄 때만 새 탭을 허락)
    const link = PROMO.links.find((l) => l.id === PROMO.bannerLink);
    let down = false;

    img.setInteractive({ useHandCursor: true });
    img.on('pointerdown', () => { down = true; });
    img.on('pointerout', () => { down = false; });
    img.on('pointerup', () =>
    {
        const ok = down && link && (!scene.modal || layer === scene.modal); // 다른 창 뒤의 배너는 무시

        down = false;
        if (!ok) return;
        initSound(scene);
        openLink(link.url);
    });
    // 도트 화면이라 기본은 픽셀을 살리는 방식인데, 사진 배너는 줄일 때 부드럽게
    img.texture.setFilter(Textures.FilterMode.LINEAR);
    layer.add(img);

    return img;
}

// 링크 버튼들 [블로그] [인스타그램] (+ opts.credits면 [만든 사람], opts.banners면 [배너])을 (x, y)부터 가로로 한 줄. 반환 = 쓴 폭
export function linkButtons (scene, layer, x, y, w, h, opts = {})
{
    const items = PROMO.links.map((l) => ({ label: l.label, run: () => openLink(l.url) }));

    if (opts.credits) items.push({ label: PROMO.creditsButton, run: opts.credits, bg: 0x2f4a3a, icon: 'pb-credits' });
    if (opts.banners) items.push({ label: PROMO.bannerButton, run: opts.banners, bg: 0x2f4a3a, icon: 'pb-banner' });

    const gap = 8;
    const bw = Math.floor((w - gap * (items.length - 1)) / items.length);

    items.forEach((it, i) =>
    {
        const b = scene.button(x + i * (bw + gap), y, bw, h, it.label, () =>
        {
            initSound(scene);
            if (scene.modal && !opts.inModal) return; // 다른 창이 떠 있으면 무시
            it.run();
        }, { parent: layer, size: opts.size || 15, up: true, bg: it.bg ?? 0x3b2c20 });

        if (it.icon) iconLeft(scene, b, bw, h, it.icon);
    });

    return w;
}

// 버튼 글자 왼쪽에 작은 아이콘(2배, art/uiArt.js pb-…)을 붙이고 둘을 함께 가운데로. 자리가 모자라면 아이콘은 빼고 글자만
function iconLeft (scene, b, w, h, key)
{
    const im = scene.add.image(0, h / 2, key).setScale(2);
    const gap = 4;
    const span = im.displayWidth + gap + b.t.width;

    if (span > w - 6) { im.destroy(); return; }
    im.x = (w - span) / 2 + im.displayWidth / 2;
    b.t.x = im.x + im.displayWidth / 2 + gap + b.t.width / 2;
    b.c.addAt(im, 1);
}

// 오른쪽 아래 홍보 칸: 아래에 [블로그] [인스타그램] [만든 사람] 한 줄, 그 위 오른쪽에 작은 [배너] 버튼(opts.banners).
// 영역 { x, y, w, h } 안에 그린다. 위에 자리가 모자라면 [배너]도 아래 줄에 함께 넣는다.
// (예전에 여기 있던 배너 그림은 배너 팝업으로 옮겼다: bannerPopup.js)
// opts.column = 네 버튼([배너] [블로그] [인스타그램] [만든 사람])을 세로로 쌓기 (작은 화면, 버튼 높이 btnH)
export function promoBlock (scene, layer, area, opts = {})
{
    const BH = opts.btnH || 44;

    if (opts.column)
    {
        const items = [];

        if (opts.banners) items.push({ label: PROMO.bannerButton, run: opts.banners, bg: 0x2f4a3a, icon: 'pb-banner' });
        for (const l of PROMO.links) items.push({ label: l.label, run: () => openLink(l.url) });
        if (opts.credits) items.push({ label: PROMO.creditsButton, run: opts.credits, bg: 0x2f4a3a, icon: 'pb-credits' });

        const gap = 8;
        const bh = Math.min(BH * 1.5, Math.floor((area.h - gap * (items.length - 1)) / items.length));

        items.forEach((it, i) =>
        {
            const b = scene.button(area.x, area.y + i * (bh + gap), area.w, Math.max(BH, bh), it.label, () =>
            {
                initSound(scene);
                if (scene.modal) return; // 다른 창이 떠 있으면 무시
                it.run();
            }, { parent: layer, size: opts.size || 15, up: true, bg: it.bg ?? 0x3b2c20 });

            if (it.icon) iconLeft(scene, b, area.w, Math.max(BH, bh), it.icon);
        });

        return;
    }

    const by = area.y + area.h - BH;
    const SB_W = 110; // [배너] 버튼 크기
    const SB_H = 40;
    const roomAbove = opts.banners && area.h - BH - 8 >= SB_H;
    const inRow = opts.banners && !roomAbove ? opts.banners : null;

    linkButtons(scene, layer, area.x, by, area.w, BH, { ...opts, banners: inRow });

    if (roomAbove)
    {
        const b = scene.button(area.x + area.w - SB_W, by - 8 - SB_H, SB_W, SB_H, PROMO.bannerButton, () =>
        {
            initSound(scene);
            if (scene.modal) return; // 다른 창이 떠 있으면 무시
            opts.banners();
        }, { parent: layer, size: 15, up: true, bg: 0x2f4a3a });

        iconLeft(scene, b, SB_W, SB_H, 'pb-banner');
    }
}

// [만든 사람] 창: 개발자 이름 + 배너 + [블로그] [인스타그램] + [닫기]. 둥지(UI_KIT 씬)에서 띄운다
export function openCredits (scene)
{
    if (scene.modal) return;

    // 작은 화면(폰)은 글씨·버튼이 커지므로 창을 넓고 높게 (배너 그림은 남는 자리에 비율 그대로)
    const small = isSmall(scene);
    const MW = small ? 900 : 640;
    const MH = small ? Math.min(sceneH(scene) - 16, 680) : 560;
    const m = scene.openModal(MW, MH);
    const c = m.c;
    const bh = tapSize(scene, 64); // 닫기 버튼
    const lh = tapSize(scene, 56); // 링크 버튼

    const tt = scene.text(c, m.x + 32, m.y + 26, PROMO.creditsTitle, 26, C.amb, { big: true });
    const cl = scene.text(c, m.x + MW / 2, Math.max(m.y + 92, tt.y + tt.height + 16), PROMO.creditLine, 24, C.ink, { shadow: 2 }).setOrigin(0.5, 0);

    // 배너: 이름 아래 ~ 안내 글 위 사이에 비율 그대로, 가운데
    const top = Math.max(m.y + 140, cl.y + cl.height + 16);
    const btnY = m.y + MH - 32 - bh - 16 - lh;
    const note = scene.text(c, m.x + MW / 2, btnY - 10, PROMO.creditsNote, 14, C.mut, { shadow: 0, align: 'center', wrap: MW - 80 }).setOrigin(0.5, 1);
    const img = bannerImage(scene, c, m.x + 40, top, MW - 80, note.y - note.height - 8 - top);

    if (img) img.x = m.x + (MW - img.displayWidth) / 2;

    linkButtons(scene, c, m.x + 40, btnY, MW - 80, lh, { inModal: true, size: 18 });
    scene.button(m.x + (MW - 200) / 2, m.y + MH - 32 - bh, 200, bh, '닫기', () => scene.closeModal(), { parent: c, size: 18 });
}
