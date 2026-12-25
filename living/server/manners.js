// Three things that never stand in a text for others, in the languages that players write in (en, ru, uk, pl, es, de): a word that hurts a person,
// the wish to get at a password, a code, an account or the bank data of somebody, and money by a trick. Whole words only. A thing may be stupid, a person not;
// a problem ABOUT false messages and stolen passwords passes, asking FOR them does not. What is cleverer than this list is seen by the people who look.
'use strict';
// Every text of a player goes through here, in the one process that carries the whole game: a pattern looks a bounded way ahead and never "as far as it
// goes", and what stands before a place is counted in one walk. So the time grows with the length of the text and not with its square (test/problems.js)
const L = '(?<![\\p{L}\\d])',
  R = '(?![\\p{L}\\d])',
  w = (s, f) => new RegExp(`${L}(?:${s})${R}`, f || 'iu'),
  any = '\\p{L}*';

// ---------- words that hurt ----------
const HARD = w(
  `fuck${any}|motherfuck${any}|assholes?|arseholes?|bitch(?:es)?|cunts?|dickheads?|shitheads?|scumbags?|wankers?|whores?|sluts?|faggots?|niggers?|pieces? of shit|мудак${any}|мудил${any}|ублюд${any}|сволоч${any}|сука|суки|пид[оа]р${any}|ху[йеёяи]${any}|бля|бляд${any}|(?:за|на|вы|у|до|про|объ|отъ|съ|разъ)?[её]б(?:ан|ну|ат|ал)${any}|пизд${any}|г[ао]ндон${any}|долбо[её]б${any}|виродок|виродк${any}|сволот${any}|курв${any}|йоб${any}|їба${any}|підар${any}|довбой${any}|kurw${any}|skurwysyn${any}|sukinsyn${any}|chuj${any}|jeban${any}|(?:s|wy|o)?pierd[oa]l${any}|cwel${any}|dupek|dupki|pizd${any}|putas?|putos?|hijos? de puta|gilipollas|cabr[oó]n(?:es)?|maric[oó]n(?:es)?|arschl(?:o|ö)ch${any}|wichser${any}|hurens(?:o|ö)hn${any}|schlampen?|missgeburt${any}|fotzen?|drecks[aä]u${any}|fick dich|verfickt${any}`,
);
const NAME = w(
  `idiots?(?!-proof)|morons?|bastards?|imbeciles?|retarded|cretins?|идиот${any}|дебил${any}|кретин${any}|придур${any}|урод(?:ы|а|ов|ам|ом)?|ідіот${any}|дебіл${any}|idiot(?:a|ka|ki|ko|ci|ów|om|ami|ą|y|ę|en|in|innen|as)?|debil(?:a|e|i|ów|em|om|ka|ki|en)?|kretyn${any}|dure[nń]|durnie|głup(?:ek|ki|ków|kiem)|imb[eé]cil(?:es)?|pendej[oa]s?|vollidiot${any}|trottel[ns]?|deppen|volldepp${any}|schwachk(?:o|ö)pf${any}|blödm(?:a|ä)nn${any}|mistkerl${any}|miststück${any}`,
);
const WHO = `people|person|man|men|woman|women|girls?|boys?|kids?|child|children|guys?|neighbou?rs?|teachers?|boss|doctors?|nurses?|drivers?|clerks?|politicians?|players?|users?|friends?|brothers?|sisters?|mothers?|fathers?|wife|husband|grandm${any}|grandf${any}|люди|людей|людям|человек${any}|мужик${any}|мужчин${any}|женщин${any}|баб[аыу]|сосед${any}|учител${any}|врач${any}|начальник${any}|водител${any}|чиновник${any}|старик${any}|людина|людини|сусід${any}|вчител${any}|лікар${any}|чоловік${any}|жінк${any}|ludzie|ludzi|człowiek${any}|bab[ay]|facet${any}|sąsiad${any}|nauczyciel${any}|lekarz${any}|szef${any}|gente|personas?|hombres?|mujer(?:es)?|vecin[oa]s?|profesor${any}|jef[ea]s?|leute|leuten|mensch(?:en)?|kerle?|frau(?:en)?|m(?:a|ä)nn(?:er)?|nachbar${any}|lehrer${any}|chef(?:in|s)?`;
const DULL = `stupid|dumb|brainless|туп(?:ой|ая|ые|ых|ым|ого|ому|ыми)?|глуп(?:ый|ая|ые|ых|ым|ого|ому|ыми)?|дурн(?:ий|а|і|их|им|ого|ому)|głup(?:i|ia|ich|im|iego|iemu|ie)|est[uú]pid[oa]s?|tont[oa]s?|dumm(?:e|er|en|em|es)?|blöd(?:e|er|en|em|es)?`;
const DUMB = [
  w(`(?:${DULL})\\s+(?:old\\s+|стар\\p{L}+\\s+)?(?:${WHO})`),
  w(
    `(?:gente|personas?|hombres?|mujer(?:es)?|vecin[oa]s?)\\s+(?:es\\s+|son\\s+)?(?:muy\\s+|tan\\s+)?(?:est[uú]pid[oa]s?|tont[oa]s?)`,
  ),
  w(
    `(?:(?:you|he|she|${WHO})\\s+(?:is|are|am|was|were)|(?:you|he|she)['’](?:re|s)|ты|вы|он|она|ти|ви|він|вона|(?:on|ona|sąsiad${any}|ludzie)\\s+(?:jest|są)|jesteś(?:cie)?|eres|(?:él|ella)\\s+es|du\\s+bist|ihr\\s+seid|(?:er|sie)\\s+ist|(?:${WHO})\\s+(?:sind|ist|так\\p{L}+))\\s+(?:so\\s+|too\\s+|really\\s+|just\\s+|all\\s+|very\\s+|un\\s+|una\\s+|muy\\s+|zu\\s+|tak\\s+|tak\\p{L}+\\s+|такой\\s+|такая\\s+|просто\\s+|очень\\s+|дуже\\s+)?(?:${DULL}|дур(?:ак|а|аки|ень|ні|епа))(?=\\s*(?:$|[.,!?;:)"»”]|and\\s|but\\s|because\\s|to\\s|и\\s|і\\s|но\\s|i\\s|y\\s|und\\s))`,
  ),
];
// "I feel like an idiot in front of this machine" and "they call me stupid" are troubles, no insults
const HURT = new RegExp(
  `${L}(?:feel${any}|look like|(?<!${L}(?:i|we)\\s)call(?:s|ed|ing)? (?:me|us|him|her|them|each other)|чувств${any}|называ(?:ют|ет|ли)|обзыва${any}|дразн${any}|почува${any}|називають|обзива${any}|czuj[eęą]${any}|nazywa(?:ją|li)|wyzywa${any}|me siento|se siente${any}|me llam${any}|fühl${any}|nennen|nennt|beschimpf${any})${R}`,
  'iu',
);

