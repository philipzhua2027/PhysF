// PhysF — exercise library.
// Every exercise here is chosen to keep load off the tailbone (coccyx):
// no sit-ups/crunches, no sitting on the floor, no jumps, no deep squats.
//
// A pose is a 3D skeleton (axes are described in figure.js). Limbs are given as
//   ang(a, s, a2, s2)      upper and lower segment angles: a = forward swing (0 down, 90 forward,
//                          180 up), s = lift out to the side; the same numbers work for both sides
//   at(x, y, z, bend...)   hand or ankle placed at a point in the room
//   bod(up, fwd, z, ...)   hand placed relative to the chest (it follows when the body leans or turns)
// t = lean forward, r = lean sideways, w = twist, hr = hip roll, arch = rounded back (+) or arched (-),
// head = [nod, turn, tilt].
// frames: p pose, d seconds to get there, h hold, c caption shown on screen.
// view: y camera (0 front, 90 side), e height of the camera, zoom + at for close-ups.
// track: joints that get a direction arrow.
(function () {
  const ang = (a, s, a2, s2) => ({ m: 'ang', v: [a, s, a2, s2] });
  const at = (x, y, z, bx, by, bz) => ({ m: 'ik', v: [x, y, z, bx, by, bz] });
  const bod = (u, f, z, bu, bf, bz) => ({ m: 'body', v: [u, f, z, bu, bf, bz] });

  const LEG = ang(0, 4, 0, 4);
  const BASE = {
    hip: [0, 70.8, 0], t: 0, r: 0, w: 0, hr: 0, arch: 0, waist: 7.5, shrug: 0, shf: 0, chin: 0, head: [0, 0, 0],
    a1: ang(2, 9, 10, 5), a2: ang(2, 9, 10, 5), l1: LEG, l2: LEG,
    foot1: [90, 14], foot2: [90, 14], hand1: null, hand2: null,
  };
  const P = (...o) => Object.assign({}, BASE, ...o);
  const M = (p) => window.PhysF.mirrorPose(p);
  // both arms / both legs at once
  const arms = (a, s, a2, s2) => ({ a1: ang(a, s, a2, s2), a2: ang(a, s, a2, s2) });
  const legs = (a, s, a2, s2) => ({ l1: ang(a, s, a2, s2), l2: ang(a, s, a2, s2) });
  const hands = (u, f, z, bu, bf, bz) => ({ a1: bod(u, f, -z, bu, bf, -bz), a2: bod(u, f, z, bu, bf, bz) });
  const reach = (x, y, z, bx, by, bz) => ({ a1: at(x, y, -z, bx, by, -bz), a2: at(x, y, z, bx, by, bz) });
  const feet = (x, y, z) => ({ l1: at(x, y, -z, 1, 0, -0.25), l2: at(x, y, z, 1, 0, 0.25) });
  const toes = (a, s) => ({ foot1: [a, s || 0], foot2: [a, s || 0] });
  const flat = { hand1: [90, 0], hand2: [90, 0] };

  const HIPS = hands(-36, 3, 15, 0, -0.5, 1);          // hands on the waist
  const NAPE = hands(15, -9, 8, 0.1, 0.1, 1);          // hands behind the head
  const CHEST = { a1: bod(-9, 12, 7, -1, 0, -0.6), a2: bod(-13, 12, -7, -1, 0, 0.6) };

  // floor poses
  const FOURS = P({ hip: [-20, 38, 0], t: 78, head: [-28, 0, 0] }, reach(23, 3, 14, -0.6, 0, 1), legs(0, 0, -90, 0), toes(-90), flat);
  const BEAR = P(FOURS, { hip: [-20, 43, 0], t: 84 }, legs(4, 0, -94, 0), toes(0));
  const FORE = P({ hip: [0, 21.6, 0], t: 81.6, head: [-34, 0, 0] }, legs(-81.6, 2, -81.6, 2), toes(0), arms(0, 0, 90, -8));
  const HIGH = P({ hip: [0, 34.2, 0], t: 70.3, head: [-32, 0, 0] }, legs(-70.3, 3, -70.3, 3), toes(0), reach(41.4, 3, 15, -0.7, 0, 1), flat);
  const PRONE = P({ hip: [0, 8, 0], t: 90, head: [-26, 0, 0] }, legs(-90, 4, -90, 4), toes(-90), arms(90, 8, 90, 4));
  const SUPINE = P({ hip: [0, 9, 0], t: -90 }, arms(180, 0, 180, 0), legs(180, 2, 90, 2), toes(170));
  const SIDE = P({ hip: [0, 29.1, 0], r: 74.8, hr: 74.8, a2: ang(0, 0, 90, 0), l1: ang(0, 74.8, 0, 74.8), l2: ang(0, -74.8, 0, -74.8) }, toes(90));
  const CLIMB = P({ hip: [0, 40, 0], t: 78, head: [-34, 0, 0], l1: at(-59, 12, -7, 0.6, -1, 0), l2: at(-59, 12, 7, 0.6, -1, 0) }, toes(0), reach(43, 3, 15, -0.7, 0, 1), flat);

  const MAT = { x0: -80, x1: 62 };
  const FRONT = { y: 18, e: 9 }, HALF = { y: 48, e: 10 }, SIDEV = { y: 68, e: 11 }, FLOOR = { y: 66, e: 17 };
  const FACE = { y: 12, e: 4, zoom: 1.75, at: [0, 121, 0] };

  // small builders
  const alt = (p, d, h, c) => { const q = P(); return [{ p: q, d, h: 0.1, c: c[0] }, { p, d, h, c: c[1] }, { p: q, d, h: 0.1, c: c[0] }, { p: M(p), d, h, c: c[2] || c[1] }]; };

  // kind: warm | core | body | cool | breath.   zone: neck | arms (every session gets both).   min/max: allowed levels.
  // side: true = one side at a time (the character switches halfway).  supine: lying on the back.
  const LIST = () => [
    // ---------- neck ----------
    { id: 'neckTilt', name: 'Нахили голови вбік', kind: 'warm', zone: 'neck', min: 1, max: 5, view: FACE, track: ['crown'],
      cue: 'Повільно нахили вухо до плеча. Плечі не піднімай, тягнися м\u2019яко, без болю.',
      frames: alt(P({ head: [0, 0, -34] }), 1.3, 1.6, ['Рівно', 'Вухо до плеча']) },
    { id: 'neckTurn', name: 'Повороти голови', kind: 'warm', zone: 'neck', min: 1, max: 5, view: FACE, track: ['nose'],
      cue: 'Повільно подивись через плече, затримайся і поверни голову в інший бік. Плечі нерухомі.',
      frames: alt(P({ head: [0, -66, 0] }), 1.3, 1.3, ['Прямо', 'Подивись убік']) },
    { id: 'neckNod', name: 'Підборіддя до грудей', kind: 'warm', zone: 'neck', min: 1, max: 5, view: { y: 62, e: 4, zoom: 1.75, at: [4, 121, 0] }, track: ['nose'],
      cue: 'Опусти підборіддя до грудей, відчуй потилицю. Повертайся лише до рівного положення, назад не закидай.',
      frames: [{ p: P(), d: 1.6, h: 0.5, c: 'Рівно' }, { p: P({ head: [44, 0, 0] }), d: 1.6, h: 1.8, c: 'Вниз, тримай' }] },
    { id: 'chinTuck', name: 'Втягування підборіддя', kind: 'warm', zone: 'neck', min: 1, max: 5, view: { y: 90, e: 3, zoom: 1.85, at: [2, 121, 0] }, track: ['nose'],
      cue: 'Дивись прямо. Відсунь голову рівно назад, ніби робиш друге підборіддя. Голову не нахиляй.',
      frames: [{ p: P({ chin: 8 }), d: 1, h: 0.5, c: 'Розслабся' }, { p: P({ chin: -6, head: [5, 0, 0] }), d: 1, h: 2, c: 'Назад, тримай' }] },
    { id: 'neckPress', name: 'Лоб у долоні', kind: 'warm', zone: 'neck', min: 2, max: 5, view: { y: 52, e: 4, zoom: 1.65, at: [6, 118, 0] },
      cue: 'Поклади долоні на лоб. Легко тисни лобом у долоні, а голова лишається на місці. Дихай.',
      frames: [{ p: P(hands(17, 24, 6, -1, 0.2, 0.7), { hand1: [160, -20], hand2: [160, -20] }), d: 0.8, h: 1, c: 'Розслаб' },
        { p: P(hands(18, 19, 6, -1, 0.2, 0.7), { chin: 1.5, hand1: [168, -15], hand2: [168, -15] }), d: 0.8, h: 3, c: 'Тисни легко' }] },

    // ---------- shoulders, arms, wrists ----------
    { id: 'armCircles', name: 'Кола руками', kind: 'warm', zone: 'arms', min: 1, max: 5, view: { y: 60, e: 8 }, track: ['g1'],
      cue: 'Великі повільні кола прямими руками. Плечі вниз, живіт підтягнутий.',
      frames: [0, 90, 180, 270, 360].map((a, i) => ({ p: P(arms(a, 9, a, 9)), d: i ? 0.75 : 0, lin: true, c: ['Вниз', 'Вперед', 'Вгору', 'Назад', 'Вниз'][i] })) },
    { id: 'shoulderRoll', name: 'Кола плечима', kind: 'warm', zone: 'arms', min: 1, max: 5, view: { y: 48, e: 5, zoom: 1.5, at: [0, 108, 0] }, track: ['s1'],
      cue: 'Підніми плечі до вух, відведи назад і опусти. Руки висять вільно.',
      frames: [{ p: P({ shf: 0, shrug: -2 }), d: 0.7, h: 0.3, c: 'Опусти' }, { p: P({ shf: 6, shrug: 4 }), d: 0.6, c: 'Вперед' },
        { p: P({ shf: 0, shrug: 11 }), d: 0.6, h: 0.2, c: 'Вгору' }, { p: P({ shf: -7, shrug: 4 }), d: 0.6, c: 'Назад' }] },
    { id: 'wristFlex', name: 'Кисті вгору і вниз', kind: 'warm', zone: 'arms', min: 1, max: 5, view: { y: 62, e: 8, zoom: 1.45, at: [18, 104, 0] }, track: ['g1'],
      cue: 'Руки перед собою. Повільно піднімай пальці вгору, а потім опускай вниз. Добре після клавіатури.',
      frames: [{ p: P(arms(70, 6, 88, 4), { hand1: [175, 0], hand2: [175, 0] }), d: 1, h: 0.7, c: 'Пальці вгору' },
        { p: P(arms(70, 6, 88, 4), { hand1: [5, 0], hand2: [5, 0] }), d: 1, h: 0.7, c: 'Пальці вниз' }] },
    { id: 'sideRaise', name: 'Підйоми рук у сторони', kind: 'body', zone: 'arms', min: 1, max: 5, view: FRONT, track: ['g1', 'g2'],
      cue: 'Піднімай прямі руки в сторони до рівня плечей і повільно опускай. Плечі не тягни до вух.',
      frames: [{ p: P(arms(0, 8, 0, 8)), d: 1.3, h: 0.2, c: 'Повільно вниз' }, { p: P(arms(4, 90, 4, 90)), d: 1.1, h: 0.7, c: 'До рівня плечей' }] },
    { id: 'punches', name: 'Бокс: прямі удари', kind: 'body', zone: 'arms', min: 2, max: 5, view: { y: 50, e: 9 }, alt: 'sideRaise', track: ['g1'],
      cue: 'Кулаки біля підборіддя. По черзі бий прямо вперед і трохи повертай корпус. Лікоть до кінця не випрямляй.',
      frames: (() => {
        const st = { hip: [0, 67, 0], l1: at(-13, 5, -10, 1, 0, -0.3), l2: at(11, 5, 10, 1, 0, 0.3) };
        const G = P(st, hands(3, 15, 6, -1, 0, 0.5));
        return [{ p: G, d: 0.3, h: 0.15, c: 'Захист' }, { p: P(st, { w: -24, a1: at(51, 113, -5, 0, -1, -0.4), a2: bod(3, 15, 6, -1, 0, 0.5) }), d: 0.25, h: 0.12, c: 'Удар правою' },
          { p: G, d: 0.3, h: 0.15, c: 'Захист' }, { p: P(st, { w: 24, a2: at(51, 113, 9, 0, -1, 0.4), a1: bod(3, 15, -6, -1, 0, -0.5) }), d: 0.25, h: 0.12, c: 'Удар лівою' }];
      })() },
    { id: 'wallPushup', name: 'Віджимання від стіни', kind: 'body', zone: 'arms', min: 1, max: 4, view: { y: 66, e: 8 }, wall: 62, alt: 'sideRaise', track: ['sc'],
      cue: 'Долоні на стіні на рівні плечей, крок назад. Згинай лікті, груди до стіни, тіло пряме.',
      frames: [{ p: P({ hip: [9.2, 70.3, 0], t: 8 }, legs(-8, 3, -8, 3), reach(56, 108, 15, -0.3, -1, 0.5), { hand1: [175, 0], hand2: [175, 0] }), d: 1.1, h: 0.2, c: 'Відштовхнись' },
        { p: P({ hip: [24.7, 66.2, 0], t: 22 }, legs(-22, 3, -22, 3), reach(56, 108, 15, -0.3, -1, 0.5), { hand1: [175, 0], hand2: [175, 0] }), d: 1.3, h: 0.3, c: 'Груди до стіни' }] },
    { id: 'triceps', name: 'Розтяжка трицепса', kind: 'cool', zone: 'arms', min: 1, max: 5, side: true, view: { y: 158, e: 6, zoom: 1.2, at: [0, 112, 0] },
      cue: 'Підніми лікоть угору, долоня за головою. Другою рукою м\u2019яко притягни лікоть до голови.',
      frames: [{ p: P({ a1: ang(178, 16, 340, 0), a2: bod(23, -10, -13, 0.6, 0.2, 1) }), d: 1, h: 0.6, c: 'Лікоть угору' },
        { p: P({ a1: ang(178, 0, 336, -14), a2: bod(23, -11, -8, 0.6, 0.2, 1), r: 5 }), d: 1.2, h: 4, c: 'Тягни, тримай' }] },
    { id: 'crossArm', name: 'Рука через груди', kind: 'cool', zone: 'arms', min: 1, max: 5, side: true, view: { y: 14, e: 6, zoom: 1.35, at: [0, 104, 0] },
      cue: 'Пряму руку проведи перед грудьми. Другою рукою притисни її до себе. Плече не піднімай.',
      frames: [{ p: P({ a1: ang(84, -40, 86, -46), a2: bod(-8, 26, 2, -1, 0.2, 0.8) }), d: 1, h: 0.6, c: 'Рука перед грудьми' },
        { p: P({ a1: ang(84, -62, 86, -68), a2: bod(-6, 17, 0, -1, 0.2, 0.8) }), d: 1.2, h: 4, c: 'Притисни, тримай' }] },
    { id: 'wristStretch', name: 'Розтяжка зап\u2019ястя', kind: 'cool', zone: 'arms', min: 1, max: 5, side: true, view: { y: 58, e: 8, zoom: 1.6, at: [20, 104, 0] },
      cue: 'Руку вперед, пальці вниз. Другою рукою м\u2019яко тягни пальці до себе. Лікоть майже прямий.',
      frames: [{ p: P({ w: 22, a1: ang(55, 0, 80, 0), hand1: [45, 0], a2: at(38, 81, -9, -0.3, -1, 0.6), hand2: [165, -20] }), d: 1, h: 0.6, c: 'Візьмись за пальці' },
        { p: P({ w: 22, a1: ang(55, 0, 80, 0), hand1: [-12, 0], a2: at(33, 80, -9, -0.3, -1, 0.6), hand2: [178, -20] }), d: 1.2, h: 4, c: 'Тягни до себе, тримай' }] },

    // ---------- warm-up / mobility ----------
    { id: 'march', name: 'Марш на місці', kind: 'warm', min: 1, max: 5, view: HALF, track: ['k1', 'k2'],
      cue: 'Піднімай коліна до рівня стегна, працюй руками. Спина рівна.',
      frames: alt(P({ l1: ang(84, 4, 0, 2), foot1: [70, 5], a1: ang(-32, 8, 35, 0), a2: ang(35, 8, 105, -10) }), 0.4, 0.1, ['Опусти', 'Коліно вгору']) },
    { id: 'toeRaise', name: 'Підйоми на носки', kind: 'warm', min: 1, max: 3, view: SIDEV, track: ['f1'],
      cue: 'Повільно на носки і плавно вниз. Без поспіху, тримай рівновагу.',
      frames: [{ p: P(HIPS), d: 1.1, h: 0.3, c: 'Плавно вниз' }, { p: P(HIPS, { hip: [3, 80, 0] }, legs(0, 4, 0, 4), toes(34, 8)), d: 0.9, h: 0.9, c: 'На носки' }] },
    { id: 'breathUp', name: 'Дихання з руками вгору', kind: 'warm', breath: true, min: 1, max: 5, view: FRONT, track: ['g1', 'g2'],
      cue: 'Вдих — руки через сторони вгору. Видих — повільно вниз. Глибоко, животом.',
      frames: [{ p: P(arms(0, 8, 0, 8)), d: 3, h: 0.4, c: 'Видих' }, { p: P(arms(0, 168, 0, 176)), d: 2.6, h: 0.5, c: 'Вдих' }] },
    { id: 'goodMorning', name: 'Нахили з рівною спиною', kind: 'warm', min: 1, max: 5, view: SIDEV, track: ['sc'],
      cue: 'Руки на грудях, коліна м\u2019які. Нахиляйся тазом назад, спина пряма, без округлення.',
      frames: [{ p: P(CHEST, feet(0, 5, 11)), d: 1.3, h: 0.3, c: 'Випрямся' }, { p: P(CHEST, feet(0, 5, 11), { hip: [-17, 66, 0], t: 66, head: [-18, 0, 0] }), d: 1.5, h: 0.6, c: 'Таз назад, нахил' }] },
    { id: 'catCow', name: 'Кішка-корова', kind: 'warm', min: 1, max: 3, view: { y: 78, e: 14 }, mat: MAT, track: ['mid'],
      cue: 'На колінах і долонях. На видиху спина вгору, на вдиху плавно прогнись. Таз не опускай.',
      frames: [{ p: P(FOURS, { arch: 15, head: [42, 0, 0] }), d: 1.6, h: 0.8, c: 'Видих, спина вгору' }, { p: P(FOURS, { arch: -9, head: [-34, 0, 0] }), d: 1.6, h: 0.8, c: 'Вдих, прогнись' }] },
    { id: 'hipCircle', name: 'Коліно в сторону стоячи', kind: 'warm', min: 1, max: 4, side: true, view: { y: 24, e: 9 }, track: ['k1'],
      cue: 'Підніми коліно вперед і відведи в сторону, ніби переступаєш через бар\u2019єр.',
      frames: [{ p: P(HIPS), d: 0.7, h: 0.2, c: 'Опусти' }, { p: P(HIPS, { l1: ang(88, 2, 0, 2), foot1: [75, 5] }), d: 0.7, h: 0.2, c: 'Коліно вгору' },
        { p: P(HIPS, { l1: ang(88, 68, 0, 6), foot1: [75, 40] }), d: 0.8, h: 0.3, c: 'Відведи в сторону' }] },

    // ---------- core (belly) — tailbone-safe ----------
    { id: 'plank', name: 'Планка на передпліччях', kind: 'core', min: 2, max: 5, view: FLOOR, mat: MAT, hl: 'belly', alt: 'bear',
      cue: 'Лікті під плечима, тіло — одна лінія. Втягни пупок до хребта і дихай. Важко — опустись на коліна.',
      frames: [{ p: FORE, d: 1.6, h: 0.2, c: 'Тримай рівно' }, { p: P(FORE, { arch: 2 }), d: 1.6, h: 0.2, c: 'Тримай рівно' }] },
    { id: 'sidePlank', name: 'Бічна планка', kind: 'core', min: 3, max: 5, side: true, view: { y: 14, e: 15 }, mat: { z: true, x0: -82, x1: 70 }, hl: 'belly', alt: 'plank', track: ['g1'],
      cue: 'Лікоть під плечем, таз піднятий, верхня рука вгору. На половині часу — інший бік.',
      frames: [{ p: P(SIDE, { a1: ang(0, 76, 0, 76) }), d: 1.2, h: 0.4, c: 'Таз угору' }, { p: P(SIDE, { a1: ang(0, 176, 0, 176) }), d: 1.2, h: 4, c: 'Рука вгору, тримай' }] },
    { id: 'bear', name: 'Утримання «ведмідь»', kind: 'core', min: 2, max: 5, view: FLOOR, mat: MAT, hl: 'belly', alt: 'birdDog', track: ['k1'],
      cue: 'Долоні під плечима, коліна на два пальці над підлогою. Спина рівна, живіт напружений.',
      frames: [{ p: P(FOURS, legs(0, 0, -102, 0), toes(0)), d: 0.7, h: 0.5, c: 'Коліна на підлозі' }, { p: BEAR, d: 0.7, h: 4, c: 'Коліна вгору, тримай' }] },
    { id: 'birdDog', name: 'Пташка-собака', kind: 'core', min: 2, max: 5, view: { y: 62, e: 16 }, mat: MAT, track: ['g1', 'f2'],
      cue: 'Протилежні рука й нога витягуються в лінію. Таз не перекошуй, живіт тримай.',
      frames: (() => { const x = P(FOURS, { a1: at(66, 51, -14, 0, -1, -0.5), l2: ang(-92, 0, -92, 0), head: [-12, 0, 0] });
        return [{ p: FOURS, d: 1, h: 0.2, c: 'Повернись' }, { p: x, d: 1.1, h: 1, c: 'Рука і нога в лінію' }, { p: FOURS, d: 1, h: 0.2, c: 'Повернись' }, { p: M(x), d: 1.1, h: 1, c: 'Інша пара' }]; })() },
    { id: 'shoulderTaps', name: 'Торкання плечей у планці', kind: 'core', min: 3, max: 5, view: { y: 48, e: 16 }, mat: MAT, hl: 'belly', alt: 'bear', track: ['g1', 'g2'],
      cue: 'Висока планка, ноги ширше. Торкайся протилежного плеча, таз не розгойдуй.',
      frames: (() => { const b = P(HIGH, legs(-70.3, 7, -70.3, 7)), x = P(b, { a1: at(45, 41, 9, 0, -1, -0.4), hand1: [120, -50] });
        return [{ p: b, d: 0.5, h: 0.15, c: 'Долоня на підлогу' }, { p: x, d: 0.5, h: 0.3, c: 'Торкнись плеча' }, { p: b, d: 0.5, h: 0.15, c: 'Долоня на підлогу' }, { p: M(x), d: 0.5, h: 0.3, c: 'Торкнись плеча' }]; })() },
    { id: 'climber', name: 'Скелелаз', kind: 'core', min: 4, max: 5, view: FLOOR, mat: MAT, alt: 'climberSlow', track: ['k1', 'k2'],
      cue: 'Висока планка, по черзі тягни коліно до грудей. Таз на рівні плечей.', frames: climb(0.32, 0.06) },
    { id: 'climberSlow', name: 'Повільний скелелаз', kind: 'core', min: 2, max: 5, view: FLOOR, mat: MAT, track: ['k1', 'k2'],
      cue: 'Повільно тягни коліно до грудей і назад. Видих, коли коліно йде вперед.', frames: climb(0.9, 0.35) },
    { id: 'kneeElbow', name: 'Коліно до ліктя стоячи', kind: 'core', min: 2, max: 5, view: { y: 22, e: 8 }, track: ['k1', 'k2'],
      cue: 'Руки за головою. По черзі тягни коліно до протилежного ліктя, скручуй корпус.',
      frames: (() => { const s = P(NAPE), x = P(NAPE, { t: 40, r: -8, w: 42, l1: ang(112, -10, 12, 0), foot1: [70, 0], head: [6, 10, 0] });
        return [{ p: s, d: 0.55, h: 0.1, c: 'Випрямся' }, { p: x, d: 0.6, h: 0.25, c: 'Коліно до ліктя' }, { p: s, d: 0.55, h: 0.1, c: 'Випрямся' }, { p: M(x), d: 0.6, h: 0.25, c: 'Інший бік' }]; })() },
    { id: 'woodChop', name: 'Дроворуб стоячи', kind: 'core', min: 2, max: 5, side: true, view: { y: 22, e: 9 }, track: ['g1'],
      cue: 'Руки в замку. Тягни їх від верху з одного боку вниз по діагоналі, крутячи корпус.',
      frames: [{ p: P(feet(0, 5, 17), { hip: [0, 68, 0], w: 14, a1: bod(19, 18, 25, -1, 0.5, -0.4), a2: bod(21, 18, 28, -1, 0.3, 1), head: [-8, 14, 0] }), d: 1, h: 0.3, c: 'Вгору вбік' },
        { p: P(feet(0, 5, 17), { hip: [-9, 58, 0], t: 32, w: -28, a1: bod(-32, 18, -24, 0, 0.2, -1), a2: bod(-30, 18, -21, 0, 0.2, 1), head: [8, -14, 0] }), d: 0.8, h: 0.4, c: 'Вниз по діагоналі' }] },
    { id: 'vacuum', name: 'Вакуум живота', kind: 'core', min: 1, max: 5, view: { y: 30, e: 7, zoom: 1.35, at: [0, 96, 0] }, hl: 'belly',
      cue: 'Стань рівно, руки на поясі. Повний видих і втягни живіт під ребра. Тримай, потім вдих.',
      frames: (() => { const b = P(HIPS);
        return [{ p: P(b, { waist: 11, shrug: 2 }), d: 1.4, h: 0.3, c: 'Глибокий вдих' }, { p: P(b, { waist: 2, arch: 2 }), d: 1.6, h: 2.6, c: 'Видих, втягни живіт' }]; })() },
    { id: 'superman', name: 'Супермен', kind: 'core', min: 3, max: 5, view: { y: 72, e: 15 }, mat: { x0: -80, x1: 96 }, track: ['g1', 'f1'],
      cue: 'Лежачи на животі, одночасно підніми руки й ноги. Тримай секунду, опусти.',
      frames: [{ p: PRONE, d: 0.9, h: 0.4, c: 'Опусти' }, { p: P(PRONE, { t: 76, arch: -3, head: [-22, 0, 0] }, arms(108, 8, 108, 4), legs(-106, 4, -106, 4)), d: 0.9, h: 1.2, c: 'Руки й ноги вгору' }] },
    { id: 'deadBug', name: 'Мертвий жук', kind: 'core', min: 2, max: 5, supine: true, view: { y: 72, e: 16 }, mat: { x0: -98, x1: 78 }, alt: 'birdDog', track: ['g1', 'f2'],
      cue: 'Лежачи на спині, поперек притиснутий. Протилежні рука й нога повільно вниз.',
      frames: (() => { const x = P(SUPINE, { a1: ang(262, 0, 262, 0), l2: ang(101, 2, 96, 2) });
        return [{ p: SUPINE, d: 1, h: 0.2, c: 'Повернись' }, { p: x, d: 1.2, h: 0.5, c: 'Рука й нога вниз' }, { p: SUPINE, d: 1, h: 0.2, c: 'Повернись' }, { p: M(x), d: 1.2, h: 0.5, c: 'Інша пара' }]; })() },

    { id: 'sideCrunch', name: 'Коліно до ліктя збоку', kind: 'core', min: 2, max: 5, view: { y: 8, e: 8 }, track: ['k1', 'k2'],
      cue: 'Руки за головою. Підніми коліно вбік і нахились до нього ліктем. По черзі, без поспіху.',
      frames: (() => { const s = P(NAPE), x = P(NAPE, { hip: [0, 70, 5], r: -27, l1: ang(118, 56, 0, 12), foot1: [70, 40], head: [0, 0, 6] });
        return [{ p: s, d: 0.7, h: 0.15, c: 'Випрямся' }, { p: x, d: 0.75, h: 0.3, c: 'Коліно до ліктя' }, { p: s, d: 0.7, h: 0.15, c: 'Випрямся' }, { p: M(x), d: 0.75, h: 0.3, c: 'Інший бік' }]; })() },
    { id: 'plankPike', name: 'Планка і гірка', kind: 'core', min: 3, max: 5, view: { y: 70, e: 14 }, mat: MAT, alt: 'bear', track: ['hip'],
      cue: 'З високої планки штовхни таз угору й назад, а потім плавно повернись. Коліна можна трохи зігнути.',
      frames: (() => { const b = P(HIGH, { l1: at(-62, 12, -8, 1, 0.3, 0), l2: at(-62, 12, 8, 1, 0.3, 0) });
        return [{ p: b, d: 1.2, h: 0.5, c: 'Планка' }, { p: P(b, { hip: [-25, 66.5, 0], t: 133, head: [8, 0, 0] }), d: 1.2, h: 0.9, c: 'Таз угору' }]; })() },
    { id: 'swimmer', name: 'Плавець', kind: 'core', min: 2, max: 5, view: { y: 66, e: 17 }, mat: { x0: -80, x1: 96 }, track: ['g1', 'f2'],
      cue: 'Лежачи на животі, по черзі піднімай протилежні руку й ногу. Шия рівна, дивись у підлогу.',
      frames: (() => { const b = P(PRONE, { head: [-8, 0, 0] }), x = P(b, { t: 84, a1: ang(116, 8, 116, 4), l2: ang(-112, 4, -112, 4) });
        return [{ p: b, d: 0.7, h: 0.15, c: 'Опусти' }, { p: x, d: 0.7, h: 0.5, c: 'Рука й нога вгору' }, { p: b, d: 0.7, h: 0.15, c: 'Опусти' }, { p: M(x), d: 0.7, h: 0.5, c: 'Інша пара' }]; })() },
    { id: 'plankStep', name: 'Планка з кроками вбік', kind: 'core', min: 4, max: 5, view: { y: 15, e: 40 }, mat: MAT, hl: 'belly', alt: 'plank', track: ['f1', 'f2'],
      cue: 'Планка на передпліччях. По черзі відставляй ногу вбік і повертай. Таз не розгойдуй.',
      frames: (() => { const x = P(FORE, { l1: ang(-81, 24, -81, 24) });
        return [{ p: FORE, d: 0.5, h: 0.2, c: 'Разом' }, { p: x, d: 0.5, h: 0.25, c: 'Нога вбік' }, { p: FORE, d: 0.5, h: 0.2, c: 'Разом' }, { p: M(x), d: 0.5, h: 0.25, c: 'Інша нога' }]; })() },

    // ---------- body: legs / upper / cardio (no jumps) ----------
    { id: 'squat', name: 'Присідання до паралелі', kind: 'body', min: 2, max: 5, view: { y: 56, e: 9 }, track: ['hip'],
      cue: 'Таз назад, коліна над носками. Опускайся до паралелі, не нижче.',
      frames: [{ p: P(feet(0, 5, 14)), d: 1, h: 0.3, c: 'Встань' }, { p: P(feet(0, 5, 14), { hip: [-24, 40, 0], t: 40, head: [-22, 0, 0] }, arms(88, 2, 90, 0)), d: 1.3, h: 0.3, c: 'Таз назад і вниз' }] },
    { id: 'lunge', name: 'Випад назад', kind: 'body', min: 3, max: 5, side: true, view: { y: 64, e: 10 }, track: ['f2'],
      cue: 'Крок назад, обидва коліна під прямим кутом. Корпус рівно. Без стрибків.',
      frames: [{ p: P(HIPS, { l1: at(0, 5, -9, 1, 0, 0), l2: at(0, 5, 9, 1, -0.4, 0) }), d: 1.1, h: 0.3, c: 'Повернись' },
        { p: P(HIPS, { hip: [-31, 41, 0], l1: at(0, 5, -9, 1, 0.3, 0), l2: at(-66, 12, 9, 1, -0.6, 0), foot2: [10, 0] }), d: 1.2, h: 0.4, c: 'Крок назад і вниз' }] },
    { id: 'pushup', name: 'Віджимання', kind: 'body', min: 4, max: 5, view: { y: 60, e: 16 }, mat: MAT, alt: 'kneePushup', track: ['sc'],
      cue: 'Долоні трохи ширше плечей, тіло — одна лінія. Груди вниз, лікті під 45 градусів.',
      frames: [{ p: P(HIGH, reach(41.4, 3, 18, -1, 0.3, 0.8)), d: 0.9, h: 0.2, c: 'Відштовхнись' },
        { p: P(HIGH, reach(41.4, 3, 18, -1, 0.3, 0.8), { hip: [3.6, 17.3, 0], t: 85.4 }, legs(-85.4, 3, -85.4, 3)), d: 1.1, h: 0.2, c: 'Груди вниз' }] },
    { id: 'kneePushup', name: 'Віджимання з колін', kind: 'body', min: 2, max: 5, view: { y: 60, e: 16 }, mat: MAT, track: ['sc'],
      cue: 'Коліна на підлозі, від колін до голови — пряма лінія. Груди до підлоги.',
      frames: [{ p: P({ hip: [0, 23.8, 0], t: 55.2, head: [-24, 0, 0] }, legs(-55.2, 2, -100, 0), toes(-100), reach(38, 3, 18, -1, 0.3, 0.8), flat), d: 0.9, h: 0.2, c: 'Відштовхнись' },
        { p: P({ hip: [5.3, 11.8, 0], t: 78.8, head: [-34, 0, 0] }, legs(-78.8, 2, -100, 0), toes(-100), reach(38, 3, 18, -1, 0.3, 0.8), flat), d: 1.1, h: 0.2, c: 'Груди вниз' }] },
    { id: 'stepJack', name: 'Кроковий джампінг-джек', kind: 'body', min: 2, max: 5, view: { y: 8, e: 9 }, track: ['g1', 'g2'],
      cue: 'Без стрибка: крок у сторону і руки вгору, потім назад. Темп бадьорий.',
      frames: (() => { const s = P(feet(0, 5, 8), arms(0, 10, 0, 8)), x = P({ hip: [0, 67, -12], l1: at(0, 5, -38, 1, 0, -0.4), l2: at(0, 5, 8, 1, 0, 0.3) }, arms(0, 158, 0, 172));
        return [{ p: s, d: 0.5, h: 0.12, c: 'Разом' }, { p: x, d: 0.5, h: 0.12, c: 'Крок убік, руки вгору' }, { p: s, d: 0.5, h: 0.12, c: 'Разом' }, { p: M(x), d: 0.5, h: 0.12, c: 'Крок убік, руки вгору' }]; })() },
    { id: 'highKnees', name: 'Високі коліна без стрибків', kind: 'body', min: 4, max: 5, view: HALF, track: ['k1', 'k2'],
      cue: 'Швидкий марш, коліна високо, активні руки. Опускай ногу м\u2019яко, на носок.',
      frames: alt(P({ l1: ang(100, 4, 5, 2), foot1: [65, 5], t: -3, a1: ang(-40, 8, 40, 0), a2: ang(48, 8, 128, -10) }), 0.26, 0.05, ['Коліно вгору', 'Коліно вгору']) },
    { id: 'bridge', name: 'Сідничний міст', kind: 'body', min: 2, max: 5, supine: true, view: { y: 74, e: 14 }, mat: { x0: -76, x1: 50 }, alt: 'birdDog', track: ['hip'],
      cue: 'Лежачи на спині, стопи на підлозі. Піднімай таз, стискай сідниці. Без різких рухів.',
      frames: (() => { const ft = { l1: at(32, 5, -9, 0, 1, 0), l2: at(32, 5, 9, 0, 1, 0) };
        return [{ p: P({ hip: [0, 9, 0], t: -90 }, ft, arms(88, 16, 88, 6)), d: 1.1, h: 0.2, c: 'Плавно вниз' },
          { p: P({ hip: [-8, 34, 0], t: -125, head: [36, 0, 0] }, ft, arms(86, 16, 88, 6)), d: 1.1, h: 0.8, c: 'Таз угору' }]; })() },

    { id: 'sideLeg', name: 'Нога вбік стоячи', kind: 'body', min: 2, max: 5, side: true, view: { y: 10, e: 8 }, track: ['f1'],
      cue: 'Руки на поясі. Піднімай пряму ногу вбік і повільно опускай. Корпус рівний, можна триматися за стіну.',
      frames: (() => { const st = P(HIPS, { hip: [0, 70, 4], l2: at(0, 5, 9, 1, 0, 0.2) });
        return [{ p: P(st, { l1: ang(0, 6, 0, 6) }), d: 1, h: 0.2, c: 'Повільно вниз' }, { p: P(st, { r: 5, l1: ang(0, 44, 0, 44), foot1: [90, 25] }), d: 0.9, h: 0.6, c: 'Нога вбік' }]; })() },
    { id: 'donkeyKick', name: 'П\u2019ята до стелі', kind: 'body', min: 2, max: 5, side: true, view: { y: 72, e: 14 }, mat: MAT, track: ['f1'],
      cue: 'На колінах і долонях. Зігнуту ногу піднімай п\u2019ятою до стелі, стискай сідницю. Поперек не прогинай.',
      frames: [{ p: FOURS, d: 0.9, h: 0.2, c: 'Опусти коліно' }, { p: P(FOURS, { l1: ang(-84, 0, -176, 0) }), d: 0.9, h: 0.6, c: 'П\u2019ята до стелі' }] },
    { id: 'sideLunge', name: 'Випад убік', kind: 'body', min: 3, max: 5, view: { y: 20, e: 9 }, alt: 'sideLeg', track: ['f1', 'f2'],
      cue: 'Широкий крок убік, таз назад, друга нога пряма. Неглибоко. Повернись і зміни бік.',
      frames: (() => { const s = P(CHEST, feet(0, 5, 9)), x = P(CHEST, feet(0, 5, 9), { hip: [-15, 50, -36], t: 34, head: [-20, 0, 0], l1: at(0, 5, -48, 1, 0, -0.35) });
        return [{ p: s, d: 0.9, h: 0.2, c: 'Повернись' }, { p: x, d: 1, h: 0.4, c: 'Крок убік, таз назад' }, { p: s, d: 0.9, h: 0.2, c: 'Повернись' }, { p: M(x), d: 1, h: 0.4, c: 'Інший бік' }]; })() },
    { id: 'reverseFly', name: 'Крила в нахилі', kind: 'body', zone: 'arms', min: 2, max: 5, view: { y: 34, e: 9 }, alt: 'sideRaise', track: ['g1', 'g2'],
      cue: 'Нахились з рівною спиною. Розводь прямі руки в сторони і зводь лопатки. Шию не напружуй.',
      frames: (() => { const b = P(feet(0, 5, 11), { hip: [-17, 65, 0], t: 62, head: [-14, 0, 0] });
        return [{ p: P(b, arms(6, 4, 6, 2)), d: 1.1, h: 0.2, c: 'Руки вниз' }, { p: P(b, arms(6, 86, 6, 92)), d: 0.9, h: 0.7, c: 'Крила в сторони' }]; })() },

    // ---------- cool-down ----------
    { id: 'cobra', name: 'Кобра (м\u2019яко)', kind: 'cool', min: 1, max: 5, view: { y: 68, e: 15 }, mat: MAT, track: ['sc'],
      cue: 'Лежачи на животі, долоні під плечима. М\u2019яко підніми груди, таз лишається на підлозі.',
      frames: [{ p: P(PRONE, reach(36, 3, 17, -1, 0.6, 0.6), flat), d: 1.5, h: 0.5, c: 'Плавно вниз' },
        { p: P(PRONE, reach(36, 3, 17, -1, 0.3, 0.6), flat, { t: 58, arch: -5, head: [-32, 0, 0] }), d: 1.5, h: 2.5, c: 'Груди вгору, тримай' }] },
    { id: 'quadStretch', name: 'Розтяжка стегна стоячи', kind: 'cool', min: 1, max: 5, side: true, view: { y: 74, e: 8 }, track: ['f1'],
      cue: 'Візьми стопу рукою і тягни п\u2019яту до сідниці. Коліна поруч. Можна триматися за стіну.',
      frames: [{ p: P({ l1: ang(-2, 3, -118, 0), foot1: [-160, 0], a1: at(-34, 58, -13, -1, 0, -0.4), a2: ang(20, 50, 30, 60) }), d: 1.2, h: 0.4, c: 'Візьми стопу' },
        { p: P({ l1: ang(-5, 3, -158, 0), foot1: [-200, 0], a1: at(-20, 70, -12, -1, 0, -0.5), a2: ang(20, 74, 30, 82) }), d: 1.2, h: 4, c: 'П\u2019яту до сідниці, тримай' }] },
    { id: 'hamStretch', name: 'Розтяжка задньої поверхні', kind: 'cool', min: 1, max: 5, side: true, view: { y: 72, e: 9 }, track: ['sc'],
      cue: 'Одна нога вперед на п\u2019яту, нахиляйся з рівною спиною до носка. Дихай.',
      frames: (() => { const l = { l1: at(26, 5, -9, 1, 0.3, 0), foot1: [138, 0], l2: at(-8, 5, 10, 1, 0, 0.3) };
        return [{ p: P(l, { hip: [-6, 66, 0] }, reach(10, 64, 13, -1, 0, 0.6)), d: 1.4, h: 0.4, c: 'П\u2019ята вперед' },
          { p: P(l, { hip: [-14, 62, 0], t: 54, head: [-8, 0, 0], a1: at(14, 42, -11, -0.6, 0.3, -1), a2: at(9, 46, 8, -0.6, 0.3, 1) }), d: 1.6, h: 3.5, c: 'Нахил, тримай' }]; })() },
    { id: 'chestOpen', name: 'Розкриття грудей', kind: 'cool', min: 1, max: 5, view: { y: 112, e: 8 }, track: ['g1'],
      cue: 'Руки в замку за спиною, лопатки разом, груди вперед. Плечі опущені.',
      frames: [{ p: P(hands(-42, -15, 2, 0, -0.3, 1)), d: 1.4, h: 0.5, c: 'Руки в замку' }, { p: P(hands(-31, -34, 2, 0, -0.3, 1), { t: -5, shf: -5, arch: -4, head: [-10, 0, 0] }), d: 1.4, h: 2.5, c: 'Груди вперед, тримай' }] },
    { id: 'sideBend', name: 'Нахил убік з рукою вгору', kind: 'cool', min: 1, max: 5, side: true, view: { y: 8, e: 7 }, track: ['g1'],
      cue: 'Одна рука на поясі, другу тягни вгору і через голову вбік. Не нахиляйся вперед.',
      frames: [{ p: P(HIPS, { a1: ang(0, 172, 0, 178) }), d: 1.4, h: 0.5, c: 'Рука вгору' }, { p: P(HIPS, { hip: [0, 70.4, -4], r: 24, a2: bod(-33, 3, 21, 0, -0.5, 1), a1: ang(0, 206, 0, 226), head: [0, 0, 6] }), d: 1.5, h: 4, c: 'Тягнись убік, тримай' }] },
    { id: 'childPose', name: 'Поза дитини', kind: 'cool', min: 1, max: 5, view: { y: 74, e: 14 }, mat: MAT, track: ['hip'],
      cue: 'З колін відведи таз назад до п\u2019ят, руки тягни вперед, лоб донизу. Дихай у спину.',
      frames: (() => { const b = P(FOURS, reach(34, 3, 13, -0.4, 0.2, 1));
        return [{ p: b, d: 1.8, h: 0.4, c: 'На колінах' }, { p: P(b, { hip: [-49, 21, 0], t: 88, arch: 5, head: [4, 0, 0] }, legs(62, 4, -90, 0)), d: 1.8, h: 5, c: 'Таз до п\u2019ят, тримай' }]; })() },
    { id: 'hipFlexor', name: 'Розтяжка передньої частини стегна', kind: 'cool', min: 1, max: 5, side: true, view: { y: 72, e: 11 }, mat: { x0: -58, x1: 62 }, track: ['hip'],
      cue: 'Одне коліно на рушнику, друга стопа попереду. Плавно подай таз уперед, корпус тримай рівно.',
      frames: (() => { const b = P(HIPS, { hip: [0, 38, 0], l1: at(38, 5, -9, 1, 0.6, 0), l2: ang(0, 0, -90, 0), foot2: [-90, 0] });
        return [{ p: b, d: 1.4, h: 0.4, c: 'Стань на одне коліно' }, { p: P(b, { hip: [18, 32.6, 0], t: -4, l2: ang(-33, 0, -90, 0) }), d: 1.5, h: 4, c: 'Таз уперед, тримай' }]; })() },
    { id: 'calfWall', name: 'Розтяжка литки біля стіни', kind: 'cool', min: 1, max: 5, side: true, view: { y: 68, e: 8 }, wall: 62, track: ['hip'],
      cue: 'Долоні на стіні, одна нога позаду пряма, п\u2019ята притиснута до підлоги. Подайся вперед.',
      frames: (() => { const b = P(reach(56, 104, 14, -0.3, -1, 0.5), { hand1: [175, 0], hand2: [175, 0], hip: [-6, 61, 0], t: 8, l1: at(-38, 5, -8, 1, 0, 0), l2: at(16, 5, 8, 1, 0, 0.1) });
        return [{ p: b, d: 1.3, h: 0.4, c: 'П\u2019ята на підлозі' }, { p: P(b, { hip: [4, 55, 0], t: 16 }), d: 1.4, h: 4, c: 'Подайся вперед, тримай' }]; })() },
    { id: 'upperBack', name: 'Округли верх спини', kind: 'cool', min: 1, max: 5, view: { y: 66, e: 7, zoom: 1.3, at: [12, 98, 0] }, track: ['g1'],
      cue: 'Руки в замку перед собою. Тягни їх уперед, округли спину між лопатками, підборіддя вниз.',
      frames: [{ p: P(hands(-8, 26, 2, -0.6, 0, 1)), d: 1.4, h: 0.5, c: 'Руки в замку' }, { p: P(hands(-9, 48, 2, -0.6, 0, 1), { hip: [-4, 70.4, 0], t: 6, arch: 12, shf: 7, head: [32, 0, 0] }), d: 1.5, h: 4, c: 'Тягни вперед, тримай' }] },
    { id: 'softFold', name: 'М\u2019який нахил униз', kind: 'cool', min: 1, max: 5, view: { y: 70, e: 9 }, track: ['sc'],
      cue: 'Зігни коліна й повільно опустись униз. Розслаб шию та руки, повиси. Без ривків.',
      frames: [{ p: P(feet(0, 5, 10), reach(12, 60, 14, -1, 0, 0.6)), d: 2, h: 0.4, c: 'Повільно вгору' }, { p: P(feet(0, 5, 10), reach(24, 13, 10, -0.6, 0, 1), { hip: [-15, 65, 0], t: 120, arch: 9, head: [24, 0, 0] }), d: 2.2, h: 4.5, c: 'Повиси, розслабся' }] },

    // ---------- breathing: the only exercises that may repeat within a session ----------
    { id: 'bellyBreath', name: 'Дихання животом', kind: 'breath', breath: true, min: 1, max: 5, view: { y: 38, e: 7, zoom: 1.35, at: [0, 96, 0] }, hl: 'belly',
      cue: 'Долоні на животі. Вдих носом, живіт надувається. Видих ротом, довший за вдих.',
      frames: [{ p: P(hands(-28, 11, 3, -0.3, -0.4, 1), { waist: 5.5 }), d: 6, h: 0.3, c: 'Довгий видих' }, { p: P(hands(-28, 15, 3, -0.3, -0.4, 1), { waist: 11, shrug: 1 }), d: 4, h: 0.3, c: 'Вдих животом' }] },
    { id: 'boxBreath', name: 'Дихання по квадрату', kind: 'breath', breath: true, min: 1, max: 5, view: { y: 14, e: 7 }, track: ['g1', 'g2'],
      cue: 'Вдих, затримка, видих, затримка, кожне по чотири секунди. Якщо важко, не затримуй.',
      frames: (() => { const lo = P(arms(4, 12, 10, 6)), hi = P(arms(10, 78, 10, 84), { waist: 10, shrug: 1 });
        return [{ p: lo, d: 4, c: 'Затримай' }, { p: hi, d: 4, c: 'Вдих' }, { p: hi, d: 4, c: 'Затримай' }, { p: lo, d: 4, c: 'Видих' }]; })() },
  ];

  function climb(d, h) {
    const x = P(CLIMB, { l1: at(4, 21, -7, 0.6, -0.6, -0.2), foot1: [-20, 0] });
    return [{ p: CLIMB, d, h: h / 2, c: 'Назад' }, { p: x, d, h, c: 'Коліно до грудей' }, { p: CLIMB, d, h: h / 2, c: 'Назад' }, { p: M(x), d, h, c: 'Коліно до грудей' }];
  }

  // what each main exercise works; the plan never puts two with the same muscles in a row.
  // 'hands' = weight on the palms, also spread out so the wrists can rest
  const MUSCLES = {
    plank: ['abs'], plankStep: ['abs'], bear: ['abs', 'hands'], shoulderTaps: ['abs', 'hands'], plankPike: ['abs', 'hands'],
    climber: ['abs', 'cardio', 'hands'], climberSlow: ['abs', 'hands'], deadBug: ['abs'], vacuum: ['abs'],
    sidePlank: ['side'], kneeElbow: ['side'], sideCrunch: ['side'], woodChop: ['side'],
    birdDog: ['back', 'hands'], superman: ['back'], swimmer: ['back'], reverseFly: ['back', 'shoulders'],
    sideRaise: ['shoulders'], punches: ['shoulders'], stepJack: ['cardio', 'shoulders'], highKnees: ['cardio', 'legs'],
    wallPushup: ['chest'], kneePushup: ['chest', 'hands'], pushup: ['chest', 'hands'],
    squat: ['legs'], lunge: ['legs'], sideLunge: ['legs'], sideLeg: ['legs'], bridge: ['legs'], donkeyKick: ['legs', 'hands'],
  };

  const LEVELS = [
    { n: 1, name: 'Пробудження', minutes: 5, work: 25, rest: 0, feel: 'Легко, без поту', icon: 'moon' },
    { n: 2, name: 'Розминка', minutes: 10, work: 30, rest: 15, feel: 'Розігрітий і бадьорий', icon: 'dawn' },
    { n: 3, name: 'Тонус', minutes: 15, work: 30, rest: 20, feel: 'Помітна робота м\u2019язів', icon: 'cloud' },
    { n: 4, name: 'Енергія', minutes: 20, work: 35, rest: 20, feel: 'Пітніє, дихання прискорене', icon: 'sun' },
    { n: 5, name: 'Повний заряд', minutes: 25, work: 40, rest: 20, feel: 'Інтенсивно, як тренування', icon: 'bolt' },
  ];

  // relaxed breathing, used when no exercise is shown
  const IDLE = { id: 'idle', view: { y: 28, e: 9 }, frames: [{ p: P(), d: 1.8 }, { p: P({ shrug: 1.5 }, arms(3, 12, 14, 7)), d: 1.8 }] };

  window.PhysF = Object.assign(window.PhysF || {}, { EXERCISES: LIST().map(e => Object.assign(e, { muscles: MUSCLES[e.id] || [] })), LEVELS, IDLE });
})();
