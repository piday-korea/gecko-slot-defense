// 둥지 화면의 사육장 그림(기획서 10.1·10.2-1, docs/ART_STYLE.md 13장): 크레 판 배경을 유리 사육장 안처럼 꾸민다.
// 조각 그림(art/uiArt.js, tools/ui-art/)을 그림 1픽셀 = 화면 U픽셀로 키워 붙인다. 가로가 늘어나도(1280~1680) 조각을 다시 배치할 뿐 그림은 같다.
// 뒤 → 앞 순서: 벽 → (덩굴) → (코르크 기둥) → 나뭇가지 → 바닥재(또는 이끼) → 은신처 → 먹이·물그릇 → (반딧불) → 유리 틀
// 크레(Nest.js)는 이 위에 그려지므로 장식이 크레를 가리지 않는다. 장식 자리:
//   이끼 = 바닥재를 바꿈 / 코르크 = 오른쪽 벽 기둥 / 덩굴 = 위 테(글자 줄 위는 비움) + 왼쪽 벽·크레 위로 늘어짐 / 반딧불 = 판 안을 천천히 떠다님
//   황금 테두리 = 둥지 화면 전체 둘레(drawGoldBorder, 판 바깥 여백)
// 글자 줄(오른쪽 정보) 위에는 덩굴·그릇을 두지 않는다.
import { BRANCH } from '../art/uiArt';
import { decoOn } from '../daily/dailyLogic';

export const U = 4; // 사육장 그림 1픽셀 = 화면 4픽셀

// 늘 같은 자리에 나오도록 하는 0~1 숫자 (i번째)
const rnd = (i) =>
{
    const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;

    return v - Math.floor(v);
};

