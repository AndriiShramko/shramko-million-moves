// "Share": a link to this world, thing, track or race, or to this place as one sees it, with the picture and the name that the server gives it. On a phone
// its own window opens, elsewhere the link is copied. And the other way round: where a link that somebody has sent leads.
import { get } from './net.js';
import { $, EDGE, here, target } from './state.js';
import { copy, toast } from './windows.js';
import { WORDS as S } from './words.js';

const usual = innerWidth < innerHeight ? 54 : 40, // so far does the eye stand when nobody has moved it (state.js)
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  phone = () => !!navigator.share && matchMedia('(pointer: coarse)').matches;

// ---------- out ----------
// what: the part of the address that says which thing, as doors/head.js reads it. s: what kind of link brought somebody, for our own sums (stats.js).
// hl: the language of the preview only; whoever opens the link keeps their own
function address(what, kind) {
  const hl = document.documentElement.lang;
  return `${location.origin}/world/?${what}&s=${kind}${hl === 'ru' ? '&hl=ru' : ''}`;
}
async function send(url, words) {
  if (phone())
    try {
      await navigator.share({ title: 'Million Moves', text: words || undefined, url });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return; // they have changed their mind
    }
  await copy(words ? `${words} ${url}` : url);
  toast(S.shDone, 3500);
}
// a track or a race; ms: the time of the person on it, name: what it is called
const lap = (what, name, ms) => send(address(what, 'lap'), S.say(ms ? 'shLap' : 'shTry', { name, time: ms }));
// what a card shows: x.a a thing, x.world a world
async function card(x) {
  if (x.world) return send(address('w=' + x.world, 'world'));
  try {
    const r = await get('link?thing=' + x.a.id);
    await send(address(r.what, 'thing'));
  } catch (e) {
    toast(S.shNone, 5000);
  }
}
// the place under the eye. In an inner world the link leads to its door, and only one that is open to all has a door for strangers
function place() {
  if (here.place) {
    const own = here.me && here.me.id === here.place.id;
    if (own && (here.me.inner || {}).lets !== 'all') return toast(S.shShut, 7000);
    return send(address('in=' + here.place.id, 'inner'));
  }
  const x = Math.round(clamp(target.x, 0, EDGE - 1)),
    z = Math.round(clamp(target.z, 0, EDGE - 1)),
    d = Math.round(here.dist),
    see = d !== usual || here.VL ? `&look=${d},${here.VL}` : '';
  return send(address(`at=${x}-${z}${see}`, 'place'));
}
// one more small button under the others of a card
const more = (d) => {
  if (!here.place && !d.links.some((b) => b.id === 'link')) d.links.push({ id: 'share', t: S.share });
  return d;
};
$('share').onclick = () => place();

// ---------- in ----------
// what a link asks to see: how far the eye stands and which level. Whatever is no number, or too much, is left out or brought to its end
const seen = (v) => {
  const m = /^(\d{1,3}),(-?\d)$/.exec(v || '');
  return m ? { d: clamp(+m[1], 12, 150), lv: clamp(+m[2], -8, 8) } : {};
};
// where this link leads, { x, z, d, lv, p: whose world, inside: it is the inner one of them }, or nothing. Flights and races find their way themselves
async function came(search) {
  const q = new URLSearchParams(search);
  if (['fly', 'track', 'race'].some((k) => q.has(k))) return null;
  const k = ['m', 'in', 'w'].find((e) => q.has(e));
  if (k)
    try {
      const r = await get(`link?${k}=${encodeURIComponent(q.get(k))}`);
      return { ...r, ...seen(q.get('look')) };
    } catch (e) {
      return null; // it is gone, or not for everybody
    }
  const at = /^(\d{1,5})-(\d{1,5})$/.exec(q.get('at') || '');
  return at ? { x: Math.min(+at[1], EDGE - 1), z: Math.min(+at[2], EDGE - 1), ...seen(q.get('look')) } : null;
}

export { came, card, lap, more, place, seen };
