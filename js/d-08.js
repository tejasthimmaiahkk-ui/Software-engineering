import { register, stage, hud, row, button, seg, range, toggle, caption, stats, h, C, box, text, line, arrow, dot, rr, rnd, clamp, lerp } from './core.js';

const expRand8 = mean => -Math.log(1 - Math.random()) * mean;
const fmtMs = ms => ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`;

// =====================================================================
// apistyles: one mobile screen fetched via REST, GraphQL and a BFF
// =====================================================================
register('apistyles', root => {
  const s = stage(root, { ratio: '16/12' });
  const NETS = [
    ['Wi-Fi', 20, 3125], ['4G', 70, 1000], ['3G', 300, 125], ['Weak 2G', 700, 25] // name, RTT ms, bytes per ms
  ];
  // each style: list of rounds; a round = parallel requests [label, response KB, count]
  const STYLES = {
    rest: { name: 'REST', server: 'REST API', srvMs: 25, internal: false, rounds: [
      { req: 'GET /me', resp: [2], label: '2 KB' },
      { req: 'GET /posts + /friends', resp: [9, 1], label: '10 KB' },
      { req: 'GET /users/{id} ×5', resp: [2, 2, 2, 2, 2], label: '10 KB' }
    ] },
    gql: { name: 'GraphQL', server: 'GraphQL', srvMs: 45, internal: true, rounds: [
      { req: 'POST /graphql (query)', resp: [3], label: '3 KB' }
    ] },
    bff: { name: 'BFF', server: 'Mobile BFF', srvMs: 40, internal: true, rounds: [
      { req: 'GET /bff/profile-screen', resp: [2.5], label: '2.5 KB' }
    ] }
  };
  let style = 'rest', net = 1, tau = 0, playing = true;
  const plan = key => {
    const S = STYLES[key], [, rtt, bw] = NETS[net];
    let t = 0; const out = [];
    for (const r of S.rounds) {
      const t0 = t, arrive = t0 + rtt / 2 + 300 * r.resp.length / bw, done = arrive + S.srvMs;
      const bytes = r.resp.reduce((a, b) => a + b, 0) * 1024;
      const end = done + rtt / 2 + bytes / bw;
      out.push({ ...r, t0, arrive, done, end, n: r.resp.length, bytes }); t = end;
    }
    return { rounds: out, total: t, reqs: out.reduce((a, r) => a + r.n, 0), bytes: out.reduce((a, r) => a + r.bytes, 0) };
  };
  const ctl = row(root);
  seg(ctl, [['rest', 'REST'], ['gql', 'GraphQL'], ['bff', 'BFF']], 'rest', v => { style = v; tau = 0; playing = true; });
  button(ctl, 'Load the screen', () => { tau = 0; playing = true; }, { primary: true });
  const ctl2 = row(root);
  range(ctl2, 'Network', { min: 0, max: 3, value: 1, fmt: v => `${NETS[Math.round(v)][0]} (${NETS[Math.round(v)][1]} ms RTT)` }, v => { net = Math.round(v); tau = 0; playing = true; });
  const st = stats(root, [['Round trips', ''], ['Requests', ''], ['Downloaded', ''], ['Time to screen', '']]);
  caption(root, 'What to notice: on Wi-Fi the styles look alike. On a slow network every sequential round trip costs a full RTT, and over-fetched bytes crawl, so REST\'s three dependent rounds lose badly. GraphQL and the BFF make the chatty calls inside the datacenter instead.');
  return {
    frame(dt) {
      const plans = { rest: plan('rest'), gql: plan('gql'), bff: plan('bff') };
      const P = plans[style], S = STYLES[style];
      const tmax = Math.max(plans.rest.total, plans.gql.total, plans.bff.total);
      if (playing) { tau += dt * tmax / 2.6; if (tau >= P.total) { tau = P.total; playing = false; } }
      const ctx = s.ctx; s.clear(); const W = s.w, H = s.h;
      const px = Math.max(34, W * 0.1), sx = W * 0.6, ix = W * 0.9;
      const y0 = 40, y1 = H - 100;
      const yt = t => y0 + (y1 - y0) * (t / tmax);
      text(ctx, 'Phone', px, 16, { size: 12 }); text(ctx, S.server, sx, 16, { size: 12 });
      if (S.internal) text(ctx, 'services', ix, 16, { size: 11, color: C.mute });
      line(ctx, px, 28, px, y1 + 6, { color: C.line, lw: 2 }); line(ctx, sx, 28, sx, y1 + 6, { color: C.line, lw: 2 });
      if (S.internal) line(ctx, ix, 28, ix, y1 + 6, { color: '#1b2d55', dash: [3, 4] });
      // time ticks
      const step = tmax > 4000 ? 1000 : tmax > 1500 ? 500 : tmax > 600 ? 200 : 100;
      for (let tk = step; tk < tmax; tk += step) { line(ctx, px - 5, yt(tk), px, yt(tk), { color: C.mute }); text(ctx, tk >= 1000 ? `${tk / 1000} s` : `${tk}`, px - 7, yt(tk), { size: 9.5, align: 'right', color: C.mute, weight: 500 }); }
      const part = (x1, y1_, x2, y2, ta, tb, col, lw) => {
        if (tau <= ta) return;
        const f = clamp((tau - ta) / Math.max(1, tb - ta), 0, 1);
        arrow(ctx, x1, y1_, lerp(x1, x2, f), lerp(y1_, y2, f), { color: col, lw, head: f > 0.2 ? 7 : 0 });
      };
      P.rounds.forEach((r, i) => {
        const lw = r.n > 1 ? 2.6 : 1.6;
        part(px, yt(r.t0), sx, yt(r.arrive), r.t0, r.arrive, C.blue, lw);
        if (r.n > 1 && tau > r.t0) line(ctx, px, yt(r.t0) + 4, lerp(px, sx, clamp((tau - r.t0) / Math.max(1, r.arrive - r.t0), 0, 1)), lerp(yt(r.t0), yt(r.arrive), clamp((tau - r.t0) / Math.max(1, r.arrive - r.t0), 0, 1)) + 4, { color: C.blue, lw: 1 });
        if (tau > r.t0) text(ctx, r.req, px + 6, yt(r.t0) - 7, { size: 11, align: 'left', color: C.ink, weight: 500 });
        if (S.internal && tau > r.arrive) {
          for (let k = 0; k < 4; k++) {
            const ya = yt(r.arrive) + k * 2, yb = yt(r.arrive + 4 + k * 3);
            line(ctx, sx, ya, ix, yb, { color: C.violet, lw: 1 });
          }
          text(ctx, '4 fast internal calls', (sx + ix) / 2, yt(r.arrive) - 7, { size: 10, color: C.violet, weight: 500 });
        }
        part(sx, yt(r.done), px, yt(r.end), r.done, r.end, C.mint, lw);
        if (tau >= r.end) text(ctx, r.label, sx - 6, yt(r.end) - 5 - (yt(r.end) - yt(r.done)) * 0.5, { size: 11, align: 'right', color: C.mint, weight: 500 });
      });
      if (tau < P.total) line(ctx, px - 8, yt(tau), sx + 8, yt(tau), { color: C.amber, dash: [3, 4] });
      else { box(ctx, px - 24, yt(P.total) + 3, 48, 18, { fill: '#163a30', stroke: C.mint, r: 6, lw: 1 }); text(ctx, 'ready', px, yt(P.total) + 12, { size: 10.5, color: C.mint }); }
      // comparison bars
      const bx0 = 74, bx1 = W - 64, top = H - 80;
      text(ctx, `time to screen on ${NETS[net][0]}`, 12, top - 6, { size: 11, align: 'left', color: C.mute, weight: 500 });
      ['rest', 'gql', 'bff'].forEach((k, i) => {
        const y = top + 8 + i * 22, on = k === style, pl = plans[k];
        text(ctx, STYLES[k].name, 12, y + 7, { size: 12, align: 'left', color: on ? C.ink : C.mute });
        box(ctx, bx0, y, Math.max(4, (bx1 - bx0) * pl.total / tmax), 14, { fill: on ? C.amber : C.grey, stroke: null, r: 4 });
        text(ctx, fmtMs(pl.total), W - 8, y + 7, { size: 11.5, align: 'right', color: on ? C.amber : C.mute });
      });
      st.set(0, String(P.rounds.length), P.rounds.length > 1 ? 'warn' : 'good');
      st.set(1, String(P.reqs));
      st.set(2, `${(P.bytes / 1024).toFixed(1)} KB`, P.bytes > 10240 ? 'warn' : 'good');
      st.set(3, fmtMs(P.total), P.total > 2000 ? 'bad' : P.total > 600 ? 'warn' : 'good');
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// compat: is this API change breaking for old clients?
// =====================================================================
register('compat', root => {
  const Q = [
    ['Add a new optional field <code>nickname</code> to the user response.', 'safe', 'Old clients ignore fields they don\'t know, as long as they were written to tolerate extras (most JSON and protobuf clients are). This is the model additive change.', false],
    ['Rename the response field <code>phone</code> to <code>phoneNumber</code>.', 'breaking', 'Every old client reads <code>phone</code> and now gets nothing. Add <code>phoneNumber</code> beside <code>phone</code>, migrate callers, and only remove the old name after usage drops to zero.', false],
    ['Make the optional request field <code>referralCode</code> required.', 'breaking', 'Old clients never send it, so their requests start failing with 400. Requiring more from callers is breaking; requiring less is safe.', false],
    ['Make the required request field <code>middleName</code> optional.', 'safe', 'Old clients still send it and it still works. Accepting more is compatible.', false],
    ['Sometimes omit <code>avatarUrl</code> from responses (it used to be always present).', 'breaking', 'Clients that assumed it was always there will crash or show a broken image. Promising less in a response is breaking, even if the schema technically allowed null.', false],
    ['Change <code>price</code> from a number (19.99) to a string ("19.99").', 'breaking', 'Changing a type breaks parsing and arithmetic in old clients. Add a new field such as <code>priceText</code> instead.', false],
    ['Add the value <code>"refunded"</code> to the <code>order.status</code> enum.', 'breaking', 'This looks additive but old clients often switch over every known value and crash, or show a blank, on an unknown one. Treat new enum values as breaking unless clients were built with an "unknown" fallback, and say so in the contract from day one.', true],
    ['Change the default sort order of <code>GET /orders</code> from oldest-first to newest-first.', 'breaking', 'The docs never promised an order, but by Hyrum\'s law someone depends on it, for example by taking the first item as "the original order". Observable behaviour is part of the real contract.', true],
    ['Add a new endpoint <code>POST /orders/{id}/cancel</code>.', 'safe', 'Nobody calls it yet, so nobody can break. New endpoints are the safest kind of change.', false],
    ['Return 404 instead of 200 with an empty list when a user has no orders.', 'breaking', 'Clients treating any non-2xx as an error will now show an error screen to every new user. Status codes are part of the contract.', false],
    ['Reuse protobuf field number 4 (deleted field <code>email</code>) for a new field <code>age</code>.', 'breaking', 'Old binaries still decode field 4 as email, so they will misread the new data. In protobuf, field numbers are forever: mark deleted numbers as reserved.', true],
    ['Start rejecting names longer than 100 characters (previously accepted).', 'breaking', 'Any client that sends long names now fails. Tightening validation on input is breaking, which is why the robustness principle tempts teams into accepting junk forever.', false],
    ['Speed an endpoint up from 800 ms to 50 ms.', 'safe', 'By contract it is safe and nearly always welcome. Hyrum\'s law footnote: a client with a race condition that the slowness hid can still break, so roll out gradually and watch errors.', true]
  ];
  let answers = Q.map(() => null);
  const ctl = row(root);
  button(ctl, 'Reset quiz', () => { answers = Q.map(() => null); render(); });
  const st = stats(root, [['Answered', '0'], ['Correct', '0'], ['Hyrum traps spotted', '0']]);
  const list = h('div', { style: 'display:flex;flex-direction:column;gap:10px;max-height:640px;overflow:auto;padding-right:4px' });
  root.append(list);
  caption(root, 'What to notice: the dangerous changes are the ones that look additive or harmless. Rule of thumb: in requests, demanding more is breaking; in responses, promising less is breaking.');
  const cards = Q.map((q, i) => {
    const res = h('p', { style: 'margin:8px 0 0;font-size:14.5px', hidden: true });
    const b1 = h('button', { type: 'button' }, 'Breaking');
    const b2 = h('button', { type: 'button' }, 'Safe for old clients');
    b1.addEventListener('click', () => { answers[i] = 'breaking'; render(); });
    b2.addEventListener('click', () => { answers[i] = 'safe'; render(); });
    const card = h('div', { class: 'panel' }, [h('p', { style: 'margin:0 0 8px;font-weight:600', html: (i + 1) + '. ' + q[0] }), h('div', { class: 'ctrl' }, [b1, b2]), res]);
    list.append(card);
    return { res, b1, b2 };
  });
  function render() {
    let n = 0, ok = 0, traps = 0;
    Q.forEach((q, i) => {
      const a = answers[i], c = cards[i];
      c.b1.setAttribute('aria-pressed', String(a === 'breaking')); c.b2.setAttribute('aria-pressed', String(a === 'safe'));
      if (!a) { c.res.hidden = true; return; }
      n++; const right = a === q[1]; if (right) ok++; if (right && q[3]) traps++;
      c.res.hidden = false;
      c.res.innerHTML = `<b class="${right ? 'good' : 'bad'}">${right ? 'Right' : 'Not quite'}: ${q[1] === 'safe' ? 'safe' : 'breaking'}${q[3] ? ' (Hyrum\'s law territory)' : ''}.</b> ${q[2]}`;
    });
    st.set(0, `${n} / ${Q.length}`);
    st.set(1, String(ok), n ? (ok === n ? 'good' : ok / n > 0.6 ? 'warn' : 'bad') : '');
    st.set(2, `${traps} / ${Q.filter(q => q[3]).length}`, traps ? 'good' : '');
  }
  render();
  return {};
});

// =====================================================================
// chain: availability multiplies, latency adds; async shortens the path
// =====================================================================
register('chain', root => {
  const NAMES = ['Gateway', 'Orders', 'Inventory', 'Pricing', 'Payments', 'Fraud', 'Shipping', 'Email', 'Loyalty', 'Analytics', 'Search', 'Audit'];
  const AV = [0.99, 0.995, 0.999, 0.9995, 0.9999];
  let n = 5, ai = 2, lat = 40, async = false;
  const ctl = row(root);
  range(ctl, 'Services in the chain', { min: 1, max: 12, value: 5, fmt: v => Math.round(v) }, v => { n = Math.round(v); render(); });
  range(ctl, 'Each service is up', { min: 0, max: 4, value: 2, fmt: v => (AV[Math.round(v)] * 100).toFixed(2).replace(/0+$/, '').replace(/\.$/, '') + '%' }, v => { ai = Math.round(v); render(); });
  range(ctl, 'Latency per hop', { min: 5, max: 200, step: 5, value: 40, fmt: v => Math.round(v) + ' ms' }, v => { lat = Math.round(v); render(); });
  const ctl2 = row(root);
  toggle(ctl2, 'Async: hand the rest to a queue', false, v => { async = v; render(); });
  const viz = h('div', { class: 'panel', style: 'display:flex;flex-direction:column;gap:10px' });
  root.append(viz);
  const st = stats(root, [['User-facing availability', ''], ['Failed time per month', ''], ['User-facing latency', ''], ['Requests hitting a slow hop', '']]);
  caption(root, 'What to notice: each extra synchronous hop multiplies in its chance of failure and adds its latency. Async keeps only the front service and a queue on the user\'s path; the rest can retry in the background.');
  const node = (name, cls, extra) => h('span', { class: 'chip ' + cls, style: 'display:inline-flex;align-items:center;gap:4px' + (extra || '') }, name);
  const arrowEl = () => h('span', { style: 'color:var(--mute);font-weight:700', 'aria-hidden': 'true' }, '→');
  const fmtMin = m => m < 1 ? `${(m * 60).toFixed(0)} s` : m < 120 ? `${m.toFixed(1)} min` : `${(m / 60).toFixed(1)} h`;
  function render() {
    const a = AV[ai];
    const syncN = async ? Math.min(n, 2) : n;
    const qA = 0.9999, qLat = 5;
    const A = Math.pow(a, syncN) * (async && n > 2 ? qA : 1);
    const L = syncN * lat + (async && n > 2 ? qLat : 0);
    const mins = (1 - A) * 30 * 24 * 60, single = (1 - a) * 30 * 24 * 60;
    const slow = 1 - Math.pow(0.99, syncN);
    const r1 = h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;align-items:center' }, [h('span', { class: 'caption', style: 'width:100%' }, 'User waits for:'), node('User', '')]);
    for (let i = 0; i < syncN; i++) { r1.append(arrowEl(), node(NAMES[i], 'good')); }
    if (async && n > 2) r1.append(arrowEl(), node('Queue', 'warn'));
    const kids = [r1];
    if (async && n > 2) {
      const r2 = h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;align-items:center' }, [h('span', { class: 'caption', style: 'width:100%' }, 'Happens in the background (retried on failure):')]);
      for (let i = 2; i < n; i++) r2.append(node(NAMES[i], '', ';border-style:dashed;opacity:.85'));
      kids.push(r2);
    }
    const maxM = Math.max(mins, single, 1e-6);
    const bar = (label, m, col) => h('div', { style: 'display:grid;grid-template-columns:7.5em minmax(0,1fr) 5em;gap:8px;align-items:center;font-size:13.5px' }, [
      h('span', {}, label), h('span', { style: 'display:block;background:var(--card);border-radius:6px;height:12px' }, h('span', { style: `display:block;height:12px;border-radius:6px;background:${col};width:${(m / maxM * 100).toFixed(1)}%` })), h('span', { style: 'text-align:right' }, fmtMin(m))
    ]);
    kids.push(h('div', { style: 'display:flex;flex-direction:column;gap:6px' }, [h('span', { class: 'caption' }, 'Failed time per month'), bar('One service', single, 'var(--aqua)'), bar('Your path', mins, 'var(--bad)')]));
    viz.replaceChildren(...kids);
    st.set(0, (A * 100).toFixed(3) + '%', A >= 0.999 ? 'good' : A >= 0.99 ? 'warn' : 'bad');
    st.set(1, fmtMin(mins), mins < 45 ? 'good' : mins < 300 ? 'warn' : 'bad');
    st.set(2, `${L} ms`, L <= 100 ? 'good' : L <= 300 ? 'warn' : 'bad');
    st.set(3, `${(slow * 100).toFixed(1)}%`, slow < 0.03 ? 'good' : slow < 0.08 ? 'warn' : 'bad');
  }
  render();
  return {};
});

// =====================================================================
// bucket: token bucket rate limiter
// =====================================================================
register('bucket', root => {
  const s = stage(root, { ratio: '16/11' });
  let R = 5, B = 10, T = 4, tokens = 10, reqs, drips, bins, cur, binT, allowed, rejected, nextReq, burstLeft, burstT;
  function reset() { tokens = B; reqs = []; drips = []; bins = []; cur = { ok: 0, no: 0 }; binT = 0; allowed = 0; rejected = 0; nextReq = 0; burstLeft = 0; burstT = 0; }
  reset();
  const ctl = row(root);
  range(ctl, 'Refill rate', { min: 1, max: 20, value: 5, fmt: v => Math.round(v) + ' tokens/s' }, v => { R = Math.round(v); });
  range(ctl, 'Bucket size', { min: 1, max: 30, value: 10, fmt: v => Math.round(v) + ' tokens' }, v => { B = Math.round(v); tokens = Math.min(tokens, B); });
  range(ctl, 'Steady traffic', { min: 0, max: 20, value: 4, fmt: v => Math.round(v) + ' req/s' }, v => { T = Math.round(v); });
  const ctl2 = row(root);
  button(ctl2, 'Burst of 25 requests', () => { burstLeft = 25; }, { primary: true });
  button(ctl2, 'Reset', reset);
  const st = stats(root, [['Tokens', ''], ['Allowed', '0'], ['Rejected (429)', '0'], ['Policy', '']]);
  caption(root, 'What to notice: a full bucket lets a burst through at once, then requests are limited to the refill rate. Steady traffic below the refill rate never sees a 429; above it, the excess is rejected.');
  let t = 0, tSince = 0;
  return {
    frame(dt) {
      t += dt;
      const before = Math.floor(tokens);
      tokens = Math.min(B, tokens + R * dt);
      if (Math.floor(tokens) > before && tokens < B + 0.01) drips.push({ t: 0 });
      if (T > 0) { if (t >= nextReq) { nextReq = t + expRand8(1 / T); reqs.push({ x: 0, state: 'go', t: 0 }); } } else nextReq = t;
      if (burstLeft > 0) { burstT += dt; while (burstT > 0.02 && burstLeft > 0) { burstT -= 0.02; burstLeft--; reqs.push({ x: -Math.random() * 0.04, state: 'go', t: 0 }); } }
      for (const r of reqs) {
        r.t += dt;
        if (r.state === 'go') { r.x += dt * 1.6; if (r.x >= 0.42) { if (tokens >= 1) { tokens -= 1; r.state = 'pass'; allowed++; cur.ok++; } else { r.state = 'no'; rejected++; cur.no++; r.t = 0; } } }
        else if (r.state === 'pass') { r.x += dt * 1.6; if (r.x > 0.86) r.state = 'done'; }
        else if (r.state === 'no') { if (r.t > 0.8) r.state = 'done'; }
      }
      reqs = reqs.filter(r => r.state !== 'done'); if (reqs.length > 300) reqs.splice(0, reqs.length - 300);
      drips.forEach(d => d.t += dt); drips = drips.filter(d => d.t < 0.4);
      binT += dt; if (binT >= 0.25) { binT -= 0.25; bins.push(cur); cur = { ok: 0, no: 0 }; if (bins.length > 48) bins.shift(); }
      // draw
      const ctx = s.ctx; s.clear(); const W = s.w, H = s.h;
      const py = H * 0.44, gx = W * 0.42, ax = W * 0.86;
      const bw = Math.min(110, W * 0.3), bh = Math.min(92, H * 0.3), bx = gx - bw / 2, by = py - bh - 16;
      line(ctx, 10, py, W - 10, py, { color: '#1b2d55', lw: 2 });
      text(ctx, 'clients', 12, py + 16, { size: 11, align: 'left', color: C.mute });
      // bucket
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 6, by + bh); ctx.lineTo(bx + bw - 6, by + bh); ctx.lineTo(bx + bw, by);
      ctx.strokeStyle = C.amber; ctx.lineWidth = 2; ctx.stroke();
      const cols = 6, rad = Math.min(6.5, (bw - 16) / cols / 2 - 1), cell = rad * 2 + 2.5;
      const full = Math.floor(tokens);
      for (let i = 0; i < Math.min(full, 30); i++) { const c = i % cols, r = Math.floor(i / cols); dot(ctx, gx - (cols - 1) * cell / 2 + c * cell, by + bh - rad - 4 - r * cell, rad, C.amber); }
      if (full < B && full < 30) { const i = full, c = i % cols, r = Math.floor(i / cols); ctx.globalAlpha = tokens - full; dot(ctx, gx - (cols - 1) * cell / 2 + c * cell, by + bh - rad - 4 - r * cell, rad, C.amber); ctx.globalAlpha = 1; }
      text(ctx, `${tokens.toFixed(1)} / ${B}`, gx, by - 10, { size: 12, color: C.amber });
      for (const d of drips) dot(ctx, bx + bw + 14, by + 4 + d.t * 60, 3, C.amber);
      text(ctx, `+${R}/s`, bx + bw + 14, by - 10, { size: 11, color: C.amber, align: 'center' });
      // gate and API
      line(ctx, gx, by + bh + 2, gx, py + 12, { color: C.amber, lw: 2, dash: [3, 3] });
      box(ctx, ax - 30, py - 18, 60, 36, { fill: '#12304a', stroke: C.mint });
      text(ctx, 'API', ax, py, { size: 12 });
      for (const r of reqs) {
        if (r.state === 'no') {
          const f = clamp(r.t / 0.8, 0, 1);
          ctx.globalAlpha = 1 - f; dot(ctx, gx - 6, py + f * 40, 4, C.coral);
          if (f < 0.6) text(ctx, '429', gx - 22, py + 14 + f * 40, { size: 10.5, color: C.coral, align: 'right' });
          ctx.globalAlpha = 1;
        } else dot(ctx, lerp(10, W - 10, clamp(r.x, 0, 1)), py, 4, r.state === 'pass' ? C.mint : C.blue);
      }
      // chart
      const cx0 = 34, cx1 = W - 10, cy0 = H * 0.66, cy1 = H - 22;
      const maxV = Math.max(R * 2, 8, ...bins.map(b => (b.ok + b.no) * 4));
      const yv = v => cy1 - (cy1 - cy0) * clamp(v / maxV, 0, 1);
      line(ctx, cx0, cy1, cx1, cy1, { color: C.line });
      const w = (cx1 - cx0) / 48;
      bins.forEach((b, i) => { const x = cx0 + i * w, ok = b.ok * 4, no = b.no * 4; ctx.fillStyle = C.mint; ctx.fillRect(x, yv(ok), w - 1, cy1 - yv(ok)); ctx.fillStyle = C.coral; ctx.fillRect(x, yv(ok + no), w - 1, yv(ok) - yv(ok + no)); });
      line(ctx, cx0, yv(R), cx1, yv(R), { color: C.amber, dash: [5, 4] });
      text(ctx, 'refill rate', cx1 - 2, yv(R) - 8, { size: 11, align: 'right', color: C.amber });
      text(ctx, String(Math.round(maxV)), cx0 - 4, cy0, { size: 10, align: 'right', color: C.mute, weight: 500 });
      text(ctx, 'requests/s: allowed and 429, last 12 s', cx0, H - 10, { size: 11, align: 'left', color: C.mute, weight: 500 });
      st.set(0, `${Math.floor(tokens)} / ${B}`, tokens < 1 ? 'bad' : tokens < B / 3 ? 'warn' : 'good');
      st.set(1, String(allowed), 'good');
      st.set(2, String(rejected), rejected ? 'bad' : '');
      st.set(3, `${R}/s, bursts ${B}`);
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// paging: offset vs cursor pagination while the list changes
// =====================================================================
register('paging', root => {
  const SIZE = 4;
  let mode = 'offset', server, shown, pages, nextId, lastQuery, firstTop, msg;
  function reset() { server = []; for (let id = 60; id >= 41; id--) server.push(id); shown = []; pages = 0; nextId = 61; lastQuery = ''; firstTop = null; msg = 'Load the first page.'; render(); }
  const ctl = row(root);
  seg(ctl, [['offset', 'Offset'], ['cursor', 'Cursor']], 'offset', v => { mode = v; reset(); });
  button(ctl, 'Load next page', () => loadNext(), { primary: true });
  const ctl2 = row(root);
  button(ctl2, '2 new posts arrive', () => { server.unshift(nextId + 1, nextId); nextId += 2; msg = `Posts #${nextId - 2} and #${nextId - 1} were added at the top.`; render(); });
  button(ctl2, 'Someone deletes a post you saw', () => {
    const seen = new Set(shown.map(x => x.id)); const i = server.findIndex(id => seen.has(id));
    if (i >= 0) { msg = `Post #${server[i]} was deleted.`; server.splice(i, 1); } else msg = 'Load a page first.';
    render();
  });
  button(ctl2, 'Start over', () => reset());
  const q = h('code', { style: 'display:block;white-space:pre-wrap;font-size:13px;padding:8px 10px;border-radius:10px;background:var(--bg2)' });
  root.append(q);
  const cols = h('div', { style: 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px' });
  const srvBox = h('div', { class: 'chips' }), cliBox = h('div', { style: 'display:flex;flex-direction:column;gap:4px' });
  cols.append(h('div', { class: 'panel', style: 'padding:10px' }, [h('h4', { style: 'font-size:15px' }, 'Server, newest first'), srvBox]), h('div', { class: 'panel', style: 'padding:10px' }, [h('h4', { style: 'font-size:15px' }, 'What the app shows'), cliBox]));
  root.append(cols);
  const note = h('p', { class: 'caption' }); root.append(note);
  const st = stats(root, [['Pages loaded', '0'], ['Duplicates shown', '0'], ['Posts silently missed', '0']]);
  caption(root, 'What to notice: load a page, add posts or delete one, then load the next page. Offset counts positions, so the list shifting under it causes duplicates or gaps. A cursor remembers the last item, so it continues exactly where you were.');
  function loadNext() {
    let page;
    if (mode === 'offset') { const off = pages * SIZE; page = server.slice(off, off + SIZE); lastQuery = `ORDER BY id DESC LIMIT ${SIZE} OFFSET ${off}`; }
    else { const last = shown.length ? shown[shown.length - 1].id : Infinity; page = server.filter(id => id < last).slice(0, SIZE); lastQuery = shown.length ? `WHERE id < ${last} ORDER BY id DESC LIMIT ${SIZE}` : `ORDER BY id DESC LIMIT ${SIZE}`; }
    if (!page.length) { msg = 'No more posts.'; render(); return; }
    pages++;
    if (firstTop === null) firstTop = page[0];
    const seen = new Set(shown.map(x => x.id));
    for (const id of page) shown.push({ id, page: pages, dup: seen.has(id) });
    msg = `Page ${pages} returned ${page.map(i => '#' + i).join(', ')}.`;
    render();
  }
  function missedSet() {
    if (!shown.length) return new Set();
    const seen = new Set(shown.map(x => x.id)), minShown = Math.min(...shown.map(x => x.id));
    return new Set(server.filter(id => id <= firstTop && id > minShown && !seen.has(id)));
  }
  function render() {
    const seen = new Set(shown.map(x => x.id)), missed = missedSet();
    srvBox.replaceChildren(...server.slice(0, 18).map(id => {
      const cls = missed.has(id) ? 'bad' : seen.has(id) ? 'good' : (firstTop !== null && id > firstTop) ? 'warn' : '';
      return h('span', { class: 'chip ' + cls, title: cls === 'bad' ? 'missed' : '' }, (missed.has(id) ? 'missed ' : '') + '#' + id);
    }), ...(server.length > 18 ? [h('span', { class: 'chip' }, `+${server.length - 18} older`)] : []));
    cliBox.replaceChildren(...shown.slice(-16).map(x => h('div', { style: 'display:flex;justify-content:space-between;gap:6px;font-size:13.5px;padding:3px 8px;border-radius:8px;background:var(--card)' + (x.dup ? ';outline:2px solid var(--bad)' : '') }, [h('span', {}, 'Post #' + x.id), h('span', { class: x.dup ? 'bad' : 'caption' }, x.dup ? 'duplicate' : 'page ' + x.page)])));
    if (!shown.length) cliBox.append(h('span', { class: 'caption' }, 'nothing loaded yet'));
    q.textContent = (mode === 'offset' ? 'Offset query:\n' : 'Cursor query:\n') + 'SELECT * FROM posts ' + (lastQuery || 'ORDER BY id DESC LIMIT ' + SIZE);
    note.textContent = msg;
    const dups = shown.filter(x => x.dup).length;
    st.set(0, String(pages)); st.set(1, String(dups), dups ? 'bad' : 'good'); st.set(2, String(missed.size), missed.size ? 'bad' : 'good');
  }
  reset();
  return {};
});
