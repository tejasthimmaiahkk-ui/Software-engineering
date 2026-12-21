// Part 13: Performance and scale
import { register, stage, hud, row, button, seg, range, toggle, caption, stats, h, C, box, text, line, arrow, dot, rr, rnd, clamp, lerp } from './core.js';

// ---------- small helpers (local to this part) ----------
const nf = v => Math.round(v).toLocaleString('en-US');
const short = v => {
  if (!isFinite(v)) return 'a lot';
  const a = Math.abs(v);
  if (a >= 1e12) return (v / 1e12).toFixed(a >= 1e13 ? 0 : 1) + ' T';
  if (a >= 1e9) return (v / 1e9).toFixed(a >= 1e10 ? 0 : 1) + ' B';
  if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + ' M';
  if (a >= 1e4) return (v / 1e3).toFixed(0) + ' K';
  if (a >= 100) return nf(v);
  if (a >= 10) return v.toFixed(0);
  return v.toFixed(a < 1 && a > 0 ? 2 : 1);
};
const bytes = b => {
  if (!isFinite(b) || b < 0) return '0 B';
  const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB'];
  let i = 0; while (b >= 1000 && i < u.length - 1) { b /= 1000; i++; }
  return (b >= 100 || i === 0 ? Math.round(b) : b.toFixed(1)) + ' ' + u[i];
};
// fit a label into width w: try each candidate, else trim
function fit(ctx, cands, w, size = 12, weight = 600) {
  ctx.font = `${weight} ${size}px Inter,system-ui,sans-serif`;
  for (const c of cands) if (ctx.measureText(c).width <= w) return c;
  let s = cands[cands.length - 1];
  while (s.length > 1 && ctx.measureText(s + '…').width > w) s = s.slice(0, -1);
  return s.length > 1 ? s + '…' : '';
}

