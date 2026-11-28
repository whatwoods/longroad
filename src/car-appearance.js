import * as T from 'three';
import bounds from './generated/car-looks.js';
import { cars } from './drivetrain.js';

const maps = new Map();
const loader = new T.TextureLoader();
const roles = { paint: 1, rear: 1, glass: 2, trim: 3, metal: 3, head: 4, tail: 4 };

function acquire(id) {
  let record = maps.get(id);
  if (!record) {
    const [x0,x1,y0,y1,z0,z1] = bounds[id];
    const ready = { value: 0 };
    const uniforms = {
      carAtlas: { value: null }, atlasReady: ready,
      atlasOrigin: { value: new T.Vector3(x0,y0,z0) },
      atlasScale: { value: new T.Vector3(1/(x1-x0),1/(y1-y0),1/(z1-z0)) },
      factoryPaint: { value: new T.Color(cars[id].paint) },
    };
    let finish;
    const loaded = new Promise(resolve => { finish=resolve; });
    const texture = loader.load('./tex/cars/'+id+'.webp', () => {
      ready.value=1;
      finish(true);
    }, undefined, () => finish(false));
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    uniforms.carAtlas.value = texture;
    record = { texture, uniforms, loaded, owners: 0 };
    maps.set(id, record);
  }
  record.owners++;
  return record;
}

export function carAppearanceReady(id) {
  return maps.get(id)?.loaded;
}

// 拍摄只给出正、侧、后视图。向上的板件和轮拱内壁保留本身的漆面，避免把格栅摊到引擎盖上。
const projection = `
varying vec3 lookP,lookN;
uniform sampler2D carAtlas;
uniform float atlasReady;
uniform vec3 factoryPaint,bodyCoat;
vec4 carSurface(){
  vec3 p=clamp(lookP,0.,1.), n=normalize(lookN);
  float flank=abs(n.x)*smoothstep(.30,.79,abs(2.*p.x-1.));
  float end=abs(n.z)*smoothstep(.10,.63,abs(2.*p.z-1.));
  vec3 weights=vec3(flank,end,abs(n.y));
  vec2 uv=clamp(vec2(1.-p.z,p.y),vec2(.0025),vec2(.9975));
  vec4 side=texture2D(carAtlas,vec2(.25+.5*uv.x,uv.y));
  bool front=p.z>.5;
  float u=clamp(front?p.x:1.-p.x,.003,.997);
  vec4 face=texture2D(carAtlas,vec2((front?0.:.75)+.25*u,uv.y));
  vec2 w=pow(weights.xy,vec2(3.));
  float k=side.a*w.x+face.a*w.y;
  vec3 color=(side.rgb*side.a*w.x+face.rgb*face.a*w.y)/max(k,.0001);
  float alpha=k/max(w.x+w.y+.82*pow(weights.z,5.),.0001);
  return vec4(color,clamp(alpha*atlasReady,0.,1.));
}
float paintHue(vec3 texel){
  vec3 f=factoryPaint/max(.012,max(factoryPaint.r,max(factoryPaint.g,factoryPaint.b)));
  vec3 t=texel/max(.009,max(texel.r,max(texel.g,texel.b)));
  return smoothstep(.19,.44,1.-min(f.r,min(f.g,f.b)))*(1.-smoothstep(.18,.59,distance(t,f)));
}
vec3 carPigment(vec3 original,vec3 chosen,vec3 texel){
  vec3 grey=vec3(.2126,.7152,.0722);
  float luminance=dot(texel,grey), factory=max(.025,dot(factoryPaint,grey));
  float changed=smoothstep(.001,.020,length(chosen-factoryPaint));
  float painted=max(paintHue(texel),smoothstep(.025,.29,luminance/factory));
  vec3 recolor=chosen*clamp(luminance/factory,0.,2.7)+vec3(.18*max(0.,max(texel.r,max(texel.g,texel.b))-.72));
  vec3 finish=mix(texel,recolor,changed*painted);
  float ao=clamp(dot(original,grey)/max(.001,dot(chosen,grey)),0.,1.);
  return finish*mix(.79,1.,ao);
}`;

