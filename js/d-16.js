import { register, stage, hud, row, button, seg, range, toggle, caption, stats, h, C, box, text, line, arrow, dot, rr, rnd, clamp, lerp } from './core.js';

const fmtN = n => Math.round(Number.isFinite(n) ? n : 0).toLocaleString('en-US');
function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
// draw a one- or two-line label that shrinks to fit the given width
function fitLabel(ctx, str, x, y, maxW, { color = C.ink, size = 12, weight = 600 } = {}) {
  const lines = String(str).split('\n');
  let sz = size;
  for (; sz > 9; sz--) {
    ctx.font = `${weight} ${sz}px Inter,system-ui,sans-serif`;
    if (lines.every(l => ctx.measureText(l).width <= maxW)) break;
  }
  const lh = sz + 2, y0 = y - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => text(ctx, l, x, y0 + i * lh, { color, size: sz, weight }));
}

// =====================================================================
// method: the eight-step walkthrough with questions and mistakes
// =====================================================================
register('method', root => {
  const STEPS = [
    { t: 'Clarify requirements and scope',
      q: ['Who are the users, and what are the three things they most need to do?', 'What is deliberately out of scope for the first version?', 'Which qualities matter most here: speed, availability, consistency, cost?', 'What are the hard constraints: deadline, team size, existing stack, regulation?'],
      m: ['Drawing boxes before knowing what the system must do.', 'Designing every feature at once instead of the core flow.', 'Never writing down what is out of scope, so it creeps back in.'],
      ex: 'Users browse events, hold seats and pay. Out of scope: resale and dynamic pricing. What matters most: never sell one seat twice, and survive the rush when a big show goes on sale.',
      ai: 'Hand the agent this list, including the out-of-scope items, as the first section of the brief.' },
    { t: 'Estimate the scale',
      q: ['How many users per day, and what does each do?', 'What is the peak compared with the average?', 'How many reads for every write?', 'How much data per year, and how long is it kept?'],
      m: ['No numbers at all, so the design is either a toy or a spaceship.', 'Planning for the average when the peak is 100 times higher.', 'Pretending rough estimates are precise.'],
      ex: 'About 50 requests per second on a normal day. When a big concert goes on sale, 500,000 people arrive within ten minutes: thousands of requests per second, a hundred times normal, almost all trying to buy the same seats.',
      ai: 'Give the agent the numbers and ask for the simplest design that handles ten times today, not the fanciest one.' },
    { t: 'Define the API',
      q: ['What are the main operations, with their inputs and outputs?', 'Which calls must answer now, and which can finish later?', 'Which operations must be safe to retry (idempotent)?', 'How are errors, paging and versions handled?'],
      m: ['Exposing database tables as the API, so internals leak to every client.', 'No idempotency on operations that take money.', 'Forgetting pagination until a list has a million rows.'],
      ex: 'GET /events, GET /events/{id}/seats, POST /holds with seat ids (returns a hold that expires in 10 minutes), POST /orders with the hold id and an idempotency key.',
      ai: 'Ask for an API sketch first (an OpenAPI outline is fine) and review it before any code exists.' },
    { t: 'Model the data',
      q: ['What are the main entities and how do they relate?', 'What are the top queries, and how often does each run?', 'Which data must be strongly consistent, and which can be a little stale?', 'Which store fits each kind of data?'],
      m: ['Choosing a database because it is fashionable.', 'Modelling tables without listing the queries they must serve.', 'Putting images and files in the main database.'],
      ex: 'Event, Seat, Hold, Order. Seat status must be strongly consistent (a transaction or a conditional update). Event pages can be cached for minutes. Tickets as PDFs go to object storage.',
      ai: 'Ask the agent to list each query next to the table and index that serves it. Missing indexes show up immediately.' },
    { t: 'Sketch the high-level design',
      q: ['What are the boxes: clients, edge, services, stores, queues, external services?', 'Can you walk one request from the user to the data and back?', 'What happens asynchronously, after the response?', 'Where are the trust boundaries?'],
      m: ['Ten microservices on day one for a team of three.', 'Boxes with no arrows, so nobody can trace a request.', 'Forgetting the background work: emails, retries, clean-up.'],
      ex: 'CDN for event pages, stateless app servers behind a load balancer, a relational database for seats and orders, a queue for confirmation emails, and the payment provider as an external box.',
      ai: 'Ask for a diagram as code (Mermaid is common) plus a numbered walk-through of the buy-a-ticket request.' },
    { t: 'Deep-dive the hardest parts',
      q: ['Which part is new, risky, or under the most load?', 'Exactly which algorithm, lock or consistency rule does it use?', 'What are two or three ways to do it, and their costs?'],
      m: ['Deep-diving the familiar easy part (login) instead of the hard one.', 'Hand-waving: "we will just add a cache".', 'Only one option considered.'],
      ex: 'Seat holds: mark a seat held only if it is still free, in one conditional update, so two buyers can never both win. Holds expire after 10 minutes. On-sale rush: a virtual waiting room lets people in at a rate the system can serve.',
      ai: 'Ask for two or three options for the hard part with trade-offs, then decide yourself. This is the decision you must own.' },
    { t: 'Find bottlenecks and single points of failure',
      q: ['What saturates first at 10 times the load? At 100 times?', 'What happens when each box fails, one at a time?', 'Which external services can slow or stop you?', 'Where could one hot key or hot row melt a shard?'],
      m: ['Assuming the cloud never fails.', 'Scaling the easy stateless parts and forgetting the database.', 'No plan for when the payment provider is slow.'],
      ex: 'The hot rows for front-row seats at on-sale time; the payment provider\'s rate limit; a single cache node whose loss sends every read to the database.',
      ai: 'Ask: "For each component, what happens if it fails, and at what load does it saturate?"' },
    { t: 'Discuss trade-offs and next steps',
      q: ['What did you give up, and why was it worth it?', 'What would make you change this design?', 'What do you build first, and how do you roll it out?', 'Which metrics tell you it is working?'],
      m: ['Presenting the design as if it had no downsides.', 'No plan for rolling out or rolling back.', 'No way to know whether it is working in production.'],
      ex: 'Chose a waiting room over scaling everything for the peak: simpler and fairer, at the cost of a queue at on-sale time. Watch: holds that expire unpaid, checkout p95 latency, and oversold seats (must always be zero).',
      ai: 'Ask the agent to write an architecture decision record: the choice, the options rejected, and the consequences.' }
  ];
  let cur = 0; const ticks = STEPS.map(s => s.q.map(() => false));
  const nav = h('div', { class: 'ctrl' }); root.append(nav);
  const sbtns = STEPS.map((s, i) => { const b = h('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': `Step ${i + 1}: ${s.t}`, style: 'min-width:44px;padding:0 12px' }, String(i + 1)); b.addEventListener('click', () => { cur = i; render(); }); nav.append(b); return b; });
  const meterWrap = h('div', { style: 'height:12px;background:var(--bg2);border:1px solid var(--line);border-radius:6px;overflow:hidden' });
  const meterFill = h('div', { style: 'height:100%;width:0;background:var(--aqua);transition:width .3s' }); meterWrap.append(meterFill);
  const meterLabel = h('p', { class: 'caption' });
  root.append(meterLabel, meterWrap);
  const card = h('div', { class: 'panel', 'aria-live': 'polite' }); root.append(card);
  const foot = row(root);
  button(foot, 'Previous step', () => { cur = Math.max(0, cur - 1); render(); });
  button(foot, 'Next step', () => { cur = Math.min(STEPS.length - 1, cur + 1); render(); }, { primary: true });
  button(foot, 'Clear ticks', () => { ticks.forEach(a => a.fill(false)); render(); });
  caption(root, 'Running example: a concert ticketing site. Tick each question you could answer for your own project; the bar shows how ready your design is to hand to an agent.');
  function render() {
    sbtns.forEach((b, i) => { b.setAttribute('aria-pressed', String(i === cur)); b.style.borderColor = ticks[i].every(Boolean) ? 'var(--aqua)' : ''; });
    const total = ticks.flat().length, done = ticks.flat().filter(Boolean).length;
    meterFill.style.width = (done / total * 100) + '%';
    meterLabel.textContent = `Design readiness: ${done} of ${total} questions answered`;
    const s = STEPS[cur];
    clear(card);
    card.append(h('h4', {}, `Step ${cur + 1} of 8: ${s.t}`));
    card.append(h('p', { style: 'font-weight:600;margin:8px 0 4px' }, 'Questions a senior asks'));
    s.q.forEach((q, i) => {
      const cb = h('input', { type: 'checkbox', style: 'width:20px;height:20px;flex:none;margin-top:2px;accent-color:var(--aqua)' });
      cb.checked = ticks[cur][i];
      cb.addEventListener('change', () => { ticks[cur][i] = cb.checked; render(); });
      card.append(h('label', { style: 'display:flex;gap:10px;align-items:flex-start;padding:6px 0;font-size:15.5px;cursor:pointer;min-height:36px' }, [cb, h('span', {}, q)]));
    });
    card.append(h('p', { style: 'font-weight:600;margin:10px 0 4px' }, 'Common mistakes'));
    const ul = h('ul', { style: 'margin:0 0 10px;padding-left:20px;font-size:15px' });
    s.m.forEach(m => ul.append(h('li', { class: 'bad' }, m))); card.append(ul);
    card.append(h('p', {}, [h('b', {}, 'Ticketing example: '), s.ex]));
    card.append(h('p', { style: 'margin:0', class: 'good' }, [h('b', {}, 'Briefing an agent: '), s.ai]));
  }
  render();
  return { dispose() {} };
});

