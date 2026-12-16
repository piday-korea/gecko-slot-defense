// 아이콘·둥지 사육장·꾸미기·카드 테두리·타이틀 조각 그림. 자체 제작(assets/CREDITS.md, docs/ART_STYLE.md 13장 참고).
// 그림은 tools/ui-art/ 의 코드가 픽셀을 찍어 만든 한 장짜리 PNG(public/sprites/ui/ui.png + ui.json)다. 다시 만들기: npm run art:ui
// 여기서는 한 장을 조각마다 잘라, 조각 이름을 그대로 텍스처 이름으로 등록한다(이어 붙이는 무늬도 그대로 쓸 수 있게).
// 조각 이름:
//   skill-스킬id (16×16) 스킬 아이콘, buff-버프id (16×16) 먹이 버프 아이콘, rainbow-star (16×16) 무지개 카드 별
//   cur-gold 판 안 골드 · cur-nestGold 둥지 골드 · cur-sf 슈퍼푸드 · cur-exp 경험치 · cur-nestHp 둥지 체력 (16×16), lock 자물쇠
//   nb-go·dex·morph·manual·upgrade·feed·daily·deco (20×20) 둥지 버튼, pb-banner·pb-credits (12×12) 홍보 칸 버튼
//   tail 꼬리 미끼(전장), card-normal·card-gold·card-rainbow (85×110) 스킬 카드 테두리(2배로 씀)
//   nest-wall·soil·moss·frameV·frameH·hide·food·water·branch 사육장, deco-cork·vineTop·vineLong·vineShort·fly·goldH·goldV·goldCorner·goldGem 꾸미기
//   deco-prev-장식id (58×48) 꾸미기 창 미리보기, title-perch·title-reels 타이틀
//   egg-알id · eggcrack-알id-1~4 · eggtop-알id · eggbot-알id (20×26) 알 보너스 알·금·깨진 껍데기 (알id = normal·lilly·axanthic·choco·pied·albino·random)
// 모든 조각은 "그림 1픽셀 = 화면 N픽셀"로 정수 배만 키워 쓴다.
const KEY = 'ui-atlas';

export function loadUiArt (scene)
{
    scene.load.atlas(KEY, 'sprites/ui/ui.png', 'sprites/ui/ui.json');
    scene.load.json('ui-atlas-meta', 'sprites/ui/ui.json');
}

// 나뭇가지 그림 안에서 크레가 올라서는 선 { w, h, x0, y0, x1, y1, r }
export let BRANCH = null;

export function registerUiTextures (scene)
{
    if (!scene.textures.exists(KEY)) return;
    const tex = scene.textures.get(KEY);
    const src = tex.getSourceImage();
    const meta = scene.cache.json.get('ui-atlas-meta');

    BRANCH = meta && meta.meta && meta.meta.branch;

    for (const name of tex.getFrameNames())
    {
        if (scene.textures.exists(name)) continue;
        const f = tex.get(name);
        const c = document.createElement('canvas');

        c.width = f.cutWidth;
        c.height = f.cutHeight;
        c.getContext('2d').drawImage(src, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight);
        scene.textures.addCanvas(name, c);
    }
}
