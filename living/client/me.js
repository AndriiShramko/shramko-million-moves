// The person of this page: who they are, their letters, their treasure.
import { get, own, post } from './net.js';
import { chests } from './rings.js';
import { here, target } from './state.js';
import { WORDS as S } from './words.js';

/* a letter that was withdrawn, things that went home: said once on this page, also when it was closed at that moment */
const told = (at) => {
  try {
    if (at) localStorage.mmTold = at;
    return +(localStorage.mmTold || 0);
  } catch (x) {
    return Infinity;
  }
};
let inboxAt = 0;
// another person than a moment ago: the eye goes to them, wherever it was. Two clocks ask who this page is, this file and entry.js; whichever
// hears of a new player first, the page has to look at their place when it says that it is ready
function arrived(r) {
  here.following = true;
  here.manual = false;
  here.focus = null;
  if (r.at && !r.guest) target.set(r.at[0], 0, r.at[1]);
}
// this page belongs to nobody (any more). dead: why, when the server knows
function nobody(quiet, dead) {
  here.key = '';
  here.me = null;
  hud();
  if (quiet !== true) here.E.lost(dead);
  return dead;
}
async function mine(quiet) {
  if (!here.key) return;
  const asked = here.key;
  try {
    const r = await get('me');
    if (here.key !== asked) return;
    if (!r) return nobody(quiet);
    const old = here.me;
    here.me = r;
    if (r.steps && window.MMStat) window.MMStat.steps(() => post('step'));
    if (!old || old.id !== r.id) arrived(r);
    hud();
    if (!old || !old.treasure || (r.treasure && JSON.stringify(old.treasure) !== JSON.stringify(r.treasure))) chests();
    const seen = told();
    for (const e of r.inbox || [])
      if (e.at > inboxAt) {
        const l = (e.type === 'withdrawn' || e.type === 'left') && e.at > seen;
        if (l) told(e.at);
        if ((inboxAt || l) && S.mine[e.type] && e.type !== 'won') here.Q.inbox(e, S.mine[e.type](own(e)));
      }
    if (r.inbox && r.inbox.length) inboxAt = Math.max(inboxAt, r.inbox[r.inbox.length - 1].at);
    else inboxAt = inboxAt || 1;
  } catch (e) {
    if ((e.status === 404 || e.status === 410) && here.key === asked) {
      return nobody(quiet, e.j && (e.j.back ? { at: 0, back: e.j.back, from: e.j.from } : e.j.dead));
    }
  }
}
function hud() {
  here.Q.bar();
  here.E.tick();
}

export { arrived, hud, mine };
