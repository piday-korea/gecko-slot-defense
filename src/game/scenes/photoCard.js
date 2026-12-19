// [사진] 창 (기획서 10.22): 둥지 크레를 옷 입은 모습 그대로 예쁜 카드에 담아 PNG(정사각형 1080×1080)로 저장한다.
// 카드: 크레 그림 · 이름 · 모프 이름 · 헷 · 교감 단계 · 날짜 · 아래에 작게 "크레 슬롯 디펜스 · @pi_day_cre".
// 배경 3종(숲 · 사육장 · 단색) 중 고르기. 교감 최고 단계면 금테.
// 카드는 Phaser가 아니라 보통 캔버스(2D)로 그린다: 배경은 그림 1픽셀 = 카드 4픽셀(숲 = forestArt.js와 같은 붓, 사육장 = 둥지 사육장 조각),
// 크레는 정수 배로 키운 픽셀(creArt.js, 옷 포함). 외부·AI 이미지 없음.
// 저장: 폰(터치)은 공유 창(이미지 저장·인스타)을 먼저, 안 되면 파일 내려받기.
import { initSound, sfx } from '../audio/sfx';
import { C, isSmall, sceneH, tapSize } from './uiKit';
import { FONT, FONT_BIG } from '../fonts';
import { creCanvas } from '../art/creArt';
import { makeForestBg } from '../art/forestArt';
import { nestCreView } from '../mating/creLogic';
import { morphName } from '../morph/morphLogic';
import BATTLE from '../../data/battle.json';
import { OUTFITS, bondLv, BOND_MAX, BOND } from '../dress/dressLogic';

const PH = OUTFITS.photo;
const state = { bg: PH.backgrounds[0].id };
let blob = null; // 미리 만들어 둔 PNG (저장 버튼을 누르는 순간 바로 공유하려고)

