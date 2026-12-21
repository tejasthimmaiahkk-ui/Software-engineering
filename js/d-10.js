import { register, stage, hud, row, button, seg, range, toggle, caption, stats, h, C, box, text, line, arrow, dot, rr, rnd, clamp, lerp } from './core.js';

const commas10 = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const fmtMin = m => m < 10 ? m.toFixed(1) + ' min' : Math.round(m) + ' min';

// ======================================================================
// branches: merge conflicts grow with branch lifetime and team size
// ======================================================================
register('branches', root => {
  const s = stage(root, { ratio: '16/10' });
  const info = hud(s, '');
  const ctl = row(root);
  let L = 5, team = 8;
  const rl = range(ctl, 'Branch lifetime', { min: 0.5, max: 30, step: 0.5, value: 5, fmt: v => v + (v === 1 ? ' day' : ' days') }, v => { L = v; pre.set(''); calc(); });
  const rt = range(ctl, 'Team size', { min: 2, max: 30, value: 8, fmt: v => v + ' devs' }, v => { team = v; calc(); });
  const ctl2 = row(root);
  const pre = seg(ctl2, [['1', 'Trunk-based (1 day)'], ['5', 'Feature branch (5 days)'], ['30', 'Long-lived (30 days)']], '5', v => { L = +v; rl.set(L); calc(); });
  const st = stats(root, [['Conflicts per merge', '-'], ['Merges per day', '-'], ['Merge pain per week', '-'], ['Work hidden from team', '-']]);
  caption(root, 'Illustrative model. Each arc is one developer\'s branch; the number where it rejoins main is the conflicts that merge hit. What to notice: doubling branch life more than doubles the pain, and a bigger team makes long branches much worse.');
  const E = (l, n) => 0.02 * (n - 1) * l * (1 + l / 10);
  function calc() {
    const e = E(L, team), merges = team / L, hrs = merges * 7 * e * 0.15 * (1 + L / 7);
    st.set(0, e < 10 ? e.toFixed(1) : String(Math.round(e)), e < 0.5 ? 'good' : e < 3 ? 'warn' : 'bad');
    st.set(1, merges < 10 ? merges.toFixed(1) : String(Math.round(merges)));
    st.set(2, (hrs < 10 ? hrs.toFixed(1) : Math.round(hrs)) + ' h', hrs < 4 ? 'good' : hrs < 15 ? 'warn' : 'bad');
    st.set(3, L + (L === 1 ? ' day' : ' days'), L <= 1 ? 'good' : L <= 5 ? 'warn' : 'bad');
  }
  calc();
  let now = 0, lanes = [], view = 14, laneCount = 0;
  const mk = (t0) => { const dur = L * rnd(0.6, 1.4); const e = E(dur, team); return { t0, t1: t0 + dur, c: Math.floor(e * rnd(0.5, 1.5) + Math.random()) }; };
  function build(m) {
    lanes = [];
    for (let i = 0; i < m; i++) { const b = mk(now - rnd(0, L)); lanes.push({ cur: b, past: [] }); }
    laneCount = m;
  }
  return {
    frame(dt) {
      const W = s.w, H = s.h, m = Math.min(team, W < 500 ? 6 : 10);
      if (m !== laneCount) build(m);
      view = lerp(view, clamp(L * 2.6, 10, 80), Math.min(1, dt * 2));
      now += dt * view / 9;
      for (const ln of lanes) {
        if (now >= ln.cur.t1) { ln.past.push(ln.cur); if (ln.past.length > 8) ln.past.shift(); ln.cur = mk(ln.cur.t1 + L * 0.08); }
      }
      const ctx = s.ctx; s.clear();
      const mainY = H * 0.5 + 8, xr = W * 0.93, ppd = (W * 0.86) / view, X = t => xr - (now - t) * ppd;
      const half = Math.ceil(m / 2), gap = Math.min(42, (H / 2 - 44) / half);
      const laneY = i => mainY + (i % 2 ? 1 : -1) * (Math.floor(i / 2) + 1) * gap;
      const cols = [C.amber, C.violet, C.pink, C.blue, C.mint];
      const drawB = (b, y, col, ongoing) => {
        const x0 = X(b.t0), x1 = ongoing ? Math.min(X(now), xr) : X(b.t1);
        if (x1 < -20) return;
        const k = Math.min(14, Math.max(2, (x1 - x0) / 4));
        ctx.beginPath(); ctx.moveTo(x0, mainY); ctx.quadraticCurveTo(x0 + k * 0.2, y, x0 + k, y); ctx.lineTo(Math.max(x0 + k, x1 - (ongoing ? 0 : k)), y);
        if (!ongoing) ctx.quadraticCurveTo(x1 - k * 0.2, y, x1, mainY);
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.globalAlpha = ongoing ? 1 : 0.55; ctx.stroke(); ctx.globalAlpha = 1;
        if (ongoing) dot(ctx, x1, y, 3.5, col);
      };
      line(ctx, 0, mainY, xr + 4, mainY, { color: C.blue, lw: 4 });
      text(ctx, 'main', 8, mainY - 11, { size: 11, color: C.blue, align: 'left' });
      lanes.forEach((ln, i) => { const y = laneY(i), col = cols[i % cols.length]; for (const b of ln.past) drawB(b, y, col, false); drawB(ln.cur, y, col, true); });
      // merge badges on main
      for (const ln of lanes) for (const b of ln.past) {
        const x = X(b.t1); if (x < -12) continue;
        if (b.c <= 0) { dot(ctx, x, mainY, 4, C.mint); continue; }
        const col = b.c <= 3 ? C.amber : C.coral, r = b.c > 9 ? 11 : 9;
        dot(ctx, x, mainY, r, col);
        text(ctx, b.c > 99 ? '99+' : String(b.c), x, mainY + 0.5, { size: b.c > 99 ? 9 : 11, color: '#1a1200', weight: 800 });
      }
      info.textContent = `day ${Math.floor(now)}  ·  showing ${m} of ${team} devs`;
    },
    dispose() { s.dispose(); }
  };
});

