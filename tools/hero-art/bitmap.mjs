// 그림 한 장(RGBA 픽셀 배열). Node 기능을 쓰지 않아 게임(브라우저) 안에서도 그대로 쓴다(개체 무늬 크레, src/game/art/creArt.js).
// PNG 파일로 저장하는 기능은 png.mjs의 Bitmap(이 클래스를 이어받음)에 있다.
export class Bitmap
{
    constructor (w, h)
    {
        this.w = w;
        this.h = h;
        this.data = new Uint8Array(w * h * 4);
    }

    set (x, y, rgba)
    {
        if (x < 0 || y < 0 || x >= this.w || y >= this.h || !rgba) return;
        const i = (y * this.w + x) * 4;

        this.data.set(rgba.length === 4 ? rgba : [ ...rgba, 255 ], i);
    }

    fill (x, y, w, h, rgba)
    {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, rgba);
    }

    // 다른 그림을 (x, y)에 sc배로 붙이기 (빈칸은 건너뜀)
    blit (src, x, y, sc = 1)
    {
        for (let j = 0; j < src.h; j++)
        {
            for (let i = 0; i < src.w; i++)
            {
                const k = (j * src.w + i) * 4;

                if (src.data[k + 3]) this.fill(x + i * sc, y + j * sc, sc, sc, [ ...src.data.subarray(k, k + 4) ]);
            }
        }
    }
}
