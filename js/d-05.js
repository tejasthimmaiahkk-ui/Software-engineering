// Part 5: Software architecture demos: c4, styles, micro, cloudpatterns, strangler
import { register, stage, hud, row, button, seg, range, toggle, caption, stats, h, C, box, text, line, arrow, dot, rr, rnd, clamp, lerp } from './core.js';

// ---------- local helpers ----------
// multi-line centred label ("a\nb")
function lbl(ctx, s, x, y, o = {}) {
  const ls = String(s).split('\n'); const sz = o.size || 12; const lh = sz * 1.18;
  ls.forEach((l, i) => text(ctx, l, x, y + (i - (ls.length - 1) / 2) * lh, Object.assign({}, o, { size: sz })));
}
// point where the segment from a centre towards b leaves a rect of half-size hw, hh
function exitPt(ax, ay, bx, by, hw, hh) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.min(hw / (Math.abs(dx) || 1e-6), hh / (Math.abs(dy) || 1e-6), 0.5);
  return [ax + dx * t, ay + dy * t];
}
function link(ctx, a, b, o = {}) {
  const [x1, y1] = exitPt(a.x, a.y, b.x, b.y, a.w / 2 + 2, a.h / 2 + 2);
  const [x2, y2] = exitPt(b.x, b.y, a.x, a.y, b.w / 2 + 3, b.h / 2 + 3);
  arrow(ctx, x1, y1, x2, y2, Object.assign({ color: C.mute, lw: 1.3, head: 6 }, o));
}
const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const fmtInt = n => Math.round(n).toLocaleString('en-US');

// ============================================================
// c4: zoomable C4 model of a food delivery system
// ============================================================
const C4 = [
  {
    name: 'Context', reader: 'Everyone: product, business, new joiners, auditors',
    purpose: 'The whole system is one box. Around it: the people who use it and the other systems it depends on. No technology at all, so anyone can read it.',
    nodes: [
      { id: 'cust', l: 'Customer', k: 'person', x: 0.18, y: 0.15, d: 'Orders food from the app and tracks the delivery.' },
      { id: 'rest', l: 'Restaurant\nstaff', k: 'person', x: 0.5, y: 0.15, d: 'Accepts orders and marks them ready for pickup.' },
      { id: 'rider', l: 'Rider', k: 'person', x: 0.82, y: 0.15, d: 'Picks up and delivers orders, paid per trip.' },
      { id: 'sys', l: 'Dabba\ndelivery', k: 'sys', x: 0.5, y: 0.5, zoom: 1, d: 'The system we are building. Tap to see what is inside it.' },
      { id: 'pay', l: 'Payment\ngateway', k: 'ext', x: 0.18, y: 0.85, d: 'External: charges customers and pays restaurants. We do not control it, so it can be slow or down.' },
      { id: 'maps', l: 'Maps API', k: 'ext', x: 0.5, y: 0.85, d: 'External: distances, routes and arrival estimates.' },
      { id: 'sms', l: 'SMS and\npush', k: 'ext', x: 0.82, y: 0.85, d: 'External: sends order updates to phones.' }
    ],
    edges: [['cust', 'sys', 'orders'], ['rest', 'sys', 'accepts'], ['rider', 'sys', 'delivers'], ['sys', 'pay', 'charges'], ['sys', 'maps', 'routes'], ['sys', 'sms', 'notifies']]
  },
  {
    name: 'Containers', reader: 'Developers, operators, architects, security reviewers',
    purpose: 'The separately running pieces: apps, services and data stores, and how they talk. This is where technology choices appear ("Kotlin app", "PostgreSQL").',
    nodes: [
      { id: 'capp', l: 'Customer\napp', k: 'app', x: 0.18, y: 0.14, d: 'Android and iOS app. Talks only to the backend API over HTTPS.' },
      { id: 'rweb', l: 'Restaurant\nweb app', k: 'app', x: 0.5, y: 0.14, d: 'Browser app used on a tablet in the kitchen.' },
      { id: 'rapp', l: 'Rider\napp', k: 'app', x: 0.82, y: 0.14, d: 'Mobile app that sends GPS location every few seconds.' },
      { id: 'api', l: 'Backend API', k: 'app', x: 0.5, y: 0.45, zoom: 2, d: 'One deployable modular monolith (see ADR 7). Tap to see its components.' },
      { id: 'work', l: 'Background\nworker', k: 'app', x: 0.85, y: 0.5, d: 'Runs slow jobs: payouts, receipts, retries to the payment gateway.' },
      { id: 'db', l: 'PostgreSQL', k: 'db', x: 0.3, y: 0.84, d: 'The single database, one schema per module.' },
      { id: 'q', l: 'Job queue', k: 'queue', x: 0.72, y: 0.84, d: 'Holds jobs so the API can answer fast and the worker catches up.' }
    ],
    edges: [['capp', 'api'], ['rweb', 'api'], ['rapp', 'api'], ['api', 'db'], ['api', 'q'], ['q', 'work'], ['work', 'db']]
  },
  {
    name: 'Components', reader: 'The developers working inside this one container',
    purpose: 'The major building blocks inside one container and their responsibilities. Useful when onboarding or when deciding where new code belongs.',
    nodes: [
      { id: 'http', l: 'HTTP routes', k: 'comp', x: 0.5, y: 0.13, d: 'Thin layer: parses requests, checks auth, calls a module.' },
      { id: 'ord', l: 'Orders\nmodule', k: 'comp', x: 0.18, y: 0.45, zoom: 3, d: 'Places and tracks orders. Owns the orders schema. Tap to see code.' },
      { id: 'menu', l: 'Menus\nmodule', k: 'comp', x: 0.5, y: 0.45, d: 'Dishes, prices and opening hours.' },
      { id: 'disp', l: 'Dispatch\nmodule', k: 'comp', x: 0.82, y: 0.45, d: 'Matches ready orders with nearby riders.' },
      { id: 'payad', l: 'Payments\nadapter', k: 'comp', x: 0.18, y: 0.8, d: 'Wraps the payment gateway so the rest of the code never sees its API.' },
      { id: 'data', l: 'Data access', k: 'comp', x: 0.5, y: 0.8, d: 'Repositories and SQL. Each module only touches its own tables.' },
      { id: 'note', l: 'Notify\nadapter', k: 'comp', x: 0.82, y: 0.8, d: 'Sends SMS and push through the external provider.' }
    ],
    edges: [['http', 'ord'], ['http', 'menu'], ['http', 'disp'], ['ord', 'menu'], ['ord', 'payad'], ['ord', 'data'], ['menu', 'data'], ['disp', 'data'], ['disp', 'note']]
  },
  {
    name: 'Code', reader: 'Only the person changing this code, usually generated from the code itself',
    purpose: 'Classes and interfaces inside one component. It goes stale the moment someone edits the code, so draw it only for tricky parts, or let a tool generate it.',
    nodes: [
      { id: 'ctl', l: 'Order\nController', k: 'cls', x: 0.5, y: 0.13, d: 'Turns an HTTP request into a PlaceOrder command.' },
      { id: 'uc', l: 'PlaceOrder\n(use case)', k: 'cls', x: 0.5, y: 0.4, d: 'The application service: load menu prices, build the order, charge, save.' },
      { id: 'o', l: 'Order', k: 'cls', x: 0.18, y: 0.66, d: 'Entity with the business rules, for example "cannot change after pickup".' },
      { id: 'repo', l: 'OrderRepo', k: 'cls', x: 0.5, y: 0.66, d: 'Interface for saving and loading orders; the SQL version lives in Data access.' },
      { id: 'port', l: 'PaymentPort\n(interface)', k: 'cls', x: 0.82, y: 0.66, d: 'A port in hexagonal terms. The payments adapter implements it; tests use a fake.' },
      { id: 'line', l: 'OrderLine', k: 'cls', x: 0.18, y: 0.9, d: 'One dish and quantity inside an order.' },
      { id: 'money', l: 'Money', k: 'cls', x: 0.5, y: 0.9, d: 'Value object: amount plus currency, so nobody adds rupees to paise by mistake.' }
    ],
    edges: [['ctl', 'uc'], ['uc', 'o'], ['uc', 'repo'], ['uc', 'port'], ['o', 'line'], ['o', 'money']]
  }
];
const C4STYLE = {
  person: { fill: '#1b2b55', stroke: C.blue }, sys: { fill: '#3a2a12', stroke: C.amber }, ext: { fill: '#18223d', stroke: C.grey },
  app: { fill: '#12304a', stroke: C.blue }, db: { fill: '#3a2a12', stroke: C.amber }, queue: { fill: '#2a2350', stroke: C.violet },
  comp: { fill: '#2a2350', stroke: C.violet }, cls: { fill: '#10302a', stroke: C.mint }
};

