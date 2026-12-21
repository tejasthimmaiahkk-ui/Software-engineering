import { register, stage, hud, row, button, seg, range, toggle, caption, stats, h, C, box, text, line, arrow, dot, rr, rnd, clamp, lerp } from './core.js';

const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs = {}, kids = []) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'text') e.textContent = v;
    else e.setAttribute(k, v);
  }
  for (const k of [].concat(kids)) if (k != null && k !== false) e.append(k);
  return e;
};
const svText = (x, y, str, o = {}) => sv('text', { x, y, 'font-size': o.size || 11, 'font-weight': o.weight || 600, fill: o.fill || C.ink, 'text-anchor': o.anchor || 'middle', 'dominant-baseline': 'middle', 'font-family': 'Inter,system-ui,sans-serif', style: o.style || null, text: str });

// ---------- layers: defense in depth ----------
register('layers', root => {
  const s = stage(root, { ratio: '16/11' });
  const LAY = [['edge', 'Edge', C.blue], ['authn', 'AuthN', C.violet], ['authz', 'AuthZ', C.mint], ['input', 'Input', C.amber], ['crypto', 'Crypto', C.pink], ['logs', 'Logs', '#7dd3fc']];
  const FULL = { edge: 'Edge: WAF and rate limits', authn: 'Authentication (MFA)', authz: 'Authorization (least privilege)', input: 'Input handling (parameterized queries)', crypto: 'Encryption (TLS, at rest)', logs: 'Logging and alerting' };
  const ATT = [
    { n: 'Bot flood', b: ['edge'], det: true },
    { n: 'Password stuffing', b: ['edge', 'authn'], det: true },
    { n: 'IDOR', b: ['authz'], det: true },
    { n: 'SQL injection', b: ['edge', 'input'], det: true },
    { n: 'Sniffing', b: ['crypto'], det: false },
    { n: 'Insider copy', b: ['authz'], det: true }
  ];
  const on = {}; for (const [k] of LAY) on[k] = true;
  const ctl = row(root);
  const tg = LAY.map(([k, l]) => toggle(ctl, l, true, v => { on[k] = v; upd(); }));
  const ctl2 = row(root);
  const preset = ks => { for (const [k] of LAY) on[k] = ks.includes(k); LAY.forEach(([k], i) => tg[i].setAttribute('aria-pressed', String(on[k]))); upd(); };
  button(ctl2, 'All layers on', () => preset(LAY.map(l => l[0])));
  button(ctl2, 'Perimeter only', () => preset(['edge']));
  button(ctl2, 'Everything off', () => preset([]));
  const st = stats(root, [['Blocked', '-'], ['Detected only', '-'], ['Unnoticed breach', '-']]);
  const list = h('div', { class: 'panel', style: 'display:grid;gap:4px;padding:10px 14px' }); root.append(list);
  caption(root, 'What to notice: with every layer on, most attacks are stopped twice over. "Perimeter only" is the old castle-and-moat model: the bot flood bounces, but anything that looks like a normal request walks straight to the data.');
  const outcome = a => {
    for (const [k] of LAY) if (on[k] && a.b.includes(k)) return ['blocked', k];
    if (on.logs && a.det) return ['detected', 'logs'];
    return ['breach', ''];
  };
  function upd() {
    let b = 0, d = 0, x = 0;
    list.replaceChildren(...ATT.map(a => {
      const [o, k] = outcome(a);
      if (o === 'blocked') b++; else if (o === 'detected') d++; else x++;
      const lbl = o === 'blocked' ? 'Stopped by ' + FULL[k] : o === 'detected' ? 'Got in, but logs raised an alarm' : 'Got in, nobody noticed';
      return h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:14.5px' }, [h('b', {}, a.n), h('span', { class: 'chip ' + (o === 'blocked' ? 'good' : o === 'detected' ? 'warn' : 'bad') }, lbl)]);
    }));
    st.set(0, String(b), b === ATT.length ? 'good' : ''); st.set(1, String(d), d ? 'warn' : ''); st.set(2, String(x), x ? 'bad' : 'good');
  }
  upd();
  let dots = [], timer = ATT.map((a, i) => i * 0.37), vault = 0;
  const G = () => {
    const W = s.w, H = s.h, top = 40;
    const wx = i => W * 0.32 + i * (W * 0.5 / 5);
    const lh = (H - top - 8) / ATT.length;
    return { W, H, top, wx, lh, ly: i => top + (i + 0.5) * lh + 6, vx: W * 0.875 };
  };
  return {
    frame(dt) {
      const g = G(), ctx = s.ctx; s.clear();
      timer = timer.map((t, i) => { t -= dt; if (t <= 0) { if (dots.length < 60) dots.push({ lane: i, x: 10, st: 'go', t: 0, det: false }); t += 2.4; } return t; });
      vault = Math.max(0, vault - dt * 1.5);
      const sp = g.W * 0.2;
      for (const d of dots) {
        if (d.st === 'go') {
          const nx = d.x + sp * dt, a = ATT[d.lane];
          for (let i = 0; i < LAY.length; i++) {
            const w = g.wx(i), k = LAY[i][0];
            if (d.x < w && nx >= w) {
              if (on[k] && a.b.includes(k)) { d.st = 'stop'; d.x = w - 7; d.t = 0; d.col = LAY[i][2]; break; }
              if (k === 'logs' && on.logs && a.det) d.det = true;
            }
          }
          if (d.st === 'go') { d.x = nx; if (d.x >= g.vx) { d.st = 'gone'; vault = 1; } }
        } else if (d.st === 'stop') { d.t += dt; if (d.t > 0.9) d.st = 'gone'; }
      }
      dots = dots.filter(d => d.st !== 'gone');
      // lanes
      ATT.forEach((a, i) => {
        const y = g.ly(i);
        text(ctx, a.n, 8, y - 12, { size: 11, color: C.mute, align: 'left', weight: 600 });
        line(ctx, 8, y, g.vx, y, { color: '#ffffff14', dash: [3, 5] });
      });
      // walls
      LAY.forEach(([k, l, c], i) => {
        const x = g.wx(i);
        if (on[k]) { box(ctx, x - 4, g.top - 4, 8, g.H - g.top - 2, { fill: c + '55', stroke: c, r: 3, lw: 1 }); }
        else box(ctx, x - 4, g.top - 4, 8, g.H - g.top - 2, { fill: null, stroke: C.grey, r: 3, lw: 1 });
        text(ctx, l, x, i % 2 ? 27 : 12, { size: 11, color: on[k] ? c : C.grey, weight: 700 });
      });
      box(ctx, g.vx, g.top - 4, g.W - g.vx - 6, g.H - g.top - 2, { fill: vault > 0 ? `rgba(255,107,107,${0.2 + vault * 0.5})` : '#14244a', stroke: vault > 0 ? C.coral : C.line, r: 8 });
      text(ctx, 'Data', g.vx + (g.W - g.vx - 6) / 2, g.top + (g.H - g.top) / 2, { size: 12, color: vault > 0 ? C.ink : C.mute });
      for (const d of dots) {
        const y = g.ly(d.lane);
        if (d.st === 'stop') {
          const r = 4 + d.t * 16; ctx.globalAlpha = Math.max(0, 1 - d.t / 0.9);
          ctx.beginPath(); ctx.arc(d.x, y, r, 0, Math.PI * 2); ctx.strokeStyle = d.col; ctx.lineWidth = 2; ctx.stroke();
          dot(ctx, d.x, y, 4, C.coral); ctx.globalAlpha = 1;
        } else dot(ctx, d.x, y, 4.5, d.det ? C.amber : C.coral);
      }
    },
    dispose() { s.dispose(); }
  };
});

