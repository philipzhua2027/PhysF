// PhysF — animated character drawn as SVG, posed with joint angles.
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const L = { torso: 46, neck: 5, head: 12, ua: 26, la: 24, th: 33, sh: 33 };
  const GROUND = 176;
  const KEYS = ['t', 'ua1', 'la1', 'ua2', 'la2', 'th1', 'sh1', 'th2', 'sh2', 'dx', 'dy'];

  const SKINS = {
    sunny: { name: 'Сонечко', near: '#FFB547', far: '#E0892B', torso: '#FF9A3C', head: (c) =>
      `<g>${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<line x1="0" y1="-15" x2="0" y2="-20" stroke="#FFD36E" stroke-width="3" stroke-linecap="round" transform="rotate(${a})"/>`).join('')}
       <circle r="12" fill="#FFD36E"/><circle cx="4" cy="-2" r="1.8" fill="#4A2A12"/><path d="M1 4 q4 3 8 0" stroke="#4A2A12" stroke-width="1.6" fill="none" stroke-linecap="round"/>
       <circle cx="7" cy="2" r="2.2" fill="#FF8A4C" opacity=".6"/></g>` },
    ninja: { name: 'Ніндзя', near: '#2E3350', far: '#1E2238', torso: '#2E3350', head: () =>
      `<g><circle r="12" fill="#2E3350"/><rect x="-1" y="-4" width="13" height="6" rx="3" fill="#F2D0B0"/>
       <circle cx="7" cy="-1" r="1.6" fill="#1A1A1A"/><rect x="-13" y="-9" width="26" height="4" rx="2" fill="#FF4D5A"/>
       <path d="M-12 -7 q-8 2 -12 8 M-12 -7 q-6 -2 -11 -6" stroke="#FF4D5A" stroke-width="3" fill="none" stroke-linecap="round" class="flutter"/></g>` },
    robot: { name: 'Робот', near: '#9AA7C7', far: '#6B7699', torso: '#B8C3DF', head: () =>
      `<g><line x1="0" y1="-12" x2="0" y2="-19" stroke="#9AA7C7" stroke-width="2"/><circle cy="-20" r="2.6" fill="#3DDC97" class="blink"/>
       <rect x="-11" y="-11" width="22" height="22" rx="5" fill="#B8C3DF"/><rect x="0" y="-5" width="10" height="7" rx="2" fill="#18213F"/>
       <circle cx="6" cy="-1.5" r="1.8" fill="#3DDC97"/></g>` },
    cat: { name: 'Котик', near: '#F2A65A', far: '#C77F3A', torso: '#F2A65A', tail: '#F2A65A', head: () =>
      `<g><path d="M-9 -7 L-7 -18 L-1 -10 Z M3 -10 L9 -18 L10 -6 Z" fill="#F2A65A"/><circle r="12" fill="#F2A65A"/>
       <circle cx="5" cy="-2" r="1.8" fill="#2B1A0E"/><path d="M8 3 l3 1 M8 4 l3 3" stroke="#2B1A0E" stroke-width="1" stroke-linecap="round"/>
       <circle cx="10.5" cy="1.5" r="1.3" fill="#E66A7A"/></g>` },
    classic: { name: 'Класика', near: '#FFFFFF', far: '#B9C2E0', torso: '#FFFFFF', head: () =>
      `<g><circle r="11" fill="none" stroke="#FFFFFF" stroke-width="5"/><path d="M-12 -4 q2 -12 14 -9 q4 1 12 3" stroke="#3DDC97" stroke-width="5" fill="none" stroke-linecap="round"/></g>` },
  };

  const rad = (a) => a * Math.PI / 180;
  const down = (a) => [Math.sin(rad(a)), Math.cos(rad(a))];  // 0 = pointing down
  const add = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];

  function solve(p) {
    const hip = [0, 0];
    const up = [Math.sin(rad(p.t)), -Math.cos(rad(p.t))];
    const sh = add(hip, up, L.torso);
    const head = add(sh, up, L.neck + L.head);
    const e1 = add(sh, down(p.ua1), L.ua), h1 = add(e1, down(p.la1), L.la);
    const e2 = add(sh, down(p.ua2), L.ua), h2 = add(e2, down(p.la2), L.la);
    const k1 = add(hip, down(p.th1), L.th), f1 = add(k1, down(p.sh1), L.sh);
    const k2 = add(hip, down(p.th2), L.th), f2 = add(k2, down(p.sh2), L.sh);
    const pts = { hip, sh, head, e1, h1, e2, h2, k1, f1, k2, f2 };
    let maxY = -1e9;
    for (const k of ['hip', 'sh', 'e1', 'h1', 'e2', 'h2', 'k1', 'f1', 'k2', 'f2']) maxY = Math.max(maxY, pts[k][1]);
    maxY = Math.max(maxY, head[1] + L.head * 0.9);
    const ox = 100 + (p.dx || 0), oy = GROUND - maxY + (p.dy || 0);
    for (const k in pts) pts[k] = [pts[k][0] + ox, pts[k][1] + oy];
    pts.tilt = p.t;
    return pts;
  }

  function lerpPose(a, b, k) {
    const o = {};
    for (const key of KEYS) { const x = a[key] || 0, y = b[key] || 0; o[key] = x + (y - x) * k; }
    return o;
  }

  class Figure {
    constructor(svg) {
      this.svg = svg;
      this.skin = 'sunny';
      this.build();
      this.anim = null; this.t0 = performance.now();
      this.rest = true;
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }
    el(tag, attrs, parent) {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      (parent || this.svg).appendChild(e); return e;
    }
    build() {
      this.svg.innerHTML = '';
      this.svg.setAttribute('viewBox', '0 0 200 200');
      this.shadow = this.el('ellipse', { cx: 100, cy: GROUND + 3, rx: 30, ry: 4, fill: 'rgba(0,0,0,.22)' });
      this.el('line', { x1: 10, y1: GROUND + 1, x2: 190, y2: GROUND + 1, stroke: 'rgba(255,255,255,.15)', 'stroke-width': 1.5, 'stroke-linecap': 'round' });
      const S = SKINS[this.skin];
      const seg = (w, c, op) => this.el('polyline', { fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op || 1 });
      this.tail = S.tail ? this.el('path', { fill: 'none', stroke: S.tail, 'stroke-width': 5, 'stroke-linecap': 'round' }) : null;
      this.arm2 = seg(8, S.far, .9); this.leg2 = seg(10, S.far, .9);
      this.body = seg(15, S.torso);
      this.leg1 = seg(10, S.near); this.arm1 = seg(8, S.near);
      this.headG = this.el('g', {});
      this.headG.innerHTML = S.head();
    }
    setSkin(id) { if (SKINS[id]) { this.skin = id; this.build(); } }
    play(ex) { this.anim = ex; this.rest = !ex; this.t0 = performance.now(); }
    loop(now) {
      let pose;
      if (this.frozen) pose = this.frozen;
      else if (this.anim) {
        const per = this.anim.period * 1000;
        const ph = ((now - this.t0) % per) / per;
        const k = (1 - Math.cos(ph * Math.PI * 2)) / 2;
        pose = lerpPose(this.anim.a, this.anim.b, k);
      } else {
        // idle: gentle breathing with a little sway
        const s = Math.sin(now / 900);
        pose = lerpPose(window.PhysF.STAND, window.PhysF.STAND, 0);
        pose.ua1 = 6 + s * 3; pose.ua2 = -6 - s * 3; pose.t = s * 1.5; pose.dy = s * 0.8;
      }
      this.draw(solve(pose));
      requestAnimationFrame(this.loop);
    }
    draw(p) {
      const f = (a) => a[0].toFixed(1) + ',' + a[1].toFixed(1);
      this.body.setAttribute('points', f(p.hip) + ' ' + f(p.sh));
      this.arm1.setAttribute('points', f(p.sh) + ' ' + f(p.e1) + ' ' + f(p.h1));
      this.arm2.setAttribute('points', f(p.sh) + ' ' + f(p.e2) + ' ' + f(p.h2));
      this.leg1.setAttribute('points', f(p.hip) + ' ' + f(p.k1) + ' ' + f(p.f1));
      this.leg2.setAttribute('points', f(p.hip) + ' ' + f(p.k2) + ' ' + f(p.f2));
      this.headG.setAttribute('transform', `translate(${p.head[0].toFixed(1)},${p.head[1].toFixed(1)}) rotate(${(p.tilt * 0.35).toFixed(1)})`);
      if (this.tail) {
        const back = p.tilt > 30 ? -1 : -1;
        this.tail.setAttribute('d', `M${f(p.hip)} q${back * 14},-2 ${back * 16},-16`);
      }
      const cx = (p.hip[0] + p.sh[0]) / 2;
      this.shadow.setAttribute('cx', cx.toFixed(1));
      this.shadow.setAttribute('rx', (22 + Math.abs(p.sh[0] - p.hip[0]) * 0.8).toFixed(1));
    }
  }

  window.PhysF = window.PhysF || {};
  window.PhysF.Figure = Figure;
  window.PhysF.SKINS = SKINS;
})();
