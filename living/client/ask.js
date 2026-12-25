// The one card that asks before something large comes from another server: models (models.js) and real places (scan-ask.js). There is only one, so two
// questions never lie on top of each other: who comes second is asked when the first one has an answer.
const card = document.createElement('section');
card.id = 'load-ask';
card.hidden = true;
document.body.append(card);
let of = '';

// key: whose question it is. o: { title, words: lines of text, yes, no: what stands on the buttons, sure(), never() }. Gives false while another one stands
function ask(key, o) {
  if (!card.hidden) return of === key;
  const piece = (t, k) => Object.assign(document.createElement(k || 'p'), { textContent: t }),
    button = (t, hot, f) => {
      const b = piece(t, 'button');
      b.type = 'button';
      b.className = hot ? 'big hot' : 'big';
      b.onclick = () => {
        card.hidden = true;
        f();
      };
      return b;
    },
    row = piece('', 'div');
  row.className = 'row';
  row.append(button(o.yes, true, o.sure), button(o.no, false, o.never));
  of = key;
  card.replaceChildren(piece(o.title, 'b'), ...o.words.map((t) => piece(t)), row);
  card.hidden = false;
  return true;
}
// the question is not needed any more
function unask(key) {
  if (of === key) card.hidden = true;
}
const asking = (key) => !card.hidden && of === key;

export { ask, asking, unask };
