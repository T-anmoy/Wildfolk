/**
 * WILDFOLK — "The river turns to honey".
 * <wfx-delta>: the aerial Sundarbans photo, relit for the real time of day there,
 * with honey running down the real river as the visitor scrolls.
 * Maps: R = water, G = how far downstream, B = distance from the bank.
 */
(() => {
  if (customElements.get('wfx-delta')) return;

  const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uImg,uMap,uFlow;
uniform vec2 uRes,uImgRes,uMouse,uFocus;
uniform float uFill,uFlood,uSun,uMoon,uTime,uHor,uZoom;
uniform vec3 uHoney;
out vec4 o;
float sq(float x){return x*x;}
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float ridge(vec2 p,vec2 d){ // long viscous folds, stretched along the flow
 vec2 q=vec2(dot(p,d),dot(p,vec2(-d.y,d.x)));
 return ns(q*vec2(.55,2.1))*.65+ns(q*vec2(1.5,5.2)+7.)*.35;}
float height(vec2 P,vec2 v,float t){
 float a=fract(t),b=fract(t+.5);
 float x=ridge(P-v*(a-.5)*1.5,v),y=ridge(P-v*(b-.5)*1.5+3.7,v);
 return mix(x,y,abs(a*2.-1.));}
vec3 grade(vec3 c,vec2 uv,float s,out float night){
 float L=dot(c,vec3(.3,.55,.15));
 float day=smoothstep(8.,30.,s),dusk=smoothstep(5.,-5.,s);
 night=smoothstep(-4.,-14.,s);
 vec3 d=mix(vec3(L),c,1.02)*vec3(.98,1.06,1.13)*1.05;
 vec3 r=mix(c,d,day*.85);
 vec3 tw=mix(vec3(L),c,.62)*vec3(.62,.56,.78)+vec3(.30,.10,.04)*exp(-abs(uv.y-uHor)*9.)*.8;
 r=mix(r,tw,dusk*(1.-night));
 float m=.55+.45*uMoon;
 vec3 n=pow(vec3(L),vec3(1.35))*vec3(.20,.31,.46)*m+vec3(.012,.022,.038);
 return mix(r,n,night);}
void main(){
 vec2 fc=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes;
 float ra=uRes.x/uRes.y,ia=uImgRes.x/uImgRes.y;
 vec2 s=ra>ia?vec2(1.,ia/ra):vec2(ra/ia,1.);
 vec2 uv=(fc-.5)*s/uZoom;
 vec2 room=max(vec2(.5)-s*.5/uZoom,0.);
 vec2 c=clamp(uFocus,.5-room,.5+room);
 uv+=c;
 float dep=smoothstep(uHor,1.,uv.y);
 uv+=uMouse*vec2(.012,.006)*(dep-.25);
 uv=clamp(uv,.001,.999);
 vec3 img=texture(uImg,uv).rgb;
 vec3 mp=texture(uMap,uv).rgb;
 float night;
 vec3 col=grade(img,uv,uSun,night);
 // stars, only in a night sky
 if(uv.y<uHor&&night>.01){vec2 g=floor(gl_FragCoord.xy/ (uRes.y/420.));float st=step(.9972,h1(g));
  col+=st*night*(.35+.65*h1(g+3.))*(1.-uv.y/uHor*.7)*vec3(.8,.88,1.);}
 float water=smoothstep(.35,.65,mp.r);
 if(water>.001&&uFill>.001){
  float p=max(uv.y-uHor,0.)+.03;
  float x=uv.x-.5;
  vec2 P=vec2(x/p,.42/p)*vec2(3.2,3.);
  vec2 f=texture(uFlow,uv).rg*2.-1.;
  vec2 v=normalize(vec2(f.x/p-x*f.y/(p*p),-.42*f.y/(p*p))+1e-4);
  float t=uTime*.045;
  float e=.05+.02/p*.2;
  float h=height(P,v,t),hx=height(P+vec2(e,0),v,t),hy=height(P+vec2(0,e),v,t);
  vec2 g=vec2(h-hx,h-hy)/e;
  float far=exp(-1.4*max(1./p-3.,0.)*.12);
  vec3 N=normalize(vec3(g.x*.55*far,1.,g.y*.55*far));
  float w=(ns(P*1.3)-.5)*.05+(ns(P*4.)-.5)*.018;
  float front=uFill*1.06-mp.g+w;
  float on=smoothstep(0.,.012,front);
  float lip=on*smoothstep(.07,0.,front);          // the thick rolling edge
  float T=clamp(mp.b*2.2+.12,0.,1.);
  float L=dot(img,vec3(.3,.55,.15));
  vec3 thin=vec3(1.,.70,.20),deep=vec3(.80,.335,.018);
  vec3 hon=mix(thin,deep,smoothstep(0.,.8,T)*(.55+.45*h));
  hon*=.50+.80*smoothstep(.15,.95,L);
  hon+=vec3(1.,.62,.16)*lip*.32;
  vec3 V=normalize(vec3(-x*1.2,.55,-1.));
  vec3 S=normalize(vec3(-.55,.20,1.));
  vec3 H=normalize(S+normalize(vec3(x*.6,.42,.0)-vec3(0,0,1.)*-.35));
  float sp=pow(max(dot(N,H),0.),46.);
  float fr=pow(1.-clamp(N.y*.55+uv.y*.5,0.,1.),2.2);
  vec3 sky=texture(uImg,vec2(clamp(uv.x+N.x*.16,.02,.98),uHor*(.35+.5*clamp(N.z+.5,0.,1.)))).rgb;
  float k=1.-night;
  hon+=sky*fr*.75*k*vec3(1.,.86,.62);
  hon+=vec3(1.,.88,.62)*sp*.55*(.35+.65*k);
  hon+=vec3(1.,.9,.7)*pow(clamp(g.x*1.3+g.y*.6,0.,1.),3.)*.28;
  float tw=smoothstep(6.,-6.,uSun);
  hon*=mix(1.,.80,tw);                             // honey keeps its own light at night
  col=mix(col,hon,on*water);
  col*=1.-.35*(1.-water)*0.;
 }
 // light the banks with the honey at night
 if(night>.01&&uv.y>uHor){float gl=textureLod(uMap,uv,5.).r*step(.0,uFill);
  float reach=smoothstep(uHor,uHor+.12,uv.y)*smoothstep(0.,.1,uFill*1.06-textureLod(uMap,uv,4.).g);
  col+=vec3(.62,.29,.05)*gl*(1.-water)*night*reach*(.10+1.5*dot(img,vec3(.33)));}
 // vignette for the headline
 col*=1.-.26*smoothstep(.45,1.15,length((fc-vec2(.5,.45))*vec2(.9,1.15)));
 // the flood: honey rises over the glass
 if(uFlood>.0005){
  float a=fc.x*ra;
  float wv=(ns(vec2(a*1.6,uTime*.12))-.5)*.10+(ns(vec2(a*4.1+3.,uTime*.2))-.5)*.030;
  float edge=1.-(uFlood*1.16-.06)+wv*smoothstep(0.,.14,uFlood)*smoothstep(1.02,.8,uFlood);
  float d=fc.y-edge;
  if(d>-.05){
   vec3 body=mix(uHoney*vec3(1.08,1.12,1.5)+vec3(.02,.03,.03),uHoney,smoothstep(0.,.42,d));
   float cau=ns(vec2(a*2.2+ns(vec2(a*3.,fc.y*4.-uTime*.06))*1.6,fc.y*3.+uTime*.05));
   body+=vec3(.10,.07,.02)*(cau-.5)*smoothstep(1.,.65,uFlood);
   float in_=smoothstep(-.0015,.0015,d);
   vec3 rim=vec3(1.,.90,.62)*exp(-sq((d-.012)/.0055))*.55-vec3(.35,.22,.05)*exp(-sq((d-.030)/.016))*.35;
   col*=1.-.45*exp(-sq(min(d,0.)/.016))*(1.-in_);
   col=mix(col,body+rim*smoothstep(1.02,.9,uFlood),in_);
  }
 }
 col+=(h1(gl_FragCoord.xy+fract(uTime))-.5)*.012*(1.-step(1.,uFlood));
 o=vec4(col,1.);
}`;

  class WfxDelta extends HTMLElement {
    connectedCallback() {
      if (this._on) return;
      this._on = true;
      this.canvas = this.querySelector('canvas');
      this.state = { fill: 0, flood: 0, zoom: 1, sun: 9, moon: 0.5 };
      this.mouse = [0, 0];
      this.mouseT = [0, 0];
      this.visible = false;
      this.io = new IntersectionObserver((es) => {
        this.visible = es[es.length - 1].isIntersecting;
        if (this.visible) this.start();
      }, { rootMargin: '10%' });
      this.io.observe(this);
      this.onMove = (e) => {
        if (e.pointerType === 'touch') return;
        this.mouseT = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
      };
      window.addEventListener('pointermove', this.onMove, { passive: true });
      this.mq = window.matchMedia('(max-aspect-ratio: 1/1)');
      this.onMq = () => this.load();
      this.mq.addEventListener('change', this.onMq);
      this.addEventListener('wfx:lost', () => { this.classList.remove('is-live'); this.r = null; });
      // The still photo is the first paint; the live scene arrives after it.
      const go = () => (window.requestIdleCallback || setTimeout)(() => this.load(), { timeout: 900 });
      if (document.readyState === 'complete') go();
      else window.addEventListener('load', go, { once: true });
    }

    disconnectedCallback() {
      this._on = false;
      this.io && this.io.disconnect();
      window.removeEventListener('pointermove', this.onMove);
      this.mq && this.mq.removeEventListener('change', this.onMq);
      cancelAnimationFrame(this.raf);
      this.running = false;
      const ext = this.r && this.r.gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
      this.r = null;
    }

    async load() {
      const t = this.mq.matches ? 't' : 'w';
      if (this.kind === t && this.ready) return;
      this.kind = t;
      if (!this.r) this.r = window.wfxGL && window.wfxGL.create(this.canvas, FRAG);
      if (!this.r) { this.dispatchEvent(new CustomEvent('wfx:still', { bubbles: true })); return; }
      try {
        const [img, map, flow] = await Promise.all(['', '-map', '-flow'].map((k) => window.wfxGL.image(this.dataset[t + (k ? k.slice(1) : '')])));
        if (this.kind !== t || !this.r) return;
        this.r.texture('uImg', img);
        this.r.texture('uMap', map, { mip: true });
        this.r.texture('uFlow', flow);
        this.r.set('uImgRes', img.naturalWidth, img.naturalHeight);
        this.r.set('uHor', t === 'w' ? 0.13 : 0.165);
        const hex = getComputedStyle(this).getPropertyValue('--wfx-honey').trim() || '#EE9B14';
        const n = parseInt(hex.slice(1), 16);
        this.r.set('uHoney', (n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
        this.ready = true;
        this.start();
      } catch (e) { this.r = null; }
    }

    set(o) { Object.assign(this.state, o); if (window.wfxGL.calm() && this.ready) this.paint(performance.now()); }

    start() {
      if (!this.ready || this.running || !this.visible) return;
      if (window.wfxGL.calm()) { this.paint(0); return; }
      this.running = true;
      const loop = (now) => {
        if (!this.visible || !this.r || this.r.lost) { this.running = false; return; }
        this.r.pace(now);
        this.paint(now);
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }

    paint(now) {
      const r = this.r, s = this.state;
      if (!r) return;
      for (const i of [0, 1]) this.mouse[i] += (this.mouseT[i] - this.mouse[i]) * 0.05;
      r.resize(this.kind === 'w' ? 2.2e6 : 1.1e6);
      r.set('uMouse', this.mouse[0], this.mouse[1]);
      r.set('uFocus', this.kind === 'w' ? 0.53 : 0.55, 0.5);
      r.set('uFill', s.fill);
      r.set('uFlood', s.flood);
      r.set('uZoom', s.zoom);
      r.set('uSun', s.sun);
      r.set('uMoon', s.moon);
      r.set('uTime', (now / 1000) % 3600);
      r.draw();
      if (!this.classList.contains('is-live')) this.classList.add('is-live');
    }
  }
  customElements.define('wfx-delta', WfxDelta);
})();