register('c4', root => {
  const s = stage(root, { ratio: '16/11' });
  const crumbs = row(root);
  const crumbBtns = C4.map((lv, i) => button(crumbs, (i ? '› ' : '') + lv.name, () => zoomTo(i)));
  const panel = h('div', { class: 'panel' }); root.append(panel);
  const st = stats(root, [['Zoom level', '1 of 4'], ['Boxes', '7'], ['Arrows', '6']]);
  caption(root, 'What to notice: each level answers a different question for a different reader. Tap a glowing box to zoom in; use the breadcrumb to zoom out.');
  let cur = 0, sel = null, anim = null, pulse = 0;
  const geo = n => {
    const bw = clamp(s.w * 0.25, 74, 140), bh = s.w < 420 ? 38 : 42;
    return { x: n.x * s.w, y: n.y * s.h, w: bw, h: bh };
  };
  function renderPanel() {
    const lv = C4[cur];
    const n = sel && lv.nodes.find(q => q.id === sel);
    panel.innerHTML = '';
    panel.append(h('h4', {}, `Level ${cur + 1}: ${lv.name}`), h('p', {}, lv.purpose), h('p', {}, [h('b', {}, 'Who reads it: '), lv.reader]),
      h('p', {}, n ? [h('b', {}, n.l.replace('\n', ' ') + ': '), n.d] : (cur < 3 ? 'Tap any box to read what it is. The glowing box zooms in one level.' : 'This is the deepest level. Most teams never draw it by hand.')));
    crumbBtns.forEach((b, i) => { b.disabled = i > cur; b.setAttribute('aria-pressed', String(i === cur)); });
    st.set(0, `${cur + 1} of 4`); st.set(1, String(lv.nodes.length)); st.set(2, String(lv.edges.length));
  }
  function zoomTo(i) {
    if (i === cur || anim) return;
    if (i > cur) return;
    // zooming out: old level shrinks into the zoom box of level i
    const z = C4[i].nodes.find(n => n.zoom != null);
    anim = { from: cur, to: i, out: true, rect: geo(z), t: 0 };
    cur = i; sel = null; renderPanel();
  }
  s.onpointer = (type, x, y) => {
    if (type !== 'down' || anim) return;
    const lv = C4[cur];
    for (const n of lv.nodes) {
      const g = geo(n);
      if (Math.abs(x - g.x) < g.w / 2 + 4 && Math.abs(y - g.y) < g.h / 2 + 4) {
        sel = n.id;
        if (n.zoom != null) { anim = { from: cur, to: n.zoom, out: false, rect: g, t: 0 }; cur = n.zoom; sel = null; }
        renderPanel(); return;
      }
    }
    sel = null; renderPanel();
  };
  function drawLevel(li, P, Cc, sc, alpha) {
    const ctx = s.ctx, lv = C4[li];
    ctx.save(); ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(Cc[0], Cc[1]); ctx.scale(sc, sc); ctx.translate(-P[0], -P[1]);
    const G = {}; for (const n of lv.nodes) G[n.id] = geo(n);
    const fs = s.w < 420 ? 11 : 12;
    for (const [a, b, l] of lv.edges) {
      link(ctx, G[a], G[b]);
      if (l && s.w > 520) { const mx = (G[a].x + G[b].x) / 2, my = (G[a].y + G[b].y) / 2; text(ctx, l, mx + 4, my, { size: 11, color: C.mute, weight: 500, align: 'left' }); }
    }
    for (const n of lv.nodes) {
      const g = G[n.id], stl = C4STYLE[n.k];
      const zoomable = n.zoom != null, picked = sel === n.id && li === cur;
      const strokeC = picked ? C.ink : zoomable ? C.amber : stl.stroke;
      const lw = zoomable ? 2 + Math.sin(pulse * 4) * 0.9 + 0.9 : picked ? 2.5 : 1.5;
      if (n.k === 'db') {
        box(ctx, g.x - g.w / 2, g.y - g.h / 2, g.w, g.h, { fill: stl.fill, stroke: strokeC, r: 12, lw });
        ctx.beginPath(); ctx.ellipse(g.x, g.y - g.h / 2 + 6, g.w / 2 - 8, 4, 0, 0, Math.PI * 2); ctx.strokeStyle = strokeC; ctx.lineWidth = 1; ctx.stroke();
      } else if (n.k === 'person') {
        box(ctx, g.x - g.w / 2, g.y - g.h / 2 + 4, g.w, g.h - 4, { fill: stl.fill, stroke: strokeC, r: 14, lw });
        dot(ctx, g.x, g.y - g.h / 2 + 2, 6, stl.stroke);
      } else {
        box(ctx, g.x - g.w / 2, g.y - g.h / 2, g.w, g.h, { fill: stl.fill, stroke: strokeC, r: n.k === 'cls' ? 4 : 9, lw });
        if (n.k === 'ext') { ctx.setLineDash([3, 3]); rr(ctx, g.x - g.w / 2 + 3, g.y - g.h / 2 + 3, g.w - 6, g.h - 6, 7); ctx.strokeStyle = '#ffffff18'; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); }
      }
      lbl(ctx, n.l, g.x, g.y + (n.k === 'person' ? 3 : 0), { size: fs, color: C.ink });
      if (zoomable) { dot(ctx, g.x + g.w / 2 - 2, g.y - g.h / 2 + 2, 8, C.amber); text(ctx, '+', g.x + g.w / 2 - 2, g.y - g.h / 2 + 2.5, { size: 13, color: '#1a1200', weight: 800 }); }
    }
    ctx.restore();
  }
  renderPanel();
  return {
    frame(dt) {
      pulse += dt; s.clear();
      const W = s.w, H = s.h, mid = [W / 2, H / 2];
      if (anim) {
        anim.t = Math.min(1, anim.t + dt / 0.55); const e = ease(anim.t);
        const r = anim.rect, rc = [r.x, r.y], k = r.w / W;
        if (!anim.out) {
          drawLevel(anim.from, rc, [lerp(rc[0], mid[0], e), lerp(rc[1], mid[1], e)], lerp(1, 1 / k, e), 1 - e);
          drawLevel(anim.to, mid, [lerp(rc[0], mid[0], e), lerp(rc[1], mid[1], e)], lerp(k, 1, e), e);
        } else {
          drawLevel(anim.from, mid, [lerp(mid[0], rc[0], e), lerp(mid[1], rc[1], e)], lerp(1, k, e), 1 - e);
          drawLevel(anim.to, rc, [lerp(mid[0], rc[0], e), lerp(mid[1], rc[1], e)], lerp(1 / k, 1, e), e);
        }
        if (anim.t >= 1) anim = null;
      } else drawLevel(cur, mid, mid, 1, 1);
      text(s.ctx, C4[cur].name.toUpperCase(), 10, 11, { size: 11, color: C.mute, align: 'left', weight: 700 });
    },
    dispose() { s.dispose(); }
  };
});

