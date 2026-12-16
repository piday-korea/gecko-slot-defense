// 벌레(적) 그림, 슬롯 먹이 심볼(귀뚜라미·밀웜·누에), 스테이지 배경(낮·밤). 자체 제작(assets/CREDITS.md, docs/ART_STYLE.md 참고).
// 그림은 tools/bug-art/ 의 코드가 픽셀을 찍어 만든 PNG다. 다시 만들기: npm run art:bugs
// 벌레 시트: 벌레마다 1장, 가로 7칸 = 걷기0·걷기1·걷기2·맞음·죽음0·죽음1·특수 (public/sprites/bugs/벌레id.png)
// 칸 크기: 잡몹·특수 벌레 32×24, 보스 64×40 (그림 아래 3칸 위가 바닥 줄)
// 등록하는 텍스처(화면 코드가 쓰는 이름):
//   bug-키-0/1/2 걷기, bug-키-hit 맞음(하얗게 번쩍), bug-키-die0/1 죽음, bug-키-sp 특수(점프·돌진·소환·거미줄·되살아남)
//   bugr-키 사냥 보너스용(오른쪽을 봄), bugd-키 도감 큰 그림, bugsil-키 못 만난 벌레 실루엣
//   sym-f1/f2/f3 먹이 심볼, field-bg-스테이지id / field-bg-스테이지id-night 전장 배경
import ENEMIES from '../../data/enemies.json';
import STAGES from '../../data/stages.json';

const BUG_IDS = Object.keys(ENEMIES).filter((k) => ENEMIES[k] && ENEMIES[k].hp);
const FRAMES = [ '0', '1', '2', 'hit', 'die0', 'die1', 'sp' ];
const MAIN = [ 0, 1, 2, 3 ]; // 걷기·맞음: 같은 크기로 자름(벌레 크기 = 이 상자)
const cellOf = (id) => (ENEMIES[id].boss ? [ 64, 40 ] : [ 32, 24 ]);
const sheetKey = (id) => `bugsheet-${id}`;

// 곤충이 죽을 때 튀는 조각 색(몸 기본색)
const BODY = {
    cri: '#7A5232', gold: '#E8B830', mw: '#C8963C', silk: '#E6E2D8', stag: '#3E2618', man: '#6A9E3A',
    hop: '#8DB04C', meal: '#3A3640', wasp: '#E6B82E', cav: '#B08A62', roach: '#7E3418', spid: '#34303C',
    rhino: '#5E2A16', queen: '#D88C2C', centi: '#8A3018', widow: '#2E2834'
};

export const bugColor = (k) => BODY[k] || '#a08060';

// 죽음·특수 칸이 걷기 그림보다 왼쪽으로 넓을 때(뿔·거미줄), 몸이 제자리에 오게 그만큼 왼쪽으로 옮겨 그린다
export const bugFrameOffset = {};

// Boot 씬 preload에서: 벌레 시트·먹이 심볼·배경 파일 읽기
export function loadBugArt (scene)
{
    for (const id of BUG_IDS) scene.load.image(sheetKey(id), `sprites/bugs/${id}.png`);
    for (const k of [ 'f1', 'f2', 'f3' ]) scene.load.image('sym-' + k, `sprites/symbols/${k}.png`);
    for (const st of STAGES.stages)
    {
        scene.load.image('field-bg-' + st.id, `sprites/stages/${st.id}.png`);
        scene.load.image('field-bg-' + st.id + '-night', `sprites/stages/${st.id}-night.png`);
    }
}

function bounds (px, W, cw, ch, cols)
{
    let x0 = cw, y0 = ch, x1 = -1, y1 = -1;

    for (const c of cols)
    {
        for (let y = 0; y < ch; y++)
        {
            for (let x = 0; x < cw; x++)
            {
                if (!px[(y * W + c * cw + x) * 4 + 3]) continue;
                x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
            }
        }
    }

    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// 시트의 c번째 칸에서 r 영역을 sc배로 잘라 새 캔버스로. flip = 좌우 뒤집기, sil = 검은 실루엣
function cut (src, cw, c, r, { sc = 1, flip = false, sil = false } = {})
{
    const o = document.createElement('canvas');

    o.width = r.w * sc;
    o.height = r.h * sc;
    const g = o.getContext('2d');

    g.imageSmoothingEnabled = false;
    if (flip) { g.translate(o.width, 0); g.scale(-1, 1); }
    g.drawImage(src, c * cw + r.x, r.y, r.w, r.h, 0, 0, r.w * sc, r.h * sc);

    if (sil)
    {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#05030a';
        g.fillRect(0, 0, o.width, o.height);
    }

    return o;
}

export function registerBugTextures (scene)
{
    const add = (key, canvas) => { if (!scene.textures.exists(key)) scene.textures.addCanvas(key, canvas); };

    for (const id of BUG_IDS)
    {
        if (!scene.textures.exists(sheetKey(id))) continue;
        const img = scene.textures.get(sheetKey(id)).getSourceImage();
        const [ cw, ch ] = cellOf(id);
        const tmp = document.createElement('canvas');

        tmp.width = img.width;
        tmp.height = img.height;
        const tg = tmp.getContext('2d');

        tg.drawImage(img, 0, 0);
        const px = tg.getImageData(0, 0, img.width, img.height).data;
        // 걷기·맞음은 한 상자로(크기가 흔들리지 않게). 죽음·특수는 왼쪽(머리)·바닥을 맞추고 필요한 만큼 넓힘
        const box = bounds(px, img.width, cw, ch, MAIN);
        const bottom = box.y + box.h;

        FRAMES.forEach((name, f) =>
        {
            let r = box;

            if (f > 3)
            {
                const o = bounds(px, img.width, cw, ch, [ f ]);
                const x = Math.min(box.x, o.x);
                const y = Math.min(box.y, o.y);

                r = { x, y, w: Math.max(box.x + box.w, o.x + o.w) - x, h: bottom - y };
            }

            bugFrameOffset[`bug-${id}-${name}`] = box.x - r.x;
            add(`bug-${id}-${name}`, cut(tmp, cw, f, r));
        });

        const tight = bounds(px, img.width, cw, ch, [ 0 ]);
        const sc = ENEMIES[id].boss ? 1 : 2;

        add('bugr-' + id, cut(tmp, cw, 0, tight, { flip: true }));
        add('bugd-' + id, cut(tmp, cw, 0, tight, { sc }));
        add('bugsil-' + id, cut(tmp, cw, 0, tight, { sc, sil: true }));
    }
}
