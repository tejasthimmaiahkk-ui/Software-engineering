import { register, stage, hud, row, button, seg, range, toggle, caption, stats, h, C, box, text, line, arrow, dot, rr, rnd, clamp, lerp } from './core.js';

const fs = W => (W < 420 ? 11 : 12);
function edgePt(cx, cy, hw, hh, tx, ty) {
  const dx = tx - cx, dy = ty - cy; if (!dx && !dy) return [cx, cy];
  const s = Math.min(hw / Math.abs(dx || 1e-9), hh / Math.abs(dy || 1e-9));
  return [cx + dx * s, cy + dy * s];
}

// =====================================================================
// contexts: one word, many meanings across bounded contexts
// =====================================================================
register('contexts', root => {
  const CTX = {
    sales: { n: 'Sales', term: 'Lead / Prospect', c: 'var(--acc)',
      f: ['name', 'company', 'deal stage', 'expected value', 'sales rep', 'last contact'],
      r: ['A customer can exist before they pay anything.', '"Status" means deal stage: new, qualified, won, lost.'],
      m: 'Someone we hope will buy.' },
    ship: { n: 'Shipping', term: 'Recipient', c: 'var(--blue)',
      f: ['recipient name', 'delivery address', 'phone', 'delivery notes', 'parcel status'],
      r: ['Each delivery has its own recipient, maybe not the buyer.', '"Status" means where the parcel is: packed, in transit, delivered.'],
      m: 'A person at a door who receives a parcel.' },
    bill: { n: 'Billing', term: 'Account / Payer', c: 'var(--aqua)',
      f: ['legal name', 'tax number', 'billing address', 'payment method', 'balance due', 'credit limit'],
      r: ['Invoices are legal records: never edited, only corrected.', '"Status" means payment standing: current, overdue, suspended.'],
      m: 'A legal entity that owes or has paid money.' },
    supp: { n: 'Support', term: 'Requester', c: 'var(--sun)',
      f: ['display name', 'contact email', 'plan tier', 'open tickets', 'satisfaction score'],
      r: ['Response time depends on plan tier.', '"Status" means ticket state: open, waiting, solved.'],
      m: 'Someone who needs help right now.' }
  };
  const TR = [
    ['Sales', 'Billing', 'CustomerSigned { customerId, legalName, plan }', 'Billing creates its own Account; deal stage and sales rep never cross.'],
    ['Billing', 'Support', 'PlanChanged { customerId, tier }', 'Support only needs the tier to set response times, not the balance.'],
    ['Sales', 'Shipping', 'OrderPlaced { orderId, deliveryAddress }', 'Shipping creates a Recipient per delivery; it never sees the deal.']
  ];
  let mode = 'bounded', cur = 'sales';
  const ctl = row(root);
  seg(ctl, [['bounded', 'Bounded contexts'], ['big', 'One big shared model']], mode, v => { mode = v; render(); });
  const tiles = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px' });
  const detail = h('div', { class: 'panel' });
  const trans = h('div', { class: 'panel' });
  root.append(tiles, detail, trans);
  const st = stats(root, [['Fields in this model', '6'], ['Meanings of "status"', '1'], ['Teams that must agree on a change', '1']]);
  caption(root, 'What to notice: each context keeps a small model that is right for its job. The single shared model collects every field and four meanings of "status", and every change needs all four teams.');
  const btns = {};
  for (const [k, c] of Object.entries(CTX)) {
    const b = h('button', { type: 'button', style: 'min-height:64px;text-align:left;padding:8px 12px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:2px' },
      [h('b', { style: `color:${c.c};font-size:15px` }, c.n), h('span', { style: 'font-size:12.5px;font-weight:500;color:var(--mute)' }, '"Customer" = ' + c.term)]);
    b.addEventListener('click', () => { cur = k; if (mode !== 'bounded') { mode = 'bounded'; } render(); });
    btns[k] = b; tiles.append(b);
  }
  function render() {
    for (const [k, b] of Object.entries(btns)) { b.setAttribute('aria-pressed', String(mode === 'bounded' && k === cur)); b.style.opacity = mode === 'big' ? '0.55' : '1'; }
    // keep the segmented control in sync if a tile switched the mode
    const segBtns = ctl.querySelectorAll('.seg button'); if (segBtns.length === 2) { segBtns[0].setAttribute('aria-pressed', String(mode === 'bounded')); segBtns[1].setAttribute('aria-pressed', String(mode === 'big')); }
    if (mode === 'bounded') {
      const c = CTX[cur];
      detail.replaceChildren(
        h('h4', {}, [h('span', { style: `color:${c.c}` }, c.n), ' context: "Customer" means ', h('em', {}, c.term)]),
        h('p', {}, c.m),
        h('div', { class: 'chips', style: 'margin:8px 0' }, c.f.map(x => h('span', { class: 'chip' }, x))),
        ...c.r.map(x => h('p', { class: 'caption', style: 'margin:2px 0' }, '• ' + x))
      );
      trans.replaceChildren(h('h4', {}, 'Translation at the boundaries'), ...TR.filter(t => t[0] === c.n || t[1] === c.n).map(t =>
        h('div', { style: 'margin:8px 0' }, [h('div', { style: 'font-weight:600;font-size:14.5px' }, `${t[0]} → ${t[1]}`), h('code', {}, t[2]), h('p', { class: 'caption', style: 'margin-top:3px' }, t[3])])));
      st.set(0, String(c.f.length), 'good'); st.set(1, '1', 'good'); st.set(2, '1 team', 'good');
    } else {
      const all = []; for (const c of Object.values(CTX)) for (const f of c.f) all.push([f, c]);
      detail.replaceChildren(
        h('h4', {}, 'One Customer class for everyone'),
        h('p', {}, `${all.length} fields, and each department uses only about a quarter of them. Colours show who needs each field.`),
        h('div', { class: 'chips', style: 'margin:8px 0' }, all.map(([f, c]) => h('span', { class: 'chip', style: `border-color:${c.c}` }, f)))
      );
      trans.replaceChildren(h('h4', { class: 'bad' }, 'Conflicts'),
        h('p', { class: 'caption' }, '"status" must mean deal stage, parcel location, payment standing and ticket state at the same time.'),
        h('p', { class: 'caption' }, 'Billing wants invoices immutable; Sales wants to edit names freely. One class cannot honour both rules.'),
        h('p', { class: 'caption' }, 'Adding a field for Support needs a migration that Sales, Shipping and Billing must review and deploy together.'));
      st.set(0, String(all.length), 'bad'); st.set(1, '4', 'bad'); st.set(2, '4 teams', 'bad');
    }
  }
  render();
  return {};
});

