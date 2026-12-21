import { register, stage, hud, row, button, seg, range, caption, stats, h, C, box, text, line, arrow, dot, rnd, clamp, lerp } from './core.js';

// ---------------------------------------------------------------------------
// lifespan: how expected lifespan and team size change which practices are needed
// ---------------------------------------------------------------------------
register('lifespan', root => {
  const LIFE = [['1 day', 1 / 365], ['1 week', 7 / 365], ['1 month', 1 / 12], ['6 months', 0.5], ['1 year', 1], ['3 years', 3], ['10 years', 10], ['20 years', 20]];
  const TEAM = [1, 2, 5, 10, 25, 100, 500, 2000];
  let li = 2, ti = 0, play = 0;
  const s = stage(root, { ratio: '16/9' });
  const info = hud(s, 'r');
  const ctl = row(root);
  range(ctl, 'Expected lifespan', { min: 0, max: LIFE.length - 1, value: li, fmt: v => LIFE[Math.round(v)][0] }, v => { li = Math.round(v); play = 0; update(); });
  range(ctl, 'Engineers touching it', { min: 0, max: TEAM.length - 1, value: ti, fmt: v => String(TEAM[Math.round(v)]) }, v => { ti = Math.round(v); update(); });
  const st = stats(root, [['Dependency upgrades to absorb', '0'], ['People who will join or leave', '0'], ['Sustainability need', 'Low']]);
  const list = h('div', { class: 'kv', style: 'margin:0' }); root.append(list);
  caption(root, 'What to notice: the code is the same in every setting. Time and people are what turn "nice to have" practices into ones you cannot live without.');

  // practice: [name, fn(years, team) -> [level 0..2, why]]
  const P = [
    ['Version control', (y, n) => y < 7 / 365 && n < 2 ? [1, 'Cheap insurance even for a quick script.'] : [2, 'Needed the moment work spans days or people: history, undo, parallel work.']],
    ['Automated tests', (y, n) => y >= 0.5 || n >= 10 ? [2, `Over ${LIFE[li][0]} you will change this code many times. Tests are what make those changes safe.`] : y >= 1 / 12 || n >= 5 ? [1, 'Useful, but a manual check may still be cheaper at this size.'] : [0, 'For code thrown away soon, a quick manual check is enough.']],
    ['Code review', (y, n) => n >= 2 && y >= 1 / 12 ? [2, 'More than one person changes it, so knowledge must spread and mistakes need a second pair of eyes.'] : y >= 1 ? [1, 'Solo but long-lived: future you is a different person. Self-review or an occasional reviewer helps.'] : [0, 'One person, short life: review would cost more than it saves.']],
    ['Continuous integration', (y, n) => n >= 5 || y >= 1 ? [2, 'Many changes from many hands. Every change must be built and tested automatically.'] : [0, 'Running tests on your own machine is fine for now.']],
    ['Written design docs', (y, n) => n >= 10 || y >= 3 ? [2, 'Nobody can hold the design in their head, and the original authors will move on. Write decisions down with the reasons.'] : n >= 5 || y >= 1 ? [1, 'A short README and notes on key decisions pay off.'] : [0, 'The design fits in one head.']],
    ['Style guide and auto-formatting', (y, n) => n >= 10 ? [2, 'Consistency lets anyone read anyone\'s code. Automate it so nobody argues in review.'] : n >= 2 ? [1, 'A formatter avoids pointless diffs.'] : [0, 'Your own habits are consistent enough.']],
    ['Dependency upgrade policy', (y, n) => y >= 1 ? [2, 'Libraries and platforms will move under you. Upgrade small and often, or face one huge, risky upgrade later.'] : y >= 0.5 ? [1, 'You may need one security patch. Know how to do it.'] : [0, 'Pin versions and move on.']],
    ['Deprecation process', (y, n) => y >= 3 && n >= 25 ? [2, 'Old systems pile up. You need a way to retire code and migrate its users, or maintenance swallows the team.'] : y >= 3 ? [1, 'Expect to retire parts of this. Plan how.'] : [0, 'It will be gone before it gets old.']]
  ];
  const rows = P.map(([name]) => { const b = h('b', {}, name); const p = h('p', {}, ''); const d = h('div', {}, [b, p]); list.append(d); return { d, b, p }; });

  function counts() {
    const y = LIFE[li][1], n = TEAM[ti];
    const deps = Math.round(y * 12 * Math.min(4, 1 + n / 50)); // monthly-ish upgrades, more deps with a bigger system
    const turnover = Math.round(n * 0.15 * y + (n > 1 ? n * Math.min(1, y) * 0.05 : 0));
    const majors = Math.floor(y / 2);
    const sec = Math.round(y * 6);
    return { y, n, deps, turnover, majors, sec };
  }
  function update() {
    const c = counts();
    let score = 0;
    P.forEach(([name, f], i) => {
      const [lvl, why] = f(c.y, c.n); score += lvl;
      const r = rows[i];
      r.b.textContent = name + (lvl === 2 ? ': essential' : lvl === 1 ? ': helpful' : ': optional');
      r.b.style.color = lvl === 2 ? 'var(--acc)' : lvl === 1 ? 'var(--aqua)' : 'var(--mute)';
      r.d.style.opacity = lvl === 0 ? '0.6' : '1';
      r.p.textContent = why;
    });
    st.set(0, String(c.deps), c.deps > 50 ? 'bad' : c.deps > 6 ? 'warn' : 'good');
    st.set(1, String(c.turnover), c.turnover > 20 ? 'bad' : c.turnover > 1 ? 'warn' : 'good');
    const need = score >= 13 ? 'Very high' : score >= 9 ? 'High' : score >= 5 ? 'Medium' : 'Low';
    st.set(2, need, score >= 13 ? 'bad' : score >= 9 ? 'warn' : 'good');
  }
  update();

  return {
    frame(dt) {
      play = Math.min(1, play + dt / 5);
      const c = counts(), ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const x0 = Math.min(118, Math.max(100, W * 0.3)), x1 = W - 16;
      const lanes = [['Upgrades', C.blue, c.deps], ['Security fixes', C.coral, c.sec], ['Platform moves', C.violet, c.majors], ['People change', C.amber, c.turnover], ['New requests', C.mint, Math.round(c.y * 12 * 2)]];
      const top = 44, lh = (H - top - 34) / lanes.length;
      text(ctx, 'What will happen to this code', 12, 18, { align: 'left', size: 12, color: C.mute });
      // axis
      line(ctx, x0, H - 26, x1, H - 26, { color: C.line });
      text(ctx, 'today', x0, H - 12, { size: 11, color: C.mute, align: 'left' });
      text(ctx, LIFE[li][0], x1, H - 12, { size: 11, color: C.mute, align: 'right' });
      const px = lerp(x0, x1, play);
      line(ctx, px, top - 6, px, H - 26, { color: C.amber, lw: 1, dash: [3, 4] });
      lanes.forEach(([name, col, n], i) => {
        const y = top + i * lh + lh / 2;
        text(ctx, name, 12, y, { align: 'left', size: 11, color: C.ink, weight: 500 });
        line(ctx, x0, y, x1, y, { color: '#1b2d55' });
        const shown = Math.min(n, 60);
        for (let k = 0; k < shown; k++) {
          const fx = (k + 0.5) / shown, x = lerp(x0, x1, fx);
          const on = fx <= play;
          dot(ctx, x, y, on ? (shown > 30 ? 2.4 : 3.6) : 2, on ? col : C.grey);
        }
        if (n > 60) text(ctx, 'dense', x1, y - lh * 0.32, { size: 10, color: C.mute, align: 'right', weight: 500 });
      });
      info.textContent = `${TEAM[ti]} engineer${TEAM[ti] > 1 ? 's' : ''}`;
    },
    dispose() { s.dispose(); }
  };
});

