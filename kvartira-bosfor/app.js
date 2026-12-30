import { items, styles, views, spots } from './catalog.js';
import { meta } from './meta.js';
const $ = s => document.querySelector(s), canvas = $('#view');
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const fail = () => { $('#load').hidden = false; $('#load').classList.remove('off'); $('#load small').textContent = 'Не удалось открыть. Проверьте интернет и обновите страницу.'; };
if (!gl) throw fail(), Error('webgl2');

// --- картинки: качаем по мере надобности и держим в памяти ---
const cache = new Map();
const pic = n => { if (!cache.has(n)) { const p = fetch('a/' + n).then(r => { if (!r.ok) throw Error(n); return r.blob(); }); p.catch(() => cache.delete(n)); cache.set(n, p); } return cache.get(n); };
const small = gl.getParameter(gl.MAX_TEXTURE_SIZE) < 6144, K = small ? .5 : 1;
async function bmp(n, k = K, hard = false) {
  const b = await pic(n), o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  if (k === 1) return createImageBitmap(b, o);
  const i = await createImageBitmap(b, o), w = Math.round(i.width * k), h = Math.round(i.height * k), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = !hard; x.drawImage(i, 0, 0, w, h); i.close(); return c;
}

// --- шейдер: развёртка вокруг зрителя, перекраска по маскам, плёночная тональность ---
const VS = `#version 300 es
in vec2 p; out vec2 v; void main(){ v=p; gl_Position=vec4(p,0.,1.); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 v; out vec4 o;
uniform sampler2D tB, tF, tM; uniform mat3 R; uniform vec2 F, C; uniform float useF, expo, alpha, top, hi; uniform vec3 T[12]; uniform vec2 px; uniform int hot;
const float EL0=${(50 * Math.PI / 180).toFixed(6)}, SP=${(110 * Math.PI / 180).toFixed(6)}, PI=3.14159265;
vec3 dec(vec3 c){ vec3 q=pow(c,vec3(2.2)); return q/max(1.-q,.004); }
// AgX, приближение Бенджамина Вренсли, как в Blender
vec3 agx(vec3 c){
  const mat3 a=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859);
  const mat3 b=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
  c=a*max(c,1e-7); c=clamp((log2(max(c,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);
  vec3 x2=c*c,x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
  float l=dot(c,vec3(.2126,.7152,.0722)); c=pow(max(c,0.),vec3(1.3)); c=l+(c-l)*1.0; c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.14)*1.05;
  return b*c;
}
void main(){
  vec3 d=normalize(R*vec3((v+C)*F,-1.));
  float lon=atan(d.x,-d.z), el=asin(clamp(d.y,-1.,1.));
  vec2 u=vec2(lon/(2.*PI)+.5, clamp((EL0-el)/SP,.0005,.9995));
  vec3 c=dec(textureLod(tB,u,0.).rgb);
  // маска: в каждой точке до двух предметов с точной долей покрытия, сглаживаем сами
  ivec2 ms=textureSize(tM,0); vec2 mp=u*vec2(ms)-.5, mf=fract(mp); ivec2 mi=ivec2(floor(mp)); vec3 k=vec3(0.); float fl=0., hh=0.;
  for(int i=0;i<4;i++){ ivec2 q=ivec2(i&1,i>>1), t=mi+q; t.x=(t.x+ms.x)%ms.x; t.y=clamp(t.y,0,ms.y-1); vec3 m=texelFetch(tM,t,0).rgb; int code=int(m.r*255.+.5), p=code/12, s=code%12; float w=(q.x==1?mf.x:1.-mf.x)*(q.y==1?mf.y:1.-mf.y);
    k+=w*(1.+m.g*(T[p]-1.))*(1.+m.b*(T[s]-1.)); fl+=w*((p==7?m.g:0.)+(s==7?m.b:0.)); hh+=w*((p==hot?m.g:0.)+(s==hot?m.b:0.)); }
  if(useF>.5 && u.y>top) c=mix(c,dec(textureLod(tF,vec2(u.x,(u.y-top)/(1.-top)),0.).rgb),smoothstep(0.,.03,fl));
  c*=k; c+=hh*hi*(c*.5+.05);
  vec3 g=agx(c*expo); g+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  o=vec4(g,alpha);
}`;
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
const U = n => gl.getUniformLocation(pr, n), u = Object.fromEntries(['tB', 'tF', 'tM', 'R', 'F', 'C', 'useF', 'expo', 'alpha', 'top', 'hi', 'T', 'hot'].map(n => [n, U(n)]));
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); { const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); }
gl.uniform1i(u.tB, 0); gl.uniform1i(u.tF, 1); gl.uniform1i(u.tM, 2); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
function tex(i, repeat = true) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, i); t.w = i.width; t.h = i.height;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); i.close?.(); return t;
}
// кладём кусок поверх; кусок может переходить через край развёртки
function patch(t, i, x, y) {
  gl.bindTexture(gl.TEXTURE_2D, t); const put = (sx, w, dx) => { if (w < 1) return; gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); if (sx === 0 && w === i.width) gl.texSubImage2D(gl.TEXTURE_2D, 0, dx, y, gl.RGB, gl.UNSIGNED_BYTE, i); else { const c = document.createElement('canvas'); c.width = w; c.height = i.height; c.getContext('2d').drawImage(i, -sx, 0); gl.texSubImage2D(gl.TEXTURE_2D, 0, dx, y, gl.RGB, gl.UNSIGNED_BYTE, c); } };
  const w1 = Math.min(i.width, t.w - x); put(0, w1, x); put(w1, i.width - w1, 0); i.close?.();
}

