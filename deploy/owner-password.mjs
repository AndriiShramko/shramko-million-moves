// Sets the password of https://moves.flyreelstudio.eu/admin/ . The owner runs it himself, in PowerShell on Windows:
//   1. copy the password   2. node C:\dev\shramko-million-moves\deploy\owner-password.mjs
// It reads the clipboard, works out the hash here and sends only the hash to the server. The password goes nowhere: not to the server, not to a file, not
// to the screen. All browsers that were in are out afterwards.
//   node deploy/owner-password.mjs --test "made up words" --data <folder>    for the tests: another password, into a folder of this computer. Never live
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)),
  OWNER = path.join(HERE, '..', 'living', 'server', 'owner.js'),
  { lock, wrong } = createRequire(import.meta.url)('../living/server/owner/password.js');
const stop = (text) => {
  console.error(text);
  process.exit(1);
};

const [, , ...args] = process.argv,
  option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined),
  test = option('--test'),
  data = option('--data');
if (args.length && (test === undefined || !data || args.length !== 4))
  stop('Запусти без слов после имени файла: пароль берётся из буфера обмена.');

function clipboard() {
  const say = '[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); [Console]::Out.Write((Get-Clipboard -Raw))',
    r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', say], { encoding: 'utf8' });
  if (r.error || r.status) stop('Не получилось прочитать буфер обмена. Эта команда работает только в Windows.');
  return r.stdout.replace(/^\uFEFF/, '');
}
// the bash of Git: the one that Windows itself calls bash is another computer (WSL) without our settings
function bash() {
  if (process.platform !== 'win32') return 'bash';
  const git = spawnSync('where.exe', ['git'], { encoding: 'utf8' }).stdout || '',
    near = git.split(/\r?\n/).filter(Boolean).flatMap((g) => ['..', '../..'].map((up) => path.join(path.dirname(g), up, 'bin', 'bash.exe')));
  return [...near, 'C:/Program Files/Git/bin/bash.exe'].find((f) => existsSync(f)) || stop('Не нашёл Git для Windows. Он нужен для связи с сервером.');
}

const word = data ? test : clipboard(),
  no = wrong(word);
if (no) stop(no);
const hash = await lock(word);
// over standard input: what stands in a command can be seen by every program of the computer
const r = data
  ? spawnSync(process.execPath, [OWNER, 'password'], { input: hash, encoding: 'utf8', env: { ...process.env, DATA_DIR: data } })
  : spawnSync(bash(), [path.join(HERE, 'owner.sh').replace(/\\/g, '/'), 'password'], { input: hash, encoding: 'utf8' });
if (r.error || r.status || !/^the password is set/m.test(r.stdout))
  stop(`Не получилось, пароль не изменился. Сервер ответил: ${String(r.stderr || r.stdout || (r.error && r.error.code) || 'ничего').trim().slice(0, 300)}`);
console.log('Пароль установлен. Открой https://moves.flyreelstudio.eu/admin/ и войди. Все браузеры, где страница была открыта раньше, просят его заново.');
