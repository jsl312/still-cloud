/* Still Cloud: opening scene. Ray-marched clouds form and dissolve around the rendered building, seen from film frame 0. */
(function () {
  'use strict';
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; }, mix = function (a, b, t) { return a + (b - a) * t; }, ss = function (a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  var VS = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';

  /* tiling noise: r = billowy base shape, g = fine detail */
  var NOISE = `#version 300 es
precision highp float; uniform float z, S; out vec4 o;
vec3 hash(vec3 p, float n) { p = mod(p, n); uvec3 q = uvec3(ivec3(p)) * uvec3(1597334673u, 3812015801u, 2798796415u); uint h = q.x ^ q.y ^ q.z; uvec3 r = h * uvec3(1597334673u, 3812015801u, 2798796415u); r ^= r >> 15; return vec3(r) / 4294967295.; }
float worley(vec3 p, float n) { p *= n; vec3 i = floor(p), f = p - i; float d = 1e3; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int k = -1; k <= 1; k++) { vec3 g = vec3(x, y, k), r = g + hash(i + g, n) - f; d = min(d, dot(r, r)); } return 1. - sqrt(min(d, 1.)); }
float grad(vec3 p, float n) { p *= n; vec3 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.); float r = 0.;
  for (int k = 0; k < 8; k++) { vec3 c = vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1), w = mix(1. - u, u, c); r += w.x * w.y * w.z * dot(hash(i + c, n) * 2. - 1., f - c); } return r; }
void main() { vec3 p = vec3(gl_FragCoord.xy / S, z);
  float pe = 0., a = 1., n = 4.; for (int i = 0; i < 4; i++) { pe += a * grad(p, n); a *= .5; n *= 2.; } pe = clamp(pe * .62 + .5, 0., 1.);
  float w1 = worley(p, 4.), w2 = worley(p, 8.), w3 = worley(p, 16.), w4 = worley(p, 24.);
  float wf = w1 * .62 + w2 * .26 + w3 * .12, base = mix(wf, pe, .3);
  o = vec4(clamp((base - .18) / .68, 0., 1.), clamp((w2 * .6 + w3 * .28 + w4 * .12 - .1) / .75, 0., 1.), pe, 1.); }`;

  var N = 16;
  var CLOUD = `#version 300 es
precision highp float; precision highp sampler3D;
layout(location=0) out vec4 oF; layout(location=1) out vec4 oB;
uniform sampler3D NT; uniform sampler2D hF, hB, dT, rT; uniform vec2 vis; uniform vec2 res; uniform vec4 map; uniform vec3 lens; uniform float seed, keep, T; uniform int steps;
uniform vec4 P[${N}], R[${N}]; uniform vec3 eye, ax, ay, az; uniform vec2 ringE;
uniform vec4 deck; uniform float hide; uniform vec3 sunD, sunC, ambT, ambB, hazeC, lampC; uniform vec2 haze;
const float FAR = 118.; float FR = 1.; bool big = true;
float ringSd(vec3 p) { vec3 w = eye + ax * p.x + ay * p.y + az * p.z; vec2 e = w.xy / vec2(24., 17.2); float k = max(length(e), .05); float d = k * (k - 1.) / max(length(w.xy / vec2(576., 295.8)), 1e-3); return length(vec2(d, (w.z - 15.1) * 1.02)); }
/* cover: > 0 inside a cloud. sd: rough distance to the nearest cloud */
float cover(vec3 p, out float sd, out float hgt) {
  float c = -9.; sd = 1e4; hgt = .5;
  for (int i = 0; i < ${N}; i++) { float e = P[i].w; if (e < .01) continue; vec3 q = p - P[i].xyz; q.y -= (q.x * q.x) * R[i].w * .004 / R[i].x; float low = step(q.y, 0.); vec3 r = R[i].xyz; r.y *= mix(1., .62, low); vec3 u = q / r; float l = length(u);
    sd = min(sd, (l - 1.35) * min(min(r.x, r.y), r.z)); float b = 1. - l - (1. - e) * .9; if (b > c) { c = b; hgt = clamp(q.y / r.y * .5 + .5, 0., 1.); FR = P[i].z < FAR ? 8. : 1.; big = true; } }
  if (ringE.x > .01) { float d = ringSd(p), rr = ringE.y; sd = min(sd, (d - rr * 1.35) * .8); float b = (1. - d / rr) - (1. - ringE.x) * .95; if (b > c) { c = b; hgt = .62; FR = 3.1; big = false; } }
  if (deck.x > .01) { float wz = eye.z + ay.z * p.y + az.z * p.z, dz = wz - deck.y; sd = min(sd, abs(dz) - deck.z * 1.4); float b = 1. - abs(dz) / deck.z - (1. - deck.x) * 1.15; if (b > c) { c = b; hgt = clamp(dz / deck.z * .5 + .5, 0., 1.); FR = 1.7; big = false; } }
  return c;
}
float dens(vec3 p, float c, float lod, bool fine) {
  if (c < -.4) return 0.; vec3 q = p * .0058 * FR + vec3(T * .0085, -T * .005, T * .0035);
  float n0 = textureLod(NT, q * (big ? .62 : .37) + .31, lod).r, n = textureLod(NT, q * (big ? 1.6 : 1.), lod).r; float d = c * (big ? 1.5 : 1.55) + (n0 - (big ? .50 : .55)) * (big ? 1.55 : 1.7) + (n - .56) * 1.35; if (d <= 0.) return 0.;
  if (fine) { vec3 v = q + vec3(-T * .003, T * .006, 0.); float f = textureLod(NT, v * 3.9, lod).g * .54 + textureLod(NT, v * 9.7, lod).g * .28 + textureLod(NT, v * 23.1, lod).g * .18; d -= (1. - f) * .52 * (1. - smoothstep(.0, .9, d)); }
  return clamp(d * 2.8, 0., 1.);
}float hg(float c, float g) { float g2 = g * g; return (1. - g2) / (12.566 * pow(1. + g2 - 2. * g * c, 1.5)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec2 px = gl_FragCoord.xy / res; vec2 im = map.xy + vec2(px.x, 1. - px.y) * map.zw;               /* point in the 1600 x 900 picture, centred */
  vec3 rd = normalize(vec3(im.x / lens.x, -(im.y - lens.y) / lens.x, 1.)); float rz = rd.z, ls = lens.z;
  vec2 iu = vec2(im.x / 1600. + .5, im.y / 900. + .5), ie = vec2(2.2 / 1600., 0.); float dv = max(texture(dT, iu).r, max(max(texture(dT, iu + ie).r, texture(dT, iu - ie).r), max(texture(dT, iu + ie.yx * 1.8).r, texture(dT, iu - ie.yx * 1.8).r))); bool solid = dv > 20. / 112. && abs(im.x) < 800. && abs(im.y) < 450. && (vis.y > .001 || vis.x > .001 && texture(rT, vec2(im.x / 1600. + .5, im.y / 900. + .5)).a > .5); float SPLIT = solid ? 20. / dv : FAR, END = solid && hide > .995 ? SPLIT + .05 : 900.;
  vec3 col = vec3(0); float tr = 1.; vec4 front = vec4(0, 0, 0, 1); bool cut = false, skipped = true;
  float t = 22. / rz, j = ign(gl_FragCoord.xy + seed * 5.588238), mu = dot(rd, sunD);
  float ph = mix(hg(mu, .66), hg(mu, -.22), .5) * 6.0 + .36;
  for (int i = 0; i < steps; i++) {
    float z = t * rz; if (!cut && z > SPLIT) { front = vec4(col, tr); col = vec3(0); cut = true; if (tr < .015) { tr = 0.; break; } tr = 1.; } if (z > END) break;
    vec3 p = rd * t; float sd, h, sc = mix(.34, 1., smoothstep(60., 240., z)); float c = cover(p, sd, h), st = (2.3 + z * .0095) * sc * ls;
    if (sd > st * .6) { float nt = t + sd * .94; if (!cut && nt * rz > SPLIT) nt = max((SPLIT + .01) / rz, t + .05); t = nt; skipped = true; continue; }
    if (skipped) { skipped = false; t += j * st; continue; }
    float d = dens(p, c, ls > 1.5 ? .7 : 0., true) * (1. - smoothstep(480., 860., z));
    if (d > .004) {
      float hk = big ? .5 : 1., od = 0., ls2 = 2.4 * sc, lt = ls2 * (.3 + .7 * j);
      for (int k = 0; k < 5; k++) { vec3 lp = p + sunD * lt; float a, b; float lc = cover(lp, a, b); if (a > 0.) { if (k > 1) break; } else od += dens(lp, lc, 1., false) * ls2; lt += ls2; ls2 *= 1.8; }
      od *= .15 / sc * mix(1., .55, smoothstep(110., 300., z) * step(hk, .6));
      float be = exp(-od) * .80 + exp(-od * .30) * .26 + exp(-od * .08) * .07, pw = 1. - .62 * exp(-d * 4.);
      vec3 w = eye + ax * p.x + ay * p.y + az * p.z; float lampD = length(w - vec3(0., 0., 12.));
      vec3 L = sunC * be * ph * pw + mix(ambB, ambT, smoothstep(.1, 1., h)) * (.50 + .50 * (1. - d)) + lampC * exp(-max(lampD - 24., 0.) * .05);
      L = mix(L, hazeC, (1. - exp(-max(z - 90., 0.) * haze.x)) * haze.y * hk);
      float ab = 1. - exp(-d * .17 / sc * st); col += tr * ab * L; tr *= 1. - ab;
      if (tr < .012) { if (cut) break; t = max(t, SPLIT / rz); }
    }
    t += st;
  }  vec4 back = vec4(col, tr); if (!cut) { front = back; back = vec4(0, 0, 0, 1); } if (front.a < .5) back = mix(vec4(front.rgb / max(1. - front.a, .01), 0.), back, smoothstep(0., .5, front.a));
  vec2 uv = gl_FragCoord.xy / res; oF = mix(vec4(front.rgb, 1. - front.a), texture(hF, uv), keep); oB = mix(vec4(back.rgb, 1. - back.a), texture(hB, uv), keep);
}`;

  var COMP = `#version 300 es
precision highp float; precision highp sampler3D;
out vec4 o; uniform vec2 res; uniform vec4 rect; uniform vec2 par; uniform sampler2D cF, cB, tR, tD, tK, tN, tP, tQ; uniform vec4 pr; uniform vec2 pw; uniform sampler3D NT;
uniform vec4 tod; uniform vec4 show; uniform vec3 s0, s1, s2, s3, s4, ground; uniform float stars, T, portrait, expo; uniform vec4 glow; uniform vec3 glowC; uniform vec2 has;
vec3 sky(float v) { float x[5] = float[5](-.42, 0., .25, .44, 1.); vec3 k[5] = vec3[5](s0, s1, s2, s3, s4); vec3 c = vec3(0); float w = 0.; for (int i = 0; i < 5; i++) { float d = (clamp(v, -.6, 1.1) - x[i]) / (i == 4 ? .24 : i == 0 ? .2 : .115), g = exp(-.5 * d * d) + 1e-5; c += k[i] * g; w += g; } return c / w; }
float h21(vec2 p) { p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
vec4 cubic(sampler2D t, vec2 uv) { vec2 sz = vec2(textureSize(t, 0)), p = uv * sz - .5, f = fract(p); p -= f; vec2 w0 = (1. - f) * (1. - f) * (1. - f), w1 = 4. - 6. * f * f + 3. * f * f * f, w3 = f * f * f, w2 = 6. - w0 - w1 - w3, a = w0 + w1, b = w2 + w3, x = (p - .5 + w1 / a) / sz, y = (p + 1.5 + w3 / b) / sz;
  return (texture(t, x) * a.x + texture(t, vec2(y.x, x.y)) * b.x) * a.y / 36. + (texture(t, vec2(x.x, y.y)) * a.x + texture(t, y) * b.x) * b.y / 36.; }
vec3 tone(vec3 c) { c *= expo; c = c * (1. + c * .03) / (1. + c * .66); return pow(max(c, 0.), vec3(1. / 2.2)); }
vec3 over(vec3 u, vec4 c) { if (c.a < .002) return u; return mix(u, tone(c.rgb / c.a), clamp(c.a, 0., 1.)); }
void main() {
  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y), q = (px - rect.xy) / rect.zw, uv = gl_FragCoord.xy / res; vec2 cu = (uv - .5) * .96 + .5;
  vec2 pdx = vec2(1. / (rect.z * pr.z), 0.), pdy = vec2(0., 1. / (rect.w * pr.w)); float asp = rect.z / rect.w; vec3 c = sky(q.y);
  vec2 gd = (q - glow.xy) * vec2(asp, 1.); c = mix(c, glowC, glow.z * exp(-dot(gd, gd) * glow.w));
  if (stars > .003) { vec2 g = px / max(res.y, 1.) * 46.; vec2 id = floor(g); float r = h21(id); if (r > .80) { vec2 f = fract(g) - .5 - (vec2(h21(id + 7.), h21(id + 19.)) - .5) * .7; float s = exp(-dot(f, f) * (900. + 2600. * h21(id + 3.))); c += stars * s * (.35 + .65 * h21(id + 11.)) * (.8 + .2 * sin(T * 1.3 + r * 90.)) * smoothstep(.52, .1, q.y) * vec3(.9, .95, 1.); } }
  vec4 B = cubic(cB, cu + par * .18), F = cubic(cF, cu + par), M = vec4(F.rgb + B.rgb * (1. - F.a), 1. - (1. - F.a) * (1. - B.a)); vec3 flat0 = over(c, M); float la = 0.;
  c = over(c, B);
  if (q.x > 0. && q.x < 1. && show.x + show.y > .001) {
    vec2 tu = vec2(q.x, q.y); vec4 L = vec4(0); float fade = 1.;
    if (portrait > .5) fade = 1. - smoothstep(.84, 1., q.y);
    if (q.y > 0. && q.y < 1.) {
      vec4 ring = texture(tR, tu);
      float n1 = texture(NT, vec3(q * vec2(asp, 1.) * .62, .37)).r * .65 + texture(NT, vec3(q * vec2(asp, 1.) * 1.9, .71)).r * .35;
      float m1 = smoothstep(0., .34, show.x * 1.34 - (1. - n1));
      float keepR = ring.a * m1;
      vec4 bd = vec4(0); if (tod.x > .001) bd += texture(tD, tu) * tod.x; if (tod.y > .001) bd += texture(tK, tu) * tod.y; if (tod.z > .001) bd += texture(tN, tu) * tod.z;
      vec2 pu = (tu - pr.xy) / pr.zw; if (pw.x + pw.y > .001 && pu.x > 0. && pu.x < 1. && pu.y > 0. && pu.y < 1.) { vec4 pg = textureGrad(tP, pu, pdx, pdy) * pw.x + textureGrad(tQ, pu, pdx, pdy) * pw.y; bd = bd * (1. - pg.a) + pg; }
      float m2 = 0.; if (show.y > .001) { vec2 rd = (q - vec2(.478, .46)) / vec2(.30, .24); float far = length(rd) * .34, n2 = texture(NT, vec3(q * vec2(asp, 1.) * .45, .13)).r; m2 = smoothstep(0., .34, show.y * 1.95 - far * .62 - n2 * .5); }
      L = bd * max(keepR, m2);      L *= fade;
    }
    if (portrait > .5 && show.y > .5) { float g = smoothstep(.80, 1., q.y) * smoothstep(.5, 1., show.y); c = mix(c, ground, g); }
    c = c * (1. - L.a) + L.rgb; la = L.a;
  }
  c = mix(flat0, over(c, F), smoothstep(0., .25, max(la, portrait * step(.8, q.y) * step(.5, show.y))));
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
  o = vec4(c, 1.);
}`;

  var H = function (s) { var n = parseInt(s.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  /* colour sets: day, sunset, night, dawn, film frame 0 */
  var SET = [
    { s: ['#2f6fb4', '#4687c8', '#79aede', '#b9d5ec', '#dbe8f3'], ground: '#cdcac9', sun: [3.5, 3.32, 3.05], d: [-.70, .64, -.12], at: [.36, .47, .64], ab: [.19, .28, .42], hz: [.50, .68, .92], lamp: [0, 0, 0], st: 0, g: [.04, -.05, .30, 1.6], gc: '#e9f3fb' },
    { s: ['#4d5c8c', '#6c74a4', '#b58fa6', '#f0b596', '#e9b7a0'], ground: '#989494', sun: [3.1, 1.62, .95], d: [-.80, .24, .46], at: [.40, .37, .56], ab: [.26, .22, .33], hz: [.80, .46, .34], lamp: [.10, .05, .02], st: 0, g: [.02, .44, .75, 3.0], gc: '#ffd0a0' },
    { s: ['#080f20', '#0e1a34', '#1a2c50', '#2b426b', '#22365a'], ground: '#2b2628', sun: [.20, .27, .42], d: [.55, .66, .10], at: [.030, .045, .085], ab: [.014, .022, .045], hz: [.028, .050, .100], lamp: [.52, .27, .12], st: 1, g: [.85, .05, .10, 3.0], gc: '#5d7aa8' },
    { s: ['#4f6590', '#7287b0', '#b3aebc', '#eac6ae', '#d9bfb2'], ground: '#7f7d80', sun: [3.0, 2.0, 1.45], d: [-.84, .26, .30], at: [.40, .43, .58], ab: [.26, .26, .37], hz: [.72, .55, .48], lamp: [.10, .05, .02], st: 0, g: [.98, .42, .55, 3.0], gc: '#ffdcb8' },
    { s: ['#878e97', '#898f98', '#9c9791', '#99938f', '#7a7c84'], ground: '#686a65', sun: [2.5, 1.75, 1.35], d: [-.78, .36, .22], at: [.40, .39, .45], ab: [.27, .25, .30], hz: [.42, .36, .34], lamp: [.12, .07, .04], st: 0, g: [.12, .4, 0, 3], gc: '#9c9791' }
  ].map(function (o) { o.s = o.s.map(H); o.ground = H(o.ground); o.gc = H(o.gc); return o; });
  var lerp = function (a, b, t) { return typeof a === 'number' ? mix(a, b, t) : a.map(function (x, i) { return lerp(x, b[i], t); }); };

  var LAYERS = {}, want = {};
  window.CG_LAYER = function (name, b64) {
    var s = atob(b64), n = s.length, b = new Uint8Array(n); for (var i = 0; i < n; i++) b[i] = s.charCodeAt(i);
    var im = new Image(); im.onload = function () { LAYERS[name] = im; if (want[name]) want[name](im); }; im.src = URL.createObjectURL(new Blob([b], { type: 'image/webp' }));
  };

  /* drifting clouds: [screen x, screen y, depth, size x, size y, size z, life s, phase s, drift]. screen -1..1, size as a share of the view height */
  var PUFF = [
    [-.82, .40, 380, 1.0, .46, .70, 47, 0, .16], [.86, .46, 420, .95, .56, .70, 53, 23, .14], [.10, .44, 470, .80, .30, .60, 44, 31, .12],
    [-.50, .66, 260, .50, .26, .36, 34, 5, .34], [.46, .74, 300, .60, .28, .42, 39, 19, .28], [-.06, .50, 330, .42, .20, .32, 37, 12, .24], [.92, .52, 250, .40, .24, .32, 31, 8, .30],
    [-1.02, .36, 62, .30, .18, .22, 27, 5, .50], [1.02, -.30, 54, .32, .18, .22, 33, 20, .46], [.34, .42, 44, .15, .08, .10, 19, 9, .7], [-.32, .02, 40, .13, .07, .10, 23, 16, .75]
  ];
  var bump = function (c, x) { return ss(c - .8, c, x) * (1 - ss(c, c + .8, x)); };
  window.CG_SKY = {
    /* progress -> what is on screen */
    state: function (p) {
      var x = p * 17.4, tod = ss(9.3, 10.2, x) + ss(11.5, 12.4, x) + ss(13.7, 14.6, x) + ss(15.8, 17.0, x);                      // x: screen heights
      return { tod: tod, vap: ss(1.4, 2.4, x) * (1 - ss(2.75, 4.0, x)), ring: ss(2.0, 3.25, x), build: ss(4.05, 5.6, x), sea: 1 - ss(3.9, 5.85, x), all: 1 - ss(15.9, 17.1, x), mid: 1 - ss(1.0, 2.0, x) * .75,
        prog: ss(4.05, 5.6, x), zoom: ss(7.0, 8.7, x) * (1 - ss(15.5, 17.1, x)), rate: 1 + 2.2 * (bump(9.75, x) + bump(11.95, x) + bump(14.15, x) + bump(16.3, x)) };
    },
    make: function (cv, cam) {
      var gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) return null;
      var me = { lost: false, ready: false, q: 1 };
      cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); me.lost = true; });
      var half = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
      function prog(fs) {
        var p = gl.createProgram(); [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(p, s); p['s' + x[0]] = s; });
        gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error((gl.getShaderInfoLog(p['s' + gl.FRAGMENT_SHADER]) || '') + gl.getProgramInfoLog(p));
        var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var k = gl.getActiveUniform(p, i).name; u[k.replace('[0]', '')] = gl.getUniformLocation(p, k); }
        return { p: p, u: u };
      }
      var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      var pn = prog(NOISE), pc = prog(CLOUD), pm = prog(COMP);

      /* noise volume */
      var SZ = 96, vol = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_3D, vol); gl.texStorage3D(gl.TEXTURE_3D, 4, gl.RGBA8, SZ, SZ, SZ);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_3D, x[0], x[1]); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SZ, SZ); gl.useProgram(pn.p); gl.uniform1f(pn.u.S, SZ);
      for (var z = 0; z < SZ; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, vol, 0, z); gl.uniform1f(pn.u.z, (z + .5) / SZ); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_3D, vol); gl.generateMipmap(gl.TEXTURE_3D);

      /* building layers */
      var tex = {}, has = {}; ['ring', 'depth', 'day', 'dusk', 'night', 'prog0', 'prog1', 'prog2', 'prog3'].forEach(function (n) {
        var t = tex[n] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        var put = function (im) {
          if (me.lost) return; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); if (n !== 'depth') gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, n === 'depth' ? gl.NEAREST : gl.LINEAR_MIPMAP_LINEAR); if (n === 'depth') gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); has[n] = 1; me.ready = has.ring && has.depth && has.day && has.dusk && has.night;
        };
        if (LAYERS[n]) put(LAYERS[n]); else want[n] = put;
      });
      me.load = function () { me.load = function () { }; (function next(l) { if (!l.length) return; var s = document.createElement('script'); s.async = true; s.src = 'film/sky-' + l[0] + '.js'; s.onload = s.onerror = function () { s.remove(); next(l.slice(1)); }; document.head.appendChild(s); })(['ring', 'day', 'prog0', 'dusk', 'prog1', 'night', 'prog2', 'prog3']); };

      /* cloud buffers: two sets, swapped every frame */
      var buf = [0, 1].map(function () { return { f: gl.createFramebuffer(), a: gl.createTexture(), b: gl.createTexture(), w: 0, h: 0 }; }), cw = 0, ch = 0, cur = 0, fresh = 0;
      function size(b) {
        if (b.w === cw && b.h === ch) return; b.w = cw; b.h = ch;
        gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.activeTexture(gl.TEXTURE0);
        [b.a, b.b].forEach(function (t, i) {
          gl.bindTexture(gl.TEXTURE_2D, t); if (half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, cw, ch, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cw, ch, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]); });
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
        });
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      }      var bind = function (unit, t, loc, kind) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind || gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };

      /* film camera, frame 0 */
      var f = [cam[3] - cam[0], cam[4] - cam[1], cam[5] - cam[2]], fl = Math.hypot(f[0], f[1], f[2]); f = f.map(function (v) { return v / fl; });
      var hq = Math.hypot(f[0], f[1]), r = [f[1] / hq, -f[0] / hq, 0], u = [-f[0] * f[2] / hq, -f[1] * f[2] / hq, hq], K = 1600 * cam[6] / 36, shy = cam[7] * 1600;
      var P = new Float32Array(N * 4), R = new Float32Array(N * 4), seedN = 0, hash = function (n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

      /* o: {p, clock, w, h, rect:[x,y,w,h] px without the mouse, mx, my, dpr, portrait, settle} */
      me.draw = function (o) {
        if (me.lost || o.w < 16 || o.h < 16 || !(o.rect[2] > 0)) return; var s = window.CG_SKY.state(o.p), c = o.clock, i0 = Math.min(Math.floor(s.tod), 3), tt = s.tod - i0, A = SET[i0], B = SET[i0 + 1], L = function (k) { return lerp(A[k], B[k], tt); };
        var k1600 = 1600 / o.rect[2], mw = o.w * k1600, mh = o.h * k1600, mx0 = -o.rect[0] * k1600 - 800, my0 = -o.rect[1] * k1600 - 450, cx = mx0 + mw / 2, cy = my0 + mh / 2, over = 1 / .96;
        var hx = mw / 2 / K, hy = mh / 2 / K, unit = Math.min(hy, hx * 1.15), n = 0;
        var add = function (x, y, z, rx, ry, rz, e, tilt) { if (e < .01 || n >= N) return; P.set([(cx / K + x * hx) * z, (-(cy - shy) / K + y * hy) * z, z, e], n * 4); R.set([rx * unit * z, ry * unit * z, rz * unit * z, tilt || 0], n * 4); n++; };
        PUFF.forEach(function (q, i) {
          var ph = (c + q[7]) / q[6], cyc = Math.floor(ph), a = ph - cyc, e = Math.min(ss(0, .34, a), 1 - ss(.58, 1, a)) * s.all, h1 = hash(cyc * 13 + i * 7.7), h2 = hash(cyc * 5 + i * 3.1 + 4), front = q[2] < 118;
          var x = q[0] + (h1 - .5) * .36 + (a - .5) * q[8], y = q[1] + (h2 - .5) * .16, sz = .85 + hash(cyc + i * 9.3) * .4; if (o.portrait) sz *= clamp(1.25 - (hx / hy - .46) * 1.8, .78, 1.25);
          if (front) e *= .94; if (i === 9 || i === 10) e *= s.mid;
          add(x, y, q[2], q[3] * sz, q[4] * sz, q[5] * sz, e, 0);
        });
        for (var m = n; m < N; m++) { P[m * 4 + 3] = 0; }

        var q = me.q, full = o.w * o.h, px = Math.min(full, 800000) * q, sc = Math.sqrt(px / full) ; cw = Math.max(64, Math.round(o.w * sc)); ch = Math.max(64, Math.round(o.h * sc)); if (o.w !== me.vw || o.h !== me.vh) { me.vw = o.w; me.vh = o.h; fresh = 0; } buf.forEach(function (b) { if (!b.w) size(b); });
        var zoomed = me.rw && Math.abs(o.rect[2] / me.rw - 1) > 2e-4; me.rw = o.rect[2]; var reps = o.settle || 1; gl.disable(gl.BLEND); gl.bindVertexArray(vao);
        for (var rep = 0; rep < reps; rep++) {
          var src = buf[cur], dst = buf[cur ^= 1]; seedN = (seedN + 1) % 64; size(dst); gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, cw, ch); gl.useProgram(pc.p); var U = pc.u;
          gl.uniform2f(U.res, cw, ch); gl.uniform4f(U.map, cx - mw / 2 * over, cy - mh / 2 * over, mw * over, mh * over); gl.uniform3f(U.lens, K, shy, q < .45 ? 1.7 : q < .8 ? 1.3 : 1); gl.uniform1f(U.seed, seedN); gl.uniform1f(U.keep, fresh < 1 ? 0 : Math.min(1 - 1 / (fresh + 1), zoomed && reps === 1 ? .6 : .86)); fresh++;
          gl.uniform1f(U.T, c); gl.uniform1i(U.steps, q < .45 ? 80 : 120); gl.uniform4fv(U.P, P); gl.uniform4fv(U.R, R); gl.uniform3f(U.eye, cam[0], cam[1], cam[2]); gl.uniform3fv(U.ax, r); gl.uniform3fv(U.ay, u); gl.uniform3fv(U.az, f);
          gl.uniform2f(U.ringE, s.vap, 8.2); var d = L('d'), dl = Math.hypot(d[0], d[1], d[2]); gl.uniform3f(U.sunD, d[0] / dl, d[1] / dl, d[2] / dl); gl.uniform3fv(U.sunC, L('sun')); gl.uniform3fv(U.ambT, L('at')); gl.uniform3fv(U.ambB, L('ab')); gl.uniform3fv(U.hazeC, L('hz')); gl.uniform3fv(U.lampC, L('lamp').map(function (v) { return v * s.build; })); gl.uniform2f(U.haze, .0034, .86);
          bind(0, vol, U.NT, gl.TEXTURE_3D); bind(3, tex.depth, U.dT); bind(4, tex.ring, U.rT); gl.uniform2f(U.vis, s.ring, s.build); gl.uniform1f(U.hide, has.day ? s.build : 0); gl.uniform4f(U.deck, s.sea, -5, 13, 0); bind(1, src.a, U.hF); bind(2, src.b, U.hB); gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (cv.width !== o.w || cv.height !== o.h) { cv.width = o.w; cv.height = o.h; }
        gl.viewport(0, 0, o.w, o.h); gl.useProgram(pm.p); var V = pm.u, S = L('s'), G = L('g'), out = buf[cur];
        var w = [0, 0, 0]; w[[0, 1, 2, 1, 1][i0]] += 1 - tt; w[[0, 1, 2, 1, 1][i0 + 1]] += tt; var names = ['day', 'dusk', 'night'], okAll = w.every(function (v, i) { return v < .001 || has[names[i]]; });
        if (!okAll) w = has.day ? [1, 0, 0] : w;
        gl.uniform2f(V.res, o.w, o.h); gl.uniform4f(V.rect, o.rect[0] - o.mx * 10 * o.dpr, o.rect[1] - o.my * 6 * o.dpr, o.rect[2], o.rect[3]); gl.uniform2f(V.par, o.mx * 26 * o.dpr / o.w, -o.my * 14 * o.dpr / o.h);
        gl.uniform4f(V.tod, w[0], w[1], w[2], 0); gl.uniform4f(V.show, has.ring && has.day ? s.ring : 0, has.day ? s.build : 0, 0, 0); ['s0', 's1', 's2', 's3', 's4'].forEach(function (k, i) { gl.uniform3fv(V[k], S[i]); }); gl.uniform3fv(V.ground, L('ground'));
        gl.uniform1f(V.stars, Math.pow(L('st'), 2)); gl.uniform1f(V.T, o.clock); gl.uniform1f(V.portrait, o.portrait ? 1 : 0); gl.uniform1f(V.expo, 1.15); gl.uniform4f(V.glow, G[0], G[1], G[2], G[3]); gl.uniform3fv(V.glowC, L('gc')); gl.uniform2f(V.has, has.day ? 1 : 0, 0);
        bind(0, vol, V.NT, gl.TEXTURE_3D); bind(1, out.a, V.cF); bind(2, out.b, V.cB); bind(3, tex.ring, V.tR); bind(4, tex.day, V.tD); bind(5, tex.dusk, V.tK); bind(6, tex.night, V.tN); var g0 = 'prog' + i0, g1 = 'prog' + Math.min(i0 + 1, 3); bind(7, tex[g0], V.tP); bind(8, tex[g1], V.tQ);
        gl.uniform4f(V.pr, .23, .57481, .42479, .22); gl.uniform2f(V.pw, okAll && has[g0] ? (1 - tt) * s.prog : 0, okAll && i0 < 3 && has[g1] ? tt * s.prog : 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
        me.info = [cw, ch, n];
      };
      (function () {                                                                  // time one small cloud picture and choose the starting detail
        var o = { p: 0, clock: 11, w: 480, h: 270, rect: [0, 0, 480, 270], mx: 0, my: 0, dpr: 1, portrait: false }, px1 = new Uint8Array(4), t;
        var wait = function () { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px1); };
        me.draw(o); wait(); t = performance.now(); me.draw(o); me.draw(o); wait(); t = (performance.now() - t) / 2; me.ms = t; me.q = clamp(6 / t * 129600 / 800000, .07, 1);
      })();
      me.gl = gl; return me;
    }
  };
})();
