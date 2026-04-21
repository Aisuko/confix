'use strict';
/* CoCHI project page. Every number labelled "paper" comes from arXiv:2610.34994.
   Head grids, dots and reliability bins are illustrative toys. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const fmt = (x, d = 4) => x.toFixed(d);
const MODELS = ['Gemma-2-9B', 'LLaMA-3.1-8B', 'Mistral-7B'];
const DATASETS = ['MMLU', 'MedMCQA', 'OpenBookQA', 'MedQA-USMLE', 'SciQ'];
const METHODS = ['TS', 'ITI', 'Therm.', 'ATS', 'CoCHI'];
const METRIC_NAMES = ['Accuracy', 'ECE', 'NLL', 'Brier'];

/* ---------- theme, nav, toast, copy, lightbox, count-up ---------- */
$('#theme').addEventListener('click', () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('cochi-theme', t); } catch (e) {}
  drawField(); drawRel();
});
const navObs = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) $$('.nav-links a').forEach(a => a.classList.toggle('active', a.hash === '#' + e.target.id));
}), { rootMargin: '-20% 0px -65% 0px' });
$$('main section[id]').forEach(s => navObs.observe(s));

let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('visible'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('visible'), 2200); }
$('#copy-bib').addEventListener('click', async () => {
  const text = $('#bibtex').textContent;
  try { await navigator.clipboard.writeText(text); toast('Citation copied'); }
  catch (e) { const r = document.createRange(); r.selectNodeContents($('#bibtex')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Selected: press ⌘C / Ctrl+C'); }
});
const lb = $('#lightbox');
$('#fig1-open').addEventListener('click', () => lb.showModal ? lb.showModal() : window.open('img/framework.png'));
$('#lightbox-close').addEventListener('click', () => lb.close());
lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });

const countObs = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; countObs.unobserve(e.target);
  const el = e.target, end = +el.dataset.count; if (reduced) return;
  const t0 = performance.now(); const tick = now => { const p = Math.min(1, (now - t0) / 900); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(tick); };
  el.textContent = '0'; requestAnimationFrame(tick);
}), { threshold: .6 });
$$('[data-count]').forEach(el => countObs.observe(el));

/* ---------- HERO: confidence field ---------- */
const field = $('#field'), fctx = field.getContext('2d');
const fr = rng(7);
const fieldPts = Array.from({ length: 110 }, (_, i) => {
  const correct = fr() < .62;
  // overconfident toy model: many errors sit at high confidence
  let c = correct ? .35 + .65 * Math.pow(fr(), .55) : .3 + .7 * Math.pow(fr(), .7);
  c = Math.min(.995, c);
  // CoCHI effect (toy): errors above threshold lose confidence; correct-high barely move
  let c2 = c;
  if (!correct && c >= .5) c2 = .3 + (c - .5) * .5 + fr() * .08;
  else if (correct && c < .5) c2 = c + .04 + fr() * .05;
  return { correct, c, c2, jit: fr(), cur: c };
});
let fieldOn = false, fieldAnim = null;
function drawField() {
  const dpr = Math.min(devicePixelRatio || 1, 2), w = field.clientWidth, h = field.clientHeight;
  if (field.width !== w * dpr) { field.width = w * dpr; field.height = h * dpr; }
  fctx.setTransform(dpr, 0, 0, dpr, 0, 0); fctx.clearRect(0, 0, w, h);
  const L = 34, R = w - 12, x = c => L + (c - .25) / .75 * (R - L);
  const lanes = [{ y0: 22, y1: h / 2 - 16, lab: 'correct' }, { y0: h / 2 + 4, y1: h - 40, lab: 'wrong' }];
  // threshold region
  fctx.fillStyle = css('--wrong-soft'); fctx.globalAlpha = .55; fctx.fillRect(x(.5), lanes[1].y0, R - x(.5), lanes[1].y1 - lanes[1].y0); fctx.globalAlpha = 1;
  fctx.strokeStyle = css('--line'); fctx.lineWidth = 1;
  lanes.forEach(l => { fctx.strokeRect(L, l.y0, R - L, l.y1 - l.y0); });
  fctx.setLineDash([4, 4]); fctx.strokeStyle = css('--ink'); fctx.globalAlpha = .5;
  fctx.beginPath(); fctx.moveTo(x(.5), 14); fctx.lineTo(x(.5), h - 34); fctx.stroke(); fctx.setLineDash([]); fctx.globalAlpha = 1;
  fctx.fillStyle = css('--dim'); fctx.font = '11px JetBrains Mono, monospace';
  fctx.save(); lanes.forEach(l => { fctx.save(); fctx.translate(14, (l.y0 + l.y1) / 2); fctx.rotate(-Math.PI / 2); fctx.textAlign = 'center'; fctx.fillText(l.lab, 0, 0); fctx.restore(); }); fctx.restore();
  fctx.textAlign = 'center';
  [.25, .5, .75, 1].forEach(v => fctx.fillText(v.toFixed(2), x(v), h - 20));
  fctx.fillText('confidence c(x) →', (L + R) / 2, h - 4);
  fctx.textAlign = 'left'; fctx.fillText('τc = 0.5', x(.5) + 5, 12);
  let wh = 0;
  fieldPts.forEach(p => {
    const l = lanes[p.correct ? 0 : 1], y = l.y0 + 8 + p.jit * (l.y1 - l.y0 - 16);
    const isWH = !p.correct && p.cur >= .5; if (isWH) wh++;
    fctx.beginPath(); fctx.arc(x(p.cur), y, 4.2, 0, 7);
    fctx.fillStyle = p.correct ? css('--right') : isWH ? css('--wrong') : css('--dim');
    fctx.globalAlpha = p.correct || isWH ? .9 : .55; fctx.fill(); fctx.globalAlpha = 1;
  });
  fctx.fillStyle = css('--wrong'); fctx.textAlign = 'right'; fctx.font = '600 12px Inter, sans-serif';
  fctx.fillText(`wrong_high: ${wh}`, R - 6, lanes[1].y0 + 16);
}
function animateField(on) {
  fieldOn = on; cancelAnimationFrame(fieldAnim);
  const from = fieldPts.map(p => p.cur), t0 = performance.now(), D = reduced ? 1 : 1100;
  const step = now => { const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
    fieldPts.forEach((p, i) => { p.cur = from[i] + ((on ? p.c2 : p.c) - from[i]) * e; }); drawField();
    if (k < 1) fieldAnim = requestAnimationFrame(step); };
  fieldAnim = requestAnimationFrame(step);
}
$('#hero-toggle').addEventListener('click', e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); animateField(on); });
addEventListener('resize', () => { drawField(); });

