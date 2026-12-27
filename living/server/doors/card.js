// The card of the connector (MCP Server Card, SEP-2127), at /mcp/server-card: what a program reads before it connects. The server that runs answers it,
// so its version is always the one that the connector says at its first word (mcp.js). The site takes the same words for its other cards
'use strict';
const { PUBLIC, REPO } = require('../where.js'),
  { NAME } = require('./tools.js'),
  { HEAD } = require('./answer.js');
const CARD = {
  name: 'io.github.AndriiShramko/million-moves', // the name in the official MCP registry, the same as in site/content/facts.json
  title: NAME,
  description: 'One shared 3D world that people build by talking to their own AI. Free, no sign-up.',
};
// a picture for the lists of connectors: square, and made by the build of the site out of the same drawing as its favicon
const ICONS = [
  { src: `${PUBLIC}/icon-512.png`, mimeType: 'image/png', sizes: ['512x512'] },
  { src: `${PUBLIC}/favicon.svg`, mimeType: 'image/svg+xml', sizes: ['any'] },
];
// what the connector says of itself at its first word (mcp.js)
const about = (version) => ({
  name: CARD.title,
  title: CARD.title,
  version,
  description: CARD.description,
  websiteUrl: `${PUBLIC}/`,
  icons: ICONS,
});
const card = (version) => ({
  $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
  name: CARD.name,
  version,
  title: CARD.title,
  description: CARD.description,
  websiteUrl: `${PUBLIC}/`,
  repository: { url: REPO, source: 'github' },
  icons: ICONS,
  remotes: [{ type: 'streamable-http', url: `${PUBLIC}/mcp`, supportedProtocolVersions: ['2025-06-18'] }],
});
// every site may read it, and it is kept for a minute only: after a release the next one is the new one
function show(res, version) {
  res.writeHead(200, {
    ...HEAD,
    'Content-Type': 'application/mcp-server-card+json',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'public, max-age=60',
  });
  res.end(JSON.stringify(card(version), null, 2) + '\n');
}
module.exports = { CARD, ICONS, about, card, show };
