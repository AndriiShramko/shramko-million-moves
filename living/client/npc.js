// What the characters of the game say, in the language of the page: the server knows only the English sentence, the words of the page (S.npc,
// lang/<code>.json) know the others. Without a file of its own no test could read it.
(function (root) {
  'use strict';
  const make = (S) => {
    const begins = Object.keys(S.npc || {}).filter((k) => k.endsWith(' ')); // a word with a space at its end is the beginning of a sentence: a name or a number follows
    const forms = Object.keys(S.npc || {})
      .filter((k) => k.includes('{who}'))
      .map((k) => [
        new RegExp(
          '^' +
            k
              .split('{who}')
              .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
              .join('(.{1,40})') +
            '$',
        ),
        S.npc[k],
      ]); // a sentence with the name of a player in it
    const own = (o) => {
      if (!S.npc) return o;
      const has = (k) => Object.prototype.hasOwnProperty.call(S.npc, k);
      if (typeof o === 'string') {
        if (has(o)) return S.npc[o];
        const k = begins.find((b) => o.startsWith(b)),
          f = !k && forms.find((e) => e[0].test(o));
        return k ? S.npc[k] + own(o.slice(k.length)) : f ? f[1].replace('{who}', () => f[0].exec(o)[1]) : o;
      }
      for (const k of ['name', 'who', 'what', 'text', 'owner', 'by', 'to', 'say', 'about'])
        if (typeof o[k] === 'string') o[k] = own(o[k]);
      return o;
    };
    return own;
  };
  if (typeof module === 'object' && module.exports) module.exports = make;
  else root.MMNpc = make;
})(typeof self === 'undefined' ? this : self);
