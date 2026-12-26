// The window before a flight, which is the pause of a flight too: drone, hands, power, tracks, who is in the air, the link for a friend, and
// the way to all settings.
import { panel as bring } from './bring.js';
import { back, land, on, pause, paused, renew, restart, resume, st, take } from './cockpit.js';
import { G, P, R, keep, kept, load } from './engine.js';
import { api } from './fly.js';
import * as Garage from './garage.js';
import { MMGoggles } from './goggles.js';
import { big, cfg, drive } from './instruments.js';
import { choose, mode } from './mode.js';
import { get } from './net.js';
import { lets } from './laps.js';
import { call, others } from './pilots.js';
import * as Rides from './rides.js';
import * as SHARE from './share.js';
import { DRONES, app, btn, el, nameOf, pos, seat, set, time, touchy } from './seat.js';
import { $ } from './state.js';
import { MMSticksMenu } from './sticks-menu.js';
import { flies, keysHelp, pilotHelp, wheels } from './tips.js';
import { WORDS as S } from './words.js';

let X = null;

let list = null;

const status = (t) => {
    const e = $('fl-status');
    if (e) e.textContent = t || '';
  },
  link = () => {
    const p = on ? { x: pos[0], z: pos[2] } : app.place();
    return `${location.origin}${location.pathname}?fly=${seat.group}&at=${Math.round(p.x)}-${Math.round(p.z)}`;
  };

const chips = (name, all, cur, f, note) => {
  const d = el('div', 'fl-pick');
  d.append(el('h3', '', name));
  const r = el('div', 'fl-chips');
  r.setAttribute('role', 'group');
  r.setAttribute('aria-label', name);
  for (const [v, t] of all) {
    const b = btn(t, () => {
      f(v);
      keep();
    });
    b.setAttribute('aria-pressed', String(v === cur));
    r.append(b);
  }
  d.append(r);
  if (note) d.append(el('p', 'dim', note));
  return d;
};

// another vehicle. A remote that is being set up at this moment is asked for what this one needs
function pick(like) {
  Garage.choose(like);
  renew();
  if (R) R.change();
  draw();
}

// how one steers what is chosen. The names of the keys come with the engine
function help() {
  if (Garage.kind() !== 'drone') {
    if (P) return wheels(Garage.way());
    load().then(how, () => {});
    return '';
  }
  if (set.by === 'keys') return keysHelp();
  if (set.by === 'radio') return P ? pilotHelp() : '';
  if (set.by !== 'touch') return '';
  return P && P.get('input.thumbs') ? S.flTouchHelpR : S.flTouchHelp;
}

