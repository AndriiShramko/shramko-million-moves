// Makes living/client/gsfpv.js from the drone simulator ShramkoGSFPV:
//   git clone https://github.com/AndriiShramko/ShramkoGSFPV && npm install --no-save esbuild
//   node living/tools/gsfpv/build.mjs <the clone> [the folder with node_modules/esbuild]
// The page loads the result only when somebody flies. The commit of the simulator is written in the first line.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), sim = process.argv[2] && path.resolve(process.argv[2]), kit = path.resolve(process.argv[3] || '.');
if (!sim) { console.error('usage: node build.mjs <clone of ShramkoGSFPV> [folder with node_modules/esbuild]'); process.exit(2); }
const { buildSync } = createRequire(path.join(kit, 'x.js'))('esbuild'), commit = execFileSync('git', ['-C', sim, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();

// the words of the setup wizard, already translated by hand in the simulator
const words = {}, KEEP = /^wizard\.(say|sub|hint|gauge|btn|axis|check|mode|howto|armSource|arm|result)\./;
for (const l of ['en', 'ru', 'es', 'pl']) { const o = words[l] = {}, walk = (v, p) => { if (typeof v === 'string') { if (KEEP.test(p)) o[p.slice(7)] = v; } else for (const k of Object.keys(v)) walk(v[k], p ? p + '.' + k : k); }; walk(JSON.parse(readFileSync(path.join(sim, `packages/i18n/locales/fly/${l}.json`), 'utf8')), ''); }

const r = buildSync({
  entryPoints: [path.join(here, 'entry.ts')], bundle: true, write: false, minify: true, format: 'iife', target: 'es2020', charset: 'utf8', legalComments: 'none',
  alias: { '@gsfpv/sim-core': path.join(sim, 'packages/sim-core/src/index.ts'), '@gsfpv/input': path.join(sim, 'packages/input/src/index.ts'), '@gsfpv/presets': path.join(sim, 'packages/sim-core/presets'), '@fly': path.join(sim, 'apps/fly/src') },
  define: { GSFPV_COMMIT: JSON.stringify(commit.slice(0, 10)), GSFPV_WORDS: JSON.stringify(words) },
});
const text = `// ShramkoGSFPV ${commit.slice(0, 10)}, (c) Andrii Shramko, MIT, https://github.com/AndriiShramko/ShramkoGSFPV . Made by living/tools/gsfpv/build.mjs, not by hand.\n` + r.outputFiles[0].text;
writeFileSync(path.join(here, '../../client/gsfpv.js'), text); console.log('living/client/gsfpv.js', text.length, 'characters, simulator', commit.slice(0, 10));
