// When the own little person is not drawn: in the car in which they sit, before the lens of a drone in a style of its own, and wherever somebody looks out of a
// vehicle from the inside so near to them that the picture would begin inside their head. A flight begins where they stand, so that is every flight.
const NEAR = 2.5; // steps from the eye to the middle of the person

// F: the flight (fly.js), style: has the world a style, behind: does one look at the vehicle from outside, h: the person { x, z, ly }, eye: { x, y, z }
const unseen = (F, style, behind, h, eye) =>
  !!F.sits ||
  (!!F.on && (style || (!behind && !!h && !!eye && Math.hypot(h.x - eye.x, h.ly + 0.8 - eye.y, h.z - eye.z) < NEAR)));

export { unseen };
