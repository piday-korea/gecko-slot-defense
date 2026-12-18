// 뉴칼레도니아 숲 그림 (기획서 10.21, docs/ART_STYLE.md 18장). 외부·AI 이미지 없이 코드로 픽셀을 찍는다.
// 스테이지 배경·사육장처럼 외곽선 없이 색 3단계(밝음·기본·어둠), 빛은 왼쪽 위. 크레가 잘 보이게 채도를 낮춘 초록·갈색.
// 그림 1픽셀 = 화면 U픽셀. 화면 크기와 나무 자리(spots)가 바뀌면 바탕 한 장을 다시 만든다(움직이는 것은 덩굴·햇살·크레만).
//   뒤 → 앞: 나뭇잎 지붕·먼 나무 그림자 → 뒤 땅 → 뒷줄 나무(모프 자리) → 앞 땅 → 앞줄 나무 → 이끼 낀 바위·고사리
export const U = 4;

// 색 3단계 [밝음, 기본, 어둠]
const P = {
    canopy: [ '#3b5a3a', '#2c4630', '#1d3224' ],
    far: [ '#2f4a35', '#253d2c', '#1b2e22' ],
    moss: [ '#7d9a4e', '#5f7d3c', '#44602e' ],
    soil: [ '#5a4a36', '#47392a', '#33291f' ],
    bark: [ '#8a6c4c', '#6c5139', '#4b3727' ],
    leaf: [ '#6f9a52', '#527e3e', '#3a5f2e' ],
    fern: [ '#86b05a', '#64903f', '#47702f' ],
    rock: [ '#8a8a7c', '#6b6c60', '#4c4e45' ],
    dim: [ '#4a5246', '#3c4339', '#2e342c' ] // 아직 서식하지 않는 나무 (흐린 실루엣)
};

// 늘 같은 모양이 나오게 하는 0~1 숫자
const rnd = (i) =>
{
    const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;

    return v - Math.floor(v);
};

