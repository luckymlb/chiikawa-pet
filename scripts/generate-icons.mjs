import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function renderChiikawaIcon(size) {
  const rgba = Buffer.alloc(size * size * 4, 0);
  const cx = (size - 1) / 2;
  const cy = size * 0.56;
  const r = size * 0.34;

  function blend(x, y, red, green, blue, alpha) {
    if (x < 0 || y < 0 || x >= size || y >= size || alpha <= 0) return;
    const idx = (y * size + x) * 4;
    const sA = Math.min(1, alpha);
    const dA = rgba[idx + 3] / 255;
    const oA = sA + dA * (1 - sA);
    if (oA <= 0) return;
    rgba[idx] = Math.round((red * sA + rgba[idx] * dA * (1 - sA)) / oA);
    rgba[idx + 1] = Math.round((green * sA + rgba[idx + 1] * dA * (1 - sA)) / oA);
    rgba[idx + 2] = Math.round((blue * sA + rgba[idx + 2] * dA * (1 - sA)) / oA);
    rgba[idx + 3] = Math.round(oA * 255);
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x - cx) / r;
      const ny = (y - cy) / r;

      // Soft rounded pink-cream festive badge background
      const bgD = Math.hypot((x - cx) / (size * 0.45), (y - size * 0.5) / (size * 0.45));
      if (bgD <= 1.0) {
        const aa = Math.min(1, (1.0 - bgD) * size * 0.4);
        blend(x, y, 255, 232, 238, aa);
      }

      // Ears
      const earL = Math.hypot(nx + 0.65, ny + 0.84);
      const earR = Math.hypot(nx - 0.65, ny + 0.84);
      if (earL < 0.34 || earR < 0.34) {
        const ed = Math.min(earL, earR);
        const isStroke = ed > 0.25;
        blend(x, y, isStroke ? 58 : 255, isStroke ? 45 : 253, isStroke ? 43 : 249, 1);
      }

      // Round Chiikawa face
      const faceD = Math.hypot(nx / 1.06, ny / 0.96);
      if (faceD <= 1.04) {
        const isStroke = faceD > 0.94;
        const aa = Math.min(1, (1.04 - faceD) * r * 0.8);
        blend(x, y, isStroke ? 58 : 255, isStroke ? 45 : 253, isStroke ? 43 : 249, aa);
      }

      // Rosy oval blush cheeks
      const blushL = Math.hypot((nx + 0.56) / 0.24, (ny - 0.16) / 0.14);
      const blushR = Math.hypot((nx - 0.56) / 0.24, (ny - 0.16) / 0.14);
      if (blushL < 1 || blushR < 1) {
        blend(x, y, 255, 163, 180, 0.75);
      }

      // Cute dot eyes
      const eyeL = Math.hypot((nx + 0.34) / 0.11, (ny + 0.05) / 0.14);
      const eyeR = Math.hypot((nx - 0.34) / 0.11, (ny + 0.05) / 0.14);
      if (eyeL < 1 || eyeR < 1) {
        blend(x, y, 58, 45, 43, 1);
      }

      // Red Santa Hat on top!
      if (ny < -0.62 && ny > -1.42) {
        const t = (ny + 1.42) / 0.8;
        if (Math.abs(nx - 0.08 * (1 - t)) < 0.15 + t * 0.62) {
          blend(x, y, 217, 61, 78, 1);
        }
      }
      // White Santa hat brim
      if (Math.abs(ny + 0.68) < 0.14 && Math.abs(nx) < 0.78) {
        blend(x, y, 255, 250, 244, 1);
      }
      // Santa hat pom-pom
      if (Math.hypot(nx - 0.55, ny + 1.15) < 0.2) {
        blend(x, y, 255, 252, 248, 1);
      }
    }
  }

  return encodePNG(size, size, rgba);
}

function encodeICO(pngBuffers, sizes) {
  const count = pngBuffers.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);
  const entries = [];
  let offset = 6 + count * 16;
  for (let i = 0; i < count; i++) {
    const s = sizes[i];
    const buf = pngBuffers[i];
    const entry = Buffer.alloc(16);
    entry[0] = s >= 256 ? 0 : s;
    entry[1] = s >= 256 ? 0 : s;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(buf.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += buf.length;
  }
  return Buffer.concat([header, ...entries, ...pngBuffers]);
}

const outDir = path.resolve('src-tauri/icons');
fs.mkdirSync(outDir, { recursive: true });
const p32 = renderChiikawaIcon(32);
const p64 = renderChiikawaIcon(64);
const p128 = renderChiikawaIcon(128);
const p256 = renderChiikawaIcon(256);

fs.writeFileSync(path.join(outDir, '32x32.png'), p32);
fs.writeFileSync(path.join(outDir, '128x128.png'), p128);
fs.writeFileSync(path.join(outDir, '128x128@2x.png'), p256);
fs.writeFileSync(path.join(outDir, 'icon.png'), p256);
fs.writeFileSync(path.join(outDir, 'icon.ico'), encodeICO([p32, p64, p128, p256], [32, 64, 128, 256]));
console.log('Generated Chiikawa Tauri 2 icons in', outDir);
