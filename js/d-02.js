import { register, stage, hud, row, button, seg, range, toggle, caption, stats, h, C, box, text, line, arrow, dot, rnd, clamp, lerp } from './core.js';

// ---------------------------------------------------------------------------
// reqsort: functional, quality or constraint?
// ---------------------------------------------------------------------------
register('reqsort', root => {
  const Q = [
    ['A user can reset their password by email.', 'f', 'It describes something the system does for a user: a behaviour you could demo.'],
    ['95% of searches return results within 300 ms.', 'q', 'It says how well search works (performance), with a measure, not what search does.'],
    ['Customer data for EU users must be stored in the EU.', 'c', 'A legal limit on where the solution may live. You don\'t choose it; you design within it.'],
    ['Admins can export monthly invoices as a CSV file.', 'f', 'A behaviour the system offers. The CSV format is part of the feature.'],
    ['The service is usable 99.9% of each month.', 'q', 'Availability: a quality of the whole service, measurable as uptime.'],
    ['It must be built on the company\'s existing Java platform.', 'c', 'An organisational limit on technology choice, set from outside the problem.'],
    ['A screen-reader user can complete checkout without a mouse.', 'q', 'Accessibility, a usability quality of the checkout feature that already exists. It changes how checkout is built, not what it does.'],
    ['The app sends a reminder 24 hours before an appointment.', 'f', 'A specific behaviour with a trigger and an outcome.'],
    ['A new developer can add a payment provider in under two days.', 'q', 'Maintainability (modifiability), stated as a measurable scenario.'],
    ['Version 1 must launch before the March trade show.', 'c', 'A schedule constraint. It shapes scope, but describes no behaviour or quality.'],
    ['Only the account owner can see their order history.', 'f', 'An access rule the system enforces, so a functional (security) requirement. The broader goal behind it is a quality: confidentiality.'],
    ['The total cloud bill must stay under a fixed monthly budget.', 'c', 'A budget limit imposed by the business. Cost can also be treated as a quality, but a hard cap set from outside is a constraint.']
  ];
  const LAB = { f: 'Functional', q: 'Quality', c: 'Constraint' };
  let order = [], i = 0, score = 0, answered = false;
  const card = h('div', { class: 'panel', style: 'min-height:150px;display:flex;flex-direction:column;gap:10px;justify-content:center' });
  root.append(card);
  const st = stats(root, [['Score', '0'], ['Question', '1 of 12']]);
  caption(root, 'What to notice: the edge cases are the interesting ones. Many real requirements mix kinds, and the useful question is "who decided this, and can we negotiate it?"');
  const shuffle = () => { order = Q.map((_, k) => k).sort(() => Math.random() - 0.5); i = 0; score = 0; answered = false; draw(); };
  function draw(pick) {
    card.replaceChildren();
    if (i >= order.length) {
      card.append(h('h4', {}, `You scored ${score} of ${order.length}`), h('p', {}, score >= 10 ? 'Sharp. You can tell a feature from a quality from a fence around the solution.' : 'The tricky ones are qualities phrased like features, and constraints phrased like qualities. Try again.'));
      const r = row(card); button(r, 'Play again', shuffle, { primary: true });
      st.set(0, `${score} / ${order.length}`, score >= 10 ? 'good' : 'warn'); st.set(1, 'done');
      return;
    }
    const [q, a, why] = Q[order[i]];
    card.append(h('p', { style: 'font-size:18px;font-weight:600;margin:0' }, q));
    const r = row(card);
    for (const k of ['f', 'q', 'c']) {
      const b = button(r, LAB[k], () => { if (answered) return; answered = true; if (k === a) score++; draw(k); });
      if (pick) { b.disabled = true; if (k === a) b.style.borderColor = 'var(--aqua)'; if (k === pick && k !== a) b.style.borderColor = 'var(--bad)'; }
    }
    if (pick) {
      const ok = pick === a;
      card.append(h('p', { style: 'margin:0' }, [h('b', { class: ok ? 'good' : 'bad' }, ok ? 'Right. ' : `It's ${LAB[a].toLowerCase()}. `), why]));
      const r2 = row(card); button(r2, i + 1 < order.length ? 'Next' : 'See score', () => { i++; answered = false; draw(); }, { primary: true });
    }
    st.set(0, String(score), ''); st.set(1, `${i + 1} of ${order.length}`);
  }
  shuffle();
  return {};
});

