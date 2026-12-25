// How a vehicle looks from outside: from its answer `look` (docs/cockpit.md, section 2) to a thing in the picture. The own one and those of the others.
import { body } from './shapes.js';

const RED = '#ff5a4d',
  drone = (color) =>
    body([
      [0, 0, 0, 0.16, 0.07, 0.32, '#23262e'],
      [0, 0.07, 0, 0.12, 0.05, 0.2, color],
      [-0.19, 0.015, 0, 0.045, 0.03, 0.46, '#3a3f4a'],
      [0.19, 0.015, 0, 0.045, 0.03, 0.46, '#3a3f4a'],
      [0, 0.015, 0, 0.4, 0.03, 0.05, '#3a3f4a'],
      [0, 0.02, -0.17, 0.07, 0.05, 0.03, '#dff2ff', 'glow'],
      [0, 0.02, 0.17, 0.09, 0.04, 0.02, RED, 'glow'],
      ...[
        [-0.19, -0.2],
        [0.19, -0.2],
        [-0.19, 0.2],
        [0.19, 0.2],
      ].flatMap(([x, z]) => [
        [x, 0.04, z, 0.05, 0.05, 0.05, color],
        [x, 0.095, z, 0.3, 0.012, 0.035, '#d5dbe4', 'spin'],
      ]),
    ]),
  HULLS = { drone: (look) => drone(look.color) };

// look: { ride, color }. Whoever brings a new vehicle adds one line to HULLS
const hull = (look) => (HULLS[look.ride] || HULLS.drone)(look),
  spin = (g, run) => {
    if (run) for (const m of g.userData.mv || []) m.rotation.y += 0.9;
  };

export { hull, spin };
