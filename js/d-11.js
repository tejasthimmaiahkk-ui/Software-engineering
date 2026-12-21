import { register, stage, hud, row, button, seg, range, toggle, caption, stats, h, C, box, text, line, arrow, dot, rr, rnd, clamp, lerp } from './core.js';

// ---------- shared helpers for this part ----------
const fmtMin = m => {
  if (!(m > 0)) return '0 s';
  const s = m * 60;
  if (s < 60) return (s < 10 ? s.toFixed(1) : Math.round(s)) + ' s';
  if (m < 60) return (m < 10 ? m.toFixed(1) : Math.round(m)) + ' min';
  const hr = m / 60;
  if (hr < 48) return (hr < 10 ? hr.toFixed(1) : Math.round(hr)) + ' h';
  return (hr / 24).toFixed(1) + ' days';
};
const fmtH = hrs => fmtMin(hrs * 60);
const fitText = (ctx, s, maxW) => {
  if (ctx.measureText(s).width <= maxW) return s;
  let t = s; while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
};
const pct = (arr, q) => arr.length ? arr[Math.min(arr.length - 1, Math.floor(q * (arr.length - 1)))] : 0;

// ---------- nines: SLO -> allowed downtime, plus an error budget gauge ----------
register('nines', root => {
  const SLOS = [90, 95, 99, 99.5, 99.9, 99.95, 99.99, 99.999];
  const ix = v => clamp(Math.round(+v || 0), 0, SLOS.length - 1);
  let slo = 99.9, day = 10, used = 0, log = [];
  const c1 = row(root);
  range(c1, 'SLO', { min: 0, max: 7, value: 4, fmt: v => SLOS[ix(v)] + '%' }, v => { slo = SLOS[ix(v)]; render(); });
  const down = stats(root, [['Downtime per year', '-'], ['Per 30 days', '-'], ['Per week', '-'], ['Per day', '-']]);
  const fits = caption(root, '');
  const pan = h('div', { class: 'panel' });
  const title = h('h4', {}, '');
  const bar = h('div', { style: 'position:relative;height:26px;border-radius:8px;background:var(--card);border:1px solid var(--line);overflow:hidden;margin:8px 0 4px' });
  const fill = h('div', { style: 'position:absolute;left:0;top:0;bottom:0;width:0;background:var(--aqua);transition:width .5s,background .3s' });
  const pace = h('div', { style: 'position:absolute;top:0;bottom:0;width:3px;background:var(--ink);opacity:.75' });
  bar.append(fill, pace);
  const barLbl = h('p', { class: 'caption' }, '');
  const verdict = h('p', { style: 'margin:8px 0 0;font-weight:600' });
  pan.append(title, bar, barLbl, verdict);
  root.append(pan);
  const c2 = row(root);
  range(c2, 'Today is', { min: 1, max: 30, value: 10, fmt: v => 'day ' + clamp(Math.round(+v || 1), 1, 30) + ' of 30' }, v => { day = clamp(Math.round(+v || 1), 1, 30); render(); });
  const c3 = row(root);
  const INC = [['+ Blip (2 min down)', 2, 'blip 2 min'], ['+ Bad deploy (20 min)', 20, 'bad deploy 20 min'], ['+ 5% errors for 3 h', 9, '5% errors 3 h'], ['+ Region down (2 h)', 120, 'region 2 h']];
  for (const [l, m, short] of INC) button(c3, l, () => { used += m; log.push(short); if (log.length > 8) log.shift(); render(); });
  button(c3, 'Reset budget', () => { used = 0; log = []; render(); });
  const bst = stats(root, [['Budget used', '0%'], ['Burn rate', '0x'], ['Budget left', '-']]);
  const chips = h('div', { class: 'chips' }); root.append(chips);
  caption(root, 'What to notice: each extra nine divides the allowed downtime by ten. "5% errors for 3 h" costs the same as 9 minutes fully down, because the budget counts failed requests, not just outages.');
  function render() {
    const f = 1 - slo / 100;
    down.set(0, fmtMin(f * 525960)); down.set(1, fmtMin(f * 43200)); down.set(2, fmtMin(f * 10080)); down.set(3, fmtMin(f * 1440));
    const budget = f * 43200;
    fits.textContent = budget >= 240 ? 'Room for a few long outages and plenty of risky launches.'
      : budget >= 40 ? 'About one slow rollback a month. Humans can respond, but not often.'
      : budget >= 4 ? 'Only fast automated rollback or failover fits. A person paged at night spends it just waking up.'
      : 'Less time than it takes to notice a problem. Only automation that never waits for a human can meet this, and it is very expensive.';
    const frac = used / budget, burn = frac / (day / 30);
    title.textContent = `Error budget at ${slo}% over 30 days: ${fmtMin(budget)}`;
    fill.style.width = Math.min(100, frac * 100) + '%';
    fill.style.background = frac >= 1 ? 'var(--bad)' : burn >= 1 ? 'var(--sun)' : 'var(--aqua)';
    pace.style.left = `calc(${(day / 30 * 100).toFixed(1)}% - 1px)`;
    barLbl.textContent = `Bar: budget used. Dark line: where an even pace would be on day ${day}.`;
    const tone = frac >= 1 ? 'bad' : burn >= 1 ? 'warn' : 'good';
    bst.set(0, Math.round(frac * 100) + '%', tone); bst.set(1, burn.toFixed(1) + 'x', tone); bst.set(2, fmtMin(Math.max(0, budget - used)), tone);
    if (frac >= 1) { verdict.textContent = 'Freeze releases? Yes. The budget is spent: only reliability fixes and urgent security patches ship until the window recovers.'; verdict.className = 'bad'; }
    else if (burn >= 1) { verdict.textContent = `Freeze releases? Not yet, but at this pace the budget runs out around day ${Math.max(day, Math.floor(day / frac))}. Slow down risky launches and fix what is burning it.`; verdict.className = 'warn'; }
    else { verdict.textContent = 'Freeze releases? No. Keep shipping. Unspent budget is not a prize; it means you could take more risk.'; verdict.className = 'good'; }
    chips.replaceChildren(...log.map(l => h('span', { class: 'chip bad' }, l)));
  }
  render();
  return {};
});

