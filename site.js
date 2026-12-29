// Правила оценки — те же, что в программе (src/calc/crm.js, src/calc/pairs.js, src/app/batches.js). Сверка: tools/rules_test.mjs
var RULES = (() => {
  const abs = (z) => Math.abs(Number(z.toPrecision(12)));
  // флаги Нельсона, по которым программа останавливает партию по умолчанию: N1, N2, N3, N5
  const flags = (z) => z.map((_, i) => { const f = [], w = (n) => z.slice(i - n + 1, i + 1);
    if (abs(z[i]) > 3) f.push('N1');
    if (i >= 8 && (w(9).every((x) => x > 0) || w(9).every((x) => x < 0))) f.push('N2');
    if (i >= 5) { const q = w(6); if (q.every((x, j) => !j || x > q[j - 1]) || q.every((x, j) => !j || x < q[j - 1])) f.push('N3'); }
    if (i >= 2) for (const s of [1, -1]) if (z[i] * s > 2 && w(3).filter((x) => x * s > 2).length >= 2) { f.push('N5'); break; }
    return f; });
  // статус партии с одним стандартом: за 3SD — брак, сигнал Нельсона — под вопросом, одиночный выход за 2SD — только предупреждение
  const batch = (z, f) => { if (abs(z) > 3) return ['bad', 'bad']; const n = f.find((k) => k !== 'N1'); if (n) return ['warn', n]; return ['ok', abs(z) > 2 ? 'w2' : 'ok']; };
  const mislabel = (v, z, other) => abs(z) > 3 && Math.abs(v - other.g) <= 2 * other.sd;
  const DUP = [[0, 70], [0.2, 70], [0.5, 60], [1, 50], [2, 50], [5, 40], [10, 40]]; // предел RPD полевых дубликатов по классам, %
  const rpd = (a, b) => Number((Math.abs(a - b) / ((a + b) / 2) * 100).toPrecision(12)), lim = (a) => DUP.filter(([k]) => a >= k).at(-1)[1];
  const hard = (a, b) => Number((Math.abs(a - b) / (a + b) * 100).toPrecision(12));
  const relSys = (p) => { const s = (i) => p.reduce((q, x) => q + x[i], 0); return (s(0) - s(1)) / s(0) * 100; }; // к среднему основной лаборатории
  return { flags, batch, mislabel, rpd, lim, hard, relSys };
})();

{
// Первый экран: модельное месторождение. Скважины, пробы по 2 м и блочная модель считаются здесь же, в браузере.
// Все содержания условные. Блок считается рудой, если оценка по ближайшим пробам (обратные квадраты расстояний) не ниже борта.
const cv = document.getElementById('scene'), T = JSON.parse(document.getElementById('data').textContent).hero;
const L = document.documentElement.lang, num = (x, k) => { const t = x.toFixed(k); return L === 'en' ? t : t.replace('.', ','); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CUT = 0.5, LIFT = 2.1; // борт, г/т; во сколько раз завышена бракованная партия
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());
const top = (x, z) => 11 + 4.2 * Math.sin(x * 0.045 + 0.6) * Math.cos(z * 0.055) + 2.6 * Math.sin(z * 0.09 + x * 0.03 + 1.4) + 5 * Math.exp(-((x + 34) ** 2 + (z - 14) ** 2) / 700);
// две падающие на восток линзы и ореол бедных содержаний
const lens = (x, y, z, x0, y0, z0, dip, th, ln, st, g) => { const c = Math.cos(dip), s = Math.sin(dip), u = (x - x0) * c - (y - y0) * s, v = (x - x0) * s + (y - y0) * c; return g * Math.exp(-((v / th) ** 2) - (u / ln) ** 2 - ((z - z0) / st) ** 2); };
const field = (x, y, z) => 0.05 + lens(x, y, z, -4, -12, -4, 0.62, 4.6, 27, 27, 4.4) + lens(x, y, z, 24, -30, 10, 0.62, 3.4, 17, 18, 2.6) + lens(x, y, z, 8, -4, 24, 0.62, 9, 19, 13, 0.30);
const S = []; let h = 0;
for (const z of [-32, -14, 4, 22, 38]) for (let k = 0; k < 5; k++) {
  const x0 = -40 + k * 21 + gauss() * 2, zz = z + gauss() * 1.4, y0 = top(x0, zz), dx = -Math.cos(1.13), dy = -Math.sin(1.13), n = 19 + Math.floor(rnd() * 7); h++;
  for (let i = 0; i < n; i++) { const t = 1.2 + i * 2.4, x = x0 + dx * t, y = y0 + dy * t, g = field(x, y, zz) * Math.exp(gauss() * 0.22); S.push({ x, y, z: zz, dx, dy, h, i, g, bad: h >= 19 && h <= 20 && i >= 3 || h === 24 && i >= 3 && i < 18 }); }
}
const B = [], st = 5;
const est = (x, y, z, k) => { let a = 0, w = 0; for (const s of S) { const r = (s.x - x) ** 2 + (s.y - y) ** 2 + ((s.z - z) * 0.62) ** 2; if (r > 190) continue; const q = 1 / (r + 3); a += q * s.g * (k && s.bad ? LIFT : 1); w += q; } return w ? a / w : 0; };
for (let x = -58; x <= 62; x += st) for (let y = -46; y <= 14; y += st) for (let z = -42; z <= 46; z += st) { if (y > top(x, z) - 4) continue; const g = est(x, y, z, 0), b = est(x, y, z, 1); if (g >= CUT || b >= CUT) B.push({ x, y, z, g, no: g < CUT }); }
const ore = B.filter((b) => !b.no).length, fake = B.length - ore;

// Переключатель «Брак в модели / Брак пойман» работает и без объёмной картинки
const bt = [...document.querySelectorAll('.ctl .sw button')], say = document.getElementById('say');
let bad = 0, want = 0, touched = false, kick = () => {};
const set = (v) => { want = v; bt.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.v === v))); say.dataset.s = v ? 'bad' : 'ok'; say.textContent = (v ? T.badT : T.okT).replace('{n}', fake).replace('{p}', Math.round(fake / ore * 100)); kick(); };
bt.forEach((b) => b.addEventListener('click', () => { touched = true; set(+b.dataset.v); }));
set(0);

