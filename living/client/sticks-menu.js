// The sticks of a radio as the mouse of a window, for a pilot who has goggles on and no mouse in the hand. The same movements as in the menu
// of Betaflight, which pilots know: pitch goes up and down, roll to the right is yes, roll to the left is back. With the motors off, yaw to
// the left together with pitch forward opens the window.
//
//   const M = window.MMSticksMenu({ sticks, box, back, open, idle })
//   sticks()   { roll, pitch, yaw, throttle } from -1 to 1, or null: no radio
//   box()      the open window, or null: nothing is open
//   back()     one step back or out of the window       open()   open the window       idle()   may the gesture open it now
//   M.step()   some twenty times a second
(function () {
  'use strict';
  const PUSH = 0.6,
    REST = 0.3,
    FIRST_MS = 450,
    NEXT_MS = 170,
    HOLD_MS = 500,
    CONTROLS = 'button, select, input, textarea, summary, a[href]';

  window.MMSticksMenu = function ({ sticks, box, back, open, idle }) {
    let was = null,
      place = 0,
      freed = false,
      held = '',
      repeatAt = 0,
      gesture = 0;

    const seen = (e) => !e.disabled && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const list = (into) => [...into.querySelectorAll(CONTROLS)].filter(seen);
    const slides = (e) => e.matches('input[type=range], input[type=number], select');

    // a press may draw the window anew: the mark stays where it was
    const marked = (into) => {
      const e = into.querySelector('.stick-on');
      if (e) return e;
      const all = list(into),
        n = all[Math.min(place, all.length - 1)];
      if (n) mark(n);
      return n || null;
    };
    function mark(e) {
      for (const o of document.querySelectorAll('.stick-on')) o.classList.remove('stick-on');
      e.classList.add('stick-on');
      e.focus({ preventScroll: true });
      e.scrollIntoView({ block: 'center' });
    }
    function move(into, by) {
      const all = list(into);
      place = Math.max(0, Math.min(all.length - 1, all.indexOf(marked(into)) + by));
      if (all.length) mark(all[place]);
    }
    // a number or a list goes one step on, as with the arrow keys
    function change(e, by) {
      if (e.matches('select')) {
        const i = e.selectedIndex + by;
        if (i < 0 || i >= e.options.length) return;
        e.selectedIndex = i;
      } else if (by > 0) e.stepUp();
      else e.stepDown();
      e.dispatchEvent(new Event('input', { bubbles: true }));
      e.dispatchEvent(new Event('change', { bubbles: true }));
    }
    function act(into, dir) {
      if (dir === 'up') return move(into, -1);
      if (dir === 'down') return move(into, 1);
      const e = marked(into);
      if (e && slides(e)) return change(e, dir === 'right' ? 1 : -1);
      if (dir === 'left') return back();
      if (e) e.click();
    }

    function step() {
      const s = sticks(),
        into = box(),
        now = performance.now();
      if (!s) return;
      if (!into) {
        was = null;
        freed = false;
        const asks = idle() && s.yaw < -PUSH && s.pitch > PUSH;
        if (!asks) gesture = 0;
        else if (!gesture) gesture = now;
        else if (now - gesture > HOLD_MS) {
          gesture = 0;
          open();
        }
        return;
      }
      // a window that has just come: the sticks are let go first, so that the movement which opened it presses nothing
      if (into !== was) {
        was = into;
        freed = false;
        place = 0;
      }
      const still = Math.abs(s.roll) < REST && Math.abs(s.pitch) < REST;
      if (still) {
        held = '';
        freed = true;
        marked(into);
        return;
      }
      if (!freed) return;
      const [v, more, less] =
        Math.abs(s.pitch) >= Math.abs(s.roll) ? [s.pitch, 'up', 'down'] : [s.roll, 'right', 'left'];
      const dir = v > PUSH ? more : v < -PUSH ? less : '';
      if (!dir) return;
      const again = dir === held;
      if (again && now < repeatAt) return;
      const on = marked(into);
      // yes and back count once for one push
      if (again && dir !== 'up' && dir !== 'down' && !(on && slides(on))) return;
      held = dir;
      repeatAt = now + (again ? NEXT_MS : FIRST_MS);
      act(into, dir);
    }
    return { step };
  };
})();
