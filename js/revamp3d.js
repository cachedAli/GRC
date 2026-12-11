/* revamp3d.js: the WebGL scenes (three.js r181, only the parts used here, in vendor/three.min.js).
   Every object is the thing the page talks about: a document being read, a framework binder,
   a control switch, a risk heat map, an auditor's magnifier, an access badge...
   Words on 3D surfaces are read from the page itself, so they can never disagree with it. */
import * as T from './vendor/three.min.js';

const css = getComputedStyle(document.documentElement);
const LIGHT = document.documentElement.hasAttribute('data-light');
const pick = (n) => css.getPropertyValue(n).trim();
const rgb = (n) => new T.Color().setRGB(...pick(n).split(/\s+/).map((v) => v / 255), T.SRGBColorSpace);
// the page's studio colour; lime, amber and coral keep their meaning on every page
let TEAL = rgb('--a'), OBJ = new T.Color(pick('--obj'));
const ACC = LIGHT ? new T.Color(pick('--ai')) : TEAL;
const LIME = 0x62c554, AMBER = 0xe0a03c, CORAL = 0xd14a42;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
let CALM = false;

/* =============== materials & small parts =============== */
const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .38, metalness: .25, ...o });
const glow = (color, k = .5) => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k * .35, roughness: .4 });
const plastic = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .34, metalness: .05, ...o });
const metal = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .36, metalness: .3, ...o });
const M = () => ({ dark: metal(OBJ), deep: metal(new T.Color(LIGHT ? 0x2b2f36 : 0x3d474e).lerp(OBJ, .25)), paper: std(0xfbfbf9, { metalness: 0, roughness: .85 }), steel: std(0xd3d7da, { metalness: .45, roughness: .28 }), teal: plastic(ACC), lime: plastic(LIME), amber: plastic(AMBER), coral: plastic(CORAL) });
let m;

function rr(w, h, d, r = .12, mat = m.dark, bevel = .03) {
  const s = new T.Shape(), x = -w / 2, y = -h / 2;
  r = Math.min(r, w / 2 - .001, h / 2 - .001);
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -d / 2);
  return new T.Mesh(g, mat);
}
const box = (w, h, d, mat) => new T.Mesh(new T.BoxGeometry(w, h, d), mat);
const cyl = (r, h, mat, seg = 40) => new T.Mesh(new T.CylinderGeometry(r, r, h, seg), mat);
const ball = (r, mat) => new T.Mesh(new T.SphereGeometry(r, 28, 20), mat);
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const group = (...k) => { const g = new T.Group(); g.add(...k); return g; };

function tex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  draw(x, w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const face = (w, h, t, o = {}) => new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, ...o }));
let haloTex;
function halo(color, size, opacity = .6) {
  if (LIGHT) return new T.Group();
  opacity *= .4;
  haloTex ||= tex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.32)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  const s = new T.Sprite(new T.SpriteMaterial({ map: haloTex, color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
}
const pill = (x, X, Y, w, h, r, fill) => { x.fillStyle = fill; x.beginPath(); x.roundRect(X, Y, w, h, r); x.fill(); };
const tube = (a, b, c, d, r = .02, mat = m.teal) => new T.Mesh(new T.TubeGeometry(new T.CubicBezierCurve3(a, b, c, d), 40, r, 8), mat);
const V = (x, y, z) => new T.Vector3(x, y, z);

/* a check mark, extruded */
function check(s = 1, mat = m.deep) {
  const sh = new T.Shape();
  [[-.5, 0], [-.36, .14], [-.12, -.1], [.4, .42], [.54, .28], [-.12, -.38]].forEach(([x, y], i) => (i ? sh.lineTo(x * s, y * s) : sh.moveTo(x * s, y * s)));
  return new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .06 * s, bevelEnabled: false }), mat);
}
function stamp(r = .42) {
  const d = cyl(r, .12, m.lime); d.rotation.x = Math.PI / 2;
  const ring = new T.Mesh(new T.TorusGeometry(r * 1.02, r * .07, 12, 48), m.lime);
  return group(d, ring, at(check(r * 1.25), 0, 0, .06));
}

