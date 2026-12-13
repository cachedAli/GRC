/* revamp3d.js: the WebGL scenes (three.js r181, only the parts used here, in vendor/three.min.js).
   Every object is the thing the page talks about: a document being read, a framework binder,
   a control switch, a risk heat map, an auditor's magnifier, an access badge...
   Words on 3D surfaces are read from the page itself, so they can never disagree with it. */
import * as T from './vendor/three.min.js';

import { css, LIGHT, pick, rgb, TEAL, OBJ, ACC, LIME, AMBER, CORAL, clamp, lerp, smooth, std, glow, plastic, metal, rr, box, cyl, ball, at, group, tex, face, halo, pill, tube, V, check, stamp, doc, binder, toggle, evidence, heatmap, audit, dashboard, flow, hub, table, vendors, badges, servers, browser, sliders, layers, pen, gate, controls, checklist, shelf, plates, logoHub, globe, mat, useMaterials, studio } from './objects3d.js';
let CALM = false, env = null;

/* Build a scene in a quiet moment: the page idle and nobody scrolling. If the visitor gets close first, build it then. */
let queue = Promise.resolve(), lastScroll = 0;
addEventListener('scroll', () => { lastScroll = performance.now(); }, { passive: true });
function whenQuiet(el, go) {
  let done = false;
  const run = () => { if (!done) { done = true; io.disconnect(); go(); } };
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) run(); }, { rootMargin: '500px' });
  io.observe(el);
  queue = queue.then(() => new Promise((next) => { const wait = () => { if (done) return next(); if (performance.now() - lastScroll < 500) return setTimeout(wait, 250); (window.requestIdleCallback || setTimeout)(() => { if (performance.now() - lastScroll < 500) return wait(); run(); setTimeout(next, 700); }); }; setTimeout(wait, 900); }));
}

