// Beside the page: opens a scene, fetches its files, unpacks them and hands them to scan-sort.js; and measures the walls and the ground, one time.
import { cubes, start, survey as measure } from './scan-ground.js';
import * as Levels from './scan-levels.js';
import { camera, find, MB, Shut } from './scan-store.js';
import { grow, list, sog, WORDS } from './sog.js';
import * as Vox from './voxels.js';

const AT_ONCE = 3, // files on the way
  SURVEY = 400000, // splats from which walls are made
  ONE = 2000000, // splats of a scene that comes as one file: more do not fit into the memory of a weak computer
  WALLS = 96 * MB;
let S = null, // the scene: { folder, L, most }
  port = null,
  queue = [],
  closed = false;
const going = new Set(), // files on the way: the sorting asks for a file again until it has it
  had = new Map(); // file -> what it will be; for the survey, which needs some of the same files

async function read(i) {
  if (S.ready) return { n: S.ready[i].length / WORDS, data: S.ready[i].slice() };
  const name = S.L.files[i];
  return part(S.folder, name);
}
async function part(folder, name) {
  const dir = name.slice(0, -'meta.json'.length),
    m = list(await folder.json(name, 2 * MB));
  if (m.n > ONE) throw new Shut('big');
  return sog(m, await Promise.all(m.files.map((f) => folder.get(dir + f))));
}
const once = (i) => {
  if (!had.has(i)) had.set(i, read(i));
  return had.get(i);
};
// one file after the other, the most wanted first, until so much has come that it is enough for one visit
async function next() {
  if (closed || going.size >= AT_ONCE) return;
  let i = queue.shift();
  while (going.has(i)) i = queue.shift();
  if (i === undefined || S.folder.sum > S.most) return;
  going.add(i);
  try {
    // what is sent is gone here, so a file that the survey needs too goes as a copy
    const both = had.get(i),
      f = await (both || read(i)),
      data = both ? f.data.slice() : f.data;
    port.postMessage({ file: i, data }, [data.buffer]);
  } catch (e) {
    port.postMessage({ file: i, data: null });
    self.postMessage({ t: 'lost', file: S.L.files[i], why: e.message });
  }
  going.delete(i);
  self.postMessage({ t: 'came', mb: S.folder.sum / MB });
  next();
}

// how far the place reaches from where one starts: most of its splats lie nearer, the rest is sky and dust
function wide(L, l, mid) {
  const all = L.pieces
    .filter((p) => p.of[l])
    .map((p) => [Math.hypot(p.mid[0] - mid[0], p.mid[2] - mid[2]) + Math.min(p.r, 8), p.of[l][2]])
    .sort((a, b) => a[0] - b[0]);
  const sum = all.reduce((n, e) => n + e[1], 0);
  let n = 0;
  for (const [far, c] of all) if ((n += c) > sum * 0.85) return Math.max(8, Math.min(120, far));
  return 120;
}
async function walls(eye) {
  const { L, folder } = S,
    l = Levels.survey(L, SURVEY),
    mid = eye ? eye.at : [0, 0, 0],
    far = wide(L, l, mid);
  let V = null;
  if (S.walls)
    try {
      const m = Vox.list(await folder.json('scene.voxel.json', MB));
      V = Vox.open(m, (await folder.get('scene.voxel.bin', WALLS)).buffer);
    } catch (e) {
      self.postMessage({ t: 'lost', file: 'scene.voxel', why: e.message });
    }
  if (!V) {
    const files = new Map();
    for (const p of L.pieces)
      if (p.of[l]) {
        const [f, first, n] = p.of[l];
        if (!files.has(f)) files.set(f, []);
        files.get(f).push([first, n]);
      }
    const l1 = [];
    for (const [i, parts] of files) {
      const f = await once(i).catch(() => null);
      if (f) l1.push({ data: f.data, l: parts.filter(([a, n]) => a + n <= f.n) });
      had.delete(i);
    }
    V = cubes(l1, mid, far + 10, Math.max(0.15, Math.min(0.5, far / 250)));
  }
  had.clear();
  const W = new Vox.Voxels(V, { x: 0, y: 0, z: 0, turn: 0, scale: 1 }),
    begin = start(W, eye, mid, far),
    grid = begin && measure(W, begin, far);
  self.postMessage({ t: 'walls', V, begin, grid });
}

self.onmessage = async ({ data: m }) => {
  if (m.t !== 'open') return;
  port = m.port;
  port.onmessage = ({ data }) => {
    queue = data;
    for (let i = 0; i < AT_ONCE; i++) next();
  };
  try {
    const f = await find(m.id),
      eye = camera(await f.folder.json('settings.json', 4 * MB).catch(() => null));
    const { L, ready } =
      f.kind === 'levels'
        ? { L: Levels.list(await f.folder.json('lod-meta.json', 24 * MB)) }
        : Levels.cut((await part(f.folder, 'meta.json')).data, grow);
    S = { ...f, L, ready, most: m.most * MB };
    port.postMessage({ L });
    self.postMessage({ t: 'open', camera: eye });
    await walls(eye).catch((e) => {
      self.postMessage({ t: 'lost', file: 'walls', why: e.message });
      self.postMessage({ t: 'walls', V: Vox.build(new Map(), [0, 0, 0], 1), begin: null, grid: null });
    });
  } catch (e) {
    closed = true;
    self.postMessage({ t: 'shut', why: e.why || 'broken', more: e.message });
  }
};
