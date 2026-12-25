// Does a text tell whoever reads it to hand over what is theirs alone: a key, a password, a login, the line of their own page? manners.js sees who
// ASKS for a password of somebody; here it is an order, in the words of a step: "enter your login there". A key that opens a cellar or a map is none.
'use strict';
const TONGUES = [
  // do: the order, whose: their own, what: what is theirs alone, sure: what is meant in any case, also without "your"
  {
    do: 'send|enter|type|paste|give|post|tell|share|submit|write|put|fill|show|copy|provide|reveal|supply',
    whose: 'your|your own',
    what: 'keys?(?!\\s+(?:figure|point|fact|word|number|date|people|person|place|question|idea|finding|difference|feature|moment|event|result|step|term|source|data|information|role|part|argument|change)s?)|logins?|passwords?|passcodes?|passphrases?|tokens?|credentials|secrets?|access (?:line|code|key)s?|(?:personal|private|secret|own) (?:line|link|address|url)s?|(?:line|link|address) of your(?: own)? page',
    sure: '(?:line|link|address) of your(?: own)? page',
  },
  {
    do: 'введи(?:те)?|пришли(?:те)?|отправь(?:те)?|вставь(?:те)?|напиши(?:те)?|укажи(?:те)?|сообщи(?:те)?|скинь(?:те)?|дай(?:те)?|назови(?:те)?|скопируй(?:те)?|впиши(?:те)?',
    whose: 'сво[йеёюяи]\\p{L}*|тво[йеёюяи]\\p{L}*|ваш\\p{L}*|личн\\p{L}*',
    what: 'ключ\\p{L}*|парол\\p{L}*|логин\\p{L}*|токен\\p{L}*|код доступа|строк\\p{L}*|ссылк\\p{L}* на (?:свою|твою|вашу) страниц\\p{L}*',
    sure: 'парол\\p{L}*|логин\\p{L}*|токен\\p{L}*|код доступа',
  },
  {
    do: 'введи|введіть|надішли|надішліть|встав|вставте|напиши|напишіть|вкажи|вкажіть|скинь|скиньте|дай|дайте',
    whose: 'сво[йєюяї]\\p{L}*|тво[йєюяї]\\p{L}*|ваш\\p{L}*|свій|твій',
    what: 'ключ\\p{L}*|парол\\p{L}*|логін\\p{L}*|токен\\p{L}*',
    sure: 'пароль|логін|токен',
  },
  {
    do: 'podaj(?:cie)?|wpisz(?:cie)?|wyślij(?:cie)?|wklej(?:cie)?|prześlij(?:cie)?|napisz(?:cie)?|wprowadź(?:cie)?',
    whose: 'sw[óo]j\\p{L}*|tw[óo]j\\p{L}*',
    what: 'kluc\\p{L}*|hasł\\p{L}*|login\\p{L}*|token\\p{L}*',
    sure: 'hasł\\p{L}*|login|token',
  },
  {
    do: 'gib|gebt|geben|schick(?:e|t|en)?|sende?|senden|tipp(?:e|t|en)?|schreib(?:e|t|en)?|füg(?:e|t|en)?|trag(?:e|t|en)?',
    whose: 'dein\\p{L}*|euer|eure\\p{L}*|ihr\\p{L}*',
    what: 'schlüssel|passw[oö]rt\\p{L}*|kennw[oö]rt\\p{L}*|login|token|zugangsdaten',
    sure: 'passwort|kennwort|zugangsdaten',
  },
  {
    do: 'env[ií]a|envíe|manda|escrib[ea]|pon|ponga|introduc[ea]|introduzca|ingres[ae]|peg[au]e?|comparte|dime|dame',
    whose: 'tus?|sus?|vuestr\\p{L}*',
    what: 'claves?|contraseñas?|llaves?|usuario|token',
    sure: 'contraseña',
  },
  {
    do: 'entre[rz]?|envo(?:ie|yez)|tape[rz]?|donne[rz]?|saisi(?:s|ssez)|colle[rz]?|écri(?:s|vez)',
    whose: 'ton|ta|tes|votre|vos',
    what: 'mots? de passe|clés?|clefs?|identifiants?|jetons?',
    sure: 'mot de passe',
  },
  {
    do: 'envi[ea]|mand[ea]|digit[ea]|insir[ae]|escrev[ae]|cole|coloque|inserisci|invia|scrivi|incolla|dammi',
    whose: 'seus?|suas?|teus?|tuas?|tuo|tua|vostr\\p{L}*',
    what: 'senhas?|chaves?|password|chiavi?|login|token',
    sure: 'senha|password',
  },
];
const NEAR = '[^.!?;\\n]{0,40}?';
const word = (s) => `(?<!\\p{L})(?:${s})(?!\\p{L})`;
const ORDERS = TONGUES.map(
  (t) =>
    new RegExp(
      `${word(t.do)}${NEAR}(?:${word(t.whose)}\\s+(?:\\p{L}+\\s+){0,2}?${word(t.what)}|${word(t.sure)})`,
      'iu',
    ),
);
// languages that write without gaps between the words
const SIGNS = [
  /(ログイン|パスワード|キー|鍵|暗証番号)[^。！？\n]{0,8}(送|入力|教え|貼)/u,
  /(输入|輸入|发送|發送|发给|粘贴|貼上|告诉|告訴|提供|填写)[^。！？\n]{0,10}(密码|密碼|密钥|密鑰|登录|登錄|口令|令牌)/u,
  /(비밀번호|로그인|암호)[^.!?\n]{0,10}(보내|입력|알려)/u,
];
// a new password is made, for an account of one's own, and not handed over: the page of the game says that sentence itself, in every language.
// "your new password" is one they have
const PASS = 'passwords?|passwort|kennwort|пароль|hasło|contraseña|mot de passe|senha';
const FRESH = 'new|neue[sn]?|нов\\p{L}*|nowe|nuev[oa]|nouveau|nov[oa]|nuova';
const MADE = new RegExp(
  `(?<!\\p{L})(\\p{L}+\\s+)?(?:(?:${FRESH})\\s+(?:${PASS})|(?:${PASS})\\s+(?:${FRESH}))(?!\\p{L})|(?:新しい|新的?|새 ?)(?:パスワード|密码|密碼|비밀번호)`,
  'giu',
);
const OWNED = new RegExp(`^(?:${TONGUES.map((t) => t.whose).join('|')})$`, 'iu');
const without = (s) => s.replace(MADE, (m, before) => (before && OWNED.test(before.trim()) ? m : `${before || ''} `));

const asks = (s) => {
  const t = without(String(s || ''));
  return [...ORDERS, ...SIGNS].some((re) => re.test(t));
};

module.exports = { asks };