// 숲 바탕 한 장. w·h = 화면 크기(게임 좌표), spots = 나무 자리 [{ x 줄기 가운데, ground 땅 높이, top 줄기 위끝, perchL·perchR 가지 높이, on 서식 중인지 }]
// key를 돌려준다 (같은 key가 있으면 지우고 새로)
export function makeForestBg (scene, key, w, h, spots, grounds)
{
    const LW = Math.ceil(w / U);
    const LH = Math.ceil(h / U);
    const cv = document.createElement('canvas');

    cv.width = LW;
    cv.height = LH;
    const g = cv.getContext('2d');
    const px = (x, y, ww, hh, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(ww)), Math.max(1, Math.round(hh))); };
    const L = (v) => v / U; // 화면 좌표 → 그림 좌표

    // 1) 짙은 숲 속 (위는 어둡고 아래로 조금 밝게, 3단)
    px(0, 0, LW, LH, P.far[2]);
    px(0, LH * 0.35, LW, LH, P.far[1]);
    px(0, LH * 0.7, LW, LH, P.far[0]);

    // 2) 먼 나무 그림자 (가늘고 어두운 줄기)
    for (let i = 0, x = 3; x < LW; i++, x += 9 + Math.floor(rnd(i) * 12))
    {
        const tw = 2 + Math.floor(rnd(i + 50) * 3);

        px(x, 0, tw, LH, P.far[2]);
        px(x, 0, 1, LH, P.far[1]);
    }

    // 3) 나뭇잎 지붕 (위쪽, 들쭉날쭉한 아래 끝 + 잎 점)
    for (let x = 0; x < LW; x++)
    {
        const d = 10 + Math.round(4 * Math.sin(x * 0.21) + 3 * Math.sin(x * 0.57 + 1) + rnd(x) * 3);

        px(x, 0, 1, d, P.canopy[1]);
        px(x, d - 2, 1, 2, P.canopy[2]);
        if (rnd(x + 300) < 0.5) px(x, Math.floor(rnd(x + 400) * (d - 3)), 1, 1, P.canopy[0]);
    }

    // 땅 한 줄 (이끼 + 흙): gy = 땅 위끝(화면 좌표)
    const ground = (gy, depth, seed) =>
    {
        const y0 = L(gy);

        px(0, y0, LW, L(depth), P.soil[1]);
        for (let x = 0; x < LW; x++)
        {
            const bump = Math.round(1.5 * Math.sin(x * 0.3 + seed) + rnd(x + seed) * 1.5);

            px(x, y0 - 1 - bump, 1, 2 + bump, P.moss[1]);
            px(x, y0 - 1 - bump, 1, 1, rnd(x * 3 + seed) < 0.4 ? P.moss[0] : P.moss[1]);
            px(x, y0 + 1, 1, 1, P.moss[2]);
            if (rnd(x + seed * 7) < 0.08) px(x, y0 + 2 + Math.floor(rnd(x + 9) * L(depth - 12)), 1, 1, P.soil[2]);
            if (rnd(x + seed * 5) < 0.06) px(x, y0 + 2 + Math.floor(rnd(x + 19) * L(depth - 12)), 1, 1, P.soil[0]);
        }
    };

    // 나무 한 그루 (모프 자리): 굵은 줄기 + 양쪽 가지 + 이끼 + 뿌리, 위는 지붕 속으로
    const tree = (s, i) =>
    {
        const C3 = s.on ? P.bark : P.dim;
        const M3 = s.on ? P.moss : P.dim;
        const F3 = s.on ? P.leaf : P.dim;
        const cx = L(s.x);
        const tw = 7;
        const x0 = Math.round(cx - tw / 2);
        const yTop = L(s.top);
        const yG = L(s.ground);

        // 줄기 (왼쪽 밝게, 오른쪽 어둡게)
        px(x0, yTop, tw, yG - yTop, C3[1]);
        px(x0, yTop, 2, yG - yTop, C3[0]);
        px(x0 + tw - 2, yTop, 2, yG - yTop, C3[2]);
        // 나무껍질 무늬 (짧은 세로 홈)
        for (let y = yTop + 2; y < yG - 2; y += 3 + Math.floor(rnd(i * 31 + y) * 4))
        {
            px(x0 + 2 + Math.floor(rnd(i + y) * 3), y, 1, 2, C3[2]);
        }
        // 이끼 조각 (줄기 왼쪽 위, 빛 받는 쪽)
        for (let k = 0; k < 4; k++)
        {
            const my = yTop + 4 + Math.floor(rnd(i * 13 + k) * (yG - yTop - 8));

            px(x0, my, 3, 2, M3[1]);
            px(x0, my, 2, 1, M3[0]);
        }
        // 뿌리
        px(x0 - 2, yG - 2, 2, 2, C3[1]);
        px(x0 + tw, yG - 2, 2, 2, C3[2]);
        px(x0 - 3, yG - 1, 1, 1, C3[2]);
        px(x0 + tw + 2, yG - 1, 1, 1, C3[2]);

        // 가지 (크레가 앉는 곳): 왼쪽·오른쪽, 길이 = 자리 폭에 맞춰
        const branch = (y, dir) =>
        {
            const by = L(y);
            const len = Math.round(L(s.reach));
            const sx = dir < 0 ? x0 - len : x0 + tw;

            px(sx, by, len, 2, C3[1]);
            px(sx, by, len, 1, C3[0]);
            px(sx, by + 2, len, 1, C3[2]);
            // 가지 끝 잎 뭉치
            const tx = dir < 0 ? sx - 2 : sx + len - 2;

            px(tx - 1, by - 3, 6, 4, F3[1]);
            px(tx - 1, by - 3, 3, 1, F3[0]);
            px(tx + 1, by, 4, 1, F3[2]);
            // 가지 위 이끼
            px(sx + Math.floor(len * 0.3), by - 1, 3, 1, M3[0]);
        };

        branch(s.perchL, -1);
        branch(s.perchR, 1);
    };

    // 이끼 낀 바위
    const rock = (x, y, r, seed) =>
    {
        const cx = L(x);
        const cy = L(y);

        for (let dy = -r; dy <= 0; dy++)
        {
            const half = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)) * 1.5);

            px(cx - half, cy + dy, half * 2, 1, P.rock[1]);
            px(cx - half, cy + dy, Math.max(1, Math.round(half * 0.6)), 1, P.rock[0]);
            px(cx + half - 2, cy + dy, 2, 1, P.rock[2]);
        }
        // 위에 이끼
        for (let dx = -r; dx <= r; dx++)
        {
            if (rnd(seed + dx) < 0.25) continue;
            const ty = cy - Math.round(Math.sqrt(Math.max(0, r * r - (dx / 1.5) ** 2)));

            px(cx + dx, ty, 1, 2, P.moss[1]);
            if (dx < 0) px(cx + dx, ty, 1, 1, P.moss[0]);
        }
    };

    // 고사리 (가운데에서 양옆으로 휘는 잎줄기 + 작은 잎)
    const fern = (x, y, size, seed) =>
    {
        const bx = L(x);
        const by = L(y);

        for (let f = 0; f < 5; f++)
        {
            const ang = -Math.PI / 2 + (f - 2) * 0.55 + (rnd(seed + f) - 0.5) * 0.2;
            const len = size * (f === 2 ? 1 : 0.75 + rnd(seed + f * 3) * 0.2);

            for (let t = 0; t < len; t++)
            {
                const droop = (t / len) ** 2 * 3 * Math.sign(f - 2 || 0.01);
                const fx = bx + Math.cos(ang) * t + droop;
                const fy = by + Math.sin(ang) * t + (t / len) ** 2 * 2;
                const col = t < len * 0.3 ? P.fern[2] : P.fern[1];

                px(fx, fy, 1, 1, col);
                if (t % 2 === 0 && t > 1)
                {
                    px(fx - 1, fy, 1, 1, P.fern[0]);
                    px(fx + 1, fy + 1, 1, 1, P.fern[2]);
                }
            }
        }
    };

    // 뒤 땅 → 뒷줄 나무 → 앞 땅 → 앞줄 나무
    const back = spots.filter((s) => s.row === 0);
    const front = spots.filter((s) => s.row === 1);

    ground(grounds[0], grounds[1] - grounds[0], 3);
    back.forEach((s, i) => tree(s, i + 1));
    ground(grounds[1], h - grounds[1], 11);
    front.forEach((s, i) => tree(s, i + 20));

    // 바위·고사리: 나무 사이 빈 곳에
    const gaps = (row, gy, seed) =>
    {
        for (let i = 0; i < row.length - 1; i++)
        {
            const mx = (row[i].x + row[i + 1].x) / 2;

            if (rnd(seed + i) < 0.45) rock(mx + (rnd(seed + i * 7) - 0.5) * 30, gy + 2, 3 + Math.floor(rnd(seed + i * 3) * 2), seed + i * 11);
            else fern(mx, gy + 2, 6 + Math.floor(rnd(seed + i * 5) * 3), seed + i * 13);
        }
        // 양 끝에도
        fern(row[0].x - 70, gy + 2, 7, seed + 90);
        if (rnd(seed + 99) < 0.6) rock(row[row.length - 1].x + 70, gy + 2, 4, seed + 77);
    };

    if (back.length) gaps(back, grounds[0], 5);
    if (front.length) gaps(front, grounds[1], 41);

    if (scene.textures.exists(key)) scene.textures.remove(key);
    scene.textures.addCanvas(key, cv);

    return key;
}