// =====================================================================
// aggregate: changes through the root enforce invariants; direct edits do not
// =====================================================================
register('aggregate', root => {
  const LIMIT = 5000;
  const START = () => [{ p: 'Keyboard', price: 1500, q: 1 }, { p: 'Mouse', price: 700, q: 2 }];
  let lines = START(), status = 'Open', mode = 'root', events = [], msgT = '', msgTone = '', rejected = 0, corrupt = 0;
  const ctl = row(root);
  seg(ctl, [['root', 'Through the root'], ['direct', 'Edit line items directly']], mode, v => { mode = v; say(v === 'root' ? 'Every change now goes through order.methods(), which check the rules.' : 'Code now grabs line items and edits them directly, skipping the Order.', ''); render(); });
  const panel = h('div', { class: 'panel' }); root.append(panel);
  const ctl2 = row(root);
  button(ctl2, 'Add headphones ₹1,800', () => act('add'));
  button(ctl2, 'Place order', () => act('place'));
  button(ctl2, 'Ship order', () => act('ship'));
  button(ctl2, 'Reset', () => { lines = START(); status = 'Open'; events = []; rejected = 0; corrupt = 0; say('', ''); render(); });
  const msg = h('p', { style: 'margin:0;font-size:15px;min-height:1.6em' }); root.append(msg);
  const evEl = h('div', { class: 'dark', style: 'font:500 13px/1.6 "JetBrains Mono",monospace;padding:10px 12px;min-height:72px' }); root.append(evEl);
  const st = stats(root, [['Total / credit limit', '₹2,900 / ₹5,000'], ['Invariants', 'hold'], ['Rejected by the root', '0']]);
  caption(root, 'What to notice: the Order root is the only door into the aggregate. Through it, bad changes are refused with a reason and good ones emit domain events. Direct edits slip past every rule and nobody is told.');
  const inr = v => '₹' + v.toLocaleString('en-IN');
  const total = () => lines.reduce((a, l) => a + l.price * l.q, 0);
  function say(t, tone) { msgT = t; msgTone = tone; }
  function emit(e) { events.unshift(e); if (events.length > 6) events.pop(); }
  function violations() {
    const v = [];
    if (total() > LIMIT) v.push('total exceeds the credit limit');
    if (status !== 'Open' && status !== 'Placed' && lines.some(l => l.changedAfter)) v.push('items changed after shipping');
    if (lines.some(l => l.q < 1)) v.push('a line has quantity below 1');
    if (status === 'Shipped' && lines.length === 0) v.push('shipped an empty order');
    return v;
  }
  function guardEdit(newTotal, what) {
    if (status === 'Shipped') return `Rejected: order is shipped, so ${what} is not allowed. Start a return instead.`;
    if (newTotal > LIMIT) return `Rejected: total would be ${inr(newTotal)}, over the ${inr(LIMIT)} credit limit.`;
    return null;
  }
  function change(i, d) {
    const l = lines[i]; if (!l) return;
    const nq = l.q + d, nt = total() + d * l.price;
    if (nq > 20 || nq < -2) { say('This demo keeps quantities between -2 and 20.', 'warn'); return render(); }
    if (mode === 'root') {
      if (nq < 1) { rejected++; say('Rejected: quantity must be at least 1. Use removeLine() to drop an item.', 'bad'); return render(); }
      const g = guardEdit(nt, 'changing quantities'); if (g) { rejected++; say(g, 'bad'); return render(); }
      l.q = nq; emit(`QuantityChanged { line: "${l.p}", qty: ${nq} }`); say(`order.changeQuantity("${l.p}", ${nq}) accepted.`, 'good');
    } else {
      l.q = nq; if (status === 'Shipped') l.changedAfter = true;
      say(`lineItem.qty = ${nq}. Saved. No checks ran and no event was emitted.`, 'warn');
    }
    render();
  }
  function act(a) {
    if (a === 'add') {
      const nt = total() + 1800;
      if (mode === 'root') {
        const g = guardEdit(nt, 'adding items'); if (g) { rejected++; say(g, 'bad'); return render(); }
        if (lines.length >= 6) { say('This demo keeps orders to six lines.', 'warn'); return render(); }
        lines.push({ p: 'Headphones', price: 1800, q: 1 }); emit('ItemAdded { product: "Headphones", price: 1800 }'); say('order.addItem("Headphones") accepted.', 'good');
      } else {
        if (lines.length >= 6) { say('This demo keeps orders to six lines.', 'warn'); return render(); }
        lines.push({ p: 'Headphones', price: 1800, q: 1, changedAfter: status === 'Shipped' }); say('lines.push(...) straight into the list. Saved without checks.', 'warn');
      }
    } else if (a === 'place') {
      if (status !== 'Open') { rejected += mode === 'root' ? 1 : 0; say(`Rejected: order is already ${status.toLowerCase()}.`, 'bad'); return render(); }
      if (mode === 'root' && total() > LIMIT) { rejected++; say('Rejected: cannot place an order over the credit limit.', 'bad'); return render(); }
      status = 'Placed'; emit(`OrderPlaced { total: ${total()} }`); say('order.place() accepted.', 'good');
    } else if (a === 'ship') {
      if (status === 'Shipped') { if (mode === 'root') rejected++; say('Rejected: order is already shipped.', 'bad'); return render(); }
      if (status !== 'Placed' && mode === 'root') { rejected++; say('Rejected: only a placed order can be shipped.', 'bad'); return render(); }
      if (mode === 'root' && total() > LIMIT) { rejected++; say('Rejected: total is over the credit limit.', 'bad'); return render(); }
      status = 'Shipped'; emit('OrderShipped { orderId: 1042 }'); say(mode === 'root' ? 'order.ship() accepted.' : 'status = "Shipped" set directly.', mode === 'root' ? 'good' : 'warn');
    }
    render();
  }
  function render() {
    const t = total(), v = violations();
    const pct = clamp(t / LIMIT * 100, 0, 100);
    const over = t > LIMIT;
    const rows = lines.map((l, i) => h('div', { style: 'display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px dashed var(--line)' + (l.changedAfter || l.q < 1 ? ';color:var(--bad)' : '') }, [
      h('span', { style: 'flex:1;font-size:15px' }, `${l.p} × ${l.q}`),
      h('span', { class: 'mono', style: 'font-size:13px;min-width:5.5em;text-align:right' }, inr(l.price * l.q)),
      h('button', { type: 'button', 'aria-label': 'Decrease ' + l.p, style: 'min-width:44px;padding:0', onclick: () => change(i, -1) }, '−'),
      h('button', { type: 'button', 'aria-label': 'Increase ' + l.p, style: 'min-width:44px;padding:0', onclick: () => change(i, +1) }, '+')
    ]));
    panel.replaceChildren(
      h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap' }, [
        h('h4', { style: 'margin:0' }, [mode === 'root' ? 'Order #1042 ' : 'Order #1042 ', h('span', { class: 'caption' }, mode === 'root' ? '(aggregate root)' : '(bypassed)')]),
        h('span', { class: 'chip ' + (status === 'Shipped' ? 'warn' : status === 'Placed' ? 'good' : '') }, status)
      ]),
      h('div', { style: 'margin:8px 0 4px;height:10px;border-radius:5px;background:var(--card);border:1px solid var(--line);overflow:hidden' }, [
        h('div', { style: `height:100%;width:${pct}%;background:${over ? 'var(--bad)' : 'var(--aqua)'};transition:width .3s` })]),
      h('div', { class: 'caption', style: 'margin-bottom:4px' }, `Total ${inr(t)} of ${inr(LIMIT)} credit limit`),
      ...rows
    );
    msg.className = msgTone; msg.textContent = msgT || 'Try the + buttons until the total passes the limit, then ship and edit again. Switch modes and compare.';
    evEl.replaceChildren(h('div', { style: 'color:#8ea3c9' }, 'Domain events emitted'), ...(events.length ? events.map(e => h('div', { style: 'color:#4fe0b0;overflow-wrap:anywhere' }, e)) : [h('div', { style: 'color:#5b6d92' }, 'none yet')]));
    st.set(0, `${inr(t)} / ${inr(LIMIT)}`, over ? 'bad' : 'good');
    st.set(1, v.length ? 'broken: ' + v[0] : 'hold', v.length ? 'bad' : 'good');
    st.set(2, String(rejected));
  }
  render();
  return {};
});

