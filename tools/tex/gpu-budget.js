// 在检查页记录 WebGL 实际分配的纹理存储。深度缓冲若是纹理也计入。
(() => {
  const p = WebGL2RenderingContext.prototype;
  const records = new Map();
  let peak = 0;
  function store(gl, target, bytes, format) {
    const key =
      target === gl.TEXTURE_2D_ARRAY
        ? gl.TEXTURE_BINDING_2D_ARRAY
        : target === gl.TEXTURE_3D
          ? gl.TEXTURE_BINDING_3D
          : gl.TEXTURE_BINDING_2D;
    const tex = gl.getParameter(key);
    if (tex) records.set(tex, { bytes, format });
    peak = Math.max(
      peak,
      [...records.values()].reduce((a, b) => a + b.bytes, 0),
    );
  }
  for (const name of ['texStorage2D', 'texStorage3D']) {
    const original = p[name];
    p[name] = function (target, levels, format, width, height, depth = 1) {
      const result = original.apply(this, arguments);
      const bpp = new Map([
        [this.R8, 1],
        [this.R16F, 2],
        [this.R16UI, 2],
        [this.R32F, 4],
        [this.RG8, 2],
        [this.RG16F, 4],
        [this.RG32F, 8],
        [this.RGB8, 3],
        [this.RGBA8, 4],
        [this.SRGB8_ALPHA8, 4],
        [this.DEPTH_COMPONENT16, 2],
        [this.DEPTH_COMPONENT24, 4],
        [this.DEPTH_COMPONENT32F, 4],
        [this.DEPTH24_STENCIL8, 4],
      ]).get(format);
      if (!bpp) throw Error('未计量纹理格式 ' + format);
      let bytes = 0;
      for (let i = 0; i < levels; i++) {
        bytes += width * height * depth * bpp;
        width = Math.max(1, width >> 1);
        height = Math.max(1, height >> 1);
        if (target === this.TEXTURE_3D) depth = Math.max(1, depth >> 1);
      }
      store(this, target, bytes, format);
      return result;
    };
  }
  const remove = p.deleteTexture;
  p.deleteTexture = function (texture) {
    records.delete(texture);
    return remove.apply(this, arguments);
  };
  window.__textureBudget = () => ({
    bytes: [...records.values()].reduce((a, b) => a + b.bytes, 0),
    peak,
    count: records.size,
  });
})();
