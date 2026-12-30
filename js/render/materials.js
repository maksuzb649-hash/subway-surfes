import * as THREE from 'three';

// Hamma materiallar uchun umumiy qiymatlar
export const U = {
  bend: { value: new THREE.Vector2(0, -0.0007) },   // yo'lning egilishi: (yon, past)
  atlas: { value: null },
  night: { value: 0 },                               // derazalar yonishi 0..1
  lamp: { value: 0.35 },                             // chiroqlar kuchi
  time: { value: 0 },
  rim: { value: new THREE.Color(0xffffff) },
};

// Shamol: daraxt barglari tebranadi, bayroq va matolar hilpiraydi, qamishlar egiladi.
// Bosqich bo'lakning o'z koordinatasidan olinadi — yo'l yugurganda tebranish "sakramaydi".
const SWAY = /* glsl */`
  float swW = aFx.x / 255.0;
  if ( swW > 0.0 ) {
    vec3 p0 = position;
    if ( aFx.y < 1.5 ) {
      float ph = uTime * 1.55 + p0.x * 0.31 + p0.z * 0.23;
      transformed.x += swW * ( sin( ph ) * 0.075 + sin( uTime * 6.1 + p0.y * 2.3 + p0.x * 3.1 ) * 0.02 );
      transformed.z += swW * cos( ph * 0.83 + 1.3 ) * 0.05;
      transformed.y += swW * sin( uTime * 4.7 + p0.x * 2.7 + p0.z * 1.9 ) * 0.014;
    } else if ( aFx.y < 2.5 ) {
      float ph = uTime * 5.4 - swW * 6.8 + p0.x * 0.37 + p0.z * 0.29 + p0.y * 0.5;
      transformed += objectNormal * swW * ( sin( ph ) * 0.2 + sin( ph * 2.2 + 1.0 ) * 0.05 );
    } else {
      transformed.x += swW * sin( uTime * 2.3 + p0.x * 1.7 + p0.z * 1.3 ) * 0.13;
      transformed.z += swW * cos( uTime * 1.8 + p0.x * 1.1 + p0.z * 0.7 ) * 0.07;
    }
  }
`;

// Dunyoni ufqqa qarab egamiz: yo'l yer sharidek "dumalaydi", uzoqdagi narsalar silliq chiqib keladi
const PROJECT = /* glsl */`
  vec4 mvPosition = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
  #endif
  mvPosition = modelMatrix * mvPosition;
  float bendD = min( 0.0, mvPosition.z );
  mvPosition.xy += uBend * bendD * bendD;
  mvPosition = viewMatrix * mvPosition;
  gl_Position = projectionMatrix * mvPosition;
`;

export function bendShader(sh) {
  sh.uniforms.uBend = U.bend;
  sh.vertexShader = 'uniform vec2 uBend;\n' + sh.vertexShader.replace('#include <project_vertex>', PROJECT);
}