// ======================================================================
// pipeline: CI/CD stages as a timeline; plant a bug and see where it is caught
// ======================================================================
register('pipeline', root => {
  const s = stage(root, { ratio: '16/11' });
  const info = hud(s, 'r');
  const STG = [['Commit', 0.5], ['Build', 4], ['Unit tests', 3], ['Integration', 8], ['Security scan', 5], ['Package', 2], ['Staging', 6], ['Production', 10]];
  const WHAT = ['a lint error', 'a compile error', 'a logic bug', 'a wiring bug', 'a vulnerable library', 'a missing file', 'a bad staging config', 'a bug only real traffic hits'];
  const MAXT = STG.reduce((a, b) => a + b[1], 0);
  let par = false, cache = false, fault = 3, T = 0, status = 'run', hold = 0, endT = 0;
  const ctl = row(root);
  toggle(ctl, 'Run tests in parallel', false, v => { par = v; restart(); });
  toggle(ctl, 'Build cache', false, v => { cache = v; restart(); });
  button(ctl, 'Random fault', () => { fault = Math.floor(Math.random() * STG.length); restart(); });
  button(ctl, 'No fault', () => { fault = -1; restart(); });
  const st = stats(root, [['Feedback time', '-'], ['Full pipeline', '-'], ['Caught by', '-']]);
  caption(root, 'Tap a stage to plant a bug that only that stage can catch (illustrative durations). What to notice: the later the catch, the longer the wait, and a bug caught in production has already reached some users.');
  function sched() {
    const d = STG.map(x => x[1]); if (cache) d[1] = 1.5;
    const t = []; let c = 0;
    t[0] = [0, d[0]]; c = d[0]; t[1] = [c, c + d[1]]; c += d[1];
    if (par) { let e = c; for (const k of [2, 3, 4]) { t[k] = [c, c + d[k]]; e = Math.max(e, c + d[k]); } c = e; }
    else for (const k of [2, 3, 4]) { t[k] = [c, c + d[k]]; c += d[k]; }
    for (const k of [5, 6, 7]) { t[k] = [c, c + d[k]]; c += d[k]; }
    return t;
  }
  let sc = sched();
  function restart() {
    sc = sched(); T = 0; status = 'run'; hold = 0;
    const total = sc[7][1];
    st.set(0, fmtMin(fault >= 0 ? sc[fault][1] : total), fault >= 0 && sc[fault][1] < 10 ? 'good' : fault === 7 ? 'bad' : 'warn');
    st.set(1, fmtMin(total), total < 25 ? 'good' : 'warn');
    st.set(2, fault >= 0 ? STG[fault][0] : 'nothing to catch', fault === 7 ? 'bad' : fault >= 0 ? 'good' : '');
  }
  restart();
  const geo = () => { const W = s.w, H = s.h, top = 50, bot = H - 30, rh = (bot - top) / STG.length, lw = Math.min(124, W * 0.33); return { W, H, top, bot, rh, lw, x0: lw + 6, x1: W - 14 }; };
  s.onpointer = (type, x, y) => {
    if (type !== 'down') return;
    const g = geo(), k = Math.floor((y - g.top) / g.rh);
    if (k >= 0 && k < STG.length) { fault = fault === k ? -1 : k; restart(); }
  };
  return {
    frame(dt) {
      const total = sc[7][1];
      if (status === 'run') {
        T += dt * MAXT / 8;
        if (fault >= 0 && T >= sc[fault][1]) { T = sc[fault][1]; status = 'fail'; endT = T; }
        else if (T >= total) { T = total; status = 'ok'; endT = T; }
      } else { hold += dt; if (hold > 2.6) { T = 0; status = 'run'; hold = 0; } }
      const g = geo(), ctx = s.ctx; s.clear();
      const X = t => g.x0 + (g.x1 - g.x0) * t / MAXT;
      for (const tk of [0, 10, 20, 30]) { const x = X(tk); line(ctx, x, g.top - 4, x, g.bot, { color: C.grid }); text(ctx, tk + (tk ? '' : ' min'), x, g.bot + 14, { size: 11, color: C.mute, weight: 500, align: tk ? 'center' : 'left' }); }
      STG.forEach(([name], k) => {
        const y = g.top + k * g.rh, bh = Math.min(22, g.rh - 8), by = y + (g.rh - bh) / 2;
        const [a, b] = sc[k];
        const isF = k === fault;
        if (isF) dot(ctx, 9, y + g.rh / 2, 4, C.coral);
        text(ctx, name, 18, y + g.rh / 2, { size: 12, align: 'left', color: isF ? C.coral : C.ink, weight: isF ? 700 : 600 });
        const skipped = status === 'fail' && a >= endT - 1e-6 && k !== fault;
        box(ctx, X(a), by, Math.max(3, X(b) - X(a)), bh, { fill: '#16294f', stroke: skipped ? C.grey : C.line, r: 5, lw: 1 });
        if (T > a) {
          const f = Math.min(T, b), failed = status === 'fail' && isF;
          const col = failed ? C.coral : T >= b ? C.mint : C.amber;
          box(ctx, X(a), by, Math.max(3, X(f) - X(a)), bh, { fill: col, stroke: null, r: 5 });
        }
      });
      line(ctx, X(T), g.top - 6, X(T), g.bot, { color: status === 'fail' ? C.coral : C.ink, lw: 1.5, dash: [3, 3] });
      info.textContent = status === 'run' ? `running  ${T.toFixed(1)} min` : status === 'fail' ? `caught: ${WHAT[fault]}\nat ${STG[fault][0]}, ${fmtMin(endT)}` : `deployed in ${fmtMin(endT)}`;
    },
    dispose() { s.dispose(); }
  };
});

