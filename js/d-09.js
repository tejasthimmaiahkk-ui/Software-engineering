import { register, stage, hud, row, button, seg, range, toggle, caption, stats, h, C, box, text, line, arrow, dot, rr, rnd, clamp, lerp } from './core.js';

// ---------- small helpers local to part 9 ----------
const commas = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const sig2 = n => { if (!isFinite(n) || n <= 0) return 0; const p = Math.pow(10, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; };
const fmtSec = s => !isFinite(s) ? '-' : s < 90 ? Math.max(1, Math.round(s)) + ' s' : s < 5400 ? (s / 60).toFixed(s < 600 ? 1 : 0) + ' min' : (s / 3600).toFixed(1) + ' h';
const mono = 'font:500 13px/1.55 "JetBrains Mono",monospace;white-space:pre;overflow-x:auto;margin:0';

// ======================================================================
// quality-oracle: testing finds failures, not the absence of faults
// ======================================================================
register('quality-oracle', root => {
  const impl = y => { if (y % 100 === 0) return false; return y % 4 === 0; };          // the fault: missing the 400 rule
  const spec = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const specBox = h('div', { class: 'panel' }, [
    h('h4', {}, 'isLeapYear(year)'),
    h('p', {}, 'Spec: a year is a leap year if it is divisible by 4, except century years, which are leap years only if divisible by 400. The code has one fault. You can only test it from outside.')
  ]);
  root.append(specBox);
  const codeBox = h('div', { class: 'dark', style: mono + ';display:none' }, 'function isLeapYear(y) {\n  if (y % 100 === 0) return false;  // forgot the 400 rule\n  return y % 4 === 0;\n}');
  root.append(codeBox);
  const ctl = row(root);
  const inp = h('input', { type: 'number', value: '2024', min: '1', max: '9999', 'aria-label': 'Year to test', style: 'width:110px' });
  ctl.append(inp);
  button(ctl, 'Add test', () => add(parseInt(inp.value, 10)), { primary: true });
  let oracle = 'spec';
  seg(ctl, [['spec', 'Oracle: the spec'], ['crash', 'Oracle: "no crash"']], 'spec', v => { oracle = v; render(); });
  const quick = row(root);
  for (const y of [2024, 2023, 1996, 1900, 2100, 2000]) button(quick, String(y), () => add(y));
  let showCode = false;
  toggle(quick, 'Show the code', false, v => { showCode = v; codeBox.style.display = v ? 'block' : 'none'; });
  button(quick, 'Clear', () => { tests = []; render(); });
  const tbody = h('tbody');
  const tbl = h('div', { class: 'tbl' }, h('table', { class: 'stack' }, [h('thead', {}, h('tr', {}, [h('th', {}, 'Input'), h('th', {}, 'Expected'), h('th', {}, 'Actual'), h('th', {}, 'Result')])), tbody]));
  root.append(tbl);
  const st = stats(root, [['Tests run', '0'], ['Passing', '0'], ['Failures found', '0']]);
  const msg = caption(root, 'Add some tests. Try the quick buttons, or type any year.');
  let tests = [];
  function add(y) {
    if (!isFinite(y) || y < 1 || y > 99999) { msg.textContent = 'Type a whole year, like 1984.'; return; }
    tests.push(y); if (tests.length > 12) tests.shift();
    render();
  }
  function render() {
    tbody.textContent = '';
    let pass = 0, fail = 0;
    for (const y of tests.slice().reverse().slice(0, 8)) {
      const exp = spec(y), act = impl(y);
      const ok = oracle === 'crash' ? true : exp === act;
      tbody.append(h('tr', {}, [
        h('td', { 'data-l': 'Input' }, String(y)),
        h('td', { 'data-l': 'Expected' }, oracle === 'crash' ? 'any answer' : String(exp)),
        h('td', { 'data-l': 'Actual' }, String(act)),
        h('td', { 'data-l': 'Result', class: ok ? 'good' : 'bad' }, ok ? 'pass' : 'FAIL')
      ]));
    }
    for (const y of tests) { const ok = oracle === 'crash' ? true : spec(y) === impl(y); ok ? pass++ : fail++; }
    st.set(0, String(tests.length)); st.set(1, String(pass), pass ? 'good' : ''); st.set(2, String(fail), fail ? 'bad' : '');
    if (!tests.length) msg.textContent = 'Add some tests. Try the quick buttons, or type any year.';
    else if (oracle === 'crash') msg.textContent = 'With a "did it crash?" oracle every test passes. The code never crashes; it is simply wrong for some years. A test is only as good as its expected value.';
    else if (fail) msg.textContent = 'Failure found. The fault (the missing 400 rule) was there the whole time; only an input divisible by 400 reaches it. That input is the failure that reveals the fault.';
    else if (tests.length >= 3) msg.textContent = `${tests.length} passing tests, and the fault is still in there. Green means "no failure found with these inputs", not "no bugs". Which inputs are most likely to break a date rule?`;
    else msg.textContent = 'So far so good. Keep testing.';
  }
  return {};
});

// ======================================================================
// pyramid: the shape of a test suite and what it costs
// ======================================================================
register('pyramid', root => {
  const s = stage(root, { ratio: '16/11' });
  const info = hud(s, 'r');
  const N = { u: 1500, i: 200, e: 20 };
  const ctl = row(root);
  const rU = range(ctl, 'Unit', { min: 0, max: 3000, step: 50, value: 1500 }, v => { N.u = v; ps.set(''); calc(); });
  const rI = range(ctl, 'Integration', { min: 0, max: 600, step: 10, value: 200 }, v => { N.i = v; ps.set(''); calc(); });
  const rE = range(ctl, 'End-to-end', { min: 0, max: 300, step: 5, value: 20 }, v => { N.e = v; ps.set(''); calc(); });
  const ctl2 = row(root);
  const presets = { pyramid: [1500, 200, 20], cone: [100, 80, 250], trophy: [400, 500, 30] };
  const ps = seg(ctl2, [['pyramid', 'Pyramid'], ['cone', 'Ice-cream cone'], ['trophy', 'Trophy']], 'pyramid', v => {
    const [u, i, e] = presets[v]; N.u = u; N.i = i; N.e = e; rU.set(u); rI.set(i); rE.set(e); calc();
  });
  const st = stats(root, [['Suite run time', '-'], ['Clean run chance', '-'], ['Upkeep / month', '-'], ['Bug confidence', '-'], ['First feedback', '-']]);
  caption(root, 'An illustrative model (8 parallel workers; e2e tests about 25 s each and 1000 times flakier than unit tests). What to notice: the cone and the pyramid can catch similar bugs, but the cone is slow, flaky and expensive to keep alive.');
  // per bug type, catch strength per test in each layer: [e2e, integration, unit]
  const TYPES = [
    { name: 'logic', color: C.amber, w: 0.4, a: [1 / 400, 1 / 800, 1 / 500] },
    { name: 'wiring', color: C.violet, w: 0.35, a: [1 / 60, 1 / 120, 0] },
    { name: 'user flow', color: C.pink, w: 0.25, a: [1 / 25, 1 / 1000, 0] }
  ];
  const cnt = () => [N.e, N.i, N.u];
  const catchP = (k, t) => 1 - Math.exp(-TYPES[t].a[k] * cnt()[k]);
  function calc() {
    const over = (N.u ? 5 : 0) + (N.i ? 30 : 0) + (N.e ? 60 : 0);
    const T = over + (N.u * 0.01 + N.i * 0.8 + N.e * 25) / 8;
    const pc = Math.exp(N.u * Math.log1p(-5e-6) + N.i * Math.log1p(-5e-4) + N.e * Math.log1p(-5e-3));
    const up = N.u * 0.01 + N.i * 0.06 + N.e * 0.5;
    let conf = 0;
    TYPES.forEach((t, ti) => { const z = t.a[0] * N.e + t.a[1] * N.i + t.a[2] * N.u; conf += t.w * (1 - Math.exp(-z)); });
    const fb = N.u ? 5 + N.u * 0.01 / 8 : N.i ? 30 + N.i * 0.8 / 8 : N.e ? 60 + N.e * 25 / 8 : NaN;
    st.set(0, N.u + N.i + N.e ? fmtSec(T) : '-', T > 600 ? 'bad' : T > 180 ? 'warn' : 'good');
    st.set(1, Math.round(pc * 100) + '%', pc < 0.5 ? 'bad' : pc < 0.8 ? 'warn' : 'good');
    st.set(2, Math.round(up) + ' h', up > 80 ? 'bad' : up > 40 ? 'warn' : 'good');
    st.set(3, Math.round(conf * 100) + '%', conf > 0.84 ? 'good' : conf < 0.65 ? 'bad' : 'warn');
    st.set(4, isFinite(fb) ? fmtSec(fb) : 'none', fb > 120 ? 'bad' : fb > 30 ? 'warn' : 'good');
  }
  calc();
  const cur = [0, 0, 0];
  let bugs = [], spawn = 0, outcomes = [];
  const geo = () => {
    const W = s.w, H = s.h, top = 46, prodY = H - 26;
    const gap = 6, bh = (prodY - 14 - top - gap * 2) / 3;
    return { W, H, top, prodY, bh, gap, cx: W * 0.47, maxW: W * 0.8 };
  };
  return {
    frame(dt) {
      const g = geo(), ctx = s.ctx; s.clear();
      const c = cnt();
      for (let k = 0; k < 3; k++) cur[k] = lerp(cur[k], Math.max(8, g.maxW * Math.sqrt(c[k] / 3000)), Math.min(1, dt * 6));
      const names = ['E2E', 'Integration', 'Unit'], cols = [C.pink, C.violet, C.amber];
      const by = k => g.top + k * (g.bh + g.gap);
      for (let k = 0; k < 3; k++) {
        const w = cur[k], y = by(k);
        box(ctx, g.cx - w / 2, y, w, g.bh, { fill: '#16294f', stroke: cols[k], r: 8 });
        const lbl = names[k], sub = commas(c[k]) + ' tests';
        if (w >= 96) { text(ctx, lbl, g.cx, y + g.bh / 2 - 8, { size: 13 }); text(ctx, sub, g.cx, y + g.bh / 2 + 9, { size: 11, color: C.mute, weight: 500 }); }
        else { text(ctx, lbl, g.cx + w / 2 + 8, y + g.bh / 2 - 8, { size: 12, align: 'left' }); text(ctx, sub, g.cx + w / 2 + 8, y + g.bh / 2 + 8, { size: 11, color: C.mute, weight: 500, align: 'left' }); }
      }
      line(ctx, 10, g.prodY, g.W - 10, g.prodY, { color: C.coral, dash: [5, 5] });
      text(ctx, 'production', 12, g.prodY + 13, { size: 11, color: C.coral, align: 'left', weight: 500 });
      let lx = g.W - 10;
      for (let t = TYPES.length - 1; t >= 0; t--) { const tw = TYPES[t].name.length * 6.2 + 14; lx -= tw; dot(ctx, lx + 4, g.prodY + 13, 3.5, TYPES[t].color); text(ctx, TYPES[t].name, lx + 11, g.prodY + 13, { size: 11, color: C.mute, align: 'left', weight: 500 }); }
      // falling bugs
      spawn += dt * 3.2;
      while (spawn > 1 && bugs.length < 60) { spawn--; bugs.push({ x: g.cx + rnd(-0.42, 0.42) * g.maxW, y: g.top - 14, t: Math.random() < 0.4 ? 0 : Math.random() < 0.58 ? 1 : 2, layer: 0, caught: -1, fade: 0 }); }
      if (spawn > 1) spawn = 1;
      for (const b of bugs) {
        if (b.caught >= 0 || b.esc) { b.fade += dt; continue; }
        b.y += dt * (g.H * 0.28);
        while (b.layer < 3 && b.y >= by(b.layer) + g.bh / 2) {
          if (Math.random() < catchP(b.layer, b.t)) { b.caught = b.layer; b.y = by(b.layer) + g.bh / 2; const w = cur[b.layer] / 2 - 6; b.x = clamp(b.x, g.cx - w, g.cx + w); break; }
          b.layer++;
        }
        if (b.caught >= 0) outcomes.push(0);
        else if (b.y >= g.prodY) { b.esc = true; b.y = g.prodY; outcomes.push(1); }
      }
      if (outcomes.length > 40) outcomes = outcomes.slice(-40);
      bugs = bugs.filter(b => b.fade < 0.7);
      for (const b of bugs) {
        ctx.globalAlpha = 1 - b.fade / 0.7;
        if (b.caught >= 0) { ctx.beginPath(); ctx.arc(b.x, b.y, 5 + b.fade * 10, 0, 7); ctx.strokeStyle = C.mint; ctx.lineWidth = 1.5; ctx.stroke(); dot(ctx, b.x, b.y, 3, C.mint); }
        else dot(ctx, b.x, b.y, b.esc ? 5 : 3.5, b.esc ? C.coral : TYPES[b.t].color);
        ctx.globalAlpha = 1;
      }
      const esc = outcomes.reduce((a, b) => a + b, 0);
      info.textContent = `bugs escaping\n${esc} of last ${outcomes.length}`;
    },
    dispose() { s.dispose(); }
  };
});

// ======================================================================
// doubles: what each kind of test double can and cannot tell you
// ======================================================================
register('doubles', root => {
  const D = {
    real: { name: 'Real (sandbox)', code: 'gw = new PaymentGateway(SANDBOX_KEY)\ncheckout(cart, gw)\nexpect(gw.chargesFor(user)).toEqual([499])', can: [1, 1, 1, 1, 0], speed: '~1 s', brit: 'Low, but flaky', real: 'High' },
    fake: { name: 'Fake', code: 'gw = new FakeGateway()  // keeps charges in a list\ncheckout(cart, gw)\nexpect(gw.charges).toEqual([499])', can: [1, 1, 1, 0, 1], speed: '~1 ms', brit: 'Low', real: 'Medium' },
    stub: { name: 'Stub', code: 'gw = { charge: () => ({ ok: true }) }\nresult = checkout(cart, gw)\nexpect(result.status).toBe("paid")', can: [0, 0, 1, 0, 1], speed: '<1 ms', brit: 'Low', real: 'Low' },
    mock: { name: 'Mock', code: 'gw = mock(PaymentGateway)\ngw.expect("charge").once().with(499)\ncheckout(cart, gw)\ngw.verify()', can: [1, 1, 1, 0, 1], speed: '<1 ms', brit: 'High', real: 'Low' },
    spy: { name: 'Spy', code: 'gw = spyOn(new FakeGateway())\ncheckout(cart, gw)\nexpect(gw.charge).calledOnceWith(499)', can: [1, 1, 1, 0, 1], speed: '~1 ms', brit: 'Medium', real: 'Medium' }
  };
  const CHECKS = ['Amount charged', 'Charged only once', 'Declined-card path', 'Real API contract', 'Fast and offline'];
  const SC = {
    normal: ['Normal run', 'Code and gateway both behave.', { real: 'ok', fake: 'ok', stub: 'ok', mock: 'ok', spy: 'ok' }],
    refactor: ['Refactor internals', 'You replace one charge() per item with a single chargeTotal() call. Customers pay exactly the same.', { real: 'ok', fake: 'ok', stub: 'ok', mock: 'false', spy: 'false' }],
    double: ['Bug: double charge', 'A new bug charges the customer twice.', { real: 'caught', fake: 'caught', stub: 'missed', mock: 'caught', spy: 'caught' }],
    vendor: ['Vendor changes API', 'The real gateway renames a field in its reply. Your code now misreads it.', { real: 'caught', fake: 'missed', stub: 'missed', mock: 'missed', spy: 'missed' }],
    blip: ['Network blip', 'The connection to the sandbox drops for a second.', { real: 'false', fake: 'ok', stub: 'ok', mock: 'ok', spy: 'ok' }]
  };
  const OUT = { ok: ['Passes, correctly', 'good'], caught: ['Fails: caught the bug', 'good'], false: ['Fails: false alarm', 'warn'], missed: ['Passes: bug missed', 'bad'] };
  let type = 'fake', sc = 'normal';
  const ctl = row(root);
  seg(ctl, Object.entries(D).map(([k, v]) => [k, v.name]), type, v => { type = v; render(); });
  const code = h('div', { class: 'dark', style: mono });
  root.append(code);
  const chips = h('div', { class: 'chips' });
  root.append(chips);
  root.append(h('p', { class: 'caption', style: 'margin-top:4px' }, 'Now throw something at the test suite:'));
  const ctl2 = row(root);
  seg(ctl2, Object.entries(SC).map(([k, v]) => [k, v[0]]), sc, v => { sc = v; render(); });
  const scText = h('p', { class: 'caption' });
  root.append(scText);
  const tbody = h('tbody');
  root.append(h('div', { class: 'tbl' }, h('table', { class: 'stack' }, [h('thead', {}, h('tr', {}, [h('th', {}, 'Double'), h('th', {}, 'Test outcome')])), tbody])));
  const st = stats(root, [['Speed per test', '-'], ['Brittleness', '-'], ['Realism', '-']]);
  caption(root, 'What to notice: no single double is best. Fakes give the most for the least, mocks shine only when the interaction itself matters, and a few real tests guard the contract nobody else checks.');
  function render() {
    const d = D[type];
    code.textContent = d.code;
    chips.textContent = '';
    CHECKS.forEach((c, i) => chips.append(h('span', { class: 'chip ' + (d.can[i] ? 'good' : 'bad') }, (d.can[i] ? 'Can check: ' : 'Cannot check: ') + c)));
    scText.textContent = SC[sc][1];
    tbody.textContent = '';
    for (const [k, v] of Object.entries(D)) {
      const o = OUT[SC[sc][2][k]];
      tbody.append(h('tr', { style: k === type ? 'background:var(--bg2);font-weight:700' : '' }, [h('td', { 'data-l': 'Double' }, v.name), h('td', { 'data-l': 'Outcome', class: o[1] }, o[0])]));
    }
    st.set(0, d.speed, type === 'real' ? 'warn' : 'good');
    st.set(1, d.brit, d.brit === 'High' ? 'bad' : d.brit === 'Low' ? 'good' : 'warn');
    st.set(2, d.real, d.real === 'High' ? 'good' : d.real === 'Low' ? 'bad' : 'warn');
  }
  render();
  return {};
});

// ======================================================================
// flaky: the arithmetic of flakiness, plus the coverage trap
// ======================================================================
register('flaky', root => {
  const s = stage(root, { ratio: '16/10' });
  const info = hud(s, '');
  const ctl = row(root);
  const nOf = v => Math.max(10, sig2(10 * Math.pow(5000, v / 100)));
  const pOf = v => 1 / sig2(1 / (1e-5 * Math.pow(2000, v / 100)));
  let n = nOf(73), p = pOf(30), retry = false;
  range(ctl, 'Tests', { min: 0, max: 100, value: 73, fmt: v => commas(nOf(v)) }, v => { n = nOf(v); calc(); });
  range(ctl, 'Each test flakes', { min: 0, max: 100, value: 30, fmt: v => '1 in ' + commas(1 / pOf(v)) }, v => { p = pOf(v); calc(); });
  toggle(ctl, 'Retry failed tests once', false, v => { retry = v; calc(); });
  const st = stats(root, [['Clean change passes CI', '-'], ['Runs until green', '-'], ['Wasted reruns per 100 changes', '-']]);
  caption(root, 'What to notice: a flake rate that sounds tiny per test becomes near-certain failure across thousands of tests. Retries hide it, but also hide real intermittent bugs.');
  let P = 1;
  function calc() {
    const pe = retry ? p * p : p;
    P = Math.exp(n * Math.log1p(-pe));
    st.set(0, (P * 100 >= 10 ? Math.round(P * 100) : (P * 100).toFixed(P * 100 >= 1 ? 1 : 2)) + '%', P > 0.9 ? 'good' : P > 0.5 ? 'warn' : 'bad');
    const runs = 1 / Math.max(P, 1e-9);
    st.set(1, runs > 999 ? 'over 999' : runs.toFixed(runs < 10 ? 1 : 0), runs < 1.15 ? 'good' : runs < 2 ? 'warn' : 'bad');
    const w = 100 * (runs - 1);
    st.set(2, w > 99999 ? 'over 99,999' : commas(w), w < 15 ? 'good' : w < 100 ? 'warn' : 'bad');
  }
  calc();
  // coverage trap
  const cov = h('div', { class: 'panel' });
  cov.append(h('h4', {}, 'The coverage trap'));
  const code = h('div', { class: 'dark', style: mono });
  cov.append(code);
  const cctl = row(cov);
  let asserts = false, bug = false;
  toggle(cctl, 'Test checks the result', false, v => { asserts = v; crender(); });
  toggle(cctl, 'Plant a bug', false, v => { bug = v; crender(); });
  const cchips = h('div', { class: 'chips', style: 'margin-top:8px' });
  cov.append(cchips);
  const cmsg = h('p', { class: 'caption', style: 'margin-top:8px' });
  cov.append(cmsg);
  root.append(cov);
  function crender() {
    code.textContent = `function price(total, code) {\n  if (code === "SAVE10") return total * ${bug ? '0.09' : '0.9'};\n  return total;\n}\ntest("discounts", () => {\n  price(100, "SAVE10");\n  price(100, "NONE");\n${asserts ? '  expect(price(100, "SAVE10")).toBe(90);' : '  // nothing is checked'}\n});`;
    const pass = !(asserts && bug);
    cchips.textContent = '';
    cchips.append(h('span', { class: 'chip good' }, 'Line coverage 100%'), h('span', { class: 'chip good' }, 'Branch coverage 100%'),
      h('span', { class: 'chip ' + (pass ? (bug ? 'bad' : 'good') : 'good') }, pass ? (bug ? 'Test PASSES, bug missed' : 'Test passes') : 'Test FAILS, bug caught'),
      h('span', { class: 'chip ' + (asserts ? 'good' : 'bad') }, asserts ? 'Mutation score 2 of 2' : 'Mutation score 0 of 2'));
    cmsg.textContent = asserts ? 'Same coverage, but now the test can actually fail. Mutation testing would kill every planted change.' : 'Every line and branch ran, so coverage is perfect, yet the test can never fail. Coverage measures what ran, not what was checked.';
  }
  crender();
  // grid of test results re-rolling each run
  let cells = [], runT = 0, runNo = 0, hist = [], reveal = 1, lastFail = 0;
  const M = () => Math.min(n, 200);
  function newRun() {
    const m = M(), k = n / m, pe = retry ? p * p : p, q = 1 - Math.pow(1 - pe, k);
    cells = Array.from({ length: m }, () => Math.random() < q);
    lastFail = cells.filter(Boolean).length;
    runNo++; reveal = 0; hist.push(lastFail ? 1 : 0); if (hist.length > 24) hist.shift();
  }
  newRun();
  return {
    frame(dt) {
      runT += dt; reveal = Math.min(1, reveal + dt * 2.2);
      if (runT > 1.4) { runT = 0; newRun(); }
      const ctx = s.ctx; s.clear();
      const W = s.w, H = s.h, m = cells.length;
      const cols = Math.min(m, W < 480 ? 14 : 20), rows = Math.ceil(m / cols);
      const top = 50, bottom = H - 40;
      const cs = Math.min(40, (W - 24) / cols, (bottom - top) / rows);
      const gx = (W - cs * cols) / 2, gy = top + (bottom - top - cs * rows) / 2;
      for (let i = 0; i < m; i++) {
        const x = gx + (i % cols) * cs, y = gy + Math.floor(i / cols) * cs;
        const shown = i / m <= reveal;
        box(ctx, x + 1.5, y + 1.5, cs - 3, cs - 3, { fill: !shown ? '#16294f' : cells[i] ? C.coral : '#1d5a4a', stroke: null, r: Math.min(4, cs / 4) });
      }
      // run history strip
      text(ctx, 'last runs', 12, H - 18, { size: 11, color: C.mute, align: 'left', weight: 500 });
      const hs = Math.min(14, (W - 90) / 24);
      hist.forEach((f, i) => box(ctx, 74 + i * hs, H - 25, hs - 3, 14, { fill: f ? C.coral : C.mint, stroke: null, r: 3 }));
      const each = n / m;
      const done = reveal >= 1;
      info.textContent = `run #${runNo}  ${!done ? 'running…' : lastFail ? 'FAILED (' + lastFail + ' red)' : 'PASSED'}\n${each > 1 ? 'each square = ' + commas(each) + ' tests' : 'each square = 1 test'}`;
    },
    dispose() { s.dispose(); }
  };
});

// ======================================================================
// review: change size vs review quality, and a checklist for AI changes
// ======================================================================
register('quality-review', root => {
  const s = stage(root, { ratio: '16/9' });
  const ctl = row(root);
  const Lof = v => Math.round(10 * Math.pow(200, v / 100));
  let L = Lof(40);
  range(ctl, 'Change size', { min: 0, max: 100, value: 40, fmt: v => commas(Lof(v)) + ' lines' }, v => { L = Lof(v); calc(); });
  const st = stats(root, [['Review time', '-'], ['Defects found', '-'], ['Defects likely missed', '-'], ['Minutes per 100 lines', '-']]);
  caption(root, 'An illustrative model, shaped like published code-review studies: detection falls off sharply past a few hundred lines. What to notice: past a certain size, review time stops growing because people skim, and almost everything slips through.');
  const det = x => 0.7 / (1 + Math.pow(x / 400, 1.6));
  const tim = x => 5 + 90 * (1 - Math.exp(-x / 300));
  function calc() {
    const d = det(L), t = tim(L), missed = L * 0.015 * (1 - d);
    st.set(0, Math.round(t) + ' min');
    st.set(1, Math.round(d * 100) + '%', d > 0.5 ? 'good' : d > 0.25 ? 'warn' : 'bad');
    st.set(2, missed < 10 ? missed.toFixed(1) : String(Math.round(missed)), missed < 1 ? 'good' : missed < 4 ? 'warn' : 'bad');
    st.set(3, (t / L * 100).toFixed(t / L * 100 < 10 ? 1 : 0), t / L * 100 > 8 ? 'good' : 'bad');
  }
  calc();
  // checklist
  const items = ['I can explain what every changed line does', 'Every API and library call really exists (checked the docs)', 'Errors are handled, not swallowed or silently logged', 'Tests fail without the change and pass with it', 'Edge cases covered: empty input, nulls, time zones, limits', 'Nothing changed outside the task\'s scope', 'No new dependency I did not ask for', 'No secrets, keys or personal data in the diff', 'Inputs validated, database queries parameterized', 'Follows the codebase\'s existing patterns and style'];
  const panel = h('div', { class: 'panel' }, [h('h4', {}, 'Checklist: approving an AI-written change')]);
  const list = h('div', { style: 'display:grid;gap:6px' });
  panel.append(list);
  const on = items.map(() => false);
  const verdict = h('p', { style: 'margin:10px 0 0;font-weight:700' });
  items.forEach((it, i) => { const b = toggle(list, it, false, v => { on[i] = v; vrender(); }); b.style.textAlign = 'left'; b.style.padding = '8px 12px'; b.style.whiteSpace = 'normal'; });
  panel.append(verdict);
  root.append(panel);
  function vrender() {
    const c = on.filter(Boolean).length;
    verdict.className = c === items.length ? 'good' : c >= 7 ? 'warn' : 'bad';
    verdict.textContent = `${c} of ${items.length} checked: ` + (c === items.length ? 'ready to approve.' : c >= 7 ? 'close. Ask the agent about each unchecked item before approving.' : 'not ready. Request changes, or split the change up.');
  }
  vrender();
  let stamp = 0;
  return {
    frame(dt) {
      const ctx = s.ctx; s.clear();
      const W = s.w, H = s.h, l = 38, r = W - 14, t = 40, b = H - 30;
      const X = x => l + (r - l) * Math.log(x / 10) / Math.log(200);
      const Y = v => b - (b - t) * v / 100;
      line(ctx, l, b, r, b, { color: C.line }); line(ctx, l, t, l, b, { color: C.line });
      for (const v of [0, 50, 100]) { text(ctx, String(v), l - 6, Y(v), { size: 11, color: C.mute, align: 'right', weight: 500 }); line(ctx, l, Y(v), r, Y(v), { color: C.grid }); }
      for (const x of [10, 50, 200, 1000]) text(ctx, String(x), X(x), b + 14, { size: 11, color: C.mute, weight: 500 });
      text(ctx, 'lines changed', r, b + 14, { size: 11, color: C.mute, align: 'right', weight: 500 });
      const curve = (f, col) => { ctx.beginPath(); for (let i = 0; i <= 80; i++) { const x = 10 * Math.pow(200, i / 80), px = X(x), py = Y(f(x)); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.stroke(); };
      curve(x => det(x) * 100, C.mint);
      curve(x => tim(x), C.amber);
      dot(ctx, l + 6, 16, 4, C.mint); text(ctx, 'defects found %', l + 14, 16, { size: 12, align: 'left' });
      const lx2 = Math.min(l + 140, W - 120);
      dot(ctx, lx2, 16, 4, C.amber); text(ctx, 'review minutes', lx2 + 8, 16, { size: 12, align: 'left' });
      const mx = X(L);
      line(ctx, mx, t, mx, b, { color: C.ink, dash: [4, 4] });
      dot(ctx, mx, Y(det(L) * 100), 5, C.mint); dot(ctx, mx, Y(tim(L)), 5, C.amber);
      stamp = lerp(stamp, L >= 700 ? 1 : 0, Math.min(1, dt * 5));
      if (stamp > 0.02) {
        ctx.save(); ctx.globalAlpha = stamp; ctx.translate(l + (r - l) * 0.33, t + (b - t) * 0.55); ctx.rotate(-0.18);
        box(ctx, -52, -20, 104, 40, { fill: '#3a1520', stroke: C.coral, lw: 2.5, r: 6 });
        text(ctx, 'LGTM', 0, 1, { size: 20, color: C.coral, weight: 800 });
        ctx.restore();
      }
    },
    dispose() { s.dispose(); }
  };
});

// ======================================================================
// debt: 24 months of paying (or not paying) technical debt
// ======================================================================
register('debt', root => {
  const s = stage(root, { ratio: '16/10' });
  const info = hud(s, '');
  const ctl = row(root);
  let pay = 0.2;
  range(ctl, 'Time spent paying down debt', { min: 0, max: 50, step: 5, value: 20, fmt: v => v + '%' }, v => { pay = v / 100; base = baseline(pay); if (m >= 24) restart(); });
  button(ctl, 'Take a shortcut', () => { if (m < 24 && pending < 3) pending++; }, { primary: true });
  button(ctl, 'Restart', () => restart());
  const st = stats(root, [['Features shipped', '0'], ['Vs paying nothing', '0'], ['Debt level', '0'], ['Bugs per month', '0']]);
  caption(root, 'Illustrative model. Mint: features shipped per month. Red: bugs per month. Amber area: debt. Dashed: the same team paying nothing down. What to notice: paying 15 to 25% wins over two years; paying nothing feels faster for a few months, and paying too much also costs you.');
  const step = (S, p, short) => {
    const bugs = 1 + S.D * 0.06, avail = Math.max(0, 10 - bugs * 0.4);
    const payT = avail * p, featT = avail - payT, f = 1 / (1 + S.D / 30);
    const feats = featT * f + (short ? 2.5 * short : 0);
    S.D = clamp(S.D + featT * f * 0.35 - payT * 1.2 + 10 * short, 0, 120);
    return { feats, bugs, D: S.D };
  };
  const baseline = () => { const S = { D: 10 }; const out = []; for (let i = 0; i < 24; i++) out.push(step(S, 0, 0)); return out; };
  let base = baseline(), S, hist, m, acc, pending, shorts;
  function restart() { S = { D: 10 }; hist = []; m = 0; acc = 0; pending = 0; shorts = []; }
  restart();
  return {
    frame(dt) {
      if (m < 24) { acc += dt; if (acc > 0.42) { acc = 0; const r = step(S, pay, pending); if (pending) shorts.push(m); pending = 0; hist.push(r); m++; } }
      const ctx = s.ctx; s.clear();
      const W = s.w, H = s.h, l = 30, r = W - 12, t = 58, b = H - 26;
      const X = i => l + (r - l) * i / 24, Y = v => b - (b - t) * clamp(v, 0, 10) / 10, YD = d => b - (b - t) * clamp(d / 100, 0, 1);
      for (const v of [0, 5, 10]) { line(ctx, l, Y(v), r, Y(v), { color: C.grid }); text(ctx, String(v), l - 6, Y(v), { size: 11, color: C.mute, align: 'right', weight: 500 }); }
      for (const i of [0, 6, 12, 18, 24]) text(ctx, i ? String(i) : 'month 0', X(i), b + 14, { size: 11, color: C.mute, weight: 500, align: i ? 'center' : 'left' });
      line(ctx, l, b, r, b, { color: C.line });
      if (hist.length) {
        ctx.beginPath(); ctx.moveTo(X(0), b); ctx.lineTo(X(0), YD(10));
        hist.forEach((h0, i) => ctx.lineTo(X(i + 1), YD(h0.D))); ctx.lineTo(X(hist.length), b); ctx.closePath();
        ctx.fillStyle = '#ffb54733'; ctx.fill();
      }
      const path = (arr, f, col, dash) => { if (!arr.length) return; ctx.beginPath(); arr.forEach((v, i) => { const x = X(i + 1), y = Y(f(v)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.strokeStyle = col; ctx.lineWidth = dash ? 1.5 : 2.5; ctx.setLineDash(dash ? [5, 5] : []); ctx.stroke(); ctx.setLineDash([]); };
      path(base, v => v.feats, C.mint, true);
      path(hist, v => v.feats, C.mint, false);
      path(hist, v => v.bugs, C.coral, false);
      for (const sm of shorts) { const x = X(sm + 1); ctx.beginPath(); ctx.moveTo(x, b - 2); ctx.lineTo(x - 5, b - 11); ctx.lineTo(x + 5, b - 11); ctx.closePath(); ctx.fillStyle = C.amber; ctx.fill(); }
      const shipped = hist.reduce((a, v) => a + v.feats, 0), bshipped = base.slice(0, hist.length).reduce((a, v) => a + v.feats, 0);
      const diff = shipped - bshipped;
      info.textContent = `month ${m} of 24${m >= 24 ? '  (done)' : ''}${pending ? '  +shortcut' : ''}\nshipped ${Math.round(shipped)} · paying nothing ${Math.round(bshipped)}`;
      st.set(0, String(Math.round(shipped)));
      st.set(1, (diff >= 0 ? '+' : '') + Math.round(diff), diff > 0.5 ? 'good' : diff < -0.5 ? 'bad' : '');
      const D = S.D; st.set(2, String(Math.round(D)), D > 40 ? 'bad' : D > 20 ? 'warn' : 'good');
      const bg = 1 + D * 0.06; st.set(3, bg.toFixed(1), bg > 3 ? 'bad' : bg > 2 ? 'warn' : 'good');
    },
    dispose() { s.dispose(); }
  };
});
