{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const D = JSON.parse($('#data').textContent), L = document.documentElement.lang, NS = 'http://www.w3.org/2000/svg';
const num = (x, k) => { const t = x.toFixed(k).replace('-', '−'); return L === 'en' ? t : t.replace('.', ','); };
const day = (s) => { const [y, m, d] = s.split('-'); return L === 'en' ? `${+d} Nov` : `${d}.${m}`; };
document.documentElement.classList.add('js');

// Контрольная карта на первом экране: данные демо-базы, те же правила, что в программе
const svg = $('#card'), read = $('#read'), H = D.hero, C = D.chart;
const pts = H.p.map(([d, v]) => { const z = (v - H.g) / H.sd, a = Math.abs(Number(z.toPrecision(12))); return { d, v, z, s: a > 3 ? 'bad' : a > 2 ? 'warn' : 'ok' }; });
let cur = pts.findIndex((p) => p.s === 'bad' && Math.abs(p.z) < 4);
const say = (i) => { const p = pts[i]; read.dataset.s = p.s; read.replaceChildren(Object.assign(document.createElement('b'), { textContent: `${day(p.d)}: ${num(p.v, 2)} ${C.gt}, ${C.z} = ${num(p.z, 2)}` }), C[p.s]); };
const el = (n, a, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };
function draw() {
  const W = svg.clientWidth, Hh = svg.clientHeight; if (W < 120) return; // меньше ширины подписей: рисовать негде, размер ещё не готов
  svg.setAttribute('viewBox', `0 0 ${W} ${Hh}`); const keep = svg.contains(document.activeElement); svg.replaceChildren();
  const small = W < 640, R = small ? 62 : 132, T = 14, B = 30, max = 4.6;
  const y = (z) => T + (max - z) / (2 * max) * (Hh - T - B), x = (i) => 14 + i * (W - R - 28) / (pts.length - 1);
  svg.append(el('rect', { class: 'z', x: 0, width: W - R + 8, y: y(2), height: y(-2) - y(2) }));
  for (const [z, c, t] of [[3, 'l3', '+3SD'], [2, 'l2', '+2SD'], [0, 'l0', small ? num(H.g, 2) : `${C.cert} ${num(H.g, 2)}`], [-2, 'l2', '−2SD'], [-3, 'l3', '−3SD']]) {
    svg.append(el('line', { class: c, x1: 0, x2: W - R + 8, y1: y(z), y2: y(z) }), el('text', { class: 't' + c[1], x: W - R + 14, y: y(z) + 5 }, t));
  }
  svg.append(el('polyline', { class: 'tr', points: pts.map((p, i) => `${x(i)},${y(p.z)}`).join(' ') }));
  pts.forEach((p, i) => { if (i % (small ? 6 : 3) === 0) svg.append(el('text', { x: x(i), y: Hh - 6, 'text-anchor': i ? 'middle' : 'start' }, day(p.d))); });
  pts.forEach((p, i) => {
    const g = el('g', { class: 'pt', 'data-s': p.s, role: 'button', tabindex: i === cur ? 0 : -1, 'aria-pressed': i === cur, 'aria-label': `${C.pt} ${day(p.d)}: ${num(p.v, 2)} ${C.gt}` });
    const at = { cx: x(i), cy: y(p.z) };
    g.append(el('circle', { class: 'h', ...at, r: Math.min(22, Math.max(12, (W - R) / pts.length / 2)) }), el('circle', { class: 'r', ...at, r: 11 }), el('circle', { class: 'd', ...at, r: p.s === 'ok' ? 4.5 : 6 }));
    g.addEventListener('click', () => pick(i)); svg.append(g);
  });
  if (keep) $('.pt[aria-pressed=true]', svg).focus();
}
function pick(i, focus) { cur = i; say(i); $$('.pt', svg).forEach((g, k) => { g.setAttribute('aria-pressed', k === i); g.setAttribute('tabindex', k === i ? 0 : -1); if (focus && k === i) g.focus(); }); }
svg.addEventListener('keydown', (e) => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); pick((cur + k + pts.length) % pts.length, true); } });
say(cur); const sizer = new ResizeObserver(draw); sizer.observe(svg);

// Путь пробы: на широком экране открыт один шаг
const steps = $$('.path li');
const open = (li) => steps.forEach((x) => { const on = x === li; x.classList.toggle('on', on); $('h3 button', x).setAttribute('aria-expanded', on); });
steps.forEach((li) => $('h3 button', li).addEventListener('click', () => open(li))); open(steps[0]);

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
$('#mail').addEventListener('click', () => { if (valid()) location.href = `mailto:${D.contact || ''}?subject=${encodeURIComponent(F.subj)}&body=${encodeURIComponent(text())}`; });
upd();
}
