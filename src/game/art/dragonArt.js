// 하늘의 용 그림(기획서 10.19). 자체 제작(assets/CREDITS.md, docs/ART_STYLE.md 16장 참고).
// 그림은 tools/dragon-art/ 의 코드가 픽셀을 찍어 만든 PNG다. 다시 만들기: npm run art:dragon
// 시트: 칸 64×44, 가로 3칸 = 대기0(날개 위)·대기1(날개 아래)·브레스(입 벌림) (public/sprites/dragon/dragon.png)
// 여기서는 세 칸을 같은 크기로 잘라 dragon-0·1·2 텍스처로 등록한다(동작이 바뀌어도 몸이 흔들리지 않게).
const CELL_W = 64;
const CELL_H = 44;
const FRAMES = 3;
const SHEET = 'dragonsheet';

export const DRAGON_FRAME = { idle0: 0, idle1: 1, breath: 2 };
export const dragonKey = (f) => `dragon-${f}`;

// Boot 씬 preload에서
export function loadDragonArt (scene)
{
    scene.load.image(SHEET, 'sprites/dragon/dragon.png');
}

// Boot 씬 create에서: 세 칸을 그림이 있는 영역(합친 것)만큼 잘라 등록
export function registerDragonTextures (scene)
{
    if (!scene.textures.exists(SHEET)) return;

    const img = scene.textures.get(SHEET).getSourceImage();
    const tmp = document.createElement('canvas');

    tmp.width = img.width;
    tmp.height = img.height;
    const tg = tmp.getContext('2d');

    tg.drawImage(img, 0, 0);
    const px = tg.getImageData(0, 0, img.width, img.height).data;
    let x0 = CELL_W, y0 = CELL_H, x1 = -1, y1 = -1;

    for (let f = 0; f < FRAMES; f++) for (let y = 0; y < CELL_H; y++) for (let x = 0; x < CELL_W; x++)
    {
        if (!px[(y * img.width + f * CELL_W + x) * 4 + 3]) continue;
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }

    for (let f = 0; f < FRAMES; f++)
    {
        if (scene.textures.exists(dragonKey(f))) continue;
        const c = document.createElement('canvas');

        c.width = x1 - x0 + 1;
        c.height = y1 - y0 + 1;
        const g = c.getContext('2d');

        g.imageSmoothingEnabled = false;
        g.drawImage(tmp, f * CELL_W + x0, y0, c.width, c.height, 0, 0, c.width, c.height);
        scene.textures.addCanvas(dragonKey(f), c);
    }
}