const COL = [[0.2, '#86a9cf'], [0.5, '#45b3ac'], [1, '#93cf62'], [2, '#f3cb45'], [5, '#f0913a'], [1e9, '#d765c9']].map(([k, c]) => [k, [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255)]);
const col = (g) => COL.find(([k]) => g < k)[1];
const gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
if (gl) {
  document.documentElement.classList.add('gl');
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  // p,n — вершина; c — центр, d — полуось, s — радиус, q — цвет, k — [очередь, вид: 0 проба, 1 проба партии с браком, 2 лишний блок, 3 рудный блок]
  const mesh = prog(`layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 c;layout(location=3)in vec3 d;layout(location=4)in float s;layout(location=5)in vec3 q;layout(location=6)in vec2 k;
uniform mat4 M;uniform float T,B,W;out vec3 vn,vc;out float vz,ve;
void main(){vec3 Y=normalize(d),X=normalize(cross(Y,vec3(0,0,1))),Z=cross(X,Y);float g=smoothstep(0.,1.,(T-k.x)*3.);float r=s;vc=q;ve=0.;
if(k.y==1.){float e=.5+.5*sin(W*3.2);vc=mix(q,vec3(1.,.40,.33),B);r*=1.+B*(.55+.25*e);ve=B*.4;}
if(k.y==2.){g*=B;vc=vec3(1.,.42,.35);ve=.18;}
vec3 w=c+(X*p.x*r+Z*p.z*r)*g+d*p.y*(k.y>1.?g:min(1.,g*1.2));vn=X*n.x+Y*n.y+Z*n.z;gl_Position=M*vec4(w,1);vz=gl_Position.w;}`,
  `in vec3 vn,vc;in float vz,ve;uniform vec3 F;out vec4 o;void main(){vec3 n=normalize(vn);float l=.62+.50*max(0.,dot(n,normalize(vec3(-.35,.85,.45))))+.22*max(0.,dot(n,normalize(vec3(.6,.1,.7))));vec3 c=vc*(l+ve);c=mix(c,F,clamp((vz-165.)/150.,0.,.62));o=vec4(c,1);}`);
  const flat = prog(`layout(location=0)in vec3 p;layout(location=1)in vec4 q;uniform mat4 M;uniform float T;out vec4 v;void main(){v=q*smoothstep(0.,.5,T);gl_Position=M*vec4(p,1);}`, `in vec4 v;out vec4 o;void main(){o=vec4(v.rgb*v.a,v.a);}`);
  const buf = (a) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); return b; };
  const vao = (fill) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); fill(); gl.bindVertexArray(null); return v; };
  const at = (l, n, st, off, inst) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, st * 4, off * 4); if (inst) gl.vertexAttribDivisor(l, 1); };
  const cyl = [], N = 10; for (let i = 0; i < N; i++) { const a = i / N * 6.28319, b = (i + 1) / N * 6.28319, A = [Math.cos(a), Math.sin(a)], C = [Math.cos(b), Math.sin(b)]; for (const [q, y] of [[A, -1], [C, -1], [C, 1], [A, -1], [C, 1], [A, 1]]) cyl.push(q[0], y, q[1], q[0], 0, q[1]); for (const y of [1, -1]) for (const q of [[0, 0], A, C]) cyl.push(q[0], y, q[1], 0, y, 0); }
  const box = []; for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) for (const s of [1, -1]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) box.push(...n.map((e, i) => e * s + u[i] * a + v[i] * b), ...n.map((e) => e * s));
  const inst = (m, rows) => { const n = m.length / 6; return { n, c: rows.length, v: vao(() => { buf(m); at(0, 3, 6, 0); at(1, 3, 6, 3); buf(rows.flat()); at(2, 3, 12, 0, 1); at(3, 3, 12, 3, 1); at(4, 1, 12, 6, 1); at(5, 3, 12, 7, 1); at(6, 2, 12, 10, 1); }) }; };
  const cores = inst(cyl, S.map((s) => [s.x, s.y, s.z, s.dx * 1.08, s.dy * 1.08, 0, s.g < 0.2 ? 0.5 : s.g < CUT ? 0.8 : 1.35, ...col(s.g), (s.h % 7) * 0.05 + s.i * 0.034, s.bad ? 1 : 0]));
  const blocks = inst(box, B.map((b) => [b.x, b.y, b.z, 0, 1.2, 0, 1.2, ...col(b.g).map((c) => c * 0.92), 1.25 + (b.x + 60) / 190, b.no ? 2 : 3]));
  // рельеф: полупрозрачная поверхность и горизонтали
  const X0 = -64, X1 = 66, Z0 = -46, Z1 = 50, sf = [], ln = [], stp = 2, fade = (x, z) => Math.min(1, Math.min(x - X0, X1 - x, z - Z0, Z1 - z) / 12);
  for (let x = X0; x < X1; x += stp) for (let z = Z0; z < Z1; z += stp) {
    const c = [[x, z], [x + stp, z], [x + stp, z + stp], [x, z + stp]].map(([a, b]) => [a, top(a, b), b]);
    for (const i of [0, 1, 2, 0, 2, 3]) sf.push(...c[i], 0.52, 0.80, 0.68, 0.10 * fade(c[i][0], c[i][2]));
    for (let lv = 2; lv < 22; lv += 1.1) { const hit = []; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; if ((a[1] < lv) !== (b[1] < lv)) { const t = (lv - a[1]) / (b[1] - a[1]); hit.push([a[0] + (b[0] - a[0]) * t, lv, a[2] + (b[2] - a[2]) * t]); } } const main = Math.round((lv - 2) / 1.1) % 5 === 0; for (let i = 0; i + 1 < hit.length; i += 2) for (const q of [hit[i], hit[i + 1]]) ln.push(...q, 0.93, 0.86, 0.62, (main ? 0.85 : 0.36) * Math.max(0, fade(q[0], q[2]))); }
  }
  const plain = (a) => ({ n: a.length / 7, v: vao(() => { buf(a); at(0, 3, 7, 0); at(1, 4, 7, 3); }) }), surf = plain(sf), lines = plain(ln);
  let lost = false, yaw = -0.55, pit = 0.34, vy = 0, W = 0, H = 0, M = null, on = true, raf = 0, last = 0, clock = 0, T0 = calm ? 9 : 0, idle = 0;
  const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
  const cam = () => {
    const wide = W >= 960, asp = W / H, dist = wide ? 190 * Math.max(1, 1.5 / asp) : 150 * Math.max(1, 0.98 / asp), f = 1 / Math.tan(0.30), n = 10, r = 500;
    const P = [f / asp, 0, 0, 0, 0, f, 0, 0, wide ? -0.44 : 0, wide ? -0.02 : -0.03, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0];
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
    const V = [cy, sp * sy, -cp * sy, 0, 0, cp, sp, 0, sy, -sp * cy, cp * cy, 0, 0, 0, -dist, 1], t = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -1, 13, -2, 1];
    M = mul(P, mul(V, t));
  };
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * d); cv.height = Math.round(H * d); kick(); };
  const draw = () => {
    if (!W || !H) return; cam(); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(mesh.p); gl.uniformMatrix4fv(mesh.u.M, false, M); gl.uniform1f(mesh.u.T, T0); gl.uniform1f(mesh.u.B, bad); gl.uniform1f(mesh.u.W, calm ? 0.5 : clock); gl.uniform3f(mesh.u.F, 0.055, 0.25, 0.22);
    for (const o of [cores, blocks]) { gl.bindVertexArray(o.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, o.n, o.c); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.useProgram(flat.p); gl.uniformMatrix4fv(flat.u.M, false, M); gl.uniform1f(flat.u.T, calm ? 1 : T0);
    gl.bindVertexArray(surf.v); gl.drawArrays(gl.TRIANGLES, 0, surf.n); gl.bindVertexArray(lines.v); gl.drawArrays(gl.LINES, 0, lines.n); gl.depthMask(true); gl.bindVertexArray(null);
  };
  // подпись держится у своей пробы, пока сцена поворачивается
  const tip = document.getElementById('tip'); let tipS = null;
  const place = () => { if (tip.hidden || !tipS || !M) return; const s = tipS, q = M[3] * s.x + M[7] * s.y + M[11] * s.z + M[15], x = ((M[0] * s.x + M[4] * s.y + M[8] * s.z + M[12]) / q * 0.5 + 0.5) * W, y = (0.5 - (M[1] * s.x + M[5] * s.y + M[9] * s.z + M[13]) / q * 0.5) * H, w = tip.offsetWidth; tip.style.transform = `translate(${Math.round(Math.max(8, Math.min(W - w - 8, x - w / 2)))}px,${Math.round(Math.max(8, y - tip.offsetHeight - 14))}px)`; };
  let story = calm ? 2 : 0;
  const frame = (t) => {
    raf = 0; const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t; clock += dt; if (T0 < 9) T0 += dt * 0.95;
    // единственный показ без участия человека: пробурили, оценили, брак попал в модель, брак пойман
    if (!touched && story === 0 && T0 > 2.3) { story = 1; set(1); } else if (!touched && story === 1 && T0 > 5.4) { story = 2; set(0); }
    bad += (want - bad) * (calm ? 1 : Math.min(1, dt * 5)); if (Math.abs(want - bad) < 0.004) bad = want;
    if (!drag) { yaw += vy; vy *= 0.94; idle += dt; if (!calm && idle > 1.2) yaw += dt * 0.055 * Math.min(1, (idle - 1.2) / 2) * Math.cos(clock * 0.16); }
    draw(); place(); if (on && (!calm || bad !== want || drag || Math.abs(vy) > 1e-4)) raf = requestAnimationFrame(frame);
  };
  kick = () => { if (!raf && on) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  // вращение и подпись пробы
  let drag = null;
  const hit = (e) => { if (!M) return; const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; let best = null, bd = e.pointerType === 'touch' ? 26 : 14, bz = 1e9; for (const s of S) { const w = M[3] * s.x + M[7] * s.y + M[11] * s.z + M[15], x = ((M[0] * s.x + M[4] * s.y + M[8] * s.z + M[12]) / w * 0.5 + 0.5) * W, y = (0.5 - (M[1] * s.x + M[5] * s.y + M[9] * s.z + M[13]) / w * 0.5) * H, d = Math.hypot(x - mx, y - my); if (d < bd - 3 || (d < bd + 3 && w < bz && best)) { bd = Math.min(bd, d); bz = w; best = { s, x, y }; } }
    if (!best || T0 < 1.4) { tip.hidden = true; return; } const s = best.s, b = s.bad && want; tip.hidden = false; tip.dataset.s = b ? 'bad' : ''; tip.replaceChildren(Object.assign(document.createElement('b'), { textContent: `${num(s.g * (b ? LIFT : 1), 2)} ${T.gt}` }), `${T.hole} ${String(s.h).padStart(2, '0')}, ${s.i * 2}–${s.i * 2 + 2} ${T.m}`, ...(b ? [document.createElement('br'), T.tipBad] : [])); tipS = s; place(); };
  cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, m: 0 }; idle = 0; vy = 0; kick(); });
  addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; yaw += dx * 0.006; vy = dx * 0.0022; if (e.pointerType !== 'touch') pit = Math.max(0.02, Math.min(1.1, pit + dy * 0.004)); if (drag.m > 6) tip.hidden = true; idle = 0; kick(); });
  addEventListener('pointerup', (e) => { if (!drag) return; const m = drag.m; drag = null; if (m < 8) hit(e); }); addEventListener('pointercancel', () => { drag = null; });
  cv.addEventListener('pointermove', (e) => { if (!drag && e.pointerType === 'mouse') { idle = 0; hit(e); } }); cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') tip.hidden = true; });
  cv.addEventListener('keydown', (e) => { const k = { ArrowLeft: -0.12, ArrowRight: 0.12 }[e.key]; if (k) { e.preventDefault(); yaw += k; idle = 0; kick(); draw(); place(); } });
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; on = false; tip.hidden = true; document.documentElement.classList.remove('gl'); });
  new ResizeObserver(size).observe(cv); new IntersectionObserver(([x]) => { on = x.isIntersecting && !lost; if (on) kick(); }).observe(cv);
  window.__scene = { S, B, ore, fake, set, get yaw() { return yaw; } };
}
}

