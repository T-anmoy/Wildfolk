/**
 * WILDFOLK — page conductor. Vanilla, passive listeners, one rAF per frame.
 * Everything here is an enhancement: with no JS every section reads as plain content.
 */
(() => {
  if (window.wfx) return;
  const root = document.documentElement;
  const calm = () => window.wfxGL ? window.wfxGL.calm() : matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => t * t * (3 - 2 * t);
  const design = () => window.Shopify && window.Shopify.designMode;
  root.classList.add('wfx-js');
  root.classList.toggle('wfx-calm', calm());

  /* ---- real light over the Sundarbans (21.95 N, 88.90 E) ---- */
  const LAT = 21.95, LON = 88.9, RAD = Math.PI / 180;
  function sunAltitude(date) {
    const d = date / 864e5 - 10957.5; // days since J2000
    const g = (357.529 + 0.98560028 * d) * RAD;
    const L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
    const e = 23.439 * RAD;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
    const dec = Math.asin(Math.sin(e) * Math.sin(L));
    const lst = (280.46061837 + 360.98564736629 * d + LON) * RAD;
    return Math.asin(Math.sin(LAT * RAD) * Math.sin(dec) + Math.cos(LAT * RAD) * Math.cos(dec) * Math.cos(lst - ra)) / RAD;
  }
  function moonLit(date) { // share of the disc that is lit
    const age = ((date / 864e5 - 10962.76) % 29.530588853 + 29.530588853) % 29.530588853;
    return (1 - Math.cos((age / 29.530588853) * 2 * Math.PI)) / 2;
  }
  const IST = 330;
  const istMinutes = (date) => Math.floor(((date / 6e4 + IST) % 1440 + 1440) % 1440);
  const clock = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
  const words = (alt, m) => alt > 12 ? 'daylight' : alt > -1 ? (m < 720 ? 'early light' : 'evening light') : alt > -12 ? (m < 720 ? 'before dawn' : 'dusk') : 'night';

  /* ---- entrances ---- */
  const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
  function entrances(scope) {
    scope.querySelectorAll('[data-words]:not([data-split])').forEach((el) => {
      el.dataset.split = '1';
      let i = 0;
      const walk = (node) => [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const f = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((t) => {
            if (!t.trim()) { f.append(t); return; }
            const w = document.createElement('span'); w.className = 'w';
            const s = document.createElement('span'); s.textContent = t; s.style.setProperty('--w', i++);
            w.append(s); f.append(w);
          });
          n.replaceWith(f);
        } else if (n.nodeType === 1) walk(n);
      });
      if (!calm()) walk(el);
      seen.observe(el);
    });
    scope.querySelectorAll('[data-in], [data-frame]').forEach((el) => seen.observe(el));
    if (design()) scope.querySelectorAll('[data-in], [data-frame], [data-words]').forEach((el) => el.classList.add('is-in'));
  }

  /* ---- scroll scenes ---- */
  const scenes = new Map();
  let ticking = false;
  const tick = () => { ticking = false; scenes.forEach((fn, el) => { const r = el.getBoundingClientRect(); if (r.bottom > -innerHeight && r.top < innerHeight * 2) fn(r); }); };
  const ask = () => { if (!ticking) { ticking = true; requestAnimationFrame(tick); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask, { passive: true });

  function river(sec) {
    const delta = sec.querySelector('wfx-delta');
    const stage = sec.querySelector('.wfx-river__stage');
    let intro = calm() ? 1 : 0;
    const start = performance.now();
    const apply = (r) => {
      const p = calm() ? 0 : clamp(-r.top / Math.max(1, r.height - innerHeight));
      const base = (innerWidth < innerHeight ? 0.5 : 0.62) * intro;
      const fill = base + (1.02 - base) * ease(seg(p, 0, 0.6));
      const flood = ease(seg(p, 0.52, 0.9));
      delta && delta.set && delta.set({ fill, flood, zoom: 1 + 0.03 * (1 - intro) + 0.30 * ease(seg(p, 0, 0.8)) });
      stage.style.setProperty('--flood', flood);
      stage.style.setProperty('--title', 1 - seg(p, 0.10, 0.30));
      stage.style.setProperty('--line', ease(seg(p, 0.80, 0.95)));
      stage.classList.toggle('is-past', p > 0.3);
      const t = stage.querySelector('.wfx-river__title');
      if (t) t.inert = p > 0.3;
      const n = stage.querySelector('.wfx-now');
      if (n) n.inert = p > 0.3;
    };
    scenes.set(sec, apply);
    if (!calm()) {
      const run = (now) => {
        intro = ease(clamp((now - start - 700) / 4200));
        apply(sec.getBoundingClientRect());
        if (intro < 1 && sec.isConnected) requestAnimationFrame(run);
      };
      requestAnimationFrame(run);
    } else apply(sec.getBoundingClientRect());

    const now = sec.querySelector('[data-now]');
    const range = now && now.querySelector('input');
    const time = now && now.querySelector('[data-time]');
    const label = now && now.querySelector('[data-label]');
    const back = now && now.querySelector('button');
    let live = true;
    const show = () => {
      const real = Date.now();
      let at = real;
      if (range && !live) at = real + (range.value - istMinutes(real)) * 6e4;
      const m = istMinutes(at), alt = sunAltitude(at);
      if (range && live) range.value = m;
      if (range) range.setAttribute('aria-valuetext', `${clock(m)}, ${words(alt, m)}`);
      if (time) time.textContent = clock(m);
      if (label) label.textContent = live ? `in the Sundarbans now: ${words(alt, m)}` : `in the Sundarbans: ${words(alt, m)}`;
      if (back) back.hidden = live;
      if (delta && delta.set) delta.set({ sun: alt, moon: moonLit(at) });
    };
    if (range) range.addEventListener('input', () => { live = false; show(); });
    if (back) back.addEventListener('click', () => { live = true; show(); range.focus({ preventScroll: true }); });
    show();
    customElements.whenDefined('wfx-delta').then(() => { apply(sec.getBoundingClientRect()); show(); });
    const timer = setInterval(() => sec.isConnected ? live && show() : clearInterval(timer), 20000);
  }

  function harvests(sec) {
    const jar = sec.querySelector('wfx-jar');
    const stage = sec.querySelector('.wfx-harvests__stage');
    const panels = [...sec.querySelectorAll('.wfx-harvest')];
    const stops = [...sec.querySelectorAll('.wfx-depth button')];
    const two = panels.length > 1;
    let picked = 0, last = 0;
    const place = () => {
      const m = innerWidth < 990;
      const o = m ? { x: 0.5, y: 0.315, scale: 0.47 } : { x: 0.68, y: 0.46, scale: 0.74 };
      stage.style.setProperty('--jx', o.x * 100 + '%'); stage.style.setProperty('--jy', o.y * 100 + '%'); stage.style.setProperty('--js', o.scale * 100 + 'svh');
      return o;
    };
    const on = (i, ready) => {
      panels.forEach((p, k) => { const v = ready && k === i; p.classList.toggle('is-on', v); p.inert = !v; });
      stops.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    };
    const apply = (r) => {
      const len = Math.max(1, r.height - innerHeight);
      const p = clamp(-r.top / len);
      let out, depth;
      if (calm()) { out = 1; depth = picked; } else {
        out = 1 - Math.pow(1 - seg(p, 0, two ? 0.30 : 0.7), 1.5);
        depth = two ? ease(seg(p, 0.48, 0.84)) : 0;
      }
      const o = place();
      if (jar && jar.set) { jar.set({ out, depth, ...o }); if (!calm()) jar.nudge(clamp((p - last) * 9, -0.5, 0.5)); }
      last = p;
      const ready = ease(seg(out, 0.72, 1));
      stage.style.setProperty('--ready', ready); stage.style.setProperty('--depth', depth);
      stage.classList.toggle('is-deep', depth > 0.5);
      on(depth > 0.5 ? 1 : 0, out > 0.86);
      const d = sec.querySelector('.wfx-depth'); if (d) d.inert = ready < 0.5;
    };
    const go = (i, smooth = true) => {
      if (calm()) { picked = i; apply(sec.getBoundingClientRect()); return; }
      const top = sec.getBoundingClientRect().top + scrollY, len = sec.offsetHeight - innerHeight;
      scrollTo({ top: top + len * (two ? (i ? 0.92 : 0.38) : 0.9), behavior: smooth ? 'smooth' : 'auto' });
    };
    stops.forEach((b, i) => b.addEventListener('click', () => go(i)));
    document.querySelectorAll(`a[href="#${sec.id}"], a[href="#harvests"]`).forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); go(0); }));
    if (location.hash === '#harvests') setTimeout(() => go(0, false), 60);
    scenes.set(sec, apply); apply(sec.getBoundingClientRect());
    customElements.whenDefined('wfx-jar').then(() => apply(sec.getBoundingClientRect()));
  }

  function stagedJar(el) { // product page
    const jar = el.querySelector('wfx-jar');
    const put = () => {
      const m = innerWidth < 990, o = { x: 0.5, y: m ? 0.52 : 0.5, scale: m ? 0.70 : 0.70 };
      el.style.setProperty('--jx', '50%'); el.style.setProperty('--jy', o.y * 100 + '%'); el.style.setProperty('--js', el.clientHeight * o.scale + 'px'); el.style.setProperty('--ready', 1);
      if (jar.set) jar.set({ out: 1, depth: 0, ...o });
    };
    put(); addEventListener('resize', put, { passive: true });
    customElements.whenDefined('wfx-jar').then(put);
    if (!calm()) setTimeout(() => { if (!jar.set) return; jar.tiltT = [0.16, 0]; jar.wake(); setTimeout(() => { jar.tiltT = [0, 0]; jar.wake(); }, 650); }, 1500);
  }

  function comb(sec) {
    const aim = (x, y) => { sec.style.setProperty('--lx', x + 'px'); sec.style.setProperty('--ly', y + 'px'); };
    sec.style.setProperty('--lr', Math.max(26, Math.min(56, innerWidth / 26)) + 'rem');
    let own = false;
    sec.addEventListener('pointermove', (e) => { own = e.pointerType !== 'touch'; const r = sec.getBoundingClientRect(); aim(e.clientX - r.left, e.clientY - r.top); }, { passive: true });
    scenes.set(sec, (r) => { // touch screens: the light travels as you scroll
      if (own || calm()) return;
      const p = clamp((innerHeight - r.top) / (innerHeight + r.height));
      aim(r.width * (0.12 + 0.8 * p), r.height * (0.28 + 0.24 * Math.sin(p * 6)));
    });
  }

  function thread(sec) {
    const svg = sec.querySelector('.wfx-thread__svg');
    if (!svg) return;
    let len = 0, line, drop;
    const draw = () => {
      const R = sec.getBoundingClientRect(), W = R.width, H = sec.offsetHeight, m = W < 750;
      const hd = sec.querySelector('.wfx-thread__head'), hb = hd ? hd.offsetTop + hd.offsetHeight : 0;
      const pts = [[W * 0.93, -40], [W * (m ? 0.95 : 0.93), hb * 0.8]];
      sec.querySelectorAll('.wfx-step').forEach((st, i) => {
        const s = st.getBoundingClientRect(), y = s.top - R.top, h = s.height;
        const pic = st.querySelector('.wfx-step__media');
        if (pic) {
          const q = pic.getBoundingClientRect(), left = q.left - R.left;
          if (m) { // phones: run down the outer edge beside the words, cross only in the gaps
            const edge = i % 2 ? 8 : W - 8, side = i % 2 ? left + 22 : left + q.width - 22, qb = q.bottom - R.top;
            pts.push([side, y + 40], [side, qb - 70], [edge, qb + 50], [edge, y + h]);
            return;
          }
          const inner = i % 2 ? left + (m ? 26 : 18) : left + q.width - (m ? 26 : 18);
          pts.push([inner, y + h * 0.12], [inner + (i % 2 ? -1 : 1) * W * 0.035, y + h * (m ? 0.42 : 0.62)]);
        } else if (m) pts.push([i % 2 ? 8 : W - 8, y], [i % 2 ? 8 : W - 8, y + h]);
        else pts.push([W * (i % 2 ? 0.80 : 0.22), y + h * 0.5]);
      });
      pts.push([W * 0.5, H - (m ? 90 : 170)], [W * 0.5, H + 10]);
      let d = `M${pts[0]}`;
      for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [x, y] = pts[i], k = (y - b) * 0.52; d += `C${a} ${b + k} ${x} ${y - k} ${x} ${y}`; }
      const w = m ? 9 : 17;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = `<g class="t"><path d="${d}" stroke="#a75607" stroke-width="${w}"/><path d="${d}" stroke="#ee9b14" stroke-width="${w * 0.74}"/><path d="${d}" stroke="#ffd98a" stroke-width="${w * 0.16}" transform="translate(${-w * 0.17} 0)"/></g><g class="d"><ellipse rx="${w * 1.05}" ry="${w * 1.35}" fill="#a75607"/><ellipse rx="${w * 0.86}" ry="${w * 1.14}" fill="#ee9b14"/><ellipse cx="${-w * 0.3}" cy="${-w * 0.32}" rx="${w * 0.2}" ry="${w * 0.36}" fill="#ffe3a6"/></g>`;
      line = svg.querySelectorAll('.t path'); drop = svg.querySelector('.d');
      len = line[0].getTotalLength();
      line.forEach((l) => { l.style.strokeDasharray = len; });
      paint(sec.getBoundingClientRect());
    };
    const paint = (r) => {
      if (!line) return;
      const p = calm() || design() ? 1 : clamp((innerHeight * 0.62 - r.top) / r.height);
      line.forEach((l) => { l.style.strokeDashoffset = len * (1 - p); });
      const at = line[0].getPointAtLength(len * p);
      drop.setAttribute('transform', `translate(${at.x} ${at.y})`);
      drop.style.opacity = p > 0.995 ? 0 : 1;
    };
    draw();
    let was = 0;
    new ResizeObserver(() => { const k = sec.offsetHeight + sec.offsetWidth; if (Math.abs(k - was) > 2) { was = k; draw(); } }).observe(sec);
    scenes.set(sec, paint);
  }

  function clocks(scope) {
    const els = scope.querySelectorAll('[data-sundarbans-clock]');
    if (!els.length) return;
    const put = () => { const n = Date.now(), m = istMinutes(n); els.forEach((e) => { e.textContent = `${clock(m)}, ${words(sunAltitude(n), m)}`; }); };
    put(); setInterval(put, 30000);
  }

  // no WebGL2 (or data saver): mark the stage so CSS runs the still version
  document.addEventListener('wfx:still', (e) => { const s = e.target.parentElement; if (s) s.classList.add('is-still'); });

  function boot(scope) {
    entrances(scope);
    const each = (q, f) => [...(scope.matches && scope.matches(q) ? [scope] : []), ...scope.querySelectorAll(q)].forEach((el) => { if (!el.dataset.wfxOn) { el.dataset.wfxOn = '1'; f(el); } });
    each('.wfx-river', river); each('.wfx-harvests', harvests); each('.wfx-pstage', stagedJar);
    each('.wfx-comb', comb); each('.wfx-thread', thread); clocks(scope); ask();
  }
  const go = () => boot(document);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true }); else go();
  document.addEventListener('shopify:section:load', (e) => boot(e.target));
  document.addEventListener('shopify:section:unload', (e) => scenes.forEach((_, el) => { if (e.target.contains(el)) scenes.delete(el); }));
  window.wfx = { sunAltitude, moonLit };
})();