// ======================================================================
// deploy: ship a secretly bad release with different strategies
// ======================================================================
register('deploy', root => {
  const s = stage(root, { ratio: '16/10' });
  const status = h('p', { class: 'caption', style: 'font-weight:600;color:var(--ink);min-height:1.5em' });
  root.append(status);
  const ctl = row(root);
  let strat = 'rolling';
  seg(ctl, [['bigbang', 'Big bang'], ['rolling', 'Rolling'], ['canary', 'Canary'], ['bluegreen', 'Blue-green'], ['shadow', 'Shadow']], strat, v => { strat = v; reset(); });
  const ctl2 = row(root);
  button(ctl2, 'Ship good release', () => ship(false), { primary: true });
  button(ctl2, 'Ship bad release', () => ship(true));
  button(ctl2, 'Reset', () => reset());
  const st = stats(root, [['Requests failed', '0'], ['Time to detect', '-'], ['Release time', '-'], ['Spare capacity', '-']]);
  caption(root, 'The bad release fails most requests it serves, but nobody knows it is bad until monitoring sees the errors (with an alert delay of about a second). What to notice: canary and shadow limit the blast radius; blue-green makes rollback instant but needs a second fleet.');
  const NS = 12;
  let srv, dots, rel, simT, errs, mirror, failed, spawn;
  const twoFleets = () => strat === 'bluegreen' || strat === 'shadow';
  function reset() {
    srv = Array.from({ length: NS }, (_, i) => ({ ver: 1, state: twoFleets() && i >= 6 ? 'idle' : 'live', to: 1, after: 'live', p: 0, dur: 0.8, flash: 0 }));
    dots = []; rel = null; simT = 0; errs = []; mirror = false; failed = 0; spawn = 0;
    st.set(0, '0'); st.set(1, '-'); st.set(2, '-');
    st.set(3, twoFleets() ? '+100%' : strat === 'bigbang' ? 'none (downtime)' : 'none', twoFleets() ? 'warn' : strat === 'bigbang' ? 'bad' : 'good');
    status.textContent = 'Running version 1. Ship a release.';
  }
  const upd = (i, to, after, dur = 0.8) => { const v = srv[i]; v.state = 'upd'; v.to = to; v.after = after; v.p = 0; v.dur = dur; };
  const sw = toGreen => { for (let i = 0; i < NS; i++) srv[i].state = (i >= 6) === toGreen ? 'live' : 'idle'; };
  function ship(bad) {
    if (rel && !rel.done) return;
    reset(); // every release starts from a fleet on version 1
    rel = { bad, start: simT, plan: [], alertAt: -1, detected: false, done: false, rolled: false };
    const at = (dt, fn) => rel.plan.push({ t: simT + dt, fn });
    if (strat === 'bigbang') at(0, () => { for (let i = 0; i < NS; i++) upd(i, 2, 'live', 1.4); });
    if (strat === 'rolling') for (let i = 0; i < NS; i++) at(i * 0.7, () => upd(i, 2, 'live'));
    if (strat === 'canary') { at(0, () => upd(0, 2, 'live')); for (let i = 1; i < NS; i++) at(6 + (i - 1) * 0.45, () => upd(i, 2, 'live')); }
    if (strat === 'bluegreen' || strat === 'shadow') {
      at(0, () => { for (let i = 6; i < NS; i++) upd(i, 2, 'idle', 2.2); });
      if (strat === 'bluegreen') at(2.6, () => sw(true));
      else { at(2.6, () => { mirror = true; }); at(8.6, () => { mirror = false; sw(true); }); }
    }
    status.textContent = (bad ? 'Shipping version 2 (secretly broken)' : 'Shipping version 2') + ' with a ' + ({ bigbang: 'big bang', rolling: 'rolling', canary: 'canary', bluegreen: 'blue-green', shadow: 'shadow' })[strat] + ' deploy…';
    st.set(1, '-'); st.set(2, 'in progress');
  }
  function rollback() {
    rel.plan = []; rel.rolled = true;
    const at = (dt, fn) => rel.plan.push({ t: simT + dt, fn });
    if (strat === 'bigbang') for (let i = 0; i < NS; i++) upd(i, 1, 'live', 1.4);
    else if (strat === 'rolling' || strat === 'canary') {
      let k = 0;
      for (let i = 0; i < NS; i++) { const v = srv[i]; if (v.ver === 2 || (v.state === 'upd' && v.to === 2)) { if (v.state === 'upd') { v.to = 1; v.p = Math.min(v.p, 0.5); } else { const j = i; at(k++ * 0.5, () => upd(j, 1, 'live', 0.5)); } } }
    } else if (strat === 'bluegreen') sw(false);
    else { mirror = false; for (let i = 6; i < NS; i++) upd(i, 1, 'idle', 1); sw(false); }
    status.textContent = 'Alert fired: error rate too high. Rolling back…';
  }
  reset();
  const geo = () => {
    const W = s.w, H = s.h;
    const users = { x: W * 0.07, y0: H * 0.22, y1: H * 0.82 };
    const rw = Math.min(92, W * 0.18), router = { x: W * 0.28, y: H * 0.52, w: rw, h: 40 };
    const gx0 = W * 0.42, gx1 = W - 10, gy0 = 36, gy1 = H - 12, gap = 6, ggap = 10;
    const bw = (gx1 - gx0 - gap * 2 - ggap) / 4, bh = Math.min(56, (gy1 - gy0 - gap * 2) / 3);
    const pos = i => { const grp = i < 6 ? 0 : 1, j = i % 6, col = grp * 2 + (j % 2), rowi = Math.floor(j / 2); return { x: gx0 + col * (bw + gap) + (grp ? ggap - gap : 0), y: gy0 + rowi * (bh + gap) + ((gy1 - gy0) - (bh * 3 + gap * 2)) / 2, w: bw, h: bh }; };
    return { W, H, users, router, pos, gx0, gx1, bw, gap, ggap, gy0 };
  };
  const err = () => { errs.push(simT); };
  return {
    frame(dt) {
      simT += dt;
      const g = geo();
      // releases
      if (rel && !rel.done) {
        for (const p of rel.plan) if (!p.ran && simT >= p.t) { p.ran = true; p.fn(); }
        errs = errs.filter(t => simT - t < 3);
        if (rel.bad && rel.alertAt < 0 && !rel.detected && errs.length >= 3) rel.alertAt = simT + 1.0;
        if (rel.alertAt > 0 && !rel.detected && simT >= rel.alertAt) { rel.detected = true; rel.detT = simT - rel.start; st.set(1, rel.detT.toFixed(1) + ' s', rel.detT < 3 ? 'good' : 'warn'); rollback(); }
        const busy = srv.some(v => v.state === 'upd') || rel.plan.some(p => !p.ran) || mirror;
        const live = srv.filter(v => v.state === 'live');
        if (!busy) {
          if (rel.rolled) { rel.done = true; st.set(2, 'rolled back', 'warn'); status.textContent = `Rolled back to version 1. ${failed} requests failed${rel.detT ? ', alert after ' + rel.detT.toFixed(1) + ' s' : ''}.`; }
          else if (live.length && live.every(v => v.ver === 2)) {
            const tt = simT - rel.start;
            if (!rel.bad) { rel.done = true; st.set(2, tt.toFixed(1) + ' s', tt < 4 ? 'good' : 'warn'); status.textContent = `Version 2 is live everywhere after ${tt.toFixed(1)} s. ${failed} requests failed.`; }
            else if (!rel.finishedAt) { rel.finishedAt = tt; status.textContent = `Rollout finished after ${tt.toFixed(1)} s, before anyone noticed. Every user is on the broken version; waiting for the alert…`; }
          }
        }
      }
      for (const v of srv) { v.flash = Math.max(0, v.flash - dt * 3); if (v.state === 'upd') { v.p += dt / v.dur; if (v.p >= 1) { v.ver = v.to; v.state = v.after; } } }
      // requests
      spawn += dt * 16;
      while (spawn > 1) { spawn--; if (dots.length < 90) dots.push({ ph: 0, t: 0, y: rnd(g.users.y0, g.users.y1), sv: -1, fail: false, shadow: false, fade: 0 }); }
      const live = []; srv.forEach((v, i) => { if (v.state === 'live') live.push(i); });
      const idle2 = []; srv.forEach((v, i) => { if (v.state === 'idle' && v.ver === 2) idle2.push(i); });
      const bad = rel && rel.bad;
      for (const d of dots) {
        if (d.fade) { d.fade += dt; continue; }
        d.t += dt / 0.35;
        if (d.t >= 1) {
          d.t = 0; d.ph++;
          if (d.ph === 1 && !d.shadow) {
            if (!live.length) { d.fail = true; d.fade = 0.01; failed++; continue; }
            d.sv = live[Math.floor(Math.random() * live.length)];
            if (mirror && idle2.length && dots.length < 120) dots.push({ ph: 1, t: 0, shadow: true, sv: idle2[Math.floor(Math.random() * idle2.length)], fade: 0 });
          } else if (d.ph === 2) {
            const v = srv[d.sv];
            if (bad && v && v.ver === 2 && (d.shadow || v.state === 'live') && Math.random() < 0.7) { d.fail = true; v.flash = 1; err(); if (!d.shadow) failed++; }
            d.fade = 0.01;
          }
        }
      }
      dots = dots.filter(d => d.fade < 0.5);
      st.set(0, commas10(failed), failed ? 'bad' : 'good');
      // draw
      const ctx = s.ctx; s.clear();
      text(ctx, 'Users', g.users.x, 18, { size: 11, color: C.mute });
      for (let i = 0; i < 8; i++) dot(ctx, g.users.x, lerp(g.users.y0, g.users.y1, i / 7), 5, C.blue);
      const R = g.router;
      box(ctx, R.x - R.w / 2, R.y - R.h / 2, R.w, R.h, { fill: '#1a2c58', stroke: C.violet });
      text(ctx, R.w >= 84 ? 'Router' : 'LB', R.x, R.y, { size: 12 });
      if (twoFleets()) {
        const blueLive = srv[0].state === 'live';
        const p0 = g.pos(0), p6 = g.pos(6);
        text(ctx, 'Blue' + (blueLive ? ' · live' : ''), p0.x + g.bw + g.gap / 2, 18, { size: 11, color: blueLive ? C.ink : C.mute });
        text(ctx, 'Green' + (!blueLive ? ' · live' : ''), p6.x + g.bw + g.gap / 2, 18, { size: 11, color: !blueLive ? C.ink : C.mute });
      } else text(ctx, 'Servers', (g.gx0 + g.gx1) / 2, 18, { size: 11, color: C.mute });
      srv.forEach((v, i) => {
        const p = g.pos(i);
        if (v.state === 'live') line(ctx, R.x + R.w / 2, R.y, p.x, p.y + p.h / 2, { color: '#1b2d55' });
        ctx.globalAlpha = v.state === 'idle' ? 0.45 : 1;
        const stroke = v.flash > 0.05 ? C.coral : v.state === 'upd' ? C.amber : v.ver === 2 ? C.mint : C.blue;
        box(ctx, p.x, p.y, p.w, p.h, { fill: v.flash > 0.05 ? '#3a1520' : '#12304a', stroke, lw: 1.5 + v.flash * 2, r: 7 });
        text(ctx, v.state === 'upd' ? '…' : 'v' + v.ver, p.x + p.w / 2, p.y + p.h / 2 - (v.state === 'upd' ? 4 : 0), { size: 12 });
        if (v.state === 'upd') { ctx.fillStyle = '#ffffff22'; ctx.fillRect(p.x + 6, p.y + p.h - 10, p.w - 12, 4); ctx.fillStyle = C.amber; ctx.fillRect(p.x + 6, p.y + p.h - 10, (p.w - 12) * clamp(v.p, 0, 1), 4); }
        ctx.globalAlpha = 1;
      });
      for (const d of dots) {
        let x, y;
        if (d.ph === 0) { x = lerp(g.users.x + 8, R.x - R.w / 2, d.t); y = lerp(d.y, R.y, d.t); }
        else { const p = g.pos(Math.max(0, d.sv)); x = lerp(R.x + R.w / 2, p.x + p.w / 2, d.ph >= 2 ? 1 : d.t); y = lerp(R.y, p.y + p.h / 2, d.ph >= 2 ? 1 : d.t); if (d.sv < 0) { x = R.x; y = R.y; } }
        ctx.globalAlpha = d.fade ? Math.max(0, 1 - d.fade / 0.5) : 1;
        dot(ctx, x, y, d.fail ? 4.5 : 3, d.fail ? C.coral : d.shadow ? C.violet : C.mint);
        ctx.globalAlpha = 1;
      }
    },
    dispose() { s.dispose(); }
  };
});

