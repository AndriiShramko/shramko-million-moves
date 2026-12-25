// How far a pilot sees, and what lies beyond. The things of the world are drawn only up to a distance. Low above the ground the haze hides
// that edge. High up nearly the whole picture lies behind it, and it was one empty field: nobody knew which way was up and where the ground was.
// So up there the haze is thinner, and behind the edge the picture goes on as a map: grass and the net of the roads, up to the line of the sky,
// and wild forest where the land of the world ends.
//
//   const H = MMHorizon(T, scene)
//   H.step(eye, far, high, place)   once a picture: how far things are drawn, how high the pilot is above the ground, and where he is: size is the land,
//   roads: the net of the plots goes on up there, soil: the colour of the ground where it is not grass. far 0: no flight
const FIELD = 32,
  ROAD = 14; // metres from road to road (a plot), and from the middle of a plot to its road
const LOW = 18,
  HIGH = 70; // metres: here the haze begins to grow thinner, and here it is as thin as it gets
const GRASS = [0.75, 0.93, 0.57],
  FOREST = { x: 0.62, y: 0.83, z: 0.47 },
  BRIGHT = 1.42; // so much brighter than its own colour the ground looks beside the haze
const VERTEX =
  'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// Every colour is made from the colour of the haze, so that evening and rain change the far land too.
const FRAGMENT = `
    uniform vec3 haze, from, ahead, soil, wild; uniform vec4 box; uniform float roads, near, end, edge, veil, reach; varying vec3 way;
    float road(float at, float soft) { return smoothstep(${ROAD}.0 - soft, ${ROAD}.0 + soft, abs(fract(at / ${FIELD}.0) - 0.5) * ${FIELD}.0); }
    float wood(vec2 at) { return fract(sin(dot(mod(floor(at / 40.0), 512.0), vec2(12.99, 78.23))) * 4375.5); } // woods and clearings, light and dark
    void main() {
      vec3 look = normalize(way);
      vec3 rim = mix(haze, vec3(1.0), 0.38), high = haze * vec3(0.62, 0.78, 0.98);
      vec3 sky = mix(rim, high, smoothstep(0.0, 0.75, look.y));
      float along = from.y / max(-look.y, 0.0005), deep = along * dot(look, ahead);
      vec2 at = from.xz + look.xz * along;
      vec2 raw = fwidth(at), soft = clamp(raw, 0.4, 14.0);
      float net = roads * max(road(at.x, soft.x), road(at.y, soft.y));
      vec2 inside = step(box.xy, at) * step(at, box.zw);
      float tone = 0.86 + 0.3 * mix(wood(at), 0.5, smoothstep(12.0, 40.0, max(raw.x, raw.y)));
      vec3 land = haze * mix(wild * tone, mix(soil, vec3(1.02, 0.9, 0.72), net), inside.x * inside.y);
      float cover = deep < edge ? smoothstep(near, end, deep) : mix(veil, 1.0, smoothstep(edge, reach, deep));
      land = mix(land, haze, cover);
      gl_FragColor = vec4(mix(land, sky, smoothstep(-0.004, 0.004, look.y)), 1.0);
    }`;

export function MMHorizon(T, scene) {
  const value = {
    haze: { value: scene.fog.color },
    from: { value: new T.Vector3() },
    ahead: { value: new T.Vector3() },
    box: { value: new T.Vector4() },
    soil: { value: new T.Vector3() },
    wild: { value: new T.Vector3() },
    roads: { value: 0 },
    near: { value: 40 },
    end: { value: 100 },
    edge: { value: 100 },
    veil: { value: 1 },
    reach: { value: 200 },
  };
  const paint = new T.ShaderMaterial({
    uniforms: value,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: T.BackSide,
    depthWrite: false,
    depthTest: false,
  });
  paint.extensions.derivatives = true;
  const dome = new T.Mesh(new T.SphereGeometry(1, 32, 16), paint);
  dome.renderOrder = -1000;
  dome.frustumCulled = false;
  dome.visible = false;
  scene.add(dome);

  function step(eye, far, high, place) {
    dome.visible = far > 0;
    if (!(far > 0)) return;
    const smooth = T.MathUtils.smoothstep,
      // a place may name its own fog (heaven.js)
      near = place.fog ? place.fog * 0.12 : far * 0.42,
      end = place.fog || far * (1 + 1.2 * smooth(high, LOW, HIGH));
    scene.fog.near = near;
    scene.fog.far = end;
    eye.far = far + 4;
    value.from.value.set(eye.position.x, Math.max(1, high), eye.position.z);
    value.box.value.set(place.size.x0, place.size.z0, place.size.x1, place.size.z1);
    value.roads.value = place.roads ? 1 : 0;
    value.soil.value.fromArray(place.soil ? place.soil.map((v) => v * BRIGHT) : GRASS);
    value.wild.value.copy(place.soil ? value.soil.value : FOREST);
    eye.getWorldDirection(value.ahead.value);
    value.near.value = near;
    value.end.value = end;
    value.edge.value = far;
    value.veil.value = smooth(far, near, end);
    value.reach.value = far + high * 7;
    dome.position.copy(eye.position);
    dome.scale.setScalar(eye.far * 0.5);
  }
  return { step };
}
