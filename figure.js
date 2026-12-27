// PhysF — animated character. A small 3D skeleton projected to SVG, so every
// exercise can be shown from the angle where the movement reads best.
// World axes: x = where the character faces, y = up (0 = floor),
// z = viewer's right in the front view. Limb 1 is on the -z side, limb 2 on +z.
// Camera yaw: 0 = front view, 90 = side view (character faces right).
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const L = { torso: 44, shW: 12.5, hipW: 6.5, ua: 24, la: 22, hand: 6, th: 33, sh: 33, foot: 11, neck: 4, head: 13, shD: 2, shF: 0 };

  const SKINS = {
    sunny: { name: 'Сонечко', flesh: '#FFD36E', shirt: '#FF7A3C', pants: '#3B6FE0', shoes: '#FFFFFF', line: '#4A2412' },
    ninja: { name: 'Ніндзя', flesh: '#5A648F', shirt: '#5A648F', pants: '#48517A', shoes: '#FF4D5A', line: '#11152B', face: '#F2D0B0' },
    robot: { name: 'Робот', flesh: '#C3CDE6', shirt: '#7F8FBB', pants: '#5D6C98', shoes: '#3DDC97', line: '#18213F' },
    cat: { name: 'Котик', flesh: '#F7B16A', shirt: '#4FB8A8', pants: '#2F7F8F', shoes: '#FFE3C2', line: '#4A2A12' },
    classic: { name: 'Класика', flesh: '#FFFFFF', shirt: '#3DDC97', pants: '#4C5C94', shoes: '#FFFFFF', line: '#1B2547' },
  };

  // ---------- vectors ----------
  const rad = (a) => a * Math.PI / 180, sin = (a) => Math.sin(rad(a)), cos = (a) => Math.cos(rad(a));
  const mad = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k, p[2] + v[2] * k];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const mix2 = (a, ka, b, kb) => [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
  const norm = (a) => { const n = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
  // limb direction: a = swing forward (0 down, 90 forward, 180 up), s = lift out to the side
  const dir = (a, s, side) => [sin(a) * cos(s), -cos(a) * cos(s), side * sin(s)];

  function ik(root, target, l1, l2, bend) {
    let v = sub(target, root); let d = Math.hypot(v[0], v[1], v[2]);
    const n = norm(v); d = Math.min(l1 + l2 - 0.05, Math.max(Math.abs(l1 - l2) + 1, d));
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const b = norm(mad(bend, n, -dot(bend, n)));
    return [mad(mad(root, n, x), b, h), mad(root, n, d)];
  }

  // pose -> 3D joints
  function solve(p) {
    const up = [sin(p.t) * cos(p.r), cos(p.t) * cos(p.r), sin(p.r)];
    const fwd = [cos(p.t), -sin(p.t), 0];
    const zc = [-sin(p.t) * sin(p.r), -cos(p.t) * sin(p.r), cos(p.r)];
    const zs = mix2(zc, cos(p.w), fwd, sin(p.w)), chest = mix2(fwd, cos(p.w), zc, -sin(p.w));
    const zh = [0, -sin(p.hr), cos(p.hr)];
    const o = { hip: p.hip };
    o.sc = mad(p.hip, up, L.torso);
    o.mid = mad(mad(p.hip, up, L.torso * 0.5), fwd, -p.arch);
    o.belly = mad(mad(p.hip, up, L.torso * 0.36), fwd, 4 - p.arch * 0.45);
    const midZ = norm(mix2(zs, 0.5, zh, 0.5));
    for (const [i, side] of [[1, -1], [2, 1]]) {
      const S = mad(mad(mad(o.sc, zs, side * L.shW), up, p.shrug - L.shD), chest, p.shf + L.shF);
      const H = mad(p.hip, zh, side * L.hipW);
      o['s' + i] = S; o['p' + i] = H; o['m' + i] = mad(o.mid, midZ, side * p.waist);
      const a = p['a' + i], v = a.v; let e, h;
      if (a.m === 'ang') { e = mad(S, dir(v[0], v[1], side), L.ua); h = mad(e, dir(v[2], v[3], side), L.la); }
      else {
        let T = v.slice(0, 3), B = v.slice(3);
        if (a.m === 'body') { // relative to the chest: up, forward, sideways
          const w = (q) => mad(mix2(up, q[0], chest, q[1]), zs, q[2]);
          const c = w(T); T = [o.sc[0] + c[0], o.sc[1] + c[1], o.sc[2] + c[2]]; B = w(B);
        }
        [e, h] = ik(S, T, L.ua, L.la, B);
      }
      o['e' + i] = e; o['h' + i] = h;
      const hd = p['hand' + i];
      o['g' + i] = mad(h, hd ? dir(hd[0], hd[1], side) : norm(sub(h, e)), L.hand);
      const l = p['l' + i], q = l.v; let k, f;
      if (l.m === 'ang') { k = mad(H, dir(q[0], q[1], side), L.th); f = mad(k, dir(q[2], q[3], side), L.sh); }
      else [k, f] = ik(H, q.slice(0, 3), L.th, L.sh, q.slice(3));
      o['k' + i] = k; o['f' + i] = f;
      o['t' + i] = mad(f, dir(p['foot' + i][0], p['foot' + i][1], side), L.foot);
    }
    // head: roll, then nod, then turn
    const [hp, hy, hr] = p.head;
    let U = mix2(up, cos(hr), zc, sin(hr)), Z = mix2(zc, cos(hr), up, -sin(hr)), F = fwd;
    [U, F] = [mix2(U, cos(hp), F, sin(hp)), mix2(F, cos(hp), U, -sin(hp))];
    const nb = mad(o.sc, up, 3); o.nb = nb;
    o.head = mad(mad(mad(nb, up, L.neck), U, L.head - 1), fwd, p.chin);
    [F, Z] = [mix2(F, cos(hy), Z, sin(hy)), mix2(Z, cos(hy), F, -sin(hy))];
    o.hF = F; o.hU = U; o.hZ = Z;
    return o;
  }

  const lerp = (a, b, k) => {
    if (typeof a === 'number') return a + (b - a) * k;
    if (Array.isArray(a)) return a.map((x, i) => lerp(x, b[i], k));
    if (a && a.m) return { m: a.m, v: lerp(a.v, b.v, k) };
    return a;
  };
  const lerpAll = (a, b, k) => { const o = {}; for (const key in a) o[key] = lerp(a[key], b[key], k); return o; };

  // the same pose performed with the other side of the body
  function mirror(p) {
    const o = Object.assign({}, p);
    const fz = (a) => a.m === 'ang' ? a : { m: a.m, v: [a.v[0], a.v[1], -a.v[2], a.v[3], a.v[4], -a.v[5]] };
    o.a1 = fz(p.a2); o.a2 = fz(p.a1); o.l1 = fz(p.l2); o.l2 = fz(p.l1);
    o.foot1 = p.foot2; o.foot2 = p.foot1; o.hand1 = p.hand2; o.hand2 = p.hand1;
    o.hip = [p.hip[0], p.hip[1], -p.hip[2]]; o.r = -p.r; o.w = -p.w; o.hr = -p.hr;
    o.head = [p.head[0], -p.head[1], -p.head[2]];
    return o;
  }

  // ---------- timeline: frames [{p, d: seconds to get there, h: hold, c: caption, lin}] ----------
  const cycle = (ex) => ex.frames.reduce((s, f) => s + f.d + (f.h || 0), 0);
  function at(ex, sec) {
    const F = ex.frames; let t = sec % cycle(ex);
    // time 0 = already standing in frame 0, so the cycle runs: hold 0, move to 1, hold 1, ... move to 0
    for (let i = 0; i < F.length; i++) {
      const n = (i + 1) % F.length;
      if (t < (F[i].h || 0)) return { pose: F[i].p, i, k: 1, moving: false };
      t -= F[i].h || 0;
      if (t < F[n].d) { const x = t / F[n].d; return { pose: lerpAll(F[i].p, F[n].p, F[n].lin ? x : (1 - Math.cos(x * Math.PI)) / 2), i: n, from: i, k: x, moving: true }; }
      t -= F[n].d;
    }
    return { pose: F[0].p, i: 0, k: 1, moving: false };
  }

  // ---------- camera ----------
  function project(cam, p) {
    const u = p[0] * sin(cam.y) + p[2] * cos(cam.y), d = p[0] * cos(cam.y) - p[2] * sin(cam.y);
    return [u, -p[1] * cos(cam.e) + d * sin(cam.e), d];
  }
  const JOINTS = ['head', 's1', 's2', 'e1', 'e2', 'g1', 'g2', 'hip', 'k1', 'k2', 'f1', 'f2', 't1', 't2'];
  function fit(ex, yaw, mir, top) { // top = space kept free for the caption
    const v = ex.view, cam = { y: yaw === undefined ? v.y : yaw, e: v.e === undefined ? 10 : v.e };
    const T = cycle(ex); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const pt = (p, r) => { const q = project(cam, p); x0 = Math.min(x0, q[0] - r); x1 = Math.max(x1, q[0] + r); y0 = Math.min(y0, q[1] - r); y1 = Math.max(y1, q[1] + r); };
    for (let i = 0; i < 24; i++) {
      const p = at(ex, T * i / 24).pose, o = solve(mir ? mirror(p) : p);
      for (const j of JOINTS) pt(o[j], j === 'head' ? 18 : 7);
    }
    if (ex.wall) { pt([ex.wall, 120, 0], 3); pt([ex.wall, 0, 0], 3); }
    if (v.zoom) { const c = project(cam, v.at || [0, 122, 0]); return Object.assign(cam, { s: v.zoom, cx: c[0], gy: 100 + top * 0.4 - c[1] * v.zoom }); }
    const w = x1 - x0, h = y1 - y0, s = Math.min(1.3, 188 / w, (186 - top) / h);
    return Object.assign(cam, { s, cx: (x0 + x1) / 2, gy: Math.min(189, 118 + h * s / 2) - y1 * s });
  }

  // ---------- head (drawn as a ball with a face on it, so you see where it looks) ----------
  const n1 = (x) => x.toFixed(1);
  function headMarkup(skin, o) { // o: {F,U,Z} each [x, y, depth] in screen space
    const S = SKINS[skin], R = L.head, out = [];
    const P = (f, u, z) => [0, 1, 2].map(i => (o.F[i] * f + o.U[i] * u + o.Z[i] * z) * R);
    const tilt = Math.atan2(o.U[0], -o.U[1]) * 180 / Math.PI;
    const poly = (pts, attr) => `<polygon points="${pts.map(q => n1(q[0]) + ',' + n1(q[1])).join(' ')}" ${attr}/>`;
    const ln = `stroke="${S.line}" stroke-width="1.8" stroke-linejoin="round"`;
    if (skin === 'sunny') for (let a = 0; a < 360; a += 36) out.push(`<line x1="0" y1="${-R - 2.5}" x2="0" y2="${-R - 6.5}" stroke="#FFD36E" stroke-width="3.4" stroke-linecap="round" transform="rotate(${n1(a + tilt)})"/>`);
    if (skin === 'cat') for (const z of [-1, 1]) out.push(poly([P(0, 0.75, z * 0.85), P(0, 1.55, z * 0.8), P(0, 0.98, z * 0.15)], `fill="${S.flesh}" ${ln}`));
    if (skin === 'robot') { const a = P(0, 0.9, 0), b = P(0, 1.55, 0); out.push(`<line x1="${n1(a[0])}" y1="${n1(a[1])}" x2="${n1(b[0])}" y2="${n1(b[1])}" stroke="${S.flesh}" stroke-width="2.4"/><circle cx="${n1(b[0])}" cy="${n1(b[1])}" r="2.8" fill="#3DDC97" class="blink"/>`); }
    if (skin === 'ninja') { const a = P(-0.95, 0.35, 0), b = P(-1.7, 0.05, 0.35), c = P(-1.6, 0.6, -0.3); if (o.F[2] < 0.9) out.push(`<path d="M${n1(b[0])} ${n1(b[1])}L${n1(a[0])} ${n1(a[1])}L${n1(c[0])} ${n1(c[1])}" stroke="#FF4D5A" stroke-width="3.4" fill="none" stroke-linecap="round"/>`); }
    out.push(skin === 'robot'
      ? `<rect x="${-R}" y="${-R}" width="${2 * R}" height="${2 * R}" rx="6" fill="${S.flesh}" ${ln} transform="rotate(${n1(tilt)})"/>`
      : `<circle r="${R}" fill="${S.flesh}" ${ln}/>`);
    // band around the head: only the part facing us
    const band = (u0, u1, col, a0, a1) => {
      const top = [], bot = [];
      for (let a = a0; a <= a1; a += 12) { const f = cos(a), z = sin(a); const c0 = Math.sqrt(1 - u0 * u0), c1 = Math.sqrt(1 - u1 * u1);
        const A = P(f * c0, u0, z * c0), B = P(f * c1, u1, z * c1); if (A[2] > -0.5) { top.push(A); bot.unshift(B); } }
      if (top.length > 1) out.push(poly(top.concat(bot), `fill="${col}"`));
    };
    if (skin === 'ninja') { band(0.22, -0.32, S.face, -66, 66); band(0.55, 0.27, '#FF4D5A', -180, 180); }
    if (skin === 'robot') band(0.35, -0.3, '#18213F', -62, 62);
    if (skin === 'classic') band(0.66, 0.34, '#FF8A4C', -180, 180);
    const dotAt = (f, u, z, r, col) => { const q = P(f, u, z); if (q[2] > 1) { out.push(`<circle cx="${n1(q[0])}" cy="${n1(q[1])}" r="${r}" fill="${col}"/>`); } };
    const eye = skin === 'robot' ? '#3DDC97' : S.line;
    for (const z of [-1, 1]) {
      dotAt(0.9, 0.02, z * 0.38, skin === 'robot' ? 2.4 : 2, eye);
      if (skin === 'sunny' || skin === 'cat') dotAt(0.76, -0.3, z * 0.6, 2.3, 'rgba(255,110,80,.45)');
    }
    // a nose makes the direction of the face readable in profile
    { const q = P(1.02, -0.18, 0); if (skin !== 'ninja' && q[2] > -6) out.push(`<circle cx="${n1(q[0])}" cy="${n1(q[1])}" r="${skin === 'cat' ? 1.9 : 2.2}" fill="${skin === 'cat' ? '#E66A7A' : skin === 'robot' ? '#7F8FBB' : S.flesh}" stroke="${S.line}" stroke-width="1"/>`); }
    if (skin !== 'ninja') { const m = [[0.8, -0.44, -0.34], [0.82, -0.54, -0.2], [0.82, -0.58, 0], [0.82, -0.54, 0.2], [0.8, -0.44, 0.34]].map(q => P(...q)); const vis = m.filter(q => q[2] > 0);
      if (vis.length > 1) out.push(`<polyline points="${vis.map(q => n1(q[0]) + ',' + n1(q[1])).join(' ')}" fill="none" stroke="${S.line}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`); }
    return out.join('');
  }
  const headIcon = (id) => headMarkup(id, { F: [0.3, 0.1, 0.95], U: [0, -1, 0.1], Z: [0.95, 0, -0.3] });

  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), t = [15, 20, 50];
    return '#' + [16, 8, 0].map((s, i) => Math.round(((n >> s) & 255) * (1 - k) + t[i] * k).toString(16).padStart(2, '0')).join(''); };

  // body of the realistic 3D character (human.js): broader shoulders, hands and feet where a person has them
  const useHumanBody = () => Object.assign(L, { torso: 42, shW: 15.9, hipW: 8.7, ua: 23, la: 21.5, neck: 2, head: 11, shD: 3, shF: 1.5 });

  let uid = 0;
  class Figure {
    constructor(svg, top) {
      this.top = top || 0;
      this.svg = svg; this.skin = 'sunny'; this.id = 'pf' + (++uid);
      this.screen = svg.closest('.screen');
      this.onCaption = null; this.cap = null;
      this.build(); this.play(null);
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }
    el(tag, attrs, parent) {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      (parent || this.svg).appendChild(e); return e;
    }
    build() {
      const S = SKINS[this.skin]; this.svg.innerHTML = '';
      this.svg.setAttribute('viewBox', '0 0 200 200');
      const defs = this.el('defs', {});
      defs.innerHTML = `<radialGradient id="${this.id}g"><stop offset="0" stop-color="#FFE14D" stop-opacity=".95"/><stop offset=".5" stop-color="#FF5A3C" stop-opacity=".6"/><stop offset="1" stop-color="#FF5A3C" stop-opacity="0"/></radialGradient>`;
      this.floor = this.el('ellipse', { fill: 'rgba(255,255,255,.07)' });
      this.mat = this.el('polygon', { fill: 'rgba(138,155,214,.38)', stroke: 'rgba(255,255,255,.35)', 'stroke-width': 1.5, 'stroke-linejoin': 'round' });
      this.wall = this.el('polygon', { fill: 'rgba(255,255,255,.16)', stroke: 'rgba(255,255,255,.55)', 'stroke-width': 2.5, 'stroke-linejoin': 'round' });
      this.shadow = this.el('ellipse', { fill: 'rgba(0,0,0,.28)' });
      this.bodyG = this.el('g', {});
      const line = (g, w, c) => this.el('polyline', { fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
      this.parts = {};
      const torso = this.parts.torso = { g: this.el('g', {}, this.bodyG) };
      torso.neck0 = line(torso.g, 11, S.line); torso.neck = line(torso.g, 8, S.flesh);
      torso.tail = this.skin === 'cat' ? line(torso.g, 5, S.flesh) : null;
      const pg = (w, c, f) => this.el('path', { fill: f, stroke: c, 'stroke-width': w, 'stroke-linejoin': 'round' }, torso.g);
      torso.o = pg(17.5, S.line, S.line); torso.c = pg(14, S.shirt, S.shirt);
      torso.pel0 = null; torso.pel = line(torso.g, 14, S.pants);
      torso.glow = this.el('circle', { r: 15, fill: `url(#${this.id}g)` }, torso.g);
      for (const i of [1, 2]) {
        const leg = this.parts['leg' + i] = { g: this.el('g', {}, this.bodyG), i };
        leg.o = line(leg.g, 14.5, S.line); leg.o2 = line(leg.g, 12.5, S.line);
        leg.foot = line(leg.g, 7.5, S.shoes); leg.low = line(leg.g, 9, S.flesh); leg.up = line(leg.g, 11, S.flesh); leg.cl = line(leg.g, 12, S.pants);
        const arm = this.parts['arm' + i] = { g: this.el('g', {}, this.bodyG), i };
        arm.o = line(arm.g, 11.5, S.line);
        arm.hand = line(arm.g, 9, S.flesh); arm.low = line(arm.g, 8, S.flesh); arm.up = line(arm.g, 8.5, S.flesh); arm.cl = line(arm.g, 9.5, S.shirt);
      }
      this.parts.head = { g: this.el('g', {}, this.bodyG) };
      this.headKey = ''; this.order = ''; this.shadeKey = '';
      this.arrows = [0, 1].map(() => {
        const g = this.el('g', { opacity: 0 });
        const mk = (w, c) => this.el('path', { fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
        return { g, o: mk(6, 'rgba(255,255,255,.9)'), c: mk(3, '#E4500F') };
      });
    }
    setSkin(id) { if (SKINS[id]) { this.skin = id; this.build(); } }
    // ex = null -> relaxed standing
    play(ex, opt) {
      const next = ex || window.PhysF.IDLE;
      if (this.pts) { this.fromPts = this.pts; this.fromCam = this.curCam; this.blend = performance.now(); }
      this.ex = next; this.idle = !ex; this.mir = !!(opt && opt.mirror); this.yaw = undefined;
      this.cam = fit(next, undefined, this.mir, this.top); this.t0 = performance.now(); this.arrowKey = '';
    }
    setMirror(m) { if (this.mir !== m) { const ex = this.idle ? null : this.ex; this.play(ex, { mirror: m }); } }
    // look at the same movement from the other side: side view <-> front view
    turn() {
      const def = this.ex.view.y, alt = Math.abs(def) >= 45 ? 15 : 80;
      this.yaw = this.yaw === undefined ? alt : undefined;
      this.fromCam = this.curCam; this.fromPts = this.pts; this.blend = performance.now();
      this.cam = fit(this.ex, this.yaw, this.mir, this.top); this.arrowKey = '';
    }
    loop(now) {
      requestAnimationFrame(this.loop);
      if (this.screen && !this.screen.classList.contains('active')) return;
      this.render(Math.max(0, (now - this.t0) / 1000), now);
    }
    render(sec, now) {
      const st = at(this.ex, sec);
      let o = solve(this.mir ? mirror(st.pose) : st.pose), cam = this.cam;
      const b = this.blend ? Math.min(1, (now - this.blend) / 500) : 1;
      if (b < 1) { const e = (1 - Math.cos(b * Math.PI)) / 2; o = lerpAll(this.fromPts, o, e); cam = lerpAll(this.fromCam, cam, e); } else this.blend = 0;
      this.pts = o; this.curCam = cam;
      this.draw(o, cam, sec); this.drawArrows(st, cam, b);
      const cap = this.idle ? '' : (this.ex.frames[st.i].c || '');
      if (cap !== this.cap) { this.cap = cap; if (this.onCaption) this.onCaption(cap); }
    }
    draw(o, cam, sec) {
      const q = {}, scr = (p) => { const a = project(cam, p); return [100 + (a[0] - cam.cx) * cam.s, cam.gy + a[1] * cam.s, a[2]]; };
      for (const k in o) if (!/^h[FUZ]$/.test(k)) q[k] = scr(o[k]);
      const f = (a) => n1(a[0]) + ',' + n1(a[1]), set = (e, ...a) => e.setAttribute('points', a.map(f).join(' '));
      const mid = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      const S = SKINS[this.skin], T = this.parts.torso;
      if (this.sw !== cam.s) { this.sw = cam.s; this.bodyG.querySelectorAll('[stroke-width]').forEach(e => { if (!e.closest('.hd')) { e._w = e._w || +e.getAttribute('stroke-width'); e.setAttribute('stroke-width', (e._w * cam.s).toFixed(2)); } }); }
      // torso
      const dT = `M${f(q.p1)}Q${f(q.m1)} ${f(q.s1)}L${f(q.s2)}Q${f(q.m2)} ${f(q.p2)}Z`;
      T.o.setAttribute('d', dT); T.c.setAttribute('d', dT);
      set(T.pel, q.p1, q.p2); set(T.neck0, q.nb, q.head); set(T.neck, q.nb, q.head);
      if (T.tail) { const h = o.hip; set(T.tail, scr(h), scr([h[0] - 12, h[1] + 1, h[2]]), scr([h[0] - 17, h[1] + 11 + Math.sin(sec * 3) * 2, h[2] + Math.sin(sec * 2) * 4])); }
      const hl = this.ex.hl === 'belly';
      T.glow.setAttribute('opacity', hl ? (0.65 + 0.35 * Math.sin(sec * 3)).toFixed(2) : 0);
      if (hl) { T.glow.setAttribute('cx', n1(q.belly[0])); T.glow.setAttribute('cy', n1(q.belly[1])); T.glow.setAttribute('r', n1(13 * cam.s)); }
      for (const i of [1, 2]) {
        const g = this.parts['leg' + i], a = this.parts['arm' + i];
        set(g.o, q['p' + i], q['k' + i]); set(g.o2, q['k' + i], q['f' + i], q['t' + i]);
        set(g.up, q['p' + i], q['k' + i]); set(g.low, q['k' + i], q['f' + i]); set(g.foot, q['f' + i], q['t' + i]); set(g.cl, q['p' + i], mid(q['p' + i], q['k' + i], 0.62));
        set(a.o, q['s' + i], q['e' + i], q['h' + i], q['g' + i]);
        set(a.up, q['s' + i], q['e' + i]); set(a.low, q['e' + i], q['h' + i]); set(a.hand, mid(q['h' + i], q['g' + i], 0.5), q['g' + i]); set(a.cl, q['s' + i], mid(q['s' + i], q['e' + i], 0.55));
      }
      // head
      const B = (v) => { const a = project(cam, v); return [a[0], a[1], a[2]]; };
      const h = { F: B(o.hF), U: B(o.hU), Z: B(o.hZ) }, key = [h.F, h.U, h.Z].map(v => v.map(x => x.toFixed(2)).join()).join('|');
      const H = this.parts.head.g; H.setAttribute('class', 'hd');
      if (key !== this.headKey) { this.headKey = key; H.innerHTML = headMarkup(this.skin, h); }
      H.setAttribute('transform', `translate(${f(q.head)}) scale(${cam.s.toFixed(3)})`);
      // who is in front of whom
      const z = { torso: (q.hip[2] + q.sc[2]) / 2 }; z.head = Math.max(q.head[2] + 3, z.torso + 1);
      for (const i of [1, 2]) {
        z['leg' + i] = (q['p' + i][2] + q['k' + i][2] * 2 + q['f' + i][2]) / 4 - 1;
        z['arm' + i] = (q['s' + i][2] + q['e' + i][2] + q['h' + i][2] * 2) / 4 + 2;
      }
      const names = Object.keys(z).sort((a, b) => z[a] - z[b]), ord = names.join();
      if (ord !== this.order) { this.order = ord; names.forEach(n => this.bodyG.appendChild(this.parts[n].g)); }
      // the far arm and leg are darker, so left and right never merge
      const far = q.s1[2] < q.s2[2] ? 1 : 2, k = Math.min(0.34, Math.abs(q.s1[2] - q.s2[2]) / 25 * 0.34), sk = far + k.toFixed(2);
      if (sk !== this.shadeKey) {
        this.shadeKey = sk;
        for (const i of [1, 2]) { const c = (x) => i === far ? shade(x, k) : x, g = this.parts['leg' + i], a = this.parts['arm' + i];
          for (const [e, x] of [[g.up, S.flesh], [g.low, S.flesh], [g.foot, S.shoes], [g.cl, S.pants], [a.up, S.flesh], [a.low, S.flesh], [a.hand, S.flesh], [a.cl, S.shirt]]) e.setAttribute('stroke', c(x)); }
      }
      // floor, shadow, towel, wall
      let x0 = 1e9, x1 = -1e9; for (const j of JOINTS) { x0 = Math.min(x0, q[j][0]); x1 = Math.max(x1, q[j][0]); }
      const fl = [100, cam.gy], zoom = !!this.ex.view.zoom;
      const E = (e, cx, cy, rx, ry) => { e.setAttribute('cx', n1(cx)); e.setAttribute('cy', n1(cy)); e.setAttribute('rx', n1(rx)); e.setAttribute('ry', n1(ry)); };
      E(this.floor, 100, fl[1], 92, 92 * Math.max(0.1, sin(cam.e))); this.floor.style.display = this.shadow.style.display = zoom ? 'none' : '';
      E(this.shadow, (x0 + x1) / 2 * 0.4 + q.hip[0] * 0.6, scr([o.hip[0], 0, o.hip[2]])[1], Math.max(16, (x1 - x0) * 0.42), 4.5);
      const quad = (e, on, pts) => { e.style.display = on ? '' : 'none'; if (on) set(e, ...pts.map(scr)); };
      const m = this.ex.mat; quad(this.mat, m, m && (m.z ? [[-20, 0, m.x0], [24, 0, m.x0], [24, 0, m.x1], [-20, 0, m.x1]].map(p => this.mir ? [p[0], 0, -p[2]] : p) : [[m.x0, 0, -26], [m.x1, 0, -26], [m.x1, 0, 26], [m.x0, 0, 26]]));
      const w = this.ex.wall; quad(this.wall, w, w && [[w, 0, -34], [w, 142, -34], [w, 142, 34], [w, 0, 34]]);
    }
    // green arrow: where the hand / foot / head goes in this phase
    drawArrows(st, cam, b) {
      const tr = this.ex.track || [], show = st.moving && st.k < 0.97 && b >= 1 && !this.idle;
      const key = show ? st.from + '>' + st.i : '';
      if (key !== this.arrowKey) {
        this.arrowKey = key;
        this.arrows.forEach((a, n) => {
          a.g.setAttribute('opacity', 0); if (!show || !tr[n]) return;
          let j = tr[n]; const F = this.ex.frames, pts = [];
          if (this.mir) j = j.replace(/[12]/, c => c === '1' ? '2' : '1');
          for (let i = 0; i <= 14; i++) {
            const p = lerpAll(F[st.from].p, F[st.i].p, i / 14), o = solve(this.mir ? mirror(p) : p);
            const w = j === 'nose' ? mad(o.head, o.hF, L.head + 5) : j === 'crown' ? mad(o.head, o.hU, L.head + 9) : o[j];
            const c = project(cam, w); pts.push([100 + (c[0] - cam.cx) * cam.s, cam.gy + c[1] * cam.s]);
          }
          let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          if (len < 11) return;
          const e = pts[14], s = pts[11], an = Math.atan2(e[1] - s[1], e[0] - s[0]), hd = (d) => n1(e[0] - 8 * Math.cos(an + d)) + ' ' + n1(e[1] - 8 * Math.sin(an + d));
          const d = 'M' + pts.map(p => n1(p[0]) + ' ' + n1(p[1])).join('L') + `M${hd(0.6)}L${n1(e[0])} ${n1(e[1])}L${hd(-0.6)}`;
          a.o.setAttribute('d', d); a.c.setAttribute('d', d); a.g.setAttribute('opacity', 0.9);
        });
      }
    }
  }

  window.PhysF = Object.assign(window.PhysF || {}, { Figure, SKINS, headIcon, mirrorPose: mirror, cycle, solvePose: solve, poseAt: at, projectPoint: project, fitCamera: fit, useHumanBody });
})();
