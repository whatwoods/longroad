// 连续相同的类别对只存一次，其余位置用字面串；长度字段的最高位标记重复串。
export function packSurface(raw) {
  const out = [];
  for (let i = 0; i < raw.length; ) {
    let n = 1;
    while (n < 128 && raw[i + n] === raw[i]) n++;
    if (n >= 3) {
      out.push(127 + n, raw[i]);
      i += n;
      continue;
    }
    const start = i;
    i += n;
    while (i < raw.length && i - start < 128 && !(raw[i] === raw[i + 1] && raw[i] === raw[i + 2])) i++;
    out.push(i - start - 1, ...raw.subarray(start, i));
  }
  const data = Buffer.alloc(Math.ceil(out.length / 256) * 256);
  data.set(out);
  return data;
}
