// PhysF — app logic: storage, navigation, screens, workout runner, voice, sounds, statistics.
// What to train is decided in programs.js; how a movement looks is in exercises.js, figure.js and human.js.
(function () {
  const { EXERCISES, LEVELS, LOOKS, AREAS, PROGRAMS, FOCUS, PLANS, MEDALS, METALS, tierOf, taskById, pickTasks, isEarly, THUMBS, COVERS, createFigure } = window.PhysF;
  const byId = Object.fromEntries(EXERCISES.map(e => [e.id, e]));
  const $ = (s) => document.querySelector(s);

  // ---------- release ----------
  // on every release change VERSION and NEWS here, the same in version.json, and CACHE in sw.js
  const VERSION = '2.1';
  const NEWS = ['Пріоритет для кожної вправи: зелений, жовтий або червоний', '69 нових вправ, тепер їх 218', 'Завдання тижня на головному екрані', 'Медалі ростуть від бронзи до діаманта', 'Улюблені вправи стали зеленими'];
  const APP_FILES = ['./', 'index.html', 'style.css', 'app.js', 'exercises.js', 'programs.js', 'pictures.js', 'figure.js', 'human.js', 'human.bin', 'thumbs.webp', 'covers.webp', 'onest-cyr.woff2', 'onest-lat.woff2', 'manifest.webmanifest'];

  // ---------- storage ----------
  // the key and the shape of history are the same as in 1.x, so nobody loses their days
  const KEY = 'physf.v1';
  const DEF = { history: [], settings: { voice: true, sound: true, vibe: true, skin: 'coach', noSupine: true, goal: 5, minutes: 15, look: 'light', remind: '07:30' }, lastFeel: null,
    recent: [], hidden: [], custom: [], plans: {}, plan: null, plansDone: 0,
    prio: {}, times: {}, week: null, tasksDone: 0 }; // prio: 1 green, -1 red, yellow is not stored; times: how often each exercise was done
  const clone = (x) => JSON.parse(JSON.stringify(x));
  let db;
  const adopt = (raw) => { const d = Object.assign(clone(DEF), raw); d.settings = Object.assign(clone(DEF.settings), raw && raw.settings); for (const k of ['history', 'recent', 'hidden', 'custom']) if (!Array.isArray(d[k])) d[k] = [];
    if (!d.plans || typeof d.plans !== 'object') d.plans = {}; if (!LOOKS[d.settings.skin]) d.settings.skin = 'coach';
    const pr = {}; if (Array.isArray(d.fav)) d.fav.forEach(id => { if (byId[id]) pr[id] = 1; }); delete d.fav; // hearts of 2.0 became green
    for (const id in (d.prio && typeof d.prio === 'object' ? d.prio : {})) if (byId[id] && (d.prio[id] === 1 || d.prio[id] === -1)) pr[id] = d.prio[id]; d.prio = pr;
    const tm = {}; if (raw && raw.times && typeof raw.times === 'object') { for (const id in raw.times) if (byId[id] && +raw.times[id] > 0) tm[id] = +raw.times[id]; } else d.recent.forEach(id => { if (byId[id]) tm[id] = 1; }); d.times = tm; // before 2.1 only the last session is known
    d.tasksDone = +d.tasksDone || 0; if (!d.week || !Array.isArray(d.week.ids) || !Array.isArray(d.week.got) || !d.week.ids.every(taskById)) d.week = null;
    d.hidden = d.hidden.filter(id => byId[id]); d.history = d.history.filter(h => h && /^\d{4}-\d\d-\d\d$/.test(h.date));
    d.custom = d.custom.filter(c => c && Array.isArray(c.ids)).map((c, i) => ({ id: 'my' + (parseInt(String(c.id).slice(2), 10) || i + 1), name: String(c.name || 'Моє тренування').slice(0, 40), ids: c.ids.filter(x => byId[x]), work: +c.work || 30, rest: +c.rest || 15, warm: !!c.warm, cool: !!c.cool })).filter(c => c.ids.length);
    if (!PLANS.some(p => p.id === d.plan)) d.plan = null; return d; };
  try { db = adopt(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { db = clone(DEF); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast('Не вдалося зберегти: на телефоні бракує місця'); } };
  window.PhysF.useDb(() => db);

  // ---------- small helpers ----------
  const esc = (t) => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const plural = (n, a, b, c) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c); };
  const nDays = (n) => n + ' ' + plural(n, 'день', 'дні', 'днів'), nEx = (n) => n + ' ' + plural(n, 'вправа', 'вправи', 'вправ'), nTr = (n) => n + ' ' + plural(n, 'тренування', 'тренування', 'тренувань');
  const dayKey = (d) => { const x = d || new Date(); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));
  const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
  const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
  const LV_WORD = ['', 'Дуже легко', 'Легко', 'Середньо', 'Важко', 'Дуже важко'];
  const doneDays = () => new Set(db.history.map(h => h.date));
  function streak() {
    const days = doneDays(); let n = 0, d = new Date();
    if (!days.has(dayKey(d))) d = addDays(d, -1);
    while (days.has(dayKey(d))) { n++; d = addDays(d, -1); }
    return n;
  }
  function bestStreak() { let best = 0, run = 0, prev = null; for (const k of [...doneDays()].sort()) { const [y, m, d] = k.split('-').map(Number); run = prev && dayKey(addDays(prev, 1)) === k ? run + 1 : 1; prev = new Date(y, m - 1, d); best = Math.max(best, run); } return best; }
  const weekCount = () => { const m = monday(new Date()), days = doneDays(); let n = 0; for (let i = 0; i < 7; i++) if (days.has(dayKey(addDays(m, i)))) n++; return n; };
  function goalWeeks() { const w = {}; for (const k of doneDays()) { const [y, m, d] = k.split('-').map(Number), x = dayKey(monday(new Date(y, m - 1, d))); w[x] = (w[x] || 0) + 1; } return Object.values(w).filter(n => n >= db.settings.goal).length; }
  const byArea = (list) => { const o = {}; list.forEach(h => { for (const k in h.by || {}) if (AREAS[k]) o[k] = (o[k] || 0) + (+h.by[k] || 0); }); return o; };
  const totals = () => ({ count: db.history.length, minutes: db.history.reduce((a, h) => a + (+h.minutes || 0), 0), best: bestStreak(), level: Math.max(0, ...db.history.map(h => +h.level || 0)), programs: new Set(db.history.map(h => h.prog).filter(Boolean)).size, plans: db.plansDone || 0,
    by: byArea(db.history), tried: Object.keys(db.times).length, tasks: db.tasksDone, weeks: goalWeeks(), early: db.history.filter(isEarly).length });
  const prioOf = (id) => db.prio[id] || 0, greens = () => Object.values(db.prio).filter(v => v === 1).length;
  // this week's three tasks; new ones are chosen on Monday
  function week() {
    const k = dayKey(monday(new Date()));
    if (!db.week || db.week.k !== k) { const since = dayKey(addDays(new Date(), -29)); db.week = { k, ids: pickTasks(byArea(db.history.filter(h => h.date >= since)), EXERCISES.length - Object.keys(db.times).length, greens()), got: [] }; save(); }
    const list = db.history.filter(h => h.date >= k); return db.week.ids.map(taskById).map(t => { const v = Math.min(t.target, t.value(list)); return { t, v, done: db.week.got.includes(t.id) || v >= t.target }; });
  }

  // icons: one set of simple strokes
  const D = {
    play: 'M7 5l12 7-12 7z', next: 'M9 5l7 7-7 7', back: 'M15 5l-7 7 7 7', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5', pencil: 'M4 20l1-5L16 4l4 4L9 19z', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'M5 12l5 5 9-10',
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', body: 'M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM5 9h14M12 9v6M12 15l-3 6M12 15l3 6', bars: 'M5 20v-7M12 20V5M19 20v-11', user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c1-5 4-6 8-6s7 1 8 6', today: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    heart: 'M12 20C5 15 3 12 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500c0 3.500-2 6.500-9 11.500z', hide: 'M3 12s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6zM4 4l16 16', shuffle: 'M4 7h4l8 10h4M4 17h4l8-10h4M18 5l2 2-2 2M18 15l2 2-2 2', swap: 'M4 8h14l-3-3M20 16H6l3 3', medal: 'M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM9 14l-2 7 5-3 5 3-2-7', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', stand: 'M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 9v6M8 21l4-6 4 6M7 12l5-3 5 3', wind: 'M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3', flame: 'M12 2c1 5 6 7 6 13a6 6 0 0 1-12 0c0-4 2-5 3-8 1 2 2 3 2 3s1-4 1-8z', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19', neck: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM10 11v3c0 2-5 2-6 6M14 11v3c0 2 5 2 6 6', abs: 'M7 4h10v16H7zM12 4v16M7 9.500h10M7 15h10',
    arm: 'M5 20c-1-6 0-11 3-16l4 1-1 4c5-1 8 2 8 6s-3 5-7 5z', leg: 'M9 3l1 8-2 9h8v-3l-4-1 2-6-1-7', bend: 'M4 20c0-9 4-14 12-14M16 6l4-1M16 6l1 4M4 20h8',
    trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  };
  const ic = (n, c) => `<svg class="ic ${c || ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${D[n]}"/></svg>`;
  const at = (S, i) => `background-size:${S.cols * 100}% ${S.rows * 100}%;background-position:${(i % S.cols) / (S.cols - 1) * 100}% ${Math.floor(i / S.cols) / (S.rows - 1) * 100}%`;
  const thumb = (id) => `<i class="pic t" style="${at(THUMBS, Math.max(0, THUMBS.ids.indexOf(id)))}"></i>`;
  const cover = (id) => { const e = byId[id], i = COVERS.ids.indexOf(id), k = e.view.zoom ? 'bust' : e.mat ? 'lie' : 'stand'; return i < 0 ? `<i class="pic t ${k}" style="${at(THUMBS, THUMBS.ids.indexOf(id))}"></i>` : `<i class="pic c ${k}" style="${at(COVERS, i)}"></i>`; };
  const tile = (id) => `<span class="tile">${thumb(id)}</span>`;
  const bars = (n) => `<span class="lv" role="img" aria-label="Складність ${n} з 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
  const item = (act, pic, title, sub, extra) => `<button class="item" data-act="${act}">${tile(pic)}<span class="g"><b>${title}</b><span>${sub}</span>${extra || ''}</span>${ic('next', 'chev')}</button>`;
  const custom = (c) => ({ id: c.id, name: c.name, sub: nEx(c.ids.length), cover: c.ids[0], mins: Math.max(1, Math.round((c.ids.length * (c.work + c.rest) + (c.warm ? 120 : 0) + (c.cool ? 120 : 0)) / 60)), lv: 3, custom: c, about: 'Твоє тренування: вправи і порядок, які ти вибрав.' });
  const program = (id) => { const c = db.custom.find(x => x.id === id); return c ? custom(c) : window.PhysF.programById(id); };

  let toastT; function toast(text) { const t = $('#toast'); t.textContent = text; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3600); }

  // ---------- look ----------
  const dark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : { matches: false };
  function applyLook() { const L = db.settings.look, d = L === 'dark' || L === 'auto' && dark.matches; document.documentElement.dataset.look = d ? 'dark' : 'light'; document.querySelector('meta[name=theme-color]').content = d ? '#131518' : '#F2F2EF'; }
  if (dark.addEventListener) dark.addEventListener('change', applyLook);

  // ---------- navigation ----------
  // nav is the list of open screens; the phone's Back button closes the top one
  const TABS = [['home', 'Сьогодні', 'today'], ['programs', 'Програми', 'grid'], ['library', 'Вправи', 'body'], ['progress', 'Прогрес', 'bars'], ['profile', 'Профіль', 'user']];
  let nav = [{ id: 'home' }], depth = 0; const current = () => nav[nav.length - 1].id;
  const SCREENS = {};
  function show(keep) {
    const top = nav[nav.length - 1], el = $('#' + top.id), y = keep ? el.scrollTop : top.y || 0;
    if (SCREENS[top.id]) SCREENS[top.id](top.arg);
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s === el));
    el.scrollTop = y;
    const tab = TABS.some(t => t[0] === top.id); $('#tabs').classList.toggle('on', tab);
    if (tab) $('#tabs').innerHTML = TABS.map(([id, n, i]) => `<button data-act="tab ${id}" class="${id === top.id ? 'on' : ''}" ${id === top.id ? 'aria-current="page"' : ''}>${ic(i)}${n}</button>`).join('');
  }
  // depth: how many Back presses the browser holds for us; never fewer than the screens open above home
  const mark = (min) => { try { while (depth < Math.max(min || 0, nav.length - 1)) { history.pushState({ p: depth + 1 }, ''); depth++; } } catch (e) { /* Back then leaves the app */ } };
  function open(id, arg) { nav[nav.length - 1].y = $('#' + current()).scrollTop; nav.push({ id, arg }); mark(); show(); }
  function tab(id) { nav = id === 'home' ? [{ id }] : [{ id: 'home' }, { id }]; mark(); show(); }
  function pop() { if (nav.length > 1) nav.pop(); show(); }
  function back() { if (nav.length < 2) return; if (depth) history.back(); else pop(); }
  window.addEventListener('popstate', (e) => {
    depth = (e.state && e.state.p) || 0;
    if (!$('#sheet').hidden) { hideSheet(); mark(); return; }
    if (current() === 'workout') { mark(); askQuit(); return; }
    if (current() === 'finish') { nav = [{ id: 'home' }]; show(); return; }
    if (nav.length < 2) { if (depth) history.go(-depth); return; } // already home: drop what is left, the next press leaves the app
    pop();
  });

  // ---------- sheet: a panel from the bottom for short questions ----------
  function sheet(html) { $('#sheetBody').innerHTML = html; $('#sheet').hidden = false; $('#toast').hidden = true; mark(1); }
  function hideSheet() { $('#sheet').hidden = true; }

  // ---------- sounds / voice / vibration ----------
  let actx;
  function beep(freq, dur, vol) {
    if (!db.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = freq; g.gain.value = 0; o.connect(g); g.connect(actx.destination);
      const t = actx.currentTime;
      g.gain.linearRampToValueAtTime(vol || 0.25, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* no audio */ }
  }
  const chime = () => { beep(784, 0.18); setTimeout(() => beep(1046, 0.3), 160); };
  const vibe = (p) => { if (db.settings.vibe && navigator.vibrate) navigator.vibrate(p); };
  let ukVoice = null; const canSay = 'speechSynthesis' in window;
  const pickVoice = () => { ukVoice = speechSynthesis.getVoices().find(v => /^uk/i.test(v.lang)) || null; };
  if (canSay) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  const hush = () => { if (canSay) speechSynthesis.cancel(); };
  function say(text, force) {
    if (!canSay || !(db.settings.voice || force)) return;
    hush(); const u = new SpeechSynthesisUtterance(text);
    u.lang = 'uk-UA'; if (ukVoice) u.voice = ukVoice; u.rate = 1.02; speechSynthesis.speak(u);
  }

  // ---------- figures ----------
  const figWork = createFigure($('#figWork'), 25), figEx = createFigure($('#figEx'), 25);
  const skin = (id) => { figWork.setSkin(id); figEx.setSkin(id); if (figHome) figHome.setSkin(id); };
  let figHome = null, demoI = 0; const DEMO = ['punches', 'squat', 'kneeElbow', 'armCircles', 'stepJack', 'hingeReach'];
  setInterval(() => { if (current() === 'home' && figHome && !document.hidden) figHome.play(byId[DEMO[++demoI % DEMO.length]]); }, 6000);
  skin(db.settings.skin);

  // ---------- today's level ----------
  // minutes set the ceiling of the morning workout; how the last one felt moves the level by one
  function morning(mood) {
    const mins = db.settings.minutes, cap = { hard: 2, ok: 4, good: 5 }[mood || 'ok'], top = mins / 5; let lv = Math.min(top, cap);
    if (db.lastFeel === 'easy' && lv < top) lv++; if (db.lastFeel === 'hard' && lv > 1) lv--;
    return { lv, mins };
  }
  const planOf = (id) => PLANS.find(p => p.id === id);
  const planAt = (id) => (db.plans[id] && db.plans[id].done) || 0;
  const planToday = (p) => { const d = Math.min(planAt(p.id), p.days - 1), [prog, mins, lv] = p.day(d); return { prog, mins, lv, d }; };
  const doneToday = (id) => !!(db.plans[id] && db.plans[id].last === dayKey());

  // ---------- home ----------
  let area = 'back';
  const homeEl = $('#home');
  homeEl.innerHTML = `<div class="head"><h1>PhysF</h1><button class="streak" data-act="tab progress" id="hStreak"></button></div>
    <button class="search" data-act="search">${ic('search')}Знайти вправу або програму</button>
    <div class="card news" id="news" hidden><h2 id="newsTitle"></h2><ul id="newsList"></ul><button class="btn go" id="newsBtn"></button></div>
    <div class="card goal" id="hGoal"></div>
    <div class="block"><h2>На сьогодні</h2><div class="hs" id="hHero"><div class="hero" id="hMain"><button class="open" data-act="prog morning" aria-label="Ранкова зарядка: деталі"></button><div class="txt" id="hMorning"></div><div class="live"><svg id="figHome" class="fig"></svg></div><button class="pill" data-act="quick">${ic('play', 'fill')}Почати</button></div></div></div>
    <div class="block card" id="hTasks"></div><div id="hRest"></div><button class="btn line block" id="installBtn" hidden>Встановити на телефон</button>`;
  figHome = createFigure($('#figHome')); figHome.setSkin(db.settings.skin); figHome.play(byId[DEMO[0]]);
  const planCard = (p, on) => { const n = planAt(p.id), t = planToday(p), pr = program(t.prog); return `<div class="hero" style="background:${p.color}"><button class="open" data-act="plan ${p.id}" aria-label="План ${p.name}: деталі"></button><div class="txt"><span>${on ? `День ${Math.min(n + 1, p.days)} з ${p.days}` : 'План на ' + nDays(p.days)}</span><b>${p.name}</b><span>${on ? (doneToday(p.id) ? 'Сьогодні вже зроблено' : pr.name + ', ' + t.mins + ' хв') : p.days > 14 ? 'Навантаження росте поступово' : 'Коротко і щодня'}</span></div>${cover(p.cover)}${on ? `<div class="bar"><i style="width:${n / p.days * 100}%"></i></div>` : ''}<button class="pill" data-act="${on ? 'planday ' + p.id : 'plan ' + p.id}">${on ? ic('play', 'fill') + (doneToday(p.id) ? 'Наступний день' : 'Почати') : 'Дивитись план'}</button></div>`; };
  const situ = (p) => `<button class="sq" data-act="prog ${p.id}"><span class="t2"><b>${p.name}</b><span class="s">${p.mins} хв</span></span>${cover(p.cover)}</button>`;
  const customCard = () => `<button class="custom" data-act="build"><span class="g"><b>Своє тренування</b><span>Вибери вправи, час і порядок</span></span>${ic('plus')}</button>`;
  const focusBlock = (act) => { const f = FOCUS.find(x => x.id === area); return `<div class="hs chips">${FOCUS.map(x => `<button class="chip ${x.id === area ? 'on' : ''}" data-act="${act} ${x.id}" aria-pressed="${x.id === area}">${x.name}</button>`).join('')}</div><div style="margin-top:8px">${f.items.map(p => item('prog ' + p.id, p.thumb, p.name, `${p.mins} хв, ${LV_WORD[p.lv].toLowerCase()}`, bars(p.lv))).join('')}</div>`; };
  const goalHtml = () => { const m = monday(new Date()), days = doneDays(), t = dayKey(); return `<div class="head"><h2>Ціль на тиждень</h2><button data-act="goal" class="pair" style="align-items:center;min-height:44px" aria-label="Змінити ціль"><span><b class="n">${weekCount()}</b> з ${db.settings.goal}</span>${ic('pencil')}</button></div><div class="days">${WD.map((w, i) => { const d = addDays(m, i), k = dayKey(d); return `<div>${w}<i class="${days.has(k) ? 'done' : ''} ${k === t ? 'now' : ''}">${d.getDate()}</i></div>`; }).join('')}</div>`; };
  SCREENS.home = () => {
    const n = streak(), m = morning(), active = planOf(db.plan);
    $('#hStreak').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${D.flame}"/></svg>${nDays(n)}`; $('#hStreak').setAttribute('aria-label', 'Серія: ' + nDays(n) + ' поспіль');
    $('#hGoal').innerHTML = goalHtml();
    const tasks = week(); $('#hTasks').innerHTML = `<div class="head"><h2>Завдання тижня</h2><span class="sub">${tasks.filter(x => x.done).length} з ${tasks.length}</span></div>${tasks.map(x => taskRow(x)).join('')}`;
    $('#hMorning').innerHTML = `<span>${doneDays().has(dayKey()) ? 'Вже зроблено' : 'Усе тіло'}</span><b>Ранкова зарядка</b><span>${m.mins} хв<br>${LV_WORD[m.lv]}</span>`;
    while ($('#hMain').nextSibling) $('#hMain').nextSibling.remove(); // the live figure stays, the plan cards are drawn again
    $('#hMain').insertAdjacentHTML('afterend', (active ? [active, ...PLANS.filter(p => p !== active)] : PLANS).map(p => planCard(p, p === active)).join(''));
    const mine = db.custom.map(c => { const p = custom(c); return item('prog ' + p.id, p.cover, esc(p.name), `${p.sub}, ${p.mins} хв`); }).join('');
    $('#hRest').innerHTML = `<div class="block"><h2>Акцент на</h2>${focusBlock('area')}</div>
      <div class="block"><div class="head"><h2>Під ситуацію</h2><button class="more" data-act="tab programs">Усі програми</button></div><div class="hs">${PROGRAMS.slice(1).map(p => situ(p).replace('class="sq"', 'class="sq wide"')).join('')}</div></div>
      <div class="block"><h2>Швидкий вибір</h2><div class="chips wrap">${[['short', 'До 10 хвилин', 'today'], ['stand', 'Без підлоги', 'stand'], ['easy', 'Без зусиль', 'wind'], ['hard', 'Важко', 'flame']].map(([k, n2, i]) => `<button class="chip" data-act="filter ${k}">${ic(i)}${n2}</button>`).join('')}</div></div>
      <div class="block"><h2>Моє</h2>${mine}<div style="margin-top:8px">${customCard()}</div></div>`;
  };

  // ---------- programs ----------
  let filter = 'all';
  const FILTERS = { all: ['Усі', () => true], short: ['До 10 хвилин', p => p.mins <= 10], stand: ['Без підлоги', p => p.stand], easy: ['Без зусиль', p => p.lv <= 2], hard: ['Важко', p => p.lv >= 4] };
  const planRow = (p) => { const n = planAt(p.id), on = db.plan === p.id; return `<button class="planrow" style="background:${p.color}" data-act="plan ${p.id}"><span class="t2"><b>${p.name}</b><span>${on ? `День ${Math.min(n + 1, p.days)} з ${p.days}` : nDays(p.days)}</span></span>${cover(p.cover)}</button>`; };
  SCREENS.programs = () => {
    const f = FILTERS[filter][1], all = [...PROGRAMS, ...FOCUS.flatMap(x => x.items)], list = all.filter(f);
    $('#programs').innerHTML = `<div class="head"><h1>Програми</h1><button class="round" data-act="search" aria-label="Пошук">${ic('search')}</button></div>
      <div class="hs chips" style="margin-top:12px">${Object.entries(FILTERS).map(([k, v]) => `<button class="chip ${k === filter ? 'on' : ''}" data-act="pfilter ${k}" aria-pressed="${k === filter}">${v[0]}</button>`).join('')}</div>` +
      (filter !== 'all' ? `<div style="margin-top:12px">${list.map(p => item('prog ' + p.id, p.thumb || p.cover, p.name, `${p.area ? AREAS[p.area] || p.sub : p.sub}, ${p.mins} хв`, bars(p.lv))).join('')}</div>`
        : `<div class="block"><h2>Плани</h2>${PLANS.map(planRow).join('')}</div>
        <div class="block"><h2>Під ситуацію</h2><div class="grid2">${PROGRAMS.map(situ).join('')}</div></div>
        <div class="block"><h2>За частиною тіла</h2>${focusBlock('area')}</div>
        <div class="block"><h2>Моє</h2>${db.custom.map(c => { const p = custom(c); return item('prog ' + p.id, p.cover, esc(p.name), `${p.sub}, ${p.mins} хв`); }).join('')}<div style="margin-top:8px">${customCard()}</div></div>`);
  };

  // ---------- program detail ----------
  // cur: the session being prepared or done
  let cur = null, mood = 'ok';
  function prepare(id, o) {
    const p = program(id); if (!p) return false; let mins = p.mins, lv = p.lv;
    if (id === 'morning') { mood = 'ok'; ({ lv, mins } = morning()); }
    if (o && o.mins) { mins = o.mins; lv = o.lv; }
    cur = { p, lv, mins, planId: o && o.planId, plan: null }; cur.plan = window.PhysF.build(p, lv, mins); return true;
  }
  const maxLv = () => cur.p.id === 'morning' ? cur.mins / 5 : 5, fixed = () => cur.p.custom || cur.p.breathOnly;
  const rebuild = () => { cur.plan = window.PhysF.build(cur.p, cur.lv, cur.mins); show(true); };
  SCREENS.detail = (id) => {
    if (!cur || cur.p.id !== id) { if (!prepare(id)) { nav.pop(); return; } }
    const p = cur.p, secs = { warm: 'Розминка', main: p.breathOnly ? 'Дихання' : p.id === 'morning' || p.custom ? 'Основна частина' : 'Акцент: ' + p.sub.toLowerCase(), cool: 'Розтяжка і дихання' };
    if (p.area) secs.main = 'Акцент: ' + (AREAS[p.area] || '').toLowerCase();
    const min = (ph) => Math.round(cur.plan.filter(s => s.phase === ph).reduce((a, s) => a + s.dur, 0) / 60), total = Math.round(cur.plan.reduce((a, s) => a + s.dur, 0) / 60), L = LEVELS[cur.lv - 1];
    const rows = (ph) => { const l = cur.plan.map((s, i) => [s, i]).filter(([s]) => s.type === 'work' && s.phase === ph); return l.length ? `<div class="sec"><b>${secs[ph]}</b><span>${nEx(l.length)}, ${Math.max(1, min(ph))} хв</span></div>${l.map(([s, i]) => `<div class="item small"><button class="item small g" data-act="ex ${s.ex.id}">${tile(s.ex.id)}<span class="g"><b>${s.ex.name}</b><span>${s.dur} с${s.ex.side ? ', по черзі на кожен бік' : ''}</span></span>${dotP(s.ex.id)}</button>${p.custom ? '' : `<button class="swap" data-act="swap ${i}" aria-label="Замінити вправу ${esc(s.ex.name)}">${ic('swap')}</button>`}</div>`).join('')}` : ''; };
    $('#detail').innerHTML = `<div class="cover"><button class="round over-l" data-back aria-label="Назад">${ic('back')}</button>${p.custom ? `<button class="round over-r" data-act="build ${p.id}" aria-label="Редагувати">${ic('pencil')}</button>` : ''}${cover(p.cover)}</div>
      <div class="lead"><h1>${esc(p.name)}</h1><p>${p.about}</p></div>
      ${p.id === 'morning' && !cur.planId ? `<div class="block"><h2>Як почуваєшся?</h2><div class="seg">${[['hard', 'Важко'], ['ok', 'Нормально'], ['good', 'Бадьоро']].map(([k, n]) => `<button class="${mood === k ? 'on' : ''}" data-act="mood ${k}" aria-pressed="${mood === k}">${n}</button>`).join('')}</div></div>` : ''}
      ${p.custom ? '' : `<div class="block"><h2>Скільки хвилин</h2><div class="seg">${[5, 10, 15, 20, 25].map(m => `<button class="${cur.mins === m ? 'on' : ''}" data-act="mins ${m}" aria-pressed="${cur.mins === m}">${m}</button>`).join('')}</div></div>`}
      ${fixed() ? '' : `<div class="block card stepper"><button class="round" style="background:var(--bg)" data-act="lv -1" ${cur.lv <= 1 ? 'disabled' : ''} aria-label="Легше">${ic('minus')}</button><span class="g" style="text-align:center"><b>${LV_WORD[cur.lv]}</b><span class="lv" style="justify-content:center">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= cur.lv ? 'on' : ''}"></i>`).join('')}</span><span class="sub" style="display:block;margin-top:6px">${cur.plan.some(s => s.ex && s.dur === L.work && (s.ex.kind === 'core' || s.ex.kind === 'body')) && cur.lv > 1 && !p.calm ? `Силові вправи по ${L.work} с` + (L.rest ? `, відпочинок ${L.rest} с` : '') : 'Спокійний темп, по 25 секунд'}</span></span><button class="round" style="background:var(--bg)" data-act="lv 1" ${cur.lv >= maxLv() ? 'disabled' : ''} aria-label="Важче">${ic('plus')}</button></div>`}
      <div class="block head"><h2>${nEx(new Set(cur.plan.filter(s => s.ex).map(s => s.ex.id)).size)}</h2>${p.custom || p.breathOnly ? '' : `<button class="more pair" style="align-items:center" data-act="again">${ic('shuffle')}Інший набір</button>`}</div>
      ${rows('warm')}${rows('main')}${rows('cool')}
      ${cur.plan.some(s => s.ex && s.ex.mat) ? '<p class="sub" style="margin-top:16px">Постели складений рушник або плед для вправ на підлозі.</p>' : ''}
      <div class="foot"><button class="btn go" data-act="start">${ic('play', 'fill')}Почати, ${total} хв</button></div>`;
  };

  // ---------- plan detail ----------
  SCREENS.plan = (id) => {
    const p = planOf(id), n = planAt(id), on = db.plan === id, t = planToday(p), pr = program(t.prog), full = n >= p.days;
    $('#plan').innerHTML = `<div class="cover" style="background:${p.color}"><button class="round over-l" data-back aria-label="Назад">${ic('back')}</button>${cover(p.cover)}</div>
      <div class="lead"><h1>${p.name}</h1><p>${p.about}</p></div>
      <div class="block"><div class="head"><h2>${full ? 'План завершено' : on ? `День ${n + 1} з ${p.days}` : nDays(p.days)}</h2>${n ? `<span class="sub">зроблено ${n}</span>` : ''}</div><div class="dayrow">${Array.from({ length: p.days }, (_, i) => `<i class="${i < n ? 'done' : i === n && on ? 'now' : ''}">${i + 1}</i>`).join('')}</div></div>
      ${full ? '' : `<div class="block"><h2>${on ? 'Сьогодні' : 'Перші дні'}</h2>${Array.from({ length: on ? 4 : 5 }, (_, i) => n + i).filter(d => d < p.days).map(d => { const [q, m, l] = p.day(d), x = program(q); return `<div class="item small">${tile(x.thumb || x.cover)}<span class="g"><b>День ${d + 1}: ${x.name.toLowerCase()}</b><span>${m} хв, ${LV_WORD[l].toLowerCase()}</span></span></div>`; }).join('')}</div>`}
      <p class="sub block">Пропустив день? Нічого не згорає, план чекає на тому самому місці.</p>
      ${on || n ? `<button class="btn line block" data-act="planreset ${id}">${on && !full ? 'Зупинити план' : 'Почати план спочатку'}</button>` : ''}
      ${full ? '' : `<div class="foot"><button class="btn go" data-act="${on ? 'planday' : 'planstart'} ${id}">${on ? `${ic('play', 'fill')}${doneToday(id) ? 'Наступний день' : 'Почати'}: ${pr.name.toLowerCase()}` : n ? 'Продовжити план' : 'Почати план'}</button></div>`}`;
  };

  // ---------- exercise catalogue ----------
  // priority: green comes most often, yellow as usual, red seldom
  const PRIO = { 1: ['g', 'Частіше', 'Зелена. Випадає найчастіше, інколи й два дні поспіль.'], 0: ['y', 'Звичайно', 'Жовта. Випадає як завжди, нарівні з іншими.'], '-1': ['r', 'Рідше', 'Червона. Теж трапляється, але рідко.'] };
  const dotP = (id) => prioOf(id) ? `<i class="dot ${PRIO[prioOf(id)][0]}" role="img" aria-label="Пріоритет: ${PRIO[prioOf(id)][1].toLowerCase()}"></i>` : '';
  const tri = (id) => `<span class="tri" role="group" aria-label="Пріоритет: ${esc(byId[id].name)}">${[-1, 0, 1].map(v => `<button class="${PRIO[v][0]} ${prioOf(id) === v ? 'on' : ''}" data-act="prio ${id} ${v}" aria-pressed="${prioOf(id) === v}" aria-label="${PRIO[v][1]}"><i></i></button>`).join('')}</span>`;
  const setPrio = (id, v) => { if (v) db.prio[id] = v; else delete db.prio[id]; save(); };
  let lib = { q: '', a: 'all', set: false };
  const LIBF = [['all', 'Усі'], ['new', 'Нові'], ['p1', 'Зелені', 'g'], ['p0', 'Жовті', 'y'], ['p-1', 'Червоні', 'r'], ...Object.entries(AREAS), ['hidden', 'Приховані']];
  const norm = (t) => t.toLowerCase().replace(/[\u2019'ʼ`]/g, '');
  const MUSC = { abs: 'прес', side: 'боки', back: 'спина', legs: 'ноги', chest: 'груди', shoulders: 'плечі', arms: 'руки', cardio: 'пульс', hands: 'опора на долоні' };
  function libList() {
    let q = norm(lib.q.trim()); if (q.length > 4) q = q.slice(0, -1); // «спину» finds «спина»
    const fit = (e) => (lib.a === 'all' ? true : lib.a === 'new' ? e.fresh : lib.a[0] === 'p' ? prioOf(e.id) === +lib.a.slice(1) : lib.a === 'hidden' ? db.hidden.includes(e.id) : e.area === lib.a) && (!q || norm(e.name + ' ' + e.cue + ' ' + AREAS[e.area] + (e.area === 'neck' ? ' шиї шию' : '')).includes(q));
    const l = EXERCISES.filter(fit); if (q) l.sort((a, b) => norm(b.name).includes(q) - norm(a.name).includes(q));
    const progs = q ? [...PROGRAMS, ...FOCUS.flatMap(f => f.items), ...db.custom.map(custom)].filter(p => norm(p.name + ' ' + p.sub).includes(q)).slice(0, 5) : [];
    return (progs.length ? `<div class="block"><h2>Програми</h2>${progs.map(p => item('prog ' + p.id, p.thumb || p.cover, esc(p.name), p.mins + ' хв')).join('')}</div>` : '') +
      `<div class="sec"><b>${nEx(l.length)}</b></div>` + (l.length ? l.map(e => { const sub = `<span class="g"><b>${e.name}</b><span>${AREAS[e.area]}${e.mat ? ', на підлозі' : ''}${db.hidden.includes(e.id) ? ', прихована' : ''}</span></span>`;
        return lib.set ? `<div class="item small"><button class="item small g" data-act="ex ${e.id}">${tile(e.id)}${sub}</button>${tri(e.id)}</div>` : `<button class="item small" data-act="ex ${e.id}">${tile(e.id)}${sub}${dotP(e.id)}${ic('next', 'chev')}</button>`; }).join('')
        : `<p class="sub">${lib.a === 'p1' ? 'Постав вправі зелений пріоритет, і вона траплятиметься найчастіше.' : lib.a === 'p-1' ? 'Тут будуть вправи, які ти хочеш бачити рідше.' : lib.a === 'hidden' ? 'Тут будуть вправи, які ти попросив не показувати.' : 'Нічого не знайшлося. Спробуй інше слово.'}</p>`);
  }
  SCREENS.library = () => {
    const el = $('#library');
    el.innerHTML = `<div class="head"><h1>Вправи</h1><button class="chip ${lib.set ? 'on' : ''}" data-act="libset" aria-pressed="${lib.set}">${lib.set ? 'Готово' : '<span class="dots"><i class="dot r"></i><i class="dot y"></i><i class="dot g"></i></span>Пріоритети'}</button></div>${lib.set ? '<p class="sub">Зелені трапляються найчастіше, жовті як завжди, червоні рідко.</p>' : ''}<label class="search">${ic('search')}<input id="libQ" type="search" placeholder="Назва, м\u2019яз або програма" autocomplete="off" aria-label="Пошук"></label>
      <div class="hs chips" style="margin-top:12px">${LIBF.map(([k, n, c]) => `<button class="chip ${k === lib.a ? 'on' : ''}" data-act="lib ${k}" aria-pressed="${k === lib.a}">${c ? `<i class="dot ${c}"></i>` : ''}${n}</button>`).join('')}</div><div id="libList">${libList()}</div>`;
    $('#libQ').value = lib.q; $('#libQ').addEventListener('input', (e) => { lib.q = e.target.value; $('#libList').innerHTML = libList(); });
    const on = el.querySelector('.chip.on'); if (on) on.parentNode.scrollLeft = on.offsetLeft - 60;
  };

  // ---------- one exercise ----------
  let exId = null;
  figEx.onCaption = (c) => { const b = $('#exBadge'); b.textContent = c; b.hidden = !c; };
  $('#exTurn').addEventListener('click', () => figEx.turn());
  SCREENS.exercise = (id) => {
    const e = byId[id], p = prioOf(id), n = db.times[id] || 0, hid = db.hidden.includes(id), caps = [...new Set(e.frames.map(f => f.c).filter(Boolean))], alt = byId[e.alt];
    if (exId !== id) { exId = id; figEx.play(e); }
    const tags = [AREAS[e.area], e.mat ? 'На підлозі' : 'Стоячи', ...(e.wall ? ['Потрібна стіна'] : []), ...(e.side ? ['На кожен бік'] : []), e.min === e.max ? `Рівень ${e.min}` : `Рівні ${e.min}-${e.max}`];
    $('#exBody').innerHTML = `<div class="lead"><h1>${e.name}</h1><div class="tags">${tags.map(t => `<span>${t}</span>`).join('')}</div></div>
      <p style="margin-top:16px;font-size:17px">${e.cue}</p>
      ${e.muscles.length ? `<p class="sub" style="margin-top:8px">Працюють: ${e.muscles.map(m => MUSC[m]).join(', ')}</p>` : ''}
      ${hid ? '' : `<div class="card prio" id="prioBox"><div class="head"><h2>Пріоритет</h2><span class="sub">${n ? `зроблено ${n} ${plural(n, 'раз', 'рази', 'разів')}` : 'ще не пробував'}</span></div><input type="range" id="prio" min="-1" max="1" step="1" aria-label="Пріоритет вправи"><div class="names">${[-1, 0, 1].map(v => `<button data-act="prio ${id} ${v}">${PRIO[v][1]}</button>`).join('')}</div><p id="prioText"></p><p class="sub" id="prioNote"></p></div>`}
      <div class="block"><h2>Рух крок за кроком</h2><ol class="steps">${caps.map((c, i) => `<li><i>${i + 1}</i>${c}</li>`).join('')}</ol></div>
      ${alt ? `<div class="block"><h2>Легша заміна</h2>${item('ex ' + alt.id, alt.id, alt.name, AREAS[alt.area])}</div>` : ''}
      <button class="btn ${hid ? 'dark' : 'soft'} block" data-act="hide ${id}" aria-pressed="${hid}">${hid ? 'Повернути в тренування' : 'Не показувати зовсім'}</button>`;
    const sl = $('#prio'); if (sl) sl.addEventListener('input', () => { setPrio(id, +sl.value); paintPrio(id); }); paintPrio(id);
  };
  function paintPrio(id) {
    const box = $('#prioBox'); if (!box) return; const e = byId[id], v = prioOf(id), lv = morning().lv;
    box.dataset.p = PRIO[v][0]; $('#prio').value = v; $('#prio').setAttribute('aria-valuetext', PRIO[v][1]); $('#prioText').textContent = PRIO[v][2];
    box.querySelectorAll('.names button').forEach(b => b.classList.toggle('on', +b.dataset.act.split(' ')[2] === v));
    $('#prioNote').textContent = e.supine && db.settings.noSupine ? 'Зараз не випадає: у Профілі ввімкнено «Без вправ лежачи на спині».' : e.min > lv ? `Складна вправа: з\u2019являється з рівня «${LV_WORD[e.min].toLowerCase()}».` : e.max < lv ? `Легка вправа: на рівні «${LV_WORD[lv].toLowerCase()}» її замінюють складніші.` : '';
  }

  // ---------- own workout ----------
  let draft = null, bArea = 'all';
  function pickList() { return EXERCISES.filter(e => bArea === 'all' || e.area === bArea).map(e => { const on = draft.ids.includes(e.id); return `<button class="item small ${on ? 'on' : ''}" data-act="pick ${e.id}" aria-pressed="${on}">${tile(e.id)}<span class="g"><b>${e.name}</b><span>${AREAS[e.area]}</span></span><span class="tick">${ic('check')}</span></button>`; }).join(''); }
  function drawBuilder() {
    const el = $('#builder'), sg = (key, list, unit) => `<div class="seg">${list.map(v => `<button class="${draft[key] === v ? 'on' : ''}" data-act="bset ${key} ${v}" aria-pressed="${draft[key] === v}">${v} ${unit}</button>`).join('')}</div>`, tg = (key, n, s) => `<label class="row"><span>${n}<span class="sub">${s}</span></span><input type="checkbox" data-b="${key}" ${draft[key] ? 'checked' : ''}><u></u></label>`;
    el.innerHTML = `<div class="head"><button class="round" data-back aria-label="Назад">${ic('back')}</button>${draft.id ? `<button class="round" data-act="bdel" aria-label="Видалити тренування">${ic('trash')}</button>` : ''}</div>
      <h1 style="margin-top:12px">${draft.id ? 'Змінити тренування' : 'Своє тренування'}</h1><input class="field" id="bName" maxlength="40" placeholder="Назва, наприклад «Після бігу»" aria-label="Назва">
      ${draft.ids.length ? `<div class="block"><h2>Порядок</h2>${draft.ids.map((id, i) => `<div class="item small">${tile(id)}<span class="g"><b>${byId[id].name}</b></span><button class="swap" data-act="bmove ${i} -1" aria-label="Вище" ${i ? '' : 'disabled style="opacity:.25"'}>${ic('up')}</button><button class="swap" data-act="bmove ${i} 1" aria-label="Нижче" ${i < draft.ids.length - 1 ? '' : 'disabled style="opacity:.25"'}>${ic('down')}</button><button class="swap" data-act="pick ${id}" aria-label="Прибрати">${ic('minus')}</button></div>`).join('')}</div>` : ''}
      <div class="block"><h2>Час на вправу</h2>${sg('work', [20, 30, 40, 60], 'с')}</div><div class="block"><h2>Відпочинок</h2>${sg('rest', [5, 10, 15, 30], 'с')}</div>
      <div class="block rows">${tg('warm', 'Розминка на початку', '2 хвилини, щоразу інша')}${tg('cool', 'Розтяжка в кінці', '2 хвилини')}</div>
      <div class="block"><h2>Додати вправи</h2><div class="hs chips">${[['all', 'Усі'], ...Object.entries(AREAS)].map(([k, n]) => `<button class="chip ${k === bArea ? 'on' : ''}" data-act="barea ${k}" aria-pressed="${k === bArea}">${n}</button>`).join('')}</div><div style="margin-top:8px">${pickList()}</div></div>
      <div class="foot"><button class="btn go" data-act="bsave" ${draft.ids.length ? '' : 'disabled'}>${draft.ids.length ? 'Зберегти, ' + nEx(draft.ids.length) : 'Вибери вправи'}</button></div>`;
    $('#bName').value = draft.name; $('#bName').addEventListener('input', e => { draft.name = e.target.value; });
    el.querySelectorAll('[data-b]').forEach(x => x.addEventListener('change', () => { draft[x.dataset.b] = x.checked; }));
    const on = el.querySelector('.chip.on'); on.parentNode.scrollLeft = on.offsetLeft - 60;
  }
  SCREENS.builder = drawBuilder;

  // ---------- workout runner ----------
  let idx = 0, left = 0, dur = 0, paused = false, timerId = null, wakeLock = null, startedAt = 0, workSec = 0, by = {}, didEx = new Set();
  const fmt = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const PHASE = { warm: 'Розминка', main: 'Основна частина', cool: 'Заминка' };
  async function lockScreen() { try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* ignore */ } }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && current() === 'workout') lockScreen(); });
  const steps = () => cur.plan, nextWork = (from) => { for (let i = from; i < steps().length; i++) if (steps()[i].type === 'work') return steps()[i]; return null; };

  function start() {
    if (actx && actx.state === 'suspended') actx.resume(); beep(660, 0.05, 0.06);
    idx = 0; workSec = 0; by = {}; didEx = new Set(); startedAt = Date.now(); setPaused(false); lockScreen();
    cur.plan = cur.plan.slice(); cur.plan[0] = { type: 'ready', dur: 10, phase: cur.plan[0].phase }; // put the phone down and look at the first exercise
    $('#toast').hidden = true; open('workout'); quick(); startStep(); clearInterval(timerId); timerId = setInterval(tick, 1000);
  }
  function setPaused(p) { paused = p; $('#pauseBtn').textContent = p ? 'Продовжити' : 'Пауза'; if (p) hush(); }
  function startStep() {
    const st = steps()[idx], works = steps().filter(s => s.type === 'work'), n = works.indexOf(nextWork(idx)), work = st.type === 'work', ex = work ? st.ex : nextWork(idx + 1).ex;
    left = dur = st.dur; $('#workout').classList.toggle('resting', !work);
    $('#wkCount').textContent = `Вправа ${n + 1} з ${works.length}`;
    $('#wkSegs').innerHTML = works.map((_, i) => `<i class="${i < n ? 'done' : i === n ? 'now' : ''}"></i>`).join('');
    $('#wkPhase').textContent = work ? PHASE[st.phase] : { ready: 'Перша вправа, приготуйся', prep: 'Приготуйся', rest: 'Відпочинок, далі буде' }[st.type];
    $('#wkName').textContent = ex.name; $('#wkCue').textContent = ex.cue; figWork.play(ex);
    const half = ex.side ? ' На половині зміни сторону.' : '';
    if (work) { // after a long rest the technique was already read out; after a short one it is read now
      didEx.add(ex.id); const before = steps()[idx - 1]; say(before && before.dur >= 10 ? 'Почали!' : ex.cue + half); chime(); vibe(200);
    } else say({ ready: 'Почнемо. Перша вправа: ', prep: 'Далі: ', rest: 'Відпочинок. Далі: ' }[st.type] + ex.name + '.' + (st.dur >= 10 ? ' ' + ex.cue + half : ''));
    const nx = work ? nextWork(idx + 1) : null;
    $('#wkNext').innerHTML = !work ? (st.type === 'rest' || st.type === 'ready' ? '<button class="chip" data-act="more">+15 секунд</button>' : '') : nx ? `${tile(nx.ex.id)}<span>Далі: <b>${nx.ex.name}</b></span>` : '<b>Остання вправа</b>';
    const bar = $('#wkBar'); bar.style.transition = 'none'; bar.style.width = '0'; void bar.offsetWidth; bar.style.transition = '';
    paint();
  }
  function paint() { $('#wkTimer').textContent = fmt(left); $('#wkBar').style.width = ((1 - left / dur) * 100).toFixed(1) + '%'; }
  function tick() {
    if (paused || current() !== 'workout') return;
    left--; const st = steps()[idx];
    if (st.type === 'work') { workSec++; by[st.ex.area] = (by[st.ex.area] || 0) + 1; }
    if (st.type === 'work' && st.ex.side && left === Math.floor(st.dur / 2)) { figWork.setMirror(true); say('Зміни сторону'); beep(520, 0.15); vibe(100); }
    if (left > 0 && left <= 3) { beep(880, 0.12); if (left === 3 && st.type === 'work' && st.dur >= 20 && !db.settings.sound) vibe(60); }
    if (left <= 0) { next(); return; }
    paint();
  }
  function next() { idx++; if (idx >= steps().length) return finish(); startStep(); }
  $('#pauseBtn').addEventListener('click', () => setPaused(!paused)); // the character keeps moving on pause, so the movement can be studied
  $('#skipBtn').addEventListener('click', () => { setPaused(false); next(); });
  $('#hurtBtn').addEventListener('click', () => {
    const st = nextWork(idx); if (!st) return; // during a rest this swaps the exercise that comes next
    const inPlan = new Set(steps().filter(p => p.ex).map(p => p.ex.id));
    const gentle = [st.ex.alt, st.ex.kind === 'core' || st.ex.kind === 'body' ? 'vacuum' : null].filter(id => id && !inPlan.has(id));
    const ex = byId[gentle[0] || (st.ex.id === 'bellyBreath' ? 'breathUp' : 'bellyBreath')], was = st.ex.id;
    for (let i = idx; i < steps().length; i++) if (steps()[i].type === 'work' && steps()[i].ex.id === was) steps()[i] = Object.assign({}, steps()[i], { ex });
    setPaused(false); startStep(); toast('Замінив на легшу. Якщо не хочеш бачити «' + byId[was].name + '», приховай її в розділі «Вправи».');
  });
  $('#turnBtn').addEventListener('click', () => figWork.turn());
  figWork.onCaption = (c) => { const b = $('#wkBadge'); b.textContent = c; b.hidden = !c; };
  function quick() { for (const [s, k] of [['#qVoice', 'voice'], ['#qSound', 'sound']]) { $(s).classList.toggle('off', !db.settings[k]); $(s).setAttribute('aria-pressed', db.settings[k]); } }
  $('#qVoice').addEventListener('click', () => { db.settings.voice = !db.settings.voice; if (!db.settings.voice) hush(); save(); quick(); toast(db.settings.voice ? 'Голос увімкнено' : 'Голос вимкнено'); });
  $('#qSound').addEventListener('click', () => { db.settings.sound = !db.settings.sound; save(); quick(); toast(db.settings.sound ? 'Звуки увімкнено' : 'Звуки вимкнено'); });
  function askQuit() { setPaused(true); sheet(`<h2>Завершити тренування?</h2><p>${workSec >= 60 ? 'Зроблене збережеться в історії.' : 'Менше хвилини роботи в історію не записується.'}</p><button class="btn go" data-act="resume">Продовжити</button><button class="btn line" data-act="quit">Завершити</button>`); }
  $('#quitBtn').addEventListener('click', askQuit);
  function stop() { clearInterval(timerId); timerId = null; figWork.play(null); hush(); if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; } }

  // ---------- finish ----------
  let lastEntry = null;
  function finish() {
    stop(); const whole = cur.plan.filter(s => s.type === 'work').reduce((a, s) => a + s.dur, 0);
    if (workSec < 20 || idx < steps().length && workSec < 60) { cur = null; nav = [{ id: 'home' }]; show(); toast('Тренування не записано: було замало роботи'); return; }
    const t0 = totals(), had = Object.fromEntries(MEDALS.map(m => [m.id, tierOf(m, t0)])), mins = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
    lastEntry = { date: dayKey(), level: cur.lv, minutes: mins, feel: null, at: Date.now(), prog: cur.p.id, name: cur.p.name, by, n: didEx.size, first: [...didEx].filter(id => !db.times[id]).length, green: [...didEx].filter(id => prioOf(id) === 1).length };
    didEx.forEach(id => { db.times[id] = (db.times[id] || 0) + 1; });
    db.history.push(lastEntry); db.recent = [...didEx].filter(id => !byId[id].breath);
    let planLine = ''; const pl = cur.planId && planOf(cur.planId);
    if (pl) {
      if (workSec >= whole * 0.5) { const s = db.plans[pl.id] = db.plans[pl.id] || { done: 0 }; s.done = Math.min(pl.days, s.done + 1); s.last = dayKey(); planLine = s.done >= pl.days ? `План «${pl.name}» завершено` : `План «${pl.name}»: день ${s.done} з ${pl.days}`; if (s.done >= pl.days) { db.plansDone = (db.plansDone || 0) + 1; db.plan = null; } }
      else planLine = 'День плану не зараховано: зроблено менше половини';
    }
    const tasks = week(), won = tasks.filter(x => x.done && !db.week.got.includes(x.t.id)); db.week.got.push(...won.map(x => x.t.id)); db.tasksDone += won.length;
    save(); const t1 = totals(), fresh = MEDALS.filter(m => tierOf(m, t1) > had[m.id]), n = streak(), wk = weekCount();
    const max = Math.max(...Object.values(by), 1);
    $('#finish').innerHTML = `<h1 style="margin-top:20px">Готово</h1><p class="sub" style="margin-top:6px">${esc(cur.p.name)}</p>
      <div class="big"><div class="num a"><b>${mins}</b><span>${plural(mins, 'хвилина', 'хвилини', 'хвилин')}</span></div><div class="num d"><b>${didEx.size}</b><span>${plural(didEx.size, 'вправа', 'вправи', 'вправ')}</span></div><div class="num"><b>${n}</b><span>${plural(n, 'день', 'дні', 'днів')} поспіль</span></div><div class="num"><b>${wk}/${db.settings.goal}</b><span>${wk >= db.settings.goal ? 'ціль тижня виконано' : 'ціль на тиждень'}</span></div></div>
      ${planLine ? `<div class="card" style="margin-top:12px;font-weight:600">${planLine}</div>` : ''}
      ${fresh.length ? `<div class="block"><h2>${fresh.length > 1 ? 'Нові медалі' : 'Нова медаль'}</h2><div class="ach">${fresh.map(m => medalCard(m, t1)).join('')}</div></div>` : ''}
      <div class="block card"><h2>Завдання тижня</h2>${tasks.map(x => taskRow(x, won.includes(x))).join('')}</div>
      <div class="block"><h2>Що працювало</h2>${shares(by, max)}</div>
      <details class="block card rate"><summary>Які вправи давати частіше?${ic('down')}</summary><p class="sub">Зелена трапляється найчастіше, червона рідко.</p>${[...didEx].filter(id => !byId[id].breath).map(id => `<div class="item small">${tile(id)}<span class="g"><b>${byId[id].name}</b></span>${tri(id)}</div>`).join('')}</details>
      <div class="block"><h2>Як було?</h2><p class="sub">Від цього залежить рівень наступної зарядки.</p><div class="seg">${[['easy', 'Легко'], ['ok', 'Саме те'], ['hard', 'Важко']].map(([k, t]) => `<button data-act="feel ${k}">${t}</button>`).join('')}</div></div>
      <div class="foot"><button class="btn dark" data-act="done">На головну</button></div>`;
    nav = [{ id: 'home' }, { id: 'finish' }]; show(); chime(); setTimeout(chime, 350); vibe([100, 60, 200]);
    say('Готово! Хороша робота. Серія: ' + nDays(n) + '.');
  }
  const sec2 = (s) => s < 60 ? s + ' с' : Math.round(s / 60) + ' хв';
  const shares = (o, max) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="share"><span>${AREAS[k] || k}</span><i style="--w:${(v / max * 100).toFixed(0)}%"></i><b>${sec2(v)}</b></div>`).join('');

  // ---------- progress ----------
  let calOff = 0, range = 'week';
  function medalCard(m, t) {
    const v = m.value(t), k = tierOf(m, t), next = m.tiers[k];
    return `<div class="${k ? 'got' : ''}"><span class="medal m${k}">${ic(m.icon)}</span><b>${m.name}</b><span>${m.unit}</span>${next ? `<div class="pb"><i style="width:${Math.min(100, v / next * 100)}%"></i></div>` : ''}<span class="tier">${k ? `<em>${METALS[k - 1]}</em>` : '<em></em>'}${next ? `${v} з ${next}` : v}</span></div>`;
  }
  const taskRow = ({ t, v, done }, isNew) => `<button class="task ${done ? 'done' : ''}" ${t.go && !done ? `data-act="prog ${t.go}"` : 'disabled'}><span class="tick">${ic('check')}</span><span class="g"><b>${t.name}</b>${done ? `<span>${isNew ? 'Щойно виконано' : 'Виконано'}</span>` : `<span class="pb"><i style="width:${v / t.target * 100}%"></i></span><span>${v} з ${t.target} ${t.unit}</span>`}</span>${t.go && !done ? ic('next', 'chev') : ''}</button>`;
  function calHtml() {
    const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + calOff); const days = doneDays(), t = dayKey(), pad = (base.getDay() + 6) % 7, n = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    let h = `<div class="head"><button class="round" data-act="cal -1" aria-label="Попередній місяць">${ic('back')}</button><h2>${MONTHS[base.getMonth()]} ${base.getFullYear()}</h2><button class="round" data-act="cal 1" aria-label="Наступний місяць" ${calOff >= 0 ? 'disabled style="opacity:.35"' : ''}>${ic('next')}</button></div><div class="cal">${WD.map(w => `<span>${w}</span>`).join('')}${'<span></span>'.repeat(pad)}`;
    for (let d = 1; d <= n; d++) { const k = dayKey(new Date(base.getFullYear(), base.getMonth(), d)); h += `<button class="${days.has(k) ? 'has' : ''} ${k === t ? 'now' : ''}" ${days.has(k) ? `data-act="day ${k}"` : 'disabled'}>${d}</button>`; }
    return h + '</div>';
  }
  function chartHtml() {
    const cols = [], now = new Date(), sum = (f, t) => db.history.filter(h => h.date >= dayKey(f) && h.date <= dayKey(t)).reduce((a, h) => a + (+h.minutes || 0), 0);
    if (range === 'week') { const m = monday(now); for (let i = 0; i < 7; i++) { const d = addDays(m, i); cols.push([WD[i], sum(d, d), dayKey(d) === dayKey(now)]); } }
    else for (let i = 7; i >= 0; i--) { const m = addDays(monday(now), -7 * i); cols.push([m.getDate() + '.' + String(m.getMonth() + 1).padStart(2, '0'), sum(m, addDays(m, 6)), i === 0]); }
    const max = Math.max(...cols.map(c => c[1]), 1);
    return `<div class="bars" role="img" aria-label="Хвилини: ${cols.map(c => c[0] + ' ' + c[1]).join(', ')}">${cols.map(([l, v, on]) => `<div class="${v ? '' : 'z'} ${on ? 'now' : ''}">${v || ''}<i style="height:${v / max * 118}px"></i><span>${l}</span></div>`).join('')}</div>`;
  }
  SCREENS.progress = () => {
    const t = totals(), n = streak(), since = dayKey(addDays(new Date(), -29)), o = {}; let detailed = 0;
    db.history.filter(h => h.date >= since && h.by).forEach(h => { detailed++; for (const k in h.by) if (AREAS[k]) o[k] = (o[k] || 0) + (+h.by[k] || 0); });
    const got = MEDALS.reduce((a, m) => a + tierOf(m, t), 0), all = MEDALS.reduce((a, m) => a + m.tiers.length, 0);
    const near = (m) => { const k = tierOf(m, t); return m.tiers[k] ? m.value(t) / m.tiers[k] : -1; }, order = [...MEDALS].sort((a, b) => (tierOf(b, t) > 0) - (tierOf(a, t) > 0) || near(b) - near(a));
    const low = detailed >= 3 && FOCUS.filter(f => f.id !== 'stretch').map(f => [f, o[f.id] || 0]).sort((a, b) => a[1] - b[1])[0][0];
    $('#progress').innerHTML = `<h1 style="padding:6px 0">Прогрес</h1><div class="big" style="margin-top:10px"><div class="num a"><b>${n}</b><span>${plural(n, 'день', 'дні', 'днів')} поспіль</span></div><div class="num d"><b>${t.best}</b><span>найдовша серія</span></div><div class="num"><b>${t.count}</b><span>${plural(t.count, 'тренування', 'тренування', 'тренувань')}</span></div><div class="num"><b>${t.minutes}</b><span>${plural(t.minutes, 'хвилина', 'хвилини', 'хвилин')} загалом</span></div></div>
      <div class="block card"><h2>Хвилини руху</h2><div class="seg" style="background:var(--bg)"><button class="${range === 'week' ? 'on' : ''}" data-act="range week">Цей тиждень</button><button class="${range === 'long' ? 'on' : ''}" data-act="range long">8 тижнів</button></div>${chartHtml()}</div>
      <div class="block card" id="calBox">${calHtml()}</div>
      <div class="block card"><h2>Що працювало за 30 днів</h2><div style="margin-top:10px">${detailed ? shares(o, Math.max(...Object.values(o), 1)) : '<p class="sub">Розподіл за частинами тіла з\u2019явиться після першого тренування у версії 2.0 або новішій.</p>'}</div>${low ? `<p class="sub" style="margin:12px 0 0">Найменше часу дістається: ${low.name.toLowerCase()}.</p>${item('prog ' + low.items[0].id, low.items[0].thumb, low.items[0].name, low.items[0].mins + ' хв')}` : ''}</div>
      <div class="block"><div class="head"><h2>Медалі</h2><span class="sub">${got} з ${all}</span></div><div class="ach">${order.map(m => medalCard(m, t)).join('')}</div></div>`;
  };

  // ---------- profile and settings ----------
  SCREENS.profile = () => {
    const S = db.settings, sw = (k, n, s) => `<label class="row"><span>${n}${s ? `<span class="sub">${s}</span>` : ''}</span><input type="checkbox" data-s="${k}" ${S[k] ? 'checked' : ''}><u></u></label>`, link = (act, n, s) => `<button class="row" data-act="${act}"><span>${n}${s ? `<span class="sub">${s}</span>` : ''}</span>${ic('next', 'chev')}</button>`;
    $('#profile').innerHTML = `<h1 style="padding:6px 0">Профіль</h1>
      <div class="block"><h2>Одяг персонажа</h2><div class="looks">${Object.entries(LOOKS).map(([id, L]) => `<button class="look ${S.skin === id ? 'on' : ''}" data-act="skin ${id}" aria-pressed="${S.skin === id}"><i style="background:${L.shirt}"></i>${L.name}</button>`).join('')}</div></div>
      <div class="block"><h2>Тренування</h2><div class="rows">${link('goal', 'Ціль на тиждень', nTr(S.goal))}${sw('noSupine', 'Без вправ лежачи на спині', 'Щоб не тиснути на куприк')}${link('priolist', 'Пріоритети вправ', `${greens() ? 'Зелених: ' + greens() : 'Зелених ще немає'}${Object.keys(db.prio).length > greens() ? ', червоних: ' + (Object.keys(db.prio).length - greens()) : ''}`)}${link('hiddenlist', 'Приховані вправи', db.hidden.length ? nEx(db.hidden.length) : 'Немає')}</div></div>
      <div class="block"><h2>Нагадування</h2><div class="rows"><label class="row"><span>Щодня о<span class="sub">Подія з\u2019явиться в Google Календарі</span></span><input type="time" id="remind" value="${esc(S.remind)}"></label>${link('remind', 'Додати в календар')}</div></div>
      <div class="block"><h2>Звук</h2><div class="rows">${sw('voice', 'Голосові підказки')}${sw('sound', 'Звуки таймера')}${sw('vibe', 'Вібрація')}${link('testvoice', 'Перевірити голос')}</div></div>
      <div class="block"><h2>Вигляд</h2><div class="seg">${[['light', 'Світлий'], ['dark', 'Темний'], ['auto', 'Як у телефоні']].map(([k, n]) => `<button class="${S.look === k ? 'on' : ''}" data-act="look ${k}" aria-pressed="${S.look === k}">${n}</button>`).join('')}</div></div>
      <div class="block"><h2>Дані</h2><div class="rows">${link('export', 'Зберегти копію', 'Файл з історією і налаштуваннями')}${link('import', 'Відновити з копії')}${link('reset', 'Скинути історію')}</div><input type="file" id="importFile" accept="application/json,.json" hidden></div>
      <div class="block"><button class="btn soft" data-act="checkupd" id="checkUpd">Перевірити оновлення</button><p class="sub" style="text-align:center;margin-top:12px">PhysF ${VERSION}, працює без інтернету</p></div>`;
    $('#profile').querySelectorAll('[data-s]').forEach(x => x.addEventListener('change', () => { S[x.dataset.s] = x.checked; if (!S.voice) hush(); save(); }));
    $('#remind').addEventListener('change', e => { if (e.target.value) { S.remind = e.target.value; save(); } });
    $('#importFile').addEventListener('change', readBackup);
  };
  async function exportData() {
    const name = 'physf-' + dayKey() + '.json', file = new File([JSON.stringify({ app: 'PhysF', version: VERSION, data: db }, null, 1)], name, { type: 'application/json' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Копію збережено у «Завантаження»');
  }
  let incoming = null;
  async function readBackup(e) {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const j = JSON.parse(await f.text()); if (j.app !== 'PhysF' || !j.data || !Array.isArray(j.data.history)) throw 0; incoming = adopt(j.data);
      sheet(`<h2>Відновити цю копію?</h2><p>У копії ${nTr(incoming.history.length)}. Вона замінить те, що зараз на телефоні (${nTr(db.history.length)}).</p><button class="btn go" data-act="importyes">Замінити</button><button class="btn line" data-close>Скасувати</button>`);
    } catch (x) { toast('Це не схоже на копію PhysF'); }
  }

  // ---------- what the buttons do ----------
  const startPlanDay = (id) => { const p = planOf(id), t = planToday(p); if (prepare(t.prog, { mins: t.mins, lv: t.lv, planId: id })) open('detail', t.prog); };
  const ACT = {
    tab, search: () => { lib = { q: '', a: 'all', set: false }; tab('library'); $('#libQ').focus(); },
    prog: (id) => { if (prepare(id)) open('detail', id); }, plan: (id) => open('plan', id), ex: (id) => open('exercise', id),
    quick: () => { prepare('morning'); start(); }, start,
    area: (id) => { area = id; show(true); const c = $('.screen.active .chip.on[data-act^=area]'); if (c) c.parentNode.scrollLeft = c.offsetLeft - 60; }, filter: (k) => { filter = k; tab('programs'); }, pfilter: (k) => { filter = k; show(true); },
    mood: (k) => { mood = k; cur.lv = morning(k).lv; cur.lv = Math.min(cur.lv, maxLv()); rebuild(); },
    mins: (m) => { cur.mins = +m; if (cur.p.id === 'morning' && !cur.planId) { db.settings.minutes = +m; save(); cur.lv = morning(mood).lv; } cur.lv = Math.min(cur.lv, maxLv()); rebuild(); },
    lv: (d) => { cur.lv = Math.min(maxLv(), Math.max(1, cur.lv + +d)); rebuild(); }, again: rebuild,
    swap: (i) => { const s = cur.plan[i], e = window.PhysF.swapFor(s.ex, cur.plan, cur.lv); if (!e) { toast('Схожих вправ більше немає'); return; } cur.plan[i] = Object.assign({}, s, { ex: e }); show(true); toast('Замінено на «' + e.name + '»'); },
    planstart: (id) => { db.plan = id; save(); show(); toast('План почато. Він чекатиме на головному екрані.'); }, planday: startPlanDay,
    planreset: (id) => { if (db.plan === id && planAt(id) < planOf(id).days) { db.plan = null; save(); show(true); toast('План зупинено, пройдені дні збережено'); } else sheet(`<h2>Почати план спочатку?</h2><p>Лічильник днів обнулиться. Історія тренувань залишиться.</p><button class="btn go" data-act="planzero ${id}">Почати спочатку</button><button class="btn line" data-close>Скасувати</button>`); },
    planzero: (id) => { delete db.plans[id]; db.plan = id; save(); hideSheet(); show(); },
    lib: (k) => { lib.a = k; show(true); },
    prio: (id, v) => { setPrio(id, +v); if (current() === 'exercise') paintPrio(id); else if (current() === 'library' && lib.a[0] === 'p') $('#libList').innerHTML = libList(); else document.querySelectorAll('.screen.active .tri').forEach(x => { const b = x.querySelector(`[data-act^="prio ${id} "]`); if (b) x.outerHTML = tri(id); }); },
    hide: (id) => { if (db.hidden.includes(id)) db.hidden = db.hidden.filter(x => x !== id); else if (window.PhysF.canHide(id)) db.hidden.push(id); else { toast('Цю не сховати: схожих вправ залишиться замало'); return; } save(); show(true); },
    hiddenlist: () => { lib = { q: '', a: 'hidden', set: false }; tab('library'); }, priolist: () => { lib = { q: '', a: 'all', set: true }; tab('library'); }, libset: () => { lib.set = !lib.set; show(true); },
    build: (id) => { const c = db.custom.find(x => x.id === id); draft = c ? clone(c) : { id: null, name: '', ids: [], work: 30, rest: 15, warm: true, cool: true }; bArea = 'all'; open('builder'); },
    pick: (id) => { draft.ids = draft.ids.includes(id) ? draft.ids.filter(x => x !== id) : [...draft.ids, id]; const el = $('#builder'), h = el.scrollHeight, y = el.scrollTop; drawBuilder(); el.scrollTop = y + (el.scrollHeight - h); },
    bset: (k, v) => { draft[k] = +v; show(true); }, barea: (k) => { bArea = k; show(true); },
    bmove: (i, d) => { const a = draft.ids, j = +i + +d; [a[i], a[j]] = [a[j], a[i]]; show(true); },
    bsave: () => { draft.name = draft.name.trim() || 'Моє тренування'; if (draft.id) db.custom = db.custom.map(c => c.id === draft.id ? draft : c); else { draft.id = 'my' + (1 + Math.max(0, ...db.custom.map(c => +c.id.slice(2) || 0))); db.custom.push(draft); } save(); const id = draft.id; nav = [{ id: 'home' }]; prepare(id); open('detail', id); toast('Тренування збережено'); },
    bdel: () => sheet('<h2>Видалити це тренування?</h2><p>Історія залишиться.</p><button class="btn go" data-act="bdelyes">Видалити</button><button class="btn line" data-close>Скасувати</button>'),
    bdelyes: () => { db.custom = db.custom.filter(c => c.id !== draft.id); save(); hideSheet(); tab('home'); toast('Тренування видалено'); },
    more: () => { left += 15; dur += 15; paint(); }, resume: () => { hideSheet(); setPaused(false); }, quit: () => { hideSheet(); finish(); },
    feel: (k) => { db.lastFeel = k; if (lastEntry) lastEntry.feel = k; save(); nav = [{ id: 'home' }]; show(); toast('Записав. Наступну зарядку підлаштую.'); }, done: () => { nav = [{ id: 'home' }]; show(); },
    cal: (d) => { calOff = Math.min(0, calOff + +d); $('#calBox').innerHTML = calHtml(); }, range: (k) => { range = k; show(true); },
    day: (k) => { const l = db.history.filter(h => h.date === k), [, m, d] = k.split('-'); sheet(`<h2>${+d}.${m}</h2>${l.map(h => `<div class="row"><span>${esc(h.name || 'Зарядка')}<span class="sub">${+h.minutes || 0} хв, ${(LV_WORD[h.level] || '').toLowerCase()}${h.n ? ', ' + nEx(+h.n) : ''}</span></span></div>`).join('')}<button class="btn dark" data-close>Закрити</button>`); },
    goal: () => sheet(`<h2>Скільки днів на тиждень?</h2><p>Реальна ціль працює краще за ідеальну.</p><div class="seg">${[2, 3, 4, 5, 6, 7].map(n => `<button class="${db.settings.goal === n ? 'on' : ''}" data-act="setgoal ${n}">${n}</button>`).join('')}</div>`),
    setgoal: (n) => { db.settings.goal = +n; save(); hideSheet(); show(true); },
    skin: (id) => { db.settings.skin = id; save(); skin(id); show(true); }, look: (k) => { db.settings.look = k; save(); applyLook(); show(true); },
    testvoice: () => { say('Привіт! Готуйся, починаємо тренування.', true); if (!ukVoice) toast('Українського голосу не знайдено. Встанови «Синтез мовлення Google» і завантаж українську.'); },
    remind: () => { const [h, m] = db.settings.remind.split(':').map(Number), now = new Date(), s = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (h * 60 + m <= now.getHours() * 60 + now.getMinutes() ? 1 : 0), h, m), e = new Date(+s + 15 * 60000), f = (d) => dayKey(d).replace(/-/g, '') + 'T' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0') + '00';
      const a = document.createElement('a'); a.href = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('Зарядка') + '&dates=' + f(s) + '/' + f(e) + '&recur=RRULE:FREQ=DAILY'; a.target = '_blank'; a.rel = 'noopener'; a.click(); },
    export: exportData, import: () => $('#importFile').click(), importyes: () => { db = incoming; save(); hideSheet(); applyLook(); skin(db.settings.skin); show(); toast('Копію відновлено'); },
    reset: () => sheet(`<h2>Скинути історію?</h2><p>Зникнуть ${nTr(db.history.length)}, серія, медалі й плани. Пріоритети вправ залишаться. Повернути можна лише з копії.</p><button class="btn line" data-act="resetyes">Так, скинути</button><button class="btn go" data-close>Залишити</button>`),
    resetyes: () => { db.history = []; db.lastFeel = null; db.recent = []; db.plans = {}; db.plan = null; db.plansDone = 0; db.times = {}; db.week = null; db.tasksDone = 0; save(); hideSheet(); show(true); toast('Історію скинуто'); },
    checkupd: async () => { const b = $('#checkUpd'); b.textContent = 'Перевіряю…'; let t; try { if (await checkUpdate()) { tab('home'); return; } t = 'У тебе найновіша версія'; } catch (e) { t = 'Не вдалося перевірити. Є інтернет?'; } b.textContent = t; },
  };
  document.addEventListener('click', (e) => {
    const c = e.target.closest('[data-close]'); if (c) { hideSheet(); return; }
    if (e.target.closest('[data-back]')) { back(); return; }
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const [name, ...args] = b.dataset.act.split(' '); if (ACT[name]) ACT[name](...args);
  });

  // ---------- install button (Android Chrome) ----------
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('#installBtn').hidden = false; });
  window.addEventListener('appinstalled', () => { $('#installBtn').hidden = true; installEvt = null; });
  $('#installBtn').addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; $('#installBtn').hidden = true; });

  // ---------- updates ----------
  // version.json on the site names the newest release; it is never cached
  const newer = (a, b) => { const x = String(a).split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  let remote = null, checkedAt = 0;
  function showNews(title, items, btn, action) {
    $('#newsTitle').textContent = title;
    $('#newsList').replaceChildren(...(Array.isArray(items) ? items : []).slice(0, 6).map(t => { const li = document.createElement('li'); li.textContent = t; return li; }));
    $('#newsBtn').textContent = btn; $('#newsBtn').disabled = false; $('#newsBtn').onclick = action; $('#news').hidden = false;
  }
  async function checkUpdate() {
    checkedAt = Date.now(); const r = await fetch('version.json?t=' + checkedAt, { cache: 'no-store' }); if (!r.ok) throw new Error('no version file');
    const v = await r.json(); remote = newer(v.version, VERSION) ? v : null;
    if (remote) showNews('Є оновлення ' + remote.version, remote.news, 'Оновити', applyUpdate);
    return !!remote;
  }
  async function applyUpdate() {
    const b = $('#newsBtn'); b.disabled = true; b.textContent = 'Оновлюю…';
    try { // fetch past the browser cache; nothing is replaced unless every file has arrived
      const got = await Promise.all(APP_FILES.map(async f => { const r = await fetch(f, { cache: 'reload' }); if (!r.ok) throw new Error(f); return [f, r]; }));
      if ('caches' in window) { for (const k of (await caches.keys()).filter(k => k.startsWith('physf-'))) { const c = await caches.open(k); for (const [f, r] of got) await c.put(f, r.clone()); } }
      location.reload();
    } catch (e) { b.disabled = false; b.textContent = 'Не вийшло. Спробувати ще раз'; }
  }
  const quietCheck = () => { if (current() === 'home' && Date.now() - checkedAt > 60000) checkUpdate().catch(() => {}); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') quietCheck(); });
  if (db.seen !== VERSION) { // after an update: say once what has changed (a fresh install sees nothing)
    if (db.history.length) showNews('Що нового у ' + VERSION, NEWS, 'Зрозуміло', () => { $('#news').hidden = true; db.seen = VERSION; save(); quietCheck(); });
    else { db.seen = VERSION; save(); }
  }

  // ---------- boot ----------
  applyLook(); show(); quietCheck();
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
