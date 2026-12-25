// What stands on the picture: place, time, lap, speed, coins, the big word in the middle, the map, the buttons, the lamp of the own AI.
import { reset } from './race-drive.js';
import { pedal, wheel } from './race-hands.js';
import { clock } from './race-net.js';
import { cars } from './race-others.js';
import { best, crater, K, L, pl, R } from './race-places.js';
import { land, pause, take, toDrone } from './race-seat.js';
import { $, app, btn, clamp, el, kept, race, TAU, time, txt, ui } from './race-state.js';
import * as W from './ribbon.js';
import { WORDS as S } from './words.js';

// the three buttons at the top
let tools;
const tool = (t, title, f) => {
  const b = btn(t, f);
  b.title = title;
  b.setAttribute('aria-label', title);
  tools.append(b);
  return b;
};
let lamp;
let bigT = 0,
  tipT = 0;

function big(t, ms) {
  txt($('rc-big'), t || '');
  clearTimeout(bigT);
  if (t && ms) bigT = setTimeout(() => txt($('rc-big'), ''), ms);
}

function tip(t, ms) {
  txt($('rc-tip'), t || '');
  clearTimeout(tipT);
  if (t && ms) tipT = setTimeout(() => txt($('rc-tip'), ''), ms);
}
const worth = () => race.sum[0] + race.sum[1] * 3; // a bronze coin is one point, a silver one three

function counts() {
  txt(ui.querySelector('#rc-coins .k0'), String(race.sum[0]));
  txt(ui.querySelector('#rc-coins .k1'), String(race.sum[1]));
}
let hudAt = 0,
  count3 = 9;
const placeNow = () => {
  let n = 1,
    all = 1;
  for (const e of cars.values())
    if (e.mate) {
      all++;
      if (e.far > race.g.far) n++;
    }
  return [n, all];
};

