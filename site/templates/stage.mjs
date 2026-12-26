// The moving picture of the page for investors: one street of the world, drawn at build time as boxes seen from above (isometric SVG).
// Nothing is loaded and nothing is random: the same build gives the same picture. The browser only switches `data-step` (src/js/main.js),
// the movement itself is CSS (src/css/site.css, "the street").
const C = 17.32, S = 10, U = 20;
const px = (x, y, z) => [(x - y) * C, (x + y) * S - z * U];
const n = (v) => Math.round(v * 10) / 10;
const poly = (pts, fill, more = '') => `<path d="M${pts.map(([a, b]) => `${n(a)} ${n(b)}`).join('L')}z" fill="${fill}"${more}/>`;
const shade = (hex, k) => `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('')}`;

// a box: x, y, z of its corner nearest to the back, then its three sizes
const box = (x, y, z, w, d, h, col) => ({ x, y, z, w, d, h, col });
const faces = ({ x, y, z, w, d, h, col }) => poly([px(x, y + d, z), px(x + w, y + d, z), px(x + w, y + d, z + h), px(x, y + d, z + h)], shade(col, .82))
    + poly([px(x + w, y, z), px(x + w, y + d, z), px(x + w, y + d, z + h), px(x + w, y, z + h)], shade(col, .64))
    + poly([px(x, y, z + h), px(x + w, y, z + h), px(x + w, y + d, z + h), px(x, y + d, z + h)], col);
// what is behind is drawn first: b hides a when a ends where b begins on any of the three axes
const E = 1e-6, before = (a, b) => a.x + a.w <= b.x + E || a.y + a.d <= b.y + E || a.z + a.h <= b.z + E;
function draw(boxes) {
    const left = [...boxes], out = [];
    while (left.length) {
        let i = left.findIndex((a) => left.every((b) => a === b || before(a, b) || !before(b, a)));
        if (i < 0) i = 0;
        const [a] = left.splice(i, 1); out.push(faces(a) + (a.on ? a.on() : ''));
    }
    return out.join('');
}
// a flat piece on the side of a box that looks at the street (y stays), and on its right side (x stays)
const front = (x, y, z, w, h, col, more = '') => poly([px(x, y, z), px(x + w, y, z), px(x + w, y, z + h), px(x, y, z + h)], col, more);
const side = (x, y, z, d, h, col, more = '') => poly([px(x, y, z), px(x, y + d, z), px(x, y + d, z + h), px(x, y, z + h)], col, more);
const ground = (x, y, w, d, col, z = 0, more = '') => poly([px(x, y, z), px(x + w, y, z), px(x + w, y + d, z), px(x, y + d, z)], col, more);
const g = (cls, body) => `<g class="${cls}">${body}</g>`;

const HOT = '#e2582c', GOLD = '#ffd23f', PLUM = '#7a3564', NIGHT = '#241631', BONE = '#fff4dc', LEAF = '#6fa53d', TRUNK = '#6b4a2f', STONE = '#b9c3cc', SKY = '#6fb1cf', MINT = '#7fd0ae';

const tree = (x, y, k = 1) => [box(x + .35, y + .35, 0, .3, .3, .9 * k, TRUNK), box(x - .1, y - .1, .9 * k, 1.2, 1.2, 1.1 * k, LEAF), box(x + .15, y + .15, 2 * k, .7, .7, .6 * k, '#83bb4c')];
// a person: a body and a head, nothing more
const person = (x, y, body, head = '#f0c9a0', z = 0) => draw([box(x, y, z, .5, .42, .85, body), box(x + .06, y + .04, z + .85, .38, .34, .38, head)]);
// a machine: its own colour and height; its face looks at the street
function machine(x, y, col, h = 2.2, w = 1.2) {
    const b = box(x, y, 0, w, 1, h, col);
    b.on = () => front(x + .14, y + 1, h - 1.05, w - .28, .72, BONE) + [HOT, GOLD, '#3f8f5b'].map((c, i) => front(x + .2 + i * (w - .4) / 3, y + 1, h - .9, (w - .4) / 3 - .06, .42, c, ' class="reel"')).join('') + front(x + .2, y + 1, .45, w - .4, .18, GOLD);
    return b;
}