// ---------- stride: threat model diagram ----------
register('stride', root => {
  const LET = { S: 'Spoofing', T: 'Tampering', R: 'Repudiation', I: 'Information disclosure', D: 'Denial of service', E: 'Elevation of privilege' };
  const LDESC = { S: 'Pretending to be someone or something else.', T: 'Changing data or code without permission.', R: 'Doing something and being able to deny it.', I: 'Exposing data to people who should not see it.', D: 'Making the system unavailable.', E: 'Gaining powers you should not have.' };
  const E = {
    app: { name: 'Mobile app', where: 'Runs on the user\'s phone: you do not control it.', th: [
      ['S', 'A cloned or modified app calls your API pretending to be yours.', 'Authenticate users, not apps; never trust the client; use app attestation where it matters.'],
      ['T', 'User edits requests: price, quantity, another user\'s ID.', 'Re-check everything on the server; compute prices server-side.'],
      ['I', 'Tokens or personal data stored in plain files on the phone.', 'Use the OS keystore; store as little as possible.'],
      ['E', 'Hidden admin features shipped inside the app.', 'All authorization on the server; no secrets or admin paths in the app.']] },
    admin: { name: 'Admin panel', where: 'Staff browsers on the internet, with powerful rights.', th: [
      ['S', 'A phished staff password opens the admin panel.', 'SSO with phishing-resistant MFA (security keys or passkeys).'],
      ['R', 'An admin issues refunds and later denies it.', 'Tamper-resistant audit log of every admin action.'],
      ['I', 'Admin panel reachable by anyone on the internet.', 'Put it behind SSO plus VPN or an IP allow-list.'],
      ['E', 'Every staff member can do everything.', 'Roles, two-person approval for bulk exports and deletes.']] },
    api: { name: 'API', where: 'Your code, behind the first trust boundary. Everything arriving here is untrusted.', th: [
      ['S', 'Requests carrying stolen or forged tokens.', 'Check token signature, expiry and audience; short-lived tokens.'],
      ['T', 'Mass assignment: the client sends role=admin in a profile update.', 'Allow-list the fields each endpoint may change.'],
      ['R', 'No record of who changed what, so disputes cannot be settled.', 'Audit log with user, action, object and time.'],
      ['I', 'Verbose errors leak stack traces and internals.', 'Generic errors to clients, details only in logs.'],
      ['D', 'An expensive search endpoint is flooded.', 'Rate limits per user and IP, page size limits, timeouts.'],
      ['E', 'IDOR: user 7 reads order 124, which belongs to user 9.', 'Ownership check on every object, in one policy layer.']] },
    db: { name: 'Database', where: 'Inside your cloud. Holds the crown jewels.', th: [
      ['T', 'SQL injection changes or deletes rows.', 'Parameterized queries; the app account cannot drop tables.'],
      ['R', 'Staff edit production data directly, leaving no trace.', 'Log and review all direct production access.'],
      ['I', 'A snapshot left public, or a stolen disk.', 'Encryption at rest, private network only, restricted backups.'],
      ['E', 'The app connects as a database superuser.', 'A least-privilege database user per service.']] },
    pay: { name: 'Payment provider', where: 'A third party across a trust boundary. You cannot see inside.', th: [
      ['I', 'Card numbers flowing through your servers drags you into strict compliance.', 'Use the provider\'s hosted payment fields so cards never touch you.'],
      ['D', 'The provider has an outage and checkout stops.', 'Timeouts, retries with idempotency keys, clear status to the user.']] },
    f1: { name: 'Flow 1: app to API', where: 'Crosses the internet trust boundary.', th: [
      ['T', 'Traffic altered on hostile public wifi.', 'TLS on every connection.'],
      ['I', 'Traffic read on public wifi.', 'TLS; consider certificate pinning for high-value apps.'],
      ['S', 'Captured requests replayed later.', 'Short-lived tokens; idempotency keys or nonces on writes.'],
      ['D', 'Bot traffic floods the API.', 'Edge rate limiting and bot protection.']] },
    f2: { name: 'Flow 2: admin to API', where: 'Crosses the internet trust boundary with high privilege.', th: [
      ['S', 'Session cookie stolen and reused.', 'Secure, HttpOnly, SameSite cookies and short admin sessions.'],
      ['E', 'Admin endpoints exposed on the public API.', 'A separate admin API with strict role checks.']] },
    f3: { name: 'Flow 3: API to database', where: 'Inside your cloud, but zero trust still applies.', th: [
      ['I', 'Unencrypted connection inside the network is sniffed.', 'TLS between services, even internally.'],
      ['T', 'Injected SQL rides along with legitimate queries.', 'Parameterized queries only.']] },
    f4: { name: 'Flow 4: API to payment provider', where: 'Leaves your boundary for a third party.', th: [
      ['I', 'The provider API key leaks from code or logs.', 'Secrets manager, restricted keys, rotation.'],
      ['T', 'The amount is taken from the client request.', 'Compute the amount on the server from the stored order.']] },
    f5: { name: 'Flow 5: payment webhook', where: 'The provider calls you back. Anyone on the internet can call this URL.', th: [
      ['S', 'An attacker posts a fake "payment succeeded" to your webhook.', 'Verify the provider\'s signature on every webhook; check the amount against the order.'],
      ['T', 'An old webhook is replayed to ship a second order.', 'Check timestamps and event IDs; process each event once.'],
      ['R', 'A dispute about whether a payment happened.', 'Store the signed event as evidence.']] }
  };
  let selK = 'f5', letter = '';
  const box2 = h('div', { style: 'background:var(--stage);border-radius:16px;padding:6px' });
  root.append(box2);
  const ctl = row(root);
  const sg = seg(ctl, [['', 'All'], ...Object.keys(LET).map(k => [k, k])], '', v => { letter = v; draw(); });
  void sg;
  const st = stats(root, [['Threats here', '-'], ['STRIDE letters', '-']]);
  const panel = h('div', { class: 'panel' }); root.append(panel);
  caption(root, 'Tap a component or a numbered flow. Tap a letter to see where that kind of threat lives. Notice how many threats sit on flows that cross a dashed trust boundary.');
  const NODES = { app: [14, 46, 92, 38], admin: [14, 178, 92, 38], api: [146, 104, 96, 40], db: [146, 192, 96, 38], pay: [280, 104, 70, 40] };
  const FLOWS = { f1: [106, 72, 146, 114], f2: [106, 190, 146, 136], f3: [194, 144, 194, 192], f4: [242, 116, 280, 116], f5: [280, 134, 242, 134] };
  const has = (k, L) => E[k].th.some(t => t[0] === L);
  function draw() {
    const svg = sv('svg', { viewBox: '0 0 360 250', style: 'width:100%;height:auto;display:block', role: 'img', 'aria-label': 'Data flow diagram with trust boundaries' });
    const zone = (x, w, label) => { svg.append(sv('rect', { x, y: 18, width: w, height: 226, rx: 10, fill: 'none', stroke: C.grey, 'stroke-dasharray': '5 4' })); svg.append(svText(x + 6, 10, label, { anchor: 'start', fill: C.mute, size: 12 })); };
    zone(4, 112, 'Internet'); zone(126, 136, 'Your cloud'); zone(270, 86, 'Third party');
    for (const [k, [x1, y1, x2, y2]] of Object.entries(FLOWS)) {
      const hot = k === selK || (letter && has(k, letter));
      const col = hot ? C.amber : C.mute;
      const g = sv('g', { style: 'cursor:pointer', onclick: () => { selK = k; letter = ''; sg.set(''); draw(); } });
      g.append(sv('line', { x1, y1, x2, y2, stroke: 'transparent', 'stroke-width': 16 }));
      g.append(sv('line', { x1, y1, x2, y2, stroke: col, 'stroke-width': hot ? 2.5 : 1.5 }));
      const a = Math.atan2(y2 - y1, x2 - x1), hd = 7;
      g.append(sv('polygon', { points: `${x2},${y2} ${x2 - hd * Math.cos(a - 0.45)},${y2 - hd * Math.sin(a - 0.45)} ${x2 - hd * Math.cos(a + 0.45)},${y2 - hd * Math.sin(a + 0.45)}`, fill: col }));
      const mx = (x1 + x2) / 2 + (k === 'f4' ? 0 : k === 'f5' ? 0 : 0), my = (y1 + y2) / 2 + (k === 'f4' ? -10 : k === 'f5' ? 10 : 0);
      g.append(sv('circle', { cx: mx, cy: my, r: 9, fill: hot ? C.amber : '#14244a', stroke: col, 'stroke-width': 1.5 }));
      g.append(svText(mx, my + 0.5, k.slice(1), { size: 12, fill: hot ? '#1a1200' : C.ink, weight: 700 }));
      svg.append(g);
    }
    for (const [k, [x, y, w, hh]] of Object.entries(NODES)) {
      const hot = k === selK || (letter && has(k, letter));
      const g = sv('g', { style: 'cursor:pointer', onclick: () => { selK = k; letter = ''; sg.set(''); draw(); } });
      g.append(sv('rect', { x, y, width: w, height: hh, rx: 8, fill: hot ? '#4a3510' : '#14244a', stroke: hot ? C.amber : C.line, 'stroke-width': hot ? 2.2 : 1.5 }));
      const parts = k === 'pay' ? ['Payment', 'provider'] : [E[k].name];
      parts.forEach((p, i) => g.append(svText(x + w / 2, y + hh / 2 + (parts.length > 1 ? (i - 0.5) * 14 : 0), p, { size: 13, fill: C.ink })));
      svg.append(g);
    }
    box2.replaceChildren(svg);
    if (letter) {
      const items = [];
      for (const k of Object.keys(E)) for (const t of E[k].th) if (t[0] === letter) items.push([E[k].name, t]);
      st.set(0, String(items.length)); st.set(1, letter);
      panel.replaceChildren(h('h4', {}, `${letter}: ${LET[letter]}`), h('p', {}, LDESC[letter]),
        ...items.map(([n, t]) => h('p', { style: 'font-size:15px' }, [h('b', {}, n + ': '), t[1], ' ', h('span', { class: 'good' }, 'Fix: ' + t[2])])));
    } else {
      const e = E[selK];
      const ls = [...new Set(e.th.map(t => t[0]))].join(' ');
      st.set(0, String(e.th.length), e.th.length > 3 ? 'warn' : ''); st.set(1, ls);
      panel.replaceChildren(h('h4', {}, e.name), h('p', { class: 'caption' }, e.where),
        ...e.th.map(t => h('p', { style: 'font-size:15px' }, [h('span', { class: 'chip warn', style: 'margin-right:6px' }, t[0] + ' ' + LET[t[0]]), t[1], ' ', h('span', { class: 'good' }, 'Fix: ' + t[2])])));
    }
  }
  draw();
  return {};
});

