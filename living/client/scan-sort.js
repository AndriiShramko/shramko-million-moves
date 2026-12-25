// Beside the page: which splats are drawn and in which order (scan-pages.js). The page says where the eye is, scan-read.js brings the files.
import { Pages } from './scan-pages.js';

const EVERY = 250; // milliseconds between two looks at the levels
let P = null,
  files = null, // the way to scan-read.js
  next = 0,
  view = null,
  busy = null;

const put = (pages, data) => self.postMessage({ t: 'put', pages, data }, [pages.buffer, data.buffer]);
function turn() {
  busy = null;
  if (!P || !view) return;
  const { out, budget } = view,
    now = performance.now();
  if (now >= next) next = P.plan(view, budget) ? 0 : now + EVERY;
  const n = P.sort(view, out);
  view = null;
  self.postMessage({ t: 'order', out, n }, [out.buffer]);
}
self.onmessage = ({ data: m }) => {
  if (m.t === 'open') {
    files = m.port;
    files.onmessage = ({ data: f }) => {
      if (f.L) P = new Pages(f.L, m.room, put, (l) => files.postMessage(l));
      else if (P) P.got(f.file, f.data);
      next = 0;
    };
  } else if (m.t === 'view') {
    // out: the list that the page has drawn before and does not need any more. Only the newest place of the eye counts
    view = m;
    if (!P) {
      self.postMessage({ t: 'order', out: m.out, n: 0 }, [m.out.buffer]);
      view = null;
    } else if (!busy) busy = setTimeout(turn, 0);
  }
};
