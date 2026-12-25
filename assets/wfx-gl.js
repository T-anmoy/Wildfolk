/**
 * WILDFOLK — small shared WebGL2 toolkit (no dependencies).
 * window.wfxGL.create(canvas, fragmentSource) -> full-screen shader with an
 * adaptive resolution scale, or null when WebGL2 is not usable. Callers keep
 * their static image fallback in that case.
 */
(() => {
  if (window.wfxGL) return;
  const VERT = `#version 300 es
  void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;

  const saveData = navigator.connection && navigator.connection.saveData;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => reduced.matches || document.body.dataset.wfMotion === 'minimal';

  function create(canvas, frag, opts = {}) {
    if (saveData) return null;
    const gl = canvas.getContext('webgl2', {
      alpha: !!opts.alpha, antialias: false, depth: false, stencil: false,
      premultipliedAlpha: true, powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: !window.__wfxAllowSlowGL,
    });
    if (!gl) return null;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram();
    const vs = sh(gl.VERTEX_SHADER, VERT);
    const fs = sh(gl.FRAGMENT_SHADER, frag);
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('[wfx] shader unavailable, using still image', gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog));
      return null;
    }
    gl.useProgram(prog);
    gl.bindVertexArray(gl.createVertexArray());
    const loc = {};
    const u = (n) => (n in loc ? loc[n] : (loc[n] = gl.getUniformLocation(prog, n)));
    const units = {};
    let unit = 0;
    const api = {
      gl,
      lost: false,
      scale: 1,
      set(n, ...v) {
        const l = u(n);
        if (!l) return;
        gl['uniform' + v.length + 'f'](l, ...v);
      },
      texture(name, source, { mip = false, repeat = false } = {}) {
        if (!(name in units)) units[name] = { unit: unit++, tex: gl.createTexture() };
        const t = units[name];
        gl.activeTexture(gl.TEXTURE0 + t.unit);
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (mip) gl.generateMipmap(gl.TEXTURE_2D);
        gl.uniform1i(u(name), t.unit);
      },
      resize(maxPixels) {
        const r = canvas.getBoundingClientRect();
        const cssW = canvas.clientWidth || r.width;
        const cssH = canvas.clientHeight || r.height;
        let dpr = Math.min(window.devicePixelRatio || 1, 2) * api.scale;
        const px = cssW * cssH * dpr * dpr;
        if (px > maxPixels) dpr *= Math.sqrt(maxPixels / px);
        const w = Math.max(2, Math.round(cssW * dpr));
        const h = Math.max(2, Math.round(cssH * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          gl.viewport(0, 0, w, h);
        }
        api.set('uRes', w, h);
      },
      draw() { gl.drawArrays(gl.TRIANGLES, 0, 3); },
      // Lowers the render resolution on slow devices; never raises it again.
      _acc: 0, _n: 0, _last: 0,
      pace(now) {
        const dt = now - api._last;
        api._last = now;
        if (dt <= 0 || dt > 120) return;
        api._acc += dt;
        if (++api._n < 24) return;
        const avg = api._acc / api._n;
        api._acc = 0;
        api._n = 0;
        if (avg > 24 && api.scale > 0.42) api.scale = Math.max(0.42, api.scale * 0.8);
      },
    };
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      api.lost = true;
      canvas.dispatchEvent(new CustomEvent('wfx:lost', { bubbles: true }));
    });
    return api;
  }

  const image = (src) => new Promise((ok, no) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.decoding = 'async';
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = src;
  });

  window.wfxGL = { create, image, calm, reduced };
})();