// ======================================================================
// flags: who sees what, with percentage rollouts and a kill switch
// ======================================================================
register('flags', root => {
  const U = Array.from({ length: 100 }, (_, id) => ({ id, bucket: (id * 37 + 11) % 100, staff: id < 5, country: id % 10 < 3 ? 'IN' : id % 10 < 7 ? 'US' : 'DE' }));
  const AUD = [['off', 'Off'], ['staff', 'Staff'], ['1', '1%'], ['10', '10%'], ['50', '50%'], ['all', 'All'], ['IN', 'India only']];
  const on = (aud, u) => aud === 'off' ? false : aud === 'all' ? true : aud === 'staff' ? u.staff : aud === 'IN' ? u.country === 'IN' : u.staff || u.bucket < +aud;
  let A = 'off', B = 'off', killed = false, changes = 0, fresh = new Set(), log = [];
  const note = t => { changes++; log.unshift(`change ${changes}: ${t}`); if (log.length > 4) log.pop(); };
  const p1 = h('div', { class: 'panel' }, [h('h4', {}, 'Flag: new checkout')]);
  const setA = () => new Set(U.filter(u => !killed && on(A, u)).map(u => u.id));
  const changeA = fn => { const before = setA(); fn(); fresh = new Set([...setA()].filter(id => !before.has(id))); };
  seg(p1, AUD, A, v => { changeA(() => { A = v; killed = false; kb.setAttribute('aria-pressed', 'false'); }); note('new checkout → ' + v); render(); });
  const kRow = row(p1); kRow.style.marginTop = '8px';
  const kb = toggle(kRow, 'Kill switch', false, v => { changeA(() => { killed = v; }); note(v ? 'KILL new checkout' : 'kill switch released'); render(); });
  root.append(p1);
  const p2 = h('div', { class: 'panel' }, [h('h4', {}, 'Flag: recommendations v2')]);
  seg(p2, AUD, B, v => { B = v; note('recommendations → ' + v); render(); });
  root.append(p2);
  const grid = h('div', { style: 'display:grid;grid-template-columns:repeat(10,1fr);gap:4px;max-width:420px', 'aria-label': '100 users' });
  const sq = U.map(() => { const d = h('div', { style: 'aspect-ratio:1;border-radius:5px;position:relative' }); grid.append(d); return d; });
  root.append(grid);
  root.append(h('p', { class: 'caption' }, 'Each square is a user. Orange: sees the new checkout. Green dot: gets recommendations v2. Blue border: staff. Yellow outline: newly switched on by the last change.'));
  // persona preview
  const people = [[2, 'Asha (staff, India)'], [97, 'Chen (Germany)'], [45, 'Ben (US)']];
  let who = 2;
  const prev = h('div', { class: 'panel' });
  seg(root, people.map(([i, n]) => [String(i), n]), '2', v => { who = +v; render(); });
  root.append(prev);
  const st = stats(root, [['See new checkout', '0'], ['Config changes', '0'], ['Deploys needed', '0'], ['Flags at 100%', '0']]);
  const logEl = caption(root, '');
  function render() {
    const nowA = new Set();
    U.forEach((u, i) => {
      const a = !killed && on(A, u), b = on(B, u);
      if (a) nowA.add(u.id);
      const d = sq[i];
      d.style.background = a ? 'var(--acc)' : 'var(--bg2)';
      d.style.border = u.staff ? '2px solid var(--blue)' : '1px solid var(--line)';
      d.style.outline = fresh.has(u.id) ? '2px solid var(--sun)' : 'none';
      d.innerHTML = b ? '<span style="position:absolute;inset:30%;border-radius:50%;background:var(--aqua)"></span>' : '';
    });
    const u = U[who], a = !killed && on(A, u), b = on(B, u);
    prev.textContent = '';
    prev.append(h('h4', {}, 'What ' + people.find(p => p[0] === who)[1].split(' ')[0] + ' sees'));
    prev.append(h('p', {}, b ? 'Picked for you (recommendations v2): based on your last three orders.' : 'Popular right now (old recommendations).'));
    prev.append(h('button', { type: 'button', class: a ? 'primary' : '', tabindex: '-1', style: 'pointer-events:none' }, a ? 'One-tap checkout (new)' : 'Proceed to payment (old)'));
    prev.append(h('p', { class: 'caption', style: 'margin-top:6px' }, `Bucket ${u.bucket} of 100. ${u.bucket < 1 ? 'Inside the first 1%, so this user stays in as the rollout grows.' : 'Users are hashed into a fixed bucket, so raising the percentage only adds people.'}`));
    st.set(0, nowA.size + '%', killed ? 'bad' : '');
    st.set(1, String(changes)); st.set(2, '0', 'good');
    const full = (A === 'all' ? 1 : 0) + (B === 'all' ? 1 : 0);
    st.set(3, String(full), full ? 'warn' : '');
    logEl.textContent = killed ? 'Kill switch on: the new checkout is off for everyone instantly, with no deploy. ' + (log[0] || '') : log.length ? log.join(' · ') : 'What to notice: every change here is configuration, not a deploy. Try Staff, then 1%, 10%, 50%, and watch the same users stay switched on.';
    if (full && !killed) logEl.textContent += ' A flag at 100% is now flag debt: remove it and the old code path.';
  }
  render();
  return {};
});

