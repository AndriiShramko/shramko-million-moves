// Small words and small drawings for the page of the owner (report.js), in Russian: a date, a number with its noun, how long, bars of a list
'use strict';
const MONTH = [
    'января',
    'февраля',
    'марта',
    'апреля',
    'мая',
    'июня',
    'июля',
    'августа',
    'сентября',
    'октября',
    'ноября',
    'декабря',
  ],
  date = (d) => `${Number(d.slice(8))} ${MONTH[Number(d.slice(5, 7)) - 1]}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`),
  big = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
const many = (n, one, few, lot) => {
  const a = Math.abs(Math.round(n)) % 100,
    b = a % 10;
  return `${big(n)}\u00a0${a > 10 && a < 20 ? lot : b === 1 ? one : b > 1 && b < 5 ? few : lot}`;
};
const people = (n) => many(n, 'человек', 'человека', 'человек'),
  long = (min) =>
    min === null
      ? '\u2013'
      : min < 1
        ? 'меньше минуты'
        : min < 90
          ? `${Math.round(min)}\u00a0мин`
          : `${(min / 60)
              .toFixed(min < 600 ? 1 : 0)
              .replace('.', ',')
              .replace(',0', '')}\u00a0ч`;
// which AI it is, or by which way it came when it does not say so (access/label.js, asks)
const KIND = {
  terminal: 'Не назвал себя: команда curl в терминале',
  connector: 'Не назвал себя: подключён в настройках ИИ',
  program: 'Не назвал себя: программа',
  other: 'Другой или не сказал',
};
const bars = (o, names) => {
  const l = Object.entries(o)
      .filter((e) => e[1] > 0)
      .sort((a, b) => b[1] - a[1]),
    all = l.reduce((a, e) => a + e[1], 0),
    top = l.length ? l[0][1] : 1;
  return l.length
    ? `<ul class="bars">${l
        .slice(0, 8)
        .map(
          ([k, v]) =>
            `<li><span>${esc(names[k] || (k === 'other' ? 'Другой' : k))}</span><b>${big(v)}</b><em style="width:${Math.max(1.5, (v / top) * 100).toFixed(1)}%"></em></li>`,
        )
        .join(
          '',
        )}</ul>${l.length > 8 ? `<p class="dim">и ещё ${big(l.slice(8).reduce((a, e) => a + e[1], 0))} из ${big(all)}</p>` : ''}`
    : '<p class="dim">Пока никого.</p>';
};
module.exports = { date, esc, big, many, people, long, bars, KIND };
