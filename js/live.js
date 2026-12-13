/* live.js: everything small that moves. Runs first, changes no words.
   1. gives each card and section head a live 3D graphic that fits what it says (slots3d.js draws it)
   2. walks a highlight through lists, so steps, logos, regions and rows play like a running system
   3. runs the product demos by themselves until the visitor takes over
   Nothing here runs under reduced motion except the graphics, which then stand still. */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 1. the right graphic for the words ---------- */
const RULES = [
  [/mask|redact|privacy|personal data|data.protection|gateway|swapped/, 'gate'],
  [/encrypt|tenant.isolat|residency|lock a/, 'lock'],
  [/vendor|third.part|supplier|questionnaire|fourth/, 'vendors'],
  [/key risk|\bkris?\b|threshold|maturity|score|scoring|grade|rating|level/, 'gauge'],
  [/risk|appetite|heat|treatment|exposure/, 'heatmap'],
  [/access|identit|privileg|directory|leaver|joiner|certif|account|\biam\b/, 'badges'],
  [/committee|meeting|charter|agenda|\bboard\b|consult|advis|workshop|stakeholder|people|training|capacity|team/, 'table'],
  [/penetration|exploit|attack|owasp/, 'target'],
  [/vulnerab|scan|patch|infrastructure|\bserver|network|host|on.premise|air.gapped/, 'servers'],
  [/cloud|saas/, 'cloud'],
  [/\bapi\b|application|web app|browser|portal/, 'browser'],
  [/config|baseline|setting|tailor|customi/, 'sliders'],
  [/cyber|security|protect|guard|defen/, 'shield'],
  [/escalat|workflow|automat|route|routing|approval|trigger|lifecycle|process/, 'flow'],
  [/connector|integrat|sync|collect|source|import|ingest/, 'hub'],
  [/budget|token|cost|\broi\b|usage/, 'gauge'],
  [/deadline|overdue|calendar|schedul|plan\b|campaign|milestone|roadmap|12 months|annual/, 'calendar'],
  [/time|clock|continu|monitor|cycle|re-assess|live|real.time|faster|hours/, 'clock'],
  [/alert|notif|breach|incident|remind/, 'bell'],
  [/dashboard|analytic|trend|metric|figure|insight|observ/, 'dashboard'],
  [/reuse|cross.framework|equivalen|inherit|harmoni|unified|control/, 'controls'],
  [/link|connect|map|relat|trace|chain/, 'chain'],
  [/evidence|proof|proven|artifact|ocr|stamp/, 'evidence'],
  [/audit|finding|gap|inspect|review/, 'audit'],
  [/package|folder|files|repository|register|inventory|catalog/, 'folder'],
  [/report|summary|export|narrative/, 'report'],
  [/framework|regulat|standard|library|glossary|guide|iso|soc 2|sama|circular|law|obligation/, 'binder'],
  [/assess|checklist|statement|test|attest|readiness|question|compliance|survey|rcsa/, 'checklist'],
  [/polic|document|draft|template|studio|write|edit|procedure/, 'pen'],
  [/\bai\b|intelligence|layer|model|module|platform/, 'layers'],
  [/sign|permission|credential|secret|authori/, 'key'],
  // the plain verbs of a programme, when nothing more specific was said
  [/scope|inventory|universe|categor|migrat/, 'folder'], [/discover|check|verify|revalidat|diligence|surveillance/, 'audit'], [/design|create|build/, 'pen'],
  [/strategy|plan|deploy|deliver/, 'calendar'], [/measure|target|impact|scale/, 'gauge'], [/implement|apply|configure|remediat|safeguard|trust/, 'shield'],
  [/improve|maintain|sustain|operate/, 'clock'], [/govern|advise|hand over|who it|bank/, 'table'], [/right|notice/, 'gate'], [/context|pick/, 'binder'], [/practi|exercise|action|measure/, 'checklist'], [/treat/, 'heatmap'],
];
const used = new Map();
const WORDS = RULES.map(([re, k]) => [new RegExp('(?<![a-z])(?:' + re.source + ')'), k]); // whole words: "assign" is not "sign"
const find = (s) => WORDS.filter(([re]) => re.test(s.toLowerCase())).map(([, k]) => k);
function kindFor(title, rest = '') {
  // what the title says wins, then what the text under it says; a repeat is better than a picture that means nothing
  const a = find(title), b = find(rest), least = (l) => l.slice().sort((x, y) => (used.get(x) || 0) - (used.get(y) || 0))[0];
  const k = a.find((h) => !used.has(h)) || (a.length ? least(a) : 0) || b.slice(0, 3).find((h) => !used.has(h)) || b[0] || 'doc';
  used.set(k, (used.get(k) || 0) + 1);
  return k;
}
function slot(kind, cls = '') {
  const d = document.createElement('div');
  d.className = 'rv-slot ' + cls; d.dataset.o = kind; d.setAttribute('aria-hidden', 'true');
  return d;
}
const text = (el, s) => ($(s, el) || el).textContent.replace(/\s+/g, ' ').trim();

