// 보조 딜러 16종 그림과 슬롯 심볼(게코·도마뱀·뱀·카멜레온·거북·전설·크레 와일드·알). 자체 제작(assets/CREDITS.md, docs/ART_STYLE.md 참고).
// 그림은 tools/dealer-art/ 의 코드가 픽셀을 찍어 만든 PNG다. 다시 만들기: npm run art:dealers
// 딜러 시트: 칸 48×48, 가로 5칸 = 대기0·대기1·공격0·공격1·맞음 (public/sprites/dealers/딜러id.png)
// 심볼: 한 장씩 (public/sprites/symbols/심볼id.png). 먹이 심볼(귀뚜라미·밀웜·누에)은 pixelArt.js가 그린다.
// 여기서는 예전과 같은 이름의 텍스처(dl-·rep-·repsil-·sym-)로 등록한다(화면 코드는 그대로 쓴다).
import DEALERS from '../../data/dealers.json';

const CELL = 48;
const FRAME_COUNT = 5;

// 동작 칸 번호: dl-딜러id-번호
export const DEALER_FRAME = { idle0: 0, idle1: 1, atk0: 2, atk1: 3, hit: 4 };
const SYMBOL_IDS = [ 'gk', 'lz', 'sn', 'ch', 'tu', 'lg', 'wd', 'eg' ];
const sheetKey = (id) => `dlsheet-${id}`;

// Boot 씬 preload에서: 딜러 시트·심볼 파일 읽기 (심볼은 바로 sym-키로)
export function loadDealerArt (scene)
{
    for (const id of Object.keys(DEALERS.dealers)) scene.load.image(sheetKey(id), `sprites/dealers/${id}.png`);
    for (const k of SYMBOL_IDS) scene.load.image('sym-' + k, `sprites/symbols/${k}.png`);
}

// 칸들 안에서 그림이 실제로 있는 영역(합친 것)
function bounds (px, W, cols)
{
    let x0 = CELL, y0 = CELL, x1 = -1, y1 = -1;

    for (const cx of cols)
    {
        for (let y = 0; y < CELL; y++)
        {
            for (let x = 0; x < CELL; x++)
            {
                if (!px[(y * W + cx * CELL + x) * 4 + 3]) continue;
                x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
            }
        }
    }

    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// 시트의 cx번째 칸에서 r 영역을 sc배로 잘라 새 캔버스로. sil이면 검은 실루엣
function cut (src, cx, r, sc = 1, sil = false)
{
    const c = document.createElement('canvas');

    c.width = r.w * sc;
    c.height = r.h * sc;
    const g = c.getContext('2d');
    const sx = Math.max(0, r.x);
    const sw = Math.min(CELL, r.x + r.w) - sx;

    g.imageSmoothingEnabled = false;
    g.drawImage(src, cx * CELL + sx, r.y, sw, r.h, (sx - r.x) * sc, 0, sw * sc, r.h * sc);

    if (sil)
    {
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#05030a';
        g.fillRect(0, 0, c.width, c.height);
    }

    return c;
}

export function registerDealerTextures (scene)
{
    const add = (key, canvas) => { if (!scene.textures.exists(key)) scene.textures.addCanvas(key, canvas); };

    for (const id of Object.keys(DEALERS.dealers))
    {
        if (!scene.textures.exists(sheetKey(id))) continue;
        const img = scene.textures.get(sheetKey(id)).getSourceImage();
        const tmp = document.createElement('canvas');

        tmp.width = img.width;
        tmp.height = img.height;
        const tg = tmp.getContext('2d');

        tg.drawImage(img, 0, 0);
        const px = tg.getImageData(0, 0, img.width, img.height).data;

        // 전장: 모든 동작을 같은 크기로 자른다(동작이 바뀌어도 발 위치가 흔들리지 않게).
        // 서 있는 그림(대기0)의 가운데가 텍스처 가운데에 오게 양옆을 맞춘다(덮치기·혀만 앞으로 나감)
        const all = [ ...Array(FRAME_COUNT).keys() ];
        const u = bounds(px, img.width, all);
        const idle = bounds(px, img.width, [ 0 ]);
        const mid = idle.x + idle.w / 2;
        const half = Math.ceil(Math.max(mid - u.x, u.x + u.w - mid));
        const box = { x: Math.floor(mid - half), y: u.y, w: half * 2, h: u.h };

        for (let f = 0; f < FRAME_COUNT; f++) add(`dl-${id}-${f}`, cut(tmp, f, box));
        // 정보 창·도감: 대기 그림만 꼭 맞게 2배, 아직 못 뽑은 딜러는 검은 실루엣
        add('rep-' + id, cut(tmp, 0, idle, 2));
        add('repsil-' + id, cut(tmp, 0, idle, 2, true));
    }
}