// =====================================================================
// contextmap: a food delivery context map with tappable relationships
// =====================================================================
register('contextmap', root => {
  const s = stage(root, { ratio: '16/11' });
  const ctl = row(root);
  const NODES = [
    { id: 'ord', n: 'Ordering', k: 'core', p: [0.38, 0.45] },
    { id: 'dis', n: 'Dispatch', k: 'core', p: [0.76, 0.45] },
    { id: 'menu', n: 'Menu', k: 'supporting', p: [0.14, 0.17] },
    { id: 'promo', n: 'Promotions', k: 'supporting', p: [0.14, 0.8] },
    { id: 'pay', n: 'Payments', k: 'generic', p: [0.42, 0.13], ext: true },
    { id: 'maps', n: 'Maps', k: 'generic', p: [0.8, 0.13], ext: true },
    { id: 'notif', n: 'Notifications', k: 'generic', p: [0.44, 0.82] },
    { id: 'legacy', n: 'Legacy finance', k: 'mud', p: [0.8, 0.82] }
  ];
  const NI = Object.fromEntries(NODES.map((n, i) => [n.id, i]));
  const REL = [
    { a: 'ord', b: 'dis', t: 'P', n: 'Partnership', sym: true,
      d: 'Ordering and Dispatch are both core. Their teams plan releases together and succeed or fail together: an order is useless without a courier.',
      w: 'Choose it when two teams truly depend on each other and can coordinate closely. Risk: it gets expensive if either team grows or moves away.' },
    { a: 'menu', b: 'ord', t: 'C/S', n: 'Customer / supplier', up: 'menu',
      d: 'Menu is upstream (supplier) and Ordering is downstream (customer). The Menu team includes Ordering\'s needs in its planning, for example adding item availability.',
      w: 'Choose it when one team depends on another that is willing to serve it. Agree on priorities and contract tests between them.' },
    { a: 'menu', b: 'promo', t: 'SK', n: 'Shared kernel', sym: true,
      d: 'Menu and Promotions share a small model for prices, items and money. Neither changes it without the other.',
      w: 'Keep a shared kernel tiny and well tested. It saves duplication but couples the two teams wherever it reaches.' },
    { a: 'pay', b: 'ord', t: 'ACL', n: 'Anticorruption layer', up: 'pay',
      d: 'The payment provider\'s API has its own concepts (intents, charges, captures). Ordering puts a translation layer in front, so its code only sees its own Payment type.',
      w: 'Choose it in front of external vendors and legacy systems. Swapping providers later touches the layer, not the core.' },
    { a: 'maps', b: 'dis', t: 'CF', n: 'Conformist', up: 'maps',
      d: 'Dispatch simply uses the map provider\'s model of routes and coordinates as is. The vendor will not change for us, and the model is good enough.',
      w: 'Choose it when upstream has all the power and its model is acceptable. Cheap now, but its concepts spread through your code.' },
    { a: 'ord', b: 'notif', t: 'OHS', n: 'Open-host service + published language', up: 'ord',
      d: 'Ordering publishes order events in one documented, versioned schema (the published language). Notifications, and any future consumer, subscribe without special deals.',
      w: 'Choose it when many consumers need the same data. Version the schema and never break it silently.' },
    { a: 'legacy', b: 'dis', t: 'SW', n: 'Separate ways', sep: true,
      d: 'Legacy finance is a big ball of mud. Rather than integrate, Dispatch pays couriers through its own simple tool and finance imports a monthly file.',
      w: 'Choose it when integration costs more than duplicating a little work. Revisit if the duplication starts to hurt.' }
  ];
  const KIND = { core: { c: C.amber, t: 'Core: build it, best people' }, supporting: { c: C.blue, t: 'Supporting: build simply' }, generic: { c: C.grey, t: 'Generic: buy or use a service' }, mud: { c: C.coral, t: 'Big ball of mud: wall it off' } };
  let sel = { type: 'rel', i: 0 }, invest = false, flow = 0;
  button(ctl, 'Next relationship', () => { sel = { type: 'rel', i: sel.type === 'rel' ? (sel.i + 1) % REL.length : 0 }; render(); });
  toggle(ctl, 'Show where to invest', false, v => { invest = v; render(); });
  const panel = h('div', { class: 'panel' }); root.append(panel);
  const legend = h('div', { class: 'chips' }, [
    h('span', { class: 'chip warn' }, 'Core'), h('span', { class: 'chip', style: 'border-color:var(--blue);color:var(--blue)' }, 'Supporting'), h('span', { class: 'chip' }, 'Generic'), h('span', { class: 'chip bad' }, 'Big ball of mud')]);
  root.append(legend);
  const st = stats(root, [['Relationships explored', '1 / 7'], ['Core contexts', '2 of 8'], ['Bought or external', '2']]);
  caption(root, 'Tap a badge on a line to see the relationship, or tap a context. U marks the upstream side, D the downstream side. Dots flow from upstream to downstream.');
  const seen = new Set([0]);
  function render() {
    if (sel.type === 'rel') {
      const r = REL[sel.i]; seen.add(sel.i);
      panel.replaceChildren(h('h4', {}, [h('span', { class: 'chip', style: 'margin-right:8px' }, r.t), r.n]), h('p', {}, r.d), h('p', { class: 'caption' }, r.w));
    } else {
      const n = NODES[sel.i], k = KIND[n.k];
      const extra = { ord: 'The heart of the business: taking orders fast and right. Model it carefully, own it in house.', dis: 'Matching orders to couriers quickly is what customers notice. This is where clever algorithms pay off.',
        menu: 'Needed and specific to restaurants, but not why customers choose the app. Build it simply.', promo: 'Coupons and offers. Important for marketing, but a plain design is enough.',
        pay: 'Every business needs payments. Use a provider; never build your own card processing.', maps: 'Routing and geocoding are solved problems. Buy them.',
        notif: 'Push, SMS and email. Generic: use a messaging service behind a small module.', legacy: 'Old, tangled and poorly understood. Keep its model out of new code.' }[n.id];
      panel.replaceChildren(h('h4', {}, n.n), h('p', {}, extra), h('p', { class: 'caption' }, k.t));
    }
    st.set(0, `${seen.size} / ${REL.length}`, seen.size === REL.length ? 'good' : '');
    st.set(1, '2 of 8'); st.set(2, '2');
  }
  render();
  const bwOf = (n, W) => Math.max(48, n.length * (W < 420 ? 6.2 : 6.8) + 16);
  const badgeAt = (r, W, H) => {
    const A = NODES[NI[r.a]], B = NODES[NI[r.b]];
    return [(A.p[0] + B.p[0]) / 2 * W, (A.p[1] + B.p[1]) / 2 * H];
  };
  s.onpointer = (type, x, y) => {
    if (type !== 'down') return;
    const W = s.w, H = s.h;
    let best = null, bd = 26 * 26;
    REL.forEach((r, i) => { const [bx, by] = badgeAt(r, W, H), d = (bx - x) ** 2 + (by - y) ** 2; if (d < bd) { bd = d; best = { type: 'rel', i }; } });
    if (!best) NODES.forEach((n, i) => { const w = bwOf(n.n, W); if (Math.abs(n.p[0] * W - x) < w / 2 + 4 && Math.abs(n.p[1] * H - y) < 19) best = { type: 'node', i }; });
    if (best) { sel = best; render(); }
  };
  return {
    frame(dt, t) {
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      flow = (flow + dt * 0.5) % 1;
      const nh = 30;
      // edges
      REL.forEach((r, i) => {
        const A = NODES[NI[r.a]], B = NODES[NI[r.b]];
        const ax = A.p[0] * W, ay = A.p[1] * H, bx = B.p[0] * W, by = B.p[1] * H;
        const on = sel.type === 'rel' && sel.i === i;
        const [sx, sy] = edgePt(ax, ay, bwOf(A.n, W) / 2 + 2, nh / 2 + 2, bx, by), [tx, ty] = edgePt(bx, by, bwOf(B.n, W) / 2 + 2, nh / 2 + 2, ax, ay);
        line(ctx, sx, sy, tx, ty, { color: on ? C.amber : r.sep ? '#4a3040' : '#3b5a92', lw: on ? 2.6 : 1.6, dash: r.sep ? [3, 6] : null });
        if (!r.sep && !r.sym) {
          // upstream -> downstream flow dots, and U / D marks
          const up = r.up === r.a; const [ux, uy, dx, dy] = up ? [sx, sy, tx, ty] : [tx, ty, sx, sy];
          for (let k = 0; k < 3; k++) { const f = (flow + k / 3) % 1; dot(ctx, lerp(ux, dx, f), lerp(uy, dy, f), on ? 3.2 : 2.2, on ? C.amber : '#5d7fbf'); }
          const ox = (dy - uy), oy = -(dx - ux), ol = Math.hypot(ox, oy) || 1, o = 10;
          text(ctx, 'U', lerp(ux, dx, 0.12) + ox / ol * o, lerp(uy, dy, 0.12) + oy / ol * o, { size: 10, color: C.mute });
          text(ctx, 'D', lerp(ux, dx, 0.88) + ox / ol * o, lerp(uy, dy, 0.88) + oy / ol * o, { size: 10, color: C.mute });
        }
        const [mx, my] = badgeAt(r, W, H);
        const bw = r.t.length * 7 + 14;
        box(ctx, mx - bw / 2, my - 10, bw, 20, { fill: on ? C.amber : '#0e1d3c', stroke: on ? C.amber : r.sep ? C.coral : C.violet, r: 10, lw: 1.3 });
        text(ctx, r.t, mx, my + 0.5, { size: 11, color: on ? '#1a1200' : C.ink, weight: 700 });
        if (r.t === 'ACL') { // draw the translation layer as a small wall at the downstream end
          const wx = lerp(tx, sx, 0.16), wy = lerp(ty, sy, 0.16);
          box(ctx, wx - 16, wy - 3, 32, 6, { fill: C.violet, stroke: null, r: 3 });
        }
      });
      // nodes
      NODES.forEach((n, i) => {
        const w = bwOf(n.n, W), x = n.p[0] * W, y = n.p[1] * H, k = KIND[n.k];
        const on = sel.type === 'node' && sel.i === i;
        const glow = invest && n.k === 'core' ? 0.5 + 0.5 * Math.sin(t * 3) : 0;
        if (n.k === 'mud') { // messy scribble behind the big ball of mud
          ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = C.coral; ctx.lineWidth = 1; ctx.beginPath();
          for (let j = 0; j < 9; j++) { const a = j * 2.4 + t * 0.4; ctx.lineTo(x + Math.cos(a) * (w / 2 + 4), y + Math.sin(a * 1.3) * (nh / 2 + 5)); }
          ctx.stroke(); ctx.restore();
        }
        box(ctx, x - w / 2, y - nh / 2, w, nh, { fill: on ? '#3a3010' : n.ext ? '#1b2340' : '#12284a', stroke: k.c, r: 9, lw: on ? 2.8 : 1.6 + glow * 2 });
        if (n.ext) { ctx.setLineDash([3, 3]); rr(ctx, x - w / 2 - 3, y - nh / 2 - 3, w + 6, nh + 6, 11); ctx.strokeStyle = '#ffffff30'; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); }
        text(ctx, n.n, x, y + 0.5, { size: fs(W), color: C.ink });
        if (invest) {
          const tag = n.k === 'core' ? 'build' : n.k === 'supporting' ? 'simple' : n.k === 'mud' ? 'wall off' : 'buy';
          text(ctx, tag, x, y + nh / 2 + 9, { size: 10, color: k.c, weight: 700 });
        }
      });
    },
    dispose() { s.dispose(); }
  };
});

