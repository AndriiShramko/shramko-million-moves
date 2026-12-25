// Does a car or an animal go through something in a running world? node living/tools/roads.mjs [address]
// It reads what every page reads (map, defs, life), changes nothing and needs no key. Exit code 1 if somebody goes through something.
import { createRequire } from 'node:module';
const { watch } = createRequire(import.meta.url)('../server/test/streets.js'),
  r = await watch((process.argv[2] || 'https://moves.flyreelstudio.eu').replace(/\/$/, ''));
for (const s of r.hits) console.log(s);
console.log(`${r.n.plots} plots, ${r.n.cars} cars, ${r.n.animals} animals: ${r.hits.length} go through something`);
process.exitCode = r.hits.length || !r.n.cars ? 1 : 0;
