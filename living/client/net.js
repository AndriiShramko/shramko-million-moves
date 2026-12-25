// What goes to the server and comes back.
import { MMNpc } from './npc.js';
import { here } from './state.js';
import { WORDS as S } from './words.js';

const API = '/api/world/';
const own = MMNpc(S);
const guest = () => (here.key && here.key !== 'cookie' ? { 'X-Mm-Guest': here.key } : {}),
  get = async (u) => {
    const r = await fetch(API + u, { cache: 'no-store', headers: guest() });
    if (!r.ok)
      throw Object.assign(new Error('http ' + r.status), { status: r.status, j: await r.json().catch(() => ({})) });
    return r.json();
  },
  post = async (u, b) => {
    const r = await fetch(API + u, {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, guest()),
      body: JSON.stringify(b),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'http ' + r.status), { status: r.status });
    return j;
  };
function order(o, now) {
  if (!here.key) return;
  post('order', { orders: [o], now: now !== false }).catch(() => {});
}

export { API, get, guest, order, own, post };
