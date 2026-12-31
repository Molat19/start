// Die Landschaft. WebGL 2 ohne Bibliothek, damit sie auch auf kleinen Geräten läuft.
import { GENRES, hash, rng, clamp } from './genres.js';

const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform mat4 uVP; uniform vec3 uCam, uFwd, uRight, uFog, uTop, uNeon, uNeon2;
uniform vec4 uShape, uBeat, uPulse, uL[8]; uniform vec3 uLC[8];
uniform vec2 uSeed, uRes; uniform float uTime, uFront, uRain, uMir, uFlash, uSign, uSignOn, uTan, uHard, uLift;
uniform sampler2D uNoise;
const vec3 UP = vec3(0.,1.,0.);
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float river(float z){ return 7.*sin(z*.021)+4.*sin(z*.047+1.3); }
float grown(float z){ return smoothstep(0.,48.,uFront-(z-uCam.z)); }
// Bodennahe Nebelbänke. Die Farbe wird Richtung Himmelszeichen wärmer.
vec3 fogged(vec3 c, vec3 w){
  float d=length(w-uCam); vec3 v=(w-uCam)/max(d,.001);
  float bank=texture(uNoise,w.xz*.006+vec2(uTime*.004,uTime*.002)).r;
  float k=.0125+.012*uRain*.5+.03*exp(-max(w.y,0.)*.28)*smoothstep(.35,.8,bank);
  float f=1.-exp(-d*k);
  float s=max(0.,dot(v,normalize(vec3(0.,.12,1.))));
  vec3 fc=uFog*(1.+uBeat.y*.35)+uNeon*pow(s,14.)*.075*uSignOn*(1.+uBeat.x*.6)+uFlash*vec3(.22,.24,.30);
  return mix(c,fc,f);
}
`;
const TERRAIN_H = `
float land(vec2 p){
  float d=abs(p.x-river(p.y)), m=smoothstep(3.5,34.,d);
  vec2 q=p*.043+uSeed; float r=0.,a=.5;
  for(int i=0;i<5;i++){ float n=vn(q), e=1.-abs(2.*n-1.); r+=a*mix(n,e*e,uShape.x); q=mat2(1.6,1.2,-1.2,1.6)*q; a*=.5; }
  float h=m*pow(r,1.5)*uShape.y;
  float st=uShape.w; h=mix(h,(floor(h/st)+smoothstep(.72,1.,fract(h/st)))*st,uShape.z);
  float isle=vn(p*.31+uSeed*3.); h+=(1.-m)*max(0.,isle-.74)*5.;
  return h;
}
float ground(vec2 p){ float g=grown(p.y); return land(p)*g-.28-(1.-g)*.5; }
`;
const VS_FULL = `#version 300 es
out vec2 v; void main(){ v=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; gl_Position=vec4(v*2.-1.,0.,1.); }`;

const P = {
  sky: [VS_FULL, COMMON + `in vec2 v; out vec4 o;
  float box(vec2 p, vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
  void main(){
    vec2 q=v*2.-1.; vec3 up=cross(uFwd,uRight); up=up.y<0.?-up:up;
    vec3 d=normalize(uFwd+uRight*q.x*uTan*uRes.x/uRes.y+up*q.y*uTan); d.y*=uMir;
    float el=max(d.y,0.);
    vec3 c=mix(uFog,uTop,smoothstep(0.,.55,el));
    vec2 cu=d.xz/(d.y+.18)*.05+vec2(uTime*.0016,uTime*.0009);
    float cl=texture(uNoise,cu).r*.6+texture(uNoise,cu*2.7+.3).g*.3+texture(uNoise,cu*6.).b*.12;
    cl=smoothstep(.38,.85,cl)*smoothstep(-.02,.2,d.y);
    vec2 p=vec2(dot(d.xz,normalize(uRight.xz)), asin(clamp(d.y,-1.,1.))-uLift);
    float r=length(p), e=0., fillv=0., body=0.;
    float R=.150+uBeat.x*.004;
    if(uSign<.5){ e=abs(r-R); }
    else if(uSign<1.5){ e=abs(r-R*.92); body=smoothstep(R*.93,R*.90,r); }
    else if(uSign<2.5){ float a=atan(p.y,p.x); float gap=step(.18,abs(fract(a/6.2832*3.+.08)-.5)); e=min(abs(r-R)+(1.-gap)*.05, abs(r-R*.62)+gap*.05); }
    else if(uSign<3.5){ fillv=smoothstep(R,R*.985,r); e=abs(r-R*1.14); }
    else { e=min(abs(box(p,vec2(.075,.15))), abs(p.x)+step(.15,abs(p.y))); }
    float near=smoothstep(-.02,.10,d.y);
    float core=smoothstep(.0052,.0022,e);
    float halo=.0034/(e+.012)+.0008/(e*e+.004);
    float amp=(.75+uBeat.x*.9)*uSignOn;
    c+=uNeon*cl*(.012+.26*exp(-r*5.2)*amp)+uFog*cl*.9;
    if(uSign>.5&&uSign<1.5) c=mix(c,vec3(0.),body*uSignOn);
    c+=(uNeon*halo*.42+mix(uNeon,vec3(1.,.72,.66),.45)*core*2.6)*amp*mix(.35,1.,near);
    c+=mix(uNeon,uNeon2,clamp(.5+p.y/R*.5,0.,1.))*fillv*amp*.95*mix(.5,1.,near)*(1.-cl*.55);
    c+=uFlash*(cl*cl*1.4+.10)*vec3(.62,.70,.95);
    o=vec4(max(c,0.),1.);
  }`],

  land: [COMMON + TERRAIN_H + `layout(location=0) in vec2 aG; out vec3 w; out vec3 n; out float gr;
  uniform float uRow;
  void main(){
    vec2 p=vec2(aG.x, aG.y+uRow); float h=ground(p), e=.45;
    n=normalize(vec3(h-ground(p+vec2(e,0.)),e,h-ground(p+vec2(0.,e))));
    float dz=p.y-uCam.z; float ring=exp(-pow((dz-uPulse.x)*.16,2.))*uPulse.y;
    h+=ring*.22*step(.0,h);
    w=vec3(p.x,h,p.y); gr=grown(p.y); gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.);
  }`, COMMON + `in vec3 w; in vec3 n; in float gr; out vec4 o;
  float iso(float v,float t){ float f=abs(fract(v-.5)-.5)/max(fwidth(v),1e-4); return 1.-smoothstep(t*.5,t*1.5,f); }
  void main(){
    if(uMir<0.&&w.y<0.) discard;
    vec3 N=normalize(n); float dist=length(w-uCam); vec3 V=(uCam-w)/dist;
    vec3 t1=texture(uNoise,w.xz*.19).rgb, t2=texture(uNoise,vec2(w.x+w.z*.6,w.y)*.23).rgb;
    float fd=exp(-dist*.028); vec3 det=mix(t1,t2,smoothstep(.75,.4,N.y))-.5;
    float cl=exp(-dist*.09); vec3 f1=texture(uNoise,w.xz*.83+w.y*.4).gbr-.5, f2=texture(uNoise,w.xz*2.7+w.y).brg-.5;
    N=normalize(N+det*(1.3*fd+.25)+(f1*1.5+f2*.9)*cl);
    float rough=.6+.4*t1.b, wet=smoothstep(3.5,.0,w.y)*.6+.4*uRain;
    float moss=smoothstep(.55,.9,N.y)*smoothstep(.45,.7,t1.g);
    vec3 alb=mix(vec3(.030,.031,.036),vec3(.050,.052,.046),moss)*(.6+t2.r*.8)*(1.+(f1.r+f2.g)*1.4*cl);
    vec3 c=alb*(uTop*4.+uFog*1.9)*(.35+.65*N.y);
    // Gegenlicht vom Himmelszeichen
    vec3 S=normalize(vec3(0.,.26,1.)); float rim=pow(1.-max(dot(N,V),0.),3.);
    c+=uNeon*(max(dot(N,S),0.)*.018+rim*.055*max(0.,N.y*.6+.4))*uSignOn*(1.+uBeat.x);
    c+=vec3(.5,.58,.75)*uFlash*(alb*5.+rim*.12)*max(N.y,0.);
    for(int i=0;i<8;i++){ vec3 L=uL[i].xyz-w; float d2=dot(L,L); L/=sqrt(d2); float at=uL[i].w/(1.+d2*.11);
      vec3 H=normalize(L+V); float sp=pow(max(dot(N,H),0.),mix(18.,70.,wet))*(.4+wet*1.5)*rough;
      c+=uLC[i]*at*(max(dot(N,L),0.)*(alb*5.+.004)+sp*.5); }
    // Höhenlinien: das Gelände wird erst gezeichnet, dann wird es Fels
    float edge=smoothstep(.0,.25,gr)*smoothstep(1.,.35,gr);
    float dz=w.z-uCam.z, ring=exp(-pow((dz-uPulse.x)*.13,2.))*uPulse.y+exp(-pow((dz-uPulse.z)*.13,2.))*uPulse.w;
    float li=iso(w.y*.85,1.)*exp(-dist*.008);
    c+=uNeon*li*(edge*1.5+ring*.8+uBeat.w*.02);
    o=vec4(fogged(c,w),1.);
  }`],

  box: [COMMON + `layout(location=0) in vec3 aV; layout(location=1) in vec3 aN;
  layout(location=2) in vec3 iP; layout(location=3) in vec3 iS; layout(location=4) in vec4 iQ;
  out vec3 w; out vec3 n; out vec3 l; flat out vec3 sz; flat out vec4 q; out vec3 ln;
  void main(){
    vec3 p=aV*iS; p.y+=iS.y*.5; float c=cos(iQ.w),s=sin(iQ.w); mat2 R=mat2(c,s,-s,c);
    l=aV*iS; ln=aN; vec3 nn=aN; p.xz=R*p.xz; nn.xz=R*nn.xz; n=nn;
    w=iP+p; w.y-=(1.-iQ.y)*(iP.y+iS.y+.6); sz=iS; q=iQ; gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.);
  }`, COMMON + `in vec3 w; in vec3 n; in vec3 l; flat in vec3 sz; flat in vec4 q; in vec3 ln; out vec4 o;
  void main(){
    if(uMir<0.&&w.y<0.) discard;
    float m=q.x, e=0.; vec3 nc=mix(uNeon,uNeon2,step(.72,q.z)); float px=length(w-uCam)*.0016;
    if(m<.5){ }                                                         // dunkler Körper
    else if(m<1.5){ float ex=min(sz.x*.5-abs(l.x),sz.y*.5-abs(l.y)); float f=step(.5,abs(ln.z)); // Platte mit Neonkante
      e=f*max(smoothstep(.055+px,.02,abs(ex-.10)), smoothstep(.05+px,.015,abs(l.y-(q.z-.5)*sz.y*.7))*step(abs(l.x),sz.x*.5-.1)); }
    else if(m<2.5){ e=1.; }                                             // Leuchtröhre
    else if(m<3.5){ float r=length(l.xy), R=sz.x*.5; if(r>R||r<R-.42||abs(ln.z)<.5) discard; e=smoothstep(.07+px,.02,abs(r-(R-.2))); }
    float born=smoothstep(1.,.55,q.y);
    float fl=.75+.25*step(.25,fract(sin(floor(uTime*11.)+q.z*91.)*437.5)); fl=mix(1.,fl,born);
    float beat=.62+uBeat.x*.75+uBeat.y*.35*step(.5,fract(q.z*7.));
    vec3 V=normalize(uCam-w), N=normalize(n); vec3 c=vec3(.010,.010,.013)*(1.+uFog*20.)*(.5+.5*abs(N.x));
    float rim=pow(1.-abs(dot(N,V)),4.); c+=uNeon*rim*.04*uSignOn;
    for(int i=0;i<8;i++){ vec3 L=uL[i].xyz-w; float d2=dot(L,L); c+=uLC[i]*uL[i].w/(1.+d2*.2)*.03*max(0.,dot(N,L)/sqrt(d2)); }
    c+=mix(nc,vec3(1.,.8,.75),.22)*e*2.7*beat*fl;
    o=vec4(fogged(c,w)+nc*e*.35*beat,1.);
  }`],

  glow: [COMMON + `layout(location=0) in vec4 iP; layout(location=1) in vec4 iC; out vec2 u; out vec4 c;
  void main(){ u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 w=iP.xyz+(uRight*u.x+UP*u.y)*iP.w;
    float d=length(iP.xyz-uCam); c=iC; c.a*=exp(-d*.011)*smoothstep(1.5,6.,d); gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.); }`,
  COMMON + `in vec2 u; in vec4 c; out vec4 o; void main(){ float r=dot(u,u); if(r>1.) discard; float g=pow(1.-r,3.); o=vec4(c.rgb*c.a*(g*.22+exp(-r*26.)*.6)*(.7+uBeat.x*.8),0.); }`],

  water: [COMMON + `out vec3 w; void main(){ vec2 g=vec2(gl_VertexID&1,gl_VertexID>>1); w=vec3(uCam.x+(g.x*2.-1.)*260.,0.,uCam.z-4.+g.y*330.); gl_Position=uVP*vec4(w,1.); }`,
  COMMON + `in vec3 w; out vec4 o; uniform sampler2D uRef;
  vec2 drops(vec2 p,float seed){ vec2 c=floor(p),f=fract(p)-.5; float h=h12(c+seed), t=fract(uTime*1.15+h); vec2 of=(vec2(h12(c+seed+3.),h12(c+seed+7.))-.5)*.5;
    vec2 d=f-of; float r=length(d)+1e-4, k=r-t*.42; return d/r*sin(k*70.)*exp(-abs(k)*26.)*(1.-t)*step(h12(c+seed+floor(uTime*1.15+h)),uRain); }
  void main(){
    float dist=length(w-uCam); vec3 V=(uCam-w)/dist; vec2 uv=gl_FragCoord.xy/uRes;
    vec2 f=vec2(0.,uTime*.05);
    vec2 n=(texture(uNoise,w.xz*.045+f*.3).rg-.5)*.5+(texture(uNoise,w.xz*.16-f*.5).gb-.5)*.42+(texture(uNoise,w.xz*vec2(.6,.42)+f).rb-.5)*.2;
    float nearby=exp(-dist*.055); n*=.55+uHard*.5;
    n+=(drops(w.xz*1.7,1.)+drops(w.xz*2.6+9.,5.))*nearby*.9;
    float dz=w.z-uCam.z, ring=exp(-pow((dz-uPulse.x)*.35,2.))*uPulse.y+exp(-pow((dz-uPulse.z)*.35,2.))*uPulse.w;
    n.y+=ring*.35;
    vec2 off=n*vec2(.045,.12)/(1.+dist*.035); vec3 r=vec3(0.);
    for(int i=0;i<5;i++){ float k=float(i)-2.; r+=texture(uRef,clamp(uv+off+vec2(0.,k*.010*(.4+.6*uRain)),.002,.998)).rgb; } r*=.2;
    vec3 N=normalize(vec3(n.x*.5,1.,n.y*.5)); float fr=.10+.90*pow(1.-max(dot(N,V),0.),2.6);
    vec3 c=vec3(.0012,.0012,.0017)+uFog*.02+r*fr*.95;
    for(int i=0;i<8;i++){ vec3 L=uL[i].xyz-w; float d2=dot(L,L); vec3 H=normalize(L/sqrt(d2)+V); c+=uLC[i]*uL[i].w*pow(max(dot(N,H),0.),90.)*.5/(1.+d2*.02); }
    c+=uNeon*ring*.05*exp(-dist*.02);
    o=vec4(fogged(c,w),1.);
  }`],

  rain: [COMMON + `out float a; out vec2 u; out vec3 c; uniform float uWind;
  void main(){ float id=float(gl_InstanceID); vec3 h=vec3(h12(vec2(id,1.7)),h12(vec2(id,5.1)),h12(vec2(id,9.3)));
    vec3 B=vec3(34.,17.,44.); float sp=1.+h.x*.35; vec3 p=h*B;
    p.xz=mod(p.xz-uCam.xz,B.xz)-vec2(B.x*.5,0.); p.xz+=uCam.xz; p.y=mod(p.y-uTime*24.*sp,B.y);
    vec3 dir=normalize(vec3(uWind,-1.,uWind*.2)); p.x+=(8.-p.y)*uWind;
    u=vec2(gl_VertexID&1,gl_VertexID>>1); float d=length(p-uCam); vec3 side=normalize(cross(dir,p-uCam));
    vec3 w=p+dir*u.y*(.55+uHard*.5)*sp+side*(u.x-.5)*(.008+d*.0011);
    a=smoothstep(.8,3.,d)*smoothstep(44.,18.,d); c=uFog*1.6+vec3(.030,.033,.040)+uFlash*.5+uNeon*.035*uSignOn;
    for(int i=0;i<8;i++){ vec3 L=uL[i].xyz-w; c+=uLC[i]*uL[i].w*.30/(1.+dot(L,L)*.22); }
    gl_Position=uVP*vec4(w,1.); }`,
  COMMON + `in float a; in vec2 u; in vec3 c; out vec4 o; void main(){ o=vec4(c*a*max(0.,1.-abs(u.x*2.-1.))*max(0.,sin(clamp(u.y,0.,1.)*3.1416))*1.5,0.); }`],

  text: [COMMON + `uniform vec4 uT; out vec2 u; out vec3 w; void main(){ u=vec2(gl_VertexID&1,gl_VertexID>>1); w=uT.xyz+uRight*(u.x-.5)*uT.w*TEXT_ASPECT+UP*(u.y-.5)*uT.w; gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.); }`,
  COMMON + `in vec2 u; in vec3 w; out vec4 o; uniform sampler2D uTex; uniform float uOn;
  void main(){ float t=texture(uTex,vec2(u.x,1.-u.y)).a; float b=textureLod(uTex,vec2(u.x,1.-u.y),4.5).a; float e=smoothstep(0.,.05,u.x)*smoothstep(1.,.95,u.x);
    vec3 c=mix(uNeon,vec3(1.,.78,.72),.38)*t*2.3+uNeon*b*.34; o=vec4(c*uOn*e*(.85+uBeat.x*.4),0.); }`],

  down: [VS_FULL, `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uFirst;
  void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2) c+=texture(uA,v+vec2(x,y)*uPx).rgb; c*=.25;
    if(uFirst>.5){ c=min(c,vec3(8.)); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.18,1.1,l); } o=vec4(c,1.); }`],
  up: [VS_FULL, `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uK;
  void main(){ vec3 c=texture(uA,v).rgb*4.; for(int i=0;i<4;i++){ vec2 d=i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.); c+=texture(uA,v+d*uPx).rgb*2.; }
    for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2) c+=texture(uA,v+vec2(x,y)*uPx).rgb; o=vec4(c/16.*uK,1.); }`],
  post: [VS_FULL, `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA,uB; uniform float uTime,uKick; uniform vec2 uRes;
  float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  void main(){ vec2 d=(v-.5)*.0022*(1.+uKick); vec3 c=vec3(texture(uA,v+d).r,texture(uA,v).g,texture(uA,v-d).b)+texture(uB,v).rgb*.85;
    vec2 q=v-.5; c*=1.-dot(q,q)*.85; c*=1.28; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.05));
    c+=(h(gl_FragCoord.xy+fract(uTime)*97.)-.5)*.022; o=vec4(c,1.); }`],
};

const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const river = z => 7 * Math.sin(z * .021) + 4 * Math.sin(z * .047 + 1.3);
const IDLE = { fog: [.024, .017, .022], top: [.002, .002, .005], neon: [1, .05, .08], neon2: [1, .3, .2], shape: [1, 26, 0, 1], sign: 0 };
const GAP = 12, FAR = 150;

export class World {
  constructor(canvas, { fixed = 0, calm = false } = {}) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.canvas = canvas; this.fixed = fixed; this.calm = calm; this.scale = fixed || Math.min(devicePixelRatio || 1, 1.5);
    this.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    this.prog = {};
    for (const [k, [v, f]] of Object.entries(P)) this.prog[k] = this.link(v.replace('TEXT_ASPECT', '8.'), f, k);
    this.t = 0; this.z = 0; this.front = 0; this.frontTo = 0; this.sink = false; this.look = structuredClone(IDLE); this.to = this.look; this.signOn = .55; this.signTo = .55;
    this.beat = [0, 0, 0, 0]; this.pulse = [-50, 0, -50, 0]; this.flash = 0; this.flashAt = []; this.rain = .45; this.rainTo = .45; this.hard = .3; this.hardTo = .3; this.dark = .5; this.speed = 1.1;
    this.seed = [3.1, 7.7]; this.words = []; this.slots = new Map(); this.lastSlot = 1; this.nextWord = 0; this.shake = 0; this.text = { on: 0, to: 0, s: '' }; this.ms = [];
    this.geometry(); this.noise(); this.initText(); this.vao0 = gl.createVertexArray();
  }
  link(vs, fs, name) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  }
  buffer(data, type = this.gl.ARRAY_BUFFER, use = this.gl.STATIC_DRAW) { const b = this.gl.createBuffer(); this.gl.bindBuffer(type, b); this.gl.bufferData(type, data, use); return b; }
  geometry() {
    const gl = this.gl, C = 168, R = 210; this.dz = .8;
    const v = new Float32Array((C + 1) * (R + 1) * 2), ix = new Uint32Array(C * R * 6); let k = 0;
    for (let j = 0; j <= R; j++) for (let i = 0; i <= C; i++) { const u = i / C * 2 - 1; v[k++] = Math.sign(u) * Math.abs(u) ** 1.7 * 105; v[k++] = j * this.dz; }
    k = 0; for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const a = j * (C + 1) + i, b = a + C + 1; ix.set([a, b, a + 1, a + 1, b, b + 1], k); k += 6; }
    this.landVAO = gl.createVertexArray(); gl.bindVertexArray(this.landVAO); this.buffer(v); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); this.buffer(ix, gl.ELEMENT_ARRAY_BUFFER); this.landN = ix.length;
    const b = []; for (const a of [0, 1, 2]) for (const s of [-1, 1]) { const n = [0, 0, 0]; n[a] = s; const q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; for (const [x, y] of q) { const p = [0, 0, 0]; p[a] = s * .5; p[(a + 1) % 3] = x * .5; p[(a + 2) % 3] = y * .5; b.push(...p, ...n); } }
    this.boxVAO = gl.createVertexArray(); gl.bindVertexArray(this.boxVAO); this.buffer(new Float32Array(b)); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
    this.boxData = new Float32Array(400 * 10); this.boxBuf = this.buffer(this.boxData.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
    for (const [l, n, o] of [[2, 3, 0], [3, 3, 12], [4, 4, 24]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(l, 1); }
    this.glowVAO = gl.createVertexArray(); gl.bindVertexArray(this.glowVAO); this.glowData = new Float32Array(200 * 8); this.glowBuf = this.buffer(this.glowData.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);
  }
  noise() {
    const gl = this.gl, S = 256, a = new Uint8Array(S * S * 4), r = rng(11);
    // Kachelbares Rauschen aus drei Oktaven je Kanal
    for (let c = 0; c < 4; c++) { const o = [16, 32, 64].map(n => ({ n, g: Float32Array.from({ length: n * n }, r) }));
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0, w = .5714; for (const { n, g } of o) { const fx = x / S * n, fy = y / S * n, i = fx | 0, j = fy | 0; let u = fx - i, t = fy - j; u = u * u * (3 - 2 * u); t = t * t * (3 - 2 * t); const q = (p, l) => g[(l % n) * n + p % n]; v += w * ((q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - t) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * t); w *= .5; } a[(y * S + x) * 4 + c] = clamp((v - .5) * 1.5 + .5) * 255; } }
    this.noiseTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.noiseTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  initText() { const gl = this.gl; this.tc = document.createElement('canvas'); this.tc.width = 2048; this.tc.height = 256; this.tx = this.tc.getContext('2d'); this.textTex = gl.createTexture(); this.drawText(' '); }
  drawText(s) {
    const gl = this.gl, x = this.tx; x.clearRect(0, 0, 2048, 256); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.letterSpacing = '10px'; let px = 196; x.font = `300 ${px}px Saira, "Arial Narrow", sans-serif`; const w = x.measureText(s).width; if (w > 1880) { px *= 1880 / w; x.font = `300 ${px}px Saira, "Arial Narrow", sans-serif`; }
    x.fillText(s, 1029, 138); this.textW = Math.min(1880, w) + 120;
    gl.bindTexture(gl.TEXTURE_2D, this.textTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.tc); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  target(w, h, ms) {
    const gl = this.gl, f = this.hdr ? gl.RGBA16F : gl.RGBA8, t = { w, h, tex: gl.createTexture(), fb: gl.createFramebuffer() };
    gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    if (ms === undefined) return t;
    const rb = (fmt, at) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (ms) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, fmt, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); return r; };
    if (ms) { t.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.ms); t.rc = rb(f, gl.COLOR_ATTACHMENT0); }
    t.rd = rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT); return t;
  }
  free(t) { const gl = this.gl; gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); if (t.ms) gl.deleteFramebuffer(t.ms); if (t.rc) gl.deleteRenderbuffer(t.rc); if (t.rd) gl.deleteRenderbuffer(t.rd); }
  resize() {
    const gl = this.gl, w = Math.max(2, Math.round(this.canvas.clientWidth * this.scale)), h = Math.max(2, Math.round(this.canvas.clientHeight * this.scale));
    if (this.main && this.main.w === w && this.main.h === h) return;
    this.canvas.width = w; this.canvas.height = h; for (const t of [this.main, this.ref, ...(this.mips || [])]) if (t) this.free(t);
    const s = gl.getInternalformatParameter(gl.RENDERBUFFER, this.hdr ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES), ms = s && s.length ? Math.min(4, s[0]) : 0;
    this.main = this.target(w, h, ms); this.ref = this.target(Math.max(2, w >> 1), Math.max(2, h >> 1), 0); this.mips = [];
    for (let i = 1; i <= 6; i++) { const a = w >> i, b = h >> i; if (Math.min(a, b) < 4) break; this.mips.push(this.target(a, b)); }
  }

  // ---- Was die App ruft ----
  say(s, hold = 0) { if (s && s !== this.text.s) { this.text.s = s; this.drawText(s); this.text.on = Math.min(this.text.on, .35); } this.text.to = s ? 1 : 0; this.text.until = hold ? this.t + hold : 0; }
  word(w) {                                                     // ein Wort: das Land wächst ein Stück, etwas taucht auf
    const h = hash(w.toLowerCase()); this.words.push({ h, len: w.length }); if (this.words.length > 24) this.words.shift();
    if (!this.sink) this.frontTo = Math.min(FAR + 60, Math.max(this.frontTo, 24) + 24);
    const first = Math.ceil((this.z + 13) / GAP); let k = first; while (this.slots.has(k) && k < first + 11) k++;
    this.slots.set(k, this.thing(k, this.words.at(-1))); this.ring(1); this.beat[0] = Math.max(this.beat[0], .7);
  }
  ripple(v) { this.beat[0] = Math.max(this.beat[0], v); }
  set(st, { fresh = false } = {}) {
    const g = GENRES[st.genre]; if (!g) return; const L = g.look, d = (st.dark - .5) * 1.1;
    this.things = L.things; this.rainTo = st.rain; this.hardTo = st.hard; this.signTo = 1; this.speedTo = 1.6 + st.bpm / 90 + st.hard * 1.6;
    this.to = { ...L, fog: L.fog.map(c => c * Math.max(.25, 1 - d)) };
    if (fresh) { this.sink = true; this.pending = { seed: [st.seed % 997 / 7, st.seed % 983 / 11], shape: L.shape, sign: L.sign }; this.frontTo = 0; this.sinkAt = this.t; }
  }
  first(st) {                                                   // erste Welt: weiterwachsen statt untergehen
    this.set(st); const g = GENRES[st.genre]; this.look.sign = g.look.sign; this.look.shape = g.look.shape; this.seed = [st.seed % 997 / 7, st.seed % 983 / 11]; this.front = Math.min(this.front, 30); this.frontTo = 110;
  }
  full() { this.frontTo = FAR + 70; }
  pause() { this.speedTo = .7; this.signTo = .4; }
  hit(k, v) {
    if (k === 'kick') { this.beat[0] = 1; this.ring(v); }
    if (k === 'snare') this.beat[1] = v; if (k === 'hat') this.beat[2] = v; if (k === 'bass') this.beat[3] = v;
    if (k === 'impact') { this.beat[0] = 1.5; this.shake = this.calm ? 0 : 1; this.full(); this.ring(1.6); if (this.rain > .5) this.lightning(.7); }
  }
  ring(v) { this.pulse[2] = this.pulse[0]; this.pulse[3] = this.pulse[1]; this.pulse[0] = 2; this.pulse[1] = v; }
  lightning(v = 1) { if (this.calm || this.t - (this.lastFlash ?? -9) < 3) return false; this.lastFlash = this.t; this.flashAt = [[this.t, v], [this.t + .42, v * .6]]; return true; }

  thing(k, w) {
    const h = hash(w.h + ':' + (k % 7)), r = rng(h), list = this.things || ['mast', 'strand', 'slab', 'ring'], kind = list[w.h % list.length];
    const z = k * GAP + r() * 5, cx = river(z), side = r() < .5 ? -1 : 1, x = cx + side * (4 + r() * 5.5), tall = 3 + Math.min(w.len, 14) * .75, c = r(), B = [], G = [], y0 = -.6;
    const box = (x, y, z, sx, sy, sz, m, yaw = 0) => B.push([x, y, z, sx, sy, sz, m, c, yaw]), glow = (x, y, z, r, a) => G.push([x, y, z, r, a]); let L;
    if (kind === 'mast') { box(x, y0, z, .16, tall + 3, .16, 0); box(x, tall + 2.4, z, .3, .3, .3, 2); box(x, tall * .55, z, .22, .7, .22, 2); glow(x, tall + 2.5, z, 3.6, 1); L = [x, tall + 2.5, z, 9]; }
    if (kind === 'strand') { box(x, y0, z, .06, 80, .06, 2); box(x, y0, z, 1.5, .75, 1.5, 0, r() * 3); glow(x, .5, z, 3.2, .8); glow(x, 9, z, 4, .25); L = [x, 2.2, z, 8]; }
    if (kind === 'slab') { const yaw = side * (.25 + r() * .5); box(x + side * 1.5, y0, z, 2 + r() * 1.8, tall + 2, .8, 1, yaw); glow(x + side * 1.5, tall * .5, z - .6, 4, .35); L = [x, tall * .5, z - 1.5, 7]; }
    if (kind === 'ring') { const s = 5 + tall * .55; box(cx, -s * .28, z, s, s, .3, 3); glow(cx, s * .22, z, s * .8, .18); L = [cx, s * .7, z, 8]; }
    if (kind === 'gate') { const w2 = 3.6 + r() * 1.5, H = tall * .7 + 2.4; for (const s of [-1, 1]) { box(cx + s * w2, y0, z, .5, H + .6, .5, 0); box(cx + s * (w2 - .29), y0, z - .1, .06, H, .06, 2); } box(cx, H, z, w2 * 2 + 1.6, .5, .6, 0); box(cx, H - .1, z - .1, w2 * 2 - .5, .06, .06, 2); glow(cx, H, z, 4.5, .4); L = [cx, H - .6, z, 9]; }
    if (kind === 'lamp') { const H = tall * .4 + 4.5; box(x, y0, z, .14, H + .6, .14, 0); box(x - side * .8, H, z, 1.8, .1, .12, 0); box(x - side * 1.45, H - .1, z, .7, .08, .2, 2); glow(x - side * 1.45, H - .15, z, 3.4, 1); L = [x - side * 1.45, H - .4, z, 10]; }
    return { B, G, L, c, grow: 0, z };
  }

  frame(dt) {
    dt = Math.min(dt, .1); this.t += dt; const t = this.t, E = (a, b, s) => a + (b - a) * (1 - Math.exp(-dt / s));
    this.beat = this.beat.map((v, i) => v * Math.exp(-dt / [.16, .13, .06, .4][i])); this.shake *= Math.exp(-dt / .25);
    for (const i of [0, 2]) { this.pulse[i] += dt * 46; this.pulse[i + 1] *= Math.exp(-dt / .9); }
    this.flash = 0; for (const [a, v] of this.flashAt) if (t > a) this.flash += v * Math.exp(-(t - a) / .13); this.flash = Math.min(1, this.flash);
    this.speed = E(this.speed, this.calm ? .5 : this.speedTo ?? 1.1, 1.5); this.z += this.speed * dt; this.rain = E(this.rain, this.rainTo, 1.2); this.hard = E(this.hard, this.hardTo, 1); this.signOn = E(this.signOn, this.sink ? .1 : this.signTo, this.sink ? .2 : .9);
    for (const k of ['fog', 'top', 'neon', 'neon2']) this.look[k] = this.look[k].map((v, i) => E(v, this.to[k][i], .9));
    this.front = E(this.front, this.frontTo, this.sink ? .22 : 1.1);
    if (this.sink && this.front < 9 && t - this.sinkAt > .5) {      // unten angekommen: neue Welt aus denselben Wörtern
      this.sink = false; this.seed = this.pending.seed; this.look.shape = this.pending.shape; this.look.sign = this.pending.sign; this.slots.clear(); this.front = 0; this.frontTo = 95;
      const f = Math.ceil((this.z + 14) / GAP); for (let k = f; k < f + 11 && this.words.length; k++) { const o = this.thing(k, this.words[(k - f) % this.words.length]); o.wait = t + (k - f) * .28; this.slots.set(k, o); }
    }
    const lastK = Math.floor((this.z + 140) / GAP); if (!this.sink && this.words.length && this.frontTo > 90 && !this.slots.has(lastK)) { const o = this.thing(lastK, this.words[lastK % this.words.length]); o.grow = .999; this.slots.set(lastK, o); }
    for (const [k, o] of this.slots) { if (o.z < this.z - 6) { this.slots.delete(k); continue; } o.grow = this.sink ? Math.max(0, o.grow - dt * 1.6) : t > (o.wait || 0) ? Math.min(1, o.grow + dt * (.35 + (1 - o.grow) * 1.5)) : 0; }
    const T = this.text; if (T.until && t > T.until) T.to = 0; T.on = E(T.on, T.to, T.to ? .10 : .5); if (T.to && T.on < .9 && !this.calm && Math.sin(t * 61) > .55) T.now = T.on * .25; else T.now = T.on;
    this.resize(); this.draw();
    if (!this.fixed) { this.ms.push(dt * 1000); if (this.ms.length > 50) { const s = this.ms.sort((a, b) => a - b)[25]; this.ms = []; if (s > 25 && this.scale > .5) this.scale = Math.max(.5, this.scale * .82); } }
  }

  draw() {
    const gl = this.gl, { w, h } = this.main, t = this.t, asp = w / h, tan = Math.tan((asp < .8 ? 68 : 54) * Math.PI / 360), Z = this.z;
    const sh = this.shake * .12, cam = [river(Z) * .92 + Math.sin(t * .23) * .3 + Math.sin(t * 47) * sh, 1.75 + Math.sin(t * .31) * .14 + Math.sin(t * 53) * sh, Z], look = [river(Z + 26) * .8 + cam[0] * .2, cam[1] + (asp < .8 ? 1.4 : 2.1), Z + 26];
    const f = norm(look.map((v, i) => v - cam[i])), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), n = .15, fa = 420;
    const V = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, cam), -dot(u, cam), dot(f, cam), 1]);
    const VP = mul(new Float32Array([1 / (tan * asp), 0, 0, 0, 0, 1 / tan, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]), V);

    let nb = 0, ng = 0; const L = this.look, lights = [];
    for (const o of this.slots.values()) { if (o.grow <= 0) continue; const e = 1 - (1 - o.grow) ** 3, col = o.c > .72 ? L.neon2 : L.neon;
      for (const b of o.B) if (nb < 400) this.boxData.set([b[0], b[1], b[2], b[3], b[4], b[5], b[6], e, b[7], b[8]], nb++ * 10);
      for (const g of o.G) if (ng < 199) this.glowData.set([g[0], g[1] - (1 - e) * 12, g[2], g[3], ...col, g[4] * e], ng++ * 8);
      lights.push([o.L[0], o.L[1] - (1 - e) * 12, o.L[2], o.L[3] * e * (.6 + this.beat[0] * .6), col]); }
    lights.sort((a, b) => a[2] - b[2]); const lp = new Float32Array(32), lc = new Float32Array(24); for (let i = 0; i < 8; i++) if (lights[i]) { lp.set(lights[i].slice(0, 4), i * 4); lc.set(lights[i][4], i * 3); }
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.boxBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.boxData, 0, nb * 10); gl.bindBuffer(gl.ARRAY_BUFFER, this.glowBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.glowData, 0, ng * 8);

    const D = 15, tw = 2 * D * tan * asp, size = Math.min(2.5, tw * .9 / (this.textW / 256)), tz = Z + D, tp = [cam[0] + f[0] * D, asp < .8 ? 3.1 : 2.7, tz, size];
    const use = (name, W, H, mir) => { const p = this.prog[name], s = p.u; gl.useProgram(p.p); const v = (k, fn, ...a) => s[k] && gl[fn](s[k], ...a);
      v('uVP', 'uniformMatrix4fv', false, VP); v('uCam', 'uniform3fv', cam); v('uFwd', 'uniform3fv', f); v('uRight', 'uniform3fv', r); for (const [k, c] of [['uFog', 'fog'], ['uTop', 'top'], ['uNeon', 'neon'], ['uNeon2', 'neon2']]) v(k, 'uniform3fv', L[c]);
      v('uShape', 'uniform4fv', L.shape); v('uBeat', 'uniform4fv', this.beat); v('uPulse', 'uniform4fv', this.pulse); v('uL', 'uniform4fv', lp); v('uLC', 'uniform3fv', lc); v('uSeed', 'uniform2fv', this.seed); v('uRes', 'uniform2f', W, H);
      v('uTime', 'uniform1f', t % 3600); v('uFront', 'uniform1f', this.front); v('uRain', 'uniform1f', this.rain); v('uMir', 'uniform1f', mir); v('uFlash', 'uniform1f', this.flash); v('uSign', 'uniform1f', L.sign); v('uSignOn', 'uniform1f', this.signOn); v('uTan', 'uniform1f', tan); v('uHard', 'uniform1f', this.hard); v('uLift', 'uniform1f', asp < .8 ? .385 : .305);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noiseTex); v('uNoise', 'uniform1i', 0); return v; };

    const scene = (W, H, mir) => {
      gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vao0); use('sky', W, H, mir); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      if (this.front > .5) { use('land', W, H, mir)('uRow', 'uniform1f', Math.floor(Z / this.dz) * this.dz); gl.bindVertexArray(this.landVAO); gl.drawElements(gl.TRIANGLES, this.landN, gl.UNSIGNED_INT, 0); }
      if (nb) { use('box', W, H, mir); gl.bindVertexArray(this.boxVAO); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, nb); }
    };
    const lightsOn = (W, H, mir) => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      if (ng) { use('glow', W, H, mir); gl.bindVertexArray(this.glowVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ng); }
      if (this.text.on > .01) { const v = use('text', W, H, mir); gl.disable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.textTex); v('uTex', 'uniform1i', 1); v('uT', 'uniform4fv', tp); v('uOn', 'uniform1f', this.text.now); gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.DEPTH_TEST); }
      gl.depthMask(true); gl.disable(gl.BLEND); };

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ref.fb); scene(this.ref.w, this.ref.h, -1); lightsOn(this.ref.w, this.ref.h, -1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.ms || this.main.fb); scene(w, h, 1);
    { const v = use('water', w, h, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.ref.tex); v('uRef', 'uniform1i', 1); gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    lightsOn(w, h, 1);
    if (this.rain > .02) { gl.enable(gl.BLEND); gl.depthMask(false); const v = use('rain', w, h, 1); v('uWind', 'uniform1f', .05 + this.hard * .3 + Math.sin(t * .17) * .06); gl.bindVertexArray(this.vao0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.floor(this.rain * 3400)); gl.depthMask(true); gl.disable(gl.BLEND); }
    if (this.main.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.main.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.main.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }

    // Leuchten: verkleinern, weichzeichnen, wieder zusammensetzen
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vao0); gl.activeTexture(gl.TEXTURE0); const M = this.mips; let src = this.main;
    { const { p, u: q } = this.prog.down; gl.useProgram(p); gl.uniform1i(q.uA, 0); M.forEach((m, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, m.fb); gl.viewport(0, 0, m.w, m.h); gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform2f(q.uPx, .5 / src.w * 2, .5 / src.h * 2); gl.uniform1f(q.uFirst, i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); src = m; }); }
    { const { p, u: q } = this.prog.up; gl.useProgram(p); gl.uniform1i(q.uA, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = M.length - 1; i > 0; i--) { const d = M[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); gl.viewport(0, 0, d.w, d.h); gl.bindTexture(gl.TEXTURE_2D, M[i].tex); gl.uniform2f(q.uPx, 1 / M[i].w, 1 / M[i].h); gl.uniform1f(q.uK, .62); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND); }
    { const { p, u: q } = this.prog.post; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.uniform1i(q.uA, 0); gl.uniform1i(q.uB, 1); gl.uniform1f(q.uTime, t % 60); gl.uniform1f(q.uKick, this.calm ? 0 : this.beat[0]); gl.uniform2f(q.uRes, w, h); gl.bindTexture(gl.TEXTURE_2D, this.main.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, M[0].tex); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  }
}
