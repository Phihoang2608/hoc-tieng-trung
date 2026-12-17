/* Gấu Trúc Học Tiếng Trung — app học kiểu Duolingo, chạy hoàn toàn trên máy */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[Math.random() * a.length | 0];
const DAY = 864e5;
const HAN = /\p{Script=Han}/u;
const onlyHan = (s) => (s || '').replace(/[^\p{Script=Han}]/gu, '');
const todayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

/* ---------- Lưu dữ liệu ---------- */
const KEY = 'gautruc-v1';
const DEF = { name: 'Phi', prog: {}, done: {}, units: [], my: [], days: {}, set: { rate: 0.8, goal: 30, voice: '' }, mute: false, c16: { best: {}, tab: 'path' } };
let S;
try { S = Object.assign(structuredClone(DEF), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { S = structuredClone(DEF); }
S.set = Object.assign({}, DEF.set, S.set);
S.c16 = Object.assign({ best: {}, tab: 'path' }, S.c16);
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

/* ---------- Pinyin ---------- */
const PY = (s) => window.PYX.PY(s);
const PYplain = (s) => window.PYX.PYplain(s);
const SPY = (s) => s && s.toks ? PY(s.toks.join(' ')) : PY(s ? s.zh : '');

/* ---------- Từ vựng ---------- */
function allUnits() {
  const base = COURSE.map(u => ({ ...u, builtin: true,
    words: u.words.map(([hz, py, vi]) => ({ hz, py, vi })),
    sents: u.sents.map(([z, vi]) => ({ toks: z.split(' '), zh: z.replace(/ /g, ''), vi })) }));
  const b16 = window.B16 ? [{ id: 'b16', hidden: true, builtin: true, name: 'Bài 16',
    words: B16.words.map(([hz, py, vi, pos, note, syn]) => ({ hz, py, vi, pos, note, syn })),
    sents: B16.sents.map(([z, vi, tag]) => ({ toks: z.split(' '), zh: z.replace(/ /g, ''), vi, tag })) }] : [];
  return b16.concat(base, S.units);
}
let UNITS = allUnits();
function wordMap() { const m = new Map(); for (const u of UNITS) for (const w of u.words) if (!m.has(w.hz)) m.set(w.hz, { ...w, unit: u.id }); return m; }
let WM = wordMap();
const allSents = () => UNITS.flatMap(u => u.sents.map(s => ({ ...s, unit: u.id }))).concat(S.my.filter(m => m.toks).map(m => ({ ...m })));
function refreshData() { UNITS = allUnits(); WM = wordMap(); }
const prog = (hz) => S.prog[hz];
const learned = () => [...WM.values()].filter(w => S.prog[w.hz]);
const dueWords = () => learned().filter(w => S.prog[w.hz].due <= Date.now()).sort((a, b) => S.prog[a.hz].due - S.prog[b.hz].due);
const meaning = (w) => w.vi || '';
function sentFor(w) { return shuffle(allSents()).find(s => s.zh.includes(w.hz)); }

/* Ôn lặp ngắt quãng (giống SM-2 rút gọn) */
function grade(hz, ok) {
  const now = Date.now();
  const p = S.prog[hz] || (S.prog[hz] = { lv: 0, ease: 2.3, ivl: 0, due: now, reps: 0, wrong: 0, seen: now });
  if (ok) {
    p.reps++; p.ivl = p.ivl ? Math.max(p.ivl + 1, Math.round(p.ivl * p.ease)) : 1;
    p.ease = Math.min(2.8, p.ease + 0.05); p.lv = Math.min(5, p.lv + 1); p.due = now + p.ivl * DAY - 36e5;
  } else {
    p.wrong++; p.ivl = 0; p.ease = Math.max(1.3, p.ease - 0.2); p.lv = Math.max(0, p.lv - 1); p.due = now + 10 * 6e4;
  }
}
function addXP(n) { const k = todayKey(); S.days[k] = (S.days[k] || 0) + n; save(); }
function streak() {
  let n = 0, d = new Date();
  if (!S.days[todayKey(d)]) d = new Date(Date.now() - DAY);
  while (S.days[todayKey(d)]) { n++; d = new Date(d - DAY); }
  return n;
}

/* ---------- Âm thanh ---------- */
let AC;
function beep(ok) {
  if (S.mute) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const notes = ok ? [[660, 0], [880, .09], [1320, .18]] : [[220, 0], [180, .12]];
    for (const [f, t] of notes) {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = ok ? 'triangle' : 'sawtooth'; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, AC.currentTime + t); g.gain.exponentialRampToValueAtTime(ok ? .25 : .12, AC.currentTime + t + .02);
      g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + t + .22);
      o.connect(g).connect(AC.destination); o.start(AC.currentTime + t); o.stop(AC.currentTime + t + .25);
    }
  } catch {}
}
/* ---------- Hiệu ứng kiểu Duolingo ---------- */
const FX = {
  tone(notes, type = 'triangle', vol = .2, len = .2) {
    if (S.mute) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      for (const [f, t] of notes) {
        const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(.0001, AC.currentTime + t); g.gain.exponentialRampToValueAtTime(vol, AC.currentTime + t + .015);
        g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + t + len);
        o.connect(g).connect(AC.destination); o.start(AC.currentTime + t); o.stop(AC.currentTime + t + len + .05);
      }
    } catch {}
  },
  buzz(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch {} },
  tick() { FX.tone([[1046, 0]], 'sine', .12, .09); FX.buzz(8); },
  tap() { FX.tone([[740, 0]], 'sine', .08, .06); FX.buzz(5); },
  combo() { FX.tone([[784, 0], [988, .07], [1175, .14], [1568, .21]], 'triangle', .18, .18); },
  fanfare() { FX.tone([[523, 0], [659, .12], [784, .24], [1046, .38], [784, .52], [1046, .62]], 'triangle', .22, .28); },
  anim(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 700); },
  shake(el) { FX.anim(el, 'fx-shake'); FX.buzz(40); },
  pop(el) { FX.anim(el, 'fx-pop'); },
  float(text, x, y, cls = '') { const f = h(`<div class="fx-float ${cls}">${text}</div>`); f.style.left = x + 'px'; f.style.top = y + 'px'; document.body.append(f); setTimeout(() => f.remove(), 1100); },
  burst(x, y, n = 14) {
    const cols = ['#58cc02', '#ffc800', '#1cb0f6', '#ff4b4b', '#ce82ff'];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, d = 50 + Math.random() * 50, p = h('<i class="fx-spark"></i>');
      p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.background = pick(cols);
      p.style.setProperty('--dx', Math.cos(a) * d + 'px'); p.style.setProperty('--dy', Math.sin(a) * d + 'px');
      document.body.append(p); setTimeout(() => p.remove(), 800);
    }
  },
  banner(html, cls = '') { const b = h(`<div class="fx-banner ${cls}">${html}</div>`); document.body.append(b); setTimeout(() => b.remove(), 1700); },
  count(el, to, pre = '', suf = '') { const t0 = performance.now(), d = 900; const step = (t) => { const k = Math.min(1, (t - t0) / d); el.textContent = pre + Math.round(to * (1 - Math.pow(1 - k, 3))) + suf; if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
};
document.addEventListener('pointerdown', (e) => { const b = e.target.closest('.opt,.tile,.btn,.lcard,.spk'); if (b && !b.disabled) FX.tap(); }, { passive: true });

function zhVoice() {
  const vs = speechSynthesis.getVoices();
  return vs.find(v => v.voiceURI === S.set.voice) || vs.find(v => /zh[-_]CN/i.test(v.lang)) || vs.find(v => /^zh/i.test(v.lang)) || vs.find(v => /chinese|中文|普通话/i.test(v.name));
}
let warnedVoice = false;
function say(text, slow) {
  if (!('speechSynthesis' in window)) return toast('Máy này không đọc được tiếng.');
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'zh-CN'; const v = zhVoice(); if (v) u.voice = v;
  else if (!warnedVoice && speechSynthesis.getVoices().length) { warnedVoice = true; toast('Máy chưa có giọng tiếng Trung. Vào Cài đặt > Giọng nói để tải thêm.'); }
  u.rate = slow ? 0.5 : S.set.rate;
  speechSynthesis.speak(u);
}
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => {};
function toast(msg, ms = 2600) { const t = h(`<div class="toast">${esc(msg)}</div>`); document.body.append(t); setTimeout(() => t.remove(), ms); }

/* ---------- Gấu trúc (linh vật) ---------- */
function panda(mood = 'happy', cls = 'mas') {
  const mouth = { happy: '<path d="M52 72 Q60 80 68 72" stroke="#2b2d42" stroke-width="3" fill="none" stroke-linecap="round"/>',
    cheer: '<path d="M50 70 Q60 86 70 70 Z" fill="#c2253b"/><path d="M53 74 Q60 79 67 74" fill="#ff8fa3"/>',
    sad: '<path d="M52 78 Q60 71 68 78" stroke="#2b2d42" stroke-width="3" fill="none" stroke-linecap="round"/>',
    think: '<path d="M54 75 L66 74" stroke="#2b2d42" stroke-width="3" stroke-linecap="round"/>' }[mood];
  const eyes = mood === 'cheer'
    ? '<path d="M38 52 Q44 45 50 52" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M70 52 Q76 45 82 52" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>'
    : '<circle cx="45" cy="52" r="4.5" fill="#fff"/><circle cx="75" cy="52" r="4.5" fill="#fff"/><circle cx="46.5" cy="50.5" r="1.6" fill="#2b2d42"/><circle cx="76.5" cy="50.5" r="1.6" fill="#2b2d42"/>';
  return `<svg class="${cls}" viewBox="0 0 120 120" aria-hidden="true">
  <ellipse cx="60" cy="112" rx="34" ry="5" fill="rgba(0,0,0,.08)"/>
  <ellipse cx="60" cy="98" rx="30" ry="16" fill="#2b2d42"/>
  <path d="M38 92 Q60 104 82 92 L82 98 Q60 110 38 98Z" fill="#ff4b4b"/><rect x="66" y="96" width="9" height="16" rx="3" fill="#ff4b4b" transform="rotate(-12 70 100)"/>
  <circle cx="28" cy="26" r="13" fill="#2b2d42"/><circle cx="92" cy="26" r="13" fill="#2b2d42"/>
  <circle cx="28" cy="26" r="6" fill="#555a75"/><circle cx="92" cy="26" r="6" fill="#555a75"/>
  <ellipse cx="60" cy="56" rx="38" ry="34" fill="#fff" stroke="#2b2d42" stroke-width="2.5"/>
  <ellipse cx="44" cy="53" rx="10" ry="12" fill="#2b2d42" transform="rotate(-18 44 53)"/>
  <ellipse cx="76" cy="53" rx="10" ry="12" fill="#2b2d42" transform="rotate(18 76 53)"/>
  ${eyes}
  <ellipse cx="60" cy="66" rx="5.5" ry="4" fill="#2b2d42"/>
  <circle cx="34" cy="68" r="5" fill="#ffb3c1" opacity=".8"/><circle cx="86" cy="68" r="5" fill="#ffb3c1" opacity=".8"/>
  ${mouth}
  </svg>`;
}

/* ---------- Chữ Hán: ô viết ---------- */
function loadChar(ch, ok, bad) {
  fetch('chars/' + encodeURIComponent(ch) + '.json').then(r => r.ok ? r.json() : Promise.reject())
    .catch(() => fetch('https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0/' + encodeURIComponent(ch) + '.json').then(r => r.ok ? r.json() : Promise.reject()))
    .then(ok).catch(() => bad && bad());
}
const GRID = (n) => `<svg class="grid" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 50H100M50 0V100" stroke="#ffcdc2" stroke-width=".7" stroke-dasharray="2 2"/><path d="M0 0L100 100M100 0L0 100" stroke="#ffe3dc" stroke-width=".5" stroke-dasharray="2 2"/></svg>`;
function makeWriter(el, ch, opts = {}) {
  const size = opts.size || Math.min(300, window.innerWidth - 60);
  el.style.width = el.style.height = size + 'px';
  el.innerHTML = GRID();
  const host = document.createElement('div'); el.append(host);
  return HanziWriter.create(host, ch, Object.assign({
    width: size, height: size, padding: 12, showCharacter: false, showOutline: true,
    strokeColor: '#2b2d42', outlineColor: '#e7e2dc', drawingColor: '#ff4b4b', drawingWidth: 30, drawingFadeDuration: 250,
    highlightColor: '#1cb0f6', strokeAnimationSpeed: 1.2, delayBetweenStrokes: 220,
    charDataLoader: (c, done, err) => loadChar(c, done, () => { el.insertAdjacentHTML('beforeend', '<p class="center small muted" style="position:absolute;inset:auto 0 6px">Cần mạng để tải nét chữ này</p>'); err && err(); })
  }, opts.hw || {}));
}
function freeCanvas(el, ch, size) {
  el.style.width = el.style.height = size + 'px';
  el.innerHTML = GRID() + `<div class="han" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:${size * .78}px;color:#f1ebe4">${esc(ch)}</div><canvas></canvas>`;
  const cv = $('canvas', el), dpr = devicePixelRatio || 1; cv.width = cv.height = size * dpr;
  const c = cv.getContext('2d'); c.scale(dpr, dpr); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#2b2d42'; c.lineWidth = size / 22;
  let draw = false, last;
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.onpointerdown = e => { draw = true; last = pos(e); cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (!draw) return; const p = pos(e); c.beginPath(); c.moveTo(...last); c.lineTo(...p); c.stroke(); last = p; };
  cv.onpointerup = cv.onpointercancel = () => draw = false;
  return { clear: () => c.clearRect(0, 0, size, size), hideGuide: (v) => { el.children[1].style.color = v ? 'transparent' : '#f1ebe4'; } };
}

/* ---------- Bộ tạo bài tập ---------- */
let DPOOL = null; // nhóm từ dùng làm đáp án nhiễu trong bài đang học
const distract = (w, n, key = 'vi') => shuffle((DPOOL || [...WM.values()]).filter(x => x.hz !== w.hz && x[key] && x[key] !== w[key] && !(x.syn && x.syn === w.syn))).slice(0, n);
const hanify = (s) => esc(s).replace(/([\p{Script=Han}][\p{Script=Han}，。！？、：“”]*)/gu, '<span class="han">$1</span>');
const TONES = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' };
function toneVariants(py) {
  const out = new Set();
  const plain = (ch) => { for (const [b, t] of Object.entries(TONES)) if (t.includes(ch)) return [b, t]; return null; };
  for (let k = 0; k < 12 && out.size < 3; k++) {
    let changed = false;
    const s = [...py].map(ch => { const p = plain(ch); if (p && Math.random() < .7) { changed = true; return p[1][Math.random() * 4 | 0]; } return ch; }).join('');
    if (changed && s !== py) out.add(s);
  }
  return [...out];
}
const SK = { listen: ['listen', 'listenMean', 'listenArrange'], speak: ['speak'], read: ['read', 'tone', 'match', 'cloze'], write: ['write'], sentence: ['arrange', 'cloze', 'make'] };
function canDo(type, w) {
  if (['read', 'mean', 'listenMean'].includes(type)) return !!w.vi && distract(w, 3).length >= 2;
  if (type === 'tone') return !!w.py && toneVariants(w.py).length >= 2;
  if (type === 'listen') return distract(w, 3, 'hz').length >= 2;
  if (['arrange', 'listenArrange', 'cloze'].includes(type)) return !!sentFor(w);
  return true;
}
function ex(type, w) {
  if (type === 'match') return { type, words: w };
  if (!canDo(type, w)) type = canDo('listen', w) ? 'listen' : 'write';
  return { type, w, s: ['arrange', 'listenArrange', 'cloze'].includes(type) ? sentFor(w) : null };
}
function buildLesson(unit, idx) {
  const W = unit.words.slice(idx * 5, idx * 5 + 5);
  const list = [];
  if (!W.length) return reviewSet(unit.words, 12);
  for (const w of W) { if (!prog(w.hz)) list.push({ type: 'intro', w }); list.push(ex(pick(['read', 'listen', 'mean']), w)); }
  const tail = [];
  if (W.filter(w => w.vi).length >= 3) tail.push({ type: 'match', words: W.filter(w => w.vi) });
  for (const w of shuffle(W).slice(0, 2)) tail.push(ex('write', w));
  for (const w of shuffle(W).slice(0, 2)) tail.push(ex('speak', w));
  for (const w of shuffle(W).slice(0, 2)) tail.push(ex(pick(['arrange', 'listenArrange', 'cloze']), w));
  tail.push(ex('tone', pick(W)));
  return list.concat(shuffle(tail));
}
function reviewSet(pool, n, skill) {
  pool = shuffle(pool).slice(0, n);
  if (!pool.length) return [];
  const out = [];
  const types = skill ? SK[skill] : ['read', 'listen', 'mean', 'tone', 'write', 'speak', 'arrange', 'cloze', 'listenMean'];
  for (const w of pool) { const t = pick(types); out.push(t === 'match' ? ex('read', w) : ex(t, w)); }
  if ((!skill || skill === 'read') && pool.filter(w => w.vi).length >= 4) out.splice(2, 0, { type: 'match', words: pool.filter(w => w.vi).slice(0, 5) });
  return out;
}

/* ---------- Trình chạy bài học ---------- */
let L = null;
function startSession(items, meta) {
  items = items.filter(Boolean);
  if (!items.length) return toast('Chưa có từ để luyện. Hãy học một bài trước nhé!');
  L = { items, i: 0, total: items.length, right: 0, wrong: 0, res: {}, meta, t0: Date.now(), noSpeak: false, combo: 0, best: 0 };
  DPOOL = meta.pool || null;
  const el = h(`<div class="lesson"><div class="lhead"><button class="x" aria-label="Thoát">✕</button><div class="bar"><i></i></div><div class="combo" title="Chuỗi đúng liên tiếp">🔥<b>0</b></div></div><div class="stage"></div>
    <div class="check"><div class="fb"><div class="h"></div><div class="d"></div></div><button class="btn block" id="go" disabled>Kiểm tra</button><button class="skip" id="skp"></button></div></div>`);
  document.body.append(el); L.el = el; document.body.style.overflow = 'hidden';
  $('.x', el).onclick = () => { if (confirm('Thoát bài? Tiến độ bài này sẽ mất.')) endSession(true); };
  nextItem();
}
function endSession(quit) { speechSynthesis.cancel(); stopRec(); DPOOL = null; L.el.remove(); document.body.style.overflow = ''; const m = L.meta; L = null; if (!quit && m.after) m.after(); render(); }
function setBar() { $('.bar i', L.el).style.width = (100 * L.i / L.total) + '%'; }
function nextItem() {
  setBar();
  if (L.i >= L.items.length) return finish();
  const it = L.items[L.i];
  if (it.type === 'speak' && L.noSpeak) { L.i++; return nextItem(); }
  const st = $('.stage', L.el), ck = $('.check', L.el), go = $('#go', L.el), sk = $('#skp', L.el);
  ck.className = 'check'; go.disabled = true; go.textContent = 'Kiểm tra'; sk.textContent = ''; sk.onclick = null;
  st.innerHTML = ''; st.scrollTop = 0;
  L.check = null;
  R[it.type](it, st, go, sk);
  if (it.rv) st.prepend(h('<div class="rvtag">🔁 Ôn lại từ cũ</div>'));
  else if (it.retry) st.prepend(h('<div class="rvtag re">↻ Làm lại câu sai</div>'));
  FX.anim(st, 'fx-enter');
  go.onclick = () => {
    if (ck.classList.contains('ok') || ck.classList.contains('no')) { L.i++; return nextItem(); }
    L.check && L.check();
  };
}
function verdict(ok, ans, words) {
  const it = L.items[L.i], ck = $('.check', L.el), go = $('#go', L.el);
  beep(ok);
  ck.className = 'check ' + (ok ? 'ok' : 'no'); FX.anim(ck, 'fx-up');
  const cb = $('.combo', L.el), bar = $('.bar', L.el).getBoundingClientRect();
  if (ok) {
    L.combo++; L.best = Math.max(L.best, L.combo);
    const r = ($('.opt.good', L.el) || $('.answer-line', L.el) || $('.wbox', L.el) || $('.stage', L.el)).getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + Math.min(r.height / 2, 120));
    FX.float('+1 XP', bar.left + bar.width * Math.min(1, (L.i + 1) / L.total) - 20, bar.bottom + 4, 'xp');
    FX.anim($('.bar', L.el), 'fx-glow'); FX.anim($('.fb .h', ck), 'fx-pop');
    if ([3, 5, 8, 10, 15, 20].includes(L.combo)) { setTimeout(() => { FX.combo(); FX.banner(`🔥 ${L.combo} câu đúng liên tiếp!`); }, 250); }
  } else { L.combo = 0; FX.shake($('.stage', L.el)); FX.buzz(60); }
  if (cb) { $('b', cb).textContent = L.combo; cb.classList.toggle('on', L.combo >= 2); if (ok && L.combo >= 2) FX.anim(cb, 'fx-pop'); }
  $('.fb .h', ck).innerHTML = ok ? pick(['🎉 Tuyệt vời!', '👏 Đúng rồi!', '✨ Giỏi quá!', '💪 Chuẩn luôn!']) : '😿 Chưa đúng';
  $('.fb .d', ck).innerHTML = ans ? (ok ? '' : 'Đáp án: ') + ans : '';
  go.disabled = false; go.textContent = 'Tiếp tục';
  $('#skp', L.el).textContent = '';
  const ws = words || (it.w ? [it.w] : it.words || []);
  for (const w of ws) { L.res[w.hz] = (L.res[w.hz] ?? true) && ok; }
  if (ok) L.right++; else { L.wrong++; L.items.push({ ...it, retry: true }); L.total++; }
  if (ok) { if (it.s && ['arrange', 'listenArrange', 'cloze'].includes(it.type)) say(it.s.zh); else if (it.w) say(it.w.hz); }
}
function finish() {
  const n = Object.keys(L.res).length;
  for (const [hz, ok] of Object.entries(L.res)) grade(hz, ok);
  const acc = Math.round(100 * L.right / Math.max(1, L.right + L.wrong));
  const weak = Object.entries(L.res).filter(([, ok]) => !ok).map(([hz]) => hz);
  if (L.meta.onDone) L.meta.onDone(acc);
  const xp = 10 + L.right + (acc === 100 ? 5 : 0);
  addXP(xp);
  if (L.meta.doneKey) { S.done[L.meta.doneKey] = (S.done[L.meta.doneKey] || 0) + 1; save(); }
  const mins = Math.max(1, Math.round((Date.now() - L.t0) / 6e4));
  const st = $('.stage', L.el); $('.check', L.el).className = 'check';
  st.innerHTML = `<div class="done">${panda('cheer')}<h1>${acc >= 80 ? 'Hoàn thành bài học!' : 'Xong rồi, cố lên!'}</h1>
    <div class="stars">${[1, 2, 3].map(k => `<span class="${acc >= [0, 60, 80, 95][k] ? 'on' : ''}" style="animation-delay:${.3 + k * .25}s">★</span>`).join('')}</div>
    <div class="dstats"><div><b>Tổng XP</b><span id="dx">⚡ 0</span></div><div class="g"><b>Chính xác</b><span id="da">🎯 0%</span></div><div class="b"><b>Thời gian</b><span>⏱ ${mins}'</span></div></div>
    ${L.best >= 3 ? `<p class="bestc">🔥 Chuỗi đúng dài nhất: <b>${L.best}</b> câu</p>` : ''}
    ${weak.length ? `<p class="weak">Cần ôn thêm: <span class="han">${weak.map(esc).join('、')}</span></p>` : ''}
    <p class="muted">${n} từ đã được xếp lịch ôn lại. Chuỗi ngày học: 🔥 ${streak()}</p></div>`;
  $('.bar i', L.el).style.width = '100%';
  const go = $('#go', L.el); go.disabled = false; go.textContent = 'Tiếp tục'; go.onclick = () => endSession(false);
  confetti(); FX.fanfare();
  setTimeout(() => { const dx = $('#dx', L.el), da = $('#da', L.el); if (dx) FX.count(dx, xp, '⚡ '); if (da) FX.count(da, acc, '🎯 ', '%'); }, 350);
}
function confetti() {
  const c = h('<div class="confetti"></div>'); const cols = ['#ff4b4b', '#ffc800', '#1cb0f6', '#3fbf5a', '#9b5de5'];
  for (let i = 0; i < 110; i++) c.append(h(`<i style="left:${Math.random() * 100}%;background:${pick(cols)};animation-delay:${Math.random() * .8}s;animation-duration:${2 + Math.random() * 1.5}s"></i>`));
  document.body.append(c); setTimeout(() => c.remove(), 4000);
}
const spkBtns = (text, big) => `<button class="spk ${big ? 'big' : ''}" data-say="${esc(text)}">🔊</button><button class="spk slow" data-say="${esc(text)}" data-slow="1">🐢</button>`;
function wireSay(root) { $$('[data-say]', root).forEach(b => b.onclick = () => say(b.dataset.say, !!b.dataset.slow)); }
function choice(st, go, opts, correct, render, onPick) {
  const box = st.querySelector('.opts'); let sel = null;
  opts.forEach(o => { const b = h(`<button class="opt">${render(o)}</button>`); b.onclick = () => { $$('.opt', box).forEach(x => x.classList.remove('sel')); b.classList.add('sel'); sel = o; go.disabled = false; onPick && onPick(o); }; box.append(b); o._b = b; });
  L.check = () => { const ok = sel === correct; sel._b.classList.add(ok ? 'good' : 'bad'); if (!ok) correct._b.classList.add('good'); $$('.opt', box).forEach(b => b.disabled = true); return ok; };
}

