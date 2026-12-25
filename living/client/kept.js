// Where the settings of a pilot live: in this browser at once, and with the player of the world when there is one, so that another browser or
// a cleared one has them too (server/pilots.js). What belongs to this one computer stays here: how the drone is steered, the last radio.
//
//   const K = window.MMKept({ set, me, get, post, other })
//   set  the object with the settings, filled from this browser at once       me()  the player of this page, or null
//   K.keep()   something has changed       K.join()   asks what the player has; other() is called when the settings are other ones now
//   K.any      somebody has already set something here
(function () {
  'use strict';
  const list = (v) => (Array.isArray(v) ? v.filter((e) => e && typeof e.name === 'string') : []);
  const HERE = ['by', 'last', 'of', 'n', 'dirty'],
    WAIT_MS = 1500,
    KEY = 'mmFly';

  window.MMKept = function ({ set, me, get, post, other }) {
    let timer = 0,
      joining = null,
      any = false;
    try {
      any = !!localStorage[KEY];
      Object.assign(set, JSON.parse(localStorage[KEY] || '{}'));
    } catch (e) {
      /* a page that keeps nothing flies as well */
    }

    const write = () => {
      try {
        localStorage[KEY] = JSON.stringify(set);
      } catch (e) {
        /* the same */
      }
    };
    const player = () => {
      const m = me();
      return m && m.id && !m.guest ? m.id : '';
    };
    const shared = () => Object.fromEntries(Object.entries(set).filter(([k]) => !HERE.includes(k)));

    async function send() {
      const id = player();
      if (!id || set.of !== id || !set.dirty) return;
      set.dirty = false;
      try {
        const r = await post('pilot', { set: shared() });
        set.n = r.n || set.n;
      } catch (e) {
        set.dirty = true;
      }
      write();
    }
    function keep() {
      set.dirty = any = true;
      write();
      clearTimeout(timer);
      timer = setTimeout(send, WAIT_MS);
    }
    // what was made by hand in this browser before the player was known is not lost: measured radios and own profiles are put together
    function take(r, first) {
      const mine = { radios: set.profiles || {}, saved: list(set.saved) };
      for (const k of Object.keys(set)) if (!HERE.includes(k) && !(k in r.set)) delete set[k];
      for (const k of Object.keys(r.set)) if (!HERE.includes(k)) set[k] = r.set[k];
      set.dirty = false;
      if (!first) return;
      const radios = Object.assign({}, mine.radios, set.profiles),
        names = list(set.saved).map((e) => e.name);
      const more = mine.saved.filter((e) => !names.includes(e.name));
      set.dirty = more.length > 0 || Object.keys(radios).length > Object.keys(set.profiles || {}).length;
      set.profiles = radios;
      set.saved = [...list(set.saved), ...more];
    }
    // a browser that meets this player for the first time takes the settings of the player; later the newest change counts
    async function ask() {
      const id = player();
      if (!id) return;
      let r;
      try {
        r = await get('pilot');
      } catch (e) {
        return;
      }
      const first = set.of !== id,
        theirs = r.n > 0 && r.set && (first || (r.n > (set.n || 0) && !set.dirty));
      if (theirs) take(r, first);
      else if (!r.n) set.dirty = any;
      set.of = id;
      set.n = r.n;
      write();
      if (set.dirty) send();
      if (theirs) other();
    }
    const join = () =>
      joining ||
      (joining = ask().finally(() => {
        joining = null;
      }));
    return {
      keep,
      join,
      get any() {
        return any;
      },
    };
  };
})();
