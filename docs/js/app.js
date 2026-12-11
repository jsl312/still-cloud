/* Cloud Gallery: scroll timeline, film frames, live type, tags and altimeter. */
(function () {
  'use strict';
  var root = document.documentElement, $ = function (s) { return document.querySelector(s); }, $$ = function (s, p) { return [].slice.call((p || document).querySelectorAll(s)); };
  var motionOff = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!window.CG_STAGE || !window.CG_CAMS || !window.CG_MODEL || !window.DecompressionStream) return;            // the plain page stays
  try { var tc = document.createElement('canvas').getContext('webgl2'); if (!tc) return; var lc = tc.getExtension('WEBGL_lose_context'); if (lc) lc.loseContext(); } catch (e) { return; }

  var saved = null; try { saved = localStorage.getItem('cg-motion'); } catch (e) { /* storage blocked */ }
  if (motionOff && saved !== 'on') {                                                                        // the system asks for less motion: start only on request
    var box = $('#motion'); box.hidden = false;
    $('#motion-on').onclick = function () { try { localStorage.setItem('cg-motion', 'on'); } catch (e) { /* storage blocked */ } box.hidden = true; window.scrollTo(0, 0); run(); };
  } else run();

  function run() {
  var CAM = window.CG_CAMS.cam, PTS = window.CG_CAMS.pts, EDGE = window.CG_CAMS.edge, DOOR = window.CG_CAMS.marks[0], ROOF = window.CG_CAMS.marks[1], NF = CAM.length, stage = null;
  root.classList.add('live');
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; }, mix = function (a, b, t) { return a + (b - a) * t; }, ss = function (a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  var L = window.CG_L || function (en) { return en; };                              // text made here follows the page language (js/lang.js)
  var rgb = function (h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };

  var ease0 = function (t) { var c = .3; return (t < c ? t * t / (2 * c) : t - c / 2) / (1 - c / 2); };                                   // a soft start, then even: the drawings' title stays a little longer

  /* ---------- live type ---------- */
  $$('[data-split]').forEach(function (h) {
    var i = 0, li = {}; if (!h.hasAttribute('aria-label')) h.setAttribute('aria-label', h.innerText.replace(/\s+/g, ' ').trim());   // two-language headings are labelled by lang.js
    (function walk(n, lg) {                                                         // English and Korean copies each count their letters from the same start
      [].slice.call(n.childNodes).forEach(function (k) {
        if (k.nodeType === 1) { var l = k.getAttribute('lang'); if (l && li[l] === undefined) li[l] = i; return walk(k, l || lg); }
        if (k.nodeType !== 3) return;
        if (!lg) Object.keys(li).forEach(function (q) { i = Math.max(i, li[q]); });
        var f = document.createDocumentFragment();
        k.textContent.split(/(\s+)/).forEach(function (w) {
          if (!w) return; if (/^\s+$/.test(w)) { f.appendChild(document.createTextNode(' ')); return; }
          var s = document.createElement('span'); s.className = 'w'; s.setAttribute('aria-hidden', 'true');
          Array.from(w).forEach(function (c) { var e = document.createElement('span'); e.className = 'c'; e.style.setProperty('--i', lg ? li[lg]++ : i++); e.textContent = c; s.appendChild(e); });
          f.appendChild(s);
        });
        n.replaceChild(f, k);
      });
    })(h);
  });
  var heroes = $$('.bk.on'); heroes.forEach(function (b) { b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); });

  /* ---------- sections ---------- */
  var secs = $$('.sec').map(function (e, i) { return { id: e.id, el: e, i: i, en: e.dataset.name, ko: e.dataset.nameKo || e.dataset.name, blocks: $$('.bk', e).map(function (b) { var a = b.dataset.at.split(' ').map(Number); return { el: b, a: a[0], b: a[1], on: b.classList.contains('on') }; }) }; });
  var S = {}; secs.forEach(function (s) { S[s.id] = s; });
  var VW = 1, VH = 1, portrait = false, total = 1;
  var tops = function () { secs.forEach(function (s) { s.top = s.el.offsetTop; s.h = s.el.offsetHeight; s.run = Math.max(s.h - VH, 1); }); total = root.scrollHeight - VH; };

  /* ---------- timeline: [section, t, {changed values}] ---------- */
  var deg = Math.PI / 180, cEnd = CAM[NF - 1], dx = cEnd[0] - cEnd[3], dy = cEnd[1] - cEnd[4], dz = cEnd[2] - cEnd[5], dd = Math.hypot(dx, dy, dz);
  var FILM = { az: Math.atan2(dy, dx) / deg, el: Math.asin(dz / dd) / deg, d: dd, tx: cEnd[3], ty: cEnd[4], tz: cEnd[5], lens: cEnd[6], own: 0, sx: 0 };
  var BASE = {
    az: FILM.az, el: FILM.el, d: FILM.d, tx: FILM.tx, ty: FILM.ty, tz: FILM.tz, lens: FILM.lens, own: 0, sx: 0, px: 0, py: 0,
    ex: 0, lift: 0, lobe: 0, gap: 0, fly: 0, dist: 9, agap: 0, afly: 0, adist: 3.2, ring: 1, route: 0, clip: -30, clipOn: 0, prog: 0, p1: 0, p2: 0, p3: 0, p4: 0, p5: 0,
    ground: 1, blob: 1, night: .35, warm: 1, shade: .62, sr: 62, sc: 8, sf: 0, gz: 0, gn: 0,
    vsite: 1, vgal: 1, vglass: 1, vcore: 1, vstruct: 1, vcols: 1, vslab: 1, vroof: 1, vrings: 1, vcloud: 1, varch: 1, vback: 0, vart: 1, varts: 1, vwall: 1,
    r: 141, g: 154, b: 176
  };
  var bg = function (h) { var c = rgb(h); return { r: c[0], g: c[1], b: c[2] }; }, A = Object.assign;
  var K = [
    ['c', 1, {}],
    ['lay', .13, A({ own: 1, az: -58, el: 22, d: 150, tx: 0, ty: 0, tz: 10, lens: 60, sx: .16, night: .12, sr: 64 }, bg('#d5deea'))],
    ['lay', .42, { ex: 1, az: -52, el: 16, d: 425, tz: 28, lens: 72, sx: .10, sr: 90, sc: 34, ground: .7, gz: -17, blob: 0, vback: 0 }],
    ['lay', .90, { az: -38, el: 15 }],
    ['clo', .0, A({ ex: 0, az: -64, el: 30, d: 148, tx: 0, ty: 0, tz: 13, lens: 58, sx: .15, sr: 62, sc: 8, gz: 0, blob: 1, ground: 1, vsite: 0, night: .10 }, bg('#c3d6ea'))],
    ['clo', .26, { lobe: 5.2, az: -50, el: 34, vgal: 1 }],
    ['clo', .36, { lobe: 0, az: -42, el: 30, d: 140 }],
    ['clo', .52, { fly: 1, az: -30, el: 26, d: 128, vroof: 1 }],
    ['clo', .60, { az: -26 }],
    ['clo', .84, { fly: 0, gap: 1, az: -6, el: 30, d: 136 }],
    ['clo', .97, { az: 2, gap: .5 }],
    // cloud to arch without a cut: the membrane pieces fly apart and dissolve, the rings and roof follow, the camera dives in and turns to the arch
    ['clo', 1.05, { gap: 0, fly: 1, dist: 15, vcloud: .3, vrings: .75, az: -22, el: 25, d: 112, tz: 9 }],
    ['arc', .0, { fly: 1, vcloud: 0, vrings: 0, vroof: 0, vslab: .35, vstruct: .35, vcols: .35, vart: .5, vwall: .5, az: -70, el: 15, d: 66, ty: .5, tz: 5.5, lens: 48, sx: .16, sr: 40, sc: 6, night: .04 }],
    ['arc', .1, A({ fly: 0, dist: 9, gap: 0, vcloud: 0, vrings: 0, vroof: 0, vslab: 0, vstruct: 0, vcols: 0, vglass: 0, vback: 1, vgal: 1, vcore: 1, ground: .6, vart: 0, vwall: 0, az: -122, el: 9, d: 34, tx: 0, ty: .9, tz: 3.5, lens: 40, sx: .17, sr: 24, sc: 4, night: 0, shade: .7 }, bg('#dcdfe6'))],
    ['arc', .24, { az: -112, agap: 0 }],
    ['arc', .31, { agap: 1, az: -108, vback: 1 }],
    ['arc', .46, { afly: 1, az: -98, d: 30, el: 12 }],
    ['arc', .62, { az: -84, d: 28 }],
    ['arc', .86, { afly: 0, az: -70, el: 9, d: 33 }],
    ['arc', .97, { az: -64, agap: .45 }],
    ['sec', .0, A({ agap: 0, az: -90, el: 11, d: 152, tx: 0, ty: 0, tz: 10.4, lens: 62, sx: 0, py: -.16, vcloud: 1, vrings: 1, vroof: 1, vslab: 1, vstruct: 1, vcols: 1, vglass: 1, vsite: 0, vart: 1, vwall: 1, sr: 48, sc: 8, night: .72, shade: .4, clipOn: 1, clip: -24, ground: 1 }, bg('#1a2846'))],
    ['sec', .46, { clip: .32, el: 6, d: 146, varts: 0 }],
    ['sec', .97, { el: 4, d: 126, az: -87, py: -.04 }],
    ['prg', .0, A({ clip: .32, varts: 1, az: -62, el: 33, d: 172, tz: 15.5, lens: 62, sx: .20, py: 0, lift: 21, vcloud: 0, vrings: 0, vglass: .0, vslab: 0, vstruct: 0, vcols: 0, varch: 1, vback: 0, clipOn: 0, prog: 1, night: 0, shade: .6, sr: 46, sc: 14 }, bg('#e2e7ee'))],
    ['prg', .06, { p1: 0 }], ['prg', .12, { p1: 1 }],
    ['prg', .22, { p1: 1, p2: 0 }], ['prg', .28, { p1: .25, p2: 1, az: -54 }],
    ['prg', .40, { p2: 1, p3: 0 }], ['prg', .46, { p2: .25, p3: 1, az: -46 }],
    ['prg', .56, { p3: 1, p4: 0 }], ['prg', .62, { p3: .25, p4: 1, az: -40 }],
    ['prg', .72, { p4: 1, p5: 0 }], ['prg', .78, { p4: .25, p5: 1, az: -34 }],
    ['prg', .88, { p1: .25, p2: .25, p3: .25, p5: 1 }], ['prg', .97, { p1: 1, p2: 1, p3: 1, p4: 1, p5: 1, az: -30 }],
    ['rte', .0, A({ p1: 0, p2: 0, p3: 0, p4: 0, p5: 0, prog: 1, az: -52, el: 34, d: 182, tx: 8, ty: -12, tz: 9, lens: 58, sx: .16, vsite: 1, night: .62, shade: .5, route: 0, sr: 62, sc: 12 }, bg('#16233f'))],
    ['rte', .10, { route: 0 }],
    ['rte', .48, { route: .47, az: -60, d: 172, tx: 3, ty: -8, tz: 12 }],
    ['rte', .72, { route: .78, az: -70, el: 30, d: 160, tx: 1, ty: -3, tz: 14 }],
    ['rte', .93, { route: 1, az: -78, el: 33, d: 170, tx: 2, ty: -6, tz: 13 }],
    ['rte', 1, {}]
  ];
  var KK = null, FK = null, FM = null, keys = Object.keys(BASE);
  function frameAt(y) {
    var i = 0; while (i < 2 && y > FK[i + 1][0]) i++;
    var a = FK[i], b = FK[i + 1], H = b[0] - a[0], t = clamp((y - a[0]) / H, 0, 1), t2 = t * t, t3 = t2 * t;
    return clamp((2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * H * FM[i] + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * H * FM[i + 1], 0, NF - 1);
  }
  function build() {
    var cur = A({}, BASE);
    KK = K.map(function (k) { cur = A({}, cur, k[2]); var s = S[k[0]]; return { y: s.top + k[1] * s.run, v: cur }; });
    FK = [[S.a.top, 0], [S.b.top - VH * .5, DOOR], [S.c.top - VH * .5, ROOF], [S.c.top + S.c.run, NF - 1]]; FM = [];        // scroll to film frame, one unbroken curve
    var sl = []; for (var i = 0; i < 3; i++) sl.push((FK[i + 1][1] - FK[i][1]) / (FK[i + 1][0] - FK[i][0]));
    FM = [sl[0] * .4, 2 * sl[0] * sl[1] / (sl[0] + sl[1]), 2 * sl[1] * sl[2] / (sl[1] + sl[2]), sl[2]];
    KK.splice(1, 0, { y: KK[0].y + VH * .64, v: KK[0].v });                       // the camera waits while the film turns into the model
  }
  function state(y) {
    var i = 0; while (i < KK.length - 1 && KK[i + 1].y <= y) i++;
    var a = KK[i], b = KK[Math.min(i + 1, KK.length - 1)], t = b.y > a.y ? clamp((y - a.y) / (b.y - a.y), 0, 1) : 0, e = t * t * (3 - 2 * t), o = {};
    keys.forEach(function (k) { o[k] = a.v[k] === b.v[k] ? a.v[k] : mix(a.v[k], b.v[k], e); });
    return o;
  }
  var LAY = { site: -17, gal: 0, art: 0, arts: 0, stair: 11, furn: 34, furns: 34, frame: 0, glass: 0, arch: 11, back: 11, core: 11, coreg: 11, cols: 24, struct: 24, slab: 24, roof: 34, rcore: 34, rcoreg: 34, rings: 43, cloud: 59 };
  var UPPER = { roof: 1, furn: 1, furns: 1, rcore: 1, rcoreg: 1, slab: 1, struct: 1, cols: 1, route3: 1 };

  /* ---------- film ---------- */
  var film = $('#film'), fx = film.getContext('2d'), frames = [], blobs = [], loaded = 0;
  var order = []; [0, 1, 2, 3, 4].forEach(function (l) { if (l > 2 && window.innerWidth < 760) return; ['a', 'b', 'c'].forEach(function (c) { order.push(c + l); }); });
  var nAll = order.length, focus = 'a';
  window.CG_FRAMES = function (c, set) {                                           // each bundle holds every n-th frame, so the film works early and gets finer
    Object.keys(set).forEach(function (f) {
      var s = atob(set[f]), n = s.length, b = new Uint8Array(n); for (var i = 0; i < n; i++) b[i] = s.charCodeAt(i);
      var bl = new Blob([b], { type: 'image/webp' }), im = new Image(); im.decoding = 'async'; im.onload = function () { frames[+f] = im; blobs[+f] = bl; last = ''; }; im.src = URL.createObjectURL(bl);
    });
  };
  function pump() {
    if (!order.length) return; var i = 0; if (order.length < nAll - 2) { for (var j = 0; j < order.length; j++) if (order[j][0] === focus) { i = j; break; } }
    var s = document.createElement('script'), k = order.splice(i, 1)[0]; s.async = true; s.src = 'film/' + k + '.js';
    s.onload = s.onerror = function () { loaded++; s.remove(); pump(); }; document.head.appendChild(s);
  }
  var bmps = {};
  function warm(f) {                                                               // decoded copies near the current frame
    if (!window.createImageBitmap) return;
    for (var d = -5; d <= 7; d++) (function (n) {
      var im = frames[n]; if (n < 0 || n >= NF || !im || !blobs[n] || bmps[n]) return; var job = bmps[n] = {};
      createImageBitmap(blobs[n]).then(function (b) { if (bmps[n] === job) bmps[n] = b; else b.close(); }, function () { if (bmps[n] === job) delete bmps[n]; });      // from the file, not from <img>: bitmaps made from <img> crashed the tab
    })(f + d);
    Object.keys(bmps).forEach(function (k) { if (Math.abs(+k - f) > 12) { if (bmps[k] && bmps[k].close) bmps[k].close(); delete bmps[k]; } });
  }
  function near(f, dir) { for (var n = f; n >= 0 && n < NF; n += dir) if (frames[n]) return n; return -1; }
  /* between two frames one picture is moved and scaled the way real points move on screen, so nothing is drawn twice */
  function pix(m, p) {
    var f = [m[3] - m[0], m[4] - m[1], m[5] - m[2]], l = Math.hypot(f[0], f[1], f[2]); f = [f[0] / l, f[1] / l, f[2] / l];
    var q = Math.hypot(f[0], f[1]), r = [f[1] / q, -f[0] / q, 0], u = [-f[0] * f[2] / q, -f[1] * f[2] / q, q], v = [p[0] - m[0], p[1] - m[1], p[2] - m[2]];
    var z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2], k = 1600 * m[6] / 36; if (z < .2) return null;
    return [k * (v[0] * r[0] + v[1] * r[1]) / z, -k * (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / z + m[7] * 1600];
  }
  var flowC = {};
  function flow(i, j) {                                                            // [scale, x, y] from frame i to frame j, about the picture centre
    var key = i + '_' + j; if (flowC[key]) return flowC[key];
    var P = []; PTS[i].forEach(function (p) { var a = pix(CAM[i], p), b = pix(CAM[j], p); if (a && b) P.push([a, b, Math.hypot(b[0] - a[0], b[1] - a[1])]); });
    if (P.length < 4) return flowC[key] = [1, 0, 0];
    P.sort(function (a, b) { return a[2] - b[2]; }); var lim = P[P.length >> 1][2] * 2 + 2; P = P.filter(function (p) { return p[2] <= lim; });       // things right next to the lens are left out
    var m = function (k, c) { return P.reduce(function (s, x) { return s + x[k][c]; }, 0) / P.length; }, ax0 = m(0, 0), ay0 = m(0, 1), bx0 = m(1, 0), by0 = m(1, 1), n = 0, d = 0;
    P.forEach(function (p) { var x = p[0][0] - ax0, y1 = p[0][1] - ay0; n += x * (p[1][0] - bx0) + y1 * (p[1][1] - by0); d += x * x + y1 * y1; });
    var s = clamp(d > 1 ? n / d : 1, .85, 1.18); return flowC[key] = [s, bx0 - s * ax0, by0 - s * ay0];
  }
  var last = '';
  function scaleOf() { return portrait ? Math.max(VW / 1600 * 1.25, VH * .56 / 900) : Math.max(VW / 1600, VH / 900) * 1.035; }
  function drawFilm(f, mx, my) {
    var i = Math.min(Math.floor(f), NF - 1), lo = near(i, -1), hi = near(Math.min(i + 1, NF - 1), 1);
    if (lo < 0) lo = hi; if (hi < 0) hi = lo; if (lo < 0) return;
    var t = hi > lo ? clamp((f - lo) / (hi - lo), 0, 1) : 0; if (hi - lo > 3) t = t > .5 ? 1 : 0;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5), w = Math.round(VW * dpr), h = Math.round(VH * dpr);
    var sig = [lo, hi, t.toFixed(2), w, h, mx.toFixed(3), my.toFixed(3), bmps[lo] && bmps[lo].close ? 1 : 0].join(); if (sig === last) return; last = sig;
    if (film.width !== w || film.height !== h) { film.width = w; film.height = h; }
    warm(lo);
    var k = scaleOf() * dpr, iw = 1600 * k, ih = 900 * k, x0 = (w - iw) / 2 - mx * 10 * dpr, y0 = (h - ih) / 2 + (portrait ? -h * .02 : 0) - my * 6 * dpr, E = null;
    fx.globalAlpha = 1;
    if (portrait) {
      var e0 = EDGE[i], e1_ = EDGE[Math.min(i + 1, NF - 1)], q0 = f - i; E = [0, 3].map(function (o) { return [0, 1, 2].map(function (c) { return Math.round(mix(e0[o + c], e1_[o + c], q0)); }).join(); });
      var g0 = fx.createLinearGradient(0, 0, 0, h); g0.addColorStop(0, 'rgb(' + E[0] + ')'); g0.addColorStop(clamp(y0 / h, 0, 1), 'rgb(' + E[0] + ')'); g0.addColorStop(clamp((y0 + ih) / h, 0, 1), 'rgb(' + E[1] + ')'); g0.addColorStop(1, 'rgb(' + E[1] + ')'); fx.fillStyle = g0; fx.fillRect(0, 0, w, h);
    }
    var pick = function (n) { var b = bmps[n]; return b && b.close ? b : frames[n]; };
    var put = function (n, s, dx, dy) { fx.drawImage(pick(n), x0 + iw / 2 + dx * k - iw * s / 2, y0 + ih / 2 + dy * k - ih * s / 2, iw * s, ih * s); };
    if (portrait) { fx.save(); fx.beginPath(); fx.rect(0, Math.ceil(y0), w, Math.floor(ih) - 1); fx.clip(); }   // a shifted frame must not pass the mist edge
    if (hi === lo || t < .01) put(lo, 1, 0, 0);
    else {
      var use = t < .5, g1 = use ? flow(lo, hi) : flow(hi, lo), e1 = use ? t : 1 - t, s1 = Math.pow(g1[0], e1);
      put(use ? lo : hi, 1, 0, 0); put(use ? lo : hi, s1, g1[1] * e1, g1[2] * e1);
    }
    if (portrait) {
      fx.restore(); var e = ih * .16; [[y0 - 1, e, E[0]], [y0 + ih + 1, -e, E[1]]].forEach(function (q) {
        var g = fx.createLinearGradient(0, q[0], 0, q[0] + q[1]); g.addColorStop(0, 'rgb(' + q[2] + ')'); g.addColorStop(1, 'rgba(' + q[2] + ',0)'); fx.fillStyle = g; fx.fillRect(0, Math.min(q[0], q[0] + q[1]), w, Math.abs(q[1]));
      });
    }
  }
  /* ---------- tags on the model ---------- */
  var pick = function (v) { return Array.isArray(v) ? L(v[0], v[1]) : v; };
  function tagText(t) { t.el.querySelector('b').textContent = pick(t.name); t.el.querySelector('span').textContent = pick(t.sub); t.tw = 0; return t; }
  var TAGS = [
    ['lay', .22, .97, [22, -14, 15], 'cloud', 'r', ['Cloud envelope', '구름 외피'], ['32 lobes', '32마디']], ['lay', .25, .97, [23, -13, 14], 'rings', 'r', ['Ring frame', '링 골조'], ['32 steel tube rings', '강관 링 32개']],
    ['lay', .28, .97, [20, -9, 9.3], 'roof', 'r', ['Rooftop', '루프탑'], '+9.276 m'], ['lay', .31, .97, [20, -9, 8.6], 'struct', 'r', ['Roof structure', '지붕 구조'], ['Beams, columns, deck and ceiling', '보, 기둥, 바닥판과 천장']],
    ['lay', .34, .97, [6, -3, 6], 'arch', 'r', ['Arch and vertical circulation', '아치와 수직 동선'], ['Spiral stair, lift, escape stair', '나선계단, 승강기, 비상계단']], ['lay', .37, .97, [17, -6, 5], 'gal', 'r', ['Gallery', '갤러리'], '±0.000'],
    ['lay', .40, .97, [34, -24, 0], 'site', 'r', ['Water and approach', '물과 진입로'], ['Pond and pavilion', '연못과 파빌리온']],
    ['sec', .50, .98, [-24, 2, 20.2], 'cloud', 'l', ['Cloud envelope', '구름 외피'], ['32 lobes', '32마디']], ['sec', .54, .98, [27.6, 3, 12], 'rings', 'r', ['Cloud rings', '구름 링'], ['One at each lobe joint', '마디 경계마다 1개']],
    ['sec', .58, .98, [13, 3, 9.4], 'roof', 'r', ['Rooftop', '루프탑'], '+9.276 m'], ['sec', .62, .98, [-.45, 2.4, 6.2], 'core', 'r', ['Spiral stair', '나선계단'], ['56 steps', '56단']],
    ['sec', .66, .98, [-5.2, 1, 5.2], 'arch', 'l', ['Central arch', '중앙 아치'], ['3 legs', '다리 3개']], ['sec', .70, .98, [-12, 2, 0], 'gal', 'l', ['Gallery', '갤러리'], '±0.000'],
    ['rte', .12, .99, [30, -35.5, .3], 'site', 'r', ['Approach', '진입로'], ['Stone finish', '석재 마감']], ['rte', .30, .99, [13.2, -10.5, 1.5], 'gal', 'r', ['Entrance', '입구'], ['Glass double door', '유리 양문']],
    ['rte', .42, .99, [-2.5, -9, .4], 'gal', 'r', ['Gallery', '갤러리'], ['Ground floor ±0.000', '1층 ±0.000']], ['rte', .60, .99, [.85, 2.35, 7], 'core', 'r', ['Spiral stair', '나선계단'], ['56 steps', '56단']],
    ['rte', .79, .99, [3.6, 6.9, 10], 'route3', 'r', ['Rooftop', '루프탑'], '+9.276 m']
  ].map(function (t) {
    var e = document.createElement('div'); e.className = 'tag' + (t[5] === 'l' ? ' l' : ''); e.innerHTML = '<u></u><i></i><p><b></b><span></span></p>';
    $('#tags').appendChild(e);
    return tagText({ s: t[0], a: t[1], b: t[2], p: t[3], layer: t[4], side: t[5], el: e, on: false, p2: e.querySelector('p'), name: t[6], sub: t[7] });
  });
  function tags(y, offs) {
    var live = [];
    TAGS.forEach(function (t) {
      var s = S[t.s], x = (y - s.top) / s.run, on = x >= t.a && x <= t.b && stage && stage.vp;
      if (on !== t.on) { t.on = on; t.el.classList.toggle('on', !!on); }
      if (x < t.a - .1 || x > t.b + .1 || !stage || !stage.vp) return;
      var q = stage.project([t.p[0], t.p[1], t.p[2] + (offs[t.layer] || 0)], VW, VH); if (q) { t.q = q; live.push(t); }
    });
    var gap = portrait ? 50 : Math.max(58, VW * .042);
    ['l', 'r'].forEach(function (side) {
      var list = live.filter(function (t) { return t.side === side; }); if (!list.length) return;
      var lay = list[0].s === 'lay';
      list.forEach(function (t) {
        t.tw = t.tw || t.p2.offsetWidth; var room = side === 'r' ? VW - 16 - t.tw - 12 : 16 + t.tw + 12;
        var col = lay ? VW * (portrait ? .60 : .845) : side === 'r' ? t.q[0] + (portrait ? 26 : VW * .05) : t.q[0] - (portrait ? 26 : VW * .05);
        t.x = side === 'r' ? Math.min(col, room) : Math.max(col, room); if (portrait) t.x = side === 'r' ? Math.min(t.x, room) : Math.max(t.x, room);
      });
      var py = -1e4; list.filter(function (t) { return t.on; }).sort(function (a, b) { return a.q[1] - b.q[1]; }).forEach(function (t) { var want = clamp(t.q[1], 70, VH - 70), at = Math.max(want, py + gap); if (lay || portrait || at - want < gap) { t.dy = at - want; py = at; } else t.dy = 0; });
      list.forEach(function (t) {
        t.p2.style.marginTop = (t.dy || 0).toFixed(1) + 'px';
        var w = side === 'r' ? t.x - t.q[0] : t.q[0] - t.x; w = Math.max(w, 10); var px = side === 'r' ? Math.min(t.q[0], t.x - 10) : Math.max(t.q[0], t.x + 10);
        t.el.style.transform = 'translate3d(' + px.toFixed(1) + 'px,' + clamp(t.q[1], 70, VH - 70).toFixed(1) + 'px,0)'; t.el.classList.toggle('pill', !lay); t.el.style.setProperty('--w', w.toFixed(1) + 'px');
      });
    });
  }

  /* ---------- altimeter ---------- */
  var alt = $('#alt'), ax = alt.getContext('2d'), MARKS = [[0, ['Ground floor', '1층 바닥'], '±0.000'], [9.276, ['Rooftop', '루프탑'], '+9.276'], [21, ['Top of cloud', '구름 최상부'], '+21.0']], altLast = '';
  function altimeter(z, fg) {
    var w = alt.clientWidth, h = alt.clientHeight, r = Math.min(window.devicePixelRatio || 1, 2); if (!w) return;
    var sig = z.toFixed(2) + fg + w + h; if (sig === altLast) return; altLast = sig;
    if (alt.width !== Math.round(w * r)) { alt.width = Math.round(w * r); alt.height = Math.round(h * r); }
    ax.setTransform(r, 0, 0, r, 0, 0); ax.clearRect(0, 0, w, h); ax.fillStyle = ax.strokeStyle = fg; ax.lineWidth = 1;
    var m = h / 15, c = h / 2, f = getComputedStyle(document.body).fontFamily, y = function (v) { return c - (v - z) * m; }, fade = function (q) { return Math.pow(clamp(1 - Math.abs(q - c) / (h * .5), 0, 1), .8); };
    for (var v = Math.ceil(z - 8); v <= z + 8; v++) { var q = y(v), big = v % 5 === 0; ax.globalAlpha = fade(q) * (big ? .9 : .45); ax.beginPath(); ax.moveTo(0, q); ax.lineTo(big ? 16 : 8, q); ax.stroke(); if (big && Math.abs(q - c) > 20 && !MARKS.some(function (k) { return Math.abs(y(k[0]) - q) < 15; })) { ax.font = '12px ' + f; ax.fillText(String(v), 22, q + 4); } }
    MARKS.forEach(function (k) { var q = y(k[0]); if (q < 0 || q > h || Math.abs(q - c) < 24) return; ax.globalAlpha = fade(q); ax.beginPath(); ax.arc(4, q, 3.2, 0, 7); ax.fill(); ax.font = '500 12px ' + f; ax.fillText(pick(k[1]), 14, q - 2); ax.font = '12px ' + f; ax.fillText(k[2], 14, q + 12); });
    ax.globalAlpha = 1; ax.fillStyle = '#f2994f'; ax.beginPath(); ax.moveTo(0, c - 6); ax.lineTo(10, c); ax.lineTo(0, c + 6); ax.fill();
    ax.fillStyle = fg; ax.font = '600 15px ' + f; ax.fillText((z >= 0 ? '+' : '−') + Math.abs(z).toFixed(1) + ' m', 17, c + 5);
  }

  /* ---------- opening sky: clouds keep changing, the building does not ---------- */
  var skc = $('#skyc'), sky = null, skyOn = false, skyTod = 0, skyClock = 11, skyT = 0, skyN = 0, skyHold = 0, skyShown = true, skyMax = 1, yp = window.scrollY;
  try { sky = window.CG_SKY && window.CG_SKY.make(skc, CAM[0]); if (sky) sky.load(); } catch (e) { console.error(e); sky = null; }
  if (!sky) skc.style.display = 'none';
  function drawSky(dt, mx, my) {
    var end = S.a.top - VH * .12; skyOn = !!sky && !sky.lost && y < end;
    if (skyOn !== skyShown) { skyShown = skyOn; skc.style.visibility = skyOn ? 'visible' : 'hidden'; }
    var dy = Math.abs(y - yp) / VH; yp = y; if (!skyOn || VW < 16 || VH < 16) { skyT = skyN = 0; return; }
    var p = clamp((y - S.sky.top) / S.sky.run, 0, 1), st = window.CG_SKY.state(p), dpr = Math.min(window.devicePixelRatio || 1, 1.5), w = Math.round(VW * dpr), h = Math.round(VH * dpr), zm = 1 + (portrait ? .16 : Math.max(.16, 1.56 * Math.min(1, VW / VH * 9 / 16) - 1)) * st.zoom, k = scaleOf() * zm * dpr, iw = 1600 * k, ih = 900 * k, zx = iw * (.5 - (portrait ? .475 : .463)) * st.zoom, zy = ih * (portrait ? -.02 : -.058) * st.zoom;
    skyTod = st.tod; skyClock += Math.min(dt, .05) * 1.25 * st.rate + Math.min(dy * 2.2, .12);
    skc.style.opacity = (1 - ss(S.a.top - VH * .85, end, y)).toFixed(3);
    sky.draw({ p: p, clock: skyClock, w: w, h: h, rect: [(w - iw) / 2 + zx, (h - ih) / 2 + (portrait ? -h * .02 : 0) + zy, iw, ih], mx: mx, my: my, dpr: dpr, portrait: portrait, settle: skyHold > 0 ? 4 : 1 });
    if (skyHold > 0) { skyHold--; return; }
    if (document.hidden) { skyN = 0; return; }
    skyN++; if (skyN < 4) return; skyT += dt * 1000;                                             // cloud detail follows the frame rate of this computer
    if (skyT > 900 || skyN > 63) {
      var avg = skyT / (skyN - 3); skyN = skyT = 0;
      if (avg > 20.5) { sky.q = Math.max(.07, sky.q * clamp(16 / avg, .25, .8)); skyMax = Math.max(.07, Math.min(skyMax, sky.q * 1.1)); }
      else if (avg < 17.6 && sky.q < skyMax) sky.q = Math.min(skyMax, sky.q * 1.22);
    }  }

  /* ---------- frame loop ---------- */
  var y = window.scrollY, my = 0, mx = 0, tmx = 0, tmy = 0, flash = 0, dirty = true, t0 = performance.now(), prev = t0, dprG = Math.min(window.devicePixelRatio || 1, 1.75), slow = 0, curSec = null, glOn = true, glSig = '', tone = '';
  var dn = $('#dn'), pe = $('#pe'), us = $('#us'), night = $('#p-night'), yr = $('#yr'), yImgs = $$('#yr img'), yKey = [$('#yn'), $('#yc')], ySig = '', ySw = (function () { var b = $('#ysw'); return ["#e60001", "#0b5cb8", "#ffb90b", "#10a86d", "#ff4e15", "#8145a0", "#ff4798", "#00a2c8", "#c81537", "#383792", "#f5be0f", "#57bf2f", "#ff8f64", "#1685d5", "#abd83d", "#d6436f", "#05897c", "#f25e2d", "#7760cd", "#e94d84", "#3baaf5", "#ffa50d", "#9647ad", "#1fa087", "#ff2835", "#005b97", "#fcc80c", "#42b025", "#ff895b", "#a05190", "#e6070f", "#0164b8", "#ffb900", "#07a873", "#ff8830", "#783da0", "#ff4e9e", "#00b0c8", "#c80e17", "#3a3692", "#f5c400", "#60bf24", "#ff8662", "#2387d5", "#cbd832", "#d62c62", "#078989", "#f28631", "#7a63cd", "#e95c84", "#3b97f5", "#ff9c05", "#8947ad", "#22a089", "#ff573c", "#0e5597", "#fcbb26", "#44b025", "#ff9255", "#a05196"].map(function (c) { var e = document.createElement('i'); e.style.background = e.style.color = c; b.appendChild(e); return e; }); })(), day = $('#p-day'), shade = $('#shade'), glc = $('#gl'), plates = $$('.plate'), pbox = $('.plates'), strip = $('#strip'), words = $$('#words li'), backs = {}; $$('.back span').forEach(function (b) { backs[b.dataset.k] = b; });
  var sheets = $$('.sheet').map(function (e) { return { el: e, cut: e.querySelector('.cut'), pen: e.querySelector('.pen'), wide: e.classList.contains('wide') }; }), bar = $('#bar'), poster = $('#poster'), where = $('#where'), hint = $('#hint');
  addEventListener('pointermove', function (e) { if (e.pointerType === 'touch') return; tmx = e.clientX / VW * 2 - 1; tmy = e.clientY / VH * 2 - 1; }, { passive: true });
  function size() { VW = root.clientWidth; VH = $('.stage').clientHeight || window.innerHeight; portrait = VW < VH * .8; tops(); build(); last = altLast = ''; TAGS.forEach(function (t) { t.tw = 0; }); dirty = true; if (stage) stage.resize(dprG); }
  addEventListener('resize', size); addEventListener('load', size); if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
  var uEye = $$('.uv.eye img'), uTop = $$('.uv.top img'), uTopBox = $('.uv.top'), uList = $$('#ulist li').map(function (e) { return { el: e, bar: e.querySelector('i') }; }), uView = $('#uview'), uIdx = -1, uSig = '', mk = '';
  function sweep(imgs, v) {                                                        // the next arrangement passes over the same view from left to right
    var r = imgs.map(function (e, i) { return i ? ss(i - .24, i + .24, v) : 1; });
    imgs.forEach(function (e, i) {
      var vis = r[i] > 0 && !(r[i + 1] >= 1), m = r[i] >= 1 || !vis ? 'none' : 'linear-gradient(100deg, #000 ' + (r[i] * 122 - 22).toFixed(1) + '%, transparent ' + (r[i] * 122).toFixed(1) + '%)';
      e.style.visibility = vis ? 'inherit' : 'hidden'; e.style.webkitMaskImage = e.style.maskImage = m;
    });
    return r;
  }
  function uses() {
    var v = clamp(T('use'), 0, 1) * 8, sig = [v.toFixed(3), VW, VH].join(); if (sig === uSig) return; uSig = sig;
    var o = v >= 4 ? 1 : 0, idx = Math.min(Math.floor(v), 7);
    if (o < 1) {
      var r = sweep(uEye, Math.min(v, 3.5)), f = [.36, .50, .41, .34], x = f[0], box = uEye[0].parentNode, w = box.clientWidth / Math.max(box.clientHeight, 1) / (16 / 9);
      for (var i = 1; i < 4; i++) x += (f[i] - f[i - 1]) * r[i];
      var pos = (w < .999 ? (clamp((x - w / 2) / (1 - w), 0, 1) * 100).toFixed(2) : '50') + '% 92%', z = 'scale(' + (1.045 - .045 * clamp(v / 4, 0, 1)).toFixed(4) + ')';
      uEye.forEach(function (e) { e.style.objectPosition = pos; e.style.transform = z; });
    }
    uEye[0].parentNode.style.visibility = o < 1 ? 'inherit' : 'hidden';
    uTopBox.style.visibility = o > 0 ? 'inherit' : 'hidden'; uTopBox.style.opacity = o.toFixed(3);
    if (o > 0) sweep(uTop, Math.max(v - 4, 0));
    uList.forEach(function (u, i) { u.bar.style.transform = 'scaleX(' + (i === idx % 4 ? clamp(v - idx, 0, 1) : 0).toFixed(3) + ')'; });
    if (idx !== uIdx) { uIdx = idx; uList.forEach(function (u, i) { u.el.classList.toggle('on', i === idx % 4); }); uView.textContent = idx < 4 ? L('Artworks, furniture, props, lighting and services, and their layout', '작품·가구·소품·조명·설비의 구성과 배치') : L('Layout from above. Ceiling and upper walls removed', '위에서 본 배치. 천장과 벽 윗부분 제외'); }
  }
  function years() {                                                               // year v: 0 > 1 > 5 > 10 with holds, next picture fades in over the last
    var t = clamp(T('yrs'), 0, 1), v = t < .17 ? 0 : t < .29 ? 1 * ss(.17, .29, t) : t < .45 ? 1 : t < .59 ? 1 + 4 * ss(.45, .59, t) : t < .75 ? 5 : t < .87 ? 5 + 5 * ss(.75, .87, t) : 10;
    var sig = v.toFixed(3); if (sig === ySig) return; ySig = sig;
    var a = Math.min(Math.floor(v), 9), f = v - a;
    yImgs.forEach(function (e, i) { var o = i === a ? 1 : i === a + 1 ? f : 0; e.style.opacity = o.toFixed(3); e.style.visibility = o > 0 ? 'inherit' : 'hidden'; });
    var yr0 = Math.ceil(v - .02); yKey[0].textContent = v < .02 ? L('Start', '처음') : L(yr0 + (yr0 === 1 ? ' year' : ' years'), yr0 + '년'); var n = Math.floor(v * 6 + 1e-6); yKey[1].textContent = n + L(' / 256 cells', ' / 256칸'); ySw.forEach(function (e, i) { e.classList.toggle('on', i < n); });
  }
  var T = function (id) { return (y - S[id].top) / S[id].run; };
  var gate = function (id, w) { var s = S[id]; return clamp(1 - Math.abs(y - (s.top - VH * .5)) / (VH * (w || .5)), 0, 1); };     // 1 in the middle of the change into a section
  var past = function (id) { return y >= S[id].top - VH * .5; };
  function setPhoto(el, on) { if (on !== el.classList.contains('on')) { el.classList.toggle('on', on); if (on) $$('img[data-src]', el).forEach(function (i) { i.src = i.dataset.src; i.removeAttribute('data-src'); }); } }
  function preload(el) { $$('img[data-src]', el).forEach(function (i) { i.src = i.dataset.src; i.removeAttribute('data-src'); if (i.decode) i.decode().catch(function () { /* still loading */ }); }); }

  function loop(now) {
    requestAnimationFrame(loop);
    var dt = Math.min((now - prev) / 1000, .1); prev = now; var time = (now - t0) / 1000;
    var target = window.scrollY, k = 1 - Math.exp(-dt * 6.5); y += (target - y) * k; if (Math.abs(target - y) < .3) y = target;
    mx += (tmx - mx) * (1 - Math.exp(-dt * 3)); my += (tmy - my) * (1 - Math.exp(-dt * 3)); flash = Math.max(0, flash - dt * .9);
    if (!KK) return;

    /* sections and type */
    var ci = 0; secs.forEach(function (s, i) { if (y >= s.top - VH * .5) ci = i; });
    var cs = secs[ci];
    if (cs !== curSec) { curSec = cs; where.textContent = L(cs.en, cs.ko); $$('#menu-list button').forEach(function (b, i) { b.setAttribute('aria-current', i === ci ? 'true' : 'false'); }); if (ci >= S.prg.i) preload(us); if (ci >= S.rte.i) { preload(dn); preload(pe); } if (ci >= S.use.i) preload(yr); }
    secs.forEach(function (s) { var t = (y - s.top) / s.run; s.blocks.forEach(function (b) { var on = t >= b.a && t <= b.b; if (on !== b.on) { b.on = on; b.el.classList.toggle('on', on); } }); });
    bar.style.transform = 'scaleX(' + clamp(y / total, 0, 1).toFixed(4) + ')';
    hint.textContent = loaded < nAll ? L('Loading ', '불러오는 중 ') + Math.round(loaded / nAll * 100) + '%' : y < VH * .4 ? L('Scroll down', '아래로 스크롤') : Math.round(clamp(y / total, 0, 1) * 100) + '%';

    /* which picture is on stage */
    var inFilm = !past('lay') || y < S.lay.top, lay0 = S.c.top + S.c.run, cross = ss(lay0 + VH * .08, lay0 + VH * .62, y), modelOn = y > lay0 - 2 && !past('use');
    var camZ = 1.5, ff = frameAt(y), third = 'abc'[Math.min(Math.floor(ff / NF * 3), 2)], room = ss(DOOR - 16, DOOR, ff) * (1 - ss(ROOF - 82, ROOF - 58, ff));       // room: 1 in the bright gallery and in front of the pale cloud
    if (!portrait) room = Math.max(room, ss(-.02, .06, T('c')) * (1 - ss(.33, .46, T('c'))));
    if (inFilm) { focus = third; drawFilm(ff, mx, my); var f0 = Math.floor(ff), f1 = Math.min(f0 + 1, NF - 1); camZ = mix(CAM[f0][2], CAM[f1][2], ff - f0); }
    poster.style.display = ff < 40 && inFilm && !last ? 'block' : 'none';
    film.style.opacity = inFilm ? (1 - cross).toFixed(3) : 0; film.style.visibility = inFilm && cross < 1 ? 'visible' : 'hidden';

    drawSky(dt, mx, my);

    var dayOn = past('day') && !past('yrs') || (past('yrs') && y < S.yrs.top + VH * .2), yrOn = past('yrs') && !past('mat') || (past('mat') && y < S.mat.top + VH * .2), endOn = past('end');
    var useOn = past('use') && !past('day');
    setPhoto(us, useOn); setPhoto(dn, dayOn); setPhoto(yr, yrOn); if (yrOn) { years(); yImgs[0].parentNode.style.transform = 'translate3d(' + (-mx * 8).toFixed(1) + 'px,' + (-my * 5).toFixed(1) + 'px,0) scale(' + (1.08 - clamp(T('yrs'), 0, 1) * .06).toFixed(4) + ')'; camZ = 1.5; } setPhoto(pe, endOn);
    if (useOn) uses();
    var mk1 = useOn && uIdx === 2 ? '#f7f9fc' : ''; if (mk1 !== mk) { mk = mk1; root.style.setProperty('--mk', mk || 'inherit'); }
    if (dayOn) {
      var d = ss(.28, .72, T('day')), rr = d * 135, zz = 1.10 - clamp(T('day'), 0, 1) * .08, tr = 'translate3d(' + (-mx * 8).toFixed(1) + 'px,' + (-my * 5).toFixed(1) + 'px,0) scale(' + zz.toFixed(4) + ')';
      day.style.transform = night.style.transform = tr; var m = d >= 1 ? 'none' : 'radial-gradient(circle at 48% 46%, #000 ' + (rr - 34).toFixed(1) + '%, transparent ' + rr.toFixed(1) + '%)';
      night.style.webkitMaskImage = night.style.maskImage = m; night.style.opacity = d > 0 ? 1 : 0; camZ = 1.5;
    }
    if (endOn) pe.firstElementChild.style.transform = 'scale(' + (1.12 - clamp((y - S.end.top + VH * .5) / (VH * 1.2), 0, 1) * .1).toFixed(4) + ')';

    /* the live model */
    var st = null, offs = {};
    if (modelOn || cross > 0 && !past('use')) {
      st = state(y); var v = st;
      st.offs = offs; Object.keys(LAY).forEach(function (n) { offs[n] = LAY[n] * v.ex; }); Object.keys(UPPER).forEach(function (n) { offs[n] = (offs[n] || 0) + v.lift; });
      st.vis = { site: v.vsite, gal: v.vgal, art: v.vart, arts: v.vart * v.varts, furn: v.vroof, furns: v.vroof * v.varts, stair: v.vcore, frame: v.vglass, glass: v.vglass, core: v.vwall, coreg: v.vwall, struct: v.vstruct, cols: v.vcols, slab: v.vslab, roof: v.vroof, rcore: v.vroof, rcoreg: v.vroof, rings: v.vrings, cloud: v.vcloud, arch: v.varch, back: v.vback, route1: v.route > 0 ? 1 : 0, route2: v.route > 0 ? 1 : 0, route3: v.route > 0 ? 1 : 0 };
      var az = (v.az + mx * 3.2 * v.own) * deg, el = clamp(v.el + my * 2 * v.own, 1, 89) * deg, own = v.own, D = v.d, half = (VH / 2) / (scaleOf() * 1600) * 36 / v.lens, free = 18 * 9 / 16 / v.lens;
      if (portrait) { D *= 1 + .5 * v.clipOn * own; free = free * 1.95; st.sx = -.42 * v.ex * own; st.sy = (.10 + .16 * v.ex) * own + v.py; } else { var asp = VW / VH; if (asp < 1.6) free *= 1.6 / asp; st.sx = v.sx * 2 * own; st.sy = v.py; }
      st.tan = mix(half, free, own); st.look = [v.tx, v.ty, v.tz]; st.d = D;
      st.eye = [v.tx + D * Math.cos(el) * Math.cos(az), v.ty + D * Math.cos(el) * Math.sin(az), v.tz + D * Math.sin(el)];
      st.noCast = v.lift > 1 ? UPPER : {}; st.backRev = v.afly * 1.4167 + (v.afly > 0 ? .015 : -.01);
      st.fogc = null; camZ = st.eye[2];
      root.style.setProperty('--bg', 'rgb(' + Math.round(v.r) + ',' + Math.round(v.g) + ',' + Math.round(v.b) + ')');
    } else root.style.setProperty('--bg', past('end') ? '#8d9ab0' : past('drw') ? '#ffffff' : past('mat') ? '#6a7890' : past('use') && !past('day') ? '#eceae7' : '#8d9ab0');

    /* words behind the model */
    var word = function (n, id, a, b, dir) { var t = T(id), o = ss(a, a + .1, t) * (1 - ss(b - .08, b, t)); backs[n].style.opacity = (o * .62).toFixed(3); if (o > 0) backs[n].style.transform = 'translate3d(' + ((portrait ? 0 : 9) + dir * (t - .5) * 16).toFixed(2) + 'vw,' + (portrait ? -8 : 0) + 'vh,0)'; };
    word('lobe', 'clo', .03, .34, -1); 

    /* program words */
    var pt = T('prg'); if (pt > -.2 && pt < 1.2) words.forEach(function (w, i) { var a = [.09, .25, .43, .59, .75][i], b = [.25, .43, .59, .75, .9][i]; w.classList.toggle('on', pt >= a && (pt < b || pt > .92)); });

    /* materials */
    var mt = T('mat');
    if (mt > -.4 && mt < 1.4) { var mo = S.mat.top - target, me = mo + S.mat.run, off = mo > 0 ? mo : me < 0 ? me : 0; pbox.style.transform = off ? 'translate3d(0,' + (-off).toFixed(1) + 'px,0)' : 'none'; pbox.style.opacity = (ss(-.46, -.12, (y - S.mat.top) / VH) * (1 - ss(.16, .5, (y - S.mat.top - S.mat.run) / VH))).toFixed(3); pbox.style.visibility = pbox.style.opacity > 0 ? 'visible' : 'hidden'; }
    if (mt > -.4 && mt < 1.4) plates.forEach(function (p, i) {
      var a = i === 0 ? -1 : i * .25 - .02, o = i === 0 ? 1 : ss(a, a + .15, mt), n = i < 3 ? ss((i + 1) * .25 - .02, (i + 1) * .25 + .13, mt) : 0;
      p.style.clipPath = o >= 1 ? 'none' : 'inset(' + ((1 - o) * 100).toFixed(2) + '% 0 0 0)'; p.style.visibility = o > 0 && n < 1 ? 'inherit' : 'hidden';
      p.querySelector('img').style.transform = 'scale(' + (1.26 - .16 * clamp((mt - i * .25 + .12) / .4, 0, 1) + n * .05).toFixed(4) + ')';
      p.querySelector('.cap').style.transform = 'translate3d(0,' + ((1 - o) * 26 - n * 20).toFixed(2) + 'vh,0)';
    });

    /* drawings */
    var gt = T('drw'); if (gt > -.4 && gt < 1.4) strip.style.opacity = ss(-.42, -.06, (y - S.drw.top) / VH).toFixed(3);
    if (gt > -.4 && gt < 1.4) strip.style.transform = 'translate3d(' + (-ease0(clamp(gt, 0, 1)) * Math.max(strip.scrollWidth - VW, 0)).toFixed(1) + 'px,0,0)';

    /* plans, elevations, sections: each sheet is drawn from left to right */
    var pt2 = T('dwg'); if (pt2 > -.2 && pt2 < 1.2) sheets.forEach(function (s, i) {
      var u = pt2 * sheets.length - i, r = i ? ss(0, .36, u) : ss(-.3, .2, u), o = 1 - (i < sheets.length - 1 ? ss(.9, 1, u) : ss(.87, .965, u)), v = r > 0 && o > 0;
      s.el.style.visibility = v ? 'visible' : 'hidden'; if (!v) return;
      s.el.style.opacity = o.toFixed(3); s.cut.style.clipPath = r >= 1 ? 'none' : 'inset(-5% ' + ((1 - r) * 100).toFixed(2) + '% -5% -5%)';
      s.pen.style.left = (r * 100).toFixed(2) + '%'; s.pen.style.opacity = (ss(0, .06, r) * (1 - ss(.9, 1, r))).toFixed(3);
      if (s.wide) s.el.style.transform = portrait && VW <= 760 ? 'translate3d(' + (-ss(.12, .88, u) * Math.max(s.el.offsetWidth + s.el.offsetLeft * 2 - VW, 0)).toFixed(1) + 'px,-50%,0)' : '';
    });

    /* tone of the type */
    var dark = inFilm && cs.i < 4 && room > .5 || { lay: 1, clo: 1, arc: 1, prg: 1, use: 1, drw: 1, dwg: 1 }[cs.id]; if (cs.id === 'lay' && cross < .6) dark = 0;
    if (cs.id === 'sky' && skyOn) dark = skyTod < .42;
    var nt = dark ? '#15213a' : '#f7f9fc'; if (nt !== tone) { tone = nt; root.style.setProperty('--fg', nt); }
    shade.classList.toggle('full', cs.id === 'end');
    shade.style.opacity = (cs.id === 'yrs' ? .8 : cs.id === 'day' ? ss(-.3, .1, T('day')) * .8 : cs.id === 'end' ? 1 : cs.i < 4 ? .42 * (1 - cross) * (1 - room) * (skyOn ? ss(S.a.top - VH * .8, S.a.top - VH * .1, y) : 1) : 0).toFixed(3);

    /* mist between scenes */
    var mg = Math.max(gate('use', .62), useOn ? clamp(1 - Math.abs(clamp(T('use'), 0, 1) * 8 - 4) / .30, 0, 1) : 0, gate('day', .62), gate('yrs', .62), gate('mat', .5), gate('drw', .5), gate('end', .55)), mist = Math.max(ss(0, .86, mg), flash > 0 ? ss(0, .55, flash) : 0);
    if (stage && !stage.lost) {
      var need = !!st || mist > .004, gs = [y.toFixed(1), mx.toFixed(3), my.toFixed(3), VW, VH, dprG].join(), moving = mist > .004 && mist < .995 || gs !== glSig || st && st.route > 0;
      if ((need || glOn) && (moving || dirty)) {
        glSig = gs;
        glOn = need; stage.resize(dprG); stage.clear();
        if (st) { glc.style.opacity = cross < 1 ? Math.max(cross, 0).toFixed(3) : 1; if (cross > .002) stage.draw(st, time); } else glc.style.opacity = 1;
        if (mist > .004) { stage.mist(mist, time, (y / VH * .35) % 50, [.72, .77, .85], [.97, .975, .99]); }
      }
      if (st) { slow = slow * .96 + dt * 1000 * .04; if (slow > 30 && dprG > .8 && time > 4) { dprG = Math.max(.8, dprG * .85); slow = 16; } }
    }
    tags(y, offs);
    alt.style.opacity = cs.id === 'sky' || cs.id === 'use' || cs.id === 'mat' || cs.id === 'drw' || cs.id === 'dwg' || cs.id === 'end' ? 0 : 1; altimeter(camZ, nt);
    dirty = false;
  }

  /* ---------- menu ---------- */
  var menu = $('#menu'), ml = $('#menu-list'), opener = $('#open-menu');
  function go(id) { flash = 1; var s = S[id], to = id === 'sky' ? 0 : s.top + s.run * .05; window.scrollTo(0, to); y = to; }
  secs.forEach(function (s) { var li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = L(s.en, s.ko); s.btn = b; b.onclick = function () { shut(); go(s.id); }; li.appendChild(b); ml.appendChild(li); });
  function shut() { menu.hidden = true; opener.focus({ preventScroll: true }); }
  opener.onclick = function () { menu.hidden = false; (ml.querySelector('[aria-current="true"]') || ml.querySelector('button')).focus({ preventScroll: true }); };
  $('#close-menu').onclick = shut; $('#again').onclick = function () { go('sky'); }; $('.mark').onclick = function (e) { e.preventDefault(); go('sky'); };
  menu.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') return shut(); if (e.key !== 'Tab') return;
    var b = $$('button', menu), i = b.indexOf(document.activeElement); if (e.shiftKey && i === 0) { e.preventDefault(); b[b.length - 1].focus(); } else if (!e.shiftKey && i === b.length - 1) { e.preventDefault(); b[0].focus(); }
  });

  size(); pump(); pump(); requestAnimationFrame(loop);
  window.CG_STAGE.make($('#gl')).then(function (s) { stage = s; s.resize(dprG); dirty = true; window.CG_READY = true; }, function (e) { console.error(e); root.classList.remove('live'); });
  addEventListener('cg-lang', function () {                                    // language switched: redo every text made here
    TAGS.forEach(tagText); secs.forEach(function (s) { if (s.btn) s.btn.textContent = L(s.en, s.ko); });
    curSec = null; uIdx = -1; uSig = ySig = altLast = last = ''; dirty = true;
  });
  window.CG_DEBUG = { at: function (id, t) { var s = S[id], to = s.top + s.run * t; window.scrollTo(0, to); y = yp = to; flash = 0; skyHold = 8; return Math.round(to); } };
  }
})();
