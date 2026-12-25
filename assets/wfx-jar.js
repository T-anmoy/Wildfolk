/**
 * WILDFOLK — the living jar.
 * <wfx-jar>: a ray-traced glass jar whose honey absorbs light, leans and settles
 * like the real thing. One canvas, no 3D library. Two honeys can share a stage:
 * depth 0 = first honey at the forest edge, depth 1 = second honey deep inside.
 */
(() => {
  if (customElements.get('wfx-jar')) return;

  const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uA,uB,uLabA,uLabB;
uniform vec2 uRes,uSizeA,uSizeB,uPos,uSlosh,uTilt;
uniform float uWater,uOut,uDepth,uYaw,uTime,uLevel,uScaleJ,uBack,uBlur,uDim;
uniform vec3 uHoney,uAbsA,uAbsB,uGlowA,uGlowB,uLid,uPage;
out vec4 o;
float sq(float x){return x*x;}
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
mat3 R;
// ---- jar profile (surface of revolution) ----
float box2(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float glass(vec3 p){
 vec2 q=vec2(length(p.xz),p.y);
 float body=box2(q-vec2(0.,-.10),vec2(.66,.66),.17);
 float neck=box2(q-vec2(0.,.60),vec2(.50,.18),.03);
 return smin(body,neck,.16);}
float lid(vec3 p){
 float a=atan(p.z,p.x);
 float r=length(p.xz);
 float kn=.006*smoothstep(.03,.0,abs(p.y-.79)-.075)*cos(a*76.);
 float d=box2(vec2(r,p.y)-vec2(0.,.79),vec2(.555+kn,.115),.030);
 float dish=box2(vec2(r,p.y)-vec2(0.,.915),vec2(.46,.022),.02);
 return max(d,-dish);}
vec3 nG(vec3 p){vec2 e=vec2(.0012,0.);return normalize(vec3(glass(p+e.xyy)-glass(p-e.xyy),glass(p+e.yxy)-glass(p-e.yxy),glass(p+e.yyx)-glass(p-e.yyx)));}
vec3 nL(vec3 p){vec2 e=vec2(.0012,0.);return normalize(vec3(lid(p+e.xyy)-lid(p-e.xyy),lid(p+e.yxy)-lid(p-e.yxy),lid(p+e.yyx)-lid(p-e.yyx)));}
// ---- backdrop: two forest photos, walk deeper to move between them ----
vec2 cover(vec2 f,vec2 sz,float z,vec2 c){
 float ra=uRes.x/uRes.y,ia=sz.x/sz.y;vec2 s=ra>ia?vec2(1.,ia/ra):vec2(ra/ia,1.);
 vec2 room=vec2(.5)-s*.5/z;c=clamp(c,.5-room,.5+room);return clamp((f-.5)*s/z+c,.002,.998);}
vec3 tap(sampler2D t,vec2 uv,float l){ // smooth, slightly out of focus
 float r=exp2(l)/1400.;
 vec3 c=textureLod(t,uv,l).rgb*.4;
 c+=textureLod(t,uv+vec2(r,r*.4),l).rgb*.15+textureLod(t,uv+vec2(-r*.4,r),l).rgb*.15;
 c+=textureLod(t,uv+vec2(-r,-r*.4),l).rgb*.15+textureLod(t,uv+vec2(r*.4,-r),l).rgb*.15;
 return c;}
vec3 scene(vec2 f,float l){
 float d=uDepth;
 float n=ns(f*vec2(uRes.x/uRes.y,1.)*3.2)*.6+ns(f*vec2(uRes.x/uRes.y,1.)*9.)*.4;
 float m=smoothstep(0.,.22,d*1.22-n*.98);
 vec3 a=vec3(0.),b=vec3(0.);
 if(m<.999)a=tap(uA,cover(f,uSizeA,1.03+d*.75,vec2(.5,.60)),l+d*2.);
 if(m>.001)b=tap(uB,cover(f,uSizeB,1.40-d*.32,vec2(.54,.38)),l+(1.-d)*2.);
 vec3 c=mix(a,b,m);
 return mix(uPage,c*uDim,uBack);}
vec3 env(vec3 d){ // soft window light for the glass
 float up=d.y*.5+.5;
 vec3 c=mix(vec3(.10,.11,.09),vec3(.62,.66,.62),up*up);
 float win=smoothstep(.10,.02,abs(d.x+.62)-.13)*smoothstep(.62,.45,abs(d.y-.18))*step(d.z,.4);
 float w2=smoothstep(.06,.01,abs(d.x-.80)-.035)*smoothstep(.75,.5,abs(d.y-.1));
 c+=vec3(1.,.97,.90)*(win*2.1+w2*1.1);
 return c;}
float labelMask(vec3 p,out vec2 uv){
 float a=atan(p.x,-p.z);float y=p.y+.115;
 uv=vec2(a/2.10+.5,.5-y/.80);
 vec2 d=abs(uv-.5)-vec2(.5);float e=max(d.x*2.1*.66,d.y*.80);
 return smoothstep(.004,-.002,e);}
vec3 labelCol(vec2 uv,float w){return w<.5?texture(uLabA,uv).rgb:texture(uLabB,uv).rgb;}
void main(){
 vec2 fc=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes;
 float ra=uRes.x/uRes.y;
 // still tidal water: everything below the jar's foot is a mirror
 float wl=uPos.y+.405*uScaleJ,under=0.,depthW=0.;vec2 f0=fc;
 if(uWater>.5&&fc.y>wl){
  under=1.;depthW=(fc.y-wl)/max(1.-wl,.05);
  float z=1./(depthW+.10);
  vec2 wp=vec2((fc.x-.5)*ra*z*5.,z*7.);
  float r1=ns(wp+vec2(0.,uTime*.35))-.5,r2=ns(wp*2.3+vec2(uTime*.2,-uTime*.3))-.5;
  vec2 jc=vec2((fc.x-uPos.x)*ra,(fc.y-wl)*4.2)/uScaleJ;float jd=length(jc);
  float ring=sin(jd*46.-uTime*2.2)*exp(-jd*3.6)*smoothstep(.30,.42,jd);
  fc.y=2.*wl-fc.y+(r1*.030+r2*.012)*(.15+depthW)+ring*.006;
  fc.x+=(r2*.020+r1*.008)*(.15+depthW)+ring*.004;}
 vec3 bg=scene(fc,uBlur+under*1.2);
 vec3 col=bg;
 // uPos is the jar centre in screen space, uScaleJ its height as a share of the screen
 vec2 p=(fc-uPos)*vec2(ra,-1.)/uScaleJ*1.9;
 float out_=uOut;
 float cam=mix(.02,4.6,out_*out_*(3.-2.*out_));
 float f=4.6;
 vec3 ro=vec3(0.,.02,-cam-.0);
 vec3 rd=normalize(vec3(p,f*mix(.42,1.,out_)));
 // soft contact shadow under the jar
 {vec2 s=(p-vec2(.10,-.80))/vec2(.98,.13);float sh=exp(-dot(s,s)*1.6);col*=1.-.55*sh*smoothstep(.5,1.,out_)*(1.-uWater)*uBack;
  vec2 k=(p-vec2(.42,-.84))/vec2(.62,.10);col+=mix(uGlowA,uGlowB,uDepth)*.34*exp(-dot(k,k)*1.8)*smoothstep(.6,1.,out_)*uBack*(1.-uWater);}
 float yaw=uYaw,cy=cos(yaw),sy=sin(yaw),cx=cos(uTilt.y),sx=sin(uTilt.y),cz=cos(uTilt.x),sz=sin(uTilt.x);
 R=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy);
 mat3 T=mat3(cz,sz,0.,-sz,cz,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx);
 mat3 Ti=transpose(T);
 vec3 lo=Ti*ro,ld=Ti*rd;
 // bounding cylinder
 float A=dot(ld.xz,ld.xz),B=dot(lo.xz,ld.xz),C=dot(lo.xz,lo.xz)-.72*.72,D=B*B-A*C;
 bool inside=glass(lo)<0.&&lo.y<.55;
 vec3 absb=mix(uAbsA,uAbsB,uDepth),glow=mix(uGlowA,uGlowB,uDepth);
 vec3 up=normalize(Ti*vec3(uSlosh.x,1.,uSlosh.y));
 if(D>0.){
  float t=inside?0.:max((-B-sqrt(D))/A,0.),tm=(-B+sqrt(D))/A;
  float dg=1.,dl=1.;bool hit=inside;vec3 q=lo;float aa=1.;
  if(!inside){float md=1e3;
   for(int i=0;i<56;i++){q=lo+ld*t;dg=glass(q);dl=lid(q);float d=min(dg,dl);md=min(md,d/t);if(d<.0009){hit=true;break;}t+=d*.92;if(t>tm+.05)break;}
   if(!hit&&md<.0016)aa=0.;}
  if(hit){
   vec3 c;
   if(!inside&&dl<dg){
    vec3 n=nL(q),r=reflect(ld,n);vec3 wr=T*r;
    float dif=max(dot(T*n,normalize(vec3(-.55,.75,-.5))),0.);
    c=uLid*(.20+.75*dif)+env(wr)*uLid*.85;
    c+=vec3(1.,.95,.85)*pow(max(dot(wr,normalize(vec3(-.5,.6,-.45))),0.),40.)*.7;
    float seam=smoothstep(.012,.0,abs(q.y-.685));c*=1.-.45*seam;
   }else{
    vec3 n=inside?-ld:nG(q);
    vec3 wn=T*n;
    vec3 r=T*reflect(ld,n);
    float fr=inside?0.:.04+.96*pow(1.-max(dot(-ld,n),0.),5.);
    vec2 luv;vec3 jq=R*q;
    float lm=inside?0.:labelMask(jq,luv)*step(.60,length(q.xz));
    float which=step(.5,uDepth);
    if(lm>.5){
     vec3 pap=labelCol(luv,which);
     float dif=.36+.72*max(dot(wn,normalize(vec3(-.62,.35,-.62))),0.);
     c=pap*dif*vec3(1.03,1.,.95)+env(r)*.035;
     c+=glow*.10*smoothstep(.25,1.,abs(wn.x));
    }else{
     vec3 d2=inside?ld:refract(ld,n,1./1.47);
     float lvl=uLevel;
     float below=lvl-dot(up,q);
     // march to the far wall
     float s=.02;vec3 e=q;
     for(int i=0;i<34;i++){e=q+d2*s;float g=-glass(e);if(g<.0012&&s>.04)break;s+=max(g*.95,.004);if(s>2.6)break;}
     vec3 ne=-nG(e);
     float dn=dot(up,d2);
     float ts=(lvl-dot(up,q))/(abs(dn)<1e-4?1e-4:dn);     // honey surface along the ray
     float rim=.045*exp(-(.655-length(q.xz))*18.);
     float len;bool surf=false;
     if(below+rim>0.){ // entering through honey
       len=(ts>0.&&ts<s&&dn>0.)?ts:s;
     }else{ // entering through the empty top
       if(ts>0.&&ts<s&&dn<0.){len=s-ts;surf=true;}else len=0.;
     }
     vec3 w=T*d2;
     vec3 ex=refract(d2,ne,1.47);if(dot(ex,ex)<.01)ex=reflect(d2,ne);
     ex=T*ex;
     vec2 off=vec2(ex.x,-ex.y)*.42/vec2(ra,1.)*uScaleJ;
     vec3 behind=scene(clamp(fc+off,0.,1.),uBlur+2.2);
     behind=mix(behind,vec3(dot(behind,vec3(.33))),.25)*1.35+.10;
     // the back of the label seen through the honey
     vec2 l2;float bl=labelMask(R*e,l2)*step(.60,length(e.xz));
     behind=mix(behind,vec3(.80,.76,.66)*.62,bl*.9);
     vec3 tr=exp(-absb*len);
     float sc=1.-exp(-len*1.15);
     // light arrives from behind-left and pools at the far lower side, as in real honey
     float pool=.20+.95*smoothstep(-.75,.85,e.x*.75-e.y*.62+e.z*.25);pool*=1.-.45*smoothstep(.2,.66,abs(q.x+.12));
     float veil=ns(vec2(atan(e.x,e.z)*2.+uTime*.02,e.y*3.-uTime*.03))*.16;
     c=behind*tr*1.25+glow*sc*(pool+veil)*.80;c+=glow*glow*pow(max(pool,0.),3.)*.30;
     if(len<=0.){c=behind*.96+vec3(.02);}
     if(surf){
      vec3 sp=q+d2*ts;float rr=length(sp.xz);
      vec3 sr=T*reflect(d2,up);
      c+=env(sr)*.16+glow*.22*smoothstep(.40,.64,rr);
      c+=vec3(1.,.85,.5)*.45*smoothstep(.018,.0,abs(rr-.625));
     }
     // meniscus line where honey meets glass
     float ml=abs(below+rim);
     if(!inside){c+=vec3(1.,.86,.52)*.42*smoothstep(.016,0.,ml);c*=1.-.35*smoothstep(.05,.0,abs(below+rim+.03));}
     // thick glass base and edges
     float edge=pow(1.-max(dot(-ld,n),0.),2.4);
     if(!inside){c*=1.-.42*edge;c+=glow*edge*.22*step(0.,below);
      float base=smoothstep(-.62,-.76,q.y);c=mix(c,behind*.75+glow*.30+env(r)*.12,base*.72);}
     c+=env(r)*(fr+.030);
    }
   }
   col=mix(col,c,aa);
  }
 }
 if(under>.5){
  float fr=mix(.80,.42,smoothstep(0.,.9,depthW));
  col=col*fr*vec3(.84,.93,.90)+vec3(.030,.045,.036)*(1.-fr)*2.;
  col+=mix(uGlowA,uGlowB,uDepth)*.10*exp(-sq((f0.x-uPos.x)*ra/uScaleJ*2.2))*exp(-depthW*3.);}
 if(uWater>.5)col*=1.-.55*exp(-sq((f0.y-wl)/.0035))*exp(-sq(sq(sq((f0.x-uPos.x)*ra/uScaleJ/.36))));
 col=mix(uHoney,col,smoothstep(.02,.42,out_));
 col+=(h1(gl_FragCoord.xy)-.5)*.010*step(.01,out_);
 o=vec4(col,1.);
}`;

  const HONEY = {
    // absorption per unit length, light scattered back, viscosity (settling)
    light: { abs: [0.16, 0.66, 2.2], glow: [0.90, 0.49, 0.085], stiff: 26, damp: 2.6 },
    dark: { abs: [1.0, 2.15, 4.4], glow: [0.40, 0.135, 0.022], stiff: 15, damp: 4.6 },
  };

  const LW = 1344, LH = 776;
  async function label(cfg, logo) {
    const c = document.createElement('canvas');
    c.width = LW; c.height = LH;
    const x = c.getContext('2d');
    x.fillStyle = cfg.paper; x.fillRect(0, 0, LW, LH);
    x.fillStyle = 'rgba(40,30,10,.03)';
    for (let i = 0; i < 1500; i++) x.fillRect(Math.random() * LW, Math.random() * LH, 1.5, 1.5);
    x.fillStyle = cfg.ink; x.strokeStyle = cfg.ink;
    const cx = LW / 2;
    if (logo) {
      const w = 470, h = w * (logo.naturalHeight / logo.naturalWidth);
      const t = document.createElement('canvas'); t.width = w * 2; t.height = h * 2;
      const tx = t.getContext('2d'); tx.drawImage(logo, 0, 0, w * 2, h * 2);
      tx.globalCompositeOperation = 'source-in'; tx.fillStyle = cfg.ink; tx.fillRect(0, 0, w * 2, h * 2);
      x.drawImage(t, cx - w / 2, 92, w, h);
    }
    x.textAlign = 'center';
    const fit = (text, max, size, font) => { let s = size; do { x.font = font(s); s -= 2; } while (x.measureText(text).width > max && s > 14); };
    const disp = (s) => `400 ${s}px "WF Gloock", Georgia, serif`;
    const sans = (s) => `600 ${s}px "WF Anek", system-ui, sans-serif`;
    fit(cfg.name, 640, 118, disp); x.fillText(cfg.name, cx, 420);
    fit(cfg.kind, 560, 44, sans); x.fillText(cfg.kind, cx, 494);
    x.fillStyle = cfg.accent; x.fillRect(cx - 300, 556, 600, 5); x.fillStyle = cfg.ink;
    fit(cfg.foot, 600, 40, sans); x.fillText(cfg.foot, cx, 636);
    // the word for honey in Bengali, on the turn of the label
    x.fillStyle = cfg.accent; x.textBaseline = 'middle'; x.font = '900 210px "WF Bangla", serif';
    for (const at of [128, LW - 128]) { x.save(); x.translate(at, LH / 2 - 10); x.rotate(-Math.PI / 2); x.fillText('\u09ae\u09a7\u09c1', 0, 0); x.restore(); }
    return c;
  }

  class WfxJar extends HTMLElement {
    connectedCallback() {
      if (this._on) return;
      this._on = true;
      this.canvas = this.querySelector('canvas');
      this.state = {
        out: +(this.dataset.out ?? 1), depth: +(this.dataset.depth || 0), back: +(this.dataset.back ?? 1),
        x: 0.5, y: 0.5, scale: 0.7, blur: +(this.dataset.blur || 1.6), dim: +(this.dataset.dim || 1), level: 0.47, water: +(this.dataset.water ?? 1),
      };
      this.yaw = 0; this.yawV = 0; this.yawT = 0;
      this.tilt = [0, 0]; this.tiltV = [0, 0]; this.tiltT = [0, 0];
      this.sl = [0, 0]; this.slV = [0, 0];
      this.visible = false;
      this.io = new IntersectionObserver((es) => {
        this.visible = es[es.length - 1].isIntersecting;
        if (this.visible) { this.load(); this.start(); }
      }, { rootMargin: '60%' });
      this.io.observe(this);
      this.bindDrag();
      this.addEventListener('wfx:lost', () => { this.classList.remove('is-live'); this.r = null; });
    }

    disconnectedCallback() {
      this._on = false;
      this.io && this.io.disconnect();
      cancelAnimationFrame(this.raf);
      this.running = false;
      const ext = this.r && this.r.gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
      this.r = null; this.ready = false; this.loading = false;
    }

    bindDrag() {
      const el = this.querySelector('[data-jar-grip]');
      if (!el) return;
      let px = 0, py = 0, on = false;
      el.addEventListener('pointerdown', (e) => {
        on = true; px = e.clientX; py = e.clientY;
        el.setPointerCapture(e.pointerId); this.classList.add('is-held');
      });
      el.addEventListener('pointermove', (e) => {
        if (!on) return;
        const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
        this.yawT += dx * 0.009;
        this.tiltT[0] = Math.max(-0.5, Math.min(0.5, this.tiltT[0] - dx * 0.0045));
        this.tiltT[1] = Math.max(-0.28, Math.min(0.28, this.tiltT[1] + dy * 0.0025));
        this.wake();
      });
      const end = () => { if (!on) return; on = false; this.tiltT = [0, 0]; this.yawT = Math.round(this.yawT / (Math.PI * 2)) * Math.PI * 2; this.classList.remove('is-held'); this.wake(); };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
      el.addEventListener('keydown', (e) => {
        const k = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
        if (!k) return;
        e.preventDefault();
        this.tiltT[0] = k * 0.32; this.wake();
        clearTimeout(this.kt); this.kt = setTimeout(() => { this.tiltT[0] = 0; this.wake(); }, 420);
      });
    }

    async load() {
      if (this.ready || this.loading) return;
      this.loading = true;
      const d = this.dataset;
      const r = window.wfxGL && window.wfxGL.create(this.canvas, FRAG);
      if (!r) { this.dispatchEvent(new CustomEvent('wfx:still', { bubbles: true })); return; }
      try {
        const [a, b, logo] = await Promise.all([
          d.sceneA ? window.wfxGL.image(d.sceneA) : null,
          d.sceneB ? window.wfxGL.image(d.sceneB) : null,
          d.logo ? window.wfxGL.image(d.logo).catch(() => null) : null,
          document.fonts ? Promise.all([document.fonts.load('400 60px "WF Gloock"'), document.fonts.load('600 30px "WF Anek"'), document.fonts.load('900 90px "WF Bangla"', '\u09ae\u09a7\u09c1')]).catch(() => 0) : 0,
        ]);
        const blank = document.createElement('canvas'); blank.width = blank.height = 4;
        const A = a || blank, B = b || a || blank;
        const size = (i) => [i.naturalWidth || i.width, i.naturalHeight || i.height];
        r.texture('uA', A, { mip: true }); r.texture('uB', B, { mip: true });
        r.set('uSizeA', ...size(A)); r.set('uSizeB', ...size(B));
        const cfg = (s) => ({
          name: d['name' + s] || d.nameA || 'Honey', kind: d['kind' + s] || d.kindA || '', foot: d['foot' + s] || d.footA || '',
          paper: (d['tone' + s] || d.toneA) === 'dark' ? '#17302A' : '#F3F1E6',
          ink: (d['tone' + s] || d.toneA) === 'dark' ? '#F3F1E6' : '#17302A', accent: '#EE9B14',
        });
        const [la, lb] = await Promise.all([label(cfg('A'), logo), label(cfg('B'), logo)]);
        r.texture('uLabA', la, { mip: true }); r.texture('uLabB', lb, { mip: true });
        const ta = HONEY[d.toneA] || HONEY.light, tb = HONEY[d.toneB || d.toneA] || ta;
        this.tones = [ta, tb];
        r.set('uAbsA', ...ta.abs); r.set('uAbsB', ...tb.abs); r.set('uGlowA', ...ta.glow); r.set('uGlowB', ...tb.glow);
        r.set('uLid', 0.86, 0.66, 0.30);
        const css = (v, f) => { const n = parseInt((getComputedStyle(this).getPropertyValue(v).trim() || f).slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
        r.set('uHoney', ...css('--wfx-honey', '#EE9B14'));
        r.set('uPage', ...css('--wfx-jar-page', '#E3E8DE'));
        this.r = r; this.ready = true;
        this.start();
      } catch (e) { console.warn('[wfx] jar still', e); }
    }

    set(o) { Object.assign(this.state, o); this.wake(); }
    nudge(v) { this.slV[0] += v; this.wake(); }
    wake() { this.sleepAt = performance.now() + 2600; this.start(); }

    start() {
      if (!this.ready || this.running || !this.visible) return;
      if (window.wfxGL.calm()) { this.step(1, true); this.paint(0); return; }
      this.running = true;
      let last = performance.now();
      const loop = (now) => {
        if (!this.visible || !this.r || this.r.lost) { this.running = false; return; }
        const dt = Math.min((now - last) / 1000, 0.05); last = now;
        this.r.pace(now);
        this.step(dt); this.paint(now);
        if (now > (this.sleepAt || 0)) { this.running = false; return; } // still jar, still GPU
        this.raf = requestAnimationFrame(loop);
      };
      this.sleepAt = Math.max(this.sleepAt || 0, last + 1200);
      this.raf = requestAnimationFrame(loop);
    }

    step(dt, snap) {
      const d = this.state.depth;
      const tone = this.tones[d > 0.5 ? 1 : 0];
      if (snap) { this.yaw = this.yawT; this.tilt = [...this.tiltT]; this.sl = [0, 0]; return; }
      this.yaw += (this.yawT - this.yaw) * (1 - Math.exp(-dt * 7));
      for (const i of [0, 1]) {
        const was = this.tilt[i];
        this.tiltV[i] += ((this.tiltT[i] - this.tilt[i]) * 90 - this.tiltV[i] * 15) * dt;
        this.tilt[i] += this.tiltV[i] * dt;
        // honey keeps level with gravity but lags behind the glass, thicker honey longer
        const drive = (this.tilt[i] - was) / Math.max(dt, 0.001);
        this.slV[i] += (-this.sl[i] * tone.stiff - this.slV[i] * tone.damp + drive * (i ? 2 : -3.4)) * dt;
        this.sl[i] = Math.max(-0.45, Math.min(0.45, this.sl[i] + this.slV[i] * dt));
      }
    }

    paint(now) {
      const r = this.r, s = this.state;
      if (!r) return;
      r.resize(innerWidth < 750 ? 0.75e6 : 1.7e6);
      r.set('uOut', s.out); r.set('uDepth', s.depth); r.set('uBack', s.back); r.set('uBlur', s.blur); r.set('uDim', s.dim); r.set('uWater', s.water);
      r.set('uPos', s.x, s.y); r.set('uScaleJ', s.scale); r.set('uLevel', s.level);
      r.set('uYaw', this.yaw + s.depth * Math.PI * 2 * (this.dataset.sceneB || this.dataset.nameB ? 1 : 0));
      r.set('uTilt', this.tilt[0], this.tilt[1]); r.set('uSlosh', this.sl[0], this.sl[1]);
      r.set('uTime', (now / 1000) % 3600);
      r.draw();
      if (!this.classList.contains('is-live')) this.classList.add('is-live');
    }
  }
  customElements.define('wfx-jar', WfxJar);
})();
