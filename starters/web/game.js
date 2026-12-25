// The words between this page and the game that shows it (docs/beyond.md in the repository of the game). Outside of the game, opened by itself, the page
// works too: then nobody says hello, and the visitor has no name.
import { settings } from './settings.js';

const framed = window.parent !== window,
  say = (o) => framed && window.parent.postMessage({ smm: 1, ...o }, settings.game);
let hello = null,
  waiting = [];
addEventListener('message', (e) => {
  if (e.origin !== settings.game || e.source !== window.parent || !e.data || e.data.smm !== 1) return;
  if (e.data.t === 'hello') hello = e.data;
  if (e.data.t !== 'hello' && e.data.t !== 'pass') return;
  for (const f of waiting) f(e.data);
  waiting = [];
});
const next = (ms) =>
  new Promise((ok) => {
    waiting.push(ok);
    setTimeout(() => ok(null), ms);
  });

export const loaded = (of) => say({ t: 'progress', of }); // 0 to 1, the game shows it
export const leave = () => say({ t: 'leave' });
// who is here: { you: { id, name, lang }, pass, world }, or null when the page was opened outside of the game
export async function ready() {
  if (!framed) return null;
  const h = next(8000);
  say({ t: 'ready' });
  return hello || (await h);
}
// a new pass, because one is good for five minutes. The game gives one a minute at most
export async function pass() {
  const p = next(8000);
  say({ t: 'pass' });
  const m = await p;
  return m ? m.pass : null;
}