// --- состояние ---
const KEY = 'bosfor-blender-1', pick = Object.fromEntries(Object.keys(items).map(k => [k, 0]));
try { const s = JSON.parse(localStorage.getItem(KEY)) ?? {}; for (const k in pick) if (items[k].o[s[k]]) pick[k] = s[k]; } catch { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(pick)); } catch { } };
let view = 'living', evening = 0, open = null, dirty = 2, cur = null, prev = null, job = 0, hot = -1, hotV = 0;
const draw = (n = 2) => { dirty = Math.max(dirty, n); };
const lin = h => [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c > .04045 ? ((c + .055) / 1.055) ** 2.4 : c / 12.92; });
const base = lin('#d9d0c2');
let tint = new Float32Array(36);
const tints = () => { const t = new Float32Array(36).fill(1); for (const k in items) { const m = items[k].m; if (m < 7) lin(items[k].o[pick[k]].c).forEach((c, i) => t[m * 3 + i] = c / base[i]); } return t; };
const EXPO = { living: [1.2, 1.95], kitchen: [1.25, 1.85], window: [1.25, 1.95], terrace: [.9, 2.4] };

// --- сцена: точка обзора, свет и выбранные варианты ---
const need = () => { const f = pick.floor, a = pick.art, B = pick.sofaForm === 1, s = view + evening, m = meta[view]; return { key: [s, B, f, a].join(), B, f, a, s, m }; };
async function build(n, tick = () => { }) {
  const has = b => b ? 1 : 0, L = [bmp(n.s + '.jpg'), n.f ? bmp(`${n.s}f${n.f}.jpg`) : 0, bmp(view + 'mA.webp', K, true), n.B && n.m.B ? bmp(n.s + 'B.jpg') : 0, n.B && n.m.B && n.f ? bmp(`${n.s}Bf${n.f}.jpg`) : 0, n.B && n.m.B ? bmp(view + 'mB.webp', K, true) : 0, n.a && n.m.art ? bmp(`${n.s}a${n.a}.jpg`) : 0];
  const N = L.filter(has).length; L.forEach(p => p && p.then(tick.bind(0, 1 / N), () => { }));
  const [b, f, m, bb, bf, bm, ar] = await Promise.all(L), r = x => Math.round(x * K);
  return () => {
    const S = { key: n.key, view: n.s.slice(0, -1), eve: +n.s.at(-1), top: n.m.top / n.m.size[1], B: tex(b), M: tex(m), F: f ? tex(f) : null };
    if (bb) patch(S.B, bb, r(n.m.B[0]), 0); if (bf) patch(S.F, bf, r(n.m.B[0]), 0); if (ar) patch(S.B, ar, r(n.m.art[0]), r(n.m.art[1]));
    if (bm) for (let k = 0; k < 1; k++) maskPatch(S.M, bm, r(n.m.B[0]));
    return S;
  };
}
function maskPatch(t, i, x) { patch(t, i, x, 0); }
const drop = s => { if (s) for (const k of ['B', 'F', 'M']) s[k] && gl.deleteTexture(s[k]); };
let fade = null;
async function sync(fly) {
  const id = ++job, n = need(); if (cur?.key === n.key) { ids(); draw(); return; }
  const slow = setTimeout(() => $('#wait').hidden = false, 250);
  try {
    const make = await build(n); if (id !== job) return;
    drop(prev); prev = null; const old = cur; cur = make(); ids();
    if (old) { prev = old; const t0 = performance.now(), D = still ? 1 : fly ? 800 : 420; fade = { t0, D, fly }; if (fly) land(); } draw(); later();
  } catch (e) { console.error(e); if (id === job) $('#wait').textContent = 'Нет связи, попробуйте ещё раз'; return; } finally { clearTimeout(slow); if (id === job && $('#wait').textContent.startsWith('Загр')) $('#wait').hidden = true; }
}
// заранее качаем соседние точки
let lt; const later = () => { clearTimeout(lt); lt = setTimeout(async () => { if (navigator.connection?.saveData) return; const B = pick.sofaForm === 1, f = pick.floor; for (const v of [view, ...Object.keys(views[view].to)]) for (const e of v === view ? [1 - evening] : [evening]) { const s = v + e; for (const n of [s + '.jpg', v + 'mA.webp', f && `${s}f${f}.jpg`, B && s + 'B.jpg', B && v + 'mB.webp', B && f && `${s}Bf${f}.jpg`]) if (n) await pic(n).catch(() => { }); } }, 900); };