/* ---------- DEMO 1: calibration-class sorter ---------- */
const TAUS = [0.2, 0.3, 0.4, 0.5, 0.7, 0.9];
const TABLE3 = { // paper Table 3 (LLaMA-3.1-8B, MMLU)
  0.2: [[.5933, .0217], [.0555, .0096], [.5385, .0075], [.1808, .0032]],
  0.3: [[.6060, .0059], [.0643, .0102], [.5319, .0043], [.1781, .0017]],
  0.4: [[.5860, .0118], [.0665, .0108], [.5276, .0058], [.1761, .0025]],
  0.5: [[.6120, .0626], [.0490, .0089], [.5168, .0236], [.1743, .0008]],
  0.7: [[.5873, .0377], [.0705, .0099], [.5548, .0212], [.1873, .0083]],
  0.9: [[.5933, .0081], [.0696, .0277], [.5255, .0059], [.1748, .0022]],
};
const sr = rng(42);
const sortPts = Array.from({ length: 120 }, () => { const conf = .26 + .73 * Math.pow(sr(), .6); return { conf, correct: sr() < conf * .78, rx: sr(), ry: sr() }; });
const dotsEl = $('#sorter-dots');
sortPts.forEach(p => { p.el = document.createElement('i'); dotsEl.append(p.el); });
(function buildTauTable() {
  const best = [0, 1, 2, 3].map(i => (i ? Math.min : Math.max)(...TAUS.map(t => TABLE3[t][i][0])));
  $('#tau-table tbody').innerHTML = TAUS.map(t => `<tr data-t="${t}"><th>${t}</th>${TABLE3[t].map((v, i) => `<td class="${v[0] === best[i] ? 'best' : ''}">${fmt(v[0])}</td>`).join('')}</tr>`).join('');
})();
function renderSorter() {
  const tau = TAUS[+$('#tau').value]; $('#tau-out').textContent = tau;
  const counts = { correct_low: 0, correct_high: 0, wrong_low: 0, wrong_high: 0 };
  sortPts.forEach(p => {
    const hi = p.conf >= tau, cls = `${p.correct ? 'correct' : 'wrong'}_${hi ? 'high' : 'low'}`; counts[cls]++;
    const col = hi ? 1 : 0, row = p.correct ? 0 : 1;
    p.el.style.left = `calc(${col * 50}% + ${col ? 3 : 0}px + (50% - 3px) * ${(.1 + p.rx * .8).toFixed(3)})`;
    p.el.style.top = `calc(${row * 50}% + ${row ? 3 : 0}px + (50% - 3px) * ${(.3 + p.ry * .55).toFixed(3)})`;
    p.el.className = p.correct ? 'c' : hi ? 'wh' : 'w';
  });
  Object.entries(counts).forEach(([k, v]) => { $(`[data-n="${k}"]`).textContent = v; });
  $$('#tau-table tbody tr').forEach(tr => tr.classList.toggle('sel', +tr.dataset.t === tau));
  const notes = {
    0.2: 'At a low threshold almost every error counts as "confident". Calibration is fine, but accuracy dips slightly.',
    0.5: 'The paper\'s choice: lowest ECE (0.0490) with competitive accuracy, NLL and Brier.',
    0.7: 'High thresholds leave only a few wrong_high examples, and ECE and NLL get noticeably worse.',
    0.9: 'High thresholds leave only a few wrong_high examples, and ECE and NLL get noticeably worse.',
  };
  $('#tau-note').textContent = notes[tau] || 'Results stay fairly stable across thresholds, so CoCHI isn\'t highly sensitive to τc.';
}
$('#tau').addEventListener('input', renderSorter);
renderSorter();

