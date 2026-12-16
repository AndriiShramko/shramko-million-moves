// {"name":"Shramko Detectives","color":"#3f88c5","treasure":"case number one","force":200,"look":[[0,0,0,0.7,0.5,0.24,"#6b4226"],[0,0.5,0,0.26,0.1,0.08,"#3b2a1c"],[0,0.2,0.13,0.16,0.14,0.04,"#e8c15a","glow"]]}
({
  name: 'Detective agency', say: 'Our old dog finds everything. Slowly.',
  things: {
    office: { name: 'Detective office', hp: 300, at: [-6, 7], look: [[0, 0, 0, 7, 3, 5, '#c9d3dc'], [0, 3, 0, 7.5, .35, 5.5, '#31465a'], [0, 0, -2.55, 1.2, 2, .1, '#31465a'], [-2.2, 1.1, -2.55, 1.2, 1, .1, '#ffe2a0', 'glow'], [2.2, 1.1, -2.55, 1.2, 1, .1, '#ffe2a0', 'glow'], [0, 3.3, 0, .3, 1, .3, '#31465a'], [0, 4.3, 0, 1.2, 1.2, .2, '#f3c94a', 'spin'], [0, 4.6, 0, .6, .6, .26, '#31465a', 'spin']] },
    dog: { name: 'Old dog Rex', from: 'office', tags: ['dog'], speed: 2.4, hp: 50, count: 1, nose: 4, digs: true, carries: true, sight: 14, look: [[0, .35, 0, .5, .5, 1, '#a8743f'], [0, .65, .6, .44, .44, .44, '#b98550'], [0, .68, .9, .24, .2, .24, '#6f4a26'], [.2, .75, .6, .1, .34, .2, '#6f4a26'], [-.2, .75, .6, .1, .34, .2, '#6f4a26'], [.16, 0, .36, .14, .36, .14, '#8d5f31', 'step'], [-.16, 0, .36, .14, .36, .14, '#8d5f31', 'step'], [.16, 0, -.36, .14, .36, .14, '#8d5f31', 'step'], [-.16, 0, -.36, .14, .36, .14, '#8d5f31', 'step'], [0, .8, -.55, .1, .4, .1, '#8d5f31', 'flap']],
      think(me, w, mem) {
        if (me.treasure) return { say: 'Woof! Found it!' }; const s = w.scent && w.scent[0]; if (s) return { go: s, dig: s, say: 'Sniff... sniff...' };
        if (!mem.c || w.t > mem.till) { const l = w.circles.filter((c) => c.who !== me.owner); mem.c = l.length ? pick(l) : null; mem.till = w.t + 90; } if (!mem.to || dist(me, mem.to) < 1.5 || w.t > mem.leg) { const c = mem.c || { x: 96, z: 96, r: 16 }, a = Math.random() * 6.3, r = Math.random() * c.r * .9; mem.to = [c.x + Math.cos(a) * r, c.z + Math.sin(a) * r]; mem.leg = w.t + 20; } return { go: mem.to };
      } },
    man: { name: 'Detective Shramko', speed: 2, hp: 70, count: 1, at: [-2, 2], look: [[-.15, 0, 0, .2, .5, .24, '#2e2a27', 'step'], [.15, 0, 0, .2, .5, .24, '#2e2a27', 'step'], [0, .45, 0, .7, .8, .5, '#8a6f4d'], [0, 1.25, 0, .44, .42, .44, '#efc7a0'], [0, 1.62, 0, .8, .08, .8, '#5e4a32'], [0, 1.7, 0, .46, .26, .46, '#5e4a32'], [.42, .9, .34, .34, .34, .06, '#bfe3ff', 'glow']],
      think(me, w, mem) {
        const h = w.heard.find((q) => q.by !== me.owner); if (h) { if (/find|search|найд|ищи|szukaj/i.test(h.text)) { const c = nearest(me, w.circles); return { say: c ? 'A fresh trail near ' + Math.round(c.x) + ', ' + Math.round(c.z) + '. Dig there.' : 'No crimes today.' }; } return { say: pick(['Interesting. Go on.', 'And where were you last night?']) }; }
        if (!mem.to || dist(me, mem.to) < 1 || w.t > mem.till) { const a = Math.random() * 6.3; mem.to = [96 + Math.cos(a) * 12, 96 + Math.sin(a) * 12]; mem.till = w.t + 20; } return { go: mem.to, speed: 1.2, say: Math.random() < .02 ? pick(['Hm. Footprints.', 'Somebody is hiding something.', 'Elementary.']) : '' };
      } },
    lamp: { name: 'Lamp', hp: 30, count: 3, at: [[12, -12], [-12, -12], [12, 12]], look: [[0, 0, 0, .16, 2.2, .16, '#4a4038'], [0, 2.2, 0, .44, .44, .44, '#ffd27a', 'glow']] },
    bench: { name: 'Bench', hp: 30, count: 2, at: [[6, -6], [7, 4]], look: [[0, .4, 0, 2, .12, .6, '#a9743f'], [0, .5, -.28, 2, .6, .1, '#a9743f'], [-.8, 0, 0, .12, .4, .5, '#4a4038'], [.8, 0, 0, .12, .4, .5, '#4a4038']] },
  },
  build: [{ floor: '#9a9a94', from: [-9, 2], to: [2, 4], fill: true }, { floor: '#9a9a94', from: [0, 2], to: [14, -14], width: 2 }],
})