function how() {
  const box = $('fl-how');
  if (!box) return;
  box.textContent = '';
  const redo = () => {
    how();
  };
  if (R && R.busy) {
    const w = el('div', 'fl-wiz');
    box.append(w);
    R.show(w, (saved) => {
      if (!saved) how();
      else if (on) resume();
      else take(null);
    });
    // the sticks and their bars belong before the eyes, not under the edge of the window
    w.scrollIntoView({ block: 'start' });
    return;
  }
  if (!(way && set.by === 'radio' && R && R.fits(Garage.way())))
    box.append(
      chips(
        S.flHow,
        [
          ['keys', S.flKeys],
          ['radio', S.flRadio],
          ['touch', S.flTouch],
        ].filter((e) => e[0] !== 'touch' || touchy || set.by === 'touch'),
        set.by,
        (v) => {
          set.by = v;
          if (v === 'radio')
            load()
              .then(() => R.again())
              .then(redo, () => {});
          redo();
        },
        help(),
      ),
    );
  if (set.by === 'radio') {
    if (!R) {
      load().then(redo, () => status(S.lost));
      return;
    }
    const d = R.dev && R.dev.prof && !R.gone ? R.dev : null,
      box2 = el('div', 'fl-dev'),
      note = el('p', 'dim'),
      say = (t) => {
        note.textContent = t;
      };
    if (d) {
      const r = el('div', 'row'),
        fits = R.fits(Garage.way());
      if (fits)
        r.append(
          btn(S.flCheckIt, () => R.check()),
          btn(S.flAgain, () => R.anew()),
        );
      else
        r.append(
          btn(S.fl_car, () => pick('car'), 'hot'),
          btn(S.fl_boat, () => pick('boat'), 'hot'),
          btn(S.whSticks, () => R.check()),
        );
      r.append(
        btn(S.flOther, () => {
          R.drop();
          how();
        }),
      );
      box2.append(el('p', 'fact', S.say('flDev', { name: R.title() })), ...(fits ? [] : [el('p', '', S.whFour)]), r);
    } else {
      const r = el('div', 'row');
      if (G.HidSource.supported()) r.append(btn(S.flHid, () => R.cable(say), 'big'));
      r.append(btn(S.flPad, () => R.gamepad(say), 'big'));
      if (G.usbApi()) r.append(btn(S.rcBtn, () => R.dji(say), 'big'));
      const none = el('p', 'fact fl-none', S.flNoneYet);
      none.setAttribute('role', 'status');
      box2.append(none);
      if (['ground', 'water'].includes(Garage.way())) box2.append(el('p', '', S.whAny));
      box2.append(el('p', '', G.HidSource.supported() ? S.flHidHelp : S.flHidNo), r);
      if (G.usbApi()) box2.append(el('p', 'dim', S.rcHint));
    }
    if (d && !way && Garage.way() === 'air') box2.append(el('p', 'dim', S.ggMenu));
    box2.append(note);
    box.append(box2);
    if (Garage.kind() === 'drone')
      box.append(
        el('p', 'fact fl-flies', flies()),
        chips(
          S.flMode,
          [
            ['angle', S.flAngle],
            ['horizon', S.flHorizon],
            ['acro', S.flAcro],
          ],
          mode(),
          (v) => {
            choose(v);
            redo();
          },
        ),
        ...(way ? [] : [bring(draw)]), // a pilot in goggles has no hand free for a file
      );
  }
  strong();
}

// metres in a second with keys or fingers, the same for every drone: the simulator says so (GameAssist), and a check asks it
const PACE = { slow: 4, normal: 8, fast: 14 },
  fast = (v) => S.say(cfg.feet ? 'flGoFeet' : 'flGoNow', { v: Math.round(PACE[v] * (cfg.feet ? 2.23694 : 3.6)) });

// how strong: for keys, fingers and a remote with a springing throttle how fast it goes, for a radio how hard the motors pull
function strong() {
  const box = $('fl-strong');
  if (!box) return;
  box.textContent = '';
  if (Garage.kind() !== 'drone') return; // how strong a car is, says the car
  if (set.by !== 'radio' || (R && R.centred()))
    box.append(
      chips(
        S.flSpeed,
        [
          ['slow', S.flSlow],
          ['normal', S.flNormal],
          ['fast', S.flFast],
        ],
        set.speed,
        (v) => {
          set.speed = v;
          strong();
        },
        set.by === 'radio' ? '' : S.say('flPace', { v: fast(set.speed) }) + ' ' + S.flAcroNeeds,
      ),
    );
  else if (P) {
    const now = P.power();
    box.append(
      chips(
        S.fsPower,
        [
          ['soft', S.fsSoft],
          ['plain', S.fsPlain],
          ['strong', S.fsStrong],
          ...(now === 'own' ? [['own', S.fsOwnPower]] : []),
        ],
        now,
        (v) => {
          P.setPower(v);
          strong();
        },
        now === 'plain' ? '' : S.fsBuild,
      ),
    );
  }
}

// everything a pilot can set (settings.js)
const model = (d) => S['fl_' + d] || (G ? G.drones[d].name.replace(/ class\b/, '') : d);

async function all() {
  status(S.flWait);
  try {
    await load();
    X = await import('./settings.js');
  } catch (e) {
    status(S.lost);
    return;
  }
  if ($('hangar').hidden) return;
  const d = el('div');
  d.id = 'fl-set';
  $('hangar-in').replaceChildren(d);
  X.show(d);
  $('hangar').scrollTop = 0;
}

