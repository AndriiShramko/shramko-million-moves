// What our page and a world on another server say to each other (docs/beyond.md, "What the two pages say to each other"). Every message is hostile until it is
// known to come from the window of that frame AND from the exact address the owner gave; whatever is anything else is dropped without a word.
// o: { win: () => the window of the frame or null when it is closed, origin, lang, pass: async () => what the server gives (doors/beyond.js), progress(0..1), leave() }
const AGAIN = 5000, // ms between two tries to say hello, when the server did not answer the first one
  MINUTE = 60000; // so often a world may ask for a new pass

export function talk(o, now = Date.now) {
  let said = false,
    helloAt = -Infinity,
    passAt = -Infinity;
  // the browser hands it over only when that very address stands in the frame at this moment
  const tell = (w, m) => {
    if (w && w === o.win()) w.postMessage({ smm: 1, ...m }, o.origin);
  };
  const fetched = () => o.pass().catch(() => null);
  async function hello(w) {
    if (said || now() - helloAt < AGAIN) return;
    said = true;
    helloAt = now();
    const p = await fetched();
    if (!p) said = false;
    else {
      const { id, name } = p.you;
      tell(w, { t: 'hello', world: p.world, you: { id, name, lang: o.lang }, pass: p.pass });
    }
  }
  async function renew(w) {
    if (!said || now() - passAt < MINUTE) return;
    passAt = now();
    const p = await fetched();
    if (p) tell(w, { t: 'pass', pass: p.pass });
  }
  return async function hear(e) {
    const w = o.win(),
      m = e.data;
    if (!w || e.source !== w || e.origin !== o.origin) return;
    if (!m || typeof m !== 'object' || m.smm !== 1) return;
    if (m.t === 'ready') await hello(w);
    else if (m.t === 'pass') await renew(w);
    else if (m.t === 'progress') {
      if (typeof m.of === 'number' && m.of >= 0 && m.of <= 1) o.progress(m.of);
    } else if (m.t === 'leave') o.leave();
  };
}
