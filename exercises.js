// PhysF — exercise library.
// Every exercise here is chosen to keep load off the tailbone (coccyx):
// no sit-ups/crunches, no sitting on the floor, no jumps, no deep squats.
// Poses are side views. Angles in degrees:
//   t            torso: 0 = upright, 90 = horizontal (head to the right), -90 = head to the left
//   ua/la        upper/lower arm, absolute: 0 = straight down, 90 = forward, 180 = straight up
//   th/sh        thigh/shin, absolute, same convention as arms
//   suffix 1 = near limb, 2 = far limb.  dx/dy shift the whole body.
(function () {
  const STAND = { t: 0, ua1: 0, la1: 0, ua2: 0, la2: 0, th1: 0, sh1: 0, th2: 0, sh2: 0 };
  const P = (o) => Object.assign({}, STAND, o);

  // shared base poses
  const PLANK_HIGH = P({ t: 63, ua1: 0, la1: 0, ua2: 0, la2: 0, th1: -63, sh1: -63, th2: -63, sh2: -63, dx: -18 });
  const PLANK_FORE = P({ t: 76, ua1: 0, la1: 90, ua2: 0, la2: 90, th1: -76, sh1: -76, th2: -76, sh2: -76, dx: -22 });
  const ALL_FOURS = P({ t: 90, ua1: 0, la1: 0, ua2: 0, la2: 0, th1: 0, sh1: -90, th2: 0, sh2: -90, dx: -22 });
  const PRONE = P({ t: 90, ua1: 92, la1: 92, ua2: 92, la2: 92, th1: -90, sh1: -90, th2: -90, sh2: -90, dx: -24 });
  const SUPINE = P({ t: -90, ua1: 180, la1: 180, ua2: 180, la2: 180, th1: 180, sh1: 90, th2: 180, sh2: 90, dx: 18 });

  // kind: warm | core | body | cool.   min/max: allowed levels.   period: seconds per animation cycle.
  // side: true = one side at a time (voice says to switch halfway).  supine: lying on the back.
  const EX = [
    // ---------- warm-up / mobility ----------
    { id: 'armCircles', name: 'Кола руками', kind: 'warm', min: 1, max: 5, period: 2.4,
      cue: 'Великі повільні кола прямими руками. Плечі вниз, живіт підтягнутий.',
      a: P({ ua1: 0, ua2: 180, la1: 0, la2: 180 }), b: P({ ua1: 180, la1: 180, ua2: 0, la2: 0 }) },
    { id: 'march', name: 'Марш на місці', kind: 'warm', min: 1, max: 5, period: 1.4,
      cue: 'Піднімай коліна до рівня стегна, працюй руками. Спина рівна.',
      a: P({ th1: 75, sh1: 0, ua1: -30, la1: 20, ua2: 35, la2: 70 }), b: P({ th2: 75, sh2: 0, ua2: -30, la2: 20, ua1: 35, la1: 70 }) },
    { id: 'toeRaise', name: 'Підйоми на носки', kind: 'warm', min: 1, max: 3, period: 1.6,
      cue: 'Повільно на носки і плавно вниз. Без поспіху, тримай рівновагу.',
      a: P({ ua1: 8, ua2: -8 }), b: P({ ua1: 8, ua2: -8, sh1: -6, sh2: -6, dy: -8 }) },
    { id: 'breathUp', name: 'Дихання з руками вгору', kind: 'warm', min: 1, max: 5, period: 6,
      cue: 'Вдих — руки через сторони вгору. Видих — повільно вниз. Глибоко, животом.',
      a: P({ ua1: 5, la1: 5, ua2: -5, la2: -5 }), b: P({ ua1: 178, la1: 178, ua2: 182, la2: 182, dy: -2 }) },
    { id: 'goodMorning', name: 'Нахили з рівною спиною', kind: 'warm', min: 1, max: 5, period: 3,
      cue: 'Руки на грудях, коліна м\u2019які. Нахиляйся тазом назад, спина пряма, без округлення.',
      a: P({ ua1: 20, la1: 140, ua2: 25, la2: 145 }), b: P({ t: 60, th1: -8, th2: -8, sh1: -8, sh2: -8, ua1: 80, la1: 200, ua2: 85, la2: 205, dx: -10 }) },
    { id: 'catCow', name: 'Кішка-корова', kind: 'warm', min: 1, max: 3, period: 4,
      cue: 'На колінах і долонях. На видиху спина вгору, на вдиху плавно прогнись. Таз не опускай.',
      a: P(Object.assign({}, ALL_FOURS, { t: 84 })), b: P(Object.assign({}, ALL_FOURS, { t: 97 })) },
    { id: 'hipCircle', name: 'Коліно в сторону стоячи', kind: 'warm', min: 1, max: 4, period: 2.4, side: true,
      cue: 'Підніми коліно вперед і відведи в сторону, ніби переступаєш через бар\u2019єр.',
      a: P({ ua1: 40, la1: 40, ua2: 40, la2: 40 }), b: P({ th1: 85, sh1: 10, ua1: 40, la1: 40, ua2: 40, la2: 40 }) },

    // ---------- core (belly) — tailbone-safe ----------
    { id: 'plank', name: 'Планка на передпліччях', kind: 'core', min: 2, max: 5, period: 3,
      cue: 'Лікті під плечима, тіло — одна лінія. Втягни пупок до хребта і дихай. Важко — опустись на коліна.',
      a: PLANK_FORE, b: P(Object.assign({}, PLANK_FORE, { dy: -2 })), alt: 'bear' },
    { id: 'sidePlank', name: 'Бічна планка', kind: 'core', min: 3, max: 5, period: 3, side: true,
      cue: 'Лікоть під плечем, таз піднятий, верхня рука вгору. Половину часу — на інший бік.',
      a: P({ t: 72, ua1: 0, la1: 90, ua2: 180, la2: 180, th1: -72, sh1: -72, th2: -72, sh2: -72, dx: -20 }),
      b: P({ t: 74, ua1: 0, la1: 90, ua2: 160, la2: 160, th1: -74, sh1: -74, th2: -74, sh2: -74, dx: -20, dy: -3 }), alt: 'plank' },
    { id: 'bear', name: 'Утримання «ведмідь»', kind: 'core', min: 2, max: 5, period: 2.4,
      cue: 'Долоні під плечима, коліна на два пальці над підлогою. Спина рівна, живіт напружений.',
      a: P({ t: 90, th1: 8, sh1: -82, th2: 8, sh2: -82, dx: -22 }), b: P({ t: 90, th1: 8, sh1: -82, th2: 8, sh2: -82, dx: -22, dy: -3 }), alt: 'birdDog' },
    { id: 'birdDog', name: 'Пташка-собака', kind: 'core', min: 2, max: 5, period: 3,
      cue: 'Протилежні рука й нога витягуються в лінію. Таз не перекошуй, живіт тримай.',
      a: ALL_FOURS, b: P(Object.assign({}, ALL_FOURS, { ua1: 92, la1: 92, th2: -92, sh2: -92 })) },
    { id: 'shoulderTaps', name: 'Торкання плечей у планці', kind: 'core', min: 3, max: 5, period: 1.6, alt: 'bear',
      cue: 'Висока планка, ноги ширше. Торкайся протилежного плеча, таз не розгойдуй.',
      a: PLANK_HIGH, b: P(Object.assign({}, PLANK_HIGH, { ua1: 60, la1: 215 })) },
    { id: 'climber', name: 'Скелелаз', kind: 'core', min: 4, max: 5, period: 1.2, alt: 'climberSlow',
      cue: 'Висока планка, по черзі тягни коліно до грудей. Таз на рівні плечей.',
      a: P(Object.assign({}, PLANK_HIGH, { th1: 55, sh1: -40 })), b: P(Object.assign({}, PLANK_HIGH, { th2: 55, sh2: -40 })) },
    { id: 'climberSlow', name: 'Повільний скелелаз', kind: 'core', min: 2, max: 5, period: 2.4,
      cue: 'Повільно тягни коліно до грудей і назад. Видих, коли коліно йде вперед.',
      a: P(Object.assign({}, PLANK_HIGH, { th1: 55, sh1: -40 })), b: P(Object.assign({}, PLANK_HIGH, { th2: 55, sh2: -40 })) },
    { id: 'kneeElbow', name: 'Коліно до ліктя стоячи', kind: 'core', min: 2, max: 5, period: 1.6,
      cue: 'Руки за головою. По черзі тягни коліно до протилежного ліктя, скручуй корпус.',
      a: P({ th1: 85, sh1: 5, t: 20, ua1: 150, la1: 330, ua2: 160, la2: 320 }), b: P({ th2: 85, sh2: 5, t: 20, ua1: 160, la1: 320, ua2: 150, la2: 330 }) },
    { id: 'woodChop', name: 'Дроворуб стоячи', kind: 'core', min: 2, max: 5, period: 2, side: true,
      cue: 'Руки в замку. Тягни їх від верху з одного боку вниз по діагоналі, крутячи корпус.',
      a: P({ t: -6, ua1: 165, la1: 165, ua2: 165, la2: 165 }), b: P({ t: 32, th1: 30, sh1: -15, th2: 30, sh2: -15, ua1: 25, la1: 25, ua2: 25, la2: 25, dx: -6 }) },
    { id: 'vacuum', name: 'Вакуум живота', kind: 'core', min: 1, max: 5, period: 5,
      cue: 'Руки на колінах. Повний видих і втягни живіт під ребра. Тримай, потім вдих.',
      a: P({ t: 38, th1: 22, sh1: -12, th2: 22, sh2: -12, ua1: 40, la1: 10, ua2: 42, la2: 12, dx: -6 }),
      b: P({ t: 42, th1: 22, sh1: -12, th2: 22, sh2: -12, ua1: 42, la1: 12, ua2: 44, la2: 14, dx: -6 }) },
    { id: 'superman', name: 'Супермен', kind: 'core', min: 3, max: 5, period: 3,
      cue: 'Лежачи на животі, одночасно підніми руки й ноги. Тримай секунду, опусти.',
      a: PRONE, b: P(Object.assign({}, PRONE, { t: 82, ua1: 112, la1: 112, ua2: 112, la2: 112, th1: -104, sh1: -104, th2: -104, sh2: -104 })) },
    { id: 'deadBug', name: 'Мертвий жук', kind: 'core', min: 2, max: 5, period: 3, supine: true, alt: 'birdDog',
      cue: 'Лежачи на спині, поперек притиснутий. Протилежні рука й нога повільно вниз.',
      a: SUPINE, b: P(Object.assign({}, SUPINE, { ua1: 268, la1: 268, th2: 100, sh2: 100 })) },

    // ---------- body: legs / upper / cardio (no jumps) ----------
    { id: 'squat', name: 'Присідання до паралелі', kind: 'body', min: 2, max: 5, period: 2.4,
      cue: 'Таз назад, коліна над носками. Опускайся до паралелі, не нижче.',
      a: P({ ua1: 10, ua2: -10 }), b: P({ t: 35, th1: 78, sh1: -18, th2: 78, sh2: -18, ua1: 90, la1: 90, ua2: 92, la2: 92, dx: -14 }) },
    { id: 'lunge', name: 'Випад назад', kind: 'body', min: 3, max: 5, period: 2.6, side: true,
      cue: 'Крок назад, обидва коліна під прямим кутом. Корпус рівно. Без стрибків.',
      a: P({ ua1: 10, ua2: -10 }), b: P({ th1: 82, sh1: 0, th2: -18, sh2: -82, ua1: 10, ua2: -10 }) },
    { id: 'pushup', name: 'Віджимання', kind: 'body', min: 4, max: 5, period: 2.2, alt: 'kneePushup',
      cue: 'Долоні трохи ширше плечей, тіло — одна лінія. Груди вниз, лікті під 45 градусів.',
      a: PLANK_HIGH, b: P(Object.assign({}, PLANK_HIGH, { t: 82, th1: -82, sh1: -82, th2: -82, sh2: -82, ua1: -48, la1: 40, ua2: -48, la2: 40 })) },
    { id: 'kneePushup', name: 'Віджимання з колін', kind: 'body', min: 2, max: 5, period: 2.2,
      cue: 'Коліна на підлозі, від колін до голови — пряма лінія. Груди до підлоги.',
      a: P({ t: 62, th1: -45, sh1: -110, th2: -45, sh2: -110, dx: -14 }), b: P({ t: 80, th1: -70, sh1: -120, th2: -70, sh2: -120, ua1: -48, la1: 40, ua2: -48, la2: 40, dx: -14 }) },
    { id: 'stepJack', name: 'Кроковий джампінг-джек', kind: 'body', min: 2, max: 5, period: 1.4,
      cue: 'Без стрибка: крок у сторону і руки вгору, потім назад. Темп бадьорий.',
      a: P({ ua1: 5, ua2: -5 }), b: P({ th1: 18, ua1: 175, la1: 175, ua2: 185, la2: 185 }) },
    { id: 'highKnees', name: 'Високі коліна без стрибків', kind: 'body', min: 4, max: 5, period: 0.9,
      cue: 'Швидкий марш, коліна високо, активні руки. Приземлення м\u2019яке, на носок.',
      a: P({ th1: 95, sh1: 5, ua1: -40, la1: 30, ua2: 50, la2: 120 }), b: P({ th2: 95, sh2: 5, ua2: -40, la2: 30, ua1: 50, la1: 120 }) },
    { id: 'bridge', name: 'Ягодичний міст', kind: 'body', min: 2, max: 5, period: 2.6, supine: true, alt: 'birdDog',
      cue: 'Лежачи на спині, стопи на підлозі. Піднімай таз, стискай сідниці. Без різких рухів.',
      a: P({ t: -90, ua1: -90, la1: -90, ua2: -90, la2: -90, th1: 135, sh1: 0, th2: 135, sh2: 0, dx: 14 }),
      b: P({ t: -110, ua1: -90, la1: -90, ua2: -90, la2: -90, th1: 105, sh1: 0, th2: 105, sh2: 0, dx: 14 }) },

    // ---------- cool-down ----------
    { id: 'cobra', name: 'Кобра (м\u2019яко)', kind: 'cool', min: 1, max: 5, period: 5,
      cue: 'Лежачи на животі, долоні під плечима. М\u2019яко підніми груди, таз лишається на підлозі.',
      a: PRONE, b: P(Object.assign({}, PRONE, { t: 60, ua1: 5, la1: 5, ua2: 5, la2: 5 })) },
    { id: 'quadStretch', name: 'Розтяжка стегна стоячи', kind: 'cool', min: 1, max: 5, period: 4, side: true,
      cue: 'Візьми стопу рукою і тягни п\u2019яту до сідниці. Коліна поруч. Половину часу — інша нога.',
      a: P({ th2: -8, sh2: -165, ua2: -30, la2: -30, ua1: 10 }), b: P({ th2: -12, sh2: -170, ua2: -32, la2: -32, ua1: 175, la1: 175 }) },
    { id: 'hamStretch', name: 'Розтяжка задньої поверхні', kind: 'cool', min: 1, max: 5, period: 5,
      cue: 'Одна нога вперед на п\u2019яту, нахиляйся з рівною спиною до носка. Дихай.',
      a: P({ th1: 22, sh1: 22, th2: -4, sh2: -4, ua1: 20, ua2: 20 }), b: P({ t: 55, th1: 30, sh1: 30, th2: -6, sh2: -6, ua1: 70, la1: 70, ua2: 72, la2: 72, dx: -10 }) },
    { id: 'chestOpen', name: 'Розкриття грудей', kind: 'cool', min: 1, max: 5, period: 4,
      cue: 'Руки в замку за спиною, лопатки разом, груди вперед. Плечі опущені.',
      a: P({ ua1: -10, ua2: -10 }), b: P({ t: -6, ua1: -45, la1: -45, ua2: -45, la2: -45 }) },
  ];

  const LEVELS = [
    { n: 1, name: 'Пробудження', minutes: 5, work: 30, rest: 0, feel: 'Легко, без поту', icon: 'moon' },
    { n: 2, name: 'Розминка', minutes: 10, work: 30, rest: 15, feel: 'Розігрітий і бадьорий', icon: 'dawn' },
    { n: 3, name: 'Тонус', minutes: 15, work: 30, rest: 20, feel: 'Помітна робота м\u2019язів', icon: 'cloud' },
    { n: 4, name: 'Енергія', minutes: 20, work: 35, rest: 20, feel: 'Пітніє, дихання прискорене', icon: 'sun' },
    { n: 5, name: 'Повний заряд', minutes: 25, work: 40, rest: 20, feel: 'Інтенсивно, як тренування', icon: 'bolt' },
  ];

  window.PhysF = window.PhysF || {};
  window.PhysF.EXERCISES = EX;
  window.PhysF.LEVELS = LEVELS;
  window.PhysF.STAND = STAND;
})();
