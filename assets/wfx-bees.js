/**
 * WILDFOLK — password page: a word painted in honey, and the bees that find it.
 * No dependencies apart from wfx-gl.js (shared toolkit). Everything is optional
 * decoration: without WebGL2 or JavaScript the word is plain honey-coloured text.
 *
 * Bee pictures: assets/wfx-bees(-s).webp, 12 headings (30° steps, clockwise) by
 * 7 rows: 0-3 walking steps, 4 level flight, 5 bank left, 6 bank right.
 */
(() => {
  const root = document.querySelector('[data-wfx-swarm]');
  if (!root || !window.wfxGL) return;
  const { create, image, calm } = window.wfxGL;
  const wordEl = root.querySelector('[data-word]');
  const paperCv = root.querySelector('[data-paper]');
  const beeCv = root.querySelector('[data-bees]');
  const D = root.dataset;
  const TAU = Math.PI * 2;
  const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const wrapA = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

  /* ------------------------------------------------------------ paper + honey */
  const PAPER = `#version 300 es
  precision highp float;
  uniform vec2 uRes,uCss; uniform float uT; uniform sampler2D uField,uLeaves;
  out vec4 o;
  float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
  vec2 F(vec2 p){return texture(uField,p/uCss).rg;}
  float leaves(vec2 p,float blur){
    vec2 w=vec2(sin(uT*.42+p.y*.0022)+.5*sin(uT*.93+p.x*.0031),cos(uT*.36+p.x*.0026)+.4*sin(uT*1.13));
    float s=max(uCss.x,uCss.y);
    vec2 a=p/(s*.86)+w*.0085+vec2(.13,.02),b=p/(s*.70)+w.yx*.0060+vec2(.47,.31);
    float n=textureLod(uLeaves,a,1.+blur).r,f=textureLod(uLeaves,b,1.5+blur).g;
    // the light comes in through a gap: keep the lower left calmer for reading
    float m=smoothstep(-.1,.75,p.x/uCss.x*.8+(1.-p.y/uCss.y)*.55);
    return (1.-.50*n*m)*(1.-.40*f*mix(.45,1.,m));
  }
  void main(){
    vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)*uCss/uRes;
    vec3 L=normalize(vec3(-.62,-.62,.92));
    float sun=leaves(p,0.);
    float fib=ns(p*vec2(.9,.11)+7.)*.5+ns(p*vec2(.13,.8))*.5, gr=h1(floor(p*1.6));
    vec3 paper=vec3(.955,.935,.868)*(1.+(fib-.5)*.035+(gr-.5)*.022);
    vec3 warm=vec3(1.,.985,.94),cool=vec3(.70,.75,.80);
    vec3 col=paper*mix(cool,warm,sun);
    vec2 f=F(p);
    // soft shadow the puddle throws on the paper, tinted by the honey
    vec2 sd=vec2(.62,.62);
    float sh=0.;for(int i=1;i<=6;i++)sh+=F(p-sd*float(i)*2.1).r;sh/=6.;
    float out_=1.-smoothstep(-.8,.8,f.g);
    col*=1.-out_*sh*vec3(.16,.34,.62)*(.35+.65*sun);
    // light that the honey focuses past its lower right edge
    float c1=F(p-sd*13.).r-F(p-sd*21.).r;col+=out_*max(c1,0.)*vec3(.30,.15,.01)*sun*.55;
    if(f.g>-1.5){
      float e=1.7;
      vec2 g=vec2(F(p+vec2(e,0)).r-F(p-vec2(e,0)).r,F(p+vec2(0,e)).r-F(p-vec2(0,e)).r)/(2.*e);
      float wob=ns(p*.021+uT*.05)-.5,wo2=ns(p*.017-uT*.04+9.)-.5;
      vec3 n=normalize(vec3(-g*15.+vec2(wob,wo2)*.16,1.));
      float t=f.r;
      vec2 rp=p-n.xy*7.*t;
      float ls=leaves(rp,.6);
      vec3 under=paper*mix(cool*.92,warm,ls);
      vec3 absb=exp(-vec3(.10,.66,3.3)*(t*1.28+.10));
      vec3 hc=under*absb;
      float foc=max(dot(n.xy,-L.xy),0.);
      hc+=vec3(1.,.52,.05)*foc*(.50*ls+.10)*(1.-t*.55);
      hc*=1.-.34*max(dot(n.xy,L.xy),0.);
      hc+=vec3(.95,.42,.02)*.10*t*ls;
      vec3 H=normalize(L+vec3(0,0,1));
      float ndh=max(dot(n,H),0.);
      float sp=pow(ndh,420.)*3.2+pow(ndh,60.)*.16;
      vec3 R=reflect(vec3(0,0,-1),n);
      float fr=.035+.965*pow(1.-n.z,4.);
      float win=smoothstep(.10,.16,R.x*-.7-R.y*.7)*smoothstep(.62,.50,length(R.xy+vec2(.33,.33)));
      vec3 env=mix(vec3(.62,.66,.62),vec3(1.,.98,.93),.5-.5*R.y);
      hc=mix(hc,env,fr*.8)+vec3(1.,.97,.88)*(sp*(.25+.75*ls)+win*.085*(.4+.6*ls));
      col=mix(col,hc,smoothstep(-.7,.7,f.g));
    }
    col*=1.-.16*pow(length((p/uCss-.5)*vec2(1.,.9)),2.2);
    col+=(h1(gl_FragCoord.xy+fract(uT))-.5)/255.;
    o=vec4(col,1.);
  }`;

  /* ------------------------------------------------------------ bee sprites */
  const BV = `#version 300 es
  layout(location=0) in vec4 aPos;   // x, y, size, rotation (css px)
  layout(location=1) in vec4 aTile;  // column, row, blur, alpha
  layout(location=2) in float aKind; // 0 bee, 1 shadow
  uniform vec2 uCss;
  out vec2 vUv; flat out vec2 vCell; flat out vec3 vP;
  void main(){
    vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);
    vec2 c=(q-.5)*aPos.z; float s=sin(aPos.w),k=cos(aPos.w);
    vec2 p=aPos.xy+vec2(c.x*k-c.y*s,c.x*s+c.y*k);
    gl_Position=vec4(p/uCss*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    vUv=q; vCell=aTile.xy; vP=vec3(aTile.zw,aKind);
  }`;
  const BF = `#version 300 es
  precision highp float;
  in vec2 vUv; flat in vec2 vCell; flat in vec3 vP;
  uniform sampler2D uAtlas; uniform float uCellPx;
  out vec4 o;
  const vec2 G=vec2(12.,7.);
  vec4 S(vec2 u,float l){
    vec2 a=(vCell+clamp(u,.012,.988))/G;
    vec2 e=smoothstep(vec2(-.004),vec2(.045),u)*smoothstep(vec2(-.004),vec2(.045),1.-u);
    return textureGrad(uAtlas,a,dFdx(vUv)/G*exp2(l),dFdy(vUv)/G*exp2(l))*e.x*e.y;
  }
  void main(){
    if(vP.z<.5){
      float b=vP.x; vec4 c;
      if(b<.35)c=S(vUv,-.35);
      else{c=vec4(0);vec2 w=(vUv-.5)*(1.+b*.07)+.5;for(int i=0;i<10;i++){float a=float(i)*2.4,r=sqrt((float(i)+.5)/10.)*b*.018;c+=S(w+vec2(cos(a),sin(a))*r,b*.45);}c*=.1;}
      o=c*vP.y;
    }else{
      float b=vP.x,s=0.;for(int i=0;i<12;i++){float a=float(i)*2.4,r=sqrt((float(i)+.5)/12.)*b;s+=S((vUv-.5)*(1.+b*1.4)+.5+vec2(cos(a),sin(a))*r,b*22.).a;}
      vec2 e=smoothstep(vec2(0),vec2(.10),vUv)*smoothstep(vec2(0),vec2(.10),1.-vUv);
      s=s/12.*e.x*e.y*vP.y; o=vec4(vec3(.16,.09,.03)*s,s);
    }
  }`;

  const glBees = (cv) => {
    const gl = cv.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, failIfMajorPerformanceCaveat: !window.__wfxAllowSlowGL });
    if (!gl) return null;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, BV));
    const fs = sh(gl.FRAGMENT_SHADER, BF);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('[wfx] bees unavailable', gl.getShaderInfoLog(fs)); return null; }
    gl.useProgram(p);
    gl.bindVertexArray(gl.createVertexArray());
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    [[0, 4, 0], [1, 4, 16], [2, 1, 32]].forEach(([l, n, off]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, off); gl.vertexAttribDivisor(l, 1); });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    return {
      gl,
      atlas(img) {
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 5);
      },
      draw(data, n, W, H, dpr) {
        const w = Math.round(W * dpr), h = Math.round(H * dpr);
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        gl.viewport(0, 0, w, h);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(gl.getUniformLocation(p, 'uCss'), W, H);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 9), gl.DYNAMIC_DRAW);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      },
    };
  };

  /* ------------------------------------------------------------ the word as a field */
  // Exact distance to the letter edge (Felzenszwalb), on a small canvas.
  const edt = (g, w, h) => {
    const INF = 1e9, n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    const pass = (len, get, put) => {
      for (let q = 0; q < len; q++) f[q] = get(q);
      let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
      for (let q = 1; q < len; q++) {
        let s;
        do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1);
        k++; v[k] = q; z[k] = s; z[k + 1] = INF;
      }
      k = 0;
      for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; }
      for (let q = 0; q < len; q++) put(q, d[q]);
    };
    for (let x = 0; x < w; x++) pass(h, (q) => g[q * w + x], (q, e) => { g[q * w + x] = e; });
    for (let y = 0; y < h; y++) pass(w, (q) => g[y * w + q], (q, e) => { g[y * w + q] = e; });
    return g;
  };

  let W = 0, H = 0, field = null, len = 40, box = null, slots = [], bees = [];
  const measure = () => {
    const r = root.getBoundingClientRect();
    W = Math.round(r.width); H = Math.round(r.height);
    const wr = wordEl.getBoundingClientRect(), cs = getComputedStyle(wordEl), fs = parseFloat(cs.fontSize);
    const k = Math.min(1, 1150 / W), w = Math.max(8, Math.round(W * k)), h = Math.max(8, Math.round(H * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.scale(k, k);
    x.font = `900 ${fs}px "WF Bangla","Noto Serif Bengali",serif`;
    x.textBaseline = 'alphabetic';
    const word = wordEl.textContent.trim(), m = x.measureText(word);
    const ink = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, iw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    const X = wr.left - r.left + (wr.width - iw) / 2 + m.actualBoundingBoxLeft, Y = wr.top - r.top + (wr.height - ink) / 2 + m.actualBoundingBoxAscent;
    x.lineJoin = 'round'; x.lineWidth = fs * 0.018; x.strokeText(word, X, Y);
    x.fillText(word, X, Y);
    const cr = root.querySelector('.wfxp__copy');
    if (cr) { const q = cr.getBoundingClientRect(); copy = { l: q.left - r.left - 30, r: q.right - r.left + 30, t: q.top - r.top - 30, b: q.bottom - r.top + 30 }; }
    box = { x: X - m.actualBoundingBoxLeft, y: Y - m.actualBoundingBoxAscent, w: iw, h: ink };
    len = clamp(ink * 0.115, 24, 54);
    const px = x.getImageData(0, 0, w, h).data, A = new Float64Array(w * h), B = new Float64Array(w * h);
    // anti-aliased edge pixels keep their sub-pixel position, so the outline stays smooth
    for (let i = 0; i < w * h; i++) { const a = px[i * 4 + 3] / 255, e = 0.5 - a; A[i] = a >= 1 ? 1e9 : a <= 0 ? 0 : Math.max(0, -e) ** 2; B[i] = a >= 1 ? 0 : a <= 0 ? 1e9 : Math.max(0, e) ** 2; }
    edt(A, w, h); edt(B, w, h);
    const sd = new Float32Array(w * h), R = fs * 0.062;
    let ht = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const s = (Math.sqrt(A[i]) - Math.sqrt(B[i])) / k; sd[i] = s;
      const q = clamp(s / R); ht[i] = s > 0 ? Math.sqrt(1 - (1 - q) ** 2) : 0;
    }
    // surface tension: round off the ridge where strokes are thinner than the puddle edge
    for (let n = 0; n < 3; n++) for (const st of [1, w]) {
      const o2 = new Float32Array(ht);
      const rr = Math.max(1, Math.round(R * k * 0.16));
      for (let i = rr * st; i < w * h - rr * st; i++) if (sd[i] > -3) { let a = 0; for (let j = -rr; j <= rr; j++) a += ht[i + j * st]; o2[i] = a / (2 * rr + 1); }
      ht = o2;
    }
    field = { w, h, k, sd, ht };
  };
  const sdAt = (x, y) => { const i = Math.round(x * field.k), j = Math.round(y * field.k); return i < 0 || j < 0 || i >= field.w || j >= field.h ? -999 : field.sd[j * field.w + i]; };

  const makeSlots = () => {
    slots = [];
    const max = W < 750 ? 52 : 98, gap = len * 0.68, pad = len * 1.2;
    for (let n = 0; n < 9000 && slots.length < max; n++) {
      const x = rnd(box.x - pad, box.x + box.w + pad), y = rnd(box.y - pad, box.y + box.h + pad), d = sdAt(x, y);
      const inside = d > len * 0.1;
      if (inside ? rnd() > 0.012 : d < -len * 0.56 || d > -len * 0.32) continue;
      if (x < len || y < len * 1.4 || x > W - len || y > H - len) continue;
      const e = 3, gx = sdAt(x + e, y) - sdAt(x - e, y), gy = sdAt(x, y + e) - sdAt(x, y - e);
      if (!inside && Math.hypot(gx, gy) < 3) continue;
      const a = inside ? rnd(TAU) : Math.atan2(gx, -gy) + rnd(-0.55, 0.55);
      if (slots.some((s) => Math.hypot(s.x - x, s.y - y) < gap * (Math.abs(wrapA(s.a - a)) < 0.9 ? 0.72 : 1.1))) continue;
      slots.push({ x, y, a, bee: null });
    }
    slots.sort(() => Math.random() - 0.5);
  };

  /* ------------------------------------------------------------ behaviour */
  // state: 0 still / feeding, 1 walking, 2 flying
  // a point to fly to that is not on top of the copy (a few still pass over it)
  let copy = null;
  const spot = () => {
    let x = 0, y = 0;
    for (let n = 0; n < 8; n++) {
      x = rnd(-60, W + 60); y = rnd(-60, H * 0.94);
      if (!copy || x > copy.r || x < copy.l || y > copy.b || y < copy.t) break;
    }
    return [x, y];
  };
  const spawn = (slot, i, still) => {
    const o = 120, wide = W >= 900, side = rnd(3) | 0;
    const [sx, sy] = wide
      ? (side === 0 ? [rnd(W * 0.5, W), -o] : side === 1 ? [W + o, rnd(H)] : [rnd(W * 0.55, W), H + o])
      : (side === 0 ? [rnd(W), -o] : side === 1 ? [W + o, rnd(H * 0.45)] : [-o, rnd(H * 0.45)]);
    const [tx0, ty0] = spot();
    const b = {
      x: sx, y: sy,
      z: rnd(60, 300), vx: 0, vy: 0, a: rnd(TAU), bank: 0, st: 2, slot, gait: rnd(4), size: rnd(0.86, 1.14),
      t: rnd(1, 7), wait: still ? 0 : 0.15 + i * 0.032 + rnd(0.5), seed: rnd(100), tx: tx0, ty: ty0, roam: rnd() < 0.3 ? 1 : 0, ox: 0, oy: 0, oa: 0, speed: rnd(0.85, 1.2), high: 0,
    };
    if (slot) slot.bee = b;
    if (still) Object.assign(b, { x: slot.x, y: slot.y, z: 0, a: slot.a, st: 0, roam: 0 });
    return b;
  };
  const free = () => { const f = slots.filter((s) => !s.bee); return f.length ? f[(rnd(f.length)) | 0] : null; };
  const leave = (b, far = 0) => {
    if (b.st === 2 && !b.slot) return;
    if (b.slot) { b.slot.bee = null; b.slot = null; }
    b.st = 2; b.t = rnd(0.9, 2.4) + far; [b.tx, b.ty] = spot(); b.high = rnd() < 0.1 ? rnd(420, 760) : rnd(70, 210);
  };
  const step = (b, dt, now) => {
    if (b.wait > 0) { b.wait -= dt; return; }
    if (b.st < 2) {
      const s = b.slot;
      b.t -= dt;
      const gx = s.x + b.ox - b.x, gy = s.y + b.oy - b.y, d = Math.hypot(gx, gy), da = wrapA(s.a + b.oa - b.a);
      if (d > 1.2 || Math.abs(da) > 0.05) {
        const sp = Math.min(d, len * 1.5 * dt), far = d > len * 0.8;
        const want = far ? wrapA(Math.atan2(gx, -gy) - b.a) : da;
        const turn = clamp(want, -4.2 * dt, 4.2 * dt);
        b.a += turn;
        if (d > 0.01) { b.x += (gx / d) * sp; b.y += (gy / d) * sp; }
        b.gait += (sp / (len * 0.42)) * 4 + Math.abs(turn) * 1.7;
      }
      if (b.t < 0) {
        b.t = rnd(1.2, 6);
        const r = rnd();
        if (r < 0.045 && !s.perch) leave(b);
        else if (r < 0.12 && !s.perch) { const n = free(); if (n && Math.hypot(n.x - b.x, n.y - b.y) < len * 5) { s.bee = null; n.bee = b; b.slot = n; } } else { b.ox = rnd(-3, 3); b.oy = rnd(-3, 3); b.oa = rnd(-0.28, 0.28); }
      }
      return;
    }
    let tx, ty, d;
    b.t -= dt;
    if (b.slot && !b.roam) { tx = b.slot.x; ty = b.slot.y; } else {
      if (Math.hypot(b.tx - b.x, b.ty - b.y) < 90) [b.tx, b.ty] = spot();
      tx = b.tx; ty = b.ty;
      if (b.t < 0 && !b.scout) { b.roam = 0; if (!b.slot) { const n = free(); if (n) { n.bee = b; b.slot = n; } else b.t = 1; } }
    }
    d = Math.hypot(tx - b.x, ty - b.y) || 1;
    const landing = b.slot && !b.roam, cruise = (W < 750 ? 250 : 370) * b.speed;
    const sp = landing ? Math.min(cruise, d * 2.3 + 26) : cruise;
    const wob = landing ? clamp(d / 170) : 1, q = now * 1.7 + b.seed;
    const nx = Math.sin(q * 1.3) + Math.sin(q * 2.9 + 1.3) * 0.7, ny = Math.cos(q * 1.1 + 2) + Math.sin(q * 2.3 + b.seed) * 0.7;
    const k = clamp(dt * (landing && d < 120 ? 6.5 : 3));
    b.vx += (((tx - b.x) / d + nx * 0.62 * wob) * sp - b.vx) * k;
    b.vy += (((ty - b.y) / d + ny * 0.62 * wob) * sp - b.vy) * k;
    b.x += b.vx * dt; b.y += b.vy * dt;
    const zt = landing ? Math.min(150, d * 0.55) : (b.high || 130) + Math.sin(q) * 30;
    b.z += (zt - b.z) * clamp(dt * (landing ? 3.4 : 1.8));
    const v = Math.hypot(b.vx, b.vy);
    let want = Math.atan2(b.vx, -b.vy);
    if (landing && d < len * 1.6) want = b.slot.a;
    const turn = clamp(wrapA(want - b.a) * clamp(dt * 9), -11 * dt, 11 * dt);
    b.a += v > 14 || landing ? turn : 0;
    b.bank += (turn / Math.max(dt, 0.001) - b.bank) * clamp(dt * 7);
    if (landing && d < 5 && b.z < 9) { b.st = 0; b.z = 0; b.ox = b.x - b.slot.x; b.oy = b.y - b.slot.y; b.oa = 0; b.vx = b.vy = 0; b.t = rnd(0.4, 5); }
  };

  /* ------------------------------------------------------------ run */
  const data = new Float32Array(9 * 2 * 220);
  const STEP = TAU / 12;
  let n = 0;
  const put = (x, y, s, r, c, row, blur, al, kind) => { data.set([x, y, s, r, c, row, blur, al, kind], n * 9); n++; };
  const collect = (now) => {
    n = 0;
    const live = bees.filter((b) => b.wait <= 0).sort((a, b) => a.z - b.z);
    const tile = (b) => {
      const i = Math.round(b.a / STEP), col = ((i % 12) + 12) % 12;
      const row = b.st === 2 ? (b.bank < -1.6 ? 5 : b.bank > 1.6 ? 6 : 4) : ((b.gait % 4) + 4) % 4 | 0;
      const shake = b.st === 2 ? Math.sin(now * 61 + b.seed * 9) * 0.03 : 0;
      return [b.a - i * STEP + shake, col, row];
    };
    const s0 = len * 1.27;
    for (const b of live) {
      const [r, c, row] = tile(b), z = b.z, sz = s0 * b.size * (1 + z * 0.0021);
      const off = 2.2 + z * 0.52, soft = 0.012 + clamp(z / 900, 0, 0.13);
      put(b.x + off * 0.75, b.y + off * 0.75, s0 * b.size * (1.0 + soft * 1.4), r, c, row, soft, 0.62 / (1 + z * 0.011), 1);
    }
    for (const b of live) {
      const [r, c, row] = tile(b), z = b.z;
      const bob = b.st === 2 ? Math.sin(now * 23 + b.seed) * 1.2 : 0;
      const blur = clamp((z - 230) / 90, 0, 6);
      put(b.x, b.y + bob, s0 * b.size * (1 + z * 0.0021) * (blur < 0.35 ? 1 : 1 + blur * 0.07), r, c, row, blur, 1, 0);
    }
  };

  let paper = null, swarm = null, last = 0, slow = 0, scale = 1, raf = 0, t0 = 0;
  const drawPaper = (t) => {
    paper.resize(1500000);
    paper.set('uCss', W, H); paper.set('uT', t);
    paper.draw();
  };
  const uploadField = () => {
    if (!paper) return;
    const gl = paper.gl, f = field, rg = new Float32Array(f.w * f.h * 2);
    for (let i = 0; i < f.w * f.h; i++) { rg[i * 2] = f.ht[i]; rg[i * 2 + 1] = f.sd[i]; }
    const one = document.createElement('canvas'); one.width = one.height = 1;
    paper.texture('uField', one);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, f.w, f.h, 0, gl.RG, gl.FLOAT, rg);
  };
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2) * scale;
  const frame = (ms) => {
    raf = requestAnimationFrame(frame);
    const raw = (ms - last) / 1000, dt = Math.min(raw, 0.04), now = (ms - t0) / 1000;
    last = ms;
    if (raw < 0.12) { slow = slow * 0.96 + (raw > 0.026 ? 0.04 : 0); if (slow > 0.6 && scale > 0.55) { scale *= 0.8; slow = 0; } }
    for (const b of bees) step(b, dt, now);
    collect(now);
    if (swarm) swarm.draw(data, n, W, H, dpr());
    if (paper && !paper.lost) { paper.pace(ms); drawPaper(now); }
  };
  const still = () => { collect(0); if (swarm) swarm.draw(data, n, W, H, dpr()); if (paper) drawPaper(2); };
  const layout = (first) => {
    measure(); makeSlots(); uploadField();
    if (first || calm()) {
      bees = slots.map((s, i) => spawn(s, i, calm()));
      if (!calm()) for (let i = 0; i < (W < 750 ? 4 : 9); i++) { const b = spawn(null, i * 6, false); b.scout = 1; b.roam = 1; b.high = i < 2 ? rnd(560, 820) : rnd(110, 300); bees.push(b); }
    } else {
      bees = bees.filter((b, i) => b.scout || i < slots.length + 9);
      bees.forEach((b) => { b.slot = null; b.st = 2; b.roam = 0; b.t = rnd(0.1, 1.2); });
    }
    if (calm()) still();
  };

  const startle = (x, y, r) => {
    for (const b of bees) if (b.st < 2 && !b.slot.perch) {
      const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy);
      if (d < r) { leave(b); const s = rnd(240, 420); b.vx = (dx / (d || 1)) * s; b.vy = (dy / (d || 1)) * s; b.tx = clamp(b.x + (dx / (d || 1)) * rnd(180, 420), 0, W); b.ty = clamp(b.y + (dy / (d || 1)) * rnd(180, 420), 0, H * 0.9); }
    }
  };

  const wire = () => {
    let px = 0, py = 0, pt = 0;
    root.addEventListener('pointermove', (e) => {
      if (calm() || e.pointerType === 'touch') return;
      const r = root.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, now = performance.now();
      const v = Math.hypot(x - px, y - py) / Math.max(8, now - pt);
      px = x; py = y; pt = now;
      if (v > 0.12) startle(x, y, len * clamp(0.9 + v * 0.9, 1, 2.6));
    }, { passive: true });
    root.addEventListener('pointerdown', (e) => {
      if (calm() || e.target.closest('input, button, summary, a, .password-modal__content')) return;
      const r = root.getBoundingClientRect(); startle(e.clientX - r.left, e.clientY - r.top, len * 4);
    }, { passive: true });

    // One bee settles on the field for every character typed. Only the length is
    // read, never the value; the password goes straight to Shopify.
    const field_ = root.querySelector('input[type="password"]');
    let perch = [];
    const sync = () => {
      if (calm()) return;
      const want = Math.min(field_.value.length, 14);
      while (perch.length > want) { const s = perch.pop(); if (s.bee) leave(s.bee); }
      const r = root.getBoundingClientRect(), f = field_.getBoundingClientRect();
      while (perch.length < want) {
        const i = perch.length, s = { x: f.left - r.left + len * 0.6 + i * Math.min(len * 0.72, (f.width - len) / 14), y: f.bottom - r.top + len * 0.5 + rnd(-2, 2), a: rnd(-0.35, 0.35), perch: 1, bee: null };
        const near = bees.filter((b) => !(b.slot && b.slot.perch) && b.wait <= 0).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[rnd(4) | 0];
        if (!near) return;
        if (near.slot) near.slot.bee = null;
        Object.assign(near, { slot: s, st: 2, roam: 0, scout: 0, t: 9 }); s.bee = near; perch.push(s);
      }
    };
    if (field_) {
      field_.addEventListener('input', sync);
      const det = field_.closest('details');
      if (det) det.addEventListener('toggle', () => { if (!det.open) { while (perch.length) { const s = perch.pop(); if (s.bee) leave(s.bee); } } else sync(); });
      if (field_.getAttribute('aria-invalid') === 'true') bees.forEach((b) => { b.roam = 1; b.t = rnd(1.5, 3.5); });
      field_.form.addEventListener('submit', () => { if (!calm()) bees.forEach((b) => { leave(b, 4); b.high = rnd(300, 900); b.speed *= 1.8; }); });
    }
    let rz = 0, lw = W, lh = H;
    new ResizeObserver(() => {
      clearTimeout(rz);
      rz = setTimeout(() => { const r = root.getBoundingClientRect(); if (Math.abs(r.width - lw) < 2 && Math.abs(r.height - lh) < 2) return; lw = r.width; lh = r.height; layout(false); }, 180);
    }).observe(root);
    window.wfxGL.reduced.addEventListener('change', () => { cancelAnimationFrame(raf); layout(true); if (!calm()) { last = t0 = performance.now(); raf = requestAnimationFrame(frame); } });
  };

  (async () => {
    try { await document.fonts.load('900 100px "WF Bangla"', wordEl.textContent); } catch { /* system Bengali font */ }
    const small = innerWidth < 750;
    let atlas, leaves;
    try { [atlas, leaves] = await Promise.all([image(small ? D.atlasS : D.atlas), image(D.leaves)]); } catch { return; }
    paper = create(paperCv, PAPER);
    if (paper) {
      paper.texture('uLeaves', leaves, { mip: true, repeat: true });
      paperCv.addEventListener('wfx:lost', () => root.classList.remove('is-honey'));
    }
    swarm = glBees(beeCv);
    if (swarm) { swarm.atlas(atlas); beeCv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); swarm = null; }); }
    if (!paper && !swarm) return;
    layout(true);
    if (paper) root.classList.add('is-honey');
    root.classList.add('is-live');
    wire();
    window.__wfxSwarm = { bees: () => bees, slots: () => slots };
    if (!calm()) { last = t0 = performance.now(); raf = requestAnimationFrame(frame); }
  })();
})();