// ---------- trace: distributed trace waterfall ----------
register('trace', root => {
  const s = stage(root, { ratio: '16/11' });
  const ctl = row(root);
  const f = { slow: false, n1: false, retry: false, miss: false };
  const tgs = [['slow', 'Slow DB query'], ['n1', 'N+1 calls'], ['retry', 'Retry storm'], ['miss', 'Cache miss']]
    .map(([k, l]) => toggle(ctl, l, false, v => { f[k] = v; build(); }));
  button(ctl, 'Clear', () => { for (const k in f) f[k] = false; tgs.forEach(b => b.setAttribute('aria-pressed', 'false')); build(); });
  const st = stats(root, [['Total latency', '-'], ['Spans', '-'], ['DB calls', '-'], ['Failed spans', '-']]);
  const read = caption(root, '');
  caption(root, 'What to notice: the gateway bar is what the user waits for. Pricing runs in parallel with catalog, so only the slower branch (the critical path, outlined) decides the total. Tap a row for details.');
  const COL = { gateway: C.blue, auth: C.violet, catalog: C.mint, pricing: C.pink, database: C.amber, cache: '#7dd3fc' };
  let rows = [], segs = [], end = 1, reveal = 0, sel = -1, culprit = -1, crit = [];
  function build() {
    rows = []; segs = [];
    const R = (svc, op, depth) => { rows.push({ svc, op, depth }); return rows.length - 1; };
    const S = (r, a, b, err) => segs.push({ r, a, b, err: !!err });
    const rG = R('gateway', 'GET /product/42', 0);
    const rA = R('auth', 'verify token', 1); S(rA, 2, 18);
    const rC = R('catalog', 'get product', 1);
    const rD = R('database', 'SELECT product', 2);
    const dbDur = f.slow ? 320 : 26; S(rD, 22, 22 + dbDur);
    let cEnd = 22 + dbDur, dbCalls = 1;
    if (f.n1) { const rN = R('database', 'SELECT review x12', 2); let t = cEnd + 1; for (let i = 0; i < 12; i++) { S(rN, t, t + (f.slow ? 22 : 9)); t += f.slow ? 23 : 10; } cEnd = t; dbCalls += 12; }
    S(rC, 20, cEnd + 2);
    const rP = R('pricing', 'quote price', 1);
    let t = 20;
    if (f.retry) { S(rP, t, t + 120, true); t += 145; S(rP, t, t + 120, true); t += 170; }
    const pStart = t;
    const rK = R('cache', f.miss ? 'GET rules (miss)' : 'GET rules (hit)', 2); S(rK, t + 1, t + 3); t += 3;
    if (f.miss) {
      const rM = R('database', 'SELECT rules', 2); const d = f.slow ? 260 : 48; S(rM, t + 1, t + 1 + d); t += 1 + d; dbCalls++;
      const rS = R('cache', 'SET rules', 2); S(rS, t + 1, t + 3); t += 3;
    }
    S(rP, pStart, t + 2);
    end = Math.max(cEnd + 2, t + 2) + 4; S(rG, 0, end);
    // critical path: the slower branch
    const catEnd = cEnd + 2, priEnd = t + 2;
    crit = catEnd >= priEnd ? rows.map((r, i) => i).filter(i => i === rC || (i > rC && i < rP)) : rows.map((r, i) => i).filter(i => i >= rP);
    // culprit: the row on the critical path with the most total time among leaves (and failed pricing attempts)
    let best = -1, bestT = 0;
    for (const i of crit) {
      const r = rows[i]; let tot = 0;
      for (const sg of segs) if (sg.r === i && (r.depth === 2 || sg.err)) tot += sg.b - sg.a;
      if (tot > bestT) { bestT = tot; best = i; }
    }
    culprit = end > 120 ? best : -1;
    reveal = 0; sel = -1;
    const fails = segs.filter(x => x.err).length;
    st.set(0, Math.round(end) + ' ms', end > 300 ? 'bad' : end > 120 ? 'warn' : 'good');
    st.set(1, String(segs.length)); st.set(2, String(dbCalls), dbCalls > 3 ? 'warn' : ''); st.set(3, String(fails), fails ? 'bad' : 'good');
    describe();
  }
  const rowTotal = i => segs.filter(x => x.r === i).reduce((a, x) => a + x.b - x.a, 0);
  function describe() {
    if (sel >= 0) {
      const r = rows[sel], ss = segs.filter(x => x.r === sel);
      const fails = ss.filter(x => x.err).length;
      read.textContent = `${r.svc}: ${r.op}. Starts at ${Math.round(Math.min(...ss.map(x => x.a)))} ms, ${ss.length > 1 ? ss.length + ' calls, ' : ''}${Math.round(rowTotal(sel))} ms of work${fails ? ', ' + fails + ' timed out' : ''}.`;
    } else if (culprit >= 0) {
      const r = rows[culprit];
      read.textContent = `Culprit: ${r.svc} "${r.op}" spends ${Math.round(rowTotal(culprit))} ms of the ${Math.round(end)} ms request.` +
        (f.retry && r.svc === 'pricing' ? ' Each timeout waits 120 ms, then retries, adding load to a service that is already struggling.' : f.n1 && /review/.test(r.op) ? ' Twelve small queries in a row: one query with a join or IN list would do.' : '');
    } else read.textContent = 'Healthy request: every span is short. Inject a problem and find it in the waterfall.';
  }
  s.onpointer = (type, x, y) => {
    if (type !== 'down') return;
    const L = lay(); const i = Math.floor((y - L.top) / L.rh);
    sel = (i >= 0 && i < rows.length && sel !== i) ? i : -1; describe();
  };
  function lay() {
    const W = s.w, H = s.h, top = 30, bottom = 12;
    const rh = Math.min(36, (H - top - bottom) / Math.max(1, rows.length));
    const lw = clamp(W * 0.34, 100, 180);
    return { W, H, top, rh, lw, x0: lw + 6, x1: W - 14 };
  }
  build();
  return {
    frame(dt) {
      reveal = Math.min(1, reveal + dt / 1.4);
      const ctx = s.ctx, L = lay(); s.clear();
      const sc = (L.x1 - L.x0) / end, X = ms => L.x0 + ms * sc;
      // ticks
      const step = [10, 20, 50, 100, 200, 500].find(v => end / v <= 5) || 500;
      for (let v = 0; v <= end; v += step) {
        line(ctx, X(v), L.top - 6, X(v), L.H - 8, { color: '#ffffff10' });
        text(ctx, String(v), X(v), 14, { size: 11, color: C.mute, weight: 500 });
      }
      text(ctx, 'ms', L.x0 - 8, 14, { size: 11, color: C.mute, align: 'right', weight: 500 });
      const now = end * reveal;
      rows.forEach((r, i) => {
        const y = L.top + i * L.rh, cy = y + L.rh / 2;
        if (i === sel) box(ctx, 2, y + 1, L.W - 4, L.rh - 2, { fill: '#ffffff0d', stroke: null, r: 6 });
        if (crit.includes(i)) box(ctx, 2, y + 1, 4, L.rh - 2, { fill: C.amber, stroke: null, r: 2 });
        const ind = 10 + r.depth * 9, two = L.rh >= 26;
        text(ctx, r.svc, ind, two ? cy - 6 : cy, { size: 11, color: COL[r.svc], align: 'left', weight: 700 });
        if (two) { ctx.font = '500 11px Inter,system-ui,sans-serif'; text(ctx, fitText(ctx, r.op, L.lw - ind - 4), ind, cy + 7, { size: 11, color: C.mute, align: 'left', weight: 500 }); }
        const bh = Math.max(5, Math.min(12, L.rh * 0.42));
        for (const sg of segs) if (sg.r === i && sg.a < now) {
          const a = X(sg.a), b = X(Math.min(sg.b, now)), w = Math.max(2, b - a);
          box(ctx, a, cy - bh / 2, w, bh, { fill: sg.err ? C.coral : COL[r.svc], stroke: i === culprit && reveal >= 1 ? '#ffffff' : null, r: 3, lw: 1.5 });
        }
        if (reveal >= 1) {
          const ss = segs.filter(x => x.r === i), bEnd = X(Math.max(...ss.map(x => x.b)));
          const lab = Math.round(ss.length > 1 && r.depth > 0 ? rowTotal(i) : Math.max(...ss.map(x => x.b)) - Math.min(...ss.map(x => x.a))) + ' ms';
          if (bEnd + 46 < L.W) text(ctx, lab, bEnd + 5, cy, { size: 11, color: i === culprit ? C.amber : C.ink, align: 'left', weight: 600 });
        }
      });
      if (reveal < 1) line(ctx, X(now), L.top - 4, X(now), L.H - 8, { color: C.amber, lw: 1.5 });
    },
    dispose() { s.dispose(); }
  };
});

