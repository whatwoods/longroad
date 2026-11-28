import patches from '../generated/relief.json';
import { loadImage, copyPixels, pixelRows } from './png.js';
import { DataTexture, RGFormat, FloatType, NearestFilter, Vector4 } from 'three';

export const reliefSegments = size => size > 145 ? 208 : size > 65 ? 144 : 64;

export class LocalRelief {
  constructor(geo) {
    this.geo = geo;
    this.coastal = { value: false };
    this.region = { value: new Vector4(0, 0, 0, 10) };
    this.texture = new DataTexture(new Float32Array(2), 1, 1, RGFormat, FloatType);
    this.texture.magFilter = this.texture.minFilter = NearestFilter;
    this.texture.needsUpdate = true;
  }
  stream(x, y) {
    const key = Math.floor(x / 512) + 8192 * Math.floor(y / 512);
    if (key === this.cell) return;
    this.cell = key;
    let patch,
      nearest = Infinity;
    for (const p of patches) {
      const reach = p.reach ?? (p.name === 'vestrahorn' ? 4800 : 1600);
      const half = (p.size - 1) * (p.step ?? 10) * 0.5;
      const distance = Math.hypot(
        Math.max(0, Math.abs(x - p.x - half) - half),
        Math.max(0, Math.abs(y - p.y - half) - half),
      );
      if (distance < reach && distance < nearest) {
        patch = p;
        nearest = distance;
      }
    }
    if (patch === this.wanted) return;
    this.wanted = patch;
    this.region.value.z = 0;
    this.active = null;
    this.coastal.value = false;
    this.geo.version++;
    if (!patch) return;
    const file = { name: 'relief-' + patch.name + '.png', w: patch.size, h: patch.size };
    const request = Symbol(file.name);
    this.geo.pending.add(request);
    loadImage(file)
      .then(async (image) => {
        if (this.wanted !== patch) return;
        const bytes = typeof VideoFrame === 'function'
          ? await this.geo.jobs.add(copyPixels(file, image), 2, 'relief')
          : null;
        return this.geo.jobs.add(this.install(patch, file, image, bytes), 2, 'relief');
      })
      .catch((e) => {
        this.geo.failed.set(file.name, e.message);
        console.error(e);
      })
      .finally(() => this.geo.pending.delete(request));
  }
  *install(p, file, image, bytes) {
    if (this.wanted !== p) return;
    const data = new Float32Array(p.size * p.size * 2);
    let out = 0;
    // 与基础高程共用分行读取，驾驶中切换崖壁补丁时每批交还帧预算。
    for (const pixels of pixelRows(file, image, this.geo.pixelSlices, false, bytes)) {
      if (this.wanted !== p) return;
      for (let i = 0; i < pixels.length; i += 4) {
        data[out++] = (pixels[i] * 256 + pixels[i + 1]) * 0.1;
        data[out++] = pixels[i + 2] - 128;
      }
      yield;
    }
    if (this.wanted !== p) return;
    this.active = p;
    this.coastal.value = p.coastal;
    this.data = data;
    this.texture.dispose();
    this.texture.image = { data, width: p.size, height: p.size };
    this.texture.needsUpdate = true;
    this.region.value.set(p.x, p.y, p.size, p.step ?? 10);
    this.geo.version++;
  }
  sample(x, y, h, channel = 0) {
    const p = this.active;
    if (!p) return h;
    const step = p.step ?? 10;
    const u = (x - p.x) / step,
      v = (y - p.y) / step,
      end = p.size - 1;
    const edge = Math.min(u, v, end - u, end - v);
    if (edge <= 0) return h;
    const ix = Math.floor(u),
      iy = Math.floor(v),
      k = (ix + iy * p.size) * 2 + channel,
      d = this.data;
    const a = u - ix,
      b = v - iy,
      w = Math.min(1, edge / 6);
    const value =
      (d[k] * (1 - a) + d[k + 2] * a) * (1 - b) +
      (d[k + p.size * 2] * (1 - a) + d[k + p.size * 2 + 2] * a) * b;
    return h + (value - h) * w * w * (3 - 2 * w);
  }
}