{
// Живые разделы: месяц, карта стандарта, девять видов контроля, роли, путь пробы. Данные условные, правила из rules.js
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const D = JSON.parse($('#data').textContent), L = document.documentElement.lang, NS = 'http://www.w3.org/2000/svg';
const num = (x, k = 2) => { const t = x.toFixed(k).replace('-', '−'); return L === 'en' ? t : t.replace('.', ','); };
const fill = (t, o) => t.replace(/\{(\w)\}/g, (_, k) => o[k]);
const el = (n, a = {}, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tween = (from, to, step, ms = 650) => { if (calm) { step(to); return () => {}; } let id, t0; const f = (t) => { t0 ??= t; const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3; step(from.map((v, i) => v + (to[i] - v) * e)); if (k < 1) id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); };
const rand = (seed) => { let s = seed; const u = () => (s = s * 16807 % 2147483647) / 2147483647; return { u, g: () => Math.sqrt(-2 * Math.log(u() + 1e-9)) * Math.cos(6.28319 * u()) }; };

// ── Месяц: одна и та же партия в Excel и в Tekser QC
{
  const M = D.month, r = $('#day'), out = $('#dayn'), at = (a, d) => a.filter(([k]) => k <= d).at(-1);
  const cls = { ex: (d) => (d < 4 ? 'lab' : d < 30 ? 'risk' : 'bad'), tq: (d) => (d < 4 ? 'lab' : d < 5 ? 'bad' : d < 13 ? 'wait' : 'good') };
  const upd = () => { const d = +r.value; out.textContent = d; r.setAttribute('aria-valuetext', `${M.day} ${d}. ${M.a}: ${at(M.ex, d)[1]} ${M.b}: ${at(M.tq, d)[1]}`); for (const k of ['ex', 'tq']) { const box = $(`#m-${k}`); box.dataset.s = cls[k](d); $('p', box).textContent = at(M[k], d)[1]; $$('i', box).forEach((c, i) => { c.className = i < d ? cls[k](i + 1) : ''; }); } };
  r.addEventListener('input', upd); upd();
}

// ── Карта стандарта: точки двигаются, партия меняет статус
{
  const P = D.play, G = 1.6, SD = 0.06, OTHER = { g: 1.86, sd: 0.025 }, N = 24, MAX = 5;
  const quiet = [0.4, -0.7, 0.9, -0.2, -1.1, 0.6, 1.2, -0.5, 0.3, -1.3, 0.8, -0.4, 1.0, 0.2, -0.9, 1.4, -0.6, 0.5, -1.0, 0.7, -0.3, 1.1, -0.8, 0.1];
  const CASES = [quiet, quiet.map((v, i) => (i === 14 ? 3.4 : v)), quiet.map((v, i) => (i < 13 ? v : [0.3, 0.6, 0.9, 1.3, 1.6, 1.9, 2.3, 2.6, 2.9, 3.2, 3.5][i - 13])), quiet.map((v, i) => (i === 9 ? 4.3 : v))], FOCUS = [14, 14, 18, 9];
  const svg = $('#card'), box = $('#verdict'), tray = $('#tray'), bt = $$('.cases button');
  let z = [...quiet], cur = 14, stop = () => {}, geo = null, drag = false, hinted = false;
  // тигли: стандарт на 12-м месте, холостая на 5-м, полевой дубликат на 20-м; ±10 рядовых вокруг стандарта
  const kind = Array.from({ length: 24 }, (_, i) => ({ 11: 'std', 4: 'blk', 19: 'dup' })[i] || 'ord'), re = new Set();
  for (const s of [-1, 1]) for (let i = 11 + s, c = 0; i >= 0 && i < 24 && c < 10; i += s) if (kind[i] === 'ord') { re.add(i); c++; }
  tray.replaceChildren(...kind.map((k, i) => { const e = document.createElement('i'); e.className = k; if (P.short[k]) e.textContent = P.short[k]; if (re.has(i)) { e.dataset.re = ''; e.style.setProperty('--w', Math.abs(i - 11)); } return e; }));
  const judge = () => { const f = RULES.flags(z); return z.map((v, i) => RULES.batch(v, f[i])); };
  const paint = () => {
    const W = svg.clientWidth, H = svg.clientHeight; if (W < 120) return; const small = W < 560, R = small ? 46 : 112, T = 12, B = 28;
    const y = (v) => T + (MAX - v) / (2 * MAX) * (H - T - B), x = (i) => 16 + i * (W - R - 30) / (N - 1); geo = { x, y, T, B, H, W };
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); const js = judge(), focus = document.activeElement?.closest?.('#card .pt') != null; svg.replaceChildren();
    svg.append(el('rect', { class: 'zr', x: 0, width: W - R + 6, y: y(MAX), height: y(-MAX) - y(MAX), rx: 8 }), el('rect', { class: 'zw', x: 0, width: W - R + 6, y: y(3), height: y(-3) - y(3) }), el('rect', { class: 'zg', x: 0, width: W - R + 6, y: y(2), height: y(-2) - y(2) }));
    for (const [v, c, t] of [[3, 'l3', '+3SD'], [2, 'l2', '+2SD'], [0, 'l0', small ? num(G) : `${P.cert} ${num(G)}`], [-2, 'l2', '−2SD'], [-3, 'l3', '−3SD']]) svg.append(el('line', { class: c, x1: 0, x2: W - R + 6, y1: y(v), y2: y(v) }), el('text', { class: 't' + c[1], x: W - R + 12, y: y(v) + 5 }, t));
    svg.append(el('polyline', { class: 'tr', points: z.map((v, i) => `${x(i)},${y(v)}`).join(' ') }));
    z.forEach((v, i) => { if (i % (small ? 6 : 3) === 0) svg.append(el('text', { x: x(i), y: H - 6, 'text-anchor': 'middle' }, i + 1)); });
    z.forEach((v, i) => { const s = js[i][0], g = el('g', { class: 'pt', 'data-s': s, 'data-w': js[i][1] === 'w2' ? 1 : 0, role: 'slider', tabindex: i === cur ? 0 : -1, 'aria-orientation': 'vertical', 'aria-valuemin': num(G - MAX * SD), 'aria-valuemax': num(G + MAX * SD), 'aria-valuenow': (G + v * SD).toFixed(2), 'aria-valuetext': `${num(G + v * SD)} ${P.gt}, ${P.st[s]}`, 'aria-label': `${P.pt} ${i + 1}` }), at = { cx: x(i), cy: y(v) };
      if (i === cur) g.append(el('line', { class: 'gr', x1: x(i), x2: x(i), y1: y(MAX), y2: y(-MAX) }), el('circle', { class: 'r', ...at, r: 15 }));
      g.append(el('circle', { class: 'h', ...at, r: 20 }), el('circle', { class: 'd', ...at, r: i === cur ? 9 : s === 'ok' ? 5.5 : 7 })); if (i === cur && !hinted) g.append(el('path', { class: 'ar', d: `M${x(i) - 6} ${y(v) - 21}l6 -7l6 7M${x(i) - 6} ${y(v) + 21}l6 7l6 -7` })); svg.append(g); });
    if (focus) $('.pt[tabindex="0"]', svg).focus();
    const [s, w] = js[cur], val = G + z[cur] * SD; box.dataset.s = s; $('.st', box).textContent = P.st[s]; $('.v', box).textContent = `${num(val)} ${P.gt}, ${P.z} = ${num(z[cur])}`;
    $('.wy', box).textContent = P.why[w] + (s === 'bad' && RULES.mislabel(val, z[cur], OTHER) ? ' ' + P.why.mis : ''); $('#trayh').textContent = fill(P.tray, { n: cur + 1 });
    const c = (k) => js.filter((q) => q[0] === k).length; $('#sum').textContent = fill(P.sum, { a: c('ok'), b: c('warn'), c: c('bad') });
  };
  const clamp = (v) => Math.max(-MAX + 0.1, Math.min(MAX - 0.1, v));
  const settle = () => { const k = bt.findIndex((b) => b.getAttribute('aria-pressed') === 'true'); if (k >= 0 && CASES[k].some((v, i) => Math.abs(v - z[i]) > 0.01)) bt[k].setAttribute('aria-pressed', 'false'); }; // случай прервали на полпути
  const move = (e) => { const r = svg.getBoundingClientRect(); z[cur] = clamp(MAX - (e.clientY - r.top - geo.T) / (geo.H - geo.T - geo.B) * 2 * MAX); bt.forEach((b) => b.setAttribute('aria-pressed', 'false')); paint(); };
  svg.addEventListener('pointerdown', (e) => { if (!geo) return; const r = svg.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; let b = -1, d = 30; z.forEach((v, i) => { const q = Math.hypot(geo.x(i) - px, (geo.y(v) - py) * 0.8); if (q < d) { d = q; b = i; } }); if (b < 0) return; stop(); settle(); hinted = true; cur = b; drag = true; svg.setPointerCapture(e.pointerId); if (e.pointerType !== 'touch') paint(); });
  svg.addEventListener('pointermove', (e) => { if (drag) move(e); }); for (const n of ['pointerup', 'pointercancel']) svg.addEventListener(n, () => { drag = false; });
  svg.addEventListener('touchstart', (e) => { if (drag) { e.preventDefault(); paint(); } }, { passive: false }); // палец на точке двигает точку, а не страницу; перерисовка только здесь, иначе узел под пальцем исчезает и страница уезжает
  svg.addEventListener('keydown', (e) => { const h = { ArrowRight: 1, ArrowLeft: -1 }[e.key], v = { ArrowUp: 0.2, ArrowDown: -0.2 }[e.key]; if (!h && !v) return; e.preventDefault(); stop(); settle(); hinted = true; if (h) cur = (cur + h + N) % N; else { z[cur] = clamp(z[cur] + v); bt.forEach((b) => b.setAttribute('aria-pressed', 'false')); } paint(); $('.pt[tabindex="0"]', svg).focus(); });
  bt.forEach((b, i) => b.addEventListener('click', () => { stop(); hinted = true; bt.forEach((q) => q.setAttribute('aria-pressed', String(q === b))); cur = FOCUS[i]; stop = tween([...z], CASES[i], (v) => { z = [...v]; paint(); }); }));
  new ResizeObserver(paint).observe(svg); window.__play = { get z() { return z; }, judge, CASES };
}

// ── Девять видов контроля
{
  const T = D.nine, svg = $('#nine'), tabs = $$('.kinds button'), sw = $$('#nsw button'), keys = ['fd', 'cb', 'rd', 'gr', 'crm', 'zb', 'ic', 'ec', 'uc'];
  const pairs = (seed, sp, bias, n = 42) => { const r = rand(seed); return Array.from({ length: n }, () => { const m = Math.exp(Math.log(0.6) + r.u() * Math.log(9)), e = r.g(); return [m * bias, Math.max(0.06, m * Math.exp(e * sp))]; }); };
  const spread = (p, q, k) => p.map(([a], i) => [a, i % k === 0 ? a * (i % (2 * k) ? 2.35 : 0.36) : q[i][1]]);
  const f0 = pairs(11, 0.17, 1), e0 = pairs(29, 0.07, 1), e1 = e0.map(([a, b]) => [a * 1.13, b * 0.985]);
  const hardOf = (seed, a, b) => { const r = rand(seed); return Array.from({ length: 40 }, () => Math.abs(r.g())).sort((p, q) => p - q).map((g) => Math.min(48, a * g + b * g * g)); };
  const comp = (fd, tl, pu) => [fd * fd - tl * tl, tl * tl - pu * pu, pu * pu].map((v) => v / (fd * fd) * 100);
  const LLD = 0.01, lld = (a) => a.map((v) => v * LLD), wob = (seed, n, f) => { const r = rand(seed); return Array.from({ length: n }, (_, i) => f(i, r)); };
  const blank = wob(5, 18, (_, r) => 0.5 + r.u() * 1.1), zero = wob(9, 20, (_, r) => 0.5 + r.u() * 0.9), c0 = wob(17, 24, (_, r) => Math.max(-1.8, Math.min(1.8, r.g() * 0.85)));
  const DATA = {
    fd: [f0.flat(), spread(f0, pairs(11, 0.33, 1), 5).flat()], cb: [blank, blank.map((v, i) => (i === 10 ? 7.4 : i === 11 ? 3.4 : v))],
    rd: [[...comp(27, 14, 8), 14], [...comp(33, 27, 8), 27]], gr: [[97], [88]], crm: [c0, c0.map((v, i) => (i < 9 ? v : i === 17 ? 3.5 : Math.min(2.8, v * 0.6 + 1.25)))],
    zb: [zero, zero.map((v, i) => v + Math.max(0, i - 5) ** 1.35 * 0.21)], ic: [hardOf(3, 4.4, 0.4), hardOf(3, 9.6, 3.2)], ec: [e0.flat(), e1.flat()],
    uc: [wob(31, 24, (i, r) => (i % 2 ? -(11 + r.u() * 9) : r.g() * 2.6)), wob(31, 24, (i, r) => (i % 2 ? r.g() * 2.6 : 11 + r.u() * 9))],
  };
  const duo = (v) => v.reduce((a, x, i) => (i % 2 ? a.at(-1).push(x) : a.push([x]), a), []);
  const metric = { fd: (v) => { const p = duo(v); return [Math.round(p.filter(([a, b]) => RULES.rpd(a, b) <= RULES.lim(a)).length / p.length * 100), (x) => x >= 90]; }, cb: (v) => [Math.max(...v), (x) => x <= 5, 1], rd: (v) => [v[3], (x) => x <= 20], gr: (v) => [v[0], (x) => x >= 95],
    crm: (v) => [v.filter((x) => Math.abs(x) > 3).length, (x) => x === 0], zb: (v) => [Math.max(...v), (x) => x <= 5, 1], ic: (v) => [Math.round(v.filter((x) => x <= 10).length / v.length * 100), (x) => x > 90], ec: (v) => [RULES.relSys(duo(v)), (x) => Math.abs(x) < 10, 1], uc: (v) => [duo(v).filter(([a, b]) => Math.abs(a) < Math.abs(b)).length, (x) => x >= 6] };
  let key = 'fd', bad = 0, now = DATA.fd[0], stop = () => {}, W = 0, H = 0;
  const lg = (v) => Math.log(v), A = { l: 46, r: 14, t: 14, b: 42 };
  const sx = (k) => A.l + k * (W - A.l - A.r), sy = (k) => H - A.b - k * (H - A.t - A.b);
  const label = (x, y) => [...(x ? [el('text', { class: 'ax', x: sx(0.5), y: H - 8, 'text-anchor': 'middle' }, x)] : []), ...(y ? [el('text', { class: 'ax', x: 14, y: sy(0.5), 'text-anchor': 'middle', transform: `rotate(-90 14 ${sy(0.5)})` }, y)] : [])];
  const scatter = (t, v, lim, color) => { const lo = 0.3, hi = 9, k = (q) => (lg(q) - lg(lo)) / (lg(hi) - lg(lo)), cl = (q) => Math.max(0, Math.min(1, q)), o = [el('rect', { class: 'fr', x: sx(0), y: sy(1), width: sx(1) - sx(0), height: sy(0) - sy(1) })];
    for (const q of [0.5, 1, 2, 5]) o.push(el('line', { class: 'gd', x1: sx(k(q)), x2: sx(k(q)), y1: sy(0), y2: sy(1) }), el('line', { class: 'gd', x1: sx(0), x2: sx(1), y1: sy(k(q)), y2: sy(k(q)) }), el('text', { x: sx(k(q)), y: sy(0) + 17, 'text-anchor': 'middle' }, num(q, q < 1 ? 1 : 0)), el('text', { x: A.l - 6, y: sy(k(q)) + 4, 'text-anchor': 'end' }, num(q, q < 1 ? 1 : 0)));
    o.push(el('line', { class: 'eq', x1: sx(0), y1: sy(0), x2: sx(1), y2: sy(1) })); if (lim) o.push(...lim(k, cl)); for (const [a, b] of duo(v)) o.push(el('circle', { class: color(a, b) ? 'dot bad' : 'dot', cx: sx(cl(k(a))), cy: sy(cl(k(b))), r: 5.2 })); return [...o, ...label(t.x, t.y)]; };
  const bars = (t, v, line) => { const mx = 8.4, k = (q) => Math.min(1, q / mx), bw = (sx(1) - sx(0)) / v.length, o = []; for (const [q, c] of [[3, 'l2'], [5, 'l3']]) o.push(el('line', { class: c, x1: sx(0), x2: sx(1), y1: sy(k(q)), y2: sy(k(q)) }), el('text', { class: 'g' + c, x: A.l - 6, y: sy(k(q)) + 4, 'text-anchor': 'end' }, `${q}×`)); o.push(el('text', { x: A.l - 6, y: sy(k(1)) + 4, 'text-anchor': 'end' }, 'LLD'));
    v.forEach((q, i) => { const c = q > 5 ? ' bad' : q > 3 ? ' warn' : '', x = sx(0) + bw * (i + 0.5); if (line) o.push(el('line', { class: 'stem' + c, x1: x, x2: x, y1: sy(0), y2: sy(k(q)) }), el('circle', { class: 'dot' + c, cx: x, cy: sy(k(q)), r: 5.5 })); else o.push(el('rect', { class: 'bar' + c, x: x - bw * 0.36, width: bw * 0.72, y: sy(k(q)), height: Math.max(1, sy(0) - sy(k(q))), rx: 3 })); if (!line && i === 10 && q > 5) o.push(el('text', { class: 'nt', x, y: sy(k(q)) - 9, 'text-anchor': 'middle' }, t.rich)); }); o.push(el('line', { class: 'ba', x1: sx(0), x2: sx(1), y1: sy(0), y2: sy(0) })); return [...o, ...label(t.x)]; };
  const grains = (() => { const r = rand(77); return Array.from({ length: 100 }, (_, i) => ({ x: (i * 0.6180339) % 1, y: r.u(), s: 2.2 + r.u() * 2.2, a: r.u() * 6.28 })); })();
  const DRAW = {
    fd: (v) => scatter(T.fd, v, (k, cl) => { const o = []; for (const s of [1, -1]) { const p = []; for (let q = 0.3; q <= 9; q *= 1.03) { const e = RULES.lim(q) / 200, b = s > 0 ? q * (1 + e) / (1 - e) : q * (1 - e) / (1 + e); p.push(`${sx(k(q))},${sy(cl(k(b)))}`); } o.push(el('polyline', { class: 'l3', points: p.join(' ') })); } return o; }, (a, b) => RULES.rpd(a, b) > RULES.lim(a)),
    ec: (v) => { const s = Math.abs(RULES.relSys(duo(v))) >= 10, p = duo(v), f = Math.exp(p.reduce((q, [a, b]) => q + lg(b / a), 0) / p.length); return scatter(T.ec, v, (k, cl) => [el('line', { class: s ? 'l3 so' : 'tl so', x1: sx(cl(k(0.3 / f))), y1: sy(cl(k(0.3))), x2: sx(1), y2: sy(cl(k(9 * f))) })], () => s); },
    cb: (v) => bars(T.cb, v), zb: (v) => bars(T.zb, v, 1),
    rd: (v) => { const o = [], cs = ['s1', 's2', 's3'], h = Math.min(120, (H - A.t - A.b) * 0.42), y = A.t + (H - A.t - A.b - h) / 2; let x = 14; const w = W - 28; for (let i = 0; i < 3; i++) { const q = v[i] / 100 * w; o.push(el('rect', { class: cs[i] + (i === 1 && v[1] > 50 ? ' hot' : ''), x: x + 1.5, y, width: Math.max(0, q - 3), height: h, rx: 6 })); const t = el('text', { class: 'sg', x: x + q / 2, y: i === 2 ? y + h + 24 : y - 12, 'text-anchor': i === 2 ? 'end' : 'middle' }, T.rd.st[i]); if (i === 2) t.setAttribute('x', W - 14); o.push(t); if (q > 44) o.push(el('text', { class: 'pc', x: x + q / 2, y: y + h / 2 + 9, 'text-anchor': 'middle' }, Math.round(v[i]))); x += q; } return [...o, ...label(T.rd.x)]; },
    gr: (v) => { const m = H * 0.46, o = [], stay = 100 - v[0], c = W / 2, w = Math.min(W - 40, 460), l = c - w / 2; for (let x = l; x <= l + w; x += 13) o.push(el('circle', { class: 'me', cx: x, cy: m, r: 2.6 })); o.push(el('text', { class: 'ax', x: c, y: H - 8, 'text-anchor': 'middle' }, T.gr.x));
      grains.forEach((g, i) => { const k = Math.max(0, Math.min(1, stay - i)); const r = g.s + k * 6, up = m - 14 - g.y * m * 0.55, dn = H - 38 - (g.y ** 1.5) * H * 0.26, y = dn + (up - dn) * k, x = l + 12 + g.x * (w - 24); const p = []; for (let j = 0; j < 6; j++) { const a = g.a + j * 1.047, q = r * (0.8 + 0.25 * Math.sin(g.a * 3 + j * 2.1)); p.push(`${x + Math.cos(a) * q},${y + Math.sin(a) * q}`); } o.push(el('polygon', { class: k > 0.5 ? 'gn bad' : 'gn', points: p.join(' ') })); }); return o; },
    crm: (v) => { const k = (q) => (q + 4.4) / 8.8, o = [el('rect', { class: 'zg', x: sx(0), width: sx(1) - sx(0), y: sy(k(2)), height: sy(k(-2)) - sy(k(2)) })], x = (i) => sx(0) + 8 + i * (sx(1) - sx(0) - 16) / (v.length - 1); for (const [q, c, t] of [[3, 'l3', '+3SD'], [2, 'l2', '+2SD'], [0, 'l0', '0'], [-2, 'l2', '−2SD'], [-3, 'l3', '−3SD']]) o.push(el('line', { class: c, x1: sx(0), x2: sx(1), y1: sy(k(q)), y2: sy(k(q)) }), el('text', { x: A.l - 5, y: sy(k(q)) + 4, 'text-anchor': 'end' }, t)); o.push(el('polyline', { class: 'tr', points: v.map((q, i) => `${x(i)},${sy(k(q))}`).join(' ') })); v.forEach((q, i) => o.push(el('circle', { class: Math.abs(q) > 3 ? 'dot bad' : Math.abs(q) > 2 ? 'dot warn' : 'dot', cx: x(i), cy: sy(k(q)), r: 5.5 }))); return [...o, ...label(T.crm.x)]; },
    ic: (v) => { const k = (q) => q / 50, n = v.length, o = []; for (const q of [10, 20, 30, 40]) o.push(el('text', { x: A.l - 6, y: sy(k(q)) + 4, 'text-anchor': 'end' }, q), el('line', { class: q === 10 ? 'l3' : 'gd', x1: sx(0), x2: sx(1), y1: sy(k(q)), y2: sy(k(q)) })); for (const q of [25, 50, 75, 90]) o.push(el('text', { x: sx(q / 100), y: sy(0) + 17, 'text-anchor': 'middle' }, q)); o.push(el('line', { class: 'l2', x1: sx(0.9), x2: sx(0.9), y1: sy(0), y2: sy(1) }), el('line', { class: 'ba', x1: sx(0), x2: sx(1), y1: sy(0), y2: sy(0) }), el('polyline', { class: 'cv', points: v.map((q, i) => `${sx((i + 1) / n)},${sy(k(q))}`).join(' ') })); v.forEach((q, i) => o.push(el('circle', { class: q > 10 ? 'dot bad' : 'dot', cx: sx((i + 1) / n), cy: sy(k(q)), r: 4 }))); return [...o, ...label(T.ic.x, T.ic.y)]; },
    uc: (v) => { const k = (q) => (q + 24) / 48, p = duo(v), o = [el('line', { class: 'l0 so', x1: sx(0), x2: sx(1), y1: sy(k(0)), y2: sy(k(0)) })]; for (const q of [-20, -10, 10, 20]) o.push(el('line', { class: 'gd', x1: sx(0), x2: sx(1), y1: sy(k(q)), y2: sy(k(q)) }), el('text', { x: A.l - 6, y: sy(k(q)) + 4, 'text-anchor': 'end' }, `${q > 0 ? '+' : '−'}${Math.abs(q)}`)); p.forEach(([a, b], i) => { const x = sx((i + 0.5) / p.length); o.push(el('line', { class: 'stem', x1: x, x2: x, y1: sy(k(a)), y2: sy(k(b)) }), el('circle', { class: 'dot b1', cx: x, cy: sy(k(a)), r: 6.5 }), el('rect', { class: 'dot b2', x: x - 5.5, y: sy(k(b)) - 5.5, width: 11, height: 11, rx: 2 }), el('path', { class: 'b3', d: `M${x - 9} ${sy(k(0))}h18` })); }); let x = sx(0); T.uc.leg.forEach((t, i) => { o.push(i === 0 ? el('circle', { class: 'dot b1', cx: x + 7, cy: 9, r: 6 }) : i === 1 ? el('rect', { class: 'dot b2', x: x + 2, y: 4, width: 10, height: 10, rx: 2 }) : el('path', { class: 'b3', d: `M${x} 9h14` }), el('text', { x: x + 19, y: 14 }, t)); x += 30 + t.length * 8.2; }); return [...o, ...label(T.uc.x)]; },
  };
  const paint = (v) => { now = v; if (W < 100) return; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.replaceChildren(...DRAW[key](v)); const [m, ok, d] = metric[key](v), g = ok(m); $('#nm').textContent = fill(T[key].m, { v: num(m, d || 0) }); $('#nbox').dataset.s = g ? 'ok' : 'bad'; };
  const texts = () => { const t = T[key], b = tabs[keys.indexOf(key)]; $('#nh').textContent = b.textContent; $('#nw').textContent = bad ? t.bad : t.ok; $('#nf').textContent = b.dataset.f; $('#nb').textContent = b.dataset.b; sw.forEach((q, i) => { q.textContent = (t.sw || [T.ok, T.bad])[i]; q.setAttribute('aria-pressed', String(i === bad)); }); svg.setAttribute('aria-label', `${b.textContent}. ${t.sw ? t.sw[bad] : bad ? T.bad : T.ok}`); };
  const go = () => { stop(); texts(); stop = tween([...now], DATA[key][bad], paint, 800); };
  const pick = (i, f) => { stop(); key = keys[i]; bad = 0; tabs.forEach((b, j) => { b.setAttribute('aria-selected', String(i === j)); b.tabIndex = i === j ? 0 : -1; }); if (f) tabs[i].focus(); now = DATA[key][0]; texts(); paint(now); if (innerWidth < 900 && !f) $('#nbox').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); };
  tabs.forEach((b, i) => { b.addEventListener('click', () => pick(i)); b.addEventListener('keydown', (e) => { const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); pick((i + k + 9) % 9, true); } }); });
  sw.forEach((b, i) => b.addEventListener('click', () => { bad = i; go(); }));
  new ResizeObserver(() => { W = svg.clientWidth; H = svg.clientHeight; paint(now); }).observe(svg); texts();
  window.__nine = { DATA, metric, keys };
}

