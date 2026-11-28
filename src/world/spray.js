import * as T from 'three';

const dustiness = [0, 1, .57, .23, .48, .75];
const dustColors = [[0,0,0], [.51,.47,.39], [.29,.27,.24], [.41,.40,.31], [.42,.38,.31], [.82,.88,.92]];
const mistColor = [.71,.78,.81];

export function spray(scene, climate) {
  const count = 140;
  const particles = Array.from({ length: count }, () => ({ life: 0 }));
  const g = new T.BufferGeometry();
  for (const [name, size] of [['position',3], ['color',3], ['radius',1], ['opacity',1]]) {
    g.setAttribute(name, new T.BufferAttribute(new Float32Array(count * size),size).setUsage(T.DynamicDrawUsage));
  }
  const u = { ...climate.u, pixelHeight: { value: 405 } };
  const mesh = new T.Points(g, new T.ShaderMaterial({
    uniforms: u,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute float radius,opacity; uniform float pixelHeight,daylight,gold;
      varying vec3 tint; varying float alpha;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(radius*pixelHeight*projectionMatrix[1][1]/max(.4,-v.z),1.,92.);
        tint=color*(.18+.82*daylight)*mix(vec3(1.),vec3(1.10,.94,.80),gold*.65);
        alpha=opacity;
      }`,
    fragmentShader: `varying vec3 tint; varying float alpha;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float core=dot(uv,uv)+.11*sin(uv.x*7.+uv.y*3.)*sin(uv.y*6.-uv.x);
        gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.0,1.,core)));
      }`,
  }));
  mesh.onBeforeRender = (renderer) => { u.pixelHeight.value = renderer.domElement.height; };
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  scene.add(mesh);
  let cursor = 0, budget = 0;
  return (car, ox, oy, dt, visible, tier, snap) => {
    if (snap || !visible) {
      for (const p of particles) p.life = 0;
      budget = 0;
    }
    const surface = car.surface, ford = car.water > .02;
    const tunnel = !!car.hit?.s.edge.attr[5];
    const powder = !ford && !tunnel && climate.u.winter.value > .5;
    const wet = !tunnel && !powder ? climate.u.wetness.value : 0;
    const spray = ford || ((surface === 0 || surface === 1) && wet > .24);
    const speed = Math.abs(car.speed);
    const rate = spray ? (ford ? 3.4 : 2.4 * wet) : powder ? 1.5 : dustiness[surface] * 1.75;
    if (visible && !car.air && speed > 3) budget += dt * Math.min([29,52,82][tier], (speed-3)*rate);
    const sn = Math.sin(car.heading), cs = Math.cos(car.heading);
    while (budget >= 1) {
      budget--;
      const p = particles[cursor % count], wheel = car.wheels[2 + cursor % 2];
      cursor++;
      if (wheel.compression <= 0) continue;
      const side = Math.sign(wheel.x), spread = side * (.2 + Math.random() * (ford ? 3.5 : spray ? 2.3 : .9));
      p.x = car.x - wheel.x*cs + wheel.z*sn;
      p.y = car.y + wheel.x*sn + wheel.z*cs;
      const axle = car.h + wheel.z * car.pitch + wheel.x * car.roll;
      p.z = (Math.abs(wheel.contact.h - axle) < .48 ? wheel.contact.h : axle) + .07;
      p.vx = car.vx * .45 - spread * cs;
      p.vy = car.vy * .45 + spread * sn;
      p.vz = (ford ? 2.8 : spray ? 1.6 : .7) * (.6 + Math.random());
      p.life = p.duration = (ford ? .67 : spray ? .82 : 1.24) * (.67 + Math.random() * .58);
      p.growth = (spray ? .56 : .89) * (.64 + Math.random() * .62);
      p.gravity = ford ? 7.8 : spray ? 2.3 : .56;
      p.alpha = spray ? (ford ? .45 : .24 * wet) : .30;
      p.color = spray ? mistColor : powder ? dustColors[5] : dustColors[surface];
    }
    let active = 0;
    const a = g.attributes, drag = Math.exp(-dt*2.5);
    for (const p of particles) {
      if (p.life <= dt) { p.life = 0; continue; }
      p.life -= dt;
      p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt;
      p.vx *= drag; p.vy *= drag; p.vz -= p.gravity*dt;
      const age = 1 - p.life / p.duration;
      a.position.setXYZ(active,p.x-ox,p.z,oy-p.y);
      a.color.setXYZ(active,...p.color);
      a.radius.setX(active,.06+p.growth*age);
      a.opacity.setX(active,p.alpha*(1-age)*(1-age));
      active++;
    }
    mesh.visible = visible && active > 0;
    if (mesh.visible) {
      g.setDrawRange(0,active);
      for (const attribute of Object.values(a)) attribute.needsUpdate = true;
    }
  };
}
