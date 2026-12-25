// The page opens itself again when one of its files does not come: refused, or on its way for ever. This file needs no other one, so it
// works also when the start (main.js) is what is missing. A fault inside a file is something else, tell.js tells about it.
const WAIT = 20000; // so long nothing at all may arrive while the page is being loaded; what has come is kept by the browser
let done = false,
  seen = -1,
  since = Date.now();
// how often this page was opened anew because of it
const tries = (n) => {
  try {
    if (n !== undefined) sessionStorage.setItem('mm-anew', String(n));
    return Number(sessionStorage.getItem('mm-anew')) || 0;
  } catch (e) {
    return 3;
  }
};
// it says so in the place for "something is being done", then opens the page, each time later, and a crowd not all at the same moment
const anew = () => {
  if (done) return;
  done = true;
  const n = tries();
  tries(n + 1);
  document.getElementById('busy').hidden = false;
  setTimeout(() => location.reload(), Math.min(60, 2 ** (n + 1)) * (500 + 1000 * Math.random()));
};
const clock = setInterval(() => {
  const n = performance.getEntriesByType('resource').length;
  if (n !== seen) [seen, since] = [n, Date.now()];
  else if (Date.now() - since > WAIT) anew();
  if (done) clearInterval(clock);
}, 1000);
// a file named in index.html, or one that it needs, was refused; or something in a file is wrong, then opening it again does not help
addEventListener(
  'error',
  (e) => {
    if (e.target.tagName === 'SCRIPT') anew();
    else if (e.message) done = true;
  },
  true,
);
// the rest of the page: it stands now, or it did not come
export const stands = () => {
  done = true;
  tries(0);
};
export const failed = (e) => {
  if (e instanceof TypeError && /import|module/i.test(e.message)) return anew();
  done = true;
  throw e;
};
