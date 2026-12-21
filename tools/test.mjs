// Smoke test for every demo, run in Node with jsdom and a fake 2D canvas.
// Usage: node tools/test.mjs [filter...]   (filter = demo names or topic-id prefixes; default: all)
// Builds nothing: run `python3 tools/build.py` first.
import { createRequire } from 'module';
import { readFileSync } from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
const require = createRequire('/tmp/testenv/');
const { JSDOM } = require('jsdom');
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const filters = process.argv.slice(2);
const html = readFileSync(path.join(root, 'index.html'), 'utf8');
const dom = new JSDOM(html, { pretendToBeVisual: true, url: 'https://example.org/' });
const w = dom.window;
const errors = []; const warns = [];
// fake canvas context: every method is a no-op, a few return useful objects
const grad = { addColorStop() {} };
function fakeCtx(canvas) {
  const state = { font: '12px sans-serif', canvas };
  return new Proxy(state, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'measureText') return s => ({ width: String(s).length * 7, actualBoundingBoxAscent: 9, actualBoundingBoxDescent: 3 });
      if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createConicGradient') return () => grad;
      if (k === 'createPattern') return () => ({});
      if (k === 'getImageData' || k === 'createImageData') return (x, y, ww = 1, hh = 1) => ({ width: ww, height: hh, data: new Uint8ClampedArray(ww * hh * 4) });
      if (k === 'getLineDash') return () => [];
      if (k === 'getTransform') return () => ({ a: 1, d: 1, e: 0, f: 0 });
      if (k === 'isPointInPath' || k === 'isPointInStroke') return () => false;
      return function () {};
    },
    set(t, k, v) { t[k] = v; return true; }
  });
}
w.HTMLCanvasElement.prototype.getContext = function () { return this._ctx || (this._ctx = fakeCtx(this)); };
w.HTMLCanvasElement.prototype.toDataURL = () => 'data:,';
w.Element.prototype.getBoundingClientRect = function () { return { x: 0, y: 0, left: 0, top: 0, width: 640, height: 420, right: 640, bottom: 420 }; };
w.Element.prototype.scrollIntoView = function () {};
w.Element.prototype.scrollTo = function () {};
w.Element.prototype.setPointerCapture = function () {};
w.Element.prototype.releasePointerCapture = function () {};
w.ResizeObserver = class { constructor(cb) { this.cb = cb; } observe(el) { this.cb([{ target: el, contentRect: { width: 640, height: 420 } }]); } unobserve() {} disconnect() {} };
w.IntersectionObserver = class { constructor(cb) { this.cb = cb; } observe() {} unobserve() {} disconnect() {} };
w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {} });
w.scrollTo = () => {};
let rafQ = []; w.requestAnimationFrame = f => { rafQ.push(f); return rafQ.length; }; w.cancelAnimationFrame = () => {};
w.PointerEvent = w.PointerEvent || class extends w.MouseEvent {};
for (const k of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'HTMLCanvasElement', 'ResizeObserver', 'IntersectionObserver', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', 'MouseEvent', 'PointerEvent', 'Event', 'KeyboardEvent', 'CustomEvent', 'innerWidth', 'innerHeight', 'devicePixelRatio', 'scrollY', 'addEventListener', 'removeEventListener', 'location', 'localStorage', 'sessionStorage', 'performance', 'DOMParser', 'SVGElement', 'HTMLInputElement', 'HTMLButtonElement']) {
  try { Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true }); } catch (e) {}
}
globalThis.scrollY = 0; globalThis.innerHeight = 800; globalThis.innerWidth = 1280; globalThis.devicePixelRatio = 2;
const origErr = console.error; console.error = (...a) => { errors.push(a.map(x => x && x.stack ? x.stack : String(x)).join(' ')); };
w.console.error = console.error;

const core = await import(pathToFileURL(path.join(root, 'js/core.js')).href);
let partsMod;
try { partsMod = await import(pathToFileURL(path.join(root, 'js/parts.js')).href); } catch (e) { origErr('IMPORT FAILED', e); process.exit(1); }
try { await import(pathToFileURL(path.join(root, 'js/hero.js')).href); } catch (e) { warns.push('hero.js missing or failed: ' + e.message); }
const { WHATIF, GLOSSARY } = partsMod;
const doc = w.document;
const demos = [...doc.querySelectorAll('[data-demo]')];
const names = demos.map(d => d.dataset.demo);
const reg = core.registered();
for (const n of names) if (!reg.includes(n)) errors.push(`demo "${n}" is in the page but no factory registered it`);
for (const n of reg) if (!names.includes(n)) warns.push(`factory "${n}" registered but not used in the page`);
const dup = names.filter((n, i) => names.indexOf(n) !== i); if (dup.length) errors.push('demo used twice: ' + dup.join(', '));
// topics and what-ifs
const topics = [...doc.querySelectorAll('.concept[data-topic]')].map(c => c.dataset.topic);
const dupT = topics.filter((n, i) => topics.indexOf(n) !== i); if (dupT.length) errors.push('topic id used twice: ' + dupT.join(', '));
for (const t of topics) if (!WHATIF[t]) warns.push(`topic "${t}" has no What if questions`);
for (const k of Object.keys(WHATIF)) {
  if (!topics.includes(k)) errors.push(`WHATIF key "${k}" matches no .concept[data-topic]`);
  for (const qa of WHATIF[k]) if (!Array.isArray(qa) || qa.length !== 2 || typeof qa[0] !== 'string' || typeof qa[1] !== 'string') errors.push(`bad WHATIF entry under ${k}`);
}
const seenTerms = new Map();
for (const g of GLOSSARY) {
  if (!Array.isArray(g) || g.length !== 3 || g.some(x => typeof x !== 'string' || !x.trim())) { errors.push('bad GLOSSARY entry: ' + JSON.stringify(g)); continue; }
  const k = g[0].toLowerCase(); if (seenTerms.has(k)) warns.push(`glossary term twice: "${g[0]}" (${seenTerms.get(k)} / ${g[2]})`); seenTerms.set(k, g[2]);
}
const concepts = [...doc.querySelectorAll('.concept')];
for (const c of concepts) if (!c.dataset.topic) warns.push('a .concept has no data-topic: ' + (c.querySelector('h3')?.textContent || '?'));