// --- камера ---
const aim = (p, l) => { const d = l.map((x, i) => x - p[i]); return [Math.atan2(d[0], -d[2]), Math.atan2(d[1], Math.hypot(d[0], d[2]))]; };
const eye = { yaw: 0, pitch: 0, z: 1 }; [eye.yaw, eye.pitch] = aim(views.living.p, views.living.l);
let W = 1, H = 1, dpr = 1, fov = 60, push = 0, turnTo = null, vel = [0, 0];
const panel = () => innerWidth < 760 ? $('footer').offsetHeight - 16 : 0;
function size() { W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio, 2); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); draw(); }
function lens() {
  const ph = panel(), a = W / H, vh = H - ph, f0 = a < .8 ? 80 : a < 1.3 ? 64 : 58; fov = f0 * eye.z;
  const t = Math.tan(fov * Math.PI / 360), F = [t * a * H / vh, t * H / vh], C = [0, -ph / H]; // центр кадра — середина видимой части
  const half = fov * Math.PI / 360; eye.pitch = clamp(eye.pitch, -1.03 + half, .86 - half > -1.03 + half ? .86 - half : 0); return { F, C };
}
const rot = (y, p) => { const c = Math.cos(y), s = Math.sin(y), q = Math.cos(p), r = Math.sin(p); return [c, 0, s, -s * r, q, c * r, -s * q, -r, c * q]; };
function pass(S, a, zoom, t) {
  const { F, C } = lens(), R = rot(eye.yaw, eye.pitch); gl.uniformMatrix3fv(u.R, false, R); gl.uniform2f(u.F, F[0] / zoom, F[1] / zoom); gl.uniform2f(u.C, ...C);
  [S.B, S.F ?? S.B, S.M].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); });
  gl.uniform1f(u.useF, S.F ? 1 : 0); gl.uniform1f(u.expo, EXPO[S.view][S.eve]); gl.uniform1f(u.alpha, a); gl.uniform1f(u.top, S.top); gl.uniform3fv(u.T, t); gl.uniform1i(u.hot, hot); gl.uniform1f(u.hi, hotV);
  a < 1 ? gl.enable(gl.BLEND) : gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function project(at) {
  const p = views[view].p, d = at.map((x, i) => x - p[i]), R = rot(eye.yaw, eye.pitch), c = [0, 1, 2].map(i => R[i * 3] * d[0] + R[i * 3 + 1] * d[1] + R[i * 3 + 2] * d[2]); if (c[2] > -.05) return null;
  const { F, C } = lens(); return [(c[0] / -c[2] / F[0] - C[0] + 1) / 2 * W, (1 - (c[1] / -c[2] / F[1] - C[1])) / 2 * H];
}

