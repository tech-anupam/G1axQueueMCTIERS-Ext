import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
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

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function roundedBoxDist(px, py, cx, cy, halfW, halfH, r) {
  const qx = Math.abs(px - cx) - halfW + r;
  const qy = Math.abs(py - cy) - halfH + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function segmentDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq)) : 0;
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function blendPixel(buf, idx, r, g, b, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  if (a <= 0) return;
  const inv = 1 - a;
  const dstA = buf[idx + 3] / 255;
  const outA = a + dstA * inv;
  if (outA <= 0) return;
  buf[idx] = Math.round((r * a + buf[idx] * dstA * inv) / outA);
  buf[idx + 1] = Math.round((g * a + buf[idx + 1] * dstA * inv) / outA);
  buf[idx + 2] = Math.round((b * a + buf[idx + 2] * dstA * inv) / outA);
  buf[idx + 3] = Math.round(outA * 255);
}

function renderIcon(size, grayscale = false) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const half = size * 0.47;
  const radius = size * 0.25;
  const aa = 0.85;

  // 8 crisp radial burst rays matching BrandMark.tsx
  const rayCount = 8;
  const innerR = size * 0.185;
  const outerR = size * 0.36;
  const rayHalfThick = size * 0.041;

  // Colors: soft lavender-white tile + deep indigo sunburst + subtle coral center dot
  const bgR = grayscale ? 236 : 244;
  const bgG = grayscale ? 236 : 244;
  const bgB = grayscale ? 238 : 248;
  const borderR = grayscale ? 204 : 216;
  const borderG = grayscale ? 204 : 214;
  const borderB = grayscale ? 208 : 232;
  const markR = grayscale ? 140 : 78;
  const markG = grayscale ? 142 : 70;
  const markB = grayscale ? 150 : 220;
  const coreR = grayscale ? 168 : 200;
  const coreG = grayscale ? 170 : 75;
  const coreB = grayscale ? 176 : 47;

  const samples = size <= 32 ? 3 : 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let accR = 0;
      let accG = 0;
      let accB = 0;
      let accA = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const px = x + (sx + 0.5) / samples;
          const py = y + (sy + 0.5) / samples;
          const tileDist = roundedBoxDist(px, py, cx, cy, half, half, radius);
          if (tileDist > aa) continue;

          const tileAlpha = Math.max(0, Math.min(1, 0.5 - tileDist / (aa * 1.1)));
          let pr = bgR;
          let pg = bgG;
          let pb = bgB;
          if (tileDist > -size * 0.03) {
            const bt = Math.max(0, Math.min(1, (tileDist + size * 0.03) / (size * 0.03)));
            pr = bgR + (borderR - bgR) * bt;
            pg = bgG + (borderG - bgG) * bt;
            pb = bgB + (borderB - bgB) * bt;
          }

          let minRayDist = 9999;
          for (let i = 0; i < rayCount; i++) {
            const angle = (i / rayCount) * Math.PI * 2 - Math.PI / 2;
            const ax = cx + Math.cos(angle) * innerR;
            const ay = cy + Math.sin(angle) * innerR;
            const bx = cx + Math.cos(angle) * outerR;
            const by = cy + Math.sin(angle) * outerR;
            const d = segmentDist(px, py, ax, ay, bx, by) - rayHalfThick;
            if (d < minRayDist) minRayDist = d;
          }

          if (minRayDist < 0.6) {
            const ra = Math.max(0, Math.min(1, 0.5 - minRayDist));
            pr = pr * (1 - ra) + markR * ra;
            pg = pg * (1 - ra) + markG * ra;
            pb = pb * (1 - ra) + markB * ra;
          }

          const coreDist = Math.hypot(px - cx, py - cy) - size * 0.072;
          if (coreDist < 0.6) {
            const ca = Math.max(0, Math.min(1, 0.5 - coreDist));
            pr = pr * (1 - ca) + coreR * ca;
            pg = pg * (1 - ca) + coreG * ca;
            pb = pb * (1 - ca) + coreB * ca;
          }

          accR += pr * tileAlpha;
          accG += pg * tileAlpha;
          accB += pb * tileAlpha;
          accA += tileAlpha;
        }
      }
      const total = samples * samples;
      const idx = (y * size + x) * 4;
      if (accA > 0) {
        buf[idx] = Math.round(accR / accA);
        buf[idx + 1] = Math.round(accG / accA);
        buf[idx + 2] = Math.round(accB / accA);
        buf[idx + 3] = Math.round((accA / total) * 255);
      }
    }
  }

  return encodePng(size, size, buf);
}

for (const size of [16, 32, 48, 128]) {
  const colorTarget = path.join(outDir, `icon-${size}.png`);
  fs.writeFileSync(colorTarget, renderIcon(size, false));
  console.log(`Generated ${path.relative(process.cwd(), colorTarget)}`);

  const grayTarget = path.join(outDir, `icon-gray-${size}.png`);
  fs.writeFileSync(grayTarget, renderIcon(size, true));
  console.log(`Generated ${path.relative(process.cwd(), grayTarget)}`);
}
