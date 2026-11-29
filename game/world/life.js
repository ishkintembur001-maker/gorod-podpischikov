// «Мой дом изнутри» — жизнь жителя Города подписчиков
import * as THREE from './three.js';
import { makeHero, walk, play, tickHeroes, dispose, HAIRS, hairOf } from './hero.js';
const P = parent, $ = id => document.getElementById(id);
const GUEST = new URLSearchParams(location.search).get('guest'); let GL = null;
const ME = () => P.ME, HOME = () => P.ME && P.ME.life, LIFE = () => GUEST ? GL : HOME();
let CAT = null;
const HW = 16, HD = 15, WH = 4.2; // половина ширины/глубины дома, высота стен

// ---------- сцена ----------
const R = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true });
R.setPixelRatio(Math.min(1.7, devicePixelRatio)); R.setSize(innerWidth, innerHeight);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; R.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#1b1446'); scene.fog = new THREE.Fog('#1b1446', 70, 150);
const cam = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, .5, 400);
addEventListener('resize', () => { R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix() });
const hour = (new Date().getUTCHours() + 3) % 24, NIGHT = (hour >= 20 || hour < 6) && !/day=1/.test(location.search);
scene.add(new THREE.HemisphereLight(NIGHT ? '#8a86d8' : '#fff4e0', '#3a2a50', NIGHT ? .55 : .9));
const sun = new THREE.DirectionalLight(NIGHT ? '#9fb0ff' : '#fff1d6', NIGHT ? .5 : 1.6);
sun.position.set(-14, 26, 18); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 20, bottom: -20, near: 1, far: 70 }); sun.shadow.bias = -.0006; scene.add(sun);
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .75, ...o });
function B(w, h, d, c, x, y, z, p, o) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), c.isMaterial ? c : mat(c, o)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m }
function C(rt, rb, h, c, x, y, z, p, seg = 20, o) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), c.isMaterial ? c : mat(c, o)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m }

// ---------- двор: вокруг дома трава, дорожка, деревья, забор — нет пустоты ----------
{ const yard = new THREE.Group(); scene.add(yard);
  const gt = tex((x, w, h) => { x.fillStyle = NIGHT ? '#1f4a2c' : '#5fae4e'; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${NIGHT ? '20,60,30' : '40,120,40'},${Math.random() * .5})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 5) } });
  gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(30, 30);
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), mat('#fff', { map: gt, roughness: 1 })); gr.rotation.x = -Math.PI / 2; gr.position.y = -.31; gr.receiveShadow = true; yard.add(gr);
  B(3, .05, 40, '#d8c6a0', 0, -.28, HD + 20, yard);
  const fm = mat('#f7f1e6'); for (let x = -28; x <= 28; x += 2) for (const z of [-HD - 8, HD + 9]) if (Math.abs(x) > 2 || z < 0) B(.25, 1.4, .25, fm, x, .4, z, yard);
  for (const z of [-HD - 8, HD + 9]) { B(25.6, .15, .1, fm, -15, .9, z, yard); B(25.6, .15, .1, fm, 15, .9, z, yard) }
  for (const x of [-28, 28]) B(.1, .15, 2 * HD + 17, fm, x, .9, .5, yard);
  const lf = mat(NIGHT ? '#2d6a3a' : '#3f9a48'), tr = mat('#6a4428');
  for (const [x, z, s] of [[-22, -18, 1.2], [-23, -6, 1], [-21, 6, 1.3], [-23, 16, 1], [22, -17, 1.1], [23, -4, 1.3], [21, 8, 1], [22, 18, 1.2], [-9, 21, .9], [9, 22, 1.1], [-14, -21, 1], [12, -21, .9]]) { C(.3 * s, .4 * s, 2 * s, tr, x, s, z, yard, 8); const t = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8 * s, 0), lf); t.position.set(x, 2.9 * s, z); t.castShadow = true; yard.add(t) }
  for (const [x, z] of [[-4, HD + 3], [4, HD + 3], [-6, HD + 6], [6, HD + 6]]) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.8, 0), mat('#4fae5a')); b.position.set(x, .4, z); yard.add(b) }
}
// ---------- дом ----------
const house = new THREE.Group(); scene.add(house);
let floorM, wallM;
function tex(fn, w = 256, h = 256) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
// планировка: 6 комнат, перегородки с дверными проёмами
const X1 = -HW / 3 * 1, X2 = HW / 3 * 1, XA = -HW + (HW * 2) / 3, XB = -HW + (HW * 4) / 3; // XA=-5.33, XB=5.33
const WALLS = [ // [x0,z0,x1,z1,высокая] — 9 комнат 3×3
  [XA, -HD, XA, -11.3, 1], [XA, -8.7, XA, -5, 1], [XA, -5, XA, -1.3, 0], [XA, 1.3, XA, 8.7, 0], [XA, 11.3, XA, HD, 0],
  [XB, -HD, XB, -11.3, 1], [XB, -8.7, XB, -5, 1], [XB, -5, XB, -1.3, 0], [XB, 1.3, XB, 8.7, 0], [XB, 11.3, XB, HD, 0],
  [-HW, -5, -12, -5, 1], [-9.37, -5, -1.3, -5, 1], [1.3, -5, HW, -5, 1],
  [-HW, 5, -12, 5, 0], [-9.37, 5, -1.3, 5, 0], [1.3, 5, 9.37, 5, 0], [11.97, 5, HW, 5, 0]];