// --- что под пальцем: маленькая карта предметов ---
let map = null; async function ids() {
  const v = view, B = pick.sofaForm === 1 && meta[v].B, k = v + !!B; if (map?.k === k) return; const f = .125, i = await bmp(v + 'mA.webp', f, true), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0);
  if (B) { const j = await bmp(v + 'mB.webp', f, true), X = Math.round(meta[v].B[0] * f); x.drawImage(j, X, 0); x.drawImage(j, X - c.width, 0); }
  map = { k, w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data }; marks();
}
function what(x, y) {
  if (!map) return null; const { F, C } = lens(), q = [(x / W * 2 - 1 + C[0]) * F[0], (1 - y / H * 2 + C[1]) * F[1], -1], R = rot(eye.yaw, eye.pitch), d = [0, 1, 2].map(i => R[i] * q[0] + R[i + 3] * q[1] + R[i + 6] * q[2]);
  const lon = Math.atan2(d[0], -d[2]) / 2 / Math.PI + .5, el = Math.atan2(d[1], Math.hypot(d[0], d[2])) * 180 / Math.PI, i = Math.floor(lon * map.w) % map.w, j = Math.floor((50 - el) / 110 * map.h); if (j < 0 || j >= map.h) return null;
  const z = (j * map.w + i) * 4, V = map.d, n = V[z + 1] >= V[z + 2] ? Math.floor(V[z] / 12) : V[z] % 12; return Math.max(V[z + 1], V[z + 2]) > 70 ? Object.keys(items).find(k => items[k].m === n) ?? null : null;
}

// --- точки ---
const dots = $('#dots'); let marked = [];
function marks() {
  const l = Object.entries(views[view].to).map(([k, at]) => ({ go: k, at, n: views[k].n }));
  if (map && map.k.startsWith(view)) for (const k in spots) if (!(k === 'sofa' && pick.sofaForm)) l.push({ k, at: spots[k], n: items[k].n });
  dots.replaceChildren(...l.map(d => {
    const b = document.createElement('button'); b.setAttribute('aria-label', (d.go ? 'Перейти: ' : 'Изменить: ') + d.n);
    if (d.go) { b.className = 'go'; b.innerHTML = '<svg viewBox="0 0 64 34" width="64" height="34"><ellipse cx="32" cy="17" rx="29" ry="14"/><path d="M22 21l10-8 10 8"/></svg>'; b.onclick = () => go(d.go); }
    else { const i = document.createElement('i'), o = items[d.k].o[pick[d.k]]; i.style.background = o.c ?? '#7f8a8e'; b.append(i); b.onclick = () => edit(d.k); } b.style.visibility = 'hidden'; d.el = b; return b;
  })); marked = l; document.querySelectorAll('#rooms button').forEach(b => b.setAttribute('aria-current', b.dataset.k === view)); draw();
}
function placeDots() {
  const lim = H - panel() - 16; for (const d of marked) { const q = fade?.fly ? null : project(d.at); let ok = q && q[0] > 16 && q[0] < W - 16 && q[1] > 88 && q[1] < lim;
    if (ok && d.k && what(q[0], q[1]) !== d.k) ok = false; // предмет закрыт другим
    d.el.style.visibility = ok ? 'visible' : 'hidden'; if (ok) d.el.style.transform = `translate(${q[0]}px,${q[1]}px)`; }
}
const hint = () => $('#hint').style.opacity = 0;
let landing = null; const land = () => { if (landing) { [eye.yaw, eye.pitch] = landing; eye.z = 1; landing = null; } };
function go(k, fromMenu) {
  hint(); if (k === view) { const [y, p] = aim(views[k].p, views[k].l); spin(y, p); return; }
  const at = views[view].to[k], keep = !fromMenu && at; view = k; vel = [0, 0]; landing = keep ? [eye.yaw, clamp(eye.pitch, -.25, .1)] : aim(views[k].p, views[k].l); dots.replaceChildren(); marked = [];
  document.querySelectorAll('#rooms button').forEach(b => b.setAttribute('aria-current', b.dataset.k === k)); sync(true);
}
function spin(y, p) { const y0 = eye.yaw, p0 = eye.pitch, z0 = eye.z; let d = (y - y0) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; const t0 = performance.now(); turnTo = n => { const t = still ? 1 : Math.min(1, (n - t0) / 700), e = t * t * (3 - 2 * t); eye.yaw = y0 + d * e; eye.pitch = p0 + (p - p0) * e; eye.z = z0 + (1 - z0) * e; if (t === 1) turnTo = null; }; draw(); }

