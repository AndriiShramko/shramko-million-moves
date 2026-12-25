// The picture: canvas, camera, sun and sky light.
import { $ } from './state.js';
import { THREE as T } from './three.js';

const canvas = $('c'),
  gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
gl.shadowMap.enabled = true;
gl.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(38, 1, 1, 900),
  sun = new T.DirectionalLight(0xfff1d6, 1),
  hemi = new T.HemisphereLight(0xdff1ff, 0x8a9a6a, 0.75);
scene.fog = new T.Fog(0x9cc4d4, 70, 190);
scene.add(sun, sun.target, hemi);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 340;
for (const [k, v] of [
  ['left', -44],
  ['right', 44],
  ['top', 44],
  ['bottom', -44],
])
  sun.shadow.camera[k] = v;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
gl.outputEncoding = T.sRGBEncoding;
function size() {
  gl.setSize(innerWidth, innerHeight, false);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
}
addEventListener('resize', size);
size();

export { cam, canvas, gl, hemi, scene, sun };
