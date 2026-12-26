// The page for investors: five screens, one moving picture, nothing the game cannot show today without saying so.
// Every number has its source beside it. A number that grows is dated in the text.
import { stage } from './stage.mjs';

export const investorsMain = ({ ctx, esc, a, edge, lines, world, pic }) => {
    const { c, F, links } = ctx, P = c.investors;
    const step = (s, i) => `<li><button type="button" data-go="${i + 1}"${i === 2 ? ' aria-current="step"' : ''}><b>${i + 1}</b><span>${esc(s)}</span></button></li>`;
    return `<section class="hero hero-invest" id="top" aria-labelledby="hero-title">
  <div class="wrap invest-grid">
    <div class="invest-say">
      <p class="kicker">${esc(P.kicker)}</p>
      <h1 id="hero-title">${lines(P.title)}</h1>
      <p class="hero-sub">${esc(P.sub)}</p>
    </div>
    <figure class="stage-box">
      <div class="stage" id="stage" data-step="3">
        ${stage(esc(P.alt))}
        <p class="s-say"><b>${esc(P.toAi)}</b><q data-first="${esc(P.say1)}" data-second="${esc(P.say2)}">${esc(P.say1)}</q></p>
        <button type="button" class="s-play" data-pause="${esc(P.pause)}" data-play="${esc(P.play)}" aria-label="${esc(P.play)}" hidden><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path class="i-pause" d="M4 3h4v14H4zM12 3h4v14h-4z"/><path class="i-play" d="M5 2.5v15l12-7.5z"/></svg></button>
      </div>
      <ol class="s-steps">${P.steps.map(step).join('')}</ol>
      <figcaption>${esc(P.note)}</figcaption>
    </figure>
  </div>
</section>

<section class="ground" id="why" aria-labelledby="why-title">
  ${edge('to-ground', 31, { high: 3 })}
  <div class="wrap">
    <h2 id="why-title">${esc(P.whyTitle)}</h2>
    <ul class="proofs">${P.why.map((x) => `<li><strong>${esc(x.big)}</strong><p>${esc(x.d)}</p>${a(links[x.link], esc(x.src))}</li>`).join('')}</ul>
    <p class="so">${esc(P.whyEnd)}</p>
  </div>
</section>

<section class="problems" id="different" aria-labelledby="different-title">
  ${edge('to-u1', 43, { high: 5, gems: 4 })}
  <div class="wrap">
    <h2 id="different-title">${esc(P.diffTitle)}</h2>
    <ul class="says four-up">${P.diff.map((x) => `<li><h3>${esc(x.t)}</h3><p>${F.fmt(x.d)}</p></li>`).join('')}</ul>
  </div>
</section>

<section class="code" id="today" aria-labelledby="today-title">
  ${edge('to-u3', 71, { high: 4, gems: 3 })}
  <div class="wrap">
    <h2 id="today-title">${esc(P.todayTitle)}</h2>
    <figure class="made"><div>${pic('casino-plot', P.madeAlt[0], 1280, 800)}${pic('casino-hall', P.madeAlt[1], 1280, 800)}</div><figcaption>${esc(P.made)}</figcaption></figure>
    <div class="two">
      <div><h3>${esc(P.worksTitle)}</h3><ul class="yes">${P.works.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div><h3>${esc(P.notTitle)}</h3><ul class="no">${P.not.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
    </div>
    <div class="road"><p class="road-n">${esc(P.roadBig)}</p><div><h3>${esc(P.roadTitle)}</h3><p>${F.fmt(P.road)}</p></div></div>
  </div>
</section>

<section class="people" id="next" aria-labelledby="next-title">
  ${edge('to-u4', 91, { high: 4, gems: 3 })}
  <div class="wrap">
    <h2 id="next-title">${esc(P.nextTitle)}</h2>
    <p class="lead">${esc(P.next)}</p>
    <ol class="steps">${P.ask.map((x) => `<li><h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></li>`).join('')}</ol>
    <div class="who"><picture><source type="image/webp" srcset="/img/andrii-shramko-320.webp"><img class="face" src="/img/andrii-shramko-320.jpg" width="320" height="320" loading="lazy" alt="Andrii Shramko"></picture>
      <div><p>${F.fmt(P.who)}</p>
      <p class="doors">${a(links.calendar, esc(P.call), ' class="btn btn-hot btn-big"')} ${a(links.linkedin, 'LinkedIn', ' class="btn btn-big btn-clear"')} ${world(ctx, 'investors', 'btn btn-big btn-clear', P.open)}</p>
      <p class="small">${esc(P.callNote)}</p></div></div>
  </div>
  <div class="wrap faq" id="faq"><h2>${esc(P.faqTitle)}</h2>${P.faq.map((q) => `<details><summary>${esc(q.q)}</summary><p>${F.fmt(q.a)}</p></details>`).join('')}</div>
</section>`;
};

export const investorsText = ({ c, F, links, site }) => {
    const P = c.investors, list = (l) => l.map((x) => `- ${F.md(x)}`), pairs = (l) => l.map((x) => `- **${x.t}**: ${F.md(x.d)}`);
    return [`# ${P.title}`, '', P.sub, '', `“${P.say1}” “${P.say2}”`, '', P.steps.map((s, i) => `${i + 1}. ${s}`).join('\n'), '', P.note, '',
        `## ${P.whyTitle}`, '', ...P.why.map((x) => `- **${x.big}** ${x.d} [${x.src}](${links[x.link]})`), '', P.whyEnd, '',
        `## ${P.diffTitle}`, '', ...pairs(P.diff), '', `## ${P.todayTitle}`, '', P.made, '', `### ${P.worksTitle}`, '', ...list(P.works), '', `### ${P.notTitle}`, '', ...list(P.not), '', `**${P.roadBig}** ${P.roadTitle}. ${F.md(P.road)}`, '',
        `## ${P.nextTitle}`, '', P.next, '', ...pairs(P.ask), '', F.md(P.who), '', `${P.call}: ${links.calendar} · LinkedIn: ${links.linkedin} · ${P.open}: ${site}/world/`, '', P.callNote, '',
        `## ${P.faqTitle}`, '', ...P.faq.flatMap((q) => [`### ${q.q}`, '', F.md(q.a), ''])].join('\n');
};
