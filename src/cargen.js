import * as THREE from 'three';
import { Acc, T4 } from './mesh.js';

// 程序化车辆：车身是沿车长方向放样的曲面。侧视轮廓（顶线、腰线）和俯视宽度都是函数，
// 每个截面由 9 个控制点连成样条。玻璃、车灯、门缝、饰条都从同一张曲面上取样，所以严丝合缝。
// 车头朝 +z，地面 y = 0，+x 是车的左侧。
// 输出按材质分组：paint 车漆 / glass 玻璃 / trim 深色件（含轮胎）/ metal 金属件 / head 前灯 / tail 尾灯发光条 / lens 尾灯灯罩（只有最高档有）。

export const SPECS = {
  // 跑车的车顶向前收尖，尾盖末端直接上翻形成鸭尾。
  sport: {
    zR: -2.27, zF: 2.26, hw: 0.99, R: 0.382, tw: 0.28, axF: 1.43, axR: -1.40, yb: 0.095, rf: 0.86, nf: 3.10, rr: 0.51, nr: 3.8, gwK: 0.63,
    top: [[-2.27,0.895],[-2.19,0.926],[-2.08,0.893],[-1.69,0.91],[-1.32,0.96],[-0.70,1.16],[-0.26,1.23],[0.15,1.24],[0.44,1.19],[0.86,0.985],[1.24,0.755],[1.58,0.655],[2.02,0.526],[2.26,0.445]],
    belt: [[-2.27,0.80],[-1.52,0.91],[-0.80,0.85],[0.25,0.76],[1.18,0.77],[1.48,0.82],[1.90,0.655],[2.12,0.545],[2.26,0.445]],
    cowl: 1.24, roofF: 0.34, roofR: -0.44, deck: -1.61, bz: -0.72, seats: 2, splitter: true,
    tuck: 0.18, cove: 0.968, shH: 0.79, beltX: 0.87, railH: 0.83, hoodFlat: 0.50, fenderHump: 0.070,
    sharp: [0.20,0.14,0.28,0.48], flareF: 0.048, flareR: 0.095, noseUp: 0.012, tailUp: 0.16,
  },
  sedan: {
    zR: -2.44, zF: 2.43, hw: 0.965, R: 0.385, tw: 0.24, axF: 1.51, axR: -1.49, yb: 0.135, rf: 0.66, nf: 3.6, rr: 0.56, nr: 3.3, gwK: 0.72,
    top: [[-2.44,0.88],[-2.31,0.99],[-1.96,1.04],[-1.54,1.17],[-0.91,1.39],[-0.39,1.47],[0.19,1.46],[0.55,1.38],[1.24,0.99],[1.69,0.93],[2.22,0.84],[2.43,0.74]],
    belt: [[-2.44,0.85],[-1.58,1.01],[-0.55,0.96],[1.24,0.94],[1.60,0.92],[2.43,0.70]],
    cowl: 1.24, roofF: 0.27, roofR: -0.68, deck: -2.10, bz: -0.19, seats: 4,
    tuck: 0.13, cove: 0.94, shH: 0.74, beltX: 0.92, railH: 0.86, hoodFlat: 0.90, fenderHump: 0.026,
    sharp: [0.32,0.27,0.45,0.58], flareF: 0.033, flareR: 0.049, noseUp: 0.035, tailUp: 0.10,
  },
  hatch: {
    zR: -1.83, zF: 1.87, hw: 0.875, R: 0.352, tw: 0.215, axF: 1.22, axR: -1.22, yb: 0.16, rf: 0.43, nf: 3.2, rr: 0.35, nr: 3.6, gwK: 0.73,
    top: [[-1.83,0.91],[-1.74,1.14],[-1.47,1.45],[-1.20,1.53],[-0.41,1.56],[0.20,1.52],[0.46,1.42],[0.91,1.07],[1.42,1.035],[1.74,0.985],[1.87,0.88]],
    belt: [[-1.83,0.87],[-1.27,1.01],[0.34,0.99],[1.37,0.975],[1.87,0.835]],
    cowl: 0.91, roofF: 0.19, roofR: -1.30, deck: -1.76, bz: -0.29, seats: 4, hatchLip: true,
    tuck: 0.11, cove: 0.96, shH: 0.70, beltX: 0.94, railH: 0.86, hoodFlat: 0.68, fenderHump: 0.015,
    sharp: [0.50,0.60,0.62,0.63], flareF: 0.043, flareR: 0.048, noseUp: 0.035, tailUp: 0.075,
  },
  suv: {
    zR: -2.30, zF: 2.32, hw: 1.00, R: 0.415, tw: 0.27, axF: 1.43, axR: -1.43, yb: 0.27, rf: 0.38, nf: 5.1, rr: 0.31, nr: 4.8, gwK: 0.815,
    top: [[-2.30,1.14],[-2.19,1.48],[-1.89,1.77],[-1.63,1.80],[0.33,1.81],[0.56,1.75],[1.09,1.30],[1.70,1.29],[2.16,1.25],[2.32,1.13]],
    belt: [[-2.30,1.09],[-1.65,1.25],[0.3,1.22],[1.65,1.24],[2.32,1.08]],
    cowl: 1.09, roofF: 0.42, roofR: -1.76, deck: -2.23, bz: -0.16, cz: -1.13, seats: 4, clad: true,
    sideGlass: [[-2.10,-1.83],[-1.13,-1.18],[-0.16,-0.25],[0.98,0.39]],
    tuck: 0.09, cove: 0.95, shH: 0.78, beltX: 0.955, railH: 0.90, hoodFlat: 0.96, fenderHump: 0.035,
    sharp: [0.13,0.15,0.21,0.26], flareF: 0.054, flareR: 0.059, noseUp: 0.07, tailUp: 0.12,
  },
  van: {
    zR: -2.52, zF: 2.49, hw: 0.975, R: 0.381, tw: 0.24, axF: 1.62, axR: -1.59, yb: 0.16, rf: 0.53, nf: 3.9, rr: 0.32, nr: 4.6, gwK: 0.81,
    top: [[-2.52,1.17],[-2.40,1.54],[-2.16,1.80],[-1.93,1.85],[-0.40,1.89],[0.45,1.86],[0.81,1.77],[1.29,1.52],[1.87,1.21],[2.25,0.99],[2.49,0.86]],
    belt: [[-2.52,1.13],[-1.80,1.25],[-0.50,1.17],[0.74,1.08],[1.87,1.01],[2.49,0.81]],
    cowl: 2.12, roofF: 0.57, roofR: -2.03, deck: -2.45, bz: 0.15, cz: -1.19, seats: 6, boxy: true,
    sideGlass: [[-2.32,-2.05],[-1.19,-1.22],[0.15,-0.04],[1.94,0.52]],
    tuck: 0.105, cove: 0.945, shH: 0.74, beltX: 0.945, railH: 0.90, hoodFlat: 0.92, fenderHump: 0,
    sharp: [0.34,0.26,0.37,0.42], flareF: 0.032, flareR: 0.040, noseUp: 0.035, tailUp: 0.085,
  },
};
// 轿跑的后柱前移，超跑压低座舱、加宽后肩并加装独立尾翼。
SPECS.rally={...SPECS.hatch,R:.37,tw:.24,flareF:.07,flareR:.075};
SPECS.jeep={...SPECS.suv,R:.559,tw:.34,yb:.39,hw:1.09};
SPECS.coupe = {...SPECS.sedan, roofR:-.48, bz:-.51, seats:2,
  top:SPECS.sedan.top.map(([z,y])=>[z,y-.12*Math.exp(-((z+.53)**2)/.92)])};
SPECS.super = {...SPECS.sport, hw:1.06, roofF:.48, roofR:-.22, flareR:.14,
  top:SPECS.sport.top.map(([z,y])=>[z,y-.12*Math.exp(-((z+.1)**2)/.64)])};
// 鼻部横截面。每列依次为进气口上缘半宽、下缘半宽、下缘高度、上缘高度（米）。
// 左右对称，最后一列并回翼子板。分开绘制上下缘，才能形成倾斜的保险杠筋。
const FASCIA = {
  sport: [[0,0,.108,.275],[.36,.49,.108,.275],[.50,.69,.102,.305],[.90,.965,.108,.435],[1,1,.15,.53]],
  sedan: [[0,0,.15,.32],[.61,.80,.15,.34],[.84,.94,.16,.44],[1,1,.23,.53]],
  hatch: [[0,0,.172,.415],[.65,.775,.178,.400],[.875,.94,.202,.464],[1,1,.235,.54]],
  suv:   [[0,0,.420,.645],[.52,.745,.420,.645],[.82,.93,.356,.580],[1,1,.39,.70]],
  van:   [[0,0,.17,.34],[.57,.76,.17,.35],[.83,.96,.18,.44],[1,1,.24,.51]],
};
// 细分档位。lo0–lo2 给早期年代：同一辆车，面数按年代递增；不做内饰（那时玻璃不透明）
const LODS = {
  hi: { ds: 0.07, sv: 4, ne: 10, seg: 40, fine: true, pd: 1 },
  tour: { ds: 0.098, sv: 4, ne: 8, seg: 28, fine: true, pd: 1 },
  mid: { ds: 0.14, sv: 2, ne: 6, seg: 20, fine: false, pd: 1 },
  lo2: { ds: 0.3, sv: 2, ne: 4, seg: 14, fine: false, pd: 0.6, lo: 1 },
  lo1: { ds: 0.5, sv: 1, ne: 3, seg: 10, fine: false, pd: 0.4, lo: 2 },
  lo0: { ds: 0.9, sv: 1, ne: 2, seg: 8, fine: false, pd: 0.3, lo: 3 },
};