// ── Кому и что это даёт
{
  const tabs = $$('.who button'), pan = $$('.who-p'); const pick = (i, f) => { tabs.forEach((b, j) => { b.setAttribute('aria-selected', String(i === j)); b.tabIndex = i === j ? 0 : -1; pan[j].hidden = i !== j; }); if (f) tabs[i].focus(); };
  tabs.forEach((b, i) => { b.addEventListener('click', () => pick(i)); b.addEventListener('keydown', (e) => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); pick((i + k + tabs.length) % tabs.length, true); } }); }); pick(0);
}

// ── Путь пробы: проба идёт вниз по скважине, снимок меняется вместе с шагом
{
  const box = $('.path'), li = $$('.path li'), figs = $$('.path .pin figure'), core = $('.core'), pin = $('.core b'); let raf = 0;
  const upd = () => { raf = 0; const r = core.getBoundingClientRect(), mid = innerHeight * 0.5, k = Math.max(0, Math.min(1, (mid - r.top) / r.height)); pin.style.transform = `translateY(${k * r.height}px)`; core.style.setProperty('--k', k); let on = 0; li.forEach((e, i) => { if (e.getBoundingClientRect().top < mid) on = i; }); for (const a of [li, figs]) a.forEach((e, i) => e.classList.toggle('on', i === on)); };
  const ask = () => { raf ||= requestAnimationFrame(upd); }; new IntersectionObserver(([e]) => { if (e.isIntersecting) { addEventListener('scroll', ask, { passive: true }); upd(); } else removeEventListener('scroll', ask); }, { rootMargin: '200px' }).observe(box); addEventListener('resize', ask); upd();
}
}
// Ролик без звука сам начинается на компьютере, когда виден; на телефоне и при запрете движения ждёт нажатия
{
  const v = document.querySelector('.film video');
  if (v && matchMedia('(min-width:960px) and (prefers-reduced-motion:no-preference)').matches && !navigator.connection?.saveData) { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); v.play().catch(() => {}); } }, { threshold: 0.6 }); o.observe(v); }
}

