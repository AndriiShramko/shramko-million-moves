// How high the ground of the real place in this world is, for everything that the page draws on it. The grid comes from the server (scan.js fetches it),
// so a thing stands at the same height for everybody. Without one the land is flat, as ever.
import { rise } from './heights.js';

let grid = null,
  sign = '';
const lifted = () => sign, // changes with every new grid
  // over the ground, in metres. On the other levels the floors are where they were
  lift = (x, z, lv = 0) => (grid && Math.abs(lv) < 0.5 ? rise(grid, x, z) : 0);
function lay(g, tag) {
  grid = g;
  sign = g ? tag : '';
}

const heights = () => grid;

export { heights, lift, lifted, lay };