// ---------------------------------------------------------------------------
// mvp: horizontal layers vs vertical slices, with feedback arriving
// ---------------------------------------------------------------------------
register('mvp', root => {
  const COLS = ['Browse', 'Book', 'Pay', 'Reviews', 'Remind'];
  const ROWS = ['UI', 'API', 'DB'];          // drawn top to bottom
  const ROWCOL = [C.mint, C.violet, C.amber];
  const PAY = 2, REM = 4, CELL = 1 / 3;     // 3 cells per sprint
  let fb = true, t = 0;
  const s = stage(root, { ratio: '16/11' });
  const ctl = row(root);
  button(ctl, 'Replay', () => { t = 0; }, { primary: true });
  seg(ctl, [[true, 'Feedback arrives'], [false, 'No feedback']], true, v => { fb = v; build(); t = 0; });
  const st = stats(root, [['Layers: usable features', '0'], ['Slices: usable features', '0'], ['Wasted cells (layers / slices)', '0 / 0'], ['Finished at sprint (layers / slices)', '-']]);
  caption(root, 'What to notice: feedback only arrives once users have something to use. Slices get it at sprint 2, before Pay is built. Layers get it at sprint 4, after Pay has been built through every layer.');
  let lanes = [];
  // simulate a lane: order of [col,row] cells; returns build times, wasted set, feedback time
  function sim(order, vertical) {
    const q = order.slice(), done = [], wasted = new Set();
    let time = 0, first = null, tf = null, applied = false;
    const usable = () => { for (let c = 0; c < 5; c++) if (c !== PAY && [0, 1, 2].every(r => done.some(d => d.c === c && d.r === r))) return true; return false; };
    const apply = () => {
      applied = true;
      for (const d of done) if (d.c === PAY) wasted.add(d.c + ':' + d.r);
      for (let k = q.length - 1; k >= 0; k--) if (q[k][0] === PAY) q.splice(k, 1);
      const rem = [[REM, 2], [REM, 1], [REM, 0]];
      if (vertical) q.unshift(...rem); else q.push(...rem);
    };
    let guard = 0;
    while ((q.length || (fb && !applied && tf != null)) && guard++ < 40) {
      if (fb && !applied && tf != null && time >= tf - 1e-9) apply();
      if (!q.length) { if (fb && !applied && tf != null) { time = Math.max(time, tf); continue; } break; }
      const [c, r] = q.shift();
      time += CELL;
      done.push({ c, r, at: time, start: time - CELL });
      if (first == null && usable()) { first = time; tf = first + 1; }
    }
    return { done, wasted, tf: fb ? tf : null, end: time };
  }
  function build() {
    const H = [], V = [];
    for (const r of [2, 1, 0]) for (const c of [0, 1, 2, 3]) H.push([c, r]);
    for (const c of [0, 1, 2, 3]) for (const r of [2, 1, 0]) V.push([c, r]);
    lanes = [{ name: 'Horizontal layers', ...sim(H, false) }, { name: 'Vertical slices', ...sim(V, true) }];
  }
  build();
  function usableAt(L, T) {
    let n = 0;
    for (let c = 0; c < 5; c++) {
      if (c === PAY && L.tf != null && T >= L.tf) continue;
      if ([0, 1, 2].every(r => L.done.some(d => d.c === c && d.r === r && d.at <= T + 1e-9))) n++;
    }
    return n;
  }
  return {
    frame(dt) {
      const tEnd = Math.max(lanes[0].end, lanes[1].end) + 0.4;
      t = Math.min(tEnd, t + dt * 0.45);
      const ctx = s.ctx; s.clear();
      const W = s.w, Hh = s.h, lh = (Hh - 8) / 2, lw = 34, cw = (W - lw - 10) / 5;
      lanes.forEach((L, li) => {
        const y0 = 4 + li * lh, cellH = Math.min(42, (lh - 50) / 3);
        const fbOn = L.tf != null && t >= L.tf;
        text(ctx, L.name, 10, y0 + 12, { align: 'left', size: 12, color: C.ink });
        if (li === 0) text(ctx, `sprint ${Math.min(t, 9).toFixed(1)}`, W - 10, y0 + 12, { align: 'right', size: 12, color: C.amber });
        else text(ctx, `usable: ${usableAt(L, t)}`, W - 10, y0 + 12, { align: 'right', size: 12, color: C.mint });
        if (fbOn && t < L.tf + 1.6) {
          const msg = 'Feedback: drop Pay, add reminders';
          box(ctx, lw, y0 + 20, Math.min(W - lw - 10, msg.length * 6.4 + 16), 18, { fill: '#3a1530', stroke: C.pink, r: 6, lw: 1 });
          text(ctx, msg, lw + 8, y0 + 29, { align: 'left', size: 11, color: C.pink, weight: 500 });
        } else {
          COLS.forEach((n, c) => {
            const cx = lw + c * cw + cw / 2;
            const dim = c === REM && !fbOn;
            text(ctx, dim ? '?' : n, cx, y0 + 29, { size: 11, color: dim ? C.grey : (c === PAY && fbOn ? C.coral : C.mute), weight: 500 });
            if (c === PAY && fbOn) line(ctx, cx - 14, y0 + 29, cx + 14, y0 + 29, { color: C.coral, lw: 1.5 });
          });
        }
        ROWS.forEach((r, ri) => text(ctx, r, lw - 6, y0 + 40 + ri * cellH + cellH / 2, { align: 'right', size: 11, color: ROWCOL[ri], weight: 500 }));
        for (let c = 0; c < 5; c++) for (let ri = 0; ri < 3; ri++) {
          const x = lw + c * cw + 3, y = y0 + 40 + ri * cellH + 2, w = cw - 6, hh = cellH - 4;
          const d = L.done.find(d => d.c === c && d.r === ri);
          const isW = L.wasted.has(c + ':' + ri) && fbOn;
          box(ctx, x, y, w, hh, { fill: '#0f1e3d', stroke: '#1d3160', r: 5, lw: 1 });
          if (d && t >= d.start) {
            const p = clamp((t - d.start) / CELL, 0, 1);
            const col = isW ? C.coral : ROWCOL[ri];
            ctx.globalAlpha = p < 1 ? 0.55 : 0.85;
            box(ctx, x, y, w * p, hh, { fill: col, stroke: null, r: 5 });
            ctx.globalAlpha = 1;
            if (isW) { line(ctx, x + 4, y + 4, x + w - 4, y + hh - 4, { color: '#fff', lw: 1.5 }); line(ctx, x + w - 4, y + 4, x + 4, y + hh - 4, { color: '#fff', lw: 1.5 }); }
          }
        }
        // usable columns outline
        for (let c = 0; c < 5; c++) {
          if (c === PAY && fbOn) continue;
          if ([0, 1, 2].every(r => L.done.some(d => d.c === c && d.r === r && d.at <= t))) box(ctx, lw + c * cw + 1, y0 + 38, cw - 2, cellH * 3 + 4, { fill: null, stroke: C.mint, r: 7, lw: 2 });
        }
      });
      const u0 = usableAt(lanes[0], t), u1 = usableAt(lanes[1], t);
      st.set(0, String(u0), u0 ? 'good' : 'bad');
      st.set(1, String(u1), u1 ? 'good' : 'bad');
      const w0 = t >= (lanes[0].tf ?? 99) ? lanes[0].wasted.size : 0, w1 = t >= (lanes[1].tf ?? 99) ? lanes[1].wasted.size : 0;
      st.set(2, `${w0} / ${w1}`, w0 > w1 ? 'warn' : '');
      const fin = L => t >= L.end ? L.end.toFixed(0) : '...';
      st.set(3, `${fin(lanes[0])} / ${fin(lanes[1])}`, '');
    },
    dispose() { s.dispose(); }
  };
});