// --- жесты ---
const ptr = new Map(); let moved = 0, pinch = 0, lastT = 0;
canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = 0; pinch = 0; vel = [0, 0]; turnTo = null; hint(); };
canvas.onpointermove = e => {
  const q = ptr.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; moved = 99; return; }
  if (moved < 6) return; const k = fov / (H - panel()) * Math.PI / 180 * 1.05; eye.yaw -= dx * k; eye.pitch += dy * k; vel = [-dx * k, dy * k]; lastT = performance.now(); draw();
};
canvas.onpointerup = canvas.onpointercancel = e => { const one = ptr.size === 1; ptr.delete(e.pointerId); if (performance.now() - lastT > 60) vel = [0, 0]; if (e.type === 'pointerup' && one && moved < 6) { const k = what(e.clientX, e.clientY); k && !(k === 'sofa' && 0) ? edit(k) : shut(); } draw(); };
const zoom = f => { eye.z = clamp(eye.z * f, .42, 1.12); draw(); };
canvas.addEventListener('wheel', e => { e.preventDefault(); hint(); zoom(Math.exp(e.deltaY * .001)); }, { passive: false });
canvas.onkeydown = e => { const m = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key]; if (m) { e.preventDefault(); eye.yaw += m[0]; eye.pitch += m[1]; draw(); } if (e.key === '+' || e.key === '=') zoom(.9); if (e.key === '-') zoom(1.1); if (e.key === 'Escape') shut(); };

