// Part 6: Data demos: datamodel, index, isolation, hashring, cache, migration
import { register, stage, hud, row, button, seg, range, toggle, caption, stats, h, C, box, text, line, arrow, dot, rr, rnd, clamp, lerp } from './core.js';

const fmtInt = n => Math.round(n).toLocaleString('en-US');
const fmtBig = n => n >= 1e9 ? (n / 1e9).toFixed(n >= 1e10 ? 0 : 1) + ' billion' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + ' million' : fmtInt(n);

// ============================================================
// datamodel: answer questions about your data, get a store recommendation
// ============================================================
const STORES = [
  { id: 'rel', name: 'Relational (SQL)', ex: 'PostgreSQL, MySQL', base: 3 },
  { id: 'doc', name: 'Document', ex: 'MongoDB, Firestore', base: 1 },
  { id: 'kv', name: 'Key-value', ex: 'Redis, DynamoDB', base: 0.5 },
  { id: 'wide', name: 'Wide-column', ex: 'Cassandra, ScyllaDB', base: 0 },
  { id: 'graph', name: 'Graph', ex: 'Neo4j', base: 0 },
  { id: 'search', name: 'Search engine', ex: 'Elasticsearch, OpenSearch', base: 0 },
  { id: 'ts', name: 'Time-series', ex: 'TimescaleDB, InfluxDB', base: 0 },
  { id: 'obj', name: 'Object storage', ex: 'S3, Cloud Storage', base: 0 }
];
// question: [id, text, weights per store, reason when it helps]
const QS = [
  ['rel', 'Lots of related entities you join (customers, orders, products)', { rel: 4, doc: -1, graph: 1, kv: -2, wide: -2 }, 'joins across related entities'],
  ['tx', 'Must update several records atomically (money, stock)', { rel: 4, doc: 0.5, kv: -1, wide: -2, search: -3, obj: -3 }, 'multi-record transactions'],
  ['flex', 'Each record has a different, fast-changing shape, read as a whole', { doc: 4, rel: 0.5, kv: 1 }, 'flexible, nested records read whole'],
  ['key', 'Simple lookups by one key, extremely fast (sessions, carts)', { kv: 5, doc: 1.5, rel: 0.5, wide: 1 }, 'very fast lookups by key'],
  ['write', 'Huge write volume, always queried by a known key (chat messages, events)', { wide: 5, kv: 1.5, ts: 1.5, rel: -1.5, graph: -2 }, 'massive partitioned writes'],
  ['hops', 'Queries follow chains of relationships (friends of friends)', { graph: 6, rel: 0.5 }, 'many-hop relationship queries'],
  ['text', 'Full-text search with ranking, typos and filters', { search: 6, rel: 0.5 }, 'ranked full-text search'],
  ['time', 'Metrics with timestamps, queried by time range and rolled up', { ts: 6, wide: 1.5, rel: 0.5 }, 'time-range queries and rollups'],
  ['files', 'Large files: images, video, backups, exports', { obj: 7 }, 'cheap storage for big files']
];
const PRESETS = [
  ['Food delivery orders', ['rel', 'tx']], ['Chat app messages', ['write']], ['Product search', ['text', 'flex']],
  ['Fitness tracker', ['time', 'key']], ['Social network', ['hops', 'rel']], ['Photo sharing', ['files', 'rel']]
];

register('datamodel', root => {
  const on = new Set();
  const pr = row(root);
  const presetSel = h('select', { 'aria-label': 'Example app' }, [h('option', { value: '' }, 'Try an example app…'), ...PRESETS.map(([n], i) => h('option', { value: String(i) }, n))]);
  pr.append(presetSel);
  button(pr, 'Clear', () => { on.clear(); presetSel.value = ''; sync(); });
  presetSel.addEventListener('change', () => { const p = PRESETS[+presetSel.value]; if (presetSel.value === '' || !p) return; on.clear(); p[1].forEach(q => on.add(q)); sync(); });
  const qbox = h('div', { style: 'display:grid;gap:6px' }); root.append(qbox);
  const qBtns = QS.map(([id, t]) => {
    const b = h('button', { type: 'button', 'aria-pressed': 'false', style: 'text-align:left;height:auto;padding:9px 12px;white-space:normal;font-weight:500' }, t);
    b.addEventListener('click', () => { on.has(id) ? on.delete(id) : on.add(id); sync(); });
    qbox.append(b); return [id, b];
  });
  const out = h('div', { class: 'panel' }); root.append(out);
  const bars = h('div', { style: 'display:grid;gap:5px' }); root.append(bars);
  const st = stats(root, [['Top pick', 'Relational'], ['Stores you would run', '1'], ['Needs ticked', '0']]);
  caption(root, 'What to notice: with nothing ticked, relational wins. Specialised stores only pull ahead for a specific access pattern, and every extra store is one more thing to run.');
  function score() {
    return STORES.map(s => {
      let v = s.base; const why = [];
      for (const [id, , w, r] of QS) if (on.has(id) && w[s.id]) { v += w[s.id]; if (w[s.id] >= 3) why.push(r); }
      return { s, v, why };
    }).sort((a, b) => b.v - a.v);
  }
  function sync() {
    for (const [id, b] of qBtns) b.setAttribute('aria-pressed', String(on.has(id)));
    const r = score(), top = r[0], max = Math.max(1, r[0].v);
    // second store worth running alongside: strong specialist with a reason of its own
    const extra = r.slice(1).filter(x => x.why.length && x.v >= 4);
    out.innerHTML = '';
    out.append(h('h4', {}, `Best fit: ${top.s.name}`), h('p', {}, top.why.length ? `Because you need ${top.why.join(', ')}. Typical choices: ${top.s.ex}.` : `Nothing here needs a specialist. A relational database handles most apps well past the size people worry about, and lets you ask new questions later. Typical choices: ${top.s.ex}.`));
    if (!['rel', 'doc'].includes(top.s.id)) out.append(h('p', {}, 'Specialist stores usually sit next to a main database that holds the source of truth, fed from it or from the same events.'));
    if (extra.length) out.append(h('p', {}, [h('b', {}, 'Pair with: '), extra.slice(0, 2).map(x => `${x.s.name} for ${x.why[0]}`).join('; ') + '. That is polyglot persistence: worth it only if the main store genuinely struggles with that job.']));
    bars.innerHTML = '';
    for (const x of r) {
      const pct = clamp(x.v / max, 0, 1) * 100;
      bars.append(h('div', { style: 'display:grid;grid-template-columns:minmax(0,9.5em) 1fr;gap:8px;align-items:center;font-size:13.5px' }, [
        h('span', { style: x === top ? 'font-weight:700' : 'color:var(--mute)' }, x.s.name),
        h('div', { style: 'height:12px;border-radius:6px;background:var(--bg2);overflow:hidden' }, h('div', { style: `height:100%;width:${pct.toFixed(0)}%;background:${x === top ? 'var(--aqua)' : 'var(--line)'};transition:width .3s` }))
      ]));
    }
    st.set(0, top.s.name.replace(' (SQL)', ''), 'good'); st.set(1, String(1 + Math.min(2, extra.length)), extra.length > 1 ? 'warn' : ''); st.set(2, String(on.size));
  }
  sync();
  return {};
});

