// Where this server lies: the folder of the world, the port, who can reach it, the address that people see, the files of the page
'use strict';
const net = require('net'),
  path = require('path');
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data'),
  PORT = Number(process.env.PORT || 8091),
  PUBLIC = (process.env.PUBLIC_URL || 'http://localhost:' + PORT).replace(/\/$/, ''),
  REPO = 'https://github.com/AndriiShramko/shramko-million-moves';
// A copy at home is only for the computer it runs on: then no other one in the same network gets in, and Windows does not ask about its firewall. A server
// with an address for people listens to everybody, and LISTEN says it in any case (0.0.0.0 is everybody)
const LISTEN =
  process.env.LISTEN || (/^https?:\/\/(localhost|127\.[\d.]+)(:\d+)?$/.test(PUBLIC) ? '127.0.0.1' : undefined);
// what to say to somebody whose Node is older than the one the game is made with; '' when it is new enough
const NODE = '20.19';
function old(have = process.versions.node) {
  const [a, b] = have.split('.').map(Number),
    [x, y] = NODE.split('.').map(Number);
  return a > x || (a === x && b >= y)
    ? ''
    : `This is Node.js ${have}, and the game needs ${NODE} or newer. Get the current LTS from https://nodejs.org , open a new terminal, and "node -v" says which one you have.`;
}
// does another program answer on this port of this computer? One that listens to everybody leaves 127.0.0.1 free, and the browser would open that one
const answers = (host, port) =>
  new Promise((ok) => {
    const s = net.connect({ host, port, timeout: 1000 });
    for (const e of ['connect', 'error', 'timeout'])
      s.on(e, () => {
        s.destroy();
        ok(e === 'connect');
      });
  });
const taken = async (port = PORT) =>
  (await Promise.all(['::1', '127.0.0.1'].map((h) => answers(h, port)))).some(Boolean);
const TAKEN = `Another program already uses the port ${PORT} on this computer. Stop it, or set the variable PORT to another number.`;
const CLIENT = process.env.CLIENT_DIR || path.join(__dirname, '..', 'client'),
  SEED = path.join(__dirname, '..', 'seed');
module.exports = { DATA, PORT, PUBLIC, LISTEN, REPO, CLIENT, SEED, old, taken, TAKEN };
