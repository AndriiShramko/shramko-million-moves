'use strict';
// When a race starts for everybody together. The page and the server read the same file, so the button over the start and the judge name the same moment.
// d: { at: the first start in ms, every: minutes, zone: the name of a time zone }. With a zone the start keeps its hour on the clocks there, also over summer time.
(function (root) {
  const DAY = 864e5,
    MIN = 6e4,
    NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
    fmt = new Map(),
    said = new WeakMap();
  // what the clocks of a zone show at a moment, as if it were UTC
  const wall = (zone, t) => {
    let f = fmt.get(zone);
    if (!f) {
      f = new Intl.DateTimeFormat('en-US', {
        timeZone: zone,
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
      });
      if (fmt.size > 500) fmt.clear();
      fmt.set(zone, f);
    }
    const p = {};
    for (const e of f.formatToParts(t)) p[e.type] = +e.value;
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  };
  // the moment at which the clocks of a zone show w. The hour that a night in spring leaves out is taken an hour beside it
  const moment = (zone, w) => {
    let t = w;
    for (let i = 0; i < 3; i++) {
      const d = w - wall(zone, t);
      if (!d) break;
      t += d;
    }
    return t;
  };
  const known = (zone) => {
    try {
      wall(zone, 0);
      return true;
    } catch (e) {
      return false;
    }
  };
  // the next common start at t or after it; 0: the maker has set none, or it is over
  function next(d, t) {
    const { at = 0, every = 0, zone } = d;
    if (!at && !every) return 0;
    if (!every) return at >= t ? at : 0;
    if (t <= at) return at;
    const e = every * MIN;
    if (!zone || every % 1440) return at + Math.ceil((t - at) / e) * e;
    const s = said.get(d);
    if (s && t > s[0] && t <= s[1]) return s[1];
    const w = wall(zone, at);
    let n = Math.max(0, Math.floor((t - at) / e) - 1),
      was = moment(zone, w + n * e),
      r = was;
    while (r < t) {
      was = r;
      r = moment(zone, w + ++n * e);
    }
    if (r > was) said.set(d, [was, r]);
    return r;
  }
  // what the AI of the maker wrote: at: '2027-01-05T18:00+01:00' (once), '18:00' (every day), 'friday 18:00' (every week); every: minutes, 'day' or 'week'; zone: 'Europe/Warsaw'
  function read(r, note) {
    const o = { at: 0, every: 0, zone: '' },
      z = typeof r.zone === 'string' ? r.zone.trim().slice(0, 40) : '';
    if (z) {
      if (/^[A-Za-z][\w+/-]*$/.test(z) && known(z)) o.zone = z;
      else
        note('the time zone was not understood: write its name, zone: "Europe/Warsaw". The start is in UTC until then');
    }
    const ev = r.every,
      word = typeof ev === 'string' ? ev.trim().toLowerCase() : '';
    if (/^(every )?(day|daily)$/.test(word)) o.every = 1440;
    else if (/^(every )?(week|weekly)$/.test(word)) o.every = 10080;
    else if (ev !== undefined && ev !== null && ev !== false) {
      const n = Math.round(Number(ev));
      if (Number.isFinite(n) && n >= 1) o.every = Math.min(n, 10080);
      else if (ev !== 0) note('every was not understood: it is a number of minutes, "day" or "week"');
    }
    if (r.at === undefined || r.at === null || r.at === false || r.at === '') return o;
    const s = String(r.at).trim().slice(0, 40),
      c = /^(?:(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?,?\s+)?(\d{1,2}):(\d\d)$/i.exec(s),
      put = (w) => (o.zone ? moment(o.zone, w) : w);
    if (c && +c[2] < 24 && +c[3] < 60) {
      // an hour of the clock comes again: every day, or with the name of a day every week. It counts from the first full week of 2026
      const day = c[1] ? NAMES.indexOf(c[1].slice(0, 3).toLowerCase()) : 0;
      o.at = put(Date.UTC(2026, 0, 4 + day, +c[2], +c[3]));
      if (c[1]) o.every = 10080;
      else if (o.every !== 1440) {
        if (o.every === 10080)
          note('a start every week needs the day as well: at: "friday 18:00". It is every day now');
        o.every = 1440;
      }
      if (!o.zone)
        note(
          `${c[2]}:${c[3]} is read as UTC. Say where the player lives, zone: "Europe/Warsaw", and it is ${c[2]}:${c[3]} on their clock, in summer and in winter`,
        );
      return o;
    }
    const bare = /^\d{4}-\d\d-\d\d([T ]\d{1,2}:\d\d(:\d\d)?)?$/.test(s),
      t =
        typeof r.at === 'number'
          ? r.at
          : Date.parse(bare ? s.replace(' ', 'T').replace(/T(\d):/, 'T0$1:') + (s.length > 10 ? 'Z' : '') : s);
    if (!Number.isFinite(t) || t <= 0 || t > 4e12) {
      note(
        'the time of the start was not understood. Once: at: "2027-01-05T18:00+01:00". Every day: at: "18:00", zone: "Europe/Warsaw". Every week: at: "friday 18:00" with the zone. Every half an hour: every: 30',
      );
      return o;
    }
    o.at = bare ? put(t) : t;
    if (bare && !o.zone)
      note(
        'the time of the start is read as UTC: say zone: "Europe/Warsaw", where the player lives, or write the offset, +01:00',
      );
    return o;
  }
  // for the chat of its maker
  function told(d, t) {
    const n = next(d, t);
    if (!d.every && !d.at) return '';
    if (!n) return 'the common start is over: give it a new time with at';
    const two = (v) => String(v).padStart(2, '0'),
      W = new Date(d.zone ? wall(d.zone, n) : n),
      clock = `${two(W.getUTCHours())}:${two(W.getUTCMinutes())}`,
      where = d.zone || 'UTC',
      left = Math.round((n - t) / MIN);
    return (
      (d.every && d.every % 1440 === 0
        ? `a common start every ${d.every === 1440 ? 'day' : d.every === 10080 ? ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][W.getUTCDay()] : d.every / 1440 + ' days'} at ${clock} (${where}), the next one`
        : d.every
          ? `a common start every ${d.every} minutes, the next one`
          : `a common start`) +
      ` at ${new Date(n).toISOString().slice(0, 16)}Z, in ${left < 120 ? left + ' minutes' : left < 2880 ? Math.round(left / 60) + ' hours' : Math.round(left / 1440) + ' days'}`
    );
  }
  const API = { next, read, told, wall, moment };
  if (typeof module === 'object' && module.exports) module.exports = API;
  else root.MMStarts = API;
})(typeof self === 'undefined' ? this : self);