// ============================================================
// index: full scan vs B-tree lookup, and the write cost of indexes
// ============================================================
register('index', root => {
  const s = stage(root, { ratio: '16/11' });
  const info = hud(s, '');
  const ctl = row(root), ctl2 = row(root);
  let exp = 6, mode = 'scan', nIdx = 2, run = null, ins = null, target = 37, path = [];
  const sizeR = range(ctl, 'Table size', { min: 2, max: 9, value: exp, fmt: v => fmtBig(Math.pow(10, Math.round(v))) + ' rows' }, v => { exp = Math.round(v); run = null; refresh(); });
  const m = seg(ctl, [['scan', 'No index'], ['btree', 'B-tree index']], mode, v => { mode = v; run = null; refresh(); });
  button(ctl, 'Run query', () => startRun(), { primary: true });
  const idxR = range(ctl2, 'Indexes on table', { min: 0, max: 8, value: nIdx }, v => { nIdx = Math.round(v); refresh(); });
  button(ctl2, 'Insert a row', () => { ins = { t: 0 }; refresh(); });
  const st = stats(root, [['Rows examined', '0'], ['Pages read', '0'], ['Grows like', 'n'], ['Writes per insert', '3']]);
  caption(root, 'What to notice: push the table to a billion rows. The scan grows a thousand times with every three steps; the index adds about one level. Then add indexes and watch each insert do more work. Pages assume about 100 rows per page.');
  const N = () => Math.pow(10, exp);
  const depth = () => Math.max(1, Math.ceil(exp / 2)); // fan-out of about 100 keys per page
  function startRun() {
    target = Math.floor(Math.random() * 64);
    path = []; for (let i = 0; i < depth(); i++) path.push(Math.random());
    run = { t: 0, mode };
  }
  function refresh() {
    const n = N();
    if (!run) { st.set(0, '0'); st.set(1, '0'); }
    st.set(2, mode === 'scan' ? 'n (linear)' : 'log n');
    st.set(3, String(1 + nIdx), nIdx > 5 ? 'warn' : '');
    info.textContent = `WHERE email = ?\n${fmtBig(n)} rows`;
  }
  refresh();
  return {
    frame(dt) {
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const n = N(), d = depth();
      // grid of 64 sample rows on the left
      const gx = 10, gy = 76, gw = W * 0.46 - 14, gh = H - gy - 30;
      const cs = Math.min(gw / 8, gh / 8) - 2;
      text(ctx, 'table (64 sample rows)', gx, gy - 10, { size: 11, color: C.mute, align: 'left' });
      let scanned = 0, scanDone = false, treeLvl = -1, treeDone = false;
      if (run) {
        run.t += dt;
        if (run.mode === 'scan') { const dur = clamp(1 + exp * 0.35, 1.5, 4); scanned = clamp(run.t / dur, 0, 1); scanDone = scanned >= 1; }
        else { const per = 0.45; treeLvl = Math.min(d, Math.floor(run.t / per)); treeDone = run.t > per * (d + 1); }
      }
      for (let i = 0; i < 64; i++) {
        const x = gx + (i % 8) * (cs + 2), y = gy + Math.floor(i / 8) * (cs + 2);
        let fill = '#14244a', stroke = C.line;
        if (run && run.mode === 'scan') { if (i < scanned * 64) { fill = '#4a3510'; stroke = C.amber; } if (i === target && i < scanned * 64) { fill = '#10403a'; stroke = C.mint; } }
        if (run && run.mode === 'btree' && treeDone && i === target) { fill = '#10403a'; stroke = C.mint; }
        if (ins && i === 63 && ins.t < 1.2) { fill = '#10403a'; stroke = C.mint; }
        box(ctx, x, y, cs, cs, { fill, stroke, r: 3, lw: 1 });
      }
      // B-tree on the right
      const tx0 = W * 0.5, tx1 = W - 10, ty0 = 76, ty1 = H * 0.7;
      const dim = mode === 'scan';
      ctx.save(); ctx.globalAlpha = dim ? 0.35 : 1;
      text(ctx, dim ? 'index (not used)' : `B-tree: ${d} level${d > 1 ? 's' : ''}`, tx0, ty0 - 14, { size: 11, color: C.mute, align: 'left' });
      const levels = d + 0; let px = (tx0 + tx1) / 2, py = ty0;
      const ly = i => levels === 1 ? (ty0 + ty1) / 2 : ty0 + i * (ty1 - ty0) / (levels - 1);
      const nodesAt = i => Math.min(1 + i * 2, 5);
      let prev = null;
      for (let i = 0; i < levels; i++) {
        const k = nodesAt(i), y = ly(i), span = tx1 - tx0, nw = Math.min(46, span / k - 6);
        const chosen = Math.min(k - 1, Math.floor((path[i] != null ? path[i] : 0.5) * k));
        for (let j = 0; j < k; j++) {
          const x = tx0 + (j + 0.5) * span / k;
          const hot = !dim && run && run.mode === 'btree' && treeLvl >= i && j === chosen;
          if (prev && j === chosen) line(ctx, prev[0], prev[1] + 8, x, y - 8, { color: hot ? C.mint : C.line, lw: hot ? 2 : 1 });
          box(ctx, x - nw / 2, y - 8, nw, 16, { fill: hot ? '#10403a' : '#1a2c58', stroke: hot ? C.mint : C.violet, r: 4, lw: 1 });
          if (k === 5 && j === 4 && i > 1) text(ctx, '…', x + nw / 2 + 2, y, { size: 12, color: C.mute, align: 'left' });
          if (j === chosen) prev = [x, y];
        }
      }
      if (!dim && run && run.mode === 'btree' && treeDone && prev) { const tx = gx + (target % 8) * (cs + 2) + cs / 2, tyy = gy + Math.floor(target / 8) * (cs + 2) + cs / 2; arrow(ctx, prev[0], prev[1] + 8, tx + cs / 2, tyy, { color: C.mint, lw: 1.5, dash: [4, 3] }); }
      ctx.restore();
      // other indexes, updated on insert
      const iy = H * 0.84, iw = Math.min(30, (tx1 - tx0) / Math.max(1, nIdx) - 4);
      text(ctx, nIdx ? 'indexes to update' : 'no extra indexes', tx0, iy - 16, { size: 10.5, color: C.mute, align: 'left' });
      for (let i = 0; i < nIdx; i++) {
        const lit = ins && ins.t > 0.15 + i * 0.12 && ins.t < 1.4;
        box(ctx, tx0 + i * (iw + 4), iy - 7, iw, 14, { fill: lit ? C.amber : '#1a2c58', stroke: lit ? C.amber : C.violet, r: 3, lw: 1 });
      }
      if (ins) { ins.t += dt; if (ins.t > 1.6) ins = null; }
      // stats while running
      if (run) {
        if (run.mode === 'scan') { st.set(0, fmtBig(scanned * n), scanDone ? 'bad' : ''); st.set(1, fmtBig(Math.max(1, scanned * n / 100)), scanDone ? 'bad' : ''); }
        else { const lv = Math.min(d, treeLvl + 1); st.set(0, treeDone ? '1' : '0', treeDone ? 'good' : ''); st.set(1, String(lv + (treeDone ? 1 : 0)), 'good'); }
      }
    },
    dispose() { s.dispose(); }
  };
});

