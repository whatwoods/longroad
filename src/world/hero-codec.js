// 与 GT 赛车 car/meshcodec.py 共用索引预测和八面体法线编码。
const DIGIT = new Int8Array(128).fill(-1);
'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.split('').forEach((c, i) => {
  DIGIT[c.charCodeAt(0)] = i;
});

// 烘焙地标按文件同步解码，临时数组可以在下一处温泉或地标复用。
let values = new Int32Array(0), topology = new Int32Array(0), edges = new Int32Array(0);
let quantized = new Float64Array(0);
function readVlq(s, n) {
  if (values.length < n) values = new Int32Array(n);
  const out = values;
  let k = 0;
  let v = 0;
  let shift = 0;
  for (let i = 0; i < s.length; i++) {
    const d = DIGIT[s.charCodeAt(i)];
    v += (d & 31) * Math.pow(2, shift);
    if (d & 32) {
      shift += 5;
    } else {
      out[k++] = v;
      v = 0;
      shift = 0;
    }
  }
  if (k !== n) throw new Error('car mesh: stream length ' + k + ' != ' + n);
  return out;
}

const unzig = (z) => (z & 1 ? -(z + 1) / 2 : z / 2);

export function decodeArrays(r) {
  const nv = r.nv;
  const n = r.count;
  const comps = 3 + 2 + (r.uvBits ? 2 : 0);
  const total = n + nv * comps + (r.tanBits ? 2 * nv : 0) + (r.mat ? nv : 0);
  const V = readVlq(r.z, total);
  let o = 0;

  const Index = nv > 65535 ? Uint32Array : Uint16Array;
  const index = new Index(n);
  if (topology.length < nv * 5) topology = new Int32Array(nv * 5);
  if (edges.length < n) edges = new Int32Array(n);
  if (quantized.length < nv * 3) quantized = new Float64Array(nv * 3);
  const heads = topology.subarray(0, nv), kind = topology.subarray(nv, 2 * nv);
  const pa = topology.subarray(2 * nv, 3 * nv), pb = topology.subarray(3 * nv, 4 * nv);
  const pc = topology.subarray(4 * nv, 5 * nv);
  const next = edges;
  heads.fill(-1);
  kind[0] = 0;
  let hw = 0;
  const t = [0, 0, 0];
  for (let i = 0; i < n; i += 3) {
    for (let j = 0; j < 3; j++) {
      const code = V[o++];
      let v;
      if (code === 0) {
        v = hw++;
        if (j === 2) {
          let edge = heads[t[0]];
          while (edge !== -1 && index[edge] !== t[1]) edge = next[edge];
          kind[v] = edge === -1 ? 2 : 3;
          pa[v] = t[0];
          pb[v] = t[1];
          if (edge !== -1) {
            const corner = edge % 3;
            pc[v] = index[edge - corner + (corner + 2) % 3];
          }
        } else if (j === 1) {
          kind[v] = 1;
          pa[v] = t[0];
        } else if (v > 0) {
          kind[v] = 1;
          pa[v] = v - 1;
        }
      } else {
        v = hw - code;
      }
      t[j] = v;
      index[i + j] = v;
    }
    // 用索引流里的三角形角号记录反向边，对顶点可由同一组三个角直接取得。
    for (let j = 0; j < 3; j++) {
      const from = t[(j + 1) % 3];
      next[i + j] = heads[from];
      heads[from] = i + j;
    }
  }
  if (hw !== nv) throw new Error('car mesh: vertex count mismatch');

  function predicted(k) {
    const q = quantized;
    for (let c = 0; c < k; c++) {
      for (let v = 0; v < nv; v++) {
        const i = v * k + c;
        let p = 0;
        const kd = kind[v];
        if (kd === 1) p = q[pa[v] * k + c];
        else if (kd === 2) p = Math.floor((q[pa[v] * k + c] + q[pb[v] * k + c]) / 2);
        else if (kd === 3) p = q[pa[v] * k + c] + q[pb[v] * k + c] - q[pc[v] * k + c];
        q[i] = p + unzig(V[o++]);
      }
    }
    return q;
  }

  const qp = predicted(3);
  const position = new Float32Array(nv * 3);
  for (let i = 0; i < nv * 3; i++) position[i] = r.org[i % 3] + qp[i] * r.step;

  const qn = predicted(2);
  const nm = (1 << r.norBits) - 1;
  const normal = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) {
    let x = (qn[v * 2] / nm) * 2 - 1;
    let y = (qn[v * 2 + 1] / nm) * 2 - 1;
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) {
      const ox = x;
      x = (1 - Math.abs(y)) * (ox >= 0 ? 1 : -1);
      y = (1 - Math.abs(ox)) * (y >= 0 ? 1 : -1);
    }
    const l = Math.sqrt(x * x + y * y + z * z);
    normal[v * 3] = x / l;
    normal[v * 3 + 1] = y / l;
    normal[v * 3 + 2] = z / l;
  }

  const out = { position, normal };
  if (r.uvBits) {
    const qu = predicted(2);
    const um = (1 << r.uvBits) - 1;
    const uv = new Float32Array(nv * 2);
    for (let i = 0; i < nv * 2; i++) uv[i] = qu[i] / um;
    out.uv = uv;
  }
  if (r.mat) {
    const mat = new Uint8Array(nv);
    let m = 0;
    for (let v = 0; v < nv; v++) {
      m += unzig(V[o++]);
      mat[v] = m;
    }
    out.mat = mat;
  }
  out.index = index;
  return out;
}