// ---------- oauth: authorization code + PKCE step-through, plus IDOR ----------
register('oauth', root => {
  const ACT = ['User', 'App', 'Auth server', 'API'];
  const AX = [45, 135, 225, 315];
  const STEPS = [
    [1, 1, 'make verifier + challenge', 'App prepares a secret', 'The app creates a random secret, the code_verifier, and sends only its hash, the code_challenge, in the next step. This is PKCE (proof key for code exchange). It also creates a random state value to match the reply later.', 'Steal the authorization code later. PKCE makes a stolen code useless without the verifier, which never leaves the app.'],
    [1, 2, '/authorize + challenge', 'Redirect to the authorization server', 'The browser is sent to the authorization server with the client ID, the redirect address, the scopes asked for (what access), the state and the code_challenge.', 'Change the redirect address to one they control. The server must accept only exactly pre-registered redirect addresses.'],
    [0, 2, 'sign in + consent', 'User signs in there, not in the app', 'The user signs in on the authorization server\'s own page (with MFA) and approves the scopes. The app never sees the password.', 'A look-alike phishing page. Passkeys and checking the real domain defeat this; apps should open the system browser, not an embedded web view.'],
    [2, 1, 'code + state', 'Redirect back with a short-lived code', 'The server redirects back to the app with a one-time authorization code that expires in about a minute, plus the same state value.', 'Inject their own code into the victim\'s session (login CSRF). The app rejects replies whose state does not match the one it created.'],
    [1, 2, '/token: code + verifier', 'Exchange the code for tokens', 'The app sends the code and the original code_verifier to the token endpoint over TLS, directly, not through the browser.', 'Replay an intercepted code. Without the matching verifier the exchange fails, and each code works only once.'],
    [2, 1, 'access + ID token', 'Tokens issued', 'The server checks that the hash of the verifier equals the challenge, then returns a short-lived access token, an ID token saying who the user is (OpenID Connect), and often a refresh token.', 'Steal tokens from storage or logs. Keep them out of logs and URLs, store them securely, keep access tokens short-lived.'],
    [1, 3, 'GET /orders + token', 'Call the API', 'The app calls the API with the header Authorization: Bearer followed by the access token.', 'Use a token issued for a different API, or one that has expired. The API must check audience and expiry, not just the signature.'],
    [3, 1, 'data (after checks)', 'API authorizes, then answers', 'The API validates the token (signature, expiry, audience, scopes) and then checks that this user may see these particular orders. Authentication got us here; authorization decides the answer.', 'Change an ID in the URL to read someone else\'s data (IDOR). The token proves who you are, not what you own. Try it below.']
  ];
  let i = 0;
  const wrap = h('div', { style: 'background:var(--stage);border-radius:16px;padding:6px' }); root.append(wrap);
  const ctl = row(root);
  const back = button(ctl, 'Back', () => { i = Math.max(0, i - 1); draw(); });
  const next = button(ctl, 'Next step', () => { i = Math.min(STEPS.length - 1, i + 1); draw(); }, { primary: true });
  button(ctl, 'Restart', () => { i = 0; draw(); });
  const panel = h('div', { class: 'panel' }); root.append(panel);
  function draw() {
    const H = 60 + STEPS.length * 27;
    const svg = sv('svg', { viewBox: `0 0 360 ${H}`, style: 'width:100%;height:auto;display:block', role: 'img', 'aria-label': 'Authorization code flow with PKCE' });
    ACT.forEach((a, k) => {
      svg.append(sv('line', { x1: AX[k], y1: 36, x2: AX[k], y2: H - 6, stroke: C.line, 'stroke-dasharray': '3 4' }));
      svg.append(sv('rect', { x: AX[k] - 40, y: 8, width: 80, height: 26, rx: 7, fill: '#1a2c58', stroke: C.violet }));
      svg.append(svText(AX[k], 21, a, { size: 13 }));
    });
    STEPS.forEach(([f, t, lab], k) => {
      if (k > i) return;
      const y = 56 + k * 27, cur = k === i, col = cur ? C.amber : C.mute;
      if (f === t) {
        const x = AX[f];
        svg.append(sv('path', { d: `M${x} ${y - 6} h18 v12 h-14`, fill: 'none', stroke: col, 'stroke-width': cur ? 2 : 1.3 }));
        svg.append(sv('polygon', { points: `${x + 2},${y + 6} ${x + 8},${y + 2} ${x + 8},${y + 10}`, fill: col }));
        svg.append(svText(x + 24, y, `${k + 1}. ${lab}`, { anchor: 'start', size: 12, fill: cur ? C.amber : C.ink }));
      } else {
        const x1 = AX[f], x2 = AX[t], dir = Math.sign(x2 - x1);
        svg.append(sv('line', { x1, y1: y + 5, x2: x2 - dir * 2, y2: y + 5, stroke: col, 'stroke-width': cur ? 2 : 1.3 }));
        svg.append(sv('polygon', { points: `${x2},${y + 5} ${x2 - dir * 7},${y + 1} ${x2 - dir * 7},${y + 9}`, fill: col }));
        svg.append(svText((x1 + x2) / 2, y - 4, `${k + 1}. ${lab}`, { size: 12, fill: cur ? C.amber : C.ink }));
      }
    });
    wrap.replaceChildren(svg);
    const s = STEPS[i];
    panel.replaceChildren(h('h4', {}, `Step ${i + 1} of ${STEPS.length}: ${s[3]}`), h('p', {}, s[4]), h('p', { class: 'bad' }, [h('b', {}, 'An attacker would try: '), s[5]]));
    back.disabled = i === 0; next.disabled = i === STEPS.length - 1;
  }
  draw();
  // IDOR mini example
  const ORD = {
    123: { id: 123, customer: 7, item: 'Blue kurta', total: 1499, ship_to: 'Asha, Koramangala' },
    124: { id: 124, customer: 9, item: 'Headphones', total: 3299, ship_to: 'Ravi, Indiranagar' },
    125: { id: 125, customer: 4, item: 'Desk lamp', total: 899, ship_to: 'Meera, Jayanagar' },
    126: { id: 126, customer: 7, item: 'Notebook set', total: 249, ship_to: 'Asha, Koramangala' }
  };
  let oid = 123, check = false;
  const ip = h('div', { class: 'panel' });
  ip.append(h('h4', {}, 'Try it: an IDOR bug'), h('p', { class: 'caption' }, 'You are logged in as customer 7 with a valid token. Your order is 123.'));
  const url = h('code', { style: 'display:block;font-size:14px;margin:8px 0' });
  const out = h('pre', { style: 'background:var(--stage);color:#d4e0f7;border-radius:10px;padding:10px 12px;font:12.5px/1.5 "JetBrains Mono",monospace;white-space:pre-wrap;margin:6px 0' });
  const verdict = h('p', { style: 'margin:4px 0 0;font-weight:600' });
  ip.append(url, out, verdict); root.append(ip);
  const c2 = row(root);
  button(c2, 'My order 123', () => { oid = 123; req(); });
  button(c2, 'Change URL to next ID', () => { oid = oid >= 126 ? 123 : oid + 1; req(); });
  toggle(c2, 'Server checks ownership', false, v => { check = v; req(); });
  caption(root, 'What to notice: the token is valid in every case. Only the ownership check on the server stops customer 7 walking through everyone\'s orders.');
  function req() {
    const o = ORD[oid];
    url.textContent = `GET /api/orders/${oid}   Authorization: Bearer (customer 7)`;
    if (o.customer === 7) { out.textContent = JSON.stringify(o, null, 1); verdict.textContent = 'Your own order: allowed, correctly.'; verdict.className = 'good'; }
    else if (check) { out.textContent = '403 Forbidden\n{ "error": "not your order" }'; verdict.textContent = 'Blocked: the server checked that order ' + oid + ' belongs to customer ' + o.customer + ', not 7.'; verdict.className = 'good'; }
    else { out.textContent = JSON.stringify(o, null, 1); verdict.textContent = 'Leak: another customer\'s order and address. A script could loop through every ID.'; verdict.className = 'bad'; }
  }
  req();
  return {};
});