// 过 (z, y) 关键点的单调 Hermite 曲线（Fritsch-Carlson）：平顶、平机盖、三厢尾箱不鼓包，转折利落
function curve(keys) {
  const n = keys.length, d = [];
  for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  const m = new Array(n);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else {
      const h0 = keys[i][0] - keys[i - 1][0], h1 = keys[i + 1][0] - keys[i][0];
      const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
      m[i] = (w0 + w1) / (w0 / d[i - 1] + w1 / d[i]);
    }
  }
  return (z) => {
    if (z <= keys[0][0]) return keys[0][1];
    if (z >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (z > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], t = (z - keys[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * keys[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * keys[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// 车轮：轴沿 x，外侧朝 +x。tyre 进 trim 组，rim 进 metal 组。
function* wheel(kind, R, w, seg, fine, caliper, simple) {
  if (simple) { // 早期年代：一个圆柱加一个轮盖
    const rz = new THREE.Matrix4().makeRotationZ(-Math.PI / 2);
    return { tyre: new Acc().add(new THREE.CylinderGeometry(R, R, w, seg), [0.03, 0.03, 0.032], rz).build(), rim: new Acc().add(new THREE.CylinderGeometry(R * 0.62, R * 0.62, w + 0.02, seg), [0.6, 0.61, 0.64], rz).build(), cal: null };
  }
  const rimR = R * (kind === 'suv' ? 0.68 : 0.77), pts = [], P = (r, x) => pts.push(new THREE.Vector2(r, x));
  P(rimR, -w / 2 + 0.012); P(R - 0.035, -w / 2); P(R - 0.01, -w / 2 + 0.03); P(R, -w / 2 + 0.055);
  if (fine) for (const lane of [-0.66, 0, 0.66]) {
    const x = lane * (w / 2 - 0.055);
    P(R, x - 0.009); P(R - 0.008, x - 0.004); P(R - 0.008, x + 0.004); P(R, x + 0.009);
  }
  P(R, w / 2 - 0.055); P(R - 0.01, w / 2 - 0.03); P(R - 0.035, w / 2); P(rimR, w / 2 - 0.012);
  const rot = new THREE.Matrix4().makeRotationZ(-Math.PI / 2);
  const tyre = new Acc().add(new THREE.LatheGeometry(pts, seg), [0.022, 0.022, 0.024], rot);
  if (kind === 'suv' && seg >= 20) {
    // 越野胎的肩块沿胎冠斜切，到侧壁逐渐收窄，不超出车轮的滚动半径。
    const count = 40, pitch = 2 * Math.PI / count;
    const tread = new Acc(), rubber = [0.032, 0.031, 0.030];
    const vertex = (radius, x, a, slope) => ({
      p: [x, radius * Math.cos(a), radius * Math.sin(a)],
      n: [Math.sin(slope), Math.cos(slope) * Math.cos(a), Math.cos(slope) * Math.sin(a)],
    });
    for (let k = 0; k < count; k++) {
      const a = k * pitch;
      const outer = vertex(R - 0.025, w / 2 + 0.001, a + pitch * 0.26, 0.90);
      const nextOuter = vertex(R - 0.025, w / 2 + 0.001, a + pitch * 0.81, 0.90);
      const inner = vertex(R, w / 2 - 0.032, a, 0.22);
      const nextInner = vertex(R, w / 2 - 0.032, a + pitch * 0.72, 0.22);
      tread.tri(inner, nextInner, nextOuter, rubber);
      tread.tri(inner, nextOuter, outer, rubber);
    }
    tyre.add(tread.build());
  }
  yield;
  const rim = new Acc(), silver = [0.45, 0.42, 0.39], dark = [0.018, 0.019, 0.022], gun = [0.052, 0.053, 0.055];
  // 轮辋外缘一圈抛光唇边，往里是深桶
  const bp = [[rimR + 0.012, w / 2 + 0.004], [rimR + 0.004, w / 2 - 0.006], [rimR - 0.004, w / 2 - 0.02], [rimR - 0.022, w / 2 - 0.06], [rimR - 0.03, 0], [rimR - 0.018, -w / 2 + 0.05], [rimR + 0.004, -w / 2 + 0.012]].map((q) => new THREE.Vector2(q[0], q[1]));
  rim.add(new THREE.LatheGeometry(bp.slice(0, 3), seg), silver, rot);
  rim.add(new THREE.LatheGeometry(bp.slice(2), seg), dark, rot);
  // 每根轮辐由内凹腹面、切削亮边和侧壁组成，宽度用相邻轮辐夹角的比例表示。
  const designs = {
    sport: { count: 5, sweep: 0.24, tipWidth: 0.68, ridge: 0.69 },
    sedan: { count: 5, sweep: 0.31, tipWidth: 0.79, ridge: 0.48 },
    hatch: { count: 5, sweep: 0.13, tipWidth: 0.74, ridge: 0.38 },
    suv:   { count: 7, sweep: 0.09, tipWidth: 0.64, ridge: 0.72 },
    van:   { count: 10, sweep: 0.48, tipWidth: 0.84, ridge: 0.60 },
  };
  const { count, sweep, tipWidth, ridge } = designs[kind];
  const pitch = 2 * Math.PI / count;
  const xf = w / 2 - 0.01, dish = 0.073;
  const stations = [0, 0.25, 0.55, 0.78, 1];
  const sectionsFor = branch => stations.map(t => {
    const radius = mix(0.050, rimR - 0.006, t);
    let center = pitch * sweep * t ** 1.45;
    let width = pitch * mix(0.23, tipWidth, t * t);
    if (branch) {
      // 两根弯辐从同一毂肩起步，叉口逐渐张开，外端在轮辋上各有一个加宽的承脚。
      const primary = branch > 0;
      const arm = (primary ? .174 : .142) + (primary ? .244 : .146) * t ** 1.65;
      const fork = .212 * sstep(.25, .97, t);
      width = pitch * arm;
      center = pitch * (.095 * t * t - .07 * Math.sin(Math.PI * t) + branch * (arm + fork) / 2);
    }
    const crown = xf - dish * (1 - t) ** 1.5;
    const point = (u, depth) => {
      const angle = center + (u - 0.5) * width;
      return [crown - depth, radius * Math.cos(angle), radius * Math.sin(angle)];
    };
    // 外缘切面逐渐加宽；侧壁终点伸进轮圈，亮边不会悬在轮圈前方。
    return [point(0, 0.035), point(0, branch ? .009 : .017), point(branch ? .55 : mix(0.82, ridge, t), 0),
      point(1, 0.012), point(1, 0.035)];
  });
  const spokeSections = kind === 'sport' ? [-1, 1].map(sectionsFor) : [sectionsFor(0)];
  const finishes = kind === 'sport' ? [gun, [.235,.23,.223], [.54,.53,.51], [.07,.068,.067]] : [dark, gun, silver, dark];
  for (const sections of spokeSections) for (let facet = 0; facet < 4; facet++) {
    yield;
    const positions = [], indices = [];
    for (let row = 0; row < sections.length; row++) {
      positions.push(...sections[row][facet], ...sections[row][facet + 1]);
      if (row > 0) {
        const a = (row - 1) * 2;
        indices.push(a, a + 2, a + 3, a, a + 3, a + 1);
      }
    }
    const strip = new THREE.BufferGeometry();
    strip.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    strip.setIndex(indices);
    strip.computeVertexNormals();
    for (let k = 0; k < count; k++)
      rim.add(strip, finishes[facet], new THREE.Matrix4().makeRotationX(k * pitch));
  }
  rim.add(new THREE.CylinderGeometry(0.06, 0.085, 0.04, fine ? 20 : 8), silver, new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(xf - dish + 0.01, 0, 0)); // 轮毂
  rim.add(new THREE.CylinderGeometry(0.03, 0.03, 0.012, fine ? 12 : 6), gun, new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(xf - dish + 0.034, 0, 0)); // 中心盖
  if (fine) for (let k = 0; k < 5; k++) { const an = (k / 5) * Math.PI * 2 + 0.6; rim.add(new THREE.CylinderGeometry(0.009, 0.009, 0.02, 6), dark, new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(xf - dish + 0.03, Math.cos(an) * 0.055, Math.sin(an) * 0.055)); } // 轮毂螺母
  rim.add(new THREE.CylinderGeometry(rimR - 0.01, rimR - 0.01, 0.01, seg), dark, new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(-w / 2 + 0.03, 0, 0));
  if (kind === 'sport') {
    // 灰铁摩擦环随轮旋转，哑光盘面与车轮共用旋转节点；卡钳留在转向节上。
    const rotorX = xf - .095, rotorR = rimR - .039;
    const ring = (target, inner, outer, x, color) =>
      target.add(new THREE.RingGeometry(inner, outer, seg).rotateY(Math.PI / 2), color, T4(x,0,0));
    ring(tyre, .070, .107, rotorX + .002, [.046,.044,.043]);
    ring(tyre, .107, rotorR - .010, rotorX, [.084,.082,.080]);
    ring(tyre, rotorR - .010, rotorR, rotorX, [.110,.108,.106]);
    ring(rim, rimR - .004, rimR + .004, w / 2 + .002, [.42,.41,.39]);
    ring(rim, .021, .028, xf - dish + .041, [.38,.37,.36]);
    if (fine) {
      const bore = new THREE.CircleGeometry(.0044, 6).rotateY(Math.PI / 2);
      for (let i = 0; i < 18; i++) for (let row = 0; row < 2; row++) {
        const angle = (i + row * .30) * Math.PI / 9, r = rotorR - .027 - row * .036;
        tyre.add(bore, [.034,.031,.030], T4(rotorX + .0008, r * Math.cos(angle), r * Math.sin(angle)));
      }
    }
    const cal = new Acc(), housing = new THREE.Shape();
    const profile = [[1.16,.81],[1.22,.94],[1.37,.99],[1.91,.99],[2.10,.93],[2.15,.80],
      [2.03,.70],[1.82,.68],[1.72,.72],[1.44,.72],[1.33,.69]];
    for (let i = 0; i < profile.length; i++) {
      const [angle,r] = profile[i], x = rotorR * r * Math.sin(angle), y = rotorR * r * Math.cos(angle);
      if (i === 0) housing.moveTo(x,y); else housing.lineTo(x,y);
    }
    housing.closePath();
    const casting = new THREE.ExtrudeGeometry(housing, {depth:.030, bevelThickness:.004, bevelSize:.004, bevelSegments:1}).rotateY(Math.PI / 2);
    cal.add(casting, [.44,.017,.012], T4(rotorX + .002, 0, 0));
    const pistonCover = new THREE.SphereGeometry(1, fine ? 16 : 10, 6);
    pistonCover.scale(.008,.026,.077);
    cal.add(pistonCover, caliper, new THREE.Matrix4().makeRotationX(-1.68)
      .setPosition(rotorX + .035, -.020, -.217));
    return { tyre: yield* tyre.buildSteps(), rim: yield* rim.buildSteps(), cal: yield* cal.buildSteps() };
  }
  // 刹车盘：灰铁盘面加一圈深色的盘帽，和轮辋一起转；卡钳不转，单独给
  yield;
  const disc = new THREE.RingGeometry(0.09, rimR - 0.045, seg, 1).rotateY(Math.PI / 2);
  rim.add(disc, [0.067, 0.061, 0.055], T4(xf - dish - 0.035, 0, 0));
  rim.add(new THREE.CylinderGeometry(0.095, 0.095, 0.03, seg), [0.05, 0.05, 0.055], new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(xf - dish - 0.045, 0, 0));
  const cal = new Acc(), cr = rimR - 0.075;
  for (const [ca, cl] of [[0.8, 0.17], [0.8, 0.11]]) { // 卡钳骑在盘缘后上方，外面一层窄一点
    const m = new THREE.Matrix4().makeRotationX(-ca).setPosition(xf - dish - (cl > 0.12 ? 0.07 : 0.035), cr * Math.cos(ca), -cr * Math.sin(ca));
    cal.add(new THREE.BoxGeometry(cl > 0.12 ? 0.05 : 0.025, 0.075, cl), caliper, m);
  }
  return { tyre: yield* tyre.buildSteps(), rim: yield* rim.buildSteps(), cal: yield* cal.buildSteps() };
}

const cache = {};
// separate = 车轮单独返回（玩家车要转），否则并进车身（车流）
export function buildCar(kind, lod = 'mid', separate = false) {
  const steps = buildCarSteps(kind, lod, separate);
  let result;
  do { result = steps.next(); } while (!result.done);
  return result.value;
}

export function* buildCarSteps(kind, lod = 'mid', separate = false) {
  const key = kind + lod + separate;
  if (cache[key]) return cache[key];
  const s = SPECS[kind], L = LODS[lod], A = { paint: new Acc(), glass: new Acc(), trim: new Acc(), metal: new Acc(), head: new Acc(), tail: new Acc(), lens: new Acc() };
  const supercar=kind==='super';
  const rally=kind==='rally',jeep=kind==='jeep';
  if(rally)kind='hatch';
  if(jeep)kind='suv';
  if(kind==='coupe') kind='sedan';
  if(supercar) kind='sport';
  const topC = curve(s.top), beltC = curve(s.belt), Ra = s.R + (s.clad ? 0.055 : 0.033), sill = s.yb + 0.04;
  // 按目标半宽比例反解端面超椭圆参数 t：不同方正度(nf/nr)的车灯、格栅、牌照宽度都准确一致
  const tForW = (w, n) => 1 - Math.pow(Math.max(0, 1 - Math.pow(Math.min(0.995, Math.max(0.01, w)), n)), 1 / n);

  const fascia = FASCIA[kind];
  const openingTop = s.splitter ? 2.5 : 2;
  // 截面的各项尺寸
  const sec = (z) => {
    const tf = Math.max(0, Math.min(1, (s.zF - z) / s.rf)), tr = Math.max(0, Math.min(1, (z - s.zR) / s.rr));
    const taper = Math.max(0.0004, Math.pow(Math.max(0, 1 - Math.pow(1 - tf, s.nf)), 1 / s.nf) * Math.pow(Math.max(0, 1 - Math.pow(1 - tr, s.nr)), 1 / s.nr));
    let yl = sill + s.noseUp * sstep(0.55, 0, tf) + s.tailUp * sstep(0.6, 0, tr), flare = 0, archCut = 0, archLip = 0;
    for (const [za, flAmp, span] of [[s.axF, s.flareF, 0.40], [s.axR, s.flareR, 0.48]]) {
      const d = Math.abs(z - za);
      if (d < Ra) {
        const exponent = s.clad ? 3.25 : 2;
        yl = Math.max(yl, s.R + Ra * (1 - (d / Ra) ** exponent) ** (1 / exponent));
      }
      archCut = Math.max(archCut, sstep(Ra + 0.14, Ra * 0.62, d));
      flare = Math.max(flare, flAmp * sstep(Ra + span, Ra * 0.42, d));
      archLip = Math.max(archLip, (s.clad ? 0.032 : 0.011) * sstep(Ra + 0.24, Ra * 0.72, d));
    }
    const doorZone = sstep(s.axR + Ra * 0.65, s.axR + Ra + 0.32, z) * sstep(s.axF - Ra * 0.65, s.axF - Ra - 0.32, z);
    const tuckEff = s.tuck * (1 - 0.72 * archCut);
    const coveX = mix(1, s.cove, doorZone);
    const hoodHump = s.fenderHump * sstep(s.cowl - 0.24, s.cowl + 0.22, z) * sstep(s.zF - 0.025, s.zF - 0.53, z);
    const top = topC(z), belt = Math.max(beltC(z), yl + 0.054);
    const cab = sstep(s.deck - 0.08, s.roofR, z) * sstep(s.cowl + 0.08, s.roofF, z);
    return {
      hw: s.hw * taper * (1 + flare),
      yl: Math.min(yl, belt - 0.055),
      belt, top,
      g: sstep(s.deck - 0.02, s.deck + 0.28, z) * sstep(s.cowl + 0.12, s.cowl - 0.50, z),
      gw: s.hw * taper * mix(0.9, s.gwK, cab),
      tuckEff, coveX, hoodHump, archLip,
    };
  };
  const K = Array.from({ length: 9 }, () => [0, 0]);
  const [s1, s3, s4, s6] = s.sharp;
  const sm = [0.4, s1, 0.75, s3, s4, 0.55, s6, 0.85, 1.0];
  const keys = (q) => {
    const { hw, yl, belt, top, g, gw, tuckEff, coveX, hoodHump, archLip } = q, d = top - belt, b = belt - yl;
    const k1y = yl + Math.min(b * 0.20, 0.11);
    const flareLip = 1 + archLip;
    K[0][0] = hw * (1 - tuckEff) * flareLip;                  K[0][1] = yl;
    K[1][0] = hw * mix(0.985, 0.996, (s.beltX - 0.88) * 8) * flareLip; K[1][1] = k1y;
    K[2][0] = hw * coveX * (1 + archLip * 0.35);              K[2][1] = yl + b * 0.48;
    K[3][0] = hw * 1.005;                                     K[3][1] = yl + b * s.shH;
    K[4][0] = hw * s.beltX;                                   K[4][1] = belt;
    const hf = s.hoodFlat;
    const k5xh = hw * mix(0.84, 0.78, hf), k5yh = belt + d * mix(0.45, 0.92, hf) + hoodHump;
    const k6xh = hw * mix(0.60, 0.56, hf), k6yh = belt + d * mix(0.75, 0.96, hf) + hoodHump * 0.25;
    const k7xh = hw * 0.30,                k7yh = belt + d * mix(0.93, 0.99, hf);
    K[5][0] = mix(k5xh, mix(hw * s.beltX, gw, 0.14), g);      K[5][1] = mix(k5yh, belt + d * (s.boxy ? 0.05 : 0.09), g);
    K[6][0] = mix(k6xh, gw, g);                               K[6][1] = mix(k6yh, belt + d * s.railH, g);
    K[7][0] = mix(k7xh, gw * (s.boxy ? 0.84 : 0.78), g);      K[7][1] = mix(k7yh, belt + d * (s.boxy ? 0.992 : 0.982), g);
    K[8][0] = 0;                                              K[8][1] = top;
  };
  const scoopRear = -0.86, scoopFront = -0.52;
  const tailCorner = s.zR + s.rr * .73;
  const tailTip = s.zR + s.rr * .45;
  const tailZ = width => width <= 0 ? s.zR : s.zR + s.rr * tForW(width, s.nr);
  const scoopBottom = L.sv === 1 ? 1 : 1.5, scoopTop = L.sv === 1 ? 3 : 3.5;
  const scoopRise = v => Math.max(0, Math.min(1, (v - scoopBottom) / (scoopTop - scoopBottom)));
  const scoopLead = t => mix(-0.24, -0.48, t) + 0.018 * Math.sin(t * Math.PI);
  const scoopTrail = t => mix(-0.62, -0.98, t) + 0.018 * Math.sin(t * Math.PI);
  // 只在车门下半部移动截面采样站。孔的边沿因此与门板、后翼子板共用顶点。
  const scoopStation = (z, v) => {
    const from = -1.06, to = 0.66;
    if (z <= from || z >= to || v <= 0 || v >= 4.5) return z;
    const t = scoopRise(v), rear = scoopTrail(t), front = scoopLead(t);
    let target;
    if (z < scoopRear) target = mix(from, rear, (z - from) / (scoopRear - from));
    else if (z < scoopFront) target = mix(rear, front, (z - scoopRear) / (scoopFront - scoopRear));
    else target = mix(front, to, (z - scoopFront) / (to - scoopFront));
    return mix(z, target, sstep(0, scoopBottom, v) * sstep(4.5, scoopTop, v));
  };
  // 曲面上一点：z 沿车长，v ∈ [0, 8] 从裙边绕到车顶中线；按控制点锐度 sm 混合折角与样条
  const S = (z, v, o) => {
    if (s.splitter) z = scoopStation(z, v);
    keys(sec(z));
    const i = Math.min(7, Math.floor(v)), f = v - i, p0 = K[Math.max(0, i - 1)], p1 = K[i], p2 = K[i + 1], p3 = K[Math.min(8, i + 2)];
    const w1 = sm[i], w2 = sm[i + 1], f2 = f * f, f3 = f2 * f;
    const h00 = 2 * f3 - 3 * f2 + 1, h10 = f3 - 2 * f2 + f, h01 = -2 * f3 + 3 * f2, h11 = f3 - f2;
    for (let k = 0; k < 2; k++) {
      const dp = p2[k] - p1[k];
      const m1 = dp + (0.5 * (p2[k] - p0[k]) - dp) * w1;
      let m2 = dp + (0.5 * (p3[k] - p1[k]) - dp) * w2;
      if (i === 7 && k === 1) m2 = 0; // 车顶/机盖中线对称切平，不出现中脊折痕
      o[k] = h00 * p1[k] + h10 * m1 + h01 * p2[k] + h11 * m2;
    }
    if (s.splitter && z > s.deck && z < s.roofR && v > 4.5) {
      const rear = sstep(s.deck,s.deck+.37,z) * sstep(s.roofR,s.roofR-.43,z);
      const ridge = Math.exp(-(((v-5.98)/.76)**2));
      o[1] += rear * (.038*ridge - .014*Math.exp(-(((v-7.05)/.55)**2)));
      o[0] += rear * .038*ridge;
    }
    if (v > 4 && z > s.cowl && z < s.zF) {
      const t = (z-s.cowl)/(s.zF-s.cowl), across = o[0]/s.hw;
      if (s.splitter) {
        // 机盖中央低且连续；两侧折面从风挡外角向鼻尖内收，绕上前轮拱。
        const crease = mix(0.64, 0.37, t);
        const crown = sstep(crease - 0.065, crease + 0.20, across);
        const crest = Math.max(0, beltC(z) - topC(z)) + 0.052 * Math.sin(t * Math.PI);
        const valley = 0.018 * Math.exp(-((across - crease + 0.08) ** 2) / 0.008);
        const hood = topC(z) + crest * crown - valley * Math.sin(t * Math.PI);
        o[1] = mix(o[1], hood, sstep(4, 4.9, v) * sstep(0, 0.18, t));
      } else {
        const ridge = mix(.72,.56,t);
        const envelope = Math.sin(t*Math.PI) * sstep(4,5,v);
        o[1] += envelope * .021 * (Math.exp(-((across-ridge)**2)/.005)
          - .7*Math.exp(-((across-ridge+.12)**2)/.015));
      }
    }
    o[2] = z;
    if (s.splitter && z < s.axR && v > 3.5) {
      const width = o[0] / s.hw, fromEdge = z - tailZ(width);
      const lip = sstep(.24, .035, fromEdge) * sstep(3.5, 4.8, v);
      // 翻边沿横向尾缘抬起；两侧的后翼子板肩面在后轮上方逐渐接回原车身。
      o[2] -= .057 * lip;
      const top = .905 + .013 * Math.exp(-(((fromEdge - .047) / .050) ** 2))
        + .012 * sstep(.52, .92, width);
      o[1] = mix(o[1], top, sstep(.22, .055, fromEdge) * sstep(4, 5.65, v));
      o[1] += .047 * sstep(.42, .84, width) * sstep(s.axR, s.axR - .36, z)
        * sstep(.0, .26, fromEdge) * sstep(3.5, 4.8, v);
    }
    if (s.splitter && v < 4.4 && z > s.axR && z < 1.17) {
      // 上肩从前轮后沿斜升到后翼，门板在肩线下折入风道，后侧唇口仍保留翼子的全宽。
      const zone = sstep(s.axR, -.94, z) * sstep(1.17, .62, z);
      const sweep = Math.min(1, Math.max(0, (1.05 - z) / 2.05));
      const h = scoopRise(v), channel = sstep(scoopTrail(h), scoopLead(h), z);
      const shoulder = sstep(2.44, 3.5, v) * sstep(4.4, 3.5, v);
      const flank = sstep(.58, 1.66, v) * sstep(3.54, 2.68, v);
      const rocker = sstep(.42, 1.25, v) * sstep(2.25, 1.32, v);
      const sillFold = 1.02 + .26 * sweep;
      const lowerLip = sstep(.55, sillFold, v) * sstep(sillFold + .38, sillFold, v);
      const sideHeight = Math.min(1, (K[4][1] - K[0][1]) / .59);
      o[0] += zone * (.094 * sstep(1.10, 0, v) + .018 * lowerLip + (.032 + .035 * sweep) * shoulder
        - (.035 + .132 * sweep) * channel * flank);
      o[1] += zone * sideHeight * ((-.117 + .184 * sweep) * shoulder
        + .151 * sweep * sstep(-1.06, -.32, z) * rocker);
    }
    if (!L.lo && z > s.zF - s.rf && v < 4) {
      const u = Math.max(0, 1 - ((z - s.zF + s.rf) / s.rf) ** s.nf) ** (1 / s.nf);
      let k = 1;
      while (k < fascia.length - 1 && u > fascia[k][0]) k++;
      const a = fascia[k - 1], b = fascia[k], f = (u - a[0]) / (b[0] - a[0]);
      const lower = mix(a[1],b[1],f), bottom = mix(a[2],b[2],f), top = mix(a[3],b[3],f);
      const blend = 1 - sstep(.91,1,u), t = Math.min(1, Math.max(0,(v - .5)/(openingTop - .5)));
      const height = v < .5 ? bottom - (.5 - v) * .075 : mix(bottom,top,t);
      const w = blend * (1 - sstep(openingTop,4,v));
      o[0] = mix(o[0],s.hw * mix(lower,u,t),w);
      o[1] = mix(o[1],height,w);
      o[2] += w * (0.028 * (1-t) - 0.012 * Math.sin(t * Math.PI));
      if (s.clad) {
        const recess = sstep(.625,.705,o[1]) * sstep(1.02,.925,o[1]) * sstep(.83,.66,o[0]);
        o[2] -= .056 * recess;
      }
      if (s.splitter) {
        // 三段风道上沿向内卷回，车鼻横梁的棱线连续经过两个开口之间的斜撑。
        const corner = Math.exp(-(((u - fascia[2][0]) / 0.12) ** 2));
        o[0] += w * corner * (0.054 * sstep(0.74, 1, t) - 0.023 * Math.sin(t * Math.PI));
        const side = sstep(0.54, 0.86, u);
        o[2] += blend * (0.017 * Math.exp(-(((v - 3.48) / 0.58) ** 2))
          - 0.016 * Math.exp(-(((v - openingTop) / 0.58) ** 2))
          + side * 0.048 * t * sstep(4, openingTop, v)) * sstep(4, 3.75, v);
      }
    }
    if (kind === 'hatch' && z > s.zF - s.rf) {
      // 灯间的面板内收，下方保险杠肩部向前卷出；到翼子板与机盖平滑收口。
      const nose = sstep(s.zF - s.rf, s.zF - s.rf * 0.43, z) * sstep(4.6, 4, v);
      const shoulder = Math.exp(-(((o[1] - 0.46) / 0.118) ** 2));
      const cove = Math.exp(-(((o[1] - 0.665) / 0.122) ** 2));
      const betweenLamps = sstep(0.90, 0.40, o[0] / s.hw);
      o[2] += nose * (0.031 * shoulder - 0.031 * cove * betweenLamps);
    }
    if ((kind === 'sedan' || kind === 'hatch') && v > 0 && v < 3.6) {
      const along = sstep(s.axF - Ra, s.axR + Ra, z);
      const door = sstep(s.axR + Ra - .10, s.axR + Ra + .24, z)
        * sstep(s.axF - Ra + .10, s.axF - Ra - .22, z);
      const crease = 0.86 + along * 0.85;
      const profile = Math.exp(-(((v - crease) / .42) ** 2));
      o[0] += door * (0.035 * profile + 0.026 * Math.sin(v * Math.PI / 3.6));
    }
    // 前风挡两侧向后掠，侧窗上缘向车顶收拢，玻璃和相邻立柱仍共用边界。
    if (!s.sideGlass && v > 4 && z > s.deck && z < s.cowl + .38) {
      const cabin = sstep(s.deck,s.roofR,z) * sstep(s.cowl + .38,s.roofF,z);
      const shoulder = sstep(4,6.1,v) * sstep(8,6.1,v);
      o[2] -= cabin * shoulder * (s.boxy ? .30 : .22);
    }
    o[0] = Math.max(0, o[0]);
    return o;
  };
  const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], d = [0, 0, 0];
  const vert = (z, v, off = 0) => {
    const p = S(z, v, [0, 0, 0]);
    const atEnd = z === s.zF || z === s.zR;
    S(Math.min(s.zF, z + 0.012), v, a); S(Math.max(s.zR, z - 0.012), v, b); S(z, Math.min(8, v + 0.03), c); S(z, Math.max(0, v - 0.03), d);
    const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], wx = c[0] - d[0], wy = c[1] - d[1];
    const wz = c[2] - d[2];
    let nx = wy * uz - wz * uy, ny = wz * ux - wx * uz, nz = wx * uy - wy * ux;
    if (atEnd || v >= 7.999) nx = 0; // 前后端与顶中线严格左右对称，消除鼻尖竖缝
    if (atEnd) p[0] = 0; // 端面顶点严格缝合在中轴，避免中线漏光或黑点
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    return { p: [p[0] + nx * off, p[1] + ny * off, p[2] + nz * off], n: [nx, ny, nz] };
  };
  const mir = (q) => ({ p: [-q.p[0], q.p[1], q.p[2]], n: [-q.n[0], q.n[1], q.n[2]] });
  const quad = (acc, q00, q10, q11, q01, col) => {
    acc.tri(q00, q11, q10, col); acc.tri(q00, q01, q11, col);
    const m00 = mir(q00), m10 = mir(q10), m11 = mir(q11), m01 = mir(q01);
    acc.tri(m00, m10, m11, col); acc.tri(m00, m11, m01, col);
  };

  // 站位：两端加密，中间均匀，再并入玻璃和轮拱的边界
  const sideA = s.sideGlass ? s.sideGlass[0][0] : s.deck + (s.roofR - s.deck) * 0.45 + 0.05;
  const sideB = s.sideGlass ? s.sideGlass[3][0] : s.cowl - (s.cowl - s.roofF) * 0.3;
  const must = L.lo > 1 ? [s.cowl, s.roofF, s.roofR, s.deck, s.axF - Ra, s.axF, s.axF + Ra, s.axR - Ra, s.axR, s.axR + Ra]
    : [s.cowl, s.roofF, s.roofR, s.deck, sideA, sideB, s.bz - 0.05, s.bz + 0.05, ...(s.cz != null ? [s.cz - 0.045, s.cz + 0.045] : []), s.axF - Ra, s.axF + Ra, s.axR - Ra, s.axR + Ra];
  // 每个站位给出侧窗下缘、上缘和风挡外缘的横截面参数。在窗尖处，上下缘合并。
  const coupeWindows = s.splitter && !L.lo;
  const canopy = coupeWindows ? [
    [s.deck,5.65,5.65,6.80],[-1.17,5.68,5.68,6.53],[-1.10,5.48,5.83,6.50],
    [-.93,5.19,6.00,6.44],[-.68,5.01,6.13,6.38],[s.roofR,4.96,6.19,6.39],
    [-.10,4.91,6.23,6.43],[s.roofF,4.91,6.16,6.42],[.55,4.91,5.83,6.08],
    [.76,4.93,5.43,5.66],[.92,4.99,5.04,5.24],[.94,5.02,5.02,5.24],
    [1.04,5.43,5.43,5.43],[s.cowl,6,6,6],
  ] : [];
  for (const [z] of canopy) if (!must.includes(z)) must.push(z);
  // 每个开口占一段独立的车壳网格，口沿和内壁共用顶点，斜看时能看见进气道深度。
  const noseZ = width => s.zF - s.rf * tForW(width, s.nf);
  // 粗档也保留鼻尖和灯座站位，高度投影才能落在封闭的车头上。
  if ((kind === 'hatch' || s.splitter) && L.lo) must.push(s.zF, noseZ(.74), noseZ(.94));
  const ventWidths = L.lo ? [] : kind === 'sport'
    ? [[fascia[1][0], 0], [fascia[3][0], fascia[2][0]]]
    : [[fascia[1][0], 0]];
  const vents = ventWidths.map(([outer, inner]) => [noseZ(outer), inner ? noseZ(inner) : s.zF]);
  for (const [outer, inner] of ventWidths) {
    must.push(noseZ(outer), inner ? noseZ(inner) : s.zF);
    for (let step = 1; step < 5; step++) {
      // 靠近中线时，等宽取样需要更密的纵向站位。
      must.push(noseZ(mix(outer, inner, step / 5)));
    }
  }
  if (s.splitter) must.push(-1.06, scoopRear, (scoopRear + scoopFront) / 2, scoopFront, 0.66);
  if (s.splitter) {
    must.push(s.zR, tailTip);
    for (const width of L.lo ? [.84] : [.24, .26, .33, .44, .56, .70, .81, .89, .945, .976, .991])
      must.push(tailZ(width));
    if (!L.lo) must.push(tailCorner);
  }
  const hoodVent = s.splitter && !L.lo, hoodVentEnd = s.cowl + 0.31;
  if (hoodVent) must.push(hoodVentEnd);
  const sportRear = s.splitter && !L.lo, deckTail = -2.04;
  const diffuserEnd = s.zR + s.rr*tForW(.978,s.nr);
  if (sportRear) {
    must.push(deckTail, .5*(deckTail+s.deck), diffuserEnd);
    for (const w of [.2,.38,.52,.63,.71,.78,.84,.90,.94,.965]) must.push(s.zR+s.rr*tForW(w,s.nr));
  }
  if (!L.lo) for (const w of [.82,.89,.92,.95,.97,.985]) must.push(noseZ(w));
  if (!L.lo) for (const axle of [s.axR, s.axF]) {
    for (let i = 1; i < 12; i++) must.push(axle + Ra * Math.cos(Math.PI * i / 12));
  }
  let zs = [];
  for (let k = 0; k <= L.ne; k++) { const t = 1 - Math.cos((k / L.ne) * Math.PI / 2); zs.push(s.zF - s.rf * t, s.zR + s.rr * t); }
  for (let z = s.zR + s.rr; z < s.zF - s.rf; z += L.ds) zs.push(z);
  zs = zs.filter((z) => must.every((m) => Math.abs(z - m) > L.ds * 0.35)).concat(must).sort((p, q) => p - q);
  if (s.splitter) zs = [...new Set(zs)];
  const nv = 8 * L.sv, G = [];
  for (const z of zs) {
    const row = [];
    for (let j = 0; j <= nv; j++) row.push(vert(z, j / L.sv));
    G.push(row);
    yield;
  }

  const white = [1, 1, 1], inner = [0.03, 0.03, 0.035];
  // 在车窗的每一行按柱脚和柱顶位置切分原曲面。挡风玻璃包到 A 柱外侧，
  // 柱子两边的玻璃和胶条共边，斜柱无需浮在车身上。
  const glazing = s.sideGlass && !L.lo;
  const windowMaterials = [A.paint, A.trim, A.glass, A.trim, A.glass, A.trim, A.glass, A.trim, A.glass];
  const windowCuts = [];
  if (glazing) {
    const [rear, c, b, front] = s.sideGlass;
    const lowerY = S(s.bz, 4.5, [])[1], upperY = S(s.bz, 6, [])[1];
    for (let j = 4.5 * L.sv; j <= 6 * L.sv; j++) {
      const v = j / L.sv, t = (S(s.bz, v, [])[1] - lowerY) / (upperY - lowerY);
      const line = ([bottom, top]) => mix(bottom, top, t);
      windowCuts[j] = [s.deck, line(rear) - 0.028, line(rear), line(c) - 0.031, line(c) + 0.031,
        line(b) - 0.040, line(b) + 0.040, line(front), line(front) + 0.052, s.cowl];
    }
  }
  function windowRow(i, j) {
    const z0 = zs[i], z1 = zs[i+1], lower = windowCuts[j], upper = windowCuts[j+1];
    if (z0 === z1) return;
    // 柱边可能在一格内穿过几个站位；在真实交点切行，保住细柱的连续宽度。
    const cuts = [0, 1];
    for (let k = 1; k < lower.length - 1; k++) {
      for (const z of [z0, z1]) {
        if ((lower[k] - z) * (upper[k] - z) < 0) cuts.push((z - lower[k]) / (upper[k] - lower[k]));
      }
    }
    cuts.sort((a, b) => a - b);
    const row = t => {
      const v = (j + t) / L.sv;
      const left = t === 0 ? G[i][j] : t === 1 ? G[i][j+1] : vert(z0, v);
      const right = t === 0 ? G[i+1][j] : t === 1 ? G[i+1][j+1] : vert(z1, v);
      return lower.map((start, k) => {
        const z = mix(start, upper[k], t);
        return z <= z0 ? left : z >= z1 ? right : vert(z, v);
      });
    };
    let lo = row(0);
    for (let n = 1; n < cuts.length; n++) {
      if (cuts[n] === cuts[n-1]) continue;
      const hi = row(cuts[n]);
      for (let k = 0; k < windowMaterials.length; k++) {
        if (lo[k] === lo[k+1] && hi[k] === hi[k+1]) continue;
        const mat = windowMaterials[k];
        quad(mat, lo[k], lo[k+1], hi[k+1], hi[k], mat === A.trim ? inner : white);
      }
      lo = hi;
    }
  }
  const canopyBounds = z => {
    let i = 1;
    while (i < canopy.length-1 && z > canopy[i][0]) i++;
    const a = canopy[i-1], b = canopy[i], t = (z-a[0])/(b[0]-a[0]);
    return [1,2,3].map(k => mix(a[k],b[k],t));
  };
  // 每个窗区在既有截面上插入真实边界。两侧的漆面、胶条、玻璃共享同一列顶点。
  const canopyRows = coupeWindows ? zs.map((z,i) => {
    if (z < s.deck || z > s.cowl) return null;
    const [lo,hi,screen] = canopyBounds(z), seal = Math.min(.035,(hi-lo)*.24);
    const cuts = [4.5,lo,lo+seal,hi-seal,hi,screen,screen+.045,8];
    const boundary = v => {
      const r = v * L.sv, j = Math.floor(r), t = r-j;
      if (t < 1e-7) return G[i][j];
      if (z !== s.deck && z !== s.cowl) return vert(z,v);
      // 端点落在原机盖网格的直边上，斜视时没有裂缝。
      const a = G[i][j], b = G[i][j+1];
      return {p:a.p.map((q,k)=>mix(q,b.p[k],t)),n:a.n.map((q,k)=>mix(q,b.n[k],t))};
    };
    const edge = [];
    for (let k=0; k<cuts.length; k++)
      edge.push(k && cuts[k] === cuts[k-1] ? edge[k-1] : boundary(cuts[k]));
    return cuts.slice(0,-1).map((v,k) => {
      const row = [];
      for (let j = 4.5*L.sv; j <= 8*L.sv; j++)
        row.push(j/L.sv <= v ? edge[k] : j/L.sv >= cuts[k+1] ? edge[k+1] : G[i][j]);
      return row;
    });
  }) : [];
  const enamel = [.010,.011,.012];
  const coupeRow = (i,z) => {
    const left = canopyRows[i], right = canopyRows[i+1], roof = z >= s.roofR && z <= s.roofF;
    const outerRail = z < s.roofR ? white : enamel;
    const mats = [A.paint,A.trim,A.glass,A.trim,A.paint,A.trim,roof ? A.paint : A.glass];
    const colors = [white,inner,white,inner,outerRail,inner,roof ? enamel : white];
    for (let k = 0; k < mats.length; k++) {
      const a=left[k], b=right[k];
      for (let j=0; j<a.length-1; j++) {
        if (a[j] === a[j+1] && b[j] === b[j+1]) continue;
        quad(mats[k],a[j],b[j],b[j+1],a[j+1],colors[k]);
      }
    }
  };
  for (let i = 0; i < zs.length - 1; i++) {
    yield;
    const zm = (zs[i] + zs[i + 1]) / 2, q = sec(zm), gap = q.top - q.belt;
    const coupe = coupeWindows && zm > s.deck && zm < s.cowl;
    if (coupe) coupeRow(i,zm);
    const rows = coupe ? 4.5*L.sv : nv;
    for (let j = 0; j < rows; j++) {
      if(j%8===0)yield;
      const vm = (j + 0.5) / L.sv;
      if (sportRear && ((zm < diffuserEnd && vm < 2) || (zm > deckTail && zm < s.deck && vm > 6))) continue;
      if (hoodVent && zm > s.cowl && zm < hoodVentEnd && vm > 5.5 && vm < 7) continue;
      if (s.splitter && zm > scoopRear && zm < scoopFront && vm > scoopBottom && vm < scoopTop) continue;
      if (s.splitter && !L.lo && zm < tailCorner && vm > 2 && vm < 4) continue;
      if (vm > 0.5 && vm < openingTop && vents.some(([start, end]) => zm > start && zm < end)) continue;
      if (glazing && vm > 4.5 && vm < 6 && zm > s.deck && zm < s.cowl) {
        windowRow(i,j);
        continue;
      }
      if (s.clad && !L.lo && zm >= s.axF + Ra && vm < 1.20) {
        quad(A.trim, G[i][j], G[i+1][j], G[i+1][j+1], G[i][j+1], inner);
        continue;
      }
      if (s.splitter && !L.lo && vm < 0.50 && zm > s.axR + Ra && zm < s.axF - Ra) {
        quad(A.trim, G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1], inner);
        continue;
      }
      const side = vm > 4.5 && vm < 6 && zm > sideA && zm < sideB && Math.abs(zm - s.bz) > 0.05 && (s.cz == null || Math.abs(zm - s.cz) > 0.045) && (s.sideGlass || gap > 0.15);
      const screen = vm > 6.0 && (glazing || gap > 0.06) && ((zm > s.roofF && zm < s.cowl) || (zm > s.deck && zm < s.roofR));
      const glass = side || screen;
      const roofPanel = kind !== 'sedan' && vm >= (s.sideGlass ? 7 : 6) && zm >= s.roofR && zm <= s.roofF;
      const frame = vm > 4.5 && zm > sideA && zm < sideB && (s.sideGlass || gap > 0.15);
      const pillar = !L.lo && !glass && ((roofPanel && kind !== 'hatch') || (frame && (vm < 6 || kind === 'sport')));
      quad(glass ? A.glass : pillar ? A.trim : A.paint, G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1], pillar ? inner : white);
      if (!L.lo && !glass && vm > 4.5 && q.g > 0.5) { // 车顶和立柱的内衬
        const w = [zs[i], zs[i + 1]].map((z) => [vert(z, j / L.sv, -0.02), vert(z, (j + 1) / L.sv, -0.02)]);
        quad(A.trim, w[0][0], w[1][0], w[1][1], w[0][1], inner);
      }
    }
  }
  if (hoodVent) {
    // 用原机盖边界缝合凹槽，槽底向风挡逐渐下沉，在后端露出斜向的排气道。
    const first = zs.indexOf(s.cowl), last = zs.indexOf(hoodVentEnd);
    const wide = 5.5 * L.sv, narrow = 7 * L.sv;
    const section = (i, j) => {
      const t = (zs[i] - s.cowl) / (hoodVentEnd - s.cowl), across = (j - wide) / (narrow - wide);
      const outer = 5.71 + .43 * t, innerEdge = 6.34 - .16 * t;
      const lipZ = mix(s.cowl + .040, hoodVentEnd - .015, t)
        - .028 * Math.sin(across * Math.PI) * (1 - t);
      const v = mix(outer, innerEdge, across);
      const lip = vert(lipZ, v);
      const shoulder = vert(mix(zs[i], lipZ, .56), mix(j / L.sv, v, .56));
      const floor = vert(lipZ + (1 - t) * .024, mix(v, (outer + innerEdge) / 2, .28));
      floor.p[1] -= .002 + .038 * (1 - t) ** .85;
      return { skin: G[i][j], shoulder, lip, floor };
    };
    const grid = zs.slice(first, last + 1).map((_, i) =>
      Array.from({length: narrow - wide + 1}, (_, j) => section(first + i, wide + j)));
    const at = (i, j) => grid[i - first][j - wide];
    const edge = [];
    for (let i = first; i <= last; i++) edge.push([i, wide]);
    for (let j = wide + 1; j <= narrow; j++) edge.push([last, j]);
    for (let i = last - 1; i >= first; i--) edge.push([i, narrow]);
    for (let j = narrow - 1; j > wide; j--) edge.push([first, j]);
    const rim = edge.map(([i,j]) => at(i,j));
    for (let k = 0; k < rim.length; k++) {
      const next = (k + 1) % rim.length, a = rim[k], b = rim[next];
      quad(A.paint, a.skin, b.skin, b.shoulder, a.shoulder, white);
      quad(A.paint, a.shoulder, b.shoulder, b.lip, a.lip, white);
      const back = edge[k][0] === first && edge[next][0] === first;
      const normal = new THREE.Vector3().crossVectors(
        new THREE.Vector3().fromArray(a.floor.p).sub(new THREE.Vector3().fromArray(a.lip.p)),
        new THREE.Vector3().fromArray(b.lip.p).sub(new THREE.Vector3().fromArray(a.lip.p))).normalize().toArray();
      const wall = [a.lip, b.lip, b.floor, a.floor].map((q, index) =>
        ({ p: q.p, n: !back && index < 2 ? q.n : normal }));
      quad(back ? A.trim : A.paint, ...wall, back ? inner : white);
    }
    for (let i = first; i < last; i++) for (let j = wide; j < narrow; j++) {
      quad(A.trim, at(i,j).floor, at(i+1,j).floor,
        at(i+1,j+1).floor, at(i,j+1).floor, [0.017, 0.015, 0.014]);
    }
  }
  // 贴在曲面上的一块（车灯、格栅、门缝、饰条）；贴到前后尖端时按超椭圆向端面加密，避免割弦陷进车身
  const patch = (acc, z0, z1, v0, v1, nz, nvv, col, off = 0.006) => {
    nz = Math.max(1, Math.round(nz * L.pd)); nvv = Math.max(1, Math.round(nvv * L.pd));
    if (L.lo) off = 0.02 + off; // 低分辨率下贴片浮高一点，免得和车身打架
    const endR = z0 <= s.zR + 1e-5, endF = z1 >= s.zF - 1e-5;
    const g = [];
    for (let i = 0; i <= nz; i++) {
      const r = i / nz;
      const u = endR && !endF ? Math.pow(r, 1.85) : endF && !endR ? 1 - Math.pow(1 - r, 1.85) : r;
      const row = [];
      for (let j = 0; j <= nvv; j++) row.push(vert(mix(z0, z1, u), mix(v0, v1, j / nvv), off));
      g.push(row);
    }
    for (let i = 0; i < nz; i++) for (let j = 0; j < nvv; j++) quad(acc, g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1], col);
  };
  const f = L.fine ? 2 : 1, black = [0.012, 0.012, 0.014], chrome = [0.7, 0.71, 0.74];
  // 立在曲面上的小件：几何体的 +y 顺着曲面法线
  const up = new THREE.Vector3(0, 1, 0), nv3 = new THREE.Vector3(), qt = new THREE.Quaternion();
  const stick = (acc, geo, z, v, off, col) => {
    const q = vert(z, v, off), m = new THREE.Matrix4().makeRotationFromQuaternion(qt.setFromUnitVectors(up, nv3.set(q.n[0], q.n[1], q.n[2])));
    m.setPosition(q.p[0], q.p[1], q.p[2]);
    acc.add(geo, col, m); acc.add(geo, col, m, true);
  };
  const lampOff = L.lo ? 0.028 : 0.009;
  // 上、下轮廓分别用三次曲线描述，截面沿车头折角包到侧面。
  const nosePanel = (acc, a, b, color, off, heightSegments = 5) => {
    const coords = (path,t) => {
      const u = 1-t, weights = [u*u*u,3*t*u*u,3*t*t*u,t*t*t];
      let width = 0, height = 0;
      for (let i=0; i<4; i++) { width += weights[i]*path[i][0]; height += weights[i]*path[i][1]; }
      return [width,height];
    };
    const sample = (t,v) => {
      const [x0,y0] = coords(a,t), [x1,y1] = coords(b,t);
      const width = mix(x0,x1,v);
      return vert(width < .001 ? s.zF : noseZ(width),mix(y0,y1,v),off);
    };
    const n = L.lo ? 6 : 16, rows = L.lo ? 1 : heightSegments;
    for (let i=0; i<n; i++) for (let j=0; j<rows; j++)
      quad(acc,sample((i+1)/n,j/rows),sample(i/n,j/rows),sample(i/n,(j+1)/rows),sample((i+1)/n,(j+1)/rows),color);
  };
  // 在车壳实际三角面上求灯座深度，使灯面也能贴合较粗的年代模型。
  const frontProjection = (minX, minY, maxY) => {
    const front = [];
    const addFace = (a, b, c) => {
      const bx = b[0] - a[0], by = b[1] - a[1], cx = c[0] - a[0], cy = c[1] - a[1];
      const det = bx * cy - by * cx;
      const xmax = Math.max(a[0], b[0], c[0]), ymin = Math.min(a[1], b[1], c[1]), ymax = Math.max(a[1], b[1], c[1]);
      if (det <= 1e-9 || xmax < minX || ymax < minY || ymin > maxY) return;
      front.push({ a, xmin: Math.min(a[0], b[0], c[0]), xmax, ymin, ymax,
        bx: bx / det, by: by / det, cx: cx / det, cy: cy / det, bz: b[2] - a[2], cz: c[2] - a[2] });
    };
    for (let i = 0; i < zs.length - 1; i++) {
      if (zs[i + 1] < s.axF) continue;
      for (let j = 0; j < nv; j++) {
        const a = G[i][j].p, b = G[i + 1][j].p, c = G[i + 1][j + 1].p, d = G[i][j + 1].p;
        addFace(a, c, b); addFace(a, d, c);
      }
    }
    return (x, y) => {
      let depth = -Infinity;
      for (const f of front) {
        if (x < f.xmin || x > f.xmax || y < f.ymin || y > f.ymax) continue;
        const dx = x - f.a[0], dy = y - f.a[1];
        const u = dx * f.cy - dy * f.cx, v = f.bx * dy - f.by * dx;
        if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001)
          depth = Math.max(depth, f.a[2] + u * f.bz + v * f.cz);
      }
      return depth;
    };
  };
  yield;
  if (kind === 'hatch') {
    const shellDepth = frontProjection(0, .55, .88);
    const yc = .712, rake = .27, x0 = .45 * s.hw, x1 = .99 * s.hw, cuts = 40, cap = [];
    for (let i = 0; i <= cuts; i++) {
      yield;
      const x = mix(x0, x1, i / cuts);
      let capZ = -Infinity;
      for (let j = 0; j <= 12; j++) {
        const y = yc - .147 + j * .294 / 12;
        capZ = Math.max(capZ, shellDepth(x, y) + rake * (y - yc));
      }
      cap.push(capZ);
    }
    const lampSurface = (width, y, lift, mounted) => {
      const x = s.hw * width, t = Math.max(0, Math.min(cuts - .0001, (x - x0) / (x1 - x0) * cuts));
      const i = Math.floor(t), z = mounted ? shellDepth(x, y) : mix(cap[i], cap[i + 1], t - i) - rake * (y - yc);
      const slope = (cap[i] - cap[i + 1]) * cuts / (x1 - x0), len = Math.hypot(slope, rake, 1);
      return { p: [x, y, z + lift], n: [slope / len, rake / len, 1 / len] };
    };
    const sections = L.lo ? 16 : 32;
    // 每层由外向内指定半宽、半高、圆角指数、上沿横向偏移和浮高。
    const profiles = [
      [.207, .137, .56, .036, .003], [.198, .130, .56, .033, .009],
      [.123, .111, .94, .004, .011], [.115, .100, 1, 0, .015],
      [.099, .085, 1, 0, .013], [.082, .071, 1, 0, .008],
      [.044, .038, 1, 0, .013],
    ];
    const bands = [[A.trim, inner], [A.trim, black], [A.metal, [.12, .13, .145]],
      [A.head, white], [A.metal, [.053, .058, .068]], [A.trim, black]];
    const surround = profiles.map(([rx, ry, power, slant, lift], layer) =>
      Array.from({ length: sections }, (_, i) => {
        const angle = i * 2 * Math.PI / sections, x = Math.cos(angle), y = Math.sin(angle);
        const side = Math.sign(x) * Math.abs(x) ** power, up = Math.sign(y) * Math.abs(y) ** power;
        return lampSurface(.738 + rx * side + slant * up, yc + ry * up + slant * .28 * side, lift, layer === 0);
      }));
    const center = lampSurface(.738, yc, .023, false);
    for (let i = 0; i < sections; i++) {
      const next = (i + 1) % sections;
      for (let j = 0; j < bands.length; j++) {
        const [acc, color] = bands[j], outer = surround[j], inside = surround[j + 1];
        quad(acc, inside[i], inside[next], outer[next], outer[i], color);
      }
      const lens = surround[surround.length - 1], a = lens[i], b = lens[next];
      A.metal.tri(center, a, b, inner);
      A.metal.tri(mir(center), mir(b), mir(a), inner);
    }
    const shutLine = (i, edge) => {
      const t = i / 14;
      return lampSurface(.556 * t, .745 + .004 * t * t + edge * .007, .003, true);
    };
    for (let i = 0; i < 14; i++)
      quad(A.trim, shutLine(i + 1, 0), shutLine(i, 0), shutLine(i, 1), shutLine(i + 1, 1), black);
  } else if (s.splitter) {
    // 同一块灯罩按实际高度分出导光面；灯舱跨过车角时仍保持短而平的刀锋轮廓。
    const shellDepth = frontProjection(.38, .41, .69);
    const layers = [0, 0.11, 0.30, 0.60, 0.90, 1];
    const segments = L.lo ? 8 : 20;
    const rings = [];
    for (let i = 0; i <= segments; i++) {
      const along = i / segments;
      const y = 0.425 + 0.118 * along + 0.034 * along * along;
      const height = 0.004 + 0.082 * Math.sin(along * Math.PI / 2);
      const column = layers.map(layer => {
        const x = s.hw * mix(0.415, mix(0.922, 0.947, layer), along);
        const py = y + layer * height, z = shellDepth(x, py);
        const dx = (z - shellDepth(x + .001, py)) / .001;
        const dy = (z - shellDepth(x, py + .001)) / .001;
        const length = Math.hypot(dx, dy, 1);
        return { p: [x, py, z + lampOff], n: [dx / length, dy / length, 1 / length] };
      });
      rings.push(column);
    }
    for (let i = 0; i < segments; i++) for (let j = 0; j < layers.length - 1; j++) {
      const t = (i + 0.5) / segments;
      const emitter = (j === 3 && t > 0.16) || (j === 1 && t > 0.35);
      const join = !L.lo && i === Math.floor(segments * 0.8);
      const lit = emitter && !join;
      quad(lit ? A.head : A.trim, rings[i+1][j], rings[i][j], rings[i][j+1], rings[i+1][j+1], lit ? white : black);
    }
  } else if (s.clad) {
    // 按实际高度放样，跨过车头转角的横灯与竖灯共用同一截面。
    const panel = (acc, color, bottomA, bottomB, topA, topB) => {
      const span = Math.max(Math.abs(bottomB[0] - bottomA[0]), Math.abs(topB[0] - topA[0]));
      const count = Math.max(1, Math.ceil(span * (L.lo ? 9 : 24)));
      const point = (a,b,t) => {
        const w = mix(a[0],b[0],t), z = w === 0 ? s.zF : noseZ(w);
        const y = mix(a[1],b[1],t);
        const shoulder = 1 - .027 * sstep(.72,1.08,y);
        return new THREE.Vector3(w * s.hw * shoulder, y, z + mix(a[2],b[2],t));
      };
      let a = point(bottomA,bottomB,0), b = point(topA,topB,0);
      for (let i = 1; i <= count; i++) {
        const c = point(bottomA,bottomB,i/count), d = point(topA,topB,i/count);
        const n = new THREE.Vector3().subVectors(c,a).cross(new THREE.Vector3().subVectors(b,a)).normalize().toArray();
        const v = p => ({ p: p.toArray(), n });
        quad(acc,v(c),v(a),v(b),v(d),color);
        a = c; b = d;
      }
    };
    const bar = (acc,color,left,right,bottom,top,dz) =>
      panel(acc,color,[left,bottom,dz],[right,bottom,dz],[left,top,dz],[right,top,dz]);
    const graphite = [.055,.060,.064], edge = [.13,.135,.14];
    bar(A.trim,black,0,.961,.960,1.078,.013);
    if (!L.lo) {
      for (let row = 0; row < 2; row++) for (let i = 0; i < 12; i++) {
        const x = .006 + i * .040 + row * .013, y = .976 + row * .038;
        panel(A.trim,inner,[x,y,.016],[x+.007,y,.016],[x+.013,y+.017,.016],[x+.020,y+.017,.016]);
        panel(A.trim,inner,[x+.030,y,.016],[x+.036,y,.016],[x+.019,y+.017,.016],[x+.025,y+.017,.016]);
        bar(A.trim,inner,x+.014,x+.024,y+.014,y+.020,.016);
      }
      bar(A.trim,graphite,0,.51,.957,.966,.016);
    }
    panel(A.trim,black,[.869,.653,.024],[.942,.653,.031],[.875,1.011,.016],[.967,1.068,.021]);
    panel(A.trim,graphite,[.882,.650,.029],[.940,.650,.035],[.871,.664,.029],[.948,.664,.035]);
    panel(A.head,white,[.898,.670,.031],[.932,.670,.037],[.889,.686,.032],[.940,.686,.038]);
    panel(A.head,white,[.889,.686,.032],[.940,.686,.038],[.898,.992,.029],[.949,.992,.032]);
    for (const [left,right] of [[.516,.688],[.696,.959]]) {
      for (const y of [.975,1.029]) {
        panel(A.head,white,[left+.009,y,.026],[right-.008,y,.026],[left,y+.008,.030],[right,y+.008,.030]);
        bar(A.head,white,left,right,y+.008,y+.029,.030);
        panel(A.head,white,[left,y+.029,.030],[right,y+.029,.030],[left+.009,y+.036,.026],[right-.008,y+.036,.026]);
      }
    }
    if (!L.lo) {
      // 护杠从进气口折向包角。每列是下缘、迎光棱和上缘，邻面共边。
      const wrap = [
        [[0,.588,.038],[0,.650,.056],[0,.673,.021]],
        [[.468,.588,.038],[.49,.650,.056],[.502,.673,.021]],
        [[.507,.579,.041],[.535,.640,.057],[.551,.664,.023]],
        [[.642,.451,.061],[.731,.501,.070],[.747,.519,.034]],
        [[.685,.416,.069],[.769,.476,.067],[.781,.495,.032]],
        [[.744,.410,.069],[.813,.473,.064],[.818,.491,.031]],
        [[.949,.400,.048],[.956,.465,.054],[.958,.481,.024]],
        [[.986,.393,.007],[.986,.450,.016],[.986,.463,-.007]],
      ];
      const strip = (acc, color, columns, row) => {
        for (let i = 1; i < columns.length; i++) {
          const a = columns[i-1], b = columns[i];
          panel(acc,color,a[row],b[row],a[row+1],b[row+1]);
        }
      };
      strip(A.trim,graphite,wrap,0);
      strip(A.trim,[.087,.091,.095],wrap,1);
      panel(A.trim,inner,[.700,.495,.038],[.957,.480,.022],[.590,.610,.024],[.932,.628,.017]);
      bar(A.trim,graphite,0,.51,.514,.537,-.017);
      // 底边先向前卷，再沿斜面升至进气口。端面的截线直接延续到两侧黑色包角。
      const plate = [
        [[0,.267,-.029],[0,.277,.027],[0,.300,.063],[0,.406,.096],[0,.436,.090],[0,.455,.054]],
        [[.475,.267,-.029],[.482,.277,.027],[.484,.300,.063],[.440,.406,.096],[.438,.436,.090],[.432,.455,.054]],
        [[.641,.273,-.028],[.650,.283,.024],[.643,.303,.063],[.531,.405,.093],[.515,.435,.087],[.495,.450,.052]],
        [[.725,.285,-.026],[.728,.292,.019],[.703,.309,.055],[.605,.400,.089],[.576,.427,.080],[.552,.444,.052]],
      ];
      const finishes = [[A.trim,edge],[A.trim,[.33,.33,.32]],[A.trim,[.58,.57,.55]],[A.trim,[.65,.64,.62]],[A.metal,[.55,.54,.51]]];
      for (let j = 0; j < finishes.length; j++) {
        // 第一段斜面单独放样凹槽；外侧圆角保持光滑。
        strip(...finishes[j], j === 2 ? plate.slice(1) : plate, j);
      }
      const grooveRow = ([t,depth]) => {
        const y = mix(plate[0][2][1],plate[0][3][1],t), z = mix(plate[0][2][2],plate[0][3][2],t);
        const end = mix(plate[1][2][0],plate[1][3][0],t);
        const points = [[0,y,z]];
        for (const start of [.157,.335]) {
          const x = start + (1-t)*.050;
          points.push([x,y,z],[x+.011,y,z-depth],[x+.064,y,z-depth],[x+.078,y,z]);
        }
        points.push([end,y,z]);
        return points;
      };
      const grooves = [[0,0],[.08,0],[.18,.018],[.77,.021],[.87,0],[1,0]].map(grooveRow);
      for (let i = 1; i < grooves.length; i++) {
        const a = grooves[i-1], b = grooves[i];
        for (let j = 0; j < a.length-1; j++) {
          const stamped = i > 1 && i < grooves.length-1 && (j === 2 || j === 6);
          panel(A.trim,stamped ? [.24,.235,.23] : finishes[2][1],a[j],a[j+1],b[j],b[j+1]);
        }
      }
      const corners = [
        plate[plate.length-1],
        [[.784,.285,-.026],[.780,.292,.021],[.769,.309,.054],[.695,.380,.074],[.670,.411,.066],wrap[3][0]],
        [[.878,.297,-.048],[.875,.302,.011],[.870,.320,.043],[.791,.365,.068],[.739,.399,.068],wrap[4][0]],
        [[.950,.314,-.042],[.949,.322,-.003],[.950,.335,.032],[.947,.371,.050],[.947,.391,.052],wrap[6][0]],
        [[.980,.328,-.063],[.986,.334,-.040],[.990,.346,-.021],[.991,.366,-.005],[.988,.383,.007],wrap[7][0]],
      ];
      for (let j = 0; j < finishes.length; j++)
        strip(A.trim,j < 2 ? inner : graphite,corners,j);
    }
  } else {
    // 中段收成细导光条，转角的光带向翼子板抬起并收尖。
    const tip = s.boxy ? 3.84 : 3.80;
    nosePanel(A.trim, [[0,3.52],[.59,3.52],[.89,3.48],[.978,tip+.04]],
      [[0,3.75],[.59,3.75],[.93,3.83],[.978,tip+.07]], black,lampOff,2);
    nosePanel(A.head, [[0,3.61],[.59,3.61],[.90,3.62],[.968,tip+.015]],
      [[0,3.70],[.59,3.70],[.91,3.75],[.968,tip+.045]], white,lampOff+.006,1);
  }
  yield;
  if (!L.lo && (kind === 'sedan' || s.boxy)) {
    nosePanel(A.trim, [[.81,.60],[.86,.54],[.94,.57],[.96,.65]],
      [[.81,.66],[.87,.94],[.94,1.87],[.954,2.42]], black,.013);
  }
  const intW = kind === 'sport' ? 0.84 : s.clad ? 0.72 : 0.64;
  const iz0 = s.zF - s.rf * tForW(intW, s.nf), iv0 = kind === 'sport' ? 0.25 : 0.42, iv1 = kind === 'sport' ? 2.02 : 1.72;
  if (L.lo) {
    patch(A.trim, iz0, s.zF, iv0, iv1, 6 * f, 3 * f, black);
  } else for (const [start, end] of vents) {
    const first = zs.indexOf(start), last = zs.indexOf(end);
    const bottom = L.sv / 2, top = L.sv * openingTop;
    const inset = (i, j, depth) => {
      const [x, y, z] = G[i][j].p;
      const t = (j - bottom) / (top - bottom);
      return new THREE.Vector3(x * (1 - depth * 0.24), y + (0.5 - t) * depth * 0.24, z - depth);
    };
    // 相邻平面各自保留法线，让口沿、叶片前缘和槽底有清晰的明暗转折。
    const face = (acc, a, b, c, d, color) => {
      const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize().toArray();
      const [va, vb, vc, vd] = [a, b, c, d].map(p => ({ p: p.toArray(), n: normal }));
      quad(acc, va, vd, vc, vb, color);
    };
    const depth = s.splitter ? 0.145 : 0.096;
    for (let i = first; i < last; i++) {
      yield;
      const point = (k, t, dist) => inset(k, bottom, dist).lerp(inset(k, top, dist), t);
      for (let j = bottom; j < top; j++) {
        face(A.trim, inset(i, j, depth), inset(i, j + 1, depth), inset(i + 1, j + 1, depth), inset(i + 1, j, depth), black);
        if (i === first) face(A.trim, inset(i, j, 0), inset(i, j + 1, 0), inset(i, j + 1, depth), inset(i, j, depth), inner);
        if (i + 1 === last && end < s.zF) face(A.trim, inset(last, j, depth), inset(last, j + 1, depth), inset(last, j + 1, 0), inset(last, j, 0), inner);
      }
      for (const j of [bottom, top]) {
        const near = j === bottom ? 0 : depth, far = depth - near;
        face(A.trim, inset(i, j, near), inset(i, j, far), inset(i + 1, j, far), inset(i + 1, j, near), inner);
      }
      if (s.splitter || s.clad || kind === 'hatch') continue;
      for (const t of [0.38, 0.71]) {
        const edge = depth * 0.27;
        face(A.metal, point(i, t, edge), point(i, t + 0.065, edge), point(i + 1, t + 0.065, edge), point(i + 1, t, edge), [0.09, 0.09, 0.10]);
        face(A.trim, point(i, t + 0.065, edge), point(i, t + 0.15, depth), point(i + 1, t + 0.15, depth), point(i + 1, t + 0.065, edge), inner);
      }
    }
    if (kind === 'hatch') {
      // 格栅内唇紧扣已挖开的保险杠：沿横边收窄，转角处加厚，与蜂窝背板留出层次。
      const lip = (i, j) => {
        const p = inset(i, j, 0), t = (j - bottom) / (top - bottom);
        const corner = Math.min(1, p.x / G[first][j].p[0]) ** 6;
        p.x *= .969;
        p.y += (1 - 2 * t) * (.012 + corner * .009);
        p.z -= .016;
        return p;
      };
      const rim = [.053, .056, .060];
      for (let i = first; i < last; i++) {
        face(A.trim, inset(i, bottom, 0), lip(i, bottom), lip(i + 1, bottom), inset(i + 1, bottom, 0), rim);
        face(A.trim, lip(i, top), inset(i, top, 0), inset(i + 1, top, 0), lip(i + 1, top), rim);
      }
      for (let j = bottom; j < top; j++)
        face(A.trim, inset(first, j, 0), inset(first, j + 1, 0), lip(first, j + 1), lip(first, j), rim);
    }
    if (s.splitter || kind === 'hatch') {
      const columns = Math.max(3,Math.round((G[first][bottom].p[0] - G[last][bottom].p[0]) / (L.fine ? .041 : .066)));
      const rows = L.fine ? 6 : 4;
      const at = (x,y) => {
        const target = mix(G[first][bottom].p[0], G[last][bottom].p[0], Math.max(0,Math.min(1,x)));
        let k = first;
        while (k < last - 1 && G[k+1][bottom].p[0] > target) k++;
        const f = (target-G[k][bottom].p[0])/(G[k+1][bottom].p[0]-G[k][bottom].p[0] || 1);
        const row = bottom + (top-bottom) * Math.max(0,Math.min(1,y));
        const j = Math.min(top-1,Math.floor(row));
        return inset(k,j,depth*.80).lerp(inset(k+1,j,depth*.80),f)
          .lerp(inset(k,j+1,depth*.80).lerp(inset(k+1,j+1,depth*.80),f),row-j);
      };
      // 每个六边形只画三个共享边，边缘格子裁到内壁。
      for (let row = -1; row <= rows; row++) for (let col = -1; col <= columns; col++) {
        if (col === -1) yield;
        const x = (col + (row & 1)*.5) / columns, y = row / rows;
        const nodes = [[0,-2/3],[.5,-1/3],[.5,1/3],[0,2/3]];
        for (let edge = 0; edge < 3; edge++) {
          const [ax,ay] = nodes[edge], [bx,by] = nodes[edge+1];
          const dx = (by-ay)*.065/columns, dy = -(bx-ax)*.065/rows;
          face(A.trim,at(x+ax/columns,y+ay/rows),at(x+bx/columns,y+by/rows),
            at(x+bx/columns+dx,y+by/rows+dy),at(x+ax/columns+dx,y+ay/rows+dy),[.034,.032,.031]);
        }
      }
    }
  }
  yield;
  const plate = (z0, z1, v0, v1) => { // 蓝底白边的牌照
    patch(A.trim, z0, z1, v0, v1, 3, 2, [0.012, 0.03, 0.16], 0.012);
    for (const [a, b] of [[0, 0.08], [0.92, 1]]) patch(A.metal, z0, z1, mix(v0, v1, a), mix(v0, v1, b), 3, 1, [0.8, 0.8, 0.8], 0.013);
  };
  const rpT = tForW(0.23 / s.hw, s.nr);
  if (s.splitter && !L.lo) {
    const last = zs.indexOf(tailCorner), rows = [], widths = [];
    const graphite = [.026, .024, .024], plateColor = [.043, .038, .036];
    for (let i = 0; i <= last; i++) {
      const z = zs[i], width = i ? (1 - (1 - (z - s.zR) / s.rr) ** s.nr) ** (1 / s.nr) : 0;
      const end = sstep(tailTip, s.zR + .10, z), corner = sstep(.80, .996, width);
      const upper = .12 * Math.sin(Math.PI / 2 * sstep(.33, .79, width)) * end;
      const lower = .093 * Math.sin(Math.PI / 2 * sstep(.44, .85, width)) * end;
      const lowerLip = .015, shelf = mix(.55, .59, corner);
      const frame = sstep(.26, .24, width), radius = 2 * L.sv;
      const sample = (t, depth = 0) => {
        const h = t * radius, j = Math.min(radius - 1, Math.floor(h)), f = h - j;
        const a = G[i][radius + j], b = G[i][radius + j + 1];
        const n = a.n.map((value, k) => mix(value, b.n[k], f));
        const p = a.p.map((value, k) => mix(value, b.p[k], f) - depth * end * n[k]);
        return { p, n };
      };
      // 截面从下向上依次接回扩散器、格网、两道灯刃和鸭尾；内侧灯尖与灯腔共边。
      const section = [
        [0, 0], [lowerLip, 0], [lowerLip + .023, .038],
        [mix(lowerLip + .023, shelf, .18), .044], [mix(lowerLip + .023, shelf, .22), .045 + .015 * frame],
        [mix(lowerLip + .023, shelf, .90), .055 + .015 * frame], [mix(lowerLip + .023, shelf, .94), .055],
        [shelf, .057], [shelf + .055, .032],
        [.696 - lower / 2, .032], [.696 + lower / 2, .020],
        [.847 - upper / 2, .020], [.847 + upper / 2, .015],
        [.945, .024], [.969, .022], [.985, .012], [1, 0],
      ];
      const collapse = sstep(s.zR + .13, tailTip, z), side = sstep(tailTip, tailCorner, z);
      rows.push(section.map(([h, depth], k) => {
        const pinched = k === 0 || k === 16 ? h : mix(h, .81, collapse);
        return sample(mix(pinched, k / 16, side), k < 9 ? depth * sstep(.98, .92, width) : depth);
      }));
      widths.push(width);
    }
    const across = (u, k) => {
      u = Math.max(0, Math.min(widths[last], u));
      let i = 0;
      while (i + 1 < last && widths[i + 1] < u) i++;
      const a = rows[i][k], b = rows[i + 1][k], t = (u - widths[i]) / (widths[i + 1] - widths[i]);
      return {p: a.p.map((x, j) => mix(x, b.p[j], t)), n: a.n.map((x, j) => mix(x, b.n[j], t))};
    };
    // 网面上缘较窄，外侧红色围板斜向扩散器；边界和相邻的横向网格一起移动。
    const grilleWidth = .945, grilleEnd = zs.indexOf(tailZ(grilleWidth));
    const sweep = [0, .012, .040, .19, .23, .84, .88, .96, 1];
    const shell = rows.map((row, i) => row.map((q, k) => {
      if (k < 1 || k > 8 || widths[i] >= .997) return q;
      const shift = .114 * sstep(.55, grilleWidth, widths[i]) * sstep(.997, grilleWidth, widths[i]);
      return across(widths[i] - shift * sweep[k], k);
    }));
    for (let i = 0; i < last; i++) {
      const u = (widths[i] + widths[i + 1]) / 2, a = shell[i], b = shell[i + 1];
      for (let k = 0; k < a.length - 1; k++) {
        const paint = k >= 14 || (k < 8 && i >= grilleEnd) || zs[i] >= tailTip;
        const lit = (k === 9 && u > .44 || k === 11 && u > .33);
        const lens = u > .33 && k === 12 && zs[i] < tailTip;
        const acc = paint ? A.paint : lit ? A.tail : lens ? A.lens : A.trim;
        const col = paint || lit || lens ? white : k === 4 && u < .26 ? plateColor : k === 7 || k === 13 ? graphite : black;
        quad(acc, a[k], b[k], b[k + 1], a[k + 1], col);
      }
    }
    if (!L.lo) {
      // 用半六边形共享三条边，压到斜向收口的格网轮廓内，中央让出内凹的牌框。
      const cols = L.fine ? 23 : 15, count = L.fine ? 5 : 3;
      const at = (u, v) => {
        u = Math.max(0, Math.min(grilleWidth, u));
        let i = 0;
        while (i + 1 < last && widths[i + 1] < u) i++;
        const left = shell[i], right = shell[i + 1], t = (u - widths[i]) / (widths[i + 1] - widths[i]);
        const q = j => left[j].p.map((p, k) => mix(p, right[j].p[k], t));
        const levels = [0, .18, .22, .90, .94, 1];
        let j = 0;
        while (j < 4 && levels[j + 1] < v) j++;
        const a = q(j + 2), b = q(j + 3), n = left[j + 2].n;
        const h = (v - levels[j]) / (levels[j + 1] - levels[j]);
        return {p: a.map((p, k) => mix(p, b[k], h) + .005 * n[k]), n};
      };
      const nodes = [[0, -2/3], [.5, -1/3], [.5, 1/3], [0, 2/3]];
      for (let row = 0; row <= count; row++) for (let col = 0; col < cols; col++) {
        const x = (col + (row & 1) / 2) / cols * grilleWidth, y = row / count;
        if (x < .267 && y > .12 && y < .98) continue;
        for (let k = 0; k < 3; k++) {
          const [ax, ay] = nodes[k], [bx, by] = nodes[k + 1];
          const x0 = x + ax * grilleWidth / cols, x1 = x + bx * grilleWidth / cols;
          const y0 = y + ay / count, y1 = y + by / count;
          if (Math.min(y0, y1) < 0 || Math.max(y0, y1) > 1 || Math.max(x0, x1) > grilleWidth) continue;
          const dx = (by - ay) * .086 / cols, dy = (ax - bx) * .086 / count;
          quad(A.trim, at(x0, y0), at(x0 + dx, y0 + dy), at(x1 + dx, y1 + dy), at(x1, y1), [.076,.074,.070]);
        }
      }
    }
  } else if (s.splitter) {
    // 粗档只在原车壳上取三处灯刃顶点，保留早期赛车的多边形侧影。
    const shoulder = zs.indexOf(tailZ(.84)), tip = zs.indexOf(tailTip);
    const at = (i, v) => {
      const row = v * L.sv, base = Math.floor(row), a = G[i][base], b = G[i][base + 1];
      const n = a.n.map((x, j) => mix(x, b.n[j], row - base));
      return {p: a.p.map((x, j) => mix(x, b.p[j], row - base) + .010 * n[j]), n};
    };
    for (const [v, start, height] of [[3.48, .35, .19], [3.16, .53, .15]]) {
      const a = at(0, v), b = at(shoulder, v);
      const inner = {p: a.p.map((x, j) => mix(x, b.p[j], start)), n: a.n};
      const low = at(shoulder, v - height / 2), high = at(shoulder, v + height / 2), point = at(tip, v);
      A.tail.tri(inner, high, low, white); A.tail.tri(mir(inner), mir(low), mir(high), white);
      A.tail.tri(low, high, point, white); A.tail.tri(mir(low), mir(point), mir(high), white);
    }
  } else {
    const rearLampStart = kind === 'hatch' || s.clad ? .66 : 0;
    const rearLampZ = s.zR + (rearLampStart ? s.rr * tForW(rearLampStart, s.nr) : 0);
    const wrapZ = s.zR + s.rr * .59;
    patch(A.lens, rearLampZ, wrapZ, 3.04, 3.64, 12 * f, 2, white, 0.008);
    patch(A.tail, rearLampZ, wrapZ, 3.38, 3.53, 12 * f, 1, white, 0.012);
  }
  yield;
  if (s.clad || kind === 'hatch') {
    const corner = s.zR + s.rr * tForW(0.87, s.nr);
    patch(A.tail, corner, corner + 0.032, 2.45, 3.41, 4, 3, white, 0.014);
  }
  if (L.fine) {
    // 后备箱盖缝 + 引擎盖前缘及两侧分缝
    patch(A.trim, s.deck - 0.004, s.deck + 0.004, 4.62, 8, 1, 12, black, 0.003);
    patch(A.trim, s.zR + s.rr * 0.5, s.deck, 4.58, 4.62, 12, 1, black, 0.003);
  }
  if (!L.lo && !s.boxy) {
    // 机盖分缝从风挡外角向鼻尖内收，折线下方的曲面形成两侧翼子板的高光脊。
    const edge = (t,dv) => vert(mix(s.cowl+.035,s.zF-.085,t),mix(5.02,s.splitter ? 6.65 : 5.82,t)+dv,.005);
    for (let i=0;i<20;i++) {
      const a=i/20,b=(i+1)/20;
      quad(A.trim,edge(a,0),edge(b,0),edge(b,.028),edge(a,.028),inner);
    }
  }
  if (!sportRear) patch(A.trim, s.zR, s.zR + s.rr*tForW(0.76,s.nr), 0.3, 1.65, 6*f, 3*f, black);
  if (sportRear) {
    // 后窗下方的百叶压进机盖开孔；后角逐渐收窄，留出两侧红色翼肩和鸭尾。
    const first = zs.indexOf(deckTail), last = zs.indexOf(s.deck), outer = 6*L.sv;
    const ventPoint = (t,u,depth=0) => {
      const v = mix(8, 6.17+.22*(1-t)**2, u);
      const z = mix(deckTail+.022+.043*u**4, s.deck-.020-.022*u*u, t);
      const q = vert(z,v); q.p[1] -= depth; return q;
    };
    const bed = [];
    for (let i=first; i<=last; i++) {
      const t=(zs[i]-deckTail)/(s.deck-deckTail);
      bed.push(Array.from({length: nv-outer+1}, (_,j) => {
        const u=1-j/(nv-outer);
        return {skin:G[i][outer+j],lip:ventPoint(t,u),floor:ventPoint(t,u,.046)};
      }));
    }
    const rim=(a,b) => {
      quad(A.paint,a.skin,b.skin,b.lip,a.lip,white);
      quad(A.trim,a.lip,b.lip,b.floor,a.floor,inner);
    };
    for(let i=0;i<bed.length-1;i++) {
      const a=bed[i],b=bed[i+1]; rim(a[0],b[0]);
      for(let j=0;j<a.length-1;j++) {
        if(i===0)rim(a[j+1],a[j]);
        if(i===bed.length-2)rim(b[j],b[j+1]);
        quad(A.trim,a[j].floor,b[j].floor,b[j+1].floor,a[j+1].floor,black);
      }
    }
    for(const t of [.16,.40,.64,.88]) {
      const blade=(u,row) => {
        const bow=.045*u*u, depth=[.033,.006,.002,.013][row], time=t+[-.11,-.032,-.020,.008][row]-bow;
        return ventPoint(time,u,depth);
      };
      for (let i=0;i<8;i++) {
        const outer=.98-(i/8)*.956,inner=.98-((i+1)/8)*.956;
        for(let r=0;r<3;r++) quad(A.trim,blade(outer,r),blade(outer,r+1),blade(inner,r+1),blade(inner,r),
          r===1?[.076,.078,.080]:[.031,.034,.036]);
      }
    }
  }
  yield;
  if (!L.lo && !s.splitter) plate(s.zR, s.zR + s.rr * rpT, 1.92, 2.42);
  if (!L.lo) {
    // 沿玻璃与漆面实际相交的网格边描胶条，使前后立柱和窗沿在斜视时也连续。
    if (coupeWindows) {
      const post = (t,w) => {
        const z = mix(-.71,-.39,t)+w, [lo,hi] = canopyBounds(z);
        return vert(z,mix(lo,hi,t),.0025);
      };
      for (let i=0; i<8; i++) {
        const a=i/8, b=(i+1)/8;
        quad(A.trim,post(a,-.018),post(a,.018),post(b,.018),post(b,-.018),inner);
      }
    } else {
      patch(A.trim, sideA, sideB, 4.38, 4.5, 14 * f, 1, black, 0.005);
      if (glazing) {
        const upperRear = s.sideGlass[0][1], upperFront = s.sideGlass[3][1];
        const satin = s.boxy ? [0.37,0.39,0.41] : [0.19,0.21,0.22];
        patch(A.metal, upperRear, upperFront, 6.0, 6.07, 20, 1, satin, 0.005);
      } else {
        patch(A.trim, sideA, sideB, 5.96, 6.04, 14 * f, 1, inner, 0.006);
        for (const z of [sideA, sideB]) patch(A.trim, z - 0.009, z + 0.009, 4.5, 6.0, 1, 6, inner, 0.006);
      }
      patch(A.trim, s.roofF, s.cowl, 5.98, 6.07, 10 * f, 1, black, 0.006);
    }
    yield;
    patch(A.trim, s.cowl - 0.027, s.cowl, 6.0, 8, 1, 7, black, 0.007);
    const front = Math.min(s.cowl - 0.05, s.axF - Ra * 0.45);
    const rear = Math.max(sideA, s.axR + 0.04);
    const seams = s.seats > 2 ? [front, s.bz, rear] : [front, scoopFront];
    yield;
    for (const z of seams) {
      yield;
      if (s.splitter && z === scoopFront) {
        for (const [v0,v1] of [[0.72,scoopBottom],[scoopTop,4.45]]) {
          patch(A.trim, z-0.0035, z+0.0035, v0, v1, 1, 8, inner, 0.003);
        }
      } else if ((kind === 'sedan' || kind === 'hatch') && z === rear) {
        // 后门下沿向前收至后轮眉，锁止端仍对齐窗柱。
        const edge = (t, offset) => vert(z + .30 * (1 - t) ** 2 + offset, mix(.70, 4.5, t), .005);
        for (let j = 0; j < 14; j++) {
          const a = j / 14, b = (j + 1) / 14;
          quad(A.trim, edge(a, -.005), edge(a, .005), edge(b, .005), edge(b, -.005), black);
        }
      } else patch(A.trim, z - .005, z + .005, .7, 4.5, 1, 10 * f, black, .005);
    }
    const handles = s.seats === 2 ? [-0.30] : [s.bz + 0.14, s.boxy ? s.bz - 0.14 : rear + 0.16];
    yield;
    for (const z of handles) {
      yield;
      if (kind === 'sedan' || s.splitter) {
        patch(A.trim, z - .08, z + .08, 3.59, 3.70, 4, 2, inner, .006);
        patch(A.paint, z - .075, z + .075, 3.61, 3.69, 4, 2, white, .009);
        continue;
      }
      const pocket = new THREE.SphereGeometry(1, 12, 6);
      const grip = pocket.clone();
      pocket.scale(0.032, 0.012, 0.091);
      grip.scale(0.016, 0.022, 0.079);
      if (s.boxy) { pocket.rotateY(Math.PI / 2); grip.rotateY(Math.PI / 2); }
      yield;
      stick(A.trim, pocket, z, 3.58, 0.004, black);
      yield;
      stick(s.boxy ? A.trim : A.paint, grip, z, 3.58, 0.018, s.boxy ? inner : white);
    }
    if (s.boxy) patch(A.trim, s.zR + 0.35, rear, 3.68, 3.76, 8, 1, inner, 0.009);
  }
  if (s.splitter) {
    const first = zs.indexOf(scoopRear), last = zs.indexOf(scoopFront);
    const bottom = scoopBottom * L.sv, top = scoopTop * L.sv;
    const atDepth = (i, j, t) => {
      const [x, y, z] = G[i][j].p;
      const height = (j - bottom) / (top - bottom);
      const along = (zs[i] - scoopRear) / (scoopFront - scoopRear);
      // 宽口向后收至较窄的格网；门板一侧的内壁先顺着漆面向后，再向车内弯。
      const throat = scoopTrail(height) + .046 + along * (.176 + .046 * height);
      const inward = mix(t, t * t * (2 - t), along);
      return new THREE.Vector3(mix(x, .797 + .022 * height, inward), y + (.48 - height) * .067 * t, mix(z, throat, t));
    };
    const panel = (acc, a, b, c, d, col) => {
      const n = c.clone().sub(a).cross(b.clone().sub(a)).normalize().toArray();
      const vertex = p => ({ p: p.toArray(), n });
      quad(acc, vertex(a), vertex(b), vertex(c), vertex(d), col);
    };
    const lip = (i, j, k, h) => {
      const wall = (acc, d0, d1, col) => panel(acc, atDepth(i,j,d0), atDepth(k,h,d0),
        atDepth(k,h,d1), atDepth(i,j,d1), col);
      const levels = L.lo ? [0, .07, .60, 1] : [0, .07, .36, .60, .82, 1];
      const leading = i === last && k === last;
      const returnPoint = (row, t) => {
        const p = atDepth(last, row, t);
        if (t === 0) return G[last][row];
        const along = atDepth(last, row, Math.min(1, t + .01)).sub(atDepth(last, row, t - .01));
        const up = atDepth(last, Math.min(top, row + 1), t).sub(atDepth(last, Math.max(bottom, row - 1), t));
        return { p: p.toArray(), n: along.cross(up).normalize().toArray() };
      };
      for (let m = 1; m < levels.length; m++) {
        const a = levels[m-1], b = levels[m], painted = b <= (leading ? .60 : .07);
        const acc = painted ? A.paint : A.trim, col = painted ? white : [0.009,0.008,0.008];
        if (leading) quad(acc, returnPoint(j,a), returnPoint(h,a), returnPoint(h,b), returnPoint(j,b), col);
        else wall(acc, a, b, col);
      }
    };
    for (let i = first; i < last; i++) {
      lip(i, bottom, i + 1, bottom);
      lip(i + 1, top, i, top);
      for (let j = bottom; j < top; j++)
        panel(A.trim, atDepth(i,j,1), atDepth(i+1,j,1), atDepth(i+1,j+1,1), atDepth(i,j+1,1), black);
    }
    for (let j = bottom; j < top; j++) {
      lip(first, j + 1, first, j);
      lip(last, j, last, j + 1);
    }
    if (L.fine) {
      const screenPoint = (u, v) => {
        const h = v * (top - bottom), row = Math.min(top - 1, bottom + Math.floor(h));
        const a = atDepth(first, row, 1).lerp(atDepth(last, row, 1), u);
        const b = atDepth(first, row + 1, 1).lerp(atDepth(last, row + 1, 1), u);
        a.lerp(b, bottom + h - row);
        a.x += 0.003;
        return a;
      };
      // 槽底格网的两组斜丝共面，随底面收窄，边缘收进黑色内衬。
      const steel = [0.043, 0.041, 0.039];
      for (const slope of [-1, 1]) for (let line = -7; line < 8; line++) {
        const offset = line / 8 + (slope < 0 ? 1 : 0);
        const v0 = Math.max(0.04, slope > 0 ? -offset + 0.04 : offset - 0.96);
        const v1 = Math.min(0.96, slope > 0 ? 0.96 - offset : offset - 0.04);
        if (v1 <= v0) continue;
        const u0 = offset + slope * v0, u1 = offset + slope * v1;
        panel(A.trim, screenPoint(u0,v0), screenPoint(u0+0.012,v0),
          screenPoint(u1+0.012,v1), screenPoint(u1,v1), steel);
      }
    }
  }
  if (!s.clad && !s.splitter && !L.lo) patch(A.trim, s.axR + Ra + 0.02, s.axF - Ra - 0.02, 0.0, 0.55, 10 * f, 2, black, 0.007); // 侧裙
  if (s.clad) { // SUV 越野包围：炭灰磨砂侧护板 + 轮眉防擦条 + 前后银色下护板 + 车顶行李架
    const cladCol = [0.052, 0.055, 0.060];
    patch(A.trim, s.axR + Ra, s.axF - Ra, 0.0, 1.55, 10 * f, 2, cladCol, 0.010);
    if (!L.lo) {
      for (const za of [s.axF, s.axR]) patch(A.trim, za - Ra - 0.07, za + Ra + 0.07, 0.0, 1.15, 10, 1, cladCol, 0.013);
      patch(A.metal, s.zR, s.zR + s.rr * tForW(0.45, s.nr), 0.12, 0.75, 4, 1, [0.46, 0.47, 0.50], 0.012);
      const railPath = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12, z = mix(s.roofR - 0.05, s.roofF + 0.04, t);
        const [x,y] = S(z, 6.65, []);
        const lift = sstep(0, 0.14, t) * sstep(1, 0.83, t);
        railPath.push(new THREE.Vector3(x, y + 0.009 + 0.062 * lift, z));
      }
      const rail = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPath), 16, 0.025, 8, false);
      for (const fl of [false,true]) A.trim.add(rail, cladCol, null, fl);
    }
  }
  yield;
  if ((kind==='hatch'||s.clad) && !L.lo) {
    const back=s.zR-.020,plateY=s.clad?.78:.65;
    A.trim.add(new THREE.BoxGeometry(.53,.135,.023),[.027,.032,.035],T4(0,plateY,back));
    A.metal.add(new THREE.BoxGeometry(.49,.105,.009),[.79,.80,.73],T4(0,plateY,back-.017));
    const glassZ=mix(s.deck,s.roofR,.31),glassY=sec(glassZ).top;
    const blade=new THREE.BoxGeometry(.44,.021,.021);
    A.trim.add(blade,black,new THREE.Matrix4().makeRotationZ(.08).setPosition(.06,glassY+.012,glassZ-.022));
    const aerialZ=s.roofR+.17,aerialY=sec(aerialZ).top;
    A.trim.add(new THREE.ConeGeometry(.019,.22,7),black,new THREE.Matrix4().makeRotationX(-.40).setPosition(0,aerialY+.09,aerialZ));
  }
  if (s.hatchLip && !L.lo) { // 掀背车尾门顶部小扰流檐（紧贴车顶后缘）
    const hq = sec(s.roofR);
    A.trim.add(new THREE.BoxGeometry(hq.gw * 1.92, 0.032, 0.11), black, new THREE.Matrix4().makeRotationX(0.16).setPosition(0, hq.top - 0.004, s.roofR - 0.05));
  }

  // 跑车前唇扰流板（紧贴并嵌入前保险杠底沿，无悬空缝隙，形成锋利的前脸下唇转折）
  if (s.splitter && !L.lo) {
    const ns = L.fine ? 14 : 6, carbon = [0.02, 0.02, 0.024], lip = 0.042;
    const zStart = Math.max(s.axF + Ra + 0.04, s.zF - s.rf * 0.72), pts = [], out = [];
    for (let i = 0; i <= ns; i++) {
      const u = 1 - Math.pow(1 - i / ns, 1.85), z = mix(zStart, s.zF, u), p = S(z, 0, [0, 0, 0]);
      pts.push([p[0], p[2], p[1] + 0.006]);
    }
    for (let i = 0; i <= ns; i++) {
      const a0 = pts[Math.max(0, i - 1)], b0 = pts[Math.min(ns, i + 1)];
      let dx = b0[0] - a0[0], dz = b0[1] - a0[1], l = Math.hypot(dx, dz) || 1;
      let nx = dz / l, nz = -dx / l;
      if (i === ns) { nx = 0; nz = 1; }
      out.push([pts[i][0] + nx * lip, pts[i][1] + nz * lip, nx, nz]);
    }
    for (let i = 0; i < ns; i++) {
      const [x0, z0, y0] = pts[i], [x1, z1, y1] = pts[i + 1], [ox0, oz0, nx0, nz0] = out[i], [ox1, oz1, nx1, nz1] = out[i + 1];
      const in0 = { p: [x0 * 0.72, y0, z0 - 0.05], n: [0, 1, 0] }, in1 = { p: [x1 * 0.72, y1, z1 - 0.05], n: [0, 1, 0] };
      const ot0 = { p: [ox0, y0, oz0], n: [0, 1, 0] }, ot1 = { p: [ox1, y1, oz1], n: [0, 1, 0] };
      quad(A.trim, in0, in1, ot1, ot0, carbon); // 顶面
      const e0 = { p: [ox0, y0 - 0.023, oz0], n: [nx0, 0, nz0] }, e1 = { p: [ox1, y1 - 0.023, oz1], n: [nx1, 0, nz1] };
      const e2 = { p: [ox1, y1, oz1], n: [nx1, 0, nz1] }, e3 = { p: [ox0, y0, oz0], n: [nx0, 0, nz0] };
      quad(A.trim, e0, e1, e2, e3, carbon); // 前缘立面
    }
  }

  // 后视镜（锚定到曲面 v=4 窗台边缘，保证不同肩线宽度都严丝合缝）
  yield;
  const mz = sideB - (s.boxy ? 0.39 : s.clad ? 0.17 : 0.04), mp = S(mz, 4, [0, 0, 0]), mx = mp[0] + 0.115, my = mp[1] + 0.085;
  let cap;
  if (L.lo) cap = new THREE.BoxGeometry(0.2, 0.1, 0.08);
  else {
    cap = new THREE.SphereGeometry(1, L.fine ? 18 : 8, L.fine ? 12 : 6);
    const P = cap.attributes.position;
    for (let i = 0; i < P.count; i++) {
      let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      if (z < 0) z *= 0.18; // 后面平
      y *= mix(1, 0.8, sstep(-0.2, 1, x)); // 外端低一点
      P.setXYZ(i, x * 0.105, y * 0.055, z * 0.08 + 0.018);
    }
    cap.computeVertexNormals();
  }
  if (L.lo !== 3) for (const fl of [false, true]) {
    (s.splitter || s.boxy || kind === 'hatch' ? A.trim : A.paint).add(cap, s.splitter || s.boxy || kind === 'hatch' ? inner : white, new THREE.Matrix4().makeRotationY(0.08).setPosition(mx, my, mz), fl);
    if (!L.lo) A.metal.add(new THREE.CircleGeometry(1, L.fine ? 18 : 8).scale(0.095, 0.046, 1).rotateY(Math.PI), [0.3, 0.31, 0.33], new THREE.Matrix4().makeRotationY(0.08).setPosition(mx, my - 0.002, mz + 0.0015), fl);
    A.trim.add(new THREE.BoxGeometry(0.13, 0.022, 0.06), black, new THREE.Matrix4().makeRotationZ(0.35).setPosition(mp[0] + 0.045, mp[1] + 0.045, mz + 0.03), fl);
  }
  // 底板、轮拱内衬、座舱
  yield;
  const bx = (acc, w, h, dd, x, y, z, col) => acc.add(new THREE.BoxGeometry(w, h, dd), col, T4(x, y, z));
  if (sportRear) {
    const back = -1.72, front = s.zF - s.rf * .9;
    bx(A.trim, (s.hw - .42) * 2, .025, front - back, 0, s.yb + .0175, (back+front)/2, black);
  } else {
    bx(A.trim, (s.hw - 0.42) * 2, 0.04, s.zF - s.zR - s.rf - s.rr * 0.8, 0, s.yb + 0.02, (s.zF - s.rf * 0.9 + s.zR + s.rr * 0.7) / 2, black); // 底板缩在车身里，车头车尾收窄的地方不露边
  }
  yield;
  const wx = s.hw * (1 + (s.flareF + s.flareR) * 0.42) - s.tw / 2 - 0.008;
  for (const za of [s.axF, s.axR]) {
    if (!L.lo) {
      // 外壳下沿向内翻到轮拱衬板，封住从斜上方能看穿的缝。
      for (let i = 0; i + 1 < zs.length; i++) {
        if (Math.abs((zs[i] + zs[i + 1]) / 2 - za) > Ra) continue;
        const rim0 = G[i][0].p, rim1 = G[i + 1][0].p;
        const n = [0, rim1[2] - rim0[2], rim0[1] - rim1[1]];
        const len = Math.hypot(n[1], n[2]) || 1;
        n[1] /= -len; n[2] /= -len;
        const innerX = wx - s.tw / 2 - 0.065;
        quad(A.trim, { p: [innerX, rim0[1], rim0[2]], n }, { p: [innerX, rim1[1], rim1[2]], n },
          { p: rim1, n }, { p: rim0, n }, black);
      }
    }
    const wr = Math.min(Ra - 0.022, beltC(za) - s.R - 0.088);
    const well = new THREE.CylinderGeometry(wr, wr, 0.28, L.lo ? 6 : 16, 1, true, 0, Math.PI);
    for (const fl of [false, true]) {
      A.trim.add(well, black, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(wx + s.tw / 2 - 0.19, s.R, za), fl);
      // 内衬挡板只要上半圆：下半截会从车底露出来成一块黑楔子
      A.trim.add(new THREE.CircleGeometry(wr + 0.004, L.lo ? 6 : 12, 0, Math.PI), black, new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(wx + s.tw / 2 - 0.33, s.R, za), fl);
    }
  }
  yield;
  const cq = sec((s.roofF + s.roofR) / 2), dq = sec(s.cowl - 0.32), fl0 = s.yb + 0.06, grey = [0.05, 0.05, 0.055];
  if (!L.lo) {
  bx(A.trim, cq.hw * 1.48, cq.belt - 0.06 - fl0, s.cowl - s.deck - 0.14, 0, (cq.belt - 0.06 + fl0) / 2, (s.cowl + s.deck) / 2, inner);
  bx(A.trim, Math.min(cq.gw, dq.gw) * 1.72, 0.13, 0.30, 0, dq.belt - 0.02, s.cowl - 0.34, grey); // 仪表台缩进温室宽度内，不穿出风挡
  const rows = s.seats / 2;
  yield;
  for (let r = 0; r < rows; r++) for (const sx of [-0.38, 0.38]) {
    yield;
    const z = mix(s.roofF + 0.15, s.roofR + 0.1, rows > 1 ? r / (rows - 1) : 0.4);
    const bh = Math.min(0.62, cq.top - 0.2 - (cq.belt - 0.2)); // 椅背不能顶穿车顶
    const back = new THREE.SphereGeometry(1,L.fine ? 16 : 10,8);
    const pos = back.attributes.position;
    for (let i=0;i<pos.count;i++) {
      const y=pos.getY(i);
      pos.setXYZ(i,pos.getX(i)*mix(.27,.20,(y+1)/2),y*bh*.53,pos.getZ(i)*.090);
    }
    back.computeVertexNormals();
    A.trim.add(back,grey,new THREE.Matrix4().makeRotationX(-.22).setPosition(sx,cq.belt-.23+bh/2,z));
    const headrest = new THREE.SphereGeometry(1,10,6).scale(.107,.067,.062);
    A.trim.add(headrest,grey,T4(sx,cq.belt-.21+bh,z-.045-bh*.10));

  }
  if (L.fine) A.trim.add(new THREE.TorusGeometry(0.17, 0.018, 8, 20), black, new THREE.Matrix4().makeRotationX(-0.45).setPosition(0.38, dq.belt + 0.08, s.cowl - 0.55));
  }
  if (sportRear) {
    // 扩散器的上沿接后围，内侧斜面向前一直收进底板，外角过渡回原车壳。
    const end = zs.indexOf(diffuserEnd), floorHeight = s.yb + .005;
    const graphite = [.042, .045, .048], carbon = [.027, .029, .032];
    const face = (acc, a, b, c, d, color) => {
      const normal = c.clone().sub(a).cross(b.clone().sub(a)).normalize().toArray();
      const vertex = p => ({ p: p.toArray(), n: normal });
      quad(acc, vertex(a), vertex(b), vertex(c), vertex(d), color);
    };
    const profile = (w, z) => {
      const arch = .503 - .231 * sstep(.53, .98, w);
      const channel = Math.sin(Math.PI*w/.52)**2 * (1-sstep(.72,.96,w));
      const throat = .168 + .013*channel + .012*sstep(.68,.93,w);
      const recess = .044 + .027*channel;
      const crown = .026 * (1 - w*w);
      return [[arch + .002, z+.047], [arch-.009, z-.004-crown], [arch-.034, z-.027-crown],
        [arch-.066, z-.021-crown], [arch-.099, z+.089], [throat+.119, z+.175],
        [throat+.051, z+.059+recess], [throat, z+.010+recess], [floorHeight, -1.72]];
    };
    const sections = [];
    const sideRows = [.875,.75,.625,.5,.42,.33,.25,.125,0];
    for (let i = 0; i <= end; i++) {
      const top = G[i][2*L.sv].p, z = zs[i], w = top[0] / s.hw;
      const blend = sstep(.87, G[end][2*L.sv].p[0] / s.hw, w);
      const rings = profile(w,z).map(([y,depth], j) => {
        const v = sideRows[j] * L.sv, lo = Math.floor(v);
        const edge = G[i][lo].p.map((coord,k) => mix(coord, G[i][lo+1].p[k], v-lo));
        const x = top[0] * (j === 8 ? .80 : j > 4 ? .976 : .987);
        return new THREE.Vector3(mix(x,edge[0],blend),mix(y,edge[1],blend),mix(depth,edge[2],blend));
      });
      const boundary = new THREE.Vector3(...top), start = rings[0];
      const apron = [2,1.75,1.5,1.25,1].map(v => {
        const node = v*L.sv, j = Math.floor(node), a = G[i][j], b = G[i][j+1];
        const side = new THREE.Vector3(...a.p).lerp(new THREE.Vector3(...b.p),node-j);
        return boundary.clone().lerp(start,(2-v)/1.125).lerp(side,blend);
      });
      sections.push([...apron,...rings]);
    }
    // 宽度方向连续取法线；只在唇边的圆角内混合上下两面的法线。
    const tones = [black, black, black, black, black, graphite, [.074,.077,.080], graphite, carbon, black, [.017,.019,.020], [.023,.025,.026], carbon];
    const normals = sections.map((row,i) => tones.map((_,j) => {
      const prior=sections[Math.max(0,i-1)], next=sections[Math.min(end,i+1)];
      const across=next[j].clone().sub(prior[j]).add(next[j+1].clone().sub(prior[j+1]));
      return row[j].clone().sub(row[j+1]).cross(across).normalize();
    }));
    const rounded = [0,.5,.5,.5,.5,.25,.42,.42,.22,0,.16,.28,.16,0];
    const vertex = (i,row,band) => {
      const blend = rounded[row], normal = normals[i][band].clone();
      if (blend) normal.lerp(normals[i][row===band ? band-1 : band+1],blend).normalize();
      if (row === 0) normal.fromArray(G[i][2*L.sv].n);
      return {p:sections[i][row].toArray(),n:normal.toArray()};
    };
    const widths = zs.slice(0,end+1).map(z => (1 - (1 - (z-s.zR)/s.rr)**s.nr)**(1/s.nr));
    for (let i=0; i<end; i++) for (let j=0; j<tones.length; j++) {
      const a=vertex(i,j+1,j), b=vertex(i+1,j+1,j), c=vertex(i+1,j,j), d=vertex(i,j,j);
      if (j >= 5) { quad(A.trim,a,b,c,d,tones[j]); continue; }
      // 红色包角沿网面的斜边下探。相邻行的两种材质在切点共边。
      const cut = (row,left,right) => {
        const width=mix(.945,.765,row/5), f=(width-widths[i])/(widths[i+1]-widths[i]);
        if (f<=0) return left;
        if (f>=1) return right;
        return { p:left.p.map((p,k)=>mix(p,right.p[k],f)),
          n:new THREE.Vector3(...left.n).lerp(new THREE.Vector3(...right.n),f).normalize().toArray() };
      };
      const lower=cut(j+1,a,b), upper=cut(j,d,c);
      if (lower!==a || upper!==d) quad(A.trim,a,lower,upper,d,black);
      if (lower!==b || upper!==c) quad(A.paint,lower,b,c,upper,white);
    }
    for (const x of [.225, .585]) {
      const w = x / s.hw, z = s.zR + s.rr*tForW(w,s.nr);
      const corners = [[.267,z+.09],[.169,-1.71],[floorHeight,-1.74],
        [.138,z+.110],[.148,z+.038],[.178,z+.023],[.241,z+.040]];
      const cross = sign => corners.map(([y,z]) => new THREE.Vector3(
        x + sign*(.009+.008*sstep(.14,.26,y)) + (.267-y)*.30, y, z));
      const left=cross(-1), right=cross(1);
      for (let k=0; k<left.length; k++) {
        const next=(k+1)%left.length;
        face(A.trim,left[k],right[k],right[next],left[next],graphite);
      }
      for (const [points,side] of [[left,-1],[right,1]]) {
        const normal = new THREE.Vector3(side, side*.30-.06, 0).normalize().toArray();
        const vertices = points.map(p=>({p:p.toArray(),n:normal}));
        for(let j=1;j<vertices.length-1;j++) {
          const a=vertices[0], b=vertices[side<0?j+1:j], c=vertices[side<0?j:j+1];
          A.trim.tri(a,b,c,carbon); A.trim.tri(mir(a),mir(c),mir(b),carbon);
        }
      }
    }
    // 六边形圆角尾嘴的卷边和内壁使用同一剖面，喉管接回黑色通道。
    const outline = new THREE.Shape();
    outline.moveTo(-.052,.048); outline.lineTo(.052,.048); outline.quadraticCurveTo(.068,.048,.076,.035);
    outline.lineTo(.089,.011); outline.quadraticCurveTo(.095,0,.089,-.011);
    outline.lineTo(.076,-.035); outline.quadraticCurveTo(.068,-.048,.052,-.048);
    outline.lineTo(-.052,-.048); outline.quadraticCurveTo(-.068,-.048,-.076,-.035);
    outline.lineTo(-.089,-.011); outline.quadraticCurveTo(-.095,0,-.089,.011);
    outline.lineTo(-.076,.035); outline.quadraticCurveTo(-.068,.048,-.052,.048);
    const loop = outline.getPoints(L.fine ? 4 : 2), outletX=.367, outletY=.378;
    const rim = [[1.07,.088],[1.03,-.003],[1,-.013],[.91,-.013],[.87,-.004],[.79,.074]];
    const mouth = (pt, [scale,depth]) => new THREE.Vector3(outletX+pt.x*scale,outletY+pt.y*scale,s.zR+depth-.16*pt.y);
    const steel = [[.20,.205,.21],[.39,.40,.41],[.72,.72,.70],[.36,.35,.34],[.11,.105,.10]];
    for (let i = 0; i < loop.length-1; i++) {
      for (let j = 0; j < rim.length-1; j++) face(A.metal, mouth(loop[i+1],rim[j]), mouth(loop[i],rim[j]),
        mouth(loop[i],rim[j+1]),mouth(loop[i+1],rim[j+1]),steel[j]);
    }
  }
  if(supercar) {
    A.trim.add(new THREE.BoxGeometry(2.08,.065,.36),[.065,.068,.075],T4(0,1.02,-1.96));
    for(const x of [-.62,.62]) A.metal.add(new THREE.BoxGeometry(.05,.25,.11),[.18,.18,.19],T4(x,.92,-1.96));
  }
  if(rally){
    A.trim.add(new THREE.BoxGeometry(1.58,.07,.38),[.055,.06,.065],T4(0,1.48,-1.56));
    A.paint.add(new THREE.BoxGeometry(.52,.085,.42),[1,1,1],T4(0,1.565,.03));
    for(const x of [-.68,.68])A.trim.add(new THREE.BoxGeometry(.05,.19,.14),[.07,.07,.08],T4(x,1.38,-1.52));
  }
  if(jeep){
    for(const x of [-.81,.81])A.metal.add(new THREE.BoxGeometry(.09,.09,2.45),[.22,.24,.24],T4(x,1.91,-.20));
    for(const z of [-1.25,-.4,.65])A.trim.add(new THREE.BoxGeometry(1.7,.065,.09),[.09,.10,.10],T4(0,1.94,z));
  }
  // 车轮
  yield;
  const W = yield* wheel(kind, s.R, s.tw, L.seg, L.fine, kind === 'sport' ? [0.75, 0.05, 0.04] : [0.25, 0.25, 0.26], L.lo > 1);
  const wheels = [];
  for (const za of [s.axF, s.axR]) for (const sgn of [1, -1]) {
    yield;
    wheels.push({ x: wx * sgn, y: s.R, z: za, front: za > 0, R: s.R });
    if (!separate) { A.trim.add(W.tyre, white, T4(wx, s.R, za), sgn < 0); A.metal.add(W.rim, white, T4(wx, s.R, za), sgn < 0); if (W.cal) A.trim.add(W.cal, white, T4(wx, s.R, za), sgn < 0); }
  }
  const out = { wheels, wheelGeo: { tyre: W.tyre.clone(), rim: W.rim.clone(), cal: W.cal && W.cal.clone() }, geo: {} };
  for (const k in A) out.geo[k] = yield* A[k].buildSteps();
  // 环境光遮蔽烘进顶点属性 ao：轮拱里、车底、贴地的下裙、座舱里，天光和环境反射进不去
  const zc = (s.zF + s.zR) / 2;
  for (const k in out.geo) {
    yield;
    const g = out.geo[k], P = g.attributes.position, N = g.attributes.normal, ao = new Float32Array(P.count);
    for (let i = 0; i < P.count; i++) {
      if (i % 128 === 0) yield;
      const x = Math.abs(P.getX(i)), y = P.getY(i), z = P.getZ(i), ny = N.getY(i);
      let a = mix(0.35, 1, sstep(-0.6, 0.25, ny)) * mix(0.6, 1, sstep(0.04, 0.5, y));
      for (const za of [s.axF, s.axR]) {
        const d = Math.hypot(y - s.R, z - za), up = sstep(s.R - 0.15, s.R + 0.12, y), side = sstep(wx - s.tw / 2 - 0.12, wx - s.tw / 2, x);
        if (d < s.R + 0.01 && x > wx - s.tw / 2 - 0.02) a *= mix(1, 0.55, up * sstep(s.R * 0.6, s.R, d)); // 车轮上半圈缩在轮拱里
        else a *= mix(1, mix(0.22, 1, sstep(Ra - 0.05, Ra + 0.07, d)), up * side); // 内衬和轮拱边沿
      }
      if (k === 'trim' && y > s.yb + 0.05 && Math.abs(z - zc) < (s.zF - s.zR) / 2 - 0.4) { const q = sec(z); if (x < q.hw - 0.08 && y < q.top - 0.02 && y > q.yl) a *= 0.45; } // 座舱里
      if (sportRear && k === 'trim' && z < -1.84 && y < .48) {
        // 后围上唇挡住进气腔和扩散器斜面上方的天空，边缘仍接收环境光。
        const shelter = sstep(.94,.71,x) * sstep(-1.84,-2.12,z) * sstep(.48,.33,y);
        a *= 1 - .54*shelter;
      }
      ao[i] = a;
    }
    g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  }
  for (const k of ['tyre', 'rim', 'cal']) { // 车轮自己的：朝车里的一侧（-x）暗，轮辋深处也暗
    const g = out.wheelGeo[k]; if (!g) continue;
    const P = g.attributes.position, ao = new Float32Array(P.count);
    for (let i = 0; i < P.count; i++) ao[i] = mix(0.3, 1, sstep(-s.tw / 2, s.tw / 2 - 0.05, P.getX(i))) * (k === 'tyre' ? 1 : mix(0.55, 1, sstep(s.tw / 2 - 0.12, s.tw / 2 - 0.02, P.getX(i))));
    g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  }
  return separate ? out : (cache[key] = out);
}
export const CAR_KINDS = ['sedan', 'hatch', 'suv', 'van'];