// cards: the graphic leads the card
const MOD = { governance: 'pen', committees: 'table', evidence: 'evidence', vendors: 'vendors', cybersecurity: 'shield', workflow: 'flow', connectors: 'hub', assessments: 'checklist', controls: 'controls', risk: 'heatmap', audit: 'audit', insights: 'dashboard', 'access-reviews': 'badges' };
const SVC = { 'grc-consulting': 'table', 'regulatory-compliance': 'binder', 'ai-governance': 'layers', 'compliance-automation': 'flow', 'risk-management': 'heatmap', 'cybersecurity-assessment': 'shield', 'policy-documentation': 'pen', 'implementation-integration': 'hub', training: 'checklist' };
$$('main .card, main .feat-card, main .rel-card, main .host-card, main .sv-scope > li, main .sv-card').forEach((c) => {
  if ($('.rv-slot', c)) return;
  const slug = (c.getAttribute('href') || $('a', c)?.getAttribute('href') || '').match(/(modules|services)\/([\w-]+)\.html/);
  const k = slug ? (slug[1] === 'modules' ? MOD : SVC)[slug[2]] : null;
  if (k) used.set(k, (used.get(k) || 0) + 1);
  const title = text(c, '.card-t, .feat-name, .rel-name, .host-name, h3');
  c.prepend(slot(k || (c.matches('.host-card') ? (/cloud/i.test(title) ? 'cloud' : 'servers') : kindFor(title, c.textContent)), c.matches('.rel-card') ? 'rv-slot--side' : 'rv-slot--top'));
  c.classList.add('has-slot');
});
// a guide's status line sits with the title it describes, not under the 3D
$$('.page-hero .gd-status').forEach((g) => $('.page-hero-text', g.parentElement)?.append(g));
// a sideways table loses its edge fade once scrolled to the end
$$('.mx-scroll').forEach((m) => { const f = () => m.classList.toggle('is-end', m.scrollLeft + m.clientWidth >= m.scrollWidth - 4); m.addEventListener('scroll', f, { passive: true }); f(); });
// phone footer: each column folds to its heading, so the footer is one screen, not three
$$('.footer-cols > div').forEach((col) => {
  const h = $('.footer-h', col), ul = $('ul', col); if (!h || !ul) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'footer-tg'; b.setAttribute('aria-expanded', 'false');
  b.append(...h.childNodes); h.append(b);
  b.addEventListener('click', () => { const open = col.classList.toggle('is-open'); b.setAttribute('aria-expanded', open); });
});
// the demo page's pitch gets a checklist, so its column is not empty beside the tall form
$$('.dm-pitch').forEach((p) => p.append(slot('checklist', 'rv-slot--pitch')));
// compact graphics beside short items
$$('main .sv-deliv > li, main .fl-feats > *, main .m-guard > li, main .fl-journey > li, main .sv-phase .sv-ph-name, main .stage-id, main .fl-why > div, main .cap').forEach((c) => {
  const title = text(c, 'h3, b, .sv-dv-t, .fl-j-t, .stage-title, .cap-t, .cap-name');
  c.prepend(slot(kindFor(title, c.textContent), 'rv-slot--mini'));
  c.classList.add('has-mini');
});
$$('main .fl-step .fl-rail').forEach((c) => { c.append(slot(kindFor(text(c, '.fl-t'), c.parentElement.textContent), 'rv-slot--step')); });
// the AI demos: what is being read, in the space under it
$$('.xp-panel .io-in, .hero .io-in').forEach((c) => { if (c.closest('.hero')) return; c.append(slot(kindFor(text(c.closest('.aip'), '.aip-name')), 'rv-slot--io')); });
// section heads: the empty right side gets the section's own object
if (innerWidth > 1040) {
  const heads = $$('main > .section .sec-head, main .m-sec-head, main .m-flow-head, main .m-features .m-block-head, main .lib .sec-head').filter((h) => !h.closest('.hero, .layer, .loop, .lib'));
  heads.forEach((h) => {
    if (h.closest('.section')?.matches('.frameworks')) return;
    const integ = h.closest('.integrations');
    h.classList.add('has-head');
    const own = location.pathname.match(/modules\/([\w-]+)/)?.[1], fixed = h.matches('.m-flow-head') ? 'flow' : h.matches('.m-sec-head') ? MOD[own] : h.closest('.services') ? 'table' : h.closest('.modules') ? 'layers' : h.closest('.control') ? 'shield' : h.closest('.ai-works') ? 'doc' : h.closest('.stages') ? 'dashboard' : 0;
    h.append(slot(integ ? 'logos' : fixed || kindFor(text(h, '.hl, h2'), h.closest('section')?.textContent.slice(0, 900) || ''), 'rv-slot--head' + (integ ? ' rv-slot--wide' : '')));
  });
}