// ======================================================================
// reconcile: desired state vs actual state, kept equal by a control loop
// ======================================================================
register('reconcile', root => {
  const s = stage(root, { ratio: '16/11' });
  const spec = hud(s, ''), loopH = hud(s, 'r');
  const ctl = row(root);
  let desired = 4, ver = 1, nodeDown = false, actions = 0, drifts = 0, tick = 0, diffTxt = '', actTxt = 'starting up', nid = 0;
  range(ctl, 'Desired replicas', { min: 0, max: 8, value: 4 }, v => { desired = v; });
  button(ctl, 'Ship image v' + 2, function () { ver = ver === 1 ? 2 : 1; this.textContent = 'Ship image v' + (ver === 1 ? 2 : 1); });
  const ctl2 = row(root);
  button(ctl2, 'Kill a container', () => { const r = cs.filter(c => c.state === 'running'); if (r.length) crash(r[Math.floor(Math.random() * r.length)]); });
  button(ctl2, 'Hand-edit one (drift)', () => { const r = cs.filter(c => c.state === 'running' && !c.drift); if (r.length) r[Math.floor(Math.random() * r.length)].drift = true; });
  toggle(ctl2, 'Node 3 down', false, v => { nodeDown = v; if (v) for (const c of cs) if (c.node === 2 && c.state !== 'crashed') crash(c); });
  const st = stats(root, [['Desired', '4'], ['Ready', '0'], ['Loop actions', '0'], ['Drift corrected', '0']]);
  caption(root, 'Tap a container to crash it. What to notice: you never tell the system what to do, only what you want. The loop keeps comparing and nudging until actual matches desired, whatever broke.');
  let cs = [];
  const crash = c => { c.state = 'crashed'; c.t = 0; };
  const free = () => {
    for (const n of [0, 1, 2].sort((a, b) => cs.filter(c => c.node === a).length - cs.filter(c => c.node === b).length)) {
      if (n === 2 && nodeDown) continue;
      for (let sl = 0; sl < 4; sl++) if (!cs.some(c => c.node === n && c.slot === sl)) return [n, sl];
    }
    return null;
  };
  const start = () => { const f = free(); if (!f) return false; cs.push({ id: ++nid, node: f[0], slot: f[1], state: 'starting', t: 0, ver, drift: false }); actions++; return true; };
  const stop = c => { c.state = 'stopping'; c.t = 0; actions++; };
  function reconcile() {
    const alive = cs.filter(c => c.state === 'starting' || c.state === 'running');
    const wrong = alive.filter(c => c.state === 'running' && (c.drift || c.ver !== ver));
    diffTxt = `want ${desired} · have ${alive.length}` + (wrong.length ? ` · ${wrong.length} wrong` : '');
    if (alive.length < desired) actTxt = start() ? '→ start 1' : '→ no room, waiting';
    else if (alive.length > desired) {
      if (alive.some(c => c.state === 'starting')) actTxt = '→ wait for new one';
      else { const v = wrong[0] || alive[alive.length - 1]; if (v.drift) drifts++; stop(v); actTxt = wrong.includes(v) ? '→ remove old one' : '→ stop 1'; }
    } else if (wrong.length) {
      if (alive.some(c => c.state === 'starting')) actTxt = '→ wait for new one';
      else if (start()) actTxt = '→ start replacement';
      else { if (wrong[0].drift) drifts++; stop(wrong[0]); actTxt = '→ replace in place'; }
    } else actTxt = '→ nothing to do';
  }
  const PERIOD = 0.9;
  s.onpointer = (type, x, y) => {
    if (type !== 'down') return;
    for (const [c, cx, cy, sw, sh] of (s._rects || [])) if (x >= cx && x <= cx + sw && y >= cy && y <= cy + sh && (c.state === 'running' || c.state === 'starting')) { crash(c); break; }
  };
  return {
    frame(dt) {
      tick += dt; if (tick >= PERIOD) { tick = 0; reconcile(); }
      for (const c of cs) {
        c.t += dt;
        if (c.state === 'starting' && c.t > 1.3) { c.state = 'running'; c.t = 0; }
      }
      cs = cs.filter(c => !((c.state === 'stopping' && c.t > 0.6) || (c.state === 'crashed' && c.t > 0.7)));
      const ready = cs.filter(c => c.state === 'running').length;
      st.set(0, String(desired)); st.set(1, String(ready), ready === desired ? 'good' : 'warn'); st.set(2, String(actions)); st.set(3, String(drifts), drifts ? 'good' : '');
      spec.textContent = `desired state\nreplicas: ${desired}\nimage: app:v${ver}`;
      loopH.textContent = `observe → diff → act\n${diffTxt}\n${actTxt}`;
      const ctx = s.ctx; s.clear();
      const W = s.w, H = s.h;
      ctx.fillStyle = C.amber; ctx.fillRect(0, 0, W * tick / PERIOD, 3);
      const top = 90, bot = H - 10, gap = 8, nw = (W - 20 - gap * 2) / 3;
      const rects = [];
      for (let n = 0; n < 3; n++) {
        const x = 10 + n * (nw + gap), down = n === 2 && nodeDown;
        box(ctx, x, top, nw, bot - top, { fill: down ? '#2a1620' : '#10203f', stroke: down ? C.coral : C.line, r: 10 });
        text(ctx, down ? `Node ${n + 1} down` : `Node ${n + 1}`, x + nw / 2, top + 14, { size: 11, color: down ? C.coral : C.mute });
        const sx = x + 6, sy = top + 28, sw = (nw - 12 - 6) / 2, sh = Math.min(62, (bot - sy - 6 - 6) / 2);
        for (let sl = 0; sl < 4; sl++) {
          const cx = sx + (sl % 2) * (sw + 6), cy = sy + Math.floor(sl / 2) * (sh + 6);
          box(ctx, cx, cy, sw, sh, { fill: null, stroke: '#1b2d55', r: 7, lw: 1 });
          const c = cs.find(q => q.node === n && q.slot === sl);
          if (!c) continue;
          rects.push([c, cx, cy, sw, sh]);
          let fill = '#12304a', stroke = c.ver === 2 ? C.blue : C.mint, lbl = 'v' + c.ver;
          if (c.drift) { fill = '#4a3510'; stroke = C.amber; lbl = 'drift'; }
          if (c.state === 'starting') { fill = null; stroke = C.amber; lbl = 'start'; }
          if (c.state === 'stopping') { ctx.globalAlpha = 1 - c.t / 0.6; lbl = 'stop'; }
          if (c.state === 'crashed') { fill = '#3a1520'; stroke = C.coral; lbl = 'crash'; ctx.globalAlpha = 1 - c.t / 0.7; }
          box(ctx, cx, cy, sw, sh, { fill, stroke, r: 7, lw: 2 });
          if (c.state === 'starting') { ctx.fillStyle = '#ffb54733'; ctx.fillRect(cx + 2, cy + sh - 2 - (sh - 4) * clamp(c.t / 1.3, 0, 1), sw - 4, (sh - 4) * clamp(c.t / 1.3, 0, 1)); }
          text(ctx, lbl, cx + sw / 2, cy + sh / 2, { size: 11, color: c.state === 'crashed' ? C.coral : C.ink });
          ctx.globalAlpha = 1;
        }
      }
      s._rects = rects;
    },
    dispose() { s.dispose(); }
  };
});

