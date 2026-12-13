/* slots3d.js: the small live 3D graphics on cards and section heads.
   One hidden WebGL renderer draws every graphic on screen into one sheet, then each card copies its own
   tile. So fifty graphics cost one WebGL context, they scroll with the page exactly, and nothing off
   screen is drawn. */
import * as T from './vendor/three.min.js';
import { KINDS, useMaterials, studio, logoHub, LIGHT, TEAL } from './objects3d.js';

const SHEET = 1280, TURN = 4.6; // ms of drawing per frame before the rest wait for the next one

export async function start(calm) {
  const els = [...document.querySelectorAll('.rv-slot')];
  if (!els.length) return;
  let gl;
  try { gl = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { return; }
  gl.setPixelRatio(1); gl.setSize(SHEET, SHEET, false);
  gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1.02; gl.autoClear = false; gl.setScissorTest(true);
  const env = await studio();
  useMaterials();
  const things = new Map(), box = new T.Box3(), ball = new T.Sphere();
  const cam = new T.PerspectiveCamera(26, 1, .1, 60);

  // a soft contact shadow, drawn once
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sx = sc.getContext('2d'), gr = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,20,15,.3)'); gr.addColorStop(.5, 'rgba(0,20,15,.1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
  const shTex = new T.CanvasTexture(sc);

  const make = (kind, el) => {
    const scene = new T.Scene(), turn = new T.Group(), hold = new T.Group();
    let o;
    if (kind === 'logos') o = logoHub([...document.querySelectorAll('.ext-icon img')]); else o = (KINDS[kind] || KINDS.doc)();
    o.userData.update?.(1.3);
    box.setFromObject(o).getBoundingSphere(ball);
    o.position.sub(ball.center);
    hold.add(o); turn.add(hold); hold.scale.setScalar(1.55 / ball.radius); scene.add(turn);
    if (env) { scene.environment = env; scene.environmentIntensity = 4.4; } else scene.add(new T.HemisphereLight(0xffffff, 0x888888, 2));
    const key = new T.DirectionalLight(0xffffff, 1.2); key.position.set(2.5, 5, 4); scene.add(key);
    const sh = new T.Mesh(new T.PlaneGeometry(3, 3), new T.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = -1.42; scene.add(sh);
    return { scene, turn, o, flat: ['table', 'heatmap', 'layers', 'logos'].includes(kind) };
  };

  const dpr = Math.min(devicePixelRatio, 1.25);
  const slots = els.map((el, i) => ({ el, kind: el.dataset.o, seed: i * 1.7, on: false, born: 0, hover: 0, h: 0, mx: 0 }));
  const near = new Set();
  let raf = 0, cursor = 0;

  const io = new IntersectionObserver((es) => {
    es.forEach((e) => { const s = slots.find((x) => x.el === e.target); if (e.isIntersecting) near.add(s); else near.delete(s); });
    if (near.size && !raf && !document.hidden) raf = requestAnimationFrame(draw);
  }, { rootMargin: '420px 0px' });

  const fit = (s) => {
    const w = s.el.clientWidth, h = s.el.clientHeight;
    s.w = Math.max(2, Math.min(SHEET, Math.round(w * dpr))); s.hpx = Math.max(2, Math.min(SHEET, Math.round(h * dpr)));
    if (!s.cv) { s.cv = document.createElement('canvas'); s.el.append(s.cv); s.x = s.cv.getContext('2d'); }
    s.cv.width = s.w; s.cv.height = s.hpx; s.on = false; // resizing wiped it: draw it again even mid-scroll
  };
  const ro = new ResizeObserver((es) => es.forEach((e) => { const s = slots.find((x) => x.el === e.target); if (s.cv) fit(s); if (calm) requestAnimationFrame(draw); }));
  slots.forEach((s) => {
    io.observe(s.el); ro.observe(s.el);
    const card = s.el.closest('a, li, article, .card, .feat-card, .ctl, .host-card') || s.el;
    card.addEventListener('pointerenter', () => { s.hover = 1; });
    card.addEventListener('pointerleave', () => { s.hover = 0; });
  });

  // each kind is built once, one at a time, its shaders compiled before it is first drawn
  let chain = Promise.resolve(), moved = -1e4, odd = 0;
  function build(kind) {
    const th = make(kind); things.set(kind, th);
    chain = chain.then(() => gl.compileAsync(th.scene, cam)).catch(() => {}).then(() => { gl.setViewport(0, 0, 1, 1); gl.setScissor(0, 0, 1, 1); gl.render(th.scene, cam); th.ready = true; /* upload it now, not on the first draw under a scroll */ if (calm && !raf) raf = requestAnimationFrame(draw); });
  }
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
  const kinds = [...new Set(slots.map((s) => s.kind))];
  const ahead = () => { const k = kinds.find((x) => !things.has(x)); if (k) { build(k); chain.then(() => idle(ahead, { timeout: 1500 })); } };
  idle(ahead);
  addEventListener('scroll', () => { moved = performance.now(); }, { passive: true });

  function draw(now) {
    raf = 0;
    const list = [...near];
    if (!list.length || document.hidden) return;
    if (!calm && (odd ^= 1)) { raf = requestAnimationFrame(draw); return; } // 30 a second is plenty for something this small and slow
    const t0 = performance.now(), tiles = [];
    let x = 0, y = 0, row = 0, done = 0;
    gl.setScissor(0, 0, SHEET, SHEET); gl.setViewport(0, 0, SHEET, SHEET); gl.clear();
    for (; done < list.length; done++) {
      const s = list[(cursor + done) % list.length];
      if (!s.cv) fit(s);
      let th = things.get(s.kind);
      if (!th?.ready) { if (!th) build(s.kind); continue; }
      // once drawn, a graphic rests while the page is being scrolled: the scroll gets the whole frame
      if (s.on && now - moved < 140) continue;
      if (x + s.w > SHEET) { x = 0; y += row; row = 0; }
      if (y + s.hpx > SHEET) break;
      if (!s.born) s.born = now;
      const t = calm ? 2.6 : (now - s.born) / 1000, age = calm ? 1 : Math.min(1, t / 1.1), pop = 1 - Math.pow(1 - age, 4);
      s.h += (s.hover - s.h) * .1;
      th.o.userData.update?.(t + s.seed);
      th.turn.rotation.y = -.45 + Math.sin(t * .55 + s.seed) * .28 - (1 - pop) * 1.8 + s.h * .65;
      th.turn.rotation.x = (th.flat ? .42 : .1) + s.h * .1;
      th.turn.scale.setScalar((.5 + pop * .5) * (1 + s.h * .1));
      th.turn.position.y = Math.sin(t * 1.1 + s.seed) * .05;
      const a = s.w / s.hpx; cam.aspect = a; cam.position.set(0, .35, a < 1 ? 7.6 / a : 7.6); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
      gl.setViewport(x, y, s.w, s.hpx); gl.setScissor(x, y, s.w, s.hpx);
      gl.render(th.scene, cam);
      tiles.push([s, x, y]);
      x += s.w; row = Math.max(row, s.hpx);
      if (performance.now() - t0 > TURN || now - moved < 140) { done++; break; } // mid-scroll: one new graphic a frame at most
    }
    tiles.forEach(([s, tx, ty]) => { s.x.clearRect(0, 0, s.w, s.hpx); s.x.drawImage(gl.domElement, tx, SHEET - ty - s.hpx, s.w, s.hpx, 0, 0, s.w, s.hpx); if (!s.on) { s.on = true; s.el.classList.add('is-on'); } });
    cursor = list.length ? (cursor + done) % list.length : 0;
    if (!calm) raf = requestAnimationFrame(draw);
    else if (done < list.length) raf = requestAnimationFrame(draw);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && near.size && !raf) raf = requestAnimationFrame(draw); });
}
