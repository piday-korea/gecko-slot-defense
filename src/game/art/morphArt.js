// 크레 그림: 모프 14종 × 성장 단계 4종(베이비·아성체·준성체·성체). 자체 제작(assets/CREDITS.md, docs/ART_STYLE.md 참고).
// 그림은 tools/hero-art/ 의 코드가 픽셀을 찍어 만든 PNG 스프라이트 시트(public/sprites/hero/모프id.png)다. 다시 만들기: npm run art:hero
// 시트 배치: 칸 48×48, 가로 5칸 = 대기0·대기1·공격0·공격1·맞음, 세로 8줄 = 성장 단계 4개 × (꼬리 있음 / 꼬리 없음(프로그버트))
// 여기서는 시트를 잘라 예전과 같은 이름의 텍스처로 등록한다(화면 코드는 그대로 쓴다).
import MORPHS from '../../data/morphs.json';

const CELL = 48;
const STAGE_COUNT = 4;

// 동작 칸 번호 (heroKey의 f)
export const HERO_FRAME = { idle0: 0, idle1: 1, atk0: 2, atk1: 3, hit: 4 };
const FRAME_COUNT = 5;

// 그림 키
export const heroKey = (morph, stage, frog, f) => `hero-${morph}-${stage}-${frog}-${f}`;
export const heroIconKey = (morph, stage, frog) => `heroicon-${morph}-${stage}-${frog}`;
export const morphKey = (morph) => `morph-${morph}`;
export const morphSilKey = (morph) => `morphsil-${morph}`;
const sheetKey = (morph) => `herosheet-${morph}`;

// Boot 씬 preload에서: 모프별 시트 파일 읽기
export function loadMorphSheets (scene)
{
    for (const m of MORPHS.morphs) scene.load.image(sheetKey(m.id), `sprites/hero/${m.id}.png`);
}