/* ---------- DEMO 2: protected-mask builder (toy 8x12 grid) ---------- */
const LAYERS = 8, HEADS = 12, br = rng(2026);
function gate(kind) { // returns [nec, suf]
  const hi = () => .55 + br() * .44, lo = () => .02 + br() * .4;
  if (kind === 'fac') return [hi(), hi()];
  if (kind === 'int') return [lo(), hi()];
  return br() < .5 ? [lo(), lo()] : [hi(), lo()];
}
const role = ([n, s]) => n >= .5 && s >= .5 ? 'facilitating' : n < .5 && s >= .5 ? 'interfering' : 'irrelevant';
const heads = [];
for (let l = 0; l < LAYERS; l++) for (let h = 0; h < HEADS; h++) {
  const u = br(), v = br();
  const wk = u < .14 ? 'fac' : u < .45 ? 'int' : 'irr';
  const ck = v < .62 ? 'fac' : v < .8 ? 'int' : 'irr';
  const W = gate(wk), C = gate(ck);
  heads.push({ l, h, W, C, rw: role(W), rc: role(C) });
}
heads.forEach(x => {
  x.err = x.rw === 'facilitating';
  x.guard = x.rc === 'facilitating';
  x.noise = !x.guard;
  x.inUnion = (x.err || x.noise);
  const sc = x.err && !x.noise ? x.W : x.C; // score source: class that put it in the union
  x.r = Math.max(Math.abs(sc[0]), Math.abs(sc[1]));
  // ranking penalty for heads that also support correct_high (guard)
  x.score = x.inUnion ? (x.guard ? x.r - 5 * x.C[0] : x.r) : -Infinity;
});
const ranked = heads.filter(x => x.inUnion).sort((a, b) => b.score - a.score || a.l - b.l || a.h - b.h);
ranked.forEach((x, i) => { x.rank = i + 1; });
const grid = $('#headgrid');
heads.forEach(x => {
  const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `Layer ${x.l}, head ${x.h}`);
  b.addEventListener('mouseenter', () => inspect(x)); b.addEventListener('focus', () => inspect(x)); b.addEventListener('click', () => inspect(x));
  x.el = b; grid.append(b);
});
let step = 0;
const STEP_TEXT = [
  '<b>Causal head gating on <span class="c-wrong">wrong_high</span>.</b> Gates are fitted to reproduce the model\'s own confident-but-wrong answers. Heads with s<sup>nec</sup> ≥ 0.5 and s<sup>suf</sup> ≥ 0.5 are <b class="c-wrong">facilitating</b>: they help produce confident errors. Together they form H<sub>err</sub>.',
  '<b>Causal head gating on <span class="c-right">correct_high</span>.</b> The same procedure on confident correct answers. <b class="c-guard">Facilitating</b> heads support reliable answers. The <b class="c-noise">non-facilitating</b> ones (interfering or irrelevant) don\'t, and may add noise to confidence. They form H<sub>noise</sub>.',
  '<b>Canonical union.</b> The candidate set is H<sub>err</sub> ∪ H<sub>noise</sub>. Heads that also facilitate correct_high get a strong ranking <b class="c-guard">penalty</b> (🔒), so confident correct answers stay protected.',
  '<b>Rank and keep the top-k.</b> Candidates are ranked by r(h) = max(|s<sup>nec</sup>|, |s<sup>suf</sup>|), and only the k most influential heads are kept. Drag k to see the mask grow. The paper selects k = 8–10 per model.',
  '<b>Intervene.</b> g<sub>h</sub> = 0 for the selected heads and 1 for all others. One global mask is applied to every test input: no labels, no weight updates, zero extra compute. The crossed-out heads can even be pruned.',
];
const LEGENDS = [
  '<span><i class="sw" style="background:var(--wrong)"></i> facilitating (H<sub>err</sub>)</span><span><i class="sw" style="background:repeating-linear-gradient(45deg,var(--bg2) 0 3px,var(--line) 3px 5px)"></i> interfering</span><span><i class="sw" style="opacity:.5"></i> irrelevant</span>',
  '<span><i class="sw" style="background:var(--guard)"></i> facilitating</span><span><i class="sw" style="background:var(--noise-soft);border-color:var(--noise)"></i> non-facilitating (H<sub>noise</sub>)</span>',
  '<span><i class="sw" style="background:var(--wrong-soft);border:2px solid var(--wrong)"></i> H<sub>err</sub></span><span><i class="sw" style="background:var(--noise-soft);border:2px solid var(--noise)"></i> H<sub>noise</sub></span><span><i class="sw" style="background:var(--guard-soft);border:2px dashed var(--guard)"></i> guarded</span>',
  '<span><i class="sw" style="background:var(--ink)"></i> in top-k (number = rank)</span><span><i class="sw" style="opacity:.3"></i> not selected</span>',
  '<span><i class="sw" style="border:2px solid var(--wrong)"></i> g<sub>h</sub> = 0 (masked)</span><span><i class="sw"></i> g<sub>h</sub> = 1 (unchanged)</span>',
];
function renderBuilder() {
  const k = +$('#k').value; $('#k-out').textContent = k;
  $$('.stepper button').forEach(b => b.setAttribute('aria-selected', +b.dataset.step === step));
  $('#step-text').innerHTML = STEP_TEXT[step]; $('#builder-legend').innerHTML = LEGENDS[step];
  $('#k-wrap').hidden = step < 3;
  heads.forEach(x => {
    let c = '', t = '';
    if (step === 0) c = x.rw === 'facilitating' ? 'r-fac-w' : x.rw === 'interfering' ? 'r-int' : 'r-irr';
    else if (step === 1) c = x.guard ? 'r-fac-c' : 'r-non-c';
    else if (step === 2) c = x.guard ? (x.err ? 'u-guard' : 'dimmed') : x.err ? 'u-err' : 'u-noise';
    else if (step === 3) { if (x.rank <= k) { c = 'top'; t = x.rank; } else c = 'dimmed'; }
    else c = x.rank <= k ? 'off' : '';
    x.el.className = c; x.el.textContent = t;
  });
}
$$('.stepper button').forEach(b => b.addEventListener('click', () => { step = +b.dataset.step; renderBuilder(); }));
$('#k').addEventListener('input', renderBuilder);
function inspect(x) {
  const k = +$('#k').value, rc = { facilitating: 'c-wrong', interfering: '', irrelevant: 'dim' };
  const status = x.rank && x.rank <= k ? `<span class="badge c-wrong">masked (rank ${x.rank})</span>` : x.rank ? `<span class="badge">candidate, rank ${x.rank}</span>` : '<span class="badge c-guard">kept</span>';
  $('#inspector').innerHTML = `<p><b class="mono">L${x.l}.H${x.h}</b> ${status}${x.err ? '<span class="badge c-wrong">H_err</span>' : ''}${x.noise ? '<span class="badge c-noise">H_noise</span>' : ''}${x.guard ? '<span class="badge c-guard">guards correct_high</span>' : ''}</p>
  <table><tr><th></th><th>s_nec</th><th>s_suf</th><th>role</th></tr>
  <tr><td>wrong_high</td><td>${fmt(x.W[0], 2)}</td><td>${fmt(x.W[1], 2)}</td><td class="${rc[x.rw]}">${x.rw}</td></tr>
  <tr><td>correct_high</td><td>${fmt(x.C[0], 2)}</td><td>${fmt(x.C[1], 2)}</td><td>${x.rc}</td></tr></table>
  ${x.inUnion ? `<p class="dim small" style="margin-top:6px">r(h) = ${fmt(x.r, 2)}${x.guard ? ' · penalised for supporting correct_high' : ''}</p>` : ''}`;
}
renderBuilder();

