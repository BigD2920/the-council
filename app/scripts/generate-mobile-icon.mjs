// Generates a 512x512 RGBA PNG icon for Android/iOS builds with zero external npm dependencies.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { deflateSync } from "node:zlib";

const size = 512;
const raw = Buffer.alloc((size * 4 + 1) * size);

const insideRoundRect = (x, y, left, top, right, bottom, radius) => {
  if (x < left || x >= right || y < top || y >= bottom) return false;
  const cx = x < left + radius ? left + radius : x >= right - radius ? right - radius - 1 : x;
  const cy = y < top + radius ? top + radius : y >= bottom - radius ? bottom - radius - 1 : y;
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
};

const setPixel = (x, y, r, g, b, a = 255) => {
  if (x < 0 || y < 0 || x >= size || y >= size) return;
  const off = y * (size * 4 + 1) + 1 + x * 4;
  raw[off] = r; raw[off + 1] = g; raw[off + 2] = b; raw[off + 3] = a;
};

for (let y = 0; y < size; y++) {
  raw[y * (size * 4 + 1)] = 0; // filter byte
  for (let x = 0; x < size; x++) {
    if (insideRoundRect(x, y, 16, 16, 496, 496, 96)) {
      setPixel(x, y, 26, 30, 50, 255);
      if (!insideRoundRect(x, y, 40, 40, 472, 472, 78)) {
        setPixel(x, y, 148, 134, 255, 255);
      }
    }
  }
}
// Minimal crown emblem matching the desktop icon.
for (const [l, t, r, b] of [[96, 144, 168, 260], [184, 96, 256, 260], [272, 96, 344, 260], [360, 144, 424, 260]]) {
  for (let y = t; y < b; y++) for (let x = l; x < r; x++) if (insideRoundRect(x, y, l, t, r, b, 16)) setPixel(x, y, 190, 180, 255, 255);
}
for (let y = 296; y < 420; y++) for (let x = 148; x < 364; x++) if (insideRoundRect(x, y, 148, 296, 364, 420, 24)) setPixel(x, y, 190, 180, 255, 255);
for (let y = 328; y < 420; y++) for (let x = 180; x < 332; x++) if (insideRoundRect(x, y, 180, 328, 332, 420, 16)) setPixel(x, y, 26, 30, 50, 255);

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  crcTable[n] = c >>> 0;
}
const crc32 = buf => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const t = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
};

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw)),
  chunk("IEND", Buffer.alloc(0)),
]);

import { fileURLToPath } from "node:url";

const output = fileURLToPath(new URL("../src-tauri/icons/icon.png", import.meta.url));
await mkdir(dirname(output), { recursive: true });
await writeFile(output, png);
console.log(`Generated ${output} (${png.length} bytes)`);
