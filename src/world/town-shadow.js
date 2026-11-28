import * as T from 'three';

// 村镇远影与车旁的精细阴影分开更新，房屋换批或太阳移动后才重画。
export function townShadow(renderer, scene, scenery, u) {
  const size = 1024;
  const target = new T.WebGLRenderTarget(size, size, { depthTexture: new T.DepthTexture(size, size) });
  const eye = new T.OrthographicCamera(-820, 820, 820, -820, 1, 3400);
  eye.layers.set(2);
  // 城镇投影只读取深度，树冠仍需使用带叶片镂空和风摆的专用材质。
  const solid = new T.MeshDepthMaterial({ side: T.DoubleSide, colorWrite: false });
  const casters = scenery.root.children.filter(mesh => mesh.layers.test(eye.layers))
    .map(mesh => [mesh, mesh.material, mesh.customDepthMaterial || solid]);
  const last = new T.Vector3(Infinity,0,0), lastSun = new T.Vector3();
  let revision = -1, originX, originY;
  return (at, ox, oy, on) => {
    u.townShadowReady.value = +(on && (scenery.hasBuildings || scenery.hasWoodland) && u.sun.value.y > .04);
    if (!u.townShadowReady.value) return;
    if (revision === scenery.revision && ox === originX && oy === originY &&
        last.distanceToSquared(at) < 10000 && lastSun.distanceToSquared(u.sun.value) < .00004) return;
    last.copy(at);
    lastSun.copy(u.sun.value);
    originX = ox;
    originY = oy;
    revision = scenery.revision;
    eye.position.copy(at).addScaledVector(lastSun, 1700);
    eye.lookAt(at);
    eye.updateMatrixWorld();
    u.townProjection.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
    const previous = renderer.getRenderTarget(), shadow = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate = false;
    try {
      for (const [mesh, , depth] of casters) mesh.material = depth;
      renderer.setRenderTarget(target);
      renderer.render(scene,eye);
    } finally {
      for (const [mesh, material] of casters) mesh.material = material;
      renderer.setRenderTarget(previous);
      renderer.shadowMap.needsUpdate = shadow;
    }
    u.townShadow.value = target.depthTexture;
  };
}