// =====================================================================
// patterns: a filterable explorer of design patterns
// =====================================================================
register('patterns', root => {
  const P = [
    ['Factory method', 'Creational', 'Code must create objects but should not hard-code which concrete class to build.', 'Move creation into a method that subclasses or configuration decide.', ['Client', 'factory.create()', 'Concrete product'], 'A restaurant kitchen: you order "pasta", the kitchen decides which chef makes it.', '"new SomeConcreteClass" scattered in many places, plus if/else on type.', 'Only one product type exists.'],
    ['Builder', 'Creational', 'An object needs many optional settings and constructors with ten parameters are unreadable.', 'Set parts step by step on a builder, then call build() to get a valid object.', ['Client', 'Builder steps', 'build()', 'Product'], 'Ordering a custom sandwich, one choice at a time.', 'Constructors like new Request(url, null, null, true, 30, null).', 'The object has two or three fields.'],
    ['Singleton', 'Creational', 'Exactly one instance should exist, such as a config registry.', 'The class controls its own single instance and hands it out.', ['Any code', 'Logger.instance', 'One object'], 'A country has one president at a time.', 'Usually a smell itself: hidden global state that makes tests depend on each other.', 'Almost always; prefer passing one instance in (dependency injection).'],
    ['Prototype', 'Creational', 'Creating an object from scratch is expensive or complex, but copying an existing one is easy.', 'Clone a ready-made example and adjust the copy.', ['Template', 'clone()', 'Copy'], 'Photocopying a filled-in form and changing one line.', 'Long setup code repeated to build nearly identical objects.', 'Objects are cheap to construct.'],
    ['Adapter', 'Structural', 'You need to use a class whose interface does not match what your code expects.', 'Wrap it in an adapter that translates calls from your interface to theirs.', ['Your code', 'Adapter', 'Vendor API'], 'A travel plug adapter.', 'Vendor types and method names leaking all over your code.', 'You control both sides; just change the interface.'],
    ['Facade', 'Structural', 'A subsystem has many classes and callers only need a few common operations.', 'Offer one simple front object that coordinates the subsystem.', ['Client', 'Facade', 'Many classes'], 'A hotel reception desk in front of housekeeping, kitchen and billing.', 'Every caller repeats the same ten-step setup across several classes.', 'Callers genuinely need fine-grained control.'],
    ['Decorator', 'Structural', 'You want to add behaviour (logging, caching, retries) to an object without changing it or subclassing for every combination.', 'Wrap the object in another with the same interface that adds the extra behaviour.', ['Client', 'Retry', 'Cache', 'Real service'], 'Gift wrapping: same present, extra layers.', 'Subclasses like CachedLoggedRetryingClient.', 'Only one fixed combination is ever needed.'],
    ['Proxy', 'Structural', 'Access to an object needs control: lazy loading, permission checks or a remote call.', 'Put a stand-in with the same interface in front that controls access.', ['Client', 'Proxy', 'Real object'], 'A receptionist who checks your badge before you see the manager.', 'Access checks or lazy loading copied into every caller.', 'There is nothing to control.'],
    ['Composite', 'Structural', 'You have tree structures where single items and groups should be treated the same way.', 'Make leaves and groups share one interface; groups forward calls to children.', ['Folder', 'Folder / File', 'File'], 'A folder\'s size is the sum of its files and subfolders.', 'Code full of "if it is a group, loop; else handle item".', 'The structure is flat.'],
    ['Flyweight', 'Structural', 'Huge numbers of similar objects use too much memory.', 'Share the common, unchanging part between them and store only the differences per object.', ['Many objects', 'Shared data', 'Own data'], 'A forest in a game: one tree model, thousands of positions.', 'Memory grows with millions of mostly identical objects.', 'You have hundreds, not millions.'],
    ['Strategy', 'Behavioral', 'An algorithm needs to vary (pricing, shipping cost, sorting) and the choices keep growing.', 'Put each variant behind a common interface and pick one at run time.', ['Checkout', 'ShippingStrategy', 'Courier A / B'], 'Choosing a route on a maps app: fastest, shortest, no tolls.', 'A long switch on type that grows every month.', 'There are only two stable variants; an if is fine.'],
    ['Observer', 'Behavioral', 'Several parts must react when something changes, without the source knowing them all.', 'The subject keeps a list of subscribers and notifies them of events.', ['Subject', 'event', 'Subscribers'], 'A YouTube subscription.', 'One method that calls five unrelated modules after saving.', 'Order and errors must be tightly controlled; events can hide control flow.'],
    ['Template method', 'Behavioral', 'Several processes share the same steps but differ in a few of them.', 'A base method fixes the order of steps; subclasses fill in the varying ones.', ['Base: steps 1-2-3', 'Override step 2'], 'A recipe card with a blank for "your choice of filling".', 'Copy-pasted procedures that differ in one step.', 'Composition with a strategy is simpler.'],
    ['Visitor', 'Behavioral', 'You need many new operations over a stable set of node types, like a syntax tree.', 'Move each operation into a visitor object that has a method per node type.', ['Tree nodes', 'accept(visitor)', 'Operation'], 'A tax inspector visiting different kinds of business, applying a rule for each.', 'Adding an operation means editing every node class.', 'The node types change often; the visitor then breaks every time.'],
    ['Command', 'Behavioral', 'You need to queue, log, undo or retry actions.', 'Turn each request into an object with an execute (and maybe undo) method.', ['Button', 'Command object', 'Receiver'], 'A waiter\'s order slip: written now, cooked later, can be cancelled.', 'Undo logic scattered everywhere, or actions you cannot replay.', 'Actions are simple and never queued or undone.'],
    ['State', 'Behavioral', 'An object behaves differently in each state and conditionals on status are everywhere.', 'Represent each state as an object; the context delegates to the current state.', ['Order', 'current state', 'Paid / Shipped'], 'A traffic light: same button, different effect per light.', 'The same "if status == ..." block repeated in many methods.', 'A simple transition table is clearer.'],
    ['Iterator', 'Behavioral', 'Callers need to walk a collection without knowing how it is stored.', 'Provide a uniform way to get the next element.', ['Client', 'iterator.next()', 'Collection'], 'A TV remote\'s next-channel button.', 'Callers indexing into internal arrays.', 'Your language already gives you this (for-each loops).'],
    ['Chain of responsibility', 'Behavioral', 'A request should pass through several handlers, each deciding to handle it or pass it on.', 'Link handlers in a chain; each processes or forwards.', ['Request', 'Auth', 'Rate limit', 'Handler'], 'Calling support: first line, then second line, then an engineer.', 'One huge function with every check in sequence.', 'There is only one handler.'],
    ['Mediator', 'Behavioral', 'Many objects talk to each other directly and the web of references is tangled.', 'Route their communication through one mediator object.', ['Widget A', 'Mediator', 'Widget B'], 'An air traffic controller instead of pilots calling each other.', 'Every component holds references to every other.', 'The mediator would become a god object.']
  ];
  let fam = 'All', cur = 'Strategy';
  const explored = new Set([cur]);
  const ctl = row(root);
  seg(ctl, [['All', 'All'], ['Creational', 'Creational'], ['Structural', 'Structural'], ['Behavioral', 'Behavioral']], fam, v => { fam = v; const vis = P.filter(p => fam === 'All' || p[1] === fam); if (!vis.some(p => p[0] === cur)) cur = vis[0][0]; render(); });
  const list = h('div', { class: 'ctrl' }); root.append(list);
  const det = h('div', { class: 'panel' }); root.append(det);
  const st = stats(root, [['Patterns shown', '19'], ['Explored', '1 / 19']]);
  caption(root, 'What to notice: every pattern lists the smell that suggests it and when it is overkill. If you cannot name the smell, you probably do not need the pattern.');
  const famColor = f => f === 'Creational' ? 'var(--acc)' : f === 'Structural' ? 'var(--blue)' : 'var(--aqua)';
  function render() {
    const vis = P.filter(p => fam === 'All' || p[1] === fam);
    list.replaceChildren(...vis.map(p => {
      const b = h('button', { type: 'button', 'aria-pressed': String(p[0] === cur), style: 'min-height:40px;padding:0 11px;font-size:14px' }, p[0]);
      b.addEventListener('click', () => { cur = p[0]; explored.add(cur); render(); });
      return b;
    }));
    const p = P.find(x => x[0] === cur) || P[0];
    const flow = h('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:8px 0' });
    p[4].forEach((x, i) => { if (i) flow.append(h('span', { style: 'color:var(--mute)' }, '→')); flow.append(h('span', { class: 'chip', style: `border-color:${famColor(p[1])}` }, x)); });
    det.replaceChildren(
      h('div', { style: 'display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline' }, [h('h4', {}, p[0]), h('span', { style: `font-size:13px;font-weight:700;color:${famColor(p[1])}` }, p[1])]),
      h('p', {}, [h('b', {}, 'Problem: '), p[2]]),
      h('p', {}, [h('b', {}, 'Idea: '), p[3]]),
      flow,
      h('p', { class: 'caption' }, [h('b', {}, 'Analogy: '), p[5]]),
      h('p', { class: 'caption', style: 'margin-top:6px' }, [h('b', { class: 'warn' }, 'Smell that suggests it: '), p[6]]),
      h('p', { class: 'caption', style: 'margin-top:6px' }, [h('b', { class: 'bad' }, 'Overkill when: '), p[7]])
    );
    st.set(0, String(vis.length));
    st.set(1, `${explored.size} / ${P.length}`, explored.size === P.length ? 'good' : '');
  }
  render();
  return {};
});

