// Die Landschaft. WebGL 2 ohne Bibliothek.
// Jede Welt wird einmal als Höhenkarte mit Schatten berechnet, danach ist das Zeichnen billig genug für kleine Geräte.
import { GENRES, hash, rng, clamp } from './genres.js';
import { WORLDS } from './worlds.js';

const MX = 400, MZ = 800;                                        // Größe der Karte in Metern; in z läuft sie im Kreis
const K1 = 2 * Math.PI * 2 / MZ, K2 = 2 * Math.PI * 6 / MZ;
const NUM = `const float MX=${MX}.,MZ=${MZ}.; float path(float z){ return 8.*sin(z*${K1.toFixed(9)})+3.5*sin(z*${K2.toFixed(9)}+1.3); }`;
const path = z => 8 * Math.sin(z * K1) + 3.5 * Math.sin(z * K2 + 1.3);
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
const HASH = `float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 nd(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);
  float a=h12(i),b=h12(i+vec2(1,0)),c=h12(i+vec2(0,1)),d=h12(i+vec2(1,1)); return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y, du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx)); }
float vn(vec2 p){ return nd(p).x; }
`;
const VS_FULL = `#version 300 es
out vec2 v; void main(){ v=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; gl_Position=vec4(v*2.-1.,0.,1.); }`;

const COMMON = HEAD + NUM + HASH + `
uniform mat4 uVP; uniform vec3 uCam,uFwd,uRight,uSun,uSunC,uHor,uTop,uAmb,uLow,uFlat,uSteep,uHigh,uWater,uTip,uRed;
uniform vec4 uL[4],uBeat; uniform vec2 uSnow,uMist,uGrass,uRes,uScan;
uniform float uTime,uFront,uMir,uFogK,uCloud,uVeil,uAurora,uSign,uSignOn,uTan,uRain,uStorm,uFlash,uFoam,uAsp,uDry,uSwell; uniform int uKind,uSurf;
uniform sampler2D uNoise,uMap;
const mat2 M2=mat2(.8,.6,-.6,.8);
vec4 tn(vec2 p){ return texture(uNoise,p); }
vec2 muv(vec2 p){ return vec2(p.x/MX+.5,p.y/MZ); }
float grown(float z){ float t=clamp((uFront-(z-uCam.z))/70.,0.,1.); return t*t*(3.-2.*t); }
float ground(vec2 p){ float h=textureLod(uMap,muv(p),0.).x; return h>0.?h*grown(p.y):h; }
float cloudShade(vec2 p){ return mix(1.,.34+.66*smoothstep(.36,.62,tn(p*.0021+vec2(uTime*.0016,uTime*.0007)).r),smoothstep(.1,.35,uCloud)); }
vec3 hazeCol(vec3 v){ float s=max(dot(v,uSun),0.); vec3 c=uHor+uSunC*(pow(s,5.)*.10+pow(s,40.)*.16);
  if(uKind==11) c=mix(uHor,uTop,smoothstep(-.15,.85,v.y)*.8); return c+uFlash*vec3(.10,.11,.13); }
// Luft: feiner Dunst über die Entfernung und Nebel, der in den Tälern liegt
vec3 air(vec3 c, vec3 w){
  vec3 v=w-uCam; float d=length(v); v/=max(d,.001); float k=uMist.y*v.y, e=clamp(d*k,-18.,18.);
  float I=abs(k)<1e-4?d:(1.-exp(-e))/k; float bank=tn(w.xz*.0045+vec2(uTime*.0022,uTime*.0010)).r;
  float f=uFogK*(1.+uRain*.5)*d+uMist.x*exp(-uMist.y*max(uCam.y,0.))*I*(.35+1.5*smoothstep(.30,.78,bank));
  return mix(c,hazeCol(v),mix(1.-exp(-f),1.,uVeil)); }
float stars(vec3 d){ vec2 u=vec2(atan(d.x,d.z),asin(clamp(d.y,-1.,1.)))*70.; vec2 c=floor(u),f=fract(u)-.5; float h=h12(c); vec2 o=(vec2(h12(c+3.),h12(c+8.))-.5)*.7;
  return step(.82,h)*smoothstep(.09,.0,length(f-o))*pow(fract(h*31.),2.)*(.8+.2*sin(uTime*1.3+h*90.)); }
vec3 sky(vec3 d){
  float el=max(d.y,0.), s=max(dot(d,uSun),0.); vec3 c=mix(hazeCol(d),uTop,pow(smoothstep(0.,.60,el),.62));
  if(uKind==11){ float az=atan(d.x,d.z), r=tn(vec2(az*.42+uTime*.0022,uTime*.0016)).r*tn(vec2(az*1.3-uTime*.0030,.4)).g; c=mix(uHor,uTop,smoothstep(-.12,1.,d.y)); return c+uTop*.75*smoothstep(.22,.52,r)*smoothstep(.0,.8,d.y); }
  if(uKind==12||uKind==4) c+=vec3(.92,.95,1.)*stars(d)*smoothstep(.02,.25,d.y)*(uKind==12?1.1:.6);
  if(uKind==12){ vec2 p=vec2(atan(d.x,d.z)-uAsp*.42,asin(clamp(d.y,-1.,1.))-.36); float R=.062, r=length(p)/R; vec3 n=vec3(p/R,sqrt(max(0.,1.-r*r))); float l=smoothstep(-.08,.7,dot(n,normalize(vec3(-.75,.3,.45)))); // die Erde
    float sw=tn(p*2.4+vec2(uTime*.0004,.2)).r; vec3 e=mix(vec3(.035,.10,.22),vec3(.62,.66,.70),smoothstep(.45,.68,sw)); c=mix(c,e*l,smoothstep(1.,.97,r)); c+=vec3(.10,.22,.42)*l*smoothstep(1.25,1.,r)*smoothstep(.9,1.,r)*.6; }
  if(uCloud>.01){ vec2 u=d.xz/(d.y+.16)*.105+vec2(uTime*.0011,uTime*.0004); vec2 sd=normalize(uSun.xz)*.020;
    float n=tn(u).r*.52+tn(u*2.3+.37).g*.27+tn(u*5.1+.71).b*.13+tn(u*11.).r*.08, n2=tn(u+sd).r*.52+tn((u+sd)*2.3+.37).g*.27+tn((u+sd)*5.1+.71).b*.13+.04;
    float cov=smoothstep(.70-uCloud*.52,.98-uCloud*.38,n), li=clamp(.52+(n-n2)*4.2,0.,1.);
    vec3 cc=mix(mix(uTop,uHor,.45)*.80,uHor*1.10+uSunC*(.10+.34*pow(s,3.)),li); c=mix(c,cc,cov*smoothstep(.0,.15,d.y)*.86); s*=1.-cov*.85; }
  c+=uSunC*(smoothstep(.99935,.99975,s)*2.2+pow(s,420.)*.5)*step(uCloud,.7);
  if(uAurora>0.) for(int i=0;i<2;i++){ float fi=float(i), az=atan(d.x,d.z), x=az*(1.1+fi*.3)+fi*2.1, base=.26+fi*.13+.07*sin(x*2.1+uTime*.035+fi)+.035*sin(x*4.7-uTime*.05); // Polarlicht
    float fold=tn(vec2(x*.55+uTime*.0045,fi*.31)).r, t=d.y-base, cur=smoothstep(0.,.05,t)*exp(-max(t,0.)*(5.5-fi))*pow(fold,2.)*2.2; c+=mix(vec3(.05,.46,.30),vec3(.20,.16,.42),clamp(t*3.2,0.,1.))*cur*uAurora*(.30+uSwell*.12); }
  return c; }
vec3 lamps(vec3 w, vec3 N){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec3 L=uL[i].xyz-w; float d2=dot(L,L); c+=uRed*uL[i].w*max(0.,dot(N,L)/sqrt(d2)*.7+.3)/(1.+d2*.55); } return c; }
`;

