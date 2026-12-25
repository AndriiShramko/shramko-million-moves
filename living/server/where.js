// Where this server lies: the folder of the world, the port, the address that people see, the files of the page
'use strict';
const path = require('path');
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data'),
  PORT = Number(process.env.PORT || 8091),
  PUBLIC = (process.env.PUBLIC_URL || 'http://localhost:' + PORT).replace(/\/$/, ''),
  REPO = 'https://github.com/AndriiShramko/shramko-million-moves';
const CLIENT = process.env.CLIENT_DIR || path.join(__dirname, '..', 'client'),
  SEED = path.join(__dirname, '..', 'seed');
module.exports = { DATA, PORT, PUBLIC, REPO, CLIENT, SEED };