// ============================================================
// isolation: two concurrent transactions under different isolation levels
// ============================================================
const ISO_SC = {
  dirty: {
    name: 'Dirty read', setup: 'Account balance is 100. T1 withdraws 100 but will fail and roll back. T2 checks the balance.',
    bad: [['T1', 'BEGIN; UPDATE balance = 0 (withdraw 100)', 'balance 0, not committed'], ['T2', 'SELECT balance → 0', 'balance 0, not committed'], ['T2', 'Declines a payment: "insufficient funds". COMMIT', 'balance 0, not committed'], ['T1', 'Payment provider error. ROLLBACK', 'balance 100']],
    badMsg: 'T2 acted on a value that never officially existed.',
    fix: { nodirty: [['T1', 'BEGIN; UPDATE balance = 0 (withdraw 100)', 'balance 0, not committed'], ['T2', 'SELECT balance → 100 (last committed value)', 'balance 0, not committed'], ['T2', 'Approves the payment. COMMIT', 'balance 0, not committed'], ['T1', 'Payment provider error. ROLLBACK', 'balance 100']] },
    okMsg: 'T2 only ever sees committed data.'
  },
  nonrep: {
    name: 'Non-repeatable read', setup: 'Balance is 100. T1 builds a report and reads the balance twice. T2 makes a payment in between.',
    bad: [['T1', 'BEGIN; SELECT balance → 100 (report header)', 'balance 100'], ['T2', 'BEGIN; UPDATE balance = 50; COMMIT', 'balance 50'], ['T1', 'SELECT balance → 50 (report totals)', 'balance 50'], ['T1', 'COMMIT. Header says 100, totals say 50', 'balance 50']],
    badMsg: 'The same read gave two answers inside one transaction, so the report contradicts itself.',
    fix: { snapshot: [['T1', 'BEGIN; SELECT balance → 100 (report header)', 'balance 100'], ['T2', 'BEGIN; UPDATE balance = 50; COMMIT', 'balance 50'], ['T1', 'SELECT balance → 100 (still its own snapshot)', 'balance 50'], ['T1', 'COMMIT. Report is consistent; the next one shows 50', 'balance 50']] },
    okMsg: 'T1 sees one consistent view for its whole life. (Lock-based databases make T2 wait instead.)'
  },
  phantom: {
    name: 'Phantom', setup: 'Room 7 allows at most 3 bookings a night and has 2. T1 counts and lists them. T2 adds a booking.',
    bad: [['T1', 'BEGIN; SELECT COUNT(*) bookings, room 7 → 2', '2 bookings'], ['T2', 'BEGIN; INSERT booking, room 7; COMMIT', '3 bookings'], ['T1', 'SELECT * bookings, room 7 → 3 rows', '3 bookings'], ['T1', 'COMMIT. Summary says 2 above a list of 3', '3 bookings']],
    badMsg: 'A new row (a phantom) appeared between two reads of the same condition.',
    fix: { snapshot: [['T1', 'BEGIN; SELECT COUNT(*) bookings, room 7 → 2', '2 bookings'], ['T2', 'BEGIN; INSERT booking, room 7; COMMIT', '3 bookings'], ['T1', 'SELECT * bookings, room 7 → 2 rows (snapshot)', '3 bookings'], ['T1', 'COMMIT. Summary and list agree', '3 bookings']] },
    okMsg: 'T1 keeps seeing the set of rows as of its start.'
  },
  lost: {
    name: 'Lost update', setup: 'One seat left. Asha and Ben both try to book it. The app reads seats_left, then writes seats_left - 1.',
    bad: [['T1', 'BEGIN; SELECT seats_left → 1', 'seats 1, tickets 0'], ['T2', 'BEGIN; SELECT seats_left → 1', 'seats 1, tickets 0'], ['T1', 'UPDATE seats_left = 0; ticket for Asha; COMMIT', 'seats 0, tickets 1'], ['T2', 'UPDATE seats_left = 0; ticket for Ben; COMMIT', 'seats 0, tickets 2']],
    badMsg: 'Two tickets sold for one seat. T2 overwrote T1\'s update without knowing it existed.',
    fix: {
      block: [['T1', 'BEGIN; SELECT seats_left FOR UPDATE → 1 (row locked)', 'seats 1, locked by T1'], ['T2', 'BEGIN; SELECT ... FOR UPDATE → waits for T1', 'seats 1, locked by T1'], ['T1', 'UPDATE seats_left = 0; ticket for Asha; COMMIT', 'seats 0, tickets 1'], ['T2', 'Lock granted; reads 0; tells Ben "sold out"; COMMIT', 'seats 0, tickets 1']],
      version: [['T1', 'SELECT seats_left, version → 1, v7', 'seats 1 (v7)'], ['T2', 'SELECT seats_left, version → 1, v7', 'seats 1 (v7)'], ['T1', 'UPDATE ... SET seats_left = 0, version = 8 WHERE version = 7 → 1 row; COMMIT', 'seats 0 (v8), tickets 1'], ['T2', 'UPDATE ... WHERE version = 7 → 0 rows: someone changed it', 'seats 0 (v8), tickets 1'], ['T2', 'App retries: reads 0; tells Ben "sold out"', 'seats 0 (v8), tickets 1']],
      abort: [['T1', 'BEGIN; SELECT seats_left → 1', 'seats 1, tickets 0'], ['T2', 'BEGIN; SELECT seats_left → 1', 'seats 1, tickets 0'], ['T1', 'UPDATE seats_left = 0; ticket for Asha; COMMIT', 'seats 0, tickets 1'], ['T2', 'UPDATE → ERROR: could not serialize (concurrent update). ROLLBACK', 'seats 0, tickets 1'], ['T2', 'App retries the transaction: reads 0; "sold out"', 'seats 0, tickets 1']]
    },
    okMsg: 'Only one ticket is sold.'
  },
  skew: {
    name: 'Write skew', setup: 'Rule: at least one doctor must be on call. Dr Rao and Dr Lee are both on call, and both ask to go off call at the same moment.',
    bad: [['T1', 'Dr Rao: BEGIN; SELECT COUNT(*) on call → 2', 'Rao on, Lee on'], ['T2', 'Dr Lee: BEGIN; SELECT COUNT(*) on call → 2', 'Rao on, Lee on'], ['T1', '2 is enough, so UPDATE Rao off call; COMMIT', 'Rao off, Lee on'], ['T2', 'Its check passed too: UPDATE Lee off call; COMMIT', 'Rao off, Lee off']],
    badMsg: 'Nobody is on call. Each transaction was correct alone; they wrote different rows, so nothing looked like a conflict.',
    fix: {
      block: [['T1', 'Dr Rao: SELECT doctors on call FOR UPDATE → 2 (both rows locked)', 'Rao on, Lee on (locked)'], ['T2', 'Dr Lee: SELECT ... FOR UPDATE → waits for T1', 'Rao on, Lee on (locked)'], ['T1', 'UPDATE Rao off call; COMMIT', 'Rao off, Lee on'], ['T2', 'Lock granted; count → 1; Dr Lee must stay on call; COMMIT', 'Rao off, Lee on']],
      abort: [['T1', 'Dr Rao: BEGIN; SELECT COUNT(*) on call → 2', 'Rao on, Lee on'], ['T2', 'Dr Lee: BEGIN; SELECT COUNT(*) on call → 2', 'Rao on, Lee on'], ['T1', 'UPDATE Rao off call; COMMIT', 'Rao off, Lee on'], ['T2', 'UPDATE Lee off; COMMIT → ERROR: could not serialize. ROLLBACK', 'Rao off, Lee on'], ['T2', 'App retries: count → 1; Dr Lee stays on call', 'Rao off, Lee on']]
    },
    okMsg: 'Someone is still on call.'
  }
};
const LEVELS = [['ru', 'Read uncommitted'], ['rc', 'Read committed'], ['rr', 'Repeatable read'], ['si', 'Snapshot'], ['ser', 'Serializable']];
const LOCKS = [['none', 'No extra locking'], ['pess', 'Pessimistic (FOR UPDATE)'], ['opt', 'Optimistic (version)']];
function isoOutcome(sc, lv, lk) {
  if (sc === 'dirty') return lv === 'ru' ? { ok: false, note: 'Read uncommitted allows dirty reads. Almost nobody should use it; PostgreSQL quietly treats it as read committed.' } : { ok: true, mech: 'nodirty', note: 'Every level from read committed up shows only committed data.' };
  if (sc === 'nonrep') return lv === 'ru' || lv === 'rc' ? { ok: false, note: 'Read committed (the default in PostgreSQL, Oracle and SQL Server) gives each statement a fresh view, so two reads in one transaction can disagree.' } : { ok: true, mech: 'snapshot', note: 'Repeatable read, snapshot and serializable keep one consistent view for the whole transaction.' };
  if (sc === 'phantom') {
    if (lv === 'ru' || lv === 'rc') return { ok: false, note: 'Each statement sees the latest committed rows, including ones inserted mid-transaction.' };
    if (lv === 'rr') return { ok: false, note: 'The SQL standard lets repeatable read show phantoms. In practice PostgreSQL and MySQL InnoDB hide them for plain reads: always check your database\'s documentation, not just the standard.' };
    return { ok: true, mech: 'snapshot', note: 'Snapshot and serializable both read from one consistent snapshot.' };
  }
  if (sc === 'lost') {
    if (lk === 'pess') return { ok: true, mech: 'block', note: 'FOR UPDATE locks the row, so the second transaction waits, then sees the truth. Simple and safe; the cost is waiting when many people want the same row.' };
    if (lk === 'opt') return { ok: true, mech: 'version', retries: 1, note: 'A version column turns a silent overwrite into a detected conflict. Ideal when conflicts are rare; your code must retry.' };
    if (lv === 'ru' || lv === 'rc') return { ok: false, note: 'Read-modify-write in application code at read committed silently loses updates. Fixes: an atomic UPDATE seats_left = seats_left - 1 WHERE seats_left > 0, a lock, or a version check.' };
    if (lv === 'rr') return { ok: true, mech: 'abort', retries: 1, note: 'PostgreSQL\'s repeatable read aborts the second writer. MySQL\'s repeatable read does not, so the anomaly would still happen there.' };
    return { ok: true, mech: 'abort', retries: 1, note: lv === 'si' ? 'Snapshot isolation uses "first committer wins": the second writer of the same row is aborted and must retry.' : 'Serializable aborts one transaction; the app retries it and sees the new value.' };
  }
  // skew
  if (lk === 'pess') return { ok: true, mech: 'block', note: 'Locking every row the decision depended on forces the two doctors to take turns.' };
  if (lk === 'opt') return { ok: false, note: 'Version numbers only catch conflicts on the same row. Each doctor updates a different row, so both checks pass. You would need a version on a shared row, like the shift itself.' };
  if (lv === 'ser') return { ok: true, mech: 'abort', retries: 1, note: 'Serializable spots that no one-at-a-time order could produce this result and aborts one transaction.' };
  return { ok: false, note: lv === 'si' || lv === 'rr' ? 'Snapshot isolation famously allows write skew: both read the same snapshot and write different rows, so there is no write conflict to detect.' : 'Weak isolation levels do nothing to stop two transactions acting on the same stale check.' };
}