// =====================================================================
// method-bottleneck: raise the load, fix what saturates, break components
// =====================================================================
register('method-bottleneck', root => {
  const s = stage(root, { ratio: '16/11' });
  const info = hud(s, 'b');
  const BASE = 200, READ = 0.9, WRITE = 0.1;
  const CAP = { lb: 30000, app: 900, cache: 40000, db: 2500, email: 250, pay: 1800 };
  let m, app, cacheOn, replicas, queued, standby, lb2, dead, backlog, failover;
  const reset = () => { m = 1; app = 2; cacheOn = false; replicas = 0; queued = false; standby = false; lb2 = false; dead = {}; backlog = 0; failover = 0; if (loadR) loadR.set(0); syncBtns(); };
  const N = [
    { id: 'users', x: .09, y: .5, lbl: () => 'Users' },
    { id: 'lb', x: .27, y: .5, lbl: () => lb2 ? 'LB ×2' : 'LB' },
    { id: 'app', x: .46, y: .5, lbl: () => 'App ×' + Math.max(0, app - (dead.app ? 1 : 0)) },
    { id: 'cache', x: .67, y: .18, lbl: () => cacheOn ? 'Cache' : 'No cache' },
    { id: 'db', x: .67, y: .82, lbl: () => 'DB' + (replicas ? ' +' + replicas : '') + (standby ? '\n+standby' : '') },
    { id: 'email', x: .89, y: .38, lbl: () => queued ? 'Email\n(queued)' : 'Email' },
    { id: 'pay', x: .89, y: .62, lbl: () => 'Pay API' }
  ];
  const E = [['users', 'lb'], ['lb', 'app'], ['app', 'cache'], ['app', 'db'], ['app', 'email'], ['app', 'pay']];
  function model() {
    const L = BASE * m, reads = L * READ, writes = L * WRITE;
    const u = {}, ok = {};
    // load balancer
    const lbN = lb2 ? 2 : 1, lbAlive = lbN - (dead.lb ? 1 : 0);
    u.lb = lbAlive ? L / (CAP.lb * lbAlive) : Infinity;
    // app servers
    const appAlive = app - (dead.app ? 1 : 0);
    u.app = appAlive > 0 ? L / (CAP.app * appAlive) : Infinity;
    // cache
    const hit = cacheOn && !dead.cache ? 0.85 : 0;
    u.cache = cacheOn && !dead.cache ? reads / CAP.cache : 0;
    // database
    const readsDB = reads * (1 - hit);
    const dbDown = dead.db && !standby;
    const perRead = readsDB / (1 + replicas);
    if (dbDown) { u.db = Infinity; u.dbReads = replicas ? (readsDB / replicas) / CAP.db : Infinity; }
    else { u.db = (writes + perRead) / CAP.db; u.dbReads = u.db; }
    // email and payments (writes only)
    u.email = queued ? 0 : (dead.email ? Infinity : writes / CAP.email);
    u.pay = dead.pay ? Infinity : writes / CAP.pay;
    for (const k in u) ok[k] = u[k] <= 1 ? 1 : (Number.isFinite(u[k]) ? 1 / u[k] : 0);
    const readOK = Math.min(ok.lb, ok.app, ok.cache, dbDown ? ok.dbReads : ok.db);
    const writeOK = Math.min(ok.lb, ok.app, ok.db, ok.email, ok.pay);
    const served = READ * readOK + WRITE * writeOK;
    // first bottleneck among the components under load
    const names = { lb: 'load balancer', app: 'app servers', cache: 'cache', db: 'database', email: 'email provider', pay: 'payment provider' };
    let worst = null, wv = 0;
    for (const k of ['lb', 'app', 'cache', 'db', 'email', 'pay']) { const v = Number.isFinite(u[k]) ? u[k] : 99; if (v > wv) { wv = v; worst = k; } }
    const spof = [];
    if (!lb2) spof.push('load balancer'); if (!standby) spof.push('database'); if (!queued) spof.push('email provider'); spof.push('payment provider');
    return { L, reads, writes, u, ok, served, worst: names[worst], wv, spof, dbDown, emailBacklogRate: queued ? Math.max(0, writes - (dead.email ? 0 : CAP.email)) : 0 };
  }
  // controls
  const c0 = row(root);
  const loadR = range(c0, 'Traffic', { min: 0, max: 2, step: 0.02, value: 0, fmt: v => '×' + fmtN(Math.pow(10, v)) + ' (' + fmtN(BASE * Math.pow(10, v)) + '/s)' }, v => { m = Math.pow(10, v); });
  const c1 = row(root);
  const bApp = button(c1, 'Add app server', () => { app = Math.min(24, app + 1); syncBtns(); });
  const bCache = button(c1, 'Add cache', () => { cacheOn = !cacheOn; if (!cacheOn) dead.cache = false; syncBtns(); });
  const bRep = button(c1, 'Add read replica', () => { replicas = Math.min(3, replicas + 1); syncBtns(); });
  const bQ = button(c1, 'Queue the emails', () => { queued = !queued; syncBtns(); });
  const c2 = row(root);
  const bSb = button(c2, 'DB standby', () => { standby = !standby; syncBtns(); });
  const bLb = button(c2, 'Second LB', () => { lb2 = !lb2; syncBtns(); });
  button(c2, 'Repair all', () => { dead = {}; });
  button(c2, 'Reset', () => reset());
  function syncBtns() {
    if (!bApp) return;
    bApp.disabled = app >= 24; bRep.disabled = replicas >= 3;
    bCache.setAttribute('aria-pressed', String(cacheOn)); bQ.setAttribute('aria-pressed', String(queued));
    bSb.setAttribute('aria-pressed', String(standby)); bLb.setAttribute('aria-pressed', String(lb2));
  }
  const st = stats(root, [['Requests served', '100%'], ['First to saturate', '-'], ['Single points of failure', '4']]);
  const note = h('p', { class: 'caption', 'aria-live': 'polite' }); root.append(note);
  caption(root, 'Tap a box to break it, tap again to repair. Capacities are placeholder rules of thumb; the order in which things break is the lesson.');
  reset();
  s.onpointer = (type, x, y) => {
    if (type !== 'down') return;
    const nw = Math.min(100, s.w * 0.16), nh = 44;
    for (const n of N) {
      if (n.id === 'users' || (n.id === 'cache' && !cacheOn)) continue;
      if (Math.abs(x - n.x * s.w) < nw / 2 + 4 && Math.abs(y - n.y * s.h) < nh / 2 + 4) { dead[n.id] = !dead[n.id]; if (n.id === 'db' && dead.db && standby) failover = 1.5; }
    }
  };
  let lastNote = '';
  return {
    frame(dt, t) {
      const M = model();
      failover = Math.max(0, failover - dt);
      backlog = clamp(backlog + M.emailBacklogRate * dt - (queued && !dead.email ? Math.max(0, CAP.email - M.writes) * dt : 0), 0, 1e7);
      if (!queued) backlog = 0;
      const ctx = s.ctx; s.clear();
      const W = s.w, H = s.h, nw = Math.min(100, W * 0.16), nh = 44;
      const P = id => { const n = N.find(q => q.id === id); return { x: n.x * W, y: n.y * H }; };
      const health = id => {
        if (id === 'users') return 1;
        if (id === 'cache' && !cacheOn) return 1;
        if (id === 'db' && M.dbDown) return 0;
        const v = M.u[id];
        return !Number.isFinite(v) ? 0 : v > 1 ? 0.3 : v > 0.8 ? 0.6 : 1;
      };
      const tone = hv => (hv >= 1 ? C.mint : hv >= 0.6 ? C.amber : C.coral);
      // edges with flowing dots
      for (const [a, b] of E) {
        const A = P(a), B = P(b);
        const used = !((b === 'cache' && !cacheOn) || (b === 'email' && queued));
        line(ctx, A.x, A.y, B.x, B.y, { color: used ? C.line : '#1b2d55', dash: used ? null : [4, 5] });
        if (!used) continue;
        const hv = health(b), k = clamp(Math.round(2 + Math.log10(m + 1) * 3), 2, 8);
        for (let i = 0; i < k; i++) {
          const f = (t * 0.6 + i / k) % 1;
          dot(ctx, lerp(A.x, B.x, f), lerp(A.y, B.y, f), 3, tone(hv));
        }
      }
      // queue backlog marker
      if (queued) {
        const A = P('app'), B = P('email'), mx = lerp(A.x, B.x, 0.55), my = lerp(A.y, B.y, 0.55);
        box(ctx, mx - 16, my - 9, 32, 18, { fill: '#2a1f40', stroke: C.pink, r: 5, lw: 1 });
        text(ctx, backlog > 999 ? Math.round(backlog / 1000) + 'k' : String(Math.round(backlog)), mx, my, { size: 10, color: C.pink });
      }
      // nodes
      for (const n of N) {
        const p = P(n.id), hv = health(n.id), isDead = !!dead[n.id];
        const col = n.id === 'users' ? C.blue : (n.id === 'cache' && !cacheOn) ? C.grey : isDead ? C.coral : tone(hv);
        box(ctx, p.x - nw / 2, p.y - nh / 2, nw, nh, { fill: isDead ? '#3a1520' : '#122244', stroke: col, lw: hv < 1 || isDead ? 2.5 : 1.5 });
        fitLabel(ctx, isDead ? 'down' : n.lbl(), p.x, p.y - (n.id !== 'users' ? 5 : 0), nw - 8, { size: 12, color: isDead ? C.coral : C.ink });
        if (n.id !== 'users' && !(n.id === 'cache' && !cacheOn) && !isDead) {
          const v = M.u[n.id]; const vv = Number.isFinite(v) ? v : 1;
          box(ctx, p.x - nw / 2 + 7, p.y + nh / 2 - 9, nw - 14, 4, { fill: '#ffffff18', stroke: null, r: 2 });
          box(ctx, p.x - nw / 2 + 7, p.y + nh / 2 - 9, (nw - 14) * clamp(vv, 0, 1), 4, { fill: tone(hv), stroke: null, r: 2 });
          text(ctx, Math.round(clamp(vv, 0, 9.99) * 100) + '%', p.x, p.y + nh / 2 + 9, { size: 10, color: tone(hv), weight: 600 });
        }
      }
      info.textContent = `${fmtN(M.L)} req/s` + (failover > 0 ? '\nfailing over to standby' : '');
      const served = M.served;
      st.set(0, Math.round(served * 100) + '%', served >= 0.99 ? 'good' : served > 0.8 ? 'warn' : 'bad');
      st.set(1, M.wv > 0.8 ? M.worst : 'nothing yet', M.wv > 1 ? 'bad' : M.wv > 0.8 ? 'warn' : '');
      st.set(2, String(M.spof.length), M.spof.length > 1 ? 'warn' : '');
      let msg;
      if (dead.pay) msg = 'The payment provider is down. You cannot add servers to fix someone else\'s system: you need a fallback provider, or a graceful "try again soon".';
      else if (dead.email && !queued) msg = 'The email provider is down and emails are sent inside the purchase request, so every purchase fails. Queue the emails and purchases keep working.';
      else if (dead.lb && !lb2) msg = 'One load balancer, now down: nothing reaches the servers. A classic single point of failure.';
      else if (M.dbDown) msg = replicas ? 'Database primary down with no standby: reads limp along on replicas, but every purchase fails.' : 'Database down with no standby: the whole site is down.';
      else if (dead.cache) msg = 'Cache lost: every read now hits the database at once. A cache that the database cannot live without is a hidden single point of failure.';
      else if (M.wv > 1) msg = `The ${M.worst} ${M.worst.endsWith('s') ? 'are' : 'is'} saturated and requests are failing. ` + ({ 'app servers': 'Add app servers: they are stateless, so this is the easy fix.', database: cacheOn ? 'Add read replicas, or at the extreme, shard.' : 'A cache in front of it removes most reads.', 'email provider': 'Emails are sent inside each purchase. Move them to a queue.', 'payment provider': 'An external rate limit: negotiate a higher quota, or queue checkouts behind a waiting room.', 'load balancer': 'Add capacity at the edge.', cache: 'Shard the cache.' }[M.worst] || '');
      else if (M.wv > 0.8) msg = `The ${M.worst} ${M.worst.endsWith('s') ? 'are' : 'is'} close to its limit: this is where the next 2x of traffic will hurt.`;
      else msg = M.spof.length ? 'Healthy at this load. Single points of failure: ' + M.spof.join(', ') + '.' : 'Healthy, and no single points of failure you control.';
      if (msg !== lastNote) { note.textContent = msg; lastNote = msg; }
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// cases: worked designs with diagrams, decisions and what breaks at 10x
// =====================================================================
register('cases', root => {
  const K = { client: C.blue, edge: C.violet, svc: C.mint, store: C.amber, queue: C.pink, ext: C.grey, cache: C.violet };
  const CASES = {
    url: {
      label: 'URL shortener',
      f: ['Turn a long URL into a short link', 'Redirect visitors fast', 'Optional custom alias and expiry', 'Click counts for the link owner'],
      nf: ['Redirects in tens of milliseconds', 'Very high availability for redirects', 'Short codes never collide'],
      nums: [['New links', '100M a month, about 40/s'], ['Redirects', '100 reads per write, about 4,000/s, peak 3x'], ['Storage', '~500 bytes a link, ~3 TB over 5 years'], ['Code length', '7 base62 characters, about 3.5 trillion codes']],
      nodes: [
        ['client', 'Client', 0, 1, 'client', 'Browsers and apps. They create links and follow them.'],
        ['lb', 'Load\nbalancer', 1, 1, 'edge', 'Spreads requests over stateless servers and ends TLS.'],
        ['short', 'Shorten\nAPI', 2, 0, 'svc', 'Validates the long URL, gets a new code, stores the mapping. Rare and not latency critical.'],
        ['idgen', 'ID\ngenerator', 1, 0, 'svc', 'Hands out unique numbers (for example in blocks per server) that become base62 codes. No collision checks needed.'],
        ['redir', 'Redirect\nAPI', 2, 2, 'svc', 'Looks up the code and answers with a redirect. This is the hot path: 100 times the traffic of shortening.'],
        ['cache', 'Cache', 3, 2, 'cache', 'Keeps popular codes in memory. A small share of links gets most clicks, so the hit rate is high.'],
        ['db', 'Key-value\nstore', 3, 1, 'store', 'Code to URL mapping. A simple lookup by key, so a key-value store scales easily.'],
        ['q', 'Click\nqueue', 2, 3, 'queue', 'Click events are dropped here so the redirect never waits for analytics.'],
        ['ana', 'Analytics\nstore', 3, 3, 'store', 'Workers batch click events into counts per link and day.']
      ],
      edges: [['client', 'lb'], ['lb', 'short'], ['lb', 'redir'], ['short', 'idgen'], ['short', 'db'], ['redir', 'cache'], ['cache', 'db'], ['redir', 'q'], ['q', 'ana']],
      dec: [
        ['How to make codes', 'A counter turned into base62', 'Short, never collides, but codes are guessable in order. Hashing the URL avoids a counter but needs collision handling; random codes need a uniqueness check.'],
        ['Permanent or temporary redirect', 'Temporary (302)', 'Every click reaches you, so analytics work and links can be changed. A permanent redirect (301) is cached by browsers: less load, but you lose counts and control.'],
        ['Analytics off the hot path', 'Queue click events', 'Redirects stay fast even if analytics is slow or down. Counts lag by seconds to minutes.']
      ],
      tenx: 'At 40,000 redirects a second, click analytics breaks first if it writes to the database per click. With the queue, the workers fall behind instead; batch them. Next comes abuse: spam and phishing links need scanning and takedowns.'
    },
    chat: {
      label: 'Chat app',
      f: ['One-to-one and group messages', 'Delivered and read receipts', 'Online status', 'History synced across devices', 'Push notifications when offline'],
      nf: ['Delivery in well under a second', 'Messages in order within a conversation', 'Never lose a message once accepted'],
      nums: [['Daily users', '50M'], ['Messages', '40 per user a day, about 23,000/s, peak 3x'], ['Open connections', 'up to ~10M at peak'], ['Storage', '~200 bytes a message, ~400 GB a day']],
      nodes: [
        ['a', 'Sender', 0, 0, 'client', 'A phone or browser holding an open connection.'],
        ['g1', 'Gateway\n(socket)', 1, 0, 'edge', 'Holds long-lived WebSocket connections. Stateful: each user is connected to one particular gateway.'],
        ['chat', 'Chat\nservice', 2, 1, 'svc', 'Checks membership, assigns the next sequence number in the conversation, stores the message, then routes it.'],
        ['store', 'Message\nstore', 3, 1, 'store', 'Partitioned by conversation id with time-ordered keys, so "latest 50 messages" is one fast read.'],
        ['sess', 'Sessions', 3, 0, 'cache', 'Who is online and which gateway each user is connected to.'],
        ['ps', 'Pub/sub', 2, 2, 'queue', 'Carries the message to the gateway that holds the receiver\'s connection.'],
        ['g2', 'Gateway\n(socket)', 1, 3, 'edge', 'The receiver\'s gateway pushes the message down the open connection.'],
        ['b', 'Receiver', 0, 3, 'client', 'Acknowledges receipt, which becomes the delivered tick.'],
        ['push', 'Push\nservice', 3, 3, 'ext', 'If the receiver is offline, sends a notification through the phone platform\'s push service.']
      ],
      edges: [['a', 'g1'], ['g1', 'chat'], ['chat', 'store'], ['chat', 'sess'], ['chat', 'ps'], ['ps', 'g2'], ['g2', 'b'], ['ps', 'push']],
      dec: [
        ['Connections', 'Persistent WebSockets', 'Instant delivery both ways, but servers become stateful: you need a map of user to gateway and careful reconnects. Polling is simpler and wasteful.'],
        ['Ordering', 'Server-assigned sequence per conversation', 'Clients sort by sequence number, never by their own clocks, which drift. Costs a little coordination per conversation.'],
        ['Group fan-out', 'Copy to each member for small groups', 'Fast reads per inbox. Very large groups instead keep one shared log that members read, or a message to 10,000 people becomes 10,000 writes.']
      ],
      tenx: 'Open connections and presence break first. Every status change fans out to all contacts, so presence traffic grows faster than messages. Throttle and batch presence updates, and add gateways with a reconnect plan.'
    },
    feed: {
      label: 'News feed',
      f: ['Post updates', 'Follow people', 'See a home feed of people you follow', 'Like and comment'],
      nf: ['Feed loads in about 200 ms', 'A new post may take seconds to appear (eventual consistency is fine)', 'Very read heavy'],
      nums: [['Daily users', '200M, each opening the feed ~10 times'], ['Feed reads', 'about 23,000/s'], ['New posts', '50M a day, about 600/s'], ['Fan-out on write', '600 posts/s × 200 followers = 120,000 feed inserts/s']],
      nodes: [
        ['author', 'Author', 0, 0, 'client', 'Someone posting an update.'],
        ['post', 'Post\nservice', 1, 0, 'svc', 'Stores the post and, in fan-out on write, queues the job of delivering it.'],
        ['posts', 'Post\nstore', 1, 1, 'store', 'The posts themselves, by id. Feeds hold ids and fetch the posts when shown (hydration).'],
        ['q', 'Fan-out\nqueue', 2, 0, 'queue', 'Fan-out jobs wait here, so posting stays fast even for big accounts.'],
        ['work', 'Fan-out\nworkers', 3, 0, 'svc', 'Look up the author\'s followers and push the post id into each follower\'s feed list.'],
        ['graph', 'Follow\ngraph', 3, 2, 'store', 'Who follows whom. Read on every post (on write) or every feed load (on read).'],
        ['cache', 'Feed\ncache', 2, 2, 'cache', 'A precomputed list of recent post ids per user. Fast to read, costly in memory.'],
        ['reader', 'Reader', 0, 3, 'client', 'Someone opening their home feed.'],
        ['fsvc', 'Feed\nservice', 1, 3, 'svc', 'Builds the feed: reads the precomputed list, or gathers posts from everyone followed, then ranks and hydrates.']
      ],
      dec: [],
      tenx: ''
    },
    ride: {
      label: 'Ride-hailing',
      f: ['Rider requests a ride', 'See nearby drivers on a map', 'Match rider to a driver', 'Live trip tracking', 'Fare and payment after the trip'],
      nf: ['Driver locations fresh within seconds', 'Match within a few seconds', 'Never assign one driver to two riders'],
      nums: [['Active drivers', '1M, each sending a location every 4 s'], ['Location updates', 'about 250,000/s'], ['Rides', '20M a day, about 230/s, peak 3x'], ['Hot spots', 'airports, stadiums, rain']],
      nodes: [
        ['drv', 'Driver\napp', 0, 0, 'client', 'Sends its location every few seconds.'],
        ['loc', 'Location\nservice', 1, 0, 'svc', 'Takes the flood of updates and writes the latest position into the in-memory geo index.'],
        ['geo', 'Geo index\n(memory)', 2, 1, 'cache', 'Drivers grouped by map cell (geohash or similar). "Free drivers near me" reads one cell and its neighbours.'],
        ['hist', 'Location\nhistory', 3, 0, 'store', 'Sampled positions for trip routes and disputes, written asynchronously.'],
        ['rider', 'Rider\napp', 0, 3, 'client', 'Requests a ride and watches the driver approach.'],
        ['ride', 'Ride\nservice', 1, 3, 'svc', 'Owns the trip as a state machine: requested, matched, picked up, completed, paid.'],
        ['match', 'Matching', 2, 2, 'svc', 'Finds candidate drivers nearby, offers the ride, and locks the chosen driver so no one else can get them.'],
        ['notify', 'Notify', 1, 1, 'svc', 'Sends the ride offer to the driver\'s app.'],
        ['trips', 'Trip DB', 3, 3, 'store', 'Durable trip records, partitioned by city.'],
        ['pay', 'Payments', 3, 2, 'ext', 'Charges the rider after the trip, idempotently.']
      ],
      edges: [['drv', 'loc'], ['loc', 'geo'], ['loc', 'hist'], ['rider', 'ride'], ['ride', 'match'], ['match', 'geo'], ['match', 'notify'], ['notify', 'drv'], ['ride', 'trips'], ['trips', 'pay']],
      dec: [
        ['Where locations live', 'In memory, by map cell', 'A database could not absorb 250,000 writes a second for data that is stale in seconds anyway. If the index is lost, it refills from the next updates.'],
        ['No double booking', 'Lock or lease the driver during the offer', 'Two matchers can pick the same nearby driver at the same moment. A short lease (with a timeout) makes the choice exclusive, at the cost of a little delay.'],
        ['Partition by geography', 'Shard by city or region', 'Rides are local, so a city\'s data and traffic stay together. Cities near borders and one huge city need special care.']
      ],
      tenx: 'Location ingest breaks first (2.5M updates a second), then hot cells: one stadium cell gets hammered when a match ends. Send updates less often from stationary drivers, split busy cells finer, and scale the index per city.'
    },
    pay: {
      label: 'Payments',
      f: ['Charge a card for an order', 'Refunds', 'Payment status for the user', 'Payouts to merchants'],
      nf: ['Never charge twice', 'Never lose a money record', 'Full audit trail', 'Strong consistency for balances'],
      nums: [['Payments', '1M a day, about 12/s'], ['Peak', '10x during sales'], ['Volume is low', 'every single one must be exactly right'], ['Provider', 'external, with its own limits and outages']],
      nodes: [
        ['client', 'Checkout', 0, 1, 'client', 'Sends the payment request with an idempotency key, so a retry after a timeout is safe.'],
        ['api', 'Payment\nAPI', 1, 1, 'edge', 'Checks the idempotency key first: a repeat returns the stored result instead of charging again.'],
        ['idem', 'Idempotency\nkeys', 1, 0, 'store', 'Each key with its request and final response.'],
        ['svc', 'Payment\nservice', 2, 1, 'svc', 'Runs each payment as a state machine: created, authorised, captured, refunded, failed.'],
        ['ledger', 'Ledger', 3, 1, 'store', 'Double-entry and append only: every movement is a debit and a credit that sum to zero. Balances are derived, never edited.'],
        ['payout', 'Merchant\npayouts', 3, 0, 'svc', 'Pays merchants from ledger balances on a schedule.'],
        ['psp', 'Card\nprovider', 2, 3, 'ext', 'The external payment provider. Calls can time out with the outcome unknown.'],
        ['hook', 'Webhook\nhandler', 1, 2, 'svc', 'Receives the provider\'s status updates, which may arrive late, twice, or out of order.'],
        ['recon', 'Reconcile\njob', 3, 3, 'svc', 'Compares the ledger with the provider\'s settlement reports every day and flags every mismatch.']
      ],
      edges: [['client', 'api'], ['api', 'idem'], ['api', 'svc'], ['svc', 'ledger'], ['ledger', 'payout'], ['svc', 'psp'], ['psp', 'hook'], ['hook', 'svc'], ['psp', 'recon'], ['recon', 'ledger']],
      dec: [
        ['Retries without double charges', 'Idempotency keys on every write', 'Clients and services can retry freely after timeouts. Costs storage and a lookup on every call, and keys must be kept long enough.'],
        ['Recording money', 'Double-entry, append-only ledger', 'Every rupee is traceable and errors are fixed with new entries, not edits. More rows and more thought than updating a balance column.'],
        ['Trust but verify', 'Daily reconciliation with the provider', 'Catches lost webhooks and unknown outcomes. Needs a process for humans to resolve mismatches.']
      ],
      tenx: 'The external provider breaks first: its rate limits and slow responses at sale peaks, plus retry storms if idempotency is sloppy. Add a queue in front of the provider, back off politely, and consider a second provider.'
    }
  };
  // feed modes change edges, decisions and the 10x answer
  let feedMode = 'write';
  const FEED = {
    write: {
      edges: [['author', 'post'], ['post', 'posts'], ['post', 'q'], ['q', 'work'], ['work', 'graph'], ['work', 'cache'], ['reader', 'fsvc'], ['fsvc', 'cache'], ['fsvc', 'posts']],
      dim: [],
      dec: [['When to do the work', 'Fan-out on write', 'Reading a feed is one fast list lookup. Posting costs one write per follower: fine for 200 followers, brutal for a celebrity with 50 million.'], ['What the feed stores', 'Post ids only', 'Lists stay small and edits or deletions show up everywhere. Each feed load must fetch (hydrate) the posts.'], ['Inactive users', 'Skip precomputing for people who rarely log in', 'Saves memory and work; their feed is built on demand when they return.']],
      tenx: 'The fan-out queue: one celebrity post means tens of millions of inserts, and the queue backs up for everyone. That is the celebrity problem; the hybrid fixes it.'
    },
    read: {
      edges: [['author', 'post'], ['post', 'posts'], ['reader', 'fsvc'], ['fsvc', 'graph'], ['fsvc', 'posts']],
      dim: ['q', 'work', 'cache'],
      dec: [['When to do the work', 'Fan-out on read', 'Posting is one write, and celebrities cost nothing extra. Every feed load must gather recent posts from everyone followed and merge them: slow for someone following 2,000 accounts.'], ['Caching', 'Cache recent posts per author', 'Makes the merge cheaper, but the merge still happens on every load.'], ['Ranking', 'Rank at read time', 'Easy to change the ranking, but adds latency to the hottest path.']],
      tenx: 'Feed read latency: 230,000 feed loads a second, each merging posts from hundreds of authors. Databases holding posts become the bottleneck.'
    },
    hybrid: {
      edges: [['author', 'post'], ['post', 'posts'], ['post', 'q'], ['q', 'work'], ['work', 'graph'], ['work', 'cache'], ['reader', 'fsvc'], ['fsvc', 'cache'], ['fsvc', 'posts']],
      dim: [],
      hot: [['fsvc', 'posts']],
      dec: [['When to do the work', 'Hybrid: push for most, pull for celebrities', 'Normal posts are fanned out on write; accounts above a follower threshold are merged in at read time. Best of both, at the price of two code paths.'], ['Where to draw the line', 'A follower threshold, tuned with data', 'Too low and reads slow down; too high and the queue still floods.'], ['What the feed stores', 'Post ids only, hydrated on read', 'Keeps the cache small enough to hold for every active user.']],
      tenx: 'Feed cache memory for hundreds of millions of users, and the merge for people who follow many celebrities. Trim lists to the newest few hundred ids and expire inactive users.'
    }
  };
  let cur = 'url', sel = null;
  const c1 = row(root);
  seg(c1, Object.entries(CASES).map(([k, v]) => [k, v.label]), 'url', v => { cur = v; sel = null; render(); });
  const c2 = row(root);
  const fm = seg(c2, [['write', 'Fan-out on write'], ['read', 'Fan-out on read'], ['hybrid', 'Hybrid']], 'write', v => { feedMode = v; render(); });
  const s = stage(root, { ratio: '2/1' });
  const roleEl = h('p', { class: 'caption', 'aria-live': 'polite', style: 'min-height:2.6em' }); root.append(roleEl);
  const body = h('div', { style: 'display:flex;flex-direction:column;gap:10px' }); root.append(body);
  const getCase = () => {
    const c = CASES[cur];
    if (cur !== 'feed') return { ...c, dim: [], hot: [] };
    const f = FEED[feedMode];
    return { ...c, edges: f.edges, dec: f.dec, tenx: f.tenx, dim: f.dim, hot: f.hot || [] };
  };
  function render() {
    c2.style.display = cur === 'feed' ? '' : 'none';
    const c = getCase();
    roleEl.textContent = sel ? (c.nodes.find(n => n[0] === sel) || [])[5] || '' : 'Tap a box in the diagram to see what it does.';
    clear(body);
    const req = h('div', { class: 'grid' });
    req.append(h('div', { class: 'card' }, [h('div', { class: 'k' }, 'Must do'), h('ul', { style: 'margin:0;padding-left:18px;font-size:15px' }, c.f.map(x => h('li', {}, x)))]));
    req.append(h('div', { class: 'card' }, [h('div', { class: 'k' }, 'Must be'), h('ul', { style: 'margin:0;padding-left:18px;font-size:15px' }, c.nf.map(x => h('li', {}, x)))]));
    req.append(h('div', { class: 'card' }, [h('div', { class: 'k' }, 'Rough numbers (assumed)'), h('ul', { style: 'margin:0;padding-left:18px;font-size:15px' }, c.nums.map(([a, b]) => h('li', {}, [h('b', {}, a + ': '), b])))]));
    body.append(req);
    body.append(h('h4', { style: 'margin:6px 0 0' }, 'The three decisions that matter'));
    const dg = h('div', { class: 'grid' });
    c.dec.forEach(([q, choice, why], i) => dg.append(h('div', { class: 'card' }, [h('div', { class: 'k' }, `Decision ${i + 1}: ${q}`), h('h4', {}, choice), h('p', {}, why)])));
    body.append(dg);
    body.append(h('div', { class: 'panel' }, [h('h4', { class: 'warn' }, 'What breaks first at 10x'), h('p', { style: 'margin:0' }, c.tenx)]));
  }
  const geom = () => {
    const W = s.w, H = s.h;
    const nw = Math.min(110, W * 0.205), nh = Math.min(44, H * 0.15);
    const X = col => W * (0.11 + col * 0.26), Y = r => H * (0.13 + r * 0.245);
    return { nw, nh, X, Y };
  };
  s.onpointer = (type, x, y) => {
    if (type !== 'down') return;
    const { nw, nh, X, Y } = geom(); const c = getCase();
    for (const n of c.nodes) if (Math.abs(x - X(n[2])) < nw / 2 + 4 && Math.abs(y - Y(n[3])) < nh / 2 + 4) { sel = n[0]; roleEl.textContent = n[1].replace('\n', ' ') + ': ' + n[5]; }
  };
  render();
  return {
    frame(dt, t) {
      const ctx = s.ctx; s.clear();
      const { nw, nh, X, Y } = geom(); const c = getCase();
      const pos = id => { const n = c.nodes.find(q => q[0] === id); return n ? { x: X(n[2]), y: Y(n[3]) } : null; };
      // clip a segment to the node boxes so arrows touch the borders
      const edgePt = (A, B) => {
        const dx = B.x - A.x, dy = B.y - A.y;
        const sx = dx === 0 ? Infinity : (nw / 2 + 2) / Math.abs(dx), sy = dy === 0 ? Infinity : (nh / 2 + 2) / Math.abs(dy);
        const k = Math.min(sx, sy);
        return { x: A.x + dx * k, y: A.y + dy * k };
      };
      for (const [a, b] of c.edges) {
        const A = pos(a), B = pos(b); if (!A || !B) continue;
        const p1 = edgePt(A, B), p2 = edgePt(B, A);
        const hot = c.hot.some(([x, y]) => x === a && y === b);
        arrow(ctx, p1.x, p1.y, p2.x, p2.y, { color: hot ? C.amber : C.mute, lw: hot ? 2 : 1.4, head: 6, dash: hot ? [5, 4] : null });
        const f = (t * 0.45 + (a.length * 0.13 + b.length * 0.07)) % 1;
        dot(ctx, lerp(p1.x, p2.x, f), lerp(p1.y, p2.y, f), 2.6, hot ? C.amber : C.mint);
      }
      for (const n of c.nodes) {
        const [id, lbl, col, r, kind] = n, x = X(col), y = Y(r);
        const dim = c.dim.includes(id), on = sel === id;
        ctx.globalAlpha = dim ? 0.3 : 1;
        box(ctx, x - nw / 2, y - nh / 2, nw, nh, { fill: on ? '#1d3866' : '#122244', stroke: K[kind], lw: on ? 3 : 1.5, r: kind === 'store' ? 14 : 9 });
        if (kind === 'ext') { ctx.setLineDash([4, 3]); rr(ctx, x - nw / 2 - 3, y - nh / 2 - 3, nw + 6, nh + 6, 11); ctx.strokeStyle = C.grey; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); }
        fitLabel(ctx, lbl, x, y, nw - 8, { size: 12 });
        ctx.globalAlpha = 1;
      }
      if (cur === 'feed' && feedMode === 'hybrid') text(ctx, 'dashed amber: celebrity posts pulled at read time', s.w - 8, 9, { size: 10, align: 'right', color: C.amber, weight: 500 });
      if (cur === 'feed' && feedMode === 'read') text(ctx, 'faded: not used in fan-out on read', s.w - 8, 9, { size: 10, align: 'right', color: C.mute, weight: 500 });
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// review: an architecture review scorecard with gaps linked to the site
// =====================================================================
register('review', root => {
  const PART = { requirements: 'Part 2: Knowing what to build', design: 'Part 3: Design principles', architecture: 'Part 5: Software architecture', data: 'Part 6: Data', distributed: 'Part 7: Distributed systems', delivery: 'Part 10: Shipping', reliability: 'Part 11: Reliability and operations', security: 'Part 12: Security', scale: 'Part 13: Performance and scale', teams: 'Part 14: Teams, process and economics' };
  const ITEMS = [
    ['req1', 'Requirements', 'Core use cases and out-of-scope list written down', 'What exactly must version one do, and what is deliberately left out?', 'requirements'],
    ['req2', 'Requirements', 'Quality targets have numbers (latency, availability, scale)', 'How fast, how available, for how many users, and which matters most?', 'requirements'],
    ['data1', 'Data', 'Entities, top queries and the store for each', 'What are the top queries, and does the chosen store serve them well?', 'data'],
    ['data2', 'Data', 'Consistency needs per kind of data', 'Where would stale or conflicting data hurt, and how is that prevented?', 'distributed'],
    ['fail1', 'Failure modes', 'Every single point of failure is known', 'What happens when each box dies, one at a time?', 'reliability'],
    ['fail2', 'Failure modes', 'Timeouts, retries and idempotency on remote calls', 'If a call is retried, can anything happen twice?', 'distributed'],
    ['fail3', 'Failure modes', 'Overload behaviour: queues, limits, shedding', 'At 10x traffic, does it slow down for everyone or degrade gracefully?', 'scale'],
    ['sec1', 'Security', 'Authentication, authorization and trust boundaries', 'Who can call what, and where does untrusted input enter?', 'security'],
    ['sec2', 'Security', 'Secrets and personal data handling', 'Where are secrets kept, and which personal data is stored, logged or sent out?', 'security'],
    ['obs1', 'Observability', 'SLOs, metrics, logs and traces for key journeys', 'How would we know it is broken before users tell us?', 'reliability'],
    ['cost1', 'Cost', 'Rough cost now and at 10x', 'What does this cost per month and per user, and what grows fastest?', 'scale'],
    ['ops1', 'Operability', 'Deploy, roll back and migrate safely', 'How do we ship a change, undo it, and change the schema without downtime?', 'delivery'],
    ['ops2', 'Operability', 'Backups and recovery tested', 'If the main database is lost, how much data is gone and how long until we are back?', 'reliability'],
    ['evo1', 'Evolvability', 'Clear module boundaries and API contracts', 'Which parts can change independently, and what are the contracts between them?', 'architecture'],
    ['evo2', 'Evolvability', 'Decisions recorded with alternatives', 'Why this choice, what was rejected, and what would make us revisit it?', 'architecture'],
    ['team1', 'Team fit', 'The team can build and run it', 'Does the team know these technologies, and who is on call?', 'teams'],
    ['team2', 'Team fit', 'Simplest design that meets the needs', 'What could we remove and still meet the requirements?', 'design']
  ];
  const PRESETS = {
    url: { label: 'URL shortener', on: ['req1', 'req2', 'data1', 'data2', 'fail3', 'evo1', 'evo2', 'team2', 'cost1'], note: 'Strong on scale and data, as most first drafts are. It never says what happens when the key-value store or the cache is lost, how abuse is handled, or how a bad deploy is rolled back.' },
    chat: { label: 'Chat app', on: ['req1', 'req2', 'data1', 'data2', 'fail1', 'fail2', 'sec1', 'evo1'], note: 'Good on ordering and delivery. Missing: what message content and metadata is logged (privacy), the cost of millions of open connections, and how to deploy gateways without dropping everyone.' },
    feed: { label: 'News feed', on: ['req1', 'req2', 'data1', 'data2', 'fail3', 'cost1', 'evo2'], note: 'The fan-out trade-off is covered well. Ask about single points of failure, how ranking changes are rolled out and measured, and who can see private posts.' },
    ride: { label: 'Ride-hailing', on: ['req1', 'req2', 'data1', 'data2', 'fail1', 'fail2', 'fail3', 'evo1', 'team1'], note: 'Solid on load and matching. Gaps: location data is sensitive personal data, nothing on observability, and no recovery plan for the trip database.' },
    pay: { label: 'Payments', on: ['req1', 'req2', 'data1', 'data2', 'fail1', 'fail2', 'sec1', 'sec2', 'obs1', 'ops2', 'evo2'], note: 'Payments forces most of the right questions. Still ask about cost per transaction, schema changes on the ledger, and whether the team has run money systems before.' },
    ai: { label: 'AI-generated draft', on: ['req1', 'data1', 'evo1', 'sec1'], note: 'Typical of a design produced by an agent from a one-line request: tidy components and a plausible data model, with failure modes, cost, operations, consistency and team fit quietly missing. It looks finished; it is not.' },
    own: { label: 'My own design', on: [], note: 'Tick what your design document already answers. Be honest: "we will figure it out" is a gap.' }
  };
  let preset = 'url'; let on = new Set(PRESETS.url.on);
  const c1 = row(root);
  seg(c1, Object.entries(PRESETS).map(([k, v]) => [k, v.label]), 'url', v => { preset = v; on = new Set(PRESETS[v].on); render(); });
  const st = stats(root, [['Covered', '0 of 17'], ['Weakest area', '-'], ['Verdict', '-']]);
  const noteEl = h('p', { class: 'caption' }); root.append(noteEl);
  const bars = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px' }); root.append(bars);
  const listEl = h('div', { class: 'panel' }); root.append(listEl);
  const gapsEl = h('div', { class: 'panel', 'aria-live': 'polite' }); root.append(gapsEl);
  const c2 = row(root);
  button(c2, 'Tick everything', () => { on = new Set(ITEMS.map(i => i[0])); render(); });
  button(c2, 'Untick everything', () => { on = new Set(); render(); });
  caption(root, 'What to notice: the AI-generated draft covers the visible parts of a design and misses the parts that only hurt later. Every gap links to the part of this site that explains it.');
  const groups = [...new Set(ITEMS.map(i => i[1]))];
  function render() {
    const n = on.size, total = ITEMS.length;
    st.set(0, `${n} of ${total}`, n / total >= 0.85 ? 'good' : n / total >= 0.5 ? 'warn' : 'bad');
    let weakest = '-', wv = 2;
    for (const g of groups) { const its = ITEMS.filter(i => i[1] === g); const v = its.filter(i => on.has(i[0])).length / its.length; if (v < wv) { wv = v; weakest = g; } }
    st.set(1, wv >= 1 ? 'none' : weakest, wv >= 1 ? 'good' : 'warn');
    const verdict = n / total >= 0.85 ? 'ready to build' : n / total >= 0.5 ? 'needs another pass' : 'not a design yet';
    st.set(2, verdict, n / total >= 0.85 ? 'good' : n / total >= 0.5 ? 'warn' : 'bad');
    noteEl.textContent = PRESETS[preset].note;
    clear(bars);
    for (const g of groups) {
      const its = ITEMS.filter(i => i[1] === g), v = its.filter(i => on.has(i[0])).length;
      const col = v === its.length ? 'var(--aqua)' : v === 0 ? 'var(--bad)' : 'var(--sun)';
      bars.append(h('div', { style: 'background:var(--bg2);border-radius:10px;padding:8px 10px' }, [
        h('div', { style: 'font-size:13px;font-weight:600;display:flex;justify-content:space-between;gap:6px' }, [h('span', {}, g), h('span', { style: `color:${col}` }, `${v}/${its.length}`)]),
        h('div', { style: 'height:6px;background:var(--card);border-radius:3px;margin-top:6px;overflow:hidden' }, h('div', { style: `height:100%;width:${v / its.length * 100}%;background:${col}` }))
      ]));
    }
    clear(listEl);
    listEl.append(h('h4', {}, 'What the design covers'));
    for (const g of groups) {
      listEl.append(h('p', { style: 'margin:10px 0 2px;font-size:13px;font-weight:700;color:var(--aqua);text-transform:uppercase;letter-spacing:.04em' }, g));
      for (const it of ITEMS.filter(i => i[1] === g)) {
        const cb = h('input', { type: 'checkbox', style: 'width:20px;height:20px;flex:none;margin-top:2px;accent-color:var(--aqua)' });
        cb.checked = on.has(it[0]);
        cb.addEventListener('change', () => { cb.checked ? on.add(it[0]) : on.delete(it[0]); render(); });
        listEl.append(h('label', { style: 'display:flex;gap:10px;align-items:flex-start;padding:5px 0;font-size:15px;cursor:pointer;min-height:34px' }, [cb, h('span', {}, it[2])]));
      }
    }
    clear(gapsEl);
    const gaps = ITEMS.filter(i => !on.has(i[0]));
    gapsEl.append(h('h4', {}, gaps.length ? `Questions to ask (${gaps.length})` : 'No gaps on this checklist'));
    if (!gaps.length) gapsEl.append(h('p', { style: 'margin:0' }, 'Every area has an answer. Now check the answers are specific, with numbers and names, not promises.'));
    for (const g of gaps) gapsEl.append(h('div', { style: 'padding:8px 0;border-top:1px solid var(--line)' }, [
      h('p', { style: 'margin:0;font-weight:600;font-size:15.5px' }, g[3]),
      h('p', { style: 'margin:2px 0 0;font-size:14px' }, [h('span', { class: 'warn' }, g[1] + ' · '), h('a', { href: '#' + g[4] }, 'Read ' + PART[g[4]])])
    ]));
  }
  render();
  return { dispose() {} };
});
