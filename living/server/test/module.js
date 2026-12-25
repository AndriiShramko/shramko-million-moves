// A file of the page in a made-up browser. The files of living/client are modules of the browser; most checks simply require() them. A check that
// has to give one of them a clock, a server or a memory of its own, or needs it fresh, runs it here.
'use strict';
const fs = require('fs'),
  path = require('path'),
  vm = require('vm');
const CLIENT = path.join(__dirname, '..', '..', 'client');

// file: its name in living/client. box: what the made-up browser has. given: what its import lines bring, by the names they have in the file.
// Gives back what the file exports
function inside(file, box, given = {}) {
  const out = [],
    list = (s) =>
      s
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
    need = (name) => {
      if (!(name in given)) throw new Error(`${file} imports ${name}, and the check does not give it`);
      return '';
    };
  const text = fs
    .readFileSync(path.join(CLIENT, file), 'utf8')
    .replace(/^import \* as (\w+) from '[^']+';/gm, (_, name) => need(name))
    .replace(/^import \{([^}]*)\} from '[^']+';/gm, (_, names) => {
      for (const n of list(names)) need(n.split(' as ').pop());
      return '';
    })
    .replace(/^export (?=(?:const|let|function|async function|class) (\w+))/gm, (_, name) => {
      out.push(name);
      return '';
    })
    .replace(/^export \{([^}]*)\};/gm, (_, names) => {
      out.push(...list(names));
      return '';
    });
  const left = /^\s*(?:import|export)\b.*/m.exec(text);
  if (left) throw new Error(`${file}: this check can not read "${left[0].trim()}"`);
  const code = `(function (${Object.keys(given).join(', ')}) { 'use strict'; ${text}\nreturn { ${out.join(', ')} }; })`;
  return vm.runInContext(code, vm.isContext(box) ? box : vm.createContext(box), { filename: file })(
    ...Object.values(given),
  );
}
module.exports = { inside, CLIENT };