// ---------- tail: latency histogram, percentiles, fan-out, hedging ----------
register('tail', root => {
  const s = stage(root, { ratio: '16/10' });
  const info = hud(s, '');
  const ctl = row(root);
  const FAN = [1, 2, 5, 10, 20, 50, 100];
  const fx = v => clamp(Math.round(+v || 0), 0, FAN.length - 1);
  let k = 1, hedge = false;
  range(ctl, 'Fan-out', { min: 0, max: 6, value: 0, fmt: v => FAN[fx(v)] + (FAN[fx(v)] === 1 ? ' backend' : ' backends') }, v => { k = FAN[fx(v)]; compute(); });
  toggle(ctl, 'Hedged requests', false, v => { hedge = v; compute(); });
  button(ctl, 'Resample', () => compute());
  const st = stats(root, [['p50', '-'], ['p95', '-'], ['p99', '-'], ['Average', '-']]);
  const note = caption(root, '');
  caption(root, 'What to notice: one backend is fast 98% of the time. Wait for 20 or 100 of them and the slow 2% shows up in almost every page. Hedging pulls the tail back for a few percent of extra calls.');
  const gauss = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); };
  const one = () => Math.random() < 0.02 ? 150 + Math.random() * 850 : Math.exp(Math.log(28) + 0.35 * gauss());
  const ref = Array.from({ length: 20000 }, one).sort((a, b) => a - b);
  const HEDGE = pct(ref, 0.95);
  const LO = Math.log10(10), HI = Math.log10(1500), NB = 46;
  let bins = new Array(NB).fill(0), target = new Array(NB).fill(0), P = { p50: 0, p95: 0, p99: 0, avg: 0 };
  function compute() {
    const N = 2500; const out = new Array(N); let hedges = 0, calls = 0;
    for (let i = 0; i < N; i++) {
      let m = 0;
      for (let j = 0; j < k; j++) {
        let a = one(); calls++;
        if (hedge && a > HEDGE) { hedges++; a = Math.min(a, HEDGE + one()); }
        if (a > m) m = a;
      }
      out[i] = m;
    }
    out.sort((a, b) => a - b);
    P = { p50: pct(out, 0.5), p95: pct(out, 0.95), p99: pct(out, 0.99), avg: out.reduce((a, b) => a + b, 0) / N };
    const cnt = new Array(NB).fill(0);
    for (const v of out) { const b = Math.floor((Math.log10(clamp(v, 10, 1499)) - LO) / (HI - LO) * NB); cnt[clamp(b, 0, NB - 1)]++; }
    const mx = Math.max(1, ...cnt); target = cnt.map(c => c / mx);
    const tone = v => v > 300 ? 'bad' : v > 100 ? 'warn' : 'good';
    st.set(0, Math.round(P.p50) + ' ms', tone(P.p50)); st.set(1, Math.round(P.p95) + ' ms', tone(P.p95)); st.set(2, Math.round(P.p99) + ' ms', tone(P.p99)); st.set(3, Math.round(P.avg) + ' ms', tone(P.avg));
    const pSlow = (1 - Math.pow(0.98, k)) * 100;
    note.textContent = `Chance a page touches at least one slow backend: ${pSlow < 10 ? pSlow.toFixed(1) : Math.round(pSlow)}%.` + (hedge ? ` Hedging sent a second copy for ${(hedges / Math.max(1, calls) * 100).toFixed(1)}% of calls (after ${Math.round(HEDGE)} ms).` : '');
    info.textContent = `fan-out ${k}${hedge ? ', hedged' : ''}`;
  }
  compute();
  return {
    frame(dt) {
      for (let i = 0; i < NB; i++) bins[i] = lerp(bins[i], target[i], Math.min(1, dt * 6));
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const x0 = 14, x1 = W - 14, top = 98, base = H - 30;
      const X = v => x0 + (Math.log10(clamp(v, 10, 1500)) - LO) / (HI - LO) * (x1 - x0);
      const bw = (x1 - x0) / NB;
      for (let i = 0; i < NB; i++) {
        const hgt = bins[i] * (base - top), xm = x0 + (i + 0.5) * bw;
        const v = Math.pow(10, LO + (i + 0.5) / NB * (HI - LO));
        box(ctx, x0 + i * bw + 1, base - hgt, Math.max(1, bw - 2), hgt, { fill: v > P.p99 ? C.coral : v > P.p95 ? C.amber : C.blue, stroke: null, r: 2 });
        void xm;
      }
      line(ctx, x0, base, x1, base, { color: C.line });
      for (const v of [10, 30, 100, 300, 1000]) { line(ctx, X(v), base, X(v), base + 4, { color: C.mute }); text(ctx, v + (v === 1000 ? ' ms' : ''), X(v), base + 15, { size: 11, color: C.mute, weight: 500 }); }
      const marks = [['p50', P.p50, C.mint], ['avg', P.avg, C.violet], ['p95', P.p95, C.amber], ['p99', P.p99, C.coral]];
      marks.forEach(([n, v, c], i) => {
        const x = X(v), y = 47 + i * 13;
        line(ctx, x, y + 6, x, base, { color: c, lw: 1.5, dash: [4, 4] });
        const right = x > W - 70;
        text(ctx, `${n} ${Math.round(v)}`, right ? x - 4 : x + 4, y, { size: 11, color: c, align: right ? 'right' : 'left', weight: 700 });
      });
    },
    dispose() { s.dispose(); }
  };
});

