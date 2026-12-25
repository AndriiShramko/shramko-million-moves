// The courier: a page without an origin (doors/files.js sends its rules) in a hidden frame of ours. Our page may talk only to our own server; this one may
// talk to every https address, but it can read nothing of ours. It is asked for one file, fetches it in pieces, stops as soon as there is more than was
// promised, and hands the bytes over. What is in them it neither knows nor cares: the page checks their sum (model-bytes.js) and reads them (glb.js).
(() => {
  // the address of this page still names the site, only its origin is gone: nobody but a page of that site is answered
  const OURS = new URL(location.href).origin,
    SLOW = 20000, // milliseconds without a single byte, then it is over
    LATE = 180000; // and for the whole file: the page has stopped waiting then (model-bytes.js)
  const tell = (m, give) => parent.postMessage({ smm: 1, ...m }, OURS, give || []);

  // stay: the visitor was not asked, because a keeper knows this host. A host that sends on to another one would tell that one the visitor's address
  async function fetched(n, url, most, stay) {
    const stop = new AbortController(),
      end = setTimeout(() => stop.abort(), LATE);
    let timer = 0;
    const wait = () => {
      clearTimeout(timer);
      timer = setTimeout(() => stop.abort(), SLOW);
    };
    try {
      wait();
      const r = await fetch(url, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store', // our page keeps the file itself, by its sum
        mode: 'cors',
        redirect: stay ? 'error' : 'follow',
        signal: stop.signal,
      });
      if (!r.ok || !r.body) return tell({ t: 'no', n, why: 'http', code: r.status });
      const from = r.body.getReader(),
        all = new Uint8Array(most);
      let have = 0;
      for (;;) {
        const { done, value } = await from.read();
        if (done) break;
        wait();
        if (have + value.length > most) {
          stop.abort();
          return tell({ t: 'no', n, why: 'big' });
        }
        all.set(value, have);
        have += value.length;
      }
      const out = all.buffer.slice(0, have);
      tell({ t: 'here', n, bytes: out }, [out]);
    } catch (e) {
      // a server that is not there and one that does not allow other pages to read look the same from here
      tell({ t: 'no', n, why: stop.signal.aborted ? 'slow' : 'closed' });
    } finally {
      clearTimeout(end);
      clearTimeout(timer);
    }
  }

  addEventListener('message', (e) => {
    const m = e.data;
    if (e.source !== parent || e.origin !== OURS || !m || m.smm !== 1 || m.t !== 'get') return;
    if (typeof m.url === 'string' && m.url.startsWith('https://') && m.most > 0 && m.most <= 12 * 1024 * 1024)
      fetched(m.n, m.url, m.most, m.stay !== false);
  });
  tell({ t: 'ready' });
})();