// ---------------------------------------------------------------------------
// hyrum: every observable behaviour gets depended on
// ---------------------------------------------------------------------------
register('hyrum', root => {
  const B = [
    { name: 'Returns contacts', doc: true, p: 1 },
    { name: 'Sorted by name', doc: false, p: 0.08, change: 'Sort by date added' },
    { name: 'Replies in ~40 ms', doc: false, p: 0.03, change: 'Make it 5x faster' },
    { name: 'Error text', doc: false, p: 0.05, change: 'Reword the error' },
    { name: 'JSON field order', doc: false, p: 0.025, change: 'Reorder fields' }
  ];
  const MAXU = 500;
  let nUsers = 40, users = [], target = 1, flashT = 0, broken = 0, shipped = false;
  const mk = () => {
    users = [];
    for (let i = 0; i < MAXU; i++) users.push({ fx: Math.random(), fy: Math.random(), deps: B.map(b => Math.random() < b.p), hit: 0 });
  };
  mk();
  const s = stage(root, { ratio: '16/10' });
  const info = hud(s, 'r');
  const ctl = row(root);
  const sel = seg(ctl, B.slice(1).map((b, i) => [i + 1, b.change]), target, v => { target = v; shipped = false; broken = 0; for (const u of users) u.hit = 0; });
  const ctl2 = row(root);
  button(ctl2, 'Ship the change', () => {
    shipped = true; broken = 0; flashT = 1.6;
    for (let i = 0; i < nUsers; i++) { const u = users[i]; u.hit = u.deps[target] ? 1 : 0; if (u.hit) broken++; }
    update();
  }, { primary: true });
  const usr = range(ctl2, 'Users', { min: 0, max: 100, value: 52, fmt: v => String(toN(v)) }, v => { nUsers = toN(v); shipped = false; broken = 0; for (const u of users) u.hit = 0; update(); });
  button(ctl2, 'New users', () => { mk(); shipped = false; broken = 0; update(); });
  function toN(v) { return Math.max(1, Math.round(Math.pow(MAXU, v / 100))); }
  nUsers = toN(52);
  const st = stats(root, [['Users relying on this behaviour', '0'], ['Broken by your change', '0'], ['Chance someone breaks', '0%']]);
  caption(root, 'What to notice: with a handful of users your "harmless" change usually breaks nobody. Slide to hundreds and almost every change breaks someone, even though none of these behaviours was ever promised.');
  function update() {
    let rel = 0; for (let i = 0; i < nUsers; i++) if (users[i].deps[target]) rel++;
    const p = 1 - Math.pow(1 - B[target].p, nUsers);
    st.set(0, String(rel), rel ? 'warn' : 'good');
    st.set(1, shipped ? String(broken) : 'not shipped', shipped ? (broken ? 'bad' : 'good') : '');
    st.set(2, Math.round(p * 100) + '%', p > 0.6 ? 'bad' : p > 0.2 ? 'warn' : 'good');
  }
  update();
  const lay = () => {
    const W = s.w, H = s.h;
    const bw = Math.min(190, W * 0.44), bh = Math.min(40, (H - 60) / B.length - 6);
    const bx = 12, by0 = 40;
    const boxes = B.map((b, i) => ({ x: bx, y: by0 + i * (bh + 6), w: bw, h: bh }));
    const ux0 = bx + bw + 30, ux1 = W - 12, uy0 = 30, uy1 = H - 12;
    return { boxes, ux0, ux1, uy0, uy1 };
  };
  return {
    frame(dt, t) {
      flashT = Math.max(0, flashT - dt);
      const ctx = s.ctx; s.clear();
      const { boxes, ux0, ux1, uy0, uy1 } = lay();
      text(ctx, 'Contacts API', 12, 20, { align: 'left', size: 12, color: C.mute });
      const r = nUsers > 200 ? 2.2 : nUsers > 60 ? 3 : 4.5;
      // dependency lines (only a sample, to keep it cheap)
      const step = Math.max(1, Math.floor(nUsers / 120));
      for (let i = 0; i < nUsers; i += step) {
        const u = users[i], ux = lerp(ux0, ux1, u.fx), uy = lerp(uy0, uy1, u.fy);
        for (let k = 1; k < B.length; k++) if (u.deps[k]) {
          const bb = boxes[k]; const bad = shipped && k === target && u.hit;
          ctx.globalAlpha = bad ? 0.35 + 0.5 * (flashT > 0 ? Math.abs(Math.sin(t * 10)) : 0.4) : (k === target ? 0.28 : 0.12);
          line(ctx, bb.x + bb.w, bb.y + bb.h / 2, ux, uy, { color: bad ? C.coral : (k === target ? C.amber : C.blue), lw: 1 });
        }
      }
      ctx.globalAlpha = 1;
      B.forEach((b, i) => {
        const bb = boxes[i], sel = i === target;
        box(ctx, bb.x, bb.y, bb.w, bb.h, { fill: sel ? '#3a2a12' : '#12233f', stroke: b.doc ? C.mint : (sel ? C.amber : C.line), r: 8, lw: sel ? 2 : 1.5 });
        text(ctx, b.name, bb.x + 10, bb.y + bb.h / 2 - (bb.h > 30 ? 6 : 0), { align: 'left', size: 12 });
        if (bb.h > 30) text(ctx, b.doc ? 'documented' : 'not promised', bb.x + 10, bb.y + bb.h / 2 + 9, { align: 'left', size: 10, color: b.doc ? C.mint : C.mute, weight: 500 });
      });
      for (let i = 0; i < nUsers; i++) {
        const u = users[i], ux = lerp(ux0, ux1, u.fx), uy = lerp(uy0, uy1, u.fy);
        const bad = shipped && u.hit;
        const rel = u.deps[target];
        dot(ctx, ux, uy, bad ? r + 1.5 + (flashT > 0 ? Math.abs(Math.sin(t * 10)) * 2 : 0) : r, bad ? C.coral : rel ? C.amber : C.blue);
      }
      info.textContent = shipped ? (broken ? `${broken} user${broken > 1 ? 's' : ''} broken` : 'nobody broke') : `${nUsers} users`;
    },
    dispose() { s.dispose(); }
  };
});

