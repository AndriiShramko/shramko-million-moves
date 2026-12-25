// The files of the game as they run here, for a change that says which lines it takes the place of. Only what lies in the page, the server and the seeds, never the data
'use strict';
const fs = require('fs'),
  path = require('path');
const { CLIENT, SEED } = require('./where.js');
const spot = (f) => {
  const m = /^living\/(client|server|seed)(?:\/([\w./-]+))?$/.exec(f);
  return !m || f.includes('..') || /^(data|node_modules)(\/|$)/.test(m[2] || '')
    ? ''
    : path.join({ client: CLIENT, server: __dirname, seed: SEED }[m[1]], m[2] || '');
};
// null: there is no such file here
const ownText = (f) => {
    try {
      return spot(f) ? fs.readFileSync(spot(f), 'utf8') : null;
    } catch (e) {
      return null;
    }
  },
  ownNames = (d) => {
    try {
      return spot(d) ? fs.readdirSync(spot(d)) : null;
    } catch (e) {
      return null;
    }
  };
module.exports = { ownText, ownNames };
