// The window into the living world: draws what the server says, sends where the player clicked. Decides nothing by itself.
(function () {
  'use strict';
  const T = window.THREE,
    S = window.WORDS,
    $ = (id) => document.getElementById(id),
    API = '/api/world/',
    TAU = Math.PI * 2;
  const esc = (s) =>
    String(s === undefined ? '' : s).replace(
      /[&<>"]/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
    );
  // the world has levels: 0 is the ground, above it the sky, below it the underground. A level is LH high on the screen
  const LH = 12;
  const begins = Object.keys(S.npc || {}).filter((k) => k.endsWith(' ')); // a word with a space at its end is the beginning of a sentence: a name or a number follows
  const theirs = (q) =>
    Object.keys(S.npc || {})
      .filter((k) => q.length > 2 && k.length < 40 && S.npc[k].toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => S.npc[a].length - S.npc[b].length)
      .slice(0, 3); // the server knows only the first names of the characters
  const forms = Object.keys(S.npc || {})
    .filter((k) => k.includes('{who}'))
    .map((k) => [
      new RegExp(
        '^' +
          k
            .split('{who}')
            .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
            .join('(.{1,40})') +
          '$',
      ),
      S.npc[k],
    ]); // a sentence with the name of a player in it
  const own = (o) => {
    if (!S.npc) return o;
    const has = (k) => Object.prototype.hasOwnProperty.call(S.npc, k);
    if (typeof o === 'string') {
      if (has(o)) return S.npc[o];
      const k = begins.find((b) => o.startsWith(b)),
        f = !k && forms.find((e) => e[0].test(o));
      return k ? S.npc[k] + own(o.slice(k.length)) : f ? f[1].replace('{who}', () => f[0].exec(o)[1]) : o;
    }
    for (const k of ['name', 'who', 'what', 'text', 'owner', 'by', 'to', 'say', 'about'])
      if (typeof o[k] === 'string') o[k] = own(o[k]);
    return o;
  };
  for (const [id, k] of [
    ['dig', 'dig'],
    ['ai', 'ai'],
    ['follow', 'home'],
    ['wb', 'worlds'],
    ['w-h', 'worlds'],
  ])
    $(id).textContent = S[k];
  for (const [id, k] of [
    ['lv-up', 'up'],
    ['lv-dn', 'down'],
    ['lv-sky', 'sky'],
    ['snd', 'snd'],
  ]) {
    $(id).title = S[k];
    $(id).setAttribute('aria-label', S[k]);
  }

  // ---------- scene ----------
  const canvas = $('c'),
    gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(38, 1, 1, 900),
    sun = new T.DirectionalLight(0xfff1d6, 1),
    hemi = new T.HemisphereLight(0xdff1ff, 0x8a9a6a, 0.75);
  scene.fog = new T.Fog(0x9cc4d4, 70, 190);
  scene.add(sun, sun.target, hemi);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 340;
  for (const [k, v] of [
    ['left', -44],
    ['right', 44],
    ['top', 44],
    ['bottom', -44],
  ])
    sun.shadow.camera[k] = v;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  const lit = new T.MeshLambertMaterial({ vertexColors: true }),
    glow = new T.MeshBasicMaterial({ vertexColors: true }),
    box = new T.BoxGeometry(1, 1, 1),
    C = new T.Color();
  // a program may paint its thing another colour: one more pair of materials for a colour, not for a thing
  const tints = new Map(),
    tinted = (c) => {
      if (!c) return [lit, glow];
      let m = tints.get(c);
      if (!m) {
        if (tints.size > 90) return [lit, glow];
        const k = new T.Color(c).convertSRGBToLinear();
        m = [
          new T.MeshLambertMaterial({ vertexColors: true, color: k }),
          new T.MeshBasicMaterial({ vertexColors: true, color: k }),
        ];
        tints.set(c, m);
      }
      return m;
    };
  function merged(bs) {
    // many boxes, one mesh
    const n = bs.length,
      p = new Float32Array(n * 72),
      nn = new Float32Array(n * 72),
      c = new Float32Array(n * 72),
      ix = new Uint16Array(n * 36),
      bp = box.attributes.position.array,
      bn = box.attributes.normal.array,
      bi = box.index.array;
    bs.forEach((b, i) => {
      C.set(b[6]).convertSRGBToLinear();
      for (let k = 0; k < 24; k++) {
        const o = i * 72 + k * 3;
        p[o] = b[0] + bp[k * 3] * b[3];
        p[o + 1] = b[1] + b[4] / 2 + bp[k * 3 + 1] * b[4];
        p[o + 2] = b[2] + bp[k * 3 + 2] * b[5];
        nn[o] = bn[k * 3];
        nn[o + 1] = bn[k * 3 + 1];
        nn[o + 2] = bn[k * 3 + 2];
        c[o] = C.r;
        c[o + 1] = C.g;
        c[o + 2] = C.b;
      }
      for (let k = 0; k < 36; k++) ix[i * 36 + k] = i * 24 + bi[k];
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('normal', new T.BufferAttribute(nn, 3));
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    g.setIndex(new T.BufferAttribute(ix, 1));
    return g;
  }
  gl.outputEncoding = T.sRGBEncoding;
  const parts = new Map();
  function shape(look) {
    // still boxes together, every moving box by itself
    const key = JSON.stringify(look);
    let q = parts.get(key);
    if (q) return q;
    const still = look.filter((b) => !b[7]),
      glows = look.filter((b) => b[7] === 'glow'),
      moves = look.filter((b) => b[7] && b[7] !== 'glow' && b[7] !== 'words');
    q = {
      words: look.filter((b) => b[8]),
      still: still.length ? merged(still) : null,
      glow: glows.length ? merged(glows) : null,
      moves: moves.map((b) => ({
        k: b[7],
        at: [b[0], b[1], b[2]],
        h: b[4],
        g: merged([[0, b[7] === 'step' ? -b[4] : b[7] === 'flap' ? 0 : -b[4] / 2, 0, b[3], b[4], b[5], b[6]]]),
      })),
    };
    parts.set(key, q);
    return q;
  }
  // words on a box are written with the font of the browser, as large as fit: on its two wide sides, or on its top when it lies flat
  const inks = new Map(),
    FONT = "800 100px system-ui, 'Segoe UI', Roboto, Arial, sans-serif";
  function inked(str, w, h, ink) {
    const key = str + '|' + ink + '|' + Math.round((w / h) * 16);
    let m = inks.get(key);
    if (m) return m;
    const cv = document.createElement('canvas'),
      H0 = 128,
      W0 = Math.max(48, Math.min(2048, Math.round((H0 * w) / h)));
    cv.width = W0;
    cv.height = H0;
    const c = cv.getContext('2d');
    c.font = FONT;
    const k = Math.min((H0 * 0.8) / 100, (W0 * 0.94) / (c.measureText(str).width || 1));
    c.setTransform(k, 0, 0, k, W0 / 2, H0 / 2);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = ink;
    c.fillText(str, 0, 5);
    const t = new T.CanvasTexture(cv);
    t.encoding = T.sRGBEncoding;
    t.anisotropy = 4;
    m = new T.MeshBasicMaterial({ map: t, alphaTest: 0.45, transparent: false });
    if (inks.size > 500) inks.clear();
    inks.set(key, m);
    return m;
  }
  function sign(b) {
    const x = b[0],
      y = b[1],
      z = b[2],
      w = b[3],
      h = b[4],
      d = b[5],
      bare = b[7] === 'words',
      out = [],
      e = 0.03;
    C.set(b[6]);
    const ink = bare ? b[6] : C.r * 0.3 + C.g * 0.59 + C.b * 0.11 > 0.55 ? '#1c1f26' : '#ffffff';
    const plane = (pw, ph, px, py, pz, rx, ry) => {
      const m = new T.Mesh(new T.PlaneGeometry(pw, ph), inked(String(b[8]), pw, ph, ink));
      m.position.set(px, py, pz);
      m.rotation.set(rx, ry, 0);
      out.push(m);
    };
    if (h < Math.min(w, d) * 0.5) plane(w, d, x, y + h + e, z, -Math.PI / 2, 0);
    else if (w >= d) {
      plane(w, h, x, y + h / 2, z + d / 2 + e, 0, 0);
      plane(w, h, x, y + h / 2, z - d / 2 - e, 0, Math.PI);
    } else {
      plane(d, h, x + w / 2 + e, y + h / 2, z, 0, Math.PI / 2);
      plane(d, h, x - w / 2 - e, y + h / 2, z, 0, -Math.PI / 2);
    }
    return out;
  }
  function body(look, tint) {
    const s = shape(look),
      g = new T.Group(),
      mv = [],
      [lit1, glow1] = tinted(tint);
    for (const b of s.words) for (const m of sign(b)) g.add(m);
    if (s.still) {
      const m = new T.Mesh(s.still, lit1);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    if (s.glow) g.add(new T.Mesh(s.glow, glow1));
    for (const q of s.moves) {
      const m = new T.Mesh(q.g, q.k === 'blink' ? glow1 : lit1);
      m.castShadow = q.k !== 'blink';
      m.position.set(q.at[0], q.at[1] + (q.k === 'step' ? q.h : q.k === 'flap' ? 0 : q.h / 2), q.at[2]);
      m.userData = { k: q.k, y: m.position.y, s: q.at[0] >= 0 ? 1 : -1, z: q.at[2] };
      g.add(m);
      mv.push(m);
    }
    g.userData.mv = mv;
    return g;
  }

  function many(look, n, ext, id, tint) {
    if (!(n > 1)) return body(look, tint);
    const g = new T.Group(),
      mv = [];
    for (let i = 0; i < n; i++) {
      const b = body(look, tint),
        a = i * 2.4 + id,
        r = i ? ext * (1.5 + Math.sqrt(i) * 1.1) : 0;
      b.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      b.rotation.y = Math.sin(id + i * 5) * 0.5;
      b.userData.ph = i * 1.7;
      g.add(b);
      for (const m of b.userData.mv) {
        m.userData.ph = i * 1.7;
        mv.push(m);
      }
    }
    g.userData.mv = mv;
    g.userData.herd = g.children.slice();
    return g;
  }

  // ---------- ground ----------
  // the land has no edge: the page holds only the plots around the place it looks at. A plot is 32 by 32 cells, empty or with a world; its number is row * 1024 + column
  const KART = window.MMKarting,
    PX = 10,
    SIDE = 1024,
    EDGE = SIDE * 32,
    CH = new Map(),
    numOf = (i, j) => (i < 0 || j < 0 || i >= SIDE || j >= SIDE ? 'w' + i + ',' + j : j * SIDE + i),
    plotOf = (x, z) => numOf(Math.floor(x / 32), Math.floor(z / 32));
  const far = new T.Mesh(new T.PlaneGeometry(1200, 1200), new T.MeshLambertMaterial({ color: 0x7fa35a }));
  far.rotation.x = -Math.PI / 2;
  scene.add(far);
  // under the ground there is rock all around: only what was dug is seen
  const rock = new T.Mesh(
    new T.PlaneGeometry(900, 900),
    new T.MeshLambertMaterial({ color: new T.Color(0x3a2e25).convertSRGBToLinear() }),
  );
  rock.rotation.x = -Math.PI / 2;
  rock.receiveShadow = true;
  rock.visible = false;
  scene.add(rock);
  const hash = (x, z) => {
    let h = (x * 374761393 + z * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  // grass and roads: four pictures are enough for all empty plots, the fifth is the wild land outside
  const sheet = () => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 32 * PX;
      return cv;
    },
    matOf = (cv) => {
      const t = new T.CanvasTexture(cv);
      t.encoding = T.sRGBEncoding;
      t.anisotropy = 4;
      return new T.MeshLambertMaterial({ map: t });
    },
    tile = new T.PlaneGeometry(32, 32),
    sand = (h) => 'rgb(' + [205 - h * 14, 184 - h * 12, 142 - h * 12].map(Math.round) + ')';
  const TURF = [0, 1, 2, 3, 4].map((n) => {
    const cv = sheet(),
      c = cv.getContext('2d');
    for (let z = 0; z < 32; z++)
      for (let x = 0; x < 32; x++) {
        const X = x + n * 32,
          h = hash(X, z),
          road = n < 4 && (x < 2 || x > 29 || z < 2 || z > 29);
        c.fillStyle = road
          ? sand(h)
          : 'rgb(' +
            [126 + h * 14 + hash(X >> 2, z >> 2) * 10, 166 + h * 12 + hash(X >> 2, z >> 2) * 8, 88 + h * 12].map(
              Math.round,
            ) +
            ')';
        c.fillRect(x * PX, z * PX, PX, PX);
        if (!road && h > 0.93) {
          c.fillStyle = h > 0.975 ? '#f3e7a0' : '#8fbf58';
          c.fillRect(x * PX + 4, z * PX + 3, 3, 3);
        }
      }
    return { cv, mat: matOf(cv) };
  });
  // a list of cells is told as places inside the plot: a start and a length, again and again
  const each = (runs, f) => {
      for (let i = 0; i < runs.length; i += 2) for (let k = runs[i], e = k + runs[i + 1]; k < e; k++) f(k & 31, k >> 5);
    },
    many1 = (runs) => {
      let n = 0;
      for (let i = 1; i < runs.length; i += 2) n += runs[i];
      return n;
    };
  // the ground of one plot: its own picture only where somebody lives or the square around the well lies
  function paint(ch) {
    const d = ch.d,
      turf = TURF[ch.wild ? 4 : Math.floor(hash(ch.i, ch.j) * 4)],
      p = d && P.get(d.p),
      w = d && d.world,
      square = Math.abs(ch.x - 96) < 32 && Math.abs(ch.z - 96) < 32,
      key = d ? JSON.stringify([d.cv, d.p, d.by, p && p.color, w && [w.feel.ground, w.zones]]) : '';
    if (ch.painted === key) return;
    ch.painted = key;
    if (!square && !(d && (d.p || d.floor.some((f) => !f[0])))) {
      ch.ground.material = turf.mat;
      return;
    }
    if (!ch.own) {
      ch.own = sheet();
      ch.mat = matOf(ch.own);
    }
    ch.ground.material = ch.mat;
    const g2 = ch.own.getContext('2d');
    g2.setTransform(1, 0, 0, 1, 0, 0);
    g2.drawImage(turf.cv, 0, 0);
    // between two plots of one player there is no road: the grass goes on
    if (d && d.by) {
      const g = (x, z, w, h) => g2.drawImage(turf.cv, 40, 40, w * PX, h * PX, x * PX, z * PX, w * PX, h * PX),
        on = (b) => d.by & b;
      if (on(8)) g(0, 2, 2, 29);
      if (on(16)) g(31, 2, 1, 29);
      if (on(2)) g(2, 0, 29, 2);
      if (on(64)) g(2, 31, 29, 1);
      if (on(1) && on(2) && on(8)) g(0, 0, 2, 2);
      if (on(4) && on(2) && on(16)) g(31, 0, 1, 2);
      if (on(32) && on(64) && on(8)) g(0, 31, 2, 1);
      if (on(128) && on(64) && on(16)) g(31, 31, 1, 1);
    }
    g2.setTransform(1, 0, 0, 1, -ch.ox * PX, -ch.oz * PX);
    if (square)
      for (let z = ch.oz; z < ch.oz + 32; z++)
        for (let x = ch.ox; x < ch.ox + 32; x++)
          if (Math.hypot(x - 95.5, z - 95.5) < 9) {
            g2.fillStyle = sand(hash(x, z));
            g2.fillRect(x * PX, z * PX, PX, PX);
          }
    if (w && w.feel.ground) {
      const on = (v, a, b) => (v < -14 ? !!(d.by & a) : v > 14 ? !!(d.by & b) : true);
      for (let z = -16; z <= 15; z++)
        for (let x = -16; x <= 15; x++) {
          if (!on(x, 8, 16) || !on(z, 2, 64)) continue;
          g2.globalAlpha = 0.72 + hash(ch.x + x, ch.z + z) * 0.28;
          g2.fillStyle = w.feel.ground;
          g2.fillRect((ch.x + x) * PX, (ch.z + z) * PX, PX, PX);
        }
      g2.globalAlpha = 1;
    }
    for (const f of d ? d.floor : [])
      if (!f[0])
        each(f[2], (a, b) => {
          const x = ch.ox + a,
            z = ch.oz + b;
          g2.fillStyle = f[1];
          g2.fillRect(x * PX, z * PX, PX, PX);
          g2.fillStyle = hash(x, z) > 0.5 ? '#ffffff14' : '#00000010';
          g2.fillRect(x * PX, z * PX, PX, PX);
        });
    // the edge of the land of a player; between two of their plots there is none, the line goes on over the road
    if (p && !p.npc) {
      g2.strokeStyle = p.color;
      g2.lineWidth = 4;
      g2.setLineDash([18, 12]);
      if (!d.by) g2.strokeRect((ch.x - 14.5) * PX, (ch.z - 14.5) * PX, 30 * PX, 30 * PX);
      else {
        const [nw, n, ne, w1, e1, sw, s, se] = [1, 2, 4, 8, 16, 32, 64, 128].map((b) => d.by & b),
          A0 = -14.5,
          B0 = 15.5,
          A1 = -16,
          B1 = 16,
          seg = (x0, z0, x1, z1) => {
            g2.beginPath();
            g2.moveTo((ch.x + x0) * PX, (ch.z + z0) * PX);
            g2.lineTo((ch.x + x1) * PX, (ch.z + z1) * PX);
            g2.stroke();
          };
        if (!n) seg(w1 ? A1 : A0, A0, e1 ? B1 : B0, A0);
        if (!s) seg(w1 ? A1 : A0, B0, e1 ? B1 : B0, B0);
        if (!w1) seg(A0, n ? A1 : A0, A0, s ? B1 : B0);
        if (!e1) seg(B0, n ? A1 : A0, B0, s ? B1 : B0);
        /* a corner where one plot of the four is missing */ if (n && w1 && !nw) {
          seg(A1, A0, A0, A0);
          seg(A0, A1, A0, A0);
        }
        if (n && e1 && !ne) {
          seg(B1, A0, B0, A0);
          seg(B0, A1, B0, A0);
        }
        if (s && w1 && !sw) {
          seg(A1, B0, A0, B0);
          seg(A0, B1, A0, B0);
        }
        if (s && e1 && !se) {
          seg(B1, B0, B0, B0);
          seg(B0, B1, B0, B0);
        }
      }
      g2.setLineDash([]);
      g2.fillStyle = p.color + '55';
      g2.fillRect((ch.x - 1.5) * PX, (ch.z - 1.5) * PX, 30, 30);
    }
    for (const z of w ? w.zones : []) {
      if (z.level) continue;
      g2.beginPath();
      g2.arc(z.x * PX, z.z * PX, z.r * PX, 0, TAU);
      const zc = (p || {}).color || '#ffffff';
      g2.fillStyle = zc + '40';
      g2.fill();
      g2.lineWidth = 4;
      g2.strokeStyle = zc;
      g2.setLineDash([10, 7]);
      g2.stroke();
      g2.setLineDash([]);
    }
    ch.mat.map.needsUpdate = true;
  }
  const woods = new T.Group();
  scene.add(woods);
  const TREE = [
    [
      [0, 0, 0, 0.5, 1.3, 0.5, '#7a5230'],
      [0, 1.2, 0, 2.6, 1.1, 2.6, '#4c8a3c'],
      [0, 2.2, 0, 1.9, 1, 1.9, '#589a45'],
      [0, 3.1, 0, 1, 0.9, 1, '#66aa50'],
    ],
    [
      [0, 0, 0, 0.5, 1.6, 0.5, '#6f5337'],
      [0, 1.5, 0, 2.8, 1.8, 2.6, '#6fa243'],
      [0.5, 3.1, 0.2, 1.6, 0.9, 1.6, '#80b34e'],
    ],
    [
      [0, 0, 0, 1.3, 0.8, 1.1, '#9aa0a0'],
      [0.5, 0, 0.5, 0.8, 0.5, 0.8, '#868c8c'],
    ],
  ];
  // trees stand where nobody lives, and thicker outside the land
  let WOOD = null,
    bare = true;
  function plant() {
    bare = false;
    empty(woods);
    if (!WOOD) WOOD = TREE.map(merged);
    const X = Math.floor(target.x / 32) * 32,
      Z = Math.floor(target.z / 32) * 32,
      lists = [[], [], []];
    woods.position.set(X, 0, Z);
    for (const ch of CH.values()) {
      if (!ch.trees || KART.kept(ch.i, ch.j)) continue;
      for (let k = 0; k < (ch.wild ? 16 : 11); k++) {
        const a = hash(ch.i * 97 + k, ch.j * 61 + 5),
          b = hash(ch.i * 31 + 7, ch.j * 89 + k);
        lists[k % 5 === 4 ? 2 : k % 2].push([
          ch.ox - X + 4 + a * 24,
          ch.oz - Z + 4 + b * 24,
          (ch.wild ? 1.3 : 0.8) + a * 0.6,
          b * TAU,
        ]);
      }
    }
    const m4 = new T.Matrix4(),
      qt = new T.Quaternion(),
      up = new T.Vector3(0, 1, 0);
    lists.forEach((l, i) => {
      if (!l.length) return;
      const m = new T.InstancedMesh(WOOD[i], lit, l.length);
      l.forEach((q, n) =>
        m.setMatrixAt(
          n,
          m4.compose(new T.Vector3(q[0], 0, q[1]), qt.setFromAxisAngle(up, q[3]), new T.Vector3(q[2], q[2], q[2])),
        ),
      );
      m.castShadow = true;
      m.frustumCulled = false;
      woods.add(m);
    });
  }
  const WCOL = { wood: '#a9743f', stone: '#9ba0a6', iron: '#5b6673', light: '#efe6d2', hedge: '#3f8a3a' },
    empty = (g) => {
      while (g.children.length) {
        const c = g.children.pop();
        c.parent = null;
        if (c.dispose) c.dispose();
      }
    };
  // walls, water, walkways and the floors of the sky and of the underground, a mesh for every level so that a level can be hidden
  const wm = new T.MeshLambertMaterial(),
    wt = new T.MeshLambertMaterial({ transparent: true, opacity: 0.92 }),
    beam = new T.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0.32, depthWrite: false }),
    pad = new T.MeshLambertMaterial({ color: 0xf2e6c8 });
  function raise(ch) {
    ch.water = [];
    ch.roof = null;
    const d = ch.d,
      m4 = new T.Matrix4(),
      by = new Map(),
      at = (lv) => {
        ch.used.add(lv);
        let q = by.get(lv);
        if (!q) by.set(lv, (q = { w: [], m: [], b: [], f: [] }));
        return q;
      };
    for (const c of d.cells)
      at(c[0])[c[1] === 'moat' ? 'm' : c[1] === 'bridge' ? 'b' : 'w'].push([
        c[4],
        c[2],
        c[3] || WCOL[c[1]] || WCOL.stone,
      ]);
    for (const f of d.floor)
      if (f[0]) {
        at(f[0]).f.push([f[2], 0, f[1]]);
        if (f[0] > 0) {
          const r = ch.roof || (ch.roof = new Uint8Array(1024));
          each(f[2], (x, z) => {
            r[z * 32 + x] = 1;
          });
        }
      }
    const inst = (l, mat, lv, f) => {
      const n = l.reduce((s, c) => s + many1(c[0]), 0);
      if (!n) return null;
      const m = new T.InstancedMesh(box, mat, n);
      let i = 0;
      for (const c of l)
        each(c[0], (x, z) => {
          const r = f(c, x, z);
          m4.makeScale(r[0], r[1], r[0]);
          m4.setPosition(x + 0.5, r[2] + lv * LH, z + 0.5);
          m.setMatrixAt(i, m4);
          m.setColorAt(
            i++,
            C.set(r[3])
              .convertSRGBToLinear()
              .multiplyScalar(0.9 + hash(ch.ox + x, ch.oz + z) * 0.2),
          );
        });
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.userData.lv = lv;
      ch.g.add(m);
      return m;
    };
    for (const [lv, q] of by) {
      inst(q.w, wm, lv, (c, x, z) => {
        const h = c[1] + ((x + z) % 2 ? 0.25 : 0);
        return [1, h, h / 2, c[2]];
      });
      inst(q.b, wm, lv, () => [1, 0.14, 0.05, '#b98a5a']);
      const w = inst(q.m, wt, lv, () => [1.02, 0.1, 0, '#3f8fc4']);
      if (w) {
        w.castShadow = false;
        ch.water.push(w);
      }
      inst(q.f, wm, lv, (c) => [1, 0.3, -0.15, c[2]]);
    }
  }
  // the stairs in the middle of a world: drawn where the world has more than the ground
  function stairs(ch) {
    const lo = Math.min(0, ...ch.used),
      hi = Math.max(0, ...ch.used);
    if (lo === hi) return;
    for (let lv = lo; lv <= hi; lv++) {
      if (lv) {
        const p = new T.Mesh(box, pad);
        p.scale.set(3, 0.3, 3);
        p.position.set(16.5, lv * LH - 0.15, 16.5);
        p.receiveShadow = true;
        p.userData.lv = lv;
        ch.g.add(p);
      }
      if (lv < hi) {
        const b = new T.Mesh(box, beam);
        b.scale.set(0.7, LH, 0.7);
        b.position.set(16.5, lv * LH + LH / 2, 16.5);
        b.userData.lv = lv < 0 ? lv : lv + 1;
        ch.g.add(b);
      }
    }
  }
  const well = body([
    [0, 0, 0, 2.2, 0.9, 2.2, '#a7aab0'],
    [0, 0.9, 0, 1.6, 0.06, 1.6, '#2c6fa3'],
    [-1, 0.9, 0, 0.18, 1.7, 0.18, '#7a5230'],
    [1, 0.9, 0, 0.18, 1.7, 0.18, '#7a5230'],
    [0, 2.5, 0, 2.8, 0.2, 1.8, '#b5482f'],
    [0, 2.7, 0, 2, 0.2, 1.1, '#b5482f'],
    [0, 1.5, 0, 0.5, 0.5, 0.5, '#8a5a2b', 'bob'],
  ]);
  well.position.set(96, 0, 96);
  scene.add(well);

  // ---------- state from the server ----------
  let WD = new Map(),
    M = { worlds: [], plots: [], still: [], players: [], circles: [], loot: [], hands: [], moves: [], task: null },
    P = new Map(),
    D = [],
    run = '',
    seq = 0,
    lag = null,
    key = '',
    me = null,
    focus = null,
    following = true,
    day = 0.2,
    snaps = 0,
    ST = [];
  const A = new Map();
  // the level the player looks at. On the ground the whole sky above is seen; from a level of the sky, that level and all below it; under the ground only that level
  let VL = 0,
    manual = false,
    skyOn = true,
    roof = false,
    ty = 0,
    shownL = 99,
    F = { on: false, frame() {}, live() {} },
    RC = { on: false, frame() {}, live() {}, tap() {}, near() {} },
    Y = { at() {}, frame() {}, live() {} };
  const vis = (lv) =>
      (F.on || RC.on) && VL >= 0 ? lv >= 0 : VL < 0 ? lv === VL : lv >= 0 && (lv <= VL || (!VL && skyOn && !roof)),
    seen = (lv) => vis(lv) && (VL <= 0 || lv === VL);
  // key: of a guest, only in the memory of this tab, or the word cookie: then the browser itself shows who it is
  const guest = () => (key && key !== 'cookie' ? { 'X-Mm-Guest': key } : {}),
    get = async (u) => {
      const r = await fetch(API + u, { cache: 'no-store', headers: guest() });
      if (!r.ok)
        throw Object.assign(new Error('http ' + r.status), { status: r.status, j: await r.json().catch(() => ({})) });
      return r.json();
    },
    post = async (u, b) => {
      const r = await fetch(API + u, {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json' }, guest()),
        body: JSON.stringify(b),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(j.error || 'http ' + r.status), { status: r.status });
      return j;
    };
  // ---------- plots come and go with the place one looks at ----------
  // the server is asked for the plots within reach; the grass and the roads are drawn a little farther, they cost nothing
  const reach = () => Math.round(Math.min(112, 16 + dist * 0.95)),
    todo = new Set();
  let fitAt = 0,
    asking = false,
    mapAt = 0,
    ringAt = 0;
  function fit() {
    const r = Math.min(180, 24 + dist * 1.15),
      a = Math.floor((target.x - r) / 32),
      b = Math.floor((target.x + r) / 32),
      c = Math.floor((target.z - r) / 32),
      e = Math.floor((target.z + r) / 32);
    let less = false;
    for (let j = c; j <= e; j++)
      for (let i = a; i <= b; i++) {
        const k = numOf(i, j);
        if (CH.has(k)) continue;
        const g = new T.Group(),
          m = new T.Mesh(tile, TURF[0].mat),
          ch = {
            k,
            i,
            j,
            ox: i * 32,
            oz: j * 32,
            x: i * 32 + 16,
            z: j * 32 + 16,
            wild: typeof k === 'string',
            trees: typeof k === 'string',
            d: null,
            mv: -1,
            want: -1,
            g,
            ground: m,
            used: new Set(),
            st: [],
            water: [],
            roof: null,
          };
        g.position.set(ch.ox, 0, ch.oz);
        m.rotation.x = -Math.PI / 2;
        m.position.set(ch.x, 0, ch.z);
        m.receiveShadow = true;
        scene.add(g, m);
        CH.set(k, ch);
        paint(ch);
        bare = true;
      }
    for (const ch of CH.values())
      if (Math.abs(ch.x - target.x) > r + 60 || Math.abs(ch.z - target.z) > r + 60) {
        less = less || !!ch.d;
        drop(ch);
        bare = true;
      }
    if (less) merge();
    if (bare) plant();
  }
  function drop(ch) {
    ch.d = null;
    build(ch);
    if (ch.mat) {
      ch.mat.map.dispose();
      ch.mat.dispose();
    }
    scene.remove(ch.g, ch.ground);
    todo.delete(ch);
    CH.delete(ch.k);
  }
  function build(ch) {
    empty(ch.g);
    ch.used = new Set();
    if (ch.d) {
      raise(ch);
      stills(ch);
      stairs(ch);
    } else {
      ch.water = [];
      ch.st = [];
      ch.roof = null;
      for (const a of [...A.values()]) if (a.still && a.ch === ch.k) gone(a);
    }
    paint(ch);
  }
  // what the server says about the plots in view: a number that has changed is a plot to ask for, a plot it does not name is empty
  function numbers(v, x, z, r) {
    const named = new Set();
    let less = false;
    for (let i = 0; i < v.length; i += 3) {
      named.add(v[i]);
      const ch = CH.get(v[i]);
      if (!ch) continue;
      ch.want = v[i + 1];
    }
    const a = (x - r) >> 5,
      b = (x + r) >> 5,
      c = (z - r) >> 5,
      e = (z + r) >> 5;
    for (const ch of CH.values()) {
      if (ch.wild || ch.i < a || ch.i > b || ch.j < c || ch.j > e || named.has(ch.k)) continue;
      if (!ch.trees) ch.trees = bare = true;
      if (ch.d) {
        ch.d = null;
        ch.mv = ch.want = -1;
        build(ch);
        less = true;
      }
    }
    if (less) merge();
  }
  // walls, floors and still things come only when they changed: the page tells which version of a plot it has
  async function refresh(x, z, r) {
    const now = Date.now(),
      l = [...CH.values()]
        .filter((c) => c.want !== c.mv && c.want !== -1)
        .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    if (asking || !((l.length && (l.some((c) => !c.d) || now - mapAt > 1500)) || now - ringAt > 20000)) return;
    asking = true;
    mapAt = ringAt = now;
    try {
      const ask = l.slice(0, 40),
        m = await get(
          'map?x=' +
            x +
            '&z=' +
            z +
            '&r=' +
            r +
            '&l=' +
            (ask.map((c) => c.k + ':' + (c.d ? c.d.cv : -1)).join(',') || '-1:0'),
        );
      if (m.run !== run) return;
      for (const p of m.players) P.set(p.id, own(p));
      m.circles.forEach(own);
      M.circles = m.circles;
      M.hands = m.hands;
      M.task = m.task;
      M.peace = m.peace;
      for (const c of ask) c.want = c.mv;
      const got = [];
      for (const q of m.plots) {
        const ch = CH.get(q.k);
        if (!ch) continue;
        if (!q.cells) {
          if (!ch.d || ch.d.cv !== q.cv) continue;
          q.cells = ch.d.cells;
          q.floor = ch.d.floor;
          q.still = ch.d.still;
        }
        q.moves.forEach(own);
        q.loot.forEach(own);
        if (q.world) own(q.world);
        got.push([ch, q]);
      }
      await defs(got.flatMap(([, q]) => q.still.map((u) => u[5])));
      for (const [ch, q] of got) {
        if (CH.get(ch.k) !== ch) continue;
        const heavy = !ch.d || ch.d.cv !== q.cv,
          free = !q.p && !q.moves.length;
        if (ch.trees !== free) {
          ch.trees = free;
          bare = true;
        }
        ch.d = q;
        ch.mv = ch.want = q.mv;
        if (heavy) todo.add(ch);
        else paint(ch);
      }
      merge();
    } finally {
      asking = false;
    }
  }
  // the lists that the rest of the page reads, put together from the plots that are here
  function merge() {
    const l = [...CH.values()].filter((c) => c.d);
    M.plots = l.filter((c) => c.d.p).map((c) => ({ p: c.d.p, x: c.x, z: c.z, k: c.k, no: c.d.no }));
    /* the home comes last, so that its word is the one that counts for all the land of a player */ M.worlds = [...l]
      .sort((a, b) => (b.d.no || 0) - (a.d.no || 0))
      .map((c) => c.d.world)
      .filter(Boolean);
    M.loot = l.flatMap((c) => c.d.loot);
    M.moves = [...new Map(l.flatMap((c) => c.d.moves).map((m) => [m.id, m])).values()];
    M.still = l.flatMap((c) => c.d.still);
    WD = new Map(M.worlds.map((w) => [w.p, w]));
    if (P.size > 3000) {
      const need = new Set([...M.plots, ...M.moves, ...M.circles].map((e) => e.p));
      for (const a of A.values()) need.add(a.p);
      for (const id of P.keys()) if (!need.has(id)) P.delete(id);
    }
    M.players = [...P.values()];
    ST = l.flatMap((c) => c.st);
    rings();
    chests();
  }
  // the server was started anew: the numbers of things are other ones now
  function anew() {
    for (const a of [...A.values()]) gone(a);
    for (const ch of [...CH.values()]) drop(ch);
    D = [];
    seq = 0;
    lag = null;
    M.circles = [];
    M.hands = [];
    merge();
    fit();
  }
  // looks are asked for by their numbers, each only once
  async function defs(l) {
    const need = [...new Set(l)].filter((n) => n >= 0 && D[n] === undefined);
    for (let i = 0; i < need.length; i += 300) {
      const ask = need.slice(i, i + 300),
        r = await get('defs?l=' + ask.join(','));
      for (const n of ask) D[n] = null;
      for (const d of r.defs) D[d.n] = window.PROBLEMS.sign(own(d), S);
    }
  }
  const ringOf = (a) => {
    const d = a.d;
    if (!d.field) return;
    const c = new T.Mesh(
      new T.RingGeometry(d.field.r - 0.25, d.field.r, 48),
      new T.MeshBasicMaterial({
        color: d.field.color,
        transparent: true,
        opacity: 0.5,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    c.rotation.x = -Math.PI / 2;
    c.position.y = 0.07 - a.fly;
    a.g.add(c);
  };
  function actor(u) {
    const d = D[u[5]];
    if (!d) return null;
    const tint = u[12] || '',
      g = many(d.look, d.crowd, d.ext, u[0], tint),
      lf = u[10] || 0,
      lv = Math.round(lf),
      a = {
        id: u[0],
        d,
        g,
        n: u[5],
        pose: 0,
        tint,
        text: '',
        lv,
        lf,
        ly: lf * LH,
        size: (u[11] || 10) / 10,
        x: u[1] / 20,
        z: u[2] / 20,
        a: u[3] / 20,
        from: null,
        to: null,
        step: Math.random() * 9,
        r: Math.max(0.6, Math.min(d.ext, 8)),
        tall: d.look.reduce((m, b) => Math.max(m, b[1] + b[4]), 0.5),
        p: u[9],
        down: 0,
        hand: null,
        fly: d.flies ? 2.6 : 0,
      };
    g.position.set(a.x, a.ly, a.z);
    ringOf(a);
    scene.add(g);
    A.set(a.id, a);
    return a;
  }
  // what a line of the server says about a thing besides its place: its state, level, size, colour and the words over it
  function apply(a, u) {
    a.hp = u[4];
    a.st = u[6];
    a.p = u[9];
    a.lf = u[10] || 0;
    a.lv = Math.round(a.lf);
    a.ride = u[14] || 0;
    a.hi = (u[15] || 0) / 10;
    a.roll = ((u[16] || 0) * Math.PI) / 180;
    a.lean = ((u[17] || 0) * Math.PI) / 180;
    a.size = (u[11] || 10) / 10;
    const t = u[12] || '',
      s = u[13] || '';
    if (a.pose !== u[8] || a.tint !== t) {
      a.pose = u[8];
      a.tint = t;
      dress(a);
    }
    hands(a, u[7]);
    a.text = s;
  }
  function gone(a) {
    scene.remove(a.g);
    A.delete(a.id);
  }
  // what stands still and never thinks is drawn as one mesh for all things of a kind on a level: a thousand houses cost the screen little.
  // A still thing with moving parts (a mill, a beacon) stays a thing of its own, so that its parts turn
  const formOf = (d) => d.form || (d.form = shape(d.look));
  function stills(ch) {
    const st = (ch.st = []),
      by = new Map(),
      keep = new Set(),
      m4 = new T.Matrix4(),
      qt = new T.Quaternion(),
      up = new T.Vector3(0, 1, 0),
      P3 = new T.Vector3(),
      S3 = new T.Vector3();
    if (parts.size > 4000) parts.clear();
    for (const u of ch.d.still) {
      const d = D[u[5]];
      ch.used.add(u[10] || 0);
      if (!d) continue;
      const s = formOf(d);
      if (s.moves.length || s.words.length) {
        keep.add(u[0]);
        let a = A.get(u[0]);
        if (a && a.n !== u[5]) {
          gone(a);
          a = null;
        }
        if (!a) a = actor(u);
        if (a) {
          a.still = 1;
          a.ch = ch.k;
          a.q = null;
          a.x = u[1] / 20;
          a.z = u[2] / 20;
          a.a = u[3] / 20;
          apply(a, u);
          a.ly = a.lv * LH;
        }
        continue;
      }
      const lv = u[10] || 0,
        k = u[5] + '|' + lv + '|' + (u[12] || ''),
        size = (u[11] || 10) / 10;
      let l = by.get(k);
      if (!l) by.set(k, (l = []));
      l.push(u);
      st.push({
        id: u[0],
        d,
        x: u[1] / 20,
        z: u[2] / 20,
        lv,
        ly: lv * LH + (d.up || 0),
        p: u[9],
        st: u[6],
        fly: 0,
        r: Math.max(0.6, Math.min(d.ext, 8)) * size,
        tall: d.look.reduce((m, b) => Math.max(m, b[1] + b[4]), 0.5) * size,
      });
    }
    for (const a of [...A.values()]) if (a.still && a.ch === ch.k && !keep.has(a.id)) gone(a);
    for (const l of by.values()) {
      const u0 = l[0],
        d = D[u0[5]],
        s = formOf(d),
        lv = u0[10] || 0,
        [lit1, glow1] = tinted(u0[12] || ''),
        add = (geo, mat, shade) => {
          const m = new T.InstancedMesh(geo, mat, l.length);
          l.forEach((u, i) => {
            const k = (u[11] || 10) / 10;
            m.setMatrixAt(
              i,
              m4.compose(
                P3.set(u[1] / 20 - ch.ox, lv * LH + (d.up || 0), u[2] / 20 - ch.oz),
                qt.setFromAxisAngle(up, u[3] / 20),
                S3.set(k, k * (u[6] === 1 ? 0.25 : 1), k),
              ),
            );
          });
          m.castShadow = shade;
          m.receiveShadow = true;
          m.frustumCulled = false;
          m.userData.lv = lv;
          ch.g.add(m);
        };
      if (s.still) add(s.still, lit1, true);
      if (s.glow) add(s.glow, glow1, false);
    }
  }
  const RINGS = new Set(['hide', 'found', 'open', 'cash', 'home', 'won', 'saved', 'fell', 'grab']);
  let bad = 0;
  async function poll() {
    try {
      fit();
      const X = Math.round(target.x),
        Z = Math.round(target.z),
        R = reach(),
        r = await get('live?since=' + seq + '&x=' + X + '&z=' + Z + '&r=' + R);
      bad = 0;
      if (r.run !== run) {
        if (run) anew();
        run = r.run;
        seq = 0;
      }
      await defs(r.u.flatMap((u) => [u[5], u[7]]));
      if (!RC.on) {
        F.live(r.fly);
        if (!F.on) RC.live(r.race);
      }
      numbers(r.v, X, Z, R);
      refresh(X, Z, R).catch(() => {});
      $('pop').textContent = S.pop(r.people[0], r.people[1]);
      const now = performance.now() / 1000,
        l = now - r.t;
      lag = lag === null || Math.abs(l - lag) > 2 ? l : lag * 0.9 + l * 0.1;
      day = r.day;
      Y.live(r.life, r.run);
      const alive = new Set();
      for (const u of r.u) {
        alive.add(u[0]);
        let a = A.get(u[0]);
        if (a && a.n !== u[5]) {
          gone(a);
          a = null;
        }
        if (!a) a = actor(u);
        if (!a) continue;
        a.still = 0;
        a.q = a.q || [];
        if (!a.q.length || r.t > a.q[a.q.length - 1].t) a.q.push({ t: r.t, x: u[1] / 20, z: u[2] / 20, a: u[3] / 20 });
        if (a.q.length > 6) a.q.shift();
        apply(a, u);
      }
      for (const a of [...A.values()]) if (!alive.has(a.id) && !a.still) gone(a);
      const first = seq === 0;
      for (const e of r.ev)
        if (e.n > seq) {
          seq = e.n;
          if (RINGS.has(e.type)) ringAt = 0;
          if (!first) happen(own(e));
        }
      seq = Math.max(seq, r.seq);
      snaps++;
    } catch (e) {
      if (++bad === 4) toast(S.lost, 3000);
      if (e.status === 404 && key) {
        key = '';
      }
    }
    setTimeout(poll, document.hidden ? 4000 : bad ? 2000 : 380);
  }
  function dress(a) {
    const l = a.pose && a.d.poses[a.pose] ? a.d.poses[a.pose] : a.d.look,
      g = many(l, a.d.crowd, a.d.ext, a.id, a.tint);
    g.position.copy(a.g.position);
    g.rotation.copy(a.g.rotation);
    scene.remove(a.g);
    a.g = g;
    a.hand = null;
    a.h = 0;
    ringOf(a);
    scene.add(g);
  }
  function hands(a, h) {
    if (a.h === h) return;
    a.h = h;
    if (a.hand) {
      a.g.remove(a.hand);
      a.hand = null;
    }
    if (!h) return;
    let l = null;
    if (h === -1) {
      const q = M.hands.find((e) => e.u === a.id);
      if (!q) {
        a.h = undefined;
        if (Date.now() - ringAt > 1500) ringAt = 0;
        return;
      }
      l = q.look;
    } else l = D[h] && D[h].look;
    if (l) {
      a.hand = body(l);
      a.hand.position.set(0, a.tall + 0.1, 0);
      a.g.add(a.hand);
    }
  }

  // softly to a place; d: how far the eye stands, lv: the level
  let aim = 0,
    low = 0;
  /* low: how near the view was before a flight */ function look(x, z, d, lv) {
    following = false;
    focus = [x, z];
    if (d) aim = d;
    if (lv !== undefined) level(lv);
    else if (VL) level(0);
    press();
  }

  // ---------- circles, chests ----------
  const ringG = new T.Group(),
    chestG = new T.Group();
  scene.add(ringG, chestG);
  // one small flower for every thank-you that the owner of a world got, at its front; after 24 the number says the rest
  const FLOWERS = 24,
    still0 = new T.Object3D();
  let bloom = null;
  function flowers() {
    if (!bloom)
      bloom = ['#ff8fb1', '#fff4d6', '#b79bff', '#ff9d5c'].map(
        (c) =>
          shape([
            [0, 0, 0, 0.09, 0.62, 0.09, '#3f8f45'],
            [0.13, 0.16, 0, 0.2, 0.06, 0.12, '#5fb35a'],
            [-0.12, 0.28, 0.02, 0.18, 0.06, 0.11, '#5fb35a'],
            [0, 0.6, 0, 0.5, 0.13, 0.17, c],
            [0, 0.6, 0, 0.17, 0.13, 0.5, c],
            [0, 0.62, 0, 0.19, 0.19, 0.19, '#ffcf3a'],
          ]).still,
      );
    const at = bloom.map(() => []);
    for (const q of M.plots) {
      const n = q.no ? 0 : (P.get(q.p) || {}).thx || 0;
      for (let i = 0; i < Math.min(n, FLOWERS); i++) {
        const k = i >> 1,
          side = i % 2 ? 1 : -1,
          row = k % 2;
        at[(i + (i >> 1) + q.k) % bloom.length].push([
          q.x + side * (4.4 + k * 0.8),
          q.z + 15 + row * 0.55,
          0.85 + ((i * 7 + q.k) % 5) * 0.08,
          i * 1.7,
        ]);
      }
      if (n > FLOWERS)
        labels.push({ e: label('tag zone', S.say('flowers', { n })), x: q.x + 6, y: 0.1, z: q.z + 16.5, lv: 0 });
    }
    at.forEach((l, i) => {
      if (!l.length) return;
      const m = new T.InstancedMesh(bloom[i], lit, l.length);
      l.forEach((f, j) => {
        still0.position.set(f[0], 0, f[1]);
        still0.rotation.y = f[3];
        still0.scale.setScalar(f[2]);
        still0.updateMatrix();
        m.setMatrixAt(j, still0.matrix);
      });
      m.castShadow = true;
      m.frustumCulled = false;
      m.userData.lv = 0;
      ringG.add(m);
    });
  }
  function rings() {
    for (const m of ringG.children) if (m.isInstancedMesh) m.dispose();
    ringG.clear();
    flowers();
    const ring = (c, col, lv, y, k, mine) => {
      const g = new T.Mesh(
          new T.CircleGeometry(c.r, 64),
          new T.MeshBasicMaterial({
            color: col,
            transparent: true,
            opacity: (mine ? 0.04 : 0.11) * k,
            depthWrite: false,
          }),
        ),
        o = new T.Mesh(
          new T.RingGeometry(c.r - 0.3, c.r, 72),
          new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95 * k, depthWrite: false }),
        );
      g.rotation.x = o.rotation.x = -Math.PI / 2;
      g.position.set(c.x, y + 0.05, c.z);
      o.position.set(c.x, y + 0.06, c.z);
      g.renderOrder = 1;
      o.renderOrder = 2;
      g.userData.lv = o.userData.lv = lv;
      ringG.add(g, o);
    };
    // a treasure is only a small mark on the ground; its ring is drawn for the one who looks for it (quiet.js decides)
    for (const c of M.circles) {
      if (!Q.ring(c)) continue;
      const p = P.get(c.p),
        col = p ? p.color : '#ffffff',
        mine = me && c.p === me.id,
        lv = c.level || 0;
      ring(c, col, lv, lv * LH, 1, mine);
      if (lv < 0) ring(c, col, 0, 0, 0.45, mine);
    } // one under the ground shows on the ground too, paler: people must know where to go down
    for (const q of Q.spots()) {
      const m = body([
        [0, 0, 0, 1.5, 0.05, 0.34, '#f1e3bd'],
        [0, 0, 0, 0.34, 0.05, 1.5, '#f1e3bd'],
      ]);
      m.position.set(q.x, q.lv * LH + 0.04, q.z);
      m.rotation.y = Math.PI / 4;
      m.userData.lv = q.lv;
      ringG.add(m);
    }
    for (const w of M.worlds)
      for (const z of w.zones)
        if (z.level) {
          const p = P.get(w.p),
            m = new T.Mesh(
              new T.CircleGeometry(z.r, 40),
              new T.MeshBasicMaterial({
                color: p ? p.color : '#ffffff',
                transparent: true,
                opacity: 0.3,
                depthWrite: false,
              }),
            );
          m.rotation.x = -Math.PI / 2;
          m.position.set(z.x, z.level * LH + 0.04, z.z);
          m.userData.lv = z.level;
          ringG.add(m);
        }
  }
  function chests() {
    chestG.clear();
    for (const l of M.loot) {
      const g = body(l.look),
        s = l.state === 'safe' ? 1 : 1.5,
        lv = l.state === 'safe' ? 0 : l.level || 0;
      g.position.set(l.x + 0.5, lv * LH + 0.05, l.z + 0.5);
      if (l.state === 'safe') g.position.set(l.x - 0.2, 0.05, l.z - 0.2);
      g.scale.setScalar(s);
      g.userData.hop = l.state === 'ground';
      g.userData.y0 = lv * LH;
      g.userData.lv = lv;
      chestG.add(g);
    }
    if (Q.own() && me && me.treasure && me.treasure.state === 'hidden' && me.treasure.at) {
      const q = M.circles.find((c) => c.p === me.id);
      if (q) {
        const m = new T.Mesh(new T.ConeGeometry(0.4, 1, 4), new T.MeshBasicMaterial({ color: 0xffd23f })),
          lv = me.treasure.at[2] || 0;
        m.rotation.x = Math.PI;
        m.position.set(me.treasure.at[0], lv * LH + 2.2, me.treasure.at[1]);
        m.userData.pin = 1;
        m.userData.y0 = lv * LH;
        m.userData.lv = lv;
        chestG.add(m);
      }
    }
  }

  // ---------- what happens ----------
  const bits = [],
    tracers = [];
  const bitM = new T.InstancedMesh(new T.BoxGeometry(0.16, 0.16, 0.16), new T.MeshBasicMaterial(), 420);
  bitM.frustumCulled = false;
  bitM.setColorAt(0, C.set('#ffffff'));
  bitM.count = 0;
  scene.add(bitM);
  // f is the height of the floor the bits fall on: the level where it happened
  const burst = (x, y, z, c, n, v, up, g, f) => {
    for (let i = 0; i < n && bits.length < 420; i++) {
      const a = Math.random() * TAU,
        s = v * (0.4 + Math.random());
      bits.push({
        x,
        y,
        z,
        f: f || 0,
        vx: Math.cos(a) * s,
        vz: Math.sin(a) * s,
        vy: up * (0.5 + Math.random()),
        g: g === undefined ? 12 : g,
        t: 0,
        l: 0.6 + Math.random() * 0.7,
        c: Array.isArray(c) ? c[i % c.length] : c,
      });
    }
  };
  let toastT = 0;
  function toast(t, ms) {
    $('toast').textContent = t;
    $('toast').classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => {
      $('toast').classList.remove('on');
      toastT = setTimeout(() => {
        $('toast').textContent = '';
      }, 600);
    }, ms || 2600);
  }
  function happen(e) {
    const a = A.get(e.id),
      my = me && a && a.id === me.hero,
      f = a ? a.lv * LH : (e.l || 0) * LH;
    if (e.news) {
      Q.news(e);
      Q.built(e);
    }
    if (e.type === 'say' && a) Q.talk(a, e.text);
    else if (e.type === 'voice') {
      if (a) Q.voice(a, e.text, my, e.p);
    } else if (e.type === 'jump') {
      burst(e.x, f + 0.8, e.z, ['#ffffff', '#bfe3ff'], 18, 2.4, 5, 12, f);
      burst(e.X, f + 0.8, e.Z, ['#ffffff', '#ffd23f'], 18, 2.4, 5, 12, f);
      if (a) {
        a.q = [];
        a.x = e.X;
        a.z = e.Z;
        a.ly = f;
      }
    } else if (e.type === 'dig') {
      burst(e.x, f + 0.2, e.z, '#7a5a38', 14, 2, 4, 12, f);
      Q.dug(e, a ? a.lv : 0, my);
    } else if (e.type === 'found' && me && e.p === me.id && e.hero) {
      toast(me.guest ? S.foundGuest : S.found, 4000);
      Q.hint(me.guest ? S.foundGuest : S.found, 20000);
    } else if (e.type === 'won') {
      const h = me && e.p === me.id;
      burst(
        h && a ? a.x : e.x || 96,
        1.5,
        h && a ? a.z : e.z || 98,
        ['#ffd23f', '#e4572e', '#3f88c5', '#2a9d6f'],
        60,
        4,
        8,
      );
      if (h) toast(S.mine.won(e), 4000);
    } else if (e.type === 'hit') {
      const b = A.get(e.to),
        x = b ? b.x : e.x,
        z = b ? b.z : e.z;
      if (x !== undefined) burst(x, f + (b ? Math.min(b.tall * 0.6, 2) : 1), z, '#fff3c0', 6, 2.4, 3, 12, f);
      if (b) b.flash = 1;
      if (a) a.lunge = 1;
    } else if (e.type === 'shot' && a)
      tracers.push({
        x: a.x,
        y: f + Math.min(a.tall * 0.7, 3) + a.fly,
        z: a.z,
        X: e.x,
        Z: e.z,
        f,
        t: 0,
        l: Math.max(0.08, Math.hypot(e.x - a.x, e.z - a.z) / 22),
        c: e.c,
        over: e.over,
        s: e.s,
      });
    else if (e.type === 'boom') {
      burst(e.x, f + 0.5, e.z, ['#ffb13d', '#ff6b35', '#5b5b63'], 30, e.r * 1.6, 6, 12, f);
    } else if (e.type === 'crash') burst(e.x, f + 1, e.z, ['#9ba0a6', '#7b8087', '#a9743f'], 22, 2.6, 5, 12, f);
    else if (e.type === 'lay')
      burst(
        e.x,
        f + 0.4,
        e.z,
        e.k === 'moat' ? ['#7a5a38', '#5f4a30', '#3f8fc4'] : ['#b9bdc3', '#a9743f'],
        12,
        2,
        4,
        12,
        f,
      );
    else if (e.type === 'out') burst(e.x, f + 1, e.z, ['#ffffff', '#ffd23f'], 14, 2, 4, 12, f);
    else if (e.type === 'sound') {
      if (sndOn && AC && Math.hypot(e.x - target.x, e.z - target.z) < 46 && vis(e.lv || 0))
        notes(e.s, 220, 'square', AC.currentTime + 0.02, AC.destination, 0.045);
    } else if (e.type === 'fx' && a) {
      const k = e.k,
        y = f + (a.tall + a.fly) * a.size + (a.d.up || 0);
      if (k === 'rain' || k === 'snow')
        for (let i = 0; i < 26; i++)
          bits.push({
            x: a.x + (Math.random() - 0.5) * 2 * e.r,
            y: y + Math.random(),
            z: a.z + (Math.random() - 0.5) * 2 * e.r,
            f,
            vx: 0,
            vz: 0,
            vy: k === 'rain' ? -9 : -2,
            g: 0,
            t: 0,
            l: k === 'rain' ? 0.5 : 1.6,
            c: e.c,
          });
      else
        burst(
          a.x,
          f + (y - f) * 0.8,
          a.z,
          k === 'confetti' ? ['#ffd23f', '#e4572e', '#3f88c5', '#2a9d6f', e.c] : e.c,
          k === 'smoke' ? 16 : 22,
          e.r,
          k === 'smoke' || k === 'hearts' ? 2 : 5,
          k === 'smoke' || k === 'hearts' || k === 'light' ? -1.5 : 12,
          f,
        );
    }
  }
  /* a letter that was withdrawn, things that went home: said once on this page, also when it was closed at that moment */ const told =
    (at) => {
      try {
        if (at) localStorage.mmTold = at;
        return +(localStorage.mmTold || 0);
      } catch (x) {
        return Infinity;
      }
    };
  let inboxAt = 0;
  async function mine(quiet) {
    if (!key) return;
    const asked = key;
    try {
      const r = await get('me');
      if (key !== asked) return;
      const old = me;
      me = r;
      if (r.steps && window.MMStat) window.MMStat.steps(() => post('step'));
      if (!old && r.at && following && !r.guest) target.set(r.at[0], 0, r.at[1]);
      hud();
      if (!old || !old.treasure || (r.treasure && JSON.stringify(old.treasure) !== JSON.stringify(r.treasure)))
        chests();
      const seen = told();
      for (const e of r.inbox || [])
        if (e.at > inboxAt) {
          const l = (e.type === 'withdrawn' || e.type === 'left') && e.at > seen;
          if (l) told(e.at);
          if ((inboxAt || l) && S.mine[e.type] && e.type !== 'won') Q.inbox(e, S.mine[e.type](own(e)));
        }
      if (r.inbox && r.inbox.length) inboxAt = Math.max(inboxAt, r.inbox[r.inbox.length - 1].at);
      else inboxAt = inboxAt || 1;
    } catch (e) {
      if ((e.status === 404 || e.status === 410) && key === asked) {
        key = '';
        me = null;
        hud();
        const dead = e.j && (e.j.back ? { at: 0, back: e.j.back, from: e.j.from } : e.j.dead);
        if (quiet !== true) E.lost(dead);
        return dead;
      }
    }
  }
  function hud() {
    Q.bar();
    E.tick();
  }

  // ---------- the player's hands ----------
  const ray = new T.Raycaster(),
    V = new T.Vector3(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), 0),
    target = new T.Vector3(96, 0, 100);
  let dist = innerWidth < innerHeight ? 54 : 40,
    yaw = 0,
    drag = null,
    pinch = 0;
  const ptr = new Map(),
    flag = new T.Mesh(
      new T.RingGeometry(0.35, 0.55, 24),
      new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }),
    );
  flag.rotation.x = -Math.PI / 2;
  flag.visible = false;
  scene.add(flag);
  // the texts over the world, the cards, the news and the bar: quiet.js
  const Q = window.QUIET({
    S,
    T,
    A,
    P,
    CH,
    cam,
    $,
    esc,
    LH,
    vis,
    seen,
    target,
    plotOf: (x, z) => plotOf(x, z),
    own,
    get,
    guest: () => guest(),
    post: (...a) => post(...a),
    get me() {
      return me;
    },
    get M() {
      return M;
    },
    get WD() {
      return WD;
    },
    get ST() {
      return ST;
    },
    get VL() {
      return VL;
    },
    get dist() {
      return dist;
    },
    get following() {
      return following;
    },
    look,
    ready: (e) => !!RC.on && RC.ready(e),
    order: (o) => order(o),
    visit: (c) => visit(c),
    connect: (want) => E.open(want),
    came: (want) => E.came(want),
    when: (t) => E.when(t),
    changed: () => E.changed(),
    alone: (id) => alone(id),
    copy: (...a) => copy(...a),
    rings: () => rings(),
    get race() {
      return RC;
    },
    chests: () => chests(),
    mine: () => mine(),
    follow: () => {
      following = true;
      manual = false;
      focus = null;
      press();
    },
  });
  // a click lands on the level the player looks at
  const spot = (x, y) => {
    ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, cam);
    return ray.ray.intersectPlane(plane, V)
      ? [Math.min(EDGE - 2, Math.max(2, V.x)), Math.min(EDGE - 2, Math.max(2, V.z))]
      : null;
  };
  function order(o, now) {
    if (!key) return;
    post('order', { orders: [o], now: now !== false }).catch(() => {});
  }
  function click(x, y) {
    Q.touched();
    const beast = Y.at(x, y);
    if (Q.tap(x, y, beast) || RC.tap(x, y)) return;
    let hit = null,
      best = 30;
    const probe = (a) => {
      if ((me && a.id === me.hero) || !vis(a.lv)) return;
      V.set(a.x, a.tall * 0.5 + a.fly + a.ly, a.z).project(cam);
      const px = ((V.x + 1) / 2) * innerWidth,
        py = ((1 - V.y) / 2) * innerHeight,
        r = Math.max(16, ((a.r * innerHeight) / dist) * 0.9),
        d = Math.hypot(px - x, py - y);
      if (d < r && d < best + a.r * 6 && V.z < 1) {
        best = d;
        hit = a;
      }
    };
    for (const a of A.values()) probe(a);
    for (const a of ST) probe(a);
    if (beast && (!hit || beast.d < best * 0.6)) {
      Y.tap(beast.v);
      return;
    }
    // a board of a problem is wide: a finger anywhere on it means the board, not the ground behind it
    if (!hit) {
      const ids = new Set(M.moves.flatMap((m) => m.pu || [])),
        on = (a) => {
          const w = a.d.look.reduce((m, b) => Math.max(m, Math.abs(b[0]) + b[3] / 2), 0.5),
            at = (p, q) => {
              V.set(p, q + a.fly + a.ly, a.z).project(cam);
              return [((V.x + 1) / 2) * innerWidth, ((1 - V.y) / 2) * innerHeight, V.z];
            },
            p = at(a.x - w, a.tall),
            q = at(a.x + w, 0);
          return p[2] < 1 && x > p[0] && x < q[0] && y > p[1] && y < q[1];
        };
      for (const a of [...A.values(), ...ST]) if (!hit && ids.has(a.id) && vis(a.lv) && on(a)) hit = a;
    }
    const by = hit ? null : Y.at(x, y, true);
    if (by) {
      Y.tap(by.v);
      return;
    }
    const s = spot(x, y);
    if (!s) return;
    const loot = M.loot.find(
      (l) => l.state === 'ground' && (l.level || 0) === VL && Math.hypot(l.x - s[0], l.z - s[1]) < 2,
    );
    if (loot) {
      order({ take: [loot.x, loot.z, VL] });
      mark(loot.x, loot.z);
      return;
    }
    if (hit && hit.d.item) {
      order({ take: hit.id });
      return;
    }
    // a thing with strength is looked at; through a thing without strength one may walk, so the click also sends the person there
    const walk = !hit || (hit.d.soft && hit.d.kind !== 'person');
    if (hit) {
      Q.info(hit);
      if (Q.asks(hit) || (!walk && hit.d.solid)) return; /* reading a board is no walk: the view stays where it is */
    } else Q.ground(s[0], s[1]);
    const c = M.circles.find(
      (q) => (!me || q.p !== me.id) && Q.ring(q) && (q.level || 0) === VL && Math.hypot(q.x - s[0], q.z - s[1]) < q.r,
    );
    if (!c && (!me || me.guest)) return;
    mark(s[0], s[1]);
    if (walk) order(c ? { dig: [s[0], s[1], VL] } : { go: [s[0], s[1], VL] });
    /* somebody who looks at a world far away stays there with their eyes: the view does not run home to their little person */ const h =
      A.get(me.hero);
    if (h && Math.hypot(h.x - s[0], h.z - s[1]) < 48) following = true;
    press();
  }
  function mark(x, z) {
    flag.position.set(x, VL * LH + 0.08, z);
    flag.visible = true;
    flag.userData.t = performance.now();
  }
  function press() {
    Q.bar();
  }
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 1) drag = { x: e.clientX, y: e.clientY, far: 0, at: target.clone(), t: performance.now() };
    else {
      drag = null;
      const [a, b] = [...ptr.values()];
      pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!ptr.has(e.pointerId)) return;
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) {
      const [a, b] = [...ptr.values()],
        d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      dist = Math.min(150, Math.max(12, (dist * pinch) / d));
      aim = 0;
      Q.moved();
      pinch = d;
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    drag.far = Math.max(drag.far, Math.hypot(dx, dy));
    if (drag.far > 7) {
      if (following) {
        following = false;
        press();
      }
      Q.moved();
      focus = null;
      const k = (dist * 0.72) / innerHeight;
      target.set(drag.at.x - dx * k, 0, drag.at.z - dy * k * 1.35);
    }
  });
  const up = (e) => {
    if (!ptr.delete(e.pointerId)) return;
    if (drag && drag.far <= 7 && e.type === 'pointerup') click(e.clientX, e.clientY);
    drag = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      aim = 0;
      Q.moved();
      dist = Math.min(150, Math.max(12, dist * Math.exp(e.deltaY * 0.001)));
    },
    { passive: false },
  );
  // up into the sky and down under the ground: the buttons at the side, or PageUp and PageDown
  // ---------- sound: the melody of the world one looks at and short sounds of things. Nothing is loaded: notes are made on the spot, and only after the visitor pressed the note button
  const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  let AC = null,
    sndOn = false,
    tuneKey = '',
    tuneEnd = 0,
    tuneOut = null;
  function notes(str, tempo, wave, t0, out, vol) {
    const beat = 60 / tempo;
    let t = t0;
    for (const tok of String(str).split(' ').slice(0, 96)) {
      const m = /^(-|[a-g])([#b]?)([1-7]?)(?::([1-8]))?$/.exec(tok);
      if (!m) continue;
      const len = (+m[4] || 1) * beat;
      if (m[1] !== '-') {
        const n = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * ((+m[3] || 4) + 1),
          o = AC.createOscillator(),
          g = AC.createGain();
        o.type = wave;
        o.frequency.value = 440 * Math.pow(2, (n - 69) / 12);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + len * 0.95);
        o.connect(g);
        g.connect(out);
        o.start(t);
        o.stop(t + len);
      }
      t += len;
    }
    return t;
  }
  function music() {
    if (!sndOn || !AC) return;
    const hw = landOf(target.x, target.z),
      f = hw && hw.feel,
      k = f && f.tune ? hw.p + '|' + f.tune + '|' + f.tempo + '|' + f.wave : '';
    if (k !== tuneKey) {
      if (tuneOut) {
        const g = tuneOut;
        g.gain.setTargetAtTime(0, AC.currentTime, 0.12);
        setTimeout(() => g.disconnect(), 900);
        tuneOut = null;
      }
      tuneKey = k;
      tuneEnd = 0;
      if (k) {
        tuneOut = AC.createGain();
        tuneOut.connect(AC.destination);
      }
    }
    if (k && AC.currentTime > tuneEnd - 0.4)
      tuneEnd = notes(
        f.tune,
        f.tempo || 110,
        f.wave || 'triangle',
        Math.max(AC.currentTime + 0.05, tuneEnd),
        tuneOut,
        0.07,
      );
  }
  setInterval(music, 200);
  $('snd').onclick = () => {
    sndOn = !sndOn;
    if (sndOn && !AC) {
      try {
        AC = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        sndOn = false;
      }
    }
    if (AC) {
      if (sndOn) AC.resume();
      else AC.suspend();
    }
    $('snd').setAttribute('aria-pressed', String(sndOn));
    if (!sndOn) return toast(S.sndOff);
    const hw = landOf(target.x, target.z);
    toast(hw && hw.feel && hw.feel.tune ? S.sndOn : S.sndStill, 4000);
  };
  const level = (n) => {
    VL = Math.max(-8, Math.min(8, n));
    manual = true;
  };
  $('lv-up').onclick = () => level(VL + 1);
  $('lv-dn').onclick = () => level(VL - 1);
  $('lv-sky').onclick = () => {
    skyOn = !skyOn;
    $('lv-sky').setAttribute('aria-pressed', String(skyOn));
  };
  $('follow').onclick = () => Q.home();
  $('dig').onclick = () => {
    const a = me && A.get(me.hero);
    if (a) order({ dig: [a.x, a.z] });
  };
  addEventListener('keydown', (e) => {
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (windowKey(e)) return;
    if (e.key === ' ') {
      e.preventDefault();
      $('dig').onclick();
    }
    if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault();
      level(VL + (e.key === 'PageUp' ? 1 : -1));
    }
    const d = {
        ArrowUp: [0, -4],
        ArrowDown: [0, 4],
        ArrowLeft: [-4, 0],
        ArrowRight: [4, 0],
        w: [0, -4],
        s: [0, 4],
        a: [-4, 0],
        d: [4, 0],
      }[e.key],
      h = me && A.get(me.hero);
    if (d && h) {
      e.preventDefault();
      following = true;
      press();
      order({ go: [h.x + d[0], h.z + d[1]] });
    }
    if (e.key === 'Escape') alone('');
  });

  // ---------- my own chat plays; this page only gives it a link and waits ----------
  for (const b of document.querySelectorAll('[data-close]'))
    b.onclick = () => {
      $(b.dataset.close).hidden = true;
      if (b.dataset.close === 'card') Q.close();
    };
  const copy = async (t, b, was) => {
    const old = was || S.copy;
    try {
      await navigator.clipboard.writeText(t);
    } catch (e) {
      const a = document.createElement('textarea');
      a.value = t;
      document.body.append(a);
      a.select();
      document.execCommand('copy');
      a.remove();
    }
    b.textContent = S.copied;
    setTimeout(() => {
      b.textContent = old;
    }, 1800);
  };
  // one window at a time: what opens closes the others, each in its own way
  // a window is open: the keys are for it, and the person behind it stands still. A button reached by Tab is pressed by the space bar
  function windowKey(e) {
    if (e.key === 'Escape') return false;
    if (e.key === ' ' && e.target.matches && e.target.matches('button:focus-visible, summary:focus-visible'))
      return true;
    const w = ['panel', 'worlds', 'news', 'give', 'langs', 'hangar'].map($).find((x) => !x.hidden);
    if (!w) return false;
    const page = { PageUp: -1, PageDown: 1 }[e.key],
      y = { ArrowUp: -60, ArrowDown: 60, Home: -1e6, End: 1e6 }[e.key],
      s =
        (page || y) &&
        [w, ...w.querySelectorAll('*')].find(
          (x) => x.scrollHeight > x.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(x).overflowY),
        );
    if (s) {
      e.preventDefault();
      s.scrollTop += y || page * s.clientHeight * 0.85;
    }
    return true;
  }
  function alone(id) {
    if (id !== 'card') Q.close();
    if (id !== 'panel') E.close();
    for (const w of ['worlds', 'news', 'give', 'langs', 'hangar']) if (w !== id) $(w).hidden = true;
  }
  $('lang').addEventListener('click', () => {
    if (!$('langs').hidden) alone('langs');
  });
  // who this page is, and every way in and back: entry.js
  const E = window.MMEntry({
    S,
    get,
    post,
    copy,
    toast,
    mine,
    alone,
    me: () => me,
    be: async (k) => {
      key = k || 'cookie';
      me = null;
      following = true;
      focus = null;
      const dead = await mine(true);
      if (me && !me.guest) Q.touched();
      return me || { dead };
    },
    hint: (t, stay) => Q.hint(t, stay ? 0 : 20000),
  });
  $('ai').onclick = () => E.open();

  // ---------- the worlds of others and the people who need help ----------
  const maybe = (v) => (Array.isArray(v) ? v.join(', ') : S.let[v]);
  // into the world of somebody else: a player walks in, a guest only looks
  function visit(c) {
    $('worlds').hidden = true;
    if (key && me && !me.guest) {
      order({ visit: c.p, in: 1 });
      following = true;
      manual = false;
      focus = null;
    } else look(c.x, c.z + 1, Math.min(dist, 50));
    press();
  }
  let asked = 0;
  const lists = async (find) => {
    const n0 = ++asked,
      all = $('w-in'),
      box = document.createElement('div'),
      who = document.createElement('div'),
      row = (h, p, dim, b, f) => {
        const d = document.createElement('div');
        d.className = 'w';
        d.innerHTML =
          '<div><h3>' +
          esc(h) +
          '</h3>' +
          (p ? '<p>' + esc(p) + '</p>' : '') +
          (dim ? '<p class="dim">' + esc(dim) + '</p>' : '') +
          '</div>';
        if (b) {
          const q = document.createElement('button');
          q.type = 'button';
          q.textContent = b;
          q.onclick = f;
          d.append(q);
        }
        box.append(d);
      },
      head = (t) => {
        const h = document.createElement('h3');
        h.className = 'w-head';
        h.textContent = t;
        box.append(h);
      };
    const go = (c) => () => visit(c),
      line = (c) => {
        own(c);
        if (me && c.p === me.id) return;
        row(
          (c.name || c.by) + ' · world' + c.n,
          c.about,
          S.owner +
            ' ' +
            c.by +
            '. ' +
            S.build +
            ' ' +
            maybe(c.build) +
            '.' +
            (c.inside ? ' ' + S.inside(c.inside) : '') +
            (c.visits ? ' ' + S.wvisits(c.visits) : ''),
          S.visit,
          go(c),
        );
      };
    const races = get('race?l=1').then(
        (r) => r.list,
        () => [],
      ),
      day = (s) => {
        try {
          return new Date(Date.now() + s * 1000).toLocaleString(S.tongue || 'en', {
            weekday: 'long',
            hour: '2-digit',
            minute: '2-digit',
          });
        } catch (e) {
          return '';
        }
      };
    let r;
    try {
      r = await get(
        'list?x=' +
          Math.round(target.x) +
          '&z=' +
          Math.round(target.z) +
          (find ? '&find=' + encodeURIComponent(find) : ''),
      );
    } catch (e) {
      return;
    }
    if (find && !r.found.length)
      for (const q of theirs(find))
        try {
          r.found.push(
            ...(await get('list?find=' + encodeURIComponent(q))).found.filter((w) => !r.found.some((e) => e.p === w.p)),
          );
        } catch (e) {
          break;
        }
    if (n0 !== asked) return;
    all.replaceChildren(who, box);
    Q.help(who, find || '');
    const ring = () =>
        row(S.raList, S.raListP, '', S.raSit, () => {
          $('worlds').hidden = true;
          RC.take();
        }),
      few = (await races)
        .filter((e) => !find || (e.name + ' ' + e.by + ' ' + S.raBtn).toLowerCase().includes(find.toLowerCase()))
        .slice(0, find ? 12 : 4),
      all1 = !!find && S.raBtn.toLowerCase() === find.toLowerCase();
    if (n0 !== asked) return;
    // the races that other players have built: who is driving now, or when the next common start is
    const runs = (l = few) =>
      l.forEach((e) =>
        row(
          e.name,
          (e.mine ? S.raMine : S.say('raBy', { name: e.by })) +
            (e.now
              ? ' ' + S.say('raNow', { n: e.now })
              : e.in && e.in < 3600
                ? ' ' + S.say('raNextIn', { time: Math.floor(e.in / 60) + ':' + String(e.in % 60).padStart(2, '0') })
                : e.in
                  ? ' ' + S.say('raNextAt', { time: day(e.in) })
                  : ''),
          '',
          S['raSit_' + e.ride] || S.raSit,
          () => {
            $('worlds').hidden = true;
            RC.go(e);
          },
        ),
      );
    if (all1) {
      runs(few.filter((e) => e.mine));
      ring();
      runs(few.filter((e) => !e.mine));
      row(S.raOwnH, S.raOwn);
      return;
    }
    if (r.found) {
      if ((S.raList + ' ' + S.raBtn).toLowerCase().includes(find.toLowerCase())) ring();
      runs();
      if (r.found.length) head(S.wfound(r.found.length, r.all));
      r.found.forEach(line);
      if (!box.children.length) row(S.wnothing, '');
      return;
    }
    const near = new Set(r.near.map((c) => c.p)),
      top = r.top.filter((c) => !near.has(c.p));
    ring();
    runs();
    if (r.near.length) head(S.wnear);
    r.near.forEach(line);
    if (top.length) head(S.wtop);
    top.forEach(line);
    if (!r.near.length && !top.length) row(S.none, S.noneP);
    else head(S.wall(r.all));
  };
  let typed = 0;
  $('w-find').placeholder = S.wfind;
  $('w-find').setAttribute('aria-label', S.wfind);
  $('w-find').oninput = () => {
    clearTimeout(typed);
    typed = setTimeout(() => lists($('w-find').value.trim()), 250);
  };
  const worlds = (find) => {
    alone('worlds');
    $('worlds').hidden = false;
    $('w-find').value = find;
    $('w-in').textContent = '';
    lists(find);
  };
  $('wb').onclick = () => worlds('');
  // ---------- the page of a gift, /world/?give=ID#key: the thing goes into the open code of the game from the person's own GitHub account ----------
  async function givePage() {
    const id = new URLSearchParams(location.search).get('give');
    if (!id || !/^\w{1,24}$/.test(id) || !key) return;
    let g;
    try {
      const r = await fetch(
        API +
          'give?m=' +
          encodeURIComponent(id) +
          (/^[a-z0-9-]{1,40}$/.test(new URLSearchParams(location.search).get('as') || '')
            ? '&name=' + new URLSearchParams(location.search).get('as')
            : ''),
        { cache: 'no-store' },
      );
      if (!r.ok) return;
      g = await r.json();
    } catch (e) {
      return;
    }
    const list = (l) => '<ol>' + l.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ol>',
      put = async (t) => {
        try {
          await navigator.clipboard.writeText(t);
        } catch (e) {
          const a = document.createElement('textarea');
          a.value = t;
          document.body.append(a);
          a.select();
          document.execCommand('copy');
          a.remove();
        }
      };
    $('give-in').innerHTML =
      `<h2>${esc(S.say(g.problem ? 'gvHeadP' : 'gvHead', { title: g.title }))}</h2><p>${esc(S.say('gvBy', { name: g.by }))}${g.said ? ' ' + esc(S.say('gvSaid', { said: g.said })) : ''}</p><p><b>${esc(g.problem ? S.gvPublicText : g.said ? S.gvPublic : S.gvPublicCode)}</b></p><p>${esc(g.problem ? S.gvFree : S.gvLicence)}</p>` +
      `<div class="row"><button class="big hot" id="gv-have" type="button">${esc(S.gvHave)}</button><button class="big" id="gv-new" type="button">${esc(S.gvNew)}</button></div><p id="gv-s" role="status"></p>` +
      `<div id="gv-acc" hidden><h3>${esc(S.gvAccHead)}</h3>${list([S.gvAccA, S.gvAccB, S.gvAccC])}</div><h3>${esc(S.gvStepsHead)}</h3>${list([S.gvStepA, S.gvStepB, g.fits ? S.gvStepC : S.gvStepPaste, S.gvStepD, S.gvStepE, S.gvStepF])}<p class="dim">${esc(S.gvPass)}</p>`;
    alone('give');
    $('give').hidden = false;
    $('gv-have').onclick = async () => {
      if (!g.fits) await put(g.file);
      window.open(g.link, '_blank', 'noopener');
      $('gv-s').textContent = g.fits ? S.gvOpened : S.gvCopied;
    };
    $('gv-new').onclick = () => {
      window.open('https://github.com/signup', '_blank', 'noopener');
      $('gv-acc').hidden = false;
      $('gv-s').textContent = S.gvSignup;
    };
  }
  addEventListener('hashchange', () => {
    const k = location.hash.slice(1);
    if (k && k !== key) location.reload();
  });

  // ---------- every frame ----------
  function size() {
    gl.setSize(innerWidth, innerHeight, false);
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
  }
  addEventListener('resize', size);
  size();
  const dayC = new T.Color(0x9cc4d4),
    nightC = new T.Color(0x1d2b45),
    sky = new T.Color();
  let last = performance.now(),
    frames = 0;
  const eyes = new T.Frustum(),
    eyeM = new T.Matrix4(),
    room = new T.Box3();
  const m4 = new T.Matrix4(),
    landOf = (x, z) => {
      const q = CH.get(plotOf(x, z));
      return q && q.d && q.d.world && (q.d.by || (Math.abs(x - q.x - 0.5) < 14.6 && Math.abs(z - q.z - 0.5) < 14.6))
        ? q.d.world
        : null;
    },
    moodC = new T.Color(0xffffff);
  let mood = 0;
  let dusk = 0,
    bolt = 0;
  const bolts = new Map(),
    WHITE = new T.Color(0xffffff);
  function weather() {
    for (const q0 of CH.values()) {
      const w = q0.d && q0.d.world;
      if (!w) continue;
      const storm = w.feel.weather === 'storm',
        k = storm ? 'rain' : w.feel.weather,
        q = k && q0;
      if (storm && q && Math.hypot(q.x - target.x, q.z - target.z) < 30 && performance.now() > (bolts.get(w.p) || 0)) {
        bolts.set(w.p, performance.now() + 3500 + Math.random() * 6000);
        bolt = 1;
        if (sndOn && AC) notes('c1:2 - c1', 150, 'sawtooth', AC.currentTime + 0.25, AC.destination, 0.12);
      }
      if (!q || Math.hypot(q.x - target.x, q.z - target.z) > 46 || bits.length > 300) continue;
      for (let i = 0; i < (k === 'rain' ? 4 : 1); i++) {
        if (k !== 'rain' && Math.random() > 0.5) continue;
        const c =
            k === 'rain'
              ? '#9fd0ff'
              : k === 'snow'
                ? '#ffffff'
                : k === 'hearts'
                  ? '#ff7a9a'
                  : k === 'light'
                    ? '#fff2a8'
                    : ['#ffd23f', '#e4572e', '#3f88c5', '#2a9d6f'][Math.floor(Math.random() * 4)],
          up = k === 'hearts' || k === 'light';
        bits.push({
          x: q.x + (Math.random() - 0.5) * 29,
          y: up ? 0.3 : 9,
          z: q.z + (Math.random() - 0.5) * 29,
          f: 0,
          vx: 0,
          vz: 0,
          vy: up ? 1.4 : k === 'rain' ? -13 : -2.6,
          g: 0,
          t: 0,
          l: up ? 3 : k === 'rain' ? 0.7 : 3.2,
          c,
        });
      }
    }
  }
  // which levels the world under the middle of the screen has: the buttons glow where there is something to see
  function levels() {
    const k = plotOf(target.x, target.z),
      s = new Set((CH.get(k) || { used: [] }).used);
    for (const a of A.values()) if (a.lv && plotOf(a.x, a.z) === k) s.add(a.lv);
    for (const c of M.circles) if (c.level && plotOf(c.x, c.z) === k) s.add(c.level);
    let up = false,
      dn = false;
    for (const l of s) {
      if (l > VL) up = true;
      if (l < VL) dn = true;
    }
    $('lv-up').classList.toggle('has', up && !(VL === 0 && skyOn));
    $('lv-dn').classList.toggle('has', dn);
    up = up || VL < 0;
    dn = dn || VL > 0;
    $('lv-up').hidden = !up;
    $('lv-dn').hidden = !dn;
    $('lv-n').hidden = !up && !dn;
    $('lv-sky').hidden = VL !== 0 || ![...s].some((l) => l > 0);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = now / 1000,
      T0 = lag === null ? 0 : t - lag - 0.62,
      n0 = Math.min(1, Math.max(0, day > 0.62 ? Math.min((day - 0.62) / 0.06, (1 - day) / 0.06) : 0)),
      tw = (landOf(target.x, target.z) || { feel: {} }).feel.time;
    dusk += ((tw === 'night' ? 1 : tw === 'day' ? 0 : n0) - dusk) * Math.min(1, dt * 2);
    const n = dusk;
    // the eye follows the level of the own person, until the player chooses a level by hand
    const h0 = me && A.get(me.hero);
    if (h0 && following) {
      if (!manual) VL = h0.lv;
      else if (h0.lv === VL) manual = false;
    }
    roof = !!(
      h0 &&
      following &&
      !VL &&
      !h0.lv &&
      ((CH.get(plotOf(h0.x, h0.z)) || {}).roof || [])[(Math.floor(h0.z) & 31) * 32 + (Math.floor(h0.x) & 31)]
    );
    ty += (VL * LH - ty) * Math.min(1, dt * 5);
    plane.constant = -VL * LH;
    const under = VL < 0;
    if (VL !== shownL) {
      shownL = VL;
      $('lv-n').textContent = S.lvl(VL);
      $('lv-up').disabled = VL >= 8;
      $('lv-dn').disabled = VL <= -8;
      levels();
    }
    if (++frames % 45 === 0) levels();
    woods.visible = well.visible = !under;
    far.visible = !under && !F.on;
    /* a flight has a far land of its own (horizon.js) */ far.position.set(target.x, -0.12, target.z);
    rock.visible = under;
    if (under) rock.position.set(target.x, VL * LH - 0.34, target.z);
    for (const G of [ringG, chestG])
      for (const c of G.children) if (c.userData.lv !== undefined) c.visible = vis(c.userData.lv);
    // new plots are built a few at a time, so that the picture never stands still; a plot behind the back of the eye is not drawn (its shadow may still fall into the picture, so a border is left)
    if (now > fitAt) {
      fitAt = now + 250;
      fit();
    }
    if (todo.size) {
      const t0 = performance.now();
      for (const ch of todo) {
        todo.delete(ch);
        build(ch);
        if (performance.now() - t0 > 7) break;
      }
      if (!todo.size) ST = [...CH.values()].flatMap((c) => c.st);
    }
    const eye = RC.on ? RC.eye : F.on ? F.eye : cam;
    eyes.setFromProjectionMatrix(eyeM.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    for (const ch of CH.values()) {
      ch.ground.visible = !under && !KART.kept(ch.i, ch.j);
      room.min.set(ch.x - 40, Math.min(0, VL * LH) - 2, ch.z - 40);
      room.max.set(ch.x + 40, 9 * LH, ch.z + 40);
      if ((ch.g.visible = eyes.intersectsBox(room))) for (const c of ch.g.children) c.visible = vis(c.userData.lv);
    }
    sky.copy(dayC).lerp(nightC, n);
    const hw = landOf(target.x, target.z);
    mood += ((hw && hw.feel.light ? 1 : 0) - mood) * Math.min(1, dt * 2.5);
    if (hw && hw.feel.light) moodC.set(hw.feel.light);
    if (mood > 0.01) sky.lerp(moodC, mood * 0.55);
    hemi.color.setHex(0xdff1ff).lerp(moodC, mood * 0.7);
    if (under) sky.setHex(0x1c1611);
    else if (bolt > 0.02) {
      sky.lerp(WHITE, bolt * 0.85);
      bolt *= 0.82;
    }
    scene.fog.color.copy(sky);
    gl.setClearColor(sky);
    sun.intensity = under ? 0.55 : 1.05 - n * 0.75;
    sun.color.setHex(under ? 0xffd9a0 : n > 0.5 ? 0x9fb8ff : 0xfff1d6);
    hemi.intensity = under ? 0.62 : 0.72 - n * 0.34;
    for (const a of A.values()) {
      const q = a.q;
      if (q && q.length) {
        while (q.length > 2 && q[1].t <= T0) q.shift();
        const b = q[0],
          c = q[1] || q[0],
          k = c.t > b.t ? Math.min(1.15, Math.max(0, (T0 - b.t) / (c.t - b.t))) : 1,
          ox = a.x,
          oz = a.z;
        a.x = b.x + (c.x - b.x) * k;
        a.z = b.z + (c.z - b.z) * k;
        const far = Math.hypot(b.x - c.x, b.z - c.z) > 12;
        if (far) {
          a.x = c.x;
          a.z = c.z;
        }
        const da = Math.atan2(Math.sin(c.a - a.a), Math.cos(c.a - a.a));
        a.a += da * Math.min(1, dt * 9);
        a.v = Math.hypot(a.x - ox, a.z - oz) / Math.max(dt, 0.001);
      }
      a.ly += ((a.lf === undefined ? a.lv : a.lf) * LH - a.ly) * Math.min(1, dt * 4.5);
      const g = a.g,
        on = vis(a.lv),
        walk = (a.v || 0) > 0.25 && a.st !== 1;
      a.hs = (a.hs || 0) + ((a.hi || 0) - (a.hs || 0)) * Math.min(1, dt * 5);
      const base = a.ly + (a.d.up || 0) + a.hs;
      g.visible = on;
      a.up = (a.up || 0) + ((a.st === 4 && !a.fly ? 1.9 : 0) - (a.up || 0)) * Math.min(1, dt * 2.5);
      for (const h of g.userData.herd || [])
        h.position.y = walk ? Math.abs(Math.sin(a.step + h.userData.ph)) * 0.16 : 0;
      if (walk) a.step += dt * (4 + Math.min(9, a.v) * 1.7);
      a.down += ((a.st === 1 ? 1 : 0) - a.down) * Math.min(1, dt * 7);
      a.lunge = Math.max(0, (a.lunge || 0) - dt * 4);
      a.flash = Math.max(0, (a.flash || 0) - dt * 5);
      if (a.d.walks) {
        const lw = landOf(a.x, a.z);
        a.sz = (a.sz || 1) + ((lw ? lw.feel.size : 1) - (a.sz || 1)) * Math.min(1, dt * 4);
      }
      g.position.set(
        a.x + Math.sin(a.a) * a.lunge * 0.5,
        base +
          (a.fly
            ? a.fly * (1 - a.down) + Math.sin(t * 2 + a.id) * 0.2
            : a.up <= 0.05 && walk && a.d.ext < 2
              ? Math.abs(Math.sin(a.step)) * 0.1
              : a.up > 0.05
                ? a.up + Math.sin(t * 1.8 + a.id) * 0.25
                : 0),
        a.z + Math.cos(a.a) * a.lunge * 0.5,
      );
      if (g.rotation.order !== 'YXZ') g.rotation.order = 'YXZ';
      g.rotation.y = a.a;
      if (a.d.solid) {
        g.rotation.z = -(a.roll || 0);
        g.scale.set(a.size, a.size * (1 - a.down * 0.75), a.size);
      } else {
        g.rotation.z = a.down * 1.45 - (a.roll || 0);
        const s = (1 + a.flash * 0.12) * (a.sz || 1) * a.size;
        g.scale.set(s, s, s);
      }
      if (a.st === 2 && !a.d.solid) g.rotation.x = Math.sin(t * 14) * 0.18 + (a.lean || 0);
      else g.rotation.x = a.lean || 0;
      if (on)
        for (const m of g.userData.mv) {
          const u = m.userData;
          if (u.k === 'spin') m.rotation.y = t * 2;
          else if (u.k === 'bob') m.position.y = u.y + Math.sin(t * 2.4 + a.id) * 0.14;
          else if (u.k === 'blink') m.visible = Math.sin(t * 7 + a.id) > -0.2;
          else if (u.k === 'flap') m.rotation.z = Math.sin(t * (a.fly ? 11 : 4) + a.id) * 0.5 * u.s;
          else if (u.k === 'step')
            m.rotation.x = walk ? Math.sin(a.step + (u.s > 0 ? 0 : Math.PI) + (u.z < -0.1 ? Math.PI : 0)) * 0.65 : 0;
        }
    }
    // who rides sits on the mount and turns with it
    for (const a of A.values()) {
      if (!a.ride) continue;
      const r = A.get(a.ride),
        s = r ? null : ST.find((e) => e.id === a.ride),
        d = r ? r.d : s && s.d;
      if (!d) continue;
      const high = d.look.reduce((m, b) => Math.max(m, b[1] + b[4]), 0.5),
        k = r ? r.size : s.tall / high,
        seat = d.seat || [0, high, 0],
        w = r ? r.g.rotation.y : 0,
        bx = r ? r.g.position.x : s.x,
        by = r ? r.g.position.y : s.ly,
        bz = r ? r.g.position.z : s.z,
        x = bx + (seat[0] * Math.cos(w) + seat[2] * Math.sin(w)) * k,
        y = by + seat[1] * k,
        z = bz + (-seat[0] * Math.sin(w) + seat[2] * Math.cos(w)) * k;
      a.g.position.set(x, y, z);
      a.g.rotation.set(0, w, 0);
      if (r) a.g.visible = r.g.visible;
    }
    Y.frame(T0, dt, n);
    for (const g of chestG.children) {
      const y0 = g.userData.y0 || 0;
      if (g.userData.hop) {
        g.position.y = y0 + 0.3 + Math.abs(Math.sin(t * 4)) * 0.5;
        g.rotation.y = t;
      }
      if (g.userData.pin) {
        g.position.y = y0 + 2.2 + Math.sin(t * 3) * 0.25;
        g.rotation.y = t * 2;
      }
    }
    for (let i = tracers.length; i--;) {
      const s = tracers[i];
      s.t += dt;
      const k = Math.min(1, s.t / s.l),
        x = s.x + (s.X - s.x) * k,
        z = s.z + (s.Z - s.z) * k,
        y = s.y + (s.f + 0.8 - s.y) * k + (s.over ? Math.sin(k * Math.PI) * 5 : 0);
      if (bits.length < 400)
        bits.push({ x, y, z, f: s.f, vx: 0, vy: 0, vz: 0, g: 0, t: 0, l: s.over ? 0.35 : 0.16, c: s.c });
      if (k >= 1) {
        burst(s.X, s.f + 0.8, s.Z, s.c, 6, 2, 2, 12, s.f);
        tracers.splice(i, 1);
      }
    }
    if (!under) weather();
    let c = 0;
    for (let i = bits.length; i--;) {
      const b = bits[i];
      b.t += dt;
      if (b.t > b.l) {
        bits.splice(i, 1);
        continue;
      }
      b.vy -= b.g * dt;
      b.x += b.vx * dt;
      b.y = Math.max((b.f || 0) + 0.05, b.y + b.vy * dt);
      b.z += b.vz * dt;
      if (c < 420 && vis(Math.round((b.f || 0) / LH))) {
        const s = 1.3 * (1 - b.t / b.l) + 0.3;
        m4.makeScale(s, s, s);
        m4.setPosition(b.x, b.y, b.z);
        bitM.setMatrixAt(c, m4);
        bitM.setColorAt(c, C.set(b.c).convertSRGBToLinear());
        c++;
      }
    }
    bitM.count = c;
    bitM.instanceMatrix.needsUpdate = true;
    if (bitM.instanceColor) bitM.instanceColor.needsUpdate = true;
    if (flag.visible) {
      const k = (now - flag.userData.t) / 900;
      flag.scale.setScalar(1 + Math.sin(Math.min(1, k) * Math.PI) * 0.6);
      flag.material.opacity = Math.max(0, 1 - k * 0.5);
      if (k > 2) flag.visible = false;
    }
    for (const ch of CH.values()) for (const w of ch.water) w.position.y = Math.sin(t * 1.3) * 0.025;
    if (aim) {
      dist += (aim - dist) * Math.min(1, dt * 3);
      if (Math.abs(aim - dist) < 0.2) aim = 0;
    }
    if (following && h0 && !me.guest)
      focus = [h0.x, h0.z - (now - (h0.aboard || -1e9) < 1000 ? h0.g.position.y * 0.775 : 0)];
    if (focus) {
      const k = Math.hypot(focus[0] - target.x, focus[1] - target.z) > 90 ? 1 : Math.min(1, dt * 4);
      target.x += (focus[0] - target.x) * k;
      target.z += (focus[1] - target.z) * k;
      if (k === 1) fitAt = 0;
    }
    target.x = Math.min(EDGE - 4, Math.max(4, target.x));
    target.z = Math.min(EDGE - 4, Math.max(4, target.z));
    cam.position.set(target.x + Math.sin(yaw) * dist * 0.62, ty + dist * 0.8, target.z + Math.cos(yaw) * dist * 0.62);
    cam.lookAt(target.x, ty, target.z);
    sun.position.set(target.x - 53, ty + 110, target.z + 46);
    sun.target.position.set(target.x, ty, target.z);
    scene.fog.near = dist + 70;
    scene.fog.far = dist + 300;
    F.frame(now, dt);
    RC.frame(now, dt, VL >= 0);
    gl.render(scene, RC.on ? RC.eye : F.on ? F.eye : cam);
    if (!F.on && !RC.on) Q.frame(now);
  }
  // flying a drone over the world: fly.js. It borrows the picture for a while and gives it back
  const pages = {
    S,
    T,
    $,
    esc,
    scene,
    gl,
    get cam() {
      return RC.on ? RC.eye : cam;
    },
    CH,
    EDGE,
    far,
    get race() {
      return RC;
    },
    get fly() {
      return F;
    },
    API,
    target,
    body,
    burst,
    toast,
    get,
    post,
    copy,
    alone,
    def: (n) => D[n],
    level: () => VL,
    vis,
    look,
    get me() {
      return me;
    },
    get AC() {
      return sndOn ? AC : null;
    },
    tune: (s, tempo, wave, vol) => {
      if (sndOn && AC) notes(s, tempo, wave, AC.currentTime, AC.destination, vol);
    },
    place: () => ({ x: target.x, z: target.z }),
    near: () => {
      fitAt = 0;
    },
    worlds,
    settled: () => !asking && !todo.size,
    hold: (x, z, lv = 0) => {
      const was = [dist, VL, manual];
      level(lv);
      following = false;
      focus = null;
      aim = 0;
      dist = 120;
      target.set(x, 0, z);
      return (X, Z) => {
        [dist, VL, manual] = was;
        target.set(X, 0, Z);
        fitAt = 0;
        press();
      };
    },
    covered: () => ['card', 'panel', 'worlds', 'news', 'give', 'langs', 'hangar'].some((id) => !$(id).hidden),
    problem: (id) => Q.problem(id),
    show: (e) => Q.show(e),
    mine: () => mine(),
  };
  F = window.MMFly(pages);
  // racing a car on the track of everybody: race.js. It borrows the picture in the same way
  RC = window.MMRace(pages);
  // the animals, the cars and the things in the sky: life.js
  Y = window.MMLife({
    S,
    T,
    scene,
    A,
    CH,
    target,
    cam,
    LH,
    burst,
    vis,
    plotOf,
    numOf,
    get,
    post,
    order: (o) => order(o),
    show: Q.open,
    problem: Q.problem,
    close: Q.close,
    card: () => Q.card,
    get F() {
      return RC.on ? RC : F;
    } /* whose eye it is seen with */,
    get me() {
      return me;
    },
    get dist() {
      return dist;
    },
    get following() {
      return following;
    },
    high: () => F.on || RC.on || skyOn,
    toast,
    along: (up) => {
      following = true;
      manual = false;
      focus = null;
      level(0);
      if (up) {
        low = low || dist;
        aim = Math.max(dist, 84);
      } else if (low) {
        aim = low;
        low = 0;
      }
      press();
    },
  });
  const help = location.hash === '#help';
  /* the main page: see who needs help */ press();
  fit();
  E.enter()
    .then(() => {
      hud();
      Q.start();
      givePage();
      F.invited();
      RC.invited();
      if (help) $('wb').click();
    })
    .catch(() => {})
    .then(poll);
  setInterval(() => mine(), 3000);
  requestAnimationFrame(frame);
  window.__mm = {
    A,
    get me() {
      return me;
    },
    get M() {
      return M;
    },
    get ST() {
      return ST;
    },
    get snaps() {
      return snaps;
    },
    get F() {
      return F;
    },
    get RC() {
      return RC;
    },
    get level() {
      return VL;
    },
    CH,
    set level(v) {
      level(v);
    },
    target,
    set dist(v) {
      dist = v;
    },
    look(x, z, d, lv) {
      following = false;
      focus = [x, z];
      target.set(x, 0, z);
      if (d) dist = d;
      if (lv !== undefined) {
        level(lv);
        ty = VL * LH;
      }
      press();
    },
    order,
    Q,
    get Y() {
      return Y;
    },
  };
})();