// ---- Gelände einmal ausrechnen ----
const BAKE = HEAD + NUM + HASH + `
in vec2 v; out vec4 o; uniform int uKind; uniform vec2 uSeed;
const mat2 M=mat2(1.6,1.2,-1.2,1.6);
// Rauschen, das an steilen Stellen weniger Details bekommt: wirkt wie vom Wasser ausgewaschen
float erode(vec2 p,int n){ p+=uSeed; float a=0.,b=1.; vec2 d=vec2(0.); for(int i=0;i<n;i++){ vec3 k=nd(p); d+=k.yz; a+=b*k.x/(1.+dot(d,d)); b*=.5; p=M*p; } return a; }
float fbm(vec2 p,int n){ p+=uSeed*1.7; float a=0.,b=.5; for(int i=0;i<n;i++){ a+=b*vn(p); b*=.5; p=M*p; } return a; }
float crater(vec2 p,float s){ vec2 c=floor(p/s); float h=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=c+vec2(x,y); float e=h12(g+uSeed); if(e<.50) continue;
  float R=s*(.12+.32*fract(e*7.)), d=length(p-(g+.5+(vec2(h12(g+3.),h12(g+9.))-.5)*.6)*s)/R; h+=R*(-.24*smoothstep(1.,.25,d)+.13*exp(-pow((d-1.)*4.,2.))); } return h; }
float dune(vec2 p,float s){ vec2 q=p/s; q.x+=1.5*fbm(p*.012,3)+.35*sin(q.y*.9); float t=fract(q.x), h=t<.72?smoothstep(0.,1.,t/.72):1.-smoothstep(0.,1.,(t-.72)/.28); return h; }
float land(vec2 p){
  float x=p.x-path(p.y), d=abs(x), h=0.;
  if(uKind==0){ float m=smoothstep(7.,95.,d+14.*(fbm(p*.02,3)-.5)); h=m*(6.+erode(p*.0135,11)*58.)+smoothstep(4.,16.,d)*fbm(p*.09,5)*2.6-1.0-1.6*smoothstep(10.,2.,d); }
  if(uKind==1){ float m=smoothstep(3.,70.,d); h=m*erode(p*.0125,11)*44.+smoothstep(2.4,9.,d)*(fbm(p*.055,6)*4.2-.4)-.55; }
  if(uKind==2){ float b=x+6.*(fbm(p*.03,3)-.5); h=b>0.?pow(b*.055,1.35)*1.0+smoothstep(34.,95.,b)*(8.+erode(p*.017,10)*34.):b*.09; h+=(fbm(p*.10,3)-.5)*.20*smoothstep(-2.,6.,b)-.12; }
  if(uKind==3||uKind==4){ float m=smoothstep(12.,105.,d+16.*(fbm(p*.018,3)-.5)); h=m*(4.+pow(erode(p*.0125,11),1.15)*64.)+smoothstep(7.,24.,d)*fbm(p*.045,4)*3.4-.8; }
  if(uKind==5){ float w=smoothstep(1.,30.,d); h=dune(p.xy*mat2(.94,.34,-.34,.94),46.)*(3.+13.*fbm(p*.011,3))*(.16+.84*w)+dune(p*mat2(.86,-.5,.5,.86),17.)*1.3*w+fbm(p*.008,2)*10.*w-.4; }
  if(uKind==6){ float e=d+26.*(fbm(p*.022,4)-.5), w=smoothstep(12.,17.,e)*.42+smoothstep(24.,29.,e)*.30+smoothstep(44.,52.,e)*.28; float H=w*(30.+16.*fbm(p*.010,3)); h=H+smoothstep(4.,12.,d)*fbm(p*.07,6)*2.6-.7-.5*smoothstep(5.,1.,d); h+=w*(1.-w)*8.*fbm(p*.05,5); }
  if(uKind==7){ h=smoothstep(86.,190.,d+22.*(fbm(p*.02,3)-.5))*erode(p*.0125,11)*46.-.35; }
  if(uKind==8){ h=smoothstep(12.,80.,d+18.*(fbm(p*.02,3)-.5))*pow(erode(p*.0135,11),1.25)*66.-15.; }
  if(uKind==9){ h=smoothstep(0.,70.,d)*(fbm(p*.012,4)*26.)+fbm(p*.035,5)*3.0-1.3; }
  if(uKind==10){ h=smoothstep(2.,60.,d)*fbm(p*.016,5)*24.+smoothstep(1.6,6.,d)*fbm(p*.08,6)*2.2-.75; }
  if(uKind==11){ h=smoothstep(6.,70.,d)*erode(p*.017,9)*20.+fbm(p*.05,6)*3.2-1.5; }
  if(uKind==12){ h=crater(p,58.)*smoothstep(4.,30.,d)+crater(p+91.,21.)*.9+crater(p+37.,7.)*.7+fbm(p*.02,7)*7.*(.3+smoothstep(10.,80.,d))+smoothstep(80.,190.,d)*erode(p*.010,8)*24.-2.; }
  if(uKind==13){ float m=smoothstep(16.,110.,d); h=m*erode(p*.0130,11)*60.+smoothstep(2.6,8.,d)*(fbm(p*.10,7)*3.4-.5)-.5; }
  if(uKind==14){ h=smoothstep(5.,5.3,d)*.42-.22; }
  return h; }
void main(){ vec2 p=vec2((v.x-.5)*MX,v.y*MZ); float s=smoothstep(MZ-130.,MZ,p.y); float h=land(p); if(s>0.) h=mix(h,land(p-vec2(0.,MZ)),s); o=vec4(h,0.,0.,1.); }`;
const LIGHT = HEAD + NUM + `in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec3 uSun;
float H(vec2 u){ return textureLod(uA,u,0.).x; }
void main(){ vec2 px=1./vec2(textureSize(uA,0)); float h=H(v); vec2 cell=px*vec2(MX,MZ);
  vec3 n=normalize(vec3((H(v-vec2(px.x,0.))-H(v+vec2(px.x,0.)))/(2.*cell.x),1.,(H(v-vec2(0.,px.y))-H(v+vec2(0.,px.y)))/(2.*cell.y)));
  float sh=1., t=1.2; vec2 dir=normalize(uSun.xz); float k=uSun.y/length(uSun.xz); for(int i=0;i<42;i++){ vec2 u=v+dir*t/vec2(MX,MZ); sh=min(sh,.5+7.*(h+.15+t*k-H(u))/t); t*=1.105; if(sh<0.) break; }
  o=vec4(h,n.x,n.z,smoothstep(0.,1.,sh)); }`;

