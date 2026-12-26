// The power goes off while the world is being saved, again and again: every time the server comes up again with everything it had said DONE to more than
// a save ago, and with no half of a thing.   node living/tools/cut.mjs [times 5]
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { freePort, answers } = createRequire(import.meta.url)('../server/test/own-server.js'),
  SERVER = fileURLToPath(new URL('../server/server.js', import.meta.url)),
  TIMES = Number(process.argv[2]) || 5,
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'moves-cut-')),
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
let srv, base;
async function start() {
  const port = await freePort();
  let said = '';
  base = 'http://localhost:' + port;
  srv = spawn(process.execPath, [SERVER], { env: { ...process.env, PORT: String(port), DATA_DIR: dir } });
  for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (said += d));
  await answers(base, srv, () => said);
}
const cut = () => new Promise((r) => (srv.once('exit', r), srv.kill('SIGKILL')));
const say = async (url, body) => (await fetch(base + url, { method: 'POST', body, headers: { origin: base } })).text();
let red = 0;
try {
  await start();
  const { key } = JSON.parse(await say('/api/world/invite', '{}'));
  await say(`/w/${key}/start`, 'name=Eva');
  await say(`/w/${key}/start`, '');
  const made = []; // [id, when]
  for (let n = 1; n <= TIMES; n++) {
    // two saves at least, one after the other. Moves come all the time, so that the cut falls into the middle of a save at a moment nobody has chosen
    const end = Date.now() + 10500 + Math.random() * 3000;
    for (let i = 0; Date.now() < end; i++) {
      const got = await say(
          `/w/${key}/make`,
          `({name:'T${n}x${i}',things:{a:{at:[${i % 9},4],look:[[0,0,0,1,1,1,'#3366ff']]}}})`,
        ),
        id = /as move (m\d+)/.exec(got);
      if (!id) throw new Error('a move was not taken: ' + got.slice(0, 300));
      made.push([id[1], Date.now()]);
      // the older ones go again, or the land is full
      while (made.length > 60) await say(`/w/${key}/remove/${made.shift()[0]}`, '');
      await wait(200);
    }
    const saved = (await (await fetch(base + '/api/world/health')).json()).save.at;
    await cut();
    await start();
    const look = await say(`/w/${key}/look`, ''),
      due = made.filter(([, t]) => t < saved - 1000),
      lost = due.filter(([id]) => !look.includes(id));
    if (!due.length) throw new Error('nothing was saved before the cut, so this looks at nothing');
    if (lost.length) red++;
    console.log(
      `${lost.length ? 'FAIL' : 'ok  '} cut ${n}: ${due.length} moves were saved before it, ${lost.length} are gone`,
    );
    for (let i = made.length - 1; i >= 0; i--) if (!look.includes(made[i][0])) made.splice(i, 1);
  }
} catch (e) {
  red++;
  console.log('FAIL', e.message);
} finally {
  await cut();
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log(red ? `${red} FAILED` : 'nothing was lost');
process.exitCode = red ? 1 : 0;
