import { start, $, $$, h } from './core.js';
import './hero.js';
import { WHATIF, GLOSSARY } from './parts.js';

// ---------- What if…? : one block per topic, placed at the end of each .concept[data-topic] ----------
const eye = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><line class="slash" x1="3" y1="3" x2="21" y2="21"/></svg>';
let qid = 0;
for (const c of $$('.concept[data-topic]')) {
  const list = WHATIF[c.dataset.topic];
  if (!list || !list.length) continue;
  const wrap = h('div', { class: 'whatif' });
  const all = h('button', { type: 'button', class: 'wi-all' }, 'Show all answers');
  wrap.append(h('div', { class: 'wi-head' }, [h('h4', {}, 'What if…?'), all]));
  const grid = h('div', { class: 'wi-list' });
  const items = list.map(([q, a]) => {
    const id = 'wia' + (++qid);
    const b = h('button', { type: 'button', class: 'wi-eye', 'aria-expanded': 'false', 'aria-controls': id, 'aria-label': 'Show answer', html: eye });
    const ans = h('p', { class: 'wi-a', id, hidden: true }, a);
    const card = h('div', { class: 'wi' }, [h('div', { class: 'wi-q' }, [h('p', {}, q), b]), ans]);
    const set = open => { ans.hidden = !open; b.setAttribute('aria-expanded', String(open)); b.setAttribute('aria-label', open ? 'Hide answer' : 'Show answer'); card.classList.toggle('open', open); };
    b.addEventListener('click', () => { set(ans.hidden); sync(); });
    grid.append(card); return set;
  });
  const sync = () => { const open = grid.querySelectorAll('.wi.open').length; all.textContent = open === items.length ? 'Hide all answers' : 'Show all answers'; };
  all.addEventListener('click', () => { const show = all.textContent.startsWith('Show'); items.forEach(s => s(show)); sync(); });
  wrap.append(grid); c.append(wrap);
}

// ---------- Glossary ----------
(function glossary() {
  const list = $('#glossList'); if (!list) return;
  const terms = GLOSSARY.slice().sort((a, b) => a[0].localeCompare(b[0], 'en', { sensitivity: 'base' }));
  const cats = ['All', ...new Set(GLOSSARY.map(t => t[2]))];
  let cat = 'All', q = '';
  const catBox = $('#glossCat'), count = $('#glossCount'), letters = $('#glossLetters'), input = $('#glossQ');
  for (const c of cats) {
    const b = h('button', { type: 'button', 'aria-pressed': String(c === 'All') }, c);
    b.addEventListener('click', () => { cat = c; for (const x of catBox.children) x.setAttribute('aria-pressed', String(x === b)); render(); });
    catBox.append(b);
  }
  const esc = s => s.replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const mark = s => { if (!q) return esc(s); const i = s.toLowerCase().indexOf(q); if (i < 0) return esc(s); return esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length)); };
  function render() {
    const shown = terms.filter(t => (cat === 'All' || t[2] === cat) && (!q || t[0].toLowerCase().includes(q) || t[1].toLowerCase().includes(q)));
    count.textContent = `${shown.length} of ${terms.length} terms`;
    let html = '', cur = '';
    const seen = [];
    for (const [t, m, c] of shown) {
      let L = t[0].toUpperCase(); if (!/[A-Z]/.test(L)) L = '#';
      if (L !== cur) { if (cur) html += '</dl>'; cur = L; seen.push(L); html += `<h4 id="g-${L === '#' ? 'num' : L}">${L}</h4><dl>`; }
      html += `<div class="t"><dt>${mark(t)}<span>${esc(c)}</span></dt><dd>${mark(m)}</dd></div>`;
    }
    if (cur) html += '</dl>';
    list.innerHTML = html || '<p class="caption">No terms match. Try a shorter word.</p>';
    letters.innerHTML = seen.map(L => `<a href="#g-${L === '#' ? 'num' : L}">${L}</a>`).join('');
  }
  let tm; input.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { q = input.value.trim().toLowerCase(); render(); }, 120); });
  render();
})();

// ---------- nav highlight, progress bar, reveal ----------
const links = $$('#navlinks a'); const prog = $('#prog');
const secs = links.map(a => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
let ticking = false;
function onScroll() {
  ticking = false;
  const y = scrollY + 120; let cur = null;
  for (const s of secs) if (s.offsetTop <= y) cur = s.id;
  for (const a of links) {
    const on = a.getAttribute('href') === '#' + cur;
    if (on && !a.classList.contains('on')) { const sc = a.parentElement; sc.scrollTo({ left: a.offsetLeft - sc.clientWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' }); }
    a.classList.toggle('on', on);
  }
  const max = document.documentElement.scrollHeight - innerHeight;
  if (prog) prog.style.width = (max > 0 ? scrollY / max * 100 : 0) + '%';
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
onScroll();
if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
  const rv = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); } }, { rootMargin: '0px 0px -8% 0px' });
  for (const el of $$('.part-head, .concept')) { el.classList.add('rv'); rv.observe(el); }
}
start();