// ---------- lb: load balancing with a slow server, health checks, load shedding ----------
register('lb', root => {
  const s = stage(root, { ratio: '16/11' });
  const info = hud(s, '');
  const c1 = row(root), c2 = row(root);
  let algo = 'rr';
  const NAMES = { rr: 'round robin', lc: 'least connections', w: 'weighted 3:3:3:1' };
  seg(c1, [['rr', 'Round robin'], ['lc', 'Least conn.'], ['w', 'Weighted']], 'rr', v => { algo = v; });
  let load = 0.7;
  range(c1, 'Traffic', { min: 30, max: 130, step: 5, value: 70, fmt: v => Math.round(+v || 0) + '% of capacity' }, v => { load = clamp(+v || 70, 30, 130) / 100; });
  let hc = true, shed = false;
  toggle(c2, 'Health checks', true, v => { hc = v; });
  toggle(c2, 'Load shedding', false, v => { shed = v; });
  const kill = button(c2, 'Kill server 2', () => {
    const v = srv[1]; v.up = !v.up; v.downFor = 0; v.flash = 1;
    if (!v.up) { for (const r of v.q) fail(r, 'err'); if (v.busy) fail(v.busy, 'err'); v.q = []; v.busy = null; }
    kill.textContent = v.up ? 'Kill server 2' : 'Revive server 2';
  });
  button(c2, 'Reset', () => reset());
  const st = stats(root, [['p99 latency', '-'], ['Average', '-'], ['Failed', '-'], ['Shed (fast 503)', '-']]);
  caption(root, 'What to notice: server 4 is three times slower. Round robin still gives it a quarter of the traffic, so its queue explodes and p99 hits the timeout. Least connections notices. Kill a server with health checks off and watch requests vanish into it.');
  const MU = [3, 3, 3, 1], WT = [3, 3, 3, 1];
  let srv, reqs, acc, now, rrI, cur, events, lat;
  function reset() {
    srv = MU.map((mu, i) => ({ mu, i, up: true, downFor: 0, q: [], busy: null, flash: 0, inflight: 0 }));
    reqs = []; acc = 0; now = 0; rrI = 0; cur = [0, 0, 0, 0]; events = []; lat = [];
    if (kill) kill.textContent = 'Kill server 2';
  }
  const known = v => v.up || !hc || v.downFor < 1.0; // LB still thinks it is up
  function pick() {
    const c = srv.filter(known); if (!c.length) return null;
    if (algo === 'rr') { rrI = (rrI + 1) % c.length; return c[rrI]; }
    if (algo === 'lc') { let b = null, bv = 1e9; for (const v of c) { const n = v.q.length + (v.busy ? 1 : 0) + v.inflight + Math.random() * 0.1; if (n < bv) { bv = n; b = v; } } return b; }
    let tot = 0, best = null; for (const v of c) { cur[v.i] += WT[v.i]; tot += WT[v.i]; if (!best || cur[v.i] > cur[best.i]) best = v; } cur[best.i] -= tot; return best;
  }
  function fail(r, kind) { r.ph = 4; r.kind = kind; r.fade = 0; events.push([now, kind]); }
  const svc = mu => -Math.log(1 - Math.random()) / mu;
  reset();
  function L() {
    const W = s.w, H = s.h;
    const lb = { x: W * 0.27, y: H * 0.52, w: Math.min(96, W * 0.2), h: 40 };
    const bw = Math.min(124, W * 0.3), bh = Math.min(48, H * 0.15), bx = W * 0.62;
    const boxes = srv.map((v, i) => ({ x: bx, y: H * 0.2 + i * (H * 0.7 / 3) - bh / 2, w: bw, h: bh }));
    return { W, H, lb, boxes, cx: W * 0.06 };
  }
  return {
    frame(dt) {
      dt = Math.min(dt, 0.05); now += dt;
      const G = L();
      acc += load * 10 * dt;
      while (acc >= 1) { acc--; if (reqs.length < 600) reqs.push({ ph: 0, p: 0, t0: now, y0: G.H * 0.52 + rnd(-50, 50), s: null }); }
      for (const v of srv) { v.flash = Math.max(0, v.flash - dt * 2); if (!v.up) v.downFor += dt; v.inflight = 0; }
      for (const r of reqs) if (r.ph === 1 && r.s) r.s.inflight++;
      for (const r of reqs) {
        if (r.ph === 0) { r.p += dt / 0.25; if (r.p >= 1) { const v = pick(); if (!v) { fail(r, 'err'); continue; } r.s = v; r.ph = 1; r.p = 0; } }
        else if (r.ph === 1) {
          r.p += dt / 0.3;
          if (r.p >= 1) {
            const v = r.s;
            if (!v.up) fail(r, 'err');
            else if (shed && v.q.length >= 4) fail(r, 'shed');
            else if (v.q.length >= 40) fail(r, 'err');
            else { r.ph = 2; v.q.push(r); }
          }
        } else if (r.ph === 3) { r.p += dt / 0.35; if (r.p >= 1) r.done = true; }
        else if (r.ph === 4) { r.fade += dt; if (r.fade > 0.7) r.done = true; }
      }
      for (const v of srv) {
        if (!v.up) continue;
        // timeouts for waiting requests
        v.q = v.q.filter(r => { if (now - r.t0 > 5) { fail(r, 'err'); return false; } return true; });
        if (!v.busy && v.q.length) { v.busy = v.q.shift(); v.busy.rem = svc(v.mu); }
        if (v.busy) { v.busy.rem -= dt; if (v.busy.rem <= 0) { const r = v.busy; r.ph = 3; r.p = 0; lat.push([now, now - r.t0]); events.push([now, 'ok']); v.busy = null; } }
      }
      reqs = reqs.filter(r => !r.done);
      events = events.filter(e => now - e[0] < 6); if (events.length > 3000) events.splice(0, events.length - 3000);
      lat = lat.filter(e => now - e[0] < 6); if (lat.length > 2000) lat.splice(0, lat.length - 2000);
      // draw
      const ctx = s.ctx; s.clear();
      const { lb, boxes, cx, W, H } = G;
      for (let i = 0; i < 6; i++) dot(ctx, cx + Math.sin(i * 1.7) * 6, H * 0.52 + (i - 2.5) * 16, 5, C.blue);
      text(ctx, 'clients', cx + 2, H * 0.52 + 62, { size: 11, color: C.mute });
      boxes.forEach((b, i) => line(ctx, lb.x + lb.w / 2, lb.y, b.x, b.y + b.h / 2, { color: known(srv[i]) ? C.line : '#1b2d55', dash: [4, 5] }));
      box(ctx, lb.x - lb.w / 2, lb.y - lb.h / 2, lb.w, lb.h, { fill: '#1a2c58', stroke: C.violet });
      text(ctx, 'balancer', lb.x, lb.y, { size: 12 });
      boxes.forEach((b, i) => {
        const v = srv[i], qn = v.q.length;
        const hot = v.up && qn > 6;
        box(ctx, b.x, b.y, b.w, b.h, { fill: !v.up ? '#3a1520' : hot ? '#4a3510' : '#12304a', stroke: !v.up ? C.coral : hot ? C.amber : C.mint, lw: 1.5 + v.flash * 3 });
        const two = b.h >= 38;
        const name = `S${i + 1} ${v.mu < 2 ? 'slow' : 'fast'}`;
        text(ctx, !v.up ? `S${i + 1} down` : name, b.x + 8, b.y + (two ? b.h / 2 - 8 : b.h / 2), { size: 12, align: 'left', color: v.up ? C.ink : C.coral });
        if (two) text(ctx, !v.up ? (known(v) ? 'still routed' : 'removed') : `queue ${qn}`, b.x + 8, b.y + b.h / 2 + 9, { size: 11, align: 'left', weight: 500, color: !v.up ? (known(v) ? C.coral : C.mute) : hot ? C.amber : C.mute });
        if (v.busy) dot(ctx, b.x + b.w - 12, b.y + b.h / 2, 5, C.mint);
        const cap = W < 420 ? 5 : 8, shown = Math.min(cap, qn);
        for (let k = 0; k < shown; k++) box(ctx, b.x - 10 - k * 9, b.y + b.h / 2 - 3.5, 7, 7, { fill: qn > 6 ? C.amber : C.mint, stroke: null, r: 2 });
        if (qn > cap) text(ctx, '+' + (qn - cap), b.x - 10 - cap * 9 - 2, b.y + b.h / 2, { size: 11, align: 'right', color: C.amber });
      });
      for (const r of reqs) {
        let x, y, col = C.mint, rad = 3.2, a = 1;
        if (r.ph === 0) { x = lerp(cx + 10, lb.x - lb.w / 2, r.p); y = lerp(r.y0, lb.y, r.p); col = C.blue; }
        else if (r.ph === 1) { const b = boxes[r.s.i]; x = lerp(lb.x + lb.w / 2, b.x - 4, r.p); y = lerp(lb.y, b.y + b.h / 2, r.p); }
        else if (r.ph === 2) continue;
        else if (r.ph === 3) { const b = boxes[r.s.i]; x = lerp(b.x + b.w, W + 8, r.p); y = b.y + b.h / 2; col = C.mint; }
        else { const b = r.s ? boxes[r.s.i] : lb; x = (r.s ? b.x - 6 : lb.x) - (r.kind === 'shed' ? r.fade * 40 : 0); y = r.s ? b.y + b.h / 2 + (r.kind === 'shed' ? -8 : 8) : lb.y; col = r.kind === 'shed' ? C.amber : C.coral; rad = 4.5; a = Math.max(0, 1 - r.fade / 0.7); }
        ctx.globalAlpha = a; dot(ctx, x, y, rad, col); ctx.globalAlpha = 1;
      }
      // stats (over last ~6 s)
      const ls = lat.map(e => e[1]).sort((a, b) => a - b);
      const okN = events.filter(e => e[1] === 'ok').length, errN = events.filter(e => e[1] === 'err').length, shN = events.filter(e => e[1] === 'shed').length, tot = Math.max(1, okN + errN + shN);
      const p99 = pct(ls, 0.99) * 1000, avg = ls.length ? ls.reduce((a, b) => a + b, 0) / ls.length * 1000 : 0;
      const fm = v => v >= 1000 ? (v / 1000).toFixed(1) + ' s' : Math.round(v) + ' ms';
      if (Math.floor(now * 4) !== Math.floor((now - dt) * 4)) {
        st.set(0, ls.length ? fm(p99) : '-', p99 > 2000 ? 'bad' : p99 > 1000 ? 'warn' : 'good');
        st.set(1, ls.length ? fm(avg) : '-', avg > 1000 ? 'bad' : avg > 600 ? 'warn' : 'good');
        st.set(2, Math.round(errN / tot * 100) + '%', errN ? 'bad' : 'good');
        st.set(3, Math.round(shN / tot * 100) + '%', shN ? 'warn' : '');
      }
      info.textContent = `${NAMES[algo]}\n${(load * 10).toFixed(1)} req/s in`;
    },
    dispose() { s.dispose(); }
  };
});

