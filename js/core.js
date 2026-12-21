// Core helpers shared by every demo.
// A demo is a <div class="demo" data-demo="name"></div> in the page. When it nears the
// viewport, its factory(root) runs once and builds everything inside root (stage, controls,
// captions). The factory may return { frame(dt, t), dispose(), ready }.
// frame() runs every animation frame while the demo is on screen.
const factories = {};
export function register(name, factory) { factories[name] = factory; }
export const registered = () => Object.keys(factories);

const live = new Set();
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function mount(el) {
  const f = factories[el.dataset.demo];
  if (!f || el._demo) return;
  try {
    const d = f(el) || {};
    d.el = el; d.t = 0; d.visible = true;
    el._demo = d; live.add(d);
  } catch (e) {
    console.error('demo ' + el.dataset.demo, e);
    el.insertAdjacentHTML('beforeend', '<p class="caption">This demo could not start on this device.</p>');
  }
}

export function start() {
  const io = new IntersectionObserver(es => {
    for (const e of es) {
      const el = e.target;
      if (e.isIntersecting) { mount(el); if (el._demo) el._demo.visible = true; }
      else if (el._demo) el._demo.visible = false;
    }
  }, { rootMargin: '300px 0px' });
  for (const el of $$('[data-demo]')) io.observe(el);
  let last = performance.now();
  const loop = now => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    for (const d of live) if (d.visible && d.frame && !document.hidden) {
      try { d.t += dt; d.frame(dt, d.t); } catch (e) { console.error(e); d.frame = null; }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// ---------- palette for drawing on the dark blueprint stage ----------
export const C = {
  bg: '#0b1730', grid: '#14244a', line: '#26406e', ink: '#e8eefc', mute: '#8ea3c9',
  amber: '#ffb547', mint: '#4fe0b0', coral: '#ff6b6b', blue: '#6aa8ff', violet: '#a78bfa', pink: '#ff8fc7', grey: '#5b6d92'
};
export const rnd = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

// ---------- DOM builder ----------
// h('div', {class:'x', onclick: fn, style:'...'}, 'text' | Node | [children])
export function h(tag, attrs = {}, kids = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'text') e.textContent = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of [].concat(kids)) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}

// ---------- stage: a dark canvas panel with HiDPI + resize handling ----------
// const s = stage(root, { ratio: '16/10' }); s.ctx, s.w, s.h (CSS px), s.onresize = fn, s.el
export function stage(root, opts = {}) {
  const el = h('div', { class: 'stage' + (opts.grid === false ? '' : ' bp') });
  if (opts.ratio) el.style.aspectRatio = opts.ratio;
  if (opts.minHeight) el.style.minHeight = opts.minHeight + 'px';
  root.append(el);
  const c = h('canvas'); el.append(c);
  const ctx = c.getContext('2d');
  const s = { el, c, ctx, w: 1, h: 1, dpr: 1, k: 1, onresize: null };
  // On big screens the stage is drawn at a logical size and scaled up uniformly, so
  // demos designed for ~660x440 fill large stages instead of floating small in them.
  const fit = () => {
    const r = el.getBoundingClientRect(); s.dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(1, r.width), H = Math.max(1, r.height);
    s.k = Math.min(1.6, Math.max(1, Math.min(W / (opts.refW || 660), H / (opts.refH || 440))));
    s.w = W / s.k; s.h = H / s.k;
    c.width = Math.round(W * s.dpr); c.height = Math.round(H * s.dpr);
    ctx.setTransform(s.dpr * s.k, 0, 0, s.dpr * s.k, 0, 0);
    s.onresize && s.onresize();
  };
  s.ro = new ResizeObserver(fit); s.ro.observe(el); fit();
  // pointer position in CSS px; s.onpointer(type, x, y)
  c.addEventListener('pointerdown', e => { const r = c.getBoundingClientRect(); s.onpointer && s.onpointer('down', (e.clientX - r.left) / s.k, (e.clientY - r.top) / s.k, e); });
  c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); s.onpointer && s.onpointer('move', (e.clientX - r.left) / s.k, (e.clientY - r.top) / s.k, e); });
  c.addEventListener('pointerup', e => { const r = c.getBoundingClientRect(); s.onpointer && s.onpointer('up', (e.clientX - r.left) / s.k, (e.clientY - r.top) / s.k, e); });
  s.clear = () => { ctx.clearRect(0, 0, s.w, s.h); };
  s.dispose = () => { s.ro.disconnect(); };
  return s;
}

