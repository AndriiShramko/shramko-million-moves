// The room on the screen: what covers the world, where a card and the news may stand, and where no text may be.
import { $ } from './quiet-state.js';

// the places that are covered, for the texts
let blocks = [];
const COVER = [
  'inner',
  'brand',
  'me',
  'busy',
  'took',
  'bell',
  'news',
  'toast',
  'en-bar',
  'hint',
  'dig',
  'ai',
  'wb',
  'fly',
  'race',
  'ride',
  'rc-door',
  'off',
  'follow',
  'en-mine',
  'lv-up',
  'lv-n',
  'lv-dn',
  'lv-sky',
  'snd',
  'card',
  'panel',
  'worlds',
  'give',
  'langs',
  'hangar',
];
// nothing covers anything: a card ends below the lines at the top, the news of a phone begin below them, and the hint waits while something is open
function room() {
  const top = $('top').getBoundingClientRect().bottom,
    phone = innerWidth <= 720,
    box = $('card'),
    open = ['card', 'panel', 'worlds', 'news', 'give', 'langs', 'hangar'].some((id) => $(id) && !$(id).hidden);
  document.body.classList.toggle('open', open);
  document.body.classList.toggle('carded', !box.hidden);
  $('feed').style.top = phone ? top + 8 + 'px' : '';
  if (!box.hidden)
    box.style.maxHeight =
      Math.round(
        Math.max(
          150,
          Math.min(
            phone ? innerHeight * 0.66 : innerHeight,
            innerHeight - top - 10 - (parseFloat(getComputedStyle(box).bottom) || 0),
          ),
        ),
      ) + 'px';
}
function under() {
  room();
  blocks = [];
  const add = (e) => {
    if (!e || e.hidden || (e.id === 'toast' && !e.classList.contains('on'))) return;
    const b = e.getBoundingClientRect();
    if (b.width > 1 && b.height > 1) blocks.push({ x: b.left, y: b.top, w: b.width, h: b.height });
  };
  for (const id of COVER) add($(id));
  for (const e of $('feed').children) add(e);
}
const readyRoom = () => {
  addEventListener('resize', () => room());
};

export { blocks, COVER, readyRoom, room, under };
