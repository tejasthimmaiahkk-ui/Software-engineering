import { register, stage, hud, row, button, C, box, text, line, dot, rnd } from './core.js';

// Hero: a small live system. Requests flow users -> load balancer -> app servers -> cache / database.
register('hero', root => {
  const s = stage(root, { grid: false });
  const info = hud(s, ''); const info2 = hud(s, 'r');
  const ctl = row(root);
  let servers = [], packets = [], spawn = 0, spike = 0, served = 0, failed = 0, rr = 0, hist = [];
  const reset = () => { servers = [0, 1, 2].map(i => ({ up: true, load: 0, flash: 0 })); packets = []; served = 0; failed = 0; hist = []; };
  reset();
  button(ctl, 'Traffic spike', () => { spike = 6; });
  button(ctl, 'Add a server', () => { if (servers.length < 5) servers.push({ up: true, load: 0, flash: 1 }); });
  button(ctl, 'Reset', reset);
  const L = () => {
    const W = s.w, H = s.h, n = servers.length;
    const users = { x: Math.max(22, W * 0.09), y: H * 0.5 };
    const lb = { x: W * 0.3, y: H * 0.5, w: Math.min(110, W * 0.15), h: 46 };
    const sw = Math.min(118, W * 0.17), sh = Math.min(46, (H * 0.78) / n - 10);
    const srv = servers.map((v, i) => ({ x: W * 0.56, y: H * 0.5 + (i - (n - 1) / 2) * (sh + 12), w: sw, h: sh }));
    const cache = { x: W * 0.84, y: H * 0.3, w: Math.min(104, W * 0.16), h: 42 };
    const db = { x: W * 0.84, y: H * 0.7, w: Math.min(104, W * 0.16), h: 50 };
    return { users, lb, srv, cache, db };
  };
  s.onpointer = (type, x, y) => {
    if (type !== 'down') return;
    const { srv } = L();
    srv.forEach((b, i) => { if (Math.abs(x - b.x) < b.w / 2 + 6 && Math.abs(y - b.y) < b.h / 2 + 6) { servers[i].up = !servers[i].up; servers[i].flash = 1; } });
  };
  function send() {
    const { users, lb } = L();
    packets.push({ seg: 0, t: 0, from: { x: users.x + rnd(-14, 14), y: users.y + rnd(-60, 60) }, to: { x: lb.x - lb.w / 2, y: lb.y }, sv: -1, hit: Math.random() < 0.7, bad: false, speed: rnd(1.6, 2.2) });
  }
  return {
    frame(dt) {
      const { users, lb, srv, cache, db } = L();
      const rate = 7 * (spike > 0 ? 4 : 1);
      spike = Math.max(0, spike - dt);
      spawn += dt * rate; while (spawn > 1) { spawn--; send(); }
      for (const sv of servers) { sv.load = 0; sv.flash = Math.max(0, sv.flash - dt * 2); }
      for (const p of packets) if (p.sv >= 0 && p.seg === 1) servers[p.sv] && servers[p.sv].load++;
      for (const p of packets) {
        const slow = p.sv >= 0 && servers[p.sv] && servers[p.sv].load > 7 ? 0.35 : 1;
        p.t += dt * p.speed * (p.seg === 1 ? slow : 1);
        if (p.t >= 1) {
          p.t = 0; p.seg++;
          if (p.seg === 1) {
            const ups = servers.map((v, i) => v.up ? i : -1).filter(i => i >= 0);
            if (!ups.length) { p.bad = true; p.done = true; failed++; continue; }
            p.sv = ups[rr++ % ups.length];
            p.from = { x: lb.x + lb.w / 2, y: lb.y }; p.to = { x: srv[p.sv].x - srv[p.sv].w / 2, y: srv[p.sv].y };
          } else if (p.seg === 2) {
            if (!servers[p.sv] || !servers[p.sv].up) { p.bad = true; p.done = true; failed++; continue; }
            const tgt = p.hit ? cache : db;
            p.from = { x: srv[p.sv].x + srv[p.sv].w / 2, y: srv[p.sv].y }; p.to = { x: tgt.x - tgt.w / 2, y: tgt.y };
          } else { p.done = true; served++; }
        }
      }
      packets = packets.filter(p => !p.done || (p.fade = (p.fade || 0) + dt) < 0.4);
      hist.push([served, failed]); if (hist.length > 120) hist.shift();
      // draw
      const ctx = s.ctx; s.clear();
      text(ctx, 'Users', users.x, users.y - 92, { color: C.mute, size: 12 });
      for (let i = 0; i < 7; i++) dot(ctx, users.x + Math.sin(i * 2.1) * 12, users.y + (i - 3) * 17, 6, C.blue);
      line(ctx, users.x + 20, users.y, lb.x - lb.w / 2, lb.y, { color: C.line, dash: [4, 5] });
      for (const b of srv) { line(ctx, lb.x + lb.w / 2, lb.y, b.x - b.w / 2, b.y, { color: C.line, dash: [4, 5] }); line(ctx, b.x + b.w / 2, b.y, cache.x - cache.w / 2, cache.y, { color: '#1b2d55' }); line(ctx, b.x + b.w / 2, b.y, db.x - db.w / 2, db.y, { color: '#1b2d55' }); }
      box(ctx, lb.x - lb.w / 2, lb.y - lb.h / 2, lb.w, lb.h, { fill: '#1a2c58', stroke: C.violet });
      if (lb.w >= 100) text(ctx, 'Load balancer', lb.x, lb.y, { size: 12 }); else { text(ctx, 'Load', lb.x, lb.y - 8, { size: 12 }); text(ctx, 'balancer', lb.x, lb.y + 8, { size: 12 }); }
      srv.forEach((b, i) => {
        const v = servers[i]; const hot = v.up && v.load > 7;
        box(ctx, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, { fill: v.up ? (hot ? '#4a3510' : '#12304a') : '#3a1520', stroke: v.up ? (hot ? C.amber : C.mint) : C.coral, lw: 1.5 + v.flash * 3 });
        text(ctx, v.up ? `Server ${i + 1}` : `Server ${i + 1} down`, b.x, b.y - (b.h > 34 ? 7 : 0), { size: 12, color: v.up ? C.ink : C.coral });
        if (b.h > 34 && v.up) { ctx.fillStyle = '#ffffff18'; ctx.fillRect(b.x - b.w / 2 + 10, b.y + 9, b.w - 20, 5); ctx.fillStyle = hot ? C.amber : C.mint; ctx.fillRect(b.x - b.w / 2 + 10, b.y + 9, (b.w - 20) * Math.min(1, v.load / 10), 5); }
      });
      box(ctx, cache.x - cache.w / 2, cache.y - cache.h / 2, cache.w, cache.h, { fill: '#2a2350', stroke: C.violet });
      text(ctx, 'Cache', cache.x, cache.y, { size: 12 });
      box(ctx, db.x - db.w / 2, db.y - db.h / 2, db.w, db.h, { fill: '#3a2a12', stroke: C.amber, r: 14 });
      text(ctx, 'Database', db.x, db.y, { size: db.w < 80 ? 11 : 12 });
      for (const p of packets) {
        const x = p.from.x + (p.to.x - p.from.x) * Math.min(1, p.t), y = p.from.y + (p.to.y - p.from.y) * Math.min(1, p.t);
        ctx.globalAlpha = p.fade ? Math.max(0, 1 - p.fade / 0.4) : 1;
        dot(ctx, x, y, p.bad ? 5 : 3.6, p.bad ? C.coral : (p.seg >= 2 ? (p.hit ? C.violet : C.amber) : C.mint));
        ctx.globalAlpha = 1;
      }
      const a = hist[0] || [0, 0], b = hist[hist.length - 1] || [0, 0], secs = Math.max(1, hist.length) / 60;
      const ok = (b[0] - a[0]) / secs, bad = (b[1] - a[1]) / secs;
      info.textContent = `served  ${ok.toFixed(0).padStart(3)}/s\nfailed  ${bad.toFixed(0).padStart(3)}/s`;
      const ups = servers.filter(v => v.up).length;
      info2.textContent = spike > 0 ? 'traffic spike ×4' : `${ups} of ${servers.length} servers up`;
    },
    dispose() { s.dispose(); }
  };
});
