// Finds a name that nobody in its file knows. When a function moves to another file, a constant that it needs may stay behind. Node notices only when
// somebody comes to that line, so the tests are green and a player meets the error.
//   node living/tools/check-names.mjs [folder]             red when there is such a name; folder: another copy of the repository
//   node living/tools/check-names.mjs --unused [folder]    says too which names at the top of a file nobody uses (never red)
// What it can not see: a name that is known, but means something else since the function moved. Compare the names that were local there by hand.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';
import { files, HERE } from './format.mjs';

const words = (s) => s.trim().split(/\s+/);
// A name that is not here and that Node or the browser does know: add it to its list
export const LANGUAGE = words(`
  undefined NaN Infinity globalThis arguments Object Function Array String Number Boolean Symbol BigInt Math JSON Date RegExp Promise Proxy Reflect Intl
  Map Set WeakMap WeakSet WeakRef FinalizationRegistry Error TypeError RangeError SyntaxError ReferenceError AggregateError
  ArrayBuffer SharedArrayBuffer DataView Atomics Int8Array Uint8Array Uint8ClampedArray Int16Array Uint16Array Int32Array Uint32Array Float32Array
  Float64Array BigInt64Array BigUint64Array eval parseInt parseFloat isNaN isFinite encodeURIComponent decodeURIComponent encodeURI decodeURI WebAssembly
`);
// Node and the browser both have these. Not `crypto`: in Node that name without its `require` is another thing, with no createHash
export const BOTH = words(`
  console setTimeout clearTimeout setInterval clearInterval queueMicrotask structuredClone performance fetch Headers Request Response FormData Blob File
  URL URLSearchParams TextEncoder TextDecoder AbortController AbortSignal Event EventTarget CustomEvent MessageChannel MessagePort BroadcastChannel
  WebSocket atob btoa ReadableStream WritableStream TransformStream CompressionStream DecompressionStream navigator
`);
export const NODE = words(
  'require module exports __dirname __filename process Buffer global setImmediate clearImmediate',
);
export const BROWSER = words(`
  window self top parent document location history screen localStorage sessionStorage indexedDB caches isSecureContext visualViewport devicePixelRatio
  innerWidth innerHeight scrollTo scrollX scrollY open close print alert confirm prompt matchMedia getComputedStyle requestAnimationFrame
  cancelAnimationFrame requestIdleCallback addEventListener removeEventListener dispatchEvent createImageBitmap Image ImageData Audio AudioContext OfflineAudioContext
  Path2D OffscreenCanvas Element HTMLElement Node DOMParser XMLSerializer CSS EventSource FileReader Worker Notification ResizeObserver
  IntersectionObserver MutationObserver KeyboardEvent PointerEvent MouseEvent TouchEvent WheelEvent speechSynthesis SpeechSynthesisUtterance
  PublicKeyCredential crypto
`);

const isNode = (n) => n && typeof n === 'object' && typeof n.type === 'string';
const children = (n) =>
  Object.keys(n).flatMap((k) => (Array.isArray(n[k]) ? n[k].filter(isNode) : isNode(n[k]) ? [n[k]] : []));