// ---------------------------------------------------------------------------
// costchange: cost to fix by stage found, and shift left
// ---------------------------------------------------------------------------
register('costchange', root => {
  const S = [
    { n: 'Requirements', short: 'Reqs', m: 1, finds: 'Conversations, examples, prototypes and reviews of the spec. A wrong assumption here costs a sentence to fix.' },
    { n: 'Design', short: 'Design', m: 3, finds: 'Design reviews and design docs. Fixing means redrawing boxes, not rewriting code.' },
    { n: 'Code', short: 'Code', m: 6, finds: 'Compiler errors, linters, static analysis, unit tests and code review before merge.' },
    { n: 'Test', short: 'Test', m: 15, finds: 'Integration and end-to-end tests, QA. Now the fix touches several components and needs re-testing.' },
    { n: 'Release', short: 'Release', m: 30, finds: 'Staging, canary releases, beta users. A fix means a new build and another release cycle.' },
    { n: 'Production', short: 'Prod', m: 80, finds: 'Users, support tickets, monitoring and incidents. Add data repair, customer trust and on-call time to the code fix.' }
  ];
  const base = [6, 8, 22, 28, 14, 22], left = [18, 20, 34, 18, 6, 4];
  let sel = 5, shift = false, cur = base.slice();
  const s = stage(root, { ratio: '16/10' });
  const info = hud(s, '');
  const ctl = row(root);
  const mode = seg(ctl, [[false, 'Typical team'], [true, 'Shift left']], false, v => { shift = v; upd(); });
  const pan = h('div', { class: 'panel' }); root.append(pan);
  const st = stats(root, [['Total cost to fix 100 bugs', '0'], ['Bugs reaching production', '0']]);
  caption(root, 'Tap a stage. The multiples are illustrative (studies disagree a lot on exact numbers); the lesson is the shape: the same bug gets dearer the further it travels.');
  function upd() {
    const tgt = shift ? left : base;
    const tot = tgt.reduce((a, b, i) => a + b * S[i].m, 0);
    st.set(0, tot.toLocaleString('en-US') + ' units', shift ? 'good' : 'bad');
    st.set(1, String(tgt[5]), tgt[5] > 10 ? 'bad' : 'good');
    const z = S[sel];
    pan.replaceChildren(h('h4', {}, `Found in ${z.n.toLowerCase()}: about ${z.m}x to fix`), h('p', {}, z.finds));
  }
  upd();
  const L = () => {
    const W = s.w, H = s.h, n = S.length, padL = 10, padR = 10, top = 52, bot = 46;
    const cw = (W - padL - padR) / n;
    return { W, H, n, padL, cw, top, bot, base: H - bot };
  };
  s.onpointer = (type, x) => {
    if (type !== 'down') return;
    const { padL, cw, n } = L();
    const i = Math.floor((x - padL) / cw); if (i >= 0 && i < n) { sel = i; upd(); }
  };
  return {
    frame(dt) {
      const tgt = shift ? left : base;
      for (let i = 0; i < cur.length; i++) cur[i] = lerp(cur[i], tgt[i], Math.min(1, dt * 5));
      const ctx = s.ctx; s.clear();
      const { W, n, padL, cw, top, base: by } = L();
      const maxH = by - top;
      const sq = v => Math.sqrt(v / 80);
      for (let i = 0; i < n; i++) {
        const x = padL + i * cw, bw = Math.min(56, cw * 0.62), cx = x + cw / 2;
        const bh = Math.max(4, maxH * sq(S[i].m));
        const on = i === sel;
        box(ctx, cx - bw / 2, by - bh, bw, bh, { fill: on ? C.amber : '#5a4520', stroke: on ? '#fff3' : null, r: 6 });
        text(ctx, S[i].m + 'x', cx, by - bh - 10, { size: 12, color: on ? C.amber : C.ink });
        text(ctx, S[i].short, cx, by + 13, { size: 11, color: on ? C.ink : C.mute });
        // bugs found here
        const b = Math.round(cur[i]);
        text(ctx, b + ' bugs', cx, by + 30, { size: 11, color: i === 5 && b > 10 ? C.coral : C.mint, weight: 500 });
      }
      line(ctx, padL, by, W - 10, by, { color: C.line });
      info.textContent = 'cost to fix one bug\n(illustrative)';
    },
    dispose() { s.dispose(); }
  };
});

