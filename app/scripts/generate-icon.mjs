import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const size = 64;
const pixels = Buffer.alloc(size * size * 4);
const insideRoundRect = (x, y, left, top, right, bottom, radius) => {
  if (x < left || x >= right || y < top || y >= bottom) return false;
  const cx = x < left + radius ? left + radius : x >= right - radius ? right - radius - 1 : x;
  const cy = y < top + radius ? top + radius : y >= bottom - radius ? bottom - radius - 1 : y;
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
};
const set = (x, y, color) => {
  if (x < 0 || y < 0 || x >= size || y >= size) return;
  const offset = (y * size + x) * 4;
  pixels[offset] = color[2]; pixels[offset + 1] = color[1];
  pixels[offset + 2] = color[0]; pixels[offset + 3] = color[3];
};
for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
  if (insideRoundRect(x, y, 2, 2, 62, 62, 12)) set(x, y, [37, 39, 62, 255]);
  if (insideRoundRect(x, y, 2, 2, 62, 62, 12) && !insideRoundRect(x, y, 5, 5, 59, 59, 10)) set(x, y, [153, 140, 255, 255]);
}
for (const [left, top, right, bottom] of [[12,18,21,32],[23,12,32,32],[34,12,43,32],[45,18,53,32]]) {
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) if (insideRoundRect(x,y,left,top,right,bottom,2)) set(x,y,[185,176,255,255]);
}
for (let y = 37; y < 53; y++) for (let x = 19; x < 45; x++) if (insideRoundRect(x,y,19,37,45,53,3)) set(x,y,[185,176,255,255]);
for (let y = 41; y < 53; y++) for (let x = 23; x < 41; x++) if (insideRoundRect(x,y,23,41,41,53,2)) set(x,y,[37,39,62,255]);

const header = Buffer.alloc(40);
header.writeUInt32LE(40, 0); header.writeInt32LE(size, 4); header.writeInt32LE(size * 2, 8);
header.writeUInt16LE(1, 12); header.writeUInt16LE(32, 14); header.writeUInt32LE(0, 16);
header.writeUInt32LE(pixels.length, 20); header.writeInt32LE(0, 24); header.writeInt32LE(0, 28);
header.writeUInt32LE(0, 32); header.writeUInt32LE(0, 36);
const mask = Buffer.alloc(Math.ceil(size / 32) * 4 * size);
const image = Buffer.concat([header, pixels, mask]);
const directory = Buffer.alloc(22);
directory.writeUInt16LE(0, 0); directory.writeUInt16LE(1, 2); directory.writeUInt16LE(1, 4);
directory.writeUInt8(size, 6); directory.writeUInt8(size, 7); directory.writeUInt8(0, 8); directory.writeUInt8(0, 9);
directory.writeUInt16LE(1, 10); directory.writeUInt16LE(32, 12);
directory.writeUInt32LE(image.length, 14); directory.writeUInt32LE(22, 18);
const output = resolve("src-tauri/icons/icon.ico");
await mkdir(dirname(output), { recursive: true });
await writeFile(output, Buffer.concat([directory, image]));
console.log(`Generated ${output}`);
