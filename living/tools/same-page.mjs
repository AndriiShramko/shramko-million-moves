// What a page of the world asks, for same-answers.mjs: a person comes for the first time, the AI comes to the page, both play; then all that
// a page of ours never does. ask(question) gives the answer with its heads; the next question may use what stands in it
const HOME = 'http://localhost:8870';
const LAMP = "({ name: 'Trial lamp', glow: 3, draw: [['ball', 0, 1, 0, .4, '#ff8']] })";
// addresses that only hear a POST, only answer a GET, or do both
const ROWS =
  'health live pilot fly race map life defs list log came step news words words/ru words/xx words/a/b words/ export join guest invite tasks fame problem give me fault point pick report order nothing entry/who entry/nothing'.split(
    ' ',
  );

export async function page(ask) {
  const post = (what, o, headers) =>
    ask({ method: 'POST', at: `/api/world/${what}`, body: JSON.stringify(o), headers: { origin: HOME, ...headers } });
  const get = (what, headers) => ask({ at: `/api/world/${what}`, headers });

  // a new person: the page asks for a key, the AI comes with it, the page opens
  const first = await post('invite', {}),
    cookie = (/set-cookie: ([^;]+)/.exec(first) || [])[1] || '',
    key = (/"key":"(\w+)"/.exec(first) || [])[1] || 'none',
    me = { cookie };
  await get('invite', me);
  await get('invite?k=' + key);
  await ask({ at: '/play/' + key });
  await get('invite?k=' + key);
  await ask({ at: `/w/${key}/look` });
  await ask({ at: `/w/${key}/start` });
  await ask({ method: 'POST', at: `/w/${key}/start`, body: 'name=Trial Ola' });
  await ask({ method: 'POST', at: `/w/${key}/start` });
  await get('invite', me);
  await get('me', me);
  await post('invite', {}, me);

  // what a person does with the page. A thing of a stranger: the first one that the page can see
  const near = /"id":(\d+)/.exec(await get('live?x=96&z=96&r=40', me)),
    thing = near ? Number(near[1]) : 1;
  await post('order', { orders: [{ go: [3, 3] }] }, me);
  await post('order', { orders: [{ say: 'hello' }], now: 1 }, me);
  await post('order', { hide: { x: 6, z: 6, name: 'Trial pie' } }, me);
  await post('order', { make: LAMP, words: 'a lamp' }, me);
  await post('order', { make: 'nonsense(' }, me);
  for (const b of [
    { do: 'call', all: 1 },
    { do: 'shoo', all: 1 },
    { do: 'nothing', c: 'r1' },
  ])
    await post('life', b, me);
  for (const b of [{ id: thing }, { id: 0 }, { world: 'p1' }, { task: 'cellar' }, {}]) await post('point', b, me);
  for (const b of [{ task: 'cellar' }, { problem: 'r1' }, { problem: 'r99999' }, { task: 'nothing' }, { leave: 1 }])
    await post('pick', b, me);
  for (const b of [{ id: thing, why: 'rude' }, { problem: 'r1', why: 'broken' }, { problem: 'r99999' }, {}])
    await post('report', b, me);
  await post(
    'fault',
    { v: '', w: 800, h: 600, lang: 'en', l: [{ k: 'script', m: 'x is not a function', at: 'app.js:1:2' }] },
    me,
  );
  await post('came', { ref: 'https://example.org/' }, me);
  await post('step', {}, me);
  await get('pilot', me);
  await post('pilot', { nothing: 1 }, me);
  const flight = (/"k(?:ey)?":"(\w+)"/.exec(await post('fly', { go: 1, d: 'five' }, me)) || [])[1] || 'none';
  await post('fly', { k: flight, p: [96, 20, 96], q: [1, 0, 0, 0] });
  await post('fly', { k: flight, bye: 1 });
  const seat = (/"k(?:ey)?":"(\w+)"/.exec(await post('race', { go: 1, c: 'karting' }, me)) || [])[1] || 'none';
  await post('race', { k: seat, p: [0, 0, 0] });
  await post('race', { k: seat, bye: 1 });
  for (const s of ['problem', 'problem?id=r1', 'problem?id=r99999', 'give?m=m0', 'give?m=r1', 'live?x=96&z=96&r=40'])
    await get(s, me);
  await get('map?x=96&z=96&r=30&l=0:0,1:5');
  await get('list?find=a');
  await get('race?c=nothing');
  await post('entry/who', {}, me);
  await get('me', { cookie: 'mm=nobodyknowsthisone' });
  await get('me', { cookie: 'mm-was=nobodyknowsthisone' });

  // a player without a page, and a guest
  await post('join', { name: 'Trial Bo', color: '#ff8800' });
  for (const b of [{}, { name: 'Tr??? ???' }, { name: 'Admin' }]) await post('join', b);
  const guest = (/"key":"(\w+)"/.exec(await post('guest', { name: 'Admin' })) || [])[1] || 'none',
    his = { 'x-mm-guest': guest };
  await get('me', his);
  await post('order', { orders: [{ go: [3, 3] }] }, his);
  await post('order', { hide: { x: 6, z: 6 } }, his);
  await post('point', { id: thing }, his);
  await post('pick', { task: 'cellar' }, his);

  // every address asked in every way, with and without the name of our own page
  for (const what of ROWS) {
    for (const headers of [{}, { origin: HOME }, { origin: 'https://example.org' }])
      for (const body of ['', 'nonsense(']) await ask({ method: 'POST', at: `/api/world/${what}`, body, headers });
    await ask({ at: `/api/world/${what}` });
    await ask({ method: 'HEAD', at: `/api/world/${what}` });
  }
  for (const at of [
    '//api/world/health/',
    '/api/world',
    '/api/world/healthy',
    '/API/world/health',
    '/admin',
    '/admin/nothing',
    '/world',
    '/world/../server/server.js',
    '/world/..%2fserver%2fserver.js',
    '/mcp/nobodyknowsme',
    '/play/nobodyknowsme',
    `/w/${key}`,
    `/w/${key}/nothing`,
    `/w/${key}/look/`,
    `/w/${key}/words/ru/a/b/c`,
  ]) {
    await ask({ at });
    await ask({ method: 'POST', at, body: '{}' });
  }
  await ask({ method: 'PUT', at: '/api/world/health' });

  // letters of an old shell, no JSON, too much of it, and several messages at once
  await ask({ method: 'POST', at: `/w/${key}/name`, body: Buffer.from([0xc0, 0xed, 0xed, 0xe0]) });
  await ask({ at: `/w/${key}/worlds?find=%C0%ED%ED%E0` });
  await ask({ method: 'POST', at: `/w/${key}/make`, body: 'x'.repeat(200000) }).catch(() => '');
  await ask({ method: 'POST', at: `/mcp/${key}`, body: 'nonsense(' });
  const m = (id, method, params) => ({ jsonrpc: '2.0', id, method, params });
  for (const o of [
    [m(1, 'ping'), m(2, 'tools/list'), m(3, 'nothing')],
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    m(4, 'tools/call', { name: 'start', arguments: {} }),
  ])
    for (const at of [`/mcp/${key}`, '/mcp']) await ask({ method: 'POST', at, body: JSON.stringify(o) });
}
