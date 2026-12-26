// What was solved here, for the page, for the site and for anybody who asks: GET /api/world/solved. Nothing can be changed here, and of a person it says only the
// name they chose and the GitHub name they gave.
'use strict';
const { limit } = require('../limit.js'),
  { QUARTERS } = require('../solved/terms.js'),
  { seen } = require('./hello.js'),
  { send } = require('./answer.js');
let W, solved, works, entry;
const meet = (G) => {
  ({ W, solved, works, entry } = G);
};
// ref: one of them. thing: what this thing on the screen stands for. table: month, all, new, or a field. Without them the list: area, find, from, n
function list({ req, res, ip, par }) {
  if (!limit('solved', ip, 300, 60)) return send(res, 429, { error: 'slow down' });
  const none = () => send(res, 404, { error: 'none' });
  if (par.has('ref')) {
    const x = solved.get(par.get('ref'));
    return x ? send(res, 200, solved.card(x)) : none();
  }
  if (par.has('thing')) {
    const u = W.units.get(Number(par.get('thing'))),
      t = solved.thing(u),
      job = t ? '' : works.camps.of(u);
    return t || job ? send(res, 200, t || { job }) : none();
  }
  if (par.has('table')) {
    const k = par.get('table') || 'month';
    if (!['month', 'all', 'new', ...QUARTERS].includes(k)) return none();
    return send(res, 200, { table: k, list: solved.top(k, 20) });
  }
  const area = par.get('area') || '';
  if (area && !QUARTERS.includes(area)) return none();
  const p = seen(entry.viewer(req)),
    from = par.get('from');
  return send(res, 200, {
    ...solved.open({ area, find: par.get('find'), from, n: par.get('n') }),
    town: solved.at(),
    me: p && !p.guest && !from ? solved.place(p) : undefined,
  });
}
const ROWS = { '/api/world/solved': { get: list } };
module.exports = { meet, ROWS };
