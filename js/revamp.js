/* revamp.js: motion for every page. No dependencies; js/revamp3d.js (three.js) loads only when idle.
   Content is never changed. Reduced motion: nothing moves, everything is visible. */
import './live.js';

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.16,1,.3,1)';
const clamp = (v) => Math.min(1, Math.max(0, v));
if (!calm) root.classList.add('rv-motion');

/* ---------- 1. sheets: where the field changes colour, the new section slides over as a sheet ---------- */
const secs = $$('main > *').filter((e) => e.offsetHeight > 0);
const bg = (el) => getComputedStyle(el).backgroundColor;
secs.forEach((el, i) => {
  const prev = secs[i - 1];
  if (!prev || (bg(el) === bg(prev) && !prev.matches('.page-hero,.m-hero'))) return;
  el.classList.add('rv-sheet');
  if (!prev.matches('.hero,.page-hero,.m-hero')) prev.classList.add('rv-under');
});

/* ---------- 2. scroll-linked values (one rAF, only while scrolling) ---------- */
const bar = document.createElement('div');
bar.className = 'rv-progress';
bar.setAttribute('aria-hidden', 'true');
document.body.append(bar);
const hero = $('main > .page-hero, main > .m-hero');
const heroWrap = hero && $('.wrap', hero);
const il = $('.layer .il');
const ilParts = il ? [['.il-top', 230], ['.il-bus', 110], ['.il-base', -120]].map(([q, z]) => [$(q, il), z]).filter(([e]) => e) : [];
const ilWide = matchMedia('(min-width: 1100px)');
let ilQ = -1;
const swings = calm ? [] : $$('.win, main .xp:not(.hero-demo), .so-stage, .studio').filter((e) => !e.parentElement.closest('.win, .xp')).map((el) => ({ el }));
swings.forEach(({ el }) => el.classList.add('rv-swing'));
const flows = calm ? [] : $$('.fl').filter((e) => $('.fl-step', e)).map((el) => ({ el, steps: $$('.fl-step', el) }));
flows.forEach((f) => { f.bar = document.createElement('i'); f.bar.className = 'rv-flbar'; f.bar.setAttribute('aria-hidden', 'true'); f.el.prepend(f.bar); });
const reads = calm ? [] : $$('main .statement > .muted').map((el) => ({ el }));
const topOf = (n) => { let y = 0; while (n) { y += n.offsetTop; n = n.offsetParent; } return y; };
let heroP = -1, heroH = 0, st = 0, ilTop = 0, docH = 1, queued = false;

function measure() {
  docH = Math.max(1, root.scrollHeight - innerHeight);
  if (hero) { heroH = hero.offsetHeight; st = Math.min(0, innerHeight - heroH); hero.style.setProperty('--st', st + 'px'); }
  if (il) ilTop = topOf(il);
  swings.concat(flows, reads).forEach((o) => { o.top = topOf(o.el); o.h = o.el.offsetHeight; });
  flows.forEach((f) => { f.ys = f.steps.map((e) => topOf(e) - f.top); });
  onFrame();
}
function onFrame() {
  queued = false;
  const y = scrollY;
  bar.style.setProperty('--pg', clamp(y / docH).toFixed(4));
  if (calm) return;
  if (heroWrap && y < heroH + 200) {
    const p = clamp((y + st) / Math.max(1, heroH * .8));
    if (p !== heroP) { heroP = p; heroWrap.style.transform = p > 0 ? `translate3d(0,${(-p * 50).toFixed(1)}px,0) scale(${(1 - p * .05).toFixed(4)})` : '';
    heroWrap.style.opacity = p > 0 ? (1 - p * .75).toFixed(3) : ''; }
  }
  const vh = innerHeight, near = (o) => o.top < y + vh * 1.2 && o.top + o.h > y - 200;
  swings.forEach((o) => { if (!near(o)) return; const k = +Math.pow(1 - clamp((y + vh - o.top) / (vh * .62)), 1.5).toFixed(3); if (k === o.k) return; o.k = k; o.el.style.willChange = k ? 'transform' : ''; o.el.style.transform = k ? `perspective(1800px) rotateX(${(k * 22).toFixed(2)}deg) translateY(${(k * 46).toFixed(1)}px) scale(${(1 - k * .07).toFixed(4)})` : ''; });
  flows.forEach((f) => { if (!near(f)) return; const d = y + vh * .62 - f.top; f.bar.style.transform = `scaleY(${clamp(d / f.h).toFixed(4)})`; f.steps.forEach((e, i) => e.classList.toggle('is-lit', d > f.ys[i] + 10)); });
  reads.forEach((o) => { if (!near(o) || !o.ws) return; const p = clamp((y + vh * .9 - o.top) / (vh * .34)) * (o.ws.length + 6); if (p === o.p) return; o.p = p; o.ws.forEach((w, i) => { const k = Math.round(clamp((p - i) / 6 + .28) * 20) / 20; if (w._k !== k) { w._k = k; w.style.opacity = k; } }); });
  if (il && ilWide.matches) {
    const q = +Math.pow(1 - clamp((y + vh * .95 - ilTop) / (vh * .78)), 1.6).toFixed(3);
    if (q !== ilQ) {
      ilQ = q; il.style.willChange = q && q < 1 ? 'transform' : '';
      il.style.transform = q ? `rotateX(${(q * 50).toFixed(2)}deg) rotateZ(${(q * -16).toFixed(2)}deg) scale(${(1 - q * .16).toFixed(4)})` : '';
      ilParts.forEach(([e, z]) => { e.style.transform = q ? `translateZ(${(q * z).toFixed(1)}px)` : ''; });
    }
  }
}
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onFrame); } }, { passive: true });
new ResizeObserver(measure).observe(document.body);
measure();
$$('.il-mod').forEach((m, i) => m.style.setProperty('--i', i));
if (il) new IntersectionObserver(([e]) => il.classList.toggle('rv-on', e.isIntersecting)).observe(il);