/* =============== a stage: renderer, lights, sizing, pausing =============== */
function stage(host, { fov = 30, z = 9, build, pin, eco, cap = 1.15, shadow = !eco, spin = false }) {
  const canvas = document.createElement('canvas'), phone = innerWidth < 760;
  let r;
  try { r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { return; }
  host.append(canvas);
  let dpr = Math.min(devicePixelRatio, eco ? 1 : cap);
  r.setPixelRatio(dpr);
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = LIGHT ? 1 : 1.05;
  r.shadowMap.enabled = shadow; r.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(fov, 1, .1, 60);
  scene.environment = env; scene.environmentIntensity = eco ? 1.4 : LIGHT ? 4.6 : 4;
  if (!env) scene.add(new T.HemisphereLight(0xffffff, 0x24302d, 1.5));

  cam.position.set(0, 0, z);
  const key = new T.DirectionalLight(0xffffff, env ? 1.3 : 2.1); key.position.set(2.6, 6, 5); key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 512 : 1024); key.shadow.bias = -.0006; key.shadow.normalBias = .02; key.shadow.radius = 7; Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 18 }); scene.add(key);
  if (!LIGHT) { const rim = new T.DirectionalLight(TEAL, 1.6); rim.position.set(-5, 3, -5); scene.add(rim); }
  const m = useMaterials();
  const ctx = { scene, cam, host, w: 1, h: 1, mx: 0, my: 0, phone, spin: 0, tip: 0 };
  const frame = build(ctx);
  scene.traverse((o) => { if (o.isMesh && !o.material.transparent && !o.userData.flat) { o.castShadow = true; o.receiveShadow = true; } });
  let ready = false, visible = true, raf = 0, t = 0, last = 0, slow = 0, tx = 0, ty = 0, frames = 0;
  const size = () => { if (!ready) return; const w = host.clientWidth, h = host.clientHeight; if (!w || !h || (w === ctx.w && h === ctx.h)) return; ctx.w = w; ctx.h = h; cam.aspect = w / h; cam.updateProjectionMatrix(); r.setSize(w, h, false); ctx.resize?.(); paint(); };
  const paint = () => { frame(t, ctx); r.render(scene, cam); };
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000 || 0)); last = now; t += dt;
    if (!ctx.held) { ctx.vx = (ctx.vx || 0) * .95; ctx.spin += ctx.vx; ctx.spin *= .985; ctx.tip *= .95; }
    ctx.mx += (tx - ctx.mx) * .05; ctx.my += (ty - ctx.my) * .05;
    // too slow here? render fewer pixels (before drawing: resizing wipes the canvas, and a wiped frame shows as a dark flash)
    if (++frames > 40) { slow = dt > .022 ? slow + 1 : Math.max(0, slow - 1); if (slow > 20 && dpr > .8) { dpr = Math.max(.75, dpr * .85); r.setPixelRatio(dpr); r.setSize(ctx.w, ctx.h, false); slow = 0; } }
    paint();
  };
  const run = () => { const on = ready && visible && !document.hidden && !CALM; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } };
  new ResizeObserver(size).observe(host);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(pin || host);
  // a sticky hero stays "intersecting" behind the sheets that cover it, so also watch the scroll
  if (pin?.matches('.page-hero,.m-hero')) addEventListener('scroll', () => { const v = scrollY < pin.offsetHeight; if (v !== visible) { visible = v; run(); } }, { passive: true });
  document.addEventListener('visibilitychange', run);
  addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; }, { passive: true });
  if (spin && matchMedia('(pointer: fine)').matches) {
    let px = 0, py = 0;
    const free = (e) => { const b = canvas.getBoundingClientRect(); return e.button === 0 && e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom && !e.target.closest('a, button, input, select, textarea, p, h1, h2, h3, dl, li, nav, label'); };
    pin.addEventListener('pointermove', (e) => { const on = ctx.held || free({ ...{ button: 0 }, clientX: e.clientX, clientY: e.clientY, target: e.target }); pin.style.cursor = ctx.held ? 'grabbing' : on ? 'grab' : ''; });
    pin.addEventListener('pointerdown', (e) => { if (!free(e)) return; ctx.held = true; px = e.clientX; py = e.clientY; pin.setPointerCapture(e.pointerId); e.preventDefault(); if (CALM) return; });
    pin.addEventListener('pointermove', (e) => { if (!ctx.held) return; ctx.vx = (e.clientX - px) * .009; ctx.spin += ctx.vx; ctx.tip = clamp(ctx.tip + (e.clientY - py) * .006, -.7, .7); px = e.clientX; py = e.clientY; if (CALM) paint(); });
    ['pointerup', 'pointercancel'].forEach((n) => pin.addEventListener(n, () => { ctx.held = false; pin.style.cursor = ''; }));
  }
  if (CALM) t = 4;
  // compile the shaders off the main path, so nothing hitches under the visitor's scroll
  r.compileAsync(scene, cam).catch(() => {}).then(() => { ready = true; size(); run(); requestAnimationFrame(() => host.classList.add('is-ready')); });
  return ctx;
}
function mount(parent, cls, where = 'prepend') {
  const have = parent.querySelector(`:scope > .${cls}`); // the page may already hold it, with a still picture of the scene in it
  if (have) return have;
  const d = document.createElement('div');
  d.className = cls; d.setAttribute('aria-hidden', 'true');
  parent[where](d);
  return d;
}

