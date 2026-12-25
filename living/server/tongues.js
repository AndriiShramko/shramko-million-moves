// The same card in other languages, for whoever has to say that it is good: they read every word that will stand on the page.
// words: { ru: { title, wrong, who, known, solved, steps: [{ what, out }] } } as problems.js keeps them
'use strict';
const PARTS = {
  title: 'Title',
  wrong: 'What is wrong',
  who: 'Who is helped',
  known: 'Known already',
  solved: 'Solved when',
};

// the lines for the part of the page that is data
function lines(words) {
  const out = [];
  for (const [code, t] of Object.entries(words || {})) {
    out.push(`THE SAME CARD IN ${code}`);
    for (const [k, name] of Object.entries(PARTS)) if (t[k]) out.push(`${code} ${name}: ${t[k]}`);
    (t.steps || []).forEach((e, i) => {
      if (e.what || e.out) out.push(`${code} step ${i + 1}: ${e.what || ''}${e.out ? ` (${e.out})` : ''}`);
    });
  }
  return out;
}
// what to do with them
function ask(words) {
  const codes = Object.keys(words || {});
  return codes.length
    ? ` It stands above in ${codes.join(', ')} too, and people read it there on the page: does each of them say the same as the English one?`
    : '';
}

module.exports = { lines, ask };
