// node -r ./table.js server.js with TABLE={"labs":{"101":700}}: a server that believes in a worse table, so that a test can bring an answer that is better than all known
// ones. With send({ clock: ms }) its clock goes forward, as with clock.js. Only for tests
'use strict';
require('./clock.js');
const { TASKS } = require('../tasks.js');
for (const [id, l] of Object.entries(JSON.parse(process.env.TABLE || '{}'))) Object.assign(TASKS[id].sizes, l);