/* Các kiểu bài */
const R = {
  intro(it, st, go) {
    const w = it.w, s = it.s || sentFor(w);
    st.innerHTML = `<div class="qtitle">Từ mới ✨</div><div class="intro-card"><div class="bighan" style="font-size:80px">${esc(w.hz)}</div>
      <div class="py">${esc(w.py)}${w.pos ? ` <span class="pos">${esc(w.pos)}</span>` : ''}</div><div class="vi">${esc(w.vi || '(chưa có nghĩa)')}</div>
      ${w.note ? `<div class="note">💡 ${hanify(w.note)}</div>` : ''}
      <div class="row" style="justify-content:center;margin-top:12px">${spkBtns(w.hz)}</div>
      ${s ? `<div class="ex"><span class="han">${esc(s.zh)}</span><div class="py small">${esc(SPY(s))}</div><div>${esc(s.vi || '')}</div></div>` : ''}</div>`;
    wireSay(st); say(w.hz); go.disabled = false; go.textContent = 'Tiếp tục';
    L.check = () => { L.i++; nextItem(); };
  },
  read(it, st, go) {
    const w = it.w, opts = shuffle([w, ...distract(w, 3)]);
    st.innerHTML = `<div class="qtitle">Chữ này nghĩa là gì?</div><div class="prompt">${panda('think')}<div class="speech"><span class="han" style="font-size:40px">${esc(w.hz)}</span> <button class="spk slow" data-say="${esc(w.hz)}">🔊</button></div></div><div class="opts"></div>`;
    wireSay(st);
    choice(st, go, opts, w, o => esc(o.vi)); const c = L.check; L.check = () => verdict(c(), `${w.hz} (${w.py}) = ${esc(w.vi)}`);
  },
  mean(it, st, go) {
    const w = it.w, opts = shuffle([w, ...distract(w, 3, 'hz')]);
    st.innerHTML = `<div class="qtitle">Chọn chữ Hán cho “${esc(w.vi)}”</div><div class="opts g2"></div>`;
    choice(st, go, opts, w, o => `<span class="han">${esc(o.hz)}</span>`, o => say(o.hz)); const c = L.check; L.check = () => verdict(c(), `${w.hz} (${w.py})`);
  },
  listen(it, st, go) {
    const w = it.w, opts = shuffle([w, ...distract(w, 3, 'hz')]);
    st.innerHTML = `<div class="qtitle">Nghe và chọn chữ đúng 🎧</div><div class="row" style="justify-content:center;margin:10px 0 22px">${spkBtns(w.hz, 1)}</div><div class="opts g2"></div>`;
    wireSay(st); setTimeout(() => say(w.hz), 300);
    choice(st, go, opts, w, o => `<span class="han">${esc(o.hz)}</span>`); const c = L.check; L.check = () => verdict(c(), `${w.hz} (${w.py}) ${esc(w.vi)}`);
  },
  listenMean(it, st, go) {
    const w = it.w, opts = shuffle([w, ...distract(w, 3)]);
    st.innerHTML = `<div class="qtitle">Nghe và chọn nghĩa 🎧</div><div class="row" style="justify-content:center;margin:10px 0 22px">${spkBtns(w.hz, 1)}</div><div class="opts"></div>`;
    wireSay(st); setTimeout(() => say(w.hz), 300);
    choice(st, go, opts, w, o => esc(o.vi)); const c = L.check; L.check = () => verdict(c(), `${w.hz} (${w.py}) = ${esc(w.vi)}`);
  },
  tone(it, st, go) {
    const w = it.w, opts = shuffle([w.py, ...toneVariants(w.py)]).map(p => ({ p })); const cor = opts.find(o => o.p === w.py);
    st.innerHTML = `<div class="qtitle">Chọn phiên âm đúng (chú ý thanh điệu)</div><div class="bighan">${esc(w.hz)}</div><p class="center muted">${esc(w.vi)}</p><div class="opts g2"></div>`;
    choice(st, go, opts, cor, o => esc(o.p)); const c = L.check; L.check = () => verdict(c(), w.py);
  },
  match(it, st, go) {
    const W = it.words.slice(0, 5);
    st.innerHTML = `<div class="qtitle">Ghép cặp cho đúng</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div class="opts L"></div><div class="opts Rr"></div></div>`;
    let a = null, b = null, left = W.length, miss = 0;
    const tryPair = () => {
      if (!a || !b) return;
      if (a.w === b.w) { beep(true); a.el.classList.add('good'); b.el.classList.add('good'); const x = a, y = b; setTimeout(() => { x.el.classList.add('done'); y.el.classList.add('done'); }, 250); left--; if (!left) { L.check = () => verdict(miss < 2, '', W); go.disabled = false; go.click(); } }
      else { beep(false); miss++; const x = a, y = b; x.el.classList.add('bad'); y.el.classList.add('bad'); setTimeout(() => { x.el.classList.remove('bad', 'sel'); y.el.classList.remove('bad', 'sel'); }, 400); }
      a = b = null;
    };
    for (const w of shuffle(W)) { const el = h(`<button class="opt"><span class="han" style="font-size:26px">${esc(w.hz)}</span></button>`); el.onclick = () => { $$('.L .opt', st).forEach(x => x.classList.remove('sel')); el.classList.add('sel'); a = { w, el }; say(w.hz); tryPair(); }; $('.L', st).append(el); }
    for (const w of shuffle(W)) { const el = h(`<button class="opt" style="font-size:15px">${esc(w.vi)}</button>`); el.onclick = () => { $$('.Rr .opt', st).forEach(x => x.classList.remove('sel')); el.classList.add('sel'); b = { w, el }; tryPair(); }; $('.Rr', st).append(el); }
  },
  arrange(it, st, go, sk, listen) {
    const s = it.s, toks = s.toks || segment(s.zh);
    const real = toks.filter(t => HAN.test(t));
    const extra = shuffle((DPOOL || [...WM.values()]).map(x => x.hz).filter(x => !real.includes(x))).slice(0, 2);
    const head = listen ? `<div class="qtitle">Nghe rồi xếp lại câu 🎧</div><div class="row" style="justify-content:center;margin-bottom:10px">${spkBtns(s.zh)}</div>`
      : `<div class="qtitle">Dịch câu này sang tiếng Trung</div><div class="prompt">${panda('happy')}<div class="speech">${esc(s.vi || '(nghe để đoán nghĩa)')} <button class="spk slow" data-say="${esc(s.zh)}">🔊</button></div></div>`;
    st.innerHTML = head + `<div class="answer-line l2"></div><div class="tiles"></div><div class="center" style="margin-top:14px"><button class="btn sm ghost" id="tpy">💡 Hiện pinyin</button></div>`;
    $('#tpy', st).onclick = () => st.classList.toggle('showpy');
    wireSay(st); if (listen) setTimeout(() => say(s.zh), 300);
    const line = $('.answer-line', st), pool = $('.tiles', st);
    for (const t of shuffle([...real, ...extra])) {
      const b = h(`<button class="tile" data-t="${esc(t)}">${esc(t)}<small>${esc(PY(t))}</small></button>`); pool.append(b);
      b.onclick = () => { if (b.parentElement === pool) { const g = h(`<span class="tile ghost">${esc(t)}<small>${esc(PY(t))}</small></span>`); b.replaceWith(g); b._g = g; line.append(b); say(t); } else { b._g.replaceWith(b); } go.disabled = !line.children.length; };
    }
    L.check = () => { const ans = $$('.tile', line).map(b => b.dataset.t).join(''); verdict(ans === onlyHan(s.zh), `${esc(s.zh)}<div class="small">${esc(SPY(s))}${s.vi ? ' — ' + esc(s.vi) : ''}</div>`); };
  },
  listenArrange(it, st, go, sk) { R.arrange(it, st, go, sk, true); },
  cloze(it, st, go) {
    const s = it.s, w = it.w; const parts = s.zh.split(w.hz);
    const opts = shuffle([w, ...distract(w, 3, 'hz')]);
    st.innerHTML = `<div class="qtitle">Điền từ còn thiếu</div><div class="cloze">${parts.map(esc).join('<u>＿＿</u>')}</div><p class="center muted">${esc(s.vi || '')}</p><div class="opts g2"></div>`;
    choice(st, go, opts, w, o => `<span class="han">${esc(o.hz)}</span><small>${esc(o.py)}</small>`, o => { $('.cloze u', st).textContent = o.hz; });
    const c = L.check; L.check = () => verdict(c(), `${esc(s.zh)}<div class="small">${esc(SPY(s))}</div>`);
  },
  write(it, st, go, sk) {
    const w = it.w, chars = [...onlyHan(w.hz)]; let k = 0, miss = 0;
    const mode = it.mode || 'auto', cue = it.cue || 'py';
    const outline = mode === 'trace' || (mode === 'auto' && (!prog(w.hz) || prog(w.hz).lv < 2 || it.retry));
    let head;
    if (mode === 'trace' || mode === 'auto') head = `<div class="qtitle">${outline ? 'Tập viết theo nét mờ' : 'Viết chữ'} ✍️</div><div class="wcue"><span class="han">${outline ? esc(w.hz) : ''}</span><b>${esc(w.py)}</b><span>${esc(w.vi)}</span></div>`;
    else if (cue === 'vi') head = `<div class="qtitle">Viết chữ Hán có nghĩa là 🧠</div><div class="wcue big"><b>“${esc(w.vi)}”</b><small class="hid">${esc(w.py)}</small></div>`;
    else if (cue === 'audio') head = `<div class="qtitle">Nghe rồi viết lại 🎧</div><div class="row" style="justify-content:center;margin-bottom:6px">${spkBtns(w.hz)}</div><div class="wcue"><small class="hid">${esc(w.py)} · ${esc(w.vi)}</small></div>`;
    else if (cue === 'ctx') head = `<div class="qtitle">Viết từ còn thiếu vào câu ✍️</div><div class="cloze wctx">${it.s.zh.split(w.hz).map(esc).join(`<u class="blank">${'＿'.repeat(chars.length)}</u>`)}</div><p class="center muted" style="margin:0 0 4px">${esc(it.s.vi || '')}</p><div class="wcue"><small class="hid">${esc(w.py)} · ${esc(w.vi)}</small></div>`;
    else head = `<div class="qtitle">Viết chữ Hán theo pinyin 🧠</div><div class="wcue big"><b class="py">${esc(w.py)}</b><small>${esc(w.vi)}</small></div>`;
    st.innerHTML = head + `<p class="center small muted wprog"></p><div class="wbox"></div>
      <div class="wtools"><button class="btn sm ghost" id="an">👀 Xem cách viết</button><button class="btn sm ghost" id="hint">💡 Gợi ý</button><button class="btn sm ghost" id="rs">↺ Viết lại</button></div>
      <p class="center small muted">${outline ? 'Đồ theo nét mờ, viết đúng thứ tự nét. Nét gần giống là được.' : 'Không có nét mờ, viết theo trí nhớ. Viết sai 1 lần sẽ nháy gợi ý, sai 3 lần app tự vẽ nét đó giúp bạn.'}</p>`;
    wireSay(st); if (cue === 'audio' && mode === 'recall') setTimeout(() => say(w.hz), 300);
    const box = $('.wbox', st), blank = $('.blank', st); let wr;
    const startChar = () => {
      $('.wprog', st).textContent = chars.length > 1 ? `Chữ ${k + 1}/${chars.length}` : '';
      wr = makeWriter(box, chars[k], { size: Math.min(320, innerWidth - 40), hw: { showOutline: outline } });
      const ns = $('.wprog', st), base = chars.length > 1 ? `Chữ ${k + 1}/${chars.length} · ` : '';
      wr.quiz({ showHintAfterMisses: 1, markStrokeCorrectAfterMisses: 3, acceptBackwardsStrokes: true, leniency: outline ? 2 : 1.7,
        onMistake: () => { miss++; FX.shake(box); },
        onCorrectStroke: (d) => { FX.tick(); ns.textContent = `${base}Nét ${d.strokeNum + 1}/${d.strokeNum + 1 + d.strokesRemaining}`; },
        onComplete: () => {
        FX.pop(box); say(chars[k]); k++;
        if (blank) blank.textContent = chars.slice(0, k).join('') + '＿'.repeat(chars.length - k);
        setTimeout(() => k < chars.length ? startChar() : (go.disabled = false, L.check = () => verdict(miss <= (outline ? 3 : 2) * chars.length, `<span class="han">${esc(w.hz)}</span> (${esc(w.py)}) ${esc(w.vi)}`), go.click()), 700);
      } });
    };
    startChar();
    $('#an', st).onclick = () => { miss += 2; wr.cancelQuiz(); wr.showOutline(); wr.animateCharacter({ onComplete: () => { wr.hideCharacter(); startChar(); } }); };
    $('#hint', st).onclick = () => { miss++; const hd = $('.hid:not(.on)', st); if (hd) hd.classList.add('on'); else wr.showOutline(); };
    $('#rs', st).onclick = () => startChar();
    sk.textContent = 'Không viết được lúc này'; sk.onclick = () => { L.i++; nextItem(); };
  },
  strokes(it, st, go) {
    const w = it.w, chars = [...onlyHan(w.hz)]; let ci = 0, wr, tok = 0;
    st.innerHTML = `<div class="qtitle">Xem thứ tự nét 👀</div><div class="wcue"><span class="han">${esc(w.hz)}</span><b>${esc(w.py)}</b><span>${esc(w.vi)}</span></div>
      <div class="row" style="justify-content:center;gap:6px;margin:4px 0 8px" id="sc"></div><div class="wbox"></div><p class="center" id="sn" style="font-weight:800;margin:8px 0 0"></p>
      <div class="wtools"><button class="btn sm blue" id="pl">▶ Xem lại</button><button class="btn sm ghost" id="s1">⏭ Từng nét</button></div><p class="center small muted">Nhìn kỹ thứ tự nét, lát nữa bạn sẽ tự viết.</p>`;
    const box = $('.wbox', st);
    const show = (auto) => {
      if (!$('#sc', st)) return;
      const my = ++tok, ch = chars[ci];
      $('#sc', st).innerHTML = chars.length > 1 ? chars.map((c, i) => `<button class="btn sm ${i === ci ? 'blue' : 'ghost'} han" data-ci="${i}" style="font-size:20px">${c}</button>`).join('') : '';
      $$('[data-ci]', st).forEach(b => b.onclick = () => { ci = +b.dataset.ci; show(false); });
      wr = makeWriter(box, ch, { size: Math.min(240, innerWidth - 80), hw: { showCharacter: false, showOutline: true } });
      $('#sn', st).textContent = '';
      loadChar(ch, d => { if (my === tok && $('#sn', st)) $('#sn', st).textContent = `${ch}: ${d.strokes.length} nét`; });
      let sn = 0; $('#s1', st).onclick = () => { if (sn === 0) wr.hideCharacter(); wr.animateStroke(sn++); };
      $('#pl', st).onclick = () => { sn = 0; wr.animateCharacter(); };
      setTimeout(() => { if (my !== tok || !$('#sc', st)) return; wr.animateCharacter({ onComplete: () => { if (auto && my === tok && ci < chars.length - 1) setTimeout(() => { if (my === tok) { ci++; show(true); } }, 700); } }); }, 300);
    };
    show(true); say(w.hz);
    go.disabled = false; go.textContent = 'Tiếp tục';
    L.check = () => { L.i++; nextItem(); };
  },
  mcq(it, st, go) {
    const opts = shuffle(it.opts.map(t => ({ t }))), cor = opts.find(o => o.t === it.a);
    const blank = it.q.includes('___');
    const zhQ = HAN.test(it.q) && !/[a-z]/i.test(it.q);
    const short = opts.every(o => HAN.test(o.t) && !/[a-z]/i.test(o.t) && onlyHan(o.t).length <= 4);
    st.innerHTML = `<div class="qtitle">${esc(it.title || (blank ? 'Chọn từ đúng để điền vào chỗ trống' : 'Chọn đáp án đúng'))}</div>
      <div class="mqbox">${blank ? `<div class="cloze">${esc(it.q).replace('___', '<u>＿＿</u>')}</div>` : `<div class="mq ${zhQ ? 'zh' : ''}">${hanify(it.q)}</div>`}
      ${zhQ ? `<div class="mpy py">${esc(PY(it.q.replace('___', '＿＿')))}</div><div class="row" style="justify-content:center;gap:8px;margin-top:8px">${it.sayQ ? spkBtns(it.q) : ''}<button class="btn sm ghost" id="tpy">💡 Pinyin</button></div>` : ''}</div>
      <div class="opts ${short ? 'g2' : 'long'}"></div>`;
    wireSay(st); if (it.sayQ) setTimeout(() => say(it.q), 300);
    const tp = $('#tpy', st); if (tp) tp.onclick = () => st.classList.toggle('showpy');
    choice(st, go, opts, cor, o => short ? `<span class="han">${esc(o.t)}</span>` : hanify(o.t), o => { if (blank && HAN.test(o.t) && !/[a-z]/i.test(o.t)) $('.cloze u', st).textContent = o.t; });
    const c = L.check;
    L.check = () => { const ok = c(); verdict(ok, `${hanify(it.a)}${it.why ? `<div class="small">${hanify(it.why)}</div>` : ''}`, (it.tags || []).map(x => WM.get(x)).filter(Boolean)); if (blank) say(it.q.replace('___', it.a)); };
  },
  note(it, st, go) {
    const g = it.g;
    st.innerHTML = `<div class="qtitle">Mẫu câu cần nhớ 📐</div><div class="gcard"><div class="gt han">${esc(g.t)}</div><div class="gv">${esc(g.vi)}</div>
      <ul>${g.rules.map(r => `<li>${r}</li>`).join('')}</ul>
      ${g.exS.map(s => `<div class="gex"><button class="spk slow" data-say="${esc(s.zh)}">🔊</button><div><div class="han">${esc(s.zh)}</div><div class="small py">${esc(SPY(s))}</div><div class="small">${esc(s.vi)}</div></div></div>`).join('')}</div>`;
    wireSay(st); go.disabled = false; go.textContent = 'Đã hiểu';
    L.check = () => { L.i++; nextItem(); };
  },
  passage(it, st, go) {
    st.innerHTML = `<div class="qtitle">${esc(it.title || 'Đọc bài khóa 📜')}</div>${passageHTML(it.text)}`;
    wirePassage(st); go.disabled = false; go.textContent = 'Tiếp tục';
    L.check = () => { L.i++; nextItem(); };
  },
  speak(it, st, go, sk) {
    const w = it.w, s = it.s || ((it.w.hz.length < 2 && Math.random() < .5) ? sentFor(w) : null), target = s ? s.zh : w.hz;
    st.innerHTML = `<div class="qtitle">Nói to câu này 🎤</div><div class="prompt">${panda('happy')}<div class="speech"><div class="han" style="font-size:34px">${esc(target)}</div><div class="py small">${esc(s ? SPY(s) : w.py)}</div><div class="small muted">${esc(s ? (s.vi || '') : w.vi)}</div></div></div>
      <div class="row" style="justify-content:center;margin-bottom:14px">${spkBtns(target)}</div>
      <div class="center"><button class="mic">🎤</button><div class="heard"></div><p class="small muted">Bấm mic rồi đọc. Bấm lần nữa để dừng.</p></div>`;
    wireSay(st);
    const mic = $('.mic', st), heard = $('.heard', st);
    mic.onclick = () => listenOnce(mic, heard, (alts) => {
      const sc = Math.max(...alts.map(a => similar(a, target)));
      heard.innerHTML = `${esc(alts[0] || '…')} <div class="small muted">${esc(PY(alts[0] || ''))} · khớp ${Math.round(sc * 100)}%</div>`;
      L.check = () => verdict(sc >= .7, sc >= .7 ? `Bạn nói khớp ${Math.round(sc * 100)}%` : `${esc(target)} (${esc(s ? SPY(s) : w.py)}) — bạn nói khớp ${Math.round(sc * 100)}%`);
      go.disabled = false;
    });
    sk.textContent = 'Không nói được lúc này'; sk.onclick = () => { L.noSpeak = true; L.i++; nextItem(); };
  },
  make(it, st, go, sk) {
    const w = it.w, s = it.sample ? { zh: it.sample, vi: it.sampleVi } : sentFor(w);
    const need = it.need || [onlyHan(w.hz)];
    st.innerHTML = (it.pattern ? `<div class="qtitle">Đặt câu theo mẫu 📝</div><div class="pat han">${hanify(it.pattern)}</div><p class="muted small center" style="margin-top:-4px">Câu cần có: <span class="han">${need.map(esc).join(' + ')}</span></p>`
      : `<div class="qtitle">Đặt một câu có từ “${esc(w.hz)}” 📝</div><p class="muted" style="margin-top:-6px">${esc(w.py)} · ${esc(w.vi)}</p>`) + `
      <textarea id="mk" placeholder="Gõ câu tiếng Trung (bàn phím tiếng Trung hoặc viết tay) hoặc bấm 🎤 để nói" style="min-height:96px"></textarea>
      <div class="row" style="margin:10px 0"><button class="btn sm blue" id="mmic">🎤 Nói câu</button><button class="btn sm ghost" id="sam">💡 Xem câu mẫu</button></div>
      <input type="text" id="mkvi" placeholder="Nghĩa tiếng Việt của câu (không bắt buộc)"><div id="mko" class="small" style="margin-top:10px"></div>`;
    const ta = $('#mk', st);
    ta.oninput = () => { go.disabled = !onlyHan(ta.value); $('#mko', st).textContent = PY(ta.value); };
    $('#mmic', st).onclick = (e) => listenOnce(e.currentTarget, null, (alts) => { ta.value = alts[0] || ''; ta.oninput(); });
    $('#sam', st).onclick = () => { $('#mko', st).innerHTML = s ? `Mẫu: <span class="han" style="font-size:18px">${esc(s.zh)}</span> <span class="py">${esc(SPY(s))}</span><br>${esc(s.vi || '')}` : 'Mẫu: 我 + ' + esc(w.hz) + ' …'; say(s ? s.zh : w.hz); };
    L.check = () => {
      const v = ta.value.trim(), core = onlyHan(v);
      const miss = need.filter(n => !core.includes(onlyHan(n)));
      if (miss.length) { beep(false); return toast(`Câu cần có: ${miss.join(', ')}. Sửa lại rồi bấm Kiểm tra nhé.`); }
      if (core.length < onlyHan(need.join('')).length + 2) { beep(false); return toast('Câu hơi ngắn, thêm chủ ngữ hoặc tân ngữ nhé.'); }
      const vi = $('#mkvi', st).value.trim();
      S.my.unshift({ zh: v, vi, word: w.hz, at: Date.now(), toks: segment(v) }); save();
      say(v); verdict(true, `${esc(v)}<div class="small">${esc(PY(v))}</div>${s ? `<div class="small">Câu mẫu: <span class="han">${esc(s.zh)}</span> · ${esc(s.vi || '')}</div>` : ''}<div class="small">Đã lưu vào “Câu của tôi”.</div>`);
    };
    sk.textContent = 'Bỏ qua'; sk.onclick = () => { L.i++; nextItem(); };
  }
};