register('isolation', root => {
  let sc = 'lost', lv = 'rc', lk = 'none', step = 0, playing = 0;
  const r1 = row(root), r2 = row(root), r3 = row(root), r4 = row(root);
  seg(r1, Object.entries(ISO_SC).map(([k, v]) => [k, v.name]), sc, v => { sc = v; reset(); });
  seg(r2, LEVELS, lv, v => { lv = v; reset(); });
  const lockSeg = seg(r3, LOCKS, lk, v => { lk = v; reset(); });
  button(r4, 'Next step', () => next(), { primary: true });
  button(r4, 'Play all', () => { playing = 0.01; });
  button(r4, 'Reset', () => reset());
  const setup = h('p', { class: 'caption', style: 'margin:0' }); root.append(setup);
  const tl = h('div', { style: 'display:grid;gap:6px' }); root.append(tl);
  const res = h('div', { class: 'panel' }); root.append(res);
  const st = stats(root, [['Step', '0 of 4'], ['Outcome', 'not run'], ['Retries', '0']]);
  caption(root, 'What to notice: the anomaly scenarios are all normal-looking code. Only the isolation level or a lock decides whether two users at the same moment break it.');
  const script = () => { const o = isoOutcome(sc, lv, lk); const S = ISO_SC[sc]; return { o, S, steps: o.ok ? S.fix[o.mech] : S.bad }; };
  function next() { const { steps } = script(); if (step < steps.length) step++; render(); }
  function reset() { step = 0; playing = 0; render(); }
  function render() {
    const { o, S, steps } = script();
    const writeSc = sc === 'lost' || sc === 'skew';
    r3.style.opacity = writeSc ? '1' : '0.5';
    setup.textContent = S.setup + (writeSc ? '' : ' (Locking choice only matters for the two write scenarios.)');
    tl.innerHTML = '';
    steps.forEach(([who, txt, state], i) => {
      const shown = i < step;
      const col = who === 'T1' ? 'var(--acc)' : 'var(--blue)';
      tl.append(h('div', { style: `display:grid;grid-template-columns:2.6em minmax(0,1fr);gap:8px;align-items:start;padding:8px 10px;border-radius:10px;background:var(--bg2);border-left:4px solid ${shown ? col : 'var(--line)'};opacity:${shown ? 1 : 0.35};${who === 'T2' ? 'margin-left:14px' : ''}` }, [
        h('b', { style: `color:${col}` }, who),
        h('div', {}, [h('div', { style: 'font-size:14.5px' }, shown ? txt : '…'), shown ? h('div', { style: 'font:500 12.5px "JetBrains Mono",monospace;color:var(--mute);margin-top:2px' }, 'db: ' + state) : null])
      ]));
    });
    const done = step >= steps.length;
    res.innerHTML = '';
    if (done) {
      res.append(h('h4', { class: o.ok ? 'good' : 'bad' }, o.ok ? 'Safe: ' + S.okMsg : 'Anomaly: ' + S.badMsg), h('p', {}, o.note));
      st.set(1, o.ok ? 'Safe' : 'Anomaly', o.ok ? 'good' : 'bad'); st.set(2, String(o.retries || 0), o.retries ? 'warn' : '');
    } else {
      res.append(h('h4', {}, LEVELS.find(x => x[0] === lv)[1] + (writeSc && lk !== 'none' ? ' + ' + LOCKS.find(x => x[0] === lk)[1].toLowerCase() : '')), h('p', {}, 'Step through to see whether the anomaly happens.'));
      st.set(1, 'running', ''); st.set(2, '0');
    }
    st.set(0, `${step} of ${steps.length}`);
  }
  render();
  return {
    frame(dt) {
      if (!playing) return;
      playing += dt;
      if (playing > 0.8) { playing = 0.01; const { steps } = script(); if (step < steps.length) { step++; render(); } else playing = 0; }
    }
  };
});