// mount and exercise demos
const sel = demos.filter(d => !filters.length || filters.some(f => d.dataset.demo === f || (d.closest('.concept')?.dataset.topic || '').startsWith(f) || (d.closest('section')?.id || '') === f));
const runFrames = (d, n) => { for (let i = 0; i < n; i++) { if (d._demo && d._demo.frame) { try { d._demo.t += 1 / 60; d._demo.frame(1 / 60, d._demo.t); } catch (e) { errors.push(`[${d.dataset.demo}] frame: ${e.stack}`); d._demo.frame = null; } } } };
for (const d of sel) {
  const before = errors.length;
  core.mount(d);
  if (!d._demo) { errors.push(`[${d.dataset.demo}] did not mount`); continue; }
  if (!d.children.length) warns.push(`[${d.dataset.demo}] mounted but built no elements`);
  runFrames(d, 90);
  const st = d.querySelector('.stage canvas');
  if (st) for (const [type, x, y] of [['pointerdown', 100, 100], ['pointermove', 200, 150], ['pointerup', 200, 150], ['pointerdown', 400, 300], ['pointerup', 400, 300], ['click', 320, 210]]) {
    try { st.dispatchEvent(new w.MouseEvent(type, { clientX: x, clientY: y, bubbles: true })); } catch (e) { errors.push(`[${d.dataset.demo}] ${type}: ${e.stack}`); }
    runFrames(d, 5);
  }
  for (let pass = 0; pass < 2; pass++) {
    for (const b of [...d.querySelectorAll('button')]) { try { b.click(); } catch (e) { errors.push(`[${d.dataset.demo}] button "${b.textContent}": ${e.stack}`); } runFrames(d, 20); }
    for (const r of [...d.querySelectorAll('input[type=range]')]) for (const v of [r.min || 0, r.max || 100, (+(r.min || 0) + +(r.max || 100)) / 2]) { r.value = v; r.dispatchEvent(new w.Event('input', { bubbles: true })); r.dispatchEvent(new w.Event('change', { bubbles: true })); runFrames(d, 10); }
    for (const s of [...d.querySelectorAll('select')]) for (const o of [...s.options]) { s.value = o.value; s.dispatchEvent(new w.Event('change', { bubbles: true })); runFrames(d, 5); }
    for (const t of [...d.querySelectorAll('input[type=text],input[type=number],textarea')]) { t.value = t.type === 'number' ? '7' : 'test'; t.dispatchEvent(new w.Event('input', { bubbles: true })); t.dispatchEvent(new w.Event('change', { bubbles: true })); runFrames(d, 5); }
    for (const c of [...d.querySelectorAll('input[type=checkbox]')]) { c.click(); runFrames(d, 5); }
  }
  runFrames(d, 200);
  const txt = d.textContent; if (/NaN|undefined|Infinity|\[object Object\]/.test(txt)) errors.push(`[${d.dataset.demo}] shows NaN/undefined/Infinity/[object Object] in its text: …${txt.match(/.{0,40}(NaN|undefined|Infinity|\[object Object\]).{0,40}/)[0]}…`);
  { const tw = doc.createTreeWalker(d, 4); let n; while ((n = tw.nextNode())) if (/^(null|undefined|false)$/.test(n.textContent.trim())) { errors.push(`[${d.dataset.demo}] a text node reads "${n.textContent.trim()}"`); break; } }
  try { d._demo.dispose && d._demo.dispose(); } catch (e) { errors.push(`[${d.dataset.demo}] dispose: ${e.stack}`); }
  if (errors.length === before) process.stdout.write(`ok   ${d.dataset.demo}\n`); else process.stdout.write(`FAIL ${d.dataset.demo}\n`);
}
console.log(`\n${sel.length} demos exercised, ${topics.length} topics, ${Object.values(WHATIF).reduce((a, b) => a + b.length, 0)} what-if questions, ${GLOSSARY.length} glossary terms`);
if (warns.length) console.log('\nWARNINGS\n' + warns.join('\n'));
if (errors.length) { console.log('\nERRORS\n' + errors.join('\n\n')); process.exit(1); }
console.log('\nno errors');
process.exit(0);
