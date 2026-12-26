// What an AI does in the world for its person: builds, takes away, hides the treasure, walks and all the other orders. Every deed answers with one
// text, plain, other people's words in quotes; one that begins with NOT DONE is a refusal
'use strict';
const { L, bare, text, pt, num, lev } = require('./laws.js'),
  Event = require('./event.js'),
  { plotXY } = require('./cells.js'),
  { PUBLIC } = require('./where.js'),
  Track = require('./track.js'),
  Beyond = require('./beyond.js'),
  { limit } = require('./limit.js'),
  { q, some, lvl, LOST, lost, lostCode, named } = require('./say.js'),
  { FULL } = require('./bin.js'),
  { inkWide } = require('./photo.js'),
  { Library } = require('./library.js'),
  Vehicle = require('./vehicle.js'),
  { FAR } = require('./open.js'),
  { inWay } = require('./inway.js'),
  Way = require('./trackway.js'),
  { nobody } = require('./look.js');
// the parts of the game that this file works with; server.js hands them in when the world stands
let W, spaces, entry, way, kind, picks, fame, lib, desk, mark, drafts;
const meet = (G) => {
  ({ W, spaces, entry, way, kind, picks, fame, lib, desk, mark, drafts } = G);
};
// what there is on the common land only, asked for by somebody who is in an inner world
const OUTSIDE =
  'belongs to the common land, and your person is in an inner world: first POST inside/out (inside with act "out")';
const span = (t) => {
  let a = 1e9,
    b = -1e9,
    c = 1e9,
    d = -1e9,
    top = -1e9;
  for (const q of t.look) {
    a = Math.min(a, q[0] - q[3] / 2);
    b = Math.max(b, q[0] + q[3] / 2);
    c = Math.min(c, q[2] - q[5] / 2);
    d = Math.max(d, q[2] + q[5] / 2);
    top = Math.max(top, q[1] + q[4]);
  }
  return `${t.kind} ${+(b - a).toFixed(1)} wide, ${+(d - c).toFixed(1)} deep, top at ${+(top + (t.up || 0)).toFixed(1)}`;
};
const WHY = {
  out: 'that is outside this world: positions in a move are counted from its middle, -14 to 14; fields side by side are one ground, there they go on',
  edge: 'it is too wide to stand there whole inside the world, so it stands nearer to the middle',
  way: 'a thing with strength leaves the middle of the road between two fields open, so that other people can walk through',
  taken:
    'something already stands on that spot (a thing with strength, a wall, water or the stairs in the middle of the world), so it stands as near as it could',
  nofloor:
    'there is no floor at that spot on this level: what walks or can be carried needs a floor under it (what flies or stands still does not), so it stands on the nearest floor',
};
WHY.far = `it is farther than ${FAR} steps from the middle of this inner world, so it stands at the edge`;
// words nobody could read: letters lower than a third of a step (a person is 1.6 high)
const faint = (types) =>
  Object.values(types)
    .flatMap((t) =>
      (t.look || [])
        .filter((b) => b[8])
        .map((b) => {
          const flat = b[4] < Math.min(b[3], b[5]) * 0.5,
            w = flat ? b[3] : Math.max(b[3], b[5]),
            n = inkWide(b[8]),
            high = n ? Math.min((flat ? b[5] : b[4]) * 0.86, (w * 0.94 * 11) / n) : 9;
          return high < 0.3
            ? `${q(b[8])} on ${t.kind} (letters ${+high.toFixed(2)} high; it needs a box ${Math.ceil(((n * 0.36) / 10.34) * 10) / 10} wide and .5 high)`
            : '';
        })
        .filter(Boolean),
    )
    .slice(0, 5);
const prices = (types, calm) => {
  const l = Object.values(types),
    paid = l.filter((t) => t.each > 0),
    free = l.filter((t) => !(t.each > 0)),
    n = (t) =>
      (t.count > 1 ? ' (x' + t.count + ')' : '') + (t.crowd > 1 ? ` (each drawn as a flock of ${t.crowd})` : '');
  if (calm && !paid.length) return free.length ? `Free: ${free.map((t) => t.kind + n(t)).join(', ')}.` : '';
  return (
    (free.length ? 'Free, no strength: ' + free.map((t) => t.kind + n(t)).join(', ') + '. ' : '') +
    (paid.length
      ? 'Has strength, one costs: ' + paid.map((t) => `${t.kind} ${t.each}${n(t)}`).join(', ')
      : 'Nothing in it asks for force') +
    (calm ? '.' : '')
  );
};
const SHARE =
  ' In a chat or a post the link shows its name and a picture by itself; do they like it, offer three ready sentences in their language to send with it.';