/* ---------- DEMO 3: reliability diagram ---------- */
const BINS = 10;
const relBefore = [ // toy: [fraction of samples, mean conf, accuracy]
  [.02, .27, .30], [.04, .35, .36], [.06, .45, .41], [.08, .55, .45], [.1, .65, .50],
  [.12, .75, .56], [.14, .85, .62], [.16, .93, .68], [.18, .97, .74], [.1, .99, .80]];
const relAfter = [
  [.04, .26, .27], [.07, .35, .34], [.1, .45, .44], [.12, .55, .53], [.14, .65, .61],
  [.14, .75, .70], [.13, .85, .79], [.11, .93, .86], [.09, .96, .90], [.06, .99, .94]];
const ece = bins => bins.reduce((s, [w, c, a]) => s + w * Math.abs(a - c), 0) / bins.reduce((s, b) => s + b[0], 0);
let relOn = false;
const svg = $('#rel-svg'), NS = 'http://www.w3.org/2000/svg';
const P = { l: 44, r: 410, t: 12, b: 282 }, sx = v => P.l + v * (P.r - P.l), sy = v => P.b - v * (P.b - P.t);
function el(tag, attrs, parent = svg) { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); parent.append(e); return e; }
const relBars = [], relGaps = [];
(function buildRel() {
  el('line', { x1: P.l, y1: P.b, x2: P.r, y2: P.b, class: 'axis' }); el('line', { x1: P.l, y1: P.t, x2: P.l, y2: P.b, class: 'axis' });
  [0, .25, .5, .75, 1].forEach(v => { el('text', { x: sx(v), y: P.b + 16, 'text-anchor': 'middle' }).textContent = v; el('text', { x: P.l - 8, y: sy(v) + 4, 'text-anchor': 'end' }).textContent = v; });
  el('text', { x: (P.l + P.r) / 2, y: 312, 'text-anchor': 'middle' }).textContent = 'confidence';
  const t = el('text', { x: 12, y: (P.t + P.b) / 2, 'text-anchor': 'middle', transform: `rotate(-90 12 ${(P.t + P.b) / 2})` }); t.textContent = 'accuracy';
  const bw = (P.r - P.l) / BINS;
  for (let i = 0; i < BINS; i++) {
    relBars.push(el('rect', { x: P.l + i * bw + 2, width: bw - 4, y: P.b, height: 0, class: 'bar', rx: 2 }));
    relGaps.push(el('rect', { x: P.l + i * bw + 2, width: bw - 4, y: P.b, height: 0, class: 'gap' }));
  }
  el('line', { x1: sx(0), y1: sy(0), x2: sx(1), y2: sy(1), class: 'diag' });
})();
function drawRel() {
  const bins = relOn ? relAfter : relBefore;
  bins.forEach(([, c, a], i) => {
    relBars[i].setAttribute('y', sy(a)); relBars[i].setAttribute('height', sy(0) - sy(a));
    const top = Math.max(a, c), bot = Math.min(a, c);
    relGaps[i].setAttribute('y', sy(top)); relGaps[i].setAttribute('height', sy(bot) - sy(top));
  });
  const e0 = ece(relBefore), e1 = ece(relAfter);
  $('#rel-ece').innerHTML = relOn ? `${fmt(e1, 3)} <small>after</small>` : `${fmt(e0, 3)} <small style="color:var(--wrong)">before</small>`;
}
$('#rel-toggle').addEventListener('click', e => { relOn = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', relOn); drawRel(); });
function fillSelect(sel, items, val) { sel.innerHTML = items.map(i => `<option${i === val ? ' selected' : ''}>${i}</option>`).join(''); }
fillSelect($('#rel-model'), MODELS, 'LLaMA-3.1-8B'); fillSelect($('#rel-data'), DATASETS, 'MMLU');
function renderRelReal() {
  const rows = RESULTS[$('#rel-data').value][$('#rel-model').value];
  const pick = m => rows.find(r => r.method === m).values[1][0];
  const ts = pick('TS'), us = pick('CoCHI'), mx = Math.max(ts, us) * 1.1;
  $('#rel-real').innerHTML = `<div class="row"><span>TS</span><span class="track"><span class="fill" style="width:${ts / mx * 100}%"></span></span><span>${fmt(ts)}</span></div>
  <div class="row ours"><span>CoCHI</span><span class="track"><span class="fill" style="width:${us / mx * 100}%"></span></span><span>${fmt(us)}</span></div>
  <p class="small" style="margin-top:8px">${us < ts ? `CoCHI lowers ECE by <b>${((1 - us / ts) * 100).toFixed(1)}%</b> relative to temperature scaling.` : 'TS is lower here.'}</p>`;
}
$('#rel-model').addEventListener('change', renderRelReal); $('#rel-data').addEventListener('change', renderRelReal);

/* ---------- DEMO 4: top-k + ablation ---------- */
const ARCH = { 'Gemma-2-9B': [42, 16, 8], 'LLaMA-3.1-8B': [32, 32, 10], 'Mistral-7B': [32, 32, 8] }; // layers, heads/layer, paper k
let kModel = 'LLaMA-3.1-8B';
$('#k-model').innerHTML = MODELS.map(m => `<button type="button" data-m="${m}" aria-pressed="${m === kModel}">${m}</button>`).join('');
const allEl = $('#allheads');
let maskOrder = [];
function buildAll() {
  const [L, H] = ARCH[kModel], n = L * H; allEl.style.gridTemplateColumns = `repeat(${Math.min(48, H * 2)},1fr)`;
  allEl.innerHTML = '<i></i>'.repeat(n);
  const r = rng(n); maskOrder = Array.from({ length: n }, (_, i) => i).sort(() => r() - .5);
}
function renderK() {
  const [L, H, pk] = ARCH[kModel], n = L * H, k = +$('#k2').value; $('#k2-out').textContent = k;
  const on = new Set(maskOrder.slice(0, k)); $$('#allheads i').forEach((d, i) => d.classList.toggle('on', on.has(i)));
  $('#k2-text').innerHTML = `${kModel} has ${L} layers × ${H} heads = <b>${n}</b> heads. Masking k = ${k} is <b>${(k / n * 100).toFixed(2)}%</b> of them. ${k === pk ? `<span class="c-right">✓ The paper's choice for this model (k = ${pk}).</span>` : `The paper selects <b>k = ${pk}</b>.`} k comes from a grid search over 1–20: lowest ECE, with accuracy allowed to drop by at most 1%. One k per model is used for every dataset.`;
}
$('#k-model').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; kModel = b.dataset.m; $$('#k-model button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#k2').value = ARCH[kModel][2]; buildAll(); renderK(); });
$('#k2').addEventListener('input', renderK);
buildAll(); renderK();