// from the menu, where nobody sees the drone jump: it is said where it stands now, and who stood there already goes to the start
function toSafe() {
  const [x, y, z] = pos;
  back();
  const here = Math.hypot(pos[0] - x, pos[1] - y, pos[2] - z) < 2;
  if (here) restart();
  resume();
  big(here ? S.flAtStart : S.flAtSafe, 3200);
}

const sound = () => {
  const b = btn(S.snd, () => {
    $('snd').click();
    b.setAttribute('aria-pressed', $('snd').getAttribute('aria-pressed'));
  });
  b.setAttribute('aria-pressed', $('snd').getAttribute('aria-pressed'));
  return b;
};

// which drone it is: only for somebody who flies one. Four with a name of their own, and behind a button all that the simulator has
let every = false;
function drones() {
  const four = DRONES.includes(set.drone) ? DRONES : [...DRONES, set.drone],
    box = chips(
      S.flDrone,
      (every && G ? [...DRONES, ...Object.keys(G.drones).filter((d) => !DRONES.includes(d))] : four).map((d) => [
        d,
        model(d),
      ]),
      set.drone,
      (v) => {
        set.drone = v;
        renew();
        draw();
      },
      S['fl_' + set.drone + 'P'],
    );
  if (!every)
    box.querySelector('.fl-chips').append(
      btn(
        S.flMoreDrones,
        () => {
          every = true;
          load().then(draw, () => status(S.lost));
        },
        'pale',
      ),
    );
  return box;
}

function draw() {
  const box = $('hangar-in');
  box.textContent = '';
  const row = el('div', 'row'),
    H = (t) => el('h3', 'w-head', t);
  box.append(el('h2', '', on ? S.flPaused : S.flHead));
  const first = el('p');
  first.id = 'fl-lead';
  box.append(first);
  lead();
  const stat = el('p', 'fl-status');
  stat.id = 'fl-status';
  stat.setAttribute('role', 'status');
  const thing = seat.like && seat.like.thing,
    kind = Garage.kind(),
    air = kind === 'drone' && !thing; // a drone takes off and has settings of its own, everything else one just gets into
  row.append(
    btn(on ? (air ? S.flOn : S.flGoOn) : air ? S.flTake : S.flGetIn, () => (on ? resume() : take(null)), 'big hot'),
  );
  if (on) {
    row.append(btn(S.flBack, toSafe), sound(), btn(air ? S.flLand : S.flGetOut, land));
    if (app.race && app.race.near(pos[0], pos[2])) row.append(btn(S.raSit, drive));
  }
  // the tracks stand below everything else that one can set, and they are what a pilot looks for
  row.append(btn(S.flTracks, () => ($('fl-tracks') || $('fl-lists')).scrollIntoView({ block: 'start' })));
  box.append(row, stat);
  box.append(
    chips(
      S.flWhat,
      [
        ...(thing ? [['', seat.like.name]] : []),
        ...Object.keys(Garage.MAKERS).map((k) => [k, k === 'drone' ? S.flDrone : model(k)]),
      ],
      thing ? '' : kind,
      (v) => {
        if (v) pick(v);
      },
      air || thing ? '' : S['fl_' + kind + 'P'],
    ),
  );
  if (air) box.append(drones());
  const sg = el('div'),
    hw = el('div');
  sg.id = 'fl-strong';
  hw.id = 'fl-how';
  box.append(sg, hw, btn(S.fsAll, all, 'fs-all'), el('p', 'dim', S.fsAllP));
  const inv = el('div', 'fl-inv');
  inv.hidden = !!app.inner; // the link leads to a place on the common land
  inv.append(H(S.flInvite), el('p', '', S.flInviteP));
  const cb = btn(S.flLink, async () => {
    if (!seat.group)
      seat.group = [...crypto.getRandomValues(new Uint8Array(4))].map((n) => n.toString(16).padStart(2, '0')).join('');
    app.copy(link(), cb, S.flLink);
  });
  inv.append(cb);
  box.append(inv);
  const lists = el('div');
  lists.id = 'fl-lists';
  box.append(lists);
  how();
  tell();
}