const P = {
  bake: [VS_FULL, BAKE], light: [VS_FULL, LIGHT],
  sky: [VS_FULL, COMMON + `in vec2 v; out vec4 o;
  void main(){ vec2 q=v*2.-1.; vec3 up=cross(uRight,uFwd); vec3 d=normalize(uFwd+uRight*q.x*uTan*uRes.x/uRes.y+up*q.y*uTan); d.y*=uMir;
    vec3 c=sky(d);
    // Das Zeichen: eine haarfeine rote Linie am Himmel, je Genre etwas anders
    vec2 p=vec2(dot(d.xz,normalize(uRight.xz)),asin(clamp(d.y,-1.,1.))-.205); float r=length(p),R=.088,e=abs(r-R),w=uTan*2./uRes.y;
    if(uSign>.5&&uSign<1.5) c=mix(c,c*.35,smoothstep(R,R*.985,r)*uSignOn*.7);
    else if(uSign>1.5&&uSign<2.5){ float a=atan(p.y,p.x); e+=step(abs(fract(a/6.2832*2.+.1)-.5),.12); }
    else if(uSign>2.5&&uSign<3.5) c+=uRed*.16*smoothstep(R,R*.98,r)*uSignOn;
    else if(uSign>3.5) e=min(abs(abs(p.x)-R*.42)+step(R,abs(p.y)),9.);
    float g=uSignOn*(1.+uBeat.x*.25)*smoothstep(.02,.09,d.y); c=mix(c,uRed*1.5+c*.3,smoothstep(w*1.6,w*.4,e)*min(g,1.)*.9); c+=uRed*.0009/(e+.010)*g;
    o=vec4(mix(max(c,0.),hazeCol(d),uVeil),1.); }`],

  land: [COMMON + `layout(location=0) in vec3 aG; out vec3 w; out float gr;
  void main(){ vec2 p=vec2(aG.x,floor(uCam.z/aG.z)*aG.z+aG.y); float h=ground(p); if(aG.z>1.&&aG.y<100.) h-=.25; w=vec3(p.x,h,p.y); gr=grown(p.y); gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.); }`,
  COMMON + `in vec3 w; in float gr; out vec4 o;
  void main(){
    if(uMir<0.&&w.y<-.02) discard;
    vec4 T=texture(uMap,muv(w.xz)); vec3 V=uCam-w; float dist=length(V); V/=dist;
    vec3 N=normalize(vec3(T.y*gr,sqrt(max(.02,1.-T.y*T.y-T.z*T.z)),T.z*gr)), G=N; float sl=N.y;
    vec4 a=tn(w.xz*.013), b=tn(w.xz*.071+.3), c1=tn(w.xz*.33), c2=tn(w.xz*1.27+w.y*.3); float nr=exp(-dist*.030), nn=exp(-dist*.11);
    float smoothG=uKind==5||uKind==3||uKind==4?.25:1.; N=normalize(N+((b.rgb-.5)*.45+(c1.gbr-.5)*.75*nr+(c2.brg-.5)*.95*nn)*vec3(1.,.3,1.)*smoothG);
    if(uKind==5||uKind==2){ float rp=w.x*.9+w.z*2.3+a.r*14.+b.g*3.; N=normalize(N+vec3(.07,0.,.17)*cos(rp*(uKind==5?2.6:1.5))*nr*smoothstep(.85,.97,sl)); } // Rippeln im Sand
    // Material nach Neigung und Höhe
    float strat=tn(vec2(w.y*.055+a.g*.16,.37)).r*.6+tn(vec2(w.y*.21+b.r*.10,w.x*.004)).g*.4; vec3 rock=uSteep*(.55+.55*b.r+.55*(strat-.2)*(uKind==6?1.7:.8));
    vec3 flatC=mix(uLow,uFlat,smoothstep(.30,.62,a.r*.6+b.g*.4))*(.70+.45*c1.r+.30*(c2.g-.5)*nn);
    float m=smoothstep(uKind==6?.80:.66,uKind==6?.92:.84,sl+(b.b-.5)*.26+(c1.r-.5)*.10*nr); vec3 alb=mix(rock,flatC,m);
    float sn=smoothstep(uSnow.x-uSnow.y,uSnow.x+uSnow.y,w.y+(a.g-.5)*uSnow.y*2.4)*smoothstep(.56,.76,sl+(b.r-.5)*.24); alb=mix(alb,uHigh*(.86+.2*a.b),sn);
    float shore=uDry>.5?1.:smoothstep(-.1,1.1,w.y+(b.r-.5)*.5); alb*=mix(.42,1.,shore);
    float ao=clamp(1.+(T.x-textureLod(uMap,muv(w.xz),4.5).x)*.085,.42,1.12), cs=cloudShade(w.xz);
    float sun=max(dot(N,uSun),0.)*mix(1.,T.w,gr)*cs*(uKind==12?1.:.92);
    vec3 c=alb*(uSunC*sun*2.6+uAmb*(N.y*.45+.62)*ao*2.1+uFlash*.5);
    if(sn>.01||uKind==3||uKind==4) c+=uHigh*uAmb*.10*pow(1.-max(dot(N,V),0.),3.);
    vec3 H=normalize(uSun+V); float wet=(1.-shore)*.9+uRain*.35; c+=(uSunC*sun*pow(max(dot(N,H),0.),42.)*.9+uHor*pow(1.-max(dot(N,V),0.),5.)*.35)*wet*(1.-sn);
    c+=alb*lamps(w,N)*5.+uRed*lamps(w,N).r*wet*.03;
    if(uKind==11){ float q=1.-abs(tn(w.xz*.05+uTime*.0035).r-tn(w.xz*.066-uTime*.0042).g); c+=alb*uSunC*pow(q,16.)*1.6*max(N.y,0.); }
    if(uKind==13){ float hot=smoothstep(1.2,-.3,w.y); c+=vec3(1.,.20,.03)*hot*hot*.05*(1.+uSwell); }
    // Wo gerade Land entsteht, liegt für einen Moment ein feines Netz aus Höhenlinien
    float edge=smoothstep(.02,.25,gr)*smoothstep(.98,.5,gr)+exp(-pow((w.z-uCam.z-uScan.x)*.05,2.))*uScan.y; float iv=w.y*.62, li=1.-smoothstep(.4,1.4,abs(fract(iv-.5)-.5)/max(fwidth(iv),1e-4));
    c=mix(c,uHor*1.2+uRed*.35,li*clamp(edge,0.,1.)*.42*exp(-dist*.006)*step(.05,abs(w.y)));
    o=vec4(air(c,w),1.); }`],

  water: [COMMON + `out vec3 w; void main(){ vec2 g=vec2(gl_VertexID&1,gl_VertexID>>1); w=vec3(uCam.x+(g.x*2.-1.)*900.,0.,uCam.z-6.+g.y*980.); gl_Position=uVP*vec4(w,1.); }`,
  COMMON + `in vec3 w; out vec4 o; uniform sampler2D uRef;
  vec2 drops(vec2 p,float s){ vec2 c=floor(p),f=fract(p)-.5; float h=h12(c+s),t=fract(uTime*.9+h); vec2 d=f-(vec2(h12(c+s+3.),h12(c+s+7.))-.5)*.5; float r=length(d)+1e-4,k=r-t*.40; return d/r*sin(k*64.)*exp(-abs(k)*24.)*(1.-t)*step(h12(c+s+floor(uTime*.9+h)),uRain); }
  void main(){
    float dist=length(w-uCam), depth=-textureLod(uMap,muv(w.xz),0.).x; vec3 V=(uCam-w)/dist; vec2 uv=gl_FragCoord.xy/uRes; float nr=exp(-dist*.045);
    if(uSurf==5){ vec2 q=w.xz*.0075+vec2(uTime*.0014,uTime*.0005), sd=normalize(uSun.xz)*.022; float n=tn(q).r*.6+tn(q*2.7+.2).g*.28+tn(q*6.3).b*.12, n2=tn(q+sd).r*.6+tn((q+sd)*2.7+.2).g*.28+tn((q+sd)*6.3).b*.12; // Wolkenmeer
      vec3 c=mix(uAmb*1.55,uHor*1.02+uSunC*.30,clamp(.46+(n-n2)*3.6+(n-.5)*.9,0.,1.)); float al=smoothstep(-.5,6.5,depth+(n-.5)*7.)*.985; o=vec4(air(c,w)*al,al); return; }
    if(uSurf==3){ vec2 wr=tn(w.xz*.016+uTime*.0012).rg-.5; float a=tn(w.xz*.022+wr*.35-vec2(0.,uTime*.0035)).r,b=tn(w.xz*.09+wr*.5-vec2(0.,uTime*.006)).g; float br=smoothstep(.52,.76,tn(w.xz*.010+.6).b); // erkaltete Lava mit wenigen glühenden Rissen
      float cr=pow(1.-abs(a*2.-1.),26.)*(.25+br)+pow(1.-abs(b*2.-1.),34.)*.30*br; vec3 c=uFlat*(uAmb*2.+uSunC)*(.6+.8*b)+vec3(1.,.155,.02)*cr*(.75+uSwell*.35)+vec3(1.,.5,.12)*pow(min(cr,1.),3.)*.35; o=vec4(air(c,w),1.); return; }
    vec2 fl=vec2(uTime*.006,uTime*.011); vec2 n=(tn(w.xz*.030+fl*.5).rg-.5)*.55+(tn(w.xz*.115-fl).gb-.5)*.38+(tn(w.xz*.41+fl*2.).rb-.5)*.22*nr; float calm=.55+uSwell*.12, snow=0., cr=0.;
    if(uSurf==1) calm=.16; if(uSurf==2) calm=.07; if(uSurf==6) calm=.045; if(uKind==2) calm=.95;
    n*=calm; if(uSurf<2) n+=(drops(w.xz*1.5,1.)+drops(w.xz*2.3+9.,5.))*exp(-dist*.075)*.55;
    vec2 off=n*vec2(.040,.11)/(1.+dist*.022); vec3 r=vec3(0.); for(int i=0;i<5;i++){ float k=float(i)-2.; r+=texture(uRef,clamp(uv+off+vec2(0.,k*.0045*(.25+calm)),.002,.998)).rgb; } r*=.2;
    vec3 N=normalize(vec3(n.x*.6,1.,n.y*.6)); float fr=.03+.97*pow(1.-max(dot(N,V),0.),uSurf==6?2.2:3.6); vec3 deep=uWater*(uAmb*2.4+uSunC*.6)*3.2, c;
    if(uSurf==1){ float pud=smoothstep(.34,.60,tn(w.xz*.045).r+uRain*.20), mk=smoothstep(.07,.04,abs(w.x-path(w.z)))*step(.5,fract(w.z*.18)); c=mix(vec3(.020,.020,.022)*(.7+.6*tn(w.xz*.9).r)+vec3(.10)*mk*tn(w.xz*.4).g,deep*.4,pud*.7)*(uAmb*4.+.2)+r*fr*(.25+.75*pud); }
    else c=mix(deep,r,fr);
    if(uSurf==0){ float sh=smoothstep(1.5,.0,depth); c=mix(c,uLow*.55*(uAmb*2.+uSunC*.5),sh*(1.-fr)*.75); float lap=depth-.10-.06*sin(uTime*.55+tn(w.xz*.05).r*14.); c+=uHor*smoothstep(.07,.0,abs(lap))*(.10+.10*tn(w.xz*.7).r); }
    if(uFoam>0.){ float x=-(w.x-path(w.z)); float ph=x*.21-uTime*.16+tn(w.xz*.012).r*3.2, band=pow(max(0.,1.-fract(ph)),7.)*smoothstep(30.,4.,x)*smoothstep(-6.,1.,x); // Brandung läuft an den Strand
      float lace=smoothstep(.42,.66,tn(w.xz*.10+vec2(uTime*.004,0.)).g*.5+tn(w.xz*.37).r*.5+band*.28); c=mix(c,uHor*1.35,clamp(band*lace*1.15+smoothstep(.30,.0,depth)*lace*.7,0.,.9)*uFoam); }
    if(uSurf==2){ vec2 q=w.xz*.014+tn(w.xz*.035).rg*.05; float a=tn(q).r,b=tn(q*2.4+.4).g,aw=fwidth(a)*1.1; cr=smoothstep(.0045+aw,.0,abs(a-.5))+.35*smoothstep(.006+aw,.0,abs(b-.47))*nr; snow=smoothstep(.50,.70,tn(w.xz*.018+.3).b+tn(w.xz*.09).r*.12); c=mix(c,uHor*.8+uAmb*.4,cr*.16); c=mix(c,uFlat*(uAmb*2.1+uSunC*uSun.y*2.2*cloudShade(w.xz)),snow*.93); }
    if(uSurf==6){ vec2 q=w.xz*.34; vec2 ic=floor(q),f=fract(q); float d1=9.,d2=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float dd=length(g+vec2(h12(ic+g),h12(ic+g+7.))-f); if(dd<d1){ d2=d1; d1=dd; } else d2=min(d2,dd); } c+=uHor*.16*smoothstep(.06,.0,d2-d1)*exp(-dist*.055)*(1.-fr); } // Salzkruste
    for(int i=0;i<4;i++){ vec3 L=uL[i].xyz-w; float d2=dot(L,L); vec3 H=normalize(L/sqrt(d2)+V); c+=uRed*uL[i].w*pow(max(dot(N,H),0.),110.)*.7/(1.+d2*.03); }
    c+=uSunC*pow(max(dot(N,normalize(uSun+V)),0.),uSurf==6?900.:260.)*(uCloud<.7?.9:.15)*(1.-snow);
    o=vec4(air(c,w),1.); }`],

  // Halme, die im Wind und mit dem Bass wogen
  grass: [COMMON + `out vec3 c; out vec3 w; 
  void main(){ float id=float(gl_InstanceID), far=step(.55,h12(vec2(id,3.3))); vec3 h=vec3(h12(vec2(id,1.7)),h12(vec2(id,5.1)),h12(vec2(id,9.3)));
    vec2 B=mix(vec2(26.,30.),vec2(92.,96.),far), p=h.xy*B; p=mod(p-uCam.xz,B)-vec2(B.x*.5,2.)+uCam.xz; float g=ground(p); vec4 T=textureLod(uMap,muv(p),0.);
    float tuft=tn(p*.021).r*.6+tn(p*.11).g*.4, ok=step(.16-uDry*9.,g)*smoothstep(.80,.90,1.-(T.y*T.y+T.z*T.z)*.5)*step(1.02-uGrass.x*.72,tuft+h.z*.35)*step(g,uSnow.x)*step(1.1,abs(p.x-path(p.y)));
    int i=gl_VertexID; float t=float(i>>1)*.5; if(i==4) t=1.; float s=i==4?0.:float(i&1)*2.-1.; float d=length(vec3(p.x,g,p.y)-uCam);
    float H=uGrass.y*(.55+.75*h.z)*(1.+far*.45)*(.55+tuft*.9)*ok*smoothstep(far>.5?52.:17.,far>.5?34.:9.,d)*grown(p.y); if(far>.5) H*=smoothstep(8.,14.,d);
    float gust=tn(p*.010-vec2(uTime*.020,uTime*.008)).r-.42; vec2 bend=vec2(.95,.30)*(gust*1.7+.18+uSwell*.20)+vec2(cos(h.x*40.),sin(h.x*40.))*.32;
    float wd=(.012+.010*h.x)*(1.+uGrass.y*.6)+d*.0011; w=vec3(p.x,g,p.y)+uRight*s*wd*(1.-t*.6); w.xz+=bend*H*t*t*.75; w.y+=H*t*(1.-.16*dot(bend,bend)*t);
    float sun=mix(1.,T.w,.9)*cloudShade(p); vec3 al=mix(uFlat*.45,uTip*(.75+.5*h.x),t*t*.75+.25*t); vec3 V=normalize(uCam-w); float thr=pow(max(dot(-V,uSun),0.),3.);
    c=al*(uSunC*sun*(1.15+thr*2.2*t)+uAmb*1.9*(.35+.65*t))+al*lamps(w,UP_)*4.; gl_Position=uVP*vec4(w,1.); }`.replace('UP_', 'vec3(0.,1.,0.)'),
  COMMON + `in vec3 c; in vec3 w; out vec4 o; void main(){ o=vec4(air(c,w),1.); }`],

  rock: [COMMON + `layout(location=0) in vec3 aV; layout(location=2) in vec3 iP; layout(location=3) in vec3 iS; layout(location=4) in vec4 iQ; out vec3 w; flat out vec4 q;
  void main(){ vec3 s=aV*3.+iQ.z*50.; float n=vn(s.xy*.55+s.z*.4)*.55+vn(s.yz*1.1+7.)*.3+vn(s.zx*2.3)*.15; vec3 p=aV*(.62+.62*n); p.y=max(p.y,-.55); if(iS.y>iS.x*1.6){ float k=clamp(p.y*.5+.5,0.,1.); p.xz*=mix(1.,.52+.25*iQ.z,k); }
    p*=iS*.5; float c=cos(iQ.w),z=sin(iQ.w); p.xz=mat2(c,z,-z,c)*p.xz; float g=ground(iP.xz); if(iP.y>-50.) g=iP.y; w=vec3(iP.x,g,iP.z)+p; w.y+=iS.y*.18-(1.-iQ.y)*iS.y*1.6; q=iQ; gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.); }`,
  COMMON + `in vec3 w; flat in vec4 q; out vec4 o;
  void main(){ if(uMir<0.&&w.y<0.) discard; vec3 V=normalize(uCam-w), N=normalize(cross(dFdx(w),dFdy(w))); if(dot(N,V)<0.) N=-N; vec4 a=tn(w.xz*.21+w.y*.17), b=tn(vec2(w.x+w.z,w.y*1.4)*.62);
    N=normalize(N+(a.rgb-.5)*.55+(b.gbr-.5)*.55); vec3 alb=uSteep*(.55+.9*b.r); float top=smoothstep(.45,.80,N.y+(a.g-.5)*.4); alb=mix(alb,uKind==3||uKind==4?uHigh*.9:uFlat*.8,top*(uKind==12||uKind==2||uKind==13?.25:.75)); if(uDry<.5) alb*=mix(.4,1.,smoothstep(0.,.7,w.y));
    float sh=texture(uMap,muv(w.xz)).w; vec3 c=alb*(uSunC*max(dot(N,uSun),0.)*mix(.4,1.,sh)*cloudShade(w.xz)*2.6+uAmb*(N.y*.5+.6)*2.)+alb*lamps(w,N)*5.+uHor*pow(1.-max(dot(N,V),0.),4.)*uRain*.12; o=vec4(air(c,w),1.); }`],

  // Mast, Leuchtfaden, Haus, Tanne, Qualle, Seetang
  box: [COMMON + `layout(location=0) in vec3 aV; layout(location=1) in vec3 aN; layout(location=2) in vec3 iP; layout(location=3) in vec3 iS; layout(location=4) in vec4 iQ; out vec3 w,l,ln; flat out vec3 sz; flat out vec4 q;
  void main(){ int m=int(iQ.x+.5); float v=aV.y+.5; vec3 base=iP; if(iP.y<-50.) base.y=max(ground(iP.xz),uDry>.5?-9.:-.4)+(iP.y+99.); l=aV*iS; ln=aN; sz=iS; q=iQ; vec3 p=aV*iS; p.y+=iS.y*.5;
    if(m>=4){ float sway=m==4?sin(uTime*.5+iQ.z*40.)*.010*v*v:m==5?sin(uTime*.4+iQ.z*30.)*.04:0.; p=normalize(vec3(uRight.x,0.,uRight.z))*(aV.x+sway)*iS.x+vec3(0.,p.y,0.); }
    p.y-=(1.-iQ.y)*(m==3?iS.y+1.:0.); if(m!=3) p*=mix(.0,1.,iQ.y); w=base+p; gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.); }`,
  COMMON + `in vec3 w,l,ln; flat in vec3 sz; flat in vec4 q; out vec4 o;
  void main(){ if(uMir<0.&&w.y<0.) discard; float m=q.x, t=uTime, px=length(w-uCam); vec2 u=l.xy/sz.xy; float v=u.y+.5; vec3 c, V=normalize(uCam-w), N=ln; float beat=.80+.35*uBeat.x;
    if(m<.5) c=vec3(.030)*(uAmb*2.+uSunC*max(dot(N,uSun),0.)*1.4);
    else if(m<1.5) c=uRed*2.6*beat;                                                       // Lampe
    else if(m<2.5){ c=uRed*(.35+.35*uSwell)*beat; float a=.55*exp(-v*1.4); o=vec4(mix(air(vec3(0.),w)+c,air(vec3(0.),w),1.-a),1.); if(fract(h12(gl_FragCoord.xy)+a)<.5) discard; return; }
    else if(m<3.5){ float side=step(abs(ln.y),.5); vec2 g=vec2((abs(ln.z)>.5?l.x:l.z)+40.,l.y+sz.y*.5)/vec2(1.9,2.7),id=floor(g),f=fract(g),aa=fwidth(g); float h=h12(id+q.z*77.); // verlassenes Hochhaus, hier und da noch Licht
      float win=smoothstep(.20-aa.x,.20+aa.x,f.x)*smoothstep(.82+aa.x,.82-aa.x,f.x)*smoothstep(.28-aa.y,.28+aa.y,f.y)*smoothstep(.80+aa.y,.80-aa.y,f.y); win=mix(win,.3,clamp(max(aa.x,aa.y)*1.5-.3,0.,1.))*side;
      float stain=tn(vec2(g.x*.06+q.z*5.,g.y*.015)).r; vec3 alb=uSteep*(.65+.8*stain)*mix(.9,1.25,q.z); c=alb*(uAmb*2.2*(.7+.3*N.y)+uSunC*max(dot(N,uSun),0.)*2.); c=mix(c,uTop*.35,win*.75); c+=vec3(1.,.56,.24)*win*step(.968,h)*.50*(.8+.2*sin(t*.3+h*60.))*q.y; }
    else if(m<4.5){ float j=tn(vec2(v*1.3+q.z*9.,u.x*.35+q.z)).r-.5,j2=tn(vec2(v*5.+q.z*3.,u.x*1.6)).g-.5,k=fract(v*9.+j*.8),wd=v<.08?.016:pow(1.-v,.85)*.46*(.50+.50*(1.-k))+(j*.16+j2*.13)*(1.-v); if(abs(u.x)>wd) discard; // Tanne
      float lit=.55+.45*(1.-k)+j2*.6; c=mix(vec3(.018,.024,.014),vec3(.040,.050,.026),q.z)*lit*(uAmb*2.6+uSunC*.7*(.5+u.x*-1.)); }
    else if(m<5.5){ vec2 g=u*2.; float pu=1.-.05*uSwell-.05*sin(t*1.1+q.z*20.); vec2 k=vec2(g.x/(.80*pu),(g.y-.28)/(.62/pu)); float r=length(k),hem=.24+.04*cos(g.x*15.); vec3 col=mix(uTop*1.8+vec3(.03,.05,.05),uRed*.55,step(.72,q.z)); // Qualle
      if(r<1.&&g.y>hem) c=col*(.16+.75*pow(r,5.)+.35*exp(-dot(k,k)*5.)); else { float hit=0.; for(int i=0;i<6;i++){ float x=(float(i)-2.5)*.235*pu+sin(g.y*4.+t*.9+float(i)*1.7)*.10*(.3-g.y); hit=max(hit,smoothstep(.022,.010,abs(g.x-x))); } if(hit<.3||g.y>hem) discard; c=col*.42*smoothstep(-1.,.2,g.y); } }
    else { float x0=sin(v*5.+t*.45+q.z*30.)*.20*v, wd=.11*(1.-v*.6)*(.7+.3*sin(v*40.)), dx=abs(u.x-x0); if(dx>wd) discard; c=vec3(.05,.07,.035)*(uAmb*2.4+uSunC*(.3+v))*(.6+.6*dx/wd); } // Seetang
    o=vec4(air(c,w),1.); if(m>.5&&m<1.5) o.rgb+=uRed*.9*(1.-uVeil); }`],

  glow: [COMMON + `layout(location=0) in vec4 iP; layout(location=1) in vec4 iC; out vec2 u; out float a; void main(){ u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 c=iP.xyz; if(iP.y<-50.) c.y=max(ground(iP.xz),uDry>.5?-9.:-.4)+(iP.y+99.); vec3 w=c+(uRight*u.x+vec3(0.,u.y,0.))*iP.w;
    float d=length(c-uCam); a=iC.a*exp(-d*uFogK*1.3)*smoothstep(2.,7.,d)*(1.-uVeil); gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.); }`,
  COMMON + `in vec2 u; in float a; out vec4 o; void main(){ float r=dot(u,u); if(r>1.) discard; o=vec4(uRed*a*(pow(1.-r,3.)*.16+exp(-r*40.)*.55)*(.8+uBeat.x*.4),0.); }`],

  part: [COMMON + `out float a; out vec2 u; out vec3 c; flat out float dot_; uniform float uWind; uniform int uPart;
  void main(){ float id=float(gl_InstanceID),t=uTime; vec3 h=vec3(h12(vec2(id,1.7)),h12(vec2(id,5.1)),h12(vec2(id,9.3))),B=vec3(36.,18.,46.),dir=vec3(0.,1.,0.),p=h*B; float len=0.,size=.02,sp=1.+h.x*.3; dot_=1.; a=1.;
    if(uPart==0){ dot_=0.; p.y-=t*19.*sp; dir=normalize(vec3(uWind,-1.,uWind*.2)); len=.42; size=.0045; a=.55; }
    if(uPart==1){ p.y-=t*.9*sp; p.x+=sin(t*.5+h.z*40.)*.8+t*uWind*3.; p.z+=cos(t*.4+h.x*40.)*.7; size=.014+.014*h.x; a=.55; }
    if(uPart==2){ p.y-=t*.45*sp; p.x+=sin(t*.4+h.z*50.)*1.2+t*.5; size=.010+.014*h.y; a=.75; }
    if(uPart==3){ p.y+=t*(.06+h.x*.16); p.x+=sin(t*.3+h.z*30.)*.5; size=.006+.012*h.y*h.y; a=.5; }
    if(uPart==4){ dot_=0.; p.y*=h.x*h.x*.7; p.x+=t*(6.+uWind*9.)*sp; dir=normalize(vec3(1.,.04*sin(t+h.z*9.),.12)); len=.55+h.y*.6; size=.006; a=.22+uStorm*.4; }
    if(uPart==5){ p.y=.4+h.y*3.5+sin(t*.4+h.x*60.)*.4; p.x+=sin(t*.25+h.z*70.)*1.4; p.z+=cos(t*.22+h.x*50.)*1.4; size=.020; a=pow(max(0.,sin(t*(.35+h.x*.5)+h.z*40.)),4.)*1.5; }
    p.xz=mod(p.xz-uCam.xz,B.xz)-vec2(B.x*.5,0.)+uCam.xz; if(uPart!=5) p.y=mod(p.y,B.y); if(uPart==0) p.x+=(8.-p.y)*uWind;
    u=vec2(gl_VertexID&1,gl_VertexID>>1); float d=length(p-uCam); vec3 w; if(dot_<.5){ vec3 s=normalize(cross(dir,p-uCam)); w=p+dir*u.y*len*sp+s*(u.x-.5)*(size+d*.0010); } else w=p+(uRight*(u.x-.5)+vec3(0.,u.y-.5,0.))*(size+d*.0013)*2.4;
    a*=smoothstep(1.,4.,d)*smoothstep(46.,18.,d)*(1.-uVeil); c=uPart==2?vec3(.015):uPart==5?vec3(1.,.72,.30):uPart==4?uHor*1.05+uSunC*.12:uPart==3?uTop*1.2+.02:uHor*1.25+.03; gl_Position=uVP*vec4(w,1.); }`,
  COMMON + `in float a; in vec2 u; in vec3 c; flat in float dot_; out vec4 o; void main(){ vec2 q=u*2.-1.; float s=dot_>.5?pow(max(0.,1.-dot(q,q)),1.5):max(0.,1.-abs(q.x))*max(0.,sin(clamp(u.y,0.,1.)*3.1416)); s*=clamp(a,0.,1.); o=vec4(c*s,s); }`],

  text: [COMMON + `uniform vec4 uT; out vec2 u; void main(){ u=vec2(gl_VertexID&1,gl_VertexID>>1); vec3 w=uT.xyz+uRight*(u.x-.5)*uT.w*8.+vec3(0.,(u.y-.5)*uT.w,0.); gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.); }`,
  COMMON + `in vec2 u; out vec4 o; uniform sampler2D uTex; uniform float uOn; void main(){ vec2 q=vec2(u.x,1.-u.y); float t=texture(uTex,q).a, b=textureLod(uTex,q,4.6).a, e=smoothstep(0.,.05,u.x)*smoothstep(1.,.95,u.x)*uOn; float al=clamp(t+b*.42,0.,1.)*e; o=vec4(vec3(.98,.95,.93)*t*e+uRed*.05*b*e,al); }`],

  down: [VS_FULL, HEAD + `in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uFirst; void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2) c+=texture(uA,v+vec2(x,y)*uPx).rgb; c*=.25; if(uFirst>.5){ c=min(c,vec3(6.)); c*=smoothstep(.75,1.8,max(c.r,max(c.g,c.b))); } o=vec4(c,1.); }`],
  up: [VS_FULL, HEAD + `in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; void main(){ vec3 c=texture(uA,v).rgb*4.; for(int i=0;i<4;i++){ vec2 d=i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.); c+=texture(uA,v+d*uPx).rgb*2.; } for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2) c+=texture(uA,v+vec2(x,y)*uPx).rgb; o=vec4(c/16.*.7,1.); }`],
  post: [VS_FULL, HEAD + `in vec2 v; out vec4 o; uniform sampler2D uA,uB; uniform float uTime,uGain; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  void main(){ vec3 c=texture(uA,v).rgb+texture(uB,v).rgb*.40; vec2 q=v-.5; c*=(1.-dot(q,q)*.55)*uGain; float l=dot(c,vec3(.25,.65,.10)); c=mix(vec3(l),c,.94);
    c*=1.18; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.12)); c=mix(c,c*vec3(.97,1.,1.03)+vec3(.004,.006,.010),.8); c+=(h(gl_FragCoord.xy+fract(uTime)*97.)-.5)*.018; o=vec4(c,1.); }`],
};