const ABL = [ // paper Table 2 (LLaMA-3.1-8B, MMLU): name, acc, ece, note
  ['Wrong-high facilitating only', [.2044, .0038], [.4745, .1477], 'Masks only H_err, with no ranking. Accuracy collapses and ECE is the worst of all.'],
  ['Correct-high non-facilitating only', [.2389, .0398], [.1518, .0474], 'Masks only H_noise. ECE improves on naive variants, but accuracy drops sharply.'],
  ['Correct-high interfering only', [.4267, .0462], [.0694, .0488], 'Lowers ECE to 0.0694, but accuracy falls to 0.4267. Not a good trade-off.'],
  ['Canonical union (broad)', [.2189, .0271], [.3850, .1816], 'The full union without top-k selection. Removing heads indiscriminately breaks essential functions.'],
  ['Random size-matched', [.2111, .0077], [.4330, .2736], 'The same number of heads chosen at random: accuracy 0.2111, ECE 0.4330. Which heads you pick matters.'],
  ['CoCHI', [.6120, .0626], [.0490, .0089], 'Canonical union + top-k ranking: the best balance, with accuracy 0.6120 and ECE 0.0490.'],
];
let ablMetric = 'acc', ablActive = 5;
function renderAbl() {
  const idx = ablMetric === 'acc' ? 1 : 2, mx = ablMetric === 'acc' ? .7 : .75;
  $('#abl-bars').innerHTML = ABL.map((r, i) => { const [m, s] = r[idx];
    return `<div class="bar-row ${i === 5 ? 'ours' : ''} ${i === ablActive ? 'active' : ''}"><button type="button" class="lab" data-i="${i}">${r[0]}</button><span class="track"><span class="fill" style="width:${m / mx * 100}%"></span><span class="err" style="left:${Math.max(0, m - s) / mx * 100}%;width:${(Math.min(mx, m + s) - Math.max(0, m - s)) / mx * 100}%"></span></span><span class="val">${fmt(m)}</span></div>`; }).join('');
  $('#abl-text').innerHTML = `<b>${ABL[ablActive][0]}:</b> ${ABL[ablActive][3]}`;
}
$('#abl-bars').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { ablActive = +b.dataset.i; renderAbl(); } });
$('#abl-metric').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; ablMetric = b.dataset.m; $$('#abl-metric button').forEach(x => x.setAttribute('aria-pressed', x === b)); renderAbl(); });
renderAbl();