// 早期年代用：各材质组并成一个网格，颜色和简单明暗烤进顶点色 aCol（那几代的着色器只认这个）
const FLAT = { glass: [0.1, 0.17, 0.3], head: [1, 0.97, 0.8], tail: [1, 0.5, 0.22], lens: [0.5, 0.08, 0.06] }, rcache = {};
export function retroCar(kind, lod, col = [0.86, 0.13, 0.1]) {
  const key = kind + lod + col.join();
  if (rcache[key]) return rcache[key];
  const C = buildCar(kind, lod), p = [], n = [], a = [], uv = [];
  for (const k in C.geo) {
    const P = C.geo[k].attributes.position, N = C.geo[k].attributes.normal, V = C.geo[k].attributes.color;
    for (let i = 0; i < P.count; i++) {
      const l = 0.62 + 0.38 * Math.max(0, N.getY(i)) + 0.12 * Math.abs(N.getZ(i));
      const b = k === 'paint' ? col : FLAT[k] || [V.getX(i) * 1.6 + 0.03, V.getY(i) * 1.6 + 0.03, V.getZ(i) * 1.6 + 0.035];
      p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(N.getX(i), N.getY(i), N.getZ(i)); a.push(b[0] * l, b[1] * l, b[2] * l); uv.push(0.5, 0.5);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(a, 3));
  return (rcache[key] = g);
}

// 1980 线框用：只取车身外壳（漆面 + 玻璃）的棱线，再加车轮的圆。
// 灯、格栅这些贴片浮在外壳上，画成线会和外壳的棱重影，所以不要。
const wcache = {};
export function wireCar(kind) {
  if (wcache[kind]) return wcache[kind];
  const C = buildCar(kind, 'lo0'), s = SPECS[kind], shell = [];
  for (const k of ['paint', 'glass']) { const a = C.geo[k].attributes.position.array; for (let i = 0; i < a.length; i++) shell.push(a[i]); }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(shell, 3));
  const out = Array.from(new THREE.EdgesGeometry(sg, 42).attributes.position.array);
  for (const w of C.wheels) for (const dx of [Math.sign(w.x) * s.tw / 2]) for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, b = ((k + 1) / 8) * Math.PI * 2;
    out.push(w.x + dx, w.y + Math.cos(a) * w.R, w.z + Math.sin(a) * w.R, w.x + dx, w.y + Math.cos(b) * w.R, w.z + Math.sin(b) * w.R);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return (wcache[kind] = g);
}