/* ---------- Nhận giọng nói ---------- */
let REC = null;
function stopRec() { try { REC && REC.abort(); } catch {} REC = null; }
function listenOnce(btn, out, done) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast('Máy này chưa hỗ trợ nhận giọng nói. Hãy mở bằng Chrome trên điện thoại.');
  if (REC) { REC.stop(); return; }
  const r = REC = new SR(); r.lang = 'zh-CN'; r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
  btn.classList.add('rec'); let got = [];
  r.onresult = (e) => { const res = e.results[e.results.length - 1]; got = [...res].map(a => a.transcript); if (out) out.textContent = got[0]; if (res.isFinal) done(got); };
  r.onerror = (e) => { toast(e.error === 'not-allowed' ? 'Cần cho phép dùng micro.' : e.error === 'no-speech' ? 'Chưa nghe thấy gì, thử lại nhé.' : 'Lỗi micro: ' + e.error); };
  r.onend = () => { btn.classList.remove('rec'); REC = null; };
  r.start();
}
function similar(a, b) {
  const x = PYplain(onlyHan(a)), y = PYplain(onlyHan(b));
  if (!y.length) return 0;
  const m = Array.from({ length: x.length + 1 }, () => Array(y.length + 1).fill(0));
  for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) m[i][j] = x[i - 1] === y[j - 1] ? m[i - 1][j - 1] + 1 : Math.max(m[i - 1][j], m[i][j - 1]);
  return m[x.length][y.length] / Math.max(x.length, y.length);
}
function segment(z) {
  try { return [...new Intl.Segmenter('zh', { granularity: 'word' }).segment(z)].map(s => s.segment).filter(t => t.trim()); }
  catch { return [...z]; }
}