// =====================================================================
// bigo: growth classes as time bars, plus a data structure picker
// =====================================================================
const LOG2 = Math.log10(2);
const L2 = n => Math.log10(Math.max(1, Math.log2(n)));
const GROW = [
  { k: 'O(1)', ops: (L, n) => 0, c: 2, col: C.mint },
  { k: 'O(log n)', ops: (L, n) => L2(n), c: 1, col: C.blue },
  { k: 'O(n)', ops: (L, n) => L, c: 0, col: C.violet },
  { k: 'O(n log n)', ops: (L, n) => L + L2(n), c: 0.6, col: C.amber },
  { k: 'O(n²)', ops: (L, n) => 2 * L, c: -0.3, col: C.pink },
  { k: 'O(2ⁿ)', ops: (L, n) => n * LOG2, c: 0, col: C.coral }
];
function fmtTime(l) { // l = log10(seconds)
  if (l > 17.64) return 'longer than the universe';
  const s = Math.pow(10, l);
  const f = v => (v < 10 ? v.toFixed(1) : nf(v));
  if (s < 1e-9) return 'under 1 ns';
  if (s < 1e-6) return f(s * 1e9) + ' ns';
  if (s < 1e-3) return f(s * 1e6) + ' µs';
  if (s < 1) return f(s * 1e3) + ' ms';
  if (s < 60) return f(s) + ' s';
  if (s < 3600) return f(s / 60) + ' min';
  if (s < 86400) return f(s / 3600) + ' hours';
  if (s < 3.156e7) return f(s / 86400) + ' days';
  const y = s / 3.156e7;
  if (y < 1e6) return f(y) + ' years';
  if (y < 1e9) return f(y / 1e6) + ' million years';
  return f(y / 1e9) + ' billion years';
}
const DS = {
  key: ['Hash map (dictionary)', 'Get and put by key: O(1) on average.', 'Caches, indexes by id, counting things, de-duplication.', 'No ordering. A poor hash function or attack input can degrade it badly.'],
  order: ['Balanced tree (B-tree in databases)', 'Insert, find and delete: O(log n). Walk in sorted order and scan ranges cheaply.', 'Leaderboards, time ranges, "everything between A and F", database indexes.', 'More memory and slower constant factors than a hash map for plain lookups.'],
  min: ['Heap (priority queue)', 'Peek at the smallest: O(1). Push and pop: O(log n).', 'Schedulers, "top 10" lists, shortest-path algorithms, timers.', 'Only the top is cheap. Searching for an arbitrary item is O(n).'],
  fifo: ['Queue (ring buffer or deque)', 'Add at the back, take from the front: O(1).', 'Job queues, buffering a stream, breadth-first search.', 'Not for lookups. An unbounded queue hides overload until memory runs out.'],
  index: ['Array (dynamic array, list)', 'Read or write by position: O(1). Append: O(1) amortized.', 'Most collections. Contiguous memory makes scanning very fast.', 'Inserting or deleting in the middle shifts everything after it: O(n).'],
  sorted: ['Sorted array with binary search', 'Find: O(log n) with almost no extra memory.', 'Lookup tables that rarely change: country codes, config, static data.', 'Each insert is O(n) because items must shift to keep order.'],
  member: ['Bloom filter', 'Is X in the set? O(k) for k hash functions, using tiny memory.', 'Skipping expensive disk or network lookups for items that are definitely absent.', 'It can wrongly say "maybe present" but never misses a real member. No deletes in the basic form.']
};
register('bigo', root => {
  const s = stage(root, { ratio: '16/10' });
  const info = hud(s, ''); const note = hud(s, 'r');
  note.textContent = 'Rough model: 10⁸ steps/s';
  let consts = false;
  const ctl = row(root);
  const nR = range(ctl, 'Input size n', { min: 1, max: 7, step: 0.1, value: 3, fmt: v => nf(Math.pow(10, v)) });
  toggle(ctl, 'Realistic constant factors', false, v => { consts = v; });
  const st = stats(root, [['Fastest at this n', 'O(1)'], ['Finish under 1 second', '5 of 6']]);
  caption(root, 'What to notice: slide n up and watch the gap between classes explode; red bars take over a second. Turn on constant factors at small n and the "slow" algorithms can win.');
  // data structure picker
  const pick = h('div', { class: 'panel' });
  const title = h('h4', {}, ''); const p1 = h('p', {}), p2 = h('p', {}), p3 = h('p', {});
  const ctl2 = row(root);
  ctl2.append(h('span', { class: 'caption', style: 'margin:0' }, 'Which data structure? I need to:'));
  const show = k => { const d = DS[k]; title.textContent = d[0]; p1.innerHTML = '<b>Cost:</b> ' + d[1]; p2.innerHTML = '<b>Use for:</b> ' + d[2]; p3.innerHTML = '<b>Watch out:</b> ' + d[3]; };
  seg(ctl2, [['key', 'Look up by key'], ['order', 'Keep sorted, scan ranges'], ['min', 'Always take the smallest'], ['fifo', 'First in, first out'], ['index', 'Read by position'], ['sorted', 'Search data that rarely changes'], ['member', 'Test membership in a huge set']], 'key', show);
  pick.append(title, p1, p2, p3); root.append(pick); show('key');
  const cur = GROW.map(() => -9);
  return {
    frame(dt) {
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const n = Math.round(Math.pow(10, nR.value)), L = Math.log10(n);
      info.textContent = 'n = ' + nf(n);
      const top = 44, bot = 26, labW = W < 420 ? 74 : 88, bx = 10 + labW, bw = W - bx - 12;
      const rh = (H - top - bot) / GROW.length, lo = -9, hi = 10;
      const X = l => bx + (clamp(l, lo, hi) - lo) / (hi - lo) * bw;
      for (const [l, lab] of [[-6, '1 µs'], [-3, '1 ms'], [0, '1 s'], [3.556, '1 h'], [7.5, '1 yr']]) {
        const x = X(l);
        line(ctx, x, top - 6, x, H - bot, { color: l === 0 ? C.coral : C.grid, lw: l === 0 ? 1.5 : 1, dash: l === 0 ? [4, 4] : null });
        text(ctx, lab, x, H - bot + 13, { size: 11, color: l === 0 ? C.coral : C.mute, weight: 500 });
      }
      let best = 0, bestV = Infinity, under = 0;
      GROW.forEach((g, i) => {
        const opsL = g.ops(L, n) + (consts ? g.c : 0);
        const tl = opsL - 8;
        if (opsL < bestV) { bestV = opsL; best = i; }
        if (tl < 0) under++;
        cur[i] = lerp(cur[i], clamp(tl, lo - 1, hi + 1), Math.min(1, dt * 10));
        const y = top + i * rh + rh / 2, bh = Math.min(22, rh * 0.62);
        text(ctx, g.k, 10, y, { align: 'left', size: 13, color: g.col });
        const x2 = Math.max(bx + 3, X(cur[i]));
        box(ctx, bx, y - bh / 2, x2 - bx, bh, { fill: tl > 0 ? C.coral : g.col + 'cc', stroke: null, r: 5 });
        if (tl > hi) { for (let k = 0; k < 3; k++) arrow(ctx, x2 - 26 + k * 8, y, x2 - 20 + k * 8, y, { color: '#1a0d0d', head: 5, lw: 2 }); }
        const lab = fmtTime(tl);
        ctx.font = '600 12px Inter,system-ui,sans-serif';
        const tw = ctx.measureText(lab).width;
        if (x2 + 8 + tw < W - 4) text(ctx, lab, x2 + 6, y, { align: 'left', size: 12, color: tl > 0 ? C.coral : C.ink });
        else text(ctx, fit(ctx, [lab], x2 - bx - 30), x2 - (tl > hi ? 32 : 6), y, { align: 'right', size: 12, color: '#140a04' });
      });
      st.set(0, GROW[best].k, 'good');
      st.set(1, under + ' of 6', under >= 4 ? 'good' : under >= 2 ? 'warn' : 'bad');
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// amdahl: speedup curve with the 1/(1-p) ceiling, and time bars
// =====================================================================
register('amdahl', root => {
  const s = stage(root, { ratio: '16/11' });
  const ctl = row(root);
  const pR = range(ctl, 'Parallel part', { min: 0, max: 99, value: 90, fmt: v => v + '%' });
  const nR = range(ctl, 'Cores', { min: 0, max: 7, value: 3, fmt: v => Math.pow(2, v) + (v ? ' cores' : ' core') });
  const st = stats(root, [['Speedup', '1x'], ['Ceiling, infinite cores', '10x'], ['Core efficiency', '100%']]);
  caption(root, 'What to notice: the curve flattens toward the dashed ceiling. With 90% parallel work, going from 16 to 128 cores barely helps, because the serial 10% (red) never shrinks.');
  const sp = (p, N) => 1 / ((1 - p) + p / N);
  const niceMax = v => [4, 8, 12, 16, 24, 32, 48, 64, 96, 128].find(x => x >= v) || 128;
  let sweep = 0, yMaxA = 12, dotS = 1;
  return {
    frame(dt) {
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const p = pR.value / 100, N = Math.pow(2, nR.value), S = sp(p, N), ceil = 1 / (1 - p);
      st.set(0, S.toFixed(S < 10 ? 2 : 1) + 'x', S >= N * 0.7 ? 'good' : S >= N * 0.35 ? 'warn' : 'bad');
      st.set(1, (ceil < 10 ? ceil.toFixed(1) : Math.round(ceil)) + 'x');
      st.set(2, Math.round(S / N * 100) + '%', S / N >= 0.7 ? 'good' : S / N >= 0.35 ? 'warn' : 'bad');
      const x0 = 40, x1 = W - 16, y0 = 22, y1 = H * 0.58;
      yMaxA = lerp(yMaxA, niceMax(Math.max(4, Math.min(ceil * 1.15, 128))), Math.min(1, dt * 6));
      const yMax = yMaxA;
      const X = n => x0 + Math.log2(n) / 7 * (x1 - x0), Y = v => y1 - clamp(v / yMax, 0, 1.05) * (y1 - y0);
      for (let k = 0; k <= 4; k++) { const v = yMax * k / 4, y = Y(v); line(ctx, x0, y, x1, y, { color: C.grid, lw: 1 }); text(ctx, Math.round(v) + 'x', x0 - 6, y, { align: 'right', size: 11, color: C.mute, weight: 500 }); }
      for (let e = 0; e <= 7; e++) text(ctx, String(Math.pow(2, e)), X(Math.pow(2, e)), y1 + 12, { size: 11, color: C.mute, weight: 500 });
      const curve = (pp, col, lw, dash) => {
        ctx.beginPath(); let first = true;
        for (let i = 0; i <= 70; i++) { const n = Math.pow(2, i / 10), v = pp === 'ideal' ? n : sp(pp, n); if (v > yMax * 1.05) break; const x = X(n), y = Y(v); first ? ctx.moveTo(x, y) : ctx.lineTo(x, y); first = false; }
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
      };
      curve('ideal', C.grey, 1, [3, 4]);
      for (const pp of [0.5, 0.75, 0.9, 0.95, 0.99]) curve(pp, '#2b4272', 1.2);
      curve(p, C.amber, 3);
      if (ceil <= yMax) { const y = Y(ceil); line(ctx, x0, y, x1, y, { color: C.coral, dash: [6, 5] }); text(ctx, 'ceiling ' + (ceil < 10 ? ceil.toFixed(1) : Math.round(ceil)) + 'x', x1, y - 9, { align: 'right', size: 11, color: C.coral }); }
      text(ctx, 'cores', x1, y1 - 10, { align: 'right', size: 11, color: C.mute, weight: 500 });
      dotS = lerp(dotS, S, Math.min(1, dt * 8));
      const dx = X(N), dy = Y(dotS);
      dot(ctx, dx, dy, 7, C.mint); dot(ctx, dx, dy, 3, C.bg);
      const lab = dotS.toFixed(1) + 'x';
      text(ctx, lab, dx + (dx > W - 60 ? -12 : 12), dy - 12, { align: dx > W - 60 ? 'right' : 'left', size: 13, color: C.mint });
      // time bars
      sweep = (sweep + dt / 3) % 1.3;
      const tt = Math.min(1, sweep), bw = x1 - x0 + 24, bx = x0 - 24, bh = Math.max(10, Math.min(16, H * 0.05));
      const bars = [[1, H * 0.70], [N, H * 0.86]];
      for (const [n, by] of bars) {
        const tot = (1 - p) + p / n;
        text(ctx, (n === 1 ? '1 core' : n + ' cores') + ': time ' + Math.round(tot * 100) + '%', bx, by - 9, { align: 'left', size: 11.5, color: C.ink });
        box(ctx, bx, by, bw, bh, { fill: '#0f1f40', stroke: C.grid, r: 4, lw: 1 });
        box(ctx, bx, by, Math.max(1, (1 - p) * bw), bh, { fill: C.coral, stroke: null, r: 3 });
        box(ctx, bx + (1 - p) * bw, by, Math.max(1, p / n * bw), bh, { fill: C.mint, stroke: null, r: 3 });
        const sx = bx + Math.min(tt, tot) * bw;
        line(ctx, sx, by - 3, sx, by + bh + 3, { color: '#ffffff', lw: 2 });
      }
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// race: two threads increment a shared counter, with or without a lock
// =====================================================================
register('race', root => {
  const s = stage(root, { ratio: '16/11' });
  const ctl = row(root);
  let lockOn = false, speed = 1, S;
  const mk = name => ({ name, local: null, read: null, pc: 0, n: 0, wait: false, flash: 0 });
  const prog = () => lockOn ? ['lock', 'read', 'add', 'write', 'unlock'] : ['read', 'add', 'write'];
  const restart = () => { S = { K: 8, counter: 0, th: [mk('A'), mk('B')], holder: null, log: [], acc: 0, fly: [], waits: 0, done: false, fast: false, cflash: 0 }; };
  restart();
  toggle(ctl, 'Use a lock', false, v => { lockOn = v; restart(); });
  button(ctl, 'Run step by step', restart, { primary: true });
  button(ctl, 'Run 100,000 instantly', () => {
    const F = { K: 50000, counter: 0, th: [mk('A'), mk('B')], holder: null, log: null, fly: null, waits: 0, done: false, fast: true };
    let guard = 0; while (!F.done && guard++ < 2e6) step(F);
    F.log = [[`Ran 2 x 50,000 increments${lockOn ? ' with a lock' : ' without a lock'}.`, C.ink], [`Final counter ${nf(F.counter)} (expected 100,000).`, F.counter < 100000 ? C.coral : C.mint]];
    if (lockOn) F.log.push([`Threads waited for the lock ${nf(F.waits)} times.`, C.amber]);
    F.fly = []; F.acc = 0; F.cflash = 1; S = F;
  });
  const sg = seg(ctl, [['1', 'Slow'], ['3', 'Fast']], '1', v => { speed = +v; });
  const st = stats(root, [['Expected', '0'], ['Actual', '0'], ['Lost updates', '0']]);
  caption(root, 'What to notice: without a lock, a thread sometimes writes a value based on a stale read and wipes out the other thread\'s increment. With the lock every increment survives, but threads spend time waiting. Real CPUs interleave less often than this, so the bug shows up rarely, which is worse.');
  function log(S, m, col = C.ink) { if (!S.log) return; S.log.unshift([m, col]); if (S.log.length > 8) S.log.pop(); }
  function step(S) {
    const P = prog();
    const cand = [0, 1].filter(i => S.th[i].n < S.K);
    if (!cand.length) { S.done = true; return; }
    let i = cand[(Math.random() * cand.length) | 0], t = S.th[i];
    if (P[t.pc] === 'lock' && S.holder !== null && S.holder !== i) {
      if (!t.wait) log(S, `${t.name} waits: lock held by ${S.th[S.holder].name}`, C.amber);
      t.wait = true; S.waits++;
      const o = 1 - i; if (!cand.includes(o)) return; i = o; t = S.th[i];
    }
    t.wait = false; t.flash = 1;
    const op = P[t.pc];
    if (op === 'lock') { S.holder = i; log(S, `${t.name} takes the lock`, C.violet); }
    else if (op === 'read') { t.local = S.counter; t.read = S.counter; log(S, `${t.name} reads ${S.counter}`); S.fly && S.fly.push({ to: i, dir: 'in', t: 0, v: S.counter }); }
    else if (op === 'add') { t.local += 1; log(S, `${t.name} adds 1, has ${t.local}`, C.mute); }
    else if (op === 'write') {
      if (S.counter !== t.read) log(S, `${t.name} writes ${t.local} over ${S.counter}: update lost`, C.coral);
      else log(S, `${t.name} writes ${t.local}`, C.mint);
      S.counter = t.local; S.cflash = 1; S.fly && S.fly.push({ to: i, dir: 'out', t: 0, v: t.local });
    }
    else if (op === 'unlock') { S.holder = null; log(S, `${t.name} releases the lock`, C.violet); }
    t.pc++; if (t.pc >= P.length) { t.pc = 0; t.n++; }
    if (S.th.every(x => x.n >= S.K)) { S.done = true; if (!S.fast) log(S, `Done: counter ${S.counter}, expected ${S.K * 2}`, S.counter < S.K * 2 ? C.coral : C.mint); }
  }
  return {
    frame(dt) {
      if (!S.done && !S.fast) { S.acc += dt * 3 * speed; let k = 0; while (S.acc >= 1 && k++ < 5) { S.acc--; step(S); } }
      const exp = S.th[0].n + S.th[1].n;
      st.set(0, nf(exp)); st.set(1, nf(S.counter), S.counter < exp ? 'bad' : 'good'); st.set(2, nf(Math.max(0, exp - S.counter)), exp - S.counter > 0 ? 'bad' : 'good');
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const cx = W / 2, cy = H * 0.17, cw = Math.min(160, W * 0.44), ch = Math.max(48, H * 0.17);
      const tw = Math.min(160, W * 0.4), th = Math.max(56, H * 0.2), ty = H * 0.5;
      const tx = [W * 0.23, W * 0.77];
      for (let i = 0; i < 2; i++) line(ctx, cx + (i ? 1 : -1) * cw * 0.3, cy + ch / 2, tx[i], ty - th / 2, { color: C.line, dash: [4, 5] });
      S.cflash = Math.max(0, (S.cflash || 0) - dt * 2.5);
      box(ctx, cx - cw / 2, cy - ch / 2, cw, ch, { fill: '#1a2c58', stroke: S.cflash > 0 ? C.amber : C.blue, lw: 1.5 + S.cflash * 2.5 });
      text(ctx, 'Shared counter', cx, cy - ch * 0.24, { size: 11, color: C.mute });
      text(ctx, nf(S.counter), cx, cy + ch * 0.14, { size: 20, weight: 700 });
      const lockTxt = !lockOn ? 'no lock' : S.holder === null ? 'lock: free' : 'lock: held by ' + S.th[S.holder].name;
      text(ctx, lockTxt, cx, cy + ch / 2 + 13, { size: 11.5, color: !lockOn ? C.grey : S.holder === null ? C.mint : C.violet });
      const P = prog();
      S.th.forEach((t, i) => {
        t.flash = Math.max(0, t.flash - dt * 3);
        const x = tx[i];
        box(ctx, x - tw / 2, ty - th / 2, tw, th, { fill: t.wait ? '#3a2a12' : '#12304a', stroke: t.wait ? C.amber : C.mint, lw: 1.5 + t.flash * 2 });
        text(ctx, 'Thread ' + t.name, x, ty - th * 0.3, { size: 12.5 });
        text(ctx, 'local: ' + (t.local === null ? '-' : t.local), x, ty, { size: 12, color: C.ink, weight: 500 });
        const nxt = t.n >= S.K ? 'done' : t.wait ? 'waiting for lock' : 'next: ' + P[t.pc];
        text(ctx, fit(ctx, [nxt], tw - 10, 11.5, 500), x, ty + th * 0.3, { size: 11.5, color: t.wait ? C.amber : C.mute, weight: 500 });
      });
      if (S.fly) for (const f of S.fly) {
        f.t += dt * 2.2 * Math.max(1, speed * 0.7);
        const a = { x: cx, y: cy + ch / 2 }, b = { x: tx[f.to], y: ty - th / 2 };
        const [p, q] = f.dir === 'in' ? [a, b] : [b, a];
        const k = Math.min(1, f.t);
        const x = lerp(p.x, q.x, k), y = lerp(p.y, q.y, k);
        box(ctx, x - 13, y - 9, 26, 18, { fill: f.dir === 'in' ? C.blue : C.amber, stroke: null, r: 6 });
        text(ctx, String(f.v), x, y, { size: 11, color: '#0b1730', weight: 700 });
      }
      if (S.fly) S.fly = S.fly.filter(f => f.t < 1);
      const ly = H * 0.71, lh = 15, maxL = Math.max(1, Math.floor((H - 6 - ly) / lh));
      (S.log || []).slice(0, maxL).forEach(([m, col], i) => {
        ctx.globalAlpha = 1 - i * 0.12;
        text(ctx, fit(ctx, [m], W - 20, 12, 500), 10, ly + i * lh + 6, { align: 'left', size: 12, color: col, weight: 500 });
      });
      ctx.globalAlpha = 1;
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// flame: an interactive flame graph of one request
// =====================================================================
const FLAME = ['Request', 3, [
  ['Parse JSON', 14, [['Validate schema', 8, []]]],
  ['Auth', 2, [['Verify token', 9, []], ['Load user', 5, []]]],
  ['Database', 4, [['Build query', 12, []], ['40 queries (N+1)', 98, []], ['Map rows', 16, []]]],
  ['Render template', 6, [['Item loop', 30, []], ['Escape HTML', 10, []]]],
  ['Logging', 3, [['Format', 6, []], ['Sync disk write', 22, []]]]
]];
register('flame', root => {
  const s = stage(root, { ratio: '16/11' });
  const ctl = row(root);
  let tree, all, sel = null, zs = 0, zt = 1, tz = null, msg = '';
  const build = (a, parent, depth) => { const n = { name: a[0], self: a[1], parent, depth, opt: 0, kids: [] }; all.push(n); n.kids = a[2].map(k => build(k, n, depth + 1)); return n; };
  const tot = n => n.self + n.kids.reduce((a, k) => a + tot(k), 0);
  const place = (n, start) => { n.start = start; n.total = tot(n); let x = start; for (const k of n.kids) { place(k, x); x += k.total; } };
  let base = 0;
  const reset = () => { all = []; tree = build(FLAME, null, 0); place(tree, 0); base = tree.total; sel = null; tz = tree; zs = 0; zt = base; msg = ''; };
  reset();
  const scale = (n, f) => { n.self *= f; n.kids.forEach(k => scale(k, f)); };
  button(ctl, 'Optimize selected (2x faster)', () => {
    if (!sel) { msg = 'Tap a bar first, then optimize it.'; return; }
    scale(sel, 0.5); sel.opt++; place(tree, 0); tz = sel; msg = '';
  }, { primary: true });
  button(ctl, 'Zoom out', () => { tz = tree; });
  button(ctl, 'Reset', reset);
  const st = stats(root, [['Request time', base + ' ms'], ['Time saved', '0%'], ['Selected share', 'none']]);
  caption(root, 'What to notice: each bar\'s width is its share of the request (root on top here; classic flame graphs grow upward, read the same way). Optimizing a thin bar saves almost nothing. The N+1 database queries are the widest leaf: that is where the time is.');
  const hue = n => { let hsh = 0; for (const c of n.name) hsh = (hsh * 31 + c.charCodeAt(0)) % 997; return hsh; };
  const geo = () => { const top = 30, rh = clamp(s.h * 0.13, 26, 40); return { top, rh }; };
  s.onpointer = (type, x, y) => {
    if (type !== 'down') return;
    const { top, rh } = geo(); const d = Math.floor((y - top) / rh);
    if (d < 0 || d > 2) return;
    const X = v => 6 + (v - zs) / zt * (s.w - 12);
    const hit = all.find(n => n.depth === d && x >= X(n.start) && x <= X(n.start + n.total));
    if (hit) { sel = hit === tree ? null : hit; tz = hit; msg = ''; }
  };
  return {
    frame(dt) {
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      if (tz) { const k = Math.min(1, dt * 8); zs = lerp(zs, tz.start, k); zt = lerp(zt, Math.max(0.5, tz.total), k); }
      const { top, rh } = geo();
      const X = v => 6 + (v - zs) / zt * (W - 12);
      text(ctx, 'Request time: ' + tree.total.toFixed(0) + ' ms' + (tree.total < base - 0.5 ? '  (was ' + base + ' ms)' : ''), 10, 15, { align: 'left', size: 12, color: C.mute, weight: 500 });
      for (const n of all) {
        const a = Math.max(6, X(n.start)), b = Math.min(W - 6, X(n.start + n.total));
        if (b - a < 0.8) continue;
        const y = top + n.depth * rh, hh = rh - 3;
        const hv = 12 + (hue(n) % 34), light = 52 + (hue(n) % 12);
        let fill = `hsl(${hv},85%,${light}%)`;
        if (n.opt) fill = `hsl(${150 + (hue(n) % 20)},55%,${light - 6}%)`;
        const outside = tz && n.depth < tz.depth;
        ctx.globalAlpha = outside ? 0.5 : 1;
        box(ctx, a, y, b - a - 1, hh, { fill, stroke: n === sel ? '#ffffff' : null, lw: 2.5, r: 4 });
        ctx.globalAlpha = 1;
        if (b - a > 26) { const lab = fit(ctx, [n.name + ' ' + Math.round(n.total) + ' ms', n.name], b - a - 10, 12, 600); if (lab) text(ctx, lab, a + 5, y + hh / 2, { align: 'left', size: 12, color: '#1a0e04' }); }
      }
      let y = top + 3 * rh + 22; const lh = Math.max(17, Math.min(22, (H - y) / 4));
      const say = (m, col = C.ink, sz = 12.5) => { text(ctx, fit(ctx, [m], W - 20, sz, 600), 10, y, { align: 'left', size: sz, color: col }); y += lh; };
      if (sel) {
        const share = sel.total / tree.total * 100;
        say('Selected: ' + sel.name, C.amber, 13);
        say(Math.round(sel.total) + ' ms, ' + share.toFixed(1) + '% of the request');
        say('2x faster would save ' + Math.round(sel.total / 2) + ' ms (' + (share / 2).toFixed(1) + '%)', share > 20 ? C.mint : share > 6 ? C.ink : C.mute);
        st.set(2, share.toFixed(1) + '%', share > 20 ? 'good' : share > 6 ? 'warn' : 'bad');
      } else {
        say('Tap any bar to select it and zoom in.', C.mute);
        say('Tap the top bar to zoom back out.', C.mute);
        st.set(2, 'none');
      }
      if (msg) say(msg, C.amber);
      st.set(0, Math.round(tree.total) + ' ms');
      const saved = (1 - tree.total / base) * 100;
      st.set(1, saved.toFixed(1) + '%', saved > 25 ? 'good' : saved > 5 ? 'warn' : '');
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// ladder: the architecture grows from one server to several regions
// =====================================================================
const LADDER = [
  { u: '100', title: 'One server does everything', add: ['solo'], now: 'App code and database share one machine.', why: 'Nothing has forced a change yet. This is the right start: cheap, simple and easy to debug.', cost: 'One thing to run, but if it dies everything is down.', next: 'App and database fight over the same CPU, memory and disk.', bot: ['solo'], botName: 'the one server', cx: 1 },
  { u: '1,000', title: 'Separate the database', add: ['db'], now: 'The database moves to its own machine.', why: 'App code and the database were competing for one machine\'s memory and disk.', cost: 'A network hop between app and data, and two machines to patch and back up.', next: 'One app server runs out of CPU, and it is a single point of failure.', bot: ['app0'], botName: 'the app server', cx: 2 },
  { u: '10,000', title: 'Load balancer and stateless app servers', add: ['lb', 'app1', 'app2'], now: 'A load balancer spreads requests over several identical app servers.', why: 'One app server could not keep up, and every deploy or crash took the site down.', cost: 'Servers must be stateless: sessions and uploads move to shared storage. Deploys roll across machines.', next: 'Every server queries the one database, and reads pile up.', bot: ['db'], botName: 'the database', cx: 3 },
  { u: '50,000', title: 'Read replicas', add: ['rep0', 'rep1'], now: 'Replica databases serve reads; the primary takes all writes.', why: 'Most traffic is reads, and the single database was saturated by them.', cost: 'Replication lag: users may not see their own update at once. Failover must be planned.', next: 'The same popular data is read again and again, still costing database work.', bot: ['db', 'rep0', 'rep1'], botName: 'repeated reads', cx: 4 },
  { u: '100,000', title: 'Add a cache', add: ['cache'], now: 'An in-memory cache sits in front of the database.', why: 'Repeated reads of hot data were wasting database capacity and adding latency.', cost: 'Cache invalidation and stale-data bugs, a cold cache after restarts, one more system to watch.', next: 'App servers burn bandwidth sending images and scripts; distant users wait.', bot: ['app0', 'app1', 'app2'], botName: 'app servers (static files)', cx: 5 },
  { u: '300,000', title: 'CDN for static content', add: ['cdn'], now: 'A content delivery network serves images, scripts and video from servers near users.', why: 'Static files ate app server bandwidth, and far-away users saw slow page loads.', cost: 'Versioning and purging cached files on each deploy, and a bill that grows with traffic.', next: 'Slow tasks (emails, image resizing) tie up request handlers during spikes.', bot: ['app0', 'app1', 'app2'], botName: 'app servers (slow tasks)', cx: 6 },
  { u: '1 million', title: 'Message queue and workers', add: ['queue', 'wk'], now: 'Requests drop background jobs on a queue; workers process them separately.', why: 'Slow work inside requests made users wait and let spikes exhaust the app servers.', cost: 'Asynchronous work brings retries, duplicate messages, dead-letter queues and backlog monitoring.', next: 'All writes still land on one primary database, which is reaching its limit.', bot: ['db'], botName: 'the primary (writes)', cx: 7 },
  { u: '5 million', title: 'Shard the database', add: ['sh0', 'sh1', 'sh2'], now: 'Data is split across several databases by a shard key such as user id.', why: 'The single primary could not take more writes, and the data outgrew one machine.', cost: 'Queries across shards get hard, a hot shard can still melt, and moving data between shards is a project.', next: 'Everything lives in one region: an outage there takes you down, and far users see lag.', bot: ['region'], botName: 'the single region', cx: 8 },
  { u: '10 million+', title: 'Run in several regions', add: ['dns', 'regionB'], now: 'The whole stack is copied into another region, and geographic DNS sends users to the nearest one.', why: 'One region was a single point of failure, and users on other continents had slow responses.', cost: 'Keeping data consistent across regions, handling conflicts, double the infrastructure, much harder operations.', next: 'No single box is the bottleneck. The hard problems now are consistency, cost and the people to run it.', bot: [], botName: 'none', cx: 10 }
];
register('ladder', root => {
  const s = stage(root, { ratio: '16/9', minHeight: 320 });
  const info = hud(s, '');
  let step = 0, over = false, pk = [], spawn = 0, pulse = 1, ptime = 0;
  const ctl = row(root);
  const back = button(ctl, 'Back', () => go(step - 1));
  const next = button(ctl, 'Next step', () => go(step + 1), { primary: true });
  const uR = range(ctl, 'Users', { min: 0, max: 8, value: 0, fmt: v => LADDER[v].u }, v => go(v));
  toggle(ctl, 'Overload it', false, v => { over = v; });
  const st = stats(root, [['Users', '100'], ['Moving parts', '1'], ['Complexity', '1/10']]);
  const panel = h('div', { class: 'panel' });
  const pt = h('h4', {}), pNow = h('p', {}), pWhy = h('p', {}), pCost = h('p', {}), pNext = h('p', {});
  panel.append(pt, pNow, pWhy, pCost, pNext); root.append(panel);
  caption(root, 'What to notice: each new box exists because something specific broke at the level before. Turn on "Overload it" to see the bottleneck that forces the next step: requests pile up in front of it.');
  function go(v) {
    step = clamp(Math.round(v), 0, LADDER.length - 1); uR.set(step); pk = []; pulse = 1;
    const L = LADDER[step];
    pt.textContent = (step + 1) + '. ' + L.title;
    pNow.innerHTML = '<b>New:</b> ' + L.now; pWhy.innerHTML = '<b>Forced by:</b> ' + L.why;
    pCost.innerHTML = '<b>Complexity cost:</b> ' + L.cost; pNext.innerHTML = '<b>What breaks next:</b> ' + L.next;
    back.disabled = step === 0; next.disabled = step === LADDER.length - 1;
  }
  go(0);
  function lay(stp, R) {
    const m = {}; const bw = clamp(R.w * 0.15, 38, 96), bh = clamp(R.h * 0.13, 20, 38);
    const P = (fx, fy, w = bw, hh = bh) => ({ x: R.x + fx * R.w, y: R.y + fy * R.h, w, h: hh });
    if (stp === 0) { m.solo = { ...P(0.45, 0.5, bw * 1.8, bh * 1.6), l: ['App + database', 'App+DB'], c: C.mint }; return m; }
    (stp >= 2 ? [0.28, 0.5, 0.72] : [0.5]).forEach((fy, i) => { m['app' + i] = { ...P(0.42, fy), l: ['App server', 'App'], c: C.mint }; });
    if (stp >= 2) m.lb = { ...P(0.22, 0.5, bw * 0.8, bh * 1.5), l: ['Load balancer', 'LB'], c: C.violet };
    if (stp >= 4) m.cache = { ...P(0.64, 0.24), l: ['Cache'], c: C.violet };
    if (stp >= 5) m.cdn = { ...P(0.08, 0.14, bw * 0.8, bh), l: ['CDN'], c: C.blue };
    if (stp >= 6) { m.queue = { ...P(0.64, 0.62), l: ['Queue', 'Q'], c: C.pink }; m.wk = { ...P(0.64, 0.85, bw, bh * 0.85), l: ['Workers', 'Wkr'], c: C.pink }; }
    if (stp >= 7) [0.25, 0.5, 0.75].forEach((fy, i) => { m['sh' + i] = { ...P(0.87, fy), l: ['Shard ' + (i + 1), 'S' + (i + 1)], c: C.amber }; });
    else {
      m.db = { ...P(0.87, stp >= 3 ? 0.32 : 0.5), l: [stp >= 3 ? 'Primary' : 'Database', 'DB'], c: C.amber };
      if (stp >= 3) { m.rep0 = { ...P(0.87, 0.58, bw, bh * 0.85), l: ['Replica', 'Rep'], c: C.amber }; m.rep1 = { ...P(0.87, 0.8, bw, bh * 0.85), l: ['Replica', 'Rep'], c: C.amber }; }
    }
    return m;
  }
  function geom() {
    const W = s.w, H = s.h, top = 36;
    if (step === 8) {
      const x = W * 0.22, w = W * 0.78 - 6, rhh = (H - top - 8) / 2 - 3;
      const RA = { x, y: top, w, h: rhh }, RB = { x, y: top + rhh + 6, w, h: rhh };
      return { regions: [RA, RB], lays: [lay(8, RA), lay(8, RB)], users: { x: W * 0.06, y: H * 0.56 }, dns: { x: W * 0.15, y: H * 0.56, w: clamp(W * 0.1, 30, 70), h: 30 } };
    }
    const R = { x: W * 0.13, y: top, w: W * 0.87 - 6, h: H - top - 8 };
    return { regions: [R], lays: [lay(step, R)], users: { x: W * 0.065, y: H * 0.56 }, dns: null };
  }
  const pos = (g, key, r) => key === 'users' ? g.users : key === 'dns' ? g.dns : g.lays[Math.min(r, g.lays.length - 1)][key];
  function route() {
    const r = step === 8 ? (Math.random() < 0.5 ? 0 : 1) : 0;
    const R = [['users', 0]]; const P = k => R.push([k, r]);
    if (step === 8) R.push(['dns', 0]);
    if (step === 0) { P('solo'); return { R, col: C.mint }; }
    if (step >= 5 && Math.random() < 0.35) { P('cdn'); return { R, col: C.blue }; }
    if (step >= 2) P('lb');
    P(step >= 2 ? 'app' + ((Math.random() * 3) | 0) : 'app0');
    const shard = () => 'sh' + ((Math.random() * 3) | 0);
    if (step >= 6 && Math.random() < 0.2) { P('queue'); P('wk'); P(step >= 7 ? shard() : 'db'); return { R, col: C.pink }; }
    const write = Math.random() < 0.2;
    if (step >= 4 && !write && Math.random() < 0.65) { P('cache'); return { R, col: C.violet }; }
    if (step >= 7) P(shard()); else if (step >= 3 && !write) P('rep' + ((Math.random() * 2) | 0)); else P('db');
    return { R, col: write ? C.amber : C.mint };
  }
  function edges() {
    const E = []; const st2 = step;
    const one = r => {
      const add = (a, b) => E.push([a, b, r]);
      if (st2 === 0) { add('users', 'solo'); return; }
      const apps = st2 >= 2 ? ['app0', 'app1', 'app2'] : ['app0'];
      const data = st2 >= 7 ? ['sh0', 'sh1', 'sh2'] : st2 >= 3 ? ['db', 'rep0', 'rep1'] : ['db'];
      if (st2 === 8) { add('dns', 'lb'); add('dns', 'cdn'); }
      else { if (st2 >= 2) add('users', 'lb'); else add('users', 'app0'); if (st2 >= 5) add('users', 'cdn'); }
      for (const a of apps) { if (st2 >= 2) add('lb', a); for (const d of data) add(a, d); if (st2 >= 4) add(a, 'cache'); if (st2 >= 6) add(a, 'queue'); }
      if (st2 >= 6) { add('queue', 'wk'); for (const d of data) add('wk', d); }
    };
    one(0); if (step === 8) { one(1); E.push(['users', 'dns', 0]); }
    return E;
  }
  return {
    frame(dt) {
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const g = geom(), L = LADDER[step];
      pulse = Math.max(0, pulse - dt * 0.5); ptime += dt;
      // traffic
      spawn += dt * (over ? 20 : 6);
      while (spawn > 1) { spawn--; if (pk.length < 140) { const r = route(); pk.push({ ...r, seg: 0, t: 0, sp: rnd(1.6, 2.4) }); } }
      const isBot = k => over && L.bot.includes(k);
      for (const p of pk) {
        const tgt = p.R[p.seg + 1]; if (!tgt) { p.done = true; continue; }
        let slow = isBot(tgt[0]) ? 0.16 : 1;
        if (over && L.bot.includes('region')) slow = 0.5;
        p.t += dt * p.sp * slow;
        if (p.t >= 1) { p.t = 0; p.seg++; if (p.seg >= p.R.length - 1) p.done = true; }
      }
      pk = pk.filter(p => !p.done);
      // region frames
      g.regions.forEach((R, i) => {
        const hot = over && L.bot.includes('region');
        rr(ctx, R.x - 4, R.y - 2, R.w + 4, R.h + 4, 12);
        ctx.strokeStyle = hot ? (Math.sin(ptime * 6) > 0 ? C.coral : '#7a2f3a') : (step === 8 && i === 1 && pulse > 0 ? C.amber : C.line);
        ctx.lineWidth = hot ? 2.5 : 1; ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
        if (step >= 7) text(ctx, step === 8 ? (i ? 'Region B' : 'Region A') : 'Region', R.x + R.w - 6, R.y + 9, { align: 'right', size: 11, color: C.mute, weight: 500 });
      });
      for (const [a, b, r] of edges()) { const A = pos(g, a, r), B = pos(g, b, r); if (A && B) line(ctx, A.x, A.y, B.x, B.y, { color: '#22396a', lw: 1, dash: [3, 5] }); }
      // users
      const U = g.users;
      text(ctx, 'Users', U.x, U.y - 70, { size: 11.5, color: C.mute });
      for (let i = 0; i < 7; i++) dot(ctx, U.x + Math.sin(i * 2.1) * 8, U.y + (i - 3) * 15, 5, C.blue);
      // boxes
      const drawBox = (k, b, isNew) => {
        const hot = isBot(k);
        const flick = hot ? (Math.sin(ptime * 7) > 0 ? 1 : 0.4) : 0;
        box(ctx, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, { fill: hot ? '#4a1a22' : '#12284a', stroke: hot ? C.coral : (isNew && pulse > 0 ? C.amber : b.c), lw: hot ? 1.5 + flick * 2 : 1.5 + (isNew ? pulse * 3 : 0), r: 8 });
        const lab = fit(ctx, b.l, b.w - 6, b.h < 26 ? 11 : 12);
        text(ctx, lab, b.x, b.y, { size: b.h < 26 ? 11 : 12, color: hot ? '#ffd0d0' : C.ink });
      };
      if (g.dns) drawBox('dns', { ...g.dns, l: ['Geo DNS', 'DNS'], c: C.blue }, true);
      g.lays.forEach((m, r) => { for (const [k, b] of Object.entries(m)) drawBox(k, b, (step === 8 && r === 1) || L.add.includes(k) || (step === 1 && k === 'app0')); });
      // packets
      for (const p of pk) {
        const A = pos(g, p.R[p.seg][0], p.R[p.seg][1]), B = pos(g, p.R[p.seg + 1][0], p.R[p.seg + 1][1]);
        if (!A || !B) continue;
        dot(ctx, lerp(A.x, B.x, p.t), lerp(A.y, B.y, p.t), 3, p.col);
      }
      const parts = g.lays.reduce((a, m) => a + Object.keys(m).length, 0) + (g.dns ? 1 : 0);
      info.textContent = '~' + L.u + ' users' + (over ? '\nBottleneck: ' + L.botName : '');
      st.set(0, L.u); st.set(1, String(parts));
      st.set(2, L.cx + '/10', L.cx <= 3 ? 'good' : L.cx <= 6 ? 'warn' : 'bad');
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// envelope: back-of-the-envelope calculator with every step shown
// =====================================================================
register('envelope', root => {
  const presets = {
    chat: { dau: 10e6, act: 40, ratio: 5, kb: 0.5, peak: 3, yrs: 5, cap: 2000 },
    photo: { dau: 5e6, act: 30, ratio: 30, kb: 300, peak: 4, yrs: 10, cap: 1000 },
    short: { dau: 1e6, act: 5, ratio: 100, kb: 0.5, peak: 5, yrs: 5, cap: 2000 },
    saas: { dau: 5000, act: 50, ratio: 5, kb: 2, peak: 3, yrs: 3, cap: 500 }
  };
  const F = [['dau', 'Daily active users', 1], ['act', 'Requests per user per day', 0], ['ratio', 'Reads per write', 0], ['kb', 'Size of one item (KB)', 0], ['peak', 'Peak factor (busy vs average)', 1], ['yrs', 'Years of data kept', 0], ['cap', 'Requests/s one server handles', 1]];
  const ctl = row(root);
  seg(ctl, [['chat', 'Chat app'], ['photo', 'Photo app'], ['short', 'Link shortener'], ['saas', 'Small SaaS']], 'chat', v => { load(presets[v]); calc(); });
  const grid = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px' });
  const inp = {};
  for (const [k, lab, min] of F) {
    const i = h('input', { type: 'number', min, step: 'any', inputmode: 'decimal', 'aria-label': lab, style: 'width:100%' });
    i.addEventListener('input', calc);
    inp[k] = { i, min };
    grid.append(h('label', { style: 'display:flex;flex-direction:column;gap:4px;font-size:13.5px;color:var(--mute)' }, [h('span', {}, lab), i]));
  }
  root.append(grid);
  const st = stats(root, [['Peak requests/s', '0'], ['Storage needed', '0'], ['Servers at peak', '0']]);
  const out = h('div', { class: 'panel', style: 'display:flex;flex-direction:column;gap:2px' });
  root.append(out);
  root.append(h('div', { class: 'chips' }, ['A day ≈ 86,400 s ≈ 10⁵ s', 'A year ≈ 3 x 10⁷ s', '1 M/day ≈ 12/s', '1 KB x 1 M = 1 GB', '1 byte = 8 bits'].map(t => h('span', { class: 'chip' }, t))));
  caption(root, 'What to notice: change one input and see which outputs jump by 10x. The photo app\'s outgoing bandwidth is why image-heavy products need a CDN early.');
  function load(p) { for (const k in p) inp[k].i.value = p[k]; }
  const val = k => { const v = parseFloat(inp[k].i.value); return isFinite(v) && v >= inp[k].min ? v : inp[k].min; };
  function calc() {
    const dau = val('dau'), act = val('act'), ratio = val('ratio'), kb = val('kb'), peak = val('peak'), yrs = val('yrs'), cap = val('cap');
    const perDay = dau * act, avg = perDay / 86400, pk = avg * peak;
    const wq = avg / (ratio + 1), rq = avg - wq, size = kb * 1000;
    const writesDay = perDay / (ratio + 1), dataDay = writesDay * size, store = dataDay * 365 * yrs;
    const bin = wq * size, bout = rq * size;
    const servers = Math.max(1, Math.ceil(pk / cap)), safe = Math.ceil(pk / (cap * 0.7)) + 1;
    const lines = [
      ['Requests per day', `${short(dau)} users x ${short(act)}`, short(perDay)],
      ['Average requests/s', `${short(perDay)} ÷ 86,400`, short(avg) + '/s'],
      ['Peak requests/s', `${short(avg)} x ${peak}`, short(pk) + '/s'],
      ['Writes/s and reads/s', `${short(avg)} split 1 : ${short(ratio)}`, `${short(wq)} w, ${short(rq)} r`],
      ['New data per day', `${short(writesDay)} writes x ${kb} KB`, bytes(dataDay)],
      ['Storage over ' + yrs + ' years', `${bytes(dataDay)} x 365 x ${yrs}`, bytes(store)],
      ['With 3 copies (replication)', `${bytes(store)} x 3`, bytes(store * 3)],
      ['Bandwidth in (average)', `${short(wq)}/s x ${kb} KB`, `${bytes(bin)}/s`],
      ['Bandwidth out (average)', `${short(rq)}/s x ${kb} KB`, `${bytes(bout)}/s (${short(bout * 8 / 1e6)} Mbit/s)`],
      ['Bandwidth out at peak', `x ${peak}`, `${bytes(bout * peak)}/s`],
      ['Servers at peak', `${short(pk)} ÷ ${short(cap)} per server`, String(servers)],
      ['With 30% headroom + 1 spare', `${short(pk)} ÷ (${short(cap)} x 0.7) + 1`, String(safe)]
    ];
    out.textContent = '';
    lines.forEach(([a, f, v], i) => out.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:baseline;gap:4px 12px;flex-wrap:wrap;padding:6px 0;border-bottom:1px solid var(--line)' }, [
      h('span', { style: 'font-size:14.5px' }, [h('b', { style: 'color:var(--acc)' }, (i + 1) + ' · '), a, h('br'), h('code', { style: 'font-size:12.5px;color:var(--mute)' }, f)]),
      h('b', { style: 'font-size:15.5px' }, v)
    ])));
    st.set(0, short(pk) + '/s', pk > 50000 ? 'bad' : pk > 2000 ? 'warn' : 'good');
    st.set(1, bytes(store * 3), store * 3 > 1e15 ? 'bad' : store * 3 > 1e13 ? 'warn' : 'good');
    st.set(2, String(safe), safe > 50 ? 'bad' : safe > 5 ? 'warn' : 'good');
  }
  load(presets.chat); calc();
  return {};
});

// =====================================================================
// costper: cost per 1,000 requests from editable inputs
// =====================================================================
register('costper', root => {
  const F = [['req', 'Requests per month (millions)', 50, 0.001], ['compute', 'Compute per month', 900, 0], ['storage', 'Storage per month', 150, 0], ['egress', 'Egress (data out) per month', 300, 0], ['managed', 'Managed services per month', 400, 0]];
  root.append(h('p', { class: 'caption', style: 'margin:0' }, 'Type your own numbers, in any currency. These defaults are made up for illustration, not real prices.'));
  const grid = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px' });
  const inp = {};
  for (const [k, lab, v, min] of F) {
    const i = h('input', { type: 'number', min, step: 'any', value: v, inputmode: 'decimal', 'aria-label': lab, style: 'width:100%' });
    i.addEventListener('input', calc); inp[k] = { i, min };
    grid.append(h('label', { style: 'display:flex;flex-direction:column;gap:4px;font-size:13.5px;color:var(--mute)' }, [h('span', {}, lab), i]));
  }
  root.append(grid);
  const ctl = row(root);
  const util = range(ctl, 'Average CPU use', { min: 5, max: 90, value: 20, fmt: v => v + '%' }, calc);
  const grow = range(ctl, 'Traffic growth', { min: 1, max: 10, value: 1, fmt: v => v + 'x' }, calc);
  const bar = h('div', { style: 'display:flex;height:24px;border-radius:8px;overflow:hidden;background:var(--bg2)' });
  const cols = { compute: 'var(--acc)', storage: 'var(--blue)', egress: 'var(--bad)', managed: 'var(--aqua)' };
  const names = { compute: 'Compute', storage: 'Storage', egress: 'Egress', managed: 'Managed' };
  const legend = h('div', { class: 'chips' });
  root.append(bar, legend);
  const st = stats(root, [['Monthly total', '0'], ['Per 1,000 requests', '0'], ['Right-sized, per 1,000', '0']]);
  const note = h('p', { class: 'caption' });
  root.append(note);
  caption(root, 'What to notice: low CPU use means you pay for idle machines. In this toy model compute, storage and egress grow with traffic while managed services stay a fixed base, so growth spreads the fixed part thinner.');
  const val = k => { const v = parseFloat(inp[k].i.value); return isFinite(v) && v >= inp[k].min ? v : inp[k].min; };
  const money = v => v >= 100 ? nf(v) : v >= 1 ? v.toFixed(2) : v.toFixed(4);
  function calc() {
    const g = grow.value, u = util.value;
    const c = { compute: val('compute') * g, storage: val('storage') * g, egress: val('egress') * g, managed: val('managed') };
    const total = c.compute + c.storage + c.egress + c.managed;
    const req = val('req') * 1e6 * g, per1k = total / (req / 1000);
    const rightCompute = u < 65 ? c.compute * u / 65 : c.compute;
    const rTotal = total - c.compute + rightCompute, rPer = rTotal / (req / 1000);
    bar.textContent = ''; legend.textContent = '';
    for (const k of Object.keys(c)) {
      const pct = total > 0 ? c[k] / total * 100 : 0;
      bar.append(h('div', { style: `width:${pct}%;background:${cols[k]}`, title: names[k] }));
      legend.append(h('span', { class: 'chip', style: `border-color:${cols[k]}` }, `${names[k]} ${Math.round(pct)}%`));
    }
    st.set(0, money(total));
    st.set(1, money(per1k));
    st.set(2, money(rPer), rPer < per1k * 0.9 ? 'good' : '');
    note.textContent = u < 65
      ? `At ${u}% CPU, servers sized to run near 65% would cut compute from ${money(c.compute)} to ${money(rightCompute)} a month.`
      : `At ${u}% CPU your servers are already busy; growing traffic will need more of them (or autoscaling).`;
  }
  calc();
  return {};
});
