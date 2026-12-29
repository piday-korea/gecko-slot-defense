// [설정] 창 (기획서 10.23·10.24): 타이틀 화면 왼쪽 위 [설정]과 판 안 일시정지 화면의 [설정]이 같은 창을 연다.
// - 배경음악 볼륨·효과음 볼륨 슬라이더(0~100) + 각각 [켜짐/꺼짐]. 바로 반영되고 저장된다(SV.settings, 저장 코드에도 담김)
// - 광고 영상 소리 기본 켜기 + 광고 누적 시청 수와 다음 옷까지 남은 횟수
// 씬에 openModal·fitModal·closeModal·text·button 도구가 있어야 한다(타이틀·게임 씬).
import { C, tapSize, isSmall, sceneH, scrollView } from './uiKit';
import { soundPrefs, setPref, saveSoundPrefs } from '../audio/audioCore';
import { sfx } from '../audio/sfx';
import { settings, setAdSound, adTotal, nextAdOutfit } from '../../ads/adLimits';

// 슬라이더: x, y 왼쪽 위, w 폭, h 누르는 높이. get() 지금 값(0~100), onMove(값) 끄는 동안, onEnd() 손을 뗐을 때
function slider (scene, parent, x, y, w, h, get, onMove, onEnd)
{
    const g = scene.add.graphics();
    const zone = scene.add.zone(x, y, w, h).setOrigin(0).setInteractive();
    const KW = 16; // 손잡이 폭
    let drag = false;

    parent.add([ g, zone ]);

    const draw = () =>
    {
        const v = get();
        const ty = y + Math.round(h / 2) - 5;
        const kx = x + Math.round((w - KW) * v / 100);

        g.clear();
        g.fillStyle(C.edge).fillRect(x, ty - 2, w, 14);
        g.fillStyle(0x241b14).fillRect(x + 2, ty, w - 4, 10);
        g.fillStyle(0xffc04a).fillRect(x + 2, ty, Math.max(0, kx - x + KW / 2 - 2), 10);
        g.fillStyle(C.edge).fillRect(kx - 2, y + 4, KW + 4, h - 8);
        g.fillStyle(0xffe6a8).fillRect(kx, y + 6, KW, h - 12);
        g.fillStyle(0xffffff, 0.4).fillRect(kx, y + 6, KW, 3);
    };

    // 손가락 위치 → 값 (창이 옮겨져 있어도 맞게, 칸 안 좌표로 바꿔서)
    const valueAt = (p) =>
    {
        const lp = zone.getLocalPoint(p.x, p.y);

        return Math.round(Math.max(0, Math.min(100, (lp.x - KW / 2) / (w - KW) * 100)));
    };

    const move = (p) => { if (drag && p.isDown) { onMove(valueAt(p)); draw(); } };
    const up = () => { if (!drag) return; drag = false; onEnd(); };

    // 슬라이더를 누를 때는 창 스크롤(끌어서 보기)로 넘어가지 않게 여기서 멈춘다
    zone.on('pointerdown', (p, lx, ly, ev) => { drag = true; onMove(valueAt(p)); draw(); if (ev) ev.stopPropagation(); });
    scene.input.on('pointermove', move);
    scene.input.on('pointerup', up);
    scene.input.on('pointerupoutside', up);
    zone.once('destroy', () =>
    {
        scene.input.off('pointermove', move);
        scene.input.off('pointerup', up);
        scene.input.off('pointerupoutside', up);
    });
    draw();

    return { draw, g, zone };
}