// ---------- hash: brute-force time estimates ----------
register('hash', root => {
  const SETS = [[10, 'Digits'], [26, 'a to z'], [62, 'Letters + digits'], [95, 'All symbols']];
  const HASH = [['md5', 'MD5 (fast)', 1.5e11], ['sha', 'SHA-256 (fast)', 2e10], ['b10', 'bcrypt cost 10', 6e3], ['b12', 'bcrypt cost 12', 1.5e3], ['argon', 'Argon2id', 2e2]];
  const ATK = [[1, '1 GPU'], [8, '8 GPUs'], [1000, '1,000 GPUs']];
  let len = 10, cs = 62, hs = 'sha', atk = 1;
  const c1 = row(root);
  range(c1, 'Length', { min: 4, max: 24, value: 10, fmt: v => Math.round(+v || 4) + ' characters' }, v => { len = clamp(Math.round(+v || 4), 4, 24); upd(); });
  const c2 = row(root); seg(c2, SETS.map(([n, l]) => [n, l]), 62, v => { cs = v; upd(); });
  const c3 = row(root); seg(c3, HASH.map(([k, l]) => [k, l]), 'sha', v => { hs = v; upd(); });
  const c4 = row(root); seg(c4, ATK.map(([n, l]) => [n, l]), 1, v => { atk = v; upd(); });
  const st = stats(root, [['Possible passwords', '-'], ['Guesses per second', '-'], ['Average time to crack', '-']]);
  // log scale bar
  const LO = -3, HI = 20;
  const bar = h('div', { style: 'position:relative;height:34px;border-radius:10px;margin:26px 0 44px;background:linear-gradient(90deg,var(--bad),var(--sun) 40%,var(--aqua) 70%)' });
  const MARKS = [[0, '1 s'], [3.556, '1 h'], [4.937, '1 day'], [7.499, '1 yr'], [10.499, '1k yr'], [17.64, 'universe']];
  MARKS.forEach(([v, l], mi) => {
    const p = (v - LO) / (HI - LO) * 100;
    bar.append(h('div', { style: `position:absolute;left:${p}%;top:0;bottom:0;width:1px;background:#0006` }));
    bar.append(h('span', { style: `position:absolute;left:${p}%;top:${mi % 2 ? 54 : 38}px;transform:translateX(-50%);font-size:12px;color:var(--mute);white-space:nowrap` }, l));
  });
  const pin = h('div', { style: 'position:absolute;top:-10px;width:4px;height:54px;border-radius:2px;background:var(--ink);transform:translateX(-50%);transition:left .4s' });
  const pinL = h('span', { style: 'position:absolute;top:-24px;transform:translateX(-50%);font-size:12px;font-weight:700;color:var(--ink);white-space:nowrap;transition:left .4s' }, 'brute force');
  bar.append(pin, pinL); root.append(bar);
  const dict = h('p', { class: 'panel', style: 'margin:0;font-size:15px' }); root.append(dict);
  caption(root, 'Rough illustrations only: guess rates vary by hardware and settings, and grow every year. What matters is the orders of magnitude between fast and slow hashes, and how much length buys.');
  const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  const pow10 = L => '10' + String(Math.floor(L)).split('').map(c => SUP[c] || c).join('');
  const big = L => L < 6 ? Math.round(Math.pow(10, L)).toLocaleString('en-US') : `about ${pow10(L)}`;
  const human = L => {
    if (L < 0) return 'under a second';
    const sec = Math.pow(10, L);
    if (sec < 60) return Math.round(sec) + ' seconds';
    if (sec < 3600) return Math.round(sec / 60) + ' minutes';
    if (sec < 86400) return Math.round(sec / 3600) + ' hours';
    if (sec < 31557600) return Math.round(sec / 86400) + ' days';
    const yL = L - Math.log10(31557600), y = Math.pow(10, yL);
    if (y < 1000) return Math.round(y) + ' years';
    if (y < 1e6) return Math.round(y / 1e3) + ' thousand years';
    if (y < 1e9) return Math.round(y / 1e6) + ' million years';
    if (y < 1e12) return Math.round(y / 1e9) + ' billion years';
    return pow10(yL) + ' years';
  };
  function upd() {
    const rate = HASH.find(x => x[0] === hs)[2] * atk, rL = Math.log10(rate);
    const kL = len * Math.log10(cs), tL = kL - Math.log10(2) - rL;
    st.set(0, big(kL));
    st.set(1, big(rL), rL > 8 ? 'bad' : rL > 5 ? 'warn' : 'good');
    st.set(2, human(tL), tL < 5 ? 'bad' : tL < 7.5 ? 'warn' : 'good');
    const p = clamp((tL - LO) / (HI - LO), 0, 1) * 100;
    pin.style.left = p + '%'; pinL.style.left = clamp(p, 8, 92) + '%';
    const dL = 9 - rL; // a billion-guess list of leaked and common passwords
    const fast = hs === 'md5' || hs === 'sha';
    dict.textContent = `But people rarely pick random passwords. If yours is in leaked lists or follows a common pattern, a list of about a billion guesses finds it in ${human(dL)}.` + (fast ? ' With a fast, unsalted hash, precomputed tables crack common passwords almost instantly.' : ' A slow, salted hash makes the attacker pay that price for every single account.');
  }
  upd();
  return {};
});