const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const RED = [1, .085, .055], LAND = -99, GAP = 24, FULL = 620;
const COLORS = ['hor', 'top', 'amb', 'sunC', 'low', 'flat', 'steep', 'high', 'water', 'tip'];
const PARTS = [1500, 1300, 420, 700, 1200, 60, 0], STEP = [17, 21, 26, 30, 0, 90, 24, 0, 0, 46, 3.4, 7, 13, 15, 11];

export class World {
  constructor(canvas, { fixed = 0, calm = false } = {}) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('webgl2');
    this.canvas = canvas; this.fixed = fixed; this.calm = calm; this.scale = fixed || Math.min(devicePixelRatio || 1, 1.5); this.prog = {};
    for (const [k, [v, f]] of Object.entries(P)) this.prog[k] = this.link(v, f, k);
    Object.assign(this, { t: 0, z: 0, front: 0, frontTo: 0, veil: 0, sink: false, sign: 0, signOn: .5, signTo: .5, beat: [0, 0, 0, 0], swell: 0, scan: [0, 0], flash: 0, flashAt: [], gain: 1, rain: .3, rainTo: .3, light: 1, lightTo: 1,
      speed: .8, speedTo: .8, hard: .3, camY: 1.8, words: [], slots: new Map(), rows: new Map(), text: { on: 0, to: 0, s: '' }, ms: [], id: 'regen', world: WORLDS.regen, seed: [3.1, 7.7], maps: [this.map(), this.map()] });
    this.geometry(); this.noise(); this.initText(); this.vao0 = gl.createVertexArray();
    this.startBake(this.world, this.seed); while (this.baking) this.bakeStep(99); this.maps.reverse(); this.heights = this.nextHeights;
  }
  link(vs, fs, name) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  }
  buffer(data, type = this.gl.ARRAY_BUFFER, use = this.gl.STATIC_DRAW) { const b = this.gl.createBuffer(); this.gl.bindBuffer(type, b); this.gl.bufferData(type, data, use); return b; }

  // ---- Höhenkarte: erst Gelände, dann Normalen und Schatten, in Streifen über mehrere Bilder verteilt ----
  map(w = 1024, h = 2048, mip = true) {
    const gl = this.gl, m = { w, h, tex: gl.createTexture(), fb: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.texStorage2D(gl.TEXTURE_2D, mip ? 8 : 1, gl.RGBA16F, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, m.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.tex, 0); return m;
  }
  startBake(world, seed) { this.raw ||= this.map(1024, 2048, false); this.baking = { world, seed, i: 0 }; }
  bakeStep(n = 1) {
    const gl = this.gl, S = 16, b = this.baking, back = this.maps[1]; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(this.vao0 || null); gl.enable(gl.SCISSOR_TEST);
    for (; n > 0 && b.i < S * 2; n--, b.i++) { const one = b.i < S, t = one ? this.raw : back, { p, u } = this.prog[one ? 'bake' : 'light']; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); gl.scissor(0, (b.i % S) * t.h / S, t.w, t.h / S);
      if (one) { gl.uniform1i(u.uKind, b.world.kind); gl.uniform2fv(u.uSeed, b.seed); } else { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.raw.tex); gl.uniform1i(u.uA, 0); gl.uniform3fv(u.uSun, this.sunDir(b.world)); } gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.SCISSOR_TEST);
    if (b.i >= S * 2) { gl.bindTexture(gl.TEXTURE_2D, back.tex); gl.generateMipmap(gl.TEXTURE_2D);
      const f = this.small ||= (() => { const m = this.map(256, 512, false); return m; })(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, back.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f.fb); gl.blitFramebuffer(0, 0, back.w, back.h, 0, 0, 256, 512, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb); const a = new Float32Array(256 * 512 * 4); gl.readPixels(0, 0, 256, 512, gl.RGBA, gl.FLOAT, a); this.nextHeights = a; this.baking = null; }
  }
  sunDir(w) { const [a, e] = w.sun; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; }
  heightAt(x, z) { const i = clamp(Math.floor((x / MX + .5) * 256), 0, 255), j = ((Math.floor(z / MZ * 512) % 512) + 512) % 512; return this.heights[(j * 256 + i) * 4]; }

  geometry() {
    const gl = this.gl, v = [], ix = [], grid = (C, z0, z1, dz, half, pow) => { const o = v.length / 3, R = Math.round((z1 - z0) / dz); for (let j = 0; j <= R; j++) for (let i = 0; i <= C; i++) { const u = i / C * 2 - 1; v.push(Math.sign(u) * Math.abs(u) ** pow * half, z0 + j * dz, dz); }
      for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const a = o + j * (C + 1) + i, b = a + C + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } };
    grid(190, -4, 100, .8, 150, 1.55); grid(190, 92, 640, 3.2, 480, 1.25);
    this.landVAO = gl.createVertexArray(); gl.bindVertexArray(this.landVAO); this.buffer(new Float32Array(v)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); this.buffer(new Uint32Array(ix), gl.ELEMENT_ARRAY_BUFFER); this.landN = ix.length;
    const b = []; for (const a of [0, 1, 2]) for (const s of [-1, 1]) { const n = [0, 0, 0]; n[a] = s; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[a] = s * .5; p[(a + 1) % 3] = x * .5; p[(a + 2) % 3] = y * .5; b.push(...p, ...n); } }
    // Stein: unterteilter Oktaeder, die Form gibt ihm der Shader
    let tri = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri.push([[x, 0, 0], [0, y, 0], [0, 0, z]]);
    for (let k = 0; k < 3; k++) tri = tri.flatMap(([a, c, d]) => { const m = (p, q) => norm(p.map((e, i) => e + q[i])), ab = m(a, c), bc = m(c, d), ca = m(d, a); return [[a, ab, ca], [ab, c, bc], [ca, bc, d], [ab, bc, ca]]; });
    const inst = (mesh, stride, cap) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); this.buffer(new Float32Array(mesh)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride * 4, 0); if (stride === 6) { gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); }
      const data = new Float32Array(cap * 10), buf = this.buffer(data.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); for (const [l, n, o] of [[2, 3, 0], [3, 3, 12], [4, 4, 24]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(l, 1); } return { vao, data, buf, cap, n: 0, verts: mesh.length / stride }; };
    this.boxes = inst(b, 6, 700); this.rocks = inst(tri.flat(2), 3, 300);
    this.glowVAO = gl.createVertexArray(); gl.bindVertexArray(this.glowVAO); this.glowData = new Float32Array(80 * 8); this.glowBuf = this.buffer(this.glowData.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);
  }
  noise() {
    const gl = this.gl, S = 512, a = new Uint8Array(S * S * 4), r = rng(11);
    for (let c = 0; c < 4; c++) { const o = [16, 32, 64, 128].map(n => ({ n, g: Float32Array.from({ length: n * n }, r) }));   // kachelbar, vier Oktaven je Kanal
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0, w = .5333; for (const { n, g } of o) { const fx = x / S * n, fy = y / S * n, i = fx | 0, j = fy | 0; let u = fx - i, t = fy - j; u = u * u * (3 - 2 * u); t = t * t * (3 - 2 * t); const q = (p, l) => g[(l % n) * n + p % n]; v += w * ((q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - t) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * t); w *= .5; } a[(y * S + x) * 4 + c] = clamp((v - .5) * 1.5 + .5) * 255; } }
    this.noiseTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.noiseTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  initText() { this.tc = document.createElement('canvas'); this.tc.width = 2048; this.tc.height = 256; this.tx = this.tc.getContext('2d'); this.textTex = this.gl.createTexture(); this.drawText(' '); }
  drawText(s) {
    const gl = this.gl, x = this.tx; x.clearRect(0, 0, 2048, 256); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '26px'; let px = 150; const font = () => { x.font = `300 ${px}px Saira, "Arial Narrow", sans-serif`; }; font(); const w = x.measureText(s).width; if (w > 1880) { px *= 1880 / w; font(); }
    x.fillText(s, 1037, 138); this.textW = Math.min(1880, w) + 120; gl.bindTexture(gl.TEXTURE_2D, this.textTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.tc); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  target(w, h, ms) {
    const gl = this.gl, f = gl.RGBA16F, t = { w, h, tex: gl.createTexture(), fb: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); if (ms === undefined) return t;
    const rb = (fmt, at) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (ms) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, fmt, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); return r; };
    if (ms) { t.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.ms); t.rc = rb(f, gl.COLOR_ATTACHMENT0); } t.rd = rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT); return t;
  }
  free(t) { const gl = this.gl; gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); if (t.ms) gl.deleteFramebuffer(t.ms); if (t.rc) gl.deleteRenderbuffer(t.rc); if (t.rd) gl.deleteRenderbuffer(t.rd); }
  resize() {
    const gl = this.gl, w = Math.max(2, Math.round(this.canvas.clientWidth * this.scale)), h = Math.max(2, Math.round(this.canvas.clientHeight * this.scale)); if (this.main && this.main.w === w && this.main.h === h) return;
    this.canvas.width = w; this.canvas.height = h; for (const t of [this.main, this.ref, ...(this.mips || [])]) if (t) this.free(t); const s = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES), ms = s && s.length ? Math.min(4, s[0]) : 0;
    this.main = this.target(w, h, ms); this.ref = this.target(Math.max(2, w >> 1), Math.max(2, h >> 1), 0); this.mips = []; for (let i = 1; i <= 5; i++) { const a = w >> i, b = h >> i; if (Math.min(a, b) < 4) break; this.mips.push(this.target(a, b)); }
  }

  // ---- Was die App ruft ----
  say(s, hold = 0) { if (s && s !== this.text.s) { this.text.s = s; this.drawText(s); this.text.on = Math.min(this.text.on, .2); } this.text.to = s ? 1 : 0; this.text.until = hold ? this.t + hold : 0; }
  word(w) {                                                      // ein Wort: das Land wächst ein Stück, irgendwo geht ein kleines Licht an
    this.words.push({ h: hash(w.toLowerCase()), len: w.length }); if (this.words.length > 20) this.words.shift(); if (!this.sink) this.frontTo = Math.min(FULL, Math.max(this.frontTo, 60) + 55);
    const first = Math.ceil((this.z + 20) / GAP); let k = first; while (this.slots.has(k) && k < first + 9) k++; this.slots.set(k, this.thing(k, this.words.at(-1)));
  }
  ripple(v) { this.beat[0] = Math.max(this.beat[0], v * .6); }
  set(st, { fresh = false } = {}) {
    const g = GENRES[st.genre]; if (!g) return; const wo = WORLDS[st.world]; this.rainTo = st.rain; this.hard = st.hard; this.signTo = .8; this.speedTo = 1 + st.hard * 1.1; this.lightTo = 1.24 - st.dark * .62;
    if (fresh || st.world !== this.id) { this.id = st.world; const s = hash(st.seed + st.world), seed = [s % 997 / 7, s % 983 / 11]; this.sink = true; this.sinkAt = this.t; this.pending = { wo, seed, sign: g.look.sign }; this.startBake(wo, seed); }
  }
  pause() { this.speedTo = .35; this.signTo = .35; }
  hit(k, v) { if (k === 'kick') this.beat[0] = 1; if (k === 'bass') this.beat[3] = v; if (k === 'impact') { this.gain = this.calm ? 1 : 1.10; this.scan = [6, .9]; this.frontTo = FULL; this.signOn = 1.5; if (this.rain > .6) this.lightning(.6); } }
  lightning(v = 1) { if (this.calm || !this.world.storm || this.sink || this.t - (this.lastFlash ?? -9) < 9) return false; this.lastFlash = this.t; this.flashAt = [[this.t, v * .6], [this.t + .5, v]]; return true; }

  thing(k, w) {                                                  // kleine rote Lichter wie Wegzeichen, die sich im Dunst verlieren
    const h = hash(w.h + ':' + (k % 5)), r = rng(h), K = this.world.kind, z = k * GAP + r() * 9, side = K === 2 ? 1 : r() < .5 ? -1 : 1, x = path(z) + side * (K === 14 ? 6 : 4.5 + r() * 8), tall = 1.6 + Math.min(w.len, 12) * .17, c = r(), B = [], G = [], R = [];
    if (K === 11) { const s = 1.5 + r() * 1.3, y = 3 + r() * 3; B.push([x, y, z, s, s * 1.5, .1, 5, .8 + c * .19, 0]); G.push([x, y + s, z, s * 1.2, .22]); return { B, G, R, L: [x, y + s, z, 1.6], z, grow: 0, bob: .5 }; }
    if (w.h % 4 === 1 && [0, 4, 7, 8, 12].includes(K)) { B.push([x, LAND, z, .035, 90, .035, 2, c, 0]); G.push([x, LAND + .6, z, 1.5, .45]); return { B, G, R, L: [x, .8, z, 2.2], z, grow: 0, land: true }; }
    B.push([x, LAND, z, .045, tall, .045, 0, c, 0], [x, LAND + tall, z, .10, .10, .10, 1, c, 0]); G.push([x, LAND + tall + .05, z, 1.7, .85]); if (K !== 14 && K !== 8) for (let i = 0; i < 3; i++) R.push([x + (r() - .5) * .5, LAND, z + (r() - .5) * .5, .45 + r() * .3, .3 + r() * .25, .45 + r() * .3, 0, r(), r() * 6]);
    return { B, G, R, L: [x, tall, z, 3], z, grow: 0, land: true };
  }
  scenery(k) {                                                   // sparsam: ein paar Steine, Bäume, Häuser
    const K = this.world.kind, r = rng(hash(`${this.seed[0]}|${K}|${k}`)), S = STEP[K], z = k * S, cx = path(z), B = [], R = [], rock = (x, sx, sy, dz = 0) => R.push([x, LAND, z + dz, sx, sy, sx * (.75 + r() * .5), 0, r(), r() * 6]); let bob = 0;
    for (const s of [-1, 1]) {
      if (K === 2) { if (s < 0) { if (r() < .55) { const w = 6 + r() * 7; rock(cx - 30 - r() * 75, w, 14 + r() * 24); if (r() < .6) rock(cx - 26 - r() * 60, w * .5, 6 + r() * 9, 6); } } else for (let i = 0; i < 2; i++) if (r() < .5) rock(cx + 2 + r() * 26, .4 + r() * 1.3, .3 + r() * .8); }
      else if (K === 10) for (const [a, b, h] of [[5, 5, 9], [10, 10, 12], [19, 16, 14], [34, 34, 17]]) { const H = h * (.7 + r() * .7); if (r() < .86) B.push([cx + s * (a + r() * b), LAND - .5, z + r() * 3, H * .40, H, .1, 4, r(), 0]); }
      else if (K === 11) { for (let i = 0; i < 2; i++) if (r() < .55) B.push([cx + s * (4 + r() * 16), LAND - .3, z + r() * 5, 1.3 + r() * 1.4, 4 + r() * 8, .1, 6, r(), 0]); if (r() < .16) { const q = .8 + r() * 1.3; B.push([cx + s * (5 + r() * 18), 4 + r() * 8, z, q, q * 1.5, .1, 5, r() * .7, 0]); bob = .6; } if (r() < .4) rock(cx + s * (4 + r() * 20), 1 + r() * 2.6, .8 + r() * 1.8); }
      else if (K === 14) { const w = 9 + r() * 6, h = 14 + r() ** 1.6 * 44; B.push([cx + s * (9.5 + w / 2 + r() * 2), -.3, z, w, h, 9.2, 3, r(), 0]); if (r() < .7) B.push([cx + s * (30 + r() * 22), -.3, z, 11 + r() * 8, 30 + r() * 60, 10, 3, r(), 0]); }
      else for (let i = 0; i < (K === 12 || K === 13 ? 3 : 2); i++) if (r() < .5) { const q = .5 + r() ** 3 * 3.6; rock(cx + s * (3 + r() ** 1.4 * 32), q, q * (.55 + r() * .5), r() * S * .7); }
    }
    return { B, R, z, bob };
  }

  frame(dt) {
    dt = Math.min(dt, .1); this.t += dt; const t = this.t, E = (a, b, s) => a + (b - a) * (1 - Math.exp(-dt / s)), wo = this.world;
    this.beat = this.beat.map((v, i) => v * Math.exp(-dt / [.30, .2, .1, .7][i])); this.swell = E(this.swell, this.beat[3], .25); this.gain = E(this.gain, 1, .9); this.scan[0] += dt * 60; this.scan[1] *= Math.exp(-dt / 1.6);
    this.flash = 0; for (const [a, v] of this.flashAt) if (t > a) this.flash += v * Math.exp(-(t - a) / .28) * (1 - Math.exp(-(t - a) / .04));
    this.speed = E(this.speed, this.calm ? .35 : this.speedTo, 2); this.z += this.speed * dt; this.rain = E(this.rain, this.rainTo, 1.5); this.light = E(this.light, this.lightTo, 2); this.signOn = E(this.signOn, this.sink ? 0 : this.signTo, this.sink ? .4 : 1.6);
    this.front = E(this.front, this.frontTo, 2.2); this.veil = E(this.veil, this.sink ? 1.03 : 0, this.sink ? .38 : 1.5); if (this.baking && this.veil > .5) this.bakeStep(2);
    if (this.sink && this.veil > .985 && !this.baking) {         // alles im Nebel: jetzt wird die Welt getauscht
      this.sink = false; this.maps.reverse(); this.heights = this.nextHeights; this.world = this.pending.wo; this.seed = this.pending.seed; this.sign = this.pending.sign; this.slots.clear(); this.rows.clear(); this.front = 40; this.frontTo = FULL;
      const f = Math.ceil((this.z + 22) / GAP); for (let k = f; k < f + 9 && this.words.length; k++) { const o = this.thing(k, this.words[(k - f) % this.words.length]); o.wait = t + 1.6 + (k - f) * .5; this.slots.set(k, o); }
    }
    const lastK = Math.floor((this.z + 230) / GAP); if (!this.sink && this.words.length && this.frontTo > 300 && !this.slots.has(lastK)) this.slots.set(lastK, this.thing(lastK, this.words[lastK % this.words.length]));
    for (const [k, o] of this.slots) { if (o.z < this.z - 6) this.slots.delete(k); else o.grow = t > (o.wait || 0) ? Math.min(1, o.grow + dt * .8) : 0; }
    const T = this.text; if (T.until && t > T.until) T.to = 0; T.on = E(T.on, T.to, T.to ? .45 : .8);
    const px = path(this.z) * .92, under = Math.max(this.heightAt(px, this.z + 1.5), this.heightAt(px, this.z + 4), wo.surface === 4 ? -9 : 0), base = { 5: 1.9, 8: 5.2, 11: 2.4, 7: 1.5 }[wo.kind] ?? 1.75; this.camY = this.veil > .9 ? under + base : E(this.camY, under + base, 1.2);
    this.resize(); this.draw();
    if (!this.fixed) { this.ms.push(dt * 1000); if (this.ms.length > 50) { const s = this.ms.sort((a, b) => a - b)[25]; this.ms = []; if (s > 25 && this.scale > .5) this.scale = Math.max(.5, this.scale * .82); } }
  }

  draw() {
    const gl = this.gl, { w, h } = this.main, t = this.t, asp = w / h, tan = Math.tan((asp < .8 ? 62 : 46) * Math.PI / 360), Z = this.z, wo = this.world, dry = wo.surface === 4;
    const sx = wo.kind === 2 ? 3.2 : 0, cam = [path(Z) * .92 + sx + Math.sin(t * .13) * .25, this.camY + Math.sin(t * .19) * .07, Z], look = [path(Z + 40) * .75 + cam[0] * .25 - (wo.kind === 2 ? 5 : 0), cam[1] + (asp < .8 ? 2.4 : 3.0), Z + 40];
    const f = norm(look.map((v, i) => v - cam[i])), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), n = .2, fa = 1100, V = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, cam), -dot(u, cam), dot(f, cam), 1]);
    const VP = mul(new Float32Array([1 / (tan * asp), 0, 0, 0, 0, 1 / tan, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]), V);

    const X = this.boxes, Y = this.rocks, lights = []; X.n = Y.n = 0; let ng = 0; const put = (m, b, e, y = 0) => { if (m.n < m.cap) m.data.set([b[0], b[1] + (b[1] > -50 ? y : 0), b[2], b[3], b[4], b[5], b[6], e, b[7], b[8]], m.n++ * 10); }, ease = g => g * g * (3 - 2 * g);
    const S = STEP[wo.kind]; if (S) { const a = Math.floor((Z - 8) / S), b = Math.floor((Z + (wo.kind === 10 ? 120 : wo.kind === 11 ? 110 : 260)) / S); for (const k of this.rows.keys()) if (k < a) this.rows.delete(k);
      for (let k = a; k <= b; k++) { let o = this.rows.get(k); if (!o) this.rows.set(k, o = this.scenery(k)); const e = ease(clamp((this.front - (o.z - Z)) / 60)); if (e <= 0) continue; const y = o.bob ? Math.sin(t * .35 + k) * o.bob : 0; for (const q of o.B) put(X, q, e, y); for (const q of o.R) put(Y, q, e); } }
    for (const o of this.slots.values()) { if (o.grow <= 0) continue; const e = ease(o.grow), y = o.bob ? Math.sin(t * .4 + o.z) * o.bob : 0; for (const q of o.B) put(X, q, e, y); for (const q of o.R) put(Y, q, e); for (const g of o.G) if (ng < 80) this.glowData.set([g[0], g[1] + y, g[2], g[3], 1, 1, 1, g[4] * e], ng++ * 8);
      lights.push([o.L[0], o.L[1] + (o.land ? Math.max(this.heightAt(o.L[0], o.z), dry ? -9 : -.4) : 0), o.L[2], o.L[3] * e * (.8 + this.beat[0] * .35)]); }
    lights.sort((a, b) => a[2] - b[2]); const lp = new Float32Array(16); for (let i = 0; i < 4; i++) if (lights[i]) lp.set(lights[i], i * 4);
    gl.bindVertexArray(null); for (const m of [X, Y]) { gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.data, 0, m.n * 10); } gl.bindBuffer(gl.ARRAY_BUFFER, this.glowBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.glowData, 0, ng * 8);

    const D = 16, size = Math.min(1.25, 2 * D * tan * asp * .86 / (this.textW / 256)), tp = [cam[0] + f[0] * D, cam[1] + (asp < .8 ? 1.15 : .95), Z + D, size], sun = this.sunDir(wo), L = this.light, amb = .35 + .65 * L;
    const use = (name, W, H, mir) => { const p = this.prog[name], s = p.u; gl.useProgram(p.p); const v = (k, fn, ...a) => s[k] && gl[fn](s[k], ...a);
      v('uVP', 'uniformMatrix4fv', false, VP); v('uCam', 'uniform3fv', cam); v('uFwd', 'uniform3fv', f); v('uRight', 'uniform3fv', r); v('uSun', 'uniform3fv', sun); v('uRed', 'uniform3fv', RED); for (const k of COLORS) v('u' + k[0].toUpperCase() + k.slice(1), 'uniform3fv', wo[k].map(c => 'hor top amb'.includes(k) ? c * amb : k === 'sunC' ? c * L : c));
      v('uL', 'uniform4fv', lp); v('uBeat', 'uniform4fv', this.beat); v('uSnow', 'uniform2fv', wo.snow); v('uMist', 'uniform2fv', wo.mist); v('uGrass', 'uniform2fv', wo.grass); v('uScan', 'uniform2fv', this.scan); v('uRes', 'uniform2f', W, H); v('uKind', 'uniform1i', wo.kind); v('uSurf', 'uniform1i', wo.surface);
      for (const [k, x] of Object.entries({ uTime: t % 7200, uFront: this.front, uMir: mir, uFogK: wo.fogK, uCloud: wo.cloud, uVeil: Math.min(1, this.veil), uAurora: wo.aurora, uSign: this.sign, uSignOn: this.signOn, uTan: tan, uRain: wo.part ? 0 : this.rain, uStorm: this.rain, uFlash: this.flash, uFoam: wo.foam, uAsp: asp < .8 ? .5 : 1, uDry: dry ? 1 : 0, uSwell: this.swell })) v(k, 'uniform1f', x);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noiseTex); v('uNoise', 'uniform1i', 0); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.maps[0].tex); v('uMap', 'uniform1i', 2); return v; };
    const scene = (W, H, mir) => { gl.viewport(0, 0, W, H); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vao0); use('sky', W, H, mir); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
      use('land', W, H, mir); gl.bindVertexArray(this.landVAO); gl.drawElements(gl.TRIANGLES, this.landN, gl.UNSIGNED_INT, 0);
      for (const [m, k] of [[Y, 'rock'], [X, 'box']]) if (m.n) { use(k, W, H, mir); gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.verts, m.n); } };
    const soft = (W, H, mir) => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); if (ng) { use('glow', W, H, mir); gl.bindVertexArray(this.glowVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ng); } gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
    const write = (W, H, mir) => { if (this.text.on < .01) return; const v = use('text', W, H, mir); gl.disable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.textTex); v('uTex', 'uniform1i', 1); v('uT', 'uniform4fv', tp); v('uOn', 'uniform1f', this.text.on); gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.DEPTH_TEST); };
    const mirror = [0, 1, 2, 6].includes(wo.surface); if (mirror) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.ref.fb); scene(this.ref.w, this.ref.h, -1); soft(this.ref.w, this.ref.h, -1); write(this.ref.w, this.ref.h, -1); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.ms || this.main.fb); scene(w, h, 1);
    if (wo.grass[0]) { use('grass', w, h, 1); gl.bindVertexArray(this.vao0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 5, Math.round((wo.kind === 9 ? 34000 : 22000) * Math.min(1, this.scale + .25))); }
    if (!dry) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(wo.surface !== 5); const v = use('water', w, h, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mirror ? this.ref.tex : this.noiseTex); v('uRef', 'uniform1i', 1); gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); }
    soft(w, h, 1); if (PARTS[wo.part] && this.rain > .02) { const v = use('part', w, h, 1); v('uPart', 'uniform1i', wo.part); v('uWind', 'uniform1f', .06 + this.hard * .16 + Math.sin(t * .13) * .04); gl.bindVertexArray(this.vao0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.floor((.1 + this.rain * .9) * PARTS[wo.part])); }
    write(w, h, 1); gl.depthMask(true); gl.disable(gl.BLEND);
    if (this.main.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.main.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.main.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vao0); gl.activeTexture(gl.TEXTURE0); const M = this.mips; let src = this.main;
    { const { p, u: q } = this.prog.down; gl.useProgram(p); gl.uniform1i(q.uA, 0); M.forEach((m, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, m.fb); gl.viewport(0, 0, m.w, m.h); gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform2f(q.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(q.uFirst, i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); src = m; }); }
    { const { p, u: q } = this.prog.up; gl.useProgram(p); gl.uniform1i(q.uA, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = M.length - 1; i > 0; i--) { const d = M[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); gl.viewport(0, 0, d.w, d.h); gl.bindTexture(gl.TEXTURE_2D, M[i].tex); gl.uniform2f(q.uPx, 1 / M[i].w, 1 / M[i].h); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND); }
    { const { p, u: q } = this.prog.post; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.uniform1i(q.uA, 0); gl.uniform1i(q.uB, 1); gl.uniform1f(q.uTime, t % 60); gl.uniform1f(q.uGain, this.gain); gl.bindTexture(gl.TEXTURE_2D, this.main.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, M[0].tex); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  }
}