// the first sentence says what is true now: whoever sent the link may have landed since then, and a lap waits for nobody
function lead() {
  const e = $('fl-lead');
  if (!e) return;
  const t = on
    ? seat.lap
      ? S.flLapOn
      : ''
    : Garage.kind() !== 'drone'
      ? S.flLeadR
      : !seat.mateLink || !list
        ? S.flLead
        : list.air.some((a) => a.mate)
          ? S.flInvited
          : S.flGone + (mateAt ? ' ' + S.flGoneAt : '');
  if (e.textContent !== t) e.textContent = t;
  e.hidden = !t;
}

const line = (h, p, dim, ...b) => {
  const d = el('div', 'w'),
    t = el('div');
  t.append(el('h3', '', h));
  if (p) t.append(el('p', '', p));
  if (dim) t.append(el('p', 'dim', dim));
  d.append(t);
  if (b.length) {
    const r = el('div', 'fl-two');
    r.append(...b);
    d.append(r);
  }
  return d;
};

// the place in front of the first gate of a track
const front = (t) => ({ x: t.x, z: t.z, m: t.m, gate: { x: t.x, y: t.y, z: t.z, turn: t.turn, size: 3 } });

function tell() {
  const box = $('fl-lists');
  if (!box) return;
  box.textContent = '';
  const H = (t) => box.appendChild(el('h3', 'w-head', t));
  if (!list) return;
  H(S.flAir);
  const air = list.air.filter((e) => !seat.me || e.id !== seat.me.id);
  if (!air.length) box.append(el('p', 'dim', on ? S.flAlone : S.flNobody));
  for (const e of air.slice(0, 12)) {
    const b = [btn(S.flNear, () => take({ x: e.x, z: e.z, y: e.y }))];
    const o = others.get(e.id);
    if (on && !(o && o.mate))
      b.push(
        btn(S.flCall, () => {
          call(e.id);
        }),
      );
    box.append(line(nameOf(e.name, e.no), o && o.mate ? S.flMate : '', '', ...b));
  }
  const kind = Garage.kind(),
    drone = kind === 'drone',
    tracks = list.tracks.filter(lets);
  H(S.flTracks).id = 'fl-tracks';
  if (!tracks.length) box.append(el('p', 'dim', S.flNoTracks));
  for (const t of tracks) {
    const best = drone ? t.best[0] : t.rode[kind],
      now = seat.last && seat.chosen === t.m ? seat.last.ms : drone && t.own.length ? t.own[0][1] : 0;
    box.append(
      line(
        t.name,
        S.say(t.by ? 'flTrack' : 'flTrackAll', { by: t.by, n: t.gates, m: t.way }),
        [
          best
            ? S.say('flBestOf', { name: best[0], time: time(best[1]) }) +
              (drone && best[2] ? ' · ' + model(best[2]) : '')
            : '',
          drone && t.own.length ? S.say('flBestOwn', { name: t.own[0][0], time: time(t.own[0][1]) }) : '',
        ]
          .filter(Boolean)
          .join('. '),
        btn(
          S.share,
          () => {
            const at = /^m\d/.test(t.m)
              ? `track=${(t.was && t.was[0]) || t.m}&at=${Math.round(t.x)}-${Math.round(t.z)}`
              : 'race=karting';
            SHARE.lap(at, t.name, now ? time(now) : '');
          },
          'pale',
        ),
        btn(drone ? S.flGo : S.flGoR, () => take(front(t))),
      ),
    );
  }
  if (!drone) return; // coins are won in the air
  if (list.top.length) {
    H(S.flTop);
    const o = el('ol', 'fl-top');
    for (const [n, p] of list.top) o.append(el('li', '', n + ': ' + S.say('flPts', { n: p })));
    box.append(o);
  }
  box.append(el('p', 'dim fl-more', S.flCoins));
  if (!app.me || app.me.guest) box.append(el('p', 'dim fl-more', S.flGuestNote));
}

