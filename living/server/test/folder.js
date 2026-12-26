// Throwaway repositories of the checks. Windows may hold a folder for a while after its last program is gone (whatever reads new files: a virus scanner, a
// search index), and that says nothing about the game: away() then puts it aside and the end of the run tries again. A program of ours that still
// lives in it does say something: away() asks the one that git can leave behind, sweep() asks for all whose command names the folder.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn, spawnSync } = require('child_process');
const held = new Set(),
  gone = (dir, more) => {
    try {
      fs.rmSync(dir, { recursive: true, force: true, ...more });
      return true;
    } catch (e) {
      if (!/^(EBUSY|EPERM|ENOTEMPTY|EACCES)$/.test(e.code)) throw e;
      return false;
    }
  };

function away(dir) {
  const git = fs.existsSync(path.join(dir, '.git')),
    watched = git && spawnSync('git', ['-C', dir, 'fsmonitor--daemon', 'status'], { stdio: 'ignore' }).status === 0;
  if (watched) spawnSync('git', ['-C', dir, 'fsmonitor--daemon', 'stop'], { stdio: 'ignore' });
  if (!gone(dir, { maxRetries: 3, retryDelay: 100 })) held.add(dir);
  if (watched) throw new Error('git has left a program behind that watches ' + dir);
}

// the commands of programs that still name one of these folders
function programs(dirs) {
  const words = dirs.map((d) => path.basename(d)),
    r =
      process.platform === 'win32'
        ? spawnSync(
            'powershell',
            ['-NoProfile', '-Command', 'Get-CimInstance Win32_Process | ForEach-Object { $_.CommandLine }'],
            { encoding: 'utf8', maxBuffer: 1 << 26 },
          )
        : spawnSync('ps', ['-eo', 'args'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error('nobody could say which programs run: ' + (r.stderr || r.error));
  return r.stdout.split('\n').filter((l) => words.some((w) => l.includes(w)));
}

// at the end of a run: the folders that are still held, and the programs that are to blame for it
function sweep() {
  const left = [...held].filter((d) => !gone(d, { maxRetries: 5, retryDelay: 200 }));
  held.clear();
  return { left, programs: left.length ? programs(left) : [] };
}

async function pure(test) {
  await test('folder: one that Windows still holds turns no check red, a program that is left in it does', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-held-')),
      it = spawn(process.execPath, ['-e', 'console.log(1);setInterval(()=>{},1e3)', dir], { cwd: dir });
    try {
      await new Promise((ok) => it.stdout.once('data', ok));
      assert.equal(programs([dir]).length, 1, 'the program is not seen');
      away(dir); // on Windows the folder of a running program can not go; elsewhere it can
    } finally {
      const end = new Promise((ok) => it.once('exit', ok));
      it.kill();
      await end;
    }
    assert.deepEqual(programs([dir]), []);
    assert(gone(dir, { maxRetries: 10, retryDelay: 200 }) || held.has(dir));
  });
}
module.exports = { away, sweep, pure };