const DOORS = [[XA, -10, 'z'], [XB, -10, 'z'], [XA, 0, 'z'], [XB, 0, 'z'], [XA, 10, 'z'], [XB, 10, 'z'], [-10.67, -5, 'x'], [0, -5, 'x'], [-10.67, 5, 'x'], [0, 5, 'x'], [10.67, 5, 'x']];
const ROOMS = [['Кухня', -10.7, -10], ['Гостиная', 0, -10], ['Спальня', 10.7, -10], ['Лаунж', -10.7, 0], ['Холл', 0, 0], ['Игровая', 10.7, 0], ['Ванная', -10.7, 10], ['Прихожая', 0, 10], ['Кабинет', 10.7, 10]];
let DOORM = [];
// встроенный интерьер: кухонный гарнитур, тумбы, ковры, полки, картины — как у дизайнера
let FL = 0; const STR = [3.7, 5.55, 5.2, 8.35], SBOT = [3.0, 8.5];
const WALLS2 = [[XA, -HD, XA, -11.3, 1], [XA, -8.7, XA, -5, 1], [XB, -HD, XB, -11.3, 1], [XB, -8.7, XB, -5, 1], [-HW, -5, -12, -5, 1], [-9.37, -5, -1.3, -5, 1], [1.3, -5, HW, -5, 1]];
const ROOMS2 = [['Детская', -10.7, -10], ['Мансарда', 0, -10], ['Гардеробная', 10.7, -10], ['Зал 2 этажа', -6, 2], ['Зона отдыха', 8, 2]];
const SOLID = [STR, [-12.3, -14.95, -10.2, -13.6], [9.6, -14.9, 11.1, -13.6], [14.1, -14.9, 15.6, -13.6], [15, 8.6, 15.9, 13], [-4.95, 6.2, -4.1, 8.8], [-4.95, 13.1, -3.9, 14.2], [-15.6, -1, -14.6, 1]];
function interior() {
  const I = new THREE.Group(); house.add(I);
  const wood = mat('#7a4f2e', { roughness: .6 }), wl = mat('#c9a77c', { roughness: .6 }), white = mat('#f4f1ea', { roughness: .45 }), stone = mat('#3a3a44', { roughness: .3 }), steel = mat('#c0c6cc', { metalness: .8, roughness: .25 });
  const rug = (w, d, c, x, z, c2) => { const t = tex((g, W, H) => { g.fillStyle = c; g.fillRect(0, 0, W, H); g.strokeStyle = c2 || 'rgba(255,255,255,.35)'; g.lineWidth = 10; g.strokeRect(18, 18, W - 36, H - 36); g.lineWidth = 4; g.strokeRect(36, 36, W - 72, H - 72) }); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat('#fff', { map: t, roughness: 1 })); m.rotation.x = -Math.PI / 2; m.position.set(x, .035, z); m.receiveShadow = true; I.add(m) };
  const round = (r, c, x, z) => { const m = C(r, r, .04, mat(c, { roughness: 1 }), x, .03, z, I, 40); m.castShadow = false };
  const pic = (x, z, ry, w, h, hue) => { const t = tex((g, W, H) => { const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, `hsl(${hue},60%,70%)`); gr.addColorStop(1, `hsl(${hue + 60},55%,45%)`); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(W * .65, H * .35, W * .14, 0, 7); g.fill(); g.fillStyle = `hsl(${hue + 120},40%,30%)`; g.beginPath(); g.moveTo(0, H); g.lineTo(W * .35, H * .5); g.lineTo(W * .6, H * .8); g.lineTo(W * .8, H * .55); g.lineTo(W, H); g.fill() }); const f = new THREE.Group(); f.position.set(x, 2.7, z); f.rotation.y = ry; I.add(f); B(w + .2, h + .2, .08, '#2b2118', 0, 0, 0, f); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat('#fff', { map: t })); p.position.z = .05; f.add(p) };
  const lampT = (x, z) => { C(.18, .25, .1, '#333', x, 1.5, z, I, 12); C(.03, .03, .5, '#333', x, 1.75, z, I, 6); C(.22, .32, .4, '#fff1d0', x, 2.15, z, I, 16, { emissive: '#ffcf80', emissiveIntensity: NIGHT ? 1.3 : .2 }) };
  const plantB = (x, z, s = 1) => { C(.45 * s, .35 * s, .8 * s, '#e8e2d6', x, .4 * s, z, I, 16); for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(.5 * s, 10, 8), mat(i % 2 ? '#2f9e5a' : '#3fb86a')); l.position.set(x + Math.sin(i * 1.9) * .35 * s, (1.1 + (i % 3) * .45) * s, z + Math.cos(i * 1.9) * .35 * s); l.castShadow = true; I.add(l) } };
  // кухня: гарнитур с мойкой, верхние шкафы, подвесная лампа над столом, ковёр под столом
  B(2.1, 1.75, 1.3, white, -11.25, .88, -14.25, I); B(2.2, .12, 1.4, stone, -11.25, 1.8, -14.25, I); B(1, .1, .7, steel, -11.25, 1.83, -14.15, I); C(.05, .05, .6, steel, -11.25, 2.1, -14.7, I, 8); for (const x of [-11.75, -10.75]) B(.08, .5, .05, steel, x, 1.2, -13.58, I);
  B(4.4, 1, .7, white, -12.6, 3.75, -14.6, I); for (const x of [-14.2, -13.1, -12, -10.9]) B(.06, .3, .05, steel, x + .45, 3.5, -14.23, I);
  rug(5, 3.6, '#2f6f8a', -11, -9.6); C(.02, .02, 1.4, '#222', -11, 3.5, -9.6, I, 6); C(.15, .7, .5, '#ffcf66', -11, 2.6, -9.6, I, 20, { emissive: '#ffb030', emissiveIntensity: NIGHT ? 1.2 : .25 });
  // гостиная: ковёр, торшер, полка над ТВ, картины, растение
  rug(6, 4, '#8a3a4a', 0, -11.4); plantB(-4.5, -6, 1.1); B(3.6, .12, .5, wood, 0, 3.4, -14.7, I); for (let i = 0; i < 5; i++) B(.25, .5 + (i % 2) * .2, .35, `hsl(${i * 70},45%,55%)`, -1.2 + i * .55, 3.72, -14.7, I);
  pic(-5.1, -7.4, Math.PI / 2, 2, 1.4, 200); pic(5.1, -13, -Math.PI / 2, 1.6, 2, 20);
  // спальня: тумбы с лампами, ковёр, картина над кроватью
  for (const x of [10.35, 14.85]) { B(1.3, 1.3, 1.1, wood, x, .65, -14.25, I); lampT(x, -14.25) } rug(5, 3, '#5a4fb0', 12.6, -8.9); pic(12.6, -14.82, 0, 3, 1.4, 260); plantB(6.2, -6, .9);
  // лаунж: круглый ковёр, комод, картина, растения
  round(2.8, '#c98a3a', -10.6, 0); B(1, 1.6, 2, wood, -15.1, .8, 0, I); for (const z of [-.6, .6]) lampT(-15.1, z); pic(-15.82, 0, Math.PI / 2, 2.4, 1.5, 120); plantB(-6, -4.2, .9); plantB(-6, 4.2, .9);
  // холл: круглый ковёр и люстра-кольцо
  round(2.6, '#3b3170', 0, 0); round(2.2, '#4a3f8a', 0, 0);
  // игровая: яркий ковёр, кресла-мешки, постер
  rug(5.6, 4, '#e8433a', 11.2, 0, '#ffc65c'); for (const [x, z, c] of [[12.4, 1.4, '#3a8bff'], [10.2, 1.8, '#f2c230']]) { const b = new THREE.Mesh(new THREE.SphereGeometry(.85, 16, 12), mat(c, { roughness: .9 })); b.scale.y = .6; b.position.set(x, .5, z); b.castShadow = true; I.add(b) }
  // ванная: коврики и полотенцесушитель
  rug(2.2, 1.4, '#9fd6e8', -7.6, 9.6); rug(1.6, 1.2, '#9fd6e8', -13.6, 10, '#ffffff'); for (let i = 0; i < 4; i++) B(1.2, .06, .06, steel, -5.75, 1.6 + i * .3, 12.6, I).rotation.y = Math.PI / 2;
  // прихожая: обувница, вешалка, зеркало
  B(.8, 1.2, 2.6, wood, -4.55, .6, 7.5, I); const mi = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), mat('#cfe6ff', { metalness: .9, roughness: .05 })); mi.position.set(-5.05, 2.5, 7.5); mi.rotation.y = Math.PI / 2; I.add(mi); C(.06, .06, 3.4, '#2b2118', -4.4, 1.7, 13.65, I, 8); for (let i = 0; i < 4; i++) { const h = B(.5, .06, .06, '#2b2118', -4.4, 3.2, 13.65, I); h.rotation.y = i * Math.PI / 4 } C(.35, .4, .1, '#2b2118', -4.4, .05, 13.65, I, 12);
  // кабинет: книжный стеллаж, ковёр, растение
  B(.8, 3.6, 4.4, wood, 15.45, 1.8, 10.8, I); for (let r = 0; r < 4; r++) { B(.7, .08, 4.3, wl, 15.4, .5 + r * .85, 10.8, I); for (let i = 0; i < 9; i++) B(.45, .55, .3, `hsl(${(i * 47 + r * 90) % 360},45%,50%)`, 15.3, .82 + r * .85, 8.9 + i * .45, I) } rug(4.4, 3, '#2b6a4a', 10.6, 9.4); plantB(6.2, 14.2, 1);
  I.traverse(o => { if (o.isMesh) o.userData.static = 1 });
}
function buildHouse() {
  house.clear(); DOORM = [];
  const L = LIFE();
  const wood = tex((x, w, h) => { x.fillStyle = L.floor; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { x.fillStyle = `rgba(0,0,0,${.05 + (i % 3) * .03})`; x.fillRect(0, i * 32, w, 2); x.fillStyle = `rgba(255,255,255,${.03 * (i % 2)})`; x.fillRect((i * 97) % w, i * 32 + 2, 90, 30) } });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(5, 4.5);
  floorM = mat('#ffffff', { map: wood, roughness: .6 });
  const fl = new THREE.Mesh(new THREE.BoxGeometry(HW * 2, .3, HD * 2), floorM); fl.position.y = -.15; fl.receiveShadow = true; fl.name = 'floor'; house.add(fl);
  const tile = tex((x, w, h) => { x.fillStyle = '#e9f3f7'; x.fillRect(0, 0, w, h); x.strokeStyle = '#b9cdd6'; x.lineWidth = 4; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke() } });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(3, 3);
  const bt = new THREE.Mesh(new THREE.PlaneGeometry(XA + HW - .3, 9.7), mat('#fff', { map: tile, roughness: .3 })); bt.rotation.x = -Math.PI / 2; bt.position.set((-HW + XA) / 2, .02, 10); bt.receiveShadow = true; house.add(bt);
  const chk = tex((x, w, h) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#f2efe6' : '#3a3a4a'; x.fillRect(i * 32, j * 32, 32, 32) } }); chk.wrapS = chk.wrapT = THREE.RepeatWrapping; chk.repeat.set(3, 2.5);
  const kt = new THREE.Mesh(new THREE.PlaneGeometry(XA + HW - .3, 9.7), mat('#fff', { map: chk, roughness: .35 })); kt.rotation.x = -Math.PI / 2; kt.position.set((-HW + XA) / 2, .02, -10); kt.receiveShadow = true; house.add(kt);
  const mat2 = tex((x, w, h) => { x.fillStyle = '#7a3a2a'; x.fillRect(0, 0, w, h); x.fillStyle = '#c9a24e'; x.font = 'bold 40px sans-serif'; x.textAlign = 'center'; x.fillText('ДОБРО ПОЖАЛОВАТЬ', w / 2, 80) }, 512, 128);
  const dm = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .9), new THREE.MeshStandardMaterial({ map: mat2 })); dm.rotation.x = -Math.PI / 2; dm.position.set(0, .03, HD - .8); house.add(dm);
  wallM = mat(L.wall, { roughness: .9 });
  const trim = mat('#ffffff', { roughness: .5 });
  B(HW * 2 + .4, WH, .3, wallM, 0, WH / 2, -HD - .15, house);
  B(.3, WH, HD * 2 + .3, wallM, -HW - .15, WH / 2, 0, house);
  B(HW - 1.3, .7, .3, wallM, -HW / 2 - .65, .35, HD + .15, house); B(HW - 1.3, .7, .3, wallM, HW / 2 + .65, .35, HD + .15, house);
  B(.3, .7, HD * 2 + .3, wallM, HW + .15, .35, 0, house);
  B(HW * 2 + .4, .18, .34, trim, 0, WH, -HD - .15, house);
  for (const [x0, z0, x1, z1, hi] of WALLS) { const h = hi ? WH * .8 : 1.4, len = Math.hypot(x1 - x0, z1 - z0); B(x0 === x1 ? .25 : len, h, x0 === x1 ? len : .25, wallM, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, house); B(x0 === x1 ? .3 : len, .12, x0 === x1 ? len : .3, trim, (x0 + x1) / 2, h + .06, (z0 + z1) / 2, house) }
  // двери: створка на петлях открывается, когда жилец рядом
  const doorM = mat('#8a5a3a', { roughness: .55 });
  for (const [dx, dz, ax] of DOORS) { const piv = new THREE.Group(); const w = 2.5; if (ax === 'z') piv.position.set(dx, 0, dz - w / 2); else piv.position.set(dx - w / 2, 0, dz); house.add(piv);
    const leaf = B(ax === 'z' ? .12 : w, 3.2, ax === 'z' ? w : .12, doorM, ax === 'z' ? 0 : w / 2, 1.6, ax === 'z' ? w / 2 : 0, piv); B(ax === 'z' ? .2 : .18, .18, ax === 'z' ? .18 : .2, mat('#ffc65c', { metalness: .8, roughness: .3 }), ax === 'z' ? .1 : w - .3, 1.5, ax === 'z' ? w - .3 : .1, piv);
    for (const s2 of [0, w]) B(ax === 'z' ? .3 : .15, 3.4, ax === 'z' ? .15 : .3, trim, ax === 'z' ? 0 : s2, 1.7, ax === 'z' ? s2 : 0, piv);
    DOORM.push({ piv, cx: dx, cz: dz, ax, a: 0 }) }
  const view = tex((x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, NIGHT ? '#0d0a2e' : '#7cc4ff'); g.addColorStop(1, NIGHT ? '#3a2a6a' : '#d8efff'); x.fillStyle = g; x.fillRect(0, 0, w, h); let X = 0; while (X < w) { const bw = 18 + Math.random() * 30, bh = 40 + Math.random() * 110; x.fillStyle = NIGHT ? '#151033' : '#8aa0c8'; x.fillRect(X, h - bh, bw, bh); x.fillStyle = '#ffc65c'; for (let yy = h - bh + 8; yy < h - 6; yy += 14) for (let xx = X + 4; xx < X + bw - 6; xx += 10) if (Math.random() < (NIGHT ? .45 : .12)) x.fillRect(xx, yy, 5, 7); X += bw + 4 } }, 256, 160);
  for (const x of [-8, 7.6]) { B(4.2, 2.3, .2, trim, x, 2.95, -HD + .05, house); const gl = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.95), new THREE.MeshBasicMaterial({ map: view, toneMapped: false })); gl.position.set(x, 2.95, -HD + .17); house.add(gl); B(.12, 1.95, .1, trim, x, 2.95, -HD + .2, house); for (const sx of [-1, 1]) B(.7, 2.8, .08, '#b04a5a', x + sx * 2.35, 2.75, -HD + .25, house) }
  interior();
  const me = ME();
  const card = tex((x, w, h) => { x.fillStyle = '#2b2266'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffc65c'; x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.fillText('@' + (me && me.nick || 'житель'), w / 2, 70); x.fillStyle = '#e9e4ff'; x.font = '22px sans-serif'; x.fillText('мой дом в Городе', w / 2, 112); x.fillText('подписчиков', w / 2, 140); x.font = '60px serif'; x.fillText('🏡', w / 2, 220) }, 256, 256);
  const fc = B(1.9, 1.9, .12, '#7a4a2a', -HW + .1, 2.6, -9.5, house); fc.rotation.y = Math.PI / 2;
  const fp = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: card })); fp.position.set(-HW + .2, 2.6, -9.5); fp.rotation.y = Math.PI / 2; house.add(fp);
  const post = tex((x, w, h) => { x.fillStyle = '#ff6b4a'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.fillText('ГОРОД', w / 2, 70); x.fillText('ПОДПИСЧИКОВ', w / 2, 110); x.font = '22px sans-serif'; x.fillText('@gorod.podpischikov001', w / 2, 230); x.font = '70px serif'; x.fillText('🏙', w / 2, 190) }, 256, 256);
  const pp = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshStandardMaterial({ map: post })); pp.position.set(-2.2, 2.6, -HD + .2); house.add(pp);
  for (const [t, x, z] of ROOMS) { const s = tex((c, w, h) => { c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(43,34,102,.3)'; c.fillText(t, w / 2, 60) }, 256, 80); const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.25), new THREE.MeshBasicMaterial({ map: s, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .04, z + 3.4); house.add(m) }
  for (const [, x, z] of ROOMS) { const l = new THREE.PointLight('#ffd9a0', NIGHT ? 22 : 6, 15, 1.6); l.position.set(x, 3.6, z); house.add(l) }
  stairs(house, 0); buildUp(wood); applyFloor();
}
function stairs(p, up) { const st = mat('#8a5a3a', { roughness: .5 }), rl = mat('#2b2b33', { metalness: .5, roughness: .4 }), X = 4.45, W = 1.4;
  // лестница вдоль правой стены прихожей: низ у холла, верх у кабинета — проходы и двери свободны
  if (!up) { for (let i = 0; i < 8; i++) { const h = .3 + i * .48; B(W, h, .34, st, X, h / 2, 8.2 - i * .33, p); B(W + .04, .05, .38, '#6b4220', X, h + .02, 8.2 - i * .33, p) }
    const k = 3.36 / 2.31, rail = B(.07, .07, 4.1, rl, X - W / 2 - .05, 2.98, 6.94, p); rail.rotation.x = Math.atan2(3.36, 2.31); for (let i = 0; i < 5; i++) { const z = 8.2 - i * .57, top = 1.3 + (8.2 - z) * k; B(.05, 1, .05, rl, X - W / 2 - .05, top - .5, z, p) } }
  else { const hole = new THREE.Mesh(new THREE.PlaneGeometry(W + .2, 2.8), mat('#1a1430')); hole.rotation.x = -Math.PI / 2; hole.position.set(X, .03, 6.95); p.add(hole); for (let i = 0; i < 3; i++) B(W, .1, .34, st, X, -.05 - i * .3, 5.9 + i * .33, p);
    B(.07, .07, 3.2, rl, X - W / 2 - .1, 1.1, 7.1, p); B(W + .2, .07, .07, rl, X, 1.1, 5.5, p); for (let i = 0; i < 5; i++) B(.05, 1.1, .05, rl, X - W / 2 - .1, .55, 5.6 + i * .75, p) }
  const sg = tex((c, w, h) => { c.fillStyle = 'rgba(43,34,102,.85)'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 30); c.fill(); c.fillStyle = '#ffc65c'; c.font = 'bold 40px sans-serif'; c.textAlign = 'center'; c.fillText(up ? '🪜 ⬇ 1 этаж' : '🪜 ⬆ 2 этаж', w / 2, 62) }, 320, 96);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, .6), new THREE.MeshBasicMaterial({ map: sg, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(2.4, .05, 6.6); p.add(m) }
const up = new THREE.Group(); scene.add(up);
function buildUp(wood) { up.clear(); const L = LIFE();
  const w2 = wood.clone(); w2.needsUpdate = true; const fm = mat('#ffffff', { map: w2, roughness: .6, color: '#f0e2cc' });
  const fl = new THREE.Mesh(new THREE.BoxGeometry(HW * 2, .3, HD * 2), fm); fl.position.y = -.15; fl.receiveShadow = true; up.add(fl);
  const trim = mat('#ffffff', { roughness: .5 });
  B(HW * 2 + .4, WH, .3, wallM, 0, WH / 2, -HD - .15, up); B(.3, WH, HD * 2 + .3, wallM, -HW - .15, WH / 2, 0, up);
  B(HW * 2, .9, .2, mat('#9fd6ff', { transparent: true, opacity: .45, roughness: .1 }), 0, .45, HD + .15, up); B(HW * 2, .1, .3, trim, 0, .95, HD + .15, up);
  B(.3, .7, HD * 2 + .3, wallM, HW + .15, .35, 0, up);
  for (const [x0, z0, x1, z1, hi] of WALLS2) { const h = hi ? WH * .8 : 1.4, len = Math.hypot(x1 - x0, z1 - z0); B(x0 === x1 ? .25 : len, h, x0 === x1 ? len : .25, wallM, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, up); B(x0 === x1 ? .3 : len, .12, x0 === x1 ? len : .3, trim, (x0 + x1) / 2, h + .06, (z0 + z1) / 2, up) }
  const rugU = (w, d, c, x, z) => { const r = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(c, { roughness: 1 })); r.rotation.x = -Math.PI / 2; r.position.set(x, .02, z); r.receiveShadow = true; up.add(r) };
  rugU(5, 3.6, '#7ac8e8', -10.7, -9.5); rugU(5.6, 3.6, '#c84a6a', 0, -10); rugU(4.6, 3.2, '#b8a07a', 10.7, -9.5); rugU(8, 5, '#4a5ab8', -7, 1.5); rugU(6, 4, '#3a8a5a', 8, 1.5);
  for (const x of [-8, 7.6]) { B(4.2, 2.3, .2, trim, x, 2.95, -HD + .05, up); B(3.8, 1.95, .1, mat('#bfe4ff', { emissive: '#2a4a6a', emissiveIntensity: NIGHT ? .3 : .6 }), x, 2.95, -HD + .17, up) }
  for (const [t, x, z] of ROOMS2) { const s = tex((c, w, h) => { c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(43,34,102,.3)'; c.fillText(t, w / 2, 60) }, 256, 80); const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.25), new THREE.MeshBasicMaterial({ map: s, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .04, z + 3.4); up.add(m); const l = new THREE.PointLight('#ffd9a0', NIGHT ? 22 : 6, 15, 1.6); l.position.set(x, 3.6, z); up.add(l) }
  stairs(up, 1) }
function setL(o, l) { o.traverse(c => c.layers.set(l)) }
function applyFloor() { setL(house, FL ? 1 : 0); setL(up, FL ? 0 : 1); for (const g of OBJ.values()) setL(g, (g.userData.fl | 0) === FL ? 0 : 1); const b = $('flb'); if (b) b.textContent = FL ? '⬇ 1 этаж' : '⬆ 2 этаж' }
async function goFloor(f) { if (f === FL || busy) return; if (!BUILD) { await walkTo(new THREE.Vector3(SBOT[0], 0, SBOT[1])) } FL = f; if (BUILD && sel) { sel.userData.fl = f; autosave() } applyFloor(); rebuildGrid(); hero.position.set(SBOT[0], 0, SBOT[1]); P.toast && P.toast(FL ? '🪜 Ты на втором этаже' : '🪜 Ты на первом этаже'); if (BUILD) drawer() }
{ const b = document.createElement('button'); b.className = 'tb'; b.id = 'flb'; b.textContent = '⬆ 2 этаж'; b.style.cssText = 'position:fixed;right:10px;top:calc(160px + env(safe-area-inset-top));z-index:4'; b.onclick = () => goFloor(FL ? 0 : 1); document.body.appendChild(b) }
function doorsTick(dt) { for (const d of DOORM) { const near = Math.hypot(hero.position.x - d.cx, hero.position.z - d.cz) < 2.8; d.a += ((near ? 1.45 : 0) - d.a) * Math.min(1, dt * 6); d.piv.rotation.y = d.ax === 'z' ? -d.a : d.a } }

// ---------- мебель ----------
const FB = {
  kidbed: g => { B(1.8, .5, 3.2, '#7ac8e8', 0, .35, 0, g); B(1.7, .3, 3, '#ffffff', 0, .7, 0, g); B(1.8, 1.4, .2, '#ffb0c8', 0, .9, -1.6, g); B(1.6, .25, .9, '#ffd34d', 0, .95, -1.1, g); const t = new THREE.Mesh(new THREE.SphereGeometry(.3, 10, 8), mat('#b8865a')); t.position.set(.4, 1.1, .6); g.add(t); return 3.2 },
  bunk: g => { const w = mat('#8a5a3a'); for (const x of [-.95, .95]) for (const z of [-1.55, 1.55]) B(.15, 3.4, .15, w, x, 1.7, z, g); for (const y of [.5, 2.2]) { B(2, .25, 3.3, w, 0, y, 0, g); B(1.8, .3, 3.1, y < 1 ? '#3a8bff' : '#e8433a', 0, y + .27, 0, g) } for (let i = 0; i < 5; i++) B(.6, .06, .06, w, 1.05, .6 + i * .5, 1.2, g); return 3.3 },
  dresser: g => { B(2, 1.5, .9, '#c9a77c', 0, .75, 0, g); for (let i = 0; i < 3; i++) { B(1.8, .38, .05, '#b8946a', 0, .3 + i * .45, .46, g); C(.05, .05, .08, '#ffc65c', 0, .3 + i * .45, .5, g, 8).rotation.x = Math.PI / 2 } C(.25, .3, .4, '#e8e2d6', .6, 1.7, 0, g, 12); return .9 },
  mirror: g => { B(1.2, 2.8, .12, '#d8a83a', 0, 1.5, 0, g, { metalness: .7, roughness: .3 }); B(1, 2.6, .05, '#dff4ff', 0, 1.5, .07, g, { metalness: .9, roughness: .05 }); B(.8, .1, .5, '#d8a83a', 0, .05, 0, g); return .5 },
  vanity: g => { B(2, .12, .9, '#f4f1ea', 0, 1.3, 0, g); for (const x of [-.85, .85]) B(.12, 1.3, .8, '#f4f1ea', x, .65, 0, g); B(1.2, 1.4, .08, '#dff4ff', 0, 2.1, -.4, g, { metalness: .9, roughness: .05 }); for (const [x, c] of [[-.5, '#ff6a9a'], [-.3, '#b56aff'], [.4, '#ffd34d']]) C(.07, .07, .25, c, x, 1.48, .1, g, 8); return .9 },
  coffeetable: g => { C(1, 1, .1, '#3a2a1a', 0, .6, 0, g, 24); C(.1, .15, .55, '#3a2a1a', 0, .28, 0, g, 8); C(.18, .14, .2, '#ffffff', .3, .75, .1, g, 12); return 1.6 },
  cornersofa: g => { const c = mat('#4a5ab8', { roughness: .95 }); B(4, .6, 1.4, c, 0, .45, 0, g); B(4, .9, .35, c, 0, 1.05, -.55, g); B(1.4, .6, 2.6, c, 1.3, .45, 1.6, g); B(.35, .9, 2.6, c, 1.85, 1.05, 1.6, g); for (const x of [-1.2, 0]) B(1, .25, 1, '#5a6ad8', x, .85, .05, g); return 1.4 },
  gamechair: g => { B(1, .2, 1, '#1a1a1a', 0, .9, 0, g); B(1, 1.6, .25, '#e8433a', 0, 1.8, -.45, g); B(.6, .3, .2, '#1a1a1a', 0, 2.4, -.4, g); C(.08, .08, .8, '#888', 0, .45, 0, g, 6); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; B(.6, .08, .1, '#222', Math.cos(a) * .3, .08, Math.sin(a) * .3, g).rotation.y = -a } return 1 },
  clock: g => { B(.9, 3.2, .6, '#5a3a20', 0, 1.6, 0, g); C(.33, .33, .05, '#f4f1ea', 0, 2.6, .31, g, 20).rotation.x = Math.PI / 2; B(.04, .25, .03, '#111', 0, 2.68, .35, g); B(.18, .04, .03, '#111', .07, 2.6, .35, g); C(.12, .12, .04, '#ffc65c', 0, 1.3, .31, g, 12).rotation.x = Math.PI / 2; return .6 },
  cactus: g => { C(.35, .28, .55, '#c86a3a', 0, .28, 0, g, 12); C(.18, .2, 1.2, '#3f9a48', 0, 1.1, 0, g, 10); const a = C(.1, .1, .5, '#3f9a48', .22, 1.1, 0, g, 8); a.rotation.z = -.9; C(.1, .1, .4, '#3f9a48', .38, 1.35, 0, g, 8); return .7 },
  toybox: g => { B(1.6, .9, 1, '#e8433a', 0, .45, 0, g); B(1.65, .12, 1.05, '#ffd34d', 0, .95, 0, g); for (const [x, c] of [[-.4, '#3a8bff'], [.3, '#2bb24c']]) { const b = new THREE.Mesh(new THREE.SphereGeometry(.25, 10, 8), mat(c)); b.position.set(x, 1.15, 0); g.add(b) } B(.35, .35, .35, '#b56aff', 0, 1.2, .2, g); return 1 },
  fishbowl: g => { C(.35, .4, .9, '#5a3a20', 0, .45, 0, g, 12); const b = new THREE.Mesh(new THREE.SphereGeometry(.55, 18, 14), mat('#9fd6ff', { transparent: true, opacity: .45, roughness: .05 })); b.position.y = 1.4; g.add(b); const f = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), mat('#ff8a2a')); f.scale.set(1.4, .8, .6); f.position.set(.1, 1.35, 0); g.add(f); return .8 },
  statue: g => { B(1, .9, 1, '#d8d4cc', 0, .45, 0, g); const b = new THREE.Mesh(new THREE.SphereGeometry(.45, 14, 10), mat('#e8e4dc', { roughness: .4 })); b.position.y = 1.4; g.add(b); C(.25, .45, 1, '#e8e4dc', 0, 1.1, 0, g, 12); const h = new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 10), mat('#e8e4dc', { roughness: .4 })); h.position.y = 2.05; g.add(h); return 1 },
  monstera: g => { C(.45, .35, .8, '#2a2a33', 0, .4, 0, g, 14); for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(.55, 10), mat('#2f8a4a', { side: THREE.DoubleSide })); const a = i / 7 * 6.28; l.position.set(Math.cos(a) * .5, 1.2 + (i % 3) * .3, Math.sin(a) * .5); l.rotation.set(-1 + (i % 2) * .4, a, 0); l.castShadow = true; g.add(l) } return .9 },
  sidetable: g => { B(1, .9, .8, '#c9a77c', 0, .45, 0, g); C(.15, .22, .1, '#333', 0, .95, 0, g, 12); C(.03, .03, .5, '#333', 0, 1.2, 0, g, 6); C(.25, .35, .4, '#fff1d0', 0, 1.6, 0, g, 16, { emissive: '#ffcf80', emissiveIntensity: .5 }); return .8 },
  wardrobe2: g => { B(3, 3.4, 1, '#f4f1ea', 0, 1.7, 0, g); for (const x of [-.75, .75]) { B(1.4, 3.2, .05, '#e8e2d6', x, 1.7, .52, g); B(.06, .5, .06, '#c0c6cc', x > 0 ? .1 : -.1, 1.8, .56, g) } return 1 },
  beanbag: g => { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), mat('#7a4fd0', { roughness: .95 })); b.scale.set(1, .55, 1); b.position.y = .5; b.castShadow = true; g.add(b); return 1 },
  boombox: g => { B(1.6, .9, .5, '#2a2a33', 0, .45, 0, g); for (const x of [-.45, .45]) { C(.28, .28, .05, '#888', x, .45, .26, g, 16).rotation.x = Math.PI / 2; C(.12, .12, .06, '#222', x, .45, .28, g, 12).rotation.x = Math.PI / 2 } B(.5, .15, .05, '#5ee6b0', 0, .75, .26, g, { emissive: '#30a070' }); B(1.2, .08, .08, '#888', 0, 1.05, 0, g); return .5 },
  bonsai: g => { B(1.2, .35, .7, '#3a2a1a', 0, .18, 0, g); C(.08, .12, .9, '#6b4220', .1, .7, 0, g, 6).rotation.z = .3; for (const [x, y, sc] of [[-.2, 1.2, .45], [.35, 1.05, .35], [.05, 1.4, .3]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(sc, 10, 8), mat('#3f9a48')); l.scale.y = .6; l.position.set(x, y, 0); l.castShadow = true; g.add(l) } return .7 },
  hammock: g => { for (const x of [-1.8, 1.8]) C(.08, .1, 2.2, '#6b4220', x, 1.1, 0, g, 6); const h = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 3.4, 16, 1, true, Math.PI, Math.PI), mat('#e8a23a', { side: THREE.DoubleSide })); h.rotation.z = Math.PI / 2; h.position.y = 1.2; h.castShadow = true; g.add(h); for (let i = 0; i < 5; i++) B(.04, .02, 1.1, '#c0392b', -1.4 + i * .7, .68, 0, g); return 1.1 },
  pool: g => { B(4, .3, 2.2, '#5a3a20', 0, 1.25, 0, g); B(3.6, .05, 1.8, '#1f7a4a', 0, 1.42, 0, g, { roughness: .95 }); for (const x of [-1.8, 1.8]) for (const z of [-.95, .95]) C(.15, .12, 1.2, '#5a3a20', x, .6, z, g, 8); const bc = ['#fff', '#e8433a', '#f2c230', '#3a8bff', '#222', '#2bb24c', '#ff6a2a']; bc.forEach((c, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), mat(c, { roughness: .2 })); b.position.set(-1 + (i % 4) * .25 + (i > 3 ? .12 : 0), 1.53, -.2 + (i > 3 ? .22 : 0)); g.add(b) }); const cue = B(.04, .04, 2.6, '#c9a77c', .6, 1.6, .5, g); cue.rotation.y = .9; return 2.2 },
  jukebox: g => { B(1.6, 2.4, 1, '#8a1a3a', 0, 1.2, 0, g); const t = C(.8, .8, 1, '#c0392b', 0, 2.4, 0, g, 24, { emissive: '#600' }); t.rotation.x = Math.PI / 2; B(1.2, .8, .05, '#ffd34d', 0, 1.7, .52, g, { emissive: '#aa7a00' }); for (let i = 0; i < 6; i++) B(.08, 1.4, .05, `hsl(${i * 60},90%,60%)`, -.5 + i * .2, .9, .52, g, { emissive: `hsl(${i * 60},90%,35%)` }); return 1 },
  chandelier: g => { const ch = new THREE.Group(); ch.position.y = 3.6; g.add(ch); C(.02, .02, .6, '#c9a24e', 0, .3, 0, ch, 6); const rg = new THREE.Mesh(new THREE.TorusGeometry(.9, .05, 8, 30), mat('#c9a24e', { metalness: .9, roughness: .2 })); rg.rotation.x = Math.PI / 2; ch.add(rg); for (let i = 0; i < 10; i++) { const cr = new THREE.Mesh(new THREE.OctahedronGeometry(.13), mat('#e8f6ff', { metalness: .3, roughness: .05, emissive: '#9fd6ff', emissiveIntensity: NIGHT ? 1 : .3 })); cr.position.set(Math.cos(i * .628) * .9, -.25, Math.sin(i * .628) * .9); ch.add(cr) } return .1 },
  bigaquarium: g => { B(2.6, .9, 1.1, '#1d1a2e', 0, .45, 0, g); const w = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.6, 1), new THREE.MeshStandardMaterial({ color: '#1f9fd6', transparent: true, opacity: .55, roughness: .05 })); w.position.y = 1.7; g.add(w); B(2.5, .2, 1, '#e8d2a0', 0, .98, 0, g); for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), mat(['#ff6a2a', '#ffd34d', '#ff5ab8', '#5ee6b0'][i % 4], { emissive: '#331100' })); f.scale.x = 1.8; f.name = 'fish'; f.userData.ph = i; f.position.set(-.8 + i * .3, 1.5 + (i % 3) * .25, -.2 + (i % 2) * .3); g.add(f) } C(.12, .2, .6, '#c0392b', .7, 1.3, 0, g, 6); return 1.1 },
  armchair: g => { B(1.8, .5, 1.6, '#c9534a', 0, .45, 0, g); B(1.8, 1.2, .35, '#b2453d', 0, 1.1, -.65, g); B(.3, .8, 1.6, '#b2453d', -.8, .85, 0, g); B(.3, .8, 1.6, '#b2453d', .8, .85, 0, g); for (const x of [-.7, .7]) for (const z of [-.6, .6]) C(.06, .06, .2, '#3a2a1a', x, .1, z, g, 6); return 1.6 },
  coffee: g => { B(1.2, 1.1, .9, '#6a4a3a', 0, .55, 0, g); B(.9, 1.1, .7, '#2a2a30', 0, 1.65, 0, g, { metalness: .5, roughness: .3 }); B(.5, .25, .3, '#c0c6cc', 0, 1.35, .3, g, { metalness: .8 }); C(.12, .1, .2, '#ffffff', 0, 1.22, .35, g, 10); B(.6, .15, .02, '#5ee6b0', 0, 2, .36, g, { emissive: '#2a8a60' }); return .9 },
  treadmill: g => { B(1.4, .3, 3.2, '#2a2a33', 0, .15, 0, g); B(1.1, .04, 2.8, '#111', 0, .32, .1, g); for (const x of [-.6, .6]) B(.1, 1.6, .1, '#888', x, 1, -1.4, g, { metalness: .6 }); B(1.3, .5, .2, '#333', 0, 1.8, -1.4, g); B(.8, .25, .02, '#58a8ff', 0, 1.85, -1.29, g, { emissive: '#2050a0' }); return 3.2 },
  palm: g => { C(.55, .45, .9, '#c47a4a', 0, .45, 0, g, 12); C(.12, .18, 3.2, '#8a6a3a', 0, 2.4, 0, g, 8); const lm = mat('#3fae58'); for (let i = 0; i < 6; i++) { const l = B(.35, .06, 2, lm, 0, 4, 0, g); l.rotation.y = i * Math.PI / 3; l.rotation.x = .55; l.position.set(Math.sin(i * Math.PI / 3) * .8, 3.8, Math.cos(i * Math.PI / 3) * .8) } return 1.1 },
  easel: g => { for (const x of [-.5, .5]) { const l = B(.08, 2.6, .08, '#8a5a3a', x, 1.3, 0, g); l.rotation.z = x > 0 ? -.12 : .12 } B(.08, 2.4, .08, '#8a5a3a', 0, 1.2, -.5, g); const pt = tex((x, w, h) => { x.fillStyle = '#fdf6e3'; x.fillRect(0, 0, w, h); for (let i = 0; i < 14; i++) { x.fillStyle = `hsl(${i * 37},70%,60%)`; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 30, 0, 7); x.fill() } }); const cv = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, .06), [mat('#eee'), mat('#eee'), mat('#eee'), mat('#eee'), mat('#fff', { map: pt }), mat('#eee')]); cv.position.set(0, 2, .08); cv.rotation.x = -.1; g.add(cv); B(1.4, .08, .25, '#8a5a3a', 0, 1.35, .12, g); return 1 },
  robot: g => { const r = new THREE.Group(); r.name = 'robot'; g.add(r); C(.55, .55, .25, '#e8e8f0', 0, .18, 0, r, 20, { metalness: .3, roughness: .3 }); C(.2, .2, .06, '#2a2a33', 0, .33, 0, r, 12); B(.12, .04, .04, '#5ee6b0', 0, .35, .4, r, { emissive: '#30c080' }); return 1.1 },
  goldtoilet: g => { const gm = mat('#ffc94a', { metalness: .9, roughness: .2 }); B(1, .9, .5, gm, 0, .95, -.55, g); C(.42, .32, .5, gm, 0, .25, .1, g, 20); C(.46, .46, .08, gm, 0, .54, .12, g, 20); B(.9, .06, .45, '#fff1b8', 0, 1.42, -.55, g); return 1.4 },
  dj: g => { B(2.6, 1.1, 1, '#1d1a2e', 0, .55, 0, g); B(2.6, .08, 1.05, '#ff4fd8', 0, 1.1, 0, g, { emissive: '#a02080' }); for (const x of [-.75, .75]) { const d = C(.35, .35, .06, '#333', x, 1.15, 0, g, 20); d.name = 'disc' } B(.5, .1, .4, '#58a8ff', 0, 1.16, 0, g, { emissive: '#2050a0' }); for (const x of [-1.6, 1.6]) { B(.7, 1.8, .7, '#222', x, .9, -.2, g); C(.25, .25, .05, '#555', x, 1.2, .16, g, 16).rotation.x = Math.PI / 2 } return 1 },
  telescope: g => { for (let i = 0; i < 3; i++) { const l = B(.06, 1.8, .06, '#555', Math.sin(i * 2.1) * .35, .85, Math.cos(i * 2.1) * .35, g); l.rotation.set(Math.cos(i * 2.1) * .2, 0, -Math.sin(i * 2.1) * .2) } const t = C(.16, .22, 1.8, '#f2f2f8', 0, 2, .2, g, 14, { metalness: .4 }); t.rotation.x = -1; C(.1, .1, .2, '#222', 0, 1.6, -.25, g, 10).rotation.x = -1; return 1 },
  toilet: g => { B(1, .9, .5, '#f4f7f9', 0, .95, -.55, g, { roughness: .25 }); C(.42, .32, .5, '#f4f7f9', 0, .25, .1, g, 20, { roughness: .25 }); C(.46, .46, .08, '#e2e8ec', 0, .54, .12, g, 20); B(.9, .06, .45, '#e2e8ec', 0, 1.42, -.55, g); B(.12, .05, .05, '#a0a8b0', .3, 1.48, -.55, g); B(.5, .4, .12, '#f0f0f0', .9, .9, -.75, g); return 1.4 },
  fridge: g => { B(1.8, 3.6, 1.4, '#eef2f5', 0, 1.8, 0, g, { roughness: .3, metalness: .2 }); B(1.82, .05, 1.42, '#c7cfd6', 0, 2.5, 0, g); B(.08, .9, .1, '#8a96a0', .7, 3, .72, g); B(.08, 1.2, .1, '#8a96a0', .7, 1.4, .72, g); return 1.4 },
  bed: g => { B(3.2, .6, 4.6, '#7a4a2a', 0, .3, 0, g); B(3.2, 1.8, .3, '#7a4a2a', 0, .9, -2.2, g); B(3, .45, 4.2, '#f7f3ea', 0, .8, .1, g); B(3.05, .25, 2.6, '#6a4fd0', 0, 1.05, .9, g); B(1.2, .3, .7, '#ffffff', -.75, 1.15, -1.5, g); B(1.2, .3, .7, '#ffffff', .75, 1.15, -1.5, g); return 4.6 },
  shower: g => { B(2.4, .2, 2.4, '#dfe9ee', 0, .1, 0, g); const gm = new THREE.MeshStandardMaterial({ color: '#bfe6ff', transparent: true, opacity: .3, roughness: .05 }); B(1.1, 3.4, .06, gm, .65, 1.9, 1.2, g); B(.06, 3.4, 2.4, gm, 1.2, 1.9, 0, g); B(.06, 3.4, 2.4, gm, -1.2, 1.9, 0, g); C(.05, .05, 3.6, '#a0a8b0', -.9, 2, -1, g); C(.3, .3, .1, '#a0a8b0', 0, 3.7, -.6, g); B(.1, 3.4, .1, '#a0a8b0', .1, 1.9, 1.2, g); return 2.4 },
  tv: g => { B(3.4, .8, 1, '#3a2a1e', 0, .4, 0, g); B(3.2, 1.9, .12, '#111', 0, 1.9, 0, g); const s = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.7), new THREE.MeshBasicMaterial({ color: '#4fc3ff' })); s.position.set(0, 1.9, .07); s.name = 'screen'; g.add(s); return 1 },
  phone: g => { C(.6, .6, .1, '#7a4a2a', 0, 1.3, 0, g); C(.08, .08, 1.3, '#7a4a2a', 0, .65, 0, g); C(.4, .4, .08, '#7a4a2a', 0, .04, 0, g); B(.35, .06, .6, '#222', 0, 1.39, 0, g); const s = B(.3, .02, .52, '#5ee6b0', 0, 1.43, 0, g, { emissive: '#2a7a5a' }); return 1.2 },
  table: g => { B(3.2, .15, 2, '#a0703a', 0, 1.4, 0, g); for (const [x, z] of [[-1.4, -.8], [1.4, -.8], [-1.4, .8], [1.4, .8]]) B(.15, 1.4, .15, '#7a4a2a', x, .7, z, g); for (const x of [-1, 1]) { B(.9, .1, .9, '#c0392b', x, .9, 1.5, g); B(.9, 1, .1, '#7a4a2a', x, 1.4, 1.95, g) } C(.25, .2, .3, '#fff', 0, 1.62, 0, g); return 2 },
  plant: g => { C(.45, .35, .8, '#c0603a', 0, .4, 0, g); for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(.45, 10, 8), mat(i % 2 ? '#2f9e5a' : '#3fb86a')); l.position.set(Math.cos(i) * .35, 1.2 + (i % 3) * .3, Math.sin(i) * .35); l.castShadow = true; g.add(l) } return .9 },
  sofa: g => { B(3.6, .8, 1.6, '#3a5ac8', 0, .5, 0, g); B(3.6, 1.2, .4, '#2f4aa8', 0, 1.1, -.6, g); B(.4, 1, 1.6, '#2f4aa8', -1.8, .8, 0, g); B(.4, 1, 1.6, '#2f4aa8', 1.8, .8, 0, g); B(1, .3, .8, '#ffc65c', -.9, 1.05, .1, g); return 1.6 },
  stove: g => { B(1.8, 1.8, 1.4, '#e7e7ea', 0, .9, 0, g, { roughness: .3 }); B(1.6, .05, 1.2, '#222', 0, 1.82, 0, g); for (const [x, z] of [[-.4, -.3], [.4, -.3], [-.4, .3], [.4, .3]]) C(.22, .22, .03, '#444', x, 1.86, z, g); B(1.4, .9, .05, '#333', 0, .9, .71, g); return 1.4 },
  bath: g => { B(2, 1, 3.6, '#ffffff', 0, .5, 0, g, { roughness: .2 }); const w = new THREE.Mesh(new THREE.BoxGeometry(1.6, .1, 3.2), new THREE.MeshStandardMaterial({ color: '#7fd6ff', roughness: .05, transparent: true, opacity: .8 })); w.position.y = .9; g.add(w); return 2 },
  pc: g => { B(2.6, .12, 1.3, '#5a3a24', 0, 1.5, 0, g); for (const x of [-1.2, 1.2]) B(.12, 1.5, 1.2, '#5a3a24', x, .75, 0, g); B(1.5, .95, .08, '#111', 0, 2.2, -.3, g); const s = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .85), new THREE.MeshBasicMaterial({ color: '#ff6fb5' })); s.position.set(0, 2.2, -.25); g.add(s); B(.9, .04, .3, '#333', 0, 1.58, .2, g); B(.8, .1, .8, '#222', 0, .9, 1.1, g); return 1.3 },
  console: g => { B(2.4, .7, .9, '#2a2a2a', 0, .35, 0, g); B(.8, .2, .5, '#fff', 0, .8, 0, g); B(2.6, 1.6, .1, '#111', 0, 1.7, -.2, g); const s = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshBasicMaterial({ color: '#7dff8a' })); s.position.set(0, 1.7, -.14); g.add(s); return .9 },
  guitar: g => { const b = C(.5, .5, .15, '#c47a2a', 0, .9, 0, g); b.rotation.x = Math.PI / 2; B(.12, 1.4, .08, '#5a3a24', 0, 1.8, 0, g); B(.5, .12, .5, '#333', 0, .06, 0, g); return .6 },
  books: g => { B(2.6, 3.4, .8, '#7a4a2a', 0, 1.7, 0, g); for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) B(.2, .6, .5, ['#e8433a', '#3a8bff', '#ffc65c', '#2bb24c', '#6a4fd0'][(r + i) % 5], -1.05 + i * .26, .5 + r * .8, .1, g); return .8 },
  lamp: g => { C(.35, .4, .1, '#333', 0, .05, 0, g); C(.04, .04, 2.8, '#333', 0, 1.45, 0, g); C(.35, .55, .6, '#fff1d0', 0, 2.95, 0, g, 20, { emissive: '#ffcf80', emissiveIntensity: NIGHT ? 1.2 : .3 }); const l = new THREE.PointLight('#ffd08a', NIGHT ? 10 : 2, 9); l.position.y = 2.6; g.add(l); return .8 },
  rug: g => { const r = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, .05, 32), mat('#c0392b')); r.position.y = .03; r.receiveShadow = true; g.add(r); const r2 = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, .06, 32), mat('#ffc65c')); r2.position.y = .04; g.add(r2); return 0 },
  aquarium: g => { B(2.6, .9, 1, '#2a2a2a', 0, .45, 0, g); const w = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.4, .9), new THREE.MeshStandardMaterial({ color: '#4fc3ff', transparent: true, opacity: .55, emissive: '#1a6a9a', emissiveIntensity: .6 })); w.position.y = 1.6; g.add(w); for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(.1, .3, 6), mat(['#ff8a3a', '#ffc65c', '#ff4fa8', '#7dff8a'][i])); f.rotation.z = Math.PI / 2; f.position.set(-.8 + i * .5, 1.4 + (i % 2) * .4, 0); f.name = 'fish'; g.add(f) } return 1 },
  kingbed: g => { FB.bed(g); g.children.forEach(m => { if (m.material.color.getHexString() === '7a4a2a') m.material = mat('#ffc65c', { metalness: .8, roughness: .25 }) }); for (const [x, z] of [[-1.5, -2.2], [1.5, -2.2], [-1.5, 2.2], [1.5, 2.2]]) C(.08, .08, 3.6, '#ffc65c', x, 1.8, z, g, 8, { metalness: .8, roughness: .2 }); B(3.2, .1, 4.6, '#c0392b', 0, 3.6, 0, g); return 4.6 },
  jacuzzi: g => { C(1.9, 1.9, 1, '#f0f0f0', 0, .5, 0, g, 32); const w = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, .1, 32), new THREE.MeshStandardMaterial({ color: '#5ee6ff', emissive: '#1a8aaa', emissiveIntensity: .7, roughness: .05 })); w.position.y = .95; w.name = 'water'; g.add(w); return 3.8 },
  cinema: g => { B(5, 2.8, .12, '#111', 0, 2.2, 0, g); const s = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.6), new THREE.MeshBasicMaterial({ color: '#ffc65c' })); s.position.set(0, 2.2, .07); s.name = 'screen'; g.add(s); for (const x of [-1.2, 1.2]) { B(1.4, .7, 1.3, '#8a1a2a', x, .5, 3, g); B(1.4, 1.2, .3, '#8a1a2a', x, 1, 3.6, g) } return 1 },
  chef: g => { B(4.4, 1.8, 1.4, '#2b2266', 0, .9, 0, g); B(4.5, .12, 1.5, '#e9e4ff', 0, 1.86, 0, g, { roughness: .2 }); for (let i = 0; i < 4; i++) C(.25, .25, .04, '#333', -1.4 + i * .9, 1.95, 0, g); B(4.4, .8, .7, '#2b2266', 0, 3.4, -.35, g); return 1.4 },
  piano: g => { B(2.6, 1, 2, '#111', 0, 1.3, 0, g, { roughness: .15 }); B(2.4, .1, .5, '#fff', 0, 1.35, 1.1, g); for (const [x, z] of [[-1.1, -.8], [1.1, -.8], [0, .8]]) C(.08, .08, .9, '#111', x, .45, z, g); B(1.2, .6, .5, '#111', 0, .3, 2, g); return 2 },
  fireplace: g => { B(3, 3, 1, '#9a4a3a', 0, 1.5, 0, g); B(1.8, 1.4, .3, '#1a0a0a', 0, .8, .4, g); const f = new THREE.Mesh(new THREE.ConeGeometry(.5, 1, 8), new THREE.MeshBasicMaterial({ color: '#ff8a2a' })); f.position.set(0, .7, .45); f.name = 'flame'; g.add(f); const l = new THREE.PointLight('#ff8a3a', 14, 10); l.position.set(0, 1.2, 1.2); l.name = 'fire'; g.add(l); return 1 },
  arcade: g => { B(1.6, 3.4, 1.2, '#2b2266', 0, 1.7, 0, g); const s = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .9), new THREE.MeshBasicMaterial({ color: '#7dff8a' })); s.position.set(0, 2.5, .61); s.name = 'screen'; g.add(s); B(1.5, .2, .6, '#ff6b4a', 0, 1.7, .7, g); for (const x of [-.3, .3]) { C(.05, .05, .25, '#111', x, 1.9, .75, g, 6); const b = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), mat(x < 0 ? '#e8433a' : '#ffc65c')); b.position.set(x, 2.03, .75); g.add(b) } B(1.7, .3, 1.3, '#ffc65c', 0, 3.5, 0, g, { emissive: '#aa7a00', emissiveIntensity: .5 }); return 1.2 },
  throne: g => { const gm = mat('#ffc65c', { metalness: .85, roughness: .25, emissive: '#5a3a00', emissiveIntensity: .3 }); B(1.8, .6, 1.6, gm, 0, .3, 0, g); B(1.6, .25, 1.4, '#c0392b', 0, .72, 0, g); B(1.8, 3.4, .3, gm, 0, 1.9, -.7, g); B(1.5, 2.6, .1, '#c0392b', 0, 2, -.53, g); for (const x of [-.9, .9]) B(.25, 1, 1.4, gm, x, 1, 0, g); for (let i = 0; i < 3; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(.15, .5, 5), gm); sp.position.set(-.6 + i * .6, 3.8, -.7); g.add(sp) } return 1.6 },
  neon: g => { const me = ME(); const t = tex((x, w, h) => { x.fillStyle = 'rgba(0,0,0,0)'; x.clearRect(0, 0, w, h); x.font = 'bold 64px Unbounded,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#ff4fd8'; x.shadowBlur = 24; x.fillStyle = '#ffd1f6'; x.fillText('@' + ((me && me.nick) || 'житель'), w / 2, h / 2) }, 1024, 160); const m = new THREE.Mesh(new THREE.PlaneGeometry(5, .8), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.position.set(0, 3, .02); g.add(m); const l = new THREE.PointLight('#ff4fd8', 8, 7); l.position.set(0, 3, 1); g.add(l); return 0 },
  goldtv: g => { const gm = mat('#ffc65c', { metalness: .85, roughness: .25 }); B(5, .8, 1.1, gm, 0, .4, 0, g); B(4.8, 2.7, .14, gm, 0, 2.3, 0, g); const s = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.4), new THREE.MeshBasicMaterial({ color: '#4fc3ff' })); s.position.set(0, 2.3, .08); s.name = 'screen'; g.add(s); return 1.1 },
  sauna: g => { const w = mat('#c08a5a', { roughness: .8 }); B(3, 3.4, .15, w, 0, 1.7, -1.4, g); B(.15, 3.4, 3, w, -1.45, 1.7, 0, g); B(.15, 3.4, 3, w, 1.45, 1.7, 0, g); B(3, .15, 3, w, 0, 3.4, 0, g); B(2.6, .2, 1, w, 0, .9, -.8, g); const st = new THREE.Mesh(new THREE.SphereGeometry(.4, 8, 6), mat('#7a7a7a')); st.position.set(1, .4, .8); g.add(st); const l = new THREE.PointLight('#ff9a4a', 5, 5); l.position.set(0, 2.5, 0); g.add(l); return 3 },
  wardrobe: g => { B(2.6, 3.8, 1.1, '#7a4a2a', 0, 1.9, 0, g); B(.05, 3.4, .02, '#4a2a14', 0, 1.9, .56, g); for (const x of [-.25, .25]) B(.08, .5, .08, '#ffc65c', x, 2, .6, g); return 1.1 },
  desk: g => { B(2.6, .12, 1.3, '#a0703a', 0, 1.5, 0, g); for (const [x, z] of [[-1.2, -.55], [1.2, -.55], [-1.2, .55], [1.2, .55]]) B(.1, 1.5, .1, '#5a3a24', x, .75, z, g); B(.8, .1, .8, '#2b2266', 0, .9, 1.1, g); B(.8, 1, .1, '#2b2266', 0, 1.4, 1.5, g); const lp = C(.18, .25, .5, '#ffc65c', -.9, 1.85, -.3, g, 10, { emissive: '#aa7a00' }); return 1.3 },
  dining: g => { B(3.6, 2, .9, '#3a3a5a', 0, 1, 0, g); B(3.8, .12, 1.1, '#e9e4ff', 0, 2.06, 0, g, { roughness: .2 }); for (const x of [-1.2, 0, 1.2]) { C(.3, .3, .1, '#c0392b', x, 1.4, .95, g, 12); C(.05, .05, 1.35, '#888', x, .7, .95, g, 6) } return .9 },
};
// ---------- новая мебель, аксессуары, картины ----------
const S_ = (r, c, x, y, z, p, o) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), c.isMaterial ? c : mat(c, o)); m.position.set(x, y, z); m.castShadow = true; p.add(m); return m };
const GOLD = () => mat('#ffc94a', { metalness: .9, roughness: .22 });
function frame(g, w, h, art, fc = '#6b4220', y = 2.7) { const f = fc === 'gold' ? GOLD() : mat(fc); B(w + .24, h + .24, .1, f, 0, y, -.05, g); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex(art, 256, Math.round(256 * h / w)), roughness: .9 })); p.position.set(0, y, .01); g.add(p); return .3 }
const sky = (x, w, h, a, b) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b); x.fillStyle = gr; x.fillRect(0, 0, w, h) };
const PIC = {
  pic_sun: (x, w, h) => { sky(x, w, h, '#ff9a5a', '#ffd28a'); x.fillStyle = '#ffef9a'; x.beginPath(); x.arc(w / 2, h * .62, 38, 0, 7); x.fill(); x.fillStyle = '#3a2a5a'; x.fillRect(0, h * .68, w, h); x.fillStyle = '#6a3a5a'; for (let i = 0; i < 6; i++) x.fillRect(i * 46, h * .72 + (i % 2) * 6, 30, 3) },
  pic_sea: (x, w, h) => { sky(x, w, h, '#8fd3ff', '#e8f6ff'); x.fillStyle = '#1f6fb0'; x.fillRect(0, h * .55, w, h); x.strokeStyle = '#d8f0ff'; x.lineWidth = 3; for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(20 + i * 34, h * .66 + (i % 3) * 14, 12, Math.PI, 0); x.stroke() } x.fillStyle = '#fff'; x.beginPath(); x.moveTo(150, h * .52); x.lineTo(175, h * .25); x.lineTo(175, h * .52); x.fill(); x.fillStyle = '#7a4a2a'; x.fillRect(140, h * .52, 50, 8) },
  pic_mount: (x, w, h) => { sky(x, w, h, '#a8c8ff', '#e8f0ff'); for (const [c, o] of [['#6a7a9a', 0], ['#4a5a7a', 40]]) { x.fillStyle = c; x.beginPath(); x.moveTo(-20 + o, h); x.lineTo(80 + o, h * .25); x.lineTo(170 + o, h); x.fill() } x.fillStyle = '#fff'; x.beginPath(); x.moveTo(80, h * .25); x.lineTo(62, h * .42); x.lineTo(98, h * .42); x.fill(); x.fillStyle = '#3f8a4a'; x.fillRect(0, h * .85, w, h) },
  pic_abs: (x, w, h) => { x.fillStyle = '#f6efe0'; x.fillRect(0, 0, w, h); const c = ['#e8433a', '#3a8bff', '#ffc65c', '#2bb24c', '#111']; for (let i = 0; i < 9; i++) { x.fillStyle = c[i % 5]; if (i % 2) x.fillRect((i * 53) % w, (i * 37) % h, 40 + i * 6, 30 + i * 4); else { x.beginPath(); x.arc((i * 71) % w, (i * 43) % h, 18 + i * 4, 0, 7); x.fill() } } x.strokeStyle = '#111'; x.lineWidth = 6; x.beginPath(); x.moveTo(0, h * .3); x.lineTo(w, h * .7); x.stroke() },
  pic_cat: (x, w, h) => { sky(x, w, h, '#4a3a6a', '#2a2040'); x.fillStyle = '#f0a040'; x.beginPath(); x.ellipse(w / 2, h * .62, 70, 80, 0, 0, 7); x.fill(); x.beginPath(); x.arc(w / 2, h * .38, 58, 0, 7); x.fill(); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(w / 2 + s * 50, h * .3); x.lineTo(w / 2 + s * 40, h * .1); x.lineTo(w / 2 + s * 18, h * .24); x.fill() } x.fillStyle = '#2a6a2a'; for (const s of [-1, 1]) { x.beginPath(); x.arc(w / 2 + s * 22, h * .36, 9, 0, 7); x.fill() } x.fillStyle = '#ff8aa0'; x.fillRect(w / 2 - 5, h * .44, 10, 6) },
  pic_city: (x, w, h) => { sky(x, w, h, '#0a0a2a', '#3a1a5a'); x.fillStyle = '#fff'; for (let i = 0; i < 40; i++) x.fillRect((i * 97) % w, (i * 31) % (h * .4), 2, 2); for (let i = 0; i < 9; i++) { const bh = 60 + (i * 47) % 110; x.fillStyle = '#151530'; x.fillRect(i * 30, h - bh, 26, bh); x.fillStyle = '#ffd34d'; for (let j = 0; j < 8; j++) if ((i + j) % 3) x.fillRect(i * 30 + 5 + (j % 2) * 10, h - bh + 8 + Math.floor(j / 2) * 16, 5, 7) } },
  pic_lady: (x, w, h) => { sky(x, w, h, '#5a6a3a', '#2a3a2a'); x.fillStyle = '#2a1a10'; x.beginPath(); x.ellipse(w / 2, h * .42, 62, 80, 0, 0, 7); x.fill(); x.fillStyle = '#e8c09a'; x.beginPath(); x.ellipse(w / 2, h * .38, 40, 52, 0, 0, 7); x.fill(); x.fillStyle = '#3a2a1a'; x.fillRect(w / 2 - 80, h * .72, 160, h); x.fillStyle = '#2a1a10'; for (const s of [-1, 1]) x.fillRect(w / 2 + s * 15 - 4, h * .34, 8, 4); x.fillStyle = '#a0504a'; x.fillRect(w / 2 - 10, h * .48, 20, 3) },
  pic_gold: (x, w, h) => { sky(x, w, h, '#2a1a0a', '#5a3a10'); x.fillStyle = '#ffd34d'; x.font = '900 120px sans-serif'; x.textAlign = 'center'; x.fillText('👑', w / 2, h * .66); x.fillStyle = '#ffe9a0'; x.font = '900 22px sans-serif'; x.fillText('ГОРОД', w / 2, h * .9) },
  pic_stars: (x, w, h) => { sky(x, w, h, '#0a1a4a', '#2a4a8a'); x.strokeStyle = '#ffd34d'; x.lineWidth = 4; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(30 + i * 45, 40 + (i % 3) * 30, 14 + (i % 2) * 8, 0, 7); x.stroke() } x.fillStyle = '#ffe68a'; x.beginPath(); x.arc(w - 40, 40, 22, 0, 7); x.fill(); x.fillStyle = '#0a1020'; x.beginPath(); x.moveTo(40, h); x.quadraticCurveTo(60, h * .3, 80, h); x.fill(); x.fillStyle = '#1a2a3a'; x.fillRect(0, h * .85, w, h) },
  pic_map: (x, w, h) => { x.fillStyle = '#e8d8a8'; x.fillRect(0, 0, w, h); x.fillStyle = '#8ab8d8'; x.fillRect(8, 8, w - 16, h - 16); x.fillStyle = '#6aa05a'; for (const [a, b, c, d] of [[30, 30, 60, 50], [110, 40, 70, 60], [190, 30, 50, 80], [60, 100, 40, 50], [150, 110, 60, 40]]) { x.beginPath(); x.ellipse(a + c / 2, b + d / 2, c / 2, d / 2, .4, 0, 7); x.fill() } x.strokeStyle = '#c0392b'; x.setLineDash([6, 5]); x.lineWidth = 3; x.beginPath(); x.moveTo(50, 60); x.lineTo(150, 130); x.stroke(); x.fillStyle = '#c0392b'; x.font = '900 26px sans-serif'; x.fillText('✕', 145, 140) },
  pic_poster: (x, w, h) => { sky(x, w, h, '#ff4fd8', '#6a4fd0'); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '900 34px sans-serif'; x.fillText('ГОРОД', w / 2, h * .4); x.font = '900 20px sans-serif'; x.fillText('ПОДПИСЧИКОВ', w / 2, h * .55); x.font = '60px sans-serif'; x.fillText('⭐', w / 2, h * .85) },
};
Object.assign(FB, {
  nightstand: g => { B(1, .9, .8, '#8a5a3a', 0, .45, 0, g); B(.9, .3, .05, '#6b4220', 0, .55, .41, g); C(.05, .05, .06, '#ffc94a', 0, .55, .45, g, 8); C(.18, .22, .3, '#c9a24e', 0, 1.05, 0, g, 12); C(.3, .4, .35, '#fff1d0', 0, 1.4, 0, g, 16, { emissive: '#ffcf80', emissiveIntensity: NIGHT ? 1 : .2 }); return .8 },
  shelf: g => { B(2.2, .1, .5, '#8a5a3a', 0, 2.2, 0, g); B(2.2, .1, .5, '#8a5a3a', 0, 1.5, 0, g); for (let i = 0; i < 5; i++) B(.18, .5, .35, ['#e8433a', '#3a8bff', '#ffc65c', '#2bb24c', '#6a4fd0'][i], -.8 + i * .22, 1.8, 0, g); C(.15, .12, .35, '#c0603a', .7, 1.75, 0, g, 12); S_(.2, '#3fb86a', .7, 2.05, 0, g); S_(.15, '#58a8ff', -.6, 2.4, 0, g); return .5 },
  ottoman: g => { C(.6, .6, .6, '#d0607a', 0, .35, 0, g, 24); C(.62, .62, .06, '#b04a62', 0, .66, 0, g, 24); return 1.2 },
  rockchair: g => { const r = new THREE.Group(); r.name = 'rock'; g.add(r); for (const x of [-.7, .7]) { const t = new THREE.Mesh(new THREE.TorusGeometry(1, .06, 6, 24, 1.4), mat('#6b4220')); t.rotation.set(0, Math.PI / 2, Math.PI + .87); t.position.set(x, 1.05, 0); r.add(t) } B(1.5, .12, 1.2, '#8a5a3a', 0, .7, 0, r); B(1.5, 1.4, .12, '#8a5a3a', 0, 1.4, -.6, r).rotation.x = -.15; B(1.3, .12, 1, '#e8a23a', 0, .78, .05, r); return 1.2 },
  bench: g => { B(3, .15, .9, '#a0703a', 0, .9, 0, g); for (const x of [-1.3, 1.3]) B(.2, .9, .8, '#7a4a2a', x, .45, 0, g); for (let i = 0; i < 3; i++) B(.8, .3, .7, ['#3a8bff', '#ffc65c', '#2bb24c'][i], -1 + i, 1.1, 0, g); return .9 },
  island: g => { B(4, 1.8, 2, '#f0ece4', 0, .9, 0, g, { roughness: .3 }); B(4.2, .14, 2.2, '#2a2a33', 0, 1.86, 0, g, { roughness: .15, metalness: .3 }); for (const x of [-1.2, 0, 1.2]) { C(.3, .3, .1, '#d04a3a', x, 1.4, 1.5, g, 16); C(.05, .05, 1.3, '#888', x, .7, 1.5, g, 6) } S_(.35, '#ffb02e', -1, 2.1, 0, g); S_(.25, '#e8433a', -.5, 2.05, .2, g); return 2 },
  wine: g => { B(1.8, 3.4, 1, '#3a1a1a', 0, 1.7, 0, g); const gl = new THREE.MeshStandardMaterial({ color: '#ffd0a0', transparent: true, opacity: .25, roughness: .05 }); B(1.6, 3, .05, gl, 0, 1.8, .52, g); for (let r = 0; r < 5; r++) for (let i = 0; i < 4; i++) { const b = C(.1, .1, .6, ['#2a5a2a', '#5a1a2a'][(r + i) % 2], -.6 + i * .4, .6 + r * .6, .1, g, 8); b.rotation.x = Math.PI / 2 } B(1.8, .05, 1, '#ffc94a', 0, 3.4, 0, g, { emissive: '#aa7a00' }); return 1 },
  canopy: g => { FB.bed(g); const gm = GOLD(); for (const [x, z] of [[-1.5, -2.2], [1.5, -2.2], [-1.5, 2.2], [1.5, 2.2]]) C(.09, .09, 4.4, gm, x, 2.2, z, g, 8); B(3.3, .12, 4.7, gm, 0, 4.4, 0, g); const cm = mat('#c8a0ff', { transparent: true, opacity: .55, side: THREE.DoubleSide }); for (const x of [-1.6, 1.6]) B(.04, 3.4, 4.5, cm, x, 2.6, 0, g); B(3.2, 3.4, .04, cm, 0, 2.6, -2.3, g); return 4.6 },
  massage: g => { B(1.6, .7, 2.2, '#2a2a33', 0, .5, .2, g); const bk = B(1.6, 2, .5, '#2a2a33', 0, 1.5, -.9, g); bk.rotation.x = -.3; for (const x of [-.75, .75]) B(.3, .6, 1.6, '#3a3a48', x, 1.1, .1, g); B(1.2, .1, 1.6, '#c9a24e', 0, .9, .3, g); B(.4, .25, .2, '#5ee6b0', .75, 1.45, .7, g, { emissive: '#2a9a6a' }); return 2.2 },
  gamingpc: g => { B(3, .12, 1.4, '#111', 0, 1.5, 0, g); for (const x of [-1.4, 1.4]) B(.1, 1.5, 1.3, '#111', x, .75, 0, g); B(3.02, .04, 1.42, '#ff4fd8', 0, 1.44, 0, g, { emissive: '#ff4fd8', emissiveIntensity: 1.5 }); for (const x of [-.85, .85]) { B(1.4, .85, .06, '#111', x, 2.25, -.35, g).rotation.y = -x * .3; const s = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .75), new THREE.MeshBasicMaterial({ color: x < 0 ? '#58a8ff' : '#7dff8a' })); s.position.set(x, 2.25, -.31); s.rotation.y = -x * .3; s.name = 'screen'; g.add(s) } B(.6, 1.2, 1, '#111', 1.9, .6, 0, g); B(.05, 1.1, .9, '#5ee6ff', 1.6, .6, 0, g, { emissive: '#30a0c0', emissiveIntensity: 1.5 }); C(.5, .5, .1, '#111', 0, .5, 1.2, g, 16); B(1, 1.4, .2, '#e8433a', 0, 1.2, 1.6, g); return 1.4 },
  vr: g => { C(.4, .5, 1.2, '#f2f2f8', 0, .6, 0, g, 16); B(.7, .35, .4, '#111', 0, 1.4, 0, g, { roughness: .2 }); B(.6, .2, .05, '#58a8ff', 0, 1.4, .21, g, { emissive: '#2a6aff', emissiveIntensity: 1.3 }); for (const x of [-.6, .6]) { C(.08, .08, .3, '#333', x, 1.3, .3, g, 8); S_(.09, '#5ee6ff', x, 1.48, .3, g, { emissive: '#30c0e0' }) } return .9 },
  popcorn: g => { B(1.4, 1.2, 1, '#c0392b', 0, .6, 0, g); const gl = new THREE.MeshStandardMaterial({ color: '#fff6d0', transparent: true, opacity: .4 }); B(1.3, 1.2, .95, gl, 0, 1.8, 0, g); for (let i = 0; i < 14; i++) S_(.12, '#fff1b0', (Math.random() - .5) * 1, 1.35 + Math.random() * .3, (Math.random() - .5) * .7, g); B(1.5, .4, 1.1, '#c0392b', 0, 2.6, 0, g); B(1, .2, .05, '#ffd34d', 0, 2.6, .56, g, { emissive: '#aa7a00' }); return 1 },
  icecream: g => { B(2.4, 1.4, 1.2, '#f4f7f9', 0, .7, 0, g); const gl = new THREE.MeshStandardMaterial({ color: '#d8f4ff', transparent: true, opacity: .35, roughness: .05 }); B(2.3, .6, 1.1, gl, 0, 1.7, 0, g); const cs = ['#ffb0c8', '#fff1b0', '#8a5a3a', '#a0ffb0', '#b0d8ff']; for (let i = 0; i < 5; i++) S_(.2, cs[i], -.9 + i * .45, 1.55, 0, g); B(2.4, .5, .1, '#ff8ab0', 0, 2.3, -.5, g); return 1.2 },
  drums: g => { for (const [x, z, r, h] of [[0, 0, .7, .7], [-1, .4, .45, .5], [1, .4, .45, .5], [-.5, -.4, .35, .35], [.5, -.4, .35, .35]]) { C(r, r, h, '#c0392b', x, .3 + h / 2 + (r < .5 ? .5 : 0), z, g, 20); C(r, r, .03, '#f2f2f2', x, .3 + h + (r < .5 ? .5 : 0), z, g, 20) } for (const x of [-1.4, 1.4]) { C(.03, .03, 2, '#bbb', x, 1, -.4, g, 6); C(.5, .5, .03, '#ffc94a', x, 2, -.4, g, 20, { metalness: .8, roughness: .3 }) } return 1.4 },
  punchbag: g => { C(.05, .05, 1, '#666', 0, 3.6, 0, g, 6); C(.45, .45, 1.8, '#c0392b', 0, 2.2, 0, g, 16); C(.46, .46, .1, '#222', 0, 3.1, 0, g, 16); C(.46, .46, .1, '#222', 0, 1.3, 0, g, 16); C(.5, .6, .1, '#333', 0, .05, 0, g, 16); return .9 },
  darts: g => { const d = new THREE.Group(); d.position.y = 2.5; g.add(d); const c = ['#111', '#e8d8a8', '#c0392b', '#2bb24c']; for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.6 - i * .14, .6 - i * .14, .06 + i * .005, 24), mat(c[i])); m.rotation.x = Math.PI / 2; d.add(m) } B(.05, .05, .4, '#ffd34d', .1, .05, .2, d); return .3 },
  vase: g => { C(.2, .3, .9, '#3a8bff', 0, .45, 0, g, 16, { roughness: .2 }); C(.25, .2, .2, '#3a8bff', 0, 1, 0, g, 16); for (let i = 0; i < 5; i++) { C(.02, .02, .7, '#2f9e5a', Math.cos(i * 1.3) * .1, 1.3, Math.sin(i * 1.3) * .1, g, 5); S_(.13, ['#ff5a7a', '#ffd34d', '#fff', '#ff8ab0', '#c070ff'][i], Math.cos(i * 1.3) * .2, 1.7 + (i % 2) * .1, Math.sin(i * 1.3) * .2, g) } return .6 },
  candles: g => { C(.35, .45, .15, '#c9a24e', 0, .08, 0, g, 16, { metalness: .8, roughness: .3 }); C(.05, .05, 1.2, '#c9a24e', 0, .7, 0, g, 8, { metalness: .8 }); B(1.2, .06, .06, '#c9a24e', 0, 1.2, 0, g, { metalness: .8 }); for (const x of [-.55, 0, .55]) { C(.07, .07, .4, '#fff6e0', x, 1.45 + (x ? 0 : .1), 0, g, 10); const f = new THREE.Mesh(new THREE.ConeGeometry(.05, .14, 8), new THREE.MeshBasicMaterial({ color: '#ffb02e' })); f.position.set(x, 1.73 + (x ? 0 : .1), 0); f.name = 'flame'; g.add(f) } const l = new THREE.PointLight('#ffb060', NIGHT ? 5 : 1, 6); l.position.y = 1.9; g.add(l); return .6 },
  globe: g => { C(.3, .4, .1, '#6b4220', 0, .05, 0, g, 16); C(.04, .04, .9, '#c9a24e', 0, .5, 0, g, 6); const s = new THREE.Mesh(new THREE.SphereGeometry(.5, 24, 16), new THREE.MeshStandardMaterial({ map: tex((x, w, h) => { x.fillStyle = '#3a8bd8'; x.fillRect(0, 0, w, h); x.fillStyle = '#5aa04a'; for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse((i * 67) % w, 40 + (i * 53) % (h - 80), 26 + i * 3, 18, i, 0, 7); x.fill() } }) })); s.position.y = 1.4; s.name = 'globe'; g.add(s); const r = new THREE.Mesh(new THREE.TorusGeometry(.58, .025, 6, 30), mat('#c9a24e', { metalness: .8 })); r.position.y = 1.4; g.add(r); return .8 },
  lava: g => { C(.25, .35, .4, '#c0c6cc', 0, .2, 0, g, 16, { metalness: .7 }); const gl = new THREE.Mesh(new THREE.CylinderGeometry(.15, .25, .9, 16), new THREE.MeshStandardMaterial({ color: '#ff4fd8', emissive: '#c02090', emissiveIntensity: 1.2, transparent: true, opacity: .8 })); gl.position.y = .85; g.add(gl); for (let i = 0; i < 3; i++) S_(.09, '#ffd34d', 0, .6 + i * .25, 0, g, { emissive: '#ff8a00' }); C(.1, .15, .2, '#c0c6cc', 0, 1.4, 0, g, 16, { metalness: .7 }); return .5 },
  vinyl: g => { B(1.6, .9, 1, '#6b4220', 0, .45, 0, g); B(1.5, .2, 1, '#2a2a2a', 0, 1, 0, g); const d = C(.42, .42, .03, '#111', -.2, 1.12, 0, g, 24); d.name = 'disc'; C(.12, .12, .035, '#e8433a', -.2, 1.13, 0, g, 12); B(.05, .05, .6, '#c0c6cc', .45, 1.15, 0, g).rotation.y = .4; for (let i = 0; i < 6; i++) B(.04, .7, .7, ['#ffc65c', '#3a8bff', '#e8433a'][i % 3], -.6 + i * .12, .45, .2, g); return 1 },
  teddy: g => { const b = mat('#a8703a'); S_(.8, b, 0, .8, 0, g); S_(.55, b, 0, 1.85, .05, g); for (const s of [-1, 1]) { S_(.2, b, s * .4, 2.3, 0, g); S_(.3, b, s * .7, 1, .3, g); S_(.32, b, s * .45, .3, .45, g) } S_(.2, '#e8c09a', 0, 1.75, .5, g); S_(.06, '#111', 0, 1.82, .66, g); for (const s of [-1, 1]) S_(.06, '#111', s * .18, 1.98, .48, g); B(.6, .15, .1, '#e8433a', 0, 1.4, .45, g); return 1.4 },
  trophy: g => { B(.8, .4, .8, '#2a2a33', 0, .2, 0, g); const gm = GOLD(); C(.08, .15, .5, gm, 0, .65, 0, g, 12); C(.45, .15, .7, gm, 0, 1.25, 0, g, 20); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(.2, .04, 6, 16), gm); h.position.set(s * .5, 1.3, 0); h.rotation.y = Math.PI / 2; g.add(h) } B(.5, .12, .02, '#ffe9a0', 0, .25, .41, g); return .8 },
  crystal: g => { C(.35, .45, .3, '#2a1a3a', 0, .15, 0, g, 16); S_(.45, new THREE.MeshStandardMaterial({ color: '#c8a0ff', emissive: '#6a3ad0', emissiveIntensity: .9, transparent: true, opacity: .7, roughness: .05 }), 0, .75, 0, g); const l = new THREE.PointLight('#a070ff', NIGHT ? 4 : 1.2, 5); l.position.y = .8; g.add(l); return .7 },
  goldbars: g => { const gm = GOLD(); for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { const b = B(.7, .25, .35, gm, -.55 + i * .37 + r * .18, .13 + r * .26, 0, g); b.rotation.y = r % 2 ? .05 : 0 } return .6 },
  catbed: g => { const t = new THREE.Mesh(new THREE.TorusGeometry(.6, .25, 10, 24), mat('#6a4fd0')); t.rotation.x = Math.PI / 2; t.position.y = .25; g.add(t); C(.6, .6, .1, '#8a6ff0', 0, .1, 0, g, 24); const c = mat('#ff9a3a'); S_(.35, c, 0, .4, 0, g).scale.set(1.2, .7, 1); S_(.22, c, .3, .58, .2, g); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(.07, .15, 6), c); e.position.set(.3 + s * .1, .78, .2); g.add(e) } return 1.2 },
  parrot: g => { C(.04, .04, 2.6, '#333', 0, 1.3, 0, g, 6); const cg = new THREE.Group(); cg.position.y = 2.6; g.add(cg); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; C(.015, .015, 1.2, '#c9a24e', Math.cos(a) * .5, 0, Math.sin(a) * .5, cg, 4) } C(.52, .52, .05, '#c9a24e', 0, -.6, 0, cg, 20); const d = new THREE.Mesh(new THREE.SphereGeometry(.53, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#c9a24e', { wireframe: true })); d.position.y = .6; cg.add(d); B(.7, .04, .04, '#8a5a3a', 0, -.1, 0, cg); S_(.14, '#2bb24c', 0, .06, 0, cg).scale.y = 1.4; S_(.09, '#e8433a', 0, .27, .04, cg); return .8 },
  wallclock: g => { const c = C(.55, .55, .08, '#fff', 0, 2.8, 0, g, 32); c.rotation.x = Math.PI / 2; const r = new THREE.Mesh(new THREE.TorusGeometry(.55, .05, 8, 30), mat('#6b4220')); r.position.set(0, 2.8, 0); g.add(r); for (let i = 0; i < 12; i++) B(.03, .08, .02, '#111', Math.sin(i / 12 * 6.28) * .45, 2.8 + Math.cos(i / 12 * 6.28) * .45, .05, g); const hh = B(.03, .3, .02, '#111', 0, 2.92, .06, g); hh.name = 'hand'; B(.04, .22, .02, '#c0392b', .08, 2.85, .06, g).rotation.z = -1; return .3 },
  disco: g => { C(.02, .02, 1.2, '#888', 0, 4.4, 0, g, 4); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 2), new THREE.MeshStandardMaterial({ color: '#e8eef5', metalness: 1, roughness: .1, flatShading: true })); b.position.y = 3.6; b.name = 'globe'; g.add(b); const l = new THREE.PointLight('#ff80ff', NIGHT ? 6 : 2, 10); l.position.y = 3; g.add(l); return .6 },
  knight: g => { const s = mat('#b8c0c8', { metalness: .85, roughness: .3 }); B(1.2, .2, .9, '#3a3a40', 0, .1, 0, g); for (const x of [-.22, .22]) C(.14, .12, 1.1, s, x, .75, 0, g, 10); B(.8, 1, .5, s, 0, 1.8, 0, g); S_(.32, s, 0, 2.6, 0, g); B(.5, .06, .1, '#111', 0, 2.62, .27, g); for (const x of [-.55, .55]) C(.11, .1, .9, s, x, 1.75, 0, g, 8); B(.08, 2.2, .08, '#8a8a90', .75, 1.5, .2, g, { metalness: .8 }); const p = new THREE.Mesh(new THREE.ConeGeometry(.12, .4, 6), s); p.position.set(.75, 2.75, .2); g.add(p); const plume = new THREE.Mesh(new THREE.ConeGeometry(.12, .5, 8), mat('#c0392b')); plume.position.set(0, 3, -.1); plume.rotation.x = -.5; g.add(plume); return .9 },
  antlers: g => { B(.7, .9, .12, '#6b4220', 0, 2.8, 0, g); S_(.25, '#8a6a4a', 0, 2.85, .12, g); const a = mat('#e8d8b8'); for (const s of [-1, 1]) { const m = C(.05, .07, .9, a, s * .35, 3.3, .12, g, 6); m.rotation.z = -s * .6; for (let i = 0; i < 3; i++) { const t = C(.03, .04, .35, a, s * (.4 + i * .12), 3.25 + i * .18, .12, g, 5); t.rotation.z = s * .3 } } return .3 },
});
for (const [k] of Object.entries(PIC)) FB[k] = g => frame(g, k === 'pic_map' || k === 'pic_city' ? 2.4 : 1.6, k === 'pic_map' || k === 'pic_city' ? 1.4 : 1.2, PIC[k], k === 'pic_gold' || k === 'pic_lady' ? 'gold' : k === 'pic_poster' ? '#111' : '#6b4220');
// ---------- новые предметы (23.11) ----------
Object.assign(FB, {
  kitchen2: g => { for (let i = 0; i < 3; i++) { B(1.4, 1.8, 1.2, '#f4efe6', -1.5 + i * 1.5, .9, 0, g); B(1.3, .7, .05, '#c8b89a', -1.5 + i * 1.5, 1.3, .62, g) } B(4.6, .12, 1.3, '#3a3a40', 0, 1.86, 0, g); B(4.4, 1.2, .6, '#f4efe6', 0, 3.4, -.3, g); C(.25, .25, .12, '#222', -1.5, 1.95, 0, g, 16); C(.25, .25, .12, '#222', -.9, 1.95, 0, g, 16); B(.9, .3, .6, '#b8c4cc', 1.4, 1.95, 0, g, { metalness: .7, roughness: .2 }); return 1.2 },
  tea: g => { C(1, 1, .12, '#8a5a32', 0, .9, 0, g, 24); C(.12, .2, .9, '#6a4426', 0, .45, 0, g, 10); const gm = GOLD(); C(.3, .4, .6, gm, 0, 1.3, 0, g, 16); C(.12, .3, .3, gm, 0, 1.75, 0, g, 12); for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28; C(.1, .08, .15, '#ffffff', Math.sin(a) * .65, 1.04, Math.cos(a) * .65, g, 10) } for (const s of [-1, 1]) B(.9, .45, .9, '#c0392b', s * 1.7, .25, 0, g); return 1.1 },
  pingpong: g => { B(4.4, .12, 2.4, '#1f6a3a', 0, 1.2, 0, g); B(4.4, .02, .04, '#fff', 0, 1.27, 0, g); B(.04, .3, 2.4, '#ddd', 0, 1.4, 0, g); for (const x of [-1.9, 1.9]) for (const z of [-1, 1]) B(.12, 1.2, .12, '#333', x, .6, z, g); S_(.07, '#ff8a1a', .8, 1.33, .4, g); return 1.3 },
  foosball: g => { B(2.6, .9, 1.5, '#7a5232', 0, 1.25, 0, g); B(2.4, .05, 1.3, '#2a8a3a', 0, 1.71, 0, g); for (let i = 0; i < 6; i++) { C(.03, .03, 2.1, '#bbb', -1 + i * .4, 1.85, 0, g, 6).rotation.x = Math.PI / 2; for (let k = 0; k < 2; k++) B(.12, .3, .1, i % 2 ? '#e8433a' : '#2a62d8', -1 + i * .4, 1.75, -.3 + k * .6, g) } for (const x of [-1.1, 1.1]) for (const z of [-.6, .6]) B(.15, .8, .15, '#5a3a20', x, .4, z, g); return .9 },
  bunkbed2: g => { const w = '#6a8ab8'; for (const y of [.5, 2.4]) { B(2, .3, 4, w, 0, y, 0, g); B(1.9, .25, 3.8, '#ffffff', 0, y + .27, 0, g); B(1.9, .15, 1.6, ['#ffb0c8', '#7ac8e8'][y > 1 ? 1 : 0], 0, y + .45, .9, g) } for (const x of [-1, 1]) for (const z of [-2, 2]) B(.15, 3.6, .15, w, x, 1.8, z, g); for (let i = 0; i < 5; i++) B(.1, .08, 1, '#4a6a98', 1.05, .6 + i * .45, 1.6, g); return 2 },
  pouf: g => { const m = S_(.8, '#ff8a3a', 0, .55, 0, g); m.scale.set(1.2, .7, 1.2); return .9 },
  floorlamp: g => { C(.4, .45, .1, '#222', 0, .05, 0, g, 16); C(.04, .04, 3.4, '#222', 0, 1.75, 0, g, 6); C(.35, .55, .6, '#fff3d0', 0, 3.6, 0, g, 16, { emissive: '#ffc860', emissiveIntensity: .7 }); return .5 },
  plant2: g => { C(.5, .4, .9, '#c8743a', 0, .45, 0, g, 14); C(.08, .12, 2.6, '#7a5a3a', 0, 2.1, 0, g, 6); for (let i = 0; i < 7; i++) { const l = B(1.6, .06, .35, '#2f8a3a', Math.sin(i * .9) * .7, 3.3 - (i % 2) * .2, Math.cos(i * .9) * .7, g); l.rotation.y = i * .9; l.rotation.z = -.4 } return .6 },
  cage: g => { B(1.2, .1, .8, '#e8433a', 0, .95, 0, g); for (let i = 0; i < 7; i++) C(.015, .015, .8, '#ccc', -.55 + i * .18, 1.4, .38, g, 4); for (let i = 0; i < 7; i++) C(.015, .015, .8, '#ccc', -.55 + i * .18, 1.4, -.38, g, 4); B(1.2, .06, .8, '#ccc', 0, 1.82, 0, g); S_(.17, '#e8b070', -.2, 1.13, 0, g); C(.18, .18, .06, '#888', .3, 1.25, 0, g, 16).rotation.x = Math.PI / 2; B(.6, .9, .6, '#8a5a32', 0, .45, 0, g); return .5 },
  speaker: g => { for (const x of [-1, 1]) { B(.8, 1.8, .7, '#1a1a22', x, .9, 0, g); C(.25, .25, .05, '#333', x, 1.3, .36, g, 16).rotation.x = Math.PI / 2; C(.15, .15, .05, '#333', x, .6, .36, g, 16).rotation.x = Math.PI / 2; B(.82, .06, .72, '#ff4adf', x, 1.82, 0, g, { emissive: '#ff4adf', emissiveIntensity: 1 }) } return .5 },
  rug2: g => { const t = tex((x, w, h) => { x.fillStyle = '#8a1a2a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#ffd34d'; x.lineWidth = 8; x.strokeRect(14, 14, w - 28, h - 28); x.fillStyle = '#1a3a7a'; x.beginPath(); x.ellipse(w / 2, h / 2, w * .28, h * .3, 0, 0, 7); x.fill(); x.fillStyle = '#ffd34d'; for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(w / 2 + Math.cos(i * .785) * w * .18, h / 2 + Math.sin(i * .785) * h * .18, 6, 0, 7); x.fill() } }, 256, 180); const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.8), new THREE.MeshStandardMaterial({ map: t, roughness: 1 })); m.rotation.x = -Math.PI / 2; m.position.y = .03; g.add(m); return 1.4 },
  fountain_in: g => { C(1.2, 1.3, .5, '#d8d0c0', 0, .25, 0, g, 24); C(1.05, 1.05, .1, '#4fb8ff', 0, .48, 0, g, 24, { emissive: '#1a5a8a', emissiveIntensity: .4 }); C(.15, .2, 1.4, '#d8d0c0', 0, 1.1, 0, g, 10); C(.55, .3, .2, '#d8d0c0', 0, 1.85, 0, g, 16); S_(.18, '#9fe6ff', 0, 2.1, 0, g, { emissive: '#4fb8ff', emissiveIntensity: .6 }); return 1.3 },
  aquawall: g => { B(5, 3.2, .8, '#14141a', 0, 1.6, 0, g); B(4.7, 2.8, .1, '#3aa8e8', 0, 1.7, .36, g, { emissive: '#0a4a7a', emissiveIntensity: .5, roughness: .1 }); const F = ['#ff8a1a', '#ffd34d', '#ff4a7a', '#5ad8ff', '#8a5aff']; for (let i = 0; i < 9; i++) { const f = S_(.14, F[i % 5], -2 + (i * .53) % 4, .8 + (i * .37) % 2, .44, g); f.scale.set(1.6, 1, .6); f.name = 'fish' } for (let i = 0; i < 6; i++) C(.04, .06, .5 + i % 3 * .3, '#2bb24c', -2.1 + i * .8, .5 + (i % 3) * .15, .4, g, 5); return .8 },
  tigerrug: g => { const t = tex((x, w, h) => { x.fillStyle = '#f0a030'; x.beginPath(); x.ellipse(w / 2, h / 2, w * .45, h * .4, 0, 0, 7); x.fill(); x.fillStyle = '#1a1a1a'; for (let i = 0; i < 10; i++) { x.fillRect(w * .15 + i * w * .07, h * .2, 6, h * .25); x.fillRect(w * .15 + i * w * .07, h * .55, 6, h * .25) } x.fillStyle = '#f0a030'; x.beginPath(); x.arc(w * .9, h / 2, 22, 0, 7); x.fill() }, 256, 150); const m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.6), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 1 })); m.rotation.x = -Math.PI / 2; m.position.y = .03; g.add(m); return 1.3 },
  crystalchand: g => { C(.02, .02, 1, '#ccc', 0, 4.6, 0, g, 4); const gm = GOLD(); C(1, .5, .3, gm, 0, 4, 0, g, 20); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28, c = new THREE.Mesh(new THREE.OctahedronGeometry(.13), mat('#e8f6ff', { metalness: .3, roughness: .05, emissive: '#8adfff', emissiveIntensity: .4 })); c.position.set(Math.sin(a) * .9, 3.6 - (i % 3) * .15, Math.cos(a) * .9); g.add(c) } S_(.25, '#fff8d0', 0, 3.7, 0, g, { emissive: '#ffe08a', emissiveIntensity: 1 }); return .6 },
  hoverbed: g => { const b = new THREE.Group(); B(3.4, .4, 4.4, '#1a1a2a', 0, 0, 0, b, { metalness: .6, roughness: .3 }); B(3.2, .4, 4.2, '#ffffff', 0, .35, .05, b); B(3.2, .2, 2.2, '#6a3ad8', 0, .6, 1, b); B(3.5, .06, 4.5, '#4adfff', 0, -.22, 0, b, { emissive: '#4adfff', emissiveIntensity: 1.2 }); b.position.y = 1.2; b.name = 'hover'; g.add(b); return 2.2 },
  gamezone: g => { B(3, .1, 2, '#1a1a22', 0, 1.5, 0, g); for (const x of [-1.3, 1.3]) B(.1, 1.5, 1.8, '#1a1a22', x, .75, 0, g); B(2.6, 1.5, .1, '#111', 0, 2.6, -.8, g, { emissive: '#3a1a8a', emissiveIntensity: .6 }); B(2.8, .06, .06, '#ff4adf', 0, 3.4, -.8, g, { emissive: '#ff4adf', emissiveIntensity: 1.5 }); B(2.8, .06, .06, '#4adfff', 0, 1.8, -.8, g, { emissive: '#4adfff', emissiveIntensity: 1.5 }); const ch = new THREE.Group(); B(1.1, .2, 1.1, '#e8433a', 0, .9, 0, ch); B(1.1, 1.4, .2, '#e8433a', 0, 1.6, .55, ch); C(.06, .3, .9, '#222', 0, .45, 0, ch, 8); ch.position.z = 1.4; g.add(ch); return 2 },
  goldpiano: g => { const gm = GOLD(); B(2.6, .9, 1.6, gm, 0, 1.4, 0, g); const t = B(2.6, .08, 1.6, gm, 0, 2.1, -.5, g); t.rotation.x = -.6; B(2.3, .06, .4, '#fff', 0, 1.88, .9, g); for (let i = 0; i < 14; i++) B(.08, .05, .25, '#111', -1.05 + i * .16, 1.92, .85, g); for (const x of [-1.1, 1.1]) C(.08, .1, 1, gm, x, .5, .6, g, 10); C(.08, .1, 1, gm, 0, .5, -.6, g, 10); B(1.2, .5, .5, '#b0102a', 0, .8, 1.5, g); return 1.6 },
});
PIC.pic_kaaba = (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ff8a3a'); gr.addColorStop(1, '#ffd08a'); x.fillStyle = gr; x.fillRect(0, 0, w, h); x.fillStyle = '#4a2a5a'; x.fillRect(w * .3, h * .5, w * .4, h * .5); x.beginPath(); x.arc(w / 2, h * .5, w * .2, Math.PI, 0); x.fill(); x.fillRect(w * .12, h * .25, 12, h * .75); x.fillRect(w * .85, h * .25, 12, h * .75); x.beginPath(); x.moveTo(w * .12 - 4, h * .25); x.lineTo(w * .12 + 6, h * .12); x.lineTo(w * .12 + 16, h * .25); x.fill(); x.beginPath(); x.moveTo(w * .85 - 4, h * .25); x.lineTo(w * .85 + 6, h * .12); x.lineTo(w * .85 + 16, h * .25); x.fill(); x.fillStyle = '#fff6c0'; x.beginPath(); x.arc(w * .75, h * .2, 12, 0, 7); x.fill() };
FB.pic_kaaba = g => frame(g, 1.6, 1.2, PIC.pic_kaaba);
// ---------- диваны и кровати (21.11) ----------
Object.assign(FB, {
  sofa2: g => { const m = '#7a3a8a', d = '#5e2a6e'; B(3.4, .7, 1.5, m, 0, .45, 0, g); B(3.4, 1.1, .35, d, 0, 1.05, -.58, g); for (const x of [-1.6, 1.6]) B(.3, .9, 1.5, d, x, .75, 0, g); for (const x of [-.85, .85]) B(1.6, .25, 1.2, '#9a5aaa', x, .92, .05, g); for (const x of [-1.5, 1.5]) for (const z of [-.6, .6]) C(.05, .04, .25, '#c9a24e', x, .12, z, g, 6); B(.6, .5, .25, '#ffc65c', -.9, 1.2, -.3, g).rotation.x = -.3; return 1.5 },
  chester: g => { const m = mat('#6b3a1e', { roughness: .45 }); B(3.6, .7, 1.6, m, 0, .5, 0, g); B(3.6, 1, .4, m, 0, 1.15, -.6, g); for (const x of [-1.75, 1.75]) { B(.4, .95, 1.6, m, x, .8, 0, g); C(.22, .22, 1.6, m, x, 1.28, 0, g, 16).rotation.x = Math.PI / 2 } for (let i = 0; i < 9; i++) S_(.04, '#3a1a0a', -1.4 + i * .35, 1.3, -.39, g); for (const x of [-1.6, 1.6]) for (const z of [-.6, .6]) C(.06, .04, .2, '#2a1a0a', x, .1, z, g, 6); return 1.6 },
  bed2: g => { B(3.6, .55, 4.6, '#d8d2c6', 0, .3, 0, g); B(3.8, 2.1, .3, '#e8e0d0', 0, 1.05, -2.2, g); B(3.4, .45, 4.2, '#ffffff', 0, .78, .1, g); B(3.45, .2, 2.4, '#3a8bff', 0, 1.05, 1, g); for (const x of [-.85, .85]) B(1.3, .32, .7, '#f4f4f8', x, 1.15, -1.5, g); for (const x of [-2.5, 2.5]) { B(.9, .9, .8, '#d8d2c6', x, .45, -1.8, g); C(.15, .2, .35, '#c9a24e', x, 1.1, -1.8, g, 10); C(.25, .35, .3, '#fff1d0', x, 1.4, -1.8, g, 12, { emissive: '#ffcf80', emissiveIntensity: NIGHT ? 1 : .2 }) } return 4.6 },
  loftbed: g => { const w = '#a0703a'; for (const [x, z] of [[-1.5, -2], [1.5, -2], [-1.5, 2], [1.5, 2]]) B(.15, 3.2, .15, w, x, 1.6, z, g); B(3.2, .2, 4.2, w, 0, 2.3, 0, g); B(3, .35, 4, '#ffffff', 0, 2.55, 0, g); B(3.05, .2, 2.2, '#2bb24c', 0, 2.75, .9, g); for (let i = 0; i < 6; i++) B(.6, .06, .1, w, 1.6, .4 + i * .42, 1.6, g); B(2.4, .1, 1.1, '#8a5a3a', -.2, 1.1, -1.2, g); B(.9, .6, .05, '#111', -.2, 1.45, -1.65, g); C(.4, .4, .5, '#d04a3a', -.2, .35, -.3, g, 16); return 4.2 },
  sofavip: g => { const m = '#1d1a2e'; B(4.4, .6, 1.7, m, 0, .4, 0, g); B(4.4, 1.1, .4, m, 0, 1.05, -.65, g); for (const x of [-2.1, 2.1]) B(.35, .85, 1.7, m, x, .7, 0, g); B(4.42, .06, 1.72, '#ff4fd8', 0, .12, 0, g, { emissive: '#ff4fd8', emissiveIntensity: 1.6 }); B(4.42, .06, .42, '#5ee6ff', 0, 1.6, -.65, g, { emissive: '#30c0e0', emissiveIntensity: 1.6 }); for (const x of [-1.4, 0, 1.4]) B(1.3, .25, 1.3, '#2e2a48', x, .82, .1, g); B(1, .3, .5, '#ff4fd8', 1.4, 1.1, -.3, g).rotation.x = -.3; return 1.7 },
  bedround: g => { C(2.6, 2.6, .5, '#e8e8f0', 0, .25, 0, g, 40); C(2.5, 2.5, .4, '#ffffff', 0, .68, 0, g, 40); const q = C(2.45, 2.45, .12, '#c070ff', 0, .92, .5, g, 40); q.scale.z = .7; for (let i = 0; i < 5; i++) { const a = -1.2 + i * .6; B(.9, .35, .5, '#f4e8ff', Math.sin(a) * 1.9, 1.05, -Math.cos(a) * 1.9, g).rotation.y = -a } const h = new THREE.Mesh(new THREE.TorusGeometry(2.7, .18, 10, 40, Math.PI), mat('#8a5cc4')); h.position.set(0, 1.4, -.2); h.rotation.x = -Math.PI / 2.4; g.add(h); return 5.2 },
  sofagold: g => { const gm = GOLD(), v = mat('#b0102a', { roughness: .6 }); B(3.8, .65, 1.6, v, 0, .55, 0, g); const bk = B(3.8, 1.4, .3, gm, 0, 1.4, -.68, g); B(3.4, 1.1, .2, v, 0, 1.4, -.52, g); for (const x of [-1.85, 1.85]) { B(.3, .9, 1.6, gm, x, .9, 0, g); S_(.2, gm, x, 1.45, .7, g) } S_(.35, gm, 0, 2.2, -.68, g); for (const x of [-1.7, 1.7]) for (const z of [-.65, .65]) C(.1, .06, .3, gm, x, .15, z, g, 8); return 1.6 },
  bedcastle: g => { const s = '#c8c0b0', w = mat('#ffd34d', { metalness: .6, roughness: .3 }); B(3.6, .6, 4.6, s, 0, .3, 0, g); B(3.4, .45, 4.2, '#ffffff', 0, .8, .1, g); B(3.45, .2, 2.4, '#3a4ab0', 0, 1.05, 1, g); for (const x of [-1.9, 1.9]) { C(.5, .5, 3.6, s, x, 1.8, -2.1, g, 12); const r = new THREE.Mesh(new THREE.ConeGeometry(.65, 1.2, 12), mat('#c0392b')); r.position.set(x, 4.2, -2.1); g.add(r); B(.05, .6, .4, '#3a8bff', x, 5, -2.1, g) } B(3.4, 2.6, .35, s, 0, 1.6, -2.15, g); for (let i = 0; i < 5; i++) B(.4, .4, .4, s, -1.4 + i * .7, 3.1, -2.15, g); B(1, 1.2, .1, '#5a3a20', 0, 1.6, -1.95, g); S_(.12, w, 0, 2.45, -1.9, g); return 4.6 },
});
const furn = new THREE.Group(); scene.add(furn);
const OBJ = new Map();
function placeAll() {
  furn.clear(); OBJ.clear();
  for (const [k, x, z, r, f] of LIFE().furn) addObj(k, x, z, r, f | 0);
}
function addObj(k, x, z, r, f = FL) {
  if (!FB[k]) return;
  const g = new THREE.Group(); const d = FB[k](g); g.position.set(x, 0, z); g.rotation.y = r || 0;
  g.userData = { k, d, fl: f }; snapW(g); g.traverse(o => o.userData.k = k); furn.add(g); OBJ.set(k, g); setL(g, f === FL ? 0 : 1); return g;
}
const WALLK = new Set(['shelf', 'wallclock', 'darts', 'antlers']);
function snapW(g) {
  const k = g.userData.k; if (!WALLK.has(k) && !k.startsWith('pic_')) return;
  const x = g.position.x, z = g.position.z, W = [[-HW, -HD, HW, -HD, 1], [-HW, -HD, -HW, HD, 1], ...(g.userData.fl ? WALLS2 : WALLS)];
  let best = null, bd = 1e9;
  for (const [x0, z0, x1, z1, hi] of W) {
    let px, pz, rot; const a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(z0, z1), e = Math.max(z0, z1);
    if (z0 === z1) { px = b - a > 1.8 ? Math.max(a + .9, Math.min(b - .9, x)) : (a + b) / 2; const sd = z >= z0 ? 1 : -1; pz = z0 + sd * .25; rot = sd > 0 ? 0 : Math.PI }
    else { pz = e - c > 1.8 ? Math.max(c + .9, Math.min(e - .9, z)) : (c + e) / 2; const sd = x >= x0 ? 1 : -1; px = x0 + sd * .25; rot = sd > 0 ? Math.PI / 2 : -Math.PI / 2 }
    const d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; best = [px, pz, rot, hi] }
  }
  if (best) { g.position.x = best[0]; g.position.z = best[1]; g.rotation.y = best[2]; const by = k.startsWith('pic_') ? 2.7 : { wallclock: 2.8, darts: 2.5, antlers: 2.85, shelf: 1.9 }[k] || 2.5; g.position.y = best[3] ? 0 : .85 - by }
}
function spot(g) { const d = (g.userData.d || 1) / 2 + 1.1, r = g.rotation.y; return new THREE.Vector3(g.position.x + Math.sin(r) * d, 0, g.position.z + Math.cos(r) * d) }