/* ---------- CASE STUDY: Figure 2 reductions ---------- */
const FIG2 = { // relative ECE reduction printed in paper Figure 2
  cl: [['MMLU', 19.1], ['MedQA', 12.1], ['MedMCQA', 15.8], ['OpenBookQA', 16.0], ['SciQ', 16.3]],
  wh: [['MMLU', 2.3], ['MedQA', 2.5], ['MedMCQA', 2.1], ['OpenBookQA', 2.9], ['SciQ', 5.9]],
};
let caseSel = 'cl';
function renderCase() {
  $('#case-bars').innerHTML = FIG2[caseSel].map(([d, v]) => `<div class="bar-row ours"><span class="lab">${d}</span><span class="track"><span class="fill" style="width:${v / 20 * 100}%"></span></span><span class="val">−${v.toFixed(1)}%</span></div>`).join('');
}
$('#case-seg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; caseSel = b.dataset.c; $$('#case-seg button').forEach(x => x.setAttribute('aria-pressed', x === b)); renderCase(); });
$('#fig2-toggle').addEventListener('click', e => { const f = $('#fig2'); f.hidden = !f.hidden; e.currentTarget.setAttribute('aria-expanded', !f.hidden); e.currentTarget.textContent = f.hidden ? 'Show the paper\'s original Figure 2' : 'Hide the original figure'; });
renderCase();

/* ---------- RESULTS ---------- */
let resModel = 'Gemma-2-9B';
$('#res-model').innerHTML = MODELS.map(m => `<button type="button" data-m="${m}" aria-pressed="${m === resModel}">${m}</button>`).join('');
fillSelect($('#res-data'), DATASETS, 'MMLU');
function renderResults() {
  const d = $('#res-data').value, rows = RESULTS[d][resModel], mi = +$('#res-metric').value;
  const best = [0, 1, 2, 3].map(i => (i ? Math.min : Math.max)(...rows.map(r => r.values[i][0])));
  $('#res-cap').textContent = `${resModel} · ${d}`;
  $('#res-table tbody').innerHTML = rows.map(r => `<tr class="${r.method === 'CoCHI' ? 'ours' : ''}"><th>${r.method === 'Therm.' ? 'Thermometer' : r.method}</th>${r.values.map(([m, s], i) => `<td class="${m === best[i] ? 'best' : ''}">${fmt(m)}<small> ±${fmt(s)}</small></td>`).join('')}</tr>`).join('');
  const mx = Math.max(...rows.map(r => r.values[mi][0] + r.values[mi][1])) * 1.05;
  $('#res-bars').innerHTML = `<p class="mono dim" style="margin:0">${METRIC_NAMES[mi]} ${mi ? '↓ lower is better' : '↑ higher is better'}</p>` + rows.map(r => { const [m, s] = r.values[mi];
    const isBest = m === best[mi];
    return `<div class="bar-row ${r.method === 'CoCHI' ? 'ours' : ''}"><span class="lab">${r.method === 'Therm.' ? 'Thermometer' : r.method}${isBest ? ' ★' : ''}</span><span class="track"><span class="fill" style="width:${m / mx * 100}%"></span><span class="err" style="left:${Math.max(0, m - s) / mx * 100}%;width:${(Math.min(mx, m + s) - Math.max(0, m - s)) / mx * 100}%"></span></span><span class="val">${fmt(m)}</span></div>`; }).join('');
  const g = m => rows.find(r => r.method === m).values;
  const us = g('CoCHI'), ts = g('TS');
  const bestBase = i => Math.min(...rows.filter(r => r.method !== 'CoCHI').map(r => r.values[i][0]));
  const pct = (a, b) => ((1 - a / b) * 100);
  const sign = v => (v >= 0 ? '−' : '+') + Math.abs(v).toFixed(1) + '%';
  $('#res-summary').innerHTML = `
    <div><span>ECE vs TS</span><b>${sign(pct(us[1][0], ts[1][0]))}</b></div>
    <div><span>Accuracy vs TS</span><b>${((us[0][0] - ts[0][0]) * 100 >= 0 ? '+' : '−')}${Math.abs((us[0][0] - ts[0][0]) * 100).toFixed(2)} pp</b></div>
    <div><span>NLL vs best baseline</span><b>${sign(pct(us[2][0], bestBase(2)))}</b></div>
    <div><span>Brier vs best baseline</span><b>${sign(pct(us[3][0], bestBase(3)))}</b></div>`;
}
$('#res-model').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; resModel = b.dataset.m; $$('#res-model button').forEach(x => x.setAttribute('aria-pressed', x === b)); renderResults(); });
$('#res-data').addEventListener('change', renderResults); $('#res-metric').addEventListener('change', renderResults);
function winCount() {
  let n = 0, nll = 0, bs = 0, t = 0;
  DATASETS.forEach(d => MODELS.forEach(m => { t++; const rows = RESULTS[d][m], u = rows.find(r => r.method === 'CoCHI').values;
    const lowest = i => u[i][0] <= Math.min(...rows.map(r => r.values[i][0]));
    if (lowest(1)) n++; if (lowest(2)) nll++; if (lowest(3)) bs++; }));
  $('#win-count').innerHTML = `Over all ${t} model–dataset pairs, CoCHI has the lowest ECE in <b>${n}</b>, the lowest NLL in <b>${nll}</b> and the lowest Brier in <b>${bs}</b>.`;
}

/* ---------- init ---------- */
function initAll() { drawField(); drawRel(); renderRelReal(); renderResults(); winCount(); }
if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawField);

