// PhysF — the realistic 3D character. Draws a skinned human mesh (human.bin, built from the
// CC0 MakeHuman base mesh by tools/build_human.py) with plain WebGL2, no libraries.
// It moves by the same poses as the flat figure: figure.js solves the joints, this file turns
// them into bone matrices. If WebGL2 or the model is missing, the flat figure stays in use.
(function () {
  const PF = window.PhysF;

  // one person (Філіп), different clothes
  const ME = { skin: '#BC8E76', hair: '#2A2624', beard: '#2D2521', brow: '#2A1F1A', iris: '#4B5557', lip: '#94605B' };
  const LOOKS = {
    coach: { name: 'Графіт', shirt: '#363A40', shorts: '#1E2024', shoe: '#1A1B1E', sole: '#D9DADC', sock: '#17181A', trim: '#FF7A3C' },
    dawn: { name: 'Олива', shirt: '#3F4D3C', shorts: '#23262A', shoe: '#24262A', sole: '#D9D6CC', sock: '#1C1E20', trim: '#C9B98A' },
    mint: { name: 'Синій', shirt: '#28405E', shorts: '#1B212B', shoe: '#D5D8DB', sole: '#F0F0EE', sock: '#D5D8DB', trim: '#8FB2D8' },
    snow: { name: 'Білий', shirt: '#C9CBCD', shorts: '#2B2F36', shoe: '#C9CBCD', sole: '#F0F0EE', sock: '#C9CBCD', trim: '#4A5C94' },
    night: { name: 'Бордо', shirt: '#5E2A2E', shorts: '#1D1D20', shoe: '#1A1A1C', sole: '#C9C9C9', sock: '#1A1A1C', trim: '#D8A0A0' },
  };
  for (const k in LOOKS) Object.assign(LOOKS[k], ME);

  // ---------- small maths ----------
  const V = (x, y, z) => [x, y, z];
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const perp = (v, n) => add(v, n, -dot(v, n));
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // 3x3 matrices as three columns
  const mv = (m, v) => [m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2], m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2], m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]];
  const tr = (m) => [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]];
  const mm = (a, b) => [mv(a, b[0]), mv(a, b[1]), mv(a, b[2])];
  const frame = (axis, second) => { const a = norm(axis), s = norm(perp(second, a)); return [a, s, cross(a, s)]; };
  const spin = (axis, ang) => { // rotation about a unit axis
    const c = Math.cos(ang), s = Math.sin(ang);
    return [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)].map(v => add(add([v[0] * c, v[1] * c, v[2] * c], cross(axis, v), s), axis, dot(axis, v) * (1 - c)));
  };
  const arc = (a, b) => { // shortest rotation from a to b (unit vectors)
    const c = cross(a, b), s = len(c), d = dot(a, b);
    if (s < 1e-5) return d > 0 ? spin(V(0, 1, 0), 0) : spin(norm(perp(Math.abs(a[1]) < 0.9 ? V(0, 1, 0) : V(0, 0, 1), a)), Math.PI);
    return spin(norm(c), Math.atan2(s, d));
  };
  const angle = (from, to, axis) => Math.atan2(dot(cross(from, to), axis), dot(from, to));

  // ---------- model ----------
  let MODEL = null, FAILED = typeof WebGL2RenderingContext === 'undefined', waiting = [];
  function parse(buf) {
    const n = new DataView(buf).getUint32(4, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n)));
    let o = 8 + n; const take = (C, count) => { const a = new C(buf, o, count); o += count * C.BYTES_PER_ELEMENT; o = (o + 3) & ~3; return a; };
    const m = { head: h, pos: take(Int16Array, h.n * 3), bi: take(Uint8Array, h.n * 4), bw: take(Uint8Array, h.n * 4), ms: take(Uint8Array, h.n * 2), idx: take(Uint16Array, h.t * 3) };
    m.xyz = Float32Array.from(m.pos, v => v / h.q);
    const N = m.nor = new Float32Array(h.n * 3), P = m.xyz, I = m.idx;
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
      const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], k = cross(u, v);
      for (const q of [a, b, c]) { N[q] += k[0]; N[q + 1] += k[1]; N[q + 2] += k[2]; }
    }
    for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
    restPose(m); return m;
  }
  function load() {
    fetch('human.bin').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then(b => { MODEL = parse(b); PF.useHumanBody(); waiting.forEach(f => f()); waiting = []; }).catch(() => { FAILED = true; document.querySelectorAll('svg.fig').forEach(s => { s.style.visibility = ''; }); });
  }

  // ---------- skeleton ----------
  const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
  const flexOf = (upper, lower) => perp(lower, upper); // which way the lower part of a limb folds
  function restPose(m) {
    const J = m.head.joints, R = m.rest = { J };
    for (const s of [1, 2]) {
      const ua = norm(sub(J['e' + s], J['s' + s])), la = norm(sub(J['h' + s], J['e' + s]));
      const ha = norm(sub(J['kn' + s], J['h' + s]));
      let palm = cross(sub(J['i' + s], J['h' + s]), sub(J['q' + s], J['h' + s])); if (s === 1) palm = [-palm[0], -palm[1], -palm[2]];
      const th = norm(sub(J['k' + s], J['p' + s])), sh = norm(sub(J['f' + s], J['k' + s]));
      R[s] = { ua, la, ha, palm: norm(perp(palm, ha)), th, sh, uaFlex: norm(flexOf(ua, la)), laT: arc(ua, la), shT: arc(th, sh),
        clav: norm(sub(J['s' + s], J['cl' + s])) };
    }
  }

  const HEAD = new Set(['neckPress', 'neckSide', 'neckHand', 'neckTurnPress', 'neckDiagHand']); // palms lie on the head
  const FIST = new Set(['punches', 'uppercut', 'hook', 'curl', 'kickback', 'airPress', 'reverseFly', 'pronePull', 'standRow', 'latPull', 'hingeRow',
    'chinPress', 'punchUp', 'speedBag', 'palmPull', 'overTriceps', 'hingeWide', 'frontKick']);
  // joints (from figure.js) -> list of {R, from, to, k, axis}: rotate about rest point `from`, put it at `to`, stretch k along axis
  function pose(m, o, ex) {
    const J = m.rest.J, B = {}, up = norm(sub(o.sc, o.hip));
    const zs = norm(sub(o.s2, o.s1)), zh = norm(sub(o.p2, o.p1));
    const body = (u, z) => { const U = norm(u), Zz = norm(perp(z, U)); return [cross(U, Zz), U, Zz]; };
    const lowUp = norm(sub(o.mid, o.hip)), topUp = norm(sub(o.sc, o.mid));
    const pel = body(mix(up, lowUp, 0.75), zh), chest = body(mix(up, topUp, 0.75), zs), abd = body(up, mix(zh, zs, 0.5));
    const put = (name, R, from, to, axis, k) => { B[name] = { R, from, to, axis, k }; };
    put('pelvis', pel, V(0, 0, 0), o.hip);
    const chestTo = add(add(add(o.sc, up, -3), chest[0], 1.5), up, 0);
    put('chest', chest, J.sc, chestTo);
    put('abd', abd, J.mid, add(o.mid, chest[0], 0.75));
    const inChest = (p) => add(mv(chest, sub(p, J.sc)), chestTo, 1);
    // head and neck
    const hd = [o.hF, o.hU, o.hZ], nk = body(mix(chest[1], o.hU, 0.5), mix(chest[2], o.hZ, 0.45));
    const chin = dot(sub(o.head, add(add(o.nb, up, 2), o.hU, 10)), chest[0]);
    const nb = add(inChest(J.neck), chest[0], chin * 0.25);
    put('neck', nk, J.neck, nb);
    put('head', hd, J.head, add(add(mv(nk, sub(J.head, J.neck)), nb, 1), chest[0], chin * 0.55));
    const headC = add(o.nb, o.hU, 14);
    for (const s of [1, 2]) {
      const side = s === 1 ? -1 : 1, r = m.rest[s], S = o['s' + s], E = o['e' + s], H = o['h' + s];
      const uaD = norm(sub(E, S)), laD = norm(sub(H, E));
      // the collarbone rises when the arm goes above the shoulder
      const rise = smooth(-0.1, 1, dot(uaD, chest[1]));
      const Sv = add(add(S, chest[1], rise * 4.2), chest[2], -side * rise * 3.4);
      const c0 = inChest(J['cl' + s]);
      put('clav' + s, mm(arc(mv(chest, r.clav), norm(sub(Sv, c0))), chest), J['s' + s], Sv);
      const uD = norm(sub(E, Sv)), uk = len(sub(E, Sv)) / len(sub(J['e' + s], J['s' + s]));
      const swing = mm(arc(mv(chest, r.ua), uD), chest);
      const flex = flexOf(uD, laD), bend = smooth(0.12, 0.6, len(flex));
      let tw = len(flex) > 1e-3 ? angle(mv(swing, r.uaFlex), norm(flex), uD) : 0;
      if (tw * side > 2.4) tw -= side * 2 * Math.PI; // unwrap the way a shoulder can turn
      tw *= bend;
      const uaB = mm(spin(uD, tw), swing);
      put('uaA' + s, mm(spin(uD, tw * 0.25), swing), J['s' + s], Sv, r.ua, uk); put('uaB' + s, uaB, J['s' + s], Sv, r.ua, uk);
      // forearm: carry on from the elbow, then turn towards the palm
      const lk = len(sub(H, E)) / len(sub(J['h' + s], J['e' + s]));
      const restUp = mv(uaB, r.la), laR = mm(arc(restUp, laD), uaB);
      const gD = norm(sub(o['g' + s], H)), handSet = ex.handSet;
      let palm;
      const lat = chest[2], medial = V(-side * lat[0], -side * lat[1], -side * lat[2]);
      const toHead = sub(headC, H), t = Math.max(0, Math.min(42, dot(sub(H, o.hip), up))), toBody = sub(add(o.hip, up, t), H);
      if (handSet) { // a hand laid on the floor, a wall or bent at the wrist: palm down in front, forward overhead
        const w = Math.pow(Math.abs(dot(laD, lat)), 3), n0 = mix(cross(laD, lat), V(0, -1, 0), w);
        palm = HEAD.has(ex.id) ? norm(toHead) : mv(arc(laD, gD), norm(perp(n0, laD)));
      } else {
        const w = Math.pow(dot(gD, lat), 2);
        palm = mix(medial, mix(V(0, -1, 0), V(-chest[1][0], -chest[1][1], -chest[1][2]), 0.5), w);
        const nh = 1 - smooth(13, 20, len(toHead)), nb2 = (1 - smooth(15, 24, len(toBody))) * smooth(0.25, 0.7, len(flex));
        palm = mix(palm, norm(toBody), nb2); palm = mix(palm, norm(toHead), nh);
      }
      palm = norm(perp(palm, gD));
      const hand = mm(frame(gD, palm), tr(frame(r.ha, r.palm)));
      const back = mv(arc(gD, laD), palm), have = mv(laR, norm(perp(r.palm, r.la)));
      const pt = angle(norm(perp(have, laD)), norm(perp(back, laD)), laD);
      put('laA' + s, mm(spin(laD, pt * 0.2), laR), J['e' + s], E, r.la, lk);
      put('laB' + s, mm(spin(laD, pt * 0.8), laR), J['e' + s], E, r.la, lk);
      put('hand' + s, hand, J['h' + s], H);
      // fingers
      const fist = FIST.has(ex.id), c1 = fist ? 1.45 : handSet ? -0.1 : 0.28, c2 = fist ? 1.75 : handSet ? -0.12 : 0.35;
      const hx = norm(cross(gD, palm)), at = (p) => add(mv(hand, sub(p, J['h' + s])), H, 1);
      const f1 = mm(spin(hx, c1), hand), kn = at(J['kn' + s]);
      put('fp' + s, f1, J['kn' + s], kn);
      put('fd' + s, mm(spin(hx, c2), f1), J['kd' + s], add(mv(f1, sub(J['kd' + s], J['kn' + s])), kn, 1));
      put('thumb' + s, mm(spin(gD, (fist ? 0.75 : 0) * -side), hand), J['th' + s], at(J['th' + s]));
      // leg
      const Pp = o['p' + s], K = o['k' + s], Fo = o['f' + s], thD = norm(sub(K, Pp)), shD = norm(sub(Fo, K));
      const sw = mm(arc(mv(pel, r.th), thD), pel), kf = flexOf(thD, shD), kb = smooth(0.1, 0.5, len(kf));
      const kt = (len(kf) > 1e-3 ? angle(norm(perp(mv(sw, V(-1, 0, 0)), thD)), norm(kf), thD) : 0) * kb;
      const thB = mm(spin(thD, kt), sw);
      put('thA' + s, mm(spin(thD, kt * 0.35), sw), J['p' + s], Pp, r.th, len(sub(K, Pp)) / 33); put('thB' + s, thB, J['p' + s], Pp, r.th, len(sub(K, Pp)) / 33);
      const shin = mm(arc(mv(thB, r.sh), shD), thB);
      put('sh' + s, shin, J['k' + s], K, r.sh, len(sub(Fo, K)) / 33);
      const fD = norm(sub(o['t' + s], Fo)), fu0 = perp([-shD[0], -shD[1], -shD[2]], fD);
      const fU = norm(mix(perp(mv(shin, X), fD), fu0, smooth(0.15, 0.5, len(fu0))));
      const foot = [fD, norm(perp(fU, fD)), null]; foot[2] = cross(foot[0], foot[1]);
      put('foot' + s, foot, J['f' + s], Fo);
      // toes stay on the floor when the heel is up
      const ball = add(mv(foot, sub(J['ball' + s], J['f' + s])), Fo, 1);
      const down = Math.asin(Math.max(-1, Math.min(1, -fD[1]))), near = 1 - smooth(4, 8, ball[1]);
      const bendT = foot[1][1] > -0.2 && down > 0 ? Math.min(1.35, down) * near : 0;
      put('toe' + s, mm(spin(foot[2], bendT), foot), J['ball' + s], ball);
    }
    return B;
  }
  function pack(m, B, out) { // 3x4 rows for the shader
    m.head.bones.forEach((name, i) => {
      const b = B[name]; let R = b.R;
      if (b.axis && Math.abs(b.k - 1) > 1e-3) { const a = b.axis, k = b.k - 1, St = [0, 1, 2].map(j => [0, 1, 2].map(q => (j === q ? 1 : 0) + k * a[j] * a[q])); R = mm(R, St); }
      const t = sub(b.to, mv(R, b.from));
      for (let r = 0; r < 3; r++) { const q = i * 12 + r * 4; out[q] = R[0][r]; out[q + 1] = R[1][r]; out[q + 2] = R[2][r]; out[q + 3] = t[r]; }
    });
    return out;
  }

  // ---------- working muscles: how much each point of the body belongs to a muscle group ----------
  function heat(m, groups) {
    const out = new Uint8Array(m.head.n), P = m.xyz, N = m.nor, B = m.head.bones, J = m.rest.J, on = new Set(groups);
    if (!groups.length) return out;
    const bump = (x, a, b, c, d) => smooth(a, b, x) * (1 - smooth(c, d, x));
    for (let i = 0; i < m.head.n; i++) {
      const mat = m.ms[i * 2]; if (mat > 2 && mat !== 6) continue;
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], az = Math.abs(z), nx = N[i * 3], s = z < 0 ? 1 : 2;
      let w = {}; for (let k = 0; k < 4; k++) { const b = B[m.bi[i * 4 + k]].replace(/[12]$/, ''); w[b] = (w[b] || 0) + m.bw[i * 4 + k] / 255; }
      const core = (w.pelvis || 0) + (w.abd || 0) + (w.chest || 0) + (w.clav || 0), ua = (w.uaA || 0) + (w.uaB || 0), th = (w.thA || 0) + (w.thB || 0);
      const front = smooth(-0.1, 0.45, nx), rear = smooth(-0.1, 0.45, -nx), a = J['s' + s], e = J['e' + s];
      const tu = ((x - a[0]) * (e[0] - a[0]) + (y - a[1]) * (e[1] - a[1]) + (z - a[2]) * (e[2] - a[2])) / 529;
      let v = 0; const g = (k, q) => { if (on.has(k)) v = Math.max(v, q); };
      g('abs', core * front * bump(y, -1, 4, 21, 26) * (1 - smooth(6, 10, az)));
      g('side', core * bump(y, 2, 6, 20, 26) * smooth(6, 9.5, az));
      g('back', core * rear * bump(y, 6, 14, 40, 47));
      g('chest', core * front * bump(y, 23, 28, 37, 41) * (1 - smooth(13, 17, az)));
      g('shoulders', Math.max((w.clav || 0) + ua, 0) * (1 - smooth(0.3, 0.5, tu)) * smooth(9, 14, az) * smooth(30, 34, y));
      g('arms', ua * bump(tu, 0.3, 0.45, 0.9, 1.05));
      g('hands', (w.laA || 0) + (w.laB || 0) * 0.8);
      g('legs', Math.max(th * bump(-y, 2, 8, 27, 33), (w.sh || 0) * rear * bump(-y, 34, 40, 50, 58), (w.pelvis || 0) * rear * bump(y, -9, -4, 5, 10)));
      g('neck', (w.neck || 0));
      out[i] = Math.round(Math.min(1, v) * 255);
    }
    return out;
  }

  // ---------- WebGL ----------
  const SKIN = `
  uniform vec4 uB[99];
  void skin(vec3 p0, vec3 n0, uvec4 b4, vec4 w4, out vec3 q, out vec3 n){ vec4 p=vec4(p0,1.); q=vec3(0.); n=vec3(0.);
    for(int k=0;k<4;k++){ int b=int(b4[k])*3; float w=w4[k];
      q+=w*vec3(dot(uB[b],p),dot(uB[b+1],p),dot(uB[b+2],p)); n+=w*vec3(dot(uB[b].xyz,n0),dot(uB[b+1].xyz,n0),dot(uB[b+2].xyz,n0)); } }`;
  // shadows: one depth picture from the lamp, used both on the body and on the floor
  const SHADOW = `
  uniform mat4 uL; uniform highp sampler2DShadow uMap;
  float lit(vec3 w, float r, float bias){ vec3 c=(uL*vec4(w,1.)).xyz*.5+.5; float a=6.283*fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5), s=0.;
    for(int i=0;i<10;i++){ float t=a+float(i)*2.4, k=sqrt((float(i)+.5)/10.)*r; s+=texture(uMap,vec3(c.xy+vec2(cos(t),sin(t))*k,c.z-bias)); } return s/10.; }`;
  const VS0 = `#version 300 es
  precision highp float; precision highp int;
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in uvec4 aB; layout(location=3) in vec4 aW; uniform mat4 uL;` + SKIN + `
  void main(){ vec3 q,n; skin(aP,aN,aB,aW,q,n); gl_Position=uL*vec4(q,1.); }`;
  const FS0 = `#version 300 es
  precision mediump float; void main(){}`;
  const VS = `#version 300 es
  precision highp float; precision highp int;
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in uvec4 aB; layout(location=3) in vec4 aW; layout(location=4) in uvec2 aM; layout(location=5) in float aH;
  uniform vec4 uCam; uniform vec4 uFit; uniform vec3 uPal[14];
  out vec3 vN; out vec3 vC; out float vH; flat out int vM; out vec3 vP; out vec3 vR;` + SKIN + `
  void main(){
    vec3 q,n; skin(aP,aN,aB,aW,q,n); vP=q; vR=aP;
    float u=q.x*uCam.x+q.z*uCam.y, d=q.x*uCam.y-q.z*uCam.x;           // same projection as figure.js
    vec2 s=vec2(100.+(u-uFit.y)*uFit.x, uFit.z+(-q.y*uCam.w+d*uCam.z)*uFit.x);
    gl_Position=vec4(s.x/100.-1., 1.-s.y/100., -(d*uCam.w+q.y*uCam.z)*uFit.x/600., 1.);
    vN=vec3(n.x*uCam.x+n.z*uCam.y, n.y*uCam.w-(n.x*uCam.y-n.z*uCam.x)*uCam.z, (n.x*uCam.y-n.z*uCam.x)*uCam.w+n.y*uCam.z);
    vM=int(aM.x); float sh=float(aM.y)/160.; bool hair=vM==5||vM==11||vM==13;   // hair: shade says how much of the skin it covers
    vC=hair? mix(uPal[0],uPal[vM],min(sh,1.))*max(sh,1.) : uPal[vM]*sh; vH=aH;
  }`;
  const FS = `#version 300 es
  precision highp float; precision highp int;
  in vec3 vN; in vec3 vC; in float vH; flat in int vM; in vec3 vP; in vec3 vR; uniform float uT; uniform vec3 uKey; out vec4 o;` + SHADOW + `
  float folds(vec3 p){ // cloth: soft creases that run down and around
    vec3 q=p*.16+vec3(sin(p.y*.11+p.z*.09),sin(p.z*.13)*.6,sin(p.y*.09+p.x*.12))*.9;
    return sin(q.y*2.1+q.z*1.7+sin(q.x*2.+q.y)*1.3)*.55+sin(q.y*4.3-q.z*2.9+q.x*3.1)*.28+sin(q.z*6.1+q.y*1.7)*.16; }
  void main(){
    vec3 n=normalize(vN); bool skin=vM==0||vM==10, eye=vM>=7&&vM<=9, hair=vM==5||vM==11||vM==13, cloth=vM==1||vM==2;
    if(cloth){ float h=folds(vR)*(vM==1?.30:.34); float px=max(length(dFdx(vR)),1e-4), py=max(length(dFdy(vR)),1e-4); n=normalize(n-vec3(dFdx(h)/px,dFdy(h)/py,0.)); }
    float k=dot(n,uKey), sh=lit(vP+vec3(0.,.0,.0),.006,.006), up=.5+.5*n.y; vec3 c=vC;
    if(skin) c*=.965+.05*sin(vR.y*1.7+sin(vR.z*1.3)*2.)*sin(vR.x*1.9+vR.z*.7);
    float ks=max(k,0.)*sh; vec3 dif=skin? vec3(mix(ks,max(k*.75+.25,0.)*mix(.35,1.,sh),.42),mix(ks,max(k*.85+.15,0.)*mix(.2,1.,sh),.24),mix(ks,max(k*.9+.1,0.)*sh,.18)) : vec3(ks);
    vec3 l=dif*vec3(2.35,2.22,2.05)+max(dot(n,normalize(vec3(.85,.15,.45))),0.)*vec3(.22,.25,.30)+mix(vec3(.13,.12,.115),vec3(.34,.36,.40),up);
    vec3 col=c*l;
    float f=pow(1.-max(n.z,0.),4.); col+=f*max(dot(n,normalize(vec3(.8,.45,-.3))),0.)*(cloth?.16:.30)*vec3(.9,.95,1.);   // back light
    if(cloth) col+=c*f*.5;
    float hh=max(dot(n,normalize(uKey+vec3(0.,0.,1.))),0.);
    col+=sh*(skin?.055*pow(hh,14.)+.05*pow(hh,46.):eye?.9*pow(hh,160.):vM==3?.10*pow(hh,24.):hair?.03*pow(hh,10.):.012*pow(hh,8.));
    float in_=smoothstep(-.02,-.22,n.z); // inside of a sleeve or a hem: dark
    float h=vH*(.66+.22*sin(uT*2.6)); col=mix(col,vec3(.86,.10,.05)*(.25+.95*dot(l,vec3(.33))*.6),smoothstep(.0,.9,h)*.55);
    col=mix(col,c*.10,in_); col=max(col,0.); col=(col*(2.2*col+.03))/(col*(2.05*col+.59)+.14);   // film-like tones
    o=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);
  }`;
  const VS2 = `#version 300 es
  layout(location=0) in vec3 aP; layout(location=1) in vec2 aQ; uniform vec4 uCam; uniform vec4 uFit; out vec2 vQ; out vec2 vS; out vec3 vP;
  void main(){ float u=aP.x*uCam.x+aP.z*uCam.y, d=aP.x*uCam.y-aP.z*uCam.x; vec2 s=vec2(100.+(u-uFit.y)*uFit.x, uFit.z+(-aP.y*uCam.w+d*uCam.z)*uFit.x);
    gl_Position=vec4(s.x/100.-1.,1.-s.y/100.,-(d*uCam.w+aP.y*uCam.z)*uFit.x/600.,1.); vQ=aQ; vS=gl_Position.xy; vP=aP; }`;
  const FS2 = `#version 300 es
  precision highp float; in vec2 vQ; in vec2 vS; in vec3 vP; uniform vec4 uC; uniform float uK; out vec4 o;` + SHADOW + `
  void main(){ float a=uC.a; vec3 c=uC.rgb; float s=uK<1.5? lit(vP,.013,.002) : 1.;
    if(uK<.5){ float e=smoothstep(1.,.1,length(vQ))*smoothstep(1.,.45,abs(vS.x))*smoothstep(-1.,-.72,vS.y); float dark=(1.-s)*.62*smoothstep(1.,.55,length(vQ)); a=a*e*s; c*=a; o=vec4(c,a+dark*(1.-a)); return; }
    vec2 e=min(vQ,1.-vQ); float b=smoothstep(.0,.025,min(e.x,e.y)); c*=mix(1.5,1.,b)*mix(.34,1.,s);
    o=vec4(c*a,a); }`;
  const lin = (hex) => [1, 3, 5].map(i => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));

  class Human extends PF.Figure {
    build() { // arrows only: the body itself is drawn on the canvas under this SVG
      if (!this.gl) return super.build();
      super.build(); for (const e of [this.floor, this.mat, this.wall, this.shadow, this.bodyG]) e.remove();
    }
    start() {
      const cv = document.createElement('canvas'); const gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
      if (!gl) return false;
      const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(p, q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader'); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); } return { p, u }; };
      const m = MODEL; let a, b, c;
      try { a = prog(VS, FS); b = prog(VS2, FS2); c = prog(VS0, FS0); } catch (e) { console.warn(e); return false; }
      const tx = gl.createTexture(), S = this.mapSize = 1024; gl.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, S, S);
      for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['COMPARE_MODE', 'COMPARE_REF_TO_TEXTURE'], ['COMPARE_FUNC', 'LEQUAL']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
      this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tx, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.pc = c;
      const buf = (data, loc, size, type, how) => { const x = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); if (how === 'int') gl.vertexAttribIPointer(loc, size, type, 0, 0); else gl.vertexAttribPointer(loc, size, type, how === 'norm', 0, 0); return x; };
      this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
      buf(m.xyz, 0, 3, gl.FLOAT); buf(m.nor, 1, 3, gl.FLOAT); buf(m.bi, 2, 4, gl.UNSIGNED_BYTE, 'int'); buf(m.bw, 3, 4, gl.UNSIGNED_BYTE, 'norm'); buf(m.ms, 4, 2, gl.UNSIGNED_BYTE, 'int');
      this.hotBuf = buf(new Uint8Array(m.head.n), 5, 1, gl.UNSIGNED_BYTE, 'norm');
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
      this.vao2 = gl.createVertexArray(); gl.bindVertexArray(this.vao2); this.qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.qb); gl.bufferData(gl.ARRAY_BUFFER, 80, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
      this.pa = a; this.pb = b; this.bones = new Float32Array(m.head.bones.length * 12);
      cv.className = 'fig human'; this.svg.before(cv); this.canvas = cv; this.gl = gl; this.svg.classList.add('over');
      cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); const s = this.canvas; this.gl = null; this.canvas = null; s.remove(); this.svg.classList.remove('over'); this.start(); this.build(); this.play(this.idle ? null : this.ex, { mirror: this.mir }); });
      return true;
    }
    setSkin(id) { this.look = LOOKS[id] ? id : 'coach'; if (PF.SKINS[id]) super.setSkin(id); this.pal = null; }
    play(ex, opt) {
      super.play(ex, opt);
      if (this.gl) { const gl = this.gl, h = heat(MODEL, ex ? musclesOf(ex) : []); gl.bindBuffer(gl.ARRAY_BUFFER, this.hotBuf); gl.bufferData(gl.ARRAY_BUFFER, h, gl.STATIC_DRAW); }
      if (this.ex.handSet === undefined) this.ex.handSet = this.ex.frames.some(f => f.p.hand1 || f.p.hand2);
    }
    draw(o, cam, sec) {
      const gl = this.gl; if (!gl) return super.draw(o, cam, sec);
      const cv = this.canvas, now = performance.now(), dt = now - (this.last || now); this.last = now;
      if (dt > 0 && dt < 250) { this.avg = (this.avg || 16) * 0.96 + dt * 0.04; if (this.avg > 38) this.lite = true; } // a slow phone: fewer pixels, one shadow
      const d = Math.min(this.lite ? 1.25 : 2, window.devicePixelRatio || 1), w = Math.round(cv.clientWidth * d) || 300; if (cv.width !== w) cv.width = cv.height = w;
      const r = Math.PI / 180, C = [Math.sin(cam.y * r), Math.cos(cam.y * r), Math.sin(cam.e * r), Math.cos(cam.e * r)], F = [cam.s, cam.cx, cam.gy, 0];
      pack(MODEL, pose(MODEL, o, this.ex), this.bones);
      // the lamp: up and to the left of the viewer; its own flat camera around the body
      const K = norm(V(-0.42, 0.9, 0.5)), d0 = -K[1] * C[2] + K[2] * C[3], L = norm(V(K[0] * C[0] + d0 * C[1], K[1] * C[3] + K[2] * C[2], K[0] * C[1] - d0 * C[0]));
      const key = V(L[0] * C[0] + L[2] * C[1], L[1] * C[3] - (L[0] * C[1] - L[2] * C[0]) * C[2], (L[0] * C[1] - L[2] * C[0]) * C[3] + L[1] * C[2]);
      const U = norm(cross(V(0, 1, 0), L)), W = cross(L, U), pts = [o.head, o.h1, o.h2, o.f1, o.f2, o.hip], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const p of pts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
      const M = mix(lo, hi, 0.5), R = len(sub(hi, lo)) / 2 + 26, row = (a, k) => [a[0] * k, a[1] * k, a[2] * k, -dot(a, M) * k], A0 = row(U, 1 / R), A1 = row(W, 1 / R), A2 = row(L, -1 / 260);
      const LM = new Float32Array([A0[0], A1[0], A2[0], 0, A0[1], A1[1], A2[1], 0, A0[2], A1[2], A2[2], 0, A0[3], A1[3], A2[3], 1]);
      const tri = () => gl.drawElements(gl.TRIANGLES, MODEL.idx.length, gl.UNSIGNED_SHORT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.mapSize, this.mapSize); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.pc.p); gl.bindVertexArray(this.vao); gl.uniform4fv(this.pc.u.uB, this.bones); gl.uniformMatrix4fv(this.pc.u.uL, false, LM); tri();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, w); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
      // floor light, towel, wall
      gl.useProgram(this.pb.p); gl.bindVertexArray(this.vao2); gl.uniformMatrix4fv(this.pb.u.uL, false, LM); gl.uniform4fv(this.pb.u.uCam, C); gl.uniform4fv(this.pb.u.uFit, F); gl.bindBuffer(gl.ARRAY_BUFFER, this.qb);
      const quad = (p, col, kind) => { const q = [[0, 0], [1, 0], [0, 1], [1, 1]], v = new Float32Array(20); p.forEach((c, i) => { v.set(c, i * 5); v.set(kind ? q[i] : [q[i][0] * 2 - 1, q[i][1] * 2 - 1], i * 5 + 3); }); gl.bufferSubData(gl.ARRAY_BUFFER, 0, v); gl.uniform4fv(this.pb.u.uC, col); gl.uniform1f(this.pb.u.uK, kind); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      const hx = o.hip[0], hz = o.hip[2], z = this.mir ? -1 : 1, mt = this.ex.mat;
      quad([[hx - 130, 0, hz - 130], [hx + 130, 0, hz - 130], [hx - 130, 0, hz + 130], [hx + 130, 0, hz + 130]], [0.62, 0.64, 0.68, 0.34], 0);
      if (mt) quad(mt.z ? [[-24, 0, mt.x0 * z], [-24, 0, mt.x1 * z], [28, 0, mt.x0 * z], [28, 0, mt.x1 * z]] : [[mt.x0 - 6, 0, -29], [mt.x1 + 6, 0, -29], [mt.x0 - 6, 0, 29], [mt.x1 + 6, 0, 29]], [0.20, 0.22, 0.25, 1], 1);
      const wl = this.ex.wall; if (wl) quad([[wl, 0, -46], [wl, 0, 46], [wl, 150, -46], [wl, 150, 46]], [0.42, 0.44, 0.48, 0.5], 2);
      // body
      const A = this.pa; gl.useProgram(A.p); gl.bindVertexArray(this.vao);
      gl.uniform4fv(A.u.uB, this.bones); gl.uniformMatrix4fv(A.u.uL, false, LM); gl.uniform3fv(A.u.uKey, key); gl.uniform4fv(A.u.uCam, C); gl.uniform4fv(A.u.uFit, F); gl.uniform1f(A.u.uT, sec);
      if (!this.pal) { const L = LOOKS[this.look || 'coach'], b = lin(L.skin), w3 = lin('#F4F1EC');
        this.pal = new Float32Array([].concat(b, lin(L.shirt), lin(L.shorts), lin(L.shoe), lin(L.sole), lin(L.hair), lin(L.sock), w3, lin(L.iris), lin('#0B0808'), lin(L.lip), lin(L.brow), lin(L.trim), lin(L.beard))); }
      gl.uniform3fv(A.u.uPal, this.pal);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); tri();
    }
  }
  const musclesOf = (ex) => ex.muscles && ex.muscles.length ? ex.muscles : ex.hl === 'belly' ? ['abs'] : ex.zone === 'neck' ? ['neck'] : [];

  // a figure that starts flat and becomes the 3D character as soon as the model is ready
  function create(svg, top) {
    const f = new Human(svg, top);
    const go = () => { try { if (f.start()) { f.build(); f.play(f.idle ? null : f.ex, { mirror: f.mir }); } } catch (e) { console.warn(e); f.gl = null; } };
    if (MODEL) go();
    else if (!FAILED) { // keep the flat figure out of sight while the model loads; show it only if there is no 3D
      const show = () => { svg.style.visibility = ''; }; svg.style.visibility = 'hidden';
      waiting.push(() => { go(); show(); }); setTimeout(show, 6000);
    }
    return f;
  }
  if (!FAILED) load();
  Object.assign(PF, { LOOKS, createFigure: create, _human: { parse, pose, heat } });
})();
