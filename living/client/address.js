// The address of a link that somebody sends to others: the button "Share" and the links on the cards of problems and tasks make it here, so none of them
// forgets the language. Nothing of the page is touched while this file is read, so that the checks can read it too.

// what: the part of the address that says which thing, as doors/head.js reads it. s: what kind of link brought somebody, for our own sums (stats.js).
// hl: the language of the preview only; whoever opens the link keeps their own
function address(what, kind) {
  const hl = document.documentElement.lang;
  return `${location.origin}/world/?${what}&s=${kind}${hl === 'ru' ? '&hl=ru' : ''}`;
}
export { address };