// ---------- житель ----------
let hero = makeHero(HOME() && HOME().look); hero.position.set(0, 0, 11); hero.rotation.order = 'YXZ'; scene.add(hero);
function rebuildHero(look) { const p = hero.position.clone(), r = hero.rotation.y; scene.remove(hero); dispose(hero); hero = makeHero(look); hero.rotation.order = 'YXZ'; hero.position.copy(p); hero.rotation.y = r; scene.add(hero) }
let doing = null, bubble = null, path = [], busy = false;
hero.rotation.order = 'YXZ';
function say(e) { if (bubble) hero.remove(bubble); const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 58, 52, 0, 7); x.fill(); x.beginPath(); x.moveTo(50, 100); x.lineTo(64, 126); x.lineTo(78, 100); x.fill(); x.font = '64px "Noto Color Emoji",serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, 64, 62); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); bubble.scale.set(1.6, 1.6, 1); bubble.position.y = 4.1; bubble.renderOrder = 9; hero.add(bubble) }


// ---------- проходы: стены и мебель не проходим ----------
const CS = .5, NX = 64, NZ = 60; let GRID = new Uint8Array(NX * NZ);
const ci = (x, z) => [Math.floor((x + HW) / CS), Math.floor((z + HD) / CS)];
const cc = (i, j) => new THREE.Vector3(-HW + (i + .5) * CS, 0, -HD + (j + .5) * CS);
function wallBlocked(x, z) {
  if (Math.abs(x) > HW - .7 || Math.abs(z) > HD - .7) return true;
  for (const [x0, z0, x1, z1] of (FL ? [STR] : SOLID)) if (x > x0 - .4 && x < x1 + .4 && z > z0 - .4 && z < z1 + .4) return true;
  for (const [x0, z0, x1, z1] of (FL ? WALLS2 : WALLS)) { if (x0 === x1) { if (Math.abs(x - x0) < .55 && z > Math.min(z0, z1) - .3 && z < Math.max(z0, z1) + .3) return true } else if (Math.abs(z - z0) < .55 && x > Math.min(x0, x1) - .3 && x < Math.max(x0, x1) + .3) return true }
  return false;
}
function rebuildGrid() {
  GRID = new Uint8Array(NX * NZ); const bx = new THREE.Box3();
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const p = cc(i, j); if (wallBlocked(p.x, p.z)) GRID[j * NX + i] = 1 }
  for (const g of OBJ.values()) { if (g.userData.k === 'rug' || g.userData.k === 'chandelier' || (g.userData.fl | 0) !== FL) continue; bx.setFromObject(g); const [i0, j0] = ci(bx.min.x - .45, bx.min.z - .45), [i1, j1] = ci(bx.max.x + .45, bx.max.z + .45); for (let i = Math.max(0, i0); i <= Math.min(NX - 1, i1); i++) for (let j = Math.max(0, j0); j <= Math.min(NZ - 1, j1); j++) GRID[j * NX + i] = 1 }
}
const free = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ && !GRID[j * NX + i];
function nearestFree(i, j) { if (free(i, j)) return [i, j]; for (let r = 1; r < 12; r++) for (let a = -r; a <= r; a++) for (const [x, y] of [[i + a, j - r], [i + a, j + r], [i - r, j + a], [i + r, j + a]]) if (free(x, y)) return [x, y]; return [i, j] }
function los(a, b) { const d = b.clone().sub(a), n = Math.ceil(d.length() / .2); for (let k = 1; k < n; k++) { const p = a.clone().addScaledVector(d, k / n), [i, j] = ci(p.x, p.z); if (!free(i, j)) return false } return true }
function findPath(from, to) {
  let [si, sj] = nearestFree(...ci(from.x, from.z)), [ti, tj] = nearestFree(...ci(to.x, to.z));
  const N = NX * NZ, gs = new Float32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N), open = [sj * NX + si]; gs[open[0]] = 0;
  const h = c => Math.hypot(c % NX - ti, (c / NX | 0) - tj), goal = tj * NX + ti;
  while (open.length) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (gs[open[k]] + h(open[k]) < gs[open[bi]] + h(open[bi])) bi = k;
    const c = open.splice(bi, 1)[0]; if (c === goal) break; if (done[c]) continue; done[c] = 1;
    const ci0 = c % NX, cj0 = c / NX | 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const ni = ci0 + dx, nj = cj0 + dz; if (!free(ni, nj)) continue; if (dx && dz && (!free(ci0 + dx, cj0) || !free(ci0, cj0 + dz))) continue;
      const n = nj * NX + ni, ng = gs[c] + (dx && dz ? 1.414 : 1); if (ng < gs[n]) { gs[n] = ng; prev[n] = c; open.push(n) }
    }
  }
  if (prev[goal] < 0 && goal !== sj * NX + si) return null;
  const pts = []; for (let c = goal; c >= 0; c = prev[c]) pts.unshift(cc(c % NX, c / NX | 0));
  pts.push(to.clone()); const out = [from.clone()];
  for (let k = 1; k < pts.length; k++) if (!los(out[out.length - 1], pts[k]) ) out.push(pts[k - 1]);
  out.push(pts[pts.length - 1]); out.shift(); return out;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