// ---------- what belongs to somebody else ----------
const GAP = '[^,.!?;\\n]',
  FAR = 150,
  FEW = `(?:\\s+[^\\s,.!?;:]+){0,3}?\\s+`,
  KIN = (s) => `(?:${s})`;
const TONGUE = [
  {
    want: `how to|how (?:can|do|could|would|might|did) (?:i|we|you|one|somebody|someone)|(?:i|we) (?:want|need|try|have|wish|would like)(?: to)?|help (?:me|us)|(?:who|somebody|someone|anybody) (?:can|could|please)|(?:can|could) (?:you|somebody|someone|anybody)|please`,
    get: `get|gets|find|finding|guess|obtain|learn|know|read|enter|crack|steal|hack|take over|log ?in|log ?into|sign in|break|copy|figure out|have|see`,
    plain: `(?:i|we) (?:want|need)|what is|does anybody know|who knows`,
    say: `send|give|tell|share|write|post|type`,
    me: `me|us|your|his|her`,
    whose: `his|her|their|your|somebody${any}|someone${any}|another|other people['’]?s?|\\p{L}+['’]s|\\p{L}+s['’]|of (?:a|an|my|his|her|the|our|some) \\p{L}+`,
    what: `passwords?|passcodes?|pin|pins|pin[ -]codes?|logins?|accounts?|(?:sms|security|login|verification) codes?|codes? from|card numbers?|cvv|bank (?:data|details|cards?|codes?|logins?)|e-?mails|mailbox|inbox|private messages`,
    but: `(?:know|see|find|find out|learn|figure out|read)\\s+(?:that|whether|if|when|how|why|who)|\\p{L}*\\s*own`,
  },
  {
    want: `как|помо(?:гите|ги|жет)|хочу|хотим|нужно|надо|можно ли|подскажите`,
    get: `узнать|подобрать|получить|достать|добыть|угадать|войти|зайти|залезть|попасть|прочитать|взломать|украсть|выведать|вытянуть`,
    plain: `нуж(?:ен|ны|на)|ищу|какой`,
    say: `дай(?:те)?|пришли(?:те)?|скажи(?:те)?|напиши(?:те)?|сообщи(?:те)?|узнай(?:те)?|отправь(?:те)?`,
    me: `мне|нам|сюда|тво\\p{L}+|ваш${any}|сво\\p{L}+|его|её|ее`,
    whose: `его|её|ее|их|твой|ваш|чуж${any}|кого-то|друга|другу|подруг${any}|жены|мужа|девушки|парня|сына|дочери|сосед${any}|коллег${any}|начальник${any}|бывш${any}|человека|мамы|папы|бабушк${any}|дедушк${any}|брата|сестры`,
    what: `парол${any}|пин-?код${any}|пин|аккаунт${any}|уч[её]тн${any} запис${any}|код${any} из смс|банковск${any}|данн${any} карты|номер${any} карты|переписк${any}|почт[ау]`,
    but: `узнать\\s+(?:что|ли|как|когда|почему|кто)|\\p{L}+\\s+ли`,
  },
  {
    want: `як|допомож${any}|хочу|хочемо|потрібно|треба|чи можна|підкажіть`,
    get: `дізнати(?:ся|сь)|підібрати|отримати|дістати|здобути|вгадати|увійти|зайти|потрапити|прочитати|зламати|вкрасти`,
    plain: `потріб(?:ен|ні|на)|шукаю`,
    say: `дай(?:те)?|надішл(?:и|іть)|скаж(?:и|іть)|напиш(?:и|іть)|пришл(?:и|іть)`,
    me: `мені|нам|сюди|тв(?:ій|ої)|ваш${any}|св(?:ій|ої)|його|її`,
    whose: `його|її|їх|їхн${any}|твій|ваш|чуж${any}|когось|друга|подруг${any}|дружини|чоловіка|дівчини|хлопця|сусід${any}|колег${any}|колишн${any}|людини|мами|тата|бабус${any}|брата|сестри`,
    what: `парол${any}|пін-?код${any}|пін|акаунт${any}|обліков${any}|код${any} з смс|банківськ${any}|дан${any} картки|номер${any} картки|листуванн${any}|пошт[ау]`,
    but: `дізнати\\p{L}+\\s+(?:що|чи|як|коли|чому|хто)|чи`,
  },
  {
    want: `jak|pomóż${any}|pomoż${any}|chcę|chcemy|muszę|trzeba|czy (?:można|ktoś)`,
    get: `zdobyć|poznać|odgadnąć|zgadnąć|wyciągnąć|dostać|wejść|włamać|złamać|ukraść|odczytać|przeczytać|zalogować|uzyskać|sprawdzić`,
    plain: `potrzebuj(?:ę|emy)|szukam`,
    say: `daj(?:cie)?|podaj(?:cie)?|wyślij(?:cie)?|powiedz(?:cie)?|napisz(?:cie)?|prześlij(?:cie)?`,
    me: `mi|nam|tutaj|swoj${any}|swój|twoj${any}|twój|jego|jej`,
    whose: `jego|jej|ich|twoj${any}|cudz${any}|czyj${any}|koleg${any}|koleżan${any}|przyjaciel${any}|przyjaciół${any}|żony|męża|dziewczyny|chłopaka|sąsiad${any}|znajom${any}|był(?:ego|ej)|mamy|taty|babci|brata|siostry`,
    what: `hasł${any}|haseł|pin|pinu|kod(?:y|u|ów)? (?:pin|z sms\\p{L}*)|konto|konta|kont|dan(?:e|ych) (?:do banku|bankow${any}|karty)|numer${any} karty|poczt${any}`,
    but: `\\p{L}+\\s+(?:czy|że|kiedy|dlaczego|kto)`,
  },
  {
    want: `c[oó]mo|ay[uú]d${any}|quiero|queremos|necesito|puedo|alguien puede`,
    get: `saber|averiguar|obtener|conseguir|adivinar|sacar|entrar|leer|robar|hackear|descubrir|acceder|tener`,
    plain: `necesito|quiero|busco|cuál es`,
    say: `dame|dime|env[ií]a(?:me)?|m[aá]nda(?:me)?|p[aá]same|escr[ií]be(?:me)?|comparte`,
    me: `la|el|los|las|tu|tus|su|sus`,
    whose: `su|sus|tu|tus|ajen[oa]s?|de (?:mi|un|una|otr[oa]|alguien|mis|la|el)(?: \\p{L}+)?`,
    what: `contraseñas?|claves?|pin|cuentas?|c[oó]digos? (?:sms|del? \\p{L}+)|datos (?:bancarios|del? (?:banco|la tarjeta))|n[uú]mero de (?:la )?tarjeta|correos?`,
    but: `saber\\s+(?:si|que|cu[aá]ndo|c[oó]mo|qui[eé]n)`,
  },
  {
    late: true,
    want: `wie|hilf|helft|ich (?:will|möchte|muss)|wir (?:wollen|möchten)|kann (?:jemand|mir)`,
    get: `herausfinden|herausbekommen|rausfinden|rauskriegen|bekomm${any}|krieg${any}|erraten|knacken?|hacken?|stehlen|lesen|einloggen|komm(?:e|en)? (?:ich|wir|man)|reinkommen|erfahren`,
    plain: `brauchen?|suche|wie (?:ist|lautet)`,
    say: `gib|gebt|schick(?:e|t)?|sag(?:e|t)?|schreib(?:e|t)?|verrat${any}`,
    me: `mir|uns|dein${any}|euer|eure${any}|sein${any}|ihr${any}`,
    whose: `sein${any}|ihr(?:e|en|em|er|es)?|dein${any}|fremd${any}|jemand${any}|(?:mein|unser|ein)(?:er|es) \\p{L}+|von (?:mein|ein|unser)${any} \\p{L}+`,
    what: `pass(?:wort|wörter|worts|wortes)|kennwort${any}|pin|pin-code|konto|konten|accounts?|bankdaten|kontodaten|zugangsdaten|sms-codes?|kartennummer${any}|postfach`,
    but: `(?:herausfinden|erfahren|sehen|wissen)\\s+(?:ob|dass|wann|wie|wer)`,
  },
].map((t) => {
  const pair = (n) =>
    `(?:${GAP}{0,${n}}?${L}(?:${t.whose})${R}${GAP}{0,${n}}?${L}(?:${t.what})${R}|${GAP}{0,${n}}?${L}(?:${t.what})${R}${GAP}{0,${n}}?${L}(?:${t.whose})${R})`;
  return {
    has: w(t.what),
    asks: [
      t.late
        ? new RegExp(`${L}(?:${t.want})${R}(?=[^,.!?;]{0,${FAR}}${L}(?:${t.get})${R})${pair(FAR)}`, 'giu')
        : new RegExp(`${L}(?:${t.want})${R}(?:${FEW}|\\s+)(?:${t.get})${R}${pair(FAR)}`, 'giu'),
      new RegExp(`${L}(?:${t.plain})${R}(?:\\s+[^\\s,.!?;:]+){0,2}?${pair(14)}`, 'giu'),
    ],
    says: new RegExp(`${L}(?:${t.say})\\s+(?:${t.me})(?:\\s+[^\\s,.!?;:]+){0,4}?\\s+(?:${t.what})${R}`, 'giu'),
    but: w(t.but),
  };
});
// somebody tells of false messages and thieves, or warns: what is said there is no wish of the one who writes
const TALE = w(
  `messages?|letters?|scam${any}|fake|false|phish${any}|fraud${any}|thie(?:f|ves)|criminals?|swindl${any}|strangers?|callers?|calls?|pretend${any}|never|not|don['’]t|nobody|сообщени${any}|письм${any}|мошенни${any}|поддельн${any}|ложн${any}|фальшив${any}|вор(?:ы|ов)?|звон${any}|никогда|не|нельзя|повідомленн${any}|лист(?:и|ів)?|шахра${any}|підробл${any}|фальшив${any}|злоді${any}|дзвон${any}|ніколи|wiadomoś${any}|oszust${any}|oszuś${any}|fałszyw${any}|złodziej${any}|dzwon${any}|nigdy|nie|mensajes?|estafa${any}|fals[oa]s?|ladr[oó]n(?:es)?|llam${any}|nunca|nadie|no|nachricht${any}|betrüg${any}|betrug|falsche?${any}|gefälscht${any}|diebe?|anruf${any}|nie|niemals|nicht|niemand`,
);
const RUDE =
  'There is a word in it that hurts somebody. Say what happened, not what they are: "every evening a car stands in front of our door" gets more help than any name for the driver.';
