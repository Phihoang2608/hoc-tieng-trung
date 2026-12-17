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
const DEF = { name: 'Phi', prog: {}, done: {}, units: [], my: [], days: {}, set: { rate: 0.8, goal: 30, voice: '' }, mute: false };
let S;
try { S = Object.assign(structuredClone(DEF), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { S = structuredClone(DEF); }
S.set = Object.assign({}, DEF.set, S.set);
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

/* ---------- Pinyin ---------- */
const PUNC = { '，': ',', '。': '.', '！': '!', '？': '?', '、': ',', '；': ';', '：': ':', '“': '"', '”': '"' };
const PY = (s) => { try { return window.pinyinPro.pinyin(s, { toneType: 'symbol', nonZh: 'consecutive' }).replace(/[，。！？、；：“”]/g, c => PUNC[c]).replace(/\s+([,.!?;:])/g, '$1').replace(/\s+/g, ' ').trim(); } catch { return ''; } };
const PYplain = (s) => { try { return window.pinyinPro.pinyin(s, { toneType: 'none', type: 'array' }); } catch { return [...s]; } };

/* ---------- Từ vựng ---------- */
function allUnits() {
  const base = COURSE.map(u => ({ ...u, builtin: true,
    words: u.words.map(([hz, py, vi]) => ({ hz, py, vi })),
    sents: u.sents.map(([z, vi]) => ({ toks: z.split(' '), zh: z.replace(/ /g, ''), vi })) }));
  return base.concat(S.units);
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
    strokeColor: '#2b2d42', outlineColor: '#e7e2dc', drawingColor: '#ff4b4b', drawingWidth: 22,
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
const distract = (w, n, key = 'vi') => shuffle([...WM.values()].filter(x => x.hz !== w.hz && x[key] && x[key] !== w[key])).slice(0, n);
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
  L = { items, i: 0, total: items.length, right: 0, wrong: 0, res: {}, meta, t0: Date.now(), noSpeak: false };
  const el = h(`<div class="lesson"><div class="lhead"><button class="x" aria-label="Thoát">✕</button><div class="bar"><i></i></div></div><div class="stage"></div>
    <div class="check"><div class="fb"><div class="h"></div><div class="d"></div></div><button class="btn block" id="go" disabled>Kiểm tra</button><button class="skip" id="skp"></button></div></div>`);
  document.body.append(el); L.el = el; document.body.style.overflow = 'hidden';
  $('.x', el).onclick = () => { if (confirm('Thoát bài? Tiến độ bài này sẽ mất.')) endSession(true); };
  nextItem();
}
function endSession(quit) { speechSynthesis.cancel(); stopRec(); L.el.remove(); document.body.style.overflow = ''; const m = L.meta; L = null; if (!quit && m.after) m.after(); render(); }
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
  go.onclick = () => {
    if (ck.classList.contains('ok') || ck.classList.contains('no')) { L.i++; return nextItem(); }
    L.check && L.check();
  };
}
function verdict(ok, ans, words) {
  const it = L.items[L.i], ck = $('.check', L.el), go = $('#go', L.el);
  beep(ok);
  ck.className = 'check ' + (ok ? 'ok' : 'no');
  $('.fb .h', ck).innerHTML = ok ? pick(['🎉 Tuyệt vời!', '👏 Đúng rồi!', '✨ Giỏi quá!', '💪 Chuẩn luôn!']) : '😿 Chưa đúng';
  $('.fb .d', ck).innerHTML = ans ? (ok ? '' : 'Đáp án: ') + ans : '';
  go.disabled = false; go.textContent = 'Tiếp tục';
  $('#skp', L.el).textContent = '';
  const ws = words || (it.w ? [it.w] : it.words || []);
  for (const w of ws) { L.res[w.hz] = (L.res[w.hz] ?? true) && ok; }
  if (ok) L.right++; else { L.wrong++; L.items.push({ ...it, retry: true }); L.total++; }
  if (it.w && ok) say(it.s && ['arrange', 'listenArrange', 'cloze'].includes(it.type) ? it.s.zh : it.w.hz);
}
function finish() {
  const n = Object.keys(L.res).length;
  for (const [hz, ok] of Object.entries(L.res)) grade(hz, ok);
  const acc = Math.round(100 * L.right / Math.max(1, L.right + L.wrong));
  const xp = 10 + L.right + (acc === 100 ? 5 : 0);
  addXP(xp);
  if (L.meta.doneKey) { S.done[L.meta.doneKey] = (S.done[L.meta.doneKey] || 0) + 1; save(); }
  const mins = Math.max(1, Math.round((Date.now() - L.t0) / 6e4));
  const st = $('.stage', L.el); $('.check', L.el).className = 'check';
  st.innerHTML = `<div class="done">${panda('cheer')}<h1>${acc >= 80 ? 'Hoàn thành bài học!' : 'Xong rồi, cố lên!'}</h1>
    <div class="dstats"><div><b>Tổng XP</b><span>⚡ ${xp}</span></div><div class="g"><b>Chính xác</b><span>🎯 ${acc}%</span></div><div class="b"><b>Thời gian</b><span>⏱ ${mins}'</span></div></div>
    <p class="muted">${n} từ đã được xếp lịch ôn lại. Chuỗi ngày học: 🔥 ${streak()}</p></div>`;
  $('.bar i', L.el).style.width = '100%';
  const go = $('#go', L.el); go.disabled = false; go.textContent = 'Tiếp tục'; go.onclick = () => endSession(false);
  confetti();
}
function confetti() {
  const c = h('<div class="confetti"></div>'); const cols = ['#ff4b4b', '#ffc800', '#1cb0f6', '#3fbf5a', '#9b5de5'];
  for (let i = 0; i < 60; i++) c.append(h(`<i style="left:${Math.random() * 100}%;background:${pick(cols)};animation-delay:${Math.random() * .8}s;animation-duration:${2 + Math.random() * 1.5}s"></i>`));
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
    const w = it.w, s = sentFor(w);
    st.innerHTML = `<div class="qtitle">Từ mới ✨</div><div class="intro-card"><div class="bighan" style="font-size:80px">${esc(w.hz)}</div>
      <div class="py">${esc(w.py)}</div><div class="vi">${esc(w.vi || '(chưa có nghĩa)')}</div>
      <div class="row" style="justify-content:center;margin-top:12px">${spkBtns(w.hz)}</div>
      ${s ? `<div class="ex"><span class="han">${esc(s.zh)}</span><div class="py small">${esc(PY(s.zh))}</div><div>${esc(s.vi || '')}</div></div>` : ''}</div>`;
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
    const extra = shuffle([...WM.values()].map(x => x.hz).filter(x => !real.includes(x))).slice(0, 2);
    const head = listen ? `<div class="qtitle">Nghe rồi xếp lại câu 🎧</div><div class="row" style="justify-content:center;margin-bottom:10px">${spkBtns(s.zh)}</div>`
      : `<div class="qtitle">Dịch câu này sang tiếng Trung</div><div class="prompt">${panda('happy')}<div class="speech">${esc(s.vi || '(nghe để đoán nghĩa)')} <button class="spk slow" data-say="${esc(s.zh)}">🔊</button></div></div>`;
    st.innerHTML = head + `<div class="answer-line l2"></div><div class="tiles"></div>`;
    wireSay(st); if (listen) setTimeout(() => say(s.zh), 300);
    const line = $('.answer-line', st), pool = $('.tiles', st);
    for (const t of shuffle([...real, ...extra])) {
      const b = h(`<button class="tile">${esc(t)}</button>`); pool.append(b);
      b.onclick = () => { if (b.parentElement === pool) { const g = h(`<span class="tile ghost">${esc(t)}</span>`); b.replaceWith(g); b._g = g; line.append(b); say(t); } else { b._g.replaceWith(b); } go.disabled = !line.children.length; };
    }
    L.check = () => { const ans = $$('.tile', line).map(b => b.textContent).join(''); verdict(ans === onlyHan(s.zh), `${esc(s.zh)}<div class="small">${esc(PY(s.zh))}${s.vi ? ' — ' + esc(s.vi) : ''}</div>`); };
  },
  listenArrange(it, st, go, sk) { R.arrange(it, st, go, sk, true); },
  cloze(it, st, go) {
    const s = it.s, w = it.w; const parts = s.zh.split(w.hz);
    const opts = shuffle([w, ...distract(w, 3, 'hz')]);
    st.innerHTML = `<div class="qtitle">Điền từ còn thiếu</div><div class="cloze">${parts.map(esc).join('<u>＿＿</u>')}</div><p class="center muted">${esc(s.vi || '')}</p><div class="opts g2"></div>`;
    choice(st, go, opts, w, o => `<span class="han">${esc(o.hz)}</span><small>${esc(o.py)}</small>`, o => { $('.cloze u', st).textContent = o.hz; });
    const c = L.check; L.check = () => verdict(c(), `${esc(s.zh)}<div class="small">${esc(PY(s.zh))}</div>`);
  },
  write(it, st, go, sk) {
    const w = it.w, chars = [...onlyHan(w.hz)]; let k = 0, miss = 0;
    const fresh = !prog(w.hz) || prog(w.hz).lv < 2 || it.retry;
    st.innerHTML = `<div class="qtitle">Viết chữ “${esc(w.vi || w.py)}” ✍️</div><p class="center py" style="margin:-6px 0 10px">${esc(w.py)} · <span class="prog"></span></p><div class="wbox"></div>
      <div class="wtools"><button class="btn sm ghost" id="an">👀 Xem cách viết</button><button class="btn sm ghost" id="hint">💡 Hiện mờ</button><button class="btn sm ghost" id="rs">↺ Viết lại</button></div><p class="center small muted">Viết từng nét theo đúng thứ tự. Sai 2 lần sẽ có gợi ý.</p>`;
    const box = $('.wbox', st); let wr;
    const startChar = () => {
      $('.prog', st).textContent = `chữ ${k + 1}/${chars.length}`;
      wr = makeWriter(box, chars[k], { size: Math.min(280, innerWidth - 70), hw: { showOutline: fresh } });
      wr.quiz({ showHintAfterMisses: 2, leniency: 1.25, onMistake: () => { miss++; }, onComplete: () => { say(chars[k]); k++; setTimeout(() => k < chars.length ? startChar() : (go.disabled = false, L.check = () => verdict(miss <= 3 * chars.length, `${esc(w.hz)} (${esc(w.py)})`), go.click()), 700); } });
    };
    startChar();
    $('#an', st).onclick = () => { miss += 2; wr.cancelQuiz(); wr.showOutline(); wr.animateCharacter({ onComplete: () => { wr.hideCharacter(); startChar(); } }); };
    $('#hint', st).onclick = () => { miss++; wr.showOutline(); };
    $('#rs', st).onclick = () => startChar();
    sk.textContent = 'Không viết được lúc này'; sk.onclick = () => { L.i++; nextItem(); };
  },
  speak(it, st, go, sk) {
    const w = it.w, s = (it.w.hz.length < 2 && Math.random() < .5) ? sentFor(w) : null, target = s ? s.zh : w.hz;
    st.innerHTML = `<div class="qtitle">Nói to câu này 🎤</div><div class="prompt">${panda('happy')}<div class="speech"><div class="han" style="font-size:34px">${esc(target)}</div><div class="py small">${esc(s ? PY(s.zh) : w.py)}</div><div class="small muted">${esc(s ? s.vi : w.vi)}</div></div></div>
      <div class="row" style="justify-content:center;margin-bottom:14px">${spkBtns(target)}</div>
      <div class="center"><button class="mic">🎤</button><div class="heard"></div><p class="small muted">Bấm mic rồi đọc. Bấm lần nữa để dừng.</p></div>`;
    wireSay(st);
    const mic = $('.mic', st), heard = $('.heard', st);
    mic.onclick = () => listenOnce(mic, heard, (alts) => {
      const sc = Math.max(...alts.map(a => similar(a, target)));
      heard.innerHTML = `${esc(alts[0] || '…')} <div class="small muted">${esc(PY(alts[0] || ''))} · khớp ${Math.round(sc * 100)}%</div>`;
      L.check = () => verdict(sc >= .7, sc >= .7 ? `Bạn nói khớp ${Math.round(sc * 100)}%` : `${esc(target)} (${esc(s ? PY(s.zh) : w.py)}) — bạn nói khớp ${Math.round(sc * 100)}%`);
      go.disabled = false;
    });
    sk.textContent = 'Không nói được lúc này'; sk.onclick = () => { L.noSpeak = true; L.i++; nextItem(); };
  },
  make(it, st, go, sk) {
    const w = it.w, s = sentFor(w);
    st.innerHTML = `<div class="qtitle">Đặt một câu có từ “${esc(w.hz)}” 📝</div><p class="muted" style="margin-top:-6px">${esc(w.py)} · ${esc(w.vi)}</p>
      <textarea id="mk" placeholder="Gõ câu tiếng Trung (bàn phím tiếng Trung) hoặc bấm 🎤 để nói" style="min-height:96px"></textarea>
      <div class="row" style="margin:10px 0"><button class="btn sm blue" id="mmic">🎤 Nói câu</button><button class="btn sm ghost" id="sam">💡 Xem câu mẫu</button></div>
      <input type="text" id="mkvi" placeholder="Nghĩa tiếng Việt của câu (không bắt buộc)"><div id="mko" class="small" style="margin-top:10px"></div>`;
    const ta = $('#mk', st);
    ta.oninput = () => { go.disabled = !onlyHan(ta.value); $('#mko', st).textContent = PY(ta.value); };
    $('#mmic', st).onclick = (e) => listenOnce(e.currentTarget, null, (alts) => { ta.value = alts[0] || ''; ta.oninput(); });
    $('#sam', st).onclick = () => { $('#mko', st).innerHTML = s ? `Mẫu: <span class="han" style="font-size:18px">${esc(s.zh)}</span> — ${esc(s.vi || '')}` : 'Mẫu: 我 + ' + esc(w.hz) + ' …'; };
    L.check = () => {
      const v = ta.value.trim(), core = onlyHan(v);
      if (!core.includes(onlyHan(w.hz))) { beep(false); return toast(`Câu cần có từ “${w.hz}”. Sửa lại rồi bấm Kiểm tra nhé.`); }
      if (core.length < onlyHan(w.hz).length + 2) { beep(false); return toast('Câu hơi ngắn, thêm chủ ngữ hoặc tân ngữ nhé.'); }
      const vi = $('#mkvi', st).value.trim();
      S.my.unshift({ zh: v, vi, word: w.hz, at: Date.now(), toks: segment(v) }); save();
      say(v); verdict(true, `${esc(v)}<div class="small">${esc(PY(v))}</div><div class="small">Đã lưu vào “Câu của tôi”.</div>`);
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

/* ---------- Các trang ---------- */
let TAB = 'home';
function render() {
  refreshData();
  const app = $('#app');
  const xpToday = S.days[todayKey()] || 0;
  app.innerHTML = `<div class="topbar"><div class="brand">${panda('happy', '')}<span>Gấu Trúc<br><small style="font-size:12px;color:var(--red)">Học tiếng Trung</small></span></div>
    <div class="chip fire">🔥 ${streak()}</div><div class="chip xp">⚡ ${xpToday}</div></div><div class="page" id="pg"></div>`;
  ({ home: pgHome, review: pgReview, write: pgWrite, source: pgSource, me: pgMe })[TAB]($('#pg'));
  $$('.nav button').forEach(b => b.classList.toggle('on', b.dataset.t === TAB));
}
function go(t) { TAB = t; render(); scrollTo(0, 0); }

function pgHome(pg) {
  const xp = S.days[todayKey()] || 0, goal = S.set.goal, due = dueWords().length;
  pg.innerHTML = `<div class="hero">${panda(xp >= goal ? 'cheer' : 'happy')}<div style="flex:1"><div class="t1">你好, ${esc(S.name)}!</div>
    <div class="t2">${xp >= goal ? 'Đã đạt mục tiêu hôm nay 🎉' : `Mục tiêu hôm nay: ${xp}/${goal} XP`}</div><div class="goal"><i style="width:${Math.min(100, 100 * xp / goal)}%"></i></div></div></div>
    <div class="review-card"><div class="big">🧠</div><div class="tx"><b>${due ? due + ' từ cần ôn' : 'Chưa có từ cần ôn'}</b><div class="small muted">${learned().length} từ đã học · ôn đúng lúc để nhớ lâu</div></div>
    <button class="btn sm ${due ? '' : 'ghost'}" id="rv">Ôn ngay</button></div><div id="units"></div>`;
  $('#rv').onclick = () => startSession(reviewSet(due ? dueWords() : learned(), 10), {});
  const box = $('#units'); let firstOpen = true;
  const offs = [0, 46, 70, 46, 0, -46, -70, -46];
  for (const u of UNITS) {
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
      wr.quiz({ showHintAfterMisses: WMODE === 'test' ? 3 : 1, leniency: 1.25, onMistake: () => { miss++; msg.textContent = `Sai nét ${miss} lần`; },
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
  <button data-t="home"><span class="ic">🏠</span>Học</button><button data-t="review"><span class="ic">🎯</span>Luyện tập</button>
  <button data-t="write"><span class="ic">✍️</span>Viết chữ</button><button data-t="source"><span class="ic">📥</span>Nguồn</button><button data-t="me"><span class="ic">🐼</span>Tôi</button></div></nav>`);
$$('.nav button').forEach(b => b.onclick = () => go(b.dataset.t));
const qs = new URLSearchParams(location.search); if (qs.get('tab')) TAB = qs.get('tab');
render();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
window.__gt = { L: () => L, S, startSession, buildLesson, reviewSet, UNITS: () => UNITS, R, ex, sentenceReview, parseSource, go };
})();