// ---------- sqli: string concatenation vs parameterized query ----------
register('sqli', root => {
  const USERS = [{ name: 'admin', password: 's3cret!' }, { name: 'asha', password: 'mango42' }];
  const form = h('div', { class: 'panel', style: 'display:grid;gap:8px' });
  const uIn = h('input', { type: 'text', value: 'admin', 'aria-label': 'Username', autocomplete: 'off', spellcheck: 'false' });
  const pIn = h('input', { type: 'text', value: "' OR '1'='1", 'aria-label': 'Password', autocomplete: 'off', spellcheck: 'false' });
  form.append(h('h4', {}, 'A pretend login form'), h('label', { class: 'rng' }, [h('span', { style: 'min-width:5.5em' }, 'Username'), uIn]), h('label', { class: 'rng' }, [h('span', { style: 'min-width:5.5em' }, 'Password'), pIn]));
  root.append(form);
  const ctl = row(root);
  const PRE = [['Normal login', 'asha', 'mango42'], ["' OR '1'='1", 'admin', "' OR '1'='1"], ["admin'--", "admin'--", 'anything'], ['Drop table', "x'; DROP TABLE users;--", ''], ['Stray quote', "o'brien", 'pw']];
  for (const [l, u, p] of PRE) button(ctl, l, () => { uIn.value = u; pIn.value = p; upd(); });
  uIn.addEventListener('input', () => upd()); pIn.addEventListener('input', () => upd());
  const cols = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px' });
  const mk = title => { const p = h('div', { class: 'panel' }); const q = h('pre', { style: 'background:var(--stage);color:#d4e0f7;border-radius:10px;padding:10px 12px;font:12.5px/1.55 "JetBrains Mono",monospace;white-space:pre-wrap;word-break:break-all;margin:6px 0' }); const r = h('p', { style: 'margin:6px 0 0;font-weight:600' }); p.append(h('h4', {}, title), q, r); cols.append(p); return { q, r }; };
  const A = mk('String concatenation'), B = mk('Parameterized query');
  root.append(cols);
  caption(root, 'Pure simulation: nothing is sent anywhere. Amber is your input treated as data; red is input that escaped its quotes and became SQL code. (Real apps compare password hashes, not plain passwords; this is simplified to show the injection.)');
  const SQL1 = "SELECT * FROM users WHERE name = '", SQL2 = "' AND password = '", SQL3 = "'";
  // split one input into the part still inside the string literal and the part that escaped
  const split = v => { for (let i = 0; i < v.length; i++) if (v[i] === "'") { if (v[i + 1] === "'") { i++; continue; } return [v.slice(0, i), v.slice(i)]; } return [v, '']; };
  const span = (t, col) => h('span', { style: `color:${col};font-weight:700` }, t);
  function tokenize(sql) {
    const t = []; let i = 0;
    while (i < sql.length) {
      const c = sql[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '-' && sql[i + 1] === '-') break;
      if (c === "'") { let j = i + 1, v = ''; for (;;) { if (j >= sql.length) return { err: 'unterminated quoted string' }; if (sql[j] === "'") { if (sql[j + 1] === "'") { v += "'"; j += 2; continue; } break; } v += sql[j++]; } t.push(['str', v]); i = j + 1; continue; }
      if (/[0-9]/.test(c)) { let j = i; while (j < sql.length && /[0-9]/.test(sql[j])) j++; t.push(['num', sql.slice(i, j)]); i = j; continue; }
      if (/[A-Za-z_*]/.test(c)) { let j = i; while (j < sql.length && /[A-Za-z_0-9*]/.test(sql[j])) j++; t.push(['id', sql.slice(i, j).toLowerCase()]); i = j; continue; }
      if ('=;()'.includes(c)) { t.push(['op', c]); i++; continue; }
      return { err: `syntax error near "${sql.slice(i, i + 8)}"` };
    }
    return { t };
  }
  function run(sql) {
    const tk = tokenize(sql); if (tk.err) return { err: tk.err };
    const stmts = [[]]; for (const x of tk.t) { if (x[0] === 'op' && x[1] === ';') stmts.push([]); else stmts[stmts.length - 1].push(x); }
    const s0 = stmts[0]; let p = 0;
    const want = (k, v) => { const x = s0[p]; if (!x || x[0] !== k || (v && x[1] !== v)) throw new Error('syntax error near "' + (x ? x[1] : 'end') + '"'); p++; };
    try {
      want('id', 'select'); want('id', '*'); want('id', 'from'); want('id', 'users'); want('id', 'where');
      const operand = () => { const x = s0[p++]; if (!x) throw new Error('syntax error at end of query'); if (x[0] === 'op' && x[1] === '(') { const e = orE(); want('op', ')'); return e; } if (x[0] === 'str' || x[0] === 'num') return () => x[1]; if (x[0] === 'id' && (x[1] === 'name' || x[1] === 'password')) return r => r[x[1]]; throw new Error('syntax error near "' + x[1] + '"'); };
      const cmp = () => { const a = operand(); const x = s0[p]; if (x && x[0] === 'op' && x[1] === '=') { p++; const b = operand(); return r => String(a(r)) === String(b(r)); } return r => { const v = a(r); return v !== '' && v !== '0'; }; };
      const andE = () => { let l = cmp(); while (s0[p] && s0[p][0] === 'id' && s0[p][1] === 'and') { p++; const a = l, b = cmp(); l = r => a(r) && b(r); } return l; };
      const orE = () => { let l = andE(); while (s0[p] && s0[p][0] === 'id' && s0[p][1] === 'or') { p++; const a = l, b = andE(); l = r => a(r) || b(r); } return l; };
      const where = orE(); if (p < s0.length) throw new Error('syntax error near "' + s0[p][1] + '"');
      const rows = USERS.filter(r => where(r));
      const dropped = stmts.slice(1).some(st => st.length >= 3 && st[0][1] === 'drop' && st[1][1] === 'table' && st[2][1] === 'users');
      return { rows, dropped };
    } catch (e) { return { err: e.message }; }
  }
  function upd() {
    const u = uIn.value, pw = pIn.value;
    const [ua, ub] = split(u), [pa, pb] = split(pw);
    A.q.replaceChildren(SQL1, span(ua, C.amber), span(ub, C.coral), SQL2, span(pa, C.amber), span(pb, C.coral), SQL3);
    const legit = USERS.filter(r => r.name === u && r.password === pw);
    const res = run(SQL1 + u + SQL2 + pw + SQL3);
    if (res.err) { A.r.textContent = `Database error shown to the user: ${res.err}. Error messages like this help attackers map your query.`; A.r.className = 'warn'; }
    else if (res.dropped) { A.r.textContent = 'The users table was deleted. Some drivers refuse multiple statements, but never rely on that.'; A.r.className = 'bad'; }
    else if (res.rows.length && !legit.length) { A.r.textContent = `Injection: logged in as ${res.rows[0].name} without the right password.`; A.r.className = 'bad'; }
    else if (res.rows.length) { A.r.textContent = `Logged in as ${res.rows[0].name}. Correct, but only because nobody attacked.`; A.r.className = 'good'; }
    else { A.r.textContent = 'Wrong name or password.'; A.r.className = ''; }
    B.q.replaceChildren('SELECT * FROM users WHERE name = ? AND password = ?\n', h('span', { style: `color:${C.mute}` }, 'params: '), span(JSON.stringify([u, pw]), C.amber));
    if (legit.length) { B.r.textContent = `Logged in as ${legit[0].name}.`; B.r.className = 'good'; }
    else { B.r.textContent = (ub || pb) ? 'Wrong name or password. The quotes were just characters in a value; they never became SQL.' : 'Wrong name or password.'; B.r.className = (ub || pb) ? 'good' : ''; }
  }
  upd();
  return {};
});

