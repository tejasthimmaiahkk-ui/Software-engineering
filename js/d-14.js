// Part 14: Teams, process and economics
import { register, stage, hud, row, button, seg, range, toggle, caption, stats, h, C, box, text, line, arrow, dot, rr, rnd, clamp, lerp } from './core.js';

const nf = v => Math.round(v).toLocaleString('en-US');
function fit(ctx, s, w, size = 12, weight = 600) {
  ctx.font = `${weight} ${size}px Inter,system-ui,sans-serif`;
  if (ctx.measureText(s).width <= w) return s;
  while (s.length > 1 && ctx.measureText(s + '…').width > w) s = s.slice(0, -1);
  return s.length > 1 ? s + '…' : '';
}

// =====================================================================
// kanban: flow simulation with a WIP limit and Little's law
// =====================================================================
register('kanban', root => {
  const s = stage(root, { ratio: '16/11' });
  const ctl = row(root);
  const P = 4, CAP = 40, NOLIMIT = 17;
  let items, now, done, completions, spd = 1, nextId;
  const reset = () => { items = []; done = []; completions = []; now = 0; nextId = 1; };
  reset();
  const wR = range(ctl, 'WIP limit (Doing + Review)', { min: 1, max: NOLIMIT, value: 4, fmt: v => v >= NOLIMIT ? 'no limit' : String(v) });
  const aR = range(ctl, 'New work per day', { min: 0.4, max: 2.2, step: 0.1, value: 1.2, fmt: v => v.toFixed(1) });
  seg(ctl, [['1', '1x'], ['4', '4x']], '1', v => { spd = +v; });
  button(ctl, 'Reset', reset);
  const st = stats(root, [['Throughput', '0/day'], ['Avg cycle time', '0 d'], ['Avg lead time', '0 d'], ['In progress', '0']]);
  caption(root, 'What to notice: with arrivals near capacity (about 1.4 items a day for this 4-person team), set the WIP limit to "no limit" and use 4x speed. Everyone juggles many items, each one crawls, throughput drops and lead time explodes. A limit of 3 to 6 keeps work flowing.');
  const eff = k => 1 / (1 + 0.15 * Math.max(0, k - 1));
  function tick(d) {
    now += d;
    const inSys = items.length;
    if (Math.random() < aR.value * d && inSys < CAP) items.push({ id: nextId++, arr: now, start: null, stage: 'todo', dev: 0, devN: rnd(1.5, 3), rev: 0, revN: rnd(0.4, 0.8) });
    const lim = wR.value >= NOLIMIT ? Infinity : wR.value;
    let active = items.filter(i => i.stage !== 'todo');
    for (const it of items) { if (active.length >= lim) break; if (it.stage === 'todo') { it.stage = 'doing'; it.start = now; active.push(it); } }
    if (!active.length) return;
    const k = active.length / P, effort = P * eff(k) * d / active.length;
    for (const it of active) {
      if (it.stage === 'doing') { it.dev += effort; if (it.dev >= it.devN) it.stage = 'review'; }
      else { it.rev += effort; if (it.rev >= it.revN) { it.stage = 'done'; it.end = now; } }
    }
    for (const it of items) if (it.stage === 'done') { done.unshift(it); completions.push(it); }
    items = items.filter(i => i.stage !== 'done');
    if (done.length > 80) done.length = 80;
    if (completions.length > 400) completions.splice(0, completions.length - 400);
  }
  return {
    frame(dt) {
      const days = dt * 2 * spd; const n = Math.ceil(days / 0.05);
      for (let i = 0; i < n; i++) tick(days / n);
      const recent = completions.filter(c => c.end > now - 10);
      const thr = recent.length / Math.min(10, Math.max(1, now));
      const last = completions.slice(-20);
      const cyc = last.length ? last.reduce((a, c) => a + c.end - c.start, 0) / last.length : 0;
      const lead = last.length ? last.reduce((a, c) => a + c.end - c.arr, 0) / last.length : 0;
      const wip = items.filter(i => i.stage !== 'todo').length;
      st.set(0, thr.toFixed(2) + '/day', thr >= 1.1 ? 'good' : thr >= 0.7 ? 'warn' : 'bad');
      st.set(1, cyc.toFixed(1) + ' d', cyc < 5 ? 'good' : cyc < 12 ? 'warn' : 'bad');
      st.set(2, lead.toFixed(1) + ' d', lead < 10 ? 'good' : lead < 25 ? 'warn' : 'bad');
      st.set(3, String(wip), wip <= 6 ? 'good' : wip <= 12 ? 'warn' : 'bad');
      // draw
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const gap = 8, cw = (W - gap * 5) / 4, top = 46, bottom = 30;
      const cols = [['To do', 'todo'], ['Doing', 'doing'], ['Review', 'review'], ['Done', 'done']];
      const lim = wR.value >= NOLIMIT ? 'no WIP limit' : 'WIP limit ' + wR.value;
      const bx1 = gap + cw + gap, bx2 = gap + (cw + gap) * 3 - gap;
      line(ctx, bx1, 12, bx2, 12, { color: wip > (wR.value >= NOLIMIT ? 99 : wR.value) ? C.coral : C.violet, lw: 2 });
      line(ctx, bx1, 12, bx1, 18, { color: C.violet, lw: 2 }); line(ctx, bx2, 12, bx2, 18, { color: C.violet, lw: 2 });
      ctx.font = '600 11px Inter,system-ui,sans-serif'; const lw2 = ctx.measureText(lim).width + 10;
      box(ctx, (bx1 + bx2) / 2 - lw2 / 2, 4, lw2, 16, { fill: C.bg, stroke: null, r: 5 });
      text(ctx, lim, (bx1 + bx2) / 2, 12, { size: 11, color: C.violet, weight: 600 });
      const per = Math.max(1, Math.floor((cw - 6) / 28)), cwid = (cw - 6 - (per - 1) * 4) / per, ch = 11;
      const rows = Math.max(1, Math.floor((H - top - bottom) / (ch + 4)));
      cols.forEach(([name, key], ci) => {
        const x = gap + ci * (cw + gap);
        box(ctx, x, 22, cw, H - 22 - bottom + 4, { fill: '#0f1f40', stroke: C.grid, r: 8, lw: 1 });
        const list = key === 'done' ? done : items.filter(i => i.stage === key);
        const count = key === 'done' ? completions.length : list.length;
        text(ctx, fit(ctx, name + ' ' + count, cw - 6, 12), x + cw / 2, 34, { size: 12, color: key === 'done' ? C.mint : C.ink });
        const maxShow = rows * per;
        list.slice(0, key === 'done' ? maxShow : maxShow).forEach((it, j) => {
          if (j >= maxShow) return;
          const cx = x + 3 + (j % per) * (cwid + 4), cy = top + Math.floor(j / per) * (ch + 4);
          const age = (it.end || now) - it.arr;
          const col = age < 6 ? C.mint : age < 15 ? C.amber : C.coral;
          ctx.globalAlpha = key === 'done' ? Math.max(0.25, 1 - j / maxShow) : 1;
          box(ctx, cx, cy, cwid, ch, { fill: col + (key === 'todo' ? '88' : 'dd'), stroke: null, r: 3 });
          if (key === 'doing' || key === 'review') {
            const pr = key === 'doing' ? it.dev / it.devN : it.rev / it.revN;
            box(ctx, cx, cy + ch - 3, Math.max(1, cwid * clamp(pr, 0, 1)), 3, { fill: '#ffffff', stroke: null, r: 1 });
          }
          ctx.globalAlpha = 1;
        });
        if (key !== 'done' && list.length > maxShow) text(ctx, '+' + (list.length - maxShow) + ' more', x + cw / 2, H - bottom - 4, { size: 11, color: C.coral });
      });
      const inSys = items.length;
      const ll = thr > 0.01 ? (inSys / thr) : 0;
      const msg = (inSys >= CAP ? 'Board full. ' : '') + `Little's law: ${inSys} in system ÷ ${thr.toFixed(2)}/day ≈ ${thr > 0.01 ? ll.toFixed(0) + ' days' : 'waiting for data'}`;
      text(ctx, fit(ctx, msg, W - 16, 11.5, 500), 8, H - 12, { align: 'left', size: 11.5, color: C.mute, weight: 500 });
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// brooks: communication graph and a late-project staffing model
// =====================================================================
function brooksSim(add, at) {
  const team0 = 4, W0 = 120, c = 0.05, R = 10, mentor = 0.6;
  let rem = W0, fin = null; const pts = [rem];
  for (let w = 0; w < 60; w++) {
    const n = team0 + (w >= at ? add : 0), per = 1 - Math.min(0.7, c * (n - 1));
    const ramp = w >= at && w - at < R;
    const vets = Math.max(0, team0 * per - (ramp ? add * mentor : 0));
    const nw = w >= at ? add * per * Math.min(1, (w - at + 0.5) / R) : 0;
    const out = vets + nw;
    if (rem > 0 && out > 0 && rem - out <= 0 && fin === null) fin = w + rem / out;
    rem = Math.max(0, rem - out); pts.push(rem);
  }
  return { pts, fin: fin === null ? 60 : fin };
}
register('brooks', root => {
  const s = stage(root, { ratio: '16/11' });
  const ctl = row(root);
  const aR = range(ctl, 'People added', { min: 0, max: 10, value: 4, fmt: v => '+' + v });
  const wR = range(ctl, 'Added at week', { min: 2, max: 30, value: 18, fmt: v => 'week ' + v });
  const st = stats(root, [['Communication paths', '0'], ['Finish, no one added', '0'], ['Finish, people added', '0']]);
  caption(root, 'What to notice: paths grow with the square of team size. In this model (4 people, planned for 26 weeks, really 35), adding people early helps a little; adding them late costs ramp-up and mentoring time and finishes later. A rough model, not a law of physics.');
  const nodes = [];
  return {
    frame(dt, t) {
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const add = aR.value, at = wR.value, n = 4 + add, paths = n * (n - 1) / 2;
      while (nodes.length < n) nodes.push({ sc: 0 });
      nodes.forEach((nd, i) => { nd.sc = lerp(nd.sc, i < n ? 1 : 0, Math.min(1, dt * 8)); });
      const wide = W >= 520;
      const gA = wide ? { x: 0, y: 0, w: W * 0.38, h: H } : { x: 0, y: 0, w: W, h: H * 0.4 };
      const cA = wide ? { x: W * 0.38, y: 0, w: W * 0.62, h: H } : { x: 0, y: H * 0.4, w: W, h: H * 0.6 };
      // graph
      const gx = gA.x + gA.w / 2, gy = gA.y + gA.h / 2 + (wide ? 0 : 4), R = Math.max(20, Math.min(gA.w, gA.h) / 2 - 18);
      const P = nodes.map((nd, i) => { const a = -Math.PI / 2 + i / Math.max(1, n) * Math.PI * 2 + t * 0.05; return { x: gx + Math.cos(a) * R, y: gy + Math.sin(a) * R, i }; });
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) line(ctx, P[i].x, P[i].y, P[j].x, P[j].y, { color: i >= 4 || j >= 4 ? '#a9742c66' : '#3c5a9466', lw: 1 });
      for (let i = 0; i < nodes.length; i++) if (nodes[i].sc > 0.05) dot(ctx, P[i].x, P[i].y, 6 * nodes[i].sc, i < 4 ? C.blue : C.amber);
      text(ctx, n + ' people', gx, gy - 8, { size: 12, color: C.ink });
      text(ctx, nf(paths) + ' paths', gx, gy + 9, { size: 12, color: C.amber });
      // chart
      const base = brooksSim(0, at), withA = brooksSim(add, at);
      const x0 = cA.x + 34, x1 = cA.x + cA.w - 12, y0 = cA.y + 22, y1 = cA.y + cA.h - 22;
      const X = w => x0 + w / 60 * (x1 - x0), Y = v => y1 - v / 120 * (y1 - y0);
      text(ctx, 'Work left', x0 - 4, y0 - 12, { align: 'left', size: 11, color: C.mute, weight: 500 });
      line(ctx, x0, y1, x1, y1, { color: C.line }); line(ctx, x0, y0, x0, y1, { color: C.line });
      for (const w of [0, 20, 40, 60]) text(ctx, 'wk ' + w, X(w), y1 + 12, { size: 11, color: C.mute, weight: 500 });
      const dl = 26;
      line(ctx, X(dl), y0, X(dl), y1, { color: C.coral, dash: [4, 4] });
      text(ctx, 'plan', X(dl) + 3, y0 + 2, { align: 'left', size: 11, color: C.coral });
      line(ctx, X(at), y0 + 14, X(at), y1, { color: C.mint, dash: [2, 4] });
      const draw = (pts, col, lw) => { ctx.beginPath(); pts.forEach((v, w) => { const x = X(w), y = Y(v); w ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke(); };
      draw(base.pts, C.grey, 2); draw(withA.pts, C.amber, 2.5);
      dot(ctx, X(base.fin), y1, 4, C.grey); dot(ctx, X(withA.fin), y1, 5, C.amber);
      const d = withA.fin - base.fin;
      st.set(0, nf(paths), paths <= 15 ? 'good' : paths <= 45 ? 'warn' : 'bad');
      st.set(1, 'week ' + base.fin.toFixed(1));
      st.set(2, 'week ' + withA.fin.toFixed(1), add === 0 ? '' : d < -0.5 ? 'good' : d > 0.5 ? 'bad' : 'warn');
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// designdoc: tap through a design doc skeleton
// =====================================================================
const DOC = [
  ['Context', 'Why this work, why now, and what exists today. Describe the problem before any solution.', '"We need a new notifications service."', '"Order emails are sent inside the checkout request. At peak this adds over a second to checkout, and a failed send can fail the order. Missing emails are a top support complaint."', 'What happens if we do nothing?'],
  ['Goals and non-goals', 'What success looks like, measurably, and what you are deliberately not doing. Non-goals stop scope creep.', '"Make notifications better and more scalable."', '"Goals: checkout p95 under 400 ms; 99.9% of emails sent within 5 minutes. Non-goals: SMS and push (next quarter), redesigning templates."', 'How will we know it worked, and what is out of scope?'],
  ['Options considered', 'At least two real alternatives with honest trade-offs, including the boring one.', '"We will use a message broker." (no alternatives)', '"A: a jobs table polled by workers (simple, fine for modest volume). B: a managed queue (absorbs spikes, adds a vendor). C: an email provider\'s batch API. Compared on effort, cost and failure modes."', 'Why not the simplest option?'],
  ['Decision', 'The option chosen and the reasons, tied back to the goals. Say what you are giving up.', '"Option B is best."', '"Option B, because peak traffic is many times the average and a managed queue absorbs it without us running brokers. We accept some lock-in; the producer sits behind an interface."', 'Which goal does this serve, and what are we trading away?'],
  ['Risks and mitigations', 'What could go wrong, how likely and how bad, and what you will do about it.', '"No major risks."', '"Duplicate emails if a worker retries after sending: make sends idempotent with a message id. Queue outage: fall back to the jobs table and alert when the backlog is 10 minutes old."', 'What is the worst realistic failure, and how would we notice?'],
  ['Rollout and rollback', 'How the change reaches production safely, what you watch, and how to undo it.', '"Deploy on Friday evening."', '"Behind a feature flag: 1% of traffic for a day, then 10%, 50%, 100%, watching email delay and error dashboards. Rollback: turn the flag off; the old path stays for two weeks."', 'If this breaks at 2 a.m., what does the on-call engineer do?'],
  ['Open questions', 'What you do not know yet, and who will answer it. Honest gaps invite useful review.', '(section missing)', '"Do marketing emails share this path? (Marketing lead, by Friday.) How long must send logs be kept? (Legal team.)"', 'Who must sign off, and what are we still guessing?']
];
register('designdoc', root => {
  const wrap = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px' });
  const doc = h('div', { class: 'dark', style: 'display:flex;flex-direction:column;gap:6px' });
  doc.append(h('div', { style: 'font:600 16px "Space Grotesk",sans-serif' }, 'Design doc: move order emails out of checkout'));
  doc.append(h('div', { style: 'font-size:12.5px;opacity:.7;margin-bottom:4px' }, 'Status: in review · Reviewers: 3 · 4 pages'));
  const detail = h('div', { class: 'panel', style: 'display:flex;flex-direction:column;gap:8px' });
  wrap.append(doc, detail); root.append(wrap);
  const seen = new Set();
  const st = stats(root, [['Sections read', '0 of 7'], ['Reviewer questions ready', '0']]);
  caption(root, 'What to notice: the weak versions are not wrong, they are empty. Each good version gives a reviewer something specific to agree or disagree with, which is the whole point of writing it down before building.');
  const btns = DOC.map(([name], i) => {
    const bars = h('span', { style: 'display:flex;flex-direction:column;gap:3px;margin-top:5px' }, [0, 1].map(k => h('span', { style: `display:block;height:4px;border-radius:2px;background:currentColor;opacity:.25;width:${[92, 70, 84, 60, 78, 66, 88][(i + k) % 7]}%` })));
    const b = h('button', { type: 'button', 'aria-pressed': 'false', style: 'text-align:left;display:flex;flex-direction:column;align-items:stretch;padding:8px 12px;min-height:48px' }, [h('span', {}, (i + 1) + '. ' + name), bars]);
    b.addEventListener('click', () => show(i));
    doc.append(b); return b;
  });
  function show(i) {
    const [name, what, weak, good, ask] = DOC[i];
    seen.add(i);
    btns.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    detail.textContent = '';
    detail.append(h('h4', { style: 'margin:0' }, name));
    detail.append(h('p', { style: 'margin:0' }, what));
    detail.append(h('div', {}, [h('span', { class: 'chip bad' }, 'Weak'), h('p', { style: 'margin:6px 0 0;font-size:15px' }, weak)]));
    detail.append(h('div', {}, [h('span', { class: 'chip good' }, 'Good'), h('p', { style: 'margin:6px 0 0;font-size:15px' }, good)]));
    detail.append(h('p', { class: 'tip', style: 'margin:4px 0 0' }, [h('b', {}, 'A reviewer will ask: '), ask]));
    st.set(0, seen.size + ' of 7', seen.size === 7 ? 'good' : '');
    st.set(1, String(seen.size), seen.size === 7 ? 'good' : '');
  }
  show(0);
  return {};
});

// =====================================================================
// buildbuy: cumulative cost curves with break-even
// =====================================================================
register('buildbuy', root => {
  const s = stage(root, { ratio: '16/11' });
  const info = hud(s, 'r');
  const ctl = row(root);
  const eR = range(ctl, 'Build effort', { min: 1, max: 36, value: 8, fmt: v => v + ' person-months' });
  const mR = range(ctl, 'Upkeep after launch', { min: 0, max: 2, step: 0.1, value: 0.4, fmt: v => v.toFixed(1) + ' p-m / month' });
  const tR = range(ctl, 'Cost of one person-month', { min: 2, max: 30, value: 10, fmt: v => v + 'k' });
  const sR = range(ctl, 'Subscription', { min: 0.2, max: 20, step: 0.2, value: 3, fmt: v => v.toFixed(1) + 'k / month' });
  const yR = range(ctl, 'Years', { min: 1, max: 10, value: 5, fmt: v => v + (v > 1 ? ' years' : ' year') });
  const ctl2 = row(root);
  let strat = 'supporting', disc = false;
  seg(ctl2, [['commodity', 'Commodity'], ['supporting', 'Supporting'], ['core', 'Core domain']], 'supporting', v => { strat = v; });
  toggle(ctl2, 'Discount future money (10%/yr)', false, v => { disc = v; });
  const st = stats(root, [['Build, total', '0'], ['Buy, total', '0'], ['Break-even', 'none']]);
  const rec = h('p', { class: 'panel', style: 'margin:0' });
  root.append(rec);
  caption(root, 'What to notice: building costs a lump up front and then upkeep forever; buying costs a steady fee. Push upkeep up and break-even runs off the chart. Amounts are in thousands of any currency, and the model is deliberately simple.');
  return {
    frame() {
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const team = tR.value, months = yR.value * 12, buildM = Math.max(1, eR.value / 2);
      const df = m => disc ? Math.pow(1.1, -m / 12) : 1;
      const B = [0], Y = [0];
      let b = 0, y = 0, be = null;
      for (let m = 0; m < months; m++) {
        const bm = m < buildM ? (eR.value * team) / buildM * Math.min(1, buildM - m) : mR.value * team;
        const ym = (m === 0 ? team : 0) + sR.value + 0.1 * team;
        b += bm * df(m); y += ym * df(m); B.push(b); Y.push(y);
        if (be === null && m + 1 > buildM && b <= y) be = m + 1;
      }
      const maxV = Math.max(b, y, 1) * 1.08;
      const x0 = 54, x1 = W - 14, y0 = 40, y1 = H - 28;
      const X = m => x0 + m / months * (x1 - x0), V = v => y1 - v / maxV * (y1 - y0);
      // build period shading
      box(ctx, x0, y0, Math.max(1, X(Math.min(buildM, months)) - x0), y1 - y0, { fill: '#ffb5471a', stroke: null, r: 0 });
      text(ctx, fit(ctx, 'building: no value yet', X(Math.min(buildM, months)) - x0 - 6, 11, 500), x0 + 4, y1 - 10, { align: 'left', size: 11, color: C.amber, weight: 500 });
      for (let k = 0; k <= 4; k++) { const v = maxV * k / 4; line(ctx, x0, V(v), x1, V(v), { color: C.grid, lw: 1 }); text(ctx, nf(v) + 'k', x0 - 5, V(v), { align: 'right', size: 11, color: C.mute, weight: 500 }); }
      for (let yy = 0; yy <= yR.value; yy++) if (yR.value <= 5 || yy % 2 === 0) text(ctx, 'y' + yy, X(yy * 12), y1 + 13, { size: 11, color: C.mute, weight: 500 });
      const draw = (A, col) => { ctx.beginPath(); A.forEach((v, m) => { m ? ctx.lineTo(X(m), V(v)) : ctx.moveTo(X(m), V(v)); }); ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.stroke(); };
      draw(Y, C.blue); draw(B, C.amber);
      const lab = (str, v, col) => text(ctx, str, x1 - 2, V(v) + (V(v) < y0 + 14 ? 12 : -10), { align: 'right', size: 12, color: col });
      if (Math.abs(V(b) - V(y)) < 18) { lab('Build', b, C.amber); text(ctx, 'Buy', x1 - 46, V(y) + (V(y) < y0 + 14 ? 12 : -10), { align: 'right', size: 12, color: C.blue }); }
      else { lab('Build', b, C.amber); lab('Buy', y, C.blue); }
      if (be !== null) { dot(ctx, X(be), V(B[be]), 6, C.mint); text(ctx, 'break-even', X(be), V(B[be]) + 16, { size: 11, color: C.mint }); }
      info.textContent = disc ? 'discounted (NPV)' : 'plain totals';
      st.set(0, nf(b) + 'k', b <= y ? 'good' : 'bad');
      st.set(1, nf(y) + 'k', y < b ? 'good' : 'bad');
      st.set(2, be === null ? 'not within ' + yR.value + (yR.value > 1 ? ' years' : ' year') : (be / 12).toFixed(1) + ' years', be === null ? 'warn' : 'good');
      const cheaper = b <= y ? 'build' : 'buy';
      const msg = {
        commodity: cheaper === 'buy' ? 'Commodity and buying is cheaper: buy (or use open source). Nobody chooses your product for its in-house version of this.' : 'Commodity, and building looks cheaper on paper. Check the upkeep estimate: teams routinely underestimate maintenance, security fixes and on-call. Buying still often wins.',
        supporting: cheaper === 'buy' ? 'Supporting capability and buying is cheaper: buy or adapt open source, and keep an export path to limit lock-in.' : 'Supporting capability and building pays off here. Reasonable if nothing on the market fits; keep the scope small.',
        core: cheaper === 'buy' ? 'Core domain: this is where you compete. Building can be right even though it costs more: you control the roadmap, the knowledge stays in the team, and rivals cannot buy the same thing.' : 'Core domain and building is cheaper too: build it. Invest in its quality; this is the code that makes your product different.'
      }[strat];
      if (rec.textContent !== msg) rec.textContent = msg;
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// goodhart: reward a metric and watch behaviour drift from the goal
// =====================================================================
const GOOD = {
  loc: { name: 'Lines of code', m: 0.06, g1: 1.6, tp: 8, g2: 0.9, ev: [[3, 'Copy and paste beats writing a reusable helper'], [11, 'Reviews slow down: diffs are enormous'], [20, 'Bug count grows with code size'], [33, 'Deleting dead code now looks "unproductive"']] },
  tickets: { name: 'Tickets closed', m: 0.07, g1: 1.4, tp: 7, g2: 0.7, ev: [[3, 'Work gets split into tiny tickets'], [10, 'Hard, important problems avoided: they close slowly'], [19, 'Quick fixes reopen as new tickets and count twice'], [31, 'Nobody owns cross-team problems any more']] },
  coverage: { name: 'Test coverage', m: 0.035, g1: 1.8, tp: 10, g2: 0.6, ev: [[4, 'Tests that run code but assert nothing'], [12, 'Trivial getters tested to pad the number'], [22, 'Coverage hits 90%; real bugs still escape'], [34, 'Slow, brittle tests make every change harder']] },
  points: { name: 'Story points', m: 0.055, g1: 1.2, tp: 6, g2: 0.5, ev: [[3, 'Estimates inflate: a 3 becomes an 8'], [10, 'Velocity doubles; delivered features do not'], [21, 'Planning loses meaning: points are now currency'], [32, 'Teams argue about points, not about users']] },
  balanced: { name: 'Goals, signals, metrics', m: 0.016, g1: 1.5, tp: 99, g2: 0, ev: [[3, 'Goal written first: users get value sooner'], [10, 'Speed metric paired with a quality metric'], [20, 'A survey catches friction the numbers missed'], [32, 'Metrics reviewed, one retired as misleading']] }
};
register('goodhart', root => {
  const s = stage(root, { ratio: '16/10' });
  const ctl = row(root);
  let key = 'loc', wk = 0, paused = false;
  seg(ctl, [['loc', 'Lines of code'], ['tickets', 'Tickets closed'], ['coverage', 'Test coverage'], ['points', 'Story points'], ['balanced', 'Goal + paired signals']], 'loc', v => { key = v; wk = 0; });
  button(ctl, 'Restart', () => { wk = 0; });
  toggle(ctl, 'Pause', false, v => { paused = v; });
  const st = stats(root, [['Rewarded metric', '+0%'], ['Real goal', '+0%'], ['Weeks', '0']]);
  caption(root, 'What to notice: every single-number target goes up and to the right, while the real goal (working software people value) stalls or falls once people learn to game it. The balanced option grows slower on paper and better in reality.');
  const metric = (g, t) => 100 * (1 + g.m * t);
  const goal = (g, t) => 100 + g.g1 * Math.min(t, g.tp) - g.g2 * Math.max(0, t - g.tp) + Math.sin(t * 1.3) * 0.8;
  return {
    frame(dt) {
      if (!paused) wk = Math.min(52, wk + dt * 4);
      const g = GOOD[key];
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const x0 = 40, x1 = W - 14, y0 = 26, y1 = H - 64;
      const maxV = Math.max(metric(g, 52), 160), minV = 60;
      const X = t => x0 + t / 52 * (x1 - x0), Y = v => y1 - (v - minV) / (maxV - minV) * (y1 - y0);
      for (const v of [100, Math.round((100 + maxV) / 2), Math.round(maxV)]) { line(ctx, x0, Y(v), x1, Y(v), { color: C.grid, lw: 1 }); text(ctx, String(v), x0 - 5, Y(v), { align: 'right', size: 11, color: C.mute, weight: 500 }); }
      for (const t of [0, 13, 26, 39, 52]) text(ctx, 'wk ' + t, X(t), y1 + 12, { size: 11, color: C.mute, weight: 500 });
      const plot = (f, col, lw) => { ctx.beginPath(); for (let t = 0; t <= wk; t += 0.5) { const x = X(t), y = Y(f(g, t)); t ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke(); };
      plot(metric, C.amber, 2.5); plot(goal, C.mint, 2.5);
      const mv = metric(g, wk), gv = goal(g, wk);
      dot(ctx, X(wk), Y(mv), 4, C.amber); dot(ctx, X(wk), Y(gv), 4, C.mint);
      text(ctx, fit(ctx, g.name, 150, 12), x0 + 6, y0 - 10, { align: 'left', size: 12, color: C.amber });
      text(ctx, 'Real goal', x1, y0 - 10, { align: 'right', size: 12, color: C.mint });
      let last = null;
      for (const [t, m] of g.ev) if (t <= wk) { last = [t, m]; dot(ctx, X(t), y1, 4, key === 'balanced' ? C.mint : C.coral); }
      if (last) {
        text(ctx, 'Week ' + last[0] + ':', 10, H - 40, { align: 'left', size: 11.5, color: C.mute, weight: 500 });
        text(ctx, fit(ctx, last[1], W - 20, 12.5, 600), 10, H - 22, { align: 'left', size: 12.5, color: key === 'balanced' ? C.mint : C.coral });
      }
      const pm = mv - 100, pg = gv - 100;
      st.set(0, (pm >= 0 ? '+' : '') + pm.toFixed(0) + '%', 'good');
      st.set(1, (pg >= 0 ? '+' : '') + pg.toFixed(0) + '%', pg > 15 ? 'good' : pg > 0 ? 'warn' : 'bad');
      st.set(2, String(Math.floor(wk)));
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// risks: a likelihood x impact matrix and the risk register it implies
// =====================================================================
const RISKS = [
  ['quit', 'Key engineer leaves', 'Engineer leaves', [2, 3], ['Stop one person owning a critical system: rotate ownership now.', 'Pair, document and review so at least two people know each system.', 'Keep a support contract with a firm that knows your stack.', 'Accept it, and keep onboarding notes current.']],
  ['api', 'Third-party API raises prices or shuts down', 'API pricing', [2, 2], ['Keep it out of the core flow; choose a standard alternative.', 'Wrap it behind an interface and keep a tested fallback provider.', 'Negotiate a multi-year contract with price caps.', 'Accept it and review the vendor once a year.']],
  ['mig', 'Data lost in a database migration', 'Migration loss', [1, 3], ['Do not migrate in place: build the new store alongside and switch over.', 'Test backups, rehearse on a copy, migrate in small batches.', 'Use a managed migration service with a recovery guarantee, and keep verified backups.', 'Never accept data loss blindly; at minimum keep tested backups.']],
  ['scope', 'A stakeholder keeps adding scope', 'Scope creep', [3, 2], ['Freeze this release\'s scope in writing; new ideas go to the next one.', 'Agree goals and non-goals; review every change against them.', 'Make the product owner arbitrate and own scope decisions.', 'Accept it, and re-plan dates openly each time scope grows.']],
  ['region', 'Cloud region outage', 'Region outage', [1, 3], ['Do not run critical services in a single region.', 'Spread across zones, test failover, keep backups in another region.', 'Lean on the provider\'s guarantee and business interruption insurance.', 'Accept rare downtime for non-critical internal tools.']],
  ['breach', 'Breach of user data', 'Data breach', [2, 3], ['Do not collect data you do not need.', 'Encrypt, grant least privilege, review security, scan dependencies.', 'Buy cyber insurance and keep an incident response firm on retainer.', 'Not acceptable for personal data; the law expects protection.']],
  ['ai', 'AI-generated code hides subtle bugs', 'AI code bugs', [2, 2], ['Keep agents off critical paths unless a human designed the change.', 'Require tests, human review and small diffs for agent changes.', 'Use vetted libraries for auth, crypto and payments instead of generated code.', 'Accept it for throwaway prototypes only.']],
  ['est', 'Estimates turn out far too low', 'Low estimates', [3, 3], ['Run a spike on the riskiest unknown before committing to dates.', 'Give ranges, track progress weekly, deliver in thin slices.', 'Fix-price a well-defined part with an outside vendor.', 'Accept it, and keep a visible schedule buffer.']]
];
const RESP = ['Avoid', 'Reduce', 'Transfer', 'Accept'];
const respFor = (L, I) => { const sc = L * I; if (L === 3 && I === 3) return 0; if (L === 1 && I === 3) return 2; if (sc >= 3) return 1; return 3; };
register('risks', root => {
  const place = {}; let sel = null;
  const pool = h('div', { class: 'chips', style: 'gap:8px' });
  const grid = h('div', { style: 'display:grid;grid-template-columns:auto repeat(3,minmax(0,1fr));gap:6px;align-items:stretch' });
  const ctl = row(root);
  root.append(h('p', { class: 'caption', style: 'margin:0' }, 'Tap a risk, then tap the cell where you think it belongs. Tap a placed risk to move it.'));
  root.append(pool, grid);
  button(ctl, 'Suggest a typical placement', () => { for (const r of RISKS) place[r[0]] = r[3].slice(); sel = null; render(); });
  button(ctl, 'Clear', () => { for (const k in place) delete place[k]; sel = null; render(); });
  const st = stats(root, [['Placed', '0 of 8'], ['Act now (score 6+)', '0'], ['Accept and watch', '0']]);
  const reg = h('div', { class: 'tbl' });
  root.append(reg);
  caption(root, 'What to notice: the response follows from the cell. Likely and severe: avoid it by changing the plan. Rare but severe: transfer it or prepare a fallback. Small: accept and watch. Your judgement is in where you place each risk.');
  const lvl = ['', 'Low', 'Medium', 'High'];
  const tone = sc => sc >= 6 ? 'var(--bad)' : sc >= 3 ? 'var(--sun)' : 'var(--aqua)';
  function render() {
    pool.textContent = ''; grid.textContent = ''; reg.textContent = '';
    const unplaced = RISKS.filter(r => !place[r[0]]);
    if (!unplaced.length) pool.append(h('span', { class: 'chip good' }, 'All risks placed'));
    for (const r of unplaced) {
      const b = h('button', { type: 'button', 'aria-pressed': String(sel === r[0]), style: 'font-size:13.5px;padding:0 12px' }, r[1]);
      b.addEventListener('click', () => { sel = sel === r[0] ? null : r[0]; render(); });
      pool.append(b);
    }
    grid.append(h('span', {}), ...[1, 2, 3].map(i => h('b', { style: 'font-size:12.5px;text-align:center;color:var(--mute)' }, lvl[i] + ' impact')));
    for (const L of [3, 2, 1]) {
      grid.append(h('b', { style: 'font-size:12.5px;color:var(--mute);writing-mode:vertical-rl;transform:rotate(180deg);text-align:center' }, lvl[L] + ' likelihood'));
      for (const I of [1, 2, 3]) {
        const sc = L * I;
        const cell = h('div', { role: 'button', tabindex: '0', 'aria-label': `Likelihood ${lvl[L]}, impact ${lvl[I]}`, style: `min-height:84px;border-radius:12px;padding:6px;display:flex;flex-direction:column;gap:4px;cursor:pointer;border:1px solid var(--line);background:color-mix(in srgb,${tone(sc)} ${sc >= 6 ? 24 : 16}%,var(--card))` });
        cell.append(h('span', { style: 'font-size:11.5px;font-weight:700;color:var(--mute)' }, RESP[respFor(L, I)] + ' · ' + sc));
        for (const r of RISKS) if (place[r[0]] && place[r[0]][0] === L && place[r[0]][1] === I) {
          const b = h('button', { type: 'button', 'aria-pressed': String(sel === r[0]), style: 'font-size:12px;padding:2px 6px;min-height:34px;line-height:1.2;white-space:normal' }, r[2]);
          b.addEventListener('click', e => { e.stopPropagation(); sel = sel === r[0] ? null : r[0]; render(); });
          cell.append(b);
        }
        const drop = () => { if (sel) { place[sel] = [L, I]; sel = null; render(); } };
        cell.addEventListener('click', drop);
        cell.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drop(); } });
        grid.append(cell);
      }
    }
    const placed = RISKS.filter(r => place[r[0]]).map(r => { const [L, I] = place[r[0]]; return { r, L, I, sc: L * I, resp: respFor(L, I) }; }).sort((a, b) => b.sc - a.sc);
    if (placed.length) {
      const tb = h('table', { class: 'stack' });
      tb.append(h('tr', {}, ['Risk', 'L x I', 'Response', 'What to do'].map(t => h('th', {}, t))));
      for (const p of placed) tb.append(h('tr', {}, [h('td', {}, p.r[1]), h('td', {}, `${lvl[p.L]} x ${lvl[p.I]} = ${p.sc}`), h('td', {}, h('b', { style: `color:${tone(p.sc)}` }, RESP[p.resp])), h('td', {}, p.r[4][p.resp])]));
      reg.append(tb);
    }
    st.set(0, placed.length + ' of 8', placed.length === 8 ? 'good' : '');
    st.set(1, String(placed.filter(p => p.sc >= 6).length), placed.some(p => p.sc >= 6) ? 'bad' : '');
    st.set(2, String(placed.filter(p => p.resp === 3).length));
  }
  render();
  return {};
});
