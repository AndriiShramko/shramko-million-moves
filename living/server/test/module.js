// A file of the page in a made-up browser. The files of living/client are modules of the browser; most checks simply require() them. A check that
// has to give one of them a clock, a server or a memory of its own, or needs it fresh, runs it here.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path'),
  vm = require('vm');
const M = require('../../client/solid.js'),
  { MMPilot } = require('../../client/pilot.js');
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

// the simulator as the page loads it
const simulator = () => {
  const w = { console, performance, navigator: {} };
  w.window = w.self = w.globalThis = w;
  vm.createContext(w);
  vm.runInContext(fs.readFileSync(path.join(CLIENT, 'gsfpv.js'), 'utf8'), w);
  return w.GSFPV;
};
// the settings of one pilot over the simulator, as the page has them
const pilotOf = (G, set = {}) => {
  Object.assign(set, Object.assign({ drone: 'five', speed: 'normal', mode: 'angle', sticks: 2 }, set));
  return MMPilot({ G, S: { fkSpace: 'Space' }, set, keep() {} });
};
// a drone in the air over flat ground, steered with the keys: how high it gets, whether it holds the height
const hover = (G, p, name, far = 0.6) => {
  const sp = new M.Space();
  sp.put(
    'a',
    M.plot(0, 0, { cells: [], floor: [], still: [] }, () => null, []),
  );
  const sim = new G.Sim(p, sp),
    g = new G.GameAssist({ speed: 'normal' }),
    arm = new G.AutoArm(),
    gr = new G.GroundCache(),
    ch = new Float32Array(8);
  sim.respawn(16, 0.5, 16, 0, { soc: 1, platform: false });
  g.reset();
  let t = 0,
    was = false;
  const run = (sec, lift) => {
    for (let i = 0; i < sec * 60; i++) {
      t += 1000 / 60;
      if (lift > 0) arm.request();
      const a = arm.step({ simArmed: sim.armed, crashed: sim.crashed, paused: false, now: t }),
        on = !a.holdLow && !sim.crashed;
      if (on && !was) g.liftoff(1);
      was = on;
      const o = g.update(
        { forward: 0, strafe: 0, turn: 0, lift },
        { p, s: sim.s, groundM: gr.ask(t, () => G.groundClearance(sp, sim.s, p)) },
        1 / 60,
        on,
      );
      ch.set([o.roll, o.pitch, (on ? o.throttle : 0) * 2 - 1, o.yaw, a.arm, 1]);
      sim.setChannels(ch);
      for (let k = 0; k < 16; k++) sim.step();
      sim.events.length = 0;
    }
  };
  run(2, 1);
  const up = sim.s[1];
  assert(up > 1.5, name + ' does not take off: ' + up);
  run(1, 0);
  const y = sim.s[1];
  run(1.5, 0);
  assert(!sim.crashed && Math.abs(sim.s[1] - y) < far, name + ' does not hover: ' + y + ' ' + sim.s[1]);
  return sim;
};

module.exports = { inside, CLIENT, simulator, pilotOf, hover };
