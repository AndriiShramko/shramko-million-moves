// Where a place ends the grass and the trees go on, so nobody would know why the drone stands still in the air there. Near to that end a net of light
// stands on it, on the common land and in every inner world; from farther away nothing is seen of it.
//   const R = MMRim(T, scene);  R.step(eye, place)   once a picture; place: nothing when nobody is on the way
const NEAR = 30, // metres from the eye: so far one sees it
  MESH = 4; // and so wide is one square of the net
const VERTEX =
  'varying vec3 at; void main() { vec4 w = modelMatrix * vec4(position, 1.0); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const FRAGMENT = `
    uniform vec3 from; varying vec3 at;
    float mesh(float v) { float d = abs(fract(v / ${MESH}.0 + 0.5) - 0.5) * ${MESH}.0; return 1.0 - smoothstep(0.05, 0.05 + 1.5 * fwidth(v), d); }
    void main() {
      float net = max(mesh(at.x + at.z), mesh(at.y)), far = distance(at, from);
      gl_FragColor = vec4(1.0, 0.88, 0.3, (0.06 + 0.6 * net) * (1.0 - smoothstep(${NEAR / 3}.0, ${NEAR}.0, far)));
    }`;

// the four ends of a place as [x, z, is it a line from north to south], beside the eye at p
const ends = ({ x0, z0, x1, z1 }, p) => [
  [x0, p.z, 1],
  [x1, p.z, 1],
  [p.x, z0, 0],
  [p.x, z1, 0],
];
// how far the eye is from such an end
const off = ([x, z, along], p) => Math.abs(along ? x - p.x : z - p.z);

function MMRim(T, scene) {
  const paint = new T.ShaderMaterial({
      uniforms: { from: { value: new T.Vector3() } },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
    shape = new T.PlaneGeometry(NEAR * 2, NEAR * 2),
    walls = [0, 1, 2, 3].map(() => {
      const m = new T.Mesh(shape, paint);
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    });
  paint.extensions.derivatives = true;
  function step(eye, place) {
    const p = eye.position;
    paint.uniforms.from.value.copy(p);
    ends((place && place.size) || { x0: 0, z0: 0, x1: 0, z1: 0 }, p).forEach((e, i) => {
      const m = walls[i];
      m.visible = !!(place && place.size) && off(e, p) < NEAR;
      m.position.set(e[0], p.y, e[1]);
      m.rotation.y = e[2] ? Math.PI / 2 : 0;
    });
  }
  return { step, walls };
}

export { MMRim, NEAR };