// ======================================================================
// dora: the four key metrics and approximate performance bands
// ======================================================================
register('dora', root => {
  const BANDS = ['Low', 'Medium', 'High', 'Elite'];
  const M = [
    { name: 'Deployment frequency', opts: [['Every 6 months', 0], ['Quarterly', 0], ['Monthly', 1], ['Every 2 weeks', 1], ['Weekly', 2], ['A few times a week', 2], ['Daily', 2], ['Several a day', 3], ['Dozens a day', 3]], v: 4,
      fix: 'Deploy smaller changes more often: automate the deploy, use trunk-based development, and hide unfinished work behind flags.' },
    { name: 'Lead time for changes', opts: [['Under an hour', 3], ['A few hours', 3], ['About a day', 2], ['2 to 3 days', 2], ['About a week', 2], ['2 weeks', 1], ['A month', 1], ['3 months', 0], ['6 months', 0]], v: 4,
      fix: 'Shorten the path to production: faster CI, smaller pull requests, quicker reviews, no manual approval queues or release trains.' },
    { name: 'Change failure rate', pct: true, v: 15,
      fix: 'Catch problems before users do: better automated tests, canary releases, and expand-and-contract database changes.' },
    { name: 'Time to restore service', opts: [['Under 10 minutes', 3], ['Under an hour', 3], ['A few hours', 2], ['Under a day', 2], ['2 to 3 days', 1], ['About a week', 1], ['2 weeks', 0], ['A month or more', 0]], v: 3,
      fix: 'Recover faster: good monitoring and alerts, one-click rollback, kill switches, and practised incident response.' }
  ];
  const band = m => m.pct ? (m.v <= 5 ? 3 : m.v <= 10 ? 2 : m.v <= 20 ? 1 : 0) : m.opts[m.v][1];
  const label = m => m.pct ? m.v + '%' : m.opts[m.v][0];
  const rowsEl = h('div', { style: 'display:grid;gap:10px' });
  root.append(rowsEl);
  const ui = M.map((m, i) => {
    const wrap = h('div', { class: 'panel', style: 'padding:10px 14px' });
    const head = h('div', { style: 'display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline' });
    const nm = h('b', {}, m.name), chip = h('span', { class: 'chip' });
    head.append(nm, chip); wrap.append(head);
    const ctl = row(wrap);
    const r = range(ctl, 'Your team', m.pct ? { min: 0, max: 60, value: m.v, fmt: v => Math.round(v) + '%' } : { min: 0, max: m.opts.length - 1, value: m.v, fmt: v => m.opts[clamp(Math.round(v), 0, m.opts.length - 1)][0] }, v => { m.v = m.pct ? Math.round(v) : clamp(Math.round(v), 0, m.opts.length - 1); pre.set(''); render(); });
    const bar = h('div', { style: 'display:grid;grid-template-columns:repeat(4,1fr);gap:3px;margin-top:4px' });
    const segs = BANDS.map(b => { const d = h('div', { style: 'font-size:12px;text-align:center;padding:4px 0;border-radius:6px;background:var(--card);color:var(--mute);border:1px solid var(--line)' }, b); bar.append(d); return d; });
    wrap.append(bar);
    rowsEl.append(wrap);
    return { chip, segs, r };
  });
  const presets = {
    train: [1, 7, 25, 5], cd: [7, 1, 4, 1], reckless: [8, 0, 40, 4], careful: [2, 6, 4, 4]
  };
  const pre = seg(root, [['train', 'Quarterly release train'], ['cd', 'Continuous delivery'], ['reckless', 'Fast and reckless'], ['careful', 'Careful but slow']], '', v => {
    presets[v].forEach((x, i) => { M[i].v = x; ui[i].r.set(x); }); render();
  });
  const st = stats(root, [['Speed', '-'], ['Stability', '-'], ['Closest band (approx.)', '-']]);
  const advice = h('div', { class: 'panel' });
  root.append(advice);
  caption(root, 'Bands are approximate, simplified from DORA\'s published State of DevOps reports, which shift a little year to year. What to notice: elite teams are fast and stable at once; "fast and reckless" is not elite.');
  const tone = b => b >= 3 ? 'good' : b === 2 ? 'good' : b === 1 ? 'warn' : 'bad';
  function render() {
    const bs = M.map(band);
    M.forEach((m, i) => {
      const b = bs[i];
      ui[i].chip.textContent = label(m) + ' · ' + BANDS[b];
      ui[i].chip.className = 'chip ' + tone(b);
      ui[i].segs.forEach((d, j) => { const hit = j === b; d.style.background = hit ? (b >= 2 ? 'var(--aqua)' : b === 1 ? 'var(--sun)' : 'var(--bad)') : 'var(--card)'; d.style.color = hit ? 'var(--bg)' : 'var(--mute)'; d.style.fontWeight = hit ? '700' : '500'; });
    });
    const speed = (bs[0] + bs[1]) / 2, stab = (bs[2] + bs[3]) / 2, all = Math.floor((speed + stab) / 2);
    st.set(0, BANDS[Math.floor(speed)], tone(Math.floor(speed)));
    st.set(1, BANDS[Math.floor(stab)], tone(Math.floor(stab)));
    st.set(2, BANDS[all], tone(all));
    const worst = bs.indexOf(Math.min(...bs));
    advice.textContent = '';
    advice.append(h('h4', {}, 'Weakest metric: ' + M[worst].name.toLowerCase()));
    advice.append(h('p', {}, M[worst].fix));
    if (Math.abs(speed - stab) >= 1.5) advice.append(h('p', { class: 'warn' }, speed > stab ? 'Speed is far ahead of stability: shipping fast without the safety net. The fix is better checks and recovery, not slowing down.' : 'Stability is far ahead of speed: changes are safe but slow. Big, rare releases are usually riskier than you think; smaller, more frequent ones tend to improve both.'));
  }
  render();
  return {};
});
