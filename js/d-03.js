import { register, stage, hud, row, button, seg, range, toggle, caption, stats, h, C, box, text, line, arrow, dot, rr, rnd, clamp, lerp } from './core.js';

// ---------- small local helpers ----------
const ease = (a, b, dt, k = 6) => a + (b - a) * (1 - Math.exp(-dt * k));
const fs = W => (W < 420 ? 11 : 12);
function pill(ctx, label, x, y, w, hh, { fill = '#14244a', stroke = C.line, color = C.ink, size = 11, lw = 1.2 } = {}) {
  box(ctx, x - w / 2, y - hh / 2, w, hh, { fill, stroke, r: Math.min(8, hh / 2), lw });
  text(ctx, label, x, y + 0.5, { color, size, weight: 600 });
}
// point on the edge of a box (center cx,cy, half sizes hw,hh) toward (tx,ty)
function edgePt(cx, cy, hw, hh, tx, ty) {
  const dx = tx - cx, dy = ty - cy; if (!dx && !dy) return [cx, cy];
  const s = Math.min(hw / Math.abs(dx || 1e-9), hh / Math.abs(dy || 1e-9));
  return [cx + dx * s, cy + dy * s];
}

// =====================================================================
// deep: a deep module versus a set of shallow ones
// =====================================================================
register('deep', root => {
  const s = stage(root, { ratio: '16/11' });
  const ctl = row(root);
  let mode = 'deep', view = false, flash = 0, changed = { deep: false, shallow: false }, pulses = [], spawnT = 0, seqI = 0;
  const DEEP_IF = ['save(doc)', 'load(id)'];
  const DEEP_HID = ['file format', 'compression', 'temp file', 'atomic rename', 'retries', 'checksums', 'cache', 'locking'];
  const SH = [
    { n: 'Open', f: 'open(path, mode)' }, { n: 'Lock', f: 'lock(p) / unlock(p)' }, { n: 'Zip', f: 'zip(bytes, level)' }, { n: 'Sum', f: 'sum(bytes)' },
    { n: 'Temp', f: 'writeTemp(p, bytes)' }, { n: 'Rename', f: 'rename(a, b)' }, { n: 'Retry', f: 'retry(fn, n)' }
  ];
  const ORDER = [0, 1, 2, 3, 4, 5, 1]; // the sequence the caller must get right (lock, then unlock at the end)
  const AFFECT_SH = [2, 3, 4];           // modules whose calls change when the file format changes
  const m = seg(ctl, [['deep', 'Deep module'], ['shallow', 'Shallow modules']], mode, v => { mode = v; pulses = []; seqI = 0; upd(); });
  const tv = toggle(ctl, "Caller's view", false, v => { view = v; upd(); });
  button(ctl, 'Change the file format', () => { changed[mode] = true; flash = 1.6; upd(); });
  const st = stats(root, [['Caller must know', '2'], ['Hidden inside', '8'], ['Caller edits after format change', 'not yet']]);
  const note = h('p', { class: 'caption' }); root.append(note);
  caption(root, 'What to notice: both versions do the same job. The deep one asks the caller to learn two calls; the shallow ones push every detail, and the correct order, onto the caller.');
  function upd() {
    const d = mode === 'deep';
    st.set(0, d ? '2 calls' : '9 calls + order', d ? 'good' : 'bad');
    st.set(1, d ? '8 details' : '7 details', d ? 'good' : '');
    st.set(2, changed[mode] ? (d ? '0 files' : '3 call sites') : 'not yet', changed[mode] ? (d ? 'good' : 'bad') : '');
    note.textContent = d
      ? (view ? 'Caller\'s view: just save(doc) and load(id). Everything in grey is the module\'s secret, free to change.' : 'One module, small interface (amber strip), lots of useful work hidden underneath.')
      : (view ? 'Caller\'s view: seven interfaces, the numbered order, and what to clean up if step 5 fails. All of it leaks into every caller.' : 'Seven thin modules. Each interface (amber) is almost as big as what it hides.');
  }
  upd();
  function layout() {
    const W = s.w, H = s.h;
    const caller = { x: W / 2, y: 30, w: Math.min(170, W * 0.5), h: 32 };
    if (mode === 'deep') {
      const bw = Math.min(W * 0.84, 380), bh = Math.min(H - 110, 230);
      return { caller, mod: { x: W / 2, y: 82 + bh / 2, w: bw, h: bh }, ifw: Math.min(bw * 0.5, 170) };
    }
    const cols = 4, gw = Math.min(W - 20, 520), cw = gw / cols, mw = cw - 10, top = 84, rh = Math.min(92, (H - top - 16) / 2);
    const mods = SH.map((v, i) => { const r = i < 4 ? 0 : 1, c = r ? i - 4 + 0.5 : i; return { x: W / 2 - gw / 2 + cw * (c + 0.5), y: top + rh * r + rh / 2, w: mw, h: rh - 14 }; });
    return { caller, mods };
  }
  return {
    frame(dt, t) {
      const L = layout(), ctx = s.ctx, W = s.w; s.clear();
      flash = Math.max(0, flash - dt);
      const fl = flash > 0 && Math.sin(flash * 14) > -0.3;
      const callerHit = fl && mode === 'shallow';
      // pulses: the caller "using" the modules
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = mode === 'deep' ? 1.1 : 0.45;
        if (pulses.length < 12) {
          if (mode === 'deep') pulses.push({ k: 'in', t: 0, i: Math.floor(rnd(0, 2)) });
          else { pulses.push({ k: 'sh', t: 0, i: ORDER[seqI % ORDER.length], n: (seqI % ORDER.length) + 1 }); seqI++; }
        }
      }
      // caller
      const c = L.caller;
      box(ctx, c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, { fill: callerHit ? '#4a1a22' : '#1a2c58', stroke: callerHit ? C.coral : C.blue, lw: callerHit ? 2.5 : 1.5 });
      text(ctx, callerHit ? 'Caller: must be edited' : 'Your code (caller)', c.x, c.y, { size: fs(W), color: callerHit ? C.coral : C.ink });
      if (mode === 'deep') {
        const M = L.mod, x0 = M.x - M.w / 2, y0 = M.y - M.h / 2;
        // connection
        arrow(ctx, c.x, c.y + c.h / 2, M.x, y0 - 2, { color: view ? C.amber : C.mute, lw: view ? 2.2 : 1.5 });
        box(ctx, x0, y0, M.w, M.h, { fill: '#10284a', stroke: C.mint, r: 12 });
        // interface strip
        box(ctx, M.x - L.ifw / 2, y0 - 6, L.ifw, 22, { fill: view ? C.amber : '#4a3510', stroke: C.amber, r: 6 });
        text(ctx, DEEP_IF.join('  '), M.x, y0 + 5, { size: 11, color: view ? '#1a1200' : C.amber, weight: 700 });
        text(ctx, 'DocumentStore', M.x, y0 + 32, { size: fs(W) + 1, color: C.mint, weight: 700 });
        // hidden details grid 2 columns
        const cols = 2, gx = M.w - 24, cw = gx / cols, rows = Math.ceil(DEEP_HID.length / cols), top = y0 + 50, rh = Math.min(30, (M.h - 62) / rows);
        DEEP_HID.forEach((nm, i) => {
          const cx = x0 + 12 + cw * (i % cols) + cw / 2, cy = top + rh * Math.floor(i / cols) + rh / 2;
          const hot = fl && (i === 0 || i === 1);
          pill(ctx, view ? 'hidden' : nm, cx, cy, cw - 10, Math.max(16, rh - 7), {
            fill: hot ? '#4a1a22' : (view ? '#132037' : '#173a55'), stroke: hot ? C.coral : (view ? '#22345a' : '#2c5f7a'), color: hot ? C.coral : (view ? C.grey : '#cfe9f2'), size: 11
          });
        });
        // pulses: down into the interface, then wander among hidden details
        for (const p of pulses) {
          p.t += dt;
          if (p.t < 0.6) { const k = p.t / 0.6; dot(ctx, lerp(c.x, M.x, k), lerp(c.y + c.h / 2, y0, k), 4, C.amber); }
          else {
            const k = (p.t - 0.6) / 1.4, j = Math.floor(k * 4) % DEEP_HID.length, j2 = (j + 3) % DEEP_HID.length;
            const pos = i => [x0 + 12 + cw * (i % cols) + cw / 2, top + rh * Math.floor(i / cols) + rh / 2];
            const a = pos((j * 3 + p.i) % DEEP_HID.length), b = pos((j2 + p.i) % DEEP_HID.length), f = (k * 4) % 1;
            ctx.globalAlpha = 0.85; dot(ctx, lerp(a[0], b[0], f), lerp(a[1], b[1], f), 3, C.mint); ctx.globalAlpha = 1;
          }
        }
        pulses = pulses.filter(p => p.t < 2);
        if (fl) text(ctx, 'format changed inside: callers untouched', M.x, y0 + M.h - 12, { size: 11, color: C.mint });
      } else {
        L.mods.forEach((b, i) => {
          const hot = fl && AFFECT_SH.includes(i);
          const used = view;
          line(ctx, c.x, c.y + c.h / 2, b.x, b.y - b.h / 2, { color: used ? '#7a5a1e' : '#1f335e', lw: used ? 1.6 : 1 });
          const x0 = b.x - b.w / 2, y0 = b.y - b.h / 2;
          box(ctx, x0, y0, b.w, b.h, { fill: hot ? '#4a1a22' : '#10284a', stroke: hot ? C.coral : C.mint, r: 8 });
          // interface strip covers the whole width: as big as the module
          box(ctx, x0 - 1, y0 - 1, b.w + 2, Math.min(24, b.h * 0.45), { fill: used ? C.amber : '#4a3510', stroke: C.amber, r: 6 });
          text(ctx, SH[i].n, b.x, y0 + Math.min(24, b.h * 0.45) / 2, { size: 11, color: used ? '#1a1200' : C.amber, weight: 700 });
          text(ctx, view ? 'interface' : 'tiny body', b.x, y0 + b.h * 0.72, { size: 10, color: hot ? C.coral : C.grey, weight: 500 });
          if (view) {
            const ns = ORDER.map((o, k) => o === i ? k + 1 : 0).filter(Boolean);
            const tag = ns.join(',');
            box(ctx, b.x + b.w / 2 - 22, y0 - 12, 26, 16, { fill: C.bg, stroke: C.amber, r: 6, lw: 1 });
            text(ctx, tag, b.x + b.w / 2 - 9, y0 - 4, { size: 10, color: C.amber });
          }
        });
        for (const p of pulses) {
          p.t += dt; const b = L.mods[p.i]; const k = Math.min(1, p.t / 0.5);
          dot(ctx, lerp(c.x, b.x, k), lerp(c.y + c.h / 2, b.y - b.h / 2, k), 3.6, C.amber);
        }
        pulses = pulses.filter(p => p.t < 0.6);
        if (view) text(ctx, 'and: clean up the temp file if step 5 fails', W / 2, s.h - 10, { size: 11, color: C.amber });
        else if (fl) text(ctx, 'format changed: caller and 3 modules edited', W / 2, s.h - 10, { size: 11, color: C.coral });
      }
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// coupling: tangled versus modular wiring, tap a module to see the ripple
// =====================================================================
register('coupling', root => {
  const s = stage(root, { ratio: '16/11' });
  const ctl = row(root);
  const N = ['UI', 'Cart', 'Pricing', 'Tax', 'Orders', 'Pay', 'Stock', 'Email', 'Users', 'Reports'];
  const ix = Object.fromEntries(N.map((n, i) => [n, i]));
  const E = (list) => list.map(([a, b, k]) => ({ a: ix[a], b: ix[b], k: k || 'x' }));
  // edge a -> b means "a depends on b"
  const WIRES = {
    tangled: E([['UI', 'Cart'], ['UI', 'Pricing'], ['UI', 'Users'], ['UI', 'Stock'], ['Cart', 'Pricing'], ['Cart', 'Tax'], ['Cart', 'Stock'], ['Pricing', 'Tax'], ['Pricing', 'Users'],
      ['Orders', 'Cart'], ['Orders', 'Pay'], ['Orders', 'Tax'], ['Orders', 'Stock'], ['Orders', 'Users'], ['Pay', 'Users'], ['Pay', 'Orders'], ['Email', 'Orders'], ['Email', 'Users'],
      ['Reports', 'Orders'], ['Reports', 'Pay'], ['Reports', 'Stock'], ['Stock', 'Orders'], ['Tax', 'Users'], ['Reports', 'Users']]),
    modular: E([['UI', 'Cart'], ['Cart', 'Pricing'], ['Orders', 'Pay'], ['Orders', 'Tax'], ['Orders', 'Email'], ['Reports', 'Stock'], ['Reports', 'Users'],
      ['Cart', 'Orders', 'c'], ['Orders', 'Stock', 'c'], ['UI', 'Users', 'c'], ['Reports', 'Orders', 'c']])
  };
  const ringOrder = ['UI', 'Tax', 'Orders', 'Users', 'Cart', 'Email', 'Stock', 'Pricing', 'Reports', 'Pay'];
  const POS = { tangled: {}, modular: { UI: [0.12, 0.2], Cart: [0.34, 0.2], Pricing: [0.34, 0.45], Orders: [0.6, 0.45], Email: [0.6, 0.18], Pay: [0.85, 0.18], Tax: [0.87, 0.45], Users: [0.15, 0.84], Stock: [0.45, 0.84], Reports: [0.8, 0.84] } };
  ringOrder.forEach((n, i) => { const a = -Math.PI / 2 + i * Math.PI * 2 / 10; POS.tangled[n] = [0.5 + Math.cos(a) * 0.4, 0.52 + Math.sin(a) * 0.39]; });
  const CL = [{ n: 'Storefront', m: ['UI', 'Cart', 'Pricing'] }, { n: 'Ordering', m: ['Orders', 'Pay', 'Tax', 'Email'] }, { n: 'Accounts and stock', m: ['Users', 'Stock', 'Reports'] }];
  let mode = 'tangled';
  const nodes = N.map(n => ({ n, x: POS.tangled[n][0], y: POS.tangled[n][1], lvl: -1, at: 0 }));
  let ripple = null, last = '–', rippleT = 0;
  const sg = seg(ctl, [['tangled', 'Tangled'], ['modular', 'Modular']], mode, v => { mode = v; clearRipple(); upd(); });
  button(ctl, 'Change a random module', () => start(Math.floor(rnd(0, N.length))));
  button(ctl, 'Clear', () => { clearRipple(); });
  const st = stats(root, [['Modules that had to change', '–'], ['Average ripple per change', '0'], ['Dependencies', '0']]);
  const info = h('p', { class: 'caption', style: 'color:var(--ink)' }); root.append(info);
  caption(root, 'Tap any module to change it. Arrows point from a module to what it depends on. Dashed arrows are stable interfaces: the ripple stops there.');
  function clearRipple() { ripple = null; for (const n of nodes) n.lvl = -1; last = '–'; st.set(0, '–'); info.textContent = 'Tap a module to change it.'; }
  function bfs(src, wires) {
    const lvl = Array(N.length).fill(-1); lvl[src] = 0; const q = [src];
    while (q.length) { const v = q.shift(); for (const e of wires) if (e.b === v && e.k !== 'c' && lvl[e.a] < 0) { lvl[e.a] = lvl[v] + 1; q.push(e.a); } }
    return lvl;
  }
  function avg(wires) { let t = 0; for (let i = 0; i < N.length; i++) t += bfs(i, wires).filter(l => l > 0).length; return t / N.length; }
  function upd() {
    const w = WIRES[mode], a = avg(w);
    st.set(1, a.toFixed(1) + ' modules', a > 4 ? 'bad' : 'good');
    st.set(2, String(w.length));
  }
  function start(i) {
    const lvl = bfs(i, WIRES[mode]);
    ripple = { src: i, lvl, t: 0 }; rippleT = 0;
    const n = lvl.filter(l => l > 0).length; last = n;
    st.set(0, `${n} of ${N.length - 1}`, n > 4 ? 'bad' : n > 1 ? 'warn' : 'good');
    info.textContent = `You changed ${N[i]}: ${n} other module${n === 1 ? '' : 's'} had to change with it.`;
  }
  clearRipple(); upd();
  s.onpointer = (type, x, y) => {
    if (type !== 'down') return;
    let best = -1, bd = 34 * 34;
    nodes.forEach((n, i) => { const dx = n.x * s.w - x, dy = n.y * s.h - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } });
    if (best >= 0) start(best);
  };
  const bw = (n, W) => Math.max(38, n.length * (W < 420 ? 6.4 : 7) + 14);
  return {
    frame(dt, t) {
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      for (const n of nodes) { const p = POS[mode][n.n]; n.x = ease(n.x, p[0], dt); n.y = ease(n.y, p[1], dt); }
      if (ripple) { ripple.t += dt; }
      const shownLvl = i => (ripple && ripple.lvl[i] >= 0 && ripple.t > ripple.lvl[i] * 0.45) ? ripple.lvl[i] : -1;
      const bh = 26;
      // clusters
      if (mode === 'modular') {
        let md = 0; for (const n of nodes) { const p = POS.modular[n.n]; md = Math.max(md, Math.abs(n.x - p[0]) + Math.abs(n.y - p[1])); }
        ctx.globalAlpha = clamp(1 - md * 6, 0, 1);
        for (const c of CL) {
          let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
          for (const nm of c.m) { const n = nodes[ix[nm]], w = bw(nm, W); x1 = Math.min(x1, n.x * W - w / 2); x2 = Math.max(x2, n.x * W + w / 2); y1 = Math.min(y1, n.y * H - bh / 2); y2 = Math.max(y2, n.y * H + bh / 2); }
          box(ctx, x1 - 8, y1 - 20, x2 - x1 + 16, y2 - y1 + 28, { fill: '#ffffff06', stroke: '#2a4475', r: 12, lw: 1 });
          text(ctx, c.n, x1 - 2, y1 - 11, { size: 10, color: C.mute, align: 'left', weight: 600 });
        }
        ctx.globalAlpha = 1;
      }
      // edges
      for (const e of WIRES[mode]) {
        const A = nodes[e.a], B = nodes[e.b];
        const ax = A.x * W, ay = A.y * H, bx = B.x * W, by = B.y * H;
        const [sx, sy] = edgePt(ax, ay, bw(A.n, W) / 2, bh / 2, bx, by);
        const [tx, ty] = edgePt(bx, by, bw(B.n, W) / 2 + 2, bh / 2 + 2, ax, ay);
        const la = shownLvl(e.a), lb = shownLvl(e.b);
        const hot = la >= 0 && lb >= 0 && la === lb + 1 && e.k !== 'c';
        const blocked = e.k === 'c' && lb >= 0;
        arrow(ctx, sx, sy, tx, ty, { color: hot ? C.coral : e.k === 'c' ? (blocked ? C.mint : C.violet) : '#3b5a92', lw: hot ? 2.4 : 1.3, head: 6, dash: e.k === 'c' ? [5, 4] : null });
      }
      // nodes
      nodes.forEach((n, i) => {
        const w = bw(n.n, W), x = n.x * W, y = n.y * H, l = shownLvl(i);
        const src = ripple && ripple.src === i;
        const pulse = l >= 0 ? 1 + 0.08 * Math.max(0, Math.sin((ripple.t - l * 0.45) * 8)) * Math.max(0, 1 - (ripple.t - l * 0.45)) : 1;
        const ww = w * pulse, hh = bh * pulse;
        box(ctx, x - ww / 2, y - hh / 2, ww, hh, { fill: src ? '#5a3a10' : l > 0 ? '#4a1a22' : '#12304a', stroke: src ? C.amber : l > 0 ? C.coral : C.mint, r: 8, lw: l >= 0 ? 2.2 : 1.4 });
        text(ctx, n.n, x, y + 0.5, { size: fs(W), color: src ? C.amber : l > 0 ? '#ffd0d0' : C.ink });
      });
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// dip: business logic depends on a concrete database vs on an interface
// =====================================================================
register('dip', root => {
  const s = stage(root, { ratio: '16/11' });
  const ctl = row(root), ctl2 = row(root);
  const DBS = { sql: { n: 'SQL database', a: 'SQL adapter', c: C.blue }, doc: { n: 'Document store', a: 'Doc adapter', c: C.violet }, mem: { n: 'In-memory fake', a: 'Fake (tests)', c: C.mint } };
  let mode = 'concrete', db = 'sql', wiredFor = 'sql', broken = 0, rewrite = 0, edits = 0, adapters = new Set(['sql']), slide = 1, req = [], reqT = 0, swaps = 0;
  const mSeg = seg(ctl, [['concrete', 'Depends on the database'], ['iface', 'Depends on an interface']], mode, v => { mode = v; wiredFor = db; broken = 0; rewrite = 0; upd(); });
  const dSeg = seg(ctl2, [['sql', 'SQL'], ['doc', 'Document store'], ['mem', 'In-memory fake']], db, v => swap(v));
  button(ctl2, 'Reset', () => { db = 'sql'; dSeg.set('sql'); wiredFor = 'sql'; broken = 0; rewrite = 0; edits = 0; swaps = 0; adapters = new Set(['sql']); upd(); });
  const st = stats(root, [['Business logic rewrites', '0'], ['Adapters written', '1'], ['Unit tests need a real database', 'yes']]);
  const msg = h('p', { class: 'caption' }); root.append(msg);
  caption(root, 'What to notice: with the interface, arrows from both the checkout and the adapters point at OrderRepository. Swapping storage only adds an adapter; the business rules never change.');
  function swap(v) {
    if (v === db) return;
    db = v; swaps++;
    if (mode === 'concrete') { broken = 1; rewrite = 0; }
    else { slide = 0; adapters.add(v); wiredFor = v; }
    upd();
  }
  function upd() {
    st.set(0, String(edits), edits ? 'bad' : 'good');
    st.set(1, mode === 'iface' ? String(adapters.size) : '0');
    const testsNeedDb = mode === 'concrete';
    st.set(2, testsNeedDb ? 'yes' : 'no', testsNeedDb ? 'bad' : 'good');
    if (mode === 'concrete') msg.textContent = broken ? `Checkout talks ${DBS[wiredFor].n} directly, so switching to the ${DBS[db].n.toLowerCase()} breaks it. Every query in the business code is being rewritten.` : `Checkout imports the ${DBS[db].n.toLowerCase()} driver and writes its queries itself. Try swapping the storage.`;
    else msg.textContent = `Checkout only knows save(order) and find(id). The ${DBS[db].a} plugs in from outside (dependency injection).`;
  }
  upd();
  function L() {
    const W = s.w, H = s.h, bw = Math.min(250, W * 0.7);
    return {
      biz: { x: W / 2, y: H * 0.17, w: bw, h: 50 },
      port: { x: W / 2, y: H * 0.45, w: Math.min(220, W * 0.62), h: 34 },
      ad: { x: W * 0.3, y: H * 0.78, w: Math.min(130, W * 0.38), h: 38 },
      dbx: { x: W * 0.74, y: H * 0.78, w: Math.min(130, W * 0.38), h: 44 }
    };
  }
  function cyl(ctx, x, y, w, hh, col, label, W) {
    const e = 7;
    box(ctx, x - w / 2, y - hh / 2, w, hh, { fill: '#1b2547', stroke: col, r: 10 });
    ctx.beginPath(); ctx.ellipse(x, y - hh / 2 + e, w / 2 - 2, e - 1, 0, 0, Math.PI * 2); ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, label, x, y + 5, { size: fs(W) - (label.length > 12 && W < 420 ? 1 : 0), color: C.ink });
  }
  return {
    frame(dt, t) {
      const ctx = s.ctx, W = s.w, H = s.h, P = L(); s.clear();
      slide = Math.min(1, slide + dt * 1.8);
      if (broken) {
        rewrite += dt / 2.6;
        if (rewrite >= 1) { broken = 0; rewrite = 0; edits++; wiredFor = db; upd(); }
      }
      const B = P.biz, bad = mode === 'concrete' && broken;
      // policy / detail divider
      line(ctx, 10, H * 0.62, W - 10, H * 0.62, { color: '#22385f', dash: [3, 5] });
      text(ctx, 'business rules', W - 12, H * 0.62 - 9, { size: 10, color: C.grey, align: 'right', weight: 500 });
      text(ctx, 'details', W - 12, H * 0.62 + 10, { size: 10, color: C.grey, align: 'right', weight: 500 });
      // storage
      const D = DBS[db];
      cyl(ctx, P.dbx.x, P.dbx.y, P.dbx.w, P.dbx.h, D.c, db === 'mem' ? 'RAM (fake)' : D.n.replace(' database', ' DB'), W);
      let target;
      if (mode === 'concrete') {
        target = [P.dbx.x, P.dbx.y - P.dbx.h / 2];
        arrow(ctx, B.x + 10, B.y + B.h / 2, target[0] - 4, target[1] - 3, { color: bad ? C.coral : C.amber, lw: 2 });
        text(ctx, 'imports driver', (B.x + target[0]) / 2 + 30, (B.y + B.h / 2 + target[1]) / 2 - 4, { size: 10, color: bad ? C.coral : C.amber, align: 'left' });
      } else {
        const Pt = P.port;
        box(ctx, Pt.x - Pt.w / 2, Pt.y - Pt.h / 2, Pt.w, Pt.h, { fill: '#221d45', stroke: C.violet, r: 8 });
        ctx.setLineDash([]);
        text(ctx, 'OrderRepository (interface)', Pt.x, Pt.y + 0.5, { size: W < 420 ? 11 : 12, color: '#d9ccff' });
        arrow(ctx, B.x, B.y + B.h / 2, Pt.x, Pt.y - Pt.h / 2 - 2, { color: C.mint, lw: 2 });
        const ax = lerp(-P.ad.w, P.ad.x, 1 - Math.pow(1 - slide, 3)), A = P.ad;
        box(ctx, ax - A.w / 2, A.y - A.h / 2, A.w, A.h, { fill: '#12304a', stroke: D.c, r: 8 });
        text(ctx, D.a, ax, A.y + 0.5, { size: fs(W), color: C.ink });
        arrow(ctx, ax, A.y - A.h / 2, Pt.x - Pt.w * 0.22, Pt.y + Pt.h / 2 + 2, { color: C.violet, lw: 1.6, dash: [5, 4] });
        text(ctx, 'implements', ax + 6, (A.y - A.h / 2 + Pt.y + Pt.h / 2) / 2 - 6, { size: 10, color: C.violet, align: 'left' });
        if (db !== 'mem') line(ctx, ax + A.w / 2, A.y, P.dbx.x - P.dbx.w / 2, P.dbx.y, { color: D.c, lw: 1.4 });
        else line(ctx, ax + A.w / 2, A.y, P.dbx.x - P.dbx.w / 2, P.dbx.y, { color: D.c, lw: 1.4, dash: [3, 3] });
        target = [P.dbx.x, P.dbx.y - P.dbx.h / 2];
      }
      // business box
      box(ctx, B.x - B.w / 2, B.y - B.h / 2, B.w, B.h, { fill: bad ? '#4a1a22' : '#12304a', stroke: bad ? C.coral : C.mint, r: 10, lw: bad ? 2.4 : 1.6 });
      text(ctx, 'Checkout logic', B.x, B.y - 9, { size: 13, color: bad ? C.coral : C.ink, weight: 700 });
      const sub = mode === 'concrete' ? (bad ? 'rewriting queries…' : `knows: ${wiredFor === 'mem' ? 'fake API' : wiredFor === 'doc' ? 'doc queries' : 'SQL, tables'}`) : 'knows: save(), find()';
      text(ctx, sub, B.x, B.y + 11, { size: 11, color: bad ? '#ffc0c0' : C.mute, weight: 500 });
      if (bad) { ctx.fillStyle = '#ffffff20'; ctx.fillRect(B.x - B.w / 2 + 12, B.y + B.h / 2 - 7, B.w - 24, 3); ctx.fillStyle = C.coral; ctx.fillRect(B.x - B.w / 2 + 12, B.y + B.h / 2 - 7, (B.w - 24) * rewrite, 3); }
      // requests
      reqT -= dt; if (reqT <= 0 && req.length < 6) { reqT = 0.9; req.push({ t: 0 }); }
      for (const r of req) {
        r.t += dt * 0.9; const k = Math.min(1, r.t);
        let x, y;
        if (mode === 'concrete') { x = lerp(B.x + 10, target[0], k); y = lerp(B.y + B.h / 2, target[1], k); }
        else {
          const Pt = P.port, A = P.ad;
          if (k < 0.4) { const f = k / 0.4; x = B.x; y = lerp(B.y + B.h / 2, Pt.y, f); }
          else if (k < 0.7) { const f = (k - 0.4) / 0.3; x = lerp(Pt.x, A.x, f); y = lerp(Pt.y, A.y, f); }
          else { const f = (k - 0.7) / 0.3; x = lerp(A.x, P.dbx.x, f); y = lerp(A.y, P.dbx.y, f); }
        }
        const fail = bad && k > 0.85;
        dot(ctx, x, y, fail ? 5 : 3.5, fail ? C.coral : C.amber);
      }
      req = req.filter(r => r.t < 1.1);
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// heuristics: pick the rule that applies, including traps
// =====================================================================
register('heuristics', root => {
  const SC = [
    { s: 'Invoices print dates as "21 Dec 2026" because the tax office requires it. Chat messages happen to show dates the same way today. An agent proposes one shared formatDate() for both.',
      o: ['DRY: merge them', 'Keep them separate', 'YAGNI', 'Law of Demeter'], a: 1, trap: true,
      w: 'They look identical but change for different reasons: law versus product taste. Merging them couples the chat screen to tax rules. DRY is about one piece of knowledge, not similar-looking code.' },
    { s: 'One customer asked for a CSV export. The agent built a plugin system with a registry, config-driven loaders and an abstract ExportFormat base class.',
      o: ['Open/closed: good', 'YAGNI', 'Rule of three', 'Composition'], a: 1,
      w: 'Nobody asked for other formats. A plain function that writes CSV is a tenth of the code. If a second and third format appear, you will know what the real variation points are.' },
    { s: 'You are pasting the same 15-line retry-with-backoff block into a third service client.',
      o: ['Rule of three: extract now', 'Wrong abstraction: keep copies', 'Premature optimization', 'KISS: leave it'], a: 0,
      w: 'Three real uses show the shape of the abstraction. The copies have identical purpose, so one tested retry helper is safer than three that drift.' },
    { s: 'Shipping code does order.getCustomer().getAddress().getCity().getPostcode().',
      o: ['Law of Demeter', 'DRY', 'Liskov substitution', 'YAGNI'], a: 0,
      w: 'The shipping code now depends on the shape of Customer, Address and City. Ask the order for what you need (order.shippingPostcode()) so the internals can change.' },
    { s: 'Your class tree has Bird > FlyingBird and Bird > SwimmingBird. Now you need a duck that does both.',
      o: ['Add FlyingSwimmingBird', 'Composition over inheritance', 'Single responsibility', 'KISS'], a: 1,
      w: 'Inheritance forces one taxonomy; combinations explode. Give the duck a fly ability and a swim ability as parts it holds, and mix them freely.' },
    { s: 'Before launch, a teammate wants a hand-written binary format to save a few milliseconds on a settings page opened once a day.',
      o: ['Premature optimization', 'Optimize: speed matters', 'DRY', 'Open/closed'], a: 0,
      w: 'Nobody has measured a problem, and the page is rarely used. The custom format costs debugging time and tooling forever. Use JSON and measure later.' },
    { s: 'Profiling shows most request time is spent in one serializer that runs millions of times per hour. Someone objects: "premature optimization is the root of all evil".',
      o: ['Leave it: premature', 'Optimize it: it is measured', 'YAGNI', 'Rule of three'], a: 1, trap: true,
      w: 'It is no longer premature: you have a measurement and a known hot spot. The full quote says to ignore small efficiencies most of the time, not the critical few percent.' },
    { s: 'A shared helper now takes six boolean flags, each added so one caller gets slightly different behaviour.',
      o: ['DRY: keep sharing', 'Wrong abstraction: inline it', 'Add a seventh flag', 'Open/closed'], a: 1,
      w: 'The callers stopped sharing one idea long ago. Inline the helper back into each caller, delete the flags, then look again for what is truly common.' },
    { s: 'An agent says "keep it simple" and skips input validation on an internal admin endpoint.',
      o: ['KISS: fine', 'Not KISS: validate at the boundary', 'YAGNI: fine', 'Premature optimization'], a: 1, trap: true,
      w: 'Simplicity is about fewer concepts, not fewer safety checks. Internal endpoints get called with bad data too, and "internal" networks get breached.' },
    { s: 'The tax rate rule lives in both the web checkout and the mobile backend. The law just changed and only one was updated.',
      o: ['DRY: one source of truth', 'Wrong abstraction', 'YAGNI', 'Composition'], a: 0,
      w: 'This is real duplicated knowledge: one business rule that must always agree. Put it in one place both use, so the next change cannot be half done.' }
  ];
  let i = 0, score = 0, traps = 0, answered = new Set();
  const card = h('div', { class: 'panel' });
  const kick = h('div', { class: 'chips' });
  const q = h('p', { style: 'font-weight:600;margin:8px 0 10px' });
  const opts = h('div', { class: 'ctrl' });
  const why = h('p', { class: 'caption', style: 'margin-top:10px' });
  card.append(kick, q, opts, why); root.append(card);
  const ctl = row(root);
  button(ctl, 'Previous', () => { i = (i + SC.length - 1) % SC.length; render(); });
  button(ctl, 'Next scenario', () => { i = (i + 1) % SC.length; render(); }, { primary: true });
  button(ctl, 'Start over', () => { i = 0; score = 0; traps = 0; answered = new Set(); render(); });
  const st = stats(root, [['Score', '0 / 10'], ['Traps spotted', '0 / 3'], ['Answered', '0']]);
  caption(root, 'What to notice: three scenarios are traps where following the popular rule blindly is the wrong call. Knowing why a rule exists is what lets you break it safely.');
  function render() {
    const c = SC[i];
    kick.replaceChildren(...[h('span', { class: 'chip' }, `Scenario ${i + 1} of ${SC.length}`), c.trap && answered.has(i) ? h('span', { class: 'chip warn' }, 'Trap') : null].filter(Boolean));
    q.textContent = c.s; why.textContent = answered.has(i) ? c.w : 'Which rule of thumb fits best?';
    opts.replaceChildren(...c.o.map((o, k) => {
      const b = h('button', { type: 'button' }, o);
      if (answered.has(i)) { b.disabled = k !== c.a && !b.dataset.picked; if (k === c.a) { b.style.borderColor = 'var(--aqua)'; b.style.color = 'var(--aqua)'; } }
      b.addEventListener('click', () => pick(k, b));
      return b;
    }));
    st.set(0, `${score} / ${SC.length}`, score >= 7 ? 'good' : '');
    st.set(1, `${traps} / 3`, traps === 3 ? 'good' : '');
    st.set(2, String(answered.size));
  }
  function pick(k, b) {
    if (answered.has(i)) return;
    const c = SC[i]; answered.add(i);
    const ok = k === c.a; if (ok) { score++; if (c.trap) traps++; }
    render();
    why.replaceChildren(h('b', { class: ok ? 'good' : 'bad' }, ok ? 'Right. ' : 'Not quite. '), c.w);
    if (!ok) { const bb = opts.children[k]; if (bb) { bb.disabled = false; bb.style.borderColor = 'var(--bad)'; bb.style.color = 'var(--bad)'; } }
  }
  render();
  return {};
});

// =====================================================================
// sequence: an animated sequence diagram of a checkout request
// =====================================================================
register('sequence', root => {
  const s = stage(root, { ratio: '16/12' });
  const ctl = row(root), ctl2 = row(root);
  const LIFE = ['Client', 'API', 'Payment', 'Stock', 'Email'];
  let asyncMail = false, declined = false, slowMail = false, steps = [], k = 0, p = 0, playing = true, done = false, hold = 0;
  const DESC = {
    checkout: 'The client sends the checkout request and waits.',
    reserve: 'API asks Stock to hold the items so nobody else buys them.',
    held: 'Stock confirms the items are held.',
    charge: 'API asks the payment provider to charge the card. This is the slowest external call.',
    approved: 'Payment approves the charge.',
    declined: 'Payment declines. This is the alternative path most first designs forget.',
    commit: 'API tells Stock to turn the hold into a sale.',
    release: 'API releases the held items so they can be sold again.',
    receipt: 'API sends the receipt and waits for the email service to answer.',
    sent: 'Email service confirms. Only now can the client get an answer.',
    publish: 'API publishes an OrderPlaced event to a queue and does not wait.',
    ok: 'The client gets 200 OK.',
    fail: 'The client gets a clear "payment declined" error and nothing is left half done.',
    later: 'Later, the email worker picks up the event and sends the receipt. If email is down, the event waits in the queue.'
  };
  function build() {
    const mail = slowMail ? 3000 : 600;
    const S = [['checkout', 0, 1, 40], ['reserve', 1, 3, 30], ['held', 3, 1, 30], ['charge', 1, 2, 400]];
    if (declined) S.push(['declined', 2, 1, 40], ['release', 1, 3, 30], ['fail', 1, 0, 40]);
    else {
      S.push(['approved', 2, 1, 40], ['commit', 1, 3, 30]);
      if (asyncMail) S.push(['publish', 1, 4, 10, 'async'], ['ok', 1, 0, 40], ['later', 4, 4, mail, 'self']);
      else S.push(['receipt', 1, 4, mail], ['sent', 4, 1, 20], ['ok', 1, 0, 40]);
    }
    steps = S.map(([id, a, b, ms, kind]) => ({ id, a, b, ms, kind: kind || (b < a && id !== 'later' ? 'reply' : 'call') }));
    k = 0; p = 0; done = false; hold = 0;
    upd();
  }
  const LABEL = { checkout: 'checkout', reserve: 'reserve', held: 'held', charge: 'charge', approved: 'approved', declined: 'declined', commit: 'commit', release: 'release', receipt: 'send receipt', sent: 'sent', publish: 'OrderPlaced', ok: '200 OK', fail: '402 declined', later: 'send receipt' };
  const playB = button(ctl, 'Pause', () => { playing = !playing; playB.textContent = playing ? 'Pause' : 'Play'; });
  button(ctl, 'Step', () => { playing = false; playB.textContent = 'Play'; hold = 0; if (done) { k = 0; p = 1; done = false; } else if (p < 1) p = 1; else { advance(); if (!done) p = 1; } });
  button(ctl, 'Replay', () => { k = 0; p = 0; done = false; hold = 0; playing = true; playB.textContent = 'Pause'; });
  const ms = seg(ctl2, [['sync', 'Email: wait for it'], ['async', 'Email: async event']], 'sync', v => { asyncMail = v === 'async'; build(); });
  toggle(ctl2, 'Payment declined', false, v => { declined = v; build(); });
  toggle(ctl2, 'Email server slow', false, v => { slowMail = v; build(); });
  const st = stats(root, [['Client waits (illustrative)', '0 ms'], ['Messages', '0'], ['If email is down', 'checkout fails']]);
  const desc = h('p', { class: 'caption', style: 'min-height:2.8em;color:var(--ink)' }); root.append(desc);
  caption(root, 'What to notice: in the synchronous version the customer waits for the email server, and an email outage breaks checkout. The async event moves that work off the critical path.');
  function clientWait() {
    let t = 0; for (const x of steps) { t += x.ms; if (x.b === 0) break; } return t;
  }
  function upd() {
    const w = clientWait();
    st.set(0, `${w} ms`, w > 1500 ? 'bad' : w > 800 ? 'warn' : 'good');
    st.set(1, String(steps.length));
    st.set(2, declined ? 'not reached' : asyncMail ? 'checkout still works' : 'checkout fails', declined ? '' : asyncMail ? 'good' : 'bad');
  }
  function advance() {
    if (p < 1) return;
    if (k < steps.length - 1) { k++; p = 0; hold = 0; } else { done = true; }
  }
  build();
  return {
    frame(dt, t) {
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      if (playing) {
        if (done) { hold += dt; if (hold > 2.2) { k = 0; p = 0; done = false; hold = 0; } }
        else {
          const cur = steps[k], dur = clamp(cur.ms / 500, 0.55, 1.8);
          if (p < 1) p = Math.min(1, p + dt / dur); else { hold += dt; if (hold > 0.35) advance(); }
        }
      }
      const cur = steps[k];
      desc.textContent = `Step ${k + 1} of ${steps.length}. ${DESC[cur.id]}`;
      const cw = W / LIFE.length, xs = LIFE.map((_, i) => cw * (i + 0.5));
      const top = 14, hh = 26, y0 = top + hh + 18, rows = steps.length, rh = Math.min(42, (H - y0 - 14) / rows);
      // lifelines
      LIFE.forEach((n, i) => {
        const bw = Math.min(cw - 8, 96);
        line(ctx, xs[i], top + hh, xs[i], H - 8, { color: '#2a4272', dash: [4, 5] });
        box(ctx, xs[i] - bw / 2, top, bw, hh, { fill: '#1a2c58', stroke: i === 0 ? C.blue : i === 1 ? C.mint : C.line, r: 7 });
        text(ctx, n, xs[i], top + hh / 2 + 0.5, { size: fs(W), color: C.ink });
      });
      // activation bar on API while it waits for answers before replying
      const firstY = y0 + rh * 0.5;
      let apiEnd = -1; steps.forEach((x, i) => { if (x.b === 0 && apiEnd < 0) apiEnd = i; });
      if (apiEnd >= 0 && k >= 0) {
        const lastI = Math.min(k, apiEnd), endY = y0 + rh * (lastI + 0.5);
        box(ctx, xs[1] - 4, firstY, 8, Math.max(4, endY - firstY), { fill: '#1f5a4a', stroke: C.mint, r: 2, lw: 1 });
      }
      // messages
      for (let i = 0; i <= k; i++) {
        const m = steps[i], y = y0 + rh * (i + 0.5), x1 = xs[m.a], x2 = xs[m.b];
        const prog = i < k ? 1 : p;
        const col = m.id === 'declined' || m.id === 'fail' ? C.coral : m.kind === 'reply' ? C.mute : m.kind === 'async' || m.id === 'later' ? C.violet : C.amber;
        if (m.kind === 'self') {
          // a self call drawn as a small loop on the email lifeline, later in time
          const r = Math.min(26, cw * 0.4);
          ctx.globalAlpha = prog; ctx.beginPath(); ctx.moveTo(x1, y - 7); ctx.lineTo(x1 - r, y - 7); ctx.lineTo(x1 - r, y + 7); ctx.lineTo(x1 - 4, y + 7);
          ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
          text(ctx, 'later: ' + LABEL[m.id], x1 - r - 4, y, { size: 10.5, color: col, align: 'right' });
          continue;
        }
        const xe = lerp(x1, x2, prog);
        arrow(ctx, x1, y, xe, y, { color: col, lw: i === k ? 2 : 1.4, head: prog > 0.15 ? 6 : 0.1, dash: m.kind === 'reply' || m.kind === 'async' ? [5, 4] : null });
        if (prog > 0.3) text(ctx, LABEL[m.id], (x1 + x2) / 2, y - 8, { size: rh < 24 ? 10 : 11, color: col, weight: 600 });
        if (i === k && p < 1) dot(ctx, xe, y, 4, col);
      }
      if (done) text(ctx, declined ? 'done: nothing half finished' : 'done', W / 2, H - 12, { size: 11, color: declined ? C.coral : C.mint });
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// contract: preconditions, postconditions, invariants, fail fast, idempotency
// =====================================================================
register('contract', root => {
  let bal = 100, mode = 'fast', amount = 30, idem = true, seen = new Set(), last = null, caught = 0, reqId = 41, log = [];
  const panel = h('div', { class: 'panel' });
  const code = h('pre', { class: 'mono', style: 'margin:0 0 10px;white-space:pre-wrap;font-size:13.5px;line-height:1.5;color:var(--ink)' });
  const balRow = h('div', { style: 'display:flex;align-items:center;gap:10px;margin:6px 0 4px' });
  const barWrap = h('div', { style: 'flex:1;height:14px;border-radius:7px;background:var(--card);border:1px solid var(--line);position:relative;overflow:hidden' });
  const bar = h('div', { style: 'position:absolute;top:0;bottom:0;left:0;background:var(--aqua);transition:width .3s' });
  const neg = h('div', { style: 'position:absolute;top:0;bottom:0;right:0;background:var(--bad);width:0;transition:width .3s' });
  barWrap.append(bar, neg);
  const balTxt = h('b', { style: 'min-width:6.5em;text-align:right' });
  balRow.append(h('span', { class: 'caption' }, 'Balance'), barWrap, balTxt);
  const out = h('div', { style: 'margin-top:8px;font-size:15px' });
  const logEl = h('div', { class: 'caption', style: 'margin-top:8px;display:grid;gap:2px' });
  panel.append(code, balRow, out, logEl); root.append(panel);
  code.textContent = 'withdraw(account, amount)\n  requires: amount > 0 and amount <= balance\n  ensures:  balance = old balance - amount\n  always:   balance >= 0   (invariant)';
  const ctl = row(root), ctl2 = row(root);
  const r = range(ctl, 'Amount', { min: -50, max: 250, step: 10, value: amount, fmt: v => '₹' + v }, v => { amount = v; });
  button(ctl, 'Call withdraw', () => call(false), { primary: true });
  button(ctl, 'Network retries it', () => call(true));
  const sg = seg(ctl2, [['fast', 'Fail fast'], ['silent', 'Silently fix'], ['none', 'No checks']], mode, v => { mode = v; });
  toggle(ctl2, 'Idempotency key', true, v => { idem = v; });
  button(ctl2, 'Reset', () => { bal = 100; caught = 0; seen = new Set(); last = null; log = []; reqId = 41; out.textContent = ''; render(); });
  const st = stats(root, [['Invariant', 'holds'], ['Errors stopped at the boundary', '0'], ['Requests', '0']]);
  caption(root, 'What to notice: "Silently fix" never shows an error, yet the balance ends up wrong. "No checks" lets a negative balance spread. Turn off the idempotency key and press "Network retries it" to see a double withdrawal.');
  let reqs = 0;
  function call(retry) {
    reqs++;
    let amt = amount, id;
    if (retry) { if (!last) { say('warn', 'Nothing to retry yet: call withdraw first.'); return; } amt = last.amt; id = last.id; }
    else { id = ++reqId; last = { id, amt }; }
    if (idem && seen.has(id)) { say('good', `Request #${id} was already applied. Same result returned, no second withdrawal.`); push(`#${id} retry ignored`); return render(); }
    const before = bal;
    if (mode === 'fast') {
      if (!(amt > 0)) { caught++; say('bad', `Rejected: precondition "amount > 0" failed (got ₹${amt}). Nothing changed.`); push(`#${id} rejected`); return render(); }
      if (amt > bal) { caught++; say('bad', `Rejected: precondition "amount <= balance" failed (₹${amt} > ₹${bal}). Nothing changed.`); push(`#${id} rejected`); return render(); }
      bal -= amt;
    } else if (mode === 'silent') {
      const fixed = clamp(Math.abs(amt), 0, bal);
      bal -= fixed;
      say(fixed !== amt ? 'warn' : 'good', fixed !== amt ? `Asked for ₹${amt}, quietly withdrew ₹${fixed} instead. No error, so nobody knows the request was wrong.` : `Withdrew ₹${amt}.`);
      seen.add(id); push(`#${id} −₹${fixed}`); return render();
    } else { bal -= amt; }
    seen.add(id);
    const post = bal === before - amt;
    if (bal < 0) say('bad', `Withdrew ₹${amt}. Invariant broken: balance is ₹${bal}. Every later calculation now starts from corrupt data.`);
    else say('good', `Withdrew ₹${amt}. Postcondition ${post ? 'holds' : 'fails'}: ₹${before} − ₹${amt} = ₹${bal}.`);
    push(`#${id} −₹${amt}`);
    render();
  }
  function push(x) { log.unshift(x); if (log.length > 5) log.pop(); }
  function say(tone, t) { out.replaceChildren(h('span', { class: tone }, t)); }
  function render() {
    const pos = Math.max(0, bal), ng = Math.max(0, -bal);
    bar.style.width = clamp(pos, 0, 100) + '%';
    neg.style.width = clamp(ng / 2.5, 0, 100) + '%';
    balTxt.textContent = '₹' + bal; balTxt.className = bal < 0 ? 'bad' : '';
    logEl.replaceChildren(...log.map(x => h('span', {}, x)));
    st.set(0, bal >= 0 ? 'holds' : 'broken', bal >= 0 ? 'good' : 'bad');
    st.set(1, String(caught), caught ? 'good' : '');
    st.set(2, String(reqs));
  }
  render();
  return {};
});