$$('.fl-journey > li').forEach((li) => li.style.setProperty('--i', [...li.parentElement.children].indexOf(li)));

/* ---------- 2. a highlight walks through every list in view ---------- */
if (!calm) {
  const WALK = [
    ['.ext-grid', '.ext:not(.ext--more)', 900], ['.ctl-list, .ctl .seq', 'li', 1100], ['.fl-journey', 'li', 1300], ['.sv-phases', '.sv-phase', 1500], ['.seq', 'li', 1300],
    ['.il-mods', '.il-mod', 700], ['.m-glance .fs', '.fs-i', 1200], ['.tags', 'li', 700], ['.m-guard', 'li', 1500], ['.lifecycle', 'li', 900], ['.svc-grid', 'li', 1600], ['.sv-deliv', 'li', 1200],
    ['.fw-index', '.fw-region', 2200], ['.ledger tbody', 'tr', 1400], ['.fl-rows tbody', 'tr', 1300], ['.sens', 'li', 1000], ['.by-mod', 'li', 900], ['.sv-runs', 'li', 1400], ['.fw-req', 'li', 900], ['.inherit-list', 'li', 800], ['.rel-list, .rows', 'li', 1800], ['.fl-nodes', 'li', 1400], ['.host-list', 'li', 1300], ['.stage-rows', '.stage-row', 2200], ['.fl-feats', ':scope > *', 1500], ['.sv-scope', 'li', 1700], ['.rec-rows', 'li', 1000], ['.ph', 'li', 1300], ['.diff', '.diff-pair', 1500],
  ];
  const tickers = new Map();
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const w = tickers.get(e.target);
    if (e.isIntersecting && !w.id) { w.step(); w.id = setInterval(w.step, w.ms); } else if (!e.isIntersecting && w.id) { clearInterval(w.id); w.id = 0; w.items.forEach((i) => i.classList.remove('is-live')); }
  }), { threshold: .12 });
  WALK.forEach(([box, item, ms]) => $$(box).forEach((b) => {
    if (b.closest('.site-nav, .footer, .page-home .services, main > #services.services') || tickers.has(b)) return;
    const items = $$(item, b);
    if (items.length < 2) return;
    b.classList.add('rv-walk');
    const w = { items, ms, id: 0, at: -1, step() { if (document.hidden) return; items[w.at]?.classList.remove('is-live'); w.at = (w.at + 1) % items.length; items[w.at].classList.add('is-live'); b.dispatchEvent(new CustomEvent('rv-walk', { detail: w.at })); } };
    tickers.set(b, w); io.observe(b);
  }));

  /* today -> with CompliVerse: each old way is struck out as its answer arrives */
  $$('.diff').forEach((d) => {
    const rows = $$('.diff-del, .diff-add', d);
    rows.forEach((r) => r.classList.add('rv-wait'));
    new IntersectionObserver(([e], o) => { if (!e.isIntersecting) return; o.disconnect(); rows.forEach((r, i) => setTimeout(() => r.classList.add('rv-go'), 120 + i * 90)); }, { threshold: .25 }).observe(d);
  });

  /* bars are tied to the scroll: they fill left to right on the way down, empty on the way up, and their number counts along */
  const bars = $$('.sbar i, .meter i, .budget-bar i, .rv-bar i, .sens-bar i, .fl-meter span, .roi-bar span, .tm li, .rp-sheet-bars li').filter((b) => !b.closest('.loop')).map((el) => {
    const li = el.matches('li'), v = li ? (el.style.getPropertyValue('--w') ? '--w' : '--v') : '';
    const row = el.closest('li, tr, .roi-row, .pv-card, .pkg, dl > div') || el.parentElement.parentElement;
    const num = [...row.querySelectorAll('b, span, p, td, strong')].find((n) => !n.children.length && /^\d{1,3}%$/.test(n.textContent.trim()));
    if (!li) el.classList.add('rv-fillbar');
    return { el, v, full: v ? parseFloat(el.style.getPropertyValue(v)) : 1, num, src: num?.textContent, at: -1, on: false };
  });
  if (bars.length) {
    const on = new Set();
    const set = (b, p) => {
      p = Math.round(p * 200) / 200; if (p === b.at) return; b.at = p;
      const e = 1 - Math.pow(1 - p, 2);
      if (b.v) b.el.style.setProperty(b.v, (b.full * e).toFixed(4)); else b.el.style.transform = p >= 1 ? '' : `scaleX(${e.toFixed(4)})`;
      if (b.num) b.num.textContent = p >= 1 ? b.src : Math.round(parseInt(b.src, 10) * e) + '%';
    };
    const paint = () => { const vh = innerHeight, todo = [...on].map((b) => [b, b.el.parentElement.getBoundingClientRect().top]); todo.forEach(([b, y]) => set(b, Math.min(1, Math.max(0, (vh * .97 - y) / (vh * .5))))); };
    const io2 = new IntersectionObserver((es) => { es.forEach((e) => { bars.filter((x) => x.el.parentElement === e.target).forEach((x) => { if (e.isIntersecting) on.add(x); else { on.delete(x); if (e.boundingClientRect.top > 0) set(x, 0); else set(x, 1); } }); }); paint(); }, { rootMargin: '0px 0px 60px 0px' });
    new Set(bars.map((b) => b.el.parentElement)).forEach((e) => io2.observe(e));
    let q = 0; addEventListener('scroll', () => { if (!q && on.size) q = requestAnimationFrame(() => { q = 0; paint(); }); }, { passive: true });
  }

  /* ---------- 3. demos that run themselves ---------- */
  $$('[data-xp]').forEach((xp) => {
    const rows = $$('.xp-row', xp);
    let id = 0, mine = false, seen = false;
    const stop = () => { clearTimeout(id); id = 0; xp.classList.remove('rv-auto'); };
    const go = () => { clearTimeout(id); if (!seen || mine || xp.getAttribute('data-mode') !== 'tabs') return; xp.classList.add('rv-auto'); id = setTimeout(() => { if (!document.hidden) { const i = rows.findIndex((r) => r.classList.contains('is-on')); rows[(i + 1) % rows.length].click(); } go(); }, 5200); };
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) go(); else stop(); }, { threshold: .35 }).observe(xp);
    ['pointerenter', 'focusin'].forEach((ev) => xp.addEventListener(ev, () => { mine = true; stop(); }));
    xp.addEventListener('pointerleave', () => { if (!xp.contains(document.activeElement)) { mine = false; go(); } });
  });

  /* ---------- 4. things lean toward the pointer ---------- */
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let cur = null;
    addEventListener('pointermove', (e) => {
      const c = e.target.closest?.('.card, .feat-card, .host-card, .ctl, .ext, .sv-card, .so-stage, .ig-card, .cap');
      if (cur && cur !== c) { cur.style.removeProperty('--rx'); cur.style.removeProperty('--ry'); cur.classList.remove('rv-lean'); }
      cur = c;
      const b = e.target.closest?.('.btn');
      if (b) { const r = b.getBoundingClientRect(); b.style.translate = `${((e.clientX - r.left) / r.width - .5) * 10}px ${((e.clientY - r.top) / r.height - .5) * 8}px`; if (!b._m) { b._m = 1; b.addEventListener('pointerleave', () => { b.style.translate = ''; }); } }
      if (!c) return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--rx', ((.5 - y) * 7).toFixed(2) + 'deg'); c.style.setProperty('--ry', ((x - .5) * 9).toFixed(2) + 'deg'); c.style.setProperty('--gx', (x * 100).toFixed(1) + '%'); c.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
      c.classList.add('rv-lean');
    }, { passive: true });
  }
}

