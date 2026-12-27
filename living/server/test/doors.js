// The two doors of an AI are made from one table (doors/words.js), and what is said about a word stands in doors/tools.js: do they fit?
'use strict';
const assert = require('assert');
const { HELLO, WORDS, TOOLS, PAGES, CONNECTOR } = require('../doors/tools.js'),
  rows = require('../doors/words.js');

// the table asks the game for nothing before a word is said, so a game that knows nothing is enough to read it
const nothing = new Proxy({}, { get: () => () => {} });

exports.pure = async (test) => {
  const R = rows(nothing),
    names = Object.keys(R).sort();
  await test('doors: every word of an AI has one row in the table, and every row is a word', () => {
    assert.equal(new Set(WORDS).size, WORDS.length, 'a word stands twice');
    // start makes the player, so it comes before the table
    assert.deepEqual(names, [...WORDS.filter((w) => w !== 'start'), ...CONNECTOR].sort());
    assert.equal(R.toString, undefined, 'something that is no word is taken for one');
  });
  await test('doors: a tool of the connector and an address both find something to do', () => {
    for (const w of names) {
      const r = R[w];
      if (TOOLS.some((t) => t.name === w)) assert(r.tool || r.does, w + ' is a tool and does nothing');
      // the parts of the rules have an address of their own, open before the player is there
      if (w !== 'rules' && !CONNECTOR.includes(w))
        assert(r.ask || r.does || r.send, w + ' is an address and does nothing');
      assert([undefined, 'before', 'after'].includes(r.news), w + ': news ' + r.news);
      for (const k of Object.keys(r))
        assert(
          'does from none tool ask send news quiet most type file wakes'.split(' ').includes(k),
          `${w}: what is ${k}?`,
        );
    }
  });
  await test('doors: every tool has a title and says all four things a program asks before it calls one', () => {
    for (const t of TOOLS) {
      const h = t.annotations || {};
      assert(/^[A-Z][^.]{4,50}$/.test(t.title || ''), t.name + ' has no title');
      assert.equal(h.title, t.title, t.name);
      for (const k of ['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint'])
        assert.equal(typeof h[k], 'boolean', `${t.name}: ${k}`);
      assert(!(h.readOnlyHint && h.destructiveHint), t.name + ' only reads and destroys');
      assert(/^[a-z]{2,64}$/.test(t.name), t.name);
    }
    assert.equal(new Set(TOOLS.map((t) => t.title)).size, TOOLS.length, 'two tools have the same title');
    for (const w of PAGES) assert(R[w] && R[w].ask, `read opens ${w}, and nothing answers there`);
  });
  await test('doors: joining needs a yes, and every text that an AI reads before it says so', () => {
    const fs = require('fs'),
      path = require('path'),
      root = path.join(__dirname, '..', '..', '..'),
      yes = /makes a player that everybody can see/;
    assert(!/without questions/.test(HELLO), 'the first words send an AI in without asking');
    for (const [name, t] of [
      ['the first words of the connector', HELLO],
      ['the tool start', TOOLS.find((t) => t.name === 'start').description],
      ...['llms.txt', 'AGENTS.md', 'AGENT_SETUP.md', 'living/server/doors/hello.js'].map((f) => [
        f,
        fs.readFileSync(path.join(root, f), 'utf8'),
      ]),
    ])
      assert(yes.test(t) && /\byes\b/.test(t), name);
  });
};
// what a tool promises before it is called holds when it is called
exports.server = async (test, req) => {
  const mcp = async (k, method, params) => (await req('/mcp/' + k, { jsonrpc: '2.0', id: 1, method, params })).j.result,
    tool = async (k, name, a) => (await mcp(k, 'tools/call', { name, arguments: a || {} })).content.at(-1).text,
    LAMP = "({name:'Lamp',things:{lamp:{look:[[0,0,0,1,1,1,'#ffcc00']]}}})";
  const join = async (name) => {
    const k = (await req('/api/world/join', { name })).j.key;
    await req(`/w/${k}/next`);
    return { k, m: /\b(m\d+)\b/.exec((await req(`/w/${k}/make`, LAMP)).t)[1] };
  };
  await test('doors: a tool that only reads changes nothing, whatever it is sent', async () => {
    const { k, m } = await join('Doris'),
      state = async () => {
        // when the chat was here last, and that it is at work, is no change of the world
        const me = JSON.parse((await req(`/w/${k}/me`)).t);
        const l = [{ ...me, chat: 0, busy: 0 }];
        for (const w of ['task', 'problem', 'job', 'field', 'inside', 'wish', 'tell', 'code/' + m])
          l.push((await req(`/w/${k}/${w}`)).t);
        return l;
      },
      // everything that makes one of the other tools do something
      BAD = {
        act: 'take',
        answer: 'never',
        bring: LAMP,
        words: { dig: 'x' },
        title: 'A title',
        text: 'And a text.',
        kind: 'wish',
        no: true,
        done: true,
        code: LAMP,
        replace: m,
        name: 'Doris',
        who: 'all',
        raw: 'x',
      },
      tools = (await mcp(k, 'tools/list')).tools.filter((t) => t.annotations.readOnlyHint);
    assert(tools.length > 10);
    await state(); // the first look at a problem is noted in the fame of a player, by whatever way it comes
    const was = await state();
    for (const t of tools)
      if (t.name !== 'read') assert(typeof (await tool(k, t.name, { ...BAD, name: undefined })) === 'string');
    for (const page of PAGES)
      for (const id of [
        undefined,
        '1/no',
        'help/x/no',
        'cellar/take',
        'r1/take',
        'buy',
        '2/back',
        'let/all',
        'in',
        'pl',
      ])
        await tool(k, 'read', { ...BAD, page, id });
    assert.deepEqual(await state(), was);
    assert(/^NOT DONE/.test(await tool(k, 'mechanics', { answer: 'never' })));
    assert(/^NOT DONE/.test(await tool(k, 'save', { bring: LAMP })));
    assert(/^NOT DONE/.test(await tool(k, 'read', { page: 'tell', id: '1/no' })));
    assert(/^NOT DONE.*task, problem/.test(await tool(k, 'read', { page: 'make' })));
  });
  await test('doors: read says what the address says, and what was moved to a tool of its own works there', async () => {
    const { k, m } = await join('Rosa');
    for (const [page, id] of [['task', 'cellar'], ['field'], ['inside'], ['words', 'pl'], ['wish'], ['code', m]])
      assert.equal(
        await tool(k, 'read', { page, id }),
        (await req(`/w/${k}/${page}${id ? '/' + id : ''}`)).t,
        page + ' differs',
      );
    assert.equal(await tool(k, 'read', { page: 'job', time: 'hour' }), (await req(`/w/${k}/job?time=hour`)).t);
    assert(/no such task/.test(await tool(k, 'read', { page: 'task', id: 'nothing-like-this' })));
    const there = await tool(k, 'bring', { file: LAMP });
    assert(/^DONE\. "Lamp" stands in the inner world/.test(there), there);
    assert(/stands there already/.test(await tool(k, 'bring', { file: LAMP })));
    assert(/kept/.test(await tool(k, 'wish', { answer: 'never' })));
  });
  await test('doors: the connector shows its sign and its address', async () => {
    const { k } = await join('Iris'),
      i = (await mcp(k, 'initialize', { protocolVersion: '2025-06-18' })).serverInfo,
      card = (await req('/mcp/server-card')).j;
    assert(i.title && i.description && /^https?:/.test(i.websiteUrl), JSON.stringify(i));
    assert(i.icons.some((e) => e.mimeType === 'image/png' && e.sizes[0] === '512x512' && /^http/.test(e.src)));
    assert.deepEqual(card.icons, i.icons);
  });
};