// ---------------------------------------------------------------------------
// rice: live RICE scoring with re-sorting bars
// ---------------------------------------------------------------------------
register('rice', root => {
  const IMP = [0.25, 0.5, 1, 2, 3], IMPN = ['Minimal', 'Low', 'Medium', 'High', 'Massive'];
  const CON = [50, 80, 100], CONN = ['Low (50%)', 'Medium (80%)', 'High (100%)'];
  const F = [
    { n: 'Fix login bug', r: 2, i: 4, c: 2, e: 0.5 },
    { n: 'Dark mode', r: 6, i: 1, c: 2, e: 1 },
    { n: 'Faster checkout', r: 8, i: 3, c: 1, e: 3 },
    { n: 'Offline sync', r: 3, i: 3, c: 0, e: 6 },
    { n: 'AI recommendations', r: 9, i: 2, c: 0, e: 8 },
    { n: 'Admin CSV export', r: 0.3, i: 2, c: 2, e: 0.5 }
  ];
  let sel = 0, by = 'rice';
  const score = f => f.r * 1000 * IMP[f.i] * CON[f.c] / 100 / f.e;
  const key = f => by === 'rice' ? score(f) : by === 'reach' ? f.r : IMP[f.i];
  const RH = 50;
  const ctl0 = row(root);
  seg(ctl0, [['rice', 'Rank by RICE'], ['reach', 'By reach only'], ['impact', 'By impact only']], by, v => { by = v; draw(); });
  const list = h('div', { style: `position:relative;height:${F.length * RH}px` }); root.append(list);
  const rows = F.map((f, k) => {
    const bar = h('div', { style: 'height:8px;border-radius:4px;background:var(--acc);transition:width .4s;width:0' });
    const val = h('span', { style: 'font:500 13px "JetBrains Mono",monospace;color:var(--ink)' }, '0');
    const name = h('span', { style: 'font-weight:600;font-size:15px' }, f.n);
    const b = h('button', { type: 'button', style: `position:absolute;left:0;right:0;top:0;height:${RH - 6}px;display:flex;flex-direction:column;justify-content:center;gap:4px;text-align:left;padding:0 12px;transition:top .45s ease,border-color .2s`, onclick: () => { sel = k; pick(); draw(); } },
      [h('div', { style: 'display:flex;justify-content:space-between;gap:8px' }, [name, val]), h('div', { style: 'background:var(--bg2);border-radius:4px' }, bar)]);
    list.append(b); return { b, bar, val };
  });
  const head = h('p', { class: 'caption', style: 'margin-top:4px' }, ''); root.append(head);
  const ctl = row(root);
  const rR = range(ctl, 'Reach', { min: 0.1, max: 10, step: 0.1, value: 2, fmt: v => (v * 1000).toLocaleString('en-US') + ' users/qtr' }, v => { F[sel].r = v; draw(); });
  const rI = range(ctl, 'Impact', { min: 0, max: 4, value: 4, fmt: v => IMPN[Math.round(v)] + ' (' + IMP[Math.round(v)] + ')' }, v => { F[sel].i = Math.round(v); draw(); });
  const rC = range(ctl, 'Confidence', { min: 0, max: 2, value: 2, fmt: v => CONN[Math.round(v)] }, v => { F[sel].c = Math.round(v); draw(); });
  const rE = range(ctl, 'Effort', { min: 0.5, max: 12, step: 0.5, value: 0.5, fmt: v => v + ' person-months' }, v => { F[sel].e = v; draw(); });
  const st = stats(root, [['Top pick', '-'], ['Its RICE score', '0']]);
  caption(root, 'Tap a feature to edit it. RICE = Reach x Impact x Confidence / Effort. Notice how low confidence and high effort sink exciting ideas, and how a small, certain bug fix can beat a big feature.');
  function pick() { const f = F[sel]; rR.set(f.r); rI.set(f.i); rC.set(f.c); rE.set(f.e); }
  function draw() {
    const ord = F.map((f, k) => k).sort((a, b) => key(F[b]) - key(F[a]));
    const mx = Math.max(...F.map(key), 1e-9);
    ord.forEach((k, rank) => {
      const r = rows[k];
      r.b.style.top = rank * RH + 'px';
      r.b.style.borderColor = k === sel ? 'var(--aqua)' : '';
      r.bar.style.width = (key(F[k]) / mx * 100).toFixed(1) + '%';
      r.bar.style.background = rank === 0 ? 'var(--aqua)' : 'var(--acc)';
      r.val.textContent = Math.round(score(F[k])).toLocaleString('en-US');
    });
    head.textContent = 'Editing: ' + F[sel].n;
    const top = F[ord[0]];
    st.set(0, top.n, by === 'rice' ? 'good' : 'warn');
    st.set(1, Math.round(score(top)).toLocaleString('en-US'), '');
  }
  pick(); draw();
  return {};
});

