// The skins of a town: walls with windows, shops, asphalt, paving, grass, leaves, smoke. Nothing is loaded: each is drawn once on the computer of whoever
// looks, with a picture of its heights (for the light on edges) and of its gloss (so that windows mirror the sky and plaster does not).
import { THREE as T } from './three.js';

const windows = []; // the skins that have some
let seed = 20261225;
const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  },
  again = (n) => (seed = n);
const lin = (c) => new T.Color(c).convertSRGBToLinear();
const sheet = (w, h = w) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return [c, c.getContext('2d', { willReadFrequently: true })];
  },
  shade = (hex, k) => '#' + new T.Color(hex).multiplyScalar(k).getHexString();
function noise(g, w, h, much, scale = 1) {
  const [n, q] = sheet(Math.ceil(w / scale), Math.ceil(h / scale)),
    im = q.createImageData(n.width, n.height);
  for (let i = 0; i < im.data.length; i += 4) {
    im.data[i] = im.data[i + 1] = im.data[i + 2] = 128 + (rnd() - 0.5) * 255;
    im.data[i + 3] = much * 255;
  }
  q.putImageData(im, 0, 0);
  g.globalCompositeOperation = 'overlay';
  g.drawImage(n, 0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
}
function skin(c, colour, sharp = 8) {
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = sharp;
  if (colour) t.encoding = T.sRGBEncoding;
  return t;
}
// from heights to the way each point looks
function bumps(c, strong) {
  const w = c.width,
    h = c.height,
    s = c.getContext('2d').getImageData(0, 0, w, h).data,
    [o, g] = sheet(w, h),
    im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const up = ((y + h - 1) % h) * w,
      dn = ((y + 1) % h) * w;
    for (let x = 0; x < w; x++) {
      const dx = ((s[(y * w + ((x + w - 1) % w)) * 4] - s[(y * w + ((x + 1) % w)) * 4]) / 255) * strong,
        dy = ((s[(dn + x) * 4] - s[(up + x) * 4]) / 255) * strong,
        l = 1 / Math.hypot(dx, dy, 1),
        i = (y * w + x) * 4;
      im.data[i] = (dx * l * 0.5 + 0.5) * 255;
      im.data[i + 1] = (dy * l * 0.5 + 0.5) * 255;
      im.data[i + 2] = (l * 0.5 + 0.5) * 255;
      im.data[i + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  return skin(o, false);
}

// how the walls of each kind of house are made. ww, wh: how much of its field a window takes
const WALLS = {
  stone: {
    wall: '#d8c7a0',
    trim: '#ece0c4',
    ww: 0.42,
    wh: 0.6,
    frame: 1,
    belt: 1,
    pillars: 1,
    gable: 1,
    tile: 26,
    balcony: 1,
  },
  plaster: { wall: '#cfae72', trim: '#efe6d2', ww: 0.4, wh: 0.6, frame: 1, belt: 1, gable: 1, cooler: 1 },
  grey: { wall: '#b9b7a8', trim: '#e9e5da', ww: 0.42, wh: 0.58, frame: 1, belt: 1, cooler: 1, balcony: 1 },
  panel: { wall: '#b3aea4', trim: '#c9c5bc', ww: 0.52, wh: 0.5, panel: 1, cooler: 1 },
  glass: { wall: '#5b6871', trim: '#8b959c', ww: 0.93, wh: 0.86, glass: 1, bars: '#6d777e' },
  brick: { wall: '#94583f', trim: '#d9cbb2', ww: 0.4, wh: 0.58, frame: 1, brick: 1, gable: 1 },
};
const S = 1024;
// three sheets at once: colour, height, gloss, and what glows at night
function easel(w, h, wall) {
  const [A, a] = sheet(w, h),
    [H, z] = sheet(w, h),
    [R, r] = sheet(w, h),
    [E, e] = sheet(w, h);
  a.fillStyle = wall;
  a.fillRect(0, 0, w, h);
  z.fillStyle = '#8c8c8c';
  z.fillRect(0, 0, w, h);
  r.fillStyle = 'rgb(0,225,0)';
  r.fillRect(0, 0, w, h);
  e.fillStyle = '#000';
  e.fillRect(0, 0, w, h);
  return {
    A,
    a,
    H,
    z,
    R,
    r,
    E,
    e,
    box(x, y, bw, bh, c, high) {
      a.fillStyle = c;
      a.fillRect(x, y, bw, bh);
      z.fillStyle = `rgb(${high},${high},${high})`;
      z.fillRect(x, y, bw, bh);
    },
    done(strong, more) {
      const g = skin(R, false);
      const m = new T.MeshStandardMaterial({
        map: skin(A, true),
        normalMap: bumps(H, strong),
        roughnessMap: g,
        metalnessMap: g,
        emissiveMap: skin(E, true),
        emissive: new T.Color(1, 1, 1),
        emissiveIntensity: 0.05,
        metalness: 1,
        roughness: 1,
        vertexColors: true,
        ...more,
      });
      windows.push(m);
      return m;
    },
  };
}
function masonry(o, st) {
  const { a, z } = o,
    rows = st.tile || 8,
    wide = st.tile ? st.tile * 1.5 : 24;
  if (st.tile || st.brick)
    for (let y = 0, k = 0; y < S; y += rows, k++)
      for (let x = st.brick ? -(k % 2) * 12 : 0; x < S; x += wide) {
        a.fillStyle = shade(st.wall, st.tile ? 0.9 + rnd() * 0.2 : 0.78 + rnd() * 0.4);
        a.fillRect(x, y, wide - 1.5, rows - 1.5);
        z.fillStyle = '#6a6a6a';
        z.fillRect(x, y, wide, 1.5);
        z.fillRect(x, y, 1.5, rows);
      }
  noise(a, S, S, 0.16);
  noise(a, S, S, 0.28, 48);
}
// one window with its frame, curtains, sill and the dirt under it
function pane(o, st, x, y, ww, wh) {
  const { a, z, r, e } = o,
    g = a.createLinearGradient(x, y, x + ww * 0.4, y + wh),
    k = st.glass ? 0.9 + rnd() * 0.3 : 0.6 + rnd() * 0.55;
  if (!st.glass) {
    a.fillStyle = 'rgba(0,0,0,.35)';
    a.fillRect(x - 3, y - 3, ww + 6, wh + 6);
  }
  g.addColorStop(0, shade('#1a232c', k));
  g.addColorStop(0.5, shade('#2c3a47', k));
  g.addColorStop(1, shade('#11171d', k));
  a.fillStyle = g;
  a.fillRect(x, y, ww, wh);
  z.fillStyle = '#303030';
  z.fillRect(x, y, ww, wh);
  r.fillStyle = st.glass ? 'rgb(0,14,205)' : 'rgb(0,26,120)';
  r.fillRect(x, y, ww, wh);
  if (rnd() < (st.glass ? 0.25 : 0.4)) {
    e.fillStyle = rnd() < 0.7 ? '#ffc070' : '#cfe0ff';
    e.fillRect(x, y, ww, wh);
  }
  if (!st.glass && rnd() < 0.55) {
    const cw = ww * (0.16 + rnd() * 0.2);
    a.fillStyle = `rgba(${200 + rnd() * 40},${190 + rnd() * 30},${165 + rnd() * 40},.5)`;
    a.fillRect(x, y, cw, wh);
    a.fillRect(x + ww - cw, y, cw, wh);
  }
  const b = st.glass ? 5 : 8,
    bar = (X, Y, W, H) => {
      o.box(X, Y, W, H, st.bars || '#e9e6dd', 95);
      r.fillStyle = 'rgb(0,130,0)';
      r.fillRect(X, Y, W, H);
      e.fillStyle = '#000';
      e.fillRect(X, Y, W, H);
    };
  bar(x, y, ww, b);
  bar(x, y + wh - b, ww, b);
  bar(x, y, b, wh);
  bar(x + ww - b, y, b, wh);
  bar(x + ww / 2 - b / 2, y, b, wh);
  if (st.glass) return;
  bar(x, y + wh * 0.3, ww, b * 0.8);
  o.box(x - 14, y + wh, ww + 28, 9, shade(st.trim, 0.95), 230);
  const drip = a.createLinearGradient(0, y + wh + 9, 0, y + wh + 80),
    over = a.createLinearGradient(0, y, 0, y + 26);
  drip.addColorStop(0, 'rgba(40,32,24,.3)');
  drip.addColorStop(1, 'rgba(40,32,24,0)');
  a.fillStyle = drip;
  a.fillRect(x - 10, y + wh + 9, ww + 20, 70);
  over.addColorStop(0, 'rgba(0,0,0,.6)');
  over.addColorStop(1, 'rgba(0,0,0,0)');
  a.fillStyle = over;
  a.fillRect(x, y, ww, 26);
}
// four windows on three floors: 13.2 by 10.8 metres
function walling(kind) {
  const st = WALLS[kind],
    o = easel(S, S, st.wall),
    { a, z } = o,
    bw = S / 4,
    fh = S / 3;
  masonry(o, st);
  for (let f = 0; f < 3; f++) {
    const y0 = f * fh;
    if (st.belt) {
      o.box(0, y0 + fh - 20, S, 14, st.trim, 205);
      o.box(0, y0 + fh - 6, S, 6, shade(st.trim, 0.6), 120);
    }
    if (st.panel)
      for (let i = 0; i < 4; i++) {
        o.box(0, y0, S, 3, '#55524d', 64);
        o.box(i * bw, y0, 3, fh, '#55524d', 64);
      }
    for (let i = 0; i < 4; i++) {
      const ww = st.ww * bw,
        wh = st.wh * fh,
        x = i * bw + (bw - ww) / 2,
        y = y0 + (fh - wh) * (st.glass ? 0.5 : 0.42);
      if (st.pillars && i % 2 === 0) o.box(i * bw - 13, y0, 26, fh, shade(st.trim, 0.97), 200);
      if (st.frame) {
        o.box(x - 17, y - 15, ww + 34, wh + 26, st.trim, 190);
        if (f === 1 && st.gable) {
          a.fillStyle = st.trim;
          z.fillStyle = '#e0e0e0';
          for (const g of [a, z]) {
            g.beginPath();
            g.moveTo(x - 28, y - 14);
            g.lineTo(x + ww / 2, y - 46);
            g.lineTo(x + ww + 28, y - 14);
            g.fill();
          }
        } else o.box(x - 24, y - 26, ww + 48, 12, st.trim, 225);
      }
      pane(o, st, x, y, ww, wh);
      if (st.cooler && rnd() < 0.22) {
        o.box(x + ww - 30, y + wh + 14, 42, 30, '#d8d8d4', 215);
        a.fillStyle = '#777';
        a.beginPath();
        a.arc(x + ww - 9, y + wh + 29, 11, 0, 7);
        a.fill();
      }
      if (st.balcony && f > 0 && i === 1) {
        o.box(x - 34, y + wh - 46, ww + 68, 58, shade(st.trim, 0.78), 238);
        a.fillStyle = 'rgba(20,20,20,.5)';
        for (let q = 0; q < ww + 60; q += 11) a.fillRect(x - 30 + q, y + wh - 40, 4, 42);
      }
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = rnd() * S,
      l = 80 + rnd() * 400,
      y = rnd() * S,
      g = a.createLinearGradient(0, y, 0, y + l);
    g.addColorStop(0, 'rgba(45,38,30,.16)');
    g.addColorStop(1, 'rgba(45,38,30,0)');
    a.fillStyle = g;
    a.fillRect(x, y, 4 + rnd() * 18, l);
  }
  return o.done(st.glass ? 2 : 4, { envMapIntensity: 1.1 });
}
// the lowest floor of a street: eight shops
function shopping(names) {
  const W = 2048,
    H = 768,
    o = easel(W, H, '#a89c8b'),
    { a, z, r, e } = o,
    signs = ['#2f4a3c', '#7d2a26', '#22364f', '#5a4326', '#33302e'];
  for (let y = 0; y < H; y += 96)
    for (let x = -((y / 96) % 2) * 70; x < W; x += 140) {
      o.box(x, y, 140, 96, '#6e665b', 96);
      o.box(x, y + 3, 137, 93, shade('#a89c8b', 0.86 + rnd() * 0.26), 144);
    }
  noise(a, W, H, 0.2);
  for (let i = 0; i < 8; i++) {
    const x = i * 256 + 34,
      w = 188,
      y = 190,
      h = 520,
      g = a.createLinearGradient(0, y, 0, y + h);
    o.box(x - 8, y - 8, w + 16, h + 16, '#1b1d20', 90);
    g.addColorStop(0, '#3a3630');
    g.addColorStop(0.4, '#5d5243');
    g.addColorStop(1, '#1b1917');
    a.fillStyle = g;
    a.fillRect(x, y, w, h);
    e.fillStyle = '#c08a48';
    e.fillRect(x, y, w, h * 0.75);
    for (let q = 0; q < 14; q++) {
      const bw = 10 + rnd() * 30,
        bh = 30 + rnd() * 150;
      a.fillStyle = `hsla(${rnd() * 360},25%,${20 + rnd() * 45}%,.8)`;
      a.fillRect(x + rnd() * (w - bw), y + h - bh, bw, bh);
    }
    z.fillStyle = '#303030';
    z.fillRect(x, y, w, h);
    r.fillStyle = 'rgb(0,16,90)';
    r.fillRect(x, y, w, h);
    a.fillStyle = '#15171a';
    a.fillRect(x + w / 2 - 3, y, 6, h);
    a.fillRect(x, y + 120, w, 6);
    o.box(x - 16, 96, w + 32, 74, signs[i % 5], 224);
    for (const [q, c] of [
      [a, '#f3ead8'],
      [e, '#a89878'],
    ]) {
      q.fillStyle = c;
      q.font = '600 38px Georgia, serif';
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.fillText(names[i % names.length], x + w / 2, 134, w);
    }
  }
  return o.done(3);
}
function soils(kind) {
  const [A, a] = sheet(S),
    [H, z] = sheet(S);
  z.fillStyle = '#808080';
  z.fillRect(0, 0, S, S);
  if (kind === 'asphalt') {
    a.fillStyle = '#4b4c4e';
    a.fillRect(0, 0, S, S);
    noise(a, S, S, 0.5);
    noise(a, S, S, 0.16, 6);
    noise(a, S, S, 0.14, 128);
    noise(z, S, S, 0.7, 2);
    a.strokeStyle = 'rgba(20,20,20,.55)';
    for (let i = 0; i < 9; i++) {
      let x = rnd() * S,
        y = rnd() * S;
      a.lineWidth = 1 + rnd() * 2;
      a.beginPath();
      a.moveTo(x, y);
      for (let k = 0; k < 14; k++) a.lineTo((x += (rnd() - 0.5) * 90), (y += (rnd() - 0.5) * 90));
      a.stroke();
    }
    for (let i = 0; i < 3; i++) {
      a.fillStyle = 'rgba(34,34,36,.16)';
      a.fillRect(rnd() * S, rnd() * S, 60 + rnd() * 160, 60 + rnd() * 160);
    }
  } else if (kind === 'paving') {
    for (let y = 0; y < S; y += 64)
      for (let x = -((y / 64) % 2) * 64; x < S; x += 128) {
        a.fillStyle = shade('#a09a91', 0.92 + rnd() * 0.15);
        a.fillRect(x, y, 126, 62);
        z.fillStyle = '#404040';
        z.fillRect(x, y, 128, 3);
        z.fillRect(x, y, 3, 64);
      }
    noise(a, S, S, 0.22);
    noise(a, S, S, 0.1, 90);
  } else {
    a.fillStyle = '#56683a';
    a.fillRect(0, 0, S, S);
    for (let i = 0; i < 26000; i++) {
      a.fillStyle = `hsla(${72 + rnd() * 36},${26 + rnd() * 24}%,${18 + rnd() * 24}%,.7)`;
      a.fillRect(rnd() * S, rnd() * S, 1.5, 3 + rnd() * 6);
    }
    noise(a, S, S, 0.5, 70);
    noise(z, S, S, 0.9, 2);
  }
  return { map: skin(A, true, 16), normalMap: bumps(H, 2.2) };
}
function leaves() {
  const n = 512,
    [A, a] = sheet(n);
  for (let i = 0; i < 330; i++) {
    const r = Math.sqrt(rnd()) * n * 0.44,
      t = rnd() * 7;
    a.save();
    a.translate(n / 2 + Math.cos(t) * r, n / 2 + Math.sin(t) * r);
    a.rotate(rnd() * 7);
    a.fillStyle = `hsl(${62 + rnd() * 42},${34 + rnd() * 24}%,${22 + rnd() * 22}%)`;
    a.beginPath();
    a.ellipse(0, 0, 5 + rnd() * 5, 14 + rnd() * 11, 0, 0, 7);
    a.fill();
    a.strokeStyle = 'rgba(220,230,150,.18)';
    a.beginPath();
    a.moveTo(0, -18);
    a.lineTo(0, 18);
    a.stroke();
    a.restore();
  }
  return skin(A, true);
}
// a cloud of smoke in grey: its colour comes from what burns
function puff() {
  const n = 256,
    [A, a] = sheet(n);
  for (let i = 0; i < 70; i++) {
    const t = rnd() * 7,
      d = Math.sqrt(rnd()) * n * 0.27,
      x = n / 2 + Math.cos(t) * d,
      y = n / 2 + Math.sin(t) * d,
      r = n * (0.07 + rnd() * 0.14),
      g = a.createRadialGradient(x, y, 0, x, y, r),
      v = 150 + rnd() * 105;
    g.addColorStop(0, `rgba(${v},${v},${v},.2)`);
    g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    a.fillStyle = g;
    a.fillRect(0, 0, n, n);
  }
  return skin(A, false);
}

// behind how many windows a light is seen: by day none, at night many
const evening = (night) => windows.forEach((m) => (m.emissiveIntensity = 0.03 + night * 0.9));
// each skin is drawn once, however many towns wear it
const drawn = new Map(),
  once =
    (f) =>
    (...a) => {
      const k = f.name + a.join();
      if (!drawn.has(k)) drawn.set(k, f(...a));
      return drawn.get(k);
    },
  shops = once(shopping),
  soil = once(soils),
  wall = once(walling);

export { again, evening, leaves, lin, puff, rnd, shops, soil, wall };