// 늘어진 덩굴 한 줄기 (위가 매달린 곳). len = 그림 픽셀 길이. 텍스처 key를 돌려준다
export function ensureVine (scene, len, seed)
{
    const key = `forest-vine-${len}-${seed}`;

    if (scene.textures.exists(key)) return key;
    const cv = document.createElement('canvas');

    cv.width = 7;
    cv.height = len + 2;
    const g = cv.getContext('2d');
    const px = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };

    for (let y = 0; y < len; y++)
    {
        const x = 3 + Math.round(Math.sin(y * 0.35 + seed) * 1.2);

        px(x, y, P.leaf[2]);
        // 잎: 3칸마다 좌우 번갈아
        if (y % 3 === 1)
        {
            const d = (Math.floor(y / 3) + seed) % 2 ? 1 : -1;

            px(x + d, y, P.leaf[1]);
            px(x + d * 2, y, P.leaf[1]);
            px(x + d, y - 1, P.leaf[0]);
            px(x + d * 2, y + 1, P.leaf[2]);
        }
    }
    // 끝 잎
    px(3, len, P.leaf[1]);
    px(2, len, P.leaf[0]);
    px(4, len + 1, P.leaf[2]);
    scene.textures.addCanvas(key, cv);

    return key;
}

// 둥지 버튼 아이콘 (20×20, 다른 둥지 버튼과 같은 붓: 명암 3단계 + 같은 계열 어두운 외곽선): 나무 한 그루 + 고사리
export function ensureForestIcon (scene)
{
    const key = 'nb-forest';

    if (scene.textures.exists(key)) return key;
    const cv = document.createElement('canvas');

    cv.width = 20;
    cv.height = 20;
    const g = cv.getContext('2d');
    const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const OL = '#25391f'; // 잎 외곽선
    const BO = '#3a2a1c'; // 줄기 외곽선

    // 나무 지붕 (둥근 잎 덩어리)
    px(5, 1, 10, 1, OL); px(3, 2, 14, 1, OL); px(2, 3, 16, 6, OL); px(3, 9, 14, 1, OL); px(5, 10, 10, 1, OL);
    px(5, 2, 10, 1, P.leaf[1]); px(3, 3, 14, 6, P.leaf[1]); px(5, 9, 10, 1, P.leaf[1]);
    px(4, 3, 6, 2, P.leaf[0]); px(5, 2, 4, 1, P.leaf[0]);
    px(11, 7, 6, 2, P.leaf[2]); px(6, 9, 8, 1, P.leaf[2]);
    // 줄기
    px(8, 10, 4, 8, BO);
    px(9, 10, 2, 8, P.bark[1]); px(9, 10, 1, 8, P.bark[0]);
    // 땅 + 고사리
    px(1, 17, 18, 2, '#2c3a1e'); px(2, 17, 16, 1, P.moss[1]); px(2, 17, 5, 1, P.moss[0]);
    px(14, 13, 1, 4, P.fern[2]); px(13, 14, 1, 1, P.fern[0]); px(15, 14, 1, 1, P.fern[1]); px(12, 15, 1, 1, P.fern[0]); px(16, 15, 1, 1, P.fern[1]);
    px(4, 14, 1, 3, P.fern[2]); px(3, 15, 1, 1, P.fern[0]); px(5, 15, 1, 1, P.fern[1]);
    scene.textures.addCanvas(key, cv);

    return key;
}