// 칸들 안에서 그림이 실제로 있는 영역(합친 것)
function bounds (px, W, cells)
{
    let x0 = CELL, y0 = CELL, x1 = -1, y1 = -1;

    for (const [ cx, cy ] of cells)
    {
        for (let y = 0; y < CELL; y++)
        {
            for (let x = 0; x < CELL; x++)
            {
                if (!px[((cy * CELL + y) * W + cx * CELL + x) * 4 + 3]) continue;
                x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
            }
        }
    }

    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// 시트의 한 칸에서 r 영역을 sc배로 잘라 새 캔버스로. sil이면 검은 실루엣
function cut (src, cx, cy, r, sc = 1, sil = false)
{
    const c = document.createElement('canvas');

    c.width = r.w * sc;
    c.height = r.h * sc;
    const g = c.getContext('2d');

    // 칸 밖(옆 칸)은 읽지 않는다: r이 칸 밖으로 나간 부분은 빈칸으로 둔다
    const sx = Math.max(0, r.x);
    const sw = Math.min(CELL, r.x + r.w) - sx;

    g.imageSmoothingEnabled = false;
    g.drawImage(src, cx * CELL + sx, cy * CELL + r.y, sw, r.h, (sx - r.x) * sc, 0, sw * sc, r.h * sc);

    if (sil)
    {
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#05030a';
        g.fillRect(0, 0, c.width, c.height);
    }

    return c;
}

// 모프·단계마다 전투 그림을 칸(48×48)의 어디에서 잘랐는지 { x, y, w, h } (전투 머리 옷을 같은 자리에 겹치려고, outfitArt.js)
export const HERO_BOX = {};

export function registerMorphTextures (scene)
{
    const add = (key, canvas) => { if (!scene.textures.exists(key)) scene.textures.addCanvas(key, canvas); };

    for (const m of MORPHS.morphs)
    {
        if (!scene.textures.exists(sheetKey(m.id))) continue;
        const img = scene.textures.get(sheetKey(m.id)).getSourceImage();
        const tmp = document.createElement('canvas');

        tmp.width = img.width;
        tmp.height = img.height;
        const tg = tmp.getContext('2d');

        tg.drawImage(img, 0, 0);
        const px = tg.getImageData(0, 0, img.width, img.height).data;

        for (let st = 0; st < STAGE_COUNT; st++)
        {
            // 한 성장 단계의 모든 동작·꼬리 유무를 같은 크기로 자른다(동작이 바뀌어도 그림이 흔들리지 않게)
            const all = [];

            for (let frog = 0; frog < 2; frog++) for (let f = 0; f < FRAME_COUNT; f++) all.push([ f, st * 2 + frog ]);
            const u = bounds(px, img.width, all);
            // 서 있는 그림(대기0)의 가운데가 텍스처 가운데에 오게 양옆을 맞춘다(덮칠 때만 앞으로 나감)
            const idle = bounds(px, img.width, [ [ 0, st * 2 ] ]);
            const mid = idle.x + idle.w / 2;
            const half = Math.ceil(Math.max(mid - u.x, u.x + u.w - mid));
            const box = { x: Math.floor(mid - half), y: u.y, w: half * 2, h: u.h };

            HERO_BOX[`${m.id}-${st}`] = box;

            for (let frog = 0; frog < 2; frog++)
            {
                const row = st * 2 + frog;

                for (let f = 0; f < FRAME_COUNT; f++) add(heroKey(m.id, st, frog, f), cut(tmp, f, row, box));
                // 정보 칸 아이콘: 대기 그림만 꼭 맞게 2배
                add(heroIconKey(m.id, st, frog), cut(tmp, 0, row, bounds(px, img.width, [ [ 0, row ] ]), 2));
            }
        }

        // 도감·모프 슬롯: 성체 대기 그림 2배, 아직 못 얻은 모프는 검은 실루엣
        const adultRow = (STAGE_COUNT - 1) * 2;
        const adult = bounds(px, img.width, [ [ 0, adultRow ] ]);

        add(morphKey(m.id), cut(tmp, 0, adultRow, adult, 2));
        add(morphSilKey(m.id), cut(tmp, 0, adultRow, adult, 2, true));
    }
}

// ---------- 스킬 연출용 크레 그림 (판을 시작할 때 지금 모프 것만 만든다) ----------
// 새끼 크레(알 낳기): 베이비 그림을 반 크기로 줄인 것. 2×2 칸마다 가장 많은 색을 고르고,
// 가장자리 칸은 그 안에서 가장 어두운 색(= 외곽선 색)을 골라 그림체 규칙(같은 계열 어두운 외곽선)을 지킨다.
// 동작 3칸: 0 대기0 · 1 대기1 · 2 덮치기
export const babyKey = (morph, f) => `herobaby-${morph}-${f}`;
const BABY_FRAMES = [ HERO_FRAME.idle0, HERO_FRAME.idle1, HERO_FRAME.atk1 ];

// 파이어업: 지금 모프 색을 더 어둡고 진하게 + 크레스트(등 돌기)가 1칸 섬. 위로 FIRE_PAD칸 늘어난 그림
export const fireKey = (morph, stage, frog, f) => `herofire-${morph}-${stage}-${frog}-${f}`;
export const FIRE_PAD = 1;

const pixelsOf = (scene, key) =>
{
    const src = scene.textures.get(key).getSourceImage();
    const c = document.createElement('canvas');

    c.width = src.width;
    c.height = src.height;
    const g = c.getContext('2d');

    g.drawImage(src, 0, 0);

    return { c, g, w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height) };
};

const lum = (d, i) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;

function shrinkHalf (P)
{
    const { w, h, d } = P;
    const W = Math.ceil(w / 2);
    const H = Math.ceil(h / 2);
    const out = document.createElement('canvas');

    out.width = W;
    out.height = H;
    const og = out.getContext('2d');
    const od = og.createImageData(W, H);
    const blocks = [];

    // 1) 칸마다 불투명 픽셀 모으기 (2개 이상이면 칠함)
    for (let y = 0; y < H; y++)
    {
        for (let x = 0; x < W; x++)
        {
            const px = [];

            for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++)
            {
                const sx = x * 2 + i;
                const sy = y * 2 + j;

                if (sx >= w || sy >= h) continue;
                const k = (sy * w + sx) * 4;

                if (d.data[k + 3] > 128) px.push(k);
            }

            blocks.push(px.length >= 2 ? px : null);
        }
    }

    const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !!blocks[y * W + x];

    // 2) 가장자리 = 가장 어두운 색, 안쪽 = 가장 많은 색
    for (let y = 0; y < H; y++)
    {
        for (let x = 0; x < W; x++)
        {
            const px = blocks[y * W + x];

            if (!px) continue;
            const edge = !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1);
            let pick = px[0];

            if (edge) { for (const k of px) if (lum(d.data, k) < lum(d.data, pick)) pick = k; }
            else
            {
                let bestN = 0;

                for (const k of px)
                {
                    let n = 0;

                    for (const k2 of px) if (d.data[k] === d.data[k2] && d.data[k + 1] === d.data[k2 + 1] && d.data[k + 2] === d.data[k2 + 2]) n++;
                    if (n > bestN || (n === bestN && lum(d.data, k) < lum(d.data, pick))) { bestN = n; pick = k; }
                }
            }

            const o = (y * W + x) * 4;

            od.data[o] = d.data[pick];
            od.data[o + 1] = d.data[pick + 1];
            od.data[o + 2] = d.data[pick + 2];
            od.data[o + 3] = 255;
        }
    }

    og.putImageData(od, 0, 0);

    return out;
}

