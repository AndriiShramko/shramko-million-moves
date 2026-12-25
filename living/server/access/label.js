// The words for an access. They come from a fixed list: what a program says about itself never reaches a page or a chat as text
'use strict';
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

module.exports = { chatLabel, pageLabel };