// ---------------------------------------------------------------------------
// process: waterfall vs iterative vs continuous over 12 months, with a requirement change
// ---------------------------------------------------------------------------
register('process', root => {
  let change = 0, t = 0;
  const s = stage(root, { ratio: '16/8' });
  const ctl = row(root);
  seg(ctl, [[0, 'No change'], [2, 'Change at month 2'], [5, 'Month 5'], [8, 'Month 8']], 0, v => { change = v; t = 0; });
  button(ctl, 'Replay', () => { t = 0; });
  const st = stats(root, [['Waterfall: features live at month 12', '0'], ['Iterative (quarterly)', '0'], ['Continuous (every 2 weeks)', '0'], ['Feature-months of use (W / I / C)', '0']]);
  caption(root, 'Lines show features in users\' hands. When requirements change, waterfall throws away work done against the old plan and slips past the year; short loops lose only the work in progress.');
  const RATE = 10 / 12;
  // wasted months of work when a change hits at month m
  const wasteW = m => m ? 0.5 + 0.35 * m : 0;
  const wasteCycle = (m, cyc, re) => m ? re + 0.35 * (m - Math.floor(m / cyc) * cyc) : 0;
  function shippedCycle(T, cyc, re) {
    const last = Math.floor(T / cyc + 1e-9) * cyc; if (last <= 0) return 0;
    const w = change && last > change ? wasteCycle(change, cyc, re) : 0;
    return Math.min(10, Math.max(0, RATE * (last - w)));
  }
  const wfRelease = () => 10 + wasteW(change);
  const shippedW = T => T >= wfRelease() ? 10 : 0;
  function featMonths(fn) { let a = 0; for (let m = 0; m < 12; m += 0.05) a += fn(m) * 0.05; return a; }
  const models = [
    { n: 'Waterfall', col: C.coral, f: shippedW },
    { n: 'Iterative', col: C.amber, f: T => shippedCycle(T, 3, 0.25) },
    { n: 'Continuous', col: C.mint, f: T => shippedCycle(T, 0.5, 0.1) }
  ];
  return {
    frame(dt) {
      t = Math.min(12, t + dt * 1.4);
      const ctx = s.ctx; s.clear();
      const W = s.w, H = s.h, l = 28, r = W - 12, top = 40, bot = H - (W > 420 ? 44 : 26);
      const X = m => l + (r - l) * m / 12, Y = v => bot - (bot - top) * v / 10;
      // legend
      let lx = 10;
      for (const m of models) { dot(ctx, lx + 5, 16, 5, m.col); text(ctx, m.n, lx + 14, 16, { align: 'left', size: 11 }); lx += 14 + m.n.length * 6.6 + 14; }
      // axes
      for (let v = 0; v <= 10; v += 5) { line(ctx, l, Y(v), r, Y(v), { color: '#1b2d55' }); text(ctx, String(v), l - 6, Y(v), { size: 10, align: 'right', color: C.mute, weight: 500 }); }
      for (let m = 0; m <= 12; m += 3) text(ctx, m === 0 ? 'm0' : 'm' + m, X(m), bot + 11, { size: 10, color: C.mute, weight: 500 });
      if (W > 420) {
        const ph = [['Reqs', 0, 2], ['Design', 2, 4], ['Build', 4, 8.5], ['Test', 8.5, 10]];
        for (const [n, a, b] of ph) { box(ctx, X(a) + 1, bot + 20, X(b) - X(a) - 2, 16, { fill: '#2a1a24', stroke: null, r: 4 }); text(ctx, n, (X(a) + X(b)) / 2, bot + 28, { size: 10, color: C.coral, weight: 500 }); }
        text(ctx, 'waterfall plan', X(10) + 4, bot + 28, { size: 10, color: C.mute, align: 'left', weight: 500 });
      }
      if (change) {
        line(ctx, X(change), top - 4, X(change), bot, { color: C.pink, dash: [4, 4] });
        text(ctx, 'requirements change', clamp(X(change) + 4, l, r - 120), top + 2, { size: 11, color: C.pink, align: 'left' });
      }
      // curves up to t
      models.forEach((m, k) => {
        ctx.beginPath();
        for (let x = 0; x <= t + 1e-6; x += 0.05) { const v = m.f(x); const py = Y(v) - k * 1.5; x === 0 ? ctx.moveTo(X(x), py) : ctx.lineTo(X(x), py); }
        ctx.strokeStyle = m.col; ctx.lineWidth = 2.5; ctx.stroke();
      });
      line(ctx, X(t), top, X(t), bot, { color: '#ffffff30', lw: 1 });
      const res = models.map(m => m.f(Math.min(12, t)));
      st.set(0, res[0].toFixed(0), res[0] >= 9.9 ? 'good' : 'bad');
      st.set(1, res[1].toFixed(1), res[1] >= 9 ? 'good' : 'warn');
      st.set(2, res[2].toFixed(1), res[2] >= 9 ? 'good' : 'warn');
      const fm = models.map(m => featMonths(m.f));
      st.set(3, fm.map(v => v.toFixed(0)).join(' / '), '');
    },
    dispose() { s.dispose(); }
  };
});

