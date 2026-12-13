/* objects3d.js: the things the site shows in 3D, and the studio they are lit in. Used by revamp3d.js (big scenes)
   and slots3d.js (the small graphics on cards). Words on 3D surfaces are read from the page itself. */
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

/* =============== materials & small parts =============== */
const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .38, metalness: .25, ...o });
const glow = (color, k = .5) => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k * .35, roughness: .4 });
const plastic = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .3, metalness: .1, ...o });
const metal = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .32, metalness: .62, ...o });
const M = () => ({ dark: metal(OBJ, { metalness: .42 }), deep: metal(OBJ.clone().lerp(new T.Color(0x9fb4b0), LIGHT ? .38 : .3), { metalness: .45 }) /* the second tone: a lighter shade of the studio colour, never near-black */, paper: std(0xfbfbf9, { metalness: 0, roughness: .8 }), steel: std(0xe2e6e8, { metalness: 1, roughness: .2 }), teal: plastic(ACC), lime: plastic(LIME), amber: plastic(AMBER), coral: plastic(CORAL) });
let m;
export const useMaterials = () => { m ||= M(); return m; };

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
  sc.rotation.x = -Math.PI / 2; g.add(sc); sc.visible = !o.clean; // a scan beam only where something is being scanned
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


/* ---- more everyday objects ---- */
function lock() {
  const g = new T.Group(), body = rr(1.7, 1.35, .6, .24, m.dark, .08), sh = new T.Group();
  const arc = new T.Mesh(new T.TorusGeometry(.5, .12, 16, 48, Math.PI), m.steel); sh.add(arc, at(cyl(.12, .55, m.steel), -.5, -.27, 0), at(cyl(.12, .55, m.steel), .5, -.27, 0));
  const hole = cyl(.16, .1, m.teal); hole.rotation.x = Math.PI / 2;
  g.add(at(body, 0, -.45, 0), sh, at(hole, 0, -.36, .38), at(rr(.1, .34, .06, .04, m.teal, .01), 0, -.6, .4));
  g.userData.update = (t) => { const c = (t % 4.5) / 4.5, k = c < .15 ? 1 - smooth(c / .15) : c > .9 ? smooth((c - .9) / .1) : 0; sh.position.y = .42 + k * .38; };
  return g;
}
function cloud() {
  const g = new T.Group(), c = new T.Group(), mat = std(0xffffff, { metalness: 0, roughness: .55 });
  [[-.85, 0, .55], [-.2, .34, .74], [.55, .14, .62], [1, -.12, .42], [0, -.16, .6]].forEach(([x, y, r]) => { const b = ball(r, mat); b.scale.z = .8; c.add(at(b, x, y, 0)); });
  const r = []; for (let i = 0; i < 3; i++) { const u = rr(1.5, .3, .9, .08, m.dark, .03); const l = ball(.045, m.lime); u.add(at(l, -.55, 0, .5), at(rr(.7, .05, .02, .02, m.steel, 0), .15, 0, .49)); g.add(at(u, 0, -.85 - i * .4, 0)); r.push(l); }
  const dots = []; for (let i = 0; i < 6; i++) { const d = ball(.055, m.teal); g.add(d); dots.push(d); }
  g.add(at(c, 0, .55, 0));
  g.userData.update = (t) => { c.position.y = .55 + Math.sin(t) * .06; dots.forEach((d, i) => { const k = (t * .5 + i / 6) % 1, up = i % 2; d.position.set(-.4 + (i % 3) * .4, lerp(-.75, .2, up ? k : 1 - k), .3); d.scale.setScalar(Math.sin(k * Math.PI)); }); r.forEach((l, i) => { l.visible = Math.sin(t * 4 + i * 2) > -.6; }); };
  g.position.y = .2;
  const out = group(g); out.userData = g.userData;
  return out;
}
function clock() {
  const g = new T.Group(), rim = new T.Mesh(new T.TorusGeometry(1.2, .13, 18, 72), m.dark), f = cyl(1.18, .12, m.paper, 64), hh = group(at(rr(.1, .62, .05, .05, m.deep, .01), 0, .28, 0)), mm = group(at(rr(.07, .92, .05, .04, m.deep, .01), 0, .42, 0)), ss = group(at(rr(.03, 1.1, .03, .01, m.coral, 0), 0, .4, 0));
  f.rotation.x = Math.PI / 2; g.add(rim, f); hh.position.z = .11; mm.position.z = .15; ss.position.z = .19; g.add(hh, mm, ss, at(ball(.08, m.teal), 0, 0, .2));
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; const k = rr(.05, i % 3 ? .1 : .2, .03, .02, i % 3 ? m.steel : m.teal, 0); k.rotation.z = -a; g.add(at(k, Math.sin(a) * .95, Math.cos(a) * .95, .08)); }
  g.userData.update = (t) => { ss.rotation.z = -t * 1.2; mm.rotation.z = -t * .3; hh.rotation.z = -t * .05 - 1; };
  return g;
}
function bell() {
  const g = new T.Group(), pts = [[0, 1], [.28, .98], [.5, .78], [.6, .3], [.66, -.2], [.95, -.62], [.95, -.72], [0, -.72]].map(([x, y]) => new T.Vector2(x, y)), b = new T.Mesh(new T.LatheGeometry(pts, 48), m.teal), c = ball(.2, m.steel), top = new T.Mesh(new T.TorusGeometry(.16, .06, 10, 30), m.steel), dot = ball(.26, m.coral), w = [];
  const sw = group(b, at(c, 0, -.8, 0), at(top, 0, 1.08, 0)); g.add(sw, at(dot, .72, .72, .4));
  for (let i = 0; i < 2; i++) { const r = new T.Mesh(new T.TorusGeometry(1.25 + i * .3, .03, 8, 40, 1), m.teal.clone()); r.material.transparent = true; r.rotation.z = -.5; g.add(r); const l = r.clone(); l.rotation.z = Math.PI - .5; g.add(l); w.push([r, i]); }
  g.userData.update = (t) => { const k = t % 3 < 1.2 ? Math.sin(t * 16) * (1 - (t % 3) / 1.2) : 0; sw.rotation.z = k * .28; c.position.x = -k * .18; dot.scale.setScalar(1 + Math.max(0, k) * .25); w.forEach(([r, i]) => { r.material.opacity = t % 3 < 1.4 ? Math.max(0, Math.sin((t % 3) * 4 - i)) : 0; }); };
  return g;
}
function chain() {
  const g = new T.Group(), L = (mat) => { const s = new T.Shape(), w = .62, h = 1.3; const path = (o, W, H, r) => { o.moveTo(-W / 2 + r, -H / 2); o.lineTo(W / 2 - r, -H / 2); o.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + r); o.lineTo(W / 2, H / 2 - r); o.quadraticCurveTo(W / 2, H / 2, W / 2 - r, H / 2); o.lineTo(-W / 2 + r, H / 2); o.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - r); o.lineTo(-W / 2, -H / 2 + r); o.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + r, -H / 2); }; path(s, w + .36, h, .48); const hole = new T.Path(); path(hole, w - .06, h - .42, .28); s.holes.push(hole); const q = new T.ExtrudeGeometry(s, { depth: .14, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 4, curveSegments: 14 }); q.translate(0, 0, -.07); return new T.Mesh(q, mat); };
  const a = L(m.dark), b = L(m.teal), c = L(m.dark); [a, b, c].forEach((o) => { o.rotation.z = Math.PI / 2; }); b.rotation.x = 1.25; g.add(a, b, c);
  g.userData.update = (t) => { const k = Math.sin(t * 1.3) * .5 + .5, d = lerp(.92, 1.12, k); a.position.x = -d; c.position.x = d; b.rotation.x = 1.25 + Math.sin(t * .8) * .2; };
  return g;
}
function folder() {
  const g = new T.Group(), back = rr(2.5, 1.8, .08, .14, m.dark, .03), tab = rr(.9, .4, .08, .12, m.dark, .03), front = group(at(rr(2.5, 1.5, .08, .14, m.teal, .03), 0, .75, 0)), ps = [];
  for (let i = 0; i < 3; i++) { const p = rr(1.9, 1.6, .02, .06, m.paper, .005); p.add(at(rr(1.2, .07, .01, .02, std(0xbdd3cb, { metalness: 0 }), 0), -.2, .5, .02), at(rr(1.5, .05, .01, .02, std(0xd5e5de, { metalness: 0 }), 0), 0, .3, .02)); ps.push(p); g.add(at(p, 0, .1, .06 + i * .05)); }
  front.position.set(0, -.95, .26); g.add(back, at(tab, -.75, .92, 0), front);
  g.userData.update = (t) => { front.rotation.x = .32 + Math.sin(t * .9) * .1; ps.forEach((p, i) => { p.position.y = .12 + Math.max(0, Math.sin(t * .9 - i * .7)) * .55; }); };
  return g;
}
function gauge() {
  const g = new T.Group(), cols = [m.lime, m.lime, m.amber, m.coral], need = group(at(rr(.08, 1, .06, .04, m.deep, .01), 0, .45, 0));
  for (let i = 0; i < 4; i++) { const a = new T.Mesh(new T.TorusGeometry(1.3, .2, 14, 30, Math.PI / 4 - .06), cols[i]); a.rotation.z = Math.PI - (i + 1) * Math.PI / 4 + .03; g.add(a); }
  g.add(at(need, 0, 0, .25), at(ball(.18, m.steel), 0, 0, .28), at(rr(3, .16, .5, .08, m.deep, .03), 0, -.3, 0));
  g.userData.update = (t) => { need.rotation.z = lerp(1.2, -.85, smooth(Math.abs(((t * .28) % 2) - 1))) + Math.sin(t * 5) * .02; };
  g.position.y = -.3;
  const out = group(g); out.userData = g.userData;
  return out;
}
function calendar() {
  const g = new T.Group(), p = rr(2.3, 2.1, .16, .16, m.paper, .03), h = rr(2.3, .5, .2, .14, m.teal, .03), cells = []; g.add(p, at(h, 0, .9, .02), at(cyl(.07, .5, m.steel), -.6, 1.2, .08), at(cyl(.07, .5, m.steel), .6, 1.2, .08));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) { const k = rr(.28, .28, .04, .06, std(0xd9e6e1, { metalness: 0 }), .005); cells.push(k); g.add(at(k, -.8 + c * .4, .3 - r * .42, .12)); }
  const ck = check(.3, m.deep), tile = group(rr(.32, .32, .07, .07, m.lime, .01), at(ck, 0, 0, .04)); g.add(tile);
  g.userData.update = (t) => { const k = (t * .8) % 15, i = Math.floor(k), f = k - i; tile.position.copy(cells[i].position); tile.position.z = .2 + (f < .25 ? (1 - f * 4) * .5 : 0); };
  return g;
}
function report() {
  const g = new T.Group(), pg = rr(2, 2.7, .05, .08, m.paper, .01), bars = [];
  g.add(at(rr(2, 2.7, .03, .08, m.paper, .005), .08, -.06, -.1), pg, at(rr(1, .16, .02, .04, m.dark, 0), -.36, 1, .05), at(rr(1.5, .06, .02, .02, std(0xc9dbd4, { metalness: 0 }), 0), -.1, .76, .04));
  for (let i = 0; i < 5; i++) { const b = box(.2, 1, .12, i === 3 ? m.lime : m.teal); b.geometry.translate(0, .5, 0); bars.push(b); g.add(at(b, -.64 + i * .32, -.4, .1)); }
  for (let i = 0; i < 3; i++) g.add(at(rr([1.5, 1.3, 1.4][i], .06, .02, .02, std(0xc9dbd4, { metalness: 0 }), 0), [-.02, -.12, -.07][i], -.65 - i * .2, .04));
  g.userData.update = (t) => bars.forEach((b, i) => { b.scale.y = lerp(.12, .3 + i * .15, smooth(clamp(Math.sin(t * .8 - i * .25) + .8))); });
  return g;
}
function shieldObj() {
  const s = new T.Shape(); s.moveTo(0, 1.35); s.bezierCurveTo(.5, 1.12, .9, 1.02, 1.15, 1); s.lineTo(1.15, .1); s.bezierCurveTo(1.15, -.75, .55, -1.2, 0, -1.45); s.bezierCurveTo(-.55, -1.2, -1.15, -.75, -1.15, .1); s.lineTo(-1.15, 1); s.bezierCurveTo(-.9, 1.02, -.5, 1.12, 0, 1.35);
  const e = (k, d, mat) => { const q = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 4, curveSegments: 20 }); q.translate(0, 0, -d / 2); const o = new T.Mesh(q, mat); o.scale.set(k, k, 1); return o; };
  const g = new T.Group(), c = check(1.2, m.paper); g.add(e(1, .22, m.dark), at(e(.82, .1, m.teal), 0, 0, .14), at(c, 0, -.05, .28));
  g.userData.update = (t) => { c.scale.setScalar(1 + Math.max(0, Math.sin(t * 2)) * .06); };
  return g;
}
function key() {
  const g = new T.Group(), ring = new T.Mesh(new T.TorusGeometry(.5, .16, 18, 48), m.teal), st = cyl(.11, 1.7, m.steel); st.rotation.z = Math.PI / 2;
  g.add(at(ring, -1, 0, 0), at(st, .3, 0, 0), at(rr(.14, .42, .16, .03, m.steel, .02), .8, -.24, 0), at(rr(.14, .32, .16, .03, m.steel, .02), 1.06, -.2, 0));
  const o = group(g); g.rotation.z = -.5;
  o.userData.update = (t) => { g.rotation.x = Math.sin(t * .9) * .9; };
  return o;
}
/* the sources a connector pulls from: real logos from the page around one hub */
function logoHub(imgs) {
  const g = new T.Group(), core = rr(1.2, 1.2, .6, .26, m.dark, .06), list = []; g.add(core, at(check(.7, m.teal), 0, -.02, .38));
  const ring = new T.Group(); g.add(ring);
  imgs.slice(0, 12).forEach((im, i, a) => {
    const t = rr(.82, .82, .2, .2, m.paper, .03), tx = tex(160, 160, (x) => { try { x.drawImage(im, 24, 24, 112, 112); } catch { /* not loaded */ } }); t.add(at(face(.7, .7, tx), 0, 0, .14));
    const ang = (i / a.length) * Math.PI * 2, d = ball(.06, m.lime); ring.add(t); g.add(d); list.push([t, ang, d, i]);
  });
  g.userData.update = (t) => list.forEach(([o, a, d, i]) => { const k = a + t * .18, r = 2.35, x = Math.sin(k) * r, z = Math.cos(k) * r, y = Math.sin(k * 2 + t * .5) * .25; o.position.set(x, y, z); o.rotation.y = Math.sin(k) * .35; const f = (t * .6 + i * .37) % 1; d.position.set(x * (1 - f), y * (1 - f), z * (1 - f)); d.scale.setScalar(Math.sin(f * Math.PI) + .01); });
  g.rotation.x = .34;
  const out = group(g); out.userData = g.userData;
  return out;
}
const LAND = 'AAAAAAAJASEhJIWEhIAUEHAAJkLIABgZAAdi7MjMXZlpMfNsSmt7aWst7aWltbS0lpbS1trt/P+dtbv2Vv7+ytv5eytr9+2t/J2VkfN3Ul7OyEm5Oyk7Z+S03J2QnzN3UnbOyMmZOTE/5+bk3JyQ23Nzen5Ozc25OTk35+b03Jyek3Nzek5Ozc25OTUnp+b23Jyak3Nzak5Ozcm4GTU3p2ZUnJyak3Ezak5OzYg4GT2n52bUnIyaUTEyYk5PzKg4GTGn5uTEnJyYUzFyYkZNyIkYOTGn5sTknJyQUzFiYkZNyMkZOSUjZsTUjJiQ0TNiakZPiKgZMSGjJ8TUjJ6QUTNiSkZNyKkZNSWjJsSUnJqSU3NiSk5NiSk5NSWnpMSUnJKSU1NKSk5BiSkpJSWjpJSUnJISU1FKSk5BqSkpJSWioJQUnJJSU1BKCk5JKSkoJSWjpJQUnJJSQVJKCkxJKSkgJYWChJQUmJJCU0FqCgwJKSkgJYWCgJRUGBJSQUBqKg8JqSkgJIWCgNQUEBJSUUBICgkBqSkgFIWAgNAUFoJSQkAoCgkBqSkgFIWEgFAUEgJSQkAoCgkBKSggBIWEgJAUFgJSQEEoCgkBIaEgBLSEghBQEgJCQkEoKAkFIaEgFLSEghBQFgpSUkEIKAkFIaAgBJSEghBQEApKUEEAKElFBaAgBBSEggBQEIoKUEEAKEgFBaAgEBWAggBQEIoKUEEgKkAFBaAgEBWgogBUAIoKQEEgKkAFBaAAFBWggkJUAAoKQEEgKkJFBaAAFBShgkJUAI6KQAEhKgJFxaCAFBShAmJQQAqKQAExKAAFxaCAFBShAmJQQAqKUAEhKAAFhKiAFBSAAmJQAAqKQAEpKAAFhKCAFBSAAkJQAAoKQAEpKAAFhKAAFBSBAkJQAAoKQBEoKAAFhKAIFBSBIlJQAIoIQFEoKABFhKAAFBWBolBZ+//72xMoKgJFJaAIFBmBolBQBIoIQBEoIgJFIaAIFBGBIlBEBIoKQBEoIgJHoagIFBGhIlBEBIoCUBEoIgJFoIgIFAWhIlAEBIqCUBEoAkJFoAgIFAEhIlAEBIrAEREoAkJFoAgIFAEhIlAEBIpAERAoAkJEoAgIFAEjIlAEhIpAERAoAkJEoAgIFAEiIFAAhIhAERAoAERAoAAIEAACIEAAhIAAARAgAARAgAAIAAACIEAACAAAARAAAARAgAAQAAACAQAACAAAAQAAAAQAAAAQAAAAIAAACAQAACAAAAQAAAAQCAAAAAAACAAAACAQAAAAAAAQAAAAQAAACAAAACAAAAAAAAAQAAAAQAAAAAAAACAAAAAAAAAAAAACQAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
function globe(pins) {
  const g = new T.Group(), R = 2, N = 9000, bits = Uint8Array.from(atob(LAND), (c) => c.charCodeAt(0)), idx = [];
  for (let i = 0; i < N; i++) if (bits[i >> 3] >> (i & 7) & 1) idx.push(i);
  const P = (lat, lon, r = R) => { const a = lat * Math.PI / 180, o = lon * Math.PI / 180; return V(r * Math.cos(a) * Math.sin(o), r * Math.sin(a), r * Math.cos(a) * Math.cos(o)); };
  const im = new T.InstancedMesh(new T.CircleGeometry(.021, 6), new T.MeshBasicMaterial({ color: new T.Color(TEAL).multiplyScalar(.8), side: T.DoubleSide }), idx.length), o = new T.Object3D();
  idx.forEach((i, n) => { const y = 1 - 2 * (i + .5) / N, lat = Math.asin(y) * 180 / Math.PI, lon = (((i * 137.50776405) % 360) + 360) % 360 - 180, p = P(lat, lon, R + .01); o.position.copy(p); o.lookAt(p.x * 2, p.y * 2, p.z * 2); o.updateMatrix(); im.setMatrixAt(n, o.matrix); });
  const sea = new T.Mesh(new T.SphereGeometry(R - .02, 64, 48), new T.MeshStandardMaterial({ color: new T.Color(pick('--n2').split(/\s+/).map((v) => v / 255 * .9).reduce((h, v, k) => h + (Math.round(v * 255) << (16 - k * 8)), 0)), roughness: .5, metalness: .3 }));
  g.add(sea, im, halo(TEAL, 7.5, .9));
  const list = pins.map(([name, lat, lon]) => {
    const p = P(lat, lon), d = ball(.045, glow(LIME, 2)), r = new T.Mesh(new T.RingGeometry(.05, .065, 32), new T.MeshBasicMaterial({ color: LIME, transparent: true, side: T.DoubleSide })), n = p.clone().normalize(); d.position.copy(p); r.position.copy(n.clone().multiplyScalar(R + .015)); r.lookAt(n.clone().multiplyScalar(5));
    const t = tex(320, 96, (x, w, h) => { pill(x, 2, 2, w - 4, h - 4, 46, 'rgba(6,26,21,.94)'); x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 3; x.beginPath(); x.roundRect(3, 3, w - 6, h - 6, 45); x.stroke(); x.fillStyle = '#fff'; x.font = '700 44px "Mona Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, w / 2, h / 2 + 3, w - 40); }), s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(.72, .216, 1); s.position.copy(n.clone().multiplyScalar(R + .34)); if (name === 'KSA') s.center.set(1, .5); else if (name === 'UAE') s.center.set(0, -.3);
    const pole = tube(n.clone().multiplyScalar(R), n.clone().multiplyScalar(R + .1), n.clone().multiplyScalar(R + .15), n.clone().multiplyScalar(R + .24), .009, m.lime);
    g.add(d, r, s, pole);
    return { name, lat, lon, n, r, s, d };
  });
  const arcs = []; for (let i = 0; i < list.length; i++) { const a = list[i].n, b = list[(i + 1) % list.length].n, mid = a.clone().add(b).normalize(), h = R + a.distanceTo(b) * .55; const c = new T.CubicBezierCurve3(a.clone().multiplyScalar(R), a.clone().lerp(mid, .5).normalize().multiplyScalar(h), b.clone().lerp(mid, .5).normalize().multiplyScalar(h), b.clone().multiplyScalar(R)); const tb = new T.Mesh(new T.TubeGeometry(c, 40, .008, 6), new T.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: .5 })), q = ball(.035, glow(0xffffff, 2)); g.add(tb, q); arcs.push([c, q, i]); }
  g.userData.pins = list;
  g.userData.update = (t) => { list.forEach((p, i) => { const k = (t * .7 + i * .23) % 1; p.r.scale.setScalar(1 + k * 3.2); p.r.material.opacity = 1 - k; }); arcs.forEach(([c, q, i]) => q.position.copy(c.getPoint((t * .35 + i * .29) % 1))); };
  return g;
}