// like: the vehicle for which it is opened, as in a race; nothing: the one that was chosen last
async function open(like) {
  if (like) Garage.choose(like);
  app.alone('hangar');
  draw();
  $('hangar').hidden = false;
  $('hangar').scrollTop = 0;
  kept.join();
  const p = on ? { x: pos[0], z: pos[2] } : (wanted && mateAt) || app.place();
  if (set.by === 'radio' && !on)
    load()
      .then(() => R.again())
      .then(
        () => how(),
        () => {},
      );
  try {
    list = await get('fly?x=' + Math.round(p.x) + '&z=' + Math.round(p.z) + (seat.mateLink ? '&g=' + seat.group : ''));
    const t = wanted && list.tracks.find((t) => t.m === wanted || (t.was && t.was.includes(wanted)));
    if (t && !lets(t)) Garage.choose('drone'); // the maker keeps this one away
    if (t && seat.front) seat.front = front(t);
    lead();
    tell();
  } catch (e) {
    /* the window works without the lists */
  }
}

// while the window of an invitation is open: has the friend taken off or landed?
async function mates() {
  if (!seat.mateLink || on || $('hangar').hidden || document.hidden || !list) return;
  const p = app.place();
  try {
    const l = await get('fly?x=' + Math.round(p.x) + '&z=' + Math.round(p.z) + '&g=' + seat.group),
      sig = (q) => q.air.map((e) => e.id + (e.mate ? '+' : '')).join();
    if (on || !list) return;
    const same = sig(l) === sig(list);
    list = l;
    lead();
    if (!same) tell();
  } catch (e) {
    /* the next time */
  }
}

let mateAt = null,
  wanted = ''; // the track of the link

function start() {
  setInterval(mates, 4000);
  const b = $('fly');
  b.textContent = S.flBtn;
  b.onclick = () => (on ? pause() : open());
  const x = $('hangar').querySelector('.x');
  x.onclick = () => {
    if (on) resume();
    else {
      $('hangar').hidden = true;
      if (R && R.busy) R.finish(false);
    }
  };
}

let way = null; // the way in for goggles (goggles.js), when the page was opened from them

// the link of a friend: /world/?fly=code&at=x-z, the place where the friend was then; the link of a track: /world/?track=<move>&at=x-z, with &sit=car for a car
function invited() {
  const q = new URLSearchParams(location.search),
    c = q.get('fly'),
    a = /^(\d{1,5})-(\d{1,5})$/.exec(q.get('at') || '');
  wanted = (/^m\d{1,9}$/.exec(q.get('track') || '') || [''])[0];
  if (c === null && !wanted) return false;
  if (a) mateAt = { x: +a[1], z: +a[2] };
  if (wanted) {
    seat.front = mateAt; // until the list has said where its first gate stands
    open(Rides.kind(q.get('sit') || 'drone') || 'drone');
    return true;
  }
  way = MMGoggles({ S, F: api, el, aiButton: () => S.ai });
  if (way) {
    way.start();
    return true;
  }
  if (/^[a-z0-9]{6,12}$/.test(c)) {
    seat.group = c;
    seat.mateLink = true;
  }
  open();
  return true;
}

// the window with the sticks of the radio (sticks-menu.js): a pilot in goggles has no mouse in the hand
const stickMenu = MMSticksMenu({
  sticks: () => {
    const s = R && R.dev && R.dev.prof && !R.busy && set.by === 'radio' ? R.sticks() : null;
    return s && s.live ? s : null;
  },
  box: () => ($('hangar').hidden ? way && way.box() : $('hangar-in')),
  back: () => {
    if ($('fl-set')) draw();
    else if (on) resume();
    else $('hangar').hidden = true;
  },
  idle: () => on && !paused && st === 'fly' && set.by === 'radio' && seat.ride.on === false,
  open: () => pause(),
});
setInterval(stickMenu.step, 45);
start();

export { all, draw, how, invited, lead, list, mateAt, open, pick, status, X };