// ============================================================
// styles: architectural styles with a request or event moving through
// ============================================================
const STY = {
  layered: {
    name: 'Layered',
    nodes: [['req', 'Request', 0.5, 0.08, 0.28], ['pres', 'Presentation', 0.5, 0.25, 0.7], ['app', 'Application', 0.5, 0.42, 0.7], ['dom', 'Domain', 0.5, 0.59, 0.7], ['dal', 'Data access', 0.5, 0.76, 0.7], ['db', 'Database', 0.5, 0.92, 0.32, 'db']],
    edges: [['req', 'pres'], ['pres', 'app'], ['app', 'dom'], ['dom', 'dal'], ['dal', 'db']],
    paths: [['req', 'pres', 'app', 'dom', 'dal', 'db', 'dal', 'dom', 'app', 'pres', 'req']], mode: 'cycle', every: 3.2, net: 1,
    good: 'Easy to understand and to staff ("the UI people", "the data people"). Most frameworks push you here by default.',
    bad: 'Changes often cut through every layer. Layers tend to leak (SQL in the controller) unless something enforces the rule.',
    fit: 'Small to medium business apps, CRUD-heavy systems, the inside of a single service.'
  },
  hex: {
    name: 'Hexagonal',
    nodes: [['ui', 'Web UI', 0.12, 0.22, 0.2], ['rest', 'REST API', 0.12, 0.5, 0.2], ['test', 'Tests', 0.12, 0.78, 0.2], ['core', 'Domain\ncore', 0.5, 0.5, 0, 'hex'], ['sql', 'SQL repo', 0.88, 0.22, 0.2], ['mail', 'Email', 0.88, 0.5, 0.2], ['payg', 'Payments', 0.88, 0.78, 0.2]],
    edges: [['ui', 'core'], ['rest', 'core'], ['test', 'core'], ['core', 'sql'], ['core', 'mail'], ['core', 'payg']],
    paths: [['rest', 'core', 'sql', 'core', 'rest'], ['test', 'core', 'payg', 'core', 'test'], ['ui', 'core', 'mail', 'core', 'ui']], mode: 'cycle', every: 2.6, net: 1,
    good: 'The domain can be tested with no database or web server: swap in fake adapters. Technology changes stay at the edges.',
    bad: 'More interfaces and mapping code. Overkill for a thin CRUD app with little business logic.',
    fit: 'Systems with real business rules that will outlive their frameworks: payments, bookings, pricing.'
  },
  mvc: {
    name: 'MVC',
    nodes: [['user', 'User', 0.12, 0.5, 0.18], ['view', 'View', 0.45, 0.2, 0.26], ['ctrl', 'Controller', 0.45, 0.8, 0.26], ['model', 'Model', 0.84, 0.5, 0.24]],
    edges: [['user', 'view'], ['view', 'ctrl'], ['ctrl', 'model'], ['model', 'view']],
    paths: [['user', 'view', 'ctrl', 'model', 'view', 'user']], mode: 'cycle', every: 3, net: 0,
    good: 'Separates what is shown from the rules and data. Every web and mobile framework speaks it.',
    bad: 'Controllers grow fat; "model" means different things in every framework. It organises the UI, not the whole system.',
    fit: 'User interfaces: web pages, mobile screens, desktop apps.'
  },
  cs: {
    name: 'Client-server',
    nodes: [['c1', 'Phone', 0.13, 0.2, 0.2], ['c2', 'Browser', 0.13, 0.5, 0.2], ['c3', 'Tablet', 0.13, 0.8, 0.2], ['srv', 'Server', 0.53, 0.5, 0.22], ['db', 'Database', 0.86, 0.5, 0.22, 'db']],
    edges: [['c1', 'srv'], ['c2', 'srv'], ['c3', 'srv'], ['srv', 'db']],
    paths: [['c1', 'srv', 'db', 'srv', 'c1'], ['c2', 'srv', 'db', 'srv', 'c2'], ['c3', 'srv', 'db', 'srv', 'c3']], mode: 'all', every: 3.2, net: 2,
    good: 'One place for rules, data and security. Clients stay simple and can be replaced.',
    bad: 'The server is a bottleneck and a single point of failure until you scale it out.',
    fit: 'Almost every app with shared data. The default shape of the web.'
  },
  event: {
    name: 'Event-driven',
    nodes: [['prod', 'Orders', 0.13, 0.5, 0.2], ['brk', 'Event\nbroker', 0.47, 0.5, 0.22, 'queue'], ['bill', 'Billing', 0.84, 0.18, 0.22], ['mail', 'Email', 0.84, 0.5, 0.22], ['ana', 'Analytics', 0.84, 0.82, 0.22]],
    edges: [['prod', 'brk'], ['brk', 'bill'], ['brk', 'mail'], ['brk', 'ana']],
    paths: [['prod', 'brk', 'bill'], ['prod', 'brk', 'mail'], ['prod', 'brk', 'ana']], mode: 'all', every: 2.2, net: 2,
    good: 'Add a new consumer without touching the producer. Absorbs bursts. Teams can work independently.',
    bad: 'Nobody can see the whole flow in one place. Debugging, ordering and duplicate events need real care.',
    fit: 'Many teams reacting to the same business facts; integrations; workloads with spiky traffic.'
  },
  pipes: {
    name: 'Pipes and filters',
    nodes: [['src', 'Read', 0.1, 0.36, 0.17], ['p1', 'Parse', 0.3, 0.64, 0.17], ['p2', 'Check', 0.5, 0.36, 0.17], ['p3', 'Enrich', 0.7, 0.64, 0.17], ['sink', 'Store', 0.9, 0.36, 0.17, 'db']],
    edges: [['src', 'p1'], ['p1', 'p2'], ['p2', 'p3'], ['p3', 'sink']],
    paths: [['src', 'p1', 'p2', 'p3', 'sink']], mode: 'cycle', every: 0.7, net: 0,
    good: 'Each step is small, testable and reusable; steps can run in parallel or be reordered.',
    bad: 'Poor fit for interactive back-and-forth. Every step re-parses or copies data, and errors mid-pipe need a plan.',
    fit: 'Data processing, compilers, image and video pipelines, ETL jobs, Unix shell commands.'
  },
  kernel: {
    name: 'Microkernel',
    nodes: [['core', 'Core', 0.5, 0.5, 0.26], ['pl1', 'PDF export', 0.16, 0.18, 0.24], ['pl2', 'Spell check', 0.84, 0.18, 0.24], ['pl3', 'Themes', 0.16, 0.82, 0.24], ['pl4', 'Git', 0.84, 0.82, 0.24]],
    edges: [['core', 'pl1'], ['core', 'pl2'], ['core', 'pl3'], ['core', 'pl4']],
    paths: [['core', 'pl1', 'core'], ['core', 'pl2', 'core'], ['core', 'pl3', 'core'], ['core', 'pl4', 'core']], mode: 'cycle', every: 1.6, net: 0,
    good: 'A small stable core; features ship as plugins, even by outsiders.',
    bad: 'The plugin API becomes a public contract you can almost never break. Plugins can slow or crash the host.',
    fit: 'Editors and IDEs, browsers, game engines, products with a marketplace.'
  },
  serverless: {
    name: 'Serverless',
    nodes: [['cli', 'Client', 0.11, 0.28, 0.18], ['gw', 'API\ngateway', 0.38, 0.28, 0.2], ['f1', 'Function', 0.64, 0.28, 0.2, 'fn'], ['db', 'Managed\nDB', 0.89, 0.5, 0.18, 'db'], ['store', 'File\nstore', 0.38, 0.75, 0.2], ['f2', 'Resize fn', 0.64, 0.75, 0.2, 'fn']],
    edges: [['cli', 'gw'], ['gw', 'f1'], ['f1', 'db'], ['store', 'f2'], ['f2', 'db']],
    paths: [['cli', 'gw', 'f1', 'db', 'f1', 'gw', 'cli'], ['store', 'f2', 'db']], mode: 'cycle', every: 2.4, net: 3,
    good: 'No servers to manage; you pay per request, nothing when idle; scales up automatically.',
    bad: 'Cold starts (watch the first request), time limits, vendor lock-in, and costs that can exceed a server at steady high load.',
    fit: 'Spiky or low traffic, event glue (file uploaded, run this), prototypes, scheduled jobs.'
  }
};

