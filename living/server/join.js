// One class out of several files: each file gives some methods, and inside them `this` is the same. Two files with one name would be one method
// that silently does the work of the other: that stops the server at its start.
'use strict';
function join(Class, ...files) {
  for (const file of files)
    for (const name of Object.getOwnPropertyNames(file)) {
      if (name in Class.prototype)
        throw new Error(`two files give ${Class.name} the name "${name}": one of them needs another one`);
      Class.prototype[name] = file[name];
    }
}
module.exports = { join };