// ============================================================
// hashring: consistent hashing vs modulo, keys moved when nodes change
// ============================================================
function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return h >>> 0; }
const NODE_COL = [C.amber, C.mint, C.blue, C.pink, C.violet, C.coral, '#f5e663', '#7fd4ff'];

register('hashring', root => {
  const s = stage(root, { ratio: '16/11' });
  const info = hud(s, '');
  const ctl = row(root), ctl2 = row(root);
  const K = 90;
  const keys = [...Array(K).keys()].map(i => { const hv = fnv('user:' + i); return { pos: hv / 4294967296, hv, owner: -1, movedT: 0 }; });
  let nodes = [0, 1, 2, 3], mode = 'ring', vnodes = false, lastMoved = 0, lastN = 4;
  seg(ctl, [['ring', 'Consistent hashing'], ['mod', 'hash % N']], mode, v => { mode = v; assign(false); lastMoved = 0; refresh(); });
  toggle(ctl, 'Virtual nodes', vnodes, v => { vnodes = v; assign(true); refresh(); });
  button(ctl2, 'Add a node', () => { if (nodes.length < 8) { let id = 0; while (nodes.includes(id)) id++; nodes.push(id); assign(true); refresh(); } }, { primary: true });
  button(ctl2, 'Remove a node', () => { if (nodes.length > 2) { nodes.splice(Math.floor(Math.random() * nodes.length), 1); assign(true); refresh(); } });
  const st = stats(root, [['Keys moved', '0'], ['Moved', '0%'], ['Ideal', '0%'], ['Busiest node', '0x avg']]);
  caption(root, 'What to notice: add a node with hash % N and most keys move (every one is a cache miss or a data copy). On the ring only the keys next to the new node move. Virtual nodes even out the load.');
  function points() {
    const pts = [];
    for (const n of nodes) { const v = vnodes ? 12 : 1; for (let k = 0; k < v; k++) pts.push({ pos: fnv('node-' + n + '#' + k) / 4294967296, node: n }); }
    return pts.sort((a, b) => a.pos - b.pos);
  }
  function ownerOf(key, pts) {
    if (mode === 'mod') return nodes[key.hv % nodes.length];
    for (const p of pts) if (p.pos >= key.pos) return p.node;
    return pts[0].node;
  }
  function assign(countMoves) {
    const pts = points(); let moved = 0;
    for (const k of keys) { const o = ownerOf(k, pts); if (countMoves && k.owner !== -1 && o !== k.owner) { moved++; k.movedT = 2.2; } k.owner = o; }
    if (countMoves) { lastMoved = moved; lastN = nodes.length; }
  }
  function refresh() {
    const load = {}; for (const n of nodes) load[n] = 0; for (const k of keys) load[k.owner] = (load[k.owner] || 0) + 1;
    const mx = Math.max(...Object.values(load)), avg = K / nodes.length;
    st.set(0, `${lastMoved} of ${K}`, lastMoved > K * 0.5 ? 'bad' : lastMoved ? 'good' : '');
    st.set(1, Math.round(lastMoved / K * 100) + '%', lastMoved > K * 0.5 ? 'bad' : '');
    st.set(2, '~' + Math.round(100 / nodes.length) + '%');
    st.set(3, (mx / avg).toFixed(1) + 'x avg', mx / avg > 1.6 ? 'warn' : 'good');
  }
  assign(false); refresh();
  return {
    frame(dt) {
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const cx = W * 0.38, cy = H * 0.53, R = Math.max(40, Math.min(W * 0.3, H * 0.38));
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.strokeStyle = mode === 'ring' ? C.line : '#1b2d55'; ctx.lineWidth = 3; ctx.stroke();
      const ang = p => p * Math.PI * 2 - Math.PI / 2;
      for (const k of keys) {
        k.movedT = Math.max(0, k.movedT - dt);
        const a = ang(k.pos), x = cx + Math.cos(a) * (R - 12), y = cy + Math.sin(a) * (R - 12);
        dot(ctx, x, y, 3.2, NODE_COL[k.owner % 8]);
        if (k.movedT > 0) { ctx.beginPath(); ctx.arc(x, y, 6.5, 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, k.movedT)})`; ctx.lineWidth = 1.5; ctx.stroke(); }
      }
      if (mode === 'ring') {
        for (const p of points()) {
          const a = ang(p.pos), x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
          dot(ctx, x, y, vnodes ? 4.5 : 8, NODE_COL[p.node % 8]);
          if (!vnodes) text(ctx, 'ABCDEFGH'[p.node], cx + Math.cos(a) * (R + 15), cy + Math.sin(a) * (R + 15), { size: 12, color: NODE_COL[p.node % 8] });
        }
        text(ctx, vnodes ? `${nodes.length} nodes × 12` : `${nodes.length} nodes`, cx, cy - 8, { size: 12 });
        text(ctx, 'key → next node clockwise', cx, cy + 10, { size: 10, color: C.mute, weight: 500 });
      } else {
        text(ctx, 'owner = hash % ' + nodes.length, cx, cy - 8, { size: 12 });
        text(ctx, 'change N, most keys move', cx, cy + 10, { size: 10, color: C.mute, weight: 500 });
      }
      // load bars
      const bx = W * 0.75, bw = W - bx - 12, top = H * 0.14, rowH = Math.min(26, (H * 0.8) / 8);
      text(ctx, 'keys per node', bx, top - 12, { size: 10.5, color: C.mute, align: 'left' });
      const load = {}; for (const k of keys) load[k.owner] = (load[k.owner] || 0) + 1;
      const mx = Math.max(1, ...Object.values(load));
      nodes.forEach((n, i) => {
        const y = top + i * rowH, v = load[n] || 0;
        text(ctx, 'ABCDEFGH'[n], bx, y + rowH / 2 - 2, { size: 11, color: NODE_COL[n % 8], align: 'left' });
        const w = (bw - 30) * v / mx;
        box(ctx, bx + 14, y + rowH / 2 - 8, Math.max(2, w), 12, { fill: NODE_COL[n % 8], stroke: null, r: 3 });
        text(ctx, String(v), bx + 18 + w, y + rowH / 2 - 2, { size: 10, color: C.ink, align: 'left', weight: 500 });
      });
      info.textContent = lastMoved ? `last change: ${lastMoved} keys moved` : 'add or remove a node';
    },
    dispose() { s.dispose(); }
  };
});

// ============================================================
// cache: cache-aside with LRU/LFU, TTL, invalidation and stale reads
// ============================================================
register('cache', root => {
  const s = stage(root, { ratio: '16/11' });
  const ctl = row(root), ctl2 = row(root);
  const NK = 40, weights = [...Array(NK).keys()].map(i => 1 / (i + 1)), wsum = weights.reduce((a, b) => a + b, 0);
  let size = 8, ttl = 10, policy = 'lru', inval = false, cache = new Map(), dbv = new Array(NK).fill(0), clock = 0, acc = 0, pk = [], win = [];
  range(ctl, 'Cache size', { min: 1, max: 20, value: size, fmt: v => Math.round(v) + ' items' }, v => { size = Math.round(v); while (cache.size > size) evict(); });
  range(ctl, 'TTL', { min: 1, max: 30, value: ttl, fmt: v => Math.round(v) + ' s' }, v => { ttl = Math.round(v); });
  seg(ctl, [['lru', 'LRU'], ['lfu', 'LFU']], policy, v => { policy = v; });
  button(ctl2, 'Data changed', () => { const changed = []; for (let i = 0; i < 6; i++) { const k = Math.floor(Math.random() * 12); dbv[k]++; changed.push(k); if (inval) cache.delete(k); } }, { primary: true });
  toggle(ctl2, 'Invalidate on write', inval, v => { inval = v; });
  button(ctl2, 'Flush cache', () => { cache.clear(); });
  const st = stats(root, [['Hit ratio', '0%'], ['Avg latency', '0 ms'], ['Stale reads', '0'], ['DB queries/s', '0']]);
  caption(root, 'What to notice: a few popular keys get most requests, so even a small cache hits often. Press "Data changed": without invalidation, hits keep serving old values until the TTL runs out. Latencies are illustrative (hit 2 ms, miss 30 ms).');
  const pick = () => { let r = Math.random() * wsum; for (let i = 0; i < NK; i++) { r -= weights[i]; if (r <= 0) return i; } return 0; };
  function evict() {
    let victim = null, best = Infinity;
    for (const [k, e] of cache) {
      if (clock - e.loaded > ttl) { victim = k; break; }
      const score = policy === 'lru' ? e.used : e.freq * 1e6 + e.used;
      if (score < best) { best = score; victim = k; }
    }
    if (victim != null) cache.delete(victim);
  }
  function request() {
    const k = pick(); let e = cache.get(k), kind;
    if (e && clock - e.loaded > ttl) { cache.delete(k); e = null; }
    if (e) { e.used = clock; e.freq++; kind = e.v < dbv[k] ? 'stale' : 'hit'; }
    else { if (cache.size >= size) evict(); cache.set(k, { v: dbv[k], loaded: clock, used: clock, freq: 1 }); kind = 'miss'; }
    win.push({ kind, t: clock }); if (win.length > 300) win.shift();
    pk.push({ k, kind, t: 0, y: rnd(0.25, 0.75) }); if (pk.length > 60) pk.shift();
  }
  return {
    frame(dt) {
      clock += dt; acc += dt * 12; while (acc > 1) { acc--; request(); }
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const cliX = W * 0.07, cb = { x: W * 0.2, y: H * 0.12, w: W * 0.5, h: H * 0.76 }, db = { x: W * 0.8, y: H * 0.36, w: W * 0.17, h: H * 0.3 };
      text(ctx, 'App', cliX, H * 0.16, { size: 11, color: C.mute });
      for (let i = 0; i < 4; i++) dot(ctx, cliX, H * 0.28 + i * H * 0.14, 5, C.blue);
      box(ctx, cb.x, cb.y, cb.w, cb.h, { fill: '#1d1a40', stroke: C.violet });
      text(ctx, `Cache (${cache.size}/${size})`, cb.x + 8, cb.y + 12, { size: 11, align: 'left' });
      box(ctx, db.x, db.y, db.w, db.h, { fill: '#3a2a12', stroke: C.amber, r: 12 });
      text(ctx, 'DB', db.x + db.w / 2, db.y + db.h / 2, { size: 12 });
      // slots
      const cols = 5, rows = 4, pad = 8, sw = (cb.w - pad * 2) / cols - 4, sh = Math.min(34, (cb.h - 30 - pad) / rows - 4);
      const entries = [...cache.entries()].sort((a, b) => a[0] - b[0]);
      for (let i = 0; i < size; i++) {
        const x = cb.x + pad + (i % cols) * (sw + 4), y = cb.y + 24 + Math.floor(i / cols) * (sh + 4);
        const en = entries[i];
        if (!en) { box(ctx, x, y, sw, sh, { fill: null, stroke: '#3a3570', r: 4, lw: 1 }); continue; }
        const [k, e] = en, stale = e.v < dbv[k], left = clamp(1 - (clock - e.loaded) / ttl, 0, 1);
        box(ctx, x, y, sw, sh, { fill: stale ? '#3a1520' : '#2a2350', stroke: stale ? C.coral : C.violet, r: 4, lw: 1 });
        text(ctx, 'k' + k, x + sw / 2, y + sh / 2 - 3, { size: 10.5, color: stale ? C.coral : C.ink });
        ctx.fillStyle = '#ffffff20'; ctx.fillRect(x + 3, y + sh - 6, sw - 6, 3); ctx.fillStyle = C.mint; ctx.fillRect(x + 3, y + sh - 6, (sw - 6) * left, 3);
      }
      // packets
      for (const p of pk) {
        p.t += dt * 1.8;
        const y0 = H * p.y;
        let x, y, c;
        if (p.t < 1) { x = lerp(cliX, cb.x, p.t); y = y0; c = C.blue; }
        else if (p.kind !== 'miss') { const u = Math.min(1, p.t - 1); x = lerp(cb.x, cliX, u); y = y0; c = p.kind === 'stale' ? C.coral : C.mint; if (u >= 1) p.done = true; }
        else { const u = Math.min(1, (p.t - 1) / 1.2); x = lerp(cb.x + cb.w, db.x, u); y = lerp(y0, db.y + db.h / 2, u); c = C.amber; if (u >= 1) p.done = true; }
        dot(ctx, x, y, 3.5, c);
      }
      pk = pk.filter(p => !p.done);
      // stats
      const n = win.length || 1, hits = win.filter(w => w.kind !== 'miss').length, stale = win.filter(w => w.kind === 'stale').length, miss = n - hits;
      const recent = win.filter(w => clock - w.t < 5 && w.kind === 'miss').length / 5;
      const lat = (hits * 2 + miss * 32) / n;
      const hr = win.length ? hits / n * 100 : 0;
      st.set(0, Math.round(hr) + '%', hr > 75 ? 'good' : hr < 40 ? 'bad' : 'warn');
      st.set(1, lat.toFixed(1) + ' ms', lat < 10 ? 'good' : lat > 20 ? 'bad' : 'warn');
      st.set(2, String(stale), stale ? 'bad' : 'good');
      st.set(3, recent.toFixed(1));
    },
    dispose() { s.dispose(); }
  };
});

// ============================================================
// migration: expand / contract, old and new app versions side by side
// ============================================================
const MIG = [
  { t: 'Start', d: 'Table users has one column, name. App v1 reads and writes it. We want separate first_name and last_name.', cols: { name: 'live', first: 'none', last: 'none' }, apps: [['v1', ['name'], ['name']]], rb: ['n/a', '', 'Nothing has changed yet.'] },
  { t: '1 · Expand', d: 'ALTER TABLE users ADD first_name, ADD last_name, both nullable. A metadata-only change on most databases; v1 does not notice.', cols: { name: 'live', first: 'empty', last: 'empty' }, apps: [['v1', ['name'], ['name']]], rb: ['Safe', 'good', 'Drop the new columns. Nothing reads them.'] },
  { t: '2 · Dual write', d: 'Deploy v2: writes name AND first_name/last_name, still reads name. During the rollout v1 and v2 run side by side, both happy.', cols: { name: 'live', first: 'partial', last: 'partial' }, apps: [['v1', ['name'], ['name']], ['v2', ['name'], ['name', 'first', 'last']]], rb: ['Safe', 'good', 'Roll back to v1: name is still written by everyone.'] },
  { t: '3 · Backfill', d: 'A batch job splits name into first/last for old rows, a few thousand at a time, safe to re-run. Check: no row has name but empty first_name.', cols: { name: 'live', first: 'full', last: 'full' }, apps: [['v2', ['name'], ['name', 'first', 'last']]], rb: ['Safe', 'good', 'The new columns just hold extra data.'] },
  { t: '4 · Switch reads', d: 'Deploy v3: reads first_name/last_name, still writes all three. v2 and v3 overlap during rollout without trouble.', cols: { name: 'live', first: 'full', last: 'full' }, apps: [['v2', ['name'], ['name', 'first', 'last']], ['v3', ['first', 'last'], ['name', 'first', 'last']]], rb: ['Safe', 'good', 'Roll back to v2: name is still kept up to date.'] },
  { t: '5 · Stop old writes', d: 'Deploy v4: writes only first_name/last_name. From now on, name goes stale for new and edited users.', cols: { name: 'stale', first: 'full', last: 'full' }, apps: [['v3', ['first', 'last'], ['name', 'first', 'last']], ['v4', ['first', 'last'], ['first', 'last']]], rb: ['To v3 only', 'warn', 'v3 is fine. v1 or v2 would read stale names: do not go back that far.'] },
  { t: '6 · Contract', d: 'After a waiting period and a fresh, restore-tested backup: ALTER TABLE users DROP COLUMN name.', cols: { name: 'gone', first: 'full', last: 'full' }, apps: [['v4', ['first', 'last'], ['first', 'last']]], rb: ['Restore only', 'bad', 'The point of no return. Undoing it means restoring from backup.'] }
];
const SHORTCUT = { t: 'One-step shortcut', d: 'Drop name, add first/last and deploy v4 in one go. During the rolling deploy, old v1 instances still query name and fail.', cols: { name: 'gone', first: 'empty', last: 'empty' }, apps: [['v1', ['name'], ['name'], true], ['v4', ['first', 'last'], ['first', 'last']]], rb: ['Broken', 'bad', 'Old instances error until the rollout ends; rolling back needs a column that no longer exists, and old rows have empty first/last names.'] };
const COLN = { name: 'name', first: 'first_name', last: 'last_name' };
const COLSTATE = { live: ['in use', 'good'], none: ['not yet', ''], empty: ['new, empty', 'warn'], partial: ['new rows only', 'warn'], full: ['complete', 'good'], stale: ['going stale', 'warn'], gone: ['dropped', 'bad'] };

register('migration', root => {
  let i = 0, shortcut = false;
  const ctl = row(root);
  const prev = button(ctl, 'Previous', () => { if (i > 0) { i--; render(); } });
  const nxt = button(ctl, 'Next step', () => { if (i < MIG.length - 1) { i++; render(); } }, { primary: true });
  toggle(ctl, 'Show the one-step shortcut', shortcut, v => { shortcut = v; render(); });
  const view = h('div', { class: 'panel', style: 'display:grid;gap:10px' }); root.append(view);
  const st = stats(root, [['Step', '0 of 6'], ['Roll back?', 'n/a'], ['Errors during deploy', '0']]);
  caption(root, 'What to notice: at every step until the last, both running versions work and you can roll back. The shortcut saves a week of calendar time and costs an outage.');
  function render() {
    const S = shortcut ? SHORTCUT : MIG[i];
    prev.disabled = shortcut || i === 0; nxt.disabled = shortcut || i === MIG.length - 1;
    view.innerHTML = '';
    view.append(h('h4', {}, S.t), h('p', {}, S.d));
    view.append(h('div', { style: 'font-size:13px;color:var(--mute);font-weight:600' }, 'Table users'));
    view.append(h('div', { class: 'chips' }, Object.entries(S.cols).filter(([, v]) => v !== 'none').map(([c, v]) => h('span', { class: 'chip ' + COLSTATE[v][1], style: v === 'gone' ? 'text-decoration:line-through' : '' }, `${COLN[c]}: ${COLSTATE[v][0]}`))));
    view.append(h('div', { style: 'font-size:13px;color:var(--mute);font-weight:600' }, 'App versions running now'));
    for (const [v, reads, writes, broken] of S.apps) {
      view.append(h('div', { style: `display:grid;grid-template-columns:3em minmax(0,1fr);gap:8px;align-items:center;padding:8px 10px;border-radius:10px;background:var(--card);border:1px solid ${broken ? 'var(--bad)' : 'var(--line)'}` }, [
        h('b', { class: broken ? 'bad' : '' }, v),
        h('div', { style: 'font-size:14px' }, [h('div', {}, 'reads: ' + reads.map(c => COLN[c]).join(', ')), h('div', {}, 'writes: ' + writes.map(c => COLN[c]).join(', ')), broken ? h('div', { class: 'bad' }, 'errors: column "name" does not exist') : null])
      ]));
    }
    view.append(h('p', {}, [h('b', { class: S.rb[1] }, 'Rollback: ' + S.rb[0] + '. '), S.rb[2]]));
    st.set(0, shortcut ? 'shortcut' : `${i} of 6`);
    st.set(1, S.rb[0], S.rb[1]);
    st.set(2, shortcut ? 'many' : '0', shortcut ? 'bad' : 'good');
  }
  render();
  return {};
});