/* =============== the objects =============== */
let copy;
function pageCopy() {
  copy ||= [...document.querySelectorAll('main :is(p, li, dd):not(.sr-only, :has(p, li, a, span, button))')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).filter((t) => t.length > 50).slice(0, 16);
  return copy.length ? copy : [document.title];
}
function drawDoc(x, w, h, o = {}) {
  x.fillStyle = '#FDFDFB'; x.fillRect(0, 0, w, h);
  const p = w * .105, W = w - p * 2, title = o.title || (document.querySelector('h1 .m-name') || document.querySelector('h1'))?.textContent.trim() || document.title;
  x.fillStyle = '#14181B'; let fs = w * .058; x.font = `700 ${fs}px \"Mona Sans\", sans-serif`; fs = Math.min(fs, fs * (W) / x.measureText(title).width); x.font = `700 ${fs}px \"Mona Sans\", sans-serif`; x.fillText(title, p, h * .105);
  x.fillStyle = '#6A7276'; x.font = `500 ${w * .025}px "Mona Sans", sans-serif`; if (o.meta) x.fillText(o.meta, p, h * .137);
  x.fillStyle = '#14181B'; x.fillRect(p, h * .158, W, 2);
  const size = w * .0265, lh = size * 1.5; let y = h * .2, n = 0; const tint = `rgb(${pick('--a').split(/\s+/).join(',')},.38)`;
  x.font = `430 ${size}px "Mona Sans", sans-serif`;
  for (const [k, para] of pageCopy().entries()) {
    x.fillStyle = '#14181B'; x.font = `650 ${size}px "Mona Sans", sans-serif`; x.fillText(`${k + 1}.`, p, y); x.font = `430 ${size}px "Mona Sans", sans-serif`;
    let line = '';
    const put = () => { if (o.hot?.includes(n)) { x.fillStyle = tint; x.fillRect(p + w * .035, y - size * 1.02, x.measureText(line).width + 8, size * 1.42); } x.fillStyle = '#2E3539'; x.fillText(line, p + w * .04, y); y += lh; n++; };
    for (const word of para.split(' ')) { if (x.measureText(line + word).width > W - w * .05) { if (y > h * .91) break; put(); line = ''; } line += word + ' '; }
    if (y > h * .91) break;
    put(); y += lh * .55;
  }
  x.fillStyle = '#9AA1A4'; x.fillRect(p, h * .945, W, 1);
}
/* a paper document; opts.title/meta are page text */
function doc(o = {}) {
  const w = 2, h = 2.7, t = tex(o.title ? 1024 : 768, o.title ? 1382 : 1037, (x, W, H) => drawDoc(x, W, H, o));
  const g = new T.Group();
  for (let i = 2; i >= 1; i--) g.add(Object.assign(at(rr(w, h, .02, .07, m.paper, .006), i * .06, -i * .05, -i * .1)));
  const sheet = rr(w, h, .03, .07, m.paper, .008);
  const f = new T.Mesh(new T.PlaneGeometry(w - .06, h - .06), new T.MeshStandardMaterial({ map: t, roughness: .85, metalness: 0 }));
  g.add(sheet, at(f, 0, 0, .026));
  g.userData.map = t;
  if (o.scan !== false) {
    const beam = face(w, .9, tex(8, 128, (x) => { const k = x.createLinearGradient(0, 0, 0, 128); const c = pick('--a').split(/\s+/).join(','); k.addColorStop(0, `rgba(${c},0)`); k.addColorStop(.95, `rgba(${c},.32)`); k.addColorStop(.975, `rgba(${c},1)`); k.addColorStop(1, `rgba(${c},0)`); x.fillStyle = k; x.fillRect(0, 0, 8, 128); }), { side: T.DoubleSide });
    g.add(at(beam, 0, 0, .09));
    g.userData.update = (t2) => { const p = (t2 * .24) % 1; beam.position.y = lerp(h / 2 + .4, -h / 2 + .4, smooth(p)); beam.material.opacity = Math.sin(p * Math.PI) * .95; };
  }
  return g;
}
/* a regulator's framework: a ring binder with clause tabs */
function binder(o = {}) {
  const g = new T.Group(), w = 1.8, h = 2.35, d = .62, cover = o.mat || plastic(OBJ, { roughness: .6 });
  g.add(at(rr(w, h, .06, .06, cover, .02), 0, 0, d / 2), at(rr(w, h, .06, .06, cover, .02), 0, 0, -d / 2), at(rr(d + .1, h, .06, .05, cover, .02), -w / 2, 0, 0));
  g.children[2].rotation.y = Math.PI / 2;
  g.add(at(box(w - .16, h - .18, d - .12, m.paper), .02, 0, 0));
  [m.teal, m.paper, m.steel, m.teal, m.paper].forEach((c, i) => g.add(at(rr(.26, .26, .05, .05, c, .01), w / 2 + .06, .8 - i * .4, .18 - i * .09)));
  const label = face(1.06, .62, tex(512, 300, (x, W, H) => { pill(x, 0, 0, W, H, 14, '#FBFAF6'); x.strokeStyle = '#C9C4B6'; x.lineWidth = 3; x.strokeRect(16, 16, W - 32, H - 32); x.fillStyle = '#1A1D1F'; x.textAlign = 'center'; x.textBaseline = 'middle'; const t = (document.querySelector('h1 .m-name') || document.querySelector('h1'))?.textContent.trim() || ''; const words = t.split(' '), lines = t.length > 16 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [t]; let s = 64; x.font = `700 ${s}px \"Mona Sans\", sans-serif`; s = Math.min(s, s * (W - 80) / Math.max(...lines.map((l) => x.measureText(l).width))); x.font = `700 ${s}px \"Mona Sans\", sans-serif`; lines.forEach((l, i) => x.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * s * 1.25)); }));
  if (o.plain) g.add(at(rr(.95, .5, .015, .03, m.paper, .004), .05, .45, d / 2 + .055)); else g.add(at(label, .05, .4, d / 2 + .062));
  const eye = new T.Mesh(new T.TorusGeometry(.13, .03, 12, 36), m.steel); eye.rotation.y = Math.PI / 2; g.add(at(eye, -w / 2 - .05, -.75, 0));
  const sp = rr(.4, .9, .02, .03, m.paper, .004); sp.rotation.y = -Math.PI / 2; g.add(at(sp, -w / 2 - .05, .5, 0));
  return g;
}
/* a control: a switch that is on */
function toggle() {
  const g = new T.Group();
  const base = rr(2.5, 1.3, .34, .64, m.deep, .06), slot = rr(2.2, 1, .06, .5, m.teal, .02), knob = at(ball(.46, m.paper), .6, 0, .36);
  knob.scale.z = .6;
  const track = new T.Mesh(new T.TorusGeometry(.48, .03, 10, 48), m.lime);
  g.add(base, at(slot, 0, 0, .2), knob, at(track, .6, 0, .3));
  g.userData.update = (t) => { const c = (t % 5) / 5, on = c < .12 ? smooth(c / .12) : c > .94 ? smooth((1 - c) / .06) : 1; knob.position.x = track.position.x = lerp(-.6, .6, on); slot.material = on > .5 ? m.teal : m.dark; };
  return g;
}
/* evidence: a document, stamped as proof */
function evidence() {
  const g = new T.Group(), d = doc({ hot: [1, 6, 11] }), s = stamp(.5);
  d.rotation.z = .04;
  g.add(d, at(s, .82, -1, .24));
  g.userData.update = (t) => { d.userData.update?.(t); const k = (t % 6) / 6, drop = clamp((k - .5) / .09); s.position.z = lerp(1.5, .24, drop * drop); s.scale.setScalar(k < .5 ? 0.001 : k > .96 ? lerp(1, 0.001, (k - .96) / .04) : lerp(1.5, 1, drop)); };
  return g;
}
/* risk: the 5 by 5 heat map; the marker moves from inherent to residual */
function heatmap(n = 5) {
  const g = new T.Group(), s = 2.6 / n, hAt = (i, j) => .14 + .95 * ((i + j) / (2 * n - 2)) ** 1.7;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const k = (i + j) / (2 * n - 2), c = k < .3 ? 0x3f9e6c : k < .52 ? 0x9fb84e : k < .76 ? AMBER : CORAL, h = hAt(i, j);
    const b = box(s * .86, h, s * .86, plastic(c, { roughness: .3 }));
    g.add(at(b, (i - (n - 1) / 2) * s, h / 2 - .5, -(j - (n - 1) / 2) * s));
  }
  g.add(at(rr(3, 3, .08, .16, m.deep), 0, -.58, 0)); g.children.at(-1).rotation.x = -Math.PI / 2;
  const b = ball(.17, plastic(0xffffff)); g.add(b);
  const P = (i, j) => V((i - (n - 1) / 2) * s, hAt(i, j) - .5 + .2, -(j - (n - 1) / 2) * s), a = P(n - 1, n - 1), z = P(1, 0);
  g.userData.update = (t) => { const c = (t % 7) / 7, k = c < .25 ? 0 : c < .5 ? smooth((c - .25) * 4) : c < .9 ? 1 : 1 - smooth((c - .9) * 10); b.position.lerpVectors(a, z, k); b.position.y += Math.sin(k * Math.PI) * .8; };
  g.rotation.x = .12;
  return g;
}
/* audit: a magnifier over a checklist */
function audit() {
  const g = new T.Group(), page = rr(2.1, 2.7, .05, .08, m.paper, .01), glass = new T.Group();
  g.add(page);
  for (let i = 0; i < 5; i++) { const y = .95 - i * .47; g.add(at(rr(.24, .24, .03, .05, i < 4 ? m.lime : m.amber, .01), -.76, y, .05), at(rr(1.15, .09, .02, .04, std(0xbdd3cb, { metalness: 0 }), 0), .12, y + .04, .04)); if (i < 4) g.add(at(check(.2), -.76, y, .08)); }
  const ring = new T.Mesh(new T.TorusGeometry(.62, .07, 16, 60), m.steel), lens = new T.Mesh(new T.CircleGeometry(.6, 48), new T.MeshStandardMaterial({ color: 0x7df0d6, transparent: true, opacity: .2, roughness: .05, metalness: .3, emissive: TEAL, emissiveIntensity: .25, depthWrite: false })), hd = cyl(.085, .95, m.dark);
  hd.rotation.z = .785; hd.position.set(.8, -.8, 0);
  glass.add(ring, lens, hd); glass.position.z = .5; g.add(glass);
  g.userData.update = (t) => { const k = (t * .35) % 5; glass.position.set(-.35 + Math.sin(t * .8) * .22, lerp(.95, -.93, smooth(Math.abs(((t * .12) % 2) - 1))), .5); };
  return g;
}
/* dashboards: a panel whose bars are still moving */
function dashboard() {
  const g = new T.Group(), p = rr(3.3, 2.2, .1, .16, m.deep), bars = [];
  g.add(p, at(rr(.9, .1, .02, .05, m.steel, 0), -.95, .82, .1));
  for (let i = 0; i < 6; i++) { const b = box(.2, 1, .2, i === 4 ? m.lime : m.teal); b.geometry = b.geometry.clone().translate(0, .5, 0); bars.push(b); g.add(at(b, -1.3 + i * .32, -.8, .2)); }
  const a = new T.Mesh(new T.TorusGeometry(.44, .09, 14, 60, Math.PI * 1.5), m.lime), tr = new T.Mesh(new T.TorusGeometry(.44, .08, 14, 60), m.dark);
  g.add(at(tr, 1, .3, .16), at(a, 1, .3, .2));
  for (let i = 0; i < 3; i++) g.add(at(rr([.9, .7, .8][i], .08, .02, .04, m.steel, 0), 1, -.4 - i * .2, .1));
  g.userData.update = (t) => bars.forEach((b, i) => { b.scale.y = .45 + i * .13 + Math.sin(t * 1.1 + i * 1.3) * .12; });
  return g;
}
/* workflow: a record passing through steps, with a decision */
function flow() {
  const g = new T.Group(), pts = [V(-1.6, .7, 0), V(-.4, .7, 0), V(.75, .1, 0), V(1.65, .95, 0), V(1.65, -.85, 0)], nodes = [];
  pts.forEach((p, i) => { const n = i === 2 ? rr(.52, .52, .24, .05, m.amber) : rr(.78, .5, .24, .12, i === 3 ? m.lime : m.dark); if (i === 2) n.rotation.z = .785; n.position.copy(p); if (i < 2) n.add(at(rr(.4, .06, .02, .03, m.steel, 0), 0, .05, .16), at(rr(.26, .05, .02, .02, m.teal, 0), -.07, -.07, .16)); nodes.push(n); g.add(n); });
  nodes[3].add(at(check(.34), 0, 0, .16)); nodes[4].add(at(rr(.3, .07, .04, .03, m.coral, 0), 0, 0, .16));
  const curve = (a, b) => new T.CubicBezierCurve3(a, V(lerp(a.x, b.x, .5), a.y, 0), V(lerp(a.x, b.x, .5), b.y, 0), b);
  const cs = [[0, 1], [1, 2], [2, 3], [2, 4]].map(([a, b]) => curve(pts[a], pts[b]));
  cs.forEach((c) => g.add(new T.Mesh(new T.TubeGeometry(c, 30, .025, 8), m.teal)));
  const tok = ball(.11, glow(0xffffff, 1)); tok.add(halo(TEAL, .9, .9)); g.add(tok);
  g.userData.update = (t) => { const k = ((t * .45) % 3 + 3) % 3, i = Math.min(2, Math.floor(k)), c = i === 2 && Math.floor(t * .15) % 3 === 1 ? cs[3] : cs[Math.min(i, 2)]; tok.position.copy(c.getPoint(smooth(k - i))); tok.position.z = .3; };
  return g;
}
/* integrations: systems plugged into one hub, data flowing in */
function hub() {
  const g = new T.Group(), core = rr(.95, .95, .5, .2, m.dark), dots = [];
  g.add(core, at(rr(.5, .5, .04, .12, m.teal, .01), 0, 0, .3));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + .3, p = V(Math.cos(a) * 1.75, Math.sin(a) * 1.25, Math.sin(a * 2) * .4);
    const n = rr(.52, .52, .2, .12, m.paper); n.position.copy(p); n.add(at(rr(.22, .22, .03, .06, [m.teal, m.amber, m.lime][i % 3], .01), 0, 0, .13));
    const c = new T.CubicBezierCurve3(p, p.clone().multiplyScalar(.7).add(V(0, .12, .2)), p.clone().multiplyScalar(.4), V(0, 0, 0));
    const d = ball(.06, m.lime); dots.push([d, c, i / 7]);
    g.add(n, new T.Mesh(new T.TubeGeometry(c, 30, .022, 8), m.teal), d);
  }
  g.userData.update = (t) => dots.forEach(([d, c, o]) => d.position.copy(c.getPoint((t * .3 + o) % 1)));
  return g;
}
/* committees: the table, the seats, the minutes */
function table() {
  const g = new T.Group(), top = cyl(1.15, .1, m.dark, 64), edge = new T.Mesh(new T.TorusGeometry(1.15, .035, 10, 80), m.teal);
  edge.rotation.x = Math.PI / 2;
  g.add(top, edge, at(cyl(.16, .8, m.steel), 0, -.45, 0), at(cyl(.6, .06, m.steel), 0, -.85, 0));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, s = group(rr(.46, .46, .1, .16, i ? m.deep : m.teal), at(rr(.46, .56, .09, .16, i ? m.deep : m.teal), 0, .42, .24), at(cyl(.04, .46, m.steel, 12), 0, -.28, 0));
    s.children[0].rotation.x = Math.PI / 2; s.position.set(Math.sin(a) * 1.75, -.32, Math.cos(a) * 1.75); s.rotation.y = a; g.add(s);
    const pg = rr(.28, .38, .015, .03, m.paper, .004); pg.rotation.x = -Math.PI / 2; pg.rotation.z = a; g.add(at(pg, Math.sin(a) * .82, .07, Math.cos(a) * .82));
  }
  const mid = doc({ scan: false }); mid.scale.setScalar(.3); mid.rotation.x = -.5; g.add(at(mid, 0, .6, 0)); g.add(at(halo(TEAL, 1.8, .3), 0, .5, -.1));
  g.userData.update = (t) => { mid.position.y = .62 + Math.sin(t) * .05; mid.rotation.y = Math.sin(t * .5) * .5; };
  g.rotation.x = .28;
  g.scale.setScalar(.88);
  return g;
}
/* vendors: third parties around you, each with a risk dial */
function vendors() {
  const g = new T.Group(), me = rr(1, 1, .3, .24, m.teal); g.add(me, at(check(.5), 0, -.02, .18));
  const cards = [];
  [[-1.65, .9, LIME, .8], [1.65, 1, AMBER, .5], [-1.75, -.75, LIME, .9], [1.75, -.7, CORAL, .25], [0, 1.6, LIME, .7], [0, -1.55, AMBER, .55]].forEach(([x, y, c, v], i) => {
    const k = rr(.95, .66, .1, .12, m.deep), tr = new T.Mesh(new T.TorusGeometry(.17, .04, 10, 40), m.dark), a = new T.Mesh(new T.TorusGeometry(.17, .045, 10, 40, Math.PI * 2 * v), glow(c, .6));
    k.add(at(tr, -.22, 0, .08), at(a, -.22, 0, .1), at(rr(.34, .06, .02, .03, m.steel, 0), .2, .07, .08), at(rr(.24, .05, .02, .02, m.steel, 0), .15, -.07, .08));
    k.position.set(x, y, Math.cos(i) * .3); cards.push(k);
    g.add(k, tube(V(x * .72, y * .72, 0), V(x * .5, y * .5, .1), V(x * .4, y * .3, 0), V(0, 0, 0), .018));
  });
  g.userData.update = (t) => cards.forEach((k, i) => { k.position.z = Math.sin(t * .8 + i) * .18; k.rotation.y = Math.sin(t * .6 + i) * .14; });
  g.scale.setScalar(.88);
  return g;
}
/* access reviews: badges, kept or revoked */
function badges() {
  const g = new T.Group(), list = [];
  [[-1.1, -.1, -.3, 1], [0, .1, .25, 1], [1.1, -.1, -.3, 0]].forEach(([x, y, z, ok], i) => {
    const b = rr(1.15, 1.65, .06, .14, m.paper, .015), hat = rr(.36, .1, .05, .05, m.dark, .01), head = cyl(.2, .03, i === 1 ? m.teal : m.dark), body = new T.Mesh(new T.CircleGeometry(.34, 32, 0, Math.PI), i === 1 ? m.teal : m.dark), mk = ok ? stamp(.22) : group(Object.assign(cyl(.23, .1, m.coral), {}), at(rr(.22, .06, .05, .02, m.deep, 0), 0, 0, .08));
    if (!ok) mk.children[0].rotation.x = Math.PI / 2;
    head.rotation.x = Math.PI / 2;
    b.add(at(hat, 0, .68, .05), at(head, 0, .25, .05), at(body, 0, -.2, .05), at(rr(.7, .08, .02, .04, std(0xbdd3cb, { metalness: 0 }), 0), 0, -.42, .05), at(rr(.46, .06, .02, .03, std(0xd5e5de, { metalness: 0 }), 0), 0, -.57, .05), at(mk, .48, -.66, .12));
    b.add(tube(V(0, .8, 0), V(0, 1.2, 0), V(.1 * (i - 1), 1.5, -.1), V(.2 * (i - 1), 2.4, -.3), .03, i === 1 ? m.lime : m.teal));
    b.position.set(x, y - .3, z); b.rotation.y = -x * .22; list.push([b, mk]); g.add(b);
  });
  g.userData.update = (t) => list.forEach(([b, k], i) => { b.rotation.z = Math.sin(t * 1.1 + i * 1.4) * .04; const c = (t * .25 + i * .18) % 1; k.scale.setScalar(c < .12 ? .001 : lerp(1.7, 1, smooth(clamp((c - .12) / .06)))); });
  return g;
}
/* security: a server rack, scanned; one unit carries a finding */
function servers(o = {}) {
  const g = new T.Group(), leds = [];
  g.add(at(rr(2, 2.9, 1.2, .12, m.deep), 0, 0, -.1));
  for (let i = 0; i < 6; i++) {
    const u = rr(1.76, .36, .1, .06, m.dark, .015); g.add(at(u, 0, 1.08 - i * .43, .56));
    for (let j = 0; j < 3; j++) { const l = ball(.045, i === 3 && j === 0 && !o.clean ? m.coral : j === 1 ? m.lime : m.teal); leds.push(l); g.add(at(l, -.66 + j * .16, 1.08 - i * .43, .65)); }
    for (let j = 0; j < 5; j++) g.add(at(box(.09, .16, .02, m.deep), .2 + j * .14, 1.08 - i * .43, .64));
  }
  const sc = face(2.7, 1.9, tex(64, 64, (x) => { const k = x.createLinearGradient(0, 0, 0, 64); k.addColorStop(0, 'rgba(30,212,176,0)'); k.addColorStop(.5, 'rgba(120,255,226,.5)'); k.addColorStop(1, 'rgba(30,212,176,0)'); x.fillStyle = k; x.fillRect(0, 0, 64, 64); }), { side: T.DoubleSide, blending: T.AdditiveBlending });
  sc.rotation.x = -Math.PI / 2; g.add(sc);
  if (o.target) { const q = group(new T.Mesh(new T.TorusGeometry(.46, .03, 10, 48), m.coral), new T.Mesh(new T.TorusGeometry(.2, .025, 10, 40), m.coral)); for (let i = 0; i < 4; i++) { const b = box(.3, .03, .03, m.coral); b.position.set(Math.cos(i * Math.PI / 2) * .5, Math.sin(i * Math.PI / 2) * .5, 0); b.rotation.z = i * Math.PI / 2; q.add(b); } g.add(q); g.userData.q = q; }
  g.userData.update = (t) => { sc.position.y = Math.sin(t * .9) * 1.3; sc.material.opacity = .65; leds.forEach((l, i) => { l.visible = Math.sin(t * 4 + i * 1.9) > -.75; }); const q = g.userData.q; if (q) { const s = smooth(clamp(Math.sin(t * .5) * 1.4)); q.position.set(lerp(1, -.66, s), lerp(.9, -.21, s), .95); q.scale.setScalar(lerp(1.4, .8, s)); } };
  return g;
}
/* application & API testing: a browser window under test */
function browser() {
  const g = new T.Group(), w = rr(3.2, 2.2, .1, .14, m.deep); g.add(w, at(rr(3.1, .34, .04, .1, m.dark, .01), 0, .88, .08));
  [m.coral, m.amber, m.lime].forEach((c, i) => g.add(at(ball(.06, c), -1.36 + i * .19, .88, .14)));
  const rows = [];
  for (let i = 0; i < 6; i++) { const r = group(at(rr([1.5, 1.1, 1.7, .9, 1.4, 1.2][i], .1, .02, .05, i === 3 ? m.coral : i % 2 ? m.teal : m.steel, 0), [1.5, 1.1, 1.7, .9, 1.4, 1.2][i] / 2, 0, 0)); r.position.set(-1.3 + (i % 3) * .16, .46 - i * .26, .1); rows.push(r); g.add(r); }
  const ring = new T.Mesh(new T.TorusGeometry(.3, .05, 14, 48), m.steel), hd = cyl(.05, .5, m.dark); hd.rotation.z = .785; hd.position.set(.39, -.39, 0); const mg = group(ring, hd); g.add(mg);
  g.userData.update = (t) => { const k = (t * .3) % 6; mg.position.set(-.6 + Math.sin(t * .9) * .9, .46 - Math.abs(((t * .25) % 2) - 1) * 1.3, .45); rows.forEach((r, i) => { r.scale.x = .9 + Math.sin(t * 1.3 + i) * .1; }); };
  return g;
}
/* configuration audits: settings against a baseline */
function sliders() {
  const g = new T.Group(), k = []; g.add(rr(2.8, 2.4, .12, .16, m.deep));
  for (let i = 0; i < 4; i++) { const y = .8 - i * .53; const c = i === 2 ? m.amber : m.teal, b = ball(.17, m.paper); g.add(at(rr(2.2, .1, .05, .05, m.dark, .01), 0, y, .1), at(rr(.05, .34, .05, .02, m.lime, 0), .5, y, .12), at(b, 0, y, .2)); k.push([b, i, c]); }
  g.userData.update = (t) => k.forEach(([b, i]) => { b.position.x = i === 2 ? lerp(-.6, .5, smooth(clamp(Math.sin(t * .5) * .9 + .5))) : .5 + Math.sin(t * .7 + i) * .03; });
  return g;
}
/* the intelligence layer: one glowing layer under thirteen modules, on one data model */
function layers() {
  const g = new T.Group(), tiles = [];
  const slab = (y, mat, h = .16) => { const s = rr(3.2, 2.2, h, .2, mat); s.rotation.x = -Math.PI / 2; g.add(at(s, 0, y, 0)); return s; };
  slab(-.95, m.dark, .22); const ai = slab(-.2, m.teal, .1);
  for (let i = 0; i < 13; i++) { const c = i % 5, r = Math.floor(i / 5), t = rr(.48, .48, .2, .1, m.paper); t.rotation.x = -Math.PI / 2; t.add(at(rr(.22, .22, .02, .05, i === 6 ? m.steel : m.teal, 0), 0, 0, .15)); const p = at(group(t), -1.2 + c * .6 + (r === 2 ? .6 : 0), .5, -.65 + r * .64); tiles.push(p); g.add(p); }
  const pulses = tiles.map((p, i) => { const b = ball(.04, m.lime); b.position.x = p.position.x; b.position.z = p.position.z; g.add(b); return b; });
  g.add(at(halo(TEAL, 5, .25), 0, -.2, 0));
  g.userData.update = (t) => { tiles.forEach((p, i) => { p.position.y = .5 + Math.max(0, Math.sin(t * 1.2 - i * .5)) * .18; }); pulses.forEach((b, i) => { const k = (t * .5 + i * .31) % 1; b.position.y = lerp(-.15, .4, k); b.visible = i !== 6; }); ai.position.y = -.2 + Math.sin(t) * .02; };
  g.rotation.x = .16;
  return g;
}
/* Studio: a draft with proposed lines, and the pen */
function pen() {
  const g = new T.Group(), d = doc({ scan: false, hot: [5, 6, 7] }), p = group(at(cyl(.09, 1.3, m.teal, 24), 0, .75, 0), at(new T.Mesh(new T.ConeGeometry(.09, .24, 24), m.steel), 0, 0, 0), at(cyl(.092, .16, m.steel, 24), 0, 1.45, 0));
  p.children[1].rotation.x = Math.PI; p.rotation.set(.5, 0, -.5); g.add(d, p);
  g.userData.update = (t) => { const k = (t * .4) % 3, i = Math.floor(k); p.position.set(lerp(-.7, .62, k - i), .12 - i * .115 + .16 + Math.sin(t * 18) * .012, .22); };
  return g;
}
/* data protection: a page with its sensitive values struck out before it leaves */
function gate() {
  const g = new T.Group(), d = doc({ hot: [] }), bars = [], ink = std(0x101418, { roughness: .6, metalness: 0 });
  [[-.42, .78, .5], [.3, .61, .62], [-.2, .36, .42], [.42, .2, .34], [-.46, -.02, .56], [.18, -.2, .5], [-.1, -.46, .7], [.38, -.66, .4]].forEach(([x, y, w]) => { const b = box(w, .075, .03, ink); b.position.set(x, y, .05); bars.push([b, w, y]); g.add(b); });
  g.add(d);
  g.userData.update = (t) => { d.userData.update?.(t); const p = (t * .24) % 1, y0 = lerp(1.75, -.95, smooth(p)); bars.forEach(([b, w, y]) => { const k = p > .97 ? 0 : clamp((y - y0 + .02) * 7); b.scale.x = Math.max(.001, k); b.visible = k > .02; }); };
  return g;
}
/* one implementation, inherited by many */
function controls() {
  const g = new T.Group(), t = toggle(); t.scale.setScalar(.62); g.add(at(t, -1.1, 0, 0));
  for (let i = 0; i < 5; i++) { const y = 1.3 - i * .65, p = rr(1, .44, .12, .12, m.paper); p.add(at(rr(.44, .07, .02, .03, m.dark, 0), -.1, 0, .09), at(ball(.07, m.lime), .32, 0, .09)); g.add(at(p, 1.45, y, 0), tube(V(-.35, 0, 0), V(.3, 0, 0), V(.3, y, 0), V(.95, y, 0), .022)); }
  g.userData.update = (x) => t.userData.update(x);
  g.scale.setScalar(.86);
  return g;
}
/* assessments: statements being answered one by one */
function checklist() {
  const g = new T.Group(), b = rr(2.1, 2.8, .1, .12, m.dark), p = at(rr(1.85, 2.45, .03, .05, m.paper, .008), 0, -.06, .09), clip = at(rr(.7, .24, .16, .08, m.steel), 0, 1.34, .12), ticks = []; g.add(b, p, clip);
  for (let i = 0; i < 5; i++) { const y = .85 - i * .45, c = group(rr(.26, .26, .05, .06, m.lime, .01), at(check(.24), 0, 0, .03)); g.add(at(rr(.28, .28, .02, .06, std(0xd5e5de, { metalness: 0 }), 0), -.62, y, .12), at(rr(1, .09, .02, .04, std(0xbdd3cb, { metalness: 0 }), 0), .2, y, .12), at(c, -.62, y, .16)); ticks.push(c); }
  g.userData.update = (t) => ticks.forEach((c, i) => { const k = (t * .7) % 7; c.scale.setScalar(k > i + .6 ? lerp(1.4, 1, clamp((k - i - .6) * 5)) : .001); });
  return g;
}
/* the library: binders on a shelf, spines named by the page */
function shelf(names) {
  const g = new T.Group(), n = names.length, cols = [0x0e6657, 0x123c36, 0x1c2a2e, 0xe9ece8, 0x1b8a76], rows = Math.min(3, Math.ceil(n / 9)), per = Math.ceil(n / rows), bs = [];
  for (let r = 0; r < rows; r++) g.add(at(rr(per * .37 + .5, .08, .9, .03, m.dark, .01), 0, 1.02 - r * 1.36 - .62, 0));
  names.forEach((name, i) => {
    const r = Math.floor(i / per), c = i % per, b = rr(.27, 1.08, .62, .04, std(cols[(i * 7 + r) % 5], { roughness: .5 }), .02), light = (i * 7 + r) % 5 === 3;
    const t = tex(128, 512, (x) => { x.translate(64, 256); x.rotate(-Math.PI / 2); x.fillStyle = light ? '#04110F' : '#F1FBF8'; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = 62; x.font = `700 ${s}px \"Mona Sans\", sans-serif`; s = Math.min(s, s * (400) / x.measureText(name).width); x.font = `700 ${s}px \"Mona Sans\", sans-serif`; x.fillText(name, 0, 0); });
    b.add(at(face(.25, 1, t), 0, 0, .335)); b.position.set((c - (per - 1) / 2) * .37, 1.02 - r * 1.36, 0); bs.push(b); g.add(b);
  });
  g.scale.setScalar(.74); g.position.y = .28;
  g.userData.update = (t) => { const k = Math.floor(t / 1.6) * 7 % n, f = (t / 1.6) % 1; bs.forEach((b, i) => { const on = i === k ? Math.sin(f * Math.PI) : 0; b.position.z = on * .5; }); };
  return g;
}
/* a framework: every plate is one of its controls */
function plates(n) {
  const g = new T.Group(), per = clamp(Math.round(Math.sqrt(n * 3.2)), 12, 44), rows = Math.ceil(n / per), R = 1.75, geo = new T.BoxGeometry(Math.min(.3, (Math.PI * 2 * R / per) * .78), Math.min(.4, (3 / rows) * .76), .05);
  const im = new T.InstancedMesh(geo, std(0xffffff, { roughness: .4, metalness: .2 }), n), o = new T.Object3D(), col = new T.Color(), step = Math.min(.5, 3 / rows);
  for (let i = 0; i < n; i++) { const a = ((i % per) / per) * Math.PI * 2, y = ((rows - 1) / 2 - Math.floor(i / per)) * step; o.position.set(Math.sin(a) * R, y, Math.cos(a) * R); o.rotation.y = a; o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, col.copy(OBJ)); }
  g.add(im, at(halo(TEAL, 4, .3), 0, 0, 0));
  let was = -1; const dim = OBJ.clone(), lit = new T.Color(LIME), mid = new T.Color(TEAL);
  g.userData.update = (t) => { im.rotation.y = t * .16; const k = Math.floor(((t * .09) % 1.25) * n); if (k === was) return; was = k; for (let i = 0; i < n; i++) im.setColorAt(i, i < k - 6 ? lit : i < k ? mid : dim); im.instanceColor.needsUpdate = true; };
  g.rotation.x = .22;
  return g;
}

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
function stage(host, { fov = 30, z = 9, build, pin, eco, cap = 1.5, shadow = !eco }) {
  const canvas = document.createElement('canvas'), phone = innerWidth < 760;
  let r;
  try { r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { return; }
  host.append(canvas);
  let dpr = Math.min(devicePixelRatio, eco ? 1 : cap);
  r.setPixelRatio(dpr);
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = LIGHT ? 1 : 1.05;
  r.shadowMap.enabled = shadow; r.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(fov, 1, .1, 60);
  scene.add(new T.HemisphereLight(0xffffff, LIGHT ? 0xb9c2be : 0x24302d, eco ? 1.1 : LIGHT ? 2 : 1.5));

  cam.position.set(0, 0, z);
  const key = new T.DirectionalLight(0xffffff, 2.1); key.position.set(2.6, 6, 5); key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 512 : 1024); key.shadow.bias = -.0006; key.shadow.normalBias = .02; key.shadow.radius = 7; Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 18 }); scene.add(key);
  const fill = new T.DirectionalLight(0xffffff, LIGHT ? .9 : .7); fill.position.set(-6, 1, 5); scene.add(fill);
  if (!LIGHT) { const rim = new T.DirectionalLight(TEAL, 1.6); rim.position.set(-5, 3, -5); scene.add(rim); }
  m = M();
  const ctx = { scene, cam, host, w: 1, h: 1, mx: 0, my: 0, phone };
  const frame = build(ctx);
  scene.traverse((o) => { if (o.isMesh && !o.material.transparent && !o.userData.flat) { o.castShadow = true; o.receiveShadow = true; } });
  let ready = false, visible = true, raf = 0, t = 0, last = 0, slow = 0, tx = 0, ty = 0, frames = 0;
  const size = () => { if (!ready) return; const w = host.clientWidth, h = host.clientHeight; if (!w || !h || (w === ctx.w && h === ctx.h)) return; ctx.w = w; ctx.h = h; cam.aspect = w / h; cam.updateProjectionMatrix(); r.setSize(w, h, false); ctx.resize?.(); paint(); };
  const paint = () => { frame(t, ctx); r.render(scene, cam); };
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000 || 0)); last = now; t += dt;
    ctx.mx += (tx - ctx.mx) * .05; ctx.my += (ty - ctx.my) * .05;
    paint();
    // too slow here? render fewer pixels
    if (++frames > 40) { slow = dt > .026 ? slow + 1 : Math.max(0, slow - 1); if (slow > 24 && dpr > .8) { dpr = Math.max(.75, dpr * .8); r.setPixelRatio(dpr); r.setSize(ctx.w, ctx.h, false); slow = 0; } }
  };
  const run = () => { const on = ready && visible && !document.hidden && !CALM; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } };
  new ResizeObserver(size).observe(host);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(pin || host);
  // a sticky hero stays "intersecting" behind the sheets that cover it, so also watch the scroll
  if (pin?.matches('.page-hero,.m-hero')) addEventListener('scroll', () => { const v = scrollY < pin.offsetHeight; if (v !== visible) { visible = v; run(); } }, { passive: true });
  document.addEventListener('visibilitychange', run);
  addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; }, { passive: true });
  if (CALM) t = 4;
  // compile the shaders off the main path, so nothing hitches under the visitor's scroll
  r.compileAsync(scene, cam).catch(() => {}).then(() => { ready = true; size(); run(); requestAnimationFrame(() => host.classList.add('is-ready')); });
  return ctx;
}
function mount(parent, cls, where = 'prepend') {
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
    fov: 32, z: 10.5, pin: el, cap: 1.25, shadow: false,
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
      let sp = 0, clear = 0, scrim = '', elH = el.offsetHeight; const litC = new T.Color(0x8ce05a).multiplyScalar(1.3), dimC = new T.Color(0xaab5b1), rows3 = (n) => rows.some((x) => x.k > .5 && x.text.startsWith(n)); const word = el.querySelector('.ht-a .w'), aside = () => { elH = el.offsetHeight; clear = (word.getBoundingClientRect().right / innerWidth) * 2 - 1; }; aside(); addEventListener('resize', aside);
      return (t, c) => {
        const raw = clamp(scrollY / Math.max(1, elH - innerHeight * 1.05)); sp += (raw - sp) * (CALM ? 1 : .09);
        const s = smooth(sp), intro = CALM ? 1 : 1 - Math.pow(1 - clamp(t / 1.8), 4);
        const halfW = Math.tan((32 * Math.PI) / 360) * 10.5 * cam.aspect, wide = cam.aspect > 1.15;
        if (wide) { world.position.set(lerp(Math.max(halfW * .3, clear * halfW + 1), -halfW * .6, s), lerp(.25, 0, s), 0); world.rotation.y = lerp(-.3, .16, s) + c.mx * .22; world.scale.setScalar(lerp(.6, 1, intro) * lerp(.78, .87, s)); } else { const k = smooth(clamp((sp - .1) * 6)); world.position.set(lerp(-.3, -.75, s), lerp(-1.2, .2, k), -1); world.rotation.y = lerp(-.3, .1, s) + c.mx * .2; world.scale.setScalar(Math.max(.001, k * clamp(cam.aspect * 1.05, .42, .9))); }
        world.rotation.x = .06 + c.my * .12; world.rotation.y -= (1 - intro) * .5;
        d.userData.update(t); d.position.y = Math.sin(t * .8) * .06;
        rows.forEach((row, i) => { const on = row.btn.getAttribute('aria-pressed') === 'true'; row.k += ((on ? 1 : 0) - row.k) * .12; row.u.t.value = t; row.u.on.value = row.k; const mp = row.k > .5 ? row.t1 : row.t0; if (row.card.material.map !== mp) { row.card.material.map = mp; } row.card.position.y = row.y + Math.sin(t * .9 + i * 1.7) * .05; row.card.scale.setScalar(1 + Math.sin(clamp(row.k) * Math.PI) * .12); row.h.material.opacity = row.k * .4; });
        links.visible = true;
        place.position.set(wide ? lerp(2.3, -.6, s) : .4, 0, lerp(0, 10, s)); place.rotation.y = -c.mx * .05; place.scale.x = wide ? 1 : .46;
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
      const ring = new T.Group(); scene.add(ring);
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
  'resources/evidence-reuse': () => controls(), 'resources/policy-gap-analysis': () => audit(), 'resources/sama-csf-practical-map': () => binder(), 'resources/glossary': () => binder(), resources: () => binder(),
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
  const host = mount(el, 'rv-stage'), high = TILT.has(key), split = el.matches('.page-hero--split:not(.fl-hero)'), strip = el.matches('.m-hero') && innerWidth > 960;
  stage(host, {
    fov: 28, z: split ? 7.4 : 8.6, pin: el,
    build({ scene, cam }) {
      const D = split ? 7.4 : 8.6; cam.position.set(0, high ? D * .42 : D * .13, D * (high ? .92 : 1)); cam.lookAt(0, high ? 0 : -.1, 0);
      const set = new T.Group(), rig = new T.Group(), o = make(); rig.add(o); set.add(rig); scene.add(set); if (strip) set.position.set(.35, high ? .75 : .5, 0); else if (!split && innerWidth > 960 && !el.matches('.fl-hero')) set.position.x = .45;
      scene.add(at(halo(TEAL, 7.5, .26), 0, 0, -2.4));
      const ground = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: LIGHT ? .2 : .5 })); ground.rotation.x = -Math.PI / 2; ground.position.y = high ? -1.3 : -1.75; ground.receiveShadow = true; set.add(ground);
      return (t, c) => {
        const intro = CALM ? 1 : 1 - Math.pow(1 - clamp(t / 1.5), 4), s = clamp(scrollY / innerHeight), fit = clamp(cam.aspect / 1.05, .62, 1);
        rig.scale.setScalar(fit * (strip ? .76 : split ? .88 : el.matches('.fl-hero') ? 1 : .86) * lerp(.7, 1, intro)); rig.rotation.y = -.42 + Math.sin(t * .4) * .2 + c.mx * .7 + s * .9 - (1 - intro) * .7; rig.rotation.x = c.my * .28; rig.position.y = Math.sin(t * .9) * .04 + s * .5;
        o.userData.update?.(t);
      };
    },
  });
}

export async function start(calm) {
  CALM = calm;
  // canvas text needs the page's fonts
  try { await Promise.all(['700 40px "Mona Sans"', '430 30px "Mona Sans"'].map((f) => document.fonts.load(f))); } catch { /* system font is fine */ }
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) return;
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  const home = document.querySelector('main > .hero'), inner = document.querySelector('main > .page-hero, main > .m-hero'), loop = document.querySelector('[data-loop]');
  if (home) homeHero(home);
  if (inner) pageHero(inner);
  if (loop) loopRing(loop);
  const cta = document.querySelector('main > .cta-band');
  if (cta) closing(cta);
}