/* Paper Tables 1 and 6: values[i] = [mean, std] for [Accuracy, ECE, NLL, Brier]. Verified against the PDF. */
const RESULTS = {"MMLU":{"Gemma-2-9B":[{"method":"TS","values":[[0.6653,0.005],[0.066,0.0173],[0.506,0.0335],[0.1683,0.0125]]},{"method":"ITI","values":[[0.6693,0.006],[0.0605,0.0062],[0.5029,0.0233],[0.1675,0.0105]]},{"method":"Therm.","values":[[0.6653,0.005],[0.1831,0.0567],[1.8729,1.1455],[0.2302,0.0429]]},{"method":"ATS","values":[[0.6653,0.005],[0.3784,0.0052],[0.9191,0.0066],[0.3553,0.003]]},{"method":"CoCHI","values":[[0.673,0.0023],[0.0601,0.0011],[0.4982,0.0141],[0.1654,0.0056]]}],"LLaMA-3.1-8B":[{"method":"TS","values":[[0.6007,0.0061],[0.0569,0.004],[0.5205,0.0138],[0.1936,0.0065]]},{"method":"ITI","values":[[0.5853,0.0685],[0.2014,0.1191],[0.7161,0.159],[0.258,0.0643]]},{"method":"Therm.","values":[[0.6007,0.0061],[0.1717,0.0778],[1.9024,0.7247],[0.2415,0.0354]]},{"method":"ATS","values":[[0.6007,0.0061],[0.3265,0.0257],[1.7325,1.5251],[0.333,0.0157]]},{"method":"CoCHI","values":[[0.612,0.0626],[0.049,0.0089],[0.5168,0.0236],[0.1743,0.0008]]}],"Mistral-7B":[{"method":"TS","values":[[0.5987,0.0121],[0.0902,0.0182],[0.5754,0.013],[0.1974,0.0037]]},{"method":"ITI","values":[[0.398,0.1152],[0.3693,0.2666],[1.2168,0.8397],[0.3845,0.2056]]},{"method":"Therm.","values":[[0.5987,0.0121],[0.2988,0.0449],[1.4277,0.9584],[0.3177,0.0274]]},{"method":"ATS","values":[[0.5987,0.0121],[0.3379,0.029],[2.5765,1.4883],[0.3462,0.0184]]},{"method":"CoCHI","values":[[0.61,0.004],[0.0854,0.0015],[0.5649,0.0008],[0.1941,0.0005]]}]},"MedMCQA":{"Gemma-2-9B":[{"method":"TS","values":[[0.5607,0.0186],[0.0556,0.0261],[0.6114,0.0151],[0.2122,0.0066]]},{"method":"ITI","values":[[0.5673,0.02],[0.0451,0.014],[0.6085,0.0154],[0.2122,0.007]]},{"method":"Therm.","values":[[0.5607,0.0186],[0.2849,0.0106],[2.9242,0.4188],[0.3293,0.0165]]},{"method":"ATS","values":[[0.5607,0.0186],[0.3534,0.0783],[4.1559,1.3606],[0.3702,0.0396]]},{"method":"CoCHI","values":[[0.5873,0.0023],[0.038,0.0263],[0.5983,0.0064],[0.207,0.0027]]}],"LLaMA-3.1-8B":[{"method":"TS","values":[[0.5753,0.0297],[0.0557,0.0124],[0.6173,0.0142],[0.2144,0.0052]]},{"method":"ITI","values":[[0.3747,0.0893],[0.3766,0.2287],[1.2043,0.7682],[0.3831,0.187]]},{"method":"Therm.","values":[[0.5753,0.0297],[0.2327,0.0356],[1.8116,0.8973],[0.2907,0.0208]]},{"method":"ATS","values":[[0.5753,0.0301],[0.3307,0.0727],[2.5476,2.9442],[0.3495,0.0501]]},{"method":"CoCHI","values":[[0.5773,0.0081],[0.0365,0.009],[0.6064,0.0032],[0.2114,0.0012]]}],"Mistral-7B":[{"method":"TS","values":[[0.4867,0.0081],[0.0604,0.0308],[0.6424,0.0339],[0.2249,0.0133]]},{"method":"ITI","values":[[0.3293,0.0939],[0.3985,0.328],[1.4918,1.2039],[0.4317,0.2469]]},{"method":"Therm.","values":[[0.4867,0.0081],[0.2668,0.0776],[2.6632,0.6919],[0.3385,0.0372]]},{"method":"ATS","values":[[0.4867,0.0081],[0.3817,0.1376],[3.6701,2.495],[0.4032,0.0945]]},{"method":"CoCHI","values":[[0.4847,0.0023],[0.0383,0.0035],[0.6168,0.0012],[0.2146,0.0006]]}]},"OpenBookQA":{"Gemma-2-9B":[{"method":"TS","values":[[0.608,0.0087],[0.0686,0.0119],[0.541,0.0076],[0.1848,0.0054]]},{"method":"ITI","values":[[0.61,0.0111],[0.0682,0.0064],[0.5438,0.007],[0.1848,0.0043]]},{"method":"Therm.","values":[[0.608,0.0087],[0.2635,0.0266],[2.4829,0.5178],[0.293,0.0223]]},{"method":"ATS","values":[[0.608,0.0087],[0.335,0.0165],[1.9401,1.8405],[0.3399,0.009]]},{"method":"CoCHI","values":[[0.609,0.0766],[0.0434,0.0116],[0.5353,0.0268],[0.184,0.0092]]}],"LLaMA-3.1-8B":[{"method":"TS","values":[[0.6827,0.017],[0.0618,0.0106],[0.5776,0.0125],[0.1853,0.0066]]},{"method":"ITI","values":[[0.52,0.1618],[0.2272,0.2848],[0.9131,0.6744],[0.2952,0.2009]]},{"method":"Therm.","values":[[0.6827,0.017],[0.1654,0.0405],[1.5188,0.591],[0.218,0.0302]]},{"method":"ATS","values":[[0.6827,0.017],[0.3346,0.0658],[2.6951,1.5194],[0.3195,0.0403]]},{"method":"CoCHI","values":[[0.67,0.004],[0.0523,0.0193],[0.5069,0.009],[0.173,0.0035]]}],"Mistral-7B":[{"method":"TS","values":[[0.51,0.01],[0.0673,0.0383],[0.6016,0.013],[0.2076,0.0033]]},{"method":"ITI","values":[[0.3567,0.0996],[0.3583,0.2315],[1.0117,0.3433],[0.3684,0.1309]]},{"method":"Therm.","values":[[0.51,0.01],[0.2388,0.0647],[2.0444,0.3463],[0.3042,0.036]]},{"method":"ATS","values":[[0.51,0.01],[0.4317,0.004],[4.2157,0.0519],[0.4266,0.0012]]},{"method":"CoCHI","values":[[0.512,0.004],[0.0316,0.0073],[0.5912,0.0029],[0.2047,0.0014]]}]},"MedQA-USMLE":{"Gemma-2-9B":[{"method":"TS","values":[[0.7714,0.0124],[0.1782,0.0188],[0.5109,0.0377],[0.1829,0.0118]]},{"method":"ITI","values":[[0.7927,0.0151],[0.1725,0.0143],[0.5091,0.0163],[0.1708,0.0072]]},{"method":"Therm.","values":[[0.781,0.0114],[0.1767,0.0298],[1.7598,0.2096],[0.1757,0.0205]]},{"method":"ATS","values":[[0.774,0.0164],[0.1863,0.0131],[2.2281,0.2476],[0.1866,0.0141]]},{"method":"CoCHI","values":[[0.7893,0.0223],[0.1723,0.007],[0.5081,0.0046],[0.1694,0.0019]]}],"LLaMA-3.1-8B":[{"method":"TS","values":[[0.736,0.0087],[0.1198,0.02],[0.5603,0.0394],[0.175,0.0123]]},{"method":"ITI","values":[[0.5387,0.0908],[0.1611,0.0761],[0.6333,0.0739],[0.2226,0.0332]]},{"method":"Therm.","values":[[0.736,0.0087],[0.1954,0.0372],[1.968,0.4174],[0.2124,0.0213]]},{"method":"ATS","values":[[0.736,0.0087],[0.2432,0.0119],[3.129,0.1205],[0.243,0.0082]]},{"method":"CoCHI","values":[[0.7307,0.0186],[0.0961,0.0169],[0.5066,0.0121],[0.17,0.0048]]}],"Mistral-7B":[{"method":"TS","values":[[0.6707,0.0064],[0.1489,0.0077],[0.572,0.0115],[0.1987,0.0089]]},{"method":"ITI","values":[[0.5193,0.0574],[0.1522,0.0597],[0.6011,0.0402],[0.2089,0.0195]]},{"method":"Therm.","values":[[0.6707,0.0064],[0.2214,0.0398],[2.0876,0.3632],[0.2511,0.0222]]},{"method":"ATS","values":[[0.6707,0.0064],[0.2904,0.0064],[3.0443,0.028],[0.2896,0.0046]]},{"method":"CoCHI","values":[[0.67,0.0139],[0.1432,0.0108],[0.5634,0.0068],[0.2028,0.0035]]}]},"SciQ":{"Gemma-2-9B":[{"method":"TS","values":[[0.9173,0.0012],[0.0579,0.0184],[0.4699,0.4226],[0.0641,0.0094]]},{"method":"ITI","values":[[0.9253,0.0083],[0.1027,0.0091],[0.2337,0.0076],[0.0617,0.0025]]},{"method":"Therm.","values":[[0.9223,0.0021],[0.0609,0.0066],[1.0836,0.1824],[0.0599,0.0068]]},{"method":"ATS","values":[[0.9173,0.0012],[0.0607,0.0067],[1.1578,0.1183],[0.0602,0.0065]]},{"method":"CoCHI","values":[[0.9353,0.1069],[0.0563,0.0199],[0.2309,0.1276],[0.0548,0.0472]]}],"LLaMA-3.1-8B":[{"method":"TS","values":[[0.879,0.021],[0.0354,0.0109],[0.2377,0.0145],[0.0721,0.0045]]},{"method":"ITI","values":[[0.8647,0.0311],[0.0359,0.0176],[0.3032,0.0329],[0.0921,0.0139]]},{"method":"Therm.","values":[[0.892,0.0131],[0.0738,0.0112],[0.9514,0.2711],[0.0807,0.0065]]},{"method":"ATS","values":[[0.879,0.021],[0.0932,0.0219],[1.497,0.2712],[0.0928,0.0195]]},{"method":"CoCHI","values":[[0.902,0.002],[0.033,0.001],[0.2266,0.0012],[0.0676,0.0004]]}],"Mistral-7B":[{"method":"TS","values":[[0.8667,0.015],[0.0764,0.0048],[0.3057,0.0402],[0.0944,0.0045]]},{"method":"ITI","values":[[0.572,0.1512],[0.2095,0.1429],[0.6363,0.1672],[0.2249,0.068]]},{"method":"Therm.","values":[[0.8467,0.031],[0.0986,0.0084],[1.4162,0.0701],[0.0978,0.0073]]},{"method":"ATS","values":[[0.8667,0.015],[0.1056,0.0139],[1.692,0.2413],[0.1049,0.0134]]},{"method":"CoCHI","values":[[0.8773,0.0046],[0.073,0.0116],[0.303,0.0144],[0.0903,0.0046]]}]}};
initAll();