/* ---------- 5. services, as a gallery that slides sideways while the page scrolls down ---------- */
const svc = $('.page-home .services, main > #services.services');
if (svc) {
  svc.classList.add('rv-side');
  // a card reached with the Tab key is brought into view by scrolling to its place in the gallery
  const cards = $$('.svc-grid > li', svc);
  svc.addEventListener('focusin', (e) => {
    const i = cards.findIndex((c) => c.contains(e.target));
    if (i < 0 || getComputedStyle($('.wrap', svc)).position !== 'sticky' || !e.target.matches(':focus-visible')) return;
    const top = svc.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + (svc.offsetHeight - innerHeight) * Math.min(1, i / (cards.length - 1)), behavior: 'instant' });
  });

  // while the page scrolls, one card at a time takes the stage: it rests, lifts and is counted; the row slides only as far as the last card
  const grid = $('.svc-grid', svc), wrap = $('.wrap', svc), n = cards.length;
  if (!calm && grid && n > 1) {
    const meter = document.createElement('div');
    meter.className = 'svc-meter';
    meter.innerHTML = `<span class="svc-meter-n" aria-hidden="true"><b>01</b> / ${String(n).padStart(2, '0')}</span><span class="svc-meter-bar">${cards.map((c, i) => `<button type="button" aria-label="${$('.card-t', c)?.textContent || i + 1}"><i></i></button>`).join('')}</span>`;
    wrap.append(meter);
    const segs = $$('button', meter), num = $('b', meter);
    const at0 = (i) => svc.getBoundingClientRect().top + scrollY + (svc.offsetHeight - innerHeight) * (.03 + .94 * i / (n - 1));
    segs.forEach((b, i) => b.addEventListener('click', () => scrollTo({ top: at0(i), behavior: 'smooth' })));
    // three cards are always in view; the highlight walks along them, and from the third card on the row moves one card per step:
    // the newest card comes in from the right, the oldest leaves on the left
    let x = 0, want = 0, at = -1, win = -1, raf = 0;
    const ease = (t) => t * t * (3 - 2 * t);
    const step = () => cards[1].offsetLeft - cards[0].offsetLeft;
    const tick = () => {
      x += (want - x) * .14; if (Math.abs(want - x) < .3) x = want;
      grid.style.setProperty('--x', x.toFixed(1) + 'px');
      raf = x === want ? 0 : requestAnimationFrame(tick);
    };
    const read = () => {
      const on = getComputedStyle(wrap).position === 'sticky';
      svc.classList.toggle('is-js', on);
      if (!on) { grid.style.removeProperty('--x'); cards.forEach((c) => c.classList.remove('is-on', 'is-past', 'is-next')); at = win = -1; return; }
      const r = svc.getBoundingClientRect(), p = Math.min(1, Math.max(0, (-r.top / (svc.offsetHeight - innerHeight) - .03) / .94));
      const f = p * (n - 1), k = Math.floor(f), pos = Math.min(n - 1, k + ease(Math.min(1, Math.max(0, (f - k - .2) / .6)))), i = Math.round(pos);
      const s0 = Math.min(Math.max(0, n - 3), Math.max(0, pos - 2)), w = Math.round(s0);
      want = -s0 * step();
      if (i !== at) { at = i; num.textContent = String(i + 1).padStart(2, '0'); cards.forEach((c, j) => c.classList.toggle('is-on', j === i)); }
      if (w !== win) { win = w; cards.forEach((c, j) => { c.classList.toggle('is-past', j < w); c.classList.toggle('is-next', j > w + 2); }); }
      segs.forEach((b, j) => b.style.setProperty('--f', Math.min(1, Math.max(0, pos - j + 1)).toFixed(3)));
      if (!raf) raf = requestAnimationFrame(tick);
    };
    addEventListener('scroll', read, { passive: true }); addEventListener('resize', read); read();
  }
}
