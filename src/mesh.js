import * as THREE from 'three';

// 把很多小几何体攒成一个带顶点色的网格。所有现代年代的程序化模型都走这里。
const v = new THREE.Vector3(), nm = new THREE.Matrix3(), ORDER = [0, 2, 1];
export class Acc {
  constructor() { this.p = []; this.n = []; this.c = []; }
  // geo 可带 color 属性（与 col 相乘）；m = 变换矩阵；flip = 关于 x = 0 镜像
  add(geo, col = [1, 1, 1], m = null, flip = false) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color;
    if (m) nm.getNormalMatrix(m);
    for (let k = 0; k < P.count; k++) {
      const i = flip ? k - (k % 3) + ORDER[k % 3] : k;
      v.fromBufferAttribute(P, i); if (m) v.applyMatrix4(m);
      this.p.push(flip ? -v.x : v.x, v.y, v.z);
      v.fromBufferAttribute(N, i); if (m) v.applyMatrix3(nm).normalize();
      this.n.push(flip ? -v.x : v.x, v.y, v.z);
      if (C) this.c.push(C.getX(i) * col[0], C.getY(i) * col[1], C.getZ(i) * col[2]); else this.c.push(col[0], col[1], col[2]);
    }
    return this;
  }
  // 三个顶点 {p:[x,y,z], n:[x,y,z]}
  tri(a, b, c, col) {
    for (const q of [a, b, c]) { this.p.push(q.p[0], q.p[1], q.p[2]); this.n.push(q.n[0], q.n[1], q.n[2]); this.c.push(col[0], col[1], col[2]); }
  }
  get empty() { return this.p.length === 0; }
  *buildSteps() {
    const geometry = new THREE.BufferGeometry();
    for (const [name, source] of [['position', this.p], ['normal', this.n], ['color', this.c]]) {
      const data = new Float32Array(source.length);
      for (let i = 0; i < source.length; i += 2048) {
        const end = Math.min(source.length, i + 2048);
        for (let j = i; j < end; j++) data[j] = source[j];
        yield;
      }
      geometry.setAttribute(name, new THREE.BufferAttribute(data, 3));
    }
    return geometry;
  }
  build() {
    const steps = this.buildSteps();
    let result;
    do { result = steps.next(); } while (!result.done);
    return result.value;
  }
}

export const T4 = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