// 색을 어둡고 진하게 (HSL: 밝기 ×0.72, 채도 ×1.3)
function fireColor (r, g, b)
{
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    let l = (mx + mn) / 2;

    if (mx !== mn)
    {
        const dd = mx - mn;

        s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
        h = mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
        h /= 6;
    }

    l *= 0.72;
    s = Math.min(1, s * 1.3 + 0.04);
    // 흰 모프도 흥분하면 살짝 따뜻한 색이 돌게(채도가 거의 없으면 주황 쪽으로)
    if (s < 0.12) h = 0.07;

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const f = (t) =>
    {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;

        return p;
    };

    return s === 0 ? [ l * 255, l * 255, l * 255 ] : [ f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255 ];
}

function fireCanvas (P)
{
    const { w, h, d } = P;
    const out = document.createElement('canvas');

    out.width = w;
    out.height = h + FIRE_PAD;
    const og = out.getContext('2d');
    const od = og.createImageData(w, h + FIRE_PAD);
    const at = (x, y) => (y * w + x) * 4;

    for (let y = 0; y < h; y++)
    {
        for (let x = 0; x < w; x++)
        {
            const k = at(x, y);

            if (d.data[k + 3] < 128) continue;
            const [ r, g, b ] = fireColor(d.data[k], d.data[k + 1], d.data[k + 2]);
            const o = at(x, y + FIRE_PAD);

            od.data[o] = r; od.data[o + 1] = g; od.data[o + 2] = b; od.data[o + 3] = 255;
        }
    }

    // 크레스트가 섬: 윗선에서 양옆보다 튀어나온 돌기(1칸짜리)를 FIRE_PAD칸 더 위로 늘인다
    const top = [];

    for (let x = 0; x < w; x++)
    {
        top[x] = -1;
        for (let y = 0; y < h; y++) if (d.data[at(x, y) + 3] >= 128) { top[x] = y; break; }
    }

    for (let x = 1; x < w - 1; x++)
    {
        const t = top[x];

        if (t < 0 || top[x - 1] < 0 || top[x + 1] < 0) continue;
        if (!(t < top[x - 1] && t < top[x + 1])) continue;
        const src = at(x, t + FIRE_PAD);

        for (let i = 1; i <= FIRE_PAD; i++)
        {
            const o = at(x, t + FIRE_PAD - i);

            od.data[o] = od.data[src]; od.data[o + 1] = od.data[src + 1]; od.data[o + 2] = od.data[src + 2]; od.data[o + 3] = 255;
        }
    }

    og.putImageData(od, 0, 0);

    return out;
}

// 판을 시작할 때 부름: 지금 모프의 새끼 크레·파이어업 그림이 없으면 만든다
export function ensureSkillTextures (scene, morph)
{
    const add = (key, canvas) => { if (!scene.textures.exists(key)) scene.textures.addCanvas(key, canvas); };

    if (!scene.textures.exists(heroKey(morph, 0, 0, 0))) return;

    BABY_FRAMES.forEach((f, i) => { if (!scene.textures.exists(babyKey(morph, i))) add(babyKey(morph, i), shrinkHalf(pixelsOf(scene, heroKey(morph, 0, 0, f)))); });

    for (let st = 0; st < STAGE_COUNT; st++) for (let frog = 0; frog < 2; frog++) for (let f = 0; f < FRAME_COUNT; f++)
    {
        const k = fireKey(morph, st, frog, f);

        if (!scene.textures.exists(k)) add(k, fireCanvas(pixelsOf(scene, heroKey(morph, st, frog, f))));
    }
}
