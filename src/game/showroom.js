import * as T from 'three';
import { applyCarAppearance, carAppearanceReady, wheelFinish } from '../car-appearance.js';
import { carGeometry } from '../fleet.js';
import { cars } from '../drivetrain.js';

export async function lineup() {
  const screen = document.createElement('section');
  screen.className = 'lineup overlay';
  const close = document.createElement('button');
  close.className = 'icon-btn';
  close.textContent = '×';
  close.onclick = () => screen.remove();
  screen.append(close);
  document.body.append(screen);
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(320, 174, false);
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(30, 320 / 174, 0.1, 60);
  const sun = new T.DirectionalLight(0xfff6df, 2.6);
  sun.position.set(-3, 7, -5);
  scene.add(sun, new T.HemisphereLight(0xf2f5ff, 0x999681, 2));
  try {
    for (const c of Object.values(cars)) {
      const it = carGeometry(c.id);
      let step;
      do {
        step = it.next();
      } while (!step.done);
      const model = step.value,
        group = new T.Group(),
        owned = new Set();
      function mesh(g, color, part, wheel=false) {
        const glass=part==='glass';
        const m = wheel ? wheelFinish(part,model.wheels[0].R,['box','B','buggy','pickup'].includes(c.id)) : applyCarAppearance(new T.MeshStandardMaterial({
          color,
          vertexColors: true,
          roughness: 0.42,
          metalness: 0.25,
          transparent: glass,
          opacity: glass ? c.windowOpacity : 1,
        }),c.id,part);
        owned.add(m);
        owned.add(g);
        const obj = new T.Mesh(g, m);
        group.add(obj);
        return obj;
      }
      for (const [part, g] of Object.entries(model.geo))
        mesh(
          g,
          part === 'paint' || part === 'rear' ? c.paint : part === 'glass' ? 0x778c92 : 0xffffff,
          part,
        );
      for (const w of model.wheels)
        for (const [part,g] of Object.entries(model.wheelGeo)) {
          const m = mesh(g, 0xffffff,part,true);
          m.position.set(w.x, w.y, w.z);
          m.scale.x = Math.sign(w.x);
        }
      group.rotation.y = -0.7;
      scene.add(group);
      cam.position.set(3.8, 2.2, 6.0).multiplyScalar(c.id === 'camper' ? 1.22 : 1);
      cam.lookAt(0, 0.86, 0);
      await carAppearanceReady(c.id);
      renderer.render(scene, cam);
      const fig = document.createElement('figure'),
        canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 174;
      canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
      const label = document.createElement('figcaption');
      label.textContent = c.grade + '　' + c.name;
      fig.append(canvas, label);
      screen.append(fig);
      scene.remove(group);
      for (const resource of owned) resource.dispose();
      await new Promise(requestAnimationFrame);
    }
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
