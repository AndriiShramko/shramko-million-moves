// What the parts of the Crater Ring share: the road, the group where everything of it stands, and what moves in it.
import * as KART from './karting.js';
import { bright, geo } from './mesh.js';
import { THREE as T } from './three.js';

// what the race lends: the picture, how a body is made out of boxes, and the words on the arch
let scene, gl, body, say;
function lend(o) {
  ({ scene, gl, body, say } = o);
  group.visible = false;
  scene.add(group);
}

const K = KART.road();
const R = K.main;
const HALF = 64;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const group = new T.Group();
const add = (h, mat, shade) => {
  const m = new T.Mesh(geo(h), mat);
  m.castShadow = !!shade;
  m.receiveShadow = mat !== bright;
  group.add(m);
  return m;
};
// what moves in it, called before every picture with the time in seconds
const movers = [];

export { add, body, clamp, gl, group, HALF, K, lend, movers, R, say };
