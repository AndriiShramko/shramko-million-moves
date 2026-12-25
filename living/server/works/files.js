// Which files of the game a player may change without GitHub. The same rule when a change comes in (hand.js) and when a keeper takes it (../take.js).
'use strict';
// where a player may change something this way. What steers the machines of the keepers, what the server is started with and the lists themselves are not among it
const PLACE =
    /^(?:living\/(?:client|seed|server)|site\/(?:content|public|templates)|docs)(?:\/[A-Za-z0-9_][\w.-]{0,60}){1,4}$/,
  END = /\.(?:js|mjs|css|html|json|md|svg|txt)$/,
  SHUT =
    /(?:^|\/)(?:package(?:-lock)?|known|jobs|problems)\.json$|^living\/server\/(?:data|node_modules)\/|(?:^|\/)(?:agents|claude|llms)[^/]*$/i;
// names that Windows reads as another one: a point at the end of a folder falls off, nul.js is no file
const ODDLY = /\.(?:\/|$)|(?:^|\/)(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|\/|$)/i;
// what a player may change without GitHub: the same rule when it comes in and when a keeper takes it (take.js). OPEN: the folder for answers, where the game names the files itself
const inGame = (name) =>
    PLACE.test(name) && END.test(name) && !SHUT.test(name) && !ODDLY.test(name) && !name.includes('..'),
  OPEN = /^answers\/[a-z0-9][a-z0-9-]{1,39}\/c\d{1,9}-[a-z0-9][a-z0-9-]{0,50}\.(?:md|txt|csv|js|py)$/,
  gate = (name) => inGame(name) || OPEN.test(name);
// is there a file or a folder that differs from this name only by capital letters? Then its real name, else ''. list(folder) says what lies in it
function twin(name, list) {
  const l = name.split('/');
  for (let i = 1; i < l.length; i++) {
    const have = list(l.slice(0, i).join('/')) || [];
    if (have.includes(l[i])) continue;
    const t = have.find((x) => x.toLowerCase() === l[i].toLowerCase());
    if (t) return [...l.slice(0, i), t].join('/');
  }
  return '';
}

module.exports = { inGame, gate, twin };
