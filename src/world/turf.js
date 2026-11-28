// 同一束草按离地高度切成四层。每一层记录叶片覆盖率、干枯程度和透光量。
let swatch;
export function turfSwatch() {
  if (swatch) return swatch;
  const tile = 256, padding = 4, period = tile - 2 * padding;
  swatch = document.createElement('canvas');
  swatch.width = swatch.height = tile * 2;
  const ctx = swatch.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, swatch.width, swatch.height);
  for (let layer = 0; layer < 4; layer++) {
    let seed = 67341;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    ctx.save();
    ctx.translate((layer % 2) * tile + padding, Math.floor(layer / 2) * tile + padding);
    ctx.beginPath();
    ctx.rect(-padding, -padding, tile, tile);
    ctx.clip();
    for (let clump = 0; clump < 570; clump++) {
      const x = random() * period, y = random() * period;
      const lean = random() * Math.PI * 2, pigment = random(), growth = .46 + .54 * random();
      for (let blade = 0; blade < 13; blade++) {
        const broad = clump % 17 < 3 && blade % 3 !== 0;
        const height = growth * (.43 + .70 * random()) * (broad ? .64 : 1);
        const reach = (broad ? 11 : 7) + 25 * height * random();
        const angle = lean + (random() - .5) * 3.9, curve = (random() - .5) * reach * .38;
        const dx = Math.cos(angle), dy = Math.sin(angle);
        const px = x + (random() - .5) * 5, py = y + (random() - .5) * 5;
        const width = (.60 + 1.05 * random()) * (broad ? 2.5 : 1);
        const dry = (.69 * pigment + .31 * random()) * (broad ? .61 : 1);
        const light = .17 + .53 * random() + layer * .095;
        const start = layer / (4 * height), end = Math.min(1, (layer + 1) / (4 * height));
        if (start >= end) continue;
        const s = start ** 1.55, e = end ** 1.55;
        const sx = px + dx*reach*s - dy*curve*start*(1-start);
        const sy = py + dy*reach*s + dx*curve*start*(1-start);
        const ex = px + dx*reach*e - dy*curve*end*(1-end);
        const ey = py + dy*reach*e + dx*curve*end*(1-end);
        const middle = (start + end) * .5;
        const w0 = width * (broad ? .12 + .88*Math.sin(Math.PI*start) : 1 - .85*start);
        const w1 = width * (broad ? .09 + .91*Math.sin(Math.PI*end) : 1 - .98*end);
        const wm = broad ? width*(.12+.88*Math.sin(Math.PI*middle)) : 0;
        const mx = (sx+ex)*.5, my=(sy+ey)*.5;
        const wrapX = px < 40 ? period : px > period-40 ? -period : 0;
        const wrapY = py < 40 ? period : py > period-40 ? -period : 0;
        ctx.fillStyle = 'rgb(255,' + Math.round(255*dry) + ',' + Math.round(255*light) + ')';
        ctx.beginPath();
        for (let j = 0; j <= Number(!!wrapY); j++) for (let i = 0; i <= Number(!!wrapX); i++) {
          const ox = i*wrapX, oy = j*wrapY;
          ctx.moveTo(ox+sx+w0*dy, oy+sy-w0*dx);
          if (broad) ctx.lineTo(ox+mx+wm*dy, oy+my-wm*dx);
          ctx.lineTo(ox+ex+w1*dy, oy+ey-w1*dx);
          ctx.lineTo(ox+ex-w1*dy, oy+ey+w1*dx);
          if (broad) ctx.lineTo(ox+mx-wm*dy, oy+my+wm*dx);
          ctx.lineTo(ox+sx-w0*dy, oy+sy+w0*dx);
          ctx.closePath();
        }
        ctx.fill();
      }
    }
    ctx.restore();
  }
  return swatch;
}