const isFunction = (n) => /^(?:FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(n.type);

// { a, b: [c = 1], ...d } makes the names a, c and d
function made(pattern) {
  if (!pattern) return [];
  if (pattern.type === 'Identifier') return [pattern.name];
  if (pattern.type === 'ObjectPattern') return pattern.properties.flatMap((p) => made(p.argument || p.value));
  if (pattern.type === 'ArrayPattern') return pattern.elements.flatMap(made);
  if (pattern.type === 'AssignmentPattern') return made(pattern.left);
  return made(pattern.argument); // RestElement
}
// and what it reads while it makes them: the 1 above, or a key in square brackets
function read(pattern) {
  if (!pattern || pattern.type === 'Identifier') return [];
  if (pattern.type === 'ObjectPattern')
    return pattern.properties.flatMap((p) => [...(p.computed ? [p.key] : []), ...read(p.argument || p.value)]);
  if (pattern.type === 'ArrayPattern') return pattern.elements.flatMap(read);
  if (pattern.type === 'AssignmentPattern') return [...read(pattern.left), pattern.right];
  return read(pattern.argument);
}

// `var` belongs to the whole function, however deep it stands
const vars = (n) =>
  isFunction(n)
    ? []
    : [
        ...(n.type === 'VariableDeclaration' && n.kind === 'var' ? n.declarations.flatMap((d) => made(d.id)) : []),
        ...children(n).flatMap(vars),
      ];
// what a list of statements makes for all of them, also for those that stand before it
const block = (list) =>
  list.flatMap((s) => {
    const n = /^Export(?:Named|Default)Declaration$/.test(s.type) ? s.declaration : s;
    if (!n) return [];
    if (n.type === 'ImportDeclaration') return n.specifiers.map((x) => x.local.name);
    if (/^(?:Function|Class)Declaration$/.test(n.type)) return n.id ? [n.id.name] : [];
    return n.type === 'VariableDeclaration' ? n.declarations.flatMap((d) => made(d.id)) : [];
  });

// text: a file; known: the names from outside. Gives { strange: [{ name, line }], unused: [name] }
export function names(text, { module = false, known = [] } = {}) {
  const root = parse(text, {
    ecmaVersion: 'latest',
    sourceType: module ? 'module' : 'script',
    allowHashBang: true,
    allowReturnOutsideFunction: !module,
    locations: true,
  });
  const outside = new Set(known),
    strange = [];
  const scope = (up, list) => ({ up, names: new Map(list.map((x) => [x, 0])) });
  const use = (name, line, at) => {
    let s = at;
    while (s && !s.names.has(name)) s = s.up;
    if (s) s.names.set(name, s.names.get(name) + 1);
    else if (!outside.has(name)) strange.push({ name, line });
  };
  const all = (list, at) => list.forEach((n) => visit(n, at));
  function visitFunction(n, at) {
    const own = n.type === 'FunctionExpression' && n.id ? [n.id.name] : [],
      inside = scope(at, [...own, ...n.params.flatMap(made), ...vars(n.body)]);
    all(n.params.flatMap(read), inside);
    visit(n.body, inside);
  }
  function visit(n, at) {
    if (!n) return;
    if (isFunction(n)) return visitFunction(n, at);
    switch (n.type) {
      case 'Identifier':
        return use(n.name, n.loc.start.line, at);
      case 'UnaryExpression': // typeof window: asking whether there is one is allowed
        return n.operator === 'typeof' && n.argument.type === 'Identifier' ? undefined : visit(n.argument, at);
      case 'MemberExpression':
        visit(n.object, at);
        return n.computed ? visit(n.property, at) : undefined;
      case 'Property':
      case 'MethodDefinition':
      case 'PropertyDefinition':
        if (n.computed) visit(n.key, at);
        return visit(n.value, at);
      case 'VariableDeclarator':
        all(read(n.id), at);
        return visit(n.init, at);
      case 'BlockStatement':
      case 'StaticBlock':
        return all(n.body, scope(at, block(n.body)));
      case 'SwitchStatement': {
        visit(n.discriminant, at);
        const inside = scope(at, block(n.cases.flatMap((c) => c.consequent)));
        return all(n.cases, inside);
      }
      case 'ForStatement':
        return all(children(n), scope(at, n.init ? block([n.init]) : []));
      case 'ForInStatement':
      case 'ForOfStatement': {
        visit(n.right, at);
        const inside = scope(at, block([n.left]));
        visit(n.left, inside);
        return visit(n.body, inside);
      }
      case 'CatchClause': {
        const inside = scope(at, made(n.param));
        all(read(n.param), inside);
        return visit(n.body, inside);
      }
      case 'ClassExpression':
      case 'ClassDeclaration': {
        const inside = n.type === 'ClassExpression' && n.id ? scope(at, [n.id.name]) : at;
        visit(n.superClass, inside);
        return visit(n.body, inside);
      }
      case 'LabeledStatement':
        return visit(n.body, at);
      case 'BreakStatement':
      case 'ContinueStatement':
      case 'MetaProperty':
      case 'ImportDeclaration':
      case 'ExportAllDeclaration':
        return undefined;
      case 'ExportNamedDeclaration':
        if (n.source) return undefined;
        if (n.declaration) block([n]).forEach((name) => use(name, n.loc.start.line, at));
        else return n.specifiers.forEach((x) => visit(x.local, at));
        return visit(n.declaration, at);
      default:
        return all(children(n), at);
    }
  }
  const top = scope(null, [...block(root.body), ...vars(root)]);
  all(root.body, top);
  return { strange, unused: [...top.names].filter(([, n]) => !n).map(([name]) => name) };
}

// what a file is: its names from outside, and whether it can be judged alone
export function kind(file, text) {
  const module = /\.mjs$/.test(file) || /^(?:import|export)\b/m.test(text);
  // these run in Node and hand functions over to the page of a real browser
  if (/tools\/browser\//.test(file)) return { module, known: [...LANGUAGE, ...BOTH, ...NODE, ...BROWSER], alone: true };
  if (!/(?:^|\/)client\//.test(file)) return { module, known: [...LANGUAGE, ...BOTH, ...NODE], alone: true };
  // a file of the page that is no module gives its names to all others through the window, so nobody can say from it alone which are missing
  return { module, known: [...LANGUAGE, ...BOTH, ...BROWSER], alone: module };
}

export function check(root = HERE) {
  const found = { strange: [], unused: [], looked: 0, left: 0 };
  for (const file of files(root)) {
    const text = fs.readFileSync(path.join(root, file), 'utf8'),
      k = kind(file, text);
    if (!k.alone) {
      found.left++;
      continue;
    }
    found.looked++;
    const { strange, unused } = names(text, k);
    found.strange.push(...strange.map((x) => `${file}:${x.line} nobody knows ${x.name}`));
    found.unused.push(...unused.map((x) => `${file}: ${x} is not used`));
  }
  return found;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2),
    folder = args.find((a) => !a.startsWith('--')),
    { strange, unused, looked, left } = check(folder ? path.resolve(folder) : HERE);
  for (const x of strange) console.log('not right:', x);
  if (args.includes('--unused')) for (const x of unused) console.log(x);
  if (left)
    console.log(
      `${left} files of the page are no modules: they share their names through the window and were not looked at`,
    );
  console.log(
    strange.length
      ? `${strange.length} unknown names in ${looked} files`
      : `${looked} files, every name in them is known`,
  );
  process.exitCode = strange.length || !looked ? 1 : 0;
}