function walkTo(p) { return new Promise(res => { const pth = findPath(hero.position, p); if (!pth) { res(false); return } path = pth; path.done = res }) }
function glide(p, y = 0, rotY = null, rx = 0, ms = 500) {
  return new Promise(res => { const a = hero.position.clone(), b = new THREE.Vector3(p.x, y, p.z), r0 = hero.rotation.y, x0 = hero.rotation.x, t0 = performance.now();
    let r1 = rotY == null ? r0 : rotY; while (r1 - r0 > Math.PI) r1 -= Math.PI * 2; while (r0 - r1 > Math.PI) r1 += Math.PI * 2;
    (function st() { const k = Math.min(1, (performance.now() - t0) / ms), e = k * k * (3 - 2 * k); hero.position.lerpVectors(a, b, e); hero.rotation.y = r0 + (r1 - r0) * e; hero.rotation.x = x0 + (rx - x0) * e; if (k < 1) requestAnimationFrame(st); else res() })() })
}
// позы
let POSE = 'stand';
function pose(p) { POSE = p; const U = hero.userData; U.ring.visible = p === 'stand'; U.head.rotation.x = 0; if (U.acts) { play(hero, p === 'sit' ? 'SitDown' : 'Idle', { once: p === 'sit' }); } if (p === 'sit') { U.legs.forEach(l => l.rotation.x = -1.45) } if (p === 'stand' || p === 'lie') { U.legs.forEach(l => l.rotation.x = 0); U.arms.forEach(a => { a.rotation.x = 0; a.rotation.z = 0 }) } }
const L2W = (g, x, z) => { const r = g.rotation.y; return new THREE.Vector3(g.position.x + x * Math.cos(r) + z * Math.sin(r), 0, g.position.z - x * Math.sin(r) + z * Math.cos(r)) };
const HIPB = 1.05 * 1.25; const seatOf = () => (hero.userData.acts ? hero.userData.seatH : HIPB);
let PROP = null;
function hold(e) { if (PROP) { hero.remove(PROP); PROP = null } if (!e) return; const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.font = '76px "Noto Color Emoji",serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, 48, 52); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; PROP = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); PROP.scale.set(.7, .7, 1); PROP.position.set(.35, 2.15, .55); hero.add(PROP) }
// куда идти и что делать с каждым предметом
function plan(g) {
  const k = g.userData.k, r = g.rotation.y, F = (x, z) => L2W(g, x, z);
  const seat = (x, z, top, face) => ({ app: F(x, z + (face === 0 ? 1.4 : -1.4) * 1), at: F(x, z), y: top - seatOf() + .05, rot: r + face, pose: 'sit' });
  const sofa = OBJ.get('sofa');
  switch (k) {
    case 'sofa': return { ...seat(0, .25, .9, 0), anim: 'relax' };
    case 'toilet': case 'goldtoilet': return { ...seat(0, .12, .58, 0), anim: 'relax' };
    case 'armchair': return { ...seat(0, .1, .7, 0), anim: 'relax' };
    case 'beanbag': return { ...seat(0, .1, .75, 0), anim: 'relax' };
    case 'hammock': return { ...seat(0, 0, 1.15, 0), anim: 'relax' };
    case 'pool': return { app: F(0, 2.4), at: F(0, 1.9), y: 0, rot: r + Math.PI, pose: 'stand', anim: 'game', prop: '🎱' };
    case 'jukebox': case 'boombox': return { app: F(0, 2), at: F(0, 1.7), y: 0, rot: r + Math.PI, pose: 'stand', anim: 'game', prop: '🎵' };
    case 'treadmill': return { app: F(0, 2.4), at: F(0, .2), y: .34, rot: r + Math.PI, pose: 'stand', anim: 'run' };
    case 'easel': return { app: F(0, 1.6), at: F(0, 1.5), y: 0, rot: r + Math.PI, pose: 'stand', anim: 'cook', prop: '🖌' };
    case 'dj': return { app: F(0, 1.7), at: F(0, 1.6), y: 0, rot: r + Math.PI, pose: 'stand', anim: 'game', prop: '🎧' };
    case 'coffee': return { app: F(0, 1.6), at: F(0, 1.55), y: 0, rot: r + Math.PI, pose: 'stand', anim: 'cook', prop: '☕' };
    case 'telescope': return { app: F(0, -1.2), at: F(0, -1), y: 0, rot: r, pose: 'stand', anim: 'look' };
    case 'tv': if (sofa) { const sp = plan(sofa); return { ...sp, face: g.position, anim: 'watch' } } return { app: F(0, 4), at: F(0, 3.2), y: -seatOf() + .55, rot: r + Math.PI, pose: 'sit', anim: 'watch' };
    case 'cinema': return { app: F(-1.2, 4.6), at: F(-1.2, 3.05), y: .85 - seatOf() + .1, rot: r + Math.PI, pose: 'sit', anim: 'watch', prop: '🍿' };
    case 'pc': return { app: F(0, 2.3), at: F(0, 1.15), y: 1 - seatOf() + .05, rot: r + Math.PI, pose: 'sit', anim: 'type' };
    case 'piano': return { app: F(0, 3.2), at: F(0, 2.05), y: .6 - seatOf() + .1, rot: r + Math.PI, pose: 'sit', anim: 'type' };
    case 'console': return { app: F(0, 3.4), at: F(0, 2.6), y: -seatOf() + .55, rot: r + Math.PI, pose: 'sit', anim: 'game', prop: '🎮' };
    case 'table': return { app: F(-1, 2.9), at: F(-1, 1.5), y: .95 - seatOf() + .05, rot: r + Math.PI, pose: 'sit', anim: 'eat', prop: '🍕' };
    case 'bed': case 'kingbed': return { app: F(2.6, .6), at: F(0, 1.6), y: 1.4, rot: r, rx: -Math.PI / 2, pose: 'lie', anim: 'sleep' };
    case 'bath': return { app: F(2, 0), at: F(0, 1.75), y: .75, rot: r, rx: -Math.PI / 2, pose: 'lie', anim: 'bath' };
    case 'jacuzzi': return { app: F(0, 3), at: F(0, .3), y: .55 - seatOf() + .1, rot: r + Math.PI, pose: 'sit', anim: 'bath' };
    case 'shower': return { app: F(-.55, 2.3), via: F(-.55, 1.0), at: F(-.3, -.1), y: .2, rot: r, pose: 'stand', anim: 'shower' };
    case 'fridge': case 'stove': case 'chef': return { app: F(0, (g.userData.d || 1.4) / 2 + 1.1), at: F(0, (g.userData.d || 1.4) / 2 + 1.1), y: 0, rot: r + Math.PI, pose: 'stand', anim: k === 'fridge' ? 'fridge' : 'cook', then: OBJ.get('table') ? 'table' : null, prop: k === 'fridge' ? '🥪' : '🍲' };
    case 'throne': return { ...seat(0, .1, .85, 0), anim: 'relax' };
    case 'goldtv': if (sofa) { const sp = plan(sofa); return { ...sp, face: g.position, anim: 'watch' } } return { app: F(0, 4), at: F(0, 3.2), y: -seatOf() + .55, rot: r + Math.PI, pose: 'sit', anim: 'watch' };
    case 'arcade': return { app: F(0, 1.9), at: F(0, 1.7), y: 0, rot: r + Math.PI, pose: 'stand', anim: 'game' };
    case 'sauna': return { app: F(0, 2.6), via: F(0, 1.2), at: F(0, -.6), y: .95 - seatOf() + .05, rot: r, pose: 'sit', anim: 'relax' };
    case 'desk': return { app: F(0, 2.4), at: F(0, 1.15), y: .9 - seatOf() + .05, rot: r + Math.PI, pose: 'sit', anim: 'type' };
    case 'dining': return { app: F(0, 1.9), at: F(0, 1.75), y: 0, rot: r + Math.PI, pose: 'stand', anim: 'eat', prop: '🥤' };
    case 'phone': return { app: F(.9, .9), at: F(.9, .9), y: 0, rot: r - Math.PI / 4 + Math.PI, pose: 'stand', anim: 'phone', prop: '📱' };
    case 'guitar': return { app: F(.2, 1.6), at: F(.2, 1.4), y: -seatOf() + .55, rot: r, pose: 'sit', anim: 'guitar', prop: '🎸' };
    case 'books': return { app: F(0, 1.7), at: F(0, 1.6), y: 0, rot: r, pose: 'stand', anim: 'read', prop: '📖' };
    default: { const d = (g.userData.d || 1) / 2 + 1.1; return { app: F(0, d), at: F(0, d), y: 0, rot: r + Math.PI, pose: 'stand', anim: 'look' } }
  }
}
async function standUp(p) { if (hero.userData.acts) play(hero, 'Idle'); pose('stand'); hold(null); if (p && p.via) await glide(p.via, 0, null, 0, 400); await glide(p ? p.app : hero.position, 0, null, 0, 450) }
async function act(g, ai = 0) {
  if (busy) return; busy = true; $('om').classList.add('hidden');
  const k = g.userData.k, p = plan(g), AX = CAT.actx && CAT.actx[k] && CAT.actx[k][ai];
  if (k === 'fridge') { p.prop = ['🥤', '🥪', '🍲'][ai]; if (ai < 2) p.then = null }
  if (AX && ai) { if (k === 'toilet' || k === 'phone') p.prop = AX[0]; if (k === 'pc') p.anim = 'type' }
  try {
    if (!(await walkTo(p.app))) { P.toast && P.toast('Не пройти — освободи проход в ремонте'); return }
    if (p.via) await glide(p.via, 0, Math.atan2(p.via.x - hero.position.x, p.via.z - hero.position.z), 0, 450);
    pose(p.pose); await glide(p.at, p.y, p.rot, p.rx || 0, 650);
    if (p.face) hero.rotation.y = Math.atan2(p.face.x - hero.position.x, p.face.z - hero.position.z);
    doing = { k, anim: p.anim }; say(AX ? AX[0] : EMO[k] || '✨'); if (p.prop && !p.then) hold(p.prop); if (P.HAP) P.HAP('medium');
    if (k === 'tv' || k === 'cinema') { const sc = (k === 'tv' ? g : g); sc.traverse(o => o.name === 'screen' && (o.material.color.set('#fff'))) }
    await sleep(p.then ? 1500 : 3000);
    if (p.then) { // взял еду — идём за стол есть
      hold(p.prop); doing = null; await standUp(p); const t = OBJ.get('table'), q = plan(t);
      if (await walkTo(q.app)) { pose('sit'); await glide(q.at, q.y, q.rot, 0, 650); doing = { k, anim: 'eat' }; say('😋'); hold(p.prop); await sleep(2600); await standUp(q) }
    }
    const j = GUEST ? null : await P.call('life/act', { o: k, i: ai }); if (bubble) { hero.remove(bubble); bubble = null }
    doing = null; if (!p.then) await standUp(p); if (j && j.me) { hud(); P.HAP && P.HAP('light') }
    if (k === 'pc' && ai === 1 && P.closeLife) { setTimeout(() => { P.closeLife(); P.show && P.show('work'); P.toast && P.toast('💼 Вакансии города — выбирай работу!') }, 300) }
  } finally { doing = null; busy = false; if (POSE !== 'stand') await standUp(null); hero.rotation.x = 0; hero.position.y = 0; hold(null) }
}

// ---------- потребности ----------
const NI = { food: ['🍗', 'Еда'], sleep: ['😴', 'Сон'], fun: ['🎉', 'Веселье'], soc: ['💬', 'Общение'], hyg: ['🛁', 'Чистота'] };
function hud() {
  const L = HOME(); if (!L) return;
  $('needs').innerHTML = Object.entries(NI).map(([k, [e, n]]) => { const v = Math.round(L.n[k]), c = v > 60 ? 'var(--mint)' : v > 30 ? 'var(--win)' : 'var(--tile)'; return `<div class="nd" title="${n}"><div class="rg" style="--v:${v};--c:${c}"><span>${e}</span></div><small>${n}</small></div>` }).join('');
  const m = L.mood; $('mood').innerHTML = `<b>${m >= 70 ? '😄' : m >= 40 ? '🙂' : '😟'} ${m}%</b><small>${L.k > 1 ? 'доход ×1.25' : L.k < 1 ? 'доход ×0.8' : 'доход обычный'}</small>`;
}

// ---------- камера и ввод ----------
const FK = () => dist <= 30 ? .95 : dist <= 46 ? .8 : .55;
let ang = .5, dist = innerWidth < innerHeight ? 40 : 34, BUILD = false, sel = null, drag = false;
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function setPtr(e) { ptr.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ptr, cam) }
let sx = 0, sy = 0, lx = null;
let doff = new THREE.Vector3();
$('gl').addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; lx = e.clientX; if (BUILD) { setPtr(e); const h = ray.intersectObjects(furn.children, true)[0]; if (h) { const g = OBJ.get(h.object.userData.k); if (g !== sel) select(g) } if (sel) { const p = new THREE.Vector3(); ray.ray.intersectPlane(ground, p); doff.set(sel.position.x - p.x, 0, sel.position.z - p.z); drag = true; lx = null } } });
$('gl').addEventListener('pointermove', e => {
  if (drag && sel) { setPtr(e); const p = new THREE.Vector3(); ray.ray.intersectPlane(ground, p); p.add(doff); sel.position.x = Math.round(Math.max(-HW + .8, Math.min(HW - .8, p.x)) * 4) / 4; sel.position.z = Math.round(Math.max(-HD + .8, Math.min(HD - .8, p.z)) * 4) / 4; snapW(sel); return }
  if (lx != null && e.buttons) { ang -= (e.clientX - lx) * .005; ang = Math.max(-.2, Math.min(1.3, ang)); lx = e.clientX }
});
addEventListener('pointerup', e => {
  const tap = Math.hypot(e.clientX - sx, e.clientY - sy) < 8; lx = null;
  if (drag && !tap) { drag = false; autosave(); return } drag = false;
  if (!tap || e.target.id !== 'gl') return;
  setPtr(e); const h = ray.intersectObjects(furn.children, true)[0];
  if (BUILD) { if (h) { select(OBJ.get(h.object.userData.k)); return } if (sel) { const p = new THREE.Vector3(); ray.ray.intersectPlane(ground, p); sel.position.x = Math.round(Math.max(-HW + .8, Math.min(HW - .8, p.x)) * 4) / 4; sel.position.z = Math.round(Math.max(-HD + .8, Math.min(HD - .8, p.z)) * 4) / 4; snapW(sel); autosave() } return }
  if (h) { menu(OBJ.get(h.object.userData.k), e.clientX, e.clientY); return }
  $('om').classList.add('hidden');
  const p = new THREE.Vector3(); if (ray.ray.intersectPlane(ground, p) && !busy) walkTo(new THREE.Vector3(Math.max(-HW + 1, Math.min(HW - 1, p.x)), 0, Math.max(-HD + 1, Math.min(HD - 1, p.z))));
});
$('gl').addEventListener('wheel', e => dist = Math.max(18, Math.min(66, dist + e.deltaY * .03)));
$('zi').onclick = () => dist = Math.max(18, dist - 5); $('zo').onclick = () => dist = Math.min(66, dist + 5);