// r = 판 안쪽 { x, y, w, h }, o = { heroX 크레 가운데, floorY 크레 발 높이, textX 글자 줄 왼쪽, textR 글자 줄 오른쪽 }
// 반환 = { anim 다시 그릴 때 멈출 물체들, climb 크레가 나뭇가지에 올라설 자리 { x, y, angle } }
export function drawRoom (scene, layer, r, o)
{
    const add = (obj) => { layer.add(obj); return obj; };
    const img = (x, y, key, ox = 0, oy = 0) => add(scene.add.image(x, y, key).setOrigin(ox, oy).setScale(U));
    const tile = (x, y, w, h, key) => add(scene.add.tileSprite(x, y, Math.max(1, w), Math.max(1, h), key).setOrigin(0).setTileScale(U));
    const anim = [];
    const R = r.x + r.w;
    const B = r.y + r.h;
    const FRAME = 4 * U; // 옆 유리 틀 폭
    const RIM = 5 * U; // 위 테 높이
    const floorTop = o.floorY - 4 * U;

    // 벽(뒤판)
    tile(r.x, r.y, r.w, r.h, 'nest-wall');

    // 덩굴: 위 테를 따라(글자 줄 위는 비움) + 왼쪽 벽·크레 위로 늘어진 줄기 + (넓으면) 오른쪽 빈 곳
    if (decoOn('vine'))
    {
        const vy = r.y + RIM - 2 * U;
        const leftEnd = o.textX - 12;

        tile(r.x + FRAME, vy, leftEnd - r.x - FRAME, 10 * U, 'deco-vineTop');
        if (R - FRAME - (o.textR + 12) > 40) tile(o.textR + 12, vy, R - FRAME - o.textR - 12, 10 * U, 'deco-vineTop');

        img(r.x + FRAME - 2 * U, vy + 2 * U, 'deco-vineLong');
        img(o.heroX - 150, vy + 2 * U, 'deco-vineShort');
        img(o.heroX + 40, vy + 2 * U, 'deco-vineLong');
        if (leftEnd - (o.heroX + 40) > 120) img(leftEnd - 60, vy + 2 * U, 'deco-vineShort');
        // 오른쪽 빈 곳(코르크 기둥 왼쪽)
        if (R - o.textR > 300) img(o.textR + 60, vy + 2 * U, 'deco-vineLong');
    }

    // 코르크 나무 기둥: 오른쪽 벽. 좁은 화면에서는 일부가 유리 틀 뒤로 들어가도 글자 줄은 가리지 않게
    if (decoOn('cork'))
    {
        const tw = 16 * U;
        const cx = Math.max(o.textR + 8, R - FRAME - tw - 10);
        const top = r.y + RIM + 12 * U; // 위 덩굴 자리 아래부터
        const c = img(cx, floorTop + 3 * U, 'deco-cork', 0, 1);
        const hArt = Math.floor((floorTop + 3 * U - top) / U);

        c.setCrop(0, c.height - hArt, c.width, hArt);
    }

    // 나뭇가지: 왼쪽 아래(은신처 위) → 오른쪽 위(글자 줄 앞까지). 크레가 가끔 올라선다
    const bx0 = r.x + FRAME + 6;
    const by0 = o.floorY - 2 * U;
    const br = BRANCH || { w: 140, h: 64, x0: 3, y0: 58, x1: 136, y1: 8, r: 2.6 };
    const len = Math.min((br.x1 - br.x0) * U, o.textX - 16 - bx0);
    const k = len / ((br.x1 - br.x0) * U); // 좁으면 가지를 덜 보이게(왼쪽으로 밀지 않고 오른쪽 끝을 자름)

    const bimg = img(bx0 - br.x0 * U, by0 - br.y0 * U, 'nest-branch');

    if (k < 1) bimg.setCrop(0, 0, br.x0 + (br.x1 - br.x0) * k + 2, br.h);

    const slope = (br.y1 - br.y0) / (br.x1 - br.x0);
    const cxh = o.heroX + 30;
    const climb = { x: cxh, y: by0 + (cxh - bx0) * slope - br.r * U, angle: Math.atan(slope) * 180 / Math.PI };

    // 바닥재(코코 흙) 또는 이끼 바닥
    tile(r.x, floorTop, r.w, B - floorTop, decoOn('moss') ? 'nest-moss' : 'nest-soil');

    // 은신처(반 자른 코르크 통): 왼쪽 벽 앞
    img(r.x + FRAME + 2, o.floorY + U, 'nest-hide', 0, 1);

    // 먹이 그릇·물그릇: 크레 앞쪽, 글자 줄 바로 왼쪽
    const fx = o.textX - 14 - 16 * U;

    img(fx, o.floorY + 2 * U, 'nest-food', 0, 1);
    img(fx - 17 * U, o.floorY + 1 * U, 'nest-water', 0, 1);

    // 반딧불: 판 위쪽 70%를 천천히 떠다니며 깜빡임
    if (decoOn('fly'))
    {
        for (let i = 0; i < 9; i++)
        {
            const x = r.x + FRAME + 20 + rnd(i * 3 + 1) * (r.w - FRAME * 2 - 40);
            const y = r.y + RIM + 20 + rnd(i * 3 + 2) * (floorTop - r.y - RIM - 60);
            const f = img(x, y, 'deco-fly', 0.5, 0.5);

            anim.push(f);
            scene.tweens.add({ targets: f, x: x + (rnd(i + 11) - 0.5) * 120, duration: 4200 + rnd(i + 21) * 3000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            scene.tweens.add({ targets: f, y: y + (rnd(i + 31) - 0.5) * 70, duration: 3100 + rnd(i + 41) * 2400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            scene.tweens.add({ targets: f, alpha: 0.25, duration: 900 + rnd(i + 51) * 900, delay: rnd(i + 61) * 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        }
    }

    // 유리 사육장 틀: 왼쪽·오른쪽 기둥 + 위 테
    tile(r.x, r.y, FRAME, r.h, 'nest-frameV');
    tile(R - FRAME, r.y, FRAME, r.h, 'nest-frameV');
    tile(r.x, r.y, r.w, RIM, 'nest-frameH');

    return { anim, climb };
}

// 황금 테두리: 화면 전체 둘레(판 바깥 여백 6픽셀)에 금색 띠 + 네 모서리 장식 + 위·아래 가운데 보석. 그림 1픽셀 = 화면 2픽셀
export function drawGoldBorder (scene, layer, W, H)
{
    const G = 2;
    const add = (obj) => { layer.add(obj); return obj; };
    const t = 3 * G;

    add(scene.add.tileSprite(0, 0, W, t, 'deco-goldH').setOrigin(0).setTileScale(G));
    add(scene.add.tileSprite(0, H - t, W, t, 'deco-goldH').setOrigin(0).setTileScale(G));
    add(scene.add.tileSprite(0, 0, t, H, 'deco-goldV').setOrigin(0).setTileScale(G));
    add(scene.add.tileSprite(W - t, 0, t, H, 'deco-goldV').setOrigin(0).setTileScale(G));

    const cs = 12 * G;

    for (const [ x, y, fx, fy ] of [ [ 0, 0, false, false ], [ W - cs, 0, true, false ], [ 0, H - cs, false, true ], [ W - cs, H - cs, true, true ] ])
    {
        add(scene.add.image(x, y, 'deco-goldCorner').setOrigin(0).setScale(G).setFlip(fx, fy));
    }

    for (const y of [ 0, H - 7 * G ]) add(scene.add.image(Math.round(W / 2 - 4.5 * G), y + (y ? G : -G), 'deco-goldGem').setOrigin(0).setScale(G));
}
