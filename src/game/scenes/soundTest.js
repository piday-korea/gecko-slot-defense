// 확인용 ?test=sound (개발 화면에서만, 타이틀 화면이 연다): 모든 효과음·배경음악을 하나씩 들어 보는 창.
// 배경음악 버튼을 누르면 그 곡으로 바뀌고(부드럽게 넘어감), 효과음 버튼을 누르면 그 소리가 한 번 난다.
// 목록은 sound.json에서 그대로 가져온다(새 소리를 넣으면 여기에도 저절로 나옴).
import { C, tapSize, isSmall, sceneH, scrollView } from './uiKit';
import { SOUND } from '../audio/audioCore';
import { play } from '../audio/sfx';
import { playBgm, stopBgm, currentBgm, bgmFor } from '../audio/bgm';
import { openSettings } from './settingsScreen';

export function openSoundTest (scene)
{
    if (scene.modal) return;
    const W = scene.L.W;
    const MW = Math.min(W - 40, isSmall(scene) ? 1200 : 1100);
    const MH = sceneH(scene) - 40;
    const m = scene.openModal(MW, MH);
    const bh = tapSize(scene, 44);
    const x0 = m.x + 28;
    const IW = MW - 56;
    let y = m.y + 22;

    scene.text(m.c, x0, y, '소리 확인 (?test=sound)', 24, C.amb, { big: true });
    const now = scene.text(m.c, x0, y + 36, '', 15, C.cream, { shadow: 0 });
    const drawNow = () => now.setText(`지금 배경음악: ${currentBgm() ? SOUND.trackNames[currentBgm()] || currentBgm() : '없음'}`);

    drawNow();
    y += 70;

    const top = y;
    const sv = scrollView(scene, m.c, m.x + 10, top, MW - 20, MH - (top - m.y) - bh - 40);
    const L = sv.c;

    // 버튼 줄 쌓기: 글자 폭에 맞춘 버튼을 줄이 넘치면 다음 줄로
    const flow = (items) =>
    {
        let x = x0;

        for (const [ label, fn, style ] of items)
        {
            const w = Math.max(90, scene.textW(label, 15) + 24);

            if (x + w > x0 + IW) { x = x0; y += bh + 8; }
            scene.button(x, y, w, bh, label, fn, { parent: L, size: 15, up: true, quiet: true, ...style });
            x += w + 8;
        }

        y += bh + 18;
    };

    y += scene.text(L, x0, y, '배경음악 (30~60초 반복)', 19, C.ink, { shadow: 0 }).height + 8;
    flow([
        ...Object.keys(SOUND.tracks).map((id) => [ SOUND.trackNames[id] || id, () => { playBgm(id); drawNow(); }, { bg: 0x2f4a3a } ]),
        [ '멈춤', () => { stopBgm(); drawNow(); }, { bg: 0x5a2a2a } ]
    ]);

    y += scene.text(L, x0, y, '효과음', 19, C.ink, { shadow: 0 }).height + 8;
    flow(Object.keys(SOUND.sfx).map((id) => [ (SOUND.sfxNames && SOUND.sfxNames[id]) || id, () => play(id, id === 'stop' ? 2 : 0) ]));

    sv.done(y);

    // 아래: [설정] (볼륨 바로 확인) [닫기]
    const by = m.y + MH - 20 - bh;

    scene.button(m.x + MW - 28 - 160 - 10 - 160, by, 160, bh, '설정', () =>
    {
        scene.closeModal();
        openSettings(scene, { onClose: () => openSoundTest(scene) });
    }, { parent: m.c, size: 17, up: true });
    scene.button(m.x + MW - 28 - 160, by, 160, bh, '닫기', () =>
    {
        scene.closeModal();
        playBgm(bgmFor('title'));
    }, { parent: m.c, size: 17, up: true });
}
