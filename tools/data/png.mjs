import { deflateSync, crc32 } from 'node:zlib';
import { palette } from '../../src/world/classes.js';

function chunk(type, data) {
  const buf = Buffer.alloc(data.length + 12);
  buf.writeUInt32BE(data.length);
  buf.write(type, 4);
  data.copy(buf, 8);
  buf.writeUInt32BE(crc32(buf.subarray(4, -4)), buf.length - 4);
  return buf;
}

export function png(data, w, h, mode) {
  const rgb = mode === 'rgb',
    indexed = mode === 'palette',
    stride = rgb ? 3 : 1;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w);
  header.writeUInt32BE(h, 4);
  header[8] = indexed ? 4 : 8;
  header[9] = rgb ? 2 : indexed ? 3 : 0;
  const rowBytes = indexed ? Math.ceil(w / 2) : w * stride;
  const rows = Buffer.alloc((rowBytes + 1) * h),
    pixels = Buffer.alloc(w * h * 4);
  let previous = Buffer.alloc(rowBytes),
    row = Buffer.alloc(rowBytes);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x,
        v = data[p * stride];
      if (indexed) {
        if (x % 2) row[x >> 1] |= v;
        else row[x >> 1] = v << 4;
      } else for (let k = 0; k < stride; k++) row[x * stride + k] = data[p * stride + k];
      const col = indexed ? palette[v] : rgb ? data.subarray(p * 3, p * 3 + 3) : [v, v, v];
      pixels[p * 4] = col[0];
      pixels[p * 4 + 1] = col[1];
      pixels[p * 4 + 2] = col[2];
      pixels[p * 4 + 3] = 255;
    }
    const out = y * (rowBytes + 1);
    let best = Infinity;
    for (const filter of mode === 'raw' ? [0] : indexed ? [0, 2] : [0, 1, 2, 4]) {
      const bytes = Buffer.allocUnsafe(rowBytes);
      let cost = 0;
      for (let i = 0; i < rowBytes; i++) {
        const a = i >= stride ? row[i - stride] : 0,
          b = previous[i],
          c = i >= stride ? previous[i - stride] : 0;
        const p = a + b - c,
          da = Math.abs(p - a),
          db = Math.abs(p - b),
          dc = Math.abs(p - c);
        const pred =
          filter === 0
            ? 0
            : filter === 1
              ? a
              : filter === 2
                ? b
                : da <= db && da <= dc
                  ? a
                  : db <= dc
                    ? b
                    : c;
        const d = (row[i] - pred) & 255;
        bytes[i] = d;
        cost += Math.min(d, 256 - d);
      }
      if (cost < best) {
        best = cost;
        rows[out] = filter;
        bytes.copy(rows, out + 1);
      }
    }
    [row, previous] = [previous, row];
  }
  const chunks = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header)];
  if (indexed) chunks.push(chunk('PLTE', Buffer.from(palette.flat())));
  chunks.push(chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0)));
  return { bytes: Buffer.concat(chunks), pixelsCRC: crc32(pixels) };
}
