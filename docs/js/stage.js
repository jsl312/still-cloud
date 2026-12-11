/* Cloud Gallery: real-time model stage (plain WebGL2, no library). Z is up, units are metres. */
(function () {
  'use strict';
  var hex = function (h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { return Math.pow(v / 255, 2.2); }); };
  var PAL = ['#f1f2f3', '#d9d7d2', '#5b524b', '#bd8e62', '#f0eeea', '#ccd2d9', '#5b8aa6', '#52714f', '#dba43c', '#b7c1ce', '#232d3e', '#fff3dd', '#c9ced4', '#7c899b', '#31435f', '#ffffff', '#ff9b4a', '#bcd6e4', '#35567e', '#23938f'];
  var PROG = ['#ffffff', '#f2934a', '#8b6fd0', '#5a86b8', '#169c9a', '#6aa35a'];
  var dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; };
  var cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
  var norm = function (a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  function mul(a, b) { var r = new Float32Array(16); for (var c = 0; c < 4; c++) for (var i = 0; i < 4; i++) r[c * 4 + i] = a[i] * b[c * 4] + a[4 + i] * b[c * 4 + 1] + a[8 + i] * b[c * 4 + 2] + a[12 + i] * b[c * 4 + 3]; return r; }
  function view(e, t, up) {
    var f = norm([t[0] - e[0], t[1] - e[1], t[2] - e[2]]), r = norm(cross(f, up || [0, 0, 1])), u = cross(r, f);
    return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, e), -dot(u, e), dot(f, e), 1]);
  }

  var COMMON = 'precision highp float;precision highp int;\n' +
    'float h31(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\n' +
    'float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}\n';
  var VS = '#version 300 es\n' + COMMON +
    'layout(location=0) in vec3 aP;layout(location=1) in float aI;layout(location=2) in vec3 aN;layout(location=3) in float aA;layout(location=4) in vec4 aX;\n' +
    'uniform mat4 uVP,uSM;uniform vec3 uOff;uniform float uQ,uPc,uLobe,uGap,uFly,uDist,uSpread;uniform sampler2D uTex;uniform vec2 uAxis;\n' +
    'out vec3 vW,vM,vN;out vec4 vS;out float vA,vI,vD;flat out vec4 vX;\n' +
    'void main(){vec3 p=aP/uQ,n=normalize(aN);vD=0.;vM=p;\n' +
    ' if(uPc>0.&&aI>.5){int id=int(aI+.5);vec4 a=texelFetch(uTex,ivec2(id,0),0),b=texelFetch(uTex,ivec2(id,1),0);float e=clamp(uFly*(1.+uSpread)-a.w*uSpread,0.,1.);float s=e*e*(3.-2.*e);\n' +
    '  if(uPc<1.5){int lb=((id-1)/8)*8+1;vec3 c=(texelFetch(uTex,ivec2(lb+1,0),0).xyz+texelFetch(uTex,ivec2(lb+5,0),0).xyz)*.5;vec2 r=normalize(c.xy);p.xy+=r*uLobe;vec3 q=a.xyz+vec3(r*uLobe,0.);p=q+(p-q)*(1.-uGap*.055-s*.18);p+=b.xyz*uDist*s;p.z+=s*s*uDist*.25;vD=smoothstep(.45,1.,e);}\n' +
    '  else{float o=b.w;vec3 q=a.xyz;p=q+(p-q)*(1.-uGap*.05-s*.1);p+=b.xyz*uDist*s*o;p.z+=s*.12*uDist*o;vD=mix(smoothstep(0.,.45,e),smoothstep(.5,1.,e),o);}}\n' +
    ' p+=uOff;vW=p;vN=n;vA=aA;vI=aI;vX=aX;vS=uSM*vec4(p+n*.07,1.);gl_Position=uVP*vec4(p,1.);}';
  var CUT = 'uniform float uVis,uRev,uClip,uClipOn;\n' +
    'float keep(float d,out float edge){edge=1.;if(uClipOn>.5&&vM.y<uClip)discard;float x=1.-(1.-d)*uVis;if(x>.002){float n=ns(vM*.9)*.65+ns(vM*2.7)*.35;n=mix(n,clamp(vM.z/24.,0.,1.),.25);float k=n*.86+.07-x*1.02+.0;edge=k/.09;if(k<0.)discard;}if(uRev<.9995&&vI/65535.>uRev)discard;return 1.;}\n';
  var IN = 'in vec3 vW,vM,vN;in vec4 vS;in float vA,vI,vD;flat in vec4 vX;\n';
  var FS = '#version 300 es\n' + COMMON + 'precision highp sampler2DShadow;\n' + IN + CUT +
    'uniform vec3 uPal[20],uPro[6],uSun,uEye,uSkyC,uGndC,uFog;uniform float uPO[6];uniform float uProg,uShade,uNight,uGlass,uFogA,uTexel,uWarm,uT;uniform sampler2DShadow uSh;out vec4 o;\n' +
    'float sh(){vec3 q=vS.xyz/vS.w*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.)return 1.;float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture(uSh,vec3(q.xy+vec2(i,j)*uTexel*1.35,q.z-.0007));return s/9.;}\n' +
    'void main(){float edge;keep(vD,edge);int m=int(vX.x+.5),pr=int(vX.y+.5);vec3 n=normalize(vN),v=normalize(uEye-vW);bool back=!gl_FrontFacing;vec3 c=uPal[m];\n' +
    ' if(uGlass>.5){if(dot(n,v)<0.)n=-n;float f=pow(1.-max(dot(n,v),0.),3.);vec3 g=mix(uPal[17],vec3(1),f*.6)*(.55+.45*(1.-uNight));float a=(.10+.42*f)*uVis;o=vec4(pow(g,vec3(1./2.2))*a,a);return;}\n' +
    ' if(back&&vX.z>.5&&uClipOn>.5){o=vec4(pow(vec3(.018,.028,.052),vec3(1./2.2)),1.);return;}\n' +
    ' if(back)n=-n;\n' +
    ' if(uProg>0.){vec3 pale=vec3(dot(c,vec3(.3,.6,.1)))*.35+.5;vec3 t=pr>0?mix(pale,uPro[pr],uPO[pr]):pale;if(m==10||m==6)t=c;c=mix(c,t,uProg);}\n' +
    ' if(vX.w>.5){float q=vM.y/.145,w=fwidth(q);c*=1.-.22*(1.-smoothstep(.04,.04+w*1.2,abs(fract(q)-.5)))*clamp(1.2-w*1.6,0.,1.)*step(.5,n.z);}\n' +
    ' float s=mix(1.,sh(),uShade);float l=max(dot(n,uSun),0.);float ao=mix(.32,1.,vA);vec3 amb=mix(uGndC,uSkyC,n.z*.5+.5);\n' +
    ' vec3 col=c*(amb*ao+vec3(1.,.955,.89)*(l*s*(.78-.45*uNight)));\n' +
    ' float fr=pow(1.-max(dot(n,v),0.),4.);col+=uSkyC*fr*.16*ao;\n' +
    ' if(m==15){float w=smoothstep(19.5,8.8,vM.z);col=mix(col,col*vec3(1.,.93,.86)+vec3(1.,.50,.20)*(.05+.40*uNight)*w,uWarm);col+=vec3(1.,.82,.62)*uNight*.16*uWarm;if(back)col=col*.72+vec3(1.,.66,.38)*(.10+.2*uNight)*uWarm;}\n' +
    ' if(m==8||m==9){vec3 r=reflect(-v,n);col=c*mix(uGndC,vec3(1.15),smoothstep(-.3,.7,r.z))*(.5+.5*ao)+pow(max(dot(r,uSun),0.),24.)*.9;}\n' +
    ' if(m==6){vec3 r=reflect(-v,n);float w=ns(vec3(vM.xy*1.4,uT*.5));col=mix(c*.55,uSkyC*.95,.25+.6*pow(1.-abs(dot(n,v)),3.))*(.92+.16*w)*(.45+.55*s);}\n' +
    ' if(m==11)col=vec3(1.15,1.02,.82);\n' +
    ' if(m==16){float head=smoothstep(.02,0.,abs(vI/65535.-uRev))*step(uRev,.999);float pulse=.5+.5*sin(vI/65535.*120.-uT*3.);col=vec3(1.25,.50,.14)*(.82+.25*pulse+head*1.2);}\n' +
    ' if(m==14&&uRev<.999){col+=vec3(1.,.6,.25)*smoothstep(.05,0.,uRev-vI/65535.);}\n' +
    ' if(uClipOn>.5){float d=abs(vM.y-uClip);float w=fwidth(vM.y)*1.4+.05;if(m!=14&&m!=18)col=mix(vec3(1.2,.58,.22),col,smoothstep(w*.6,w,d));}\n' +
    ' col=mix(vec3(1.3,.72,.34),col,clamp(edge,0.,1.));\n' +
    ' col=mix(col,uFog,uFogA);col=col/(1.+max(col-vec3(.82),0.)*.6);o=vec4(pow(max(col,0.),vec3(1./2.2)),1.);}';
  var FD = '#version 300 es\n' + COMMON + IN + CUT + 'void main(){float e;keep(vD,e);}';
  var GV = '#version 300 es\nprecision highp float;layout(location=0) in vec2 aQ;uniform mat4 uVP,uSM;uniform float uZ;out vec3 vW;out vec4 vS;void main(){vW=vec3(aQ*130.,uZ);vS=uSM*vec4(vW,1.);gl_Position=uVP*vec4(vW,1.);}';
  var GF = '#version 300 es\nprecision highp float;precision highp sampler2DShadow;in vec3 vW;in vec4 vS;uniform sampler2DShadow uSh;uniform float uTexel,uA,uClip,uClipOn,uBlob,uNight;uniform vec3 uInk;out vec4 o;\n' +
    'void main(){if(uClipOn>.5&&vW.y<uClip)discard;vec3 q=vS.xyz/vS.w*.5+.5;float s=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++)s+=texture(uSh,vec3(clamp(q.xy,0.,1.)+vec2(i,j)*uTexel*1.6,q.z-.0008));s/=25.;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)s=1.;\n' +
    ' float r=length(vW.xy/vec2(1.15,1.));float f=smoothstep(105.,40.,r);float e=length(vW.xy/vec2(24.,18.));float b=smoothstep(1.7,.6,e)*uBlob;float a=uA*f*max((1.-s)*.30,b*.16);vec3 c=uInk;\n' +
    ' float g=uNight*smoothstep(2.0,.7,e)*.34*uA;o=vec4(c*a+vec3(1.,.62,.32)*g*.55,max(a,g*.35));}';
  var FV = '#version 300 es\nlayout(location=0) in vec2 aQ;out vec2 vU;void main(){vU=aQ*.5+.5;gl_Position=vec4(aQ,0.,1.);}';
  var FF = '#version 300 es\n' + COMMON + 'in vec2 vU;uniform float uM,uT,uAsp,uZoom;uniform vec3 uC1,uC2;out vec4 o;\n' +
    'float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+vec3(3.1,1.7,2.3);a*=.5;}return s;}\n' +
    'void main(){vec2 p=(vU-.5)*vec2(uAsp,1.);float z=1./(.55+uZoom*1.1);vec2 q=p*3.*z;float w=fb(vec3(q*.8,uT*.06));float n=fb(vec3(q+w*1.7+vec2(uT*.03,-uT*.02),uT*.05+uZoom));float n2=fb(vec3(q*2.1-w,uT*.08+4.));\n' +
    ' float m=uM*1.75;float a=smoothstep(1.02-m,1.42-m,n+.22*n2+.18*(1.-length(p)*.6));a=mix(a,1.,smoothstep(.82,1.,uM));float lit=smoothstep(.3,.85,n2*.6+n*.55);vec3 c=mix(uC1,uC2,lit*.8+.2*vU.y);o=vec4(c*a,a);}';

  function Stage(canvas, M, raw) {
    var gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    function prog(v, f) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (x) {
        var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s);
      });
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
      return { p: p, u: u };
    }
    var P = prog(VS, FS), PD = prog(VS, FD), PG = prog(GV, GF), PF = prog(FV, FF);
    var nb = M.nv * 16, ib = M.ni * 4;
    var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(raw, 0, nb), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(raw, nb, ib), gl.STATIC_DRAW);
    [[3, gl.SHORT, false, 0], [1, gl.UNSIGNED_SHORT, false, 6], [3, gl.BYTE, true, 8], [1, gl.UNSIGNED_BYTE, true, 11], [4, gl.UNSIGNED_BYTE, false, 12]].forEach(function (a, i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, a[0], a[1], a[2], 16, a[3]); });
    var quad = gl.createVertexArray(); gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    var ptex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ptex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, M.np, 2, 0, gl.RGBA, gl.FLOAT, new Float32Array(raw.slice(nb + ib)));
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); });
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var SZ = Math.min(window.innerWidth < 800 ? 1024 : 2048, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    var stex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, stex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SZ, SZ, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    var fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, stex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    var pal = new Float32Array([].concat.apply([], PAL.map(hex))), pro = new Float32Array([].concat.apply([], PROG.map(hex)));
    var sun = norm([-.42, -.62, 1.0]); this.vp = null; this.offs = {}; var self = this;
    gl.enable(gl.DEPTH_TEST);

    function parts(U, S, depth, glass) {
      var off = S.offs;
      M.draws.forEach(function (d) {
        var isG = d.n === 'glass' || d.n === 'coreg' || d.n === 'rcoreg'; if (isG !== glass) return;
        var vis = S.vis[d.n]; if (vis === undefined || vis <= .002) return;
        if (depth && (d.n.slice(0, 5) === 'route' || S.noCast[d.n])) return;
        var o = off[d.n] || 0; gl.uniform3f(U.uOff, 0, 0, o); gl.uniform1f(U.uVis, vis);
        var pc = d.n === 'cloud' ? 1 : d.n === 'arch' ? 2 : 0; gl.uniform1f(U.uPc, pc);
        if (pc) { gl.uniform1f(U.uLobe, pc === 1 ? S.lobe : 0); gl.uniform1f(U.uGap, pc === 1 ? S.gap : S.agap); gl.uniform1f(U.uFly, pc === 1 ? S.fly : S.afly); gl.uniform1f(U.uDist, pc === 1 ? S.dist : S.adist); gl.uniform1f(U.uSpread, pc === 1 ? 3.2 : 2.4); }
        gl.uniform1f(U.uRev, d.n === 'rings' ? S.ring : d.n === 'back' ? S.backRev : d.n.slice(0, 5) === 'route' ? S.route : 1);
        gl.uniform1f(U.uClipOn, S.clipOn > .5 && d.n.slice(0, 5) !== 'route' && d.n !== 'art' && d.n !== 'furn' ? 1 : 0);
        gl.drawElements(gl.TRIANGLES, d.c, gl.UNSIGNED_INT, d.s * 4);
      });
    }
    this.resize = function (dpr) { var w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
    this.clear = function () { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); };
    this.matrices = function (S, w, h) {
      var t = S.tan, a = w / h, n = Math.max(S.d * .04, .15), f = S.d * 2 + 320;
      var pr = new Float32Array([1 / (t * a), 0, 0, 0, 0, 1 / t, 0, 0, -S.sx, -S.sy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
      self.vp = mul(pr, view(S.eye, S.look)); return self.vp;
    };
    this.draw = function (S, time) {
      var w = canvas.width, h = canvas.height, U, R = S.sr, c = [S.look[0] * S.sf, S.look[1] * S.sf, S.sc];
      self.matrices(S, w, h);
      var le = [c[0] + sun[0] * 160, c[1] + sun[1] * 160, c[2] + sun[2] * 160];
      var lv = view(le, c), lp = new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -2 / 340, 0, 0, 0, -1, 1]); lp[14] = -(340 + 2 * 0) / 340 + 0; var sm = mul(lp, lv);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ptex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
      if (S.shade > .01) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SZ, SZ); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(PD.p); U = PD.u; gl.bindVertexArray(vao);
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
        gl.uniformMatrix4fv(U.uVP, false, sm); gl.uniform1f(U.uQ, M.q); gl.uniform1i(U.uTex, 0); gl.uniform1f(U.uClip, S.clip); parts(U, S, true, false); gl.disable(gl.POLYGON_OFFSET_FILL);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.bindTexture(gl.TEXTURE_2D, stex);
      if (S.ground > .01) {
        gl.useProgram(PG.p); U = PG.u; gl.bindVertexArray(quad); gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniformMatrix4fv(U.uVP, false, self.vp); gl.uniformMatrix4fv(U.uSM, false, sm); gl.uniform1f(U.uZ, -.14 + S.gz); gl.uniform1i(U.uSh, 1); gl.uniform1f(U.uTexel, 1 / SZ); gl.uniform1f(U.uA, S.ground); gl.uniform1f(U.uClip, S.clip); gl.uniform1f(U.uClipOn, S.clipOn > .5 ? 1 : 0); gl.uniform1f(U.uBlob, S.blob); gl.uniform1f(U.uNight, S.night * S.warm * (S.vis.cloud || 0)); gl.uniform3fv(U.uInk, [.06, .09, .17]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
      }
      gl.useProgram(P.p); U = P.u; gl.bindVertexArray(vao);
      gl.uniformMatrix4fv(U.uVP, false, self.vp); gl.uniformMatrix4fv(U.uSM, false, sm); gl.uniform1f(U.uQ, M.q); gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uSh, 1); gl.uniform1f(U.uTexel, 1 / SZ);
      gl.uniform3fv(U.uPal, pal); gl.uniform3fv(U.uPro, pro); gl.uniform1fv(U.uPO, new Float32Array([0, S.p1, S.p2, S.p3, S.p4, S.p5])); gl.uniform1f(U.uProg, S.prog);
      var k = S.night; gl.uniform3f(U.uSkyC, .80 - .50 * k, .86 - .48 * k, .96 - .40 * k); gl.uniform3f(U.uGndC, .46 - .30 * k, .46 - .27 * k, .50 - .20 * k);
      gl.uniform3fv(U.uSun, sun); gl.uniform3fv(U.uEye, S.eye); gl.uniform3fv(U.uFog, S.fogc || [1, 1, 1]); gl.uniform1f(U.uFogA, S.fog || 0);
      gl.uniform1f(U.uShade, S.shade); gl.uniform1f(U.uNight, k); gl.uniform1f(U.uWarm, S.warm); gl.uniform1f(U.uClip, S.clip); gl.uniform1f(U.uT, time);
      gl.uniform1f(U.uGlass, 0); parts(U, S, false, false);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1f(U.uGlass, 1); parts(U, S, false, true); gl.depthMask(true); gl.disable(gl.BLEND);
    };
    this.mist = function (m, time, zoom, c1, c2) {
      if (m < .004) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(PF.p); gl.bindVertexArray(quad); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      var U = PF.u; gl.uniform1f(U.uM, m); gl.uniform1f(U.uT, time); gl.uniform1f(U.uAsp, canvas.width / canvas.height); gl.uniform1f(U.uZoom, zoom); gl.uniform3fv(U.uC1, c1); gl.uniform3fv(U.uC2, c2);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    };
    this.project = function (p, w, h) { var v = self.vp; if (!v) return null; var x = v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12], y = v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13], q = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15]; return q <= 0 ? null : [(x / q * .5 + .5) * w, (.5 - y / q * .5) * h]; };
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); self.lost = true; });
  }
  window.CG_STAGE = {
    make: function (canvas) {
      var M = window.CG_MODEL, s = atob(M.z), n = s.length, b = new Uint8Array(n); for (var i = 0; i < n; i++) b[i] = s.charCodeAt(i); M.z = null;
      return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(function (raw) { return new Stage(canvas, M, raw); });
    }
  };
})();
