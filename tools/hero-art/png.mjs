// 아주 작은 PNG 저장기: 외부 패키지 없이 Node 기본 기능(zlib)만으로 RGBA 그림을 PNG 파일로 만든다.
import { deflateSync } from 'node:zlib';
import { Bitmap as PlainBitmap } from './bitmap.mjs';

const CRC = new Uint32Array(256).map((_, n) =>
{
    let c = n;

    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;

    return c >>> 0;
});

function crc32 (buf)
{
    let c = 0xffffffff;

    for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);

    return (c ^ 0xffffffff) >>> 0;
}

function chunk (type, data)
{
    const len = Buffer.alloc(4);
    const body = Buffer.concat([ Buffer.from(type, 'ascii'), data ]);
    const crc = Buffer.alloc(4);

    len.writeUInt32BE(data.length);
    crc.writeUInt32BE(crc32(body));

    return Buffer.concat([ len, body, crc ]);
}

// 그림 한 장: w×h, 칸마다 [r,g,b,a] (픽셀 다루기는 bitmap.mjs, 여기서는 PNG 저장만 더함)
export class Bitmap extends PlainBitmap
{
    toPNG ()
    {
        const raw = Buffer.alloc((this.w * 4 + 1) * this.h);

        for (let y = 0; y < this.h; y++)
        {
            raw[y * (this.w * 4 + 1)] = 0;
            Buffer.from(this.data.buffer, y * this.w * 4, this.w * 4).copy(raw, y * (this.w * 4 + 1) + 1);
        }

        const ihdr = Buffer.alloc(13);

        ihdr.writeUInt32BE(this.w, 0);
        ihdr.writeUInt32BE(this.h, 4);
        ihdr[8] = 8;
        ihdr[9] = 6;

        return Buffer.concat([
            Buffer.from([ 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a ]),
            chunk('IHDR', ihdr),
            chunk('IDAT', deflateSync(raw, { level: 9 })),
            chunk('IEND', Buffer.alloc(0))
        ]);
    }
}