// --- панель ---
const pane = id => { for (const s of ['home', 'edit', 'mine']) $('#' + s).hidden = s !== id; draw(); };
function shut() { open = null; pane('home'); }
function choose(k, i) { pick[k] = i; save(); retint(); sync(); marks(); }
let tw = null; function retint() { const a = Float32Array.from(tint), b = tints(), t0 = performance.now(); tw = n => { const t = still ? 1 : Math.min(1, (n - t0) / 350); tint = a.map((x, i) => x + (b[i] - x) * t); if (t === 1) tw = null; }; draw(); }
const chip = (k, o) => { const i = document.createElement('i'); if (o.f != null) i.style.backgroundImage = `url(a/floor${o.f}.jpg)`; else if (o.a != null) i.style.backgroundImage = `url(a/art${o.a}.jpg)`; else if (o.v) i.style.backgroundImage = `url(a/sofa${o.v}.jpg)`; else i.style.background = o.c; return i; };
function option(label, on, i, click) { const b = document.createElement('button'); b.setAttribute('aria-pressed', on); b.append(i, label); b.onclick = click; return b; }
function edit(k) {
  hint();  open = k; const list = [], add = (f, l) => items[f].o.forEach((o, i) => list.push(option(o.n, pick[f] === i, chip(f, o), () => { choose(f, i); edit(k); })));
  if (k === 'sofa') add('sofaForm'); if (!(k === 'sofa' && pick.sofaForm)) add(k);
  const box = $('#opts'), x = box.dataset.k === k ? box.scrollLeft : 0; box.dataset.k = k; box.replaceChildren(...list); $('#edit h2').textContent = items[k].n; const fresh = $('#edit').hidden; pane('edit'); box.scrollLeft = x;
  if (fresh && !still) { hot = items[k].m; const t0 = performance.now(); flash = n => { const t = (n - t0) / 700; hotV = t < 1 ? Math.sin(t * Math.PI) : 0; if (t >= 1) { flash = null; hot = -1; } }; draw(); }
}
let flash = null;
$('#bStyle').onclick = () => {
  hint(); $('#edit h2').textContent = 'Стили'; $('#opts').dataset.k = 'styles';
  $('#opts').replaceChildren(...styles.map(s => { const i = document.createElement('i'); for (const k of ['wall', 'sofa', 'floor', 'facade']) { const b = document.createElement('b'); b.style.background = k === 'sofa' && s.v.sofaForm ? '#5a3a28' : items[k].o[s.v[k] ?? 0].c; i.append(b); }
    return option(s.n, Object.keys(items).every(k => pick[k] === (s.v[k] ?? 0)), i, () => { for (const k in items) pick[k] = s.v[k] ?? 0; save(); retint(); sync(); marks(); $('#bStyle').click(); }); })); pane('edit');
};
const shown = () => Object.keys(items).filter(k => !(k === 'sofa' && pick.sofaForm)), text = () => 'Мой вариант квартиры у Босфора:\n' + shown().map(k => items[k].n + ': ' + items[k].o[pick[k]].n.toLowerCase()).join('\n');
$('#bMine').onclick = () => { hint(); $('#mine ul').replaceChildren(...shown().map(k => { const l = document.createElement('li'), s = document.createElement('span'); s.textContent = items[k].n; l.append(s, items[k].o[pick[k]].n); return l; })); $('#wa').href = 'https://ig.me/m/islam.devai'; $('#wa').onclick = () => { navigator.clipboard?.writeText(text()).then(() => $('#copy').textContent = 'Скопировано', () => {}); }; $('#copy').textContent = 'Скопировать'; pane('mine'); };
$('#copy').onclick = () => navigator.clipboard.writeText(text()).then(() => $('#copy').textContent = 'Скопировано', () => $('#copy').textContent = 'Не получилось');
$('#reset').onclick = () => { for (const k in items) pick[k] = 0; save(); retint(); sync(); marks(); $('#bMine').click(); };
document.querySelectorAll('.close').forEach(b => b.onclick = shut);
$('#rooms').replaceChildren(...Object.entries(views).map(([k, r]) => { const b = document.createElement('button'); b.textContent = r.n; b.dataset.k = k; b.onclick = () => { go(k, true); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: still ? 'auto' : 'smooth' }); }; return b; }));
document.querySelectorAll('#light button').forEach(b => b.onclick = () => { const e = +b.dataset.e; if (e === evening) return; hint(); evening = e; document.querySelectorAll('#light button').forEach(c => c.setAttribute('aria-pressed', c === b)); sync(); });

// --- кадры: рисуем только когда что-то меняется ---
function frame(now) {
  if (Math.abs(vel[0]) + Math.abs(vel[1]) > 2e-4 && !ptr.size) { eye.yaw += vel[0]; eye.pitch += vel[1]; vel = still ? [0, 0] : [vel[0] * .92, vel[1] * .92]; draw(); }
  if (fade || turnTo || tw || flash) draw();
  if (dirty > 0 && cur) {
    dirty--; turnTo?.(now); tw?.(now); flash?.(now); let a = 1;
    if (fade) { a = clamp((now - fade.t0) / fade.D, 0, 1); a = a * a * (3 - 2 * a); }
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (prev && a < 1) { pass(prev, 1, fade.fly ? 1 + .45 * a : 1, tint); pass(cur, a, fade.fly ? .82 + .18 * a : 1, tint); } else { pass(cur, 1, 1, tint); if (fade) { drop(prev); prev = null; fade = null; marks(); } }
    placeDots();
  }
  requestAnimationFrame(frame);
}
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
size(); addEventListener('resize', size); new ResizeObserver(() => draw()).observe($('footer')); tint = tints(); pane('home');
let got = 0; const n0 = need();
build(n0, k => { got += k; $('#load i').style.width = got * 100 + '%'; }).then(make => { cur = make(); marks(); ids(); $('#load').classList.add('off'); setTimeout(() => $('#load').hidden = true, 700); setTimeout(hint, 9000); requestAnimationFrame(frame); later(); }).catch(e => { console.error(e); fail(); });
if (window.__test) window.__app = { go, edit, choose, eye, what, project, pick, styles, sync, state: () => ({ view, evening, key: cur?.key, fade: !!fade, marks: marked.filter(d => d.el.style.visibility === 'visible').map(d => d.k ?? '>' + d.go) }), draw };
