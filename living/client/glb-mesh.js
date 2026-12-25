// What glb.js has read becomes something to draw: geometry, pictures and materials of three.js. Every model has two sets of materials: one for a good
// graphics card (metal, roughness, relief) and one for a weak one (colour and light only); which one is worn is decided anew when the card gets slow.
import { gl } from './scene.js';
import { THREE as T } from './three.js';

const WRAP = { repeat: T.RepeatWrapping, clamp: T.ClampToEdgeWrapping, mirror: T.MirroredRepeatWrapping };

// what metal mirrors: a pale sky over a brown ground. Without anything around it metal is black. Made once, when the first model comes
let around = null;
function sky() {
  if (around) return around;
  const s = new T.Scene(),
    g = new T.SphereGeometry(10, 24, 16),
    p = g.attributes.position,
    c = new Float32Array(p.count * 3),
    high = new T.Color(0.75, 0.9, 1.15),
    edge = new T.Color(1.25, 1.2, 1.1),
    low = new T.Color(0.22, 0.2, 0.17),
    q = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 10;
    q.copy(edge).lerp(y > 0 ? high : low, Math.min(1, Math.abs(y) * (y > 0 ? 1.6 : 6)));
    c.set([q.r, q.g, q.b], i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(c, 3));
  const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }),
    make = new T.PMREMGenerator(gl);
  s.add(new T.Mesh(g, m));
  around = make.fromScene(s, 0.02).texture;
  make.dispose();
  g.dispose();
  m.dispose();
  return around;
}

// a picture out of the file, drawn small, or null when the browser can not read it: then the colour of the material stands alone
async function drawn({ type, bytes, w, h }, most) {
  const k = Math.min(1, most / Math.max(w, h));
  try {
    return await createImageBitmap(new Blob([bytes], { type }), {
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none',
      ...(k < 1
        ? {
            resizeWidth: Math.max(1, Math.round(w * k)),
            resizeHeight: Math.max(1, Math.round(h * k)),
            resizeQuality: 'high',
          }
        : {}),
    });
  } catch (e) {
    return null;
  }
}
function texture(s, image) {
  const t = new T.Texture(image);
  t.flipY = false;
  t.wrapS = WRAP[s.x];
  t.wrapT = WRAP[s.y];
  if (s.dots) t.magFilter = T.NearestFilter;
  if (s.colour) t.encoding = T.sRGBEncoding;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
// the materials of one piece: [for a good card, for a weak one]
function materials(p, coloured, skins) {
  const pic = (i) => (i < 0 ? null : skins[i]),
    all = {
      color: new T.Color(...p.color),
      map: pic(p.map),
      vertexColors: coloured,
      side: p.both ? T.DoubleSide : T.FrontSide,
      transparent: p.clear === 'BLEND',
      opacity: p.clear === 'BLEND' ? p.alpha : 1,
      depthWrite: p.clear !== 'BLEND',
      alphaTest: p.clear === 'MASK' ? Math.min(1, p.cut) : 0,
    };
  if (p.flat) {
    const m = new T.MeshBasicMaterial(all);
    return [m, m];
  }
  const glow = { emissive: new T.Color(...p.glow), emissiveMap: pic(p.mapGlow) };
  return [
    new T.MeshStandardMaterial({
      ...all,
      ...glow,
      metalness: p.metal,
      roughness: p.rough,
      metalnessMap: pic(p.mapRough),
      roughnessMap: pic(p.mapRough),
      normalMap: pic(p.mapNormal),
      normalScale: new T.Vector2(p.deep, p.deep),
      envMap: sky(),
      envMapIntensity: 0.45, // the sky light of the page falls on it as well
    }),
    new T.MeshLambertMaterial({ ...all, ...glow }),
  ];
}

// d: from read() of glb.js. most: dots of the longer side of a skin. { parts: [{ geo, mats, clear }], free() }
export async function made(d, most) {
  const images = new Map();
  // one after the other: a picture of 4096 by 4096 dots takes 64 MB until it is small
  for (const s of d.skins)
    if (!images.has(s.picture)) images.set(s.picture, await drawn(d.pictures.get(s.picture), most));
  const skins = d.skins.map((s) => (images.get(s.picture) ? texture(s, images.get(s.picture)) : null)),
    parts = d.pieces.map((p) => {
      const geo = new T.BufferGeometry(),
        give = (name, l, n) => l && geo.setAttribute(name, new T.BufferAttribute(l, n));
      give('position', p.position, 3);
      give('normal', p.normal, 3);
      give('uv', p.uv, 2);
      give('color', p.color, 3);
      geo.setIndex(new T.BufferAttribute(p.index, 1));
      geo.computeBoundingSphere();
      return { geo, mats: materials(p.paint, !!p.color, skins), clear: p.paint.clear === 'BLEND' };
    });
  return {
    parts,
    free() {
      for (const p of parts) {
        p.geo.dispose();
        for (const m of p.mats) m.dispose();
      }
      for (const t of skins) if (t) t.dispose();
      for (const b of images.values()) if (b) b.close();
    },
  };
}
