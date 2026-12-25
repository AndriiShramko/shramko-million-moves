// A piece of code as it is quoted in a text (docs/mechanics.md, site/content/facts.json) against the code itself: how the lines are broken
// and whether somebody wrote .3 or 0.3 makes no difference.
'use strict';
const plain = (s) =>
  String(s)
    .replace(/(?<![\w.)\]])\.(?=\d)/g, '0.')
    .replace(/\s+/g, '');
// how often the words stand in the text of a file; only code is read this way, a text for people is taken as it is
const times = (file, text, words) =>
  (/\.[cm]?js$/.test(file) ? plain(text).split(plain(words)) : text.split(words)).length - 1;
module.exports = { plain, times };