register('styles', root => {
  const s = stage(root, { ratio: '16/10' });
  const info = hud(s, 'r');
  const ctl = row(root);
  let key = 'layered';
  const pick = seg(ctl, Object.entries(STY).map(([k, v]) => [k, v.name]), key, v => { key = v; resetRun(); renderPanel(); });
  const panel = h('div', { class: 'panel' }); root.append(panel);
  const st = stats(root, [['Hops per request', '0'], ['Network hops', '0'], ['Completed', '0']]);
  caption(root, 'What to notice: the same request takes a very different route in each style. Count the hops: every arrow that crosses a network can be slow or fail.');
  let tokens = [], timer = 0, wave = 0, done = 0, act = {};
  function resetRun() { tokens = []; timer = 0.2; wave = 0; done = 0; act = {}; }
  function renderPanel() {
    const S = STY[key];
    panel.innerHTML = '';
    panel.append(h('h4', {}, S.name), h('p', {}, [h('b', { class: 'good' }, 'Strengths: '), S.good]), h('p', {}, [h('b', { class: 'bad' }, 'Weaknesses: '), S.bad]), h('p', {}, [h('b', {}, 'Good for: '), S.fit]));
    st.set(0, String(S.paths[0].length - 1)); st.set(1, String(S.net)); st.set(2, '0');
  }
  const geo = () => {
    const S = STY[key], G = {};
    const bh = s.w < 420 ? 32 : 36;
    for (const [id, l, x, y, w, kind] of S.nodes) {
      if (kind === 'hex') { const r = Math.min(s.w, s.h) * 0.21; G[id] = { x: x * s.w, y: y * s.h, w: r * 1.7, h: r * 1.5, r, l, kind }; }
      else G[id] = { x: x * s.w, y: y * s.h, w: Math.max(48, w * s.w), h: bh, l, kind };
    }
    return G;
  };
  function spawn() {
    const S = STY[key];
    if (S.mode === 'all') S.paths.forEach((p, i) => tokens.push({ path: p, seg: 0, t: -i * 0.25, wait: 0 }));
    else tokens.push({ path: S.paths[wave % S.paths.length], seg: 0, t: 0, wait: 0 });
    wave++;
    if (tokens.length > 40) tokens.splice(0, tokens.length - 40);
  }
  renderPanel();
  return {
    frame(dt) {
      const S = STY[key], G = geo(), ctx = s.ctx;
      timer -= dt; if (timer <= 0) { spawn(); timer = S.every; }
      for (const k in act) act[k] = Math.max(0, act[k] - dt * 0.35);
      for (const tk of tokens) {
        if (tk.wait > 0) { tk.wait -= dt; continue; }
        tk.t += dt / 0.45;
        if (tk.t >= 1) {
          tk.seg++; tk.t = 0;
          const arrive = tk.path[tk.seg];
          if (arrive && G[arrive] && G[arrive].kind === 'fn') { if ((act[arrive] || 0) < 0.08) { tk.wait = 0.9; tk.cold = 0.9; } act[arrive] = 1; }
          if (tk.seg >= tk.path.length - 1) { tk.done = true; done++; }
        }
        if (tk.cold) tk.cold = Math.max(0, tk.cold - dt);
      }
      tokens = tokens.filter(t => !t.done);
      // draw
      s.clear();
      for (const [a, b] of S.edges) {
        if (key === 'pipes') { const A = G[a], B = G[b]; line(ctx, A.x, A.y, B.x, B.y, { color: '#2c4a80', lw: 7 }); line(ctx, A.x, A.y, B.x, B.y, { color: C.bg, lw: 3 }); }
        else link(ctx, G[a], G[b], { color: '#4a6290' });
      }
      if (key === 'hex') { text(ctx, 'driving side', s.w * 0.12, s.h * 0.06, { size: 11, color: C.mute }); text(ctx, 'driven side', s.w * 0.88, s.h * 0.06, { size: 11, color: C.mute }); }
      if (key === 'layered') text(ctx, 'calls only go down', s.w * 0.92, s.h * 0.5, { size: 11, color: C.mute, align: 'right' });
      const fs = s.w < 420 ? 11 : 12;
      for (const id in G) {
        const g = G[id];
        if (g.kind === 'hex') {
          ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; const px = g.x + Math.cos(a) * g.r, py = g.y + Math.sin(a) * g.r; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath();
          ctx.fillStyle = '#3a2a12'; ctx.fill(); ctx.strokeStyle = C.amber; ctx.lineWidth = 2; ctx.stroke();
          for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; dot(ctx, g.x + Math.cos(a) * g.r * 0.87, g.y + Math.sin(a) * g.r * 0.87, 3.5, C.mint); }
          lbl(ctx, g.l, g.x, g.y, { size: fs + 1 });
          text(ctx, 'ports', g.x, g.y + g.r * 0.55, { size: 10, color: C.mint, weight: 500 });
          continue;
        }
        const isFn = g.kind === 'fn', a = isFn ? 0.3 + 0.7 * (act[id] || 0) : 1;
        ctx.save(); ctx.globalAlpha = a;
        const stl = g.kind === 'db' ? { fill: '#3a2a12', stroke: C.amber, r: 13 } : g.kind === 'queue' ? { fill: '#2a2350', stroke: C.violet } : isFn ? { fill: '#10302a', stroke: C.mint } : { fill: '#12304a', stroke: C.blue };
        box(ctx, g.x - g.w / 2, g.y - g.h / 2, g.w, g.h, stl);
        lbl(ctx, g.l, g.x, g.y, { size: g.l.includes('\n') ? 10.5 : fs });
        ctx.restore();
        if (isFn && (act[id] || 0) < 0.05) text(ctx, '0 running', g.x, g.y + g.h / 2 + 9, { size: 10, color: C.mute, weight: 500 });
      }
      let cold = false;
      for (const tk of tokens) {
        if (tk.t < 0) continue;
        const A = G[tk.path[tk.seg]], B = G[tk.path[tk.seg + 1]] || A;
        const k = tk.wait > 0 ? 0 : tk.t;
        const x = lerp(A.x, B.x, k), y = lerp(A.y, B.y, k);
        dot(ctx, x, y, 6, key === 'event' ? C.violet : C.amber); dot(ctx, x, y, 2.5, '#fff');
        if (tk.cold > 0) { cold = true; ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2 * (1 - tk.cold / 0.9)); ctx.strokeStyle = C.mint; ctx.lineWidth = 2; ctx.stroke(); }
      }
      info.textContent = cold ? 'cold start: spinning up' : (key === 'event' ? 'one event, many consumers' : '');
      st.set(2, String(done));
    },
    dispose() { s.dispose(); }
  };
});

