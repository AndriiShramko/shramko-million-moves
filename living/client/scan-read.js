// Beside the page: opens a scene, fetches its files, unpacks them and hands them to scan-sort.js; and measures the walls and the ground, one time.
import { cubes, start, survey as measure } from './scan-ground.js';
import * as Levels from './scan-levels.js';
import { camera, find, MB, Shut } from './scan-store.js';
import { grow, list, sog, WORDS } from './sog.js';
import * as Vox from './voxels.js';

const AT_ONCE = 3, // files on the way. The coarsest ones are small, so more of them; and while the walls are not there yet, only one beside theirs
  SURVEY = 400000, // splats from which walls are made
  ONE = 2000000, // splats of a scene that comes as one file: more do not fit into the memory of a weak computer
  WALLS = 96 * MB,
  WAIT = 6000;
let S = null, // the scene: { folder, L, ready, full: nothing more may come, seen(): the whole place is there in rough }
  port = null,
  queue = [],
  closed = false;
const going = new Set(), // files on the way: the sorting asks for a file again until it has it
  rough = new Set(), // the coarsest files, which come before all others: with them the whole place is there after a megabyte or two
  had = new Map(); // file -> what it will be, for the survey, which needs some of the same files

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
// one file after the other, the most wanted first, until so much has come as the visitor was told
async function next() {
  if (closed || S.full || going.size >= (S.surveyed ? AT_ONCE : rough.size ? 6 : 1)) return;
  let i = queue.shift();
  while (going.has(i)) i = queue.shift();
  if (i === undefined) return;
  going.add(i);
  try {
    // what is sent is gone here, so a file that the survey needs too goes as a copy
    const both = had.get(i),
      f = await (both || read(i)),
      data = both ? f.data.slice() : f.data;
    port.postMessage({ file: i, data }, [data.buffer]);
  } catch (e) {
    // full: the coarser picture stays, this file is not broken
    if (e.why === 'full') S.full = true;
    else port.postMessage({ file: i, data: null });
    self.postMessage({ t: 'lost', file: S.L.files[i], why: e.message });
  }
  going.delete(i);
  if (rough.delete(i) && !rough.size) S.seen();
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
      V = Vox.open(m, (await folder.get('scene.voxel.bin', Math.min(WALLS, folder.most / 3))).buffer);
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
    const wanted = [...files];
    for (const [k, [i, parts]] of wanted.entries()) {
      // the next two are on their way already
      for (const [j] of wanted.slice(k + 1, k + 3)) once(j).catch(() => 0);
      const f = await once(i).catch(() => null);
      if (f) l1.push({ data: f.data, l: parts.filter(([a, n]) => a + n <= f.n) });
      had.delete(i);
    }
    V = cubes(l1, mid, far + 10, Math.max(0.15, Math.min(0.5, far / 250)));
  }
  had.clear();
  S.surveyed = true;
  order(queue);
  const W = new Vox.Voxels(V, { x: 0, y: 0, z: 0, turn: 0, scale: 1 }),
    begin = start(W, eye, mid, far),
    grid = begin && measure(W, begin, far);
  self.postMessage({ t: 'walls', V, begin, grid });
}

const order = (l) => {
  queue = [...rough, ...l.filter((i) => !rough.has(i))];
  for (let i = 0; i < 6; i++) next();
};
self.onmessage = async ({ data: m }) => {
  if (m.t !== 'open') return;
  port = m.port;
  port.onmessage = ({ data }) => S && order(data);
  try {
    const f = await find(m.id, m.most * MB),
      eye = camera(await f.folder.json('settings.json', 4 * MB).catch(() => null));
    const { L, ready } =
      f.kind === 'levels'
        ? { L: Levels.list(await f.folder.json('lod-meta.json', 24 * MB)) }
        : Levels.cut((await part(f.folder, 'meta.json')).data, grow);
    S = { ...f, L, ready };
    const seen = new Promise((r) => (S.seen = r));
    seen.then(() => self.postMessage({ t: 'whole' }));
    for (const p of L.pieces) rough.add(p.of.filter(Boolean).pop()[0]);
    port.postMessage({ L });
    self.postMessage({ t: 'open', camera: eye });
    order([]);
    // the walls need larger files: they wait until there is something to see, but not for ever
    await Promise.race([seen, new Promise((r) => setTimeout(r, WAIT))]);
    await walls(eye).catch((e) => {
      S.surveyed = true;
      self.postMessage({ t: 'lost', file: 'walls', why: e.message });
      self.postMessage({ t: 'walls', V: Vox.build(new Map(), [0, 0, 0], 1), begin: null, grid: null });
    });
  } catch (e) {
    closed = true;
    self.postMessage({ t: 'shut', why: e.why || 'broken', more: e.message });
  }
};
