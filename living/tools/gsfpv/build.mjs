// Makes living/client/gsfpv.js from the drone simulator ShramkoGSFPV:
//   git clone https://github.com/AndriiShramko/ShramkoGSFPV && npm install --no-save esbuild
//   node living/tools/gsfpv/build.mjs <the clone> [the folder with node_modules/esbuild]
// The page loads the result only when somebody flies. The commit of the simulator is written in the first line.
// It also flies every drone with the source of the simulator and keeps where each flight ends (flights.cjs): a check flies the same in the game.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)),
  sim = process.argv[2] && path.resolve(process.argv[2]),
  kit = path.resolve(process.argv[3] || '.');
if (!sim) {
  console.error('usage: node build.mjs <clone of ShramkoGSFPV> [folder with node_modules/esbuild]');
  process.exit(2);
}
const need = createRequire(import.meta.url),
  { buildSync } = createRequire(path.join(kit, 'x.js'))('esbuild'),
  commit = execFileSync('git', ['-C', sim, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();

// the settings of the simulator that a pilot of the world has too (what is not taken, and why, is said in client/pilot.js)
const TAKEN = [
  'flight.mode',
  'level.angleLimitDeg',
  'level.strength',
  'level.horizonStrength',
  'input.gameSpeed',
  'tune.rates',
  'tune.throttle',
  'tune.pid',
  'camera.fovDeg',
  'camera.uptiltDeg',
  'camera.fpvLink',
  'camera.linkVideoMs',
  'camera.linkControlMs',
  'physics.twr',
  'physics.tauMs',
  'physics.dragScale',
  'physics.ductDrag',
  'physics.propInertia',
  'physics.propWash',
  'physics.idlePct',
  'drone.current',
  'drone.payload',
  'physics.gravity',
  'physics.gravityMode',
  'wind.mode',
  'wind.fromDeg',
  'wind.speed',
  'wind.gust',
  'crash.enabled',
  'physics.vCrash',
  'physics.vCrashGround',
  'respawn.auto',
  'respawn.delayS',
  'respawn.target',
  'respawn.rewindS',
  'respawn.unstuck',
  'battery.refill',
  'input.stickMode',
  'input.throttleStyle',
  'input.mouseSensitivity',
  'input.mouseInvertY',
  'crosshair.shape',
  'crosshair.size',
  'crosshair.color',
  'crosshair.opacity',
  'sound.motors',
  'sound.volume',
];
// the words of the setup wizard and of these settings, already translated by hand in the simulator: its main file and the files beside it
const words = {},
  texts = {},
  LOCALES = path.join(sim, 'packages/i18n/locales/fly'),
  KEEP = /^wizard\.(say|sub|hint|gauge|btn|axis|check|mode|howto|armSource|arm|result)\./;
const SAID = (k) =>
  k.startsWith('set.')
    ? TAKEN.some((id) => k === 'set.' + id || k.startsWith('set.' + id + '.'))
    : /^rates\./.test(k) ||
      /^switches\.(armHint|assigned|assignedMode|flip|flipping|functions|functionsHint|import|importHint|importApply|importDone|importDropped|importNone|importSkipped|intro|mode|modeNone|none|now|off|on|pos\..*|remove|reset|title|fn\..*|noChannel|importLinked|importNotOnRadio|full)$/.test(
        k,
      ) ||
      /^throttle\.(short|why)\./.test(k) ||
      /^bf\./.test(k);
for (const l of ['en', 'ru', 'es', 'pl']) {
  const o = (words[l] = {}),
    q = (texts[l] = {}),
    walk = (v, p) => {
      if (typeof v === 'string') {
        if (KEEP.test(p)) o[p.slice(7)] = v;
        else if (SAID(p)) q[p] = v;
      } else for (const k of Object.keys(v)) walk(v[k], p ? p + '.' + k : k);
    },
    read = (f) => walk(JSON.parse(readFileSync(f, 'utf8')), '');
  read(path.join(LOCALES, l + '.json'));
  for (const d of readdirSync(LOCALES, { withFileTypes: true }))
    if (d.isDirectory() && existsSync(path.join(LOCALES, d.name, l + '.json')))
      read(path.join(LOCALES, d.name, l + '.json'));
}

const alias = {
    '@gsfpv/sim-core': path.join(sim, 'packages/sim-core/src/index.ts'),
    '@gsfpv/input': path.join(sim, 'packages/input/src/index.ts'),
    '@gsfpv/presets': path.join(sim, 'packages/sim-core/presets'),
    '@gsfpv/defs': path.join(sim, 'packages/prefs/src/defs'),
    '@fly': path.join(sim, 'apps/fly/src'),
  };
const r = buildSync({
  entryPoints: [path.join(here, 'entry.ts')],
  bundle: true,
  write: false,
  minify: true,
  format: 'iife',
  target: 'es2020',
  charset: 'utf8',
  legalComments: 'none',
  alias,
  define: {
    GSFPV_COMMIT: JSON.stringify(commit.slice(0, 10)),
    GSFPV_WORDS: JSON.stringify(words),
    GSFPV_TEXTS: JSON.stringify(texts),
    GSFPV_TAKEN: JSON.stringify(TAKEN),
  },
});
const text =
  `// ShramkoGSFPV ${commit.slice(0, 10)}, (c) Andrii Shramko, MIT, https://github.com/AndriiShramko/ShramkoGSFPV . Made by living/tools/gsfpv/build.mjs, not by hand.\n` +
  r.outputFiles[0].text;
writeFileSync(path.join(here, '../../client/gsfpv.js'), text);
console.log('living/client/gsfpv.js', text.length, 'characters, simulator', commit.slice(0, 10));

// the flights of the simulator itself, out of its own source and not out of what the page gets
const plain = buildSync({
    stdin: {
      contents:
        "export { S, Sim, Runner, compileParams } from '@gsfpv/sim-core'; export { SimClock } from '@fly/simclock';",
      resolveDir: here,
    },
    bundle: true,
    write: false,
    format: 'cjs',
    target: 'es2022',
    alias,
  }).outputFiles[0].text,
  own = { exports: {} };
new Function('module', 'exports', plain)(own, own.exports);
const F = need('./flights.cjs'),
  flights = {};
for (const [, name, file] of readFileSync(path.join(here, 'entry.ts'), 'utf8').matchAll(
  /^import (\w+) from '@gsfpv\/presets\/(.+)\.json';/gm,
)) {
  const sheet = JSON.parse(readFileSync(path.join(sim, 'packages/sim-core/presets', file + '.json'), 'utf8'));
  for (const mode of F.MODES) flights[name + ' ' + mode] = F.fly(own.exports, sheet, mode, F.air);
}
writeFileSync(
  path.join(here, '../../server/test/flights.json'),
  JSON.stringify({ simulator: commit.slice(0, 10), flights }, null, 1) + '\n',
);
console.log('living/server/test/flights.json', Object.keys(flights).length, 'flights');