function street() {
    const lawn = ground(-17, -10, 34, 20, '#86b84e') + side(17, -10, -1.5, 20, 1.5, '#543a26') + front(-17, 10, -1.5, 34, 1.5, '#6a4930');
    const road = ground(-17, 2.2, 34, 3.6, '#d9c9a5', .01) + ground(-17, 2.2, 34, .16, '#c5b48d', .01) + ground(-17, 5.64, 34, .16, '#c5b48d', .01);
    const plots = [-15, -4.5, 6].map((x, i) => ground(x, -8.6, 9, 9, i === 1 ? '#94c65b' : '#7dae47', .01)).join('');
    const castle = draw([box(-13.8, -7.6, 0, 6.4, 4.6, 2.4, STONE), box(-14.2, -8, 0, 1.9, 1.9, 5, '#a9b5c0'), box(-8.9, -8, 0, 1.9, 1.9, 5, '#a9b5c0'), box(-14.2, -4.4, 0, 1.9, 1.9, 4, STONE), box(-8.9, -4.4, 0, 1.9, 1.9, 4, STONE),
        ...[[-14.2, -8, 5], [-8.9, -8, 5], [-14.2, -4.4, 4], [-8.9, -4.4, 4]].map(([x, y, z]) => box(x + .3, y + .3, z, 1.3, 1.3, .9, HOT))]) + front(-11.4, -3, 0, 1.6, 1.6, '#4a5663');
    const duck = draw([box(8.2, -6.8, 0, 4.4, 3.4, 2.2, GOLD), box(8.7, -6.4, 2.2, 2.2, 2.4, 2.1, GOLD), box(7.7, -6.8, 1, .5, 2.4, 1.4, '#ffdf72'), box(9.2, -4, 2.7, 1.2, .8, .5, HOT)]) + front(8.95, -4, 3.55, .4, .42, '#23262e') + front(10.3, -4, 3.55, .4, .42, '#23262e');
    const trees = draw([...tree(3.9, -9.6), ...tree(-6.4, -9.4, 1.2), ...tree(15.2, -9.2, .9)]);
    const near = draw([...tree(-12, 7.4, .9), ...tree(1.5, 7.9), ...tree(12, 7.2, 1.1), box(-5.2, 7.6, 0, 1.8, .6, .5, TRUNK)]);
    // the empty place in the middle: four posts, until the wish is said
    const posts = g('s-posts', draw([[-4.4, -8.5], [4.1, -8.5], [-4.4, -.1], [4.1, -.1]].map(([x, y]) => box(x, y, 0, .3, .3, .8, BONE))));
    // the small casino, piece after piece
    const door = front(-.9, -6.72, .2, 1.9, 2.6, GOLD, ' class="s-glow"') + front(-.62, -6.7, .2, 1.34, 2.25, '#fff7d6', ' class="s-glow"');
    const small = [
        ground(-4.1, -8.2, 8.2, 7.6, '#8f3f4b', .02) + draw([box(-4.1, -8.2, 0, 8.2, 7.6, .2, '#a94a50')]),
        draw([box(-4.1, -8.2, .2, 1, 7, 3.3, PLUM)]),
        draw([box(-3.1, -8.2, .2, 7.2, 1.45, 3.3, PLUM)]) + door,
        draw([box(-3.3, -7.4, 3.5, 6.6, .5, 1.5, NIGHT)]) + front(-2.9, -6.88, 3.72, 5.8, 1.06, HOT) + Array.from({ length: 7 }, (_, i) => front(-2.72 + i * .84, -6.86, 3.98, .5, .5, i % 2 ? BONE : GOLD, ` class="bulb${i % 2 ? ' b2' : ''}"`)).join(''),
        `<g transform="translate(0 -4)">${draw([machine(-2.5, -4.6, HOT, 2.4, 1.5)])}</g>`,
        `<g transform="translate(0 -4)">${draw([machine(1.7, -4.2, '#2f7f9e', 2, 1.4)])}</g>`,
    ].map((p, i) => g(`s-piece p${i}`, p)).join('');
    const walkers = [['w1', '#2f6f8f'], ['w2', '#c4452a'], ['w3', '#5d4b8a'], ['w4', '#3b7d4f']].map(([c, col], i) => g(`s-walk ${c}`, g('s-bob', person(-17, 3 + (i % 2) * 1.3, col)))).join('');
    const guests = [[-2.1, -2.4, '#3b7d4f'], [2.2, -2, '#5d4b8a'], [-.2, -4.6, '#2f6f8f'], [.9, -.6, '#d08a2e']].map(([x, y, c], i) => g(`s-guest g${i}`, g('s-bob', person(x, y, c, '#f0c9a0', .2)))).join('');
    const coins = [[-1.8, -3.2], [2.4, -2.9]].map(([x, y], i) => { const [a, b] = px(x, y, 3.2); return `<g class="s-coin c${i}"><ellipse cx="${n(a)}" cy="${n(b)}" rx="8" ry="9.5" fill="${GOLD}" stroke="#b98a12" stroke-width="2"/></g>`; }).join('');
    return lawn + plots + road + g('s-far', trees) + castle + duck + posts + small + guests + coins + walkers + near;
}