// ---------- deps: a vulnerability deep in the dependency tree ----------
register('deps', root => {
  const s = stage(root, { ratio: '16/10' });
  const N = {
    A1: ['shop-web', 'app', 0], A2: ['admin', 'app', 0], A3: ['mobile-api', 'app', 0],
    D1: ['ui-kit', '4.2.0', 1], D2: ['http-client', '2.8.1', 1], D3: ['auth-lib', '1.9.0', 1], D4: ['logger', '3.0.2', 1],
    T1: ['req-core', '5.1.0', 2], T2: ['fmt-util', '0.9.3', 2], T3: ['yaml-lite', '0.4.0', 2],
    X: ['tiny-parser', '1.2.0', 3]
  };
  const EDGES = [['A1', 'D1'], ['A1', 'D2'], ['A1', 'D4'], ['A2', 'D1'], ['A2', 'D4'], ['A3', 'D2'], ['A3', 'D3'], ['D1', 'T2'], ['D2', 'T1'], ['D3', 'T1'], ['D3', 'T3'], ['D4', 'T2'], ['T1', 'X'], ['T3', 'X']];
  const STEPS = [
    ['Normal day', 'Three apps, eleven packages. Nobody has heard of tiny-parser; it arrived as a dependency of a dependency.'],
    ['A CVE is published for tiny-parser 1.2.0', 'A critical vulnerability is announced. The red spreads upward: every app that includes it, by any path, is exposed.'],
    ['tiny-parser 1.2.1 fixes it', 'The maintainer ships a fix. req-core quickly releases a version that accepts 1.2.1. yaml-lite is unmaintained and still pins 1.2.0.'],
    ['Teams update their lockfiles', 'shop-web upgrades http-client and is clean. mobile-api is still exposed through auth-lib, then yaml-lite, which nobody maintains.'],
    ['mobile-api adds an override', 'mobile-api forces tiny-parser 1.2.1 for every path (an override or resolution in the package manager) and runs its tests. Clean. Next: plan to replace yaml-lite.']
  ];
  let step = 0, sbom = true, anim = 0;
  const panel = h('div', { class: 'panel' }); root.append(panel);
  const ctl = row(root);
  const back = button(ctl, 'Back', () => go(step - 1));
  const next = button(ctl, 'Next step', () => go(step + 1), { primary: true });
  toggle(ctl, 'SBOM available', true, v => { sbom = v; upd(); });
  const st = stats(root, [['Apps affected', '-'], ['Vulnerable paths', '-'], ['Time to know exposure', '-']]);
  caption(root, 'What to notice: none of the apps chose tiny-parser, and the fix needed two other projects to move first. An SBOM answers "which of our apps contain it?" without searching every repository by hand.');
  const fixedEdge = (a, b) => b !== 'X' ? true : (a === 'T1' ? step >= 3 : step >= 4);
  function vulnSet() {
    const v = new Set(); if (step < 1) return v;
    let changed = true; const inX = step >= 4 ? false : true;
    if (inX) v.add('X');
    while (changed) { changed = false; for (const [a, b] of EDGES) if (!v.has(a) && v.has(b) && !(b === 'X' && fixedEdge(a, b))) { v.add(a); changed = true; } }
    return v;
  }
  function paths(v) { let n = 0; const walk = k => { if (k === 'X') { n++; return; } for (const [a, b] of EDGES) if (a === k && v.has(b) && !(b === 'X' && fixedEdge(a, b))) walk(b); }; for (const k of ['A1', 'A2', 'A3']) if (v.has(k)) walk(k); return n; }
  const depthFromX = { X: 0, T1: 1, T3: 1, D2: 2, D3: 2, A1: 3, A3: 3 };
  function go(n) { step = clamp(n, 0, STEPS.length - 1); anim = 0; upd(); }
  function upd() {
    const v = vulnSet(), apps = ['A1', 'A2', 'A3'].filter(k => v.has(k)).length;
    panel.replaceChildren(h('h4', {}, `Step ${step + 1} of ${STEPS.length}: ${STEPS[step][0]}`), h('p', {}, STEPS[step][1]));
    st.set(0, step < 1 ? 'none known' : `${apps} of 3`, apps ? 'bad' : 'good');
    st.set(1, String(paths(v)), paths(v) ? 'bad' : 'good');
    st.set(2, step < 1 ? '-' : sbom ? 'minutes' : 'days', sbom ? 'good' : 'bad');
    back.disabled = step === 0; next.disabled = step === STEPS.length - 1;
  }
  upd();
  return {
    frame(dt) {
      anim += dt;
      const ctx = s.ctx, W = s.w, H = s.h; s.clear();
      const v = vulnSet();
      const layers = [['A1', 'A2', 'A3'], ['D1', 'D2', 'D3', 'D4'], ['T1', 'T2', 'T3'], ['X']];
      const nh = 36, ys = [0.13, 0.38, 0.63, 0.87].map(f => H * f);
      const pos = {};
      layers.forEach((L, li) => L.forEach((k, i) => { const bw = Math.min(118, W / L.length - 10); pos[k] = { x: W * (i + 0.5) / L.length, y: ys[li], w: bw }; }));
      const red = k => v.has(k) && (step !== 1 || anim > (depthFromX[k] || 0) * 0.45);
      for (const [a, b] of EDGES) {
        const p = pos[a], q = pos[b];
        const bad = red(a) && red(b) && !(b === 'X' && fixedEdge(a, b));
        const ovr = step >= 4 && a === 'T3' && b === 'X';
        line(ctx, p.x, p.y + nh / 2, q.x, q.y - nh / 2, { color: bad ? C.coral : ovr ? C.amber : '#2f4a7d', lw: bad ? 2.2 : 1.4, dash: ovr ? [5, 4] : null });
      }
      for (const [k, [name, ver]] of Object.entries(N)) {
        const p = pos[k], isRed = red(k);
        let stroke = k[0] === 'A' ? C.blue : C.line, fill = '#14244a', sub = ver === 'app' ? 'your app' : ver;
        if (step >= 1 && !isRed && k[0] === 'A') stroke = C.mint;
        if (isRed) { stroke = C.coral; fill = '#3a1520'; }
        if (k === 'X') { if (step === 3) { stroke = C.amber; fill = '#4a3510'; sub = '1.2.0 and 1.2.1'; } else if (step >= 4) { stroke = C.mint; sub = '1.2.1 everywhere'; } else if (step === 2) sub = '1.2.0 (1.2.1 out)'; }
        if (k === 'T1' && step >= 2) sub = '5.1.1 updated';
        if (k === 'T3' && step >= 2) sub = 'unmaintained';
        if (k === 'A3' && step >= 4) sub = 'override + tests';
        box(ctx, p.x - p.w / 2, p.y - nh / 2, p.w, nh, { fill, stroke, lw: isRed || k === 'X' ? 2 : 1.4, r: 8 });
        const fs = p.w < 90 ? 11 : 12;
        text(ctx, name, p.x, p.y - 7, { size: fs, color: C.ink });
        ctx.font = '500 11px Inter,system-ui,sans-serif';
        let sb = sub; while (sb.length > 3 && ctx.measureText(sb).width > p.w - 8) sb = sb.slice(0, -2);
        if (sb !== sub) sb = sb.trimEnd() + '…';
        text(ctx, sb, p.x, p.y + 8, { size: 11, color: isRed ? C.coral : C.mute, weight: 500 });
      }
    },
    dispose() { s.dispose(); }
  };
});