/* every object by name: the small graphics on the cards ask for them here */
export const KINDS = { doc: () => doc({ hot: [2, 6, 11] }), binder: () => binder({ plain: true }), toggle, evidence, heatmap, audit, dashboard, flow, hub, table, vendors, badges, servers: () => servers({ clean: true }), scan: () => servers(), target: () => servers({ target: true }), browser, sliders, layers, pen, gate, controls, checklist, lock, cloud, clock, bell, chain, folder, gauge, calendar, report, shield: shieldObj, key };

const mat = (k) => m[k];
export { css, LIGHT, pick, rgb, TEAL, OBJ, ACC, LIME, AMBER, CORAL, clamp, lerp, smooth, std, glow, plastic, metal, rr, box, cyl, ball, at, group, tex, face, halo, pill, tube, V, check, stamp, doc, binder, toggle, evidence, heatmap, audit, dashboard, flow, hub, table, vendors, badges, servers, browser, sliders, layers, pen, gate, controls, checklist, shelf, plates, logoHub, globe, mat };

/* the photographer's studio every object is lit by: a reflection map baked once, loaded as a 12 KB picture */
let studioP;
export const studio = () => (studioP ||= new Promise((ok) => {
  const im = new Image();
  im.onload = () => { const t = new T.Texture(im); t.mapping = T.CubeUVReflectionMapping; t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; t.flipY = false; t.needsUpdate = true; ok(t); };
  im.onerror = () => ok(null);
  im.src = new URL('../assets/studio-env.webp', import.meta.url);
}));