// opts.onClose: 창을 닫은 뒤 부를 것. opts.onExport·onImport: 저장 코드 버튼 (타이틀에서만, 판 도중에는 없음)
export function openSettings (scene, opts = {})
{
    if (scene.modal) return;
    const small = isSmall(scene);
    const MW = small ? Math.min(scene.L.W - 40, 900) : 640;
    const IW = MW - 64; // 안쪽 폭
    const bh = tapSize(scene, 56);
    const tw = Math.max(130, scene.textW('꺼짐', 18) + 60); // [켜짐/꺼짐] 버튼 폭
    const P = soundPrefs();

    // 창 안의 내용 (L 겹에, top부터 쌓고 맨 아래 y를 돌려줌). 높이를 재려고 한 번, 실제로 한 번 그린다
    const content = (L, mx, top) =>
    {
        const x0 = mx + 32;
        let y = top;

        y += scene.text(L, x0, y, '설정', 28, C.amb, { big: true }).height + 18;

        // 배경음악 / 효과음: 이름 + 숫자 + [켜짐/꺼짐], 아래 줄에 슬라이더
        const row = (name, volKey, onKey, preview) =>
        {
            const lt = scene.text(L, x0, y, name, 20, C.ink, { shadow: 0 });
            const vt = scene.text(L, x0 + lt.width + 14, y + 2, '', 18, C.cream, { shadow: 0 });
            let sl = null;
            const draw = () =>
            {
                vt.setText(P[onKey] ? String(P[volKey]) : `${P[volKey]} (꺼짐)`);
                tb.setLabel(P[onKey] ? '켜짐' : '꺼짐');
                if (sl) { sl.g.alpha = P[onKey] ? 1 : 0.45; sl.draw(); }
            };
            const tb = scene.button(mx + MW - 32 - tw, y + Math.min(0, (lt.height - bh) / 2), tw, bh, '', () =>
            {
                setPref(onKey, !P[onKey]);
                draw();
                if (P[onKey] && preview) preview();
            }, { parent: L, size: 18, up: true });

            y += Math.max(lt.height, bh) + 8;
            const sh = tapSize(scene, 44);

            // 슬라이더를 움직이면 그 소리를 켠다 (꺼 둔 채 볼륨만 바꾸면 헷갈려서)
            sl = slider(scene, L, x0, y, IW, sh, () => P[volKey], (v) =>
            {
                setPref(volKey, v, false);
                if (!P[onKey]) setPref(onKey, true, false);
                draw();
            }, () =>
            {
                saveSoundPrefs();
                if (preview) preview();
            });
            draw();
            y += sh + 16;
        };

        row('배경음악', 'bgmVol', 'bgmOn', null);
        row('효과음', 'sfxVol', 'sfxOn', () => sfx.preview());

        // 광고 영상 소리 기본 켜기 [켬/끔] (기획서 10.23)
        y += 6;
        const lt = scene.text(L, x0, y, '광고 영상 소리 기본 켜기', 19, C.ink, { shadow: 0, wrap: IW - tw - 20 });
        const ab = scene.button(mx + MW - 32 - tw, y + Math.min(0, (lt.height - bh) / 2), tw, bh, '', () =>
        {
            setAdSound(!settings().adSound);
            drawAd();
        }, { parent: L, size: 18, up: true });
        const drawAd = () => ab.setLabel(settings().adSound ? '켜짐' : '꺼짐');

        drawAd();
        y += Math.max(lt.height, bh) + 10;
        y += scene.text(L, x0, y, '켜 두면 광고 영상이 소리와 함께 시작해요(브라우저가 막으면 소리 없이 시작). 영상 화면 오른쪽 위에서 언제든 켜고 끌 수 있어요.', 14, C.mut, { shadow: 0, wrap: IW }).height + 16;

        // 광고 누적 시청 수 + 다음 광고 옷
        const nx = nextAdOutfit();

        y += scene.text(L, x0, y, `광고를 끝까지 본 횟수 ${adTotal()}회${nx ? ` · 다음 옷 "${nx.item.name}"까지 ${nx.left}회` : ' · 광고 옷을 모두 받았어요'}`, 15, C.cream, { shadow: 0, wrap: IW }).height + 8;

        // 비상용 저장 코드 (기획서 10.18): 평소에는 구글 계정 연동(10.25)을 쓴다
        if (opts.onExport)
        {
            const bw = Math.floor((IW - 12) / 2);
            const go = (fn) => () => { scene.closeModal(); fn(); };

            y += 10;
            y += scene.text(L, x0, y, '저장 코드 (구글 로그인을 못 쓸 때)', 19, C.ink, { shadow: 0, wrap: IW }).height + 10;
            scene.button(x0, y, bw, bh, '저장 내보내기', go(opts.onExport), { parent: L, size: 18, up: true });
            scene.button(x0 + bw + 12, y, bw, bh, '저장 불러오기', go(opts.onImport), { parent: L, size: 18, up: true });
            y += bh + 8;
        }

        return y;
    };

    // 1) 높이 재기
    const tmp = scene.add.container(-5000, 0);
    const need = content(tmp, 0, 0);

    tmp.destroy();

    // 2) 창 크기: 화면에 다 들어가면 그대로, 넘치면 가운데 칸을 끌어서 보게 (아래 [닫기]는 늘 보임)
    const PADT = 26;
    const PADB = 20 + bh + 26;
    const viewH = Math.min(need, sceneH(scene) - 20 - PADT - PADB);
    const m = scene.openModal(MW, PADT + viewH + PADB);
    const top = m.y + PADT;
    const sv = scrollView(scene, m.c, m.x + 12, top, MW - 24, viewH);

    sv.done(content(sv.c, m.x, top));

    scene.button(m.x + MW - 32 - 160, m.y + m.h - 26 - bh, 160, bh, '닫기', () =>
    {
        scene.closeModal();
        if (opts.onClose) opts.onClose();
    }, { parent: m.c, size: 18, up: true });
}