// ---------------------------------------------------------------------------
// licenses: what each licence lets you do in common situations
// ---------------------------------------------------------------------------
register('licenses', root => {
  const LIC = ['MIT', 'Apache 2.0', 'GPL v3', 'AGPL v3', 'No licence'];
  const SC = [
    ['closed', 'Ship it inside a closed-source app', [
      ['good', 'Yes. Keep the copyright and licence notice.'],
      ['good', 'Yes. Keep the notice and the NOTICE file.'],
      ['bad', 'Only if your whole app is released under the GPL. Linking it into closed code is the classic trap.'],
      ['bad', 'Same as GPL, and stricter.'],
      ['bad', 'No. Without a licence you have no permission at all, even if the code is public.']]],
    ['modify', 'Modify it and distribute your version', [
      ['good', 'Yes, with the notice kept.'],
      ['good', 'Yes. Mark the files you changed.'],
      ['warn', 'Yes, but your changes must be released as source under the GPL to whoever gets the binary.'],
      ['warn', 'Yes, under the same terms: source for your changes.'],
      ['bad', 'No permission.']]],
    ['saas', 'Run a modified copy only on your servers', [
      ['good', 'Yes.'],
      ['good', 'Yes.'],
      ['good', 'Yes. GPL obligations start when you distribute, and serving a website is not distributing.'],
      ['warn', 'Yes, but users who talk to it over a network must be offered your modified source. This is why AGPL exists.'],
      ['bad', 'No permission.']]],
    ['patent', 'Be protected from contributors\' patent claims', [
      ['warn', 'No explicit patent grant. Usually fine in practice, but weaker.'],
      ['good', 'Yes. Explicit patent grant, which ends if you sue over patents.'],
      ['good', 'Yes. Explicit patent grant.'],
      ['good', 'Yes. Explicit patent grant.'],
      ['bad', 'No rights at all.']]]
  ];
  let cur = 'closed';
  const ctl = row(root);
  const sg = seg(ctl, SC.map(x => [x[0], x[1]]), cur, v => { cur = v; draw(); });
  const tb = h('div', { class: 'tbl' }); root.append(tb);
  const st = stats(root, [['Licences that allow it freely', '0'], ['Allow with conditions', '0']]);
  caption(root, 'Rule of thumb, not legal advice. Permissive licences (MIT, Apache) ask little; copyleft licences (GPL, AGPL) ask you to share alike. Always check with your company\'s legal or open-source policy.');
  function draw() {
    const sc = SC.find(x => x[0] === cur);
    const tbl = h('table', { class: 'stack' });
    tbl.append(h('thead', {}, h('tr', {}, [h('th', {}, 'Licence'), h('th', {}, 'Verdict'), h('th', {}, 'Why')])));
    const body = h('tbody');
    let g = 0, w = 0;
    sc[2].forEach(([tone, why], i) => {
      if (tone === 'good') g++; if (tone === 'warn') w++;
      const lab = tone === 'good' ? 'Allowed' : tone === 'warn' ? 'With conditions' : 'Not allowed';
      body.append(h('tr', {}, [h('td', { 'data-l': 'Licence' }, h('b', {}, LIC[i])), h('td', { 'data-l': 'Verdict' }, h('span', { class: 'chip ' + tone }, lab)), h('td', { 'data-l': 'Why' }, why)]));
    });
    tbl.append(body); tb.replaceChildren(tbl);
    st.set(0, `${g} of 5`, g >= 3 ? 'good' : 'warn');
    st.set(1, `${w} of 5`, w ? 'warn' : '');
  }
  draw();
  return {};
});