{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const D = JSON.parse($('#data').textContent);
document.documentElement.classList.add('js');

// Снимки крупно
const dlg = $('#zoom'), big = $('img', dlg);
$$('.shot button').forEach((b) => b.addEventListener('click', () => { const i = $('img', b); big.src = i.getAttribute('src'); big.alt = i.alt; dlg.showModal(); }));
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

// Меню на телефоне закрывается после выбора
const menu = $('.burger');
$$('a', menu).forEach((a) => a.addEventListener('click', () => { menu.open = false; }));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') menu.open = false; });
document.addEventListener('click', (e) => { if (!menu.contains(e.target)) menu.open = false; });

// Заявка: текст собирается в браузере, ничего не отправляется
const F = D.form, form = $('#req'), out = $('#reqtext'), sayf = $('#reqsay');
const ids = ['name', 'org', 'role', 'back', 'vol', 'msg'], must = ['name', 'org', 'back'];
const text = () => [F.hello, '', ...ids.map((k, i) => { const v = form.elements[k].value.trim(); return v ? `${F.labels[i]}: ${v}` : null; }).filter(Boolean)].join('\n').trim();
const upd = () => { out.textContent = text(); };
form.addEventListener('input', (e) => { upd(); sayf.textContent = ''; if (e.target.value.trim()) mark(e.target, false); });
function mark(i, bad) { i.setAttribute('aria-invalid', bad); const s = $(`#${i.id}-e`); if (s) s.textContent = bad ? F.need : ''; }
const valid = () => { let first = null; for (const k of must) { const i = form.elements[k], bad = !i.value.trim(); mark(i, bad); if (bad) first ||= i; } first?.focus(); return !first; };
const tell = (t, bad) => { sayf.textContent = t; sayf.classList.toggle('bad', !!bad); };
form.addEventListener('submit', async (e) => { e.preventDefault(); if (!valid()) return; try { await navigator.clipboard.writeText(text()); tell(F.copied); } catch { const r = document.createRange(); r.selectNodeContents(out); getSelection().removeAllRanges(); getSelection().addRange(r); let ok = false; try { ok = document.execCommand('copy'); } catch { /* */ } tell(ok ? F.copied : F.fail, !ok); } });
const share = $('#share'); if (navigator.share) { share.hidden = false; share.addEventListener('click', async () => { if (!valid()) return; try { await navigator.share({ title: F.subj, text: text() }); } catch { /* отменено */ } }); }
$('#mail')?.addEventListener('click', () => { if (valid()) location.href = `mailto:${D.contact}?subject=${encodeURIComponent(F.subj)}&body=${encodeURIComponent(text())}`; });
$('#wa')?.addEventListener('click', () => { if (valid()) location.href = `https://wa.me/${D.wa}?text=${encodeURIComponent(text())}`; });
upd();
}