/* =============== the records hall: each framework's binder on the shelves =============== */
function recordsHall(scene, names, phone) {
  // the place: a records hall. Each framework the product ships has its binder on the shelf
      const hall = new T.Group(), L = 34, HW = 4.6, tiers = 5, rowH = 1.34, y0 = -2.35, bw = .34;
      scene.fog = new T.Fog(new T.Color(pick('--night')), 9, phone ? 24 : 31);
      const per = Math.floor(L / bw), N = per * tiers * 2, o3 = new T.Object3D(), col = new T.Color(), flat = (x) => { x.userData.flat = true; return x; };
      const bind = flat(new T.InstancedMesh(new T.BoxGeometry(.68, 1, .3), std(0xffffff, { roughness: .55, metalness: .25 }), N)), lab = flat(new T.InstancedMesh(new T.PlaneGeometry(.17, .42), new T.MeshBasicMaterial({ color: 0xffffff }), N));
      const tones = [0x10211e, 0x14302b, 0x0d1a18, 0x1b3b34, 0x22302e, 0x0f2a25]; let c0 = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const spines = [];
      for (let side = -1; side <= 1; side += 2) for (let w = 0; w < tiers; w++) for (let i = 0; i < per; i++) {
        const gap = rnd() > .955, h = gap ? .001 : lerp(.84, 1.02, rnd()), z = 7 - i * bw - .17, x = side * (HW + .34 + rnd() * .05), y = y0 + w * rowH + h / 2 + .06;
        o3.rotation.set(0, 0, 0); o3.position.set(x, y, z); o3.scale.set(1, h, 1); o3.updateMatrix(); bind.setMatrixAt(c0, o3.matrix); bind.setColorAt(c0, col.set(tones[Math.floor(rnd() * 6)]).multiplyScalar(1.5));
        o3.position.set(x - side * .345, y + .12, z); o3.rotation.y = -side * Math.PI / 2; o3.scale.setScalar(gap ? .001 : 1); o3.updateMatrix(); lab.setMatrixAt(c0, o3.matrix); lab.setColorAt(c0, col.set(0x8fb0a6).multiplyScalar(.25 + rnd() * .4)); c0++;
        if (!gap && (w === 2 || w === 1 || w === 3) && i > 12 && i % 5 === 2 && spines.length < names.length * 2) spines.push([x - side * .37, y, z, side]);
      }
      hall.add(bind, lab);
      const lit = [];
      names.forEach((name, i) => {
        const sp = spines[Math.floor((i + .5) * spines.length / names.length)]; if (!sp) return;
        const t = tex(128, 420, (x, w, h) => { x.fillStyle = '#E9EFEC'; x.fillRect(0, 0, w, h); x.fillStyle = `rgb(${pick('--a').split(/\s+/).join(',')})`; x.fillRect(0, 0, w, 26); x.translate(w / 2 + 4, h / 2 + 10); x.rotate(-Math.PI / 2); x.fillStyle = '#0B1A17'; x.textAlign = 'center'; x.textBaseline = 'middle'; let z = 58; x.font = `700 ${z}px \"Mona Sans\", sans-serif`; z = Math.min(z, z * (h - 60) / x.measureText(name).width); x.font = `700 ${z}px \"Mona Sans\", sans-serif`; x.fillText(name, 0, 0); });
        const p = flat(new T.Mesh(new T.PlaneGeometry(.31, 1), new T.MeshBasicMaterial({ map: t, color: 0xb9c4c0 }))); p.position.set(sp[0], sp[1], sp[2]); p.rotation.y = -sp[3] * Math.PI / 2; hall.add(p); lit.push([name, p]);
      });
      const boardM = std(0x0b1513, { roughness: .4, metalness: .6 }), led = new T.MeshBasicMaterial({ color: TEAL.clone().multiplyScalar(.75) });
      for (const side of [-1, 1]) for (let w = 0; w <= tiers; w++) { hall.add(at(flat(box(.9, .07, L, boardM)), side * (HW + .4), y0 + w * rowH, 7 - L / 2)); if (w) hall.add(at(flat(box(.02, .018, L, led)), side * (HW - .04), y0 + w * rowH - .05, 7 - L / 2)); }
      for (const side of [-1, 1]) for (let i = 0; i <= 8; i++) hall.add(at(flat(box(.94, tiers * rowH, .07, boardM)), side * (HW + .4), y0 + tiers * rowH / 2, 7 - i * (L / 8)));
      // the polished floor: the hall again, upside down, under dark glass
      const mirror = hall.clone(); mirror.scale.y = -1; mirror.position.y = 2 * y0;
      const floor = flat(new T.Mesh(new T.PlaneGeometry(40, 80), new T.MeshBasicMaterial({ color: new T.Color(pick('--night')), transparent: true, opacity: .8, fog: true, depthWrite: false }))); floor.renderOrder = -1; floor.rotation.x = -Math.PI / 2; floor.position.y = y0 - .002;
      const place = new T.Group(); place.add(hall, mirror, floor, at(halo(TEAL, 16, 1), 0, .8, 7 - L)); scene.add(place);
      const lamp = new T.PointLight(TEAL, 34, 13, 1.6); place.add(lamp);
      const lamp2 = new T.PointLight(0xffffff, 26, 14, 1.6); lamp2.position.set(0, 3, 2); place.add(lamp2);
  return { place, lamp, lit };
}
/* =============== home hero: one document, read once, linked to many =============== */
function homeHero(el) {
  const demo = el.querySelector('.hero-demo');
  const names = [...document.querySelectorAll('.fwm-track:first-child .fwm-name')].map((n) => n.textContent.trim());
  const rows = [...demo.querySelectorAll('.rec-row')].map((r) => ({ text: r.querySelector('.rec-k').textContent.trim(), state: r.querySelector('.chip').textContent.trim(), btn: r.querySelector('[data-confirm]'), k: 0 }));
  const title = demo.querySelector('.io-in .rec-title').textContent.trim(), meta = demo.querySelector('.io-in .rec-meta').textContent.trim();
  const host = mount(el, 'rv-stage');
  stage(host, {
    fov: 32, z: 10.5, pin: el, cap: 1, shadow: false,
    build({ scene, cam, phone }) {
      const world = new T.Group(); scene.add(world);
      const d = doc({ title, meta, hot: [1, 5, 10] }); world.add(d);
      const links = new T.Group(); world.add(links);
      // the suggested clauses
      const draw = (row, on) => (x, w, h) => {
        x.clearRect(0, 0, w, h);
        pill(x, 4, 4, w - 8, h - 8, 34, on ? 'rgba(24,62,30,.96)' : 'rgba(14,38,33,.97)');
        x.lineWidth = 4; x.setLineDash(on ? [] : [14, 10]); x.strokeStyle = on ? '#8CF05A' : '#1ED4B0'; x.beginPath(); x.roundRect(5, 5, w - 10, h - 10, 34); x.stroke(); x.setLineDash([]);
        x.fillStyle = '#F1FBF8'; let s = 42; x.font = `750 ${s}px \"Mona Sans\", sans-serif`; s = Math.min(s, s * (w - 80) / x.measureText(row.text).width); x.font = `750 ${s}px \"Mona Sans\", sans-serif`; x.textBaseline = 'middle'; x.fillText(row.text, 40, h * .36);
        x.fillStyle = on ? '#8CF05A' : '#FFC061'; x.beginPath(); x.arc(52, h * .68, 10, 0, 7); x.fill(); x.font = '500 30px "Mona Sans", sans-serif'; x.fillText(on ? 'Linked' : row.state, 76, h * .69);
      };
      rows.forEach((row, i) => {
        const y = 1.25 - i * 1.3, z = [.5, 1, .3][i], a = V(1.02, .62 - i * .72, .05), b = V(1.6, y, z);
        const u = { t: { value: 0 }, on: { value: 0 } };
        const curve = new T.CubicBezierCurve3(a, V(1.5, a.y, .3), V(1.3, y, z), b);
        const tb = new T.Mesh(new T.TubeGeometry(curve, 60, .022, 8), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t,on;varying vec2 v;void main(){float d=step(.45,fract(v.x*16.-t*1.2));float p=smoothstep(.14,0.,abs(fract(v.x-t*.35)-.5));vec3 c=mix(vec3(.12,.83,.69),vec3(.55,.94,.35),on);gl_FragColor=vec4(c*(.9+p*1.6),mix(d*.75+p*.5,1.,on));}' }));
        const t0 = tex(512, 176, draw(row, false)), t1 = tex(512, 176, draw(row, true)), card = face(1.9, .653, t0, { side: T.DoubleSide });
        card.position.set(b.x + .95, b.y, b.z); const h = halo(LIME, 3, 0); h.position.copy(card.position); h.position.z -= .2;
        links.add(tb, card, h); Object.assign(row, { u, card, t0, t1, h, y });
      });
      const { place, lamp, lit } = recordsHall(scene, names, phone);
      world.add(at(halo(TEAL, 8, .28), 0, 0, -1.6));
      const NP = phone ? 10 : 22, sheets = new T.InstancedMesh(new T.PlaneGeometry(.42, .56), std(0xf4f8f6, { roughness: .9, metalness: 0, side: T.DoubleSide }), NP), so = new T.Object3D(), sd = Array.from({ length: NP }, (_, i) => [(((i * 37) % 23) / 23 - .5) * 9, (((i * 53) % 19) / 19 - .5) * 5, (i / NP) * 26, .3 + ((i * 29) % 13) / 13]);
      sheets.userData.flat = true; sheets.frustumCulled = false; scene.add(sheets);
      const fly = (t, s) => { sd.forEach(([x, y, z, v], i) => { const q = ((z + t * v * 1.1 + s * 8) % 26); so.position.set(x + Math.sin(t * v + i) * .6, y + Math.sin(t * .7 * v + i * 2) * .5, -28 + q); so.rotation.set(t * v * .7 + i, t * v * .5 + i * 2, Math.sin(t * v + i)); so.scale.setScalar(Math.min(1, q / 5) * Math.min(1, (26 - q) / 3)); so.updateMatrix(); sheets.setMatrixAt(i, so.matrix); }); sheets.instanceMatrix.needsUpdate = true; };
      let sp = 0, clear = 0, scrim = '', elH = 0, filmH = 1, fp = 0; const inner = el.querySelector('.hero-inner'), film = el.querySelector('.fm'), litC = new T.Color(0x8ce05a).multiplyScalar(1.3), dimC = new T.Color(0xaab5b1), rows3 = (n) => rows.some((x) => x.k > .5 && x.text.startsWith(n)); const word = el.querySelector('.ht-a .w'), aside = () => { elH = inner.offsetHeight + innerHeight * .18; filmH = film.offsetHeight; clear = (word.getBoundingClientRect().right / innerWidth) * 2 - 1; }; aside(); addEventListener('resize', aside);
      return (t, c) => {
        const raw = clamp(scrollY / Math.max(1, elH - innerHeight * 1.05)); sp += (raw - sp) * (CALM ? 1 : .09);
        const s = smooth(sp), intro = CALM ? 1 : 1 - Math.pow(1 - clamp(t / 1.8), 4);
        const halfW = Math.tan((32 * Math.PI) / 360) * 10.5 * cam.aspect, wide = cam.aspect > 1.15;
        if (wide) { world.position.set(lerp(Math.max(halfW * .3, clear * halfW + 1), -halfW * .6, s), lerp(.25, 0, s), 0); world.rotation.y = lerp(-.3, .16, s) + c.mx * .22; world.scale.setScalar(lerp(.35, 1, intro) * lerp(.78, .87, s)); } else { const k = smooth(clamp((sp - .1) * 6)); world.position.set(lerp(-.3, -.75, s), lerp(-1.2, .2, k), -1); world.rotation.y = lerp(-.3, .1, s) + c.mx * .2; world.scale.setScalar(Math.max(.001, k * clamp(cam.aspect * 1.05, .42, .9))); }
        // past the demo the film takes over: the document lifts away and the camera flies on down the hall behind it
        fp += (clamp((scrollY - elH + innerHeight * 1.05) / filmH) - fp) * (CALM ? 1 : .09); world.position.y += fp * 7; world.visible = fp < .9;
        world.rotation.x = .06 + c.my * .12; world.rotation.y -= (1 - intro) * .8;
        d.userData.update(t); d.position.y = Math.sin(t * .8) * .06;
        fly(t, s);
        rows.forEach((row, i) => { const on = row.btn.getAttribute('aria-pressed') === 'true'; row.k += ((on ? 1 : 0) - row.k) * .12; row.u.t.value = t; row.u.on.value = row.k; const mp = row.k > .5 ? row.t1 : row.t0; if (row.card.material.map !== mp) { row.card.material.map = mp; } row.card.position.y = row.y + Math.sin(t * .9 + i * 1.7) * .05; row.card.scale.setScalar(1 + Math.sin(clamp(row.k) * Math.PI) * .12); row.h.material.opacity = row.k * .4; });
        links.visible = true;
        const dolly = CALM ? 0 : Math.pow(1 - clamp(t / 2.4), 3) * .25; // a short push-in from the still picture
        place.position.set(wide ? lerp(2.3, -.6, s) : .4, 0, lerp(0, 10, s) + fp * 7 - dolly * 13); place.rotation.y = -c.mx * .05; place.scale.x = wide ? 1 : .46;
        const sc = (wide ? 1 - s : 1 - clamp(sp * 5) * .85).toFixed(2); if (sc !== scrim) host.style.setProperty('--scrim', scrim = sc); lamp.position.set(Math.sin(t * .5) * 2, .6, 2 - ((t * 2.2) % 26));
        lit.forEach(([name, p]) => { const row = rows3(name); p.material.color.lerp(row ? litC : dimC, .08); });
      };
    },
  });
}

/* =============== the 360 loop: six real things on one ring =============== */
function loopRing(el) {
  const fig = el.querySelector('.loop-figure'), rec = el.querySelector('.ring-record'), labels = [...el.querySelectorAll('.ring-label')];
  if (!fig) return;
  const host = mount(fig, 'rv-ring');
  const start = () => stage(host, {
    fov: 30, z: 10, pin: fig, cap: 1.35, shadow: false,
    build({ scene, cam }) {
      const ring = new T.Group(), m = useMaterials(); scene.add(ring);
      cam.position.set(0, 4.2, 11.6); cam.lookAt(0, .35, 0);
      const R = 2.55, items = [binder({ plain: true }), doc({ hot: [2, 6, 11], scan: false }), toggle(), evidence(), heatmap(3), audit()];
      const scale = [.42, .4, .46, .4, .38, .4];
      items.forEach((o, i) => { o.scale.setScalar(scale[i]); const g = new T.Group(); g.add(o); ring.add(g); items[i] = { o, g, s: scale[i] }; });
      const track = new T.Mesh(new T.TorusGeometry(R, .02, 10, 160), m.steel), prog = new T.Mesh(new T.TorusGeometry(R, .05, 12, 200), m.teal); track.rotation.x = prog.rotation.x = Math.PI / 2; const fl = new T.Group(); fl.add(track, prog); fl.position.y = -.75; ring.add(fl);
      const full = prog.geometry.index.count;
      const token = ball(.13, plastic(0xffffff)); token.add(halo(TEAL, 1.5, 1)); scene.add(at(token, 0, -.75, R + .02));
      const disc = new T.Mesh(new T.CircleGeometry(.95, 48), new T.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: .07, depthWrite: false })); disc.rotation.x = -Math.PI / 2; scene.add(at(disc, 0, -.8, R));
      scene.add(at(halo(TEAL, 5, .3), 0, -.4, R - .6));
      let pos = 0, fw = 1, fh = 1; const v = new T.Vector3(); new ResizeObserver(() => { fw = fig.clientWidth || 1; fh = fig.clientHeight || 1; }).observe(fig); fw = fig.clientWidth || 1; fh = fig.clientHeight || 1; labels.forEach((L) => { L.style.left = L.style.top = '0'; });
      return (t, c) => {
        const deg = +(/rotate\(([-\d.]+)/.exec(rec.getAttribute('transform') || '')?.[1] || 0), target = deg / 60; pos += (target - pos) * (CALM ? 1 : .16);
        items.forEach(({ o, g, s }, i) => {
          const a = (i - pos) * (Math.PI / 3), f = (Math.cos(a) + 1) / 2, k = lerp(.66, 1.34, f ** 2.2);
          g.position.set(Math.sin(a) * R, lerp(-.2, .42, f ** 3), Math.cos(a) * R); g.scale.setScalar(k);
          o.rotation.y = Math.sin(t * .5 + i) * .22 + c.mx * .5 - .12; if (i === 4) o.rotation.x = .25;
          o.userData.update?.(t + i);
          v.set(g.position.x, f < .5 ? g.position.y + .95 * k : -.98, g.position.z + (f < .5 ? 0 : .25)).project(cam);
          const L = labels[i], x = ((v.x + 1) / 2 - .5) * c.w + fw / 2, y = ((1 - v.y) / 2 - .5) * c.h + fh / 2;
          L.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,${f < .5 ? '-100%' : '0'}) scale(${lerp(.86, 1.2, f ** 2).toFixed(3)})`; L.style.opacity = lerp(.62, 1, f ** 1.5).toFixed(2);
        });
        // the part of the ring already travelled
        prog.rotation.z = Math.PI / 2; prog.geometry.setDrawRange(0, Math.floor((full * clamp(pos / 6)) / 6) * 6);
        token.position.y = -.75 + Math.sin(t * 2) * .03; disc.scale.setScalar(1 + Math.sin(t * 2) * .05);
      };
    },
  });
  // the figure only exists when the loop is pinned (tablet and up)
  if (fig.offsetWidth) whenQuiet(el, start);
  else { const ro = new ResizeObserver(() => { if (fig.offsetWidth) { ro.disconnect(); start(); } }); ro.observe(fig); }
}

/* =============== the world: the regions in the list, on a globe that turns to each =============== */
function world(sec) {
  const AT = { KSA: [24, 45], UAE: [24, 54], Pakistan: [30, 70], 'Sri Lanka': [7.5, 81], Singapore: [1.3, 103.8], EU: [50, 10], US: [39, -98] };
  const regions = [...sec.querySelectorAll('.fw-region')].map((e) => [e, e.querySelector('.fw-region-name span').textContent.trim()]);
  const pins = regions.filter(([, n]) => AT[n]).map(([, n]) => [n, ...AT[n]]);
  const host = mount(sec.querySelector('.sec-head'), 'rv-globe', 'after');
  let want = AT.KSA;
  regions.forEach(([e, n]) => { if (!AT[n]) return; e.addEventListener('pointerenter', () => { want = AT[n]; }); new MutationObserver(() => { if (e.classList.contains('is-live')) want = AT[n]; }).observe(e, { attributes: true, attributeFilter: ['class'] }); });
  whenQuiet(sec, () => stage(host, {
    fov: 30, z: 10, pin: host, cap: 1.35, shadow: false,
    build({ scene, cam }) {
      const g = globe(pins), tilt = new T.Group(); tilt.add(g); scene.add(tilt);
      let ry = 0, rx = 0;
      return (t, c) => {
        const near = cam.aspect < 1.3 ? 1 : 1.12; tilt.scale.setScalar(near);
        let d = (-want[1] * Math.PI / 180 - .25 - ry) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
        ry += d * (CALM ? 1 : .03); rx += (want[0] * Math.PI / 180 * .6 - rx) * .03;
        g.rotation.y = ry + Math.sin(t * .3) * .05 + c.mx * .2; tilt.rotation.x = rx + c.my * .1; g.userData.update(t);
      };
    },
  }));
}

/* =============== the closing band: the same hall, walked through =============== */
function closing(el) {
  const names = [...new Set([...document.querySelectorAll('.footer a[href*="frameworks/"]')].map((n) => n.textContent.trim()))].filter((n) => n.length < 14);
  const go = () => {
    const host = mount(el, 'rv-hall');
    stage(host, {
      fov: 34, z: 10, pin: el, eco: true,
      build({ scene, phone }) {
        const { place, lamp } = recordsHall(scene, names, phone);
        let top = 0, bh = 1; const where = () => { top = el.getBoundingClientRect().top + scrollY; bh = el.offsetHeight; }; where(); addEventListener('resize', where); let last = 0;
        return (t, c) => { if (t - last > 2) { last = t; where(); } const p = clamp((innerHeight - top + scrollY) / (innerHeight + bh)); place.position.set(phone ? 0 : 1.8, -.2, lerp(-3, 8, p)); place.rotation.y = -c.mx * .06; lamp.position.set(Math.sin(t * .5) * 2, .6, 2 - ((t * 2.2) % 26)); };
      },
    });
  };
  whenQuiet(el, go);
}

/* =============== inner-page heroes =============== */
const page = location.pathname.replace(/index(\.html)?$/, '').replace(/\.html$/, '').replace(/\/$/, '');
const OBJECT = {
  'modules/governance': () => pen(), 'modules/committees': () => table(), 'modules/evidence': () => evidence(), 'modules/vendors': () => vendors(), 'modules/cybersecurity': () => servers(), 'modules/workflow': () => flow(), 'modules/connectors': () => hub(), 'modules/assessments': () => checklist(), 'modules/controls': () => controls(), 'modules/risk': () => heatmap(), 'modules/audit': () => audit(), 'modules/insights': () => dashboard(), 'modules/access-reviews': () => badges(),
  'cybersecurity/api-security': () => browser(), 'cybersecurity/owasp-testing': () => browser(), 'cybersecurity/configuration-audits': () => sliders(), 'cybersecurity/identity-access-security': () => badges(), 'cybersecurity/infrastructure-security': () => servers(), 'cybersecurity/penetration-testing': () => servers({ target: true }), 'cybersecurity/risk-reporting': () => dashboard(), 'cybersecurity/vulnerability-assessment': () => servers(),
  'ai/capabilities': () => layers(), 'ai/studio': () => pen(), 'ai/trust': () => gate(), ai: () => layers(), platform: () => layers(),
  'services/grc-consulting': () => table(), 'services/regulatory-compliance': () => binder(), 'services/ai-governance': () => gate(), 'services/compliance-automation': () => flow(), 'services/risk-management': () => heatmap(), 'services/cybersecurity-assessment': () => servers(), 'services/policy-documentation': () => pen(), 'services/implementation-integration': () => hub(), 'services/training': () => checklist(), services: () => table(),
  'solutions/compliance': () => evidence(), 'solutions/governance': () => pen(), solutions: () => dashboard(),
  'resources/evidence-reuse': () => controls(), 'resources/policy-gap-analysis': () => audit(), 'resources/sama-csf-practical-map': () => checklist(), 'resources/glossary': () => doc({}), resources: () => binder(),
  integrations: () => hub(), hosting: () => servers({ clean: true }), roi: () => dashboard(), terms: () => doc({}), privacy: () => gate(),
};
// objects that must be seen from above
const TILT = new Set(['modules/risk', 'services/risk-management', 'modules/committees', 'services/grc-consulting', 'services', 'ai', 'ai/capabilities', 'platform']);

function pageHero(el) {
  let make, key = '';
  if (/\/frameworks\/.+/.test(page)) {
    const dt = [...el.querySelectorAll('.fl-stats div')].find((x) => /control|requirement|article|criteria|safeguard|objective|practice|section|clause/i.test(x.querySelector('dt')?.textContent || ''));
    const dd = dt?.querySelector('dd'), n = parseInt((dd?.dataset.v || dd?.textContent || '').replace(/[^\d]/g, ''), 10);
    make = () => plates(clamp(n || 96, 24, 420));
  } else if (/\/frameworks$/.test(page)) {
    const names = [...new Set([...document.querySelectorAll('main a[href$=".html"] :is(.fl-idx-name,.fw-name)')].map((n) => n.textContent.trim()))].slice(0, 25);
    make = () => (names.length > 8 ? shelf(names) : binder());
  } else {
    key = Object.keys(OBJECT).find((k) => page.endsWith('/' + k)) || '';
    make = OBJECT[key];
  }
  if (!make) return;
  const host = mount(el, 'rv-stage'), high = TILT.has(key), split = el.matches('.page-hero--split:not(.fl-hero)'), wide = innerWidth > 960, hv = wide ? document.documentElement.dataset.hero || 'right' : 'phone', side = ['right', 'left', 'poster'].includes(hv), strip = el.matches('.m-hero') && side, floaty = el.matches('.page-hero--split:not(.fl-hero)') && side;
  if (hv === 'center') { // the stage starts right under the words
    const set = () => { const a = el.querySelector('.page-hero-text .actions, .m-hero-text .actions, .page-hero-text > :last-child'); if (a) host.style.setProperty('inset', `${Math.round(a.getBoundingClientRect().bottom - el.getBoundingClientRect().top) - (el.matches('.fl-hero') ? 20 : 6)}px 0 auto 0`, 'important'); };
    set(); document.fonts.ready.then(set); addEventListener('resize', set);
  }
  stage(host, {
    fov: 28, z: floaty ? 7.4 : 8.6, pin: el, spin: true,
    build({ scene, cam }) {
      const D = floaty ? 7.4 : 8.6; cam.position.set(0, high ? D * .42 : D * .13, D * (high ? .92 : 1)); cam.lookAt(0, high ? 0 : -.1, 0);
      const set = new T.Group(), rig = new T.Group(), o = make(); rig.add(o); set.add(rig); scene.add(set); const fl = el.matches('.fl-hero'); set.position.set(!side || floaty || fl ? 0 : hv === 'left' ? -.3 : .38, strip ? (high ? .75 : .5) : 0, 0);
      scene.add(at(halo(TEAL, 7.5, .26), 0, 0, -2.4));
      // a soft contact shadow right under the object, not a hard cast one
      const sc = document.createElement('canvas'); sc.width = sc.height = 128; const g2 = sc.getContext('2d'), rg = g2.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, `rgba(6,40,34,${LIGHT ? .34 : .7})`); rg.addColorStop(.45, `rgba(6,40,34,${LIGHT ? .14 : .3})`); rg.addColorStop(1, 'rgba(6,40,34,0)'); g2.fillStyle = rg; g2.fillRect(0, 0, 128, 128);
      const ground = new T.Mesh(new T.PlaneGeometry(3.6, 3.6), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false })); ground.rotation.x = -Math.PI / 2; ground.position.y = high ? -1.15 : -1.45; ground.scale.set(1.2, 1, .8); rig.add(ground);
      return (t, c) => {
        const intro = CALM ? 1 : 1 - Math.pow(1 - clamp(t / 1.5), 4), s = clamp(scrollY / innerHeight), fit = clamp(cam.aspect / 1.05, .62, 1);
        rig.scale.setScalar(fit * (!wide ? 1 : fl ? (hv === 'duo' ? .86 : .92) : hv === 'center' || hv === 'pano' ? 1.12 : hv === 'window' || hv === 'duo' ? .98 : strip ? .76 : floaty ? .88 : .84) * lerp(.7, 1, intro)); rig.rotation.y = -.42 + Math.sin(t * .4) * .2 + c.mx * .7 + s * .9 - (1 - intro) * .8 + c.spin; rig.rotation.x = c.my * .28 + c.tip; rig.position.y = Math.sin(t * .9) * .04 + s * .5;
        o.userData.update?.(t);
      };
    },
  });
}

export async function start(calm) {
  CALM = calm;
  env = await studio();
  // canvas text needs the page's fonts
  try { await Promise.all(['700 40px "Mona Sans"', '430 30px "Mona Sans"'].map((f) => document.fonts.load(f))); } catch { /* system font is fine */ }
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) return;
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  const home = document.querySelector('main > .hero'), inner = document.querySelector('main > .page-hero, main > .m-hero'), loop = document.querySelector('[data-loop]');
  if (home) homeHero(home);
  if (inner) pageHero(inner);
  if (loop) loopRing(loop);
  const sec = document.querySelector('main > .frameworks .fw-index')?.closest('section');
  if (sec) world(sec);
  const cta = document.querySelector('main > .cta-band');
  if (cta) closing(cta);
}
