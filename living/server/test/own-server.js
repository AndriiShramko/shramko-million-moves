// A server for one check alone: a port that nobody else has, and waiting until it answers. No check rolls dice for a port or gives up after a few
// seconds: fifteen servers start at the same time in a run of the whole suite, and on a busy computer that takes a while.
'use strict';
const net = require('net');
const part = Number((/^(\d)\/\d$/.exec(process.argv[2] || '') || [])[1]) || 0,
  FROM = 20000 + part * 2000; // every part of the suite has its own 2000, so two of them never look at the same one
let nth = Math.floor(Math.random() * 1500);

const isFree = (port) =>
  new Promise((done) => {
    const s = net.createServer();
    s.once('error', () => done(false));
    s.listen(port, () => s.close(() => done(true)));
  });
async function freePort() {
  for (;;) {
    const port = FROM + (nth++ % 2000);
    if (await isFree(port)) return port;
  }
}

// srv: the process, log: gives what it has said until now. Ends with an error when it has died or is silent for a minute
async function answers(base, srv, log = () => '') {
  const t = Date.now();
  for (;;) {
    try {
      if ((await fetch(base + '/api/world/health')).ok) return;
    } catch (e) {
      void e; // not yet
    }
    const gone = srv && (srv.exitCode !== null || srv.signalCode !== null);
    if (gone || Date.now() - t > 60000)
      throw new Error(
        `the server ${gone ? 'went down at its start' : 'did not start in a minute'}: ${log().slice(-900)}`,
      );
    await new Promise((r) => setTimeout(r, 100));
  }
}

module.exports = { freePort, answers };