/* ---------- 3. reveals: headings rise word by word, blocks tip up into place ---------- */
const HEADS = 'main h1.page-title, main .m-outcome, main .statement > .hl, main h2.h2, main h2.h2-s, main .cta-title, main .loop-title';
const BLOCKS = `.statement:not(:has(> .hl)), .eyebrow, .sec-head .link-u, .page-lede, .m-lede, .page-hero .actions, .m-hero .actions, .m-kicker, .m-name, .fl-full, .fl-stats, .stat-list, .m-glance, .m-stats,
 .page-hero-aside > *, .ctl, .card, .feat-card, .svc-grid > li, .mod-cards > li, .host-card, .host-intro, .ext, .fw-region, .stage-row, .row-link, .fl-side-i, .beyond, .rel-card, .note,
 .seq > li, .fl-journey > li, .sv-scope > li, .ig-card, .cap, .cta-foot, .fl-vig, .diff, .tags, .mx-scroll, .fl-why > div, .ticks > li, .kb-col, .ag-card, .lib-gloss, .prose > *`;

function split(el) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [], out = [];
  while (walk.nextNode()) nodes.push(walk.currentNode);
  nodes.forEach((n) => {
    const f = document.createDocumentFragment();
    n.data.split(/(\s+)/).forEach((t) => {
      if (!t) return;
      if (/^\s+$/.test(t)) { f.append(t); return; }
      const s = document.createElement('span');
      s.className = 'rv-w'; s.textContent = t; out.push(s); f.append(s);
    });
    n.replaceWith(f);
  });
  return out;
}

if (!calm) {
  const words = new Map();
  const io = new IntersectionObserver((es) => {
    let k = 0;
    es.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      io.unobserve(el);
      if (words.has(el)) {
        words.get(el).forEach((w, i) => {
          w.style.opacity = '';
          w.animate([{ opacity: 0, transform: 'translateY(.5em)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: i * 45, easing: EASE, fill: 'backwards' });
        });
      } else {
        el.style.opacity = '';
        el.animate([{ opacity: 0, transform: 'perspective(1200px) translateY(48px) rotateX(-9deg)' }, { opacity: 1, transform: 'perspective(1200px)' }], { duration: 950, delay: Math.min(k++, 8) * 70, easing: EASE, fill: 'backwards' });
      }
    });
  }, { rootMargin: '0px 0px -6% 0px' });

  $$(HEADS).forEach((h) => {
    const ws = split(h);
    words.set(h, ws);
    ws.forEach((w) => { w.style.opacity = 0; });
    io.observe(h);
  });
  $$(BLOCKS).forEach((b) => {
    // only the outermost block animates, so nothing fades twice
    if (words.has(b) || b.closest('.hero, .loop, .site-nav, .xp-panel, .win-body') || b.parentElement.closest('.rv-b')) return;
    b.classList.add('rv-b');
    b.style.opacity = 0;
    io.observe(b);
  });
  reads.forEach((o) => { o.ws = split(o.el); o.ws.forEach((w) => { w.className = 'rv-l'; }); });
  onFrame();
  addEventListener('beforeprint', () => $$('.rv-b, .rv-w, .rv-l').forEach((e) => { e.style.opacity = ''; }));

  /* numbers count up once, then the original text is put back */
  const cio = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    cio.unobserve(e.target);
    const el = e.target, src = el.textContent, m = src.match(/^(\d{2,4})(\D?)$/), t0 = performance.now();
    const tick = (t) => {
      const p = clamp((t - t0) / 1200);
      el.textContent = p < 1 ? Math.round(m[1] * (1 - Math.pow(1 - p, 4))) + m[2] : src;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), { threshold: .6 });
  $$('.stat-list dd, .fl-stats dd, .kpi-v').forEach((d) => { if (!d.children.length && /^\d{2,4}\D?$/.test(d.textContent)) { d.dataset.v = d.textContent; cio.observe(d); } });
}

/* ---------- 4. 3D: only where there is a stage for it, and only once the page is idle ---------- */
if (!navigator.connection?.saveData) {
  const off = (e) => console.info('3D off:', e.message);
  const go = () => import('./revamp3d.js').then((m) => m.start(calm)).catch(off).then(() => import('./slots3d.js')).then((m) => m.start(calm)).catch(off);
  // fetch the 3D code while the page loads, so the scenes are ready the moment it has
  ['vendor/three.min.js', 'objects3d.js', 'revamp3d.js', 'slots3d.js'].forEach((f) => document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: new URL(f, import.meta.url) })));
  document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as: 'image', href: new URL('../assets/studio-env.webp', import.meta.url) }));
  const soon = () => ('requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 300 }) : setTimeout(go, 50));
  if (document.readyState === 'complete') soon(); else addEventListener('load', soon);
}