function menu(g, x, y) {
  const k = g.userData.k, f = CAT && CAT.furn[k]; if (!f) return;
  const eff = Object.entries(f[4]).map(([n, v]) => `${NI[n][0]} +${v}`).join(' ');
  const cd = (LIFE().cd || {})[k], left = cd ? 600 - (Date.now() / 1000 - cd) : 0;
  if (GUEST && k === 'wardrobe') { P.toast && P.toast('👕 Это гардероб друга'); return }
  if (k === 'wardrobe') { $('om').innerHTML = `<b>${f[0]} ${f[1]}</b><small>Здесь твоя одежда и аксессуары</small><button id="use">Открыть гардероб</button>`; $('om').style.left = Math.min(innerWidth - 220, Math.max(10, x - 100)) + 'px'; $('om').style.top = Math.max(70, y - 130) + 'px'; $('om').classList.remove('hidden'); $('use').onclick = () => { $('om').classList.add('hidden'); $('lookb').click() }; return }
  const AX = CAT.actx && CAT.actx[k], cdl = ck => { const c = (LIFE().cd || {})[ck]; return c ? 600 - (Date.now() / 1000 - c) : 0 };
  const btn = (i, lab, ck, ef) => { const l = cdl(ck); return `<button class="ua" data-i="${i}" ${l > 0 ? 'disabled' : ''}>${lab}${ef ? `<small>${ef}</small>` : ''}${l > 0 ? `<small>через ${Math.ceil(l / 60)} мин</small>` : ''}</button>` };
  const efs = e => Object.entries(e).map(([n, v]) => `${NI[n][0]}+${v}`).join(' ');
  $('om').innerHTML = `<b>${f[0]} ${f[1]}</b>` + (AX ? AX.map((a, i) => btn(i, a[0] + ' ' + a[1], i ? k + '.' + i : k, efs(a[2]))).join('') : eff ? btn(0, USE[k] || 'Использовать', k, eff) : '<small>Украшение дома</small>');
  $('om').style.left = Math.min(innerWidth - 230, Math.max(10, x - 110)) + 'px'; $('om').style.top = Math.max(70, Math.min(innerHeight - 90 - (AX ? AX.length : 1) * 52, y - 150)) + 'px'; $('om').classList.remove('hidden');
  if (!GUEST && k === 'fridge') { $('om').insertAdjacentHTML('beforeend', '<button class="ua bg">🧺 Продукты из сумки<small>купленные в ТЦ</small></button>'); $('om').querySelector('.bg').onclick = () => fridgeBag(x, y) }
  if (!GUEST) { $('om').insertAdjacentHTML('beforeend', '<button class="ua mv">✋ Переставить / повернуть</button>'); $('om').querySelector('.mv').onclick = () => moveMode(g) }
  $('om').querySelectorAll('.ua:not(.mv)').forEach(b => b.onclick = () => act(g, +b.dataset.i));
}
async function fridgeBag(x, y) { const om = $('om'); om.innerHTML = '<b>🧺 Продукты</b><small>загрузка…</small>'; const j = await P.call('mall', { a: 'bag' }); const B = (j && j.bag) || {}, G = (j && j.groc) || {}, E = Object.entries(B);
  om.innerHTML = '<b>🧊 Из холодильника</b>' + (E.length ? E.map(([k, c]) => `<button class="ua fb" data-b="${k}">${G[k] ? G[k][0] + ' ' + G[k][1] : k} ×${c}</button>`).join('') : '<small>Пусто — купи продукты в супермаркете ТЦ 🛒</small>') + '<button class="ua fx">✕ Закрыть</button>';
  om.style.top = Math.max(70, Math.min(innerHeight - 90 - (E.length + 2) * 52, y - 150)) + 'px';
  om.querySelector('.fx').onclick = () => om.classList.add('hidden');
  om.querySelectorAll('.fb').forEach(b => b.onclick = async () => { const r = await P.call('mall', { a: 'use', k: b.dataset.b }); if (r && r.msg) { P.toast && P.toast(r.msg); P.HAP && P.HAP('medium') } om.classList.add('hidden') }) }
