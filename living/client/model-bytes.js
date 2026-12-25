// The bytes of a model by its sum: from the store of this browser, or by the courier (courier.js) from the server of its owner. Whatever comes back has
// exactly the sum that stands in the move, or it does not come back at all.

const STORE = 'smm-models',
  FULL = 200 * 1024 * 1024, // so much this browser keeps, the oldest files go first
  LATE = 180000; // milliseconds for one file, however slowly it comes
// the address of a file in the store: nothing stands there on the server. Its size is in the name, so the store can be counted without reading it
const name = (sum, n) => `/world/models/${sum}?n=${n}`;

// why a file did not come, for the one who has to repair it
export class Lost extends Error {
  constructor(why, again) {
    super(why);
    this.again = !!again; // is it worth another try later
  }
}
const WHY = {
  http: ['its server says that nothing is there', true],
  big: ['the file is larger than the kb of the move says', false],
  slow: ['its server stopped sending', true],
  closed: [
    'its server does not answer, sends on to another address (GitHub Pages with a name of your own does: give that address), or does not allow other pages to read it (it has to send Access-Control-Allow-Origin: *)',
    true,
  ],
};

let frame = null, // the courier, once somebody needs it
  number = 0;
const asked = new Map(); // number of a question -> what to do with the answer

function hear(e) {
  // a page without an origin says "null", and every sandboxed page in the world says the same: it has to be this very window as well
  if (!frame || e.source !== frame.contentWindow || e.origin !== 'null') return;
  const m = e.data;
  if (!m || m.smm !== 1) return;
  if (m.t === 'ready') return frame.ready();
  const q = asked.get(m.n);
  if (!q) return;
  if (m.t === 'here' && m.bytes instanceof ArrayBuffer) q.yes(m.bytes);
  else if (m.t === 'no') {
    const [why, again] = WHY[m.why] || WHY.closed;
    q.no(new Lost(why + (m.why === 'http' ? ` (${Number(m.code) || 0})` : ''), again));
  }
}
function courier() {
  if (frame) return frame.stands;
  frame = document.createElement('iframe');
  frame.stands = new Promise((ok) => (frame.ready = ok));
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.referrerPolicy = 'no-referrer';
  frame.hidden = true;
  frame.tabIndex = -1;
  frame.title = 'courier';
  addEventListener('message', hear);
  frame.src = '/world/courier.html';
  document.body.append(frame);
  return frame.stands;
}
async function carry(url, most, stay) {
  const n = ++number;
  let timer;
  try {
    return await new Promise((yes, no) => {
      asked.set(n, { yes, no });
      timer = setTimeout(() => no(new Lost('it took too long', true)), LATE);
      // the courier has no origin that could be named here; it gets nothing but the address, which every visitor may know
      courier().then(() => frame.contentWindow.postMessage({ smm: 1, t: 'get', n, url, most, stay }, '*'));
    });
  } finally {
    clearTimeout(timer);
    asked.delete(n);
  }
}
const hex = (b) => Array.from(new Uint8Array(b), (v) => v.toString(16).padStart(2, '0')).join('');
const same = async (bytes, sum) => hex(await crypto.subtle.digest('SHA-256', bytes)) === sum;

// a browser that keeps nothing (a private window, a full disk) fetches every time and plays as well
async function kept(sum) {
  try {
    const box = await caches.open(STORE),
      r = await box.match(name(sum, 0), { ignoreSearch: true });
    return r ? await r.arrayBuffer() : null;
  } catch (e) {
    return null;
  }
}
async function keep(sum, bytes) {
  try {
    const box = await caches.open(STORE),
      l = (await box.keys()).map((r) => [r, Number(new URL(r.url).searchParams.get('n')) || 0]);
    let all = l.reduce((n, e) => n + e[1], bytes.byteLength);
    for (const [r, n] of l) {
      if (all <= FULL) break;
      all -= n;
      await box.delete(r);
    }
    await box.put(name(sum, bytes.byteLength), new Response(bytes));
  } catch (e) {
    /* the same */
  }
}
async function forget(sum) {
  try {
    await (await caches.open(STORE)).delete(name(sum, 0), { ignoreSearch: true });
  } catch (e) {
    /* the same */
  }
}

// sum, url, kb: as they stand in the move. stay: only from this very address, not from where its server sends on to. An ArrayBuffer, or it throws Lost
export async function bytesOf(sum, url, kb, stay) {
  if (!globalThis.crypto || !crypto.subtle)
    throw new Lost('this page was opened without https, so no sum can be checked');
  const old = await kept(sum);
  if (old) {
    if (await same(old, sum)) return old;
    await forget(sum);
  }
  const bytes = await carry(url, kb * 1024, !!stay);
  if (!(await same(bytes, sum)))
    throw new Lost(
      'it is another file now: its sum is not the sha256 of the move. Whoever changed the file sends the move again with the new sum',
    );
  await keep(sum, bytes);
  return bytes;
}
