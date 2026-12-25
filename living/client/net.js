// What goes to the server and comes back.
import { MMNpc } from './npc.js';
import { here } from './state.js';
import { WORDS as S } from './words.js';

const API = '/api/world/';
const own = MMNpc(S);
// An answer of the server. Who has not said a name yet is called "Newcomer 12" by it, and nobody else can take such a name: the page says it
// in its own language, here, once for every window and every sign.
const read = async (r) =>
  JSON.parse((await r.text()).replace(/"Newcomer (\d+)"(?!\s*:)/g, (m, n) => JSON.stringify(S.say('newcomer', { n }))));
const guest = () => (here.key && here.key !== 'cookie' ? { 'X-Mm-Guest': here.key } : {}),
  get = async (u) => {
    const r = await fetch(API + u, { cache: 'no-store', headers: guest() });
    if (!r.ok)
      throw Object.assign(new Error('http ' + r.status), { status: r.status, j: await read(r).catch(() => ({})) });
    return read(r);
  },
  post = async (u, b) => {
    const r = await fetch(API + u, {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, guest()),
      body: JSON.stringify(b),
    });
    const j = await read(r).catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'http ' + r.status), { status: r.status });
    return j;
  };
function order(o, now) {
  if (!here.key) return;
  post('order', { orders: [o], now: now !== false }).catch(() => {});
}

export { API, get, guest, order, own, post, read };
