// The line between the ground and the sky for a pilot. High above the world the ground ends in the haze, and haze and sky have one colour:
// without this the picture is one empty field and nobody knows which way is up. It is drawn far behind everything, only during a flight.
//
//   const H = window.MMHorizon(T, scene)     H.step(eye, on)   once a picture; the colour is the colour of the haze of the scene
(function () {
  'use strict';
  const VERTEX = 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  // below the line: the colour of the haze, so that the far ground goes over into it. Above it: a light rim, then a deeper sky
  const FRAGMENT = `
    uniform vec3 haze; varying vec3 way;
    void main() {
      float up = normalize(way).y;
      vec3 rim = mix(haze, vec3(1.0), 0.38), high = haze * vec3(0.62, 0.78, 0.98);
      vec3 sky = mix(rim, high, smoothstep(0.0, 0.75, up));
      gl_FragColor = vec4(mix(haze, sky, smoothstep(-0.004, 0.004, up)), 1.0);
    }`;

  window.MMHorizon = function (T, scene) {
    const look = { uniforms: { haze: { value: scene.fog.color } }, vertexShader: VERTEX, fragmentShader: FRAGMENT };
    const dome = new T.Mesh(new T.SphereGeometry(1, 32, 16), new T.ShaderMaterial(Object.assign(look, { side: T.BackSide, depthWrite: false, depthTest: false })));
    dome.renderOrder = -1000; dome.frustumCulled = false; dome.visible = false; scene.add(dome);

    function step(eye, on) {
      dome.visible = on;
      if (!on) return;
      dome.position.copy(eye.position); dome.scale.setScalar(eye.far * .5);
    }
    return { step };
  };
})();
