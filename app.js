// PhysF — app logic: screens, plan builder, workout runner, voice, sounds, history.
(function () {
  const { EXERCISES, LEVELS, LOOKS, createFigure } = window.PhysF;
  const byId = Object.fromEntries(EXERCISES.map(e => [e.id, e]));
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  // ---------- release ----------
  // on every release change VERSION and NEWS here, the same in version.json, and CACHE in sw.js
  const VERSION = '1.6';
  const NEWS = ['Персонаж тепер схожий на тебе: зачіска, борода, риси обличчя', 'Реалістичніше світло, тіні, шкіра й тканина', 'Спокійні темні кольори замість мультяшних'];
  const APP_FILES = ['./', 'index.html', 'style.css', 'app.js', 'exercises.js', 'figure.js', 'human.js', 'human.bin', 'manifest.webmanifest'];

  // ---------- storage ----------
  const KEY = 'physf.v1';
  const DEF = { history: [], settings: { voice: true, sound: true, vibe: true, skin: 'coach', noSupine: true }, lastFeel: null };
  let db;
  try { db = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); db.settings = Object.assign({}, DEF.settings, db.settings); }
  catch (e) { db = JSON.parse(JSON.stringify(DEF)); }
  const save = () => localStorage.setItem(KEY, JSON.stringify(db));
  const S = db.settings;
  if (!LOOKS[S.skin]) S.skin = 'coach'; // looks from before 1.5

  const dayKey = (d) => { const x = d || new Date(); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const doneDays = () => new Set(db.history.map(h => h.date));
  function streak() {
    const days = doneDays(); let n = 0; const d = new Date();
    if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
    while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  const plural = (n, a, b, c) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c); };

  // ---------- sky ----------
  const mix = (a, b, k) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const c = [16, 8, 0].map(s => Math.round(((pa >> s) & 255) + ((((pb >> s) & 255) - ((pa >> s) & 255)) * k)));
    return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };
  function sky(p) {
    const stops = [[0, '#0F1B3D', '#24346B'], [0.5, '#3A2C6E', '#B35A6E'], [1, '#6B4A8A', '#F08A5D']];
    let i = 0; while (i < stops.length - 2 && p > stops[i + 1][0]) i++;
    const [p0, t0, b0] = stops[i], [p1, t1, b1] = stops[i + 1]; const k = Math.min(1, Math.max(0, (p - p0) / (p1 - p0)));
    const r = document.documentElement.style;
    r.setProperty('--top', mix(t0, t1, k)); r.setProperty('--bottom', mix(b0, b1, k)); r.setProperty('--p', p.toFixed(3));
  }

  // ---------- navigation ----------
  let current = 'home';
  function go(id) {
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    current = id;
    if (id === 'home') renderHome();
    if (id === 'calendar') renderCalendar();
    if (id === 'settings') renderSettings();
    if (id !== 'workout' && id !== 'finish') sky(id === 'home' ? 0.15 : 0.05);
  }
  $$('[data-go]').forEach(b => b.addEventListener('click', () => { tap(); go(b.dataset.go); }));

  // ---------- sounds / voice / vibration ----------
  let actx;
  function beep(freq, dur, vol) {
    if (!S.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = freq; g.gain.value = 0;
      o.connect(g); g.connect(actx.destination);
      const t = actx.currentTime;
      g.gain.linearRampToValueAtTime(vol || 0.25, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* no audio */ }
  }
  const tap = () => beep(660, 0.05, 0.06);
  const chime = () => { beep(784, 0.18); setTimeout(() => beep(1046, 0.3), 160); };
  const vibe = (p) => { if (S.vibe && navigator.vibrate) navigator.vibrate(p); };
  let ukVoice = null;
  function pickVoice() {
    if (!('speechSynthesis' in window)) return;
    const vs = speechSynthesis.getVoices();
    ukVoice = vs.find(v => /^uk/i.test(v.lang)) || null;
  }
  if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function say(text) {
    if (!S.voice || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'uk-UA'; if (ukVoice) u.voice = ukVoice; u.rate = 1.02; u.pitch = 1.05;
    speechSynthesis.speak(u);
  }

  // ---------- figures ----------
  const figHome = createFigure($('#figHome'));
  const figWork = createFigure($('#figWork'), 25);
  figHome.setSkin(S.skin); figWork.setSkin(S.skin);
  const homeDemo = ['march', 'armCircles', 'squat', 'kneeElbow', 'stepJack'];
  let demoI = 0;
  figHome.play(byId[homeDemo[0]]);
  setInterval(() => { if (current === 'home') { demoI = (demoI + 1) % homeDemo.length; figHome.play(byId[homeDemo[demoI]]); } }, 5000);

  // ---------- icons ----------
  const ICONS = {
    moon: '<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="30" fill="#8A9BD6" opacity=".25"/><path d="M50 16a26 26 0 1 0 14 40A22 22 0 0 1 50 16Z" fill="#DDE3FF"/><circle cx="18" cy="18" r="2" fill="#fff"/><circle cx="64" cy="64" r="1.5" fill="#fff"/></svg>',
    dawn: '<svg viewBox="0 0 80 80"><circle cx="40" cy="52" r="18" fill="#FFB547"/><rect x="6" y="52" width="68" height="20" fill="#2E3A6E"/><g stroke="#FFD36E" stroke-width="4" stroke-linecap="round"><line x1="40" y1="20" x2="40" y2="28"/><line x1="16" y1="32" x2="21" y2="37"/><line x1="64" y1="32" x2="59" y2="37"/></g><line x1="10" y1="52" x2="70" y2="52" stroke="#FF8A4C" stroke-width="3" stroke-linecap="round"/></svg>',
    cloud: '<svg viewBox="0 0 80 80"><circle cx="48" cy="30" r="16" fill="#FFC56E"/><path d="M22 62h34a12 12 0 0 0 0-24 16 16 0 0 0-30 4 10 10 0 0 0-4 20Z" fill="#EEF1FF"/></svg>',
    sun: '<svg viewBox="0 0 80 80"><g stroke="#FFD36E" stroke-width="5" stroke-linecap="round"><line x1="40" y1="6" x2="40" y2="14"/><line x1="40" y1="66" x2="40" y2="74"/><line x1="6" y1="40" x2="14" y2="40"/><line x1="66" y1="40" x2="74" y2="40"/><line x1="16" y1="16" x2="22" y2="22"/><line x1="58" y1="58" x2="64" y2="64"/><line x1="64" y1="16" x2="58" y2="22"/><line x1="22" y1="58" x2="16" y2="64"/></g><circle cx="40" cy="40" r="18" fill="#FFB547"/></svg>',
    bolt: '<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="32" fill="#FF8A4C" opacity=".25"/><path d="M45 8 20 46h17l-4 26 27-40H43l2-24Z" fill="#FFD36E"/></svg>',
  };
  const LV_COLORS = ['#8A9BD6', '#FFC56E', '#7FD1AE', '#FFB547', '#FF6B4A'];

  // ---------- home ----------
  function renderHome() {
    const h = new Date().getHours();
    $('#greet').textContent = h < 12 ? 'Доброго ранку!' : h < 18 ? 'Гарного дня!' : 'Добрий вечір!';
    const n = streak(), today = doneDays().has(dayKey());
    $('#streakNum').textContent = n;
    $('#streakWord').textContent = plural(n, 'день поспіль', 'дні поспіль', 'днів поспіль');
    $('#streakHint').textContent = today ? 'Сьогодні вже зроблено. Красень!' : n ? 'Не переривай серію сьогодні' : 'Почни серію сьогодні';
    $('#flame').classList.toggle('off', n === 0);
    const wk = $('#week'); wk.innerHTML = '';
    const names = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
    const lvByDay = {}; db.history.forEach(x => { lvByDay[x.date] = Math.max(lvByDay[x.date] || 0, x.level); });
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i); const k = dayKey(d);
      const div = document.createElement('div'); const dot = document.createElement('i');
      if (lvByDay[k]) { dot.className = 'done'; dot.style.background = LV_COLORS[lvByDay[k] - 1]; }
      if (i === 0) dot.classList.add('today');
      div.textContent = names[d.getDay()]; div.appendChild(dot); wk.appendChild(div);
    }
  }

  // ---------- mood / time / level ----------
  let mood = 'ok', minutes = 15, level = 3, plan = [];
  $$('#moodChoices .choice').forEach(b => b.addEventListener('click', () => { tap(); mood = b.dataset.mood; go('time'); }));
  $$('#timeChoices button').forEach(b => b.addEventListener('click', () => { tap(); minutes = +b.dataset.min; recommend(); go('level'); }));

  function recommend() {
    const cap = { hard: 2, ok: 4, good: 5 }[mood];
    const tl = minutes / 5;
    let lv = Math.min(tl, cap), hint = '';
    if (db.lastFeel === 'easy' && lv < tl) { lv++; hint = 'Минулого разу було легко, тож пропоную на рівень вище'; }
    if (db.lastFeel === 'hard' && lv > 1) { lv--; hint = 'Минулого разу було важко, тож сьогодні трохи легше'; }
    if (!hint && mood === 'hard' && tl > lv) hint = 'Зайвий час піде на розтяжку і дихання';
    level = lv; $('#lvHint').textContent = hint; renderLevel();
  }
  $('#lvDown').addEventListener('click', () => { tap(); if (level > 1) { level--; $('#lvHint').textContent = ''; renderLevel(); } });
  $('#lvUp').addEventListener('click', () => { tap(); if (level < minutes / 5) { level++; $('#lvHint').textContent = ''; renderLevel(); } });

  function renderLevel() {
    const L = LEVELS[level - 1];
    $('#lvIcon').innerHTML = ICONS[L.icon];
    $('#lvNum').textContent = 'Рівень ' + L.n + ' · ' + minutes + ' хв';
    $('#lvName').textContent = L.name;
    $('#lvFeel').textContent = L.feel + (L.rest ? ` · ${L.work} с роботи / ${L.rest} с відпочинку` : ` · ${PREP} с на підготовку перед кожною вправою`);
    $('#lvDown').disabled = level <= 1; $('#lvUp').disabled = level >= minutes / 5;
    plan = buildPlan(level, minutes);
    const ul = $('#planList'); ul.innerHTML = '';
    const secName = { warm: 'Розминка', main: 'Основна частина', cool: 'Заминка' };
    let lastSec = null; const seen = {};
    for (const st of plan) {
      if (st.type !== 'work') continue;
      if (st.phase !== lastSec) { lastSec = st.phase; const li = document.createElement('li'); li.className = 'sec'; li.textContent = secName[st.phase]; ul.appendChild(li); }
      const k = st.phase + st.ex.id; if (seen[k]) { seen[k].n++; seen[k].el.lastChild.textContent = '×' + seen[k].n + ' · ' + st.dur + ' с'; continue; }
      const li = document.createElement('li'); const a = document.createElement('b'); a.textContent = st.ex.name; a.style.fontWeight = 700;
      const s = document.createElement('span'); s.textContent = st.dur + ' с'; li.append(a, s); ul.appendChild(li);
      seen[k] = { n: 1, el: li };
    }
  }

  // ---------- plan builder ----------
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ok = (e, lv) => e.min <= lv && lv <= e.max && !(S.noSupine && e.supine);
  const PREP = 5; // seconds to look at the next exercise and get into position when there is no longer rest
  // random order, but whatever was in the previous session goes last, so every day is different
  const fresh = (list) => { const old = new Set(db.recent || []), l = shuffle(list); return [...l.filter(e => !old.has(e.id)), ...l.filter(e => old.has(e.id))]; };
  // take one from each group in turn, so no muscle group crowds out the others
  const spread = (list, key) => { const g = {}; list.forEach(e => { const k = key(e); (g[k] = g[k] || []).push(e); }); const gs = shuffle(Object.values(g)), out = [];
    for (let i = 0; out.length < list.length; i++) gs.forEach(x => { if (x[i]) out.push(x[i]); }); return out; };
  const pickZone = (list, zone) => fresh(list.filter(e => e.zone === zone));
  function buildPlan(lv, mins) {
    const L = LEVELS[lv - 1], total = mins * 60, steps = [];
    const warmAll = EXERCISES.filter(e => e.kind === 'warm' && ok(e, lv));
    const push = (ex, dur, phase) => steps.push({ type: 'work', ex, dur, phase });
    // a 30-second slot: a few seconds to get ready, the rest is the exercise
    const slot = (ex, phase, sec) => { steps.push({ type: 'prep', dur: PREP, phase }); push(ex, (sec || 30) - PREP, phase); };
    // stretching at the end. Every stretch is done once; when there is a lot of time, stretches are held for
    // a minute, joint mobility not used yet is added, and only breathing exercises may come back
    function coolDown(sec) {
      const slots = Math.floor(sec / 30), all = EXERCISES.filter(e => e.kind === 'cool' && ok(e, lv)), arm = pickZone(all, 'arms')[0];
      const stretches = [arm, ...fresh(all.filter(e => e !== arm))].slice(0, slots); // always one for the arms
      const used = new Set(steps.filter(s => s.ex).map(s => s.ex.id));
      const spare = fresh(EXERCISES.filter(e => e.kind === 'warm' && !e.breath && ok(e, lv) && !used.has(e.id)));
      let nBreath = slots >= 10 ? Math.floor(slots / 10) : 0, free = slots - 2 * nBreath;
      const st = stretches.slice(0, free); free -= st.length;
      const long = new Set([...st.filter(e => e.side), ...st.filter(e => !e.side)].slice(0, free)); free -= long.size;
      const mob = spare.slice(0, free); free -= mob.length;
      nBreath += Math.floor(free / 2); const oneShort = free % 2;
      mob.forEach(e => slot(e, 'cool'));
      const breath = shuffle(EXERCISES.filter(e => e.breath && ok(e, lv)));
      const order = shuffle(st); let done = 0; // breathing is spread evenly and closes the session
      order.forEach((e, i) => {
        slot(e, 'cool', long.has(e) ? 60 : 30);
        while (done < nBreath && (i + 1) / order.length >= (done + 1) / nBreath) slot(breath[done++ % breath.length], 'cool', 60);
      });
      if (oneShort) slot(breath[done % breath.length], 'cool');
    }
    if (lv === 1) {
      // 30 s slots: neck, arms, mobility and gentle core; extra time goes to stretching
      const easy = EXERCISES.filter(e => (e.kind === 'warm' || e.id === 'vacuum' || e.zone === 'arms' && e.kind === 'body') && ok(e, 1));
      const rest = fresh(easy.filter(e => !e.zone)), neck = pickZone(easy, 'neck'), arm = pickZone(easy, 'arms');
      const pool = [neck[0], arm[0], rest[0], rest[1], neck[1], arm[1], rest[2], rest[3]];
      pool.forEach((e, i) => slot(e, i < 6 ? 'warm' : 'main'));
      coolDown(total - pool.length * 30);
      return steps;
    }
    // warm-up 4 × 30 s
    const other = fresh(warmAll.filter(e => !e.zone));
    for (const e of [pickZone(warmAll, 'neck')[0], pickZone(warmAll, 'arms')[0], other[0], other[1]]) slot(e, 'warm');
    // main block sized by the level's nominal minutes
    const mainSec = L.minutes * 60 - 120 - 60;
    const cycle = L.work + L.rest;
    const n = Math.max(3, Math.round((mainSec + L.rest) / cycle));
    const muscle = (e) => e.muscles[0]; let nAbs = 0;
    // the belly is the focus: it gets two turns for every one of the sides and the back
    const core = spread(fresh(EXERCISES.filter(e => e.kind === 'core' && ok(e, lv))), e => muscle(e) === 'abs' ? 'abs' + nAbs++ % 2 : muscle(e));
    const bodyAll = EXERCISES.filter(e => e.kind === 'body' && ok(e, lv)), armFirst = pickZone(bodyAll, 'arms')[0];
    const upper = spread(pickZone(bodyAll.filter(e => e !== armFirst), 'arms'), muscle), lower = fresh(bodyAll.filter(e => e.zone !== 'arms'));
    const body = [armFirst]; // arms are always in the main block, then legs and arms in turn
    for (let i = 0; i < Math.max(upper.length, lower.length); i++) body.push(...[lower[i], upper[i]].filter(Boolean));
    // easier/harder variants of one movement count as one family: never both in a session
    const FAMILY = { climberSlow: 'climber', crossClimber: 'climber', kneePushup: 'pushup', wallPushup: 'pushup', closeWall: 'pushup', pikePushup: 'pushup',
      kneePlank: 'plank', wallPlank: 'plank', sidePlankKnee: 'sidePlank', sidePlankDip: 'sidePlank', bearKick: 'bear', uppercut: 'punches', hook: 'punches',
      squatReach: 'squat', chairHold: 'squat', lungeFwd: 'lunge', plankUpDown: 'plankReach', gates: 'airPress', superman: 'swimmer' };
    const fam = (e) => FAMILY[e.id] || e.id;
    const dedupe = (arr) => { const seen = new Set(); return arr.filter(e => !seen.has(fam(e)) && seen.add(fam(e))); };
    core.splice(0, core.length, ...dedupe(core)); body.splice(0, body.length, ...dedupe(body));
    // every main exercise is done once: about 60% belly, the rest legs, arms and cardio
    const count = Math.min(n, core.length + body.length);
    const nCore = Math.min(core.length, Math.max(Math.ceil(count * 0.6), count - body.length));
    const picks = arrange([...core.slice(0, nCore), ...body.slice(0, count - nCore)]);
    steps.push({ type: 'prep', dur: PREP, phase: 'main' });
    picks.forEach((ex, i) => {
      push(ex, L.work, 'main');
      if (i < picks.length - 1 && L.rest) steps.push({ type: 'rest', dur: L.rest, phase: 'main' });
    });
    // cool-down: 1 min + all extra minutes for stretching (+ whatever the main block could not fill)
    coolDown(60 + (mins - L.minutes) * 60 + (n - picks.length) * cycle);
    return steps;
  }
  // order the main block: never the same muscles twice in a row, wrists get a break,
  // and as few floor <-> standing changes as possible
  function arrange(list) {
    const pair = (a, b) => a.muscles.reduce((c, m) => c + (b.muscles.includes(m) ? (m === 'hands' ? 3 : 20) : 0), 0) + (!a.mat !== !b.mat ? 0.5 : 0);
    const cost = (l) => { let c = 0; for (let i = 1; i < l.length; i++) c += pair(l[i - 1], l[i]); return c; };
    let best = list, bestC = Infinity;
    for (let r = 0; r < 6; r++) {
      const l = shuffle(list); let c = cost(l);
      for (let t = 0; t < 400; t++) {
        const i = Math.floor(Math.random() * l.length), j = Math.floor(Math.random() * l.length);
        [l[i], l[j]] = [l[j], l[i]]; const d = cost(l);
        if (d <= c) c = d; else [l[i], l[j]] = [l[j], l[i]];
      }
      if (c < bestC) { best = l; bestC = c; }
    }
    return best;
  }

  // ---------- workout runner ----------
  let idx = 0, left = 0, paused = false, timerId = null, wakeLock = null, startedAt = 0, workSec = 0;
  const CIRC = 339.3;
  const fmt = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const phaseName = { warm: 'Розминка', main: 'Основна частина', cool: 'Заминка' };

  async function lockScreen() { try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* ignore */ } }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && current === 'workout') lockScreen(); });

  $('#startBtn').addEventListener('click', () => {
    tap(); if (actx && actx.state === 'suspended') actx.resume();
    idx = 0; paused = false; startedAt = Date.now(); workSec = 0;
    lockScreen(); go('workout'); renderQuick();
    // the first get-ready is longer: put the phone down and look at the first exercise
    plan[0] = { type: 'ready', dur: 10, phase: plan[0].phase };
    startStep();
    clearInterval(timerId); timerId = setInterval(tick, 1000);
  });

  function nextWork(from) { for (let i = from; i < plan.length; i++) if (plan[i].type === 'work') return plan[i]; return null; }

  function startStep() {
    const st = plan[idx]; left = st.dur;
    const w = $('#workout');
    w.classList.toggle('resting', st.type !== 'work');
    $('#wkPhase').textContent = phaseName[st.phase] || '';
    const ring = $('#ringFg'); ring.classList.toggle('rest', st.type !== 'work'); ring.classList.remove('pulse');
    if (st.type === 'work') {
      const ex = st.ex;
      $('#wkName').textContent = ex.name; $('#wkCue').textContent = ex.cue;
      figWork.play(ex);
      // after a long rest the technique was already read out; after a short one it is read now
      const before = plan[idx - 1];
      say(before && before.dur >= 10 ? 'Почали!' : ex.cue + (ex.side ? ' На половині зміни сторону.' : ''));
      chime(); vibe(200);
    } else {
      const nx = nextWork(idx + 1);
      // rest and get-ready already show the next exercise moving
      $('#wkPhase').textContent = { ready: 'Перша вправа, приготуйся', prep: 'Приготуйся, далі', rest: 'Відпочинок, далі' }[st.type];
      $('#wkName').textContent = nx.ex.name; $('#wkCue').textContent = nx.ex.cue;
      figWork.play(nx.ex);
      say({ ready: 'Почнемо. Перша вправа: ', prep: 'Далі: ', rest: 'Відпочинок. Далі: ' }[st.type] + nx.ex.name + '.' + (st.dur >= 10 ? ' ' + nx.ex.cue : '') + (st.dur >= 10 && nx.ex.side ? ' На половині зміни сторону.' : ''));
    }
    const nx = nextWork(idx + 1);
    $('#wkNext').innerHTML = '';
    if (st.type !== 'work') $('#wkNext').textContent = '';
    else if (nx) { const b = document.createElement('b'); b.textContent = nx.ex.name; $('#wkNext').append('Далі: ', b); }
    else $('#wkNext').textContent = 'Остання вправа!';
    paint();
  }

  function paint() {
    const st = plan[idx];
    $('#wkTimer').textContent = fmt(left);
    $('#ringFg').style.strokeDashoffset = (CIRC * (1 - left / st.dur)).toFixed(1);
    const doneSec = plan.slice(0, idx).reduce((a, s) => a + s.dur, 0) + (st.dur - left);
    const totalSec = plan.reduce((a, s) => a + s.dur, 0);
    const p = doneSec / totalSec;
    $('#wkBar').style.width = (p * 100).toFixed(1) + '%';
    sky(p);
  }

  function tick() {
    if (paused || current !== 'workout') return;
    left--;
    const st = plan[idx];
    if (st.type === 'work') workSec++;
    if (st.type === 'work' && st.ex.side && left === Math.floor(st.dur / 2)) { figWork.setMirror(true); say('Зміни сторону'); beep(520, 0.15); vibe(100); }
    if (left > 0 && left <= 3) { beep(880, 0.12); $('#ringFg').classList.add('pulse'); if (left === 3 && st.type === 'work' && st.dur >= 20 && !S.sound) vibe(60); }
    if (left <= 0) { idx++; if (idx >= plan.length) return finish(); startStep(); return; }
    paint();
  }

  $('#pauseBtn').addEventListener('click', () => {
    paused = !paused; $('#pauseBtn').textContent = paused ? 'Продовжити' : 'Пауза';
    // the character keeps moving on pause, so the movement can be studied
    if (paused && 'speechSynthesis' in window) speechSynthesis.cancel();
  });
  $('#skipBtn').addEventListener('click', () => { tap(); idx++; if (idx >= plan.length) return finish(); paused = false; $('#pauseBtn').textContent = 'Пауза'; startStep(); });
  $('#hurtBtn').addEventListener('click', () => {
    const st = nextWork(idx); if (!st) return; // during a rest this swaps the exercise that comes next
    // the easier exercise must not be one that is already in this session; breathing always fits
    const inPlan = new Set(plan.filter(p => p.ex).map(p => p.ex.id));
    const gentle = [st.ex.alt, st.ex.kind === 'core' || st.ex.kind === 'body' ? 'vacuum' : null].filter(id => id && !inPlan.has(id));
    const replacement = byId[gentle[0] || (st.ex.id === 'bellyBreath' ? 'breathUp' : 'bellyBreath')];
    // swap this and all later repeats of the same exercise
    for (let i = idx; i < plan.length; i++) if (plan[i].type === 'work' && plan[i].ex.id === st.ex.id) plan[i] = Object.assign({}, plan[i], { ex: replacement });
    say('Замінюю на легшу вправу');
    paused = false; $('#pauseBtn').textContent = 'Пауза'; startStep();
  });
  $('#quitBtn').addEventListener('click', () => {
    if (workSec >= 60) { finish(); return; }
    stop(); go('home');
  });
  function stop() {
    clearInterval(timerId); timerId = null; figWork.play(null);
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
  }

  // what to do right now ("up", "hold", "breathe in"), in sync with the character
  figWork.onCaption = (c) => { const b = $('#wkBadge'); b.textContent = c; b.hidden = !c; };
  $('#turnBtn').addEventListener('click', () => { tap(); figWork.turn(); });

  // quick toggles in the workout header
  const VOICE_ON = '🗣', SOUND_ON = '♪';
  function renderQuick() {
    $('#qVoice').textContent = VOICE_ON; $('#qVoice').classList.toggle('off', !S.voice);
    $('#qSound').textContent = SOUND_ON; $('#qSound').classList.toggle('off', !S.sound);
  }
  $('#qVoice').addEventListener('click', () => { S.voice = !S.voice; if (!S.voice && 'speechSynthesis' in window) speechSynthesis.cancel(); save(); renderQuick(); });
  $('#qSound').addEventListener('click', () => { S.sound = !S.sound; save(); renderQuick(); });

  // ---------- finish ----------
  let lastEntry = null;
  function finish() {
    stop(); sky(1);
    const mins = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
    lastEntry = { date: dayKey(), level, minutes: mins, feel: null, at: Date.now() };
    db.history.push(lastEntry); db.recent = [...new Set(plan.slice(0, idx + 1).filter(s => s.ex && !s.ex.breath).map(s => s.ex.id))]; save();
    const n = streak(), exN = new Set(plan.filter(s => s.type === 'work').map(s => s.ex.id)).size;
    $('#finStats').textContent = `Рівень ${level} · ${mins} хв · ${exN} ${plural(exN, 'вправа', 'вправи', 'вправ')}`;
    $('#finStreak').textContent = '🔥 ' + n + ' ' + plural(n, 'день поспіль', 'дні поспіль', 'днів поспіль');
    go('finish'); confetti(); chime(); setTimeout(chime, 350); vibe([100, 60, 100, 60, 200]);
    say('Готово! Чудова робота. Серія: ' + n + ' ' + plural(n, 'день', 'дні', 'днів') + '.');
  }
  function confetti() {
    const box = $('#confetti'); box.innerHTML = '';
    const cols = ['#FFD36E', '#FF8A4C', '#3DDC97', '#8A9BD6', '#FF6B8A', '#FFFFFF'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('i');
      c.style.left = Math.random() * 100 + '%'; c.style.background = cols[i % cols.length];
      c.style.animationDuration = (2 + Math.random() * 2.5) + 's'; c.style.animationDelay = (Math.random() * 0.8) + 's';
      box.appendChild(c);
    }
  }
  $$('.checkin button').forEach(b => b.addEventListener('click', () => {
    tap(); db.lastFeel = b.dataset.feel; if (lastEntry) lastEntry.feel = b.dataset.feel; save(); go('home');
  }));

  // ---------- calendar ----------
  let calOffset = 0;
  const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
  $('#calPrev').addEventListener('click', () => { calOffset--; renderCalendar(); });
  $('#calNext').addEventListener('click', () => { if (calOffset < 0) { calOffset++; renderCalendar(); } });
  function renderCalendar() {
    const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + calOffset);
    $('#calMonth').textContent = MONTHS[base.getMonth()] + ' ' + base.getFullYear();
    const g = $('#calGrid'); g.innerHTML = '';
    ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].forEach(d => { const e = document.createElement('div'); e.className = 'dow'; e.textContent = d; g.appendChild(e); });
    const lvByDay = {}; let count = 0, mins = 0;
    db.history.forEach(x => { lvByDay[x.date] = Math.max(lvByDay[x.date] || 0, x.level); });
    const first = (base.getDay() + 6) % 7; for (let i = 0; i < first; i++) g.appendChild(document.createElement('div'));
    const daysIn = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    for (let d = 1; d <= daysIn; d++) {
      const dt = new Date(base.getFullYear(), base.getMonth(), d), k = dayKey(dt);
      const e = document.createElement('div'); e.className = 'd'; e.textContent = d;
      if (lvByDay[k]) { e.classList.add('has'); e.style.background = LV_COLORS[lvByDay[k] - 1]; }
      if (k === dayKey()) e.classList.add('today');
      g.appendChild(e);
    }
    db.history.forEach(x => { if (x.date.startsWith(k7(base))) { count++; mins += x.minutes; } });
    $('#calTotal').textContent = count ? `${count} ${plural(count, 'зарядка', 'зарядки', 'зарядок')} · ${mins} хв за місяць` : 'У цьому місяці ще порожньо';
    $('#calLegend').innerHTML = '';
    LEVELS.forEach((L, i) => { const s = document.createElement('span'); s.style.setProperty('--c', LV_COLORS[i]); s.textContent = L.n + ' ' + L.name; $('#calLegend').appendChild(s); });
  }
  const k7 = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');

  // ---------- settings ----------
  const lookIcon = (L) => `<svg viewBox="0 0 40 40"><rect width="40" height="40" fill="#2A2D32"/><path d="M4 40c0-9 5-13 11-14h10c6 1 11 5 11 14z" fill="${L.shirt}"/><path d="M15.5 20h9v6c-2 4-7 4-9 0z" fill="${L.skin}"/><path d="M12.5 13c0-6 15-6 15 0v3c0 5-4 9-7.5 9s-7.5-4-7.5-9z" fill="${L.skin}"/><path d="M12 15c-1.5-9 3-11 8-11s9.500 2 8 11c-1-3-1.500-4-2.500-5-3 1-8 1-11 0-1 1-1.500 2-2.500 5z" fill="${L.hair}"/><path d="M12.6 16c1 2 3 2.500 4.500 2h5.800c1.500.5 3.500 0 4.500-2 .4 6-3 13-7.400 13s-7.800-7-7.400-13z" fill="${L.beard}"/></svg>`;
  function renderSettings() {
    const box = $('#skins'); box.innerHTML = '';
    for (const id in LOOKS) {
      const b = document.createElement('button'); b.className = 'skin' + (S.skin === id ? ' sel' : '');
      b.innerHTML = lookIcon(LOOKS[id]);
      const t = document.createElement('div'); t.textContent = LOOKS[id].name; b.appendChild(t);
      b.addEventListener('click', () => { tap(); S.skin = id; save(); figHome.setSkin(id); figWork.setSkin(id); renderSettings(); });
      box.appendChild(b);
    }
    $('#sVoice').checked = S.voice; $('#sSound').checked = S.sound; $('#sVibe').checked = S.vibe; $('#sNoSupine').checked = S.noSupine;
  }
  [['#sVoice', 'voice'], ['#sSound', 'sound'], ['#sVibe', 'vibe'], ['#sNoSupine', 'noSupine']].forEach(([sel, key]) =>
    $(sel).addEventListener('change', (e) => { S[key] = e.target.checked; save(); if (key === 'voice' && !S.voice && 'speechSynthesis' in window) speechSynthesis.cancel(); }));
  $('#testVoice').addEventListener('click', () => {
    const was = S.voice; S.voice = true; say('Привіт! Я твій тренер PhysF. Доброго ранку!'); S.voice = was;
    if (!ukVoice) setTimeout(() => alertBox('Українського голосу на телефоні не знайдено. Встанови «Синтез мовлення Google» і завантаж українську мову в налаштуваннях телефона.'), 400);
  });
  function alertBox(text) { $('#lvHint').textContent = ''; const p = document.createElement('p'); p.className = 'hint'; p.textContent = text; $('#settings').appendChild(p); setTimeout(() => p.remove(), 8000); }
  $('#resetBtn').addEventListener('click', () => {
    const b = $('#resetBtn');
    if (b.dataset.armed) { db.history = []; db.lastFeel = null; save(); b.textContent = 'Історію скинуто'; delete b.dataset.armed; return; }
    b.dataset.armed = '1'; b.textContent = 'Натисни ще раз, щоб підтвердити';
    setTimeout(() => { delete b.dataset.armed; b.textContent = 'Скинути історію'; }, 4000);
  });

  // ---------- install button (Android Chrome) ----------
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('#installBtn').hidden = false; });
  window.addEventListener('appinstalled', () => { $('#installBtn').hidden = true; installEvt = null; });
  $('#installBtn').addEventListener('click', async () => {
    if (!installEvt) return;
    installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; $('#installBtn').hidden = true;
  });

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
    checkedAt = Date.now();
    const r = await fetch('version.json?t=' + checkedAt, { cache: 'no-store' });
    if (!r.ok) throw new Error('no version file');
    const v = await r.json(); remote = newer(v.version, VERSION) ? v : null;
    if (remote) showNews('Є оновлення ' + remote.version, remote.news, 'Оновити', applyUpdate);
    return !!remote;
  }
  async function applyUpdate() {
    const b = $('#newsBtn'); b.disabled = true; b.textContent = 'Оновлюю…';
    try {
      // fetch past the browser cache; nothing is replaced unless every file has arrived
      const got = await Promise.all(APP_FILES.map(async f => { const r = await fetch(f, { cache: 'reload' }); if (!r.ok) throw new Error(f); return [f, r]; }));
      if ('caches' in window) { for (const k of (await caches.keys()).filter(k => k.startsWith('physf-'))) { const c = await caches.open(k); for (const [f, r] of got) await c.put(f, r.clone()); } }
      location.reload();
    } catch (e) { b.disabled = false; b.textContent = 'Не вийшло. Спробувати ще раз'; }
  }
  const quietCheck = () => { if (current === 'home' && Date.now() - checkedAt > 60000) checkUpdate().catch(() => {}); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') quietCheck(); });
  $('#checkUpd').addEventListener('click', async () => {
    const b = $('#checkUpd'); tap(); b.textContent = 'Перевіряю…';
    try { if (await checkUpdate()) { b.textContent = 'Перевірити оновлення'; go('home'); return; } b.textContent = 'У тебе найновіша версія'; }
    catch (e) { b.textContent = 'Не вдалося перевірити. Є інтернет?'; }
    setTimeout(() => { b.textContent = 'Перевірити оновлення'; }, 4000);
  });
  $('#ver').textContent = 'PhysF v' + VERSION;
  // after an update: say once what has changed (a fresh install sees nothing)
  if (db.seen !== VERSION) {
    if (db.history.length) showNews('Що нового у ' + VERSION, NEWS, 'Зрозуміло', () => { tap(); $('#news').hidden = true; db.seen = VERSION; save(); quietCheck(); });
    else { db.seen = VERSION; save(); }
  }

  // ---------- boot ----------
  renderHome(); sky(0.15); quietCheck();
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
  window.PhysF.buildPlan = buildPlan; // for testing
})();
