// 雨丝，取自半岛环线 app/src/render/rain.js 的顶点着色器（原样），片元和接线按这里的管线简化：
// 雨点在一个跟着相机走的盒子里循环，每根按它相对相机的速度拉成一道；至少一像素宽，窄于一像素的按占比变暗。
import * as THREE from 'three';

const BOX = [26, 14, 26], FALL = 8.5, WIND = [1.4, -0.9], SHUTTER = 1 / 45;
const VS = `
  attribute vec4 aSeed;
  uniform vec4 uBox;
  uniform vec4 uCamVel;
  uniform vec4 uWind;
  uniform vec3 uCamPos,uPhase;
  varying float vA;
  varying float vT;
  varying float vZ;
  varying vec3 vDir;
  void main() {
    // 雨滴循环落在相机周围的盒子里。
    vec3 drift = vec3(uWind.x, -uBox.w, uWind.y) * uWind.z;
    vec3 p = aSeed.xyz * uBox.xyz + drift;
    p = uCamPos + (fract((p - uCamPos - uPhase) / uBox.xyz + 0.5) - 0.5) * uBox.xyz;
    p.y += uBox.y * 0.15;
    vec3 vel = vec3(uWind.x, -uBox.w * (0.85 + 0.3 * aSeed.w), uWind.y) - uCamVel.xyz;
    vec3 tail = p - vel * uCamVel.w;
    // 在视空间沿屏幕方向加宽雨丝。
    vec4 a = viewMatrix * vec4(p, 1.0);
    vec4 b = viewMatrix * vec4(tail, 1.0);
    a.z = min(a.z, -0.05); b.z = min(b.z, -0.05);
    vec4 ca = projectionMatrix * a;
    vec4 cb = projectionMatrix * b;
    vec2 sa = ca.xy / ca.w; vec2 sb = cb.xy / cb.w;
    vec2 dir = sb - sa;
    float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
    vec2 ds = vec2(dir.x * aspect, dir.y);
    vec2 perp = normalize(vec2(-ds.y, ds.x) + vec2(1e-6, 0.0));
    perp.x /= aspect;
    float along = position.y;
    vec4 c = mix(ca, cb, along);
    float zv = -mix(a.z, b.z, along);
    // 雨丝约宽 1.8 毫米，小于一个像素时按覆盖率变暗。
    float px = uWind.w;
    float wTrue = 0.0018 * projectionMatrix[1][1] / zv;
    float w = max(wTrue, px);
    c.xy += perp * (position.x - 0.5) * w * c.w;
    gl_Position = c;
    float d = length(p - uCamPos);
    vA = (wTrue / w) * smoothstep(0.35, 1.2, d) * (1.0 - smoothstep(uBox.x * 0.32, uBox.x * 0.5, d)) * (0.55 + 0.45 * aSeed.w);
    vT = along;
    vZ = zv;
    vDir = normalize(p - uCamPos);
  }`;
const FS = `
  uniform vec3 uCol;
  varying float vA;
  varying float vT;
  void main() {
    float a = vA * smoothstep(0.0, 0.15, vT) * (1.0 - smoothstep(0.55, 1.0, vT));
    if (a < 0.002) discard;
    gl_FragColor = vec4(uCol * 0.7 * a, 0.0);
  }`;

// n 根雨丝，color = 雨丝映出的天光（线性）
export function createRain(n, color) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(n * 4);
  let s = 12345;
  for (let i = 0; i < a.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; a[i] = s / 4294967296; }
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  const u = {
    uBox: { value: new THREE.Vector4(BOX[0], BOX[1], BOX[2], FALL) }, uCamVel: { value: new THREE.Vector4(0, 0, 0, SHUTTER) },
    uWind: { value: new THREE.Vector4(WIND[0], WIND[1], 0, 0.002) }, uCamPos: { value: new THREE.Vector3() }, uPhase:{value:new THREE.Vector3()}, uCol: { value: color },
  };
  // 只加亮，不遮挡后面的画面
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 10;
  const prev = new THREE.Vector3(), vel = new THREE.Vector3(), tmp = new THREE.Vector3();
  let had = false, clock = 0;
  return {
    mesh,
    reset() { had = false; },
    update(dt, cam, pxH, origin) {
      clock += dt;
      if (had && dt > 0) { tmp.copy(cam.position).sub(prev).divideScalar(Math.max(dt, 1e-3)); if (tmp.lengthSq() < 19600) vel.lerp(tmp, Math.min(1, dt * 12)); }
      prev.copy(cam.position); had = true;
      u.uCamPos.value.copy(cam.position);
      u.uPhase.value.set(origin.x % BOX[0],0,origin.z % BOX[2]);
      u.uCamVel.value.set(vel.x, vel.y, vel.z, SHUTTER);
      u.uWind.value.z = clock; u.uWind.value.w = 2 / Math.max(pxH || 1000, 1);
    },
  };
}