// overlay text box on a stage, top-left by default; cls 'r' = top-right, 'b' = bottom-left
export function hud(st, cls = '') { const d = h('div', { class: 'hud ' + cls }); st.el.append(d); return d; }

// ---------- controls ----------
export function row(root, cls = '') { const r = h('div', { class: 'ctrl ' + cls }); root.append(r); return r; }
export function button(parent, label, onclick, opts = {}) {
  const b = h('button', { type: 'button', class: opts.primary ? 'primary' : '', onclick }, label);
  parent.append(b); return b;
}
// segmented choice. options: [[value,label],...]; returns { el, value, set(v) }
export function seg(parent, options, value, onchange) {
  const el = h('div', { class: 'seg', role: 'group' });
  const api = { el, value };
  const btns = options.map(([v, l]) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(v === value) }, l);
    b.addEventListener('click', () => { api.set(v); onchange && onchange(v); });
    el.append(b); return [v, b];
  });
  api.set = v => { api.value = v; for (const [bv, b] of btns) b.setAttribute('aria-pressed', String(bv === v)); };
  parent.append(el); return api;
}
// labelled slider with live value. fmt(v) formats the shown value. returns { el, input, value }
export function range(parent, label, { min = 0, max = 100, step = 1, value = 50, fmt = v => v } = {}, oninput) {
  const input = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
  const out = h('output', {}, fmt(+value));
  const el = h('label', { class: 'rng' }, [h('span', {}, label), input, out]);
  const api = { el, input, value: +value };
  input.addEventListener('input', () => { api.value = +input.value; out.textContent = fmt(api.value); oninput && oninput(api.value); });
  api.set = v => { input.value = v; api.value = +v; out.textContent = fmt(+v); };
  parent.append(el); return api;
}
export function toggle(parent, label, on, onchange) {
  const b = h('button', { type: 'button', class: 'tgl', 'aria-pressed': String(!!on) }, label);
  b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); onchange && onchange(v); });
  parent.append(b); return b;
}
export function caption(root, text) { const p = h('p', { class: 'caption' }, text); root.append(p); return p; }
// row of big number readouts: stats(root, [['label','value'],...]) -> { set(i, value, tone) }
export function stats(root, items) {
  const el = h('div', { class: 'stats' });
  const cells = items.map(([l, v]) => { const val = h('b', {}, v); el.append(h('div', {}, [val, h('span', {}, l)])); return val; });
  root.append(el);
  return { el, set(i, v, tone) { cells[i].textContent = v; cells[i].dataset.tone = tone || ''; } };
}

// ---------- canvas drawing helpers ----------
export function rr(ctx, x, y, w, h, r = 8) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
export function box(ctx, x, y, w, h, { fill = '#14244a', stroke = C.line, r = 10, lw = 1.5 } = {}) {
  rr(ctx, x, y, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
export function text(ctx, s, x, y, { color = C.ink, size = 13, weight = 600, align = 'center', base = 'middle', font = 'Inter' } = {}) {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${font},system-ui,sans-serif`; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
}
export function line(ctx, x1, y1, x2, y2, { color = C.line, lw = 1.5, dash = null } = {}) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
}
export function arrow(ctx, x1, y1, x2, y2, { color = C.mute, lw = 1.5, head = 7, dash = null } = {}) {
  line(ctx, x1, y1, x2, y2, { color, lw, dash });
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - head * Math.cos(a - 0.45), y2 - head * Math.sin(a - 0.45)); ctx.lineTo(x2 - head * Math.cos(a + 0.45), y2 - head * Math.sin(a + 0.45)); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
export function dot(ctx, x, y, r, color) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); }