function hud(now) {
  if (race.st === 'grid') {
    const left = Math.ceil((race.heat.start - clock()) / 1000),
      n = Math.max(0, left);
    if (n !== count3) {
      count3 = n;
      if (n > 0 && n <= 3) {
        big(String(n), 950);
        app.tune('c5:2', 300, 'square', 0.06);
      } else if (n > 10)
        big(
          S.say('raIn', { time: Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0') }).replace(/^./, (a) =>
            a.toUpperCase(),
          ),
        );
      else if (n > 3) big(S.raReady);
    }
    if (race.tips < 1) {
      race.tips = 1;
      tip(how(), 9000);
    }
  } else count3 = 9;
  if (now - hudAt < 60) return;
  hudAt = now;
  const b = $('rc-lap');
  if (pl.limit) {
    txt(b.firstChild, time(clamp(race.heat.start + pl.limit - clock(), 0, pl.limit)));
    txt(
      b.lastChild,
      pl.win === 'coins'
        ? S.say('raGrab', { n: race.grabbed })
        : S.say('flM', { n: Math.max(0, Math.round(race.g.top)) }),
    );
  } else {
    txt(
      b.firstChild,
      race.st === 'race' && race.lapAt
        ? time(now - race.lapAt)
        : race.st === 'end' && race.times.length
          ? time(race.times[race.times.length - 1])
          : '0:00.00',
    );
    txt(
      b.lastChild,
      (K.line
        ? S.say('raToGo', { n: Math.max(0, Math.round(L - race.g.top)) })
        : S.say('raLap', { n: Math.min(race.laps, race.lapNo + 1), of: race.laps })) +
        (best.ms ? ' · ' + S.say('raBestIs', { time: time(best.ms) }) : ''),
    );
  }
  if (race.st === 'race' || race.st === 'grid') {
    const [n, all] = placeNow();
    txt($('rc-place').firstChild, String(n));
    txt($('rc-place').lastChild, '/' + all);
  }
  txt($('rc-speed').firstChild, String(Math.round(W.speed(race.c) * 5)));
  txt($('rc-speed').lastChild, S.raKmh);
  ui.classList.toggle('boost', race.c.boost > 0);
  ui.classList.toggle('dark', !!(race.c.fl & W.TUNNEL));
  map();
  ai(now);
}
const hows = () =>
    pl.V.rise
      ? { touch: S.raUpT, pad: S.raUpP, radio: S.raUpR, keys: S.raUp }
      : { touch: S.raHowT, pad: S.raHowP, radio: S.raHowR, keys: S.raHow },
  how = () => hows()[race.by] + (pl.win === 'coins' ? ' ' + S.raWinC : '');

function map() {
  const cv = $('rc-map'),
    x = cv.getContext('2d'),
    N = 264,
    [bx, bz, bs] = pl.box,
    sc = (N - 40) / bs,
    X = (v) => (v - bx) * sc + 20,
    Z = (v) => (v - bz) * sc + 20;
  if (!race.plan) {
    race.plan = document.createElement('canvas');
    race.plan.width = race.plan.height = N;
    const p = race.plan.getContext('2d');
    p.lineCap = 'round';
    const low = pl === crater ? 0 : (pl.level * 12) / pl.frame.s,
      step = clamp(Math.round(R.n / 260), 1, 6),
      l = [...Array(Math.floor(R.n / step)).keys()].map((i) => i * step).sort((a, b) => R.y[a] - R.y[b]);
    for (const w of [9, 5])
      for (const i of l) {
        if (K.line && i + step >= R.n) continue;
        const j = (i + step) % R.n,
          y = R.y[i] - low;
        p.lineWidth = w;
        p.strokeStyle =
          w === 9
            ? '#14171dcc'
            : y < -14
              ? '#7a5cc9'
              : y < -0.5
                ? '#c07be0'
                : y < 1
                  ? '#ffffff'
                  : y < 13
                    ? '#8fd0ff'
                    : '#ffe14d';
        p.beginPath();
        p.moveTo(X(R.x[i]), Z(R.z[i]));
        p.lineTo(X(R.x[j]), Z(R.z[j]));
        p.stroke();
      }
  }
  x.clearRect(0, 0, N, N);
  x.drawImage(race.plan, 0, 0);
  const dot = (a, b, r, f) => {
    x.beginPath();
    x.arc(X(a), Z(b), r, 0, TAU);
    x.fillStyle = f;
    x.fill();
    x.lineWidth = 2;
    x.strokeStyle = '#14171d';
    x.stroke();
  };
  for (const e of cars.values()) if (e.at) dot(e.at[0], e.at[2], 6, e.id[0] === 'r' ? '#b8c2cf' : '#ffd23f');
  x.save();
  x.translate(X(race.c.x), Z(race.c.z));
  x.rotate(race.c.yaw);
  x.beginPath();
  x.moveTo(0, -15);
  x.lineTo(11, 12);
  x.lineTo(0, 6);
  x.lineTo(-11, 12);
  x.closePath();
  x.fillStyle = '#e4572e';
  x.fill();
  x.lineWidth = 3;
  x.strokeStyle = '#fffdf7';
  x.stroke();
  x.restore();
}
// ---------- the AI of the player works meanwhile: a small lamp, and one line when it is ready ----------
let news = null,
  wasBusy = false;
const busy = () => {
  const m = app.me;
  if (!m || m.guest || !m.busy) return false;
  if (!m.busyTill) m.busyTill = performance.now() + m.busy;
  return m.busyTill > performance.now();
};

function ai() {
  const b = busy();
  if (b) wasBusy = true;
  else if (wasBusy && !news) {
    wasBusy = false;
  }
  lamp.hidden = !b && !news;
  lamp.classList.toggle('done', !!news);
  if (!lamp.hidden) txt(lamp, news ? (news.what ? S.say('raAiWhat', { what: news.what }) : S.raAiDone) : S.raAiOn);
}

// something the AI has built stands in the world. While somebody drives it waits here; true: it was kept
function ready(e) {
  if (!race.on) return false;
  news = e;
  wasBusy = false;
  app.tune('e5 g5 b5', 500, 'triangle', 0.06);
  return true;
}

function see() {
  const e = news;
  news = null;
  land();
  app.show(e);
}
let rideN = 0,
  rideAt = 0;
let ride;

function readyHud() {
  ui.insertAdjacentHTML(
    'afterbegin',
    '<div id="rc-coins"><b class="k1">0</b><b class="k0">0</b></div><div id="rc-lap"><b></b><span></span></div><div id="rc-place"><b></b><span></span></div><div id="rc-big" role="status"></div><p id="rc-tip" role="status"></p><div id="rc-speed"><b></b><span></span></div><canvas id="rc-map" width="264" height="264" aria-hidden="true"></canvas><section id="rc-panel" hidden></section>',
  );
  ui.append(wheel.b, pedal('rc-brake', 'brake', S.raBrake), pedal('rc-slide', 'slide', S.raDrift));
  tools = el('div');
  tools.id = 'rc-tools';
  tool('II', S.raMenu, () => (race.st === 'end' ? land() : pause()));
  tool('↺', S.raReset, () => reset());
  tool('✈', S.raToDrone, () => toDrone());
  lamp = btn('', () => {
    if (news) see();
  });
  lamp.id = 'rc-ai';
  lamp.hidden = true;
  ui.append(tools, lamp);
  ride = $('ride');
  ride.textContent = S.raRide;
  ride.onclick = () => take();
  setInterval(() => {
    const b = !race.on && !app.fly.on && busy();
    if (!b) {
      rideAt = 0;
      ride.hidden = true;
      return;
    }
    if (!rideAt) {
      rideAt = performance.now();
      const day = new Date().toDateString(),
        o = (kept('mmRide') || '').split('|');
      rideN = o[0] === day ? Number(o[1]) || 0 : 0;
      if (rideN < 4) kept('mmRide', day + '|' + (rideN + 1));
    }
    ride.hidden = rideN >= 4 || performance.now() - rideAt < 5000;
  }, 1000);
}

export { big, counts, how, hows, hud, ready, readyHud, tip, worth };