// ---------- incident: choose-your-path incident ----------
register('incident', root => {
  const TRAFFIC = 500; // checkouts per minute
  const BUDGET = 43.2; // minutes of full outage allowed per 30 days at 99.9%
  let S;
  const scene = h('div', { class: 'panel' });
  const opts = h('div', { class: 'ctrl', style: 'flex-direction:column;align-items:stretch' });
  root.append(scene, opts);
  const st = stats(root, [['Elapsed', '0 min'], ['Error rate', '6%'], ['Failed checkouts', '0'], ['Budget used', '0%']]);
  const ctl = row(root);
  button(ctl, 'Restart', () => start());
  caption(root, 'What to notice: the fastest path to safety is usually undoing the last change. Understanding comes after users are safe.');
  const adv = (min, err) => { S.impact += min * (S.err + err) / 2; S.t += min; S.err = err; if (err < 0.01 && S.ttm == null) S.ttm = S.t; };
  const say = m => S.log.push([S.t, m]);
  const NODES = {
    start: {
      text: () => '02:14. Your phone buzzes: checkout error rate is 6% and climbing (the SLO is 99.9% success). A deploy of checkout v2.31 went out 20 minutes ago. You are on call.',
      opts: [
        ['Acknowledge, declare an incident and take the incident commander role', () => { adv(3, 0.08); S.declared = true; say('Alert acknowledged, incident declared, IC assigned'); return 'mitigate'; }],
        ['Wait 15 minutes to see if it clears by itself', () => { adv(15, 0.18); S.waited = true; say('Alert left alone for 15 minutes; it did not clear'); return 'mitigate'; }],
        ['Open the v2.31 diff and look for the bug', () => { adv(12, 0.14); S.dug = true; say('12 minutes reading the diff, no clear cause'); return 'mitigate'; }]
      ]
    },
    mitigate: {
      text: () => `Error rate is now ${Math.round(S.err * 100)}%. Failed checkouts are piling up. The deploy is the only recent change.`,
      opts: [
        ['Roll back to v2.30', () => { adv(6, 0.003); S.rolled = true; say('Rolled back to v2.30; errors back to normal'); return 'comms'; }],
        ['Debug live: add logging and redeploy', () => { adv(25, 0.22); S.live = true; say('Live debugging: two extra deploys, still failing'); return 'mitigate2'; }],
        ['Page the checkout team for help', () => { adv(8, Math.min(0.3, S.err + 0.02)); S.paged = true; say('Checkout team paged; they ask to roll back first'); return 'mitigate2'; }]
      ]
    },
    mitigate2: {
      text: () => `Still ${Math.round(S.err * 100)}% errors. ${S.paged ? 'The checkout owner has joined and asks: "Can we roll back first and debug after?"' : 'The extra logging shows a null price on some carts, but no fix yet.'}`,
      opts: [
        ['Roll back now', () => { adv(6, 0.003); S.rolled = true; say('Rolled back to v2.30; errors back to normal'); return 'comms'; }],
        ['Keep debugging, we are close', () => { adv(20, 0.25); say('20 more minutes debugging, then rolled back anyway'); adv(6, 0.003); S.rolled = true; S.stubborn = true; return 'comms'; }]
      ]
    },
    comms: {
      text: () => 'Checkout works again. Support has 40 tickets, people are posting about it, and the status page has said "all systems operational" the whole time.',
      opts: [
        ['Post a status update and name a comms lead for follow-ups', () => { adv(3, S.err); S.comms = true; say('Status page updated; comms lead named'); return 'follow'; }],
        ['Skip it, the problem is fixed now', () => { S.comms = false; say('No status update posted'); return 'follow'; }]
      ]
    },
    follow: {
      text: () => 'Stable on v2.30. The bug is still in v2.31, and the team wants the v2.31 features out this week.',
      opts: [
        ['Reproduce in staging, fix with a test, ship tomorrow behind a canary', () => { S.fix = 'good'; say('Fix reproduced in staging, test added, canary planned'); return 'end'; }],
        ['Hot-fix and push straight to production tonight', () => { adv(10, 0.05); adv(5, 0.003); S.fix = 'hot'; say('Rushed hot-fix had a second bug; rolled back again'); return 'end'; }],
        ['Close the incident, no write-up needed', () => { S.fix = 'none'; say('Incident closed without a postmortem'); return 'end'; }]
      ]
    }
  };
  function start() { S = { node: 'start', t: 0, err: 0.06, impact: 0, log: [], ttm: null }; draw(); }
  function upd() {
    const fails = Math.round(S.impact * TRAFFIC), used = S.impact / BUDGET * 100;
    st.set(0, S.t + ' min', S.t > 45 ? 'bad' : S.t > 20 ? 'warn' : 'good');
    st.set(1, (S.err * 100).toFixed(S.err < 0.01 ? 1 : 0) + '%', S.err > 0.05 ? 'bad' : S.err > 0.01 ? 'warn' : 'good');
    st.set(2, fails.toLocaleString('en-US'), fails > 2000 ? 'bad' : fails > 500 ? 'warn' : 'good');
    st.set(3, Math.round(used) + '%', used >= 100 ? 'bad' : used > 40 ? 'warn' : 'good');
  }
  function draw() {
    upd();
    if (S.node === 'end') return post();
    const n = NODES[S.node];
    const steps = ['start', 'mitigate', 'mitigate2', 'comms', 'follow'];
    scene.replaceChildren(h('h4', {}, `Decision ${steps.indexOf(S.node) + 1}`), h('p', {}, n.text()));
    opts.replaceChildren(...n.opts.map(([l, fn]) => h('button', { type: 'button', style: 'text-align:left;padding:8px 14px;height:auto', onclick: () => { S.node = fn(); draw(); } }, l)));
  }
  function post() {
    const good = [], bad = [], acts = [];
    if (S.declared) good.push('Incident declared quickly with a clear commander.'); else bad.push(S.waited ? 'The alert waited 15 minutes while errors tripled.' : 'Time went into reading code before users were safe.');
    if (S.rolled && !S.live && !S.paged) good.push('Rolled back the recent change straight away.');
    if (S.live || S.stubborn) bad.push('Live debugging in production extended the outage.');
    if (S.paged) good.push('Asked for help instead of struggling alone.');
    if (S.comms) good.push('Users and support were told what was happening.'); else bad.push('Users heard nothing; the status page stayed green.');
    if (S.fix === 'hot') bad.push('A rushed hot-fix caused a second incident.');
    if (S.fix === 'good') good.push('The real fix got a test and a canary.');
    acts.push('Add automatic canary analysis that halts a rollout when error rate rises.');
    acts.push('Make rollback a single, practised command and put it first in the runbook.');
    if (!S.comms) acts.push('Add "update the status page" to the incident checklist, with an owner.');
    if (S.waited) acts.push('Agree severity rules so a rising error rate is never left to see if it clears.');
    if (S.fix === 'none') acts.push('Write the postmortem anyway: without it the same bug class returns.');
    if (S.fix === 'hot') acts.push('No production deploys outside the pipeline, even during incidents.');
    const fails = Math.round(S.impact * TRAFFIC);
    scene.replaceChildren(
      h('h4', {}, 'Postmortem (blameless)'),
      h('p', {}, `Impact: about ${fails.toLocaleString('en-US')} failed checkouts over ${S.t} minutes; time to mitigate ${S.ttm != null ? S.ttm + ' min' : 'n/a'}; ${Math.round(S.impact / BUDGET * 100)}% of the monthly error budget.`),
      h('p', {}, [h('b', {}, 'Timeline: '), S.log.map(([t, m]) => `+${t} min ${m}`).join('; ') + '.']),
      h('p', { class: 'good' }, [h('b', {}, 'Went well: '), good.length ? good.join(' ') : 'The system was restored in the end.']),
      h('p', { class: 'bad' }, [h('b', {}, 'To improve: '), bad.length ? bad.join(' ') : 'Very little. Keep doing this.']),
      h('p', {}, [h('b', {}, 'Action items (each gets an owner and a date): '), acts.join(' ')])
    );
    opts.replaceChildren(h('p', { class: 'caption' }, 'Notice the postmortem talks about systems and checklists, not about who made the bad deploy. Press Restart to try another path.'));
  }
  start();
  return {};
});

