import { Material, ShaderChunk } from 'three';
import { localSunlightGLSL } from './sunlight.js';

// 在实例、车轮与树枝变形之后取样，保持太阳直射与已有的物体投影相乘。
const projection = ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;',
  'vLocalSunlight = localSunlight((modelMatrix * mvPosition).xyz);\n$&');
const lighting = ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
  '$&\n directLight.color *= vLocalSunlight;');

export function sunlitMaterial(material, climate) {
  const compile = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey.bind(material);
  const staticKey = material.customProgramCacheKey === Material.prototype.customProgramCacheKey ? key() : null;
  material.customProgramCacheKey = () => (staticKey ?? key()) + '|localSun';
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    shader.uniforms.sunVisibilityMap = climate.u.sunVisibilityMap;
    shader.uniforms.sunVisibilityGrid = climate.u.sunVisibilityGrid;
    shader.vertexShader = localSunlightGLSL + '\nvarying float vLocalSunlight;\n' +
      shader.vertexShader.replace('#include <project_vertex>', projection);
    shader.fragmentShader = 'varying float vLocalSunlight;\n' +
      shader.fragmentShader.replace('#include <lights_fragment_begin>', lighting);
  };
  return material;
}