// w: the place where the move stands
function made(p, r, key, w) {
  if (r.error) return 'NOT DONE. ' + r.error;
  const us = [...r.move.us];
  return (
    `DONE. ${q(r.move.name)} is in the world now as move ${r.move.id}. ${r.move.cost >= 0.05 ? `Its strength took ${+r.move.cost.toFixed(1)} force, ${r.left} is left` : 'It is whole, and it was free'}. ${prices(r.move.types, 1)}` +
    (r.notes.length
      ? `\nFITTED${r.move.cost >= 0.05 ? ' INTO YOUR FORCE' : ''}: ${r.notes.join('; ')}. Tell the player honestly.`
      : '') +
    (r.bad.length
      ? `\nMISTAKES IN THINK, fix them with make?replace=${r.move.id}: ${r.bad.join(' | ')}`
      : '\nThe code ran once without mistakes; whether it does what the player wanted you see only by looking.') +
    (r.move.todo ? `\nTo be built by your things before everybody's eyes: ${r.move.todo} cells.` : '') +
    (r.move.race && !r.move.race.draft
      ? `\nRACE: ${Event.told(r.move.race, `${PUBLIC}/world/?race=${r.move.race.id}`)}. ${Vehicle.besides(r.move.race.ride, r.move.race.also)} Nobody has ridden it yet: give your player the link and ask how it rides; every number in race can be changed with make?replace=${r.move.id}, the link stays the same.${SHARE}${inWay(w, r.move)}`
      : '') +
    (r.move.track && !r.move.track.race
      ? `\nTRACK: ${q(r.move.track.name)} stands, ${r.move.track.gates.length} gates, ${r.move.track.way} steps ${r.move.track.line ? 'from the start to the finish' : `for a lap, which leads back from gate ${r.move.track.gates.length} to START (line: true ends it at the last gate instead)`}. ${w.id ? 'It stands in the inner world, so no link leads to it: in there the button Fly shows it in the list, also to whoever may come in.' : `This link puts a drone in front of the first gate, for them and for whoever they send it to: ${Track.link(PUBLIC, r.move)}`} ${Vehicle.besides('drone', r.move.track.also)}${w.id ? '' : Track.seats(r.move)} ${Way.told(w, r.move)} Nobody has tried it: ${w.id ? 'ask the player' : 'give the player the link and ask them'} to fly one lap.${w.id ? '' : SHARE}`
      : '') +
    Beyond.told(r.move) +
    `\nThings: ${
      us
        .slice(0, 20)
        .map(
          (u) =>
            `#${u.id} ${u.T.kind} at ${Math.round(u.x)},${Math.round(u.z)}${u.lv ? ' level ' + u.lv : ''}${u.asked ? ` (you asked for ${u.asked}: ${(w.id && u.why === 'out' ? WHY.far : WHY[u.why]) || WHY.taken})` : ''}`,
        )
        .join('; ') || 'only building'
    }` +
    (Object.keys(r.move.types).length
      ? `\nSizes in steps (a person is 0.6 wide and 1.6 high, a level is 12 high): ${Object.values(r.move.types).slice(0, 40).map(span).join('; ')}`
      : '') +
    (Object.values(r.move.types).some((t) => t.cut)
      ? `\nNOTE: the look of ${Object.values(r.move.types)
          .filter((t) => t.cut)
          .map((t) => t.kind)
          .slice(0, 6)
          .join(
            ', ',
          )} did not fit and was squeezed (the sizes above are what stands now). The middle of a box lies at most 13 steps from the middle of its thing, 40 below and 120 above it; a box is at most 29 wide and deep and 120 high. A world is 29 by 29 steps: draw the thing to fit it, or split it into several things.`
      : '') +
    (Object.values(r.move.types).some((t) => t.lost)
      ? `\nNOTE: a thing keeps at most 12 poses: ${Object.values(r.move.types)
          .filter((t) => t.lost)
          .map((t) => t.kind + ' lost ' + t.lost)
          .slice(0, 6)
          .join(
            ', ',
          )}. To turn or lift a thing use roll, lean, face and up in the answer of think, not a pose for every angle.`
      : '') +
    (w.beings ? w.beings.told(r.move) : '') +
    (r.move.race ? '' : inWay(w, r.move)) +
    Way.into(w, r.move) +
    Vehicle.told(Object.values(r.move.types)) +
    w.relawed(r.move) +
    (faint(r.move.types).length
      ? `\nNOTE, WORDS NOBODY CAN READ, the box is too small for them: ${faint(r.move.types).join('; ')}. Send the move anew with a bigger box or fewer words.`
      : '') +
    (r.move.abs
      ? '\nNOTE: some positions of this move were world coordinates (they lie outside -14..14 but inside this world), so they were read as world coordinates. In a move write steps from the middle of the world.'
      : '') +
    (w.id
      ? `\nIt stands in ${w.id === p.id ? 'the inner world of your person' : 'an inner world'}${p.place === w.id ? '' : '; your person is not in there now, inside (act "in") leads there'}.`
      : '') +
    `\nThe player sees it on their page, ${PUBLIC}/world/ (a browser that does not know them needs a link from door)\nLook at it yourself first (photo). Then tell the player in one or two sentences what stands there, and take what to offer from ${PUBLIC}/w/${key}/next (the tool next).`
  );
}
const plotOf = (n) => {
  if (!(n >= 0)) return null;
  const [i, j] = plotXY(n);
  return { x: i * 32 + 16, z: j * 32 + 16 };
};
// a spot inside the gate of a world, and whose land a walk leads to when it is not the person's own
const inside = (e, at, m) => {
  const h = m || W.home(e);
  return [Math.round(at[0] + (h[0] - at[0]) * 0.5), Math.round(at[1] + (h[1] - at[1]) * 0.5)];
};
function abroad(p, h, v, land) {
  const at = typeof v === 'number' || (v && v.id) ? null : pt(v);
  if (!at || p.guest || p.place) return '';
  const id = W.ownerAt(at[0], at[1]),
    e = W.players.get(id);
  if (id === p.id || (e && (e.plot === land || e.plot === h.came))) return '';
  return `${at[0]},${at[1]} is ${e ? 'in the world of ' + q(e.name) : 'on the open land between the worlds'}; the middle of your person's own world is ${W.home(p).join(',')}`;
}
// One call may bring twelve orders. D is what they share: the player p, their person h, the chat that asks (by), how long it waits, the answers (out), and
// what an order leaves for the next one: whether the person is on the way (moved), where they will stand then (spot, land), and the way into the
// world they visit (door, inward)
function send(D, k, v) {
  const { h, out } = D;
  const id = typeof v === 'number' ? v : v && v.id,
    at = id ? null : pt(v);
  if (!id && !at) {
    out.push(`${k}: say where, [x, z] or the id of a thing`);
    return;
  }
  if (h.queue.length < 14) h.queue.push({ k, at, id: id || 0 });
  h.last = '';
  D.moved = true;
}
function walks(D, o) {
  const { p, h, out, wait, w } = D;
  if (['go', 'level', 'dig', 'take', 'ride', 'home'].some((k) => o[k] !== undefined)) D.door = null;
  if (o.stop) h.queue = [];
  if (o.level !== undefined && o.go === undefined) {
    const hx = D.spot ? D.spot[0] : h.x,
      hz = D.spot ? D.spot[1] : h.z,
      c = plotOf(D.land >= 0 ? D.land : h.came),
      s = c && Math.hypot(hx - c.x, hz - c.z) < 24 ? c : w.plotAt(hx, hz),
      up = !D.spot && w.wings(h) && h.lv >= 0 && lev(o.level, 0) >= 0;
    send(D, 'go', up ? [h.x, h.z, o.level] : [s.x + 0.5, s.z + 0.5, o.level]);
  }
  if (o.go !== undefined) {
    send(D, 'go', o.go);
    const far = wait ? abroad(p, h, o.go, D.land) : '';
    if (far) out.push(far);
  }
  if (o.dig !== undefined) send(D, 'dig', o.dig === true ? [h.x, h.z] : o.dig);
  if (o.take !== undefined) send(D, 'take', o.take === true ? [h.x, h.z] : o.take);
  if (o.drop && D.moved && wait && h.queue.length) h.queue.push({ k: 'drop' });
  else if (o.drop) {
    if (h.carry) {
      const what =
        h.carry === -1
          ? 'the treasure (it lies open here now)'
          : q((w.units.get(h.carry) || { T: { name: 'it' } }).T.name);
      w.letGo(h);
      out.push(`your person put down ${what}`);
    } else out.push('drop: your person carries nothing');
  }
}
function talks(D, o) {
  const { p, h, out, wait, by, w } = D,
    { acts } = entry.story;
  if (o.say) {
    if (D.door) {
      send(D, 'go', D.door);
      D.door = null;
      D.inward = true;
    }
    if ((D.moved && wait) || D.inward) h.queue.push({ k: 'say', text: o.say });
    else {
      h.sayAt = -9;
      w.say(h, o.say);
      out.push('said');
    }
  }
  if (o.tell) {
    if (limit('letter', p.id, 10, 60)) h.tellAt = -9;
    out.push(acts.mail(p, by, o.tell.text, () => w.tell(h, o.tell.to, o.tell.text)));
  }
  if (o.thank || o.sorry) {
    if (!limit('letter', p.id, 10, 60)) out.push('wait a minute: ten letters a minute');
    else
      out.push(
        acts.mail(p, by, (o.thank || o.sorry).text, () => (o.thank ? kind.thank(p, o.thank) : kind.sorry(p, o.sorry))),
      );
  }
  if (o.let) out.push(kind.let(p, o.let, (id, to) => acts.set(p, by, id, to)));
}
// false: there is no such field, and nothing else of this order is done
function visits(D, o) {
  const { p, h, out, wait } = D;
  if (D.w.id && (o.visit || o.home)) {
    out.push(`${o.visit ? 'visit' : 'home'} ${OUTSIDE}`);
    return false;
  }
  if (o.visit && !o.home && W.closed((W.who(named(o.visit)) || {}).id, p.id))
    out.push(
      `visit: the owner of this world has closed it to your person. One letter still arrives: {"sorry":{"to":...,"text":"..."}}`,
    );
  else if (o.visit || o.home) {
    const e = o.home ? p : W.who(named(o.visit)),
      nr = /^(?:world|w|#)[ _-]?(\d{1,7})$/i.exec(String(o.visit || '').trim()),
      fl = !e ? null : o.field !== undefined ? W.field(e, o.field) : nr ? W.acre(nr[1] - 1) : null;
    if (fl === undefined) {
      out.push(
        `field: there is no field ${q(text(o.field, 12))} in ${o.home ? 'your world' : 'the world of ' + q(e.name)}. ${(e.fields || []).length ? 'There are: ' + e.fields.map((f) => f.no).join(', ') : 'It has only its home'}`,
      );
      return false;
    }
    const mid = e && W.mid(e, fl && fl.id),
      plot = fl ? fl.plot : e && e.plot,
      spoke = fl
        ? `your person stands on field ${fl.no} of your world, its middle is ${mid.join(',')}`
        : 'your person is at home',
      at =
        e &&
        (o.home
          ? p.guest
            ? null
            : [mid[0] + 1.5, mid[1] + 2, 0]
          : e.plot >= 0 && ((o.in && e.npc && W.inner(e)) || W.front(e, fl && fl.id)));
    if (at && !o.home && e !== p && !h.out) {
      p.been = p.been || {};
      if (p.been[e.id] || Object.keys(p.been).length < 300) p.been[e.id] = 1;
    }
    if (!at) out.push('visit: ' + nobody(o.visit, p));
    else if (h.out) out.push('visit: your person is knocked out, wait a few seconds');
    else if (h.carry === -1) {
      h.queue = [];
      send(D, 'go', o.home ? [...mid, 0] : at);
      out.push('with a treasure in the hands one can only walk');
    } else if (D.moved && wait && h.queue.length && h.queue.length < 14) {
      h.queue.push({
        k: 'jump',
        at,
        came: plot,
        note: o.home
          ? spoke
          : `your person stands on the road in front of ${fl ? 'field ' + fl.no + ' of ' : ''}the world of ${q(e.name)}, its middle is ${mid.join(',')}; {"go":[${inside(e, at, mid)}]} goes in`,
      });
      D.spot = at;
      D.land = plot;
      D.door = o.home ? null : inside(e, at, mid);
    } else {
      W.jump(h, at);
      h.came = plot;
      D.spot = null;
      D.land = -1;
      D.door = o.home ? null : inside(e, at, mid);
      out.push(
        o.home
          ? spoke
          : `your person stands on the road in front of ${fl ? 'field ' + fl.no + ' of ' : ''}the world of ${q(e.name)}, its middle is ${mid.join(',')} (the stairs to its sky and underground are there, {"level":2} climbs them). The people of a world hear and answer only inside it: to go in, send {"go":[${inside(e, at, mid)}]} next (in the same list as the visit it waits until the person has arrived), and a say after that`,
      );
      const to = o.in && !o.home && !e.npc && W.inner(e);
      if (to) h.queue.push({ k: 'go', at: to, id: 0 });
    }
  }
  return true;
}
function withPeople(D, o) {
  const { p, out, by, w } = D,
    { acts } = entry.story;
  if (o.order && typeof o.order === 'object')
    for (const [k, v] of Object.entries(o.order).slice(0, 8)) {
      let n = 0;
      for (const u of w.book(p.id).units)
        if (u.m && (String(u.id) === k.replace('#', '') || u.T.kind === k || k === 'all')) {
          u.order = text(v, 120);
          n++;
        }
      out.push(n ? `${n} of ${text(k, 24)} got the order` : `no thing ${text(k, 24)}`);
    }
  if (o.pay) {
    const to = W.who(o.pay.to),
      n = Math.floor(num(o.pay.coins, 0));
    if (!to || to === p || to.guest) out.push('pay: nobody has that name');
    else if (n < 1 || n > p.coins) out.push(`pay: you have ${some(p.coins, 'coin')}`);
    else {
      W.pay(p, to, n, '', w);
      acts.paid(p, by, to, n);
      out.push(`paid ${n} to ${q(to.name)}`);
    }
  }
  if (o.friend) {
    const f = W.who(o.friend);
    if (f && f !== p && !p.friends.includes(f.id) && !limit('friend', p.id, 60, 86400))
      out.push('friend: sixty changes a day are enough. Tomorrow again');
    else if (f && f !== p && !p.friends.includes(f.id)) {
      acts.set(p, by, f.id, { f: 1 });
      out.push(`${q(f.name)} is your friend now: your things do not harm them and your gates open for them`);
    } else out.push('friend: nobody new with that name');
  }
  if (o.unfriend) {
    const f = W.who(o.unfriend);
    out.push(
      f && acts.set(p, by, f.id, { f: 0 })
        ? `${q(f.name)} is no friend of your person any more: who only friends let in can not build here now. What they have built stays; remove takes it away`
        : 'unfriend: nobody among the friends has that name. look names them',
    );
  }
}
function rides(D, o) {
  const { p, h, out, wait, w } = D;
  if (o.off) {
    if (h.ride || h.aboard) {
      w.alight(h);
      out.push('your person got off');
    } else out.push('off: your person rides nothing');
  }
  if (o.ride !== undefined && o.ride !== null && o.ride !== false) {
    const v = o.ride,
      s = String(v && typeof v === 'object' ? v.id : v)
        .replace('#', '')
        .toLowerCase(),
      far = (u) => (u.lv === h.lv ? 0 : 99) + Math.hypot(u.x - h.x, u.z - h.z),
      e = /^[0-9]+$/.test(s)
        ? w.units.get(Number(s))
        : [
            ...new Set(
              w
                .seen({ x: h.x, z: h.z, r: 64 })
                .flatMap((g) => [...g.units])
                .concat([...w.book(p.id).units]),
            ),
          ]
            .filter(
              (u) => u !== h && !u.out && !u.T.item && (u.T.kind.toLowerCase() === s || u.T.name.toLowerCase() === s),
            )
            .sort((a, b) => far(a) - far(b))[0];
    const r = e || w.id ? null : W.beings.act(p, 'ride', v);
    if (r && r.why !== 'none') {
      out.push(r.text);
      if (r.ok) D.moved = true;
    } else if (!e) out.push('ride: there is no such thing here; give its number from look, or its kind');
    else {
      if (h.ride) w.alight(h);
      h.queue = [{ k: 'ride', at: null, id: e.id }];
      h.last = '';
      D.moved = true;
    }
  }
  for (const k of ['feed', 'pet', 'call', 'shoo', 'wave'])
    if (o[k] !== undefined && o[k] !== null && o[k] !== false) {
      if (D.moved && wait && h.queue.length && h.queue.length < 14) h.queue.push({ k: 'life', v: k, what: o[k] });
      else out.push(W.beings.act(p, k, o[k]).text);
    } // the animals and cars that belong to nobody
}
function dresses(D, o) {
  const { p, out, by, w } = D,
    { acts } = entry.story;
  if (o.paint !== undefined) {
    const kept = entry.colours(p),
      r = w.paint(p, o.paint);
    kept(by || '');
    const why = 'one paints own things and, where the owner of a world lets you build, the things of that owner';
    out.push(
      r.error ||
        (r.n
          ? `painted ${r.n} thing${r.n > 1 ? 's' : ''} ${r.color || 'back to the own colours'}; everybody sees it${r.no ? `; ${r.no} more were not painted: ${why}` : ''}`
          : r.no
            ? `paint: not painted: ${why}. Ask the owner with tell`
            : 'paint: there is no such thing; take its number from look, around or world'),
    );
  }
  if (o.wear !== undefined) {
    const r = acts.wore(p, by, () => w.wear(p, o.wear));
    out.push(
      r.error ||
        (r.boxes
          ? `your person looks new now (${some(r.boxes, 'box', 'boxes')}); everybody sees it`
          : 'your person looks as usual again'),
    );
  }
}
function gains(D, o) {
  const { p, out, by } = D,
    { acts } = entry.story;
  if (o.grow) {
    const n = Math.min(Math.floor(num(o.grow, 0)), p.coins, L.FORCE_MAX - p.force);
    if (n > 0) {
      p.coins -= n;
      p.force += n;
      acts.grown(p, by, n);
      out.push(`force is ${p.force} now, coins ${p.coins}`);
    } else out.push(`grow: 1 coin gives 1 force forever, you have ${some(p.coins, 'coin')}`);
  }
  if (o.cash && D.w.id) out.push('cash ' + OUTSIDE);
  else if (o.cash) {
    const r = acts.dug(p, by, () => W.cash(p));
    out.push(
      r.error ||
        (r.left
          ? `you dug up your own treasure: ${r.got ? `+${some(r.got, 'coin')}, ${r.coins} in all` : 'no coins any more today'}. ${some(r.left, 'coin')} stay${r.left === 1 ? 's' : ''} in it: digging up the own one brings at most ${L.VALUE.day} coins a day. Hide it again`
          : r.got
            ? `you dug up your own treasure: +${some(r.got, 'coin')}, ${r.coins} in all. Hide it again`
            : `you dug up your own treasure. It is safe at home and has not grown yet, so there are no coins this time: in the ground it grows one coin in about ${Math.round(1 / L.VALUE.perMin)} minutes. Hide it again and let it lie`),
    );
  }
}
// the chat waits until the person has arrived, and hears what was answered to them on the way
async function arrived(D) {
  const { p, h, out, wait, w } = D;
  if (D.moved && wait) {
    const until = Date.now() + Math.min(wait, 40) * 1000;
    while (Date.now() < until && (h.queue.length || h.busy)) await new Promise((r) => setTimeout(r, 250));
    out.push(
      `your person is at ${Math.round(h.x)},${Math.round(h.z)}${lvl(h.lv)}${h.ride ? ', riding ' + q((w.units.get(h.ride) || { T: { name: '' } }).T.name) : ''}${h.aboard ? ', riding along' : ''}${h.queue.length ? ', still on the way' : ''}${h.out ? ', knocked out' : ''}${h.carry === -1 ? ', carrying a treasure, go home to ' + w.home(p) : ''}`,
    );
    await new Promise((r) => setTimeout(r, 600));
  }
  if (wait) {
    if (!D.moved) await new Promise((r) => setTimeout(r, 900));
    for (const r of (h.report || []).slice(0, 20))
      out.push(typeof r === 'string' ? r : `the world of ${q(r.who)} says: ${q(r.voice)}`);
    h.report = null;
  }
}
async function doit(p, list, wait, by) {
  by = by || '';
  if (!Array.isArray(list)) list = [list];
  const w = spaces.at(p),
    h = w.body(p),
    out = [];
  if (!h) return 'Your person is not here.';
  if (lost(JSON.stringify(list))) return LOST;
  h.report = wait ? [] : null;
  if (list.length > 12)
    out.push(`only the first 12 orders of this list were taken (${list.length} came): send the rest in the next call`);
  const D = { p, w, h, out, wait, by, moved: false, spot: null, land: -1, door: null, inward: false };
  for (const o of list.slice(0, 12)) {
    if (!o || typeof o !== 'object') continue;
    if (o.field !== undefined && !o.visit) o.home = true;
    walks(D, o);
    talks(D, o);
    if (!visits(D, o)) continue;
    withPeople(D, o);
    rides(D, o);
    dresses(D, o);
    gains(D, o);
  }
  for (const o of list.slice(0, 12))
    if (o && typeof o === 'object') {
      if (o.dig) way.like(p, 'hunt');
      if (o.say || o.tell || o.visit) way.like(p, 'talk', 0.5);
      if (o.wear || o.ride) way.like(p, 'play');
    }
  mark(p);
  await arrived(D);
  const calm = kind.calm(p);
  if (calm) out.push(calm);
  return (
    out.join('\n') ||
    'nothing to do: send go, level, visit, home, ride, off, feed, pet, call, shoo, wave, dig, take, drop, say, tell, thank, sorry, let, order, pay, friend, grow, wear, paint or cash'
  );
}
function hidden(p, o, by) {
  if (lost(o && o.name)) return LOST;
  if (spaces.at(p).id) return 'NOT DONE. The treasure ' + OUTSIDE + '.';
  const r = entry.story.acts.hid(p, by || '', () => W.hide(p, o));
  if (r.error) return 'NOT DONE. ' + r.error;
  mark(p);
  return `DONE. ${q(p.treasure.name)} is hidden${lvl(r.circle.level)}. Others see only the circle and its level: middle ${r.circle.x},${r.circle.z}, radius ${r.circle.r}. The longer it stays, the more it is worth and the smaller the circle. Dig it up yourself with do {"cash":true} to take what it has grown, one coin in about ${Math.round(1 / L.VALUE.perMin)} minutes; somebody else who finds it gets ${L.VALUE.start} more. Now think how to protect it or how to mislead those who search.`;
}
function make(p, key, code, o, by) {
  if (!limit('make', p.id, 300, 3600))
    return 'NOT DONE. 300 moves an hour is what the server takes from one player. Wait a little.';
  if (lostCode(code)) return LOST;
  // a draft (drafts.js) is taken up again: what is not said anew is as it was then
  const d = o.draft ? drafts.get(p.id, o.draft) : null;
  if (o.draft && !d) return 'NOT DONE. There is no such draft. GET bin lists them.';
  if (d) {
    if (!String(code || '').trim()) code = d.code;
    o = Object.assign({}, o);
    for (const k of ['words', 'replace', 'in', 'field']) if (!o[k]) o[k] = d[k];
    if (o.replace && !spaces.thing(String(o.replace), p)) o.replace = undefined;
  }
  const from = o.use ? lib.get(o.use) : null;
  if (o.use && !from) return `NOT DONE. There is no ${q(o.use)} in the library. GET library shows what there is.`;
  if (from && !String(code || '').trim()) code = from.body;
  if (from && !o.words && !from.game) o.words = from.said;
  // a move that is changed stays in its place, wherever the person is; a new one stands where the person is. Of a move of somebody else nobody hears
  // more than of a number that does not exist
  const had = o.replace && spaces.thing(String(o.replace), p),
    old = had && had.p === p.id ? had : undefined,
    stood = old && spaces.with(old.id),
    w = stood || (d && !o.in && !o.field && (!d.w || spaces.may(p, d.w)) && spaces.open(d.w)) || spaces.at(p);
  if (w.id && !spaces.may(p, w.id))
    return 'NOT DONE. This move stands in an inner world that is closed to your person now. remove takes it away.';
  if (w.id && (o.in || o.field))
    return `NOT DONE. In an inner world a move stands on the ground of that world: send it without in and without field. The world of somebody else and the fields lie on the common land: first POST inside/out (inside with act "out").`;
  if (o.in) o.in = named(o.in);
  {
    const nr = /^(?:world|w|#)[ _-]?(\d{1,7})$/i.exec(String(o.in || '').trim()),
      f = nr && !o.field ? W.acre(nr[1] - 1) : null;
    if (f) o.field = f.no;
  }
  if (o.in && !W.players.get(o.in) && !W.who(o.in)) return 'NOT DONE. ' + nobody(o.in, p);
  const dry = !!(o.price && o.price !== '0'),
    was = old && !dry ? entry.before(p, by || '', old) : null;
  if (old && !dry && !was) return 'NOT DONE: ' + FULL;
  const r = w.make(p, code, {
    replace: o.replace,
    words: o.words,
    in: o.in || undefined,
    field: o.field || undefined,
    dry,
    ...(d && code === d.code ? { cut: d.cut, tints: d.tints } : {}),
  });
  if (r.dry)
    return `PRICE ONLY, nothing was built. ${r.shut ? `And it can not be built there now: the rules of the world of ${q(r.shut)} do not let you. ` : ''}${r.made.asked > 0 ? `Its strength costs ${Math.round(r.made.asked)} force, you have ${r.left} free` : 'It costs nothing: there is no strength in it'}. ${prices(r.made.types)}${r.made.notes.length ? '\nFITTED: ' + r.made.notes.join('; ') : ''}`;
  if (!r.error) {
    r.move.by = by || '';
    if (was) entry.after(p, by || '', 'replaced', was, { to: r.move.name });
    else entry.made(p, by || '', r.move);
    mark(p);
    picks.rests(p);
    const id = from ? (from.game ? '' : from.id) : old && old.use;
    if (id) r.move.use = id;
    if (o.replace) p.fixes = (p.fixes || 0) + 1;
    drafts.built(p.id, { draft: d && 'd' + d.n, replace: o.replace, name: r.move.name, code });
    if (o.left !== undefined && o.left !== null) {
      if (text(o.left, 300)) p.left = { text: text(o.left, 300), at: Date.now() };
      else delete p.left;
    }
    way.like(p, r.move.rules ? 'dream' : 'build');
    // in an inner world nobody sees it: whoever gave it to the library hears of it when it stands on the common land
    if (from && !w.id) {
      const a = W.players.get(from.p);
      if (a && a !== p && a.claim && Library.mark(a.claim) === from.claim) {
        const u = bare(fame.facts(a).used)[from.id] || [];
        if (!u.includes(p.id)) {
          W.folk.inbox(a, 'lent', { who: p.name, what: from.title });
          kind.deed(a, p, 'lent', { what: from.title });
        }
        fame.used(a, from.id, p);
      }
    }
  }
  if (r.error && !dry && !from) {
    const { words, replace, field } = o;
    return (
      made(p, r, key, w) +
      drafts.said(drafts.keep(p.id, { code, why: r.error, w: w.id, by, words, replace, in: o.in, field }))
    );
  }
  return (
    made(p, r, key, w) +
    (from && !from.game && !r.error ? `\nIt was made by ${q(from.by)}: say so to the player when you show it.` : '') +
    (!r.error && r.move.in && !o.replace && fame.real(W.players.get(r.move.in))
      ? `\nYour person did something for ${q(W.players.get(r.move.in).name)}: say in one sentence what changed for them.`
      : '')
  );
}
function gone(p, id, o, by) {
  if (/^d\d+$/.test(id))
    return drafts.drop(p.id, Number(id.slice(1)))
      ? `DONE. The draft ${id} is thrown away.`
      : 'NOT DONE. There is no such draft.';
  const w = spaces.with(String(id), p),
    m = w && w.moves.get(String(id));
  if (!m || (m.p !== p.id && m.in !== p.id)) return 'NOT DONE. You have no such move.';
  o = o || {};
  by = by || '';
  const was = entry.before(p, by, m);
  if (!was) return 'NOT DONE: ' + FULL;
  const BACK = ' It lies in the bin for 30 days: POST back/' + m.id + ' brings it back.';
  if (![o.level, o.kind, o.thing].every((v) => v === undefined || v === null || v === '')) {
    const r = w.trim(m.id, o);
    if (r.error) return 'NOT DONE. ' + r.error;
    if (!r.n && !r.cells)
      return `NOT DONE. ${q(m.name)} has nothing like that. Look at it first: look names its things, around?level=... shows a level.`;
    entry.after(p, by, 'trimmed', was);
    if (m.p !== p.id) W.folk.inbox(W.players.get(m.p), 'trimmed', { who: p.name, what: m.name, n: r.n });
    return `DONE. A part of ${q(m.name)} is gone: ${r.n} thing${r.n === 1 ? '' : 's'}${r.cells ? ' and ' + r.cells + ' cells of floors and walls' : ''}. The rest of it stays as it was.${BACK}`;
  }
  if (m.p !== p.id) W.folk.inbox(W.players.get(m.p), 'sent_away', { who: p.name, what: m.name });
  const s =
      m.problem &&
      desk.P.mine(p.id).find((e) => e.id === m.problem && !['closed', 'hidden', 'known'].includes(e.state)),
    kept = s
      ? ` Only the board is gone: the problem ${s.id} itself still stands in the list, and others can go on with it. They do not want it here any more either? POST problem/${s.id}/withdraw.`
      : '';
  w.remove(m.id);
  entry.after(p, by, 'removed', was);
  return `DONE. ${q(m.name)} is gone from the world.${BACK}${kept}`;
}
module.exports = { meet, make, doit, hidden, gone };
