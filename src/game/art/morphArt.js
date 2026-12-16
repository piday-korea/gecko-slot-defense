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
