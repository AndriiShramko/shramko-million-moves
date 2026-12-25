// node -r ./clock.js server.js: a server whose clock a test can put forward, by process.send({ clock: ms }). Only for tests
'use strict';
const real = Date.now.bind(Date);
let ahead = 0;
Date.now = () => real() + ahead;
process.on('message', (m) => {
  if (m && Number.isFinite(m.clock)) {
    ahead += m.clock;
    process.send({ ahead });
  }
});
