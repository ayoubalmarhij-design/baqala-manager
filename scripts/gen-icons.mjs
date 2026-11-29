// توليد أيقونات PNG بدون أي مكتبات خارجية
import zlib from 'node:zlib';
import fs from 'node:fs';

const SIZES = [192, 512];

function crc32(buf) {
  let c, table = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

// شكل الأيقونة: مربع متدرج بلون البقالة + حقيبة بيضاء
function pixel(x, y, S) {
  const u = x / S;
  const v = y / S;

  const r = 0.22;
  const cx = Math.min(Math.max(u, r), 1 - r);
  const cy = Math.min(Math.max(v, r), 1 - r);
  const d = Math.hypot(u - cx, v - cy);
  if (d > r) return [0, 0, 0, 0];

  const t = Math.min(1, Math.max(0, (u + v) / 2));
  const bg = [
    Math.round(15 + (20 - 15) * t),
    Math.round(118 + (184 - 118) * t),
    Math.round(110 + (166 - 110) * t),
    255,
  ];

  const bx0 = 0.26, bx1 = 0.74, by0 = 0.40, by1 = 0.78;
  const bagR = 0.055;
  const inBagRect = (() => {
    if (u < bx0 || u > bx1 || v < by0 || v > by1) return false;
    const ccx = Math.min(Math.max(u, bx0 + bagR), bx1 - bagR);
    const ccy = Math.min(Math.max(v, by0 + bagR), by1 - bagR);
    return Math.hypot(u - ccx, v - ccy) <= bagR + 0.0001 || (u >= bx0 + bagR && u <= bx1 - bagR) || (v >= by0 + bagR && v <= by1 - bagR);
  })();

  const hx = u - 0.5;
  const hy = v - by0;
  const hd = Math.hypot(hx, hy);
  const inHandle = hy < 0 && hd > 0.115 && hd < 0.165 && Math.abs(hx) < 0.115;

  if (inBagRect || inHandle) {
    const stripe = u > 0.395 && u < 0.425 || u > 0.485 && u < 0.515 || u > 0.575 && u < 0.605;
    if (inBagRect && stripe && v > by0 + 0.08 && v < by1 - 0.08) return [235, 250, 247, 255];
    return [255, 255, 255, 255];
  }

  return bg;
}

function makePng(S) {
  const ss = 3;
  const raw = Buffer.alloc((S * 4 + 1) * S);
  let p = 0;
  for (let y = 0; y < S; y++) {
    raw[p++] = 0;
    for (let x = 0; x < S; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const c = pixel(x + (sx + 0.5) / ss, y + (sy + 0.5) / ss, S);
          r += c[0] * c[3];
          g += c[1] * c[3];
          b += c[2] * c[3];
          a += c[3];
        }
      }
      const n = ss * ss;
      if (a > 0) {
        raw[p++] = Math.round(r / a);
        raw[p++] = Math.round(g / a);
        raw[p++] = Math.round(b / a);
      } else {
        raw[p++] = 0;
        raw[p++] = 0;
        raw[p++] = 0;
      }
      raw[p++] = Math.round(a / n);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(S, 0);
  ihdr.writeUInt32BE(S, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const size of SIZES) {
  const out = `public/icons/icon-${size}.png`;
  fs.writeFileSync(out, makePng(size));
  console.log('wrote', out, fs.statSync(out).size, 'bytes');
}
