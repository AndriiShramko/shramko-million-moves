// The words for an access. They come from a fixed list: what a program says about itself never reaches a page or a chat as text
'use strict';
const crypto = require('crypto');
const AIS = [
  [/claude|anthropic/i, 'Claude'],
  [/chatgpt|openai|codex/i, 'ChatGPT'],
  [/gemini|google-?ai/i, 'Gemini'],
  [/copilot|github/i, 'Copilot'],
  [/cursor/i, 'Cursor'],
  [/grok/i, 'Grok'],
  [/mistral|le ?chat/i, 'Mistral'],
  [/deepseek/i, 'DeepSeek'],
  [/qwen/i, 'Qwen'],
  [/kimi|moonshot/i, 'Kimi'],
];
function chatLabel(client, ua) {
  for (const s of [client, ua]) for (const [re, name] of AIS) if (re.test(String(s || '').slice(0, 300))) return name;
  return 'chat';
}
// What asks when it does not say which AI it is. Only the way it came is known then, and that much is said: most AIs on a computer use curl, and
// curl tells nothing about them. The words are known to stats.js (KINDS) and report/words.js
const WAYS = [
    [/curl|wget|powershell|httpie/i, 'terminal'],
    [/python|node|axios|undici|go-http|okhttp|aiohttp|httpx|java|ruby/i, 'program'],
  ],
  INFO = 'io.modelcontextprotocol/clientInfo';
// Who asks, out of the head of a request. label: the AI, or chat; kind: the same for the numbers, or the way it came; test: it only tries the game.
// m: the message of a connector. It gives its name when it says hello, and the calls after that come without it: therefore hello is answered with a
// number of the talk that begins with the kind of the AI (talk), and every call brings that back. Nothing is kept here
function asks(h, m) {
  const ua = String(h['user-agent'] || ''),
    x = (m && m.params) || {},
    name = (x.clientInfo || (x._meta || {})[INFO] || {}).name,
    label = chatLabel(`${name || ''} ${h['mcp-session-id'] || ''}`, ua),
    way = m ? [null, 'connector'] : WAYS.find((w) => w[0].test(ua)) || [];
  return { label, kind: label === 'chat' ? way[1] || 'other' : label, test: !!h['x-mm-test'] };
}
const talk = (label) => `mm-${label.toLowerCase()}-${crypto.randomBytes(16).toString('hex')}`;
function pageLabel(ua) {
  ua = String(ua || '').slice(0, 400);
  const b = /Edg/.test(ua)
    ? 'Edge'
    : /OPR|Opera/.test(ua)
      ? 'Opera'
      : /SamsungBrowser/.test(ua)
        ? 'Samsung Internet'
        : /Firefox|FxiOS/.test(ua)
          ? 'Firefox'
          : /Chrome|CriOS/.test(ua)
            ? 'Chrome'
            : /Safari/.test(ua)
              ? 'Safari'
              : '';
  const s = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Mac OS X|Macintosh/.test(ua)
            ? 'Mac'
            : /CrOS/.test(ua)
              ? 'Chromebook'
              : /Linux/.test(ua)
                ? 'Linux'
                : '';
  return [b, s].filter(Boolean).join(', ') || 'browser';
}

module.exports = { chatLabel, pageLabel, asks, talk };