/* ---------- Nhập nguồn ---------- */
const VI_ONLY = /[ăâđêôơưạảãẹẻẽịỉĩọỏõụủũỳỷỹỵằẳẵặầẩẫậềểễệồổỗộờởỡợừửữựấắếốớứ]/i;
const PY_ONLY = /[āǎēěīǐōǒūǔǖǘǚǜü]|^[a-z\s']+[1-5](\s|$)/i;
function parseSource(text, autoWords) {
  const words = [], sents = [], seen = new Set();
  const addW = (hz, py, vi) => { hz = hz.trim(); if (!hz || seen.has(hz)) return; seen.add(hz); words.push({ hz, py: py || PY(hz).replace(/ /g, ''), vi: vi || '' }); };
  const isSent = (z) => /[。！？!?，,]/.test(z) || onlyHan(z).length > 4;
  let last = null;
  for (let line of text.split(/\r?\n/)) {
    line = line.trim(); if (!line) continue;
    const parts = line.split(/\s*(?:\||\t|=|：|:|\s[-–—]\s)\s*/).map(s => s.trim()).filter(Boolean);
    if (!HAN.test(line)) { if (last && !last.vi) last.vi = line; continue; }
    if (parts.length >= 2) {
      const zh = parts.find(p => HAN.test(p)); const rest = parts.filter(p => p !== zh);
      let py = '', vi = '';
      if (rest.length >= 2) { py = rest[0]; vi = rest.slice(1).join(', '); if (VI_ONLY.test(py) && !VI_ONLY.test(rest[1])) [py, vi] = [rest[1], rest.filter(x => x !== rest[1]).join(', ')]; }
      else if (rest.length === 1) { if (PY_ONLY.test(rest[0]) && !VI_ONLY.test(rest[0])) py = rest[0]; else vi = rest[0]; }
      if (/\d/.test(py)) { try { py = window.pinyinPro.convert(py); } catch {} }
      if (isSent(zh)) { const s = { zh, vi, toks: segment(zh) }; sents.push(s); last = s; }
      else { addW(zh, py, vi); last = words.find(w => w.hz === zh.trim()); }
      continue;
    }
    // chỉ có chữ Hán: danh sách từ hoặc đoạn văn
    const toks = line.split(/[\s、,，;；]+/).filter(Boolean);
    if (toks.length > 1 && toks.every(t => onlyHan(t).length <= 4 && !/[。！？]/.test(t))) { toks.forEach(t => addW(onlyHan(t))); last = null; continue; }
    const ss = line.match(/[^。！？!?]+[。！？!?]?/g) || [line];
    for (const z of ss) { if (onlyHan(z)) { const s = { zh: z.trim(), vi: '', toks: segment(z.trim()) }; sents.push(s); last = s; } }
  }
  if (autoWords) for (const s of sents) for (const t of s.toks) if (onlyHan(t) && onlyHan(t).length >= 1 && !seen.has(t)) {
    const known = WM.get(t); addW(t, known?.py, known?.vi);
  }
  return { words, sents };
}

/* ---------- Bài 16 trên lớp: 30 bài ---------- */
function passageHTML(T) {
  return `<div class="row wrap" style="margin-bottom:10px;gap:8px"><button class="btn sm blue" data-all>🔊 Nghe cả bài</button><button class="btn sm ghost" data-tg="showpy">Pinyin</button><button class="btn sm ghost" data-tg="showvi">Nghĩa</button></div>
    <div class="psg showpy">${T.map(s => `<div class="pl" data-say="${esc(s.zh)}"><div class="han">${esc(s.zh)}</div><div class="py small">${esc(SPY(s))}</div><div class="vi small">${esc(s.vi)}</div></div>`).join('')}</div>
    <p class="small muted center">Chạm vào từng câu để nghe.</p>`;
}
function wirePassage(root) {
  wireSay(root);
  const psg = $('.psg', root);
  $$('[data-tg]', root).forEach(b => b.onclick = () => psg.classList.toggle(b.dataset.tg));
  const all = $('[data-all]', root); if (all) all.onclick = () => say($$('.pl', psg).map(p => p.dataset.say).join(''));
}
const C16 = (() => {
  if (!window.B16) return null;
  const U = () => UNITS.find(u => u.id === 'b16');
  const words = () => U().words;
  const W = (hz) => words().find(w => w.hz === hz);
  const SS = () => U().sents;
  const text = B16.text.map(([z, vi]) => ({ toks: z.split(' '), zh: z.replace(/ /g, ''), vi }));
  const tagsOf = (str) => words().filter(w => str.includes(w.hz)).map(w => w.hz);
  const sIn = (hz) => SS().filter(s => s.zh.includes(hz));
  const sOf = (hz) => SS().filter(s => s.zh.includes(hz) || s.tag === hz);
  const focus = (s) => W(s.tag || tagsOf(s.zh)[0]);
  const MCQ = B16.mcq.map(([q, o, why, g]) => ({ type: 'mcq', q, opts: o, a: o[0], why, g, tags: tagsOf(q.replace(/“.*?”/g, '') + o[0]) }));
  const QUIZ = B16.quiz.map(([q, o, why]) => ({ type: 'mcq', title: 'Đọc hiểu bài khóa', q, opts: o, a: o[0], why, sayQ: !/[a-z]/i.test(q), tags: tagsOf(why) }));
  const MK = B16.make.map(([p, need, sample, vi, g]) => ({ p, need, sample, vi, g }));
  const pool = () => words();
  const allS = () => SS().concat(text);
  const I = {
    intro: w => ({ type: 'intro', w, s: sIn(w.hz)[0] }),
    strokes: w => ({ type: 'strokes', w }),
    trace: w => ({ type: 'write', w, mode: 'trace' }),
    rec: (w, cue = 'py') => ({ type: 'write', w, mode: 'recall', cue }),
    ctx: (w, s) => { s = s || pick(sIn(w.hz)); return s ? { type: 'write', w, mode: 'recall', cue: 'ctx', s } : I.rec(w, 'vi'); },
    read: w => ({ type: 'read', w }), mean: w => ({ type: 'mean', w }), listen: w => ({ type: 'listen', w }), tone: w => ({ type: 'tone', w }),
    cloze: (w, s) => { s = s || pick(sIn(w.hz)); return s ? { type: 'cloze', w, s } : I.mean(w); },
    arr: (s, listen, w) => ({ type: listen ? 'listenArrange' : 'arrange', w: w || focus(s), s }),
    smean: s => ({ type: 'mcq', title: 'Câu này nghĩa là gì?', q: s.zh, sayQ: true, opts: [s.vi, ...shuffle(allS().filter(x => x.vi && x.vi !== s.vi)).slice(0, 3).map(x => x.vi)], a: s.vi, tags: tagsOf(s.zh) }),
    speak: (w, s) => ({ type: 'speak', w: w || focus(s) || words()[0], s }),
    match: ws => ({ type: 'match', words: ws.slice(0, 5) }),
    make: m => ({ type: 'make', w: W(tagsOf(m.need.join(''))[0] || tagsOf(m.sample)[0]) || words()[0], pattern: m.p, need: m.need, sample: m.sample, sampleVi: m.vi }),
    passage: () => ({ type: 'passage', text }),
  };
  const makeFor = (w) => MK.find(m => m.need.some(n => n.includes(w.hz))) || { p: `… ${w.hz} …`, need: [w.hz], sample: (sIn(w.hz)[0] || {}).zh, vi: (sIn(w.hz)[0] || {}).vi };
  const fillMatch = (ws) => ws.concat(shuffle(words().filter(x => !ws.includes(x))).sort((a, b) => (S.prog[b.hz] ? 1 : 0) - (S.prog[a.hz] ? 1 : 0))).slice(0, Math.max(4, ws.length));
  const G = (hzs) => hzs.map(W);

  // Chương 1: học từ mới
  // Bài học từ mới: học trước (giới thiệu, xem nét, đồ chữ), rồi luyện từ dễ đến khó.
  function learn(hzs, n) {
    const ws = G(hzs), T = target(n), rvN = n === 1 ? 0 : Math.round(T * .2);
    const A = ws.flatMap(w => [I.intro(w), I.strokes(w), I.trace(w)]);
    // Mỗi mức: các câu của từng từ, xen kẽ từ và đổi từ đứng đầu để từ nào cũng được luyện.
    const mix = (j, f) => { const per = ws.map(f), r = []; for (let k = 0; per.some(x => x.length); k++) { const w = per[(k + j) % per.length]; if (w.length) r.push(w.shift()); if (k > 50) break; } return r; };
    const lv = [
      mix(0, w => [I.read(w), I.mean(w)]),
      mix(1, w => [I.listen(w), I.rec(w, 'py')]),
      mix(2, w => { const ss = sIn(w.hz); return [I.cloze(w, ss[0]), I.arr(ss[0] || pick(SS()), false, w)]; }),
      mix(3, w => [I.rec(w, 'vi'), I.tone(w)]),
      mix(4, w => { const ss = sIn(w.hz); return [I.rec(w, 'audio'), I.ctx(w), ...(ss[1] ? [I.arr(ss[1], true, w)] : [])]; }),
      T >= 16 ? ws.slice(0, 1).map(w => I.make(makeFor(w))) : [],
    ];
    let budget = Math.max(0, T - rvN - A.length); const out = lv.map(() => []), idx = lv.map(() => 0);
    // Lấy lần lượt mỗi mức một câu để bài nào cũng có đủ kiểu, rồi xếp từ dễ đến khó.
    while (budget > 0 && lv.some((g, j) => idx[j] < g.length)) for (let j = 0; j < lv.length && budget > 0; j++) if (idx[j] < lv[j].length) { out[j].push(lv[j][idx[j]++]); budget--; }
    const prior = known(n).map(W).filter(Boolean);
    const m = prior.length + ws.length >= 4 && n > 1 ? [I.match(ws.concat(shuffle(prior)).slice(0, Math.min(5, ws.length + prior.length)))] : [];
    return [...A, ...out.flat().slice(0, 2), ...m, ...out.flat().slice(2)];
  }
  function review1() {
    const ws = shuffle(words());
    return [I.match(ws.slice(0, 5)), ...ws.slice(0, 8).map(w => I.rec(w, 'py')), ...shuffle(ws.slice(8, 13).map(I.mean).concat(ws.slice(13).map(I.listen))),
      I.match(ws.slice(5, 10)), ...shuffle(ws).slice(0, 5).map(w => I.cloze(w)), ...shuffle(SS()).slice(0, 5).map(s => I.arr(s)), ...shuffle(MCQ.filter(m => m.g === 'w')).slice(0, 4)];
  }
  // Chương 2: luyện viết
  function writeL(hzs, extraRecall) {
    const ws = G(hzs);
    const A = ws.flatMap(w => [I.strokes(w), I.trace(w)]);
    const B = shuffle(ws.flatMap(w => [I.rec(w, 'py'), I.mean(w)]));
    const C = shuffle(ws.flatMap(w => [I.rec(w, 'vi'), I.rec(w, 'audio'), I.ctx(w)]));
    const E = extraRecall ? shuffle(words().filter(w => !hzs.includes(w.hz))).slice(0, extraRecall).map(w => I.rec(w, pick(['vi', 'audio', 'py']))) : [];
    return [...A, ...B, I.match(fillMatch(ws)), ...C, ...E];
  }
  // Chương 3: ghép câu
  function sentL(ids) {
    const ss = ids.map(i => SS()[i]), n = ss.length;
    const lw = [...new Set(ss.flatMap(s => tagsOf(s.zh).concat(s.tag || [])))];
    const b = shuffle(ss).slice(0, Math.min(n, 5)).map(I.smean);
    const a = ss.map(s => I.arr(s));
    const c = shuffle(ss.map((s, i) => { const w = focus(s); return i % 2 && w && s.zh.includes(w.hz) ? I.ctx(w, s) : I.arr(s, true); }));
    const d = shuffle(ss.filter(s => focus(s) && s.zh.includes(focus(s).hz))).slice(0, Math.min(n, 5)).map(s => I.cloze(focus(s), s));
    const m = shuffle(MCQ.filter(q => q.tags.some(t => lw.includes(t)))).slice(0, 3);
    const mk = shuffle(MK.filter(x => x.g !== 't' && x.need.some(nd => lw.some(t => nd.includes(t))))).slice(0, 2).map(I.make);
    const again = shuffle(ss).slice(0, n <= 6 ? 3 : 2).map(s => I.arr(s, true));
    return [...b.slice(0, 2), ...shuffle([...a, ...b.slice(2)]), ...shuffle([...c, ...d]), ...m, ...mk, ...again];
  }
  // Chương 4: mẫu câu
  function patL(g, main) {
    const G0 = B16.grammar[g], ex = G0.ex.map(i => SS()[i]);
    const more = shuffle([...new Set(main.flatMap(sOf))].filter(s => !ex.includes(s))).slice(0, 5);
    return [{ type: 'note', g: { ...G0, exS: ex } }, ...ex.map(s => I.arr(s)), ...shuffle(MCQ.filter(q => q.g === g)),
      ...ex.slice(0, 2).map(s => I.arr(s, true)), ...MK.filter(m => m.g === g).map(I.make), ...shuffle(more.map(s => I.arr(s))),
      ...shuffle(ex.concat(more)).filter(s => focus(s) && s.zh.includes(focus(s).hz)).slice(0, 4).map(s => I.ctx(focus(s), s)),
      ...shuffle(ex.concat(more)).slice(0, 3).map(I.smean), ...G(main).flatMap(w => [I.rec(w, 'vi'), I.rec(w, 'audio')])];
  }
  // Chương 5: bài khóa
  function text1() {
    const ks = text.filter(s => onlyHan(s.zh).length <= 16);
    return [I.passage(), ...text.map(I.smean), ...text.map(s => I.arr(s)), ...ks.slice(0, 4).map(s => I.arr(s, true)),
      ...shuffle(text).slice(0, 3).map(s => I.speak(null, s)), ...shuffle(text.filter(focus)).slice(0, 5).map(s => I.cloze(focus(s), s)),
      ...shuffle(text.filter(focus)).slice(0, 4).map(s => I.ctx(focus(s), s)), { ...I.passage(), title: 'Đọc lại bài khóa lần nữa 📜' }];
  }
  function text2() {
    const out = [I.passage()];
    for (const s of text) { const t = shuffle(tagsOf(s.zh)); if (t[0]) out.push(I.cloze(W(t[0]), s)); if (t[1]) out.push(I.ctx(W(t[1]), s)); }
    const tw = [...new Set(text.flatMap(s => tagsOf(s.zh)))];
    return out.concat(shuffle(MCQ.filter(q => q.g === 'w' && q.tags.some(t => tw.includes(t)))).slice(0, 5), shuffle(text).slice(0, 5).map(s => I.arr(s, true)), shuffle(tw).slice(0, 6).map(hz => I.rec(W(hz), 'audio')),
      shuffle(text).slice(0, 3).map(s => I.arr(s)), { ...I.passage(), title: 'Đọc lại bài khóa lần nữa 📜' });
  }
  function text3() {
    const qs = B16.questions.map(([zh, vi]) => ({ zh, vi }));
    return [I.passage(), ...QUIZ, ...MK.filter(m => m.g === 't').map(I.make), ...[5, 48, 29, 39].map(i => I.arr(SS()[i])),
      ...shuffle(text).slice(0, 4).map(s => I.arr(s, true)), ...qs.map(s => I.speak(null, s)), ...qs.map(I.smean), ...shuffle(text.filter(focus)).slice(0, 4).map(s => I.ctx(focus(s), s))];
  }
  // Chương 6: kiểm tra
  function test1() { const ws = shuffle(words()); return shuffle([...shuffle(MCQ).slice(0, 22), ...ws.slice(0, 3).map(I.read), ...ws.slice(3, 5).map(I.mean), ...ws.slice(5, 7).map(I.tone), { type: 'listenMean', w: ws[7] }]); }
  function test2() { return [...shuffle(words()).map(w => I.rec(w, 'vi')), ...shuffle(SS()).slice(0, 10).map((s, i) => I.arr(s, i % 2 === 1)), ...shuffle(MK.filter(m => m.g !== 't')).slice(0, 3).map(I.make)]; }
  function test3() { return [...shuffle(words()).map((w, i) => I.rec(w, i % 2 ? 'audio' : 'vi')), ...shuffle(QUIZ).slice(0, 4), ...shuffle(MCQ).slice(0, 6), ...shuffle(allS()).slice(0, 5).map(s => I.arr(s, true))]; }

  const CH = [
    { t: 'Chương 1 · Học từ mới', d: 'Mỗi bài 2–3 từ: xem nét, đồ chữ, viết nhớ, ghép câu', icon: '📖', color: '#ff5a5f' },
    { t: 'Chương 2 · Luyện viết thật chắc', d: 'Viết theo pinyin, theo nghĩa, nghe rồi viết, viết vào câu', icon: '✍️', color: '#ff9f1c' },
    { t: 'Chương 3 · Ghép từ thành câu', d: 'Xếp câu theo nghĩa, nghe xếp câu, điền từ', icon: '🧩', color: '#2ec4b6' },
    { t: 'Chương 4 · Đặt câu theo mẫu', d: 'Mẫu câu trên lớp, trắc nghiệm ngữ pháp, tự đặt câu', icon: '📐', color: '#5f7cff' },
    { t: 'Chương 5 · Bài khóa', d: 'Đọc, điền từ vào bài, trả lời câu hỏi', icon: '📜', color: '#9b5de5' },
    { t: 'Chương 6 · Kiểm tra', d: 'Trắc nghiệm 30 câu, viết hết 19 từ, thi cuối', icon: '🏆', color: '#ef476f' },
  ];
  const LS = [
    [0, '结婚 · 婚礼', 'Kết hôn, đám cưới', () => learn(['结婚', '婚礼'], 1)],
    [0, '送 · 礼物', 'Tặng, món quà', () => learn(['送', '礼物'], 2)],
    [0, '份 · 少', 'Lượng từ “món”, ít', () => learn(['份', '少'], 3)],
    [0, '参加 · 重要', 'Tham dự, quan trọng', () => learn(['参加', '重要'], 4)],
    [0, '应该 · 希望', 'Nên, mong muốn', () => learn(['应该', '希望'], 5)],
    [0, '事情 · 特殊', 'Việc, đặc biệt', () => learn(['事情', '特殊'], 6)],
    [0, '合适 · 需要', 'Phù hợp, cần', () => learn(['合适', '需要'], 7)],
    [0, '知道 · 觉得', 'Biết, cảm thấy', () => learn(['知道', '觉得'], 8)],
    [0, '但是 · 可是 · 还是', 'Nhưng, vẫn nên', () => learn(['但是', '可是', '还是'], 9)],
    [0, 'Ôn tập 19 từ mới', 'Ghép cặp, viết nhớ, nghe, điền từ', review1],
    [1, 'Viết: 结婚 婚礼 参加 重要 礼物', 'Đồ chữ, viết nhớ theo pinyin, nghĩa, âm thanh', () => writeL(['结婚', '婚礼', '参加', '重要', '礼物'])],
    [1, 'Viết: 送 份 少 应该 希望', 'Đồ chữ, viết nhớ theo pinyin, nghĩa, âm thanh', () => writeL(['送', '份', '少', '应该', '希望'])],
    [1, 'Viết: 事情 特殊 合适 需要 知道', 'Đồ chữ, viết nhớ theo pinyin, nghĩa, âm thanh', () => writeL(['事情', '特殊', '合适', '需要', '知道'])],
    [1, 'Viết: 觉得 但是 可是 还是', 'Viết nhớ, thêm ôn từ cũ', () => writeL(['觉得', '但是', '可是', '还是'], 8)],
    [2, 'Câu với 结婚, 婚礼', 'Câu ví dụ trên lớp', () => sentL([0, 1, 2, 3, 4, 5, 33])],
    [2, 'Câu với 送', 'Tặng, đưa đi, mang đến', () => sentL([6, 7, 8, 9, 10, 12, 11])],
    [2, 'Câu với 份, 少, 应该', 'Một món quà, không ít, nên', () => sentL([14, 15, 16, 17, 18, 19, 20])],
    [2, 'Câu với 应该, 希望', 'Chắc là, mong muốn', () => sentL([21, 22, 23, 24, 25, 26, 27, 28])],
    [2, 'Câu với 参加, 重要, 事情, 特殊', 'Dự đám cưới, việc quan trọng', () => sentL([29, 31, 32, 34, 35, 36, 37, 38])],
    [2, 'Câu với 合适, 需要, 觉得, 但是…', 'Các từ còn lại trong bài', () => sentL([13, 30, 40, 41, 42, 43, 44, 45, 46, 47])],
    [3, '跟 + ai + 结婚', 'Kết hôn với ai, 结过婚, 还没结婚', () => patL('g1', ['结婚', '婚礼'])],
    [3, '送 + ai + 一份礼物', 'Tặng ai, đưa ai đi, mang đến', () => patL('g2', ['送', '份', '礼物'])],
    [3, '应该 + động từ', 'Nên làm gì, chắc là', () => patL('g3', ['应该', '少'])],
    [3, '希望 + (ai) + làm gì', 'Mong muốn, 参加婚礼', () => patL('g4', ['希望', '参加'])],
    [4, 'Đọc và ghép bài khóa', 'Hiểu từng câu, xếp lại câu', text1],
    [4, 'Điền từ vào bài khóa', 'Chọn từ và viết từ vào chỗ trống', text2],
    [4, 'Trả lời câu hỏi', 'Đọc hiểu, đặt câu trả lời', text3],
    [5, 'Kiểm tra trắc nghiệm', '30 câu chọn đáp án đúng', test1],
    [5, 'Kiểm tra viết và ghép câu', 'Viết đủ 19 từ, ghép 10 câu', test2],
    [5, 'Thi cuối bài 16', 'Viết nhớ 19 từ, đọc hiểu, ghép câu', test3],
  ].map(([c, t, d, build], i) => ({ n: i + 1, c, t, d, raw: build }));
  // Độ dài bài tăng dần: bài 1 khoảng 12 câu, bài 30 khoảng 40 câu.
  const target = (n) => Math.round(12 + 28 * (n - 1) / 29);
  // Từ mới của từng bài ở chương 1, để biết bài sau được ôn những từ nào.
  const NEWW = [['结婚', '婚礼'], ['送', '礼物'], ['份', '少'], ['参加', '重要'], ['应该', '希望'], ['事情', '特殊'], ['合适', '需要'], ['知道', '觉得'], ['但是', '可是', '还是']];
  const known = (n) => n <= 9 ? NEWW.slice(0, n - 1).flat() : words().map(w => w.hz);
  const isLead = (x, seen, c) => {
    if (['intro', 'note', 'passage'].includes(x.type) || (x.type === 'strokes' && c === 0)) return true;
    if (c <= 1 && x.type === 'write' && x.mode === 'trace' && x.w && !seen.has(x.w.hz)) { seen.add(x.w.hz); return true; }
    return false;
  };
  function trim(items, k, c) {
    const seen = new Set(), lead = new Set(items.filter(x => isLead(x, seen, c)));
    const rest = items.filter(x => !lead.has(x)), m = Math.max(0, k - lead.size);
    if (rest.length <= m) return items;
    const keep = new Set(); for (let j = 0; j < m; j++) keep.add(rest[Math.floor((j + .5) * rest.length / m)]);
    return items.filter(x => lead.has(x) || keep.has(x));
  }
  // Câu ôn tập từ cũ: ưu tiên từ hay sai, trộn nhiều kiểu.
  function review(n, k, avoid) {
    const ks = known(n).filter(hz => !avoid.includes(hz)).map(W).filter(Boolean);
    if (!ks.length || k <= 0) return [];
    const score = (w) => { const p = S.prog[w.hz]; return p ? (p.wrong || 0) * 2 - (p.lv || 0) + Math.random() : 3 + Math.random(); };
    const order = ks.slice().sort((a, b) => score(b) - score(a));
    const mk = [w => I.rec(w, 'py'), w => I.mean(w), w => I.cloze(w), w => I.rec(w, 'vi'), w => { const ss = sIn(w.hz); return ss.length ? I.arr(pick(ss), Math.random() < .4, w) : I.read(w); }, w => I.rec(w, 'audio'), w => I.read(w), w => I.ctx(w)];
    const out = []; for (let j = 0; j < k; j++) { const x = mk[(j + n) % mk.length](order[j % order.length]); if (x) out.push({ ...x, rv: true }); }
    return out;
  }
  LS.forEach(l => {
    l.build = () => {
      const T = target(l.n), all = l.raw().filter(Boolean);
      const own = l.n <= 9 ? NEWW[l.n - 1] : [];
      const rvN = l.n === 1 ? 0 : l.n <= 9 ? Math.round(T * .2) : l.c >= 5 ? Math.max(0, T - all.length) : Math.max(Math.round(T * (l.n <= 9 ? .2 : .25)), T - all.length);
      const core = l.c >= 5 ? all : trim(all, T - rvN, l.c);
      const rv = review(l.n, Math.min(rvN, T - core.length), own);
      // Học trước, ôn trộn vào nửa sau của bài.
      const out = core.slice(), start = Math.ceil(out.length * .4);
      rv.forEach((x, j) => { const pos = start + Math.round((j + 1) * (out.length - start) / (rv.length + 1)) + j; out.splice(pos, 0, x); });
      return out;
    };
  });
  const cnt = {};
  function counts(l) {
    if (cnt[l.n]) return cnt[l.n];
    const it = l.build(), K = { w: 0, s: 0, q: 0, r: it.filter(x => x.rv).length };
    for (const x of it) { if (['write', 'strokes'].includes(x.type)) K.w++; else if (['arrange', 'listenArrange', 'make', 'cloze'].includes(x.type)) K.s++; else if (['mcq', 'read', 'mean', 'listen', 'listenMean', 'tone', 'match', 'speak'].includes(x.type)) K.q++; }
    K.n = it.length; return cnt[l.n] = K;
  }
  return { CH, LS, words, text, W, pool, counts, sOf };
})();
function startC16(l) {
  startSession(l.build(), { pool: C16.pool(), onDone: acc => { S.c16.best[l.n] = Math.max(acc, S.c16.best[l.n] || 0); save(); } });
}
function pgCourse(pg) {
  const C = C16, core = C.words(), tab = S.c16.tab;
  const mast = core.filter(w => S.prog[w.hz] && S.prog[w.hz].lv >= 3).length, seen = core.filter(w => S.prog[w.hz]).length;
  const done = C.LS.filter(l => S.c16.best[l.n] != null).length;
  pg.innerHTML = `<div class="c16hero"><div class="tag">BÀI 16 · TRÊN LỚP</div><div class="t han">${esc(B16.title)}</div><div class="v">${esc(B16.vi)}</div>
    <div class="c16bars"><div><span>Bài đã học</span><b>${done}/30</b><div class="goal"><i style="width:${100 * done / 30}%"></i></div></div>
    <div><span>Từ đã thuộc</span><b>${mast}/${core.length}</b><div class="goal"><i style="width:${100 * mast / core.length}%"></i></div></div></div></div>
    <div class="wtabs"><button data-c="path">🗺️ 30 bài học</button><button data-c="words">📚 Từ mới</button><button data-c="text">📜 Bài khóa</button></div><div id="c16"></div>`;
  $$('[data-c]', pg).forEach(b => { b.classList.toggle('on', b.dataset.c === tab); b.onclick = () => { S.c16.tab = b.dataset.c; save(); render(); }; });
  const box = $('#c16');
  if (tab === 'words') {
    box.innerHTML = `<p class="small muted">${seen}/${core.length} từ đã học, ${mast} từ đã thuộc (★★★ trở lên). Bấm ✍️ để luyện viết riêng từng từ.</p>
      <button class="btn block green" id="qr" style="margin-bottom:12px">🧠 Ôn nhanh 19 từ</button>` +
      core.map(w => { const p = S.prog[w.hz], s = C.sOf(w.hz)[0];
        return `<div class="wcard"><div class="wh"><span class="han">${esc(w.hz)}</span><div style="flex:1;min-width:0"><b class="py">${esc(w.py)}</b> <span class="pos">${esc(w.pos)}</span><div>${esc(w.vi)}</div></div><button class="spk slow" data-say="${esc(w.hz)}">🔊</button></div>
        <div class="note">💡 ${hanify(w.note)}</div>
        ${s ? `<div class="wex" data-say="${esc(s.zh)}"><span class="han">${esc(s.zh)}</span><div class="py small">${esc(SPY(s))}</div><div class="small">${esc(s.vi)}</div></div>` : ''}
        <div class="row"><div class="lvl" style="flex:1;margin:0"><i style="width:${p ? p.lv * 20 : 0}%"></i></div><span class="small muted">${p ? '★'.repeat(p.lv) || 'mới học' : 'chưa học'}</span><button class="btn sm blue" data-w="${esc(w.hz)}">✍️ Viết</button></div></div>`; }).join('') +
      `<h2 style="margin-top:20px">Từ mở rộng trong câu ví dụ</h2><div class="card xlist">${B16.extra.map(([hz, py, vi]) => `<div data-say="${esc(hz)}"><span class="han">${esc(hz)}</span><b>${esc(py)}</b><span>${esc(vi)}</span></div>`).join('')}</div>`;
    wireSay(box);
    $('#qr').onclick = () => startSession(shuffle(core).flatMap(w => [{ type: pick(['read', 'mean', 'listen']), w }, { type: 'write', w, mode: 'recall', cue: pick(['py', 'vi']) }]).slice(0, 30), { pool: core });
    $$('[data-w]', box).forEach(b => b.onclick = () => { WSEL = b.dataset.w; WMODE = 'learn'; go('write'); });
  } else if (tab === 'text') {
    box.innerHTML = `<div class="card">${passageHTML(C.text)}</div><div class="card"><b>Câu hỏi trong sách</b>${B16.questions.map(([zh, vi]) => `<div class="wex" data-say="${esc(zh)}"><span class="han">${esc(zh)}</span><div class="py small">${esc(PY(zh))}</div><div class="small">${esc(vi)}</div></div>`).join('')}</div>
      <button class="btn block" id="tx">Luyện bài khóa (bài 25)</button>`;
    wirePassage(box); $('#tx').onclick = () => startC16(C.LS[24]);
  } else {
    const cur = C.LS.find(l => S.c16.best[l.n] == null);
    box.innerHTML = '';
    C.CH.forEach((ch, ci) => {
      const el = h(`<div class="chap"><div class="unit-head" style="background:${ch.color}"><div class="ui">${ch.icon}</div><div><div class="un">${esc(ch.t)}</div><div class="ud">${esc(ch.d)}</div></div></div><div class="lcards"></div></div>`);
      for (const l of C.LS.filter(x => x.c === ci)) {
        const b = S.c16.best[l.n], k = C.counts(l), isCur = l === cur;
        const stars = b == null ? '' : b >= 95 ? '⭐⭐⭐' : b >= 80 ? '⭐⭐' : '⭐';
        const c = h(`<button class="lcard ${b != null ? 'fin' : ''} ${isCur ? 'cur' : ''}"><div class="ln" style="background:${b != null ? 'var(--gold)' : ch.color}">${b != null ? '✓' : l.n}</div>
          <div class="lt"><b><span class="muted">Bài ${l.n}.</span> ${hanify(l.t)}</b><span>${esc(l.d)}</span><div class="lc">✍️ ${k.w} viết · 🧩 ${k.s} câu · ✅ ${k.q} chọn${k.r ? ` · 🔁 ${k.r} ôn` : ''} · <b style="white-space:nowrap">${k.n} câu</b></div></div>
          <div class="ls">${b != null ? `<span>${stars}</span><small>${b}%</small>` : isCur ? '<span class="go">HỌC</span>' : ''}</div></button>`);
        c.onclick = () => startC16(l);
        $('.lcards', el).append(c);
      }
      box.append(el);
    });
  }
}

/* ---------- Các trang ---------- */
let TAB = 'home';
function render() {
  refreshData();
  const app = $('#app');
  const xpToday = S.days[todayKey()] || 0;
  app.innerHTML = `<div class="topbar"><div class="brand">${panda('happy', '')}<span>Gấu Trúc<br><small style="font-size:12px;color:var(--red)">Học tiếng Trung</small></span></div>
    <div class="chip fire">🔥 ${streak()}</div><div class="chip xp">⚡ ${xpToday}</div></div><div class="page" id="pg"></div>`;
  ({ home: pgHome, course: pgCourse, review: pgReview, write: pgWrite, source: pgSource, me: pgMe })[TAB]($('#pg'));
  $$('.nav button').forEach(b => b.classList.toggle('on', b.dataset.t === TAB));
}
function go(t) { TAB = t; render(); scrollTo(0, 0); }

function pgHome(pg) {
  const xp = S.days[todayKey()] || 0, goal = S.set.goal, due = dueWords().length;
  pg.innerHTML = `<div class="hero">${panda(xp >= goal ? 'cheer' : 'happy')}<div style="flex:1"><div class="t1">你好, ${esc(S.name)}!</div>
    <div class="t2">${xp >= goal ? 'Đã đạt mục tiêu hôm nay 🎉' : `Mục tiêu hôm nay: ${xp}/${goal} XP`}</div><div class="goal"><i style="width:${Math.min(100, 100 * xp / goal)}%"></i></div></div></div>
    <div class="review-card"><div class="big">🧠</div><div class="tx"><b>${due ? due + ' từ cần ôn' : 'Chưa có từ cần ôn'}</b><div class="small muted">${learned().length} từ đã học · ôn đúng lúc để nhớ lâu</div></div>
    <button class="btn sm ${due ? '' : 'ghost'}" id="rv">Ôn ngay</button></div>${C16 ? `<button class="home16" id="h16"><div class="i">📕</div><div class="tx"><b>Bài 16 trên lớp</b><span class="han">${esc(B16.title)}</span><small>${C16.LS.filter(l => S.c16.best[l.n] != null).length}/30 bài · viết chữ, ghép câu, trắc nghiệm</small></div><span class="arrow">›</span></button>` : ''}<div id="units"></div>`;
  $('#rv').onclick = () => startSession(reviewSet(due ? dueWords() : learned(), 10), {});
  if ($('#h16')) $('#h16').onclick = () => go('course');
  const box = $('#units'); let firstOpen = true;
  const offs = [0, 46, 70, 46, 0, -46, -70, -46];
  for (const u of UNITS) {
    if (u.hidden) continue;
    const n = Math.ceil(u.words.length / 5) + (u.sents.length ? 1 : 0);
    const el = h(`<div class="unit"><div class="unit-head" style="background:${u.color || '#ff4b4b'}"><div class="ui">${u.icon || '📘'}</div><div><div class="un">${esc(u.name)}</div><div class="ud">${esc(u.desc || (u.words.length + ' từ · ' + u.sents.length + ' câu'))}</div></div></div><div class="path"></div></div>`);
    const path = $('.path', el);
    for (let i = 0; i < n; i++) {
      const key = u.id + '-' + i, done = S.done[key] || 0, isRev = i === n - 1 && u.sents.length;
      const cur = !done && firstOpen; if (cur) firstOpen = false;
      const icon = isRev ? '🏆' : done ? '⭐' : ['📖', '🎧', '✍️', '🗣️', '🧩'][i % 5];
      const b = h(`<button class="node ${done ? 'gold' : (!cur && !done ? 'lock' : '')}" style="background:${u.color};box-shadow:0 6px 0 rgba(0,0,0,.22);transform:translateX(${offs[i % 8]}px)">${icon}${done > 1 ? `<span class="crown">👑</span>` : ''}${cur ? '<span class="bubble">BẮT ĐẦU</span>' : ''}</button>`);
      b.onclick = () => {
        const items = isRev ? sentenceReview(u) : buildLesson(u, i);
        startSession(items, { doneKey: key });
      };
      path.append(b);
    }
    box.append(el);
  }
  if (!S.units.length) box.append(h(`<div class="card center"><p>📥 Muốn học từ của riêng bạn?</p><button class="btn blue sm" id="gs">Thêm nguồn từ vựng</button></div>`)), $('#gs').onclick = () => go('source');
}
function sentenceReview(u) {
  const out = [];
  for (const s of shuffle(u.sents).slice(0, 4)) { const w = u.words.find(x => s.zh.includes(x.hz)) || u.words[0]; out.push({ type: pick(['arrange', 'listenArrange']), w, s }); }
  for (const w of shuffle(u.words).slice(0, 3)) out.push(ex(pick(['cloze', 'speak', 'write']), w));
  const w2 = shuffle(u.words.filter(w => w.vi))[0]; if (w2) out.push({ type: 'make', w: w2 });
  if (u.words.filter(w => w.vi).length >= 4) out.unshift({ type: 'match', words: shuffle(u.words.filter(w => w.vi)).slice(0, 5) });
  return out;
}

function pgReview(pg) {
  const L2 = learned(), due = dueWords();
  const pool = L2.length >= 4 ? L2 : [...WM.values()].slice(0, 12);
  pg.innerHTML = `<h2>Luyện kỹ năng</h2>
    <div class="skills">
      <button class="skill" data-k="listen" style="background:#1cb0f6">  <div class="e">🎧</div><b>Nghe</b><span>Nghe chọn chữ, nghe xếp câu</span></button>
      <button class="skill" data-k="speak" style="background:#ff4b4b"><div class="e">🗣️</div><b>Nói</b><span>Đọc to, máy chấm phát âm</span></button>
      <button class="skill" data-k="read" style="background:#3fbf5a"><div class="e">📖</div><b>Đọc</b><span>Nghĩa, thanh điệu, ghép cặp</span></button>
      <button class="skill" data-k="write" style="background:#ff9f1c"><div class="e">✍️</div><b>Viết</b><span>Vẽ chữ Hán, chấm từng nét</span></button>
      <button class="skill" data-k="sentence" style="background:#9b5de5;grid-column:1/3"><div class="e">🧩</div><b>Đặt câu</b><span>Xếp câu, điền từ, tự đặt câu với từ đã học</span></button>
    </div>
    <div class="card"><div class="row"><b style="flex:1">🧠 Ôn từ đến hạn (${due.length})</b><button class="btn sm" id="rv2" ${due.length ? '' : 'disabled'}>Ôn</button></div></div>
    <h2>Sổ từ (${L2.length} đã học)</h2><input type="text" id="q" placeholder="🔎 Tìm từ, pinyin hoặc nghĩa"><div id="wl" style="margin-top:8px"></div>
    <h2 style="margin-top:20px">Câu của tôi (${S.my.length})</h2><div id="ms"></div>`;
  $$('.skill', pg).forEach(b => b.onclick = () => {
    const k = b.dataset.k; let p = pool;
    if (k === 'sentence') { const items = shuffle(p).slice(0, 8).map(w => ex(pick(['arrange', 'cloze', 'listenArrange']), w)); const mk = shuffle(p.filter(w => w.vi))[0]; if (mk) items.push({ type: 'make', w: mk }); return startSession(items, {}); }
    startSession(reviewSet(p, 10, k), {});
  });
  $('#rv2').onclick = () => startSession(reviewSet(due, 12), {});
  const list = () => {
    const q = $('#q').value.trim().toLowerCase();
    const ws = [...WM.values()].filter(w => !q || (w.hz + w.py + w.vi).toLowerCase().includes(q)).sort((a, b) => (S.prog[b.hz] ? 1 : 0) - (S.prog[a.hz] ? 1 : 0));
    $('#wl').innerHTML = ws.slice(0, 80).map(w => { const p = S.prog[w.hz]; const d = p && p.due <= Date.now();
      return `<div class="wordrow"><span class="han">${esc(w.hz)}</span><div class="m"><b>${esc(w.py)}</b>${esc(w.vi)}</div>${p ? `<span class="pill ${d ? 'due' : ''}">${d ? 'cần ôn' : '★'.repeat(p.lv) || 'mới'}</span>` : '<span class="pill">chưa học</span>'}<button class="spk slow" data-say="${esc(w.hz)}">🔊</button></div>`; }).join('');
    wireSay($('#wl'));
  };
  $('#q').oninput = list; list();
  $('#ms').innerHTML = S.my.length ? S.my.slice(0, 30).map((m, i) => `<div class="mysent row"><div style="flex:1"><div class="han">${esc(m.zh)}</div><div class="small muted">${esc(PY(m.zh))}</div><div class="small">${esc(m.vi || '')}</div></div><button class="spk slow" data-say="${esc(m.zh)}">🔊</button><button class="x" data-del="${i}">🗑</button></div>`).join('') : '<p class="muted small">Chưa có câu nào. Vào “Đặt câu” để tự đặt câu nhé.</p>';
  wireSay($('#ms')); $$('[data-del]', pg).forEach(b => b.onclick = () => { S.my.splice(+b.dataset.del, 1); save(); render(); });
}

let WSEL = null, WMODE = 'learn';
function pgWrite(pg) {
  const ws = [...WM.values()];
  if (!WSEL) WSEL = (learned()[0] || ws[0]).hz;
  const w = WM.get(WSEL) || ws[0]; const chars = [...onlyHan(w.hz)];
  let ci = 0;
  pg.innerHTML = `<h2>Luyện viết chữ Hán ✍️</h2>
    <div class="card" style="padding:12px"><div class="row" style="margin-bottom:10px"><div style="flex:1"><span class="han" style="font-size:30px">${esc(w.hz)}</span> <span class="py">${esc(w.py)}</span><div class="small">${esc(w.vi)}</div></div>${spkBtns(w.hz)}</div>
    <div class="wtabs"><button data-m="watch">👀 Xem</button><button data-m="learn">✍️ Đồ chữ</button><button data-m="test">🧠 Viết nhớ</button><button data-m="free">🎨 Tự do</button></div>
    <div class="row" style="justify-content:center;gap:6px;margin-bottom:8px" id="cpick"></div><div class="wbox" id="wb"></div><div class="wtools" id="wt"></div><p class="center small" id="wmsg"></p></div>
    <h2>Chọn chữ</h2><div class="charlist" id="cl"></div>`;
  wireSay(pg);
  const box = $('#wb'), tools = $('#wt'), msg = $('#wmsg');
  const size = Math.min(300, innerWidth - 64);
  const draw = () => {
    $$('.wtabs button', pg).forEach(b => b.classList.toggle('on', b.dataset.m === WMODE));
    $('#cpick').innerHTML = chars.length > 1 ? chars.map((c, i) => `<button class="btn sm ${i === ci ? 'blue' : 'ghost'} han" data-ci="${i}" style="font-size:20px;text-transform:none">${c}</button>`).join('') : '';
    $$('[data-ci]', pg).forEach(b => b.onclick = () => { ci = +b.dataset.ci; draw(); });
    const ch = chars[ci]; msg.textContent = ''; tools.innerHTML = '';
    if (WMODE === 'free') {
      const fc = freeCanvas(box, ch, size); let hid = false;
      tools.append(h('<button class="btn sm ghost">↺ Xoá</button>')); tools.lastChild.onclick = fc.clear;
      tools.append(h('<button class="btn sm ghost">👁 Ẩn/hiện chữ mờ</button>')); tools.lastChild.onclick = () => fc.hideGuide(hid = !hid);
      msg.textContent = 'Tự vẽ thoải mái, chữ mờ phía sau để đồ theo.';
      return;
    }
    const wr = makeWriter(box, ch, { size, hw: { showOutline: WMODE !== 'test', showCharacter: WMODE === 'watch' } });
    if (WMODE === 'watch') {
      tools.append(h('<button class="btn sm blue">▶ Phát lại</button>')); tools.lastChild.onclick = () => wr.animateCharacter();
      tools.append(h('<button class="btn sm ghost">⏭ Từng nét</button>')); let sn = 0; tools.lastChild.onclick = () => { if (sn === 0) wr.hideCharacter(); wr.animateStroke(sn++).catch?.(() => {}); };
      setTimeout(() => wr.animateCharacter(), 300); msg.textContent = 'Xem thứ tự nét rồi chuyển sang Đồ chữ để tự viết.';
    } else {
      let miss = 0;
      wr.quiz({ showHintAfterMisses: WMODE === 'test' ? 2 : 1, markStrokeCorrectAfterMisses: 3, acceptBackwardsStrokes: true, leniency: WMODE === 'test' ? 1.7 : 2, onCorrectStroke: () => FX.tick(), onMistake: () => { miss++; msg.textContent = `Sai nét ${miss} lần`; },
        onComplete: (r) => { say(ch); beep(true); msg.innerHTML = r.totalMistakes <= 1 ? '🎉 Viết đẹp lắm!' : `Xong! Sai ${r.totalMistakes} lần, viết lại cho nhớ nhé.`; addXP(2); if (WMODE === 'test') grade(w.hz, r.totalMistakes <= 2), save(); } });
      tools.append(h('<button class="btn sm ghost">↺ Viết lại</button>')); tools.lastChild.onclick = draw;
      tools.append(h('<button class="btn sm ghost">💡 Gợi ý</button>')); tools.lastChild.onclick = () => wr.showOutline();
      msg.textContent = WMODE === 'test' ? 'Không có chữ mờ. Viết theo trí nhớ.' : 'Đồ theo nét mờ, viết đúng thứ tự nét.';
    }
  };
  $$('.wtabs button', pg).forEach(b => b.onclick = () => { WMODE = b.dataset.m; draw(); });
  draw();
  $('#cl').innerHTML = ws.map(x => { const p = S.prog[x.hz]; return `<button data-hz="${esc(x.hz)}"><span class="han">${esc(x.hz)}</span><small>${esc(x.py)}</small><div class="lvl"><i style="width:${p ? p.lv * 20 : 0}%"></i></div></button>`; }).join('');
  $$('#cl button').forEach(b => b.onclick = () => { WSEL = b.dataset.hz; render(); scrollTo(0, 0); });
}

let DRAFT = null;
function pgSource(pg) {
  pg.innerHTML = `<h2>Nguồn học của bạn 📥</h2>
    <div class="card"><p class="small muted" style="margin-top:0">Dán từ vựng hoặc bài học. Mỗi dòng một từ/câu, có thể viết:<br>
    <span class="han">你好 | nǐ hǎo | xin chào</span><br><span class="han">谢谢 - cảm ơn</span> (pinyin tự thêm)<br>
    hoặc dán nguyên đoạn văn tiếng Trung, app tự tách câu và tách từ.</p>
    <label class="lb">Tên bài</label><input type="text" id="sn" placeholder="Ví dụ: Bài 3 - Mua sắm">
    <label class="lb">Nội dung</label><textarea id="st" placeholder="朋友 | péngyou | bạn bè"></textarea>
    <label class="row small" style="margin:10px 0"><input type="checkbox" id="aw" checked style="width:auto"> Tự lấy thêm từ trong câu</label>
    <div class="row wrap"><button class="btn sm ghost" id="sm">Dán mẫu</button><button class="btn sm ghost" id="sf">📄 Mở file .txt</button><button class="btn sm blue" id="sp" style="flex:1">Phân tích</button></div>
    <input type="file" id="ff" accept=".txt,.csv,text/plain" hidden></div><div id="pv"></div>
    <h2 style="margin-top:20px">Bài đã thêm</h2><div id="sl"></div>`;
  $('#sm').onclick = () => { $('#st').value = SAMPLE_SOURCE; $('#sn').value ||= 'Bài mẫu: Bạn bè'; };
  $('#sf').onclick = () => $('#ff').click();
  $('#ff').onchange = (e) => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { $('#st').value = t; $('#sn').value ||= f.name.replace(/\.\w+$/, ''); }); };
  $('#sp').onclick = () => { DRAFT = parseSource($('#st').value, $('#aw').checked); DRAFT.name = $('#sn').value.trim() || 'Bài của tôi ' + (S.units.length + 1); preview(); };
  if (DRAFT) preview();
  const sl = $('#sl');
  sl.innerHTML = S.units.length ? '' : '<p class="muted small">Chưa có bài nào.</p>';
  S.units.forEach((u, i) => { const el = h(`<div class="card srcitem"><div class="e">${u.icon}</div><div class="t"><b>${esc(u.name)}</b><div class="small muted">${u.words.length} từ · ${u.sents.length} câu</div></div><button class="btn sm ghost">🗑</button></div>`);
    $('button', el).onclick = () => { if (confirm('Xoá bài “' + u.name + '”?')) { S.units.splice(i, 1); save(); render(); } }; sl.append(el); });
}
function preview() {
  const d = DRAFT, pv = $('#pv');
  if (!d.words.length && !d.sents.length) { pv.innerHTML = '<p class="card">Chưa tìm thấy chữ Hán nào trong nội dung.</p>'; return; }
  pv.innerHTML = `<div class="card"><b>“${esc(d.name)}”: ${d.words.length} từ, ${d.sents.length} câu</b><p class="small muted">Sửa pinyin/nghĩa nếu cần. Ô nghĩa trống thì bấm 🔎 để tra.</p>
    <table class="tbl"><colgroup><col class="c1"><col><col><col class="c4"><col class="c5"></colgroup>${d.words.map((w, i) => `<tr><td class="h">${esc(w.hz)}</td><td><input data-i="${i}" data-k="py" value="${esc(w.py)}"></td><td><input data-i="${i}" data-k="vi" value="${esc(w.vi)}" placeholder="nghĩa"></td><td><a href="https://translate.google.com/?sl=zh-CN&tl=vi&text=${encodeURIComponent(w.hz)}" target="_blank" rel="noopener" style="text-decoration:none">🔎</a></td><td><button class="x" data-rm="${i}" style="font-size:18px">✕</button></td></tr>`).join('')}</table>
    ${d.sents.length ? `<p><b>Câu</b></p>${d.sents.map((s, i) => `<div style="margin-bottom:8px"><div class="han" style="font-size:19px">${esc(s.zh)}</div><input data-s="${i}" value="${esc(s.vi)}" placeholder="nghĩa câu"></div>`).join('')}` : ''}
    <button class="btn green block" id="sv" style="margin-top:10px">Lưu thành bài học</button></div>`;
  $$('[data-k]', pv).forEach(inp => inp.oninput = () => d.words[inp.dataset.i][inp.dataset.k] = inp.value.trim());
  $$('[data-s]', pv).forEach(inp => inp.oninput = () => d.sents[inp.dataset.s].vi = inp.value.trim());
  $$('[data-rm]', pv).forEach(b => b.onclick = () => { d.words.splice(+b.dataset.rm, 1); preview(); });
  $('#sv').onclick = () => {
    const cols = ['#ef476f', '#f78c6b', '#06d6a0', '#118ab2', '#8338ec', '#fb5607'];
    S.units.push({ id: 'u' + Date.now(), name: d.name, icon: pick(['📗', '📘', '📙', '📕', '🗂️', '🏮']), color: cols[S.units.length % cols.length], words: d.words, sents: d.sents, desc: `${d.words.length} từ · ${d.sents.length} câu của bạn` });
    save(); DRAFT = null; toast('Đã lưu! Bài mới ở cuối trang Học.'); go('home');
    setTimeout(() => $$('.unit').pop()?.scrollIntoView({ behavior: 'smooth' }), 100);
  };
}

