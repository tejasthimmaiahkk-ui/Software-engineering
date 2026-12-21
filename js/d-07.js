import { register, stage, hud, row, button, seg, range, toggle, caption, stats, h, C, box, text, line, arrow, dot, rr, rnd, clamp, lerp } from './core.js';

// ---------- small helpers local to Part 7 ----------
const fmtNs = ns => ns < 1e3 ? `${+ns.toPrecision(3)} ns` : ns < 1e6 ? `${+(ns / 1e3).toPrecision(3)} µs` : ns < 1e9 ? `${+(ns / 1e6).toPrecision(3)} ms` : `${+(ns / 1e9).toPrecision(3)} s`;
const fmtHuman = sec => {
  if (sec < 60) return `${Math.round(sec)} seconds`;
  if (sec < 3600) return `${+(sec / 60).toFixed(1)} minutes`;
  if (sec < 86400) return `${+(sec / 3600).toFixed(1)} hours`;
  if (sec < 86400 * 365) return `${+(sec / 86400).toFixed(1)} days`;
  return `${Math.round(sec / (86400 * 365)).toLocaleString('en')} years`;
};
const fit = (ctx, s, maxW, size = 12, weight = 600) => { // shorten a label to fit a width
  ctx.font = `${weight} ${size}px Inter,system-ui,sans-serif`;
  if (ctx.measureText(s).width <= maxW) return s;
  while (s.length > 2 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
};
const expRand = mean => -Math.log(1 - Math.random()) * mean;

// =====================================================================
// latency: orders of magnitude on a log scale, with a human-time toggle
// =====================================================================
register('latency', root => {
  const items = [
    ['L1 cache hit', 1, 'cpu', 'The fastest thing a CPU can fetch. Code that keeps its working data small and close stays in this world.'],
    ['RAM read', 100, 'cpu', 'A hundred times slower than cache, still instant to a human. Most in-process work lives here, which is why an in-memory cache feels free.'],
    ['SSD random read', 20e3, 'disk', 'Tens of microseconds. A database that has to touch disk for every query pays this per lookup, so indexes and caching matter.'],
    ['Datacenter round trip', 500e3, 'net', 'About half a millisecond between two servers in the same building. Fine once; a loop of 200 such calls is already 100 ms.'],
    ['Disk (HDD) seek', 5e6, 'disk', 'Spinning disks move a physical arm. This is why old systems obsessed over sequential writes and why logs are append-only.'],
    ['Cross-continent round trip', 150e6, 'net', 'Light in fibre needs about this long to cross an ocean and come back. No faster server fixes it; only moving data closer to users does.'],
    ['A 30 s timeout firing', 30e9, 'wait', 'If you leave a long default timeout, one stuck call can hold a thread for this long. In human scale that is longer than recorded history.']
  ];
  const colors = { cpu: 'var(--blue)', disk: 'var(--sun)', net: 'var(--aqua)', wait: 'var(--bad)' };
  let human = false, linear = false, sel = 5;
  const ctl = row(root);
  const sc = seg(ctl, [['log', 'Log scale'], ['lin', 'Linear scale']], 'log', v => { linear = v === 'lin'; draw(); });
  toggle(ctl, 'Scale to human time', false, v => { human = v; draw(); });
  const list = h('div', { style: 'display:flex;flex-direction:column;gap:6px;background:var(--bg2);border-radius:14px;padding:12px' });
  root.append(list);
  const note = h('div', { class: 'panel', style: 'min-height:84px' });
  root.append(note);
  const st = stats(root, [['Selected', ''], ['Times a RAM read', ''], ['If 1 ns were 1 s', '']]);
  caption(root, 'What to notice: on a linear scale everything but the slowest bar vanishes. Tap a bar to see what it means for design.');
  const lo = Math.log10(0.5), hi = Math.log10(30e9);
  const rows = items.map((it, i) => {
    const bar = h('span', { style: `display:block;height:14px;border-radius:7px;background:${colors[it[2]]};transition:width .4s;min-width:3px` });
    const val = h('span', { style: 'font:600 12.5px "JetBrains Mono",monospace;color:var(--mute);white-space:nowrap' });
    const r = h('button', { type: 'button', style: 'display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:center;text-align:left;height:auto;min-height:44px;padding:6px 10px;border-radius:10px' }, [
      h('span', { style: 'font-size:13.5px;font-weight:600' }, it[0]), val,
      h('span', { style: 'display:block;grid-column:1 / -1;background:var(--card);border-radius:7px' }, bar)
    ]);
    r.addEventListener('click', () => { sel = i; draw(); });
    list.append(r);
    return { r, bar, val };
  });
  function draw() {
    items.forEach((it, i) => {
      const ns = it[1];
      const f = linear ? ns / 30e9 : (Math.log10(ns) - lo) / (hi - lo);
      rows[i].bar.style.width = (clamp(f, 0, 1) * 100).toFixed(2) + '%';
      rows[i].val.textContent = human ? fmtHuman(ns) : fmtNs(ns);
      rows[i].r.setAttribute('aria-pressed', String(i === sel));
    });
    const it = items[sel];
    note.replaceChildren(h('h4', {}, it[0]), h('p', {}, it[3]));
    st.set(0, fmtNs(it[1]));
    const x = it[1] / 100;
    st.set(1, x < 1 ? `${x} ×` : `${Math.round(x).toLocaleString('en')} ×`, x > 1e4 ? 'bad' : x > 10 ? 'warn' : 'good');
    st.set(2, fmtHuman(it[1]));
  }
  draw();
  return {};
});

// =====================================================================
// cap: three replicas, cut the network, choose CP or AP
// =====================================================================
register('cap', root => {
  const s = stage(root, { ratio: '16/11' });
  const info = hud(s, '');
  const ctl = row(root), ctl2 = row(root);
  const ITEMS = ['apple', 'bread', 'milk', 'eggs', 'tea', 'rice', 'dal', 'jam', 'salt', 'oil'];
  const ICOL = [C.coral, C.amber, C.mint, C.blue, C.violet, C.pink, '#9be15d', '#ffd76a', '#7fd8ff', '#ff9f68'];
  let reps, msgs, cut, mode, nextItem, bubbles, ops, acc, ref, stale;
  const reset = () => { reps = [0, 1, 2].map(() => ({ items: new Set(), flash: 0 })); msgs = []; cut = false; nextItem = 0; bubbles = [null, null]; ops = []; acc = 0; ref = 0; stale = 0; cutBtn.setAttribute('aria-pressed', 'false'); };
  const md = seg(ctl, [['cp', 'CP: stay consistent'], ['ap', 'AP: stay available']], 'cp', v => { mode = v; });
  mode = 'cp';
  const cutBtn = toggle(ctl, 'Cut the network', false, v => { cut = v; if (!v) heal(); });
  button(ctl2, 'Write on left', () => write(0, 0));
  button(ctl2, 'Read on left', () => read(0, 0));
  button(ctl2, 'Write on right', () => write(1, 1));
  button(ctl2, 'Read on right', () => read(1, 2));
  button(ctl2, 'Reset', () => reset());
  const st = stats(root, [['Writes accepted', '0'], ['Requests refused', '0'], ['Stale reads', '0']]);
  caption(root, 'What to notice: with the network cut, CP refuses on the minority side (left) while AP answers everywhere but can return a stale cart. Healing merges the carts.');
  reset();
  const side = i => i === 0 ? 0 : 1; // replica 0 is left, 1 and 2 right
  const linked = (a, b) => !cut || side(a) === side(b);
  const L = () => {
    const W = s.w, H = s.h, bw = Math.min(124, W * 0.27), bh = Math.min(64, H * 0.2);
    return {
      wall: W * 0.42, bw, bh,
      rep: [{ x: W * 0.2, y: H * 0.36 }, { x: W * 0.66, y: H * 0.27 }, { x: W * 0.83, y: H * 0.56 }],
      cli: [{ x: W * 0.2, y: H * 0.84 }, { x: W * 0.74, y: H * 0.88 }]
    };
  };
  const union = () => { const u = new Set(); reps.forEach(r => r.items.forEach(x => u.add(x))); return u; };
  function send(from, to, kind, payload) { msgs.push({ from, to, kind, payload, t: 0, doomed: !linked(from, to) }); }
  function say(c, txt, col) { bubbles[c] = { txt, col, t: 0 }; }
  function write(c, r) {
    if (nextItem >= ITEMS.length) { say(c, 'Cart full: press Reset', C.mute); return; }
    const item = nextItem++;
    msgs.push({ from: -1 - c, to: r, kind: 'req', t: 0, doomed: false, payload: { op: 'w', item, c } });
  }
  function read(c, r) { msgs.push({ from: -1 - c, to: r, kind: 'req', t: 0, doomed: false, payload: { op: 'r', c } }); }
  function arrive(m) {
    const p = m.payload;
    if (m.kind === 'req') {
      const r = m.to;
      if (p.op === 'w') {
        if (mode === 'ap') { reps[r].items.add(p.item); reps[r].flash = 1; acc++; say(p.c, `Added ${ITEMS[p.item]}`, C.mint); for (const o of [0, 1, 2]) if (o !== r) send(r, o, 'rep', { item: p.item }); }
        else { ops.push({ r, c: p.c, item: p.item, acks: 0, t: 0, op: 'w' }); for (const o of [0, 1, 2]) if (o !== r) send(r, o, 'prep', { item: p.item, op: ops[ops.length - 1] }); }
      } else {
        if (mode === 'ap') {
          const n = reps[r].items.size, u = union().size;
          if (n < u) { stale++; say(p.c, `${n} items: stale (-${u - n})`, C.amber); } else say(p.c, `${n} items: up to date`, C.mint);
        } else { const op = { r, c: p.c, acks: 0, t: 0, op: 'r' }; ops.push(op); for (const o of [0, 1, 2]) if (o !== r) send(r, o, 'q', { op }); }
      }
    } else if (m.kind === 'rep' || m.kind === 'sync') { reps[m.to].items.add(m.payload.item); reps[m.to].flash = 1; }
    else if (m.kind === 'prep') { reps[m.to].items.add(p.item); reps[m.to].flash = 1; p.op.acks++; }
    else if (m.kind === 'q') { p.op.acks++; reps[m.to].items.forEach(x => reps[p.op.r].items.add(x)); }
  }
  function heal() {
    // anti-entropy: every replica sends what it has to the others
    for (const a of [0, 1, 2]) for (const b of [0, 1, 2]) if (a !== b) reps[a].items.forEach(item => { if (!reps[b].items.has(item)) send(a, b, 'sync', { item }); });
  }
  return {
    frame(dt) {
      const ly = L();
      for (const m of msgs) {
        m.t += dt / (m.kind === 'req' ? 0.45 : 0.6);
        if (m.dead) m.dead += dt;
        else if (m.doomed && m.t > 0.5) m.dead = 0.001;
        else if (m.t >= 1 && !m.done) { m.done = true; if (m.from < 0 || linked(m.from, m.to)) arrive(m); else m.dead = 0.01; }
      }
      msgs = msgs.filter(m => !(m.done && !m.dead) && !(m.dead > 0.5));
      for (const op of ops) {
        op.t += dt;
        if (op.acks >= 1 && !op.fin) {
          op.fin = true;
          if (op.op === 'w') { reps[op.r].items.add(op.item); reps[op.r].flash = 1; acc++; say(op.c, `${ITEMS[op.item]} saved on majority`, C.mint); }
          else say(op.c, `${reps[op.r].items.size} items (majority)`, C.mint);
        } else if (op.t > 1.6 && !op.fin) { op.fin = true; ref++; say(op.c, op.op === 'w' ? 'Refused: no majority' : 'Refused: can\'t confirm', C.coral); }
      }
      ops = ops.filter(o => !o.fin || o.t < 0.1);
      for (const b of bubbles) if (b) b.t += dt;
      reps.forEach(r => r.flash = Math.max(0, r.flash - dt * 2));
      // draw
      const ctx = s.ctx; s.clear(); const W = s.w, H = s.h;
      if (cut) {
        line(ctx, ly.wall, 8, ly.wall, H - 8, { color: C.coral, lw: 2.5, dash: [8, 6] });
        text(ctx, 'partition', ly.wall, H - 14, { color: C.coral, size: 11 });
      }
      // links
      for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) line(ctx, ly.rep[a].x, ly.rep[a].y, ly.rep[b].x, ly.rep[b].y, { color: linked(a, b) ? C.line : '#5a2a3a', dash: [4, 5] });
      line(ctx, ly.cli[0].x, ly.cli[0].y, ly.rep[0].x, ly.rep[0].y, { color: '#1b2d55' });
      line(ctx, ly.cli[1].x, ly.cli[1].y, ly.rep[1].x, ly.rep[1].y, { color: '#1b2d55' });
      line(ctx, ly.cli[1].x, ly.cli[1].y, ly.rep[2].x, ly.rep[2].y, { color: '#1b2d55' });
      const u = union();
      reps.forEach((r, i) => {
        const p = ly.rep[i], minority = cut && i === 0 && mode === 'cp';
        box(ctx, p.x - ly.bw / 2, p.y - ly.bh / 2, ly.bw, ly.bh, { fill: minority ? '#2a1830' : '#12304a', stroke: r.flash > 0 ? C.amber : (r.items.size < u.size ? C.amber : C.mint), lw: 1.5 + r.flash * 2 });
        text(ctx, `Replica ${i + 1}`, p.x, p.y - ly.bh / 2 + 13, { size: 12 });
        const sq = Math.min(11, (ly.bw - 16) / 10 - 1), sx = p.x - ly.bw / 2 + 8;
        let k = 0;
        for (let it = 0; it < ITEMS.length; it++) if (r.items.has(it)) { box(ctx, sx + k * (sq + 1.2), p.y + 4, sq, sq, { fill: ICOL[it], stroke: null, r: 2 }); k++; }
        if (!k) text(ctx, 'empty cart', p.x, p.y + 9, { size: 11, color: C.mute, weight: 500 });
        text(ctx, `${r.items.size} items`, p.x, p.y + ly.bh / 2 - 9, { size: 11, color: C.mute, weight: 500 });
      });
      ['Left client', 'Right client'].forEach((nm, c) => {
        const p = ly.cli[c];
        dot(ctx, p.x, p.y, 9, C.blue);
        text(ctx, nm, p.x, p.y + 18, { size: 11, color: C.mute });
        const b = bubbles[c];
        if (b && b.t < 3.5) {
          ctx.globalAlpha = b.t > 2.8 ? Math.max(0, (3.5 - b.t) / 0.7) : 1;
          const maxW = Math.min(W * 0.5 - 8, 210);
          const txt = fit(ctx, b.txt, maxW - 12, 11);
          ctx.font = '600 11px Inter,system-ui,sans-serif';
          const tw = Math.min(maxW, ctx.measureText(txt).width + 14);
          const bx = c === 0 ? clamp(p.x - tw / 2, 4, W / 2 - tw - 4) : clamp(p.x - tw / 2, W / 2 + 4, W - tw - 4);
          box(ctx, bx, p.y - 36, tw, 20, { fill: '#0b1730', stroke: b.col, r: 8 });
          text(ctx, txt, bx + tw / 2, p.y - 26, { size: 11, color: b.col });
          ctx.globalAlpha = 1;
        }
      });
      for (const m of msgs) {
        const a = m.from < 0 ? ly.cli[-1 - m.from] : ly.rep[m.from], b = ly.rep[m.to];
        const t = Math.min(m.doomed ? 0.5 : 1, m.t);
        const x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t);
        ctx.globalAlpha = m.dead ? Math.max(0, 1 - m.dead / 0.5) : 1;
        const col = m.dead ? C.coral : m.kind === 'req' ? C.blue : m.kind === 'q' ? C.violet : m.kind === 'sync' ? C.amber : (ICOL[m.payload.item] || C.mint);
        dot(ctx, x, y, m.dead ? 6 : 4.5, col);
        ctx.globalAlpha = 1;
      }
      info.textContent = (mode === 'cp' ? 'CP: needs a majority (2 of 3)' : 'AP: every replica answers alone') + (cut ? '\nnetwork cut: left | right' : '\nnetwork healthy');
      st.set(0, String(acc)); st.set(1, String(ref), ref ? 'warn' : ''); st.set(2, String(stale), stale ? 'bad' : '');
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// clocks: wall clocks vs Lamport vs vector clocks on three timelines
// =====================================================================
register('clocks', root => {
  const s = stage(root, { ratio: '16/10' });
  const info = hud(s, 'b');
  const OFF = [0, -60, 15]; // clock error in ms per process
  // events in true-time order: [process, true ms, kind, label, msg id]
  const EV = [
    [0, 10, 'local', 'x=1'], [0, 20, 'send', 'm1', 1], [1, 50, 'recv', 'm1', 1], [1, 60, 'local', 'x=2'],
    [1, 70, 'send', 'm2', 2], [0, 80, 'local', 'y=7'], [2, 95, 'recv', 'm2', 2], [2, 110, 'local', 'read'],
    [2, 120, 'send', 'm3', 3], [0, 150, 'recv', 'm3', 3]
  ];
  // compute Lamport and vector clocks
  const lam = [0, 0, 0], vec = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], msgL = {}, msgV = {};
  const E = EV.map(([p, t, kind, label, mid], i) => {
    if (kind === 'recv') { lam[p] = Math.max(lam[p], msgL[mid]) + 1; vec[p] = vec[p].map((v, k) => Math.max(v, msgV[mid][k])); vec[p][p]++; }
    else { lam[p]++; vec[p][p]++; }
    if (kind === 'send') { msgL[mid] = lam[p]; msgV[mid] = vec[p].slice(); }
    return { i, p, t, kind, label, mid, L: lam[p], V: vec[p].slice(), wall: 1000 + t + OFF[p] };
  });
  const before = (a, b) => a.V.every((v, k) => v <= b.V[k]) && a.V.some((v, k) => v < b.V[k]);
  let shown = 1, mode = 'wall', sel = -1, playing = false, acc = 0, anim = 1;
  const ctl = row(root);
  const md = seg(ctl, [['wall', 'Wall clock'], ['lam', 'Lamport'], ['vec', 'Vector']], 'wall', v => { mode = v; });
  button(ctl, 'Next event', () => { if (shown < E.length) { shown++; anim = 0; } }, { primary: true });
  const pb = toggle(ctl, 'Play', false, v => { playing = v; if (v && shown >= E.length) { shown = 1; sel = -1; } });
  button(ctl, 'Restart', () => { shown = 1; sel = -1; anim = 1; });
  const st = stats(root, [['Causal pairs mis-ordered', '0'], ['Concurrent pairs spotted', '']]);
  caption(root, 'What to notice: P2\'s clock runs 60 ms slow, so by wall clock it receives m1 before P1 sent it. Lamport numbers never contradict cause and effect; vector clocks also reveal concurrency. Tap an event to see its past (mint) and future (amber).');
  const L = () => {
    const W = s.w, H = s.h, left = Math.min(76, W * 0.2), right = W - 14;
    const ys = [H * 0.22, H * 0.5, H * 0.78];
    const x = i => left + 10 + (right - left - 20) * (i / (E.length - 1));
    return { left, right, ys, x };
  };
  s.onpointer = (type, px, py) => {
    if (type !== 'down') return;
    const ly = L(); let best = -1, bd = 26;
    for (let i = 0; i < shown; i++) { const d = Math.hypot(px - ly.x(i), py - ly.ys[E[i].p]); if (d < bd) { bd = d; best = i; } }
    sel = best === sel ? -1 : best;
  };
  const label = e => mode === 'wall' ? String(e.wall) : mode === 'lam' ? String(e.L) : e.V.join(',');
  return {
    frame(dt) {
      if (playing) { acc += dt; if (acc > 1) { acc = 0; if (shown < E.length) { shown++; anim = 0; } else { playing = false; pb.setAttribute('aria-pressed', 'false'); } } }
      anim = Math.min(1, anim + dt * 2.2);
      const ly = L(), ctx = s.ctx; s.clear();
      const names = ['P1', 'P2', 'P3'], offs = ['clock ok', '60 ms slow', '15 ms fast'];
      for (let p = 0; p < 3; p++) {
        line(ctx, ly.left, ly.ys[p], ly.right, ly.ys[p], { color: C.line, lw: 2 });
        text(ctx, names[p], 8, ly.ys[p] - 7, { align: 'left', size: 13 });
        text(ctx, offs[p], 8, ly.ys[p] + 9, { align: 'left', size: 10, color: p === 1 ? C.coral : C.mute, weight: 500 });
      }
      // messages
      const vis = E.slice(0, shown);
      for (const e of vis) if (e.kind === 'recv') {
        const sIdx = E.findIndex(o => o.kind === 'send' && o.mid === e.mid);
        const a = E[sIdx];
        const bad = mode === 'wall' && e.wall <= a.wall;
        const isLast = e.i === shown - 1, f = isLast ? anim : 1;
        const x1 = ly.x(sIdx), y1 = ly.ys[a.p], x2 = ly.x(e.i), y2 = ly.ys[e.p];
        arrow(ctx, x1, y1, lerp(x1, x2, f), lerp(y1, y2, f), { color: bad ? C.coral : C.violet, lw: bad ? 2.2 : 1.5 });
        if (f === 1) text(ctx, a.label + (bad ? ' !' : ''), (x1 + x2) / 2 + 8, (y1 + y2) / 2, { size: 11, color: bad ? C.coral : C.violet });
      }
      // causal highlight
      const cls = e => {
        if (sel < 0) return null;
        const o = E[sel]; if (e.i === sel) return 'self';
        if (before(e, o)) return 'past'; if (before(o, e)) return 'future'; return 'conc';
      };
      let alt = [0, 0, 0];
      for (const e of vis) {
        const x = ly.x(e.i), y = ly.ys[e.p], c = cls(e);
        const col = c === 'self' ? C.ink : c === 'past' ? C.mint : c === 'future' ? C.amber : c === 'conc' ? C.grey : (e.kind === 'local' ? C.blue : C.violet);
        if (c === 'self') { ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.stroke(); }
        dot(ctx, x, y, 6.5, col);
        const up = alt[e.p]++ % 2 === 0;
        const lb = label(e);
        let wrong = false;
        if (mode === 'wall') wrong = E.some(o => o.i < shown && before(o, e) && o.wall >= e.wall);
        box(ctx, x - (lb.length * 3.6 + 6), y + (up ? -29 : 13), lb.length * 7.2 + 12, 17, { fill: '#0b1730', stroke: wrong ? C.coral : '#2a3f6a', r: 5, lw: 1 });
        text(ctx, lb, x, y + (up ? -20 : 22), { size: 11, color: wrong ? C.coral : C.ink, font: 'JetBrains Mono', weight: 500 });
      }
      // stats
      let bad = 0, conc = 0;
      for (const a of vis) for (const b of vis) {
        if (before(a, b)) { const ka = mode === 'wall' ? a.wall : a.L, kb = mode === 'wall' ? b.wall : b.L; if (mode !== 'vec' && ka >= kb) bad++; }
        if (a.i < b.i && !before(a, b) && !before(b, a)) conc++;
      }
      st.set(0, String(bad), bad ? 'bad' : 'good');
      st.set(1, mode === 'vec' ? String(conc) : 'can\'t tell', mode === 'vec' ? 'good' : 'warn');
      const last = E[shown - 1];
      if (sel >= 0) {
        const o = E[sel], cnt = { past: 0, future: 0, conc: 0 };
        for (const e of vis) { const c = cls(e); if (c && c !== 'self') cnt[c]++; }
        info.textContent = `${names[o.p]} ${o.kind} ${o.label}: ${cnt.past} before, ${cnt.future} after, ${cnt.conc} concurrent`;
      } else info.textContent = `event ${shown}/${E.length}: ${names[last.p]} ${last.kind} ${last.label}`;
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// raft: five nodes, heartbeats, elections, partitions
// =====================================================================
register('raft', root => {
  const s = stage(root, { ratio: '16/11' });
  const logEl = h('div', { class: 'caption', style: 'white-space:pre-line;min-height:4.5em;font-family:"JetBrains Mono",monospace;font-size:12.5px', 'aria-live': 'polite' });
  root.append(logEl);
  const N = 5, HB = 0.5, TRAVEL = 0.32;
  let nodes, msgs, part, minority, log, writeT, pos;
  const newTimeout = () => rnd(1.5, 3.0);
  function reset() {
    nodes = Array.from({ length: N }, (_, i) => ({ id: i, role: 'follower', term: 0, voted: -1, timer: newTimeout(), tmax: 3, votes: new Set(), alive: true, len: 0, lastTerm: 0, commit: 0, hb: 0, match: {} }));
    nodes.forEach(n => n.tmax = n.timer);
    msgs = []; part = false; minority = new Set(); log = ['cluster started, no leader']; writeT = 0; pos = null;
  }
  reset();
  const ctl = row(root);
  button(ctl, 'Kill the leader', () => { const l = leaders().sort((a, b) => b.term - a.term)[0]; if (l) { l.alive = false; say(`N${l.id + 1} (leader) crashed`); } else say('no leader to kill yet'); });
  button(ctl, 'Partition 2 | 3', () => {
    if (part) return;
    const l = leaders().sort((a, b) => b.term - a.term)[0];
    const a = l ? l.id : 0; minority = new Set([a, (a + 1) % N]); part = true;
    say(`network split: ${[...minority].map(i => 'N' + (i + 1)).join(', ')} cut off`);
  });
  button(ctl, 'Heal', () => { part = false; minority = new Set(); nodes.forEach(n => { if (!n.alive) { n.alive = true; n.role = 'follower'; n.timer = n.tmax = newTimeout(); } }); say('network healed, nodes restarted'); });
  button(ctl, 'Reset', reset);
  const st = stats(root, [['Highest term', '0'], ['Leaders', 'none'], ['Committed writes', '0']]);
  caption(root, 'What to notice: the ring around each follower is its election timeout. Cut the leader off with one other node: the three-node side elects a new leader in a higher term, while the old leader keeps "leading" but cannot commit. Heal and it steps down.');
  function say(t) { log.push(t); if (log.length > 3) log.shift(); }
  const leaders = () => nodes.filter(n => n.alive && n.role === 'leader');
  const linked = (a, b) => nodes[a].alive && nodes[b].alive && (!part || minority.has(a) === minority.has(b));
  function send(from, to, type, data) { msgs.push({ from, to, type, data, t: 0, doomed: !linked(from, to) }); }
  const upToDate = (c, n) => c.lastTerm > n.lastTerm || (c.lastTerm === n.lastTerm && c.len >= n.len);
  function become(n, role) { n.role = role; if (role !== 'leader') { n.timer = n.tmax = newTimeout(); } }
  function stepTerm(n, term) { if (term > n.term) { n.term = term; n.voted = -1; if (n.role !== 'follower') become(n, 'follower'); } }
  function deliver(m) {
    const n = nodes[m.to], d = m.data;
    if (!n.alive) return;
    if (m.type === 'vote?') {
      stepTerm(n, d.term);
      const ok = d.term === n.term && (n.voted === -1 || n.voted === m.from) && upToDate(d, n);
      if (ok) { n.voted = m.from; n.timer = n.tmax = newTimeout(); }
      send(n.id, m.from, ok ? 'yes' : 'no', { term: n.term });
    } else if (m.type === 'yes') {
      if (n.role === 'candidate' && d.term === n.term) {
        n.votes.add(m.from);
        if (n.votes.size >= 3) { become(n, 'leader'); n.hb = 0; n.match = {}; say(`N${n.id + 1} wins term ${n.term} (${n.votes.size} votes)`); }
      }
    } else if (m.type === 'no') { stepTerm(n, d.term); }
    else if (m.type === 'hb') {
      if (d.term < n.term) { send(n.id, m.from, 'nack', { term: n.term }); return; }
      if (n.role === 'leader') say(`N${n.id + 1} hears leader of term ${d.term}, steps down`);
      stepTerm(n, d.term); if (n.role !== 'follower') become(n, 'follower');
      n.timer = n.tmax = newTimeout();
      n.len = d.len; n.lastTerm = d.lastTerm; n.commit = Math.min(d.commit, n.len);
      send(n.id, m.from, 'ack', { term: n.term, len: n.len });
    } else if (m.type === 'ack') {
      if (n.role === 'leader' && d.term === n.term) {
        n.match[m.from] = d.len;
        const lens = [n.len, ...Object.values(n.match)].sort((a, b) => b - a);
        if (lens.length >= 3 && lens[2] > n.commit) n.commit = lens[2];
      }
    } else if (m.type === 'nack') {
      if (d.term > n.term) { const was = n.role === 'leader'; stepTerm(n, d.term); if (was) say(`N${n.id + 1} sees term ${d.term}, steps down`); }
    }
  }
  const layout = () => {
    const W = s.w, H = s.h, R = Math.min(24, W * 0.06);
    const cx = W / 2, cy = H * 0.46, rad = Math.min(W * 0.36, H * 0.34);
    if (!part) return { R, p: nodes.map((n, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; return { x: cx + Math.cos(a) * rad * 1.15, y: cy + Math.sin(a) * rad }; }) };
    const minIds = [...minority], majIds = nodes.map(n => n.id).filter(i => !minority.has(i));
    const p = [];
    minIds.forEach((id, k) => { p[id] = { x: W * 0.17, y: H * (0.28 + k * 0.36) }; });
    const tri = [[0.62, 0.2], [0.86, 0.46], [0.62, 0.7]];
    majIds.forEach((id, k) => { p[id] = { x: W * tri[k][0], y: H * tri[k][1] }; });
    return { R, p, wall: W * 0.38 };
  };
  const COLORS = { follower: C.blue, candidate: C.amber, leader: C.mint };
  return {
    frame(dt) {
      // leader writes from clients
      writeT += dt;
      if (writeT > 1.2) { writeT = 0; for (const l of leaders()) { l.len++; l.lastTerm = l.term; } }
      for (const n of nodes) {
        if (!n.alive) continue;
        if (n.role === 'leader') {
          n.hb -= dt;
          if (n.hb <= 0) { n.hb = HB; for (const o of nodes) if (o.id !== n.id) send(n.id, o.id, 'hb', { term: n.term, len: n.len, lastTerm: n.lastTerm, commit: n.commit }); }
        } else {
          n.timer -= dt;
          if (n.timer <= 0) {
            n.term++; n.role = 'candidate'; n.voted = n.id; n.votes = new Set([n.id]); n.timer = n.tmax = newTimeout();
            if (n.term < 1000) say(`N${n.id + 1} timed out: term ${n.term}`);
            for (const o of nodes) if (o.id !== n.id) send(n.id, o.id, 'vote?', { term: n.term, len: n.len, lastTerm: n.lastTerm });
          }
        }
      }
      for (const m of msgs) {
        m.t += dt / TRAVEL;
        if (m.t >= 1 && !m.done) { m.done = true; if (!m.doomed && linked(m.from, m.to)) deliver(m); }
      }
      msgs = msgs.filter(m => !m.done && !(m.doomed && m.t > 0.55));
      if (msgs.length > 400) msgs.splice(0, msgs.length - 400);
      // draw
      const ly = layout(), ctx = s.ctx; s.clear();
      if (!pos) pos = ly.p.map(p => ({ ...p }));
      pos.forEach((p, i) => { p.x = lerp(p.x, ly.p[i].x, Math.min(1, dt * 5)); p.y = lerp(p.y, ly.p[i].y, Math.min(1, dt * 5)); });
      if (part) { line(ctx, ly.wall, 10, ly.wall, s.h - 34, { color: C.coral, lw: 2.5, dash: [8, 6] }); text(ctx, 'partition', ly.wall, 12, { color: C.coral, size: 11 }); }
      for (const m of msgs) {
        const a = pos[m.from], b = pos[m.to], t = Math.min(m.t, m.doomed ? 0.55 : 1);
        const col = m.type === 'hb' ? C.mint : m.type === 'vote?' ? C.amber : m.type === 'yes' ? C.violet : m.type === 'ack' ? '#2f8f73' : C.coral;
        ctx.globalAlpha = m.doomed && m.t > 0.4 ? Math.max(0, (0.55 - m.t) / 0.15) : 1;
        dot(ctx, lerp(a.x, b.x, t), lerp(a.y, b.y, t), m.type === 'ack' ? 2.5 : 3.5, m.doomed && m.t > 0.4 ? C.coral : col);
        ctx.globalAlpha = 1;
      }
      const top = Math.max(...nodes.filter(n => n.alive).map(n => n.term), 0);
      nodes.forEach((n, i) => {
        const p = pos[i], R = ly.R;
        const col = n.alive ? COLORS[n.role] : C.grey;
        ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, 7); ctx.fillStyle = n.alive ? '#12233f' : '#1a1f2e'; ctx.fill();
        ctx.lineWidth = n.role === 'leader' && n.alive ? 3.5 : 2; ctx.strokeStyle = col; ctx.stroke();
        if (n.alive && n.role !== 'leader') { ctx.beginPath(); ctx.arc(p.x, p.y, R + 5, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * clamp(n.timer / n.tmax, 0, 1)); ctx.strokeStyle = n.role === 'candidate' ? C.amber : '#3f6fb5'; ctx.lineWidth = 2; ctx.stroke(); }
        text(ctx, 'N' + (i + 1), p.x, p.y - (R > 20 ? 5 : 0), { size: 12, color: n.alive ? C.ink : C.mute });
        if (R > 20) text(ctx, n.alive ? n.role.slice(0, 4) : 'dead', p.x, p.y + 8, { size: 9.5, color: col, weight: 500 });
        if (!n.alive) { line(ctx, p.x - R * 0.6, p.y - R * 0.6, p.x + R * 0.6, p.y + R * 0.6, { color: C.coral, lw: 2.5 }); line(ctx, p.x + R * 0.6, p.y - R * 0.6, p.x - R * 0.6, p.y + R * 0.6, { color: C.coral, lw: 2.5 }); }
        const unc = n.len - n.commit;
        text(ctx, `term ${n.term}`, p.x, p.y + R + 14, { size: 11, color: n.term < top && n.alive && n.role === 'leader' ? C.coral : C.mute, weight: 500 });
        text(ctx, `log ${n.commit}${unc > 0 ? ' +' + unc : ''}`, p.x, p.y + R + 27, { size: 11, color: unc > 0 ? C.amber : C.mute, weight: 500 });
      });
      const lt = log.join('\n'); if (logEl.textContent !== lt) logEl.textContent = lt;
      const ls = leaders();
      st.set(0, String(top));
      st.set(1, ls.length ? ls.map(l => `N${l.id + 1}${l.term < top ? ' (stale)' : ''}`).join(', ') : 'none', ls.length === 1 ? 'good' : ls.length ? 'warn' : 'bad');
      st.set(2, String(Math.max(0, ...nodes.filter(n => n.alive).map(n => n.commit))));
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// retry: clients retrying after an outage, with or without backoff/jitter
// =====================================================================
register('retry', root => {
  const s = stage(root, { ratio: '16/11' });
  const NC = 80, CAP = 40, BURST = 20, BIN = 0.1, OUT = 3, THINK = 2.4, HIST = 120, K = 0.5, NET = 0.15;
  let policy = 'none', t, clients, outageEnd, bins, peak, wasted, recovered, outStart, units, binAcc, pend, dropped;
  const ctl = row(root);
  seg(ctl, [['none', 'No backoff'], ['exp', 'Exponential'], ['jit', 'Exp + jitter']], 'none', v => { policy = v; reset(); });
  button(ctl, 'Cause outage', () => outage(), { primary: true });
  const st = stats(root, [['Peak load after outage', ''], ['Failed attempts', '0'], ['Recovery after outage', '']]);
  caption(root, 'What to notice: the outage drops every connection at once, so clients fail together. With no backoff they hammer the recovering server; plain exponential backoff arrives in synchronized waves; jitter spreads retries into a smooth, fast recovery. An overloaded server also gets less useful work done.');
  function reset() {
    t = 0; clients = Array.from({ length: NC }, () => ({ next: rnd(0, THINK * 2), attempt: 0, state: 'idle', flash: 0, pend: false }));
    bins = []; units = BURST; binAcc = 0; pend = []; dropped = false;
    outage(1.5);
  }
  function outage(delay = 0) {
    if (outStart >= 0 && t >= outStart && t < outageEnd) return;
    outStart = t + delay; outageEnd = outStart + OUT; recovered = null; wasted = 0; peak = 0; dropped = false;
  }
  const backoff = a => {
    if (policy === 'none') return 0.2;
    const b = Math.min(6, 0.3 * Math.pow(2, a));
    return policy === 'exp' ? b : rnd(0, b);
  };
  outStart = -1; outageEnd = -1;
  reset();
  return {
    frame(dt) {
      const steps = Math.max(1, Math.round(dt / (1 / 60)));
      for (let k = 0; k < steps; k++) {
        const h = dt / steps; t += h; binAcc += h;
        const down = t >= outStart && t < outageEnd;
        if (down && !dropped) { dropped = true; for (const c of clients) { if (!c.pend) c.next = t; c.state = 'retry'; } }
        for (const c of clients) {
          if (!c.pend && t >= c.next) { c.pend = true; c.flash = 1; pend.push(c); }
          c.flash = Math.max(0, c.flash - h * 4);
        }
        if (binAcc >= BIN) {
          binAcc -= BIN;
          const rate = pend.length / BIN, f = rate <= CAP ? 1 : 1 / (1 + K * (rate / CAP - 1));
          units = Math.min(BURST, units + CAP * BIN * f);
          let ok = 0, fail = 0;
          for (let i = pend.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pend[i], pend[j]] = [pend[j], pend[i]]; }
          for (const c of pend) {
            c.pend = false;
            if (!down && units >= 1) { units--; ok++; c.attempt = 0; c.state = 'idle'; c.next = t + rnd(THINK * 0.5, THINK * 1.5); }
            else { fail++; if (outStart >= 0 && t >= outStart) wasted++; c.next = t + backoff(c.attempt) + rnd(0, NET); c.attempt = Math.min(c.attempt + 1, 10); c.state = 'retry'; }
          }
          pend = [];
          bins.push({ ok, fail, down }); if (bins.length > HIST) bins.shift();
          if (outageEnd > 0 && t > outageEnd) peak = Math.max(peak, rate);
          if (outageEnd > 0 && t > outageEnd + 0.2 && recovered === null && clients.every(c => c.state === 'idle')) recovered = t - outageEnd;
        }
      }
      // draw
      const ctx = s.ctx; s.clear(); const W = s.w, H = s.h;
      const down = t >= outStart && t < outageEnd;
      const top = 14, gH = H * 0.24, cols = 20, rws = NC / cols;
      const gw = Math.min(W * 0.6, 300), cs = Math.min(gw / cols, gH / rws);
      for (let i = 0; i < NC; i++) {
        const c = clients[i], x = 14 + (i % cols) * cs + cs / 2, y = top + Math.floor(i / cols) * cs + cs / 2;
        dot(ctx, x, y, Math.max(2, cs * 0.32) + c.flash * 1.2, c.state === 'retry' ? (c.flash > 0.5 ? C.coral : C.amber) : C.mint);
      }
      const waiting = clients.filter(c => c.state === 'retry').length;
      text(ctx, `${NC} clients, ${waiting} retrying`, 14, top + rws * cs + 10, { align: 'left', size: 11, color: C.mute, weight: 500 });
      const gx1 = 14 + cols * cs, sw = Math.min(110, W - gx1 - 24), sx = gx1 + (W - gx1) / 2;
      box(ctx, sx - sw / 2, top + 4, sw, Math.max(34, rws * cs - 4), { fill: down ? '#3a1520' : '#12304a', stroke: down ? C.coral : C.mint });
      text(ctx, 'Server', sx, top + 4 + Math.max(34, rws * cs - 4) * 0.33, { size: 12 });
      text(ctx, down ? `down ${(outageEnd - t).toFixed(1)} s` : `${CAP}/s max`, sx, top + 4 + Math.max(34, rws * cs - 4) * 0.7, { size: 11, color: down ? C.coral : C.mute });
      const cx0 = 34, cx1 = W - 10, cy0 = top + Math.max(gH, 38) + 34, cy1 = H - 24;
      const maxV = Math.max(CAP * 2.5, ...bins.map(b => (b.ok + b.fail) / BIN));
      const yv = v => cy1 - (cy1 - cy0) * clamp(v / maxV, 0, 1);
      line(ctx, cx0, cy1, cx1, cy1, { color: C.line });
      const bw = (cx1 - cx0) / HIST;
      bins.forEach((b, i) => {
        const x = cx0 + i * bw;
        if (b.down) { ctx.fillStyle = '#ff6b6b18'; ctx.fillRect(x, cy0, bw + 0.5, cy1 - cy0); }
        const ok = b.ok / BIN, fail = b.fail / BIN;
        ctx.fillStyle = C.mint; ctx.fillRect(x, yv(ok), Math.max(1, bw - 0.6), cy1 - yv(ok));
        ctx.fillStyle = C.coral; ctx.fillRect(x, yv(ok + fail), Math.max(1, bw - 0.6), yv(ok) - yv(ok + fail));
      });
      line(ctx, cx0, yv(CAP), cx1, yv(CAP), { color: C.amber, dash: [5, 4] });
      text(ctx, 'capacity', cx1 - 2, yv(CAP) - 8, { align: 'right', size: 11, color: C.amber });
      text(ctx, `${Math.round(maxV)}`, cx0 - 4, cy0, { align: 'right', size: 10, color: C.mute, weight: 500 });
      text(ctx, '0', cx0 - 4, cy1, { align: 'right', size: 10, color: C.mute, weight: 500 });
      text(ctx, 'requests/s, last 12 s', cx0, H - 10, { align: 'left', size: 11, color: C.mute, weight: 500 });
      dot(ctx, W - 96, H - 10, 4, C.mint); text(ctx, 'ok', W - 89, H - 10, { align: 'left', size: 11, color: C.mute });
      dot(ctx, W - 64, H - 10, 4, C.coral); text(ctx, 'failed', W - 57, H - 10, { align: 'left', size: 11, color: C.mute });
      const after = outageEnd > 0 && t >= outageEnd;
      st.set(0, after ? `${Math.round(peak)}/s` : 'waiting', !after ? '' : peak > CAP * 4 ? 'bad' : peak > CAP * 1.5 ? 'warn' : 'good');
      st.set(1, wasted.toLocaleString('en'), wasted > 800 ? 'bad' : 'warn');
      st.set(2, !after ? 'waiting' : recovered === null ? `not yet (${(t - outageEnd).toFixed(0)} s)` : `${recovered.toFixed(1)} s`, !after ? '' : recovered === null ? 'warn' : recovered < 7 ? 'good' : 'bad');
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// breaker: thread pool, failing dependency, circuit breaker states
// =====================================================================
register('breaker', root => {
  const s = stage(root, { ratio: '16/11' });
  const info = hud(s, 'r');
  const THREADS = 8, RATE = 10, TIMEOUT = 1.0, OK_T = 0.08, TRIP = 4, COOL = 3;
  let useBreaker = true, bFail = false, t, threads, arr, reqs, state, fails, openUntil, trial, wastedCalls, rejected, lat, latBins, latAcc, flashes, stateLog;
  function reset() {
    t = 0; threads = Array(THREADS).fill(0); arr = 0; reqs = []; state = 'closed'; fails = 0; openUntil = 0; trial = false; wastedCalls = 0; rejected = 0; lat = []; latBins = []; latAcc = { sum: 0, n: 0, t: 0 }; flashes = []; stateLog = [];
  }
  reset();
  const ctl = row(root);
  const bt = toggle(ctl, 'Dependency B is failing', false, v => { bFail = v; });
  toggle(ctl, 'Use a circuit breaker', true, v => { useBreaker = v; state = 'closed'; fails = 0; });
  button(ctl, 'Reset', () => { reset(); bFail = false; bt.setAttribute('aria-pressed', 'false'); });
  const st = stats(root, [['Breaker', 'closed'], ['Avg latency', '0 ms'], ['Calls wasted on B', '0'], ['Rejected (no thread)', '0']]);
  caption(root, 'What to notice: without a breaker, every call to a dead dependency holds a thread for the full 1 s timeout, the pool fills and healthy requests get rejected too. With it, calls fail fast while B recovers, and a single trial call probes it.');
  const setState = v => { if (state !== v) { state = v; stateLog.push([t, v]); if (stateLog.length > 30) stateLog.shift(); } };
  function finish(r, ok) {
    threads[r.th] = 0; r.done = true; r.ok = ok;
    lat.push([t, (t - r.start) * 1000]);
    latAcc.sum += (t - r.start) * 1000; latAcc.n++;
    if (r.viaB && useBreaker) {
      if (state === 'half' && r.trial) { trial = false; if (ok) { setState('closed'); fails = 0; } else { setState('open'); openUntil = t + COOL; } }
      else if (state === 'closed') { if (ok) fails = 0; else if (++fails >= TRIP) { setState('open'); openUntil = t + COOL; } }
    }
  }
  return {
    frame(dt) {
      t += dt;
      if (useBreaker && state === 'open' && t >= openUntil) setState('half');
      arr += dt * RATE;
      while (arr >= 1) {
        arr--;
        const th = threads.indexOf(0);
        if (th < 0) { rejected++; flashes.push({ t: 0, kind: 'rej' }); continue; }
        const r = { start: t, th, viaB: false, done: false, trial: false };
        threads[th] = 1;
        if (useBreaker && (state === 'open' || (state === 'half' && trial))) { r.end = t + 0.005; r.ok = false; r.fast = true; }
        else {
          r.viaB = true; if (useBreaker && state === 'half') { trial = true; r.trial = true; }
          if (bFail) { r.end = t + TIMEOUT; r.ok = false; wastedCalls++; } else { r.end = t + OK_T; r.ok = true; }
        }
        reqs.push(r);
      }
      for (const r of reqs) if (!r.done && t >= r.end) finish(r, r.ok);
      reqs = reqs.filter(r => !r.done || t - r.end < 0.4);
      lat = lat.filter(l => t - l[0] < 3);
      latAcc.t += dt;
      if (latAcc.t >= 0.25) { latBins.push(latAcc.n ? latAcc.sum / latAcc.n : 0); if (latBins.length > 48) latBins.shift(); latAcc = { sum: 0, n: 0, t: 0 }; }
      flashes.forEach(f => f.t += dt); flashes = flashes.filter(f => f.t < 0.6);
      // draw
      const ctx = s.ctx; s.clear(); const W = s.w, H = s.h;
      const yMid = H * 0.3;
      const ax = W * 0.3, aw = Math.min(120, W * 0.3), ah = Math.min(92, H * 0.34);
      const bx = W * 0.86, bw = Math.min(80, W * 0.2), bh = 54;
      const kx = W * 0.62;
      text(ctx, 'users', 16, yMid - 30, { align: 'left', size: 11, color: C.mute });
      arrow(ctx, 14, yMid, ax - aw / 2 - 4, yMid, { color: C.line });
      box(ctx, ax - aw / 2, yMid - ah / 2, aw, ah, { fill: '#12304a', stroke: threads.every(x => x) ? C.coral : C.mint });
      text(ctx, 'Service A', ax, yMid - ah / 2 + 13, { size: 12 });
      const tw = (aw - 16) / 4 - 3;
      threads.forEach((v, i) => box(ctx, ax - aw / 2 + 8 + (i % 4) * (tw + 3), yMid - ah / 2 + 26 + Math.floor(i / 4) * 20, tw, 15, { fill: v ? C.amber : '#1d3357', stroke: null, r: 3 }));
      text(ctx, 'threads busy: ' + threads.filter(Boolean).length + '/' + THREADS, ax, yMid + ah / 2 - 9, { size: 10, color: C.mute, weight: 500 });
      // breaker switch
      line(ctx, ax + aw / 2, yMid, kx - 18, yMid, { color: C.line, lw: 2 });
      line(ctx, kx + 18, yMid, bx - bw / 2, yMid, { color: C.line, lw: 2 });
      if (useBreaker) {
        dot(ctx, kx - 18, yMid, 4, C.ink); dot(ctx, kx + 18, yMid, 4, C.ink);
        const ang = state === 'closed' ? 0 : state === 'open' ? -0.75 : -0.35;
        const col = state === 'closed' ? C.mint : state === 'open' ? C.coral : C.amber;
        line(ctx, kx - 18, yMid, kx - 18 + Math.cos(ang) * 36, yMid + Math.sin(ang) * 36, { color: col, lw: 3.5, dash: state === 'half' ? [5, 4] : null });
        text(ctx, state === 'half' ? 'half-open' : state, kx, yMid + 24, { size: 11, color: col });
        if (state === 'open') text(ctx, `retry in ${Math.max(0, openUntil - t).toFixed(1)} s`, kx, yMid + 39, { size: 10, color: C.mute, weight: 500 });
      } else text(ctx, 'no breaker', kx, yMid + 24, { size: 11, color: C.mute });
      box(ctx, bx - bw / 2, yMid - bh / 2, bw, bh, { fill: bFail ? '#3a1520' : '#12304a', stroke: bFail ? C.coral : C.mint });
      text(ctx, 'B', bx, yMid - 8, { size: 13 });
      text(ctx, bFail ? 'timing out' : 'healthy', bx, yMid + 10, { size: 10, color: bFail ? C.coral : C.mint, weight: 500 });
      for (const r of reqs) {
        let x, y = yMid + ((r.th % 4) - 1.5) * 4;
        if (r.fast) { const f = clamp((t - r.start) / 0.3, 0, 1); x = lerp(ax + aw / 2, kx - 18, f < 0.5 ? f * 2 : 2 - f * 2); }
        else if (r.done) { const f = clamp((t - r.end) / 0.3, 0, 1); x = lerp(bx - bw / 2, ax + aw / 2, f); }
        else { const f = clamp((t - r.start) / 0.25, 0, 1); x = lerp(ax + aw / 2, bx - bw / 2, f); }
        dot(ctx, x, y, 3.2, r.fast ? C.amber : r.done ? (r.ok ? C.mint : C.coral) : C.blue);
      }
      for (const f of flashes) { ctx.globalAlpha = 1 - f.t / 0.6; text(ctx, '503', ax - aw / 2 - 18, yMid - 14 - f.t * 30, { size: 11, color: C.coral }); ctx.globalAlpha = 1; }
      // latency chart
      const cx0 = 40, cx1 = W - 10, cy0 = H * 0.62, cy1 = H - 22;
      line(ctx, cx0, cy1, cx1, cy1, { color: C.line });
      const yv = v => cy1 - (cy1 - cy0) * clamp(v / 1100, 0, 1);
      ctx.beginPath(); latBins.forEach((v, i) => { const x = cx0 + (cx1 - cx0) * i / 47; i ? ctx.lineTo(x, yv(v)) : ctx.moveTo(x, yv(v)); });
      ctx.strokeStyle = C.amber; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, '1 s', cx0 - 4, yv(1000), { align: 'right', size: 10, color: C.mute, weight: 500 });
      text(ctx, '0', cx0 - 4, cy1, { align: 'right', size: 10, color: C.mute, weight: 500 });
      text(ctx, 'average latency for users, last 12 s', cx0, H - 9, { align: 'left', size: 11, color: C.mute, weight: 500 });
      const avg = lat.length ? lat.reduce((a, b) => a + b[1], 0) / lat.length : 0;
      info.textContent = `${RATE} requests/s in`;
      st.set(0, useBreaker ? (state === 'half' ? 'half-open' : state) : 'off', !useBreaker ? '' : state === 'closed' ? 'good' : state === 'open' ? 'bad' : 'warn');
      st.set(1, `${Math.round(avg)} ms`, avg > 500 ? 'bad' : avg > 150 ? 'warn' : 'good');
      st.set(2, String(wastedCalls), wastedCalls > 30 ? 'bad' : '');
      st.set(3, String(rejected), rejected ? 'bad' : 'good');
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// queue: arrival rate vs workers, queue growth, Little's law live
// =====================================================================
register('queue', root => {
  const s = stage(root, { ratio: '16/11' });
  const SVC = 0.5, MAXQ = 2000, BOUND = 30, WIN = 10;
  let lambda = 6, nw = 4, bounded = false, t, q, workers, done, samples, arrivals, rejectedN, nextArr, hist;
  function reset() { t = 0; q = []; workers = Array.from({ length: 10 }, () => null); done = []; samples = []; arrivals = []; rejectedN = 0; nextArr = 0; hist = []; }
  reset();
  const ctl = row(root);
  range(ctl, 'Arrivals', { min: 1, max: 30, value: 6, fmt: v => Math.round(v) + ' per s' }, v => { lambda = Math.round(v); });
  range(ctl, 'Workers', { min: 1, max: 10, value: 4, fmt: v => Math.round(v) + ' (each 2/s)' }, v => { nw = Math.round(v); });
  const ctl2 = row(root);
  toggle(ctl2, 'Bounded queue (backpressure)', false, v => { bounded = v; });
  button(ctl2, 'Reset', reset);
  const st = stats(root, [['Utilisation', '0%'], ['In queue', '0'], ['Avg time in system W', '0 s'], ['Little: λ × W vs L', '']]);
  caption(root, 'What to notice: push arrivals past capacity (workers × 2 per second) and the queue and wait grow without limit. Even near 90% utilisation, random bursts make waits long. Little\'s law ties the numbers together: L ≈ λ × W. Past capacity there is no steady state, so L and W just keep climbing.');
  return {
    frame(dt) {
      const steps = Math.max(1, Math.round(dt / (1 / 60)));
      for (let k = 0; k < steps; k++) {
        const h = dt / steps; t += h;
        while (t >= nextArr) {
          nextArr += expRand(1 / lambda);
          if (bounded && q.length >= BOUND) { rejectedN++; continue; }
          if (q.length < MAXQ) { q.push({ at: t }); arrivals.push(t); } else rejectedN++;
        }
        if (nextArr < t - 5) nextArr = t;
        for (let i = 0; i < 10; i++) {
          const w = workers[i];
          if (w && t >= w.end) { done.push([t, t - w.job.at]); workers[i] = null; }
          if (!workers[i] && i < nw && q.length) { const job = q.shift(); const d = expRand(SVC); workers[i] = { job, start: t, end: t + d }; }
        }
      }
      // time-averaged number in system
      const inSys = q.length + workers.filter(Boolean).length;
      samples.push([t, inSys]);
      samples = samples.filter(x => t - x[0] < WIN); arrivals = arrivals.filter(x => t - x < WIN); done = done.filter(x => t - x[0] < WIN);
      if (!hist.length || t - hist[hist.length - 1][0] > 0.1) { hist.push([t, q.length]); if (hist.length > 150) hist.shift(); }
      const span = Math.min(WIN, Math.max(t, 0.5));
      const Lm = samples.reduce((a, b) => a + b[1], 0) / Math.max(1, samples.length);
      const lm = arrivals.length / span;
      const Wm = done.length ? done.reduce((a, b) => a + b[1], 0) / done.length : 0;
      // draw
      const ctx = s.ctx; s.clear(); const W = s.w, H = s.h;
      const yMid = H * 0.3;
      const wx = W - Math.min(90, W * 0.24) - 10, ww = Math.min(90, W * 0.24);
      text(ctx, `arrivals ${lambda}/s, capacity ${nw / SVC}/s`, 12, 16, { align: 'left', size: 11, color: lambda >= nw / SVC ? C.coral : C.mute });
      for (const a of arrivals.slice(-6)) { const f = clamp((t - a) / 0.3, 0, 1); if (f < 1) dot(ctx, lerp(14, W * 0.16, f), yMid, 4, C.blue); }
      // queue
      const qx0 = W * 0.16, qx1 = wx - 14, sq = 9, gap = 2.5, cap = Math.floor((qx1 - qx0) / (sq + gap));
      box(ctx, qx0 - 4, yMid - 14, qx1 - qx0 + 8, 28, { fill: '#0f1f3d', stroke: bounded ? C.amber : C.line, r: 6 });
      const shownQ = Math.min(q.length, cap);
      for (let i = 0; i < shownQ; i++) box(ctx, qx1 - (i + 1) * (sq + gap), yMid - sq / 2, sq, sq, { fill: i > cap - 3 && q.length > cap ? C.coral : C.amber, stroke: null, r: 2 });
      text(ctx, q.length > cap ? `queue: ${q.length} (only ${cap} drawn)` : `queue: ${q.length}`, qx0, yMid + 26, { align: 'left', size: 11, color: q.length > cap ? C.coral : C.mute, weight: 500 });
      if (bounded) text(ctx, `max ${BOUND}, rejected ${rejectedN}`, qx0, yMid - 22, { align: 'left', size: 11, color: C.amber, weight: 500 });
      // workers
      const wh = Math.min(16, (H * 0.5) / 10 - 3);
      for (let i = 0; i < 10; i++) {
        const y = yMid - (10 * (wh + 3)) / 2 + i * (wh + 3) + 4;
        const on = i < nw, w = workers[i];
        box(ctx, wx, y, ww, wh, { fill: on ? '#12304a' : '#101a30', stroke: on ? (w ? C.mint : C.line) : '#1a2846', r: 4, lw: 1 });
        if (w) { ctx.fillStyle = C.mint; ctx.fillRect(wx + 2, y + 2, (ww - 4) * clamp((t - w.start) / Math.max(0.01, w.end - w.start), 0, 1), wh - 4); }
      }
      text(ctx, 'workers', wx + ww / 2, yMid + (10 * (wh + 3)) / 2 + 12, { size: 11, color: C.mute });
      // chart of queue length
      const cx0 = 40, cx1 = W - 10, cy0 = H * 0.66, cy1 = H - 22;
      const maxV = Math.max(20, ...hist.map(x => x[1]));
      line(ctx, cx0, cy1, cx1, cy1, { color: C.line });
      ctx.beginPath(); hist.forEach((p, i) => { const x = cx0 + (cx1 - cx0) * i / 149, y = cy1 - (cy1 - cy0) * p[1] / maxV; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.strokeStyle = C.amber; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, String(maxV), cx0 - 4, cy0, { align: 'right', size: 10, color: C.mute, weight: 500 });
      text(ctx, '0', cx0 - 4, cy1, { align: 'right', size: 10, color: C.mute, weight: 500 });
      text(ctx, 'queue length, last 15 s', cx0, H - 9, { align: 'left', size: 11, color: C.mute, weight: 500 });
      const util = lambda / (nw / SVC);
      st.set(0, `${Math.round(util * 100)}%`, util >= 1 ? 'bad' : util > 0.8 ? 'warn' : 'good');
      st.set(1, String(q.length), q.length > 50 ? 'bad' : q.length > 10 ? 'warn' : 'good');
      st.set(2, `${Wm.toFixed(2)} s`, Wm > 3 ? 'bad' : Wm > 1 ? 'warn' : 'good');
      st.set(3, `${(lm * Wm).toFixed(1)} vs ${Lm.toFixed(1)}`);
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// idem: a payment delivered twice, with and without an idempotency key
// =====================================================================
register('idem', root => {
  let useKey = false, step = 0, ledger, keys, received, log;
  const STEPS = [
    'Phone sends POST /payments for ₹500',
    'Server charges the card ₹500 and replies "OK"',
    'The reply is lost on a flaky mobile network',
    'Phone times out and retries the same request',
    'Server handles the retry'
  ];
  const ctl = row(root);
  toggle(ctl, 'Send an Idempotency-Key', false, v => { useKey = v; restart(); });
  const nextB = button(ctl, 'Next step', () => next(), { primary: true });
  button(ctl, 'Restart', () => restart());
  const lanes = h('div', { style: 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px' });
  const mk = title => { const body = h('div', { style: 'display:flex;flex-direction:column;gap:6px;min-height:118px' }); lanes.append(h('div', { class: 'panel', style: 'padding:10px 10px' }, [h('h4', { style: 'font-size:15px' }, title), body])); return body; };
  const phone = mk('Phone app'), server = mk('Payments API'), store = mk('Database');
  root.append(lanes);
  const logEl = h('ol', { style: 'margin:0;padding-left:22px;font-size:14.5px;display:flex;flex-direction:column;gap:4px' });
  root.append(h('div', { class: 'panel' }, logEl));
  const st = stats(root, [['Customer charged', '₹0'], ['Charges in ledger', '0'], ['Requests received', '0']]);
  caption(root, 'What to notice: the retry is correct behaviour, the phone cannot know the first request worked. Without a key the server cannot tell a retry from a new payment; with one it replays the stored result.');
  const chip = (txt, cls) => h('span', { class: 'chip ' + (cls || ''), style: 'align-self:flex-start;max-width:100%;white-space:normal' }, txt);
  function restart() { step = 0; ledger = []; keys = {}; received = 0; log = []; render(); }
  function next() {
    if (step >= STEPS.length) return;
    const key = 'key 7f3a';
    if (step === 0) { log.push([STEPS[0] + (useKey ? ' with header Idempotency-Key: 7f3a' : ''), '']); received++; }
    if (step === 1) { ledger.push('charge ₹500'); if (useKey) keys[key] = 'payment #1, ₹500, OK'; log.push([STEPS[1] + (useKey ? ', and saves key 7f3a with the result in the same transaction' : ''), 'good']); }
    if (step === 2) log.push([STEPS[2], 'warn']);
    if (step === 3) { received++; log.push([STEPS[3] + (useKey ? ' (same key 7f3a)' : ''), 'warn']); }
    if (step === 4) {
      if (useKey && keys[key]) log.push(['Server finds key 7f3a already done and returns the saved result. No new charge.', 'good']);
      else { ledger.push('charge ₹500'); log.push(['Server sees what looks like a new payment and charges again. Double charge!', 'bad']); }
    }
    step++; render();
  }
  function render() {
    phone.replaceChildren(...[
      step >= 1 && chip('sent ₹500', ''),
      step >= 3 && chip(step >= 4 ? 'retry sent' : 'timed out', 'warn'),
      step >= 5 && chip('shows "Paid"', 'good')
    ].filter(Boolean));
    server.replaceChildren(...[
      step >= 2 && chip('request 1 handled', 'good'),
      step >= 3 && chip('reply lost', 'bad'),
      step >= 5 && chip(useKey ? 'request 2: replayed' : 'request 2: charged', useKey ? 'good' : 'bad')
    ].filter(Boolean));
    store.replaceChildren(...ledger.map(l => chip(l, ledger.length > 1 ? 'bad' : '')), ...Object.keys(keys).map(k => chip(k, 'good')));
    if (!ledger.length && !Object.keys(keys).length) store.append(h('span', { class: 'caption' }, 'empty'));
    logEl.replaceChildren(...log.map(([t, c]) => h('li', { class: c }, t)));
    if (!log.length) logEl.append(h('li', {}, 'Press Next step to send the payment.'));
    const total = ledger.length * 500;
    st.set(0, `₹${total.toLocaleString('en-IN')}`, total > 500 ? 'bad' : total ? 'good' : '');
    st.set(1, String(ledger.length), ledger.length > 1 ? 'bad' : '');
    st.set(2, String(received));
    nextB.disabled = step >= STEPS.length;
  }
  restart();
  return {};
});