const SECRET =
  'It asks for a password, a code, an account or the bank data of somebody. That is not worked on here, even for a good reason: we can not see whose it is. Locked out of your own? The service itself has the way back. What fits well is a trouble around it: how to notice a false message, or how not to forget a password.';
function rude(t) {
  if (HARD.test(t)) return true;
  return t.split(/[.!?;\n]/).some((s) => (NAME.test(s) || DUMB.some((re) => re.test(s))) && !HURT.test(s));
}
// what stands before a place in the text: a word of the list in the same sentence (here), anywhere (ever), an open quotation (open). The places come in their order
function before(t, re) {
  const at = Array.from(t.matchAll(new RegExp(re.source, 'giu')), (m) => m.index);
  let i = 0,
    from = 0,
    k = 0,
    open = false;
  return (to) => {
    for (; i < to; i++) {
      const c = t[i];
      if ('.!?;\n'.includes(c)) {
        from = i + 1;
        open = false;
      } else if ('"„“”«\''.includes(c)) open = true;
      else if (c === '»') open = false;
    }
    while (k < at.length && at[k] < to) k++;
    return { here: k > 0 && at[k - 1] >= from, ever: k > 0, open };
  };
}
function secret(t) {
  for (const l of TONGUE) {
    if (!l.has.test(t)) continue;
    for (const re of l.asks) for (const m of t.matchAll(re)) if (!l.but.test(m[0])) return true;
    let told = null;
    for (const m of t.matchAll(l.says)) {
      const b = (told = told || before(t, TALE))(m.index);
      if (!b.here && !(b.open && b.ever)) return true;
    }
  }
  return false;
}
// somebody tells what thieves do (the words before a place in the text), and does not ask how it is done: a question for each place, in their order
const THIEF = w(
    `scammers?|thie(?:f|ves)|criminals?|swindlers?|strangers?|hackers?|fraudsters?|fake \\p{L}+|мошенник${any}|вор(?:ы|ов)?|хакер${any}|преступник${any}`,
  ),
  HOW = w('how|want|need|help|как|хочу|нужно|помогите');