export function applyCarAppearance(material,id,part,bodyCoat) {
  const role=roles[part];
  if (!role || (id==='buggy' && role===3)) return material;
  const record=acquire(id);
  function release() {
    material.removeEventListener('dispose',release);
    if (--record.owners === 0) {
      record.texture.dispose();
      maps.delete(id);
    }
  }
  material.addEventListener('dispose',release);
  const prior=material.onBeforeCompile.bind(material);
  const key=material.customProgramCacheKey.bind(material);
  const fixed=material.customProgramCacheKey===T.Material.prototype.customProgramCacheKey ? key() : null;
  material.customProgramCacheKey=()=>(fixed ?? key())+'|reference'+(part==='trim'||part==='head'?part:role);
  material.onBeforeCompile=(shader,renderer)=>{
    prior(shader,renderer);
    Object.assign(shader.uniforms,record.uniforms);
    shader.uniforms.bodyCoat=bodyCoat || record.uniforms.factoryPaint;
    shader.vertexShader='varying vec3 lookP,lookN; uniform vec3 atlasOrigin,atlasScale;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n lookP=(position-atlasOrigin)*atlasScale;lookN=normal;');
    const low=shader.fragmentShader.includes('bool painted=panelKind');
    const paint=role===1, glass=role===2;
    const base=low?'base':'diffuseColor.rgb';
    let color='surface.rgb';
    if (paint) color='carPigment('+base+',diffuse,surface.rgb)';
    if (role===3) {
      color='mix(surface.rgb,carPigment(bodyCoat,bodyCoat,surface.rgb),paintHue(surface.rgb))';
      if (part==='trim') {
        // 进气道和密封条由橡胶或黑色塑料构成，钣金边缘的颜色不应渗到这些凹面。
        color='mix('+color+','+base+'*.72,paintHue(surface.rgb)*(1.-smoothstep(.09,.29,dot('+base+',vec3(.2126,.7152,.0722)))))';
      }
    }
    // 倾斜的头灯与前视图按灯罩边缘配准，曲面法线不能把反光碗换成引擎盖的颜色。
    const head=part==='head';
    const sample=head?'texture2D(carAtlas,vec2(.25*clamp(lookP.x,.003,.997),clamp(lookP.y,.003,.997)))':'carSurface()';
    const pigment='vec4 surface='+sample+';'+(head?'surface.a*=atlasReady;':'')+base+'=mix('+base+','+color+',surface.a*'+(paint?'.94':glass?'.58':role===4?'.93':'.72')+');';
    shader.fragmentShader=projection+'\n'+shader.fragmentShader;
    if (low) {
      shader.fragmentShader=shader.fragmentShader.replace('bool painted=panelKind',pigment+'\n bool painted=panelKind');
      if (role===4) shader.fragmentShader=shader.fragmentShader.replace('bool painted=panelKind',
        (head?'emission*=mix(vec3(.5),surface.rgb,surface.a)*mix(1.,.14,daylight);':'emission*=mix(vec3(1.),surface.rgb*.7,surface.a);')+'\n bool painted=panelKind');
      if (paint) shader.fragmentShader=shader.fragmentShader.replace('gl_FragColor=',
        'light=mix(light,base*(.043+daylight*(.55+.26*vLocalSunlight+.20*direct)),surface.a*.60);\n gl_FragColor=');
      if (glass) shader.fragmentShader=shader.fragmentShader.replace('gl_FragColor=',
        'light=mix(light,surface.rgb*(.055+.87*daylight)+.23*light,.63*surface.a);\n gl_FragColor=');
    } else {
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+pigment);
      if (paint) {
        const driving=shader.fragmentShader.includes('float arch=exp');
        const anchor=driving?'float arch=exp':'#include <opaque_fragment>';
        const exposure=driving?'(.045+.955*daylight)*(.76+.24*vLocalSunlight)':'1.';
        // 参考中的漆面已经记录棚灯明暗，保留纹理层次，再叠加当前太阳、阴影和高光。
        shader.fragmentShader=shader.fragmentShader.replace(anchor,`
          float incident=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(.2126,.7152,.0722))
                       /max(.012,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)));
          vec3 calibrated=diffuseColor.rgb*${exposure}*clamp(.85+.27*incident,.68,1.30)
                         +.40*(reflectedLight.directSpecular+reflectedLight.indirectSpecular);
          outgoingLight=mix(outgoingLight,calibrated,surface.a*.78);
          `+anchor);
      }
      if (glass && shader.fragmentShader.includes('float spacing=panel.y')) {
        shader.fragmentShader=shader.fragmentShader.replace('float spacing=panel.y',
          'outgoingLight=mix(outgoingLight,surface.rgb*(.055+.87*daylight)+.23*outgoingLight,.63*surface.a);\n float spacing=panel.y');
      }
      if (role===4 && shader.fragmentShader.includes('totalEmissiveRadiance*=lens*lens;')) {
        shader.fragmentShader=shader.fragmentShader.replace('diffuseColor.rgb*=pow(lens,vec3(1.5));',
          'diffuseColor.rgb*=mix(pow(lens,vec3(1.5)),vec3(1.),surface.a);').replace('totalEmissiveRadiance*=lens*lens;',
          'totalEmissiveRadiance*=mix(lens*lens,surface.rgb,surface.a)*'+(head?'mix(1.,.14,daylight);':'.62;'));
        if (head) shader.fragmentShader='uniform float daylight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
          'outgoingLight=mix(outgoingLight,surface.rgb*(.34+.72*daylight)*(.80+.20*vLocalSunlight)+totalEmissiveRadiance+.18*reflectedLight.directSpecular,.88*surface.a);\n#include <opaque_fragment>');
      }
    }
  };
  return material;
}