// ---------------------------------------------------------------------------
// cone: cone of uncertainty + three-point estimate
// ---------------------------------------------------------------------------
register('cone', root => {
  const PH = [['Idea', 'Initial concept'], ['Approved', 'Approved product definition'], ['Reqs', 'Requirements complete'], ['UI', 'User interface design complete'], ['Design', 'Detailed design complete'], ['Done', 'Software complete']];
  const MID = ['Initial concept', 'Approved definition', 'Requirements done', 'UI design done', 'Detailed design done', 'Software complete'];
  const HI = [4, 2, 1.5, 1.25, 1.1, 1], LO = [0.25, 0.5, 0.67, 0.8, 0.9, 1];
  let ph = 0, est = 10, samples = [], cur = 0;
  const s = stage(root, { ratio: '16/10' });
  const info = hud(s, 'r');
  const ctl = row(root);
  const rp = range(ctl, 'Project phase', { min: 0, max: 5, step: 0.05, value: 0, fmt: v => PH[Math.round(v)][0] }, v => { ph = v; samples = []; });
  range(ctl, 'Your estimate', { min: 2, max: 52, value: 10, fmt: v => v + ' weeks' }, v => { est = v; });
  button(ctl, 'Sample 40 projects', () => {
    samples = [];
    const [lo, hi] = rangeAt(ph);
    for (let k = 0; k < 40; k++) { const u = (Math.random() + Math.random() + Math.random()) / 3; samples.push({ v: Math.exp(lerp(Math.log(lo), Math.log(hi), u)), a: 0, d: k * 0.03 }); }
  });
  function rangeAt(p) {
    const i = Math.min(4, Math.floor(p)), f = p - i;
    const li = (a, b) => Math.exp(lerp(Math.log(a), Math.log(b), f));
    return [li(LO[i], LO[i + 1]), li(HI[i], HI[i + 1])];
  }
  s.onpointer = (type, x) => {
    if (type === 'up') return;
    if (type === 'move' && !s._drag) return;
    s._drag = type === 'down' ? true : s._drag;
    const l = 40, r = s.w - 16;
    ph = clamp((x - l) / (r - l) * 5, 0, 5); rp.set(+ph.toFixed(2)); samples = [];
  };
  s.el.addEventListener('pointerup', () => { s._drag = false; });
  s.el.addEventListener('pointerleave', () => { s._drag = false; });

  // three-point calculator
  const calc = h('div', { class: 'panel' }); root.append(calc);
  calc.append(h('h4', {}, 'Three-point estimate (PERT)'));
  const c2 = row(calc);
  let O = 4, M = 6, P = 14;
  const fmtD = v => v + ' days';
  const rO = range(c2, 'Optimistic', { min: 1, max: 60, value: O, fmt: fmtD }, v => { O = v; if (M < O) { M = O; rM.set(M); } if (P < M) { P = M; rP.set(P); } upd(); });
  const rM = range(c2, 'Most likely', { min: 1, max: 60, value: M, fmt: fmtD }, v => { M = v; if (O > M) { O = M; rO.set(O); } if (P < M) { P = M; rP.set(P); } upd(); });
  const rP = range(c2, 'Pessimistic', { min: 1, max: 60, value: P, fmt: fmtD }, v => { P = v; if (M > P) { M = P; rM.set(M); } if (O > M) { O = M; rO.set(O); } upd(); });
  const st = stats(calc, [['Expected (O + 4M + P) / 6', '0'], ['Spread, (P - O) / 6', '0'], ['Safer to commit to', '0']]);
  caption(root, 'What to notice: the cone shows the commonly cited shape, not a law. It narrows only when decisions remove uncertainty; time passing alone does not. In the calculator, a long pessimistic tail pulls the expected value above "most likely".');
  function upd() {
    const e = (O + 4 * M + P) / 6, sd = (P - O) / 6;
    st.set(0, e.toFixed(1) + ' d', '');
    st.set(1, '\u00b1 ' + sd.toFixed(1) + ' d', sd > e * 0.3 ? 'bad' : sd > e * 0.15 ? 'warn' : 'good');
    st.set(2, (e + sd).toFixed(1) + ' d', 'warn');
  }
  upd();

  return {
    frame(dt) {
      cur = lerp(cur, ph, Math.min(1, dt * 8));
      const ctx = s.ctx; s.clear();
      const W = s.w, H = s.h, l = 40, r = W - 16, top = 46, bot = H - 30;
      const X = p => l + (r - l) * p / 5;
      const Y = v => { const k = Math.log2(v); return lerp(bot, top, (k + 2) / 4); };
      // grid
      for (const v of [0.25, 0.5, 1, 2, 4]) { line(ctx, l, Y(v), r, Y(v), { color: v === 1 ? C.grey : '#1b2d55', dash: v === 1 ? [4, 4] : null }); text(ctx, v + 'x', l - 6, Y(v), { size: 10, align: 'right', color: C.mute, weight: 500 }); }
      PH.forEach(([n], i) => text(ctx, n, X(i), bot + 14, { size: 10, color: Math.round(cur) === i ? C.amber : C.mute, weight: 500 }));
      // cone fill
      ctx.beginPath();
      for (let i = 0; i <= 50; i++) { const p = i / 10; const [, hi] = rangeAt(p); i === 0 ? ctx.moveTo(X(p), Y(hi)) : ctx.lineTo(X(p), Y(hi)); }
      for (let i = 50; i >= 0; i--) { const p = i / 10; const [lo] = rangeAt(p); ctx.lineTo(X(p), Y(lo)); }
      ctx.closePath(); ctx.fillStyle = '#ffb54722'; ctx.fill(); ctx.strokeStyle = C.amber; ctx.lineWidth = 1.5; ctx.stroke();
      // current range
      const [lo, hi] = rangeAt(cur), x = X(cur);
      line(ctx, x, Y(hi), x, Y(lo), { color: C.mint, lw: 3 });
      dot(ctx, x, Y(hi), 5, C.mint); dot(ctx, x, Y(lo), 5, C.mint); dot(ctx, x, Y(1), 4, C.ink);
      for (const sm of samples) {
        sm.a = Math.min(1, sm.a + dt * 3);
        if (sm.d > 0) { sm.d -= dt; continue; }
        ctx.globalAlpha = 0.8 * sm.a;
        dot(ctx, x + (((sm.v * 977) % 1) - 0.5) * 18, Y(sm.v), 3, C.pink);
      }
      ctx.globalAlpha = 1;
      text(ctx, 'Actual / estimate', 10, 18, { align: 'left', size: 12, color: C.mute });
      const fmt = v => v >= 10 ? v.toFixed(0) : v.toFixed(1);
      info.textContent = `${MID[Math.round(cur)]}\n${est} wk means ${fmt(est * lo)} to ${fmt(est * hi)} wk`;
    },
    dispose() { s.dispose(); }
  };
});

