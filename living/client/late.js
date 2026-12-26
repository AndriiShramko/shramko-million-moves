// The page opens itself again when one of its files does not come: refused, or on its way for ever. This file needs no other one, so it
// works also when the start (main.js) is what is missing. A fault inside a file is something else, tell.js tells about it.
let done = false,
  seen = -1,
  since = Date.now(),
  again = 0;
// how often this page was opened anew because of it
const tries = (n) => {
  try {
    if (n !== undefined) sessionStorage.setItem('mm-anew', String(n));
    return Number(sessionStorage.getItem('mm-anew')) || 0;
  } catch (e) {
    return 3;
  }
};
// so long nothing at all may arrive while the page is being loaded. Longer each time: on a very slow line one big file needs minutes,
// and only what has come whole is kept by the browser
const WAIT = 20000 * (tries() + 1);
// it says so in the place for "something is being done", then opens the page, each time later, and a crowd not all at the same moment
const anew = () => {
  if (done) return;
  done = true;
  const n = tries();
  tries(n + 1);
  document.getElementById('busy').hidden = false;
  again = setTimeout(() => location.reload(), Math.min(60, 2 ** (n + 1)) * (500 + 1000 * Math.random()));
};
const clock = setInterval(() => {
  const n = performance.getEntriesByType('resource').length;
  if (n !== seen) [seen, since] = [n, Date.now()];
  else if (Date.now() - since > WAIT) anew();
  if (done) clearInterval(clock);
}, 1000);
// main.js, or a file that it needs, was refused. Any other script may be missing: the statistics are taken away by many a browser, and then
// opening the page again would never end. Or something in a file is wrong, then opening it again does not help either
addEventListener(
  'error',
  (e) => {
    if (/\/main\.js$/.test(e.target.src || '')) anew();
    else if (e.message) done = true;
  },
  true,
);
// the rest of the page: it stands now, or it did not come
export const stands = () => {
  done = true;
  document.body.classList.remove('soon'); // the canvas draws from now on
  if (again) document.getElementById('busy').hidden = true;
  clearTimeout(again);
  tries(0);
};
export const failed = (e) => {
  if (e instanceof TypeError && /import|module/i.test(e.message)) return anew();
  done = true;
  throw e;
};