const USE = { arcade: 'Играть в автомат', throne: 'Сесть на трон', goldtv: 'Смотреть золотой ТВ', sauna: 'Попариться', desk: 'Поработать', dining: 'Выпить коктейль', fridge: 'Перекусить', stove: 'Приготовить ужин', chef: 'Готовить как шеф', table: 'Поесть за столом', bed: 'Поспать', kingbed: 'Спать как король', sofa: 'Отдохнуть', shower: 'Принять душ', bath: 'Полежать в ванне', jacuzzi: 'В джакузи', tv: 'Смотреть ТВ', cinema: 'Смотреть кино', pc: 'Листать Instagram', toilet: 'Сходить в туалет', beanbag: 'Развалиться в кресле', boombox: 'Включить музыку', hammock: 'Покачаться в гамаке', pool: 'Сыграть в бильярд', jukebox: 'Поставить пластинку', bigaquarium: 'Покормить рыбок', armchair: 'Посидеть в кресле', coffee: 'Сварить кофе', treadmill: 'Пробежка', easel: 'Порисовать', robot: 'Запустить уборку', goldtoilet: 'Посидеть на золотом', dj: 'Включить DJ-сет', telescope: 'Смотреть на звёзды', console: 'Играть', guitar: 'Сыграть', piano: 'Сыграть на рояле', books: 'Почитать', aquarium: 'Кормить рыбок', fireplace: 'Греться у камина', phone: 'Позвонить подписчикам' };
const EMO = { arcade: '🕹', throne: '👑', goldtv: '📺', sauna: '🧖', desk: '✍️', dining: '🥤', fridge: '🍕', stove: '🍳', chef: '🥘', table: '🍽', bed: '💤', kingbed: '👑', sofa: '🛋', shower: '🫧', bath: '🛁', jacuzzi: '♨️', tv: '📺', cinema: '🍿', pc: '📱', toilet: '🚽', beanbag: '😌', boombox: '🎵', hammock: '😴', pool: '🎱', jukebox: '🎶', bigaquarium: '🐠', armchair: '😌', coffee: '☕', treadmill: '🏃', easel: '🎨', robot: '🤖', goldtoilet: '👑', dj: '🎧', telescope: '🌌', console: '🎮', guitar: '🎸', piano: '🎹', books: '📖', aquarium: '🐠', fireplace: '🔥', phone: '📞' };
// ---------- ремонт ----------
function select(g) { if (sel) sel.traverse(o => o.material && o.material.emissive && o.userData.em0 !== undefined && o.material.emissive.setHex(o.userData.em0)); sel = g; $('bsel').classList.toggle('hidden', !g); if (g) { g.traverse(o => { if (o.material && o.material.emissive) { o.userData.em0 = o.material.emissive.getHex(); o.material = o.material.clone(); o.material.emissive.setHex(0x5a3a00) } }); $('bname').textContent = CAT.furn[g.userData.k][0] + ' ' + CAT.furn[g.userData.k][1] } }
let svT = 0; function autosave() { clearTimeout(svT); svT = setTimeout(() => P.call('life/save', { furn: layout(), wall: '#' + wallM.color.getHexString(), floor: LIFE().floor }), 700) }
$('bok').onclick = () => select(null);
$('rot').onclick = () => { if (sel) { sel.rotation.y = (Math.round(sel.rotation.y / (Math.PI / 2)) + 1) % 4 * (Math.PI / 2); autosave() } };
function moveMode(g) { BUILD = true; document.body.classList.add('bm'); $('om').classList.add('hidden'); drawer(); select(g); P.toast && P.toast('✋ Тяни предмет пальцем, ⟳ — повернуть') }
$('stow').onclick = () => { if (!sel) return; OBJ.delete(sel.userData.k); furn.remove(sel); select(null); drawer(); autosave() };
function layout() { return [...OBJ.values()].map(g => [g.userData.k, g.position.x, g.position.z, +g.rotation.y.toFixed(2), g.userData.fl | 0]) }
$('build').onclick = () => { BUILD = true; document.body.classList.add('bm'); $('om').classList.add('hidden'); drawer() };
$('bdone').onclick = async () => { BUILD = false; select(null); rebuildGrid(); document.body.classList.remove('bm'); await P.call('life/save', { furn: layout(), wall: '#' + wallM.color.getHexString(), floor: LIFE().floor }); };
const WALLC = ['#f3e3c8', '#e9e4ff', '#cfe8d8', '#ffd9cf', '#bfd7ff', '#3b3170', '#ffffff', '#f6e7a8'], FLOORS = ['#b98a5a', '#8a5a3a', '#d8b98a', '#6a6a7a', '#c9a0a0', '#e0d0b0'];
function drawer() {
  const L = LIFE(), placed = new Set(OBJ.keys()), F = CAT.furn;
  const own = L.own.filter(k => !placed.has(k)), buy = Object.keys(F).filter(k => !L.own.includes(k));
  $('dr').innerHTML = `<div class="sw"><span>Стены</span>${WALLC.map(c => `<i data-w="${c}" style="background:${c}"></i>`).join('')}</div><div class="sw"><span>Пол</span>${FLOORS.map(c => `<i data-f="${c}" style="background:${c}"></i>`).join('')}</div>` +
    (own.length ? `<h3>На складе</h3><div class="row">${own.map(k => `<button class="fi" data-p="${k}"><em>${F[k][0]}</em>${F[k][1].split(':')[0]}<b>Поставить</b></button>`).join('')}</div>` : '') +
    `<h3>Купить мебель</h3><div class="row">${buy.map(k => { const f = F[k], eff = Object.entries(f[4]).map(([n, v]) => NI[n][0] + '+' + v).join(' '); return `<button class="fi ${f[3] ? 'st' : ''}" data-b="${k}"><em>${f[0]}</em>${f[1].split(':')[0]}<small>${eff || (f[6] === 'p' ? 'картина' : f[6] === 'a' ? 'аксессуар' : 'декор')}</small><b>${f[3] ? f[3] + ' ⭐' : f[5] ? f[5] + ' 💎' : f[2].toLocaleString('ru') + ' 🪙'}</b></button>` }).join('')}</div>`;
  document.querySelectorAll('[data-w]').forEach(i => i.onclick = () => { L.wall = i.dataset.w; wallM.color.set(L.wall) });
  document.querySelectorAll('[data-f]').forEach(i => i.onclick = () => { L.floor = i.dataset.f; buildHouse() });
  document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const g = addObj(b.dataset.p, hero.position.x, hero.position.z, 0); select(g); drawer() });
  document.querySelectorAll('[data-b]').forEach(b => b.onclick = async () => { const k = b.dataset.b; if (F[k][3]) { P.buy('f_' + k); return } const j = await P.call('life/buy', { k }); if (j && j.me) { const fp = (CAT.fpos || {})[k] || [hero.position.x, hero.position.z - 2, 0]; const g = addObj(k, fp[0], fp[1], fp[2]); select(g); drawer(); autosave(); P.toast && P.toast('✋ Тяни предмет пальцем, ⟳ — повернуть') } });
}

