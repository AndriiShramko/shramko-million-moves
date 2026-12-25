// The talk with the server: its clock, what was pressed, and what it answers.
import { judged, mend } from './race-drive.js';
import { big, counts } from './race-hud.js';
import { as } from './race-guest.js';
import { crowd } from './race-others.js';
import { best, enter, pl, spotOf } from './race-places.js';
import { fresh, land, told } from './race-seat.js';
import { app, post, race, toast } from './race-state.js';
import { end, panel, table } from './race-windows.js';
import * as stage from './stage.js';
import { WORDS as S } from './words.js';

const sync = (t, sent, got) => {
    const rtt = got - sent;
    if (race.off !== null && rtt > race.quick + 4 && got - race.offAt < 30000) return;
    race.quick = rtt;
    race.offAt = got;
    race.off = t + rtt / 2 - got;
  },
  clock = () => performance.now() + (race.off || 0);
let sending = false;
let sentAt = 0;
let fails = 0;

async function send(now, next) {
  sending = true;
  sentAt = now;
  const mine0 = race.me,
    b = { k: race.me.k };
  if (next) b.next = 1;
  else if (race.log.length) {
    let n = 0,
      i = 0;
    while (i < race.log.length && i < 380 && n + race.log[i].u[0] <= 1200) n += race.log[i++].u[0];
    const e = race.log[i - 1];
    e.shut = true;
    Object.assign(b, {
      h: race.heat.id,
      i: race.base,
      u: race.log.slice(0, i).map((q) => q.u),
      t: +e.t.toFixed(1),
      e: e.at.map((v) => +v.toFixed(3)),
    });
  }
  const t0 = performance.now();
  try {
    const r = await post('race', b);
    fails = 0;
    if (race.me !== mine0 || !race.on) return;
    if (r.error === 'gone' && !next && (race.paused || race.st === 'end')) {
      race.away = true;
      return;
    }
    if (r.error === 'gone') {
      const t1 = performance.now(),
        n = await post('race', { go: 1, c: pl.id, r: pl.d.ride, b: best.ms || undefined });
      if (race.on && !n.k && n.error !== 'full') {
        land();
        toast(S.raGone, 5000);
        return;
      }
      if (race.on && n.k) {
        race.me = n;
        sync(n.t, t1, performance.now());
        fresh(n.heat, n.slot);
        toast(S.raAnew, 2600);
      }
    } else hear(r, t0, next);
  } catch (e) {
    if (++fails === 12) toast(S.lost, 3000);
  } finally {
    sending = false;
  }
}

function hear(r, t0, next) {
  const now = performance.now();
  sync(r.t, t0, now);
  {
    const h = told(r.heat);
    if (h.ver !== pl.ver) {
      /* the maker has just changed the course: as soon as the page has the new one, a new start on it */ const z =
        spotOf(h);
      if (race.st !== 'wait') {
        race.st = 'wait';
        race.log = [];
        big(S.raNew);
      }
      if (!z) return;
      if (!z.K) stage.draw(z);
      big('');
      enter(as(z, h.ride));
      fresh(r.heat, r.slot);
      counts();
      return;
    }
  }
  if (!race.heat || r.heat[0] !== race.heat.id) {
    if (!next && race.st !== 'end' && race.st !== 'grid') return;
    fresh(r.heat, r.slot);
  } else {
    race.heat = told(r.heat);
    if (race.st === 'grid' && r.slot !== race.slot) fresh(r.heat, r.slot);
    if (r.ack > race.base) {
      race.log.splice(0, r.ack - race.base);
      race.base = r.ack;
      race.ackAt = now;
    } else if (!race.log.length) race.ackAt = now;
    if (r.fix) mend(r.fix, now);
    if (r.early && race.acc > -0.05) race.acc -= r.early / 1000;
    if (now - race.ackAt > 9000) {
      race.ackAt = now;
      setTimeout(() => {
        if (race.on && race.me) {
          race.st = 'wait';
          send(performance.now(), true);
          toast(S.raAnew, 2600);
        }
      }, 60);
    }
  }
  race.heats = (r.h || []).map(told);
  crowd(r.o, now, 0);
  app.fly.live(r.fly);
  for (const [i, k] of r.got) {
    if ((pl.gone.get(i) || 0) < now) pl.gone.set(i, now + 40000);
    if (k < 0 && !race.full) {
      race.full = true;
      toast(S.raDay, 4200);
    }
  }
  if (r.full && !race.full) {
    race.full = true;
    toast(S.raDay, 4200);
  }
  race.sum = r.sum.slice();
  counts();
  if (r.res) {
    race.res = r.res;
    if (race.st === 'end') table();
  }
  if (r.done) judged(r.done);
}

function again() {
  if (!race.on || race.st !== 'end') return;
  panel(null);
  race.st = 'wait';
  race.away = false;
  big(S.flWait);
  const go = () => {
    if (race.on && race.st === 'wait') {
      if (sending) setTimeout(go, 60);
      else
        send(performance.now(), true).then(() => {
          if (race.on && race.st === 'wait') {
            race.st = 'end';
            big('');
            end();
          }
        });
    }
  };
  go();
}

export { again, clock, send, sending, sentAt, sync };
