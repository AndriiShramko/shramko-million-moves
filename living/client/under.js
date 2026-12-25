// What the finger is on: the thing whose drawn box the eye meets first there, in the same meshes that the screen shows. input.js asks for the
// middle of a thing first, with room for a finger; a roof, a far wall or the corner of a long hall belongs to its thing as well.
import { cam } from './scene.js';
import { A, CH, here, LH, vis } from './state.js';
import { THREE as T } from './three.js';

const ray = new T.Raycaster(),
  STEP = 0.5; // what lies as flat as this on its level is a floor: people walk there, it is no thing that they mean
function under(x, y) {
  ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, cam);
  let best = null,
    d = Infinity;
  const meet = (o, lv, who) => {
    for (const h of ray.intersectObject(o, true))
      if (h.object.visible && h.distance < d) {
        d = h.distance;
        const floor = h.face && h.face.normal.y > 0.9 && h.point.y < lv * LH + STEP;
        best = floor ? null : who(h);
      }
  };
  for (const ch of CH.values())
    if (ch.g.visible)
      for (const m of ch.g.children)
        if (m.visible) meet(m, m.userData.lv || 0, (h) => (m.userData.ids || [])[h.instanceId]);
  for (const a of A.values())
    if (a.g.visible && vis(a.lv) && !(here.me && a.id === here.me.hero)) meet(a.g, a.lv, () => a.id);
  return best ? A.get(best) || here.ST.find((a) => a.id === best) || null : null;
}

export { under };