// ---------- образ ----------
const LN = { g: 'Пол', hs: '💇 Причёска', hc: 'Цвет волос', fe: '😊 Лицо', ec: '👁 Цвет глаз', sk: 'Кожа', cv: '👕 Фасон одежды', sh: 'Цвет верха', pa: 'Цвет низа' };
const NUMK = ['hs', 'cv', 'fe'], FEN = ['🙂 Улыбка', '😄 Радость', '😎 Крутой', '🥰 Милашка'], CVN = { m: ['Футболка и шорты', 'Футболка и брюки', 'Майка и брюки', 'Свободная футболка'], f: ['Футболка и шорты', 'Футболка и брюки'] };
function lookUp(d) { if (!(d.hv >= 2)) { const h = d.hs | 0; d.cv = d.g === 'f' ? [0, 1, 0, 1, 0][h] || 0 : [0, 1, 2, 3, 1][h] || 0; d.hs = hairOf(d); d.hv = 2 } if (d.ec == null) d.ec = '#4a2a14'; if (d.fe == null) d.fe = 0; return d }
const SLOTN = [['body', '🧍 Тело'], ['cs', '🎭 Скин'], ['ot', '👕 Одежда'], ['ac', '🧢 Голова'], ['fc', '🕶 Лицо'], ['bk', '🪽 Спина'], ['au', '✨ Аура'], ['fl', '🚩 Флаг'], ['ar', '🛡 Броня'], ['cw', '⚔️ Оружие']];
let draft = null, LTAB = 'body';
function lookDraw() {
  const V = CAT.lookv, W = CAT.wearc || {}, own = new Set([...((LIFE().wear) || []), ...(CAT.freew || [])]);
  let h = `<div class="ltabs">${SLOTN.map(([k, n]) => `<button data-lt="${k}" class="${LTAB === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  if (LTAB === 'body') h += Object.keys(LN).filter(k => V[k] || k === 'cv').map(k => { const vals = k === 'cv' ? CVN[draft.g === 'f' ? 'f' : 'm'].map((_, i) => i) : V[k]; return `<div class="lr"><span>${LN[k]}</span><div>${vals.map(v => k === 'g' ? `<button data-k="g" data-v="${v}" class="${draft.g === v ? 'on' : ''}">${v === 'm' ? 'Парень' : 'Девушка'}</button>` : k === 'hs' ? `<button data-k="hs" data-v="${v}" class="${draft.hs === v ? 'on' : ''}">${(HAIRS[v] || [])[1] || v}</button>` : k === 'fe' ? `<button data-k="fe" data-v="${v}" class="${draft.fe === v ? 'on' : ''}">${FEN[v]}</button>` : k === 'cv' ? `<button data-k="cv" data-v="${v}" class="${(draft.cv | 0) === v ? 'on' : ''}">${CVN[draft.g === 'f' ? 'f' : 'm'][v]}</button>` : `<i data-k="${k}" data-v="${v}" class="${draft[k] === v ? 'on' : ''}" style="background:${v}"></i>`).join('')}</div></div>` }).join('');
  else { const items = Object.entries(W).filter(([k, w]) => w[2] === LTAB && (draft.g === 'f' || !/^hijab/.test(k)));
    h += `<div class="wg">${LTAB !== 'ot' ? `<button class="wi ${!draft[LTAB] ? 'on' : ''}" data-w=""><em>🚫</em>Без${LTAB === 'ac' ? ' головного убора' : ''}</button>` : ''}${items.map(([k, w]) => { const o = own.has(k), on = draft[LTAB] === k || (LTAB === 'ot' && !draft.ot && k === 'casual'); return `<button class="wi ${on ? 'on' : ''} ${w[4] ? 'st' : ''}" data-w="${k}"><em>${w[0]}</em>${w[1]}<b>${o ? (on ? 'Надето' : 'Надеть') : w[4] ? w[4] + ' ⭐' : w[3].toLocaleString('ru') + ' 🪙'}</b></button>` }).join('')}</div>`;
    if (LTAB === 'ot') h += `<p class="hint">Цвет повседневной одежды меняется во вкладке «Тело»</p>` }
  $('lkb').innerHTML = h;
  document.querySelectorAll('[data-lt]').forEach(b => b.onclick = () => { LTAB = b.dataset.lt; lookDraw() });
  document.querySelectorAll('#lkb [data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; draft[k] = NUMK.includes(k) ? +b.dataset.v : b.dataset.v; if (k === 'g' && draft.g === 'f' && draft.cv > 1) draft.cv = 0; if (k === 'g' && draft.g !== 'f' && /^hijab/.test(draft.ac || '')) draft.ac = ''; rebuildHero(draft); lookDraw() });
  document.querySelectorAll('[data-w]').forEach(b => b.onclick = async () => { const k = b.dataset.w; if (!k) { draft[LTAB] = ''; rebuildHero(draft); lookDraw(); return } const w = W[k];
    if (own.has(k)) { draft[w[2]] = k === 'casual' ? '' : k; rebuildHero(draft); lookDraw(); return }
    if (w[4]) { P.buy('w_' + k); return }
    const j = await P.call('wear/buy', { k }); if (j && j.me) { draft[w[2]] = k; rebuildHero(draft); lookDraw(); P.HAP && P.HAP('medium') } });
}
$('lookb').onclick = () => { draft = lookUp({ ...LIFE().look }); $('lk').classList.remove('hidden'); lookDraw() };
$('lksave').onclick = async () => { const j = await P.call('life/look', { look: draft }); $('lk').classList.add('hidden'); if (j && j.me) { rebuildHero(LIFE().look); P.postLook && P.postLook() } };
$('lkx').onclick = () => { $('lk').classList.add('hidden'); rebuildHero(LIFE().look) };
$('exit').onclick = () => P.closeLife && P.closeLife();

// ---------- струи душа ----------
const DROPS = new THREE.Group(); scene.add(DROPS); { const m = new THREE.MeshBasicMaterial({ color: '#bfe8ff', transparent: true, opacity: .7 }); for (let i = 0; i < 40; i++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .35, 4), m); d.userData.o = Math.random(); d.userData.a = Math.random() * 6.3; d.userData.r = Math.random() * .5; DROPS.add(d) } }
function drops(t) { const sh = OBJ.get('shower'); if (!sh) return; DROPS.visible = true; const c = L2W(sh, 0, -.6); for (const d of DROPS.children) { const k = (t * 1.6 + d.userData.o) % 1; d.position.set(c.x + Math.cos(d.userData.a) * d.userData.r, 3.6 - k * 3.4, c.z + Math.sin(d.userData.a) * d.userData.r) } }
// ---------- цикл ----------
const t0 = performance.now(); let last = t0;
function loop(now) {
  requestAnimationFrame(loop); const t = (now - t0) / 1000, dt = Math.min(.05, (now - last) / 1000); last = now;
  if (path.length && !doing) { const p0 = path[0], d = p0.clone().sub(hero.position); d.y = 0; const Ld = d.length(); if (Ld > .12) { hero.position.addScaledVector(d.normalize(), Math.min(Ld, 6.5 * dt)); let ry = Math.atan2(d.x, d.z), cur = hero.rotation.y; while (ry - cur > Math.PI) ry -= Math.PI * 2; while (cur - ry > Math.PI) ry += Math.PI * 2; hero.rotation.y = cur + (ry - cur) * Math.min(1, dt * 12); walk(hero, t, true) } else { path.shift(); if (!path.length) { walk(hero, t, false); path.done && path.done(true) } } }
  else if (POSE === 'stand' && !doing) walk(hero, t, false);
  tickHeroes(dt);
  if (doing && hero.userData.acts) { const A = doing.anim; if (['cook', 'fridge'].includes(A) && hero.userData.anim !== 'PickUp') play(hero, 'PickUp'); if (A === 'shower' ) drops(t); }
  else if (doing) { const U = hero.userData, A = doing.anim;
    if (A === 'eat') { U.arms[1].rotation.x = -1.6 - Math.max(0, Math.sin(t * 4)) * .9; U.arms[0].rotation.x = -.9 }
    else if (A === 'type') U.arms.forEach((a, i) => a.rotation.x = -1.3 + Math.sin(t * 16 + i * 2) * .12);
    else if (A === 'game') U.arms.forEach((a, i) => a.rotation.x = -1.2 + Math.sin(t * 11 + i) * .15);
    else if (A === 'phone') { U.arms[1].rotation.x = -2.6; U.arms[1].rotation.z = .3 }
    else if (A === 'guitar') { U.arms[0].rotation.x = -1.1; U.arms[1].rotation.x = -.9 + Math.sin(t * 14) * .3 }
    else if (A === 'run') { U.legs && U.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 12 + i * Math.PI) * .7); U.arms.forEach((a, i) => a.rotation.x = Math.sin(t * 12 + i * Math.PI + Math.PI) * .7) }
    else if (A === 'read') U.arms.forEach(a => a.rotation.x = -1.2);
    else if (A === 'cook' || A === 'fridge') U.arms.forEach((a, i) => a.rotation.x = -1.3 + Math.sin(t * 6 + i * 2) * .3);
    else if (A === 'shower') { U.arms.forEach((a, i) => a.rotation.x = -2.4 + Math.sin(t * 7 + i * 3) * .4); drops(t) }
    else if (A === 'watch' || A === 'relax') U.arms.forEach(a => a.rotation.x = -.5);
    else if (A === 'sleep' || A === 'bath') { U.head.rotation.x = Math.sin(t * 1.5) * .05 }
    else U.arms.forEach((a, i) => a.rotation.x = -.6 + Math.sin(t * 3 + i) * .1);
  }
  if (!doing || doing.anim !== 'shower') DROPS.visible = false;
  doorsTick(dt);
  if (bubble) bubble.position.y = 4.1 + Math.sin(t * 4) * .1;
  hero.userData.ring.material.opacity = .5 + .3 * Math.sin(t * 4);
  for (const g of furn.children) g.traverse(o => { if (o.name === 'screen') o.material.color.setHSL((t * .05 + g.position.x * .01) % 1, .6, .55); if (o.name === 'robot') { o.position.x = Math.sin(t * .5) * 1.5; o.position.z = Math.sin(t * .8) * 1.2; o.rotation.y = t } if (o.name === 'disc') o.rotation.y = t * 4; if (o.name === 'globe') o.rotation.y = t * .6; if (o.name === 'rock') o.rotation.x = Math.sin(t * 1.5) * .08; if (o.name === 'fish') { o.position.x = Math.sin(t * .7 + o.userData.ph) * 1; o.rotation.y = Math.cos(t * .7 + o.userData.ph) > 0 ? 0 : Math.PI } if (o.name === 'flame') o.scale.y = .8 + Math.sin(t * 12) * .25; if (o.name === 'fish') o.position.x = Math.sin(t * .8 + o.position.y * 3) * 1; if (o.name === 'water') o.position.y = .95 + Math.sin(t * 3) * .03 });
  const tx = BUILD && sel ? sel.position.x * .3 : hero.position.x * FK(), tz = BUILD && sel ? sel.position.z * .3 : hero.position.z * Math.max(.2, FK()) + 1.5 * (1 - FK());
  cam.position.set(tx + Math.sin(ang) * dist * .75, dist * .82, tz + Math.cos(ang) * dist * .75); cam.lookAt(tx, 1, tz);
  R.render(scene, cam);
}
(async () => {
  const j = await P.call('rels'); CAT = j || { furn: {}, lookv: {} };
  if (GUEST) { const q = await P.call('guest', { nick: GUEST }); if (!q || !q.g) { P.closeLife && P.closeLife(); return } GL = q.g;
    $('lookb').style.display = 'none'; $('build').textContent = '💬 Чат'; $('build').onclick = () => P.openChat && P.openChat(GUEST);
    const fr = makeHero(GL.look); fr.position.set(2.4, 0, 8); fr.rotation.y = Math.PI * .85; scene.add(fr);
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.fillStyle = 'rgba(30,20,70,.85)'; x.beginPath(); x.roundRect(30, 6, 452, 84, 40); x.fill(); x.fillStyle = '#ffc65c'; x.font = 'bold 44px sans-serif'; x.textAlign = 'center'; x.fillText('@' + GL.nick + ' · хозяин', 256, 62);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })); sp.scale.set(5.2, 1, 1); sp.position.y = 4.6; fr.add(sp);
    hero.position.set(0, 0, 12); P.toast && P.toast('🏠 Ты в гостях у @' + GL.nick + ' — всё можно трогать!') }
  buildHouse(); placeAll(); rebuildGrid(); hud(); $('load').remove(); requestAnimationFrame(loop);
  setInterval(hud, 30000);
  setInterval(() => { if (GUEST || BUILD || !LIFE()) return; for (const [k, x, z, r, f] of LIFE().furn) if (!OBJ.has(k)) { addObj(k, x, z, r, f | 0); rebuildGrid() } }, 3000);
})();
window.hud = hud; window.__hero = () => hero; window.__st = () => (doing ? doing.anim : '') + '|' + POSE; window.__act = (k, i) => OBJ.get(k) && act(OBJ.get(k), i); window.__menu = k => OBJ.get(k) && menu(OBJ.get(k), 180, 400);
