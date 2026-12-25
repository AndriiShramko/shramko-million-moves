// Runs in its own thread, see cage.js. The cage for player code: QuickJS compiled to WebAssembly. Nothing from Node is reachable inside: no files, no network, no timers.
// One cage per player: own heap, own globals. A cage has a time budget per call and a memory limit; a cage that breaks is thrown away.
'use strict';
const { newQuickJSWASMModuleFromVariant } = require('quickjs-emscripten-core');
let Q = null;
async function ready() {
  if (!Q) {
    const v = require('@jitl/quickjs-wasmfile-release-sync');
    Q = await newQuickJSWASMModuleFromVariant(v.default || v);
  }
  return Q;
}

// runs once in every cage, before any player code: our own helpers, frozen; chance comes from the world, not from the clock
const PRELUDE = `'use strict';(()=>{
let s=1;const R=()=>{s=(s+0x6d2b79f5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};
Math.random=R;globalThis.__seed=v=>{s=v>>>0};
const P=p=>Array.isArray(p)?[+p[0],+p[1]]:p&&Number.isFinite(p.x)?[p.x,p.z]:[NaN,NaN];
globalThis.dist=(a,b)=>{a=P(a);b=P(b);return Math.sqrt((a[0]-b[0])**2+(a[1]-b[1])**2)};
globalThis.toward=(a,b,d)=>{a=P(a);b=P(b);const l=Math.sqrt((a[0]-b[0])**2+(a[1]-b[1])**2)||1;return[a[0]+(b[0]-a[0])/l*d,a[1]+(b[1]-a[1])/l*d]};
globalThis.away=(a,b,d)=>{const q=toward(a,b,-d);return q};
globalThis.nearest=(a,l)=>{let m=null,k=1e9;for(const e of l||[]){const q=dist(a,e);if(q<k){k=q;m=e}}return m};
globalThis.pick=l=>l[Math.floor(R()*l.length)];
delete globalThis.eval;delete globalThis.Date;delete globalThis.performance;delete globalThis.Atomics;delete globalThis.SharedArrayBuffer;delete globalThis.WebAssembly;
const F=(function(){}).constructor;for(const f of [function(){},async function(){},function*(){},async function*(){}])Object.defineProperty(Object.getPrototypeOf(f),'constructor',{value:undefined,writable:false,configurable:false});delete globalThis.Function;
const T={},MEM={};
const J={};globalThis.__def=(id,kinds,json)=>{T[id]=kinds;J[id]=json};globalThis.__json=id=>{const j=J[id];delete J[id];return j};
globalThis.__drop=id=>{delete T[id]};
globalThis.__think=(json)=>{const q=JSON.parse(json),out=[];
 for(const c of q.calls){const f=T[c.m]&&T[c.m][c.k];if(typeof f!=='function'){out.push(null);continue}
  const w=Object.assign({},q.world,c.w);w.things=c.s.map(i=>q.things[i]);w.others=w.things;
  s=c.r>>>0;let mem=MEM[c.i];if(!mem)mem=MEM[c.i]={};
  try{out.push(f(c.me,w,mem)||null)}catch(e){out.push({error:String(e&&e.message||e).slice(0,160)})}}
 return JSON.stringify(out)};
globalThis.__mem=id=>JSON.stringify(MEM[id]||{}).slice(0,2000);
globalThis.__setmem=(id,j)=>{MEM[id]=JSON.parse(j)};
globalThis.__gone=id=>{delete MEM[id]};
globalThis.__mems=(j,one,all)=>{const o={};let n=0;for(const i of JSON.parse(j)){const s=MEM[i]&&JSON.stringify(MEM[i]);if(s&&s!=='{}'&&s.length<(one||20000)&&(n+=s.length)<(all||200000))o[i]=s}return JSON.stringify(o)};
globalThis.__setmems=j=>{const o=JSON.parse(j);for(const i in o)MEM[i]=JSON.parse(o[i])};
for(const k of Object.getOwnPropertyNames(globalThis)){const v=globalThis[k];if(v&&(typeof v==='function'||typeof v==='object')&&v!==globalThis){if(v.prototype)Object.freeze(v.prototype);Object.freeze(v)}}
for(const k of ['dist','toward','away','nearest','pick','Math','JSON','Object','Array','__def','__json','__drop','__think','__mem','__setmem','__mems','__setmems','__gone','__seed'])Object.defineProperty(globalThis,k,{writable:false,configurable:false});
})()`;

class Cage {
  constructor(opt = {}) {
    this.rt = Q.newRuntime();
    this.rt.setMemoryLimit(opt.mem || 6 << 20);
    this.rt.setMaxStackSize(256 << 10);
    this.until = 0;
    this.hits = 0;
    this.rt.setInterruptHandler(() => Date.now() > this.until);
    this.ctx = this.rt.newContext();
    this.dead = false;
    this.run(PRELUDE, 3000);
  }
  run(code, ms) {
    if (this.dead) throw new Error('cage is gone');
    this.until = Date.now() + ms;
    const r = this.ctx.evalCode(code, 'move.js', { strict: true });
    if (r.error) {
      const e = this.ctx.dump(r.error);
      r.error.dispose();
      throw new Error(
        e && e.message
          ? e.name + ': ' + e.message + (e.stack ? ' ' + String(e.stack).split('\n')[0].trim() : '')
          : String(e),
      );
    }
    const v = this.ctx.dump(r.value);
    r.value.dispose();
    return v;
  }
  call(fn, arg, ms) {
    if (this.dead) throw new Error('cage is gone');
    this.until = Date.now() + ms;
    const c = this.ctx,
      f = c.getProp(c.global, fn),
      a = (Array.isArray(arg) ? arg : [arg]).map((x) =>
        typeof x === 'number' ? c.newNumber(x) : c.newString(String(x)),
      );
    const r = c.callFunction(f, c.undefined, ...a);
    f.dispose();
    a.forEach((x) => x.dispose());
    if (r.error) {
      const e = c.dump(r.error);
      r.error.dispose();
      throw new Error(e && e.message ? e.message : String(e));
    }
    const v = c.dump(r.value);
    r.value.dispose();
    return v;
  }
  kill() {
    if (this.dead) return;
    this.dead = true;
    try {
      this.ctx.dispose();
      this.rt.dispose();
    } catch (e) {
      void e;
    }
  }
}

// ---------- the thread: one question, one answer ----------
const { workerData } = require('worker_threads'),
  { flag, port } = workerData,
  cages = new Map();
const up = ready();
port.on('message', async (q) => {
  const [n, op, id, a, b, ms] = q;
  let out;
  try {
    await up;
    let c = cages.get(id);
    if (op === 'new') {
      cages.set(id, new Cage());
      out = [1];
    } else if (op === 'kill') {
      if (c) c.kill();
      cages.delete(id);
      out = [1];
    } else if (!c) throw new Error('cage is gone');
    else {
      const v = op === 'run' ? c.run(a, ms) : c.call(a, b, ms);
      out = [1, typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? v : null];
    }
  } catch (e) {
    out = [0, String((e && e.message) || e).slice(0, 400)];
  }
  port.postMessage(out);
  Atomics.store(flag, 0, n);
  Atomics.notify(flag, 0);
});