// ---------- rporto: disaster recovery timeline ----------
register('rporto', root => {
  const s = stage(root, { ratio: '16/10' });
  const c1 = row(root), c2 = row(root), c3 = row(root);
  let dis = 'region', freq = 24, strat = 'restore', tested = false, T = 0;
  seg(c1, [['region', 'Region outage'], ['delete', 'Bad delete']], 'region', v => { dis = v; calc(); T = 0; });
  seg(c2, [[24, 'Daily'], [6, 'Every 6 h'], [1, 'Hourly'], [0, 'Continuous']], 24, v => { freq = v; calc(); T = 0; });
  seg(c3, [['restore', 'Restore backup'], ['warm', 'Warm standby'], ['active', 'Active-active']], 'restore', v => { strat = v; calc(); T = 0; });
  const c4 = row(root);
  toggle(c4, 'Restores tested', false, v => { tested = v; calc(); T = 0; });
  button(c4, 'Replay', () => { T = 0; });
  const st = stats(root, [['Data lost (RPO)', '-'], ['Downtime (RTO)', '-'], ['Relative cost', '-']]);
  const verdict = caption(root, '');
  caption(root, 'Rough illustration, not a benchmark. Backup and replication choices set the data lost; the recovery strategy sets the downtime; cost climbs with both.');
  const D = 14.6, SPAN = 28;
  let R = {};
  function calc() {
    const last = freq === 0 ? D - 1 / 60 : Math.floor(D / freq) * freq;
    let rpo, rto, note;
    if (dis === 'region') {
      if (strat === 'restore') { rpo = D - last; rto = 6; note = 'The whole region is gone; you rebuild elsewhere and restore the latest off-site backup.'; }
      else if (strat === 'warm') { rpo = 1 / 60; rto = 0.5; note = 'The standby region already has the data (about a minute behind) and scales up.'; }
      else { rpo = 5 / 3600; rto = 2 / 60; note = 'Traffic simply shifts to the other region, which was already serving users.'; }
    } else {
      rpo = D - last; rto = 3;
      note = strat === 'restore' ? 'A migration deletes a table. Only a point-in-time backup can bring it back.' : `The delete replicated to the ${strat === 'warm' ? 'standby' : 'other region'} within seconds, so it did not help. Only backups can undo a mistake.`;
    }
    let broke = false;
    if (!tested) {
      broke = true;
      if (dis === 'region' && strat !== 'restore') { rto += strat === 'warm' ? 3 : 1; note += strat === 'warm' ? ' But the failover runbook had never been run and took hours to get working.' : ' But the surviving region had never taken full load and struggled for an hour.'; }
      else { rto += 4; rpo += freq || 1; note += ' But the newest backup was corrupt (nobody had tried restoring it), so you fell back to the one before.'; }
    }
    const cost = 1 + ({ 24: 0.03, 6: 0.05, 1: 0.08, 0: 0.12 })[freq] + ({ restore: 0, warm: 0.4, active: 1.1 })[strat] + (tested ? 0.05 : 0);
    R = { last, rpo, rto, note, cost, broke };
    st.set(0, fmtH(rpo), rpo > 4 ? 'bad' : rpo > 0.5 ? 'warn' : 'good');
    st.set(1, fmtH(rto), rto > 4 ? 'bad' : rto > 0.5 ? 'warn' : 'good');
    st.set(2, cost.toFixed(2) + 'x', cost > 1.8 ? 'warn' : '');
    verdict.textContent = note;
  }
  calc();
  return {
    frame(dt) {
      T = Math.min(SPAN, T + dt * SPAN / 4.5);
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const x0 = 14, x1 = W - 14, X = t => x0 + clamp(t, 0, SPAN) / SPAN * (x1 - x0);
      const yS = H * 0.3, yB = H * 0.53, yR = H * 0.74, bh = Math.max(12, H * 0.07);
      const hasStandby = strat !== 'restore';
      text(ctx, 'Service', x0, yS - bh / 2 - 10, { size: 11, color: C.mute, align: 'left', weight: 600 });
      text(ctx, 'Backups', x0, yB - bh / 2 - 10, { size: 11, color: C.mute, align: 'left', weight: 600 });
      if (hasStandby) text(ctx, strat === 'warm' ? 'Standby region (small)' : 'Second region (full)', x0, yR - bh / 2 - 10, { size: 11, color: C.mute, align: 'left', weight: 600 });
      // service bar
      const up1 = Math.min(T, D), back = D + R.rto;
      box(ctx, X(0), yS - bh / 2, X(up1) - X(0), bh, { fill: '#1f5a4a', stroke: null, r: 4 });
      if (T > D) box(ctx, X(D), yS - bh / 2, Math.max(2, X(Math.min(T, back)) - X(D)), bh, { fill: C.coral, stroke: null, r: 2 });
      if (T > back) box(ctx, X(back), yS - bh / 2, X(T) - X(back), bh, { fill: '#1f5a4a', stroke: null, r: 4 });
      // backups
      if (freq === 0) box(ctx, X(0), yB - 3, X(Math.min(T, D)) - X(0), 6, { fill: C.blue, stroke: null, r: 3 });
      else for (let b = 0; b <= SPAN; b += freq) {
        if (b > T || (b > D && b < back)) continue;
        const bad = R.broke && Math.abs(b - R.last) < 1e-6 && (dis === 'delete' || strat === 'restore');
        box(ctx, X(b) - 3, yB - bh / 2, 6, bh, { fill: bad ? C.coral : C.blue, stroke: null, r: 2 });
        if (bad && T > D) { line(ctx, X(b) - 7, yB - 9, X(b) + 7, yB + 9, { color: C.coral, lw: 2 }); line(ctx, X(b) + 7, yB - 9, X(b) - 7, yB + 9, { color: C.coral, lw: 2 }); }
      }
      // standby
      if (hasStandby) {
        const hh = strat === 'warm' ? bh * 0.5 : bh;
        box(ctx, X(0), yR - hh / 2, X(T) - X(0), hh, { fill: strat === 'warm' ? '#2a3f6e' : '#1f5a4a', stroke: null, r: 3 });
        for (let t = 1; t < Math.min(T, D); t += 2.5) arrow(ctx, X(t), yS + bh / 2 + 3, X(t + 0.3), yR - hh / 2 - 3, { color: '#ffffff30', head: 5 });
        if (dis === 'delete' && T > D) text(ctx, 'delete copied here too', X(D) + 4, yR, { size: 11, color: C.coral, align: 'left' });
      }
      // disaster + bands
      if (T > D) {
        const restoreAt = D - R.rpo;
        const lx = X(restoreAt), w = Math.max(3, X(D) - lx);
        ctx.fillStyle = '#ffb54733'; ctx.fillRect(lx, yS - bh / 2 - 4, w, yB - yS + bh + 8);
        line(ctx, lx, yS - bh / 2 - 4, lx, yB + bh / 2 + 4, { color: C.amber, lw: 1.5 });
        line(ctx, X(D), 22, X(D), H - 30, { color: C.coral, lw: 2 });
        text(ctx, 'disaster 14:36', X(D), 14, { size: 11, color: C.coral, weight: 700 });
        text(ctx, 'lost ' + fmtH(R.rpo), X(D) - 5, yS - bh / 2 - 22, { size: 11, color: C.amber, align: 'right', weight: 700 });
        if (T > D + 0.5 || T >= SPAN) text(ctx, 'down ' + fmtH(R.rto), X(D) + 5, yS - bh / 2 - 22, { size: 11, color: C.coral, align: 'left', weight: 700 });
      }
      // axis
      const ay = H - 18;
      line(ctx, x0, ay - 8, x1, ay - 8, { color: C.line });
      const ticks = W < 420 ? [0, 8, 16, 24] : [0, 4, 8, 12, 16, 20, 24, 28];
      for (const t of ticks) { line(ctx, X(t), ay - 11, X(t), ay - 5, { color: C.mute }); text(ctx, String(t % 24).padStart(2, '0') + ':00', X(t), ay + 3, { size: 11, color: C.mute, weight: 500, align: t === 0 ? 'left' : t === 28 ? 'right' : 'center' }); }
      line(ctx, X(T), 22, X(T), ay - 8, { color: '#ffffff55', lw: 1 });
    },
    dispose() { s.dispose(); }
  };
});