// 厢式货车沿用面包车的车头、玻璃和灯组，后部换成长货厢和承重后轴。
export function buildTruck() {
  const cab=buildCar('van','lo2');
  const truck={geo:{}};
  for(const [key,geo] of Object.entries(cab.geo)) truck.geo[key]=geo.clone();
  for(const [key,geo] of Object.entries(truck.geo)) geo.translate(0,0,key==='tail'?-2.3:1.3);
  const cargo=new Acc(), box=new THREE.BoxGeometry(1,1,1);
  cargo.add(new THREE.BoxGeometry(2.4,2.55,5.4),[.49,.48,.44],T4(0,2.04,-2.04));
  cargo.add(new THREE.BoxGeometry(1.86,.48,5.2),[.048,.051,.054],T4(0,.65,-2.1));
  const tyre=new THREE.CylinderGeometry(.47,.47,.30,12).rotateZ(Math.PI/2);
  for(const side of [-1,1]) {
    cargo.add(tyre,[.023,.025,.029],T4(side*1.02,.47,-3.25));
    const latch=new THREE.Matrix4().makeScale(.045,2.15,.05).setPosition(side*.62,2.06,-4.76);
    cargo.add(box,[.28,.29,.29],latch);
  }
  truck.geo.cargo=cargo.build();
  for(const geo of Object.values(truck.geo)) geo.translate(0,0,.515);
  return truck;
}
