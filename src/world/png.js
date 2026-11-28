const table = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let n = i;
  for (let j = 0; j < 8; j++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  table[i] = n;
}
// 一次处理八个字节，校验 100 m 地表图时无需逐字节串行查表。
const slices = [table];
for (let page = 1; page < 8; page++) {
  const next = new Uint32Array(256),
    previous = slices[page - 1];
  for (let i = 0; i < 256; i++) next[i] = table[previous[i] & 255] ^ (previous[i] >>> 8);
  slices.push(next);
}
export function crcPart(crc, bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let i = 0;
  for (; i + 8 <= bytes.length; i += 8) {
    const a = crc ^ view.getUint32(i, true),
      b = view.getUint32(i + 4, true);
    crc =
      slices[7][a & 255] ^
      slices[6][(a >>> 8) & 255] ^
      slices[5][(a >>> 16) & 255] ^
      slices[4][a >>> 24] ^
      slices[3][b & 255] ^
      slices[2][(b >>> 8) & 255] ^
      slices[1][(b >>> 16) & 255] ^
      table[b >>> 24];
  }
  for (; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
  return crc;
}

export async function loadImage(file) {
  const image = new Image();
  return new Promise((resolve, reject) => {
    image.onload = () => {
      if (image.decode) image.decode().then(() => resolve(image), reject);
      else resolve(image);
    };
    image.onerror = () => reject(Error('无法读取 ' + file.name));
    image.src = './data/' + file.name;
  });
}
// 从已经加载的图像裁出本瓦片，避免原生 canvas 为每一小块重新展开整个图集。
export function* cropTile(file, image) {
  return createImageBitmap(image, file.sx, file.sy, file.w, file.h);
}
// 直接读取解码后的 RGBA，避免地形图首次经二维画布绘制时发生同步色彩转换。
export function* copyPixels(file, image, cropped = false, scratch) {
  const frame = new VideoFrame(image, { timestamp: 0 });
  try {
    const format = frame.format;
    if (!['BGRX', 'BGRA', 'RGBX', 'RGBA'].includes(format)) return null;
    // 创建 VideoFrame 和读回像素各自都可能用完本帧的生成预算。
    yield;
    const length = file.w * file.h * 4;
    const data = scratch ? scratch.subarray(0, length) : new Uint8Array(length);
    const rect = { x: cropped ? 0 : file.sx || 0, y: cropped ? 0 : file.sy || 0, width: file.w, height: file.h };
    const layout = [{ offset: 0, stride: file.w * 4 }];
    return frame.copyTo(data, { rect, layout }).then(() => ({ data, format }));
  } finally {
    frame.close();
  }
}
const readers = [];
export function* pixelRows(file, image, times, cropped, native) {
  if (native) {
    const bgr = native.format[0] === 'B', opaque = native.format[3] === 'X';
    for (let y = 0; y < file.h; y += 6) {
      const row = native.data.subarray(y * file.w * 4, (y + 6) * file.w * 4);
      for (let i = 0; i < row.length; i += 4) {
        if (bgr) {
          const blue = row[i];
          row[i] = row[i + 2];
          row[i + 2] = blue;
        }
        if (opaque) row[i + 3] = 255;
      }
      yield row;
    }
    return;
  }
  const ctx =
    readers.pop() ||
    document.createElement('canvas').getContext('2d', { willReadFrequently: true, alpha: false });
  const canvas = ctx.canvas;
  if (canvas.width !== file.w) canvas.width = file.w;
  if (canvas.height !== 6) canvas.height = 6;

  for (let y = 0; y < file.h; y += 6) {
    const h = Math.min(6, file.h - y);
    const begin = performance.now();
    ctx.drawImage(
      image,
      cropped ? 0 : file.sx || 0,
      (cropped ? 0 : file.sy || 0) + y,
      file.w,
      h,
      0,
      0,
      file.w,
      h,
    );
    const row = ctx.getImageData(0, 0, file.w, h).data;
    const afterRead = performance.now();
    if (afterRead - begin > (times.read || 0)) {
      times.read = afterRead - begin;
      times.file = file.name;
      times.row = y;
    }
    yield row;
  }
  readers.push(ctx);
}

export function* readPixels(file, image, consume, times, cropped, bytes) {
  let y = 0, crc = -1;
  for (const row of pixelRows(file, image, times, cropped, bytes)) {
    yield;
    consume(row, y);
    crc = crcPart(crc, row);
    y += 6;
    yield;
  }
  return ~crc >>> 0 === file.pixelsCRC;
}