const dateText = (d = new Date()) => `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;

// 텍스처(조각 그림)의 원본 캔버스
const srcOf = (scene, key) => (scene.textures.exists(key) ? scene.textures.get(key).getSourceImage() : null);

// ---------- 배경 (그림 1픽셀 = 카드 4픽셀, 270×270) ----------
function drawBg (scene, g, N, bg)
{
    const A = 4;
    const L = N / A;

    if (bg === 'forest')
    {
        // 숲: 뒤에 나무 두 그루 + 이끼 땅 (뉴칼레도니아 숲과 같은 붓)
        const tree = (x, row) => ({ x, row, top: 0, ground: 660, reach: 96, perchR: 470, perchL: 360, on: true });

        makeForestBg(scene, 'photo-forest', N, N, [ tree(150, 0), tree(930, 0) ], [ 640, 700 ]);
        g.drawImage(srcOf(scene, 'photo-forest'), 0, 0, L, L, 0, 0, N, N);
        scene.textures.remove('photo-forest');

        return;
    }

    const low = document.createElement('canvas');

    low.width = L;
    low.height = L;
    const lg = low.getContext('2d');

    if (bg === 'terra')
    {
        // 사육장: 코르크 벽 → 나뭇가지 → 흙 바닥 → 은신처 → 유리 틀
        const tile = (key, x, y, w, h) =>
        {
            const s = srcOf(scene, key);

            if (!s) return;
            lg.fillStyle = lg.createPattern(s, 'repeat');
            lg.save();
            lg.translate(x, y);
            lg.fillRect(0, 0, w, h);
            lg.restore();
        };
        const img = (key, x, y) => { const s = srcOf(scene, key); if (s) lg.drawImage(s, x, y); };
        const floorY = 165;

        tile('nest-wall', 0, 0, L, L);
        const br = srcOf(scene, 'nest-branch');

        if (br) lg.drawImage(br, 10, floorY - br.height + 4);
        tile('nest-soil', 0, floorY, L, L - floorY);
        const hide = srcOf(scene, 'nest-hide');

        if (hide) img('nest-hide', L - hide.width - 10, floorY + 3 - hide.height);
        tile('nest-frameV', 0, 0, 4, L);
        tile('nest-frameV', L - 4, 0, 4, L);
        tile('nest-frameH', 0, 0, L, 5);
    }
    else
    {
        // 단색: 바탕색 + 옅은 점무늬 (3단계 중 기본·어둠)
        const col = (PH.backgrounds.find((b) => b.id === 'plain') || {}).color || '#F3E3C3';

        lg.fillStyle = col;
        lg.fillRect(0, 0, L, L);
        lg.fillStyle = 'rgba(120, 80, 40, 0.10)';
        for (let y = 3; y < L; y += 8) for (let x = (y % 16 === 3 ? 3 : 7); x < L; x += 8) lg.fillRect(x, y, 1, 1);
        lg.fillStyle = 'rgba(120, 80, 40, 0.12)';
        lg.fillRect(0, 168, L, L - 168); // 바닥
    }

    g.imageSmoothingEnabled = false;
    g.drawImage(low, 0, 0, N, N);
}

// 하트 그림(7×6 픽셀)을 sc배로
function heart (g, x, y, sc, on)
{
    const H = [ '.##.##.', '#######', '#######', '.#####.', '..###..', '...#...' ];
    const [ base, dark, out ] = on ? [ '#F0607A', '#C8405C', '#7A2034' ] : [ '#5C4A3C', '#4A3A2E', '#2A2018' ];

    for (let j = -1; j <= 6; j++) for (let i = -1; i <= 7; i++)
    {
        const has = (a, b) => H[b] && H[b][a] === '#';

        if (has(i, j)) g.fillStyle = has(i, j + 1) && has(i + 1, j) ? base : dark;
        else if (has(i + 1, j) || has(i - 1, j) || has(i, j + 1) || has(i, j - 1)) g.fillStyle = out;
        else continue;
        g.fillRect(x + i * sc, y + j * sc, sc, sc);
    }
    if (on) { g.fillStyle = '#FFFFFF'; g.fillRect(x + sc, y + sc, sc, sc); }
}

// 카드 한 장 그리기 → 캔버스 (N×N)
export function renderCard (scene, cre, bg)
{
    const N = PH.size;
    const cv = document.createElement('canvas');

    cv.width = N;
    cv.height = N;
    const g = cv.getContext('2d');
    const lv = bondLv(cre.id);
    const gold = lv >= BOND.goldCardLv;

    drawBg(scene, g, N, bg);

    // 크레 (옷 입은 모습, 정수 배). 그림자 위에
    const art = creCanvas(cre, cre.stage);
    const sc = Math.max(4, Math.min(16, Math.floor(Math.min(680 / art.width, 420 / art.height))));
    const feet = 640;
    const cx = N / 2;

    g.fillStyle = 'rgba(0, 0, 0, 0.25)';
    g.beginPath();
    g.ellipse(cx, feet - 4, art.width * sc * 0.42, 20, 0, 0, Math.PI * 2);
    g.fill();
    g.imageSmoothingEnabled = false;
    g.drawImage(art, Math.round(cx - art.width * sc / 2), feet - art.height * sc, art.width * sc, art.height * sc);

    // 아래 글 판
    const px = 90;
    const py = 690;
    const pw = N - 180;
    const ph = 290;

    g.fillStyle = '#0b0705';
    g.fillRect(px - 6, py - 6, pw + 12, ph + 12);
    g.fillStyle = gold ? '#c8962e' : '#5c4632';
    g.fillRect(px - 2, py - 2, pw + 4, ph + 4);
    g.fillStyle = 'rgba(29, 21, 15, 0.94)';
    g.fillRect(px + 4, py + 4, pw - 8, ph - 8);

    g.textAlign = 'center';
    g.textBaseline = 'top';
    const fitText = (str, size, font, maxW) =>
    {
        let s = size;

        g.font = `${s}px ${font}`;
        while (s > 20 && g.measureText(str).width > maxW) { s -= 2; g.font = `${s}px ${font}`; }

        return s;
    };
    const txt = (str, y, size, color, font = FONT) =>
    {
        fitText(str, size, font, pw - 60);
        g.fillStyle = '#000000';
        g.fillText(str, cx + 3, y + 3);
        g.fillStyle = color;
        g.fillText(str, cx, y);
    };

    const morphLine = cre.traits && cre.traits.length ? cre.traits.join(' ') : morphName(cre.morph);
    const stageName = BATTLE.stages[cre.stage] ? BATTLE.stages[cre.stage].name : '';

    txt(cre.name, py + 26, 72, '#ffe2a8', FONT_BIG);
    txt(`${morphLine}${stageName ? `  ·  ${stageName}` : ''}`, py + 116, 34, '#f7eddb');
    txt(cre.hets && cre.hets.length ? cre.hets.map((h) => `헷 ${h}`).join(' · ') : '헷 없음', py + 162, 28, cre.hets && cre.hets.length ? '#ff9fc8' : '#b9a68a');

    // 교감: 하트 5개 + "n단계" + 날짜 (한 줄, 가운데)
    const hs = 5;
    const hw = 7 * hs + 10;
    const label = `교감 ${lv}단계`;
    const date = dateText();

    g.font = `30px ${FONT}`;
    const lw = g.measureText(label).width;
    const dw = g.measureText(date).width;
    const rowW = lw + 20 + BOND_MAX * hw + 30 + dw;
    let x = cx - rowW / 2;
    const ry = py + 218;

    g.textAlign = 'left';
    g.fillStyle = '#ffc04a';
    g.fillText(label, x, ry);
    x += lw + 20;
    for (let i = 0; i < BOND_MAX; i++) heart(g, Math.round(x + i * hw), ry + 2, hs, i < lv);
    x += BOND_MAX * hw + 30;
    g.fillStyle = '#b9a68a';
    g.fillText(date, x, ry);

    // 테두리 (나무, 교감 최고 단계는 금테 + 모서리 보석)
    const B = 24;
    const [ c0, c1, c2 ] = gold ? [ '#ffe08a', '#e0a83a', '#8a5a14' ] : [ '#8a6a4a', '#5c4632', '#2b2119' ];

    g.fillStyle = '#0b0705';
    g.fillRect(0, 0, N, B + 6); g.fillRect(0, N - B - 6 - 34, N, B + 40); g.fillRect(0, 0, B + 6, N); g.fillRect(N - B - 6, 0, B + 6, N);
    g.fillStyle = c1;
    g.fillRect(4, 4, N - 8, B - 4); g.fillRect(4, N - B - 34, N - 8, B + 30); g.fillRect(4, 4, B - 4, N - 8); g.fillRect(N - B, 4, B - 4, N - 8);
    g.fillStyle = c0;
    g.fillRect(4, 4, N - 8, 4); g.fillRect(4, 4, 4, N - 8);
    g.fillStyle = c2;
    g.fillRect(4, N - 8, N - 8, 4); g.fillRect(N - 8, 4, 4, N - 8);
    if (gold)
    {
        for (const [ gx, gy ] of [ [ 4, 4 ], [ N - 36, 4 ], [ 4, N - 36 ], [ N - 36, N - 36 ] ])
        {
            g.fillStyle = '#e0404a'; g.fillRect(gx + 8, gy + 8, 16, 16);
            g.fillStyle = '#ffb0b0'; g.fillRect(gx + 8, gy + 8, 6, 6);
        }
    }

    // 아래 작은 글
    g.textAlign = 'center';
    g.font = `26px ${FONT}`;
    g.fillStyle = gold ? '#3a2400' : '#ffe2a8';
    g.fillText(PH.footer, cx, N - B - 22);

    return cv;
}

// PNG 저장: 폰은 공유 창 → 안 되면 내려받기
async function saveCard (scene)
{
    if (!blob) return;
    const name = `${PH.fileName}-${dateText().replace(/\./g, '')}.png`;
    const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

    try
    {
        const file = new File([ blob ], name, { type: 'image/png' });

        if (touch && navigator.canShare && navigator.canShare({ files: [ file ] }))
        {
            await navigator.share({ files: [ file ] });
            if (scene.toast) scene.toast('사진 카드를 보냈어요!');

            return;
        }
    }
    catch (e)
    {
        if (e && e.name === 'AbortError') return; // 공유 창을 닫음
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');

    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    if (scene.toast) scene.toast('사진 카드를 저장했어요!');
}

export function openPhoto (scene, opts = {})
{
    if (scene.modal) { scene.modal.destroy(); scene.modal = null; }

    const cre = nestCreView();
    const small = isSmall(scene);
    const W = scene.L.W;
    const MH = small ? sceneH(scene) - 12 : Math.min(sceneH(scene) - 40, 640);
    const PS = MH - 48; // 카드 미리보기 크기
    const SW = small ? 380 : 330; // 오른쪽 칸 폭
    const MW = Math.min(W - 16, 24 + PS + 28 + SW + 24);
    const m = scene.openModal(MW, MH);
    const c = m.c;
    const card = renderCard(scene, cre, state.bg);

    blob = null;
    card.toBlob((b) => { blob = b; }, 'image/png');

    // 미리보기: 부드럽게 줄인 캔버스
    const pv = document.createElement('canvas');

    pv.width = PS;
    pv.height = PS;
    const pg = pv.getContext('2d');

    pg.imageSmoothingEnabled = true;
    pg.imageSmoothingQuality = 'high';
    pg.drawImage(card, 0, 0, PS, PS);
    if (scene.textures.exists('photo-prev')) scene.textures.remove('photo-prev');
    scene.textures.addCanvas('photo-prev', pv);
    c.add(scene.add.image(m.x + 24, m.y + 24, 'photo-prev').setOrigin(0));

    // 오른쪽: 제목 · 설명 · 배경 고르기 · [저장] · [닫기]
    const x = m.x + 24 + PS + 28;
    const w = m.x + MW - 24 - x;
    const bh = tapSize(scene, 52);
    let y = m.y + 24;
    const t1 = scene.text(c, x, y, '사진 카드', 28, C.amb, { big: true });

    y = t1.y + t1.height + 8;
    const t2 = scene.text(c, x, y, `인스타에 올리기 좋은 정사각형 ${PH.size}×${PH.size} 그림으로 저장해요. 폰에서는 공유 창에서 [이미지 저장]을 누르세요.`, 14, C.mut, { shadow: 0, wrap: w });

    y = t2.y + t2.height + 16;
    const t3 = scene.text(c, x, y, '배경', 17, C.cream, { shadow: 0 });

    y = t3.y + t3.height + 8;
    for (const b of PH.backgrounds)
    {
        const on = state.bg === b.id;

        scene.button(x, y, w, bh, b.name, () => { initSound(scene); state.bg = b.id; openPhoto(scene, opts); },
            on ? { parent: c, size: 18, color: '#2a1700', bg: 0xffc04a } : { parent: c, size: 18 });
        y += bh + 8;
    }

    const sbh = tapSize(scene, 64);
    const closeY = m.y + MH - 24 - bh;
    const saveY = Math.max(y + 10, closeY - 12 - sbh);

    scene.button(x, saveY, w, sbh, '저장', () => { sfx.shutter(); saveCard(scene); }, { parent: c, size: 22, color: '#3a1d00', grad: [ 0xffd36b, 0xe09b1d ], up: true });
    scene.button(x, Math.max(closeY, saveY + sbh + 10), w, bh, '닫기', () => { initSound(scene); scene.closeModal(); if (opts.onClose) opts.onClose(); }, { parent: c, size: 18 });
}