function pgMe(pg) {
  const days = [...Array(7)].map((_, i) => { const d = new Date(Date.now() - (6 - i) * DAY); return { k: todayKey(d), l: 'CN T2 T3 T4 T5 T6 T7'.split(' ')[d.getDay()] }; });
  const mx = Math.max(S.set.goal, ...days.map(d => S.days[d.k] || 0));
  const tot = Object.values(S.days).reduce((a, b) => a + b, 0);
  const mast = learned().filter(w => S.prog[w.hz].lv >= 4).length;
  pg.innerHTML = `<div class="row" style="margin-bottom:12px">${panda('happy','me-mas')}<div><h2 style="margin:0">${esc(S.name)}</h2><span class="muted small">Đang học tiếng Trung cùng Gấu Trúc</span></div></div>
    <div class="stats3"><div class="card"><b>🔥 ${streak()}</b><span>ngày liên tiếp</span></div><div class="card"><b>⚡ ${tot}</b><span>tổng XP</span></div><div class="card"><b>📚 ${learned().length}</b><span>từ đã học (${mast} thuộc)</span></div></div>
    <div class="card"><b>XP 7 ngày qua</b><div class="chart">${days.map((d, i) => `<div class="${i === 6 ? 'today' : ''}"><span>${S.days[d.k] || ''}</span><i style="height:${100 * (S.days[d.k] || 0) / mx}%"></i>${d.l}</div>`).join('')}</div></div>
    <div class="card"><b>Cài đặt</b>
      <label class="lb">Tên của bạn</label><input type="text" id="nm" value="${esc(S.name)}">
      <label class="lb">Mục tiêu mỗi ngày</label><select id="gl">${[10, 20, 30, 50, 80].map(g => `<option value="${g}" ${g == S.set.goal ? 'selected' : ''}>${g} XP${g === 30 ? ' (vừa)' : ''}</option>`).join('')}</select>
      <label class="lb">Tốc độ đọc: <span id="rtv">${S.set.rate}</span></label><input type="range" id="rt" min=".5" max="1.2" step=".1" value="${S.set.rate}" style="width:100%">
      <label class="lb">Giọng đọc</label><div class="row"><select id="vc"></select><button class="spk slow" data-say="你好，我是熊猫。">🔊</button></div>
      <label class="row small" style="margin-top:12px"><input type="checkbox" id="mu" ${S.mute ? 'checked' : ''} style="width:auto"> Tắt âm báo đúng/sai</label></div>
    <div class="card"><b>Dữ liệu</b><p class="small muted">Tiến độ lưu trên máy này. Sao lưu để chuyển sang máy khác.</p>
      <div class="row wrap"><button class="btn sm blue" id="ex">⬇ Sao lưu</button><button class="btn sm ghost" id="im">⬆ Khôi phục</button><button class="btn sm ghost" id="rs" style="color:#e03131">Xoá hết</button></div><input type="file" id="imf" accept=".json" hidden></div>
    <p class="center small muted">Nét chữ: Hanzi Writer · dữ liệu nét Arphic/Make Me A Hanzi</p>`;
  wireSay(pg);
  $('#nm').onchange = e => { S.name = e.target.value.trim() || 'bạn'; save(); };
  $('#gl').onchange = e => { S.set.goal = +e.target.value; save(); };
  $('#rt').oninput = e => { S.set.rate = +e.target.value; $('#rtv').textContent = S.set.rate; save(); };
  $('#mu').onchange = e => { S.mute = e.target.checked; save(); };
  const fillV = () => { const vs = ('speechSynthesis' in window ? speechSynthesis.getVoices() : []).filter(v => /^zh|cmn/i.test(v.lang)); $('#vc').innerHTML = vs.length ? vs.map(v => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === S.set.voice ? 'selected' : ''}>${esc(v.name)} (${v.lang})</option>`).join('') : '<option>Mặc định của máy</option>'; };
  fillV(); if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = fillV;
  $('#vc').onchange = e => { S.set.voice = e.target.value; save(); };
  $('#ex').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = 'gautruc-saoluu-' + todayKey() + '.json'; a.click(); };
  $('#im').onclick = () => $('#imf').click();
  $('#imf').onchange = e => e.target.files[0]?.text().then(t => { try { S = Object.assign(structuredClone(DEF), JSON.parse(t)); save(); toast('Đã khôi phục!'); render(); } catch { toast('File không hợp lệ.'); } });
  $('#rs').onclick = () => { if (confirm('Xoá toàn bộ tiến độ và bài đã thêm?')) { localStorage.removeItem(KEY); location.reload(); } };
}

/* ---------- Khởi động ---------- */
document.body.insertAdjacentHTML('beforeend', `<nav class="nav"><div class="in">
  <button data-t="home"><span class="ic">🏠</span>Học</button><button data-t="course"><span class="ic">📕</span>Bài 16</button><button data-t="review"><span class="ic">🎯</span>Luyện tập</button>
  <button data-t="write"><span class="ic">✍️</span>Viết chữ</button><button data-t="source"><span class="ic">📥</span>Nguồn</button><button data-t="me"><span class="ic">🐼</span>Tôi</button></div></nav>`);
$$('.nav button').forEach(b => b.onclick = () => go(b.dataset.t));
const qs = new URLSearchParams(location.search); if (qs.get('tab')) TAB = qs.get('tab');
render();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
window.__gt = { C16, startC16, nextItem, L: () => L, S, startSession, buildLesson, reviewSet, UNITS: () => UNITS, R, ex, sentenceReview, parseSource, go };
})();
