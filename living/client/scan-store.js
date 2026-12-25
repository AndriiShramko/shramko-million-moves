// Where the files of a real place lie, and how they are fetched: the public store of SuperSplat, one fixed host, straight from the browser of whoever looks.
// How a scene is found there comes from ShramkoGSFPV (packages/scenes, MIT License, Copyright (c) 2026 Andrii Shramko).
// Nothing of a scene can lead anywhere else: an address is made here from the number of the scene, a whole number and a name that has been looked at.
const STORE = 'https://d28zzqy0iyovbz.cloudfront.net',
  ID = /^[0-9a-f]{6,32}$/,
  MB = 1048576,
  // A new version of a scene lies in a new folder, v1, v2 … and nobody says which is the newest: 95 of 100 have one, so the first ones are asked together
  VERSIONS = [
    [1, 4],
    [5, 12],
    [13, 32],
  ],
  CLEAR = 3, // so many empty folders above the newest one that was found
  KEEP = 'mm-scan:';

// why a scene does not open; scan.js has a sentence for each
class Shut extends Error {
  constructor(why, more) {
    super(`scan: ${why} ${more || ''}`);
    this.why = why; // gone, net, old, moves, broken, big
  }
}
const ask = (url, method) =>
  fetch(url, { method, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
// 'yes', 'no' (the store says 403 for what is not there, private or deleted alike), or it throws net. One lost question is asked again
async function there(url, method = 'HEAD') {
  for (let i = 0; ; i++) {
    try {
      const r = await ask(url, method);
      if (r.ok) return r;
      if (r.status === 403 || r.status === 404) return null;
      throw new Error('http ' + r.status);
    } catch (e) {
      if (i) throw new Shut('net', e.message);
    }
  }
}
// the bytes of an answer, not more than `most`: the size is counted while they come, whatever the store says about it
async function bytes(r, most) {
  if (Number(r.headers.get('content-length')) > most) throw new Shut('big');
  const l = [],
    from = r.body.getReader();
  let n = 0;
  for (;;) {
    const { done, value } = await from.read();
    if (done) break;
    n += value.length;
    if (n > most) {
      from.cancel().catch(() => {});
      throw new Shut('big');
    }
    l.push(value);
  }
  const all = new Uint8Array(n);
  let at = 0;
  for (const b of l) {
    all.set(b, at);
    at += b.length;
  }
  return all;
}

// The folder of one scene. get(name, most) gives the bytes of a file; what was fetched once stays in the browser until another scene is opened, because
// a folder never changes. sum: how many bytes have come over the line
class Folder {
  constructor(id, v, keep) {
    this.at = `${STORE}/${id}/v${v}/`;
    this.keep = keep;
    this.sum = 0;
  }
  async get(name, most = 24 * MB) {
    const url = this.at + name,
      had = this.keep && (await this.keep.match(url).catch(() => undefined));
    if (had) return new Uint8Array(await had.arrayBuffer());
    const r = await there(url, 'GET');
    if (!r) throw new Shut('broken', name + ' is missing');
    let b;
    try {
      b = await bytes(r, most);
    } catch (e) {
      throw e instanceof Shut ? e : new Shut('net', e.message);
    }
    this.sum += b.length;
    if (this.keep) this.keep.put(url, new Response(b)).catch(() => {});
    return b;
  }
  async json(name, most) {
    const b = await this.get(name, most);
    try {
      return JSON.parse(new TextDecoder().decode(b));
    } catch (e) {
      throw new Shut('broken', name);
    }
  }
}
async function kept(id, v) {
  try {
    const name = `${KEEP}${id}/v${v}`;
    for (const k of await caches.keys()) if (k.startsWith(KEEP) && k !== name) await caches.delete(k);
    return await caches.open(name);
  } catch (e) {
    return null; // a private window
  }
}
// Finds the newest folder of a scene and what is in it: { folder, kind: 'levels' or 'one', walls: are there voxels }
async function find(id) {
  if (!ID.test(id)) throw new Shut('gone');
  let best = 0;
  for (const [a, b] of VERSIONS) {
    const l = await Promise.all(
      Array.from({ length: b - a + 1 }, (_, i) => there(`${STORE}/${id}/v${a + i}/settings.json`)),
    );
    l.forEach((r, i) => {
      if (r) best = a + i;
    });
    if (best && b - best >= CLEAR) break;
    if (!best) break; // a scene without its first four versions has not been seen yet
  }
  if (!best) throw new Shut('gone');
  const at = `${STORE}/${id}/v${best}/`,
    [levels, one, walls] = await Promise.all(
      ['lod-meta.json', 'meta.json', 'scene.voxel.json'].map((f) => there(at + f)),
    );
  if (!levels && !one) {
    if (await there(at + 'scene.compressed.ply')) throw new Shut('old');
    if (await there(at + 'scene.gsaf')) throw new Shut('moves');
    throw new Shut('gone');
  }
  return { folder: new Folder(id, best, await kept(id, best)), kind: levels ? 'levels' : 'one', walls: !!walls };
}

// where the camera of the scene stands and looks, from its settings, or nothing: { at, to }
function camera(s) {
  const c = (s && Array.isArray(s.cameras) && s.cameras[0] && s.cameras[0].initial) || (s && s.camera),
    three = (l) => Array.isArray(l) && l.length === 3 && l.every((v) => typeof v === 'number' && Math.abs(v) < 1e5);
  return c && three(c.position) && three(c.target) ? { at: c.position.slice(), to: c.target.slice() } : null;
}

export { STORE, MB, Shut, find, camera };