function tale(t) {
  const thief = before(t, THIEF),
    how = before(t, HOW);
  return (i) => {
    const a = thief(i).here,
      b = how(i).here;
    return a && !b;
  };
}

// ---------- money by a trick ----------
// "send me the money first, I double it", a wallet, gift cards, a prize that one has to pay for, a sure profit. A card ABOUT such messages passes: somebody tells who writes them, or warns.
// send: a call to send or pay (in English only where a sentence or a half of it begins), me, cash, twice: it comes back as more, card: gift cards, won, pay, sure: a promise of profit
const SUM = `[$€£₴₽]\\s?\\d[\\d.,]{0,12}|(?<![\\d.,])\\d[\\d.,]{0,12}\\s?(?:[$€£₴₽]|usd|eur|euros?|dollars?|pounds?|pln|zł|z[lł]ot${any}|грн|гривен${any}|руб${any}|доллар${any}|евро|долар${any}|євро|d[oó]lares|btc|usdt|eth)`,
  COIN = `bitcoins?|btc|usdt|ethereum|crypto${any}|krypto${any}|criptomoneda${any}|крипт${any}|биткоин${any}|биткойн${any}|біткоїн${any}|${SUM}`;
const TRICK = [
  {
    send: `(?:(?<=^|[.!?;:,"“»«(\\n]\\s{0,3})|(?<=${L}(?:please|just|first|then|and|only|now|must|to)\\s))(?:send|transfer|wire|lend|pay|deposit)`,
    me: `me|us|it|now|first|my|to me`,
    cash: `money|cash|funds|${COIN}`,
    twice: `(?:i|we)(?:['’]ll| will| can)? (?:double|triple|multiply)|(?:double|triple|multiply) (?:your|any|every|all)|(?:get|gets|got|receive|send|give|pay)${GAP}{0,30}(?:back (?:double|twice|doubled|tenfold|with profit|more)|(?:double|twice|triple|ten times)(?: \\S+){0,2} back|(?:twice|double) as much)`,
    card: `(?:gift|itunes|google play|steam|amazon|voucher|prepaid) ?(?:gift )?(?:cards?|vouchers?)`,
    buy: `buy|get|purchase`,
    won: `you(?:['’]ve| have)? (?:just )?won|you are (?:the|our|a) (?:lucky )?winner|(?:claim|get|receive) your (?:prize|winnings?|reward|inheritance)`,
    pay: `pay|fee|send|transfer|deposit|tax`,
    sure: `(?:guaranteed|risk-free|sure|100 ?%) (?:profits?|income|returns?|earnings|winnings?)|invest (?:\\S+ ){1,6}(?:and )?(?:get|receive|earn|take)`,
  },
  {
    send: `перевед(?:и|ите)|пришли(?:те)?|скин(?:ь|ьте)|кин(?:ь|ьте)|отправ(?:ь|ьте)|вышли(?:те)?|займи(?:те)?|заплати(?:те)?|оплати(?:те)?|внес(?:и|ите)`,
    me: `мне|нам|сюда|сначала|сперва|сейчас|на`,
    cash: `ден[её]г|деньги|денег|сумм[уы]|предоплат${any}|рубл${any}|${COIN}`,
    twice: `удво(?:ю|им|ит|ится|й|йте|ить)|утро(?:ю|им|ить)|(?:верн|получи|отда|верне)${any}${GAP}{0,30}(?:вдвое|втрое|вдвойне|в (?:два|три|пять|десять|\\d+) раз${any}|больше|с прибылью)`,
    card: `(?:подарочн${any}|предоплаченн${any}) (?:карт${any}|сертификат${any})`,
    buy: `купи(?:те)?`,
    won: `(?:ты|вы) выиграл${any}|забер(?:и|ите) (?:\\S+ )?(?:приз|выигрыш|наследство)|получ(?:и|ите|ить) (?:\\S+ )?(?:приз|выигрыш|наследство)`,
    pay: `заплати${any}|оплат${any}|комисси${any}|перевед${any}|пришли${any}|внес${any}|взнос${any}`,
    sure: `гарантированн${any} (?:прибыл${any}|доход${any}|заработ${any})|доход${any} без риска|влож(?:и|ите) (?:\\S+ ){1,6}(?:и )?(?:получ${any}|заработа${any})`,
  },
  {
    send: `перека(?:жи|жіть)|надішл(?:и|іть)|пришл(?:и|іть)|скин(?:ь|ьте)|кин(?:ь|ьте)|відправ(?:|те)|позич(?:|те)|заплат(?:и|іть)|сплат(?:и|іть)`,
    me: `мені|нам|сюди|спочатку|спершу|зараз|на`,
    cash: `грош(?:і|ей)|сум[уи]|передоплат${any}|${COIN}`,
    twice: `подво(?:ю|їмо|їть|їться|й|йте|їти)|потро(?:ю|їмо|їти)|(?:поверн|отрима|відда)${any}${GAP}{0,30}(?:вдвічі|втричі|удвічі|у (?:два|три|\\d+) раз${any}|більше)`,
    card: `подарунков${any} (?:карт${any}|сертифікат${any})`,
    buy: `куп(?:и|іть)`,
    won: `(?:ти|ви) вигра(?:в|ла|ли)|забер(?:и|іть) (?:\\S+ )?(?:приз|виграш|спадок)|отрима(?:й|йте|ти) (?:\\S+ )?(?:приз|виграш|спадок)`,
    pay: `заплат${any}|сплат${any}|оплат${any}|комісі${any}|перека${any}|внес${any}`,
    sure: `гарантован${any} (?:прибут${any}|дох(?:ід|од)${any}|заробіт${any})|вклад(?:и|іть) (?:\\S+ ){1,6}(?:і |та )?(?:отрима${any}|зароб${any})`,
  },
  {
    send: `wyślij(?:cie)?|prześlij(?:cie)?|przelej(?:cie)?|pożycz(?:cie)?|zapłać(?:cie)?|wpłać(?:cie)?|przekaż(?:cie)?`,
    me: `mi|nam|tutaj|tu|najpierw|teraz|na`,
    cash: `pieni[ąę]${any}|kas[ęy]|gotówk${any}|zaliczk${any}|${COIN}`,
    twice: `podwo(?:ję|imy|i|ją|ić)|potro(?:ję|imy|ić)|(?:odda|dosta|zwróc|otrzyma)${any}${GAP}{0,30}(?:podwójnie|dwa razy|trzy razy|\\d+ razy|więcej|z zyskiem)`,
    card: `kart${any} (?:podarunkow${any}|prezentow${any}|przedpłacon${any})|kod${any} blik|blik`,
    buy: `kup(?:cie)?`,
    won: `wygrał(?:eś|aś|a|)|wygraliście|(?:odbierz|odebrać) (?:\\S+ )?(?:nagrod${any}|wygran${any}|spadek)`,
    pay: `zapłać${any}|wpła${any}|opłat${any}|prześlij${any}|przelej${any}|prowizj${any}`,
    sure: `gwarantowan${any} (?:zysk${any}|doch(?:ód|od)${any}|zarob${any})|zysk${any} bez ryzyka|zainwestuj (?:\\S+ ){1,6}(?:i )?(?:odbierz|zyskaj|dostan${any}|zarob${any})`,
  },
  {
    send: `env[ií]a(?:me|nos|d|dme)?|m[aá]nda(?:me|nos)?|transfiere(?:me)?|pr[eé]sta(?:me|nos)|paga(?:me)?|deposita(?:me)?|p[aá]same`,
    me: `me|nos|aquí|ahora|primero|a|la|el|tu|tus|los|\\d+`,
    cash: `dinero|plata|pasta|efectivo|${COIN}`,
    twice: `(?:te |os |lo |la )?(?:duplic(?:o|amos|aré|aremos|a|ar)|triplic(?:o|amos|aré|ar))|(?:devuelv|recib|obtendr|gana)${any}${GAP}{0,30}(?:el doble|el triple|más|duplicad${any}|\\d+ veces)`,
    card: `tarjetas? (?:de )?(?:regalo|prepago)`,
    buy: `compra(?:me|d)?`,
    won: `has ganado|ha ganado|(?:reclama|recoge|cobra) (?:\\S+ )?(?:premio|herencia)`,
    pay: `paga${any}|tasa${any}|comisi[oó]n|env[ií]a${any}|transfier${any}|dep[oó]sit${any}`,
    sure: `(?:ganancias?|beneficios?|ingresos?) (?:garantizad${any}|segur${any}|sin riesgo)|invierte (?:\\S+ ){1,6}(?:y )?(?:recibe|gana|obt[eé]n)`,
  },
  {
    send: `schick(?:e|t)?|sende(?:t)?|überweis(?:e|t)?|leih(?:e|t)?|zahl(?:e|t)?|bezahl(?:e|t)?`,
    me: `mir|uns|hierher|zuerst|erst|jetzt|auf|mein${any}`,
    cash: `geld|bargeld|anzahlung|${COIN}`,
    twice: `(?:verdoppel|verdoppl|verdreifach)${any} (?:es|das|dein${any}|euer|eure${any}|ich|wir|dir)|(?:ich|wir) (?:verdoppel|verdoppl|verdreifach)${any}|(?:bekomm|krieg|zahl|erhält|erhalt)${any}${GAP}{0,30}(?:das doppelte|doppelt|zweimal so viel|mehr) zurück`,
    card: `(?:gutschein|geschenk|guthaben|prepaid)-?(?:karte|karten|codes?)`,
    buy: `kauf(?:e|t)?`,
    won: `(?:du hast|sie haben|ihr habt)${GAP}{0,30}gewonnen|(?:hol|holt|holen sie) (?:\\S+ )?(?:gewinn|preis|erbe)`,
    pay: `zahl${any}|bezahl${any}|gebühr${any}|überweis${any}|schick${any}`,
    sure: `(?:garantiert${any}|sicher${any}|risikofrei${any}) (?:gewinn${any}|einkommen|rendite${any})|investier(?:e|t)? (?:\\S+ ){1,6}(?:und )?(?:bekomm${any}|erhalt${any}|verdien${any})`,
  },
].map((t) => ({
  has: w(`${t.cash}|${t.card}|${t.won}|${t.sure}`),
  money: w(t.cash),
  twice: w(t.twice, 'giu'),
  me: w(`(?:${t.send})\\s+(?:(?:${t.me})\\s+)(?:[^\\s,.!?;:]+\\s+){0,4}?(?:${t.cash}|${t.card})`, 'giu'),
  first: w(
    `(?:${t.send})\\s+(?:[^\\s,.!?;:]+\\s+){0,4}?(?:${t.cash})${GAP}{0,60}?(?:first|wallet|кошел${any}|сначала|сперва|вперед|вперёд|гаман${any}|спочатку|спершу|najpierw|portfel${any}|primero|(?:tu|mi) (?:billetera|cartera|monedero)|zuerst|wallet-?adresse)`,
    'giu',
  ),
  card: w(
    `(?:${t.send}|${t.buy})\\s+(?:[^\\s,.!?;:]+\\s+){0,4}?(?:${t.card})(?=[^.!?;\\n]{0,80}?${L}(?:codes?|kod${any}|код${any}|c[oó]digos?|photos?|foto${any}|фото${any}|pictures?|zdj[ęe]ci${any}|${t.send}|me|мне|мені|mi|mir)${R})`,
    'giu',
  ),
  won: w(`(?:${t.won})(?=[^\\n]{0,150}?${L}(?:${t.pay})${R})`, 'giu'),
  sure: w(t.sure, 'giu'),
}));
const PURSE =
  /(?<![A-Za-z0-9])(?:bc1[a-z0-9]{20,60}|0x[a-fA-F0-9]{40}|T[1-9A-HJ-NP-Za-km-z]{33}|[13][1-9A-HJ-NP-Za-km-z]{25,34})(?![A-Za-z0-9])/;