// 花纹坐标固定在旋转的轮胎上。角度导数在纹路小于一个像素时衰减，避免远处闪烁。
export function wheelFinish(part,radius,offroad) {
  const tyre=part==='tyre';
  const material=new T.MeshStandardMaterial({
    vertexColors:true, roughness:tyre?.89:part==='cal'?.37:.34, metalness:tyre?.015:part==='cal'?.25:.46,
  });
  material.onBeforeCompile=shader=>{
    shader.uniforms.wheelRadius={value:radius};
    shader.vertexShader='varying vec3 rubberP;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n rubberP=position;');
    shader.fragmentShader='varying vec3 rubberP;uniform float wheelRadius;\n'+shader.fragmentShader;
    const grooves=tyre?`
      vec3 w=rubberP/wheelRadius;
      float r=length(w.yz), coord=atan(w.z,w.y)*.159155;
      float a=coord*${offroad?'31.':'61.'}, x=abs(w.x);
      float pitch=a+min(x,.33)*${offroad?'4.6':'5.9'}+.19*floor(x*14.);
      float aa=clamp(max(fwidth(w.z),fwidth(w.y))*${offroad?'5.':'10.'},.012,.52);
      float cuts=1.-smoothstep(.065,.065+aa,abs(fract(pitch)-.5));
      float tracks=1.-smoothstep(.055,.055+min(.44,fwidth(x)*12.),abs(fract(x*12.+.3)-.5));
      float rolling=smoothstep(.90,.985,r);
      float ribs=sin(r*330.)*.025*clamp(1.-fwidth(r)*65.,0.,1.);
      float grooves=max(cuts*(1.-aa),tracks*.72)*rolling;
      diffuseColor.rgb*=.86+ribs-.52*grooves+.16*smoothstep(.97,1.,r);
    `:'';
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n diffuseColor.rgb=pow(diffuseColor.rgb,vec3('+(tyre?'1.62':'1.40')+'));\n'+grooves);
  };
  material.customProgramCacheKey=()=>part+(tyre&&offroad?'-allterrain':'');
  return material;
}