// ---------------------------------------------------------------------------
// qualities: radar of quality attributes moved by design choices
// ---------------------------------------------------------------------------
register('qualities', root => {
  const AX = ['Speed', 'Scale', 'Uptime', 'Reliable', 'Security', 'Maintain', 'Usability', 'Low cost'];
  const CH = [
    ['cache', 'Add caching', [2.5, 1.5, 0.5, -1, 0, -0.5, 0.5, 0.5], 'Reads get much faster and the database does less work. The price: two copies of the data that can disagree. Stale reads and cache invalidation bugs are classic production incidents.'],
    ['repl', 'Add replicas', [0.5, 1.5, 2.5, -0.5, 0, -0.5, 0, -1.5], 'Copies of the database or service keep you running when one machine dies and spread read load. You pay for the extra machines, and replicas can lag behind the primary, so a user may not see their own write.'],
    ['micro', 'Split into microservices', [-1, 1.5, 0.5, -1.5, -0.5, -1, 0, -1.5], 'Teams can deploy and scale parts independently, which matters with many teams. For a small team it mostly adds network calls, partial failures, more to secure and more to operate. Maintainability falls before it rises.'],
    ['enc', 'Encrypt everything', [-0.5, 0, 0, 0, 3, -0.5, 0, -0.5], 'Data is protected in transit and at rest. Modern encryption costs little speed; the real cost is key management: rotation, access control, and what happens if a key is lost.'],
    ['region', 'Add a second region', [1, 1, 2.5, -0.5, -0.5, -1, 0.5, -2.5], 'Survives a whole data-centre or region outage and puts servers nearer to distant users. Roughly doubles infrastructure cost and forces hard choices about keeping data consistent across regions, plus data-residency rules.'],
    ['lowlvl', 'Rewrite in a low-level language', [2, 0.5, 0, -1, -1, -2, 0, 1], 'Can cut CPU and memory use, so fewer machines. But a rewrite reintroduces old bugs, the team may be slower in the new language, and manual memory management (in C or C++) adds security risk. Usually only worth it for proven hot spots.'],
    ['mfa', 'Require 2FA everywhere', [0, 0, 0, 0, 2, 0, -1.5, 0], 'Stolen passwords stop being enough to break in. Every sign-in gets slower and some users get locked out or give up; good recovery flows and remembered devices soften the blow.']
  ];
  const on = new Set();
  const base = AX.map(() => 5), curV = base.slice();
  const s = stage(root, { ratio: '16/11' });
  const info = hud(s, '');
  const ctl = row(root);
  const pan = h('div', { class: 'panel' }, [h('h4', {}, 'Every choice is a trade'), h('p', {}, 'Toggle a design choice to see what it buys and what it costs. The dashed shape is a plain single-server app.')]);
  CH.forEach(([id, name, d, why]) => toggle(ctl, name, false, v => {
    v ? on.add(id) : on.delete(id);
    const ups = [], downs = [];
    d.forEach((x, i) => { if (x > 0) ups.push(AX[i]); if (x < 0) downs.push(AX[i]); });
    pan.replaceChildren(h('h4', {}, (v ? '' : 'Removed: ') + name),
      h('div', { class: 'chips', style: 'margin:4px 0 8px' }, [...ups.map(a => h('span', { class: 'chip ' + (v ? 'good' : 'bad') }, (v ? '+ ' : '- ') + a)), ...downs.map(a => h('span', { class: 'chip ' + (v ? 'bad' : 'good') }, (v ? '- ' : '+ ') + a))]),
      h('p', {}, why));
    upd();
  }));
  root.append(pan);
  const st = stats(root, [['Choices on', '0'], ['Biggest gain', '-'], ['Biggest loss', '-']]);
  caption(root, 'Scores are illustrative, out of 10, for a typical web service. No combination maxes everything: senior design is choosing which axes your users actually need.');
  function target() {
    const v = base.slice();
    for (const [id, , d] of CH) if (on.has(id)) d.forEach((x, i) => { v[i] += x; });
    return v.map(x => clamp(x, 0, 10));
  }
  function upd() {
    const v = target();
    let gi = -1, li = -1;
    v.forEach((x, i) => { if (gi < 0 || x - base[i] > v[gi] - base[gi]) gi = i; if (li < 0 || x - base[i] < v[li] - base[li]) li = i; });
    st.set(0, String(on.size), '');
    const g = v[gi] - base[gi], l = v[li] - base[li];
    st.set(1, g > 0 ? `${AX[gi]} +${g.toFixed(1)}` : '-', g > 0 ? 'good' : '');
    st.set(2, l < 0 ? `${AX[li]} ${l.toFixed(1)}` : '-', l < 0 ? 'bad' : '');
  }
  return {
    frame(dt) {
      const tg = target();
      for (let i = 0; i < AX.length; i++) curV[i] = lerp(curV[i], tg[i], Math.min(1, dt * 6));
      const ctx = s.ctx; s.clear();
      const W = s.w, H = s.h, cx = W / 2, cy = H / 2 + 6;
      const R = Math.max(40, Math.min(W / 2 - 70, H / 2 - 34));
      const n = AX.length, ang = i => -Math.PI / 2 + Math.PI / n + i * 2 * Math.PI / n;
      for (const k of [2.5, 5, 7.5, 10]) {
        ctx.beginPath();
        for (let i = 0; i <= n; i++) { const a = ang(i % n), rr = R * k / 10; i === 0 ? ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
        ctx.strokeStyle = k === 10 ? C.line : '#1b2d55'; ctx.lineWidth = 1; ctx.stroke();
      }
      for (let i = 0; i < n; i++) {
        const a = ang(i);
        line(ctx, cx, cy, cx + Math.cos(a) * R, cy + Math.sin(a) * R, { color: '#1b2d55', lw: 1 });
        const lx = cx + Math.cos(a) * (R + 10), ly = cy + Math.sin(a) * (R + 12);
        const c = Math.cos(a);
        const d = curV[i] - base[i];
        text(ctx, AX[i], lx, ly, { size: 11, align: Math.abs(c) < 0.3 ? 'center' : c > 0 ? 'left' : 'right', color: d > 0.3 ? C.mint : d < -0.3 ? C.coral : C.ink, weight: 600 });
      }
      const poly = (vals, fill, stroke, dash) => {
        ctx.beginPath();
        vals.forEach((v, i) => { const a = ang(i), rr = R * v / 10; i === 0 ? ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); });
        ctx.closePath();
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        ctx.setLineDash(dash || []); ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
      };
      poly(base, null, C.grey, [4, 4]);
      poly(curV, '#4fe0b033', C.mint);
      curV.forEach((v, i) => { const a = ang(i), rr = R * v / 10; dot(ctx, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 3, C.mint); });
      info.textContent = on.size ? `${on.size} choice${on.size > 1 ? 's' : ''} on` : 'baseline';
    },
    dispose() { s.dispose(); }
  };
});