// ============================================================
// micro: teams vs services, coordination vs operational cost
// ============================================================
register('micro', root => {
  const s = stage(root, { ratio: '16/11' });
  const ctl = row(root), ctl2 = row(root);
  let T = 6, S = 1, shared = false, flash = [], lastChange = null;
  const tR = range(ctl, 'Teams', { min: 1, max: 30, value: T }, v => { T = Math.round(v); update(); });
  const sR = range(ctl, 'Services', { min: 1, max: 40, value: S }, v => { S = Math.round(v); flash = []; update(); });
  const shT = toggle(ctl2, 'Services share one database', shared, v => { shared = v; update(); });
  button(ctl2, 'Make a cross-cutting change', () => crossCut(), { primary: true });
  const verdict = h('div', { class: 'panel' }); root.append(verdict);
  const st = stats(root, [['Coordination', '0'], ['Ops overhead', '0'], ['Services per team', '0'], ['Last change', 'none yet']]);
  caption(root, 'A toy model, not a formula: coordination falls as teams stop sharing a deployable, operational cost rises with every service. The sweet spot moves right as the organisation grows.');
  const coord = (n) => { const m = Math.min(n, T); return shared && n > 1 ? (T * T) / Math.pow(m, 0.3) + n * 0.8 : (T * T) / m; };
  const ops = n => 1.2 * n + 0.5 * n * Math.log2(n + 1) + (shared && n > 1 ? n * 0.6 : 0);
  const total = n => coord(n) + ops(n);
  const owner = j => S >= T ? Math.floor(j * T / S) : j; // index of owning team (or first team of the group)
  function best() { let b = 1, bv = Infinity; for (let n = 1; n <= 40; n++) { const v = total(n); if (v < bv) { bv = v; b = n; } } return b; }
  function crossCut() {
    let touched;
    if (S === 1) { touched = [0]; lastChange = { deploys: 1, teams: T }; }
    else {
      const k = shared ? S : Math.min(S, 2 + Math.round(S * 0.1));
      const idx = [...Array(S).keys()].sort(() => Math.random() - 0.5).slice(0, k);
      touched = idx;
      const teams = new Set(); for (const j of idx) { if (S >= T) teams.add(owner(j)); else { const per = T / S; for (let q = Math.floor(j * per); q < Math.floor((j + 1) * per); q++) teams.add(q); } }
      lastChange = { deploys: k, teams: Math.max(1, teams.size) };
    }
    flash = touched.map(j => ({ j, t: 2.5 }));
    update();
  }
  function update() {
    const b = best(), spt = S / T;
    st.set(0, fmtInt(coord(S)), coord(S) > coord(b) * 1.5 ? 'bad' : '');
    st.set(1, fmtInt(ops(S)), ops(S) > ops(b) * 1.8 ? 'bad' : '');
    st.set(2, spt.toFixed(1), spt > 2.5 ? 'bad' : spt > 1.5 ? 'warn' : 'good');
    st.set(3, lastChange ? `${lastChange.deploys} deploy${lastChange.deploys > 1 ? 's' : ''}, ${lastChange.teams} team${lastChange.teams > 1 ? 's' : ''}` : 'none yet');
    let tone, msg;
    if (shared && S > 1) { tone = 'bad'; msg = 'Distributed monolith. The services share tables, so a schema change still needs every team to coordinate, and you also pay for network calls and many deployments. Worse than either pure option.'; }
    else if (S === 1 && T <= 3) { tone = 'good'; msg = `A monolith fits. ${T === 1 ? 'One team' : T + ' teams'} can share one deployable with little friction. Keep the modules clean so you can split later if needed.`; }
    else if (S === 1) { tone = 'warn'; msg = `Release train. ${T} teams share one deployable: merge conflicts, a queue for the release, one team's bug blocks everyone. A modular monolith with clear owners, or a few services, would help. Sweet spot in this model: about ${b} services.`; }
    else if (spt > 2.5) { tone = 'bad'; msg = `Service sprawl. Each team runs about ${spt.toFixed(1)} services, each with its own pipeline, dashboards and on-call. Most time goes to operations instead of features.`; }
    else if (Math.abs(S - b) <= Math.max(1, b * 0.35)) { tone = 'good'; msg = `Well matched. About ${spt < 1 ? (1 / spt).toFixed(1) + ' teams per service' : spt.toFixed(1) + ' services per team'}: teams can ship independently without drowning in operations.`; }
    else if (S < b) { tone = 'warn'; msg = `Teams still step on each other: several teams share each service. Splitting along team boundaries (about ${b} services here) would cut coordination.`; }
    else { tone = 'warn'; msg = `More services than this organisation needs. Each extra service adds operational cost and network hops. About ${b} would do.`; }
    verdict.innerHTML = ''; verdict.append(h('h4', { class: tone }, tone === 'good' ? 'Verdict: fits' : tone === 'bad' ? 'Verdict: trouble' : 'Verdict: friction'), h('p', {}, msg));
  }
  update();
  return {
    frame(dt) {
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      for (const f of flash) f.t -= dt; flash = flash.filter(f => f.t > 0);
      // chart area
      const L = 38, R = W - 12, Tp = 22, B = H * 0.56;
      let mn = Infinity; for (let n = 1; n <= 40; n++) mn = Math.min(mn, total(n));
      const ymax = mn * 3.2;
      const X = n => L + (n - 1) / 39 * (R - L), Y = v => B - Math.min(1, v / ymax) * (B - Tp);
      line(ctx, L, B, R, B, { color: C.line }); line(ctx, L, Tp, L, B, { color: C.line });
      text(ctx, 'cost', L - 6, Tp + 2, { size: 11, color: C.mute, align: 'right' });
      text(ctx, 'services', X(25), B + 12, { size: 11, color: C.mute });
      [1, 10, 20, 30, 40].forEach(n => text(ctx, String(n), X(n), B + 12, { size: 10, color: C.mute, weight: 500 }));
      const curve = (fn, color, lw) => { ctx.beginPath(); for (let n = 1; n <= 40; n++) { const x = X(n), y = Y(fn(n)); n === 1 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.stroke(); };
      curve(coord, C.amber, 2); curve(ops, C.blue, 2); curve(total, C.mint, 3.5);
      const b = best();
      dot(ctx, X(b), Y(total(b)), 5, C.mint); text(ctx, 'sweet spot', X(b), Y(total(b)) - 12, { size: 11, color: C.mint });
      line(ctx, X(S), Tp, X(S), B, { color: C.ink, dash: [4, 4] }); dot(ctx, X(S), Y(total(S)), 6, C.ink);
      // legend
      const ly = B + 27;
      [['coordination', C.amber, 0], ['operations', C.blue, 104], ['total', C.mint, 194]].forEach(([t, c, off]) => { const lx = L + off; line(ctx, lx, ly, lx + 14, ly, { color: c, lw: 3 }); text(ctx, t, lx + 19, ly, { size: 11, color: C.ink, align: 'left', weight: 500 }); });
      // mini diagram: teams (dots) own services (boxes)
      const ty = H * 0.76, sy = H * 0.89;
      text(ctx, 'teams', 8, ty, { size: 10, color: C.mute, align: 'left' }); text(ctx, 'services', 8, sy, { size: 10, color: C.mute, align: 'left' });
      const x0 = 58, x1 = W - 10;
      const tx = i => x0 + (T === 1 ? (x1 - x0) / 2 : i / (T - 1) * (x1 - x0));
      const bw = Math.min(28, (x1 - x0) / S - 2), sxp = j => x0 + (S === 1 ? (x1 - x0) / 2 : j / (S - 1) * (x1 - x0 - bw) + bw / 2);
      for (let j = 0; j < S; j++) {
        if (S >= T) { const i = owner(j); line(ctx, tx(i), ty + 4, sxp(j), sy - 8, { color: '#2a416e', lw: 1 }); }
        else { const per = T / S; for (let q = Math.floor(j * per); q < Math.floor((j + 1) * per); q++) line(ctx, tx(q), ty + 4, sxp(j), sy - 8, { color: '#2a416e', lw: 1 }); }
      }
      if (shared && S > 1) { line(ctx, sxp(0), sy + 14, sxp(S - 1), sy + 14, { color: C.coral, lw: 2 }); text(ctx, 'one shared database', W / 2, sy + 24, { size: 10, color: C.coral, base: 'middle' }); }
      for (let i = 0; i < T; i++) dot(ctx, tx(i), ty, T > 20 ? 3.5 : 5, C.blue);
      for (let j = 0; j < S; j++) {
        const f = flash.find(q => q.j === j);
        box(ctx, sxp(j) - bw / 2, sy - 8, bw, 16, { fill: f ? C.amber : '#12304a', stroke: f ? C.amber : C.mint, r: 3, lw: 1 });
      }
    },
    dispose() { s.dispose(); }
  };
});

// ============================================================
// cloudpatterns: explorer of the cloud design patterns catalog
// ============================================================
const CATS = [['all', 'All'], ['rel', 'Reliability'], ['msg', 'Messaging'], ['data', 'Data'], ['gw', 'Gateways'], ['mig', 'Migration'], ['sec', 'Security'], ['ops', 'Deploy and ops']];
// [name, cat, problem, solution, when not to use, zones]
const PATTERNS = [
  ['Ambassador', 'ops', 'Every service re-implements retries, logging and TLS for its outbound calls, often in different languages.', 'Run a helper proxy next to the app that handles outbound networking concerns for it.', 'When the extra hop adds latency you cannot afford, or a shared client library already does the job.', 'svc'],
  ['Anti-Corruption Layer', 'mig', 'A new system has to talk to a legacy one whose model is messy or different, and that mess leaks in.', 'Put a translation layer between them so each side keeps its own model.', 'When the two models are already close; the layer is extra code to maintain.', 'svc,legacy'],
  ['Asynchronous Request-Reply', 'msg', 'A request takes minutes, but HTTP clients and proxies time out in seconds.', 'Return 202 Accepted with a status URL at once; the client polls (or is called back) until the result is ready.', 'When the work is fast enough to answer directly, or the client can hold a real-time connection anyway.', 'client,edge,msg'],
  ['Backends for Frontends', 'gw', 'One general API serves mobile, web and partners badly: too much data for phones, too little for dashboards.', 'Give each frontend its own thin backend owned by that frontend team.', 'With only one client type, or when the backends would duplicate a lot of logic.', 'edge'],
  ['Bulkhead', 'rel', 'One slow dependency eats every thread or connection, and the whole service stops.', 'Split resources into isolated pools (per dependency or per tenant) so one failure stays contained.', 'In small services where the extra pools waste capacity and add tuning work.', 'svc'],
  ['Cache-Aside', 'data', 'Reading the same data from the database again and again is slow and expensive.', 'The app checks a cache first; on a miss it reads the database and stores the result in the cache.', 'For data that changes constantly or must never be stale, like an account balance shown before payment.', 'svc,data'],
  ['Choreography', 'msg', 'A central orchestrator becomes a bottleneck and knows too much about every service.', 'Each service reacts to events and emits its own; the workflow emerges from the reactions.', 'When the workflow is complex and you need one place to see and control its state; use orchestration.', 'svc,msg'],
  ['Circuit Breaker', 'rel', 'Calls to a failing service keep timing out, wasting resources and making things worse.', 'After repeated failures, stop calling for a while and fail fast; probe occasionally and close the circuit when it recovers.', 'For calls to local in-memory resources, or as a replacement for proper error handling.', 'svc'],
  ['Claim Check', 'msg', 'Messages carry big payloads that the message broker handles slowly or rejects.', 'Store the payload in blob storage and send only a reference (the claim check) in the message.', 'When payloads are small; the extra storage round trip just adds latency.', 'msg,data'],
  ['Compensating Transaction', 'rel', 'A multi-step operation across services fails halfway, and there is no global rollback.', 'Run explicit undo steps for the steps that already succeeded (refund the card, release the seat).', 'When a single database transaction can cover the whole operation.', 'svc'],
  ['Competing Consumers', 'msg', 'One worker cannot keep up with the messages arriving on a queue.', 'Run several workers that pull from the same queue; each message goes to exactly one of them.', 'When messages must be processed strictly in order.', 'msg'],
  ['Compute Resource Consolidation', 'ops', 'Many tiny workloads each sit on their own mostly idle machine.', 'Pack several workloads into one compute unit or cluster to raise utilisation.', 'When workloads need isolation for security, scaling or failure reasons.', 'svc,ops'],
  ['CQRS', 'data', 'One model serves both complex writes and very different read screens, and fits neither well.', 'Separate the write model (commands) from read models (queries), each shaped for its job.', 'For simple CRUD; two models and the sync between them are real complexity.', 'svc,data'],
  ['Deployment Stamps', 'ops', 'One huge deployment hits scale limits, and one bad change affects every customer.', 'Deploy many identical copies (stamps), each serving a group of tenants or a region.', 'When one deployment comfortably serves everyone; stamps multiply operational work.', 'ops'],
  ['Edge Workload Configuration', 'ops', 'Thousands of devices at factories or shops each need the right configuration, kept in step.', 'Manage configuration centrally and push it to edge locations with versioning.', 'When everything runs in one cloud region.', 'ops'],
  ['Event Sourcing', 'data', 'You need a full history of changes, or overwriting state loses information you later want.', 'Store every change as an immutable event; current state is the result of replaying them.', 'For most CRUD apps; schema evolution, replays and "delete this row" become hard.', 'data'],
  ['External Configuration Store', 'ops', 'Settings baked into each deployment are hard to change and drift between copies.', 'Keep configuration in a central store that apps read at start-up or on change.', 'For a handful of settings in a single app; environment variables are enough.', 'ops'],
  ['Federated Identity', 'sec', 'Every app has its own user accounts and passwords.', 'Delegate sign-in to a trusted identity provider (single sign-on with OpenID Connect or SAML).', 'Rarely; mostly when an offline or fully isolated system cannot reach a provider.', 'idp,edge'],
  ['Gatekeeper', 'sec', 'Services holding secrets are exposed directly to the internet.', 'Put a hardened broker in front that validates and sanitises requests before passing them on.', 'When the extra hop and single point of failure are not worth it for low-risk traffic.', 'edge'],
  ['Gateway Aggregation', 'gw', 'A mobile screen makes ten calls to ten services over a slow network.', 'The gateway makes the calls server-side and returns one combined response.', 'When it turns the gateway into a place for business logic; keep it thin.', 'edge'],
  ['Gateway Offloading', 'gw', 'Every service implements TLS, auth checks and compression separately.', 'Move shared edge concerns into the gateway.', 'When it couples all services to one team\'s gateway release schedule for service-specific logic.', 'edge'],
  ['Gateway Routing', 'gw', 'Clients must know the address of every service and change when services move.', 'Expose one endpoint and route by path or header to the right service.', 'With a single backend; a load balancer is enough.', 'edge'],
  ['Geode', 'ops', 'Users around the world suffer latency from one region, and one region\'s outage takes everyone down.', 'Deploy full copies of the backend in many regions, each able to serve any user, with replicated data.', 'When data must stay in one place or strong consistency across regions is required.', 'ops,data'],
  ['Health Endpoint Monitoring', 'rel', 'You learn a service is broken from angry users.', 'Expose a health endpoint that checks key dependencies; load balancers and monitors poll it.', 'Never skip it; just keep the check cheap and do not let it cascade into dependencies\' outages.', 'svc,ops'],
  ['Idempotent Consumer', 'msg', 'Brokers deliver some messages more than once, so a payment might be applied twice.', 'Record processed message IDs (or make the effect naturally repeatable) and ignore duplicates.', 'Hardly ever skip it with at-least-once delivery; the cost is storing IDs for a while.', 'msg'],
  ['Index Table', 'data', 'A data store can only look up quickly by its primary key, but you query by other fields.', 'Maintain extra tables keyed by the fields you search on, pointing back to the main record.', 'When the store supports secondary indexes natively; use those.', 'data'],
  ['Leader Election', 'rel', 'Several instances must not all run the same job (or must agree who coordinates).', 'Instances elect one leader using a lease or lock; a new one is elected if it dies.', 'When the work can be split so any instance can do any piece independently.', 'svc'],
  ['Materialized View', 'data', 'Queries need data joined or aggregated in ways the storage format makes slow.', 'Precompute the query result into a separate view that is refreshed when sources change.', 'When data must be perfectly fresh, or the view would be rebuilt more often than read.', 'data'],
  ['Messaging Bridge', 'mig', 'Two systems use different messaging technologies and cannot talk.', 'A bridge consumes from one broker and republishes to the other.', 'When you can standardise on one broker instead.', 'msg,legacy'],
  ['Pipes and Filters', 'msg', 'One big processing job is hard to scale, test and reuse.', 'Break it into independent steps connected by queues or streams.', 'When steps need to share lots of state or must happen in one transaction.', 'msg,svc'],
  ['Priority Queue', 'msg', 'Urgent work waits behind a flood of routine work.', 'Use separate queues or priorities so high-priority messages are processed first.', 'When everything is equally urgent; extra queues just add complexity.', 'msg'],
  ['Publisher-Subscriber', 'msg', 'A sender has to know and call every interested receiver.', 'Publish events to a topic; any number of subscribers receive a copy.', 'With one consumer, or when the sender needs an immediate answer.', 'msg'],
  ['Quarantine', 'sec', 'External artifacts (packages, images, files) may be malicious or broken.', 'Hold them in an isolated area until they pass validation, then release them for use.', 'For artifacts that come from your own trusted build.', 'ops'],
  ['Queue-Based Load Leveling', 'msg', 'Traffic spikes overwhelm a service that has fixed capacity.', 'Put a queue in front so requests wait and the service works through them at its own pace.', 'When callers need an immediate answer with low latency.', 'msg'],
  ['Rate Limiting', 'rel', 'Your system sends requests faster than a dependency allows and gets throttled or banned.', 'Control your own outbound rate (for example a token bucket) to stay under the limit.', 'When the dependency has plenty of capacity and no limits.', 'svc'],
  ['Retry', 'rel', 'Transient failures (a dropped connection, a brief overload) make calls fail.', 'Retry with exponential backoff and jitter, a small maximum, and only for idempotent operations.', 'For permanent errors (bad request, not found) or when retries would pile onto an overloaded service.', 'svc'],
  ['Saga', 'data', 'A business transaction spans several services and databases, so no single ACID transaction covers it.', 'Run a sequence of local transactions with compensating actions if a later step fails.', 'When one database could hold all the data; a local transaction is far simpler.', 'svc,msg'],
  ['Scheduler Agent Supervisor', 'rel', 'A distributed workflow can stall or fail halfway with nobody noticing.', 'A scheduler runs steps through agents; a supervisor watches progress and retries or compensates.', 'For simple workflows that a managed workflow service or one transaction can handle.', 'svc'],
  ['Sequential Convoy', 'msg', 'Messages for the same order must be processed in sequence, but you still want parallelism.', 'Group related messages by a key (session) so each group is processed in order, groups in parallel.', 'When ordering does not matter; you lose throughput for nothing.', 'msg'],
  ['Sharding', 'data', 'One database server cannot hold all the data or handle all the writes.', 'Split data into partitions (shards) by a key, each on its own server.', 'Before you have exhausted simpler options: indexes, caching, a bigger machine, read replicas.', 'data'],
  ['Sidecar', 'ops', 'Every service needs the same supporting features (logging, proxying, config) in every language.', 'Deploy a separate helper process alongside each service instance, sharing its lifecycle.', 'When the overhead of an extra process per instance is too high, or a library is simpler.', 'svc'],
  ['Static Content Hosting', 'ops', 'App servers waste effort serving images, scripts and styles.', 'Serve static files from object storage and a CDN close to users.', 'When content must be generated per user or protected by complex auth.', 'edge,data'],
  ['Strangler Fig', 'mig', 'A legacy system must be replaced, but a big-bang rewrite is too risky.', 'Put a facade in front and move features to the new system one at a time.', 'When the legacy system is small enough to replace in one go, or requests cannot be intercepted.', 'edge,legacy'],
  ['Throttling', 'rel', 'Demand exceeds capacity and everything slows down for everyone.', 'Deliberately limit or degrade requests (per tenant or per feature) to protect the system.', 'As a substitute for capacity you genuinely need all the time.', 'edge,svc'],
  ['Valet Key', 'sec', 'Uploads and downloads of big files pass through your app servers just for permission checks.', 'Give the client a short-lived, scoped token or signed URL to talk to storage directly.', 'When you must inspect or transform the content on the way through.', 'client,data']
];
const ZONES = [
  ['client', 'Clients', 6, 52, 52, 50], ['edge', 'Gateway', 66, 40, 60, 74], ['svc', 'Services', 134, 26, 82, 102],
  ['msg', 'Messaging', 224, 18, 56, 52], ['data', 'Data', 224, 80, 56, 52], ['idp', 'Identity', 286, 18, 50, 52], ['legacy', 'Legacy', 286, 80, 50, 52], ['ops', 'Operations and deployment', 6, 140, 330, 20]
];

register('cloudpatterns', root => {
  let cat = 'all', q = '', open = null;
  const ctl = row(root);
  const input = h('input', { type: 'text', placeholder: 'Search, like "timeout" or "queue"', 'aria-label': 'Search patterns', style: 'flex:1 1 220px' });
  ctl.append(input);
  const catSeg = seg(row(root), CATS, cat, v => { cat = v; render(); });
  const svg = h('div', { style: 'max-width:720px' }); root.append(svg);
  const count = caption(root, '');
  const list = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px' }); root.append(list);
  const st = stats(root, [['Patterns shown', '0'], ['In this group', '0']]);
  caption(root, 'What to notice: every card ends with when not to use it. A pattern applied to a problem you do not have is pure cost.');
  input.addEventListener('input', () => { q = input.value.trim().toLowerCase(); render(); });
  function drawSvg(zones) {
    const hit = new Set(zones);
    let out = '<svg viewBox="0 0 342 164" width="100%" role="img" aria-label="Where the selected pattern sits in a typical system">';
    out += '<line x1="58" y1="77" x2="66" y2="77" stroke="var(--line)"/><line x1="126" y1="77" x2="134" y2="77" stroke="var(--line)"/><line x1="216" y1="44" x2="224" y2="44" stroke="var(--line)"/><line x1="216" y1="106" x2="224" y2="106" stroke="var(--line)"/>';
    for (const [id, l, x, y, w, hh] of ZONES) {
      const on = hit.has(id);
      out += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="7" fill="${on ? 'var(--acc)' : 'var(--bg2)'}" fill-opacity="${on ? 0.22 : 1}" stroke="${on ? 'var(--acc)' : 'var(--line)'}" stroke-width="${on ? 2 : 1}"/>`;
      out += `<text x="${x + w / 2}" y="${y + hh / 2 + 3.5}" text-anchor="middle" font-size="10" font-weight="600" fill="var(--ink)">${l}</text>`;
    }
    svg.innerHTML = out + '</svg>';
  }
  function render() {
    const inCat = PATTERNS.filter(p => cat === 'all' || p[1] === cat);
    const shown = inCat.filter(p => !q || p.slice(0, 5).join(' ').toLowerCase().includes(q));
    list.innerHTML = '';
    for (const p of shown) {
      const isOpen = open === p[0];
      const kids = [h('span', { style: 'font-size:12px;font-weight:700;color:var(--aqua);text-transform:uppercase;letter-spacing:.04em' }, CATS.find(c => c[0] === p[1])[1]), h('b', { style: 'font-size:16px' }, p[0]), h('span', { style: 'font-weight:400;font-size:14px' }, p[2])];
      if (isOpen) kids.push(h('span', { style: 'font-weight:400;font-size:14px' }, [h('b', { class: 'good' }, 'Solution: '), p[3]]), h('span', { style: 'font-weight:400;font-size:14px' }, [h('b', { class: 'warn' }, 'When not to use: '), p[4]]));
      const b = h('button', { type: 'button', 'aria-expanded': String(isOpen), style: `display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:left;padding:10px 12px;height:auto;white-space:normal;${isOpen ? 'border-color:var(--acc);border-width:2px' : ''}` }, kids);
      b.addEventListener('click', () => { open = isOpen ? null : p[0]; render(); });
      list.append(b);
    }
    const sel = PATTERNS.find(p => p[0] === open);
    drawSvg(sel ? sel[5].split(',') : []);
    count.textContent = shown.length ? (sel ? `${sel[0]}: highlighted where it usually lives.` : 'Tap a pattern to see its solution, its limits and where it sits.') : 'No pattern matches. Try a shorter word.';
    st.set(0, String(shown.length)); st.set(1, String(inCat.length));
  }
  render();
  return {};
});

// ============================================================
// strangler: migrate routes from legacy to new services behind a facade
// ============================================================
register('strangler', root => {
  const s = stage(root, { ratio: '16/11' });
  const info = hud(s, 'b');
  const ROUTES = [
    { p: '/catalog', share: 30, risk: 'low' }, { p: '/search', share: 22, risk: 'low' }, { p: '/accounts', share: 12, risk: 'medium' },
    { p: '/cart', share: 16, risk: 'medium' }, { p: '/checkout', share: 12, risk: 'high' }, { p: '/payments', share: 8, risk: 'high' }
  ];
  let moved = 0, acl = true, bug = -1, rolled = -1, dots = [], spawnAcc = 0, hist = [];
  const ctl = row(root), ctl2 = row(root);
  const slider = range(ctl, 'Routes moved', { min: 0, max: 6, value: 0, fmt: v => v + ' of 6' }, v => { moved = Math.round(v); if (bug >= moved) bug = -1; rolled = -1; refresh(); });
  button(ctl2, 'Ship a bug in the newest route', () => { if (moved > 0) { bug = moved - 1; refresh(); } });
  button(ctl2, 'Roll back newest route', () => { if (moved > 0) { moved--; rolled = moved; if (bug >= moved) bug = -1; slider.set(moved); refresh(); } }, { primary: true });
  toggle(ctl2, 'Anti-corruption layer', acl, v => { acl = v; refresh(); });
  const st = stats(root, [['Traffic on new code', '0%'], ['Routes moved', '0 of 6'], ['Error rate', '0%'], ['Next move risk', 'low']]);
  caption(root, 'What to notice: every move is a routing change at the facade, so rolling back is instant. Move low-risk, high-traffic read routes first; leave payments for last.');
  function refresh() {
    const share = ROUTES.slice(0, moved).reduce((a, r) => a + r.share, 0);
    st.set(0, share + '%', share >= 50 ? 'good' : '');
    st.set(1, moved + ' of 6', moved === 6 ? 'good' : '');
    const nx = ROUTES[moved]; st.set(3, nx ? nx.risk + ' (' + nx.p + ')' : 'done', nx ? (nx.risk === 'high' ? 'bad' : nx.risk === 'medium' ? 'warn' : 'good') : 'good');
  }
  const slot = (i, area) => {
    const W = s.w, H = s.h, x0 = W * 0.42, x1 = W * 0.97;
    const top = area === 'legacy' ? H * 0.04 : H * 0.5, ah = H * 0.4;
    const cw = (x1 - x0 - 18) / 2, chh = Math.min(28, (ah - 28) / 3 - 6);
    return { x: x0 + 6 + (i % 2) * (cw + 6) + cw / 2, y: top + 24 + Math.floor(i / 2) * (chh + 6) + chh / 2, w: cw, h: chh, box: { x: x0, y: top, w: x1 - x0, h: ah } };
  };
  const pickRoute = () => { let r = Math.random() * 100; for (let i = 0; i < ROUTES.length; i++) { r -= ROUTES[i].share; if (r <= 0) return i; } return 0; };
  refresh();
  return {
    frame(dt) {
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const fac = { x: W * 0.25, y: H * 0.5, w: Math.max(46, W * 0.12), h: H * 0.62 };
      const cx = W * 0.07;
      spawnAcc += dt * 9; while (spawnAcc > 1) { spawnAcc--; dots.push({ r: pickRoute(), seg: 0, t: 0, y0: H * 0.25 + Math.random() * H * 0.5 }); }
      if (dots.length > 80) dots.splice(0, dots.length - 80);
      // boxes
      const lb = slot(0, 'legacy').box, nb = slot(0, 'new').box;
      box(ctx, lb.x, lb.y, lb.w, lb.h, { fill: '#2a1d18', stroke: C.grey });
      text(ctx, moved === 6 ? 'Legacy (empty, delete it)' : 'Legacy monolith', lb.x + 10, lb.y + 12, { size: 11, color: C.mute, align: 'left' });
      box(ctx, nb.x, nb.y, nb.w, nb.h, { fill: '#0f2a2a', stroke: '#2e6b5c' });
      text(ctx, 'New services', nb.x + 10, nb.y + 12, { size: 11, color: C.mint, align: 'left' });
      if (moved > 0) {
        if (acl) { const ax = nb.x + nb.w - 30, ay = (lb.y + lb.h + nb.y) / 2; box(ctx, ax - 22, ay - 9, 44, 18, { fill: '#2a2350', stroke: C.violet, r: 5 }); text(ctx, 'ACL', ax, ay, { size: 10 }); }
        else for (let i = 0; i < moved; i++) { const a = slot(i, 'new'); line(ctx, a.x, a.y - a.h / 2, a.x + 6, lb.y + lb.h - 2, { color: C.coral, dash: [3, 3], lw: 1 }); }
      }
      box(ctx, fac.x - fac.w / 2, fac.y - fac.h / 2, fac.w, fac.h, { fill: '#1a2c58', stroke: C.violet });
      lbl(ctx, 'Facade', fac.x, fac.y, { size: 11 });
      text(ctx, 'Users', cx, H * 0.18, { size: 11, color: C.mute });
      for (let i = 0; i < 5; i++) dot(ctx, cx, H * 0.28 + i * H * 0.11, 5, C.blue);
      ROUTES.forEach((r, i) => {
        const isNew = i < moved, L = slot(i, 'legacy'), N = slot(i, 'new');
        // legacy chip
        if (isNew) { ctx.setLineDash([3, 3]); rr(ctx, L.x - L.w / 2, L.y - L.h / 2, L.w, L.h, 6); ctx.strokeStyle = '#5b6d9280'; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); text(ctx, r.p, L.x, L.y, { size: 10.5, color: '#5b6d92', weight: 500 }); }
        else { box(ctx, L.x - L.w / 2, L.y - L.h / 2, L.w, L.h, { fill: i === rolled ? '#4a3510' : '#3a2a22', stroke: i === rolled ? C.amber : C.grey, r: 6 }); text(ctx, i === rolled ? r.p + ' ↺' : r.p, L.x, L.y, { size: 10.5, color: C.ink }); }
        if (isNew) { const bad = i === bug; box(ctx, N.x - N.w / 2, N.y - N.h / 2, N.w, N.h, { fill: bad ? '#3a1520' : '#10302a', stroke: bad ? C.coral : C.mint, r: 6 }); text(ctx, r.p, N.x, N.y, { size: 10.5, color: bad ? C.coral : C.ink }); }
      });
      // traffic
      let errs = 0, tot = 0;
      for (const d of dots) {
        d.t += dt * 1.6;
        if (d.t >= 1 && d.seg === 0) { d.seg = 1; d.t = 0; }
        else if (d.t >= 1 && d.seg === 1) {
          d.done = true; const isNew = d.r < moved;
          const failP = isNew && d.r === bug ? 0.35 : isNew ? 0.003 : 0.01;
          d.err = Math.random() < failP; hist.push(d.err ? 1 : 0); if (hist.length > 200) hist.shift();
        }
        const tgt = d.r < moved ? slot(d.r, 'new') : slot(d.r, 'legacy');
        let x, y;
        if (d.seg === 0) { x = lerp(cx, fac.x - fac.w / 2, d.t); y = lerp(d.y0, fac.y + (d.y0 - H / 2) * 0.4, d.t); }
        else { x = lerp(fac.x + fac.w / 2, tgt.x - tgt.w / 2, d.t); y = lerp(fac.y + (d.y0 - H / 2) * 0.4, tgt.y, d.t); }
        if (!d.done) dot(ctx, x, y, 3, d.r < moved ? C.mint : C.amber);
      }
      dots = dots.filter(d => !d.done);
      for (const e of hist) { tot++; errs += e; }
      const rate = tot ? errs / tot * 100 : 0;
      st.set(2, rate.toFixed(1) + '%', rate > 5 ? 'bad' : rate > 2 ? 'warn' : 'good');
      info.textContent = !acl && moved > 0 ? 'no ACL: legacy model leaks in' : bug >= 0 ? ROUTES[bug].p + ' failing: roll back' : rolled >= 0 ? ROUTES[rolled].p + ' back on legacy' : '';
    },
    dispose() { s.dispose(); }
  };
});