// =====================================================================
// statemachine: an explicit order lifecycle vs a soup of boolean flags
// =====================================================================
register('statemachine', root => {
  const s = stage(root, { ratio: '16/11' });
  const ctl = row(root), ctl2 = row(root);
  const ST = ['Draft', 'Placed', 'Paid', 'Shipped', 'Delivered', 'Cancelled', 'Returned'];
  // transitions: event -> { from: to }
  const T = {
    Place: { Draft: 'Placed' }, Pay: { Placed: 'Paid' }, Ship: { Paid: 'Shipped' }, Deliver: { Shipped: 'Delivered' },
    Cancel: { Draft: 'Cancelled', Placed: 'Cancelled', Paid: 'Cancelled' }, Return: { Delivered: 'Returned' }
  };
  const EDGES = []; for (const [ev, m] of Object.entries(T)) for (const [a, b] of Object.entries(m)) EDGES.push({ ev, a, b });
  const WHY = {
    Place: st => `Place needs a Draft order; this one is ${st}.`,
    Pay: st => st === 'Draft' ? 'Pay needs the order placed first.' : `Pay is only allowed once, from Placed; order is ${st}.`,
    Ship: st => st === 'Placed' ? 'Ship needs Paid: you would be sending goods nobody has paid for.' : `Ship needs a Paid order; this one is ${st}.`,
    Deliver: st => `Deliver needs Shipped; order is ${st}.`,
    Cancel: st => st === 'Shipped' ? 'Cancel is not allowed after shipping: the parcel is with the courier. Return it after delivery instead.' : `Cancel is not allowed from ${st}.`,
    Return: st => `Return needs a Delivered order; this one is ${st}.`
  };
  const FLAGS = ['isPlaced', 'isPaid', 'isShipped', 'isDelivered', 'isCancelled', 'isReturned'];
  const EV_FLAG = { Place: 'isPlaced', Pay: 'isPaid', Ship: 'isShipped', Deliver: 'isDelivered', Cancel: 'isCancelled', Return: 'isReturned' };
  let mode = 'sm', state = 'Draft', days = 0, rejected = 0, anim = null, shake = 0, msgT = 'Fire events and watch which ones the machine accepts.', msgTone = '';
  let flags = Object.fromEntries(FLAGS.map(f => [f, false])), flash = {};
  seg(ctl, [['sm', 'State machine'], ['flags', 'Boolean flags']], mode, v => { mode = v; msgT = v === 'sm' ? 'One status field, explicit transitions, guards.' : 'Six independent booleans, set by whichever code runs.'; msgTone = ''; render(); });
  for (const ev of Object.keys(T)) button(ctl2, ev, () => fire(ev));
  button(ctl2, '+10 days', () => { if (state === 'Delivered' || flags.isDelivered) { days = Math.min(90, days + 10); msgT = `Now ${days} days since delivery.`; msgTone = ''; } else { msgT = 'Days count from delivery; deliver the order first.'; msgTone = ''; } render(); });
  button(ctl2, 'Reset', () => { state = 'Draft'; days = 0; rejected = 0; flags = Object.fromEntries(FLAGS.map(f => [f, false])); anim = null; msgT = 'Back to a fresh Draft order.'; msgTone = ''; render(); });
  const msg = h('p', { style: 'margin:0;font-size:15px;min-height:3em' }); root.append(msg);
  const st = stats(root, [['Current state', 'Draft'], ['Rejected events', '0'], ['Impossible states reachable', '0']]);
  caption(root, 'What to notice: the machine refuses illegal events with a reason. The flags accept anything, and soon describe an order that is cancelled, shipped and unpaid at once.');
  function contradictions() {
    const f = flags, c = [];
    if (f.isShipped && !f.isPaid) c.push('shipped but not paid');
    if (f.isPaid && !f.isPlaced) c.push('paid but never placed');
    if (f.isDelivered && !f.isShipped) c.push('delivered but never shipped');
    if (f.isCancelled && (f.isShipped || f.isDelivered)) c.push('cancelled after shipping');
    if (f.isReturned && !f.isDelivered) c.push('returned but not delivered');
    if (f.isReturned && f.isCancelled) c.push('both cancelled and returned');
    return c;
  }
  function fire(ev) {
    if (mode === 'flags') {
      flags[EV_FLAG[ev]] = true; flash[EV_FLAG[ev]] = 1;
      if (ev === 'Deliver') days = 0;
      const c = contradictions();
      msgT = c.length ? `${EV_FLAG[ev]} = true. Accepted without question. Now: ${c.join(', ')}.` : `${EV_FLAG[ev]} = true.`; msgTone = c.length ? 'bad' : '';
      return render();
    }
    const to = T[ev][state];
    if (!to) { rejected++; shake = 1; msgT = 'Rejected: ' + WHY[ev](state); msgTone = 'bad'; return render(); }
    if (ev === 'Return' && days > 30) { rejected++; shake = 1; msgT = `Rejected by guard: returns are allowed within 30 days of delivery; it has been ${days}.`; msgTone = 'bad'; return render(); }
    anim = { a: state, b: to, t: 0 };
    const sidefx = { Pay: 'Side effect: receipt email queued.', Ship: 'Side effect: tracking number sent to the customer.', Cancel: state === 'Paid' ? 'Side effect: refund started.' : '', Deliver: 'Return window starts now.', Return: 'Side effect: refund started.', Place: 'Side effect: stock reserved.' }[ev] || '';
    if (ev === 'Deliver') days = 0;
    msgT = `${ev}: ${state} → ${to}. ${sidefx}`; msgTone = 'good';
    state = to;
    render();
  }
  function render() {
    msg.className = msgTone; msg.textContent = msgT;
    if (mode === 'sm') { st.set(0, state); st.set(1, String(rejected), rejected ? 'warn' : ''); st.set(2, 'none', 'good'); }
    else { const c = contradictions(); const on = FLAGS.filter(f => flags[f]).length; st.set(0, on ? `${on} flags on` : 'all false'); st.set(1, '0'); st.set(2, `${c.length} right now`, c.length ? 'bad' : ''); }
  }
  render();
  function pos(W, H) {
    const P = {};
    if (W >= 520) {
      const y = 0.32; ['Draft', 'Placed', 'Paid', 'Shipped', 'Delivered'].forEach((n, i) => P[n] = [0.1 + i * 0.2, y]);
      P.Cancelled = [0.3, 0.76]; P.Returned = [0.9, 0.76];
    } else {
      ['Draft', 'Placed', 'Paid', 'Shipped', 'Delivered'].forEach((n, i) => P[n] = [0.25, 0.1 + i * 0.2]);
      P.Cancelled = [0.74, 0.3]; P.Returned = [0.74, 0.9];
    }
    return P;
  }
  return {
    frame(dt, t) {
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      shake = Math.max(0, shake - dt * 2.5);
      for (const k in flash) flash[k] = Math.max(0, flash[k] - dt * 1.5);
      if (mode === 'sm') {
        const P = pos(W, H), bw = W < 520 ? Math.min(104, W * 0.34) : Math.min(108, W * 0.17), bh = 30;
        const xy = n => [P[n][0] * W, P[n][1] * H];
        for (const e of EDGES) {
          const [ax, ay] = xy(e.a), [bx, by] = xy(e.b);
          const [sx, sy] = edgePt(ax, ay, bw / 2 + 2, bh / 2 + 2, bx, by), [tx, ty] = edgePt(bx, by, bw / 2 + 3, bh / 2 + 3, ax, ay);
          const live = e.a === state;
          const done = anim && anim.a === e.a && anim.b === e.b && anim.t < 1;
          arrow(ctx, sx, sy, tx, ty, { color: done ? C.amber : live ? C.mint : '#34507f', lw: live || done ? 2 : 1.3, head: 6, dash: e.ev === 'Cancel' || e.ev === 'Return' ? [5, 4] : null });
          if (live) {
            // label the events allowed from the current state
            const lw = e.ev.length * 6.6 + 10, short = Math.hypot(tx - sx, ty - sy) < lw + 12;
            const mx = (sx + tx) / 2, my = (sy + ty) / 2 - (short ? bh / 2 + 14 : 0);
            box(ctx, mx - lw / 2, my - 9, lw, 18, { fill: '#0c2a2a', stroke: C.mint, r: 9, lw: 1 });
            text(ctx, e.ev, mx, my + 0.5, { size: 10.5, color: C.mint });
          }
        }
        if (anim) {
          anim.t += dt * 1.6;
          const [ax, ay] = xy(anim.a), [bx, by] = xy(anim.b), k = Math.min(1, anim.t);
          dot(ctx, lerp(ax, bx, k), lerp(ay, by, k), 5, C.amber);
          if (anim.t > 1.2) anim = null;
        }
        for (const n of ST) {
          const [x0, y] = xy(n), cur = n === state, x = x0 + (cur ? Math.sin(shake * 30) * 6 * shake : 0);
          const term = n === 'Cancelled' || n === 'Returned';
          box(ctx, x - bw / 2, y - bh / 2, bw, bh, { fill: cur ? (shake > 0 ? '#4a1a22' : '#3a3010') : '#12284a', stroke: cur ? (shake > 0 ? C.coral : C.amber) : term ? C.grey : C.line, r: 15, lw: cur ? 2.6 : 1.4 });
          text(ctx, n, x, y + 0.5, { size: fs(W), color: cur ? (shake > 0 ? C.coral : C.amber) : C.ink });
        }
        if (state === 'Delivered') text(ctx, `day ${days} of 30 return window`, W - 10, 12, { size: 11, color: days > 30 ? C.coral : C.mute, align: 'right' });
      } else {
        const cols = W < 520 ? 2 : 3, gw = W - 24, cw = gw / cols, rh = Math.min(64, (H - 90) / Math.ceil(FLAGS.length / cols));
        FLAGS.forEach((f, i) => {
          const c = i % cols, r = Math.floor(i / cols), x = 12 + cw * c + 6, y = 16 + rh * r, w = cw - 12, hh = rh - 12, on = flags[f], fl = flash[f] || 0;
          box(ctx, x, y, w, hh, { fill: on ? '#173a35' : '#12223f', stroke: fl > 0 ? C.amber : on ? C.mint : C.line, r: 10, lw: 1.4 + fl * 2 });
          text(ctx, f, x + 12, y + hh / 2, { size: fs(W), color: C.ink, align: 'left' });
          const sw = 30, sx = x + w - sw - 10, sy = y + hh / 2 - 8;
          box(ctx, sx, sy, sw, 16, { fill: on ? C.mint : '#2a3a5e', stroke: null, r: 8 });
          dot(ctx, on ? sx + sw - 8 : sx + 8, sy + 8, 6, on ? '#0b1730' : C.mute);
        });
        const c = contradictions(), y0 = 16 + rh * Math.ceil(FLAGS.length / cols) + 4;
        text(ctx, '6 flags = 64 combinations for 7 real states', 12, y0 + 6, { size: 11, color: C.mute, align: 'left', weight: 500 });
        c.slice(0, 4).forEach((x, i) => text(ctx, '✗ ' + x, 12, y0 + 26 + i * 17, { size: 11.5, color: C.coral, align: 'left' }));
        if (!c.length) text(ctx, 'no contradictions yet: try Ship first', 12, y0 + 26, { size: 11.5, color: C.mint, align: 'left' });
      }
    },
    dispose() { s.dispose(); }
  };
});