function inside() {
    const floor = ground(-15, -13, 30, 25, '#5a2a52') + side(15, -13, -1.2, 25, 1.2, '#2f1530') + front(-15, 12, -1.2, 30, 1.2, '#431f3f')
        + Array.from({ length: 9 }, (_, i) => ground(-15 + i * 3.33, -13, .08, 25, '#73406a', .01)).join('') + Array.from({ length: 7 }, (_, i) => ground(-15, -13 + i * 3.57, 30, .08, '#73406a', .01)).join('') + ground(-1.6, -13, 3.2, 25, '#c2503a', .02);
    const cols = [HOT, '#2f7f9e', MINT, GOLD, '#b85a9c', SKY];
    const rows = [];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const x = i < 3 ? -13.6 + i * 3.6 : 3 + (i - 3) * 3.8; rows.push(machine(x, -5 + r * 5, cols[(i * 2 + r) % 6], 2 + ((i + r) % 3) * .7, 1.5)); }
    const back = draw([box(-15, -13, 0, 30, .5, .6, GOLD), box(-15, -12.5, 0, .5, 24.5, .6, GOLD), box(-3.4, -12.2, 0, 6.8, 1.4, .8, BONE)]);
    // the wheel: a circle in the plane x-z, turned in that plane and only then seen from above
    const [wx, wy] = px(0, -11, 5.4), R = 84;
    const wedge = (i) => { const a = i * Math.PI / 6, b = a + Math.PI / 6; return `<path d="M0 0L${n(R * Math.cos(a))} ${n(R * Math.sin(a))}A${R} ${R} 0 0 1 ${n(R * Math.cos(b))} ${n(R * Math.sin(b))}z" fill="${[HOT, BONE, PLUM, GOLD][i % 4]}"/>`; };
    const wheel = `<g transform="matrix(.866 .5 0 1 ${n(wx)} ${n(wy)})"><circle r="${R + 8}" fill="${NIGHT}"/><g class="s-wheel">${Array.from({ length: 12 }, (_, i) => wedge(i)).join('')}</g><circle r="14" fill="${NIGHT}"/><path d="M-10 ${-R - 16}h20l-10 24z" fill="${BONE}"/></g>`;
    const folk = [[-12.6, -3, '#2f6f8f'], [-5.2, -3, '#c4452a'], [3.6, -3, '#3b7d4f'], [-.4, -8.4, '#5d4b8a'], [-9, 2, '#d08a2e'], [7.4, 2, '#2f6f8f'], [.5, 1.4, '#c4452a'], [9.6, 9.8, '#5d4b8a'], [-.9, 8.6, '#3b7d4f'], [-12.6, 7.2, '#c4452a']]
        .map(([x, y, c], i) => [x + y + 1.4, g(`s-in i${i}`, g('s-bob', person(x, y, c)))]);
    // a friend builds along: a new machine comes down piece by piece at the empty end of the hall
    const friend = g('s-new n0', draw([box(11.4, 9.4, 0, 2.4, 1.6, 1, MINT)])) + g('s-new n1', draw([box(11.4, 9.4, 1, 2.4, 1.6, 1.4, GOLD)])) + g('s-new n2', draw([box(11.8, 9.7, 2.4, 1.6, 1, .9, HOT)]));
    const stars = Array.from({ length: 46 }, (_, i) => `<circle cx="${(i * 197) % 1240 - 620}" cy="${(i * 131) % 420 - 420}" r="${1 + (i % 3) * .7}" fill="#fff" opacity="${.35 + (i % 4) * .15}"/>`).join('');
    return `<rect x="-1200" y="-900" width="2400" height="1900" fill="url(#s-night)"/>${stars}${floor}${back}${wheel}${[...rows.map((m) => [m.x + m.y + m.w + m.d, draw([m])]), ...folk].sort((a, b) => a[0] - b[0]).map((e) => e[1]).join('')}${friend}`;
}

// view boxes: wide for a computer, the same picture cut closer by the CSS on a phone (preserveAspectRatio slice)
export const stage = (alt) => `<svg class="s-svg s-out" viewBox="-505 -336 1010 634" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${alt}">${street()}</svg>
<svg class="s-svg s-hall" viewBox="-500 -330 1000 628" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="s-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#160f2b"/><stop offset="1" stop-color="#4a2a5c"/></linearGradient></defs>${inside()}</svg>`;
