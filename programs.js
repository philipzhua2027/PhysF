// PhysF — what to train: categories, programs, plans, achievements, and the builders that turn a
// program into a list of timed steps.  Step: { type: work | prep | rest, ex, dur, phase }.
(function () {
  const { EXERCISES, LEVELS } = window.PhysF;
  let DB = () => ({}), standing = false; // standing = the session must not go down to the floor
  const S = () => DB().settings || {};
  const prioOf = (id) => (DB().prio || {})[id] || 0; // 1 green, 0 yellow, -1 red
  const isHidden = (id) => (DB().hidden || []).includes(id);

  // ---------- body areas ----------
  // every exercise belongs to one area: used by the catalogue and the statistics
  const AREAS = { neck: 'Шия', back: 'Спина', abs: 'Прес і боки', arms: 'Руки і плечі', legs: 'Ноги', stretch: 'Розтяжка', mob: 'Рухливість', breath: 'Дихання' };
  const areaOf = (e) => e.breath ? 'breath' : e.zone === 'neck' ? 'neck' : e.kind === 'cool' ? 'stretch' : e.kind === 'warm' ? 'mob'
    : e.muscles[0] === 'back' && e.kind === 'core' ? 'back' : e.kind === 'core' ? 'abs' : e.zone === 'arms' || e.muscles[0] === 'chest' ? 'arms' : 'legs';
  EXERCISES.forEach(e => { e.area = areaOf(e); });
  const has = (...ids) => (e) => ids.includes(e.id);
  const BACK_SOFT = ['catCow', 'standCat', 'pelvicTilt', 'torsoTwist', 'goodMorning', 'hipRoll', 'openFours', 'cobra', 'childPose', 'upperBack', 'softFold', 'threadNeedle', 'puppy',
    'sphinx', 'standTwist', 'wallLat', 'sideChild', 'backBend', 'sideBend', 'rollDown', 'foursRock', 'foursCircle', 'moonBend', 'gateStretch', 'wallHigh', 'wallScap'];
  // what a program can ask for in its main part
  const POOL = {
    neck: e => e.zone === 'neck', back: e => e.area === 'back', abs: e => e.area === 'abs', arms: e => e.area === 'arms', legs: e => e.area === 'legs',
    stretch: e => e.kind === 'cool' && e.zone !== 'neck', mob: e => e.kind === 'warm' && !e.zone && !e.breath, breath: e => e.breath,
    backSoft: has(...BACK_SOFT), box: has('punches', 'uppercut', 'hook', 'punchUp', 'speedBag', 'frontKick'), cardio: e => e.muscles.includes('cardio') && e.area === 'legs',
    posture: has('wallAngel', 'wallChin', 'standRow', 'chinTuck', 'chinTurn', 'neckLong', 'chestOpen', 'reverseFly', 'hingeHold', 'latPull', 'upperBack', 'proneCobra', 'proneAngel', 'wallLat', 'wyRaise', 'hingeY', 'hingeWide', 'wallScap', 'proneW', 'wallNeckTurn', 'foursChin', 'elbowGrab', 'wallHigh', 'palmPull'),
    hands: has('wristFlex', 'wristCircle', 'wristStretch', 'prayer', 'elbowCircle', 'shoulderRoll', 'hug', 'crossArm', 'triceps', 'skyStretch', 'prayerBack', 'elbowGrab', 'palmPress', 'palmPull', 'wallHigh'),
  };

  // ---------- programs ----------
  // mix: shares of the main part. calm: held slowly, 25 s each. stand: nothing on the floor.
  const P = (id, name, sub, cover, mins, lv, mix, o) => Object.assign({ id, name, sub, cover, mins, lv, mix }, o);
  const PROGRAMS = [
    P('morning', 'Ранкова зарядка', 'Усе тіло', 'punches', 15, 3, null, { about: 'Розминка від шиї до стоп, основна частина з акцентом на живіт і спокійна заминка. Щодня інший набір.' }),
    P('work', 'Після роботи', 'Шия і поперек', 'swimmer', 15, 2, { neck: 0.35, back: 0.35, backSoft: 0.3 }, { about: 'Знімає напругу після довгого сидіння: шия, верх спини і поперек.' }),
    P('desk', 'Перерва за столом', 'Шия, плечі, кисті', 'neckLong', 5, 1, { neck: 0.45, hands: 0.55 }, { stand: true, calm: true, about: 'П\u2019ять хвилин посеред робочого дня. Стоячи, без підлоги, не спітнієш.' }),
    P('posture', 'Рівна постава', 'Лопатки, груди, шия', 'wallAngel', 10, 2, { posture: 1 }, { about: 'Розкриває груди і зміцнює м\u2019язи, які тримають спину рівно. Знадобиться вільна стіна.' }),
    P('light', 'Легкий ранок', 'Рухливість і розтяжка', 'altReach', 10, 1, { mob: 0.55, stretch: 0.45 }, { calm: true, about: 'Для днів, коли не виспався або щось ломить. Без силових вправ.' }),
    P('stand', 'Усе стоячи', 'Без підлоги і рушника', 'kneeElbow', 15, 3, { abs: 0.4, legs: 0.35, arms: 0.25 }, { stand: true, about: 'Повноцінне тренування там, де ніде лягти: на кухні, в готелі, в офісі.' }),
    P('box', 'Бокс', 'Плечі, корпус, пульс', 'hook', 15, 3, { box: 0.35, cardio: 0.25, abs: 0.25, arms: 0.15 }, { stand: true, about: 'Удари в повітря, кроки й робота корпусом. Добре збиває напругу.' }),
    P('cardio', 'Кардіо без стрибків', 'Пульс і витривалість', 'skater', 15, 3, { cardio: 0.5, legs: 0.3, abs: 0.2 }, { about: 'Піднімає пульс кроками замість стрибків, щоб не бити по спині й сусідах.' }),
    P('sleep', 'Перед сном', 'Розтяжка і дихання', 'puppy', 10, 1, { stretch: 0.8, breath: 0.2 }, { calm: true, about: 'Повільні розтяжки й довгий видих, щоб швидше заспокоїтись.' }),
    P('calm', 'Дихання і спокій', 'Лише дихання', 'bellyBreath', 5, 1, { breath: 1 }, { calm: true, breathOnly: true, stand: true, about: 'Різні способи дихання, кожен по хвилині й більше. Можна робити будь-де.' }),
  ];
  const byArea = [
    ['neck', 'Шия', 'neckTilt', { neck: 0.75, posture: 0.25 }, ['neckTilt', 'neckHand', 'neckSide'], 'Рухливість, опір долонею і розтяжка шиї.'],
    ['back', 'Спина', 'birdDog', { back: 0.7, backSoft: 0.3 }, ['birdDog', 'wallAngel', 'swimmer'], 'Зміцнює спину й поперек, без прогинів через силу.'],
    ['abs', 'Прес', 'plankLeg', { abs: 0.85, back: 0.15 }, ['kneePlank', 'plank', 'climberSlow'], 'Планки й робота корпусом. Без скручувань на спині, куприк у безпеці.'],
    ['arms', 'Руки', 'curl', { arms: 1 }, ['airPress', 'curl', 'kneePushup'], 'Плечі, груди, біцепс і трицепс власною вагою.'],
    ['legs', 'Ноги', 'squat', { legs: 1 }, ['sideLeg', 'squat', 'lunge'], 'Стегна, сідниці й литки. Без стрибків і глибоких присідань.'],
    ['stretch', 'Розтяжка', 'childPose', { stretch: 0.8, mob: 0.2 }, ['sideBend', 'childPose', 'downDog'], 'Довгі спокійні розтяжки всього тіла.'],
  ];
  const STEPS = [['Легко', 10, 2], ['Середньо', 15, 3], ['Важко', 20, 4]], SOFT = [['Коротко', 5, 1], ['Спокійно', 10, 2], ['Глибоко', 15, 3]];
  const FOCUS = byArea.map(([id, name, cover, mix, t, about]) => {
    const soft = id === 'neck' || id === 'stretch';
    return { id, name, cover, about, items: (soft ? SOFT : STEPS).map(([w, mins, lv], i) => P(id + (i + 1), name + ': ' + w.toLowerCase(), w, cover, mins, lv, mix, { thumb: t[i], calm: id === 'stretch', area: id, about, hard: i + 1 })) };
  });
  const byId = Object.fromEntries([...PROGRAMS, ...FOCUS.flatMap(f => f.items)].map(p => [p.id, p]));

  // ---------- plans: a program for every day ----------
  const cyc = (list) => (d) => list[d % list.length];
  const PLANS = [
    { id: 'habit21', name: 'Ранкова звичка', days: 21, cover: 'lunge', color: '#1F3A5F', about: 'Починаємо з п\u2019яти хвилин і поволі доходимо до п\u2019ятнадцяти. Мета проста: не пропускати.',
      day: (d) => d % 7 === 6 ? ['light', 10, 1] : ['morning', d < 5 ? 5 : d < 13 ? 10 : 15, d < 5 ? 1 : d < 13 ? 2 : 3] },
    { id: 'back14', name: 'Здорова шия і спина', days: 14, cover: 'birdDog', color: '#2E4A3F', about: 'Для тих, хто багато сидить. Щодня по 10-15 хвилин: рухливість, постава, сила спини.',
      day: (d) => { const p = cyc(['work', 'posture', 'back1', 'neck2', 'work', 'back1', 'light'])(d); return [p, d < 7 ? 10 : p === 'light' || p === 'neck2' ? 10 : 15, d < 7 ? 2 : p === 'back1' ? 3 : 2]; } },
    { id: 'abs28', name: 'Міцний прес', days: 28, cover: 'sidePlank', color: '#5B2333', about: 'Чотири тижні планок і роботи корпусом. Кожного тижня трохи важче, між важкими днями є легкі.',
      day: (d) => { const w = Math.floor(d / 7), p = cyc(['abs1', 'stand', 'abs1', 'back1', 'abs1', 'cardio', 'stretch2'])(d); return p === 'stretch2' ? [p, 10, 2] : [p, [10, 15, 15, 20][w], [2, 2, 3, 4][w]]; } },
    { id: 'flex14', name: 'Гнучке тіло', days: 14, cover: 'windmill', color: '#4A3A6B', about: 'Два тижні м\u2019якої розтяжки. Добре поєднується з будь-якими тренуваннями.',
      day: (d) => [cyc(['stretch1', 'light', 'stretch1', 'work', 'stretch1', 'sleep', 'light'])(d), d < 7 ? 10 : 15, d < 7 ? 1 : 2] },
  ];

  // ---------- plan builder ----------
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ok = (e, lv) => e.min <= lv && lv <= e.max && !(S().noSupine && e.supine) && !isHidden(e.id) && !(standing && e.mat);
  const PREP = 5; // seconds to look at the next exercise and get into position when there is no longer rest
  // Random order where a green exercise is five times likelier to come first than a yellow one, and a red one
  // four times less likely. What was in the previous session goes last, so every day is different; only a green
  // exercise may come back the next day, with a lower chance.
  const WEIGHT = { 1: 5, 0: 1, '-1': 0.25 };
  const weigh = (list, k) => list.map(e => [e, -Math.log(1 - Math.random()) / (WEIGHT[prioOf(e.id)] * (k ? k(e) : 1))]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  const fresh = (list) => { const old = new Set(DB().recent || []), late = (e) => old.has(e.id) && prioOf(e.id) < 1;
    return [...weigh(list.filter(e => !late(e)), e => old.has(e.id) ? 0.3 : 1), ...weigh(list.filter(late))]; };
  // take one from each group in turn, so no muscle group crowds out the others; groups that start with a green one go first
  const spread = (list, key) => { const g = {}; list.forEach(e => { const k = key(e); (g[k] = g[k] || []).push(e); }); const gs = shuffle(Object.values(g)).sort((a, b) => prioOf(b[0].id) - prioOf(a[0].id)), out = [];
    for (let i = 0; out.length < list.length; i++) gs.forEach(x => { if (x[i]) out.push(x[i]); }); return out; };
  const pickZone = (list, zone) => fresh(list.filter(e => e.zone === zone));
  const first = (list, test) => [...list.filter(test), ...list.filter(e => !test(e))];
  // easier/harder variants of one movement count as one family: never both in a session
  const FAMILY = { climberSlow: 'climber', crossClimber: 'climber', kneePushup: 'pushup', wallPushup: 'pushup', closeWall: 'pushup', pikePushup: 'pushup',
    kneePlank: 'plank', wallPlank: 'plank', sidePlankKnee: 'sidePlank', sidePlankDip: 'sidePlank', bearKick: 'bear', uppercut: 'punches', hook: 'punches',
    squatReach: 'squat', chairHold: 'squat', lungeFwd: 'lunge', plankUpDown: 'plankReach', gates: 'airPress', superman: 'swimmer', proneStar: 'swimmer', pronePull: 'proneAngel', proneCobra: 'proneAngel', birdDogSide: 'birdDog', fourArm: 'birdDog', hingeRow: 'hingeHold', latPull: 'standRow',
    inchworm: 'plankPike', plankKnees: 'plank', plankRock: 'plank', bearTap: 'bear', sidePlankTurn: 'sidePlank', sidePlankLeg: 'sidePlank', wallClimb: 'climber', kneeChop: 'woodChop', starCrunch: 'sideCrunch', punchUp: 'punches', speedBag: 'punches',
    hingeWide: 'hingeHold', hingeY: 'hingeHold', proneW: 'proneAngel', splitSquat: 'lunge', lungeKnee: 'lunge', squatPulse: 'squat', squatSide: 'squat', wallSit: 'squat', chairTwist: 'squat', sumoCalf: 'sumo', hydrantKick: 'hydrant', rainbow: 'donkeyKick', legCircle: 'sideLeg', armPulse: 'sideRaise', overTriceps: 'kickback', backPulse: 'kickback' };
  const fam = (e) => FAMILY[e.id] || e.id;
  // stretching at the end. Every stretch is done once; when there is a lot of time, stretches are held for
  // a minute, joint mobility not used yet is added, and only breathing exercises may come back
  function coolSlots(steps, slot, sec, lv, prefer) {
    const slots = Math.floor(sec / 30), used = new Set(steps.filter(s => s.ex).map(s => s.ex.id));
    const all = EXERCISES.filter(e => e.kind === 'cool' && ok(e, lv) && !used.has(e.id)), arm = pickZone(all, 'arms')[0];
    const stretches = [arm].filter(Boolean).concat(...[prefer ? first(fresh(all.filter(e => e !== arm)), prefer) : fresh(all.filter(e => e !== arm))]).slice(0, slots); // always one for the arms
    const spare = fresh(EXERCISES.filter(e => e.kind === 'warm' && !e.breath && ok(e, lv) && !used.has(e.id)));
    let nBreath = slots >= 10 ? Math.floor(slots / 10) : 0, free = slots - 2 * nBreath;
    const st = stretches.slice(0, free); free -= st.length;
    const long = new Set([...st.filter(e => e.side), ...st.filter(e => !e.side)].slice(0, free)); free -= long.size;
    const mob = spare.slice(0, free); free -= mob.length;
    nBreath += Math.floor(free / 2); const oneShort = free % 2;
    mob.forEach(e => slot(e, 'cool'));
    const breath = weigh(EXERCISES.filter(e => e.breath && ok(e, lv)));
    const order = shuffle(st); let done = 0; // breathing is spread evenly and closes the session
    order.forEach((e, i) => {
      slot(e, 'cool', long.has(e) ? 60 : 30);
      while (done < nBreath && (i + 1) / order.length >= (done + 1) / nBreath) slot(breath[done++ % breath.length], 'cool', 60);
    });
    if (oneShort) slot(breath[done % breath.length], 'cool');
  }
  function buildPlan(lv, mins) {
    standing = false;
    const L = LEVELS[lv - 1], total = mins * 60, steps = [];
    const warmAll = EXERCISES.filter(e => e.kind === 'warm' && ok(e, lv));
    const push = (ex, dur, phase) => steps.push({ type: 'work', ex, dur, phase });
    // a 30-second slot: a few seconds to get ready, the rest is the exercise
    const slot = (ex, phase, sec) => { steps.push({ type: 'prep', dur: PREP, phase }); push(ex, (sec || 30) - PREP, phase); };
    const coolDown = (sec) => coolSlots(steps, slot, sec, lv);
    if (lv === 1) {
      // 30 s slots: neck, arms, mobility and gentle core; extra time goes to stretching
      const easy = EXERCISES.filter(e => (e.kind === 'warm' || e.id === 'vacuum' || e.zone === 'arms' && e.kind === 'body') && ok(e, 1));
      const rest = fresh(easy.filter(e => !e.zone)), neck = pickZone(easy, 'neck'), arm = pickZone(easy, 'arms');
      const pool = [neck[0], arm[0], rest[0], rest[1], neck[1], arm[1], rest[2], rest[3]];
      pool.filter(Boolean).forEach((e, i) => slot(e, i < 6 ? 'warm' : 'main'));
      coolDown(total - pool.filter(Boolean).length * 30);
      return steps;
    }
    // warm-up 4 × 30 s
    const other = fresh(warmAll.filter(e => !e.zone));
    for (const e of [pickZone(warmAll, 'neck')[0], pickZone(warmAll, 'arms')[0], other[0], other[1]].filter(Boolean)) slot(e, 'warm');
    // main block sized by the level's nominal minutes
    const mainSec = L.minutes * 60 - 120 - 60;
    const cycle = L.work + L.rest;
    const n = Math.max(3, Math.round((mainSec + L.rest) / cycle));
    const muscle = (e) => e.muscles[0]; let nAbs = 0;
    // the belly is the focus: it gets two turns for every one of the sides and the back
    const core = spread(fresh(EXERCISES.filter(e => e.kind === 'core' && ok(e, lv))), e => muscle(e) === 'abs' ? 'abs' + nAbs++ % 2 : muscle(e));
    const bodyAll = EXERCISES.filter(e => e.kind === 'body' && ok(e, lv)), armFirst = pickZone(bodyAll, 'arms')[0];
    const upper = spread(pickZone(bodyAll.filter(e => e !== armFirst), 'arms'), muscle), lower = fresh(bodyAll.filter(e => e.zone !== 'arms'));
    const body = [armFirst].filter(Boolean); // arms are always in the main block, then legs and arms in turn
    for (let i = 0; i < Math.max(upper.length, lower.length); i++) body.push(...[lower[i], upper[i]].filter(Boolean));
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
    if (list.length < 3) return list;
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

  // ---------- focus builder ----------
  // warm-up (neck and arms always), a main part mixed from the program's pools, then stretching and breathing
  function buildFocus(p, lv, mins) {
    standing = !!p.stand;
    const L = LEVELS[lv - 1], total = mins * 60, steps = [], used = new Set();
    const push = (ex, dur, phase) => { steps.push({ type: 'work', ex, dur, phase }); used.add(ex.id); };
    const slot = (ex, phase, sec) => { steps.push({ type: 'prep', dur: PREP, phase }); push(ex, (sec || 30) - PREP, phase); };
    const all = EXERCISES.filter(e => ok(e, lv));
    if (p.breathOnly) { // ways to breathe, each once in a row, a minute or longer
      const br = weigh(all.filter(e => e.breath)), n = Math.min(br.length, Math.floor(total / 60)), each = Math.floor(total / n / 5) * 5;
      for (let i = 0; i < n; i++) slot(br[i], 'main', i < n - 1 ? each : total - each * (n - 1));
      return steps;
    }
    const inMix = (e) => Object.keys(p.mix).some(k => POOL[k](e));
    // warm-up
    const warm = all.filter(e => e.kind === 'warm' && !e.breath), nWarm = mins <= 5 ? 2 : mins <= 10 ? 3 : 4;
    const free = fresh(warm.filter(e => !e.zone));
    [pickZone(warm, 'neck')[0], pickZone(warm, 'arms')[0], ...first(free, e => p.area !== 'stretch' && inMix(e))].filter(Boolean).slice(0, nWarm).forEach(e => slot(e, 'warm'));
    // main part: always give the next place to the pool that is furthest behind its share
    const left = () => total - steps.reduce((a, s) => a + s.dur, 0);
    const coolSec = p.calm || p.area === 'neck' ? 60 : mins <= 5 ? 60 : mins <= 10 ? 90 : Math.round(mins * 60 * 0.2 / 30) * 30;
    let room = left() - coolSec; const picks = [], fams = new Set(), got = {};
    const lists = Object.fromEntries(Object.keys(p.mix).map(k => { const l = fresh(all.filter(POOL[k])); let n = 0;
      return [k, k === 'abs' ? spread(l, e => e.muscles[0] === 'abs' ? 'abs' + n++ % 2 : e.muscles[0]) : k === 'arms' ? spread(l, e => e.muscles[0]) : l]; }));
    const strong = (e) => e.kind === 'core' || e.kind === 'body', cost = (e) => strong(e) && lv > 1 && !p.calm ? L.work + (L.rest || PREP) : e.breath ? 60 : 30;
    while (room >= 25) {
      const k = Object.keys(lists).filter(x => lists[x].length).sort((a, b) => (got[a] || 0) / p.mix[a] - (got[b] || 0) / p.mix[b])[0];
      if (!k) break;
      const e = lists[k].shift(), f = p.id === 'box' && POOL.box(e) ? e.id : fam(e);
      if (used.has(e.id) || fams.has(f)) continue;
      if (cost(e) > room + 10) { got[k] = (got[k] || 0) + 1e-3; if (room < 30) break; continue; }
      used.add(e.id); fams.add(f); picks.push(e); got[k] = (got[k] || 0) + cost(e); room -= cost(e);
    }
    const order = arrange(picks);
    order.forEach((e, i) => {
      const s = cost(e), hard = strong(e) && lv > 1 && !p.calm, prev = order[i - 1], rest = i && L.rest && strong(prev) && lv > 1 && !p.calm ? L.rest : PREP;
      steps.push({ type: rest > PREP ? 'rest' : 'prep', dur: rest, phase: 'main' }); push(e, hard ? L.work : s - PREP, 'main');
    });
    // the end takes whatever time is left, in whole 30-second places; the odd seconds go to the last one
    const rem = left(), odd = ((rem % 30) + 30) % 30;
    coolSlots(steps, slot, rem - odd, lv, e => inMix(e) || (p.area === 'neck' && e.zone === 'neck'));
    if (odd) steps[steps.length - 1].dur += odd;
    return steps;
  }

  // the person's own list: exercises in their order, with an optional warm-up and stretching around them
  function buildCustom(c) {
    standing = false; const steps = [], ids = new Set(c.ids);
    const slot = (ex, phase, sec) => { steps.push({ type: 'prep', dur: PREP, phase }); steps.push({ type: 'work', ex, dur: (sec || 30) - PREP, phase }); };
    const all = EXERCISES.filter(e => ok(e, 2) && !ids.has(e.id)), warm = all.filter(e => e.kind === 'warm' && !e.breath), free = fresh(warm.filter(e => !e.zone));
    if (c.warm) [pickZone(warm, 'neck')[0], pickZone(warm, 'arms')[0], free[0], free[1]].filter(Boolean).forEach(e => slot(e, 'warm'));
    c.ids.map(id => EXERCISES.find(e => e.id === id)).filter(Boolean).forEach((ex, i) => {
      steps.push({ type: i && c.rest > PREP ? 'rest' : 'prep', dur: i ? c.rest : PREP, phase: 'main' }); steps.push({ type: 'work', ex, dur: c.work, phase: 'main' });
    });
    if (c.cool) { const st = fresh(all.filter(e => e.kind === 'cool')); [st[0], st[1]].filter(Boolean).forEach(e => slot(e, 'cool')); slot(weigh(all.filter(e => e.breath && e.kind === 'breath'))[0], 'cool', 60); }
    return steps;
  }
  const build = (p, lv, mins) => p.custom ? buildCustom(p.custom) : p.mix ? buildFocus(p, lv, mins) : buildPlan(lv, mins);

  // another exercise for the same place in the session
  function swapFor(ex, plan, lv) {
    standing = false; const inPlan = new Set(plan.filter(s => s.ex).map(s => s.ex.id));
    const same = EXERCISES.filter(e => e.area === ex.area && (e.kind === ex.kind || ex.area === 'neck') && !inPlan.has(e.id) && ok(e, lv));
    return fresh(first(same, e => !e.mat === !ex.mat)).sort((a, b) => (!a.mat === !ex.mat ? 0 : 1) - (!b.mat === !ex.mat ? 0 : 1))[0] || null;
  }
  // hiding an exercise must leave enough others for every level that uses it
  function canHide(id) {
    const e = EXERCISES.find(x => x.id === id); standing = false;
    const like = EXERCISES.filter(x => x.kind === e.kind && x.zone === e.zone && x.id !== id);
    for (let lv = e.min; lv <= e.max; lv++) if (like.filter(x => ok(x, lv)).length < 3) return false;
    return true;
  }

  // ---------- medals ----------
  // every medal grows: each target reached is the next metal. value(h) comes from the history numbers
  const METALS = ['Бронза', 'Срібло', 'Золото', 'Платина', 'Діамант'];
  const mins = (k) => (h) => Math.floor((h.by[k] || 0) / 60);
  const MEDALS = [
    ['streak', 'Серія', 'flame', 'Дні поспіль', [3, 7, 14, 30, 60], h => h.best], ['count', 'Тренування', 'check', 'Усі тренування', [1, 10, 25, 50, 100], h => h.count],
    ['minutes', 'Час у русі', 'today', 'Хвилини руху', [100, 500, 1000, 2500], h => h.minutes], ['tried', 'Дослідник', 'search', 'Різні вправи', [25, 60, 120, 200], h => h.tried],
    ['tasks', 'Завдання тижня', 'grid', 'Виконані завдання', [3, 10, 25, 50], h => h.tasks], ['weeks', 'Ціль тижня', 'bars', 'Тижні з виконаною ціллю', [1, 4, 12, 26], h => h.weeks],
    ['early', 'Рання пташка', 'sun', 'Тренування до 9 ранку', [5, 20, 50, 100], h => h.early], ['kinds', 'Різнобічний', 'shuffle', 'Різні програми', [3, 6, 10, 16], h => h.programs],
    ['level', 'Навантаження', 'up', 'Найвищий рівень', [3, 4, 5], h => h.level], ['plans', 'До кінця', 'medal', 'Завершені плани', [1, 2, 4], h => h.plans],
    ['neck', 'Вільна шия', 'neck', 'Хвилини на шию', [15, 60, 180], mins('neck')], ['back', 'Міцна спина', 'stand', 'Хвилини на спину', [20, 90, 240], mins('back')],
    ['abs', 'Сталевий прес', 'abs', 'Хвилини на прес', [30, 120, 300], mins('abs')], ['arms', 'Сильні руки', 'arm', 'Хвилини на руки', [20, 90, 240], mins('arms')],
    ['legs', 'Міцні ноги', 'leg', 'Хвилини на ноги', [20, 90, 240], mins('legs')], ['stretch', 'Гнучкість', 'bend', 'Хвилини розтяжки', [30, 120, 300], mins('stretch')], ['breath', 'Спокій', 'wind', 'Хвилини дихання', [15, 60, 180], mins('breath')],
  ].map(([id, name, icon, unit, tiers, value]) => ({ id, name, icon, unit, tiers, value }));
  const tierOf = (m, h) => m.tiers.filter(t => m.value(h) >= t).length;

  // ---------- tasks of the week ----------
  // three small tasks a week: one for the part of the body that gets the least, one for variety, one habit.
  // value(list) counts over this week's workouts; go = the program that helps to do it
  const T = (id, name, target, unit, value, go) => ({ id, name, target, unit, value, go });
  const areaTask = (k, n, name) => T('t-' + k, name, n, 'хв', l => Math.floor(l.reduce((a, h) => a + ((h.by && +h.by[k]) || 0), 0) / 60), k === 'breath' ? 'calm' : k + '1');
  const sum = (key) => (l) => l.reduce((a, h) => a + (+h[key] || 0), 0);
  const isEarly = (h) => !!h.at && h.at > 1e6 && (() => { const x = new Date(h.at).getHours(); return x >= 4 && x < 9; })();
  const TASKS = [
    areaTask('neck', 4, 'Чотири хвилини для шиї'), areaTask('back', 6, 'Шість хвилин для спини'), areaTask('abs', 8, 'Вісім хвилин на прес'), areaTask('arms', 6, 'Шість хвилин на руки'),
    areaTask('legs', 6, 'Шість хвилин на ноги'), areaTask('stretch', 6, 'Шість хвилин розтяжки'), areaTask('breath', 4, 'Чотири хвилини дихання'),
    T('t-new', 'Спробуй вісім вправ уперше', 8, 'вправ', sum('first')), T('t-green', 'Зроби десять зелених вправ', 10, 'вправ', sum('green')), T('t-kinds', 'Пройди дві різні програми', 2, 'програми', l => new Set(l.map(h => h.prog).filter(Boolean)).size),
    T('t-early', 'Двічі потренуйся до 9 ранку', 2, 'рази', l => l.filter(isEarly).length), T('t-long', 'Одне тренування від 15 хвилин', 1, 'раз', l => l.filter(h => +h.minutes >= 15).length), T('t-days', 'Потренуйся у чотири різні дні', 4, 'дні', l => new Set(l.map(h => h.date)).size),
  ];
  const taskById = (id) => TASKS.find(t => t.id === id);
  // by = seconds per area over the last month, untried = exercises never done, greens = how many are marked green
  function pickTasks(by, untried, greens) {
    const areas = shuffle(['neck', 'back', 'abs', 'arms', 'legs', 'stretch', 'breath']).sort((a, b) => (by[a] || 0) - (by[b] || 0)).slice(0, 3);
    const variety = ['t-kinds', ...(untried >= 30 ? ['t-new'] : []), ...(greens >= 5 ? ['t-green'] : [])];
    return ['t-' + shuffle(areas)[0], shuffle(variety)[0], shuffle(['t-early', 't-long', 't-days'])[0]];
  }

  Object.assign(window.PhysF, { AREAS, PROGRAMS, FOCUS, PLANS, MEDALS, METALS, tierOf, taskById, pickTasks, isEarly, programById: (id) => byId[id], build, buildPlan, swapFor, canHide, PREP, useDb: (f) => { DB = f; } });
})();
