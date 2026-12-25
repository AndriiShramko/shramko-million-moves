// The lines of this code are long. A remark that begins with // in the middle of such a line switches off everything behind it, and nothing
// says so: the page still loads. On 24.12.2026 the ground of the live world vanished that way. This check reads every remark that stands
// behind code on the same line, and is red when the remark holds code itself. A remark in the middle of a line is written /* so */.
'use strict';
const fs = require('fs'),
  path = require('path');
const CODE =
  /\bfor\s*\((const|let)\b|\b(const|let)\s+[\w${[][^=;]*=|(^|[;{}]\s*)(if|for|while|const|let|return|else)\b\s*[({\w[]|[;{}]\s*[\w$.[\]]+\s*(=[^=]|\(|\+\+|--)|(^|\s)[\w$]+(\.[\w$]+)+\s*(\([^)]*\)|=[^=][^;]*);/;

// the remarks of a text that begin with // and have code before them on their line: [line, remark]
function remarks(text) {
  const found = [];
  let line = 1,
    before = '',
    i = 0,
    last = '';
  const word = () => /(^|[^\w$.])(return|typeof|case|in|of|do|else)\s*$/.test(before);
  while (i < text.length) {
    const c = text[i],
      d = text[i + 1];
    if (c === '\n') {
      line++;
      before = '';
      i++;
      continue;
    }
    if (c === '/' && d === '/') {
      let e = text.indexOf('\n', i);
      if (e < 0) e = text.length;
      if (before.trim()) found.push([line, text.slice(i + 2, e).trim()]);
      i = e;
      continue;
    }
    if (c === '/' && d === '*') {
      const e = text.indexOf('*/', i + 2) + 2;
      line += text.slice(i, e).split('\n').length - 1;
      i = e;
      continue;
    }
    if (c === '"' || c === "'") {
      let e = i + 1;
      while (text[e] !== c && text[e] !== '\n') e += text[e] === '\\' ? 2 : 1;
      before += '""';
      last = '"';
      i = e + 1;
      continue;
    }
    if (c === '`') {
      let e = i + 1,
        deep = 0;
      while (e < text.length && (text[e] !== '`' || deep)) {
        if (text[e] === '\\') e++;
        else if (text[e] === '$' && text[e + 1] === '{') {
          deep++;
          e++;
        } else if (deep && text[e] === '{') deep++;
        else if (deep && text[e] === '}') deep--;
        e++;
      }
      line += text.slice(i, e).split('\n').length - 1;
      before += '""';
      last = '"';
      i = e + 1;
      continue;
    }
    if (c === '/' && (!last || /[(,=:[!&|?{};+\-*%~^<>]/.test(last) || word())) {
      let e = i + 1,
        set = false;
      while (text[e] !== '\n' && (text[e] !== '/' || set)) {
        if (text[e] === '\\') e++;
        else if (text[e] === '[') set = true;
        else if (text[e] === ']') set = false;
        e++;
      }
      before += '""';
      last = '"';
      i = e + 1;
      continue;
    }
    before += c;
    if (!/\s/.test(c)) last = c;
    i++;
  }
  return found;
}
const swallowed = (text) => remarks(text).filter(([, r]) => CODE.test(r));
function files(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!/^(node_modules|data|dist|\.git)$/.test(e.name)) files(f, out);
    } else if (/\.(js|mjs|cjs)$/.test(e.name) && !/\.min\.js$/.test(e.name)) out.push(f);
  }
  return out;
}

if (require.main === module) {
  const root = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', '..')),
    bad = [],
    all = ['living', 'site/src', 'site/tools', 'life', 'problems']
      .map((d) => path.join(root, d))
      .filter(fs.existsSync)
      .flatMap((d) => files(d));
  for (const f of all)
    for (const [n, r] of swallowed(fs.readFileSync(f, 'utf8')))
      bad.push(path.relative(root, f) + ':' + n + '  // ' + r.slice(0, 160));
  for (const b of bad) console.log('RED ' + b);
  console.log(all.length + ' files read, ' + bad.length + ' remarks that switch code off');
  process.exitCode = bad.length ? 1 : 0;
}
module.exports = { remarks, swallowed, files };