/** Qatlamli tekstura, bo'yaladigan qismlar va tungi yorug'likni qo'shadi */
function worldShader(sh) {
  bendShader(sh);
  sh.uniforms.uAtlas = U.atlas; sh.uniforms.uNight = U.night; sh.uniforms.uLamp = U.lamp; sh.uniforms.uTime = U.time;
  sh.vertexShader = `
    attribute vec2 aUv; attribute vec4 aLG; attribute vec4 aFx; varying vec3 vTx; varying float vGlow; varying vec2 vFx; uniform float uTime;
  ` + sh.vertexShader
    .replace('#include <color_vertex>', `
      vColor = vec4( color.rgb, 1.0 );
      #ifdef USE_INSTANCING_COLOR
        vColor.rgb *= mix( vec3( 1.0 ), instanceColor.rgb, aLG.z / 255.0 );
      #endif`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vTx = vec3( aUv + ( aLG.w / 255.0 ) * vec2( uTime * 0.05, uTime * 0.11 ), aLG.x );
      vGlow = aLG.y / 255.0; vFx = aFx.zw / 255.0;
      ${SWAY}`);
  sh.fragmentShader = `
    precision highp sampler2DArray;
    uniform sampler2DArray uAtlas; uniform float uNight, uLamp; varying vec3 vTx; varying float vGlow; varying vec2 vFx;
  ` + sh.fragmentShader
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n      roughnessFactor = mix( roughnessFactor, 0.16, vFx.x );')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n      metalnessFactor = mix( metalnessFactor, 0.92, vFx.y );')
    .replace('#include <color_fragment>', `
      vec4 tx = texture( uAtlas, vec3( vTx.xy, floor( vTx.z + 0.5 ) ) );
      diffuseColor.rgb *= vColor.rgb * tx.rgb;`)
    .replace('#include <emissivemap_fragment>', `
      float own = clamp( 2.0 - tx.a * 2.0, 0.0, 1.0 ) * step( 0.49, tx.a );
      float win = clamp( 1.0 - tx.a * 2.0, 0.0, 1.0 );
      totalEmissiveRadiance += vec3( 1.0, 0.62, 0.24 ) * win * uNight * 1.15
        + tx.rgb * vColor.rgb * own * ( 0.25 + uNight * 0.9 )
        + vColor.rgb * tx.rgb * vGlow * uLamp;`);
}

const key = (k) => () => k;

/** Asosiy material: butun muhit va to'siqlar */
export function worldMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = worldShader; m.customProgramCacheKey = key('world');
  return m;
}

/** Yuqori sifat: fizik yorug'lik — koshinlar, gumbazlar, suv va relslar osmonni aks ettiradi */
export function worldStdMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, envMapIntensity: 1 });
  m.onBeforeCompile = worldShader; m.customProgramCacheKey = key('worldStd');
  return m;
}

/** Yaltiroq material: poyezdlar, tangalar, kuchaytirgichlar */
export function shinyMaterial({ roughness = 0.32, metalness = 0.15, envMapIntensity = 0.7 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, envMapIntensity });
  m.onBeforeCompile = worldShader; m.customProgramCacheKey = key('shiny');
  return m;
}

/** Qahramon: yumshoq soya va cheti yorishib turadi — fondan ajralib ko'rinadi */
export function characterMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.userData.flash = { value: 0 };
  m.onBeforeCompile = (sh) => {
    worldShader(sh);
    sh.uniforms.uRim = U.rim; sh.uniforms.uFlash = m.userData.flash;
    sh.fragmentShader = 'uniform vec3 uRim; uniform float uFlash;\n' + sh.fragmentShader
      .replace('#include <opaque_fragment>', `
        float rim = pow( 1.0 - saturate( dot( normalize( vViewPosition ), normal ) ), 2.6 );
        outgoingLight += uRim * rim * 0.42 * ( 0.35 + diffuseColor.rgb );
        outgoingLight += diffuseColor.rgb * vGlow;
        outgoingLight = mix( outgoingLight, vec3( 1.0 ), uFlash );
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = key('character');
  return m;
}

/** Osmon rangi, quyosh va yerdan yasalgan kichik "aks" — metall yuzalar yaltirashi uchun */
export function makeEnvironment(renderer) {
  const k = document.createElement('canvas'); k.width = 256; k.height = 128; const c = k.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#5fa8e6'); g.addColorStop(0.42, '#d8ecf7'); g.addColorStop(0.5, '#fff3d9'); g.addColorStop(0.53, '#a48c6c'); g.addColorStop(1, '#4b4038');
  c.fillStyle = g; c.fillRect(0, 0, 256, 128);
  const s = c.createRadialGradient(80, 30, 0, 80, 30, 26); s.addColorStop(0, '#ffffff'); s.addColorStop(0.3, '#fff6d8'); s.addColorStop(1, 'rgba(255,240,200,0)');
  c.fillStyle = s; c.fillRect(40, 0, 90, 70);
  c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(150, 18, 60, 10); c.fillRect(190, 36, 50, 7);
  const t = new THREE.CanvasTexture(k); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  const p = new THREE.PMREMGenerator(renderer), rt = p.fromEquirectangular(t);
  t.dispose(); p.dispose();
  return rt.texture;
}