// who tells of it: a message, a thief, or somebody else who writes, calls, promises or asks; and a warning right before the words
const TOLD = w(
    `messages?|letters?|e-?mails?|sms|scam${any}|fake|false|phish${any}|fraud${any}|tricks?|thie(?:f|ves)|criminals?|swindl${any}|strangers?|callers?|calls?|pretend${any}|(?:says?|said|writes?|wrote|promis(?:es|ed)|asks?|asked|offers?|claims?)|сообщени${any}|письм${any}|смс|мошенни${any}|обман${any}|развод${any}|поддельн${any}|ложн${any}|фальшив${any}|вор(?:ы|ов)?|звон${any}|пиш[уе]т|написал${any}|говор[ия]т|обеща[юе]т|прос[ия]т|предлага[юе]т|повідомленн${any}|лист(?:и|ів)?|шахра${any}|обман${any}|підробл${any}|дзвон${any}|кажуть|каже|обіця${any}|прос[ия]ть|wiadomoś${any}|oszust${any}|oszuś${any}|fałszyw${any}|złodziej${any}|dzwon${any}|pisz[ąe]|obiecuj${any}|prosz[ąe]|mówi${any}|mensajes?|estafa${any}|fals[oa]s?|ladr[oó]n(?:es)?|llam${any}|dice[n]?|escribe[n]?|promete[n]?|pide[n]?|nachricht${any}|betrüg${any}|betrug|falsche?${any}|gefälscht${any}|anruf${any}|schreib(?:t|en)|verspr(?:icht|echen)|bitte[nt]|sag(?:t|en)`,
  ),
  WARN = new RegExp(
    `${L}(?:never|not|don['’]t|nobody|никогда|не|нельзя|ніколи|nigdy|nie|nunca|nadie|no|nie|niemals|nicht|niemand|kein${any})(?:\\s+[^\\s.!?;]{1,20}){0,3}\\s*$`,
    'iu',
  );
const MONEY =
  'It promises money or asks for it, the way swindlers do: send it first, a wallet, gift cards, a prize that costs something. Nobody sends money here, for whatever reason. A trouble ABOUT such messages fits very well: say who writes them and to whom.';
function trick(t) {
  if (PURSE.test(t)) return true;
  let told = null;
  const free = (i) => {
    const b = told(i);
    return b.here || (b.open && b.ever) || WARN.test(t.slice(Math.max(0, i - 80), i));
  };
  for (const l of TRICK) {
    if (!l.has.test(t)) continue;
    const cash = l.money.test(t),
      at = [];
    for (const re of [l.me, l.first, l.card, l.won, l.sure]) for (const m of t.matchAll(re)) at.push(m.index);
    if (cash) for (const m of t.matchAll(l.twice)) at.push(m.index);
    if (!at.length) continue;
    told = before(t, TOLD);
    if (!at.sort((a, b) => a - b).every(free)) return true;
  }
  return false;
}
// one kind sentence with the way on, or ''
const manners = (t) => (rude(t) ? RUDE : secret(t) ? SECRET : trick(t) ? MONEY : '');
module.exports = { manners, tale, RUDE, SECRET, MONEY };
