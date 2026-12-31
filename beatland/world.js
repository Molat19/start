// Die Landschaft. WebGL 2 ohne Bibliothek, damit sie auch auf kleinen Geräten läuft.
import { GENRES, hash, rng, clamp } from './genres.js';
import { WORLDS } from './worlds.js';

const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform mat4 uVP; uniform vec3 uCam, uFwd, uRight, uFog, uTop, uNeon, uNeon2;
uniform vec4 uShape, uBeat, uPulse, uL[8]; uniform vec3 uLC[8];
uniform vec2 uSeed, uRes; uniform float uTime, uFront, uRain, uMir, uFlash, uSign, uSignOn, uTan, uHard, uLift, uVeil, uStorm, uFogK, uSide;
uniform int uKind; uniform vec3 uRock, uRock2, uKey;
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
  float k=uFogK*(1.+.48*uRain)+uFogK*2.4*exp(-max(w.y,0.)*.28)*smoothstep(.35,.8,bank)*(uKind==6?.0:uKind==1?.4:1.);
  if(uKind==3) k*=1.+uStorm*.9;
  float f=mix(1.-exp(-d*k),1.,uVeil);
  float s=max(0.,dot(v,normalize(vec3(0.,.12,1.))));
  vec3 fc=(uKind==2?mix(uFog,uTop*.55,smoothstep(-.25,.7,v.y)):uFog)*(1.+uBeat.y*.35)+uNeon*pow(s,14.)*.075*uSignOn*(1.+uBeat.x*.6)+uFlash*vec3(.22,.24,.30);
  return mix(c,fc,f);
}
`;
const TERRAIN_H = `
float crater(vec2 p,float s){ vec2 c=floor(p/s),o=vec2(0.); float h=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=c+vec2(x,y); float e=h12(g+uSeed); if(e<.45) continue;
    float R=s*(.16+.30*fract(e*7.)); float d=length(p-(g+.5+(vec2(h12(g+3.),h12(g+9.))-.5)*.6)*s)/R; h+=R*.34*(smoothstep(1.,.2,d)*-.75+exp(-pow((d-1.)*4.2,2.))*.42); } return h; }
float land(vec2 p){
  float d=abs(p.x-river(p.y));
  if(uKind==1) return smoothstep(5.0,5.25,d)*.46;
  float m=uKind==5?smoothstep(2.6,26.,d):uKind==3?smoothstep(1.5,24.,d):smoothstep(3.5,34.,d);
  vec2 q=p*(uKind==3?.034:.043)+uSeed; if(uKind==3) q+=.55*vn(q*1.3+4.);
  float r=0.,a=.5; int N=uKind==3?2:5;
  for(int i=0;i<N;i++){ float n=vn(q), e=1.-abs(2.*n-1.); r+=a*mix(n,e*e,uShape.x); q=mat2(1.6,1.2,-1.2,1.6)*q; a*=.5; }
  float h=m*pow(r,uKind==3?1.15:1.5)*uShape.y;
  float st=uShape.w; h=mix(h,(floor(h/st)+smoothstep(.72,1.,fract(h/st)))*st,uShape.z);
  float isle=vn(p*.31+uSeed*3.);
  if(uKind==0||uKind==5||uKind==7) h+=(1.-m)*max(0.,isle-.74)*5.;
  if(uKind==2) h+=vn(p*.16+uSeed)*1.5-.75+max(0.,isle-.7)*3.;
  if(uKind==3) h+=vn(p*.09+uSeed)*1.1-.5;
  if(uKind==6) h+=crater(p,26.)*(.35+.65*m)+crater(p+91.,9.)*.8+vn(p*.5)*.12;
  return h;
}
float ground(vec2 p){ float g=grown(p.y), dry=float(uKind==2||uKind==3||uKind==6); return land(p)*g-mix(.28+(1.-g)*.5,.1,dry); }
`;
const VS_FULL = `#version 300 es
out vec2 v; void main(){ v=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; gl_Position=vec4(v*2.-1.,0.,1.); }`;

const P = {
  sky: [VS_FULL, COMMON + `in vec2 v; out vec4 o;
  float stars(vec3 d){ vec2 u=vec2(atan(d.x,d.z),asin(clamp(d.y,-1.,1.)))*62.; vec2 c=floor(u),f=fract(u)-.5; float h=h12(c); vec2 o2=(vec2(h12(c+3.),h12(c+8.))-.5)*.7;
    return step(.80,h)*smoothstep(.11,.0,length(f-o2))*(.35+.65*fract(h*31.))*(.7+.3*sin(uTime*2.+h*90.)+uBeat.z*.5); }
  float box(vec2 p, vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
  void main(){
    vec2 q=v*2.-1.; vec3 up=cross(uFwd,uRight); up=up.y<0.?-up:up;
    vec3 d=normalize(uFwd+uRight*q.x*uTan*uRes.x/uRes.y+up*q.y*uTan); d.y*=uMir;
    float el=max(d.y,0.);
    vec3 c=mix(uFog,uTop,smoothstep(0.,.55,el));
    vec2 cu=d.xz/(d.y+.18)*.05+vec2(uTime*.0016,uTime*.0009);
    float cl=texture(uNoise,cu).r*.6+texture(uNoise,cu*2.7+.3).g*.3+texture(uNoise,cu*6.).b*.12;
    cl=smoothstep(.38,.85,cl)*smoothstep(-.02,.2,d.y);
    vec2 p=vec2(dot(d.xz,normalize(uRight.xz)), asin(clamp(d.y,-1.,1.))-uLift)*(uKind==6?1.28:1.);
    float r=length(p), e=0., fillv=0., body=0.;
    float R=.150+uBeat.x*.004;
    if(uSign<.5){ e=abs(r-R); }
    else if(uSign<1.5){ e=abs(r-R*.92); body=smoothstep(R*.93,R*.90,r); }
    else if(uSign<2.5){ float a=atan(p.y,p.x); float gap=step(.18,abs(fract(a/6.2832*3.+.08)-.5)); e=min(abs(r-R)+(1.-gap)*.05, abs(r-R*.62)+gap*.05); }
    else if(uSign<3.5){ fillv=smoothstep(R,R*.985,r); e=abs(r-R*1.14); }
    else { e=min(abs(box(p,vec2(.075,.15))), abs(p.x)+step(.15,abs(p.y))); }
    float sky=smoothstep(.0,.12,d.y), az=atan(d.x,d.z);
    if(uKind==1){                                                       // ferne Skyline mit Fenstern
      vec2 sc=vec2(az*46.+uCam.z*.012,0.); float ci=floor(sc.x), hh=.035+.15*pow(h12(vec2(ci,4.)),2.2)+.03*h12(vec2(floor(sc.x*.25),9.));
      if(d.y<hh&&d.y>0.){ c=mix(uFog*.72,uTop,.35); vec2 wi=vec2(fract(sc.x)*5.,d.y*230.); float on=step(.70,h12(floor(wi)+ci*7.))*step(.18,fract(wi.x))*step(.3,fract(wi.y))*step(.4,fract(wi.x*.2)*5.);
        c+=mix(vec3(1.,.62,.34),uNeon2,step(.8,h12(vec2(ci,2.))))*on*.12*(1.+uBeat.z*.8); cl=0.; } }
    if(uKind==2){ cl=0.; float ray=texture(uNoise,vec2(az*.55+uTime*.006,uTime*.004)).r*texture(uNoise,vec2(az*1.7-uTime*.009,.4)).g;
      c=mix(uFog,uTop,smoothstep(-.05,1.1,el)); c+=uTop*1.6*smoothstep(.22,.5,ray)*smoothstep(-.1,.75,d.y)*(1.+uBeat.x*.5); }
    if(uKind==3){ cl*=.35; c=mix(uFog*1.5,uTop,smoothstep(0.,.75,el)); c+=vec3(1.,.42,.13)*exp(-r*4.2)*.55; }
    if(uKind==4){ cl*=.25; c+=vec3(.8,.9,1.)*stars(d)*sky*.8;                                                       // Polarlicht
      for(int i=0;i<3;i++){ float fi=float(i), x=az*(1.4+fi*.35)+fi*2.1; float base=.24+fi*.10+.09*sin(x*2.3+uTime*.09+fi)+.05*sin(x*5.1-uTime*.13);
        float fold=texture(uNoise,vec2(x*.75+uTime*.012,fi*.31)).r; float t=d.y-base; float cur=smoothstep(0.,.025,t)*exp(-max(t,0.)*(6.5-fi))*pow(fold,2.4)*3.;
        c+=mix(vec3(.05,1.,.50),mix(vec3(.45,.25,1.),uNeon,.45),clamp(t*3.4,0.,1.))*cur*(.30+uBeat.w*.34+uBeat.x*.14); } }
    if(uKind==5){ cl*=.5; c+=vec3(.7,.85,.8)*stars(d)*sky*.25; }
    if(uKind==6){ cl=0.; c+=vec3(1.,.96,.92)*stars(d)*sky*1.5; vec2 pc=vec2(az-(uSide*.62),asin(clamp(d.y,-1.,1.))-.47); float R2=uSide*.52, pr=length(pc)/R2; // Planet mit Ring
      vec2 rg=vec2(pc.x*.94+pc.y*.34,(pc.y*.94-pc.x*.34)*4.2)/R2; float rr=length(rg), ringv=smoothstep(1.28,1.34,rr)*smoothstep(2.05,1.98,rr)*(.55+.45*sin(rr*38.)); float front=step(0.,-rg.y);
      vec3 pcz=vec3(pc/R2,sqrt(max(0.,1.-pr*pr))); float lit=smoothstep(-.12,.85,dot(pcz,normalize(vec3(-.75,.45,.35)))); float bands=texture(uNoise,vec2(rg.x*.05,rg.y*.12+.2)).r;
      vec3 pcol=mix(vec3(.55,.10,.10),vec3(1.,.55,.36),bands)*lit*.85+uNeon*.05*pow(pr,6.); vec3 rcol=vec3(1.,.62,.52)*ringv*.34;
      c=mix(c,pcol,smoothstep(1.,.985,pr)*sky); c+=rcol*mix(1.-smoothstep(1.,.985,pr),1.,front)*sky; }
    if(uKind==7) c+=vec3(1.,.22,.03)*cl*(.16+uBeat.w*.10)*smoothstep(.7,.0,el);
    c=mix(c,uFog,uVeil*.97); cl*=1.-uVeil;
    float near=smoothstep(-.02,.10,d.y);
    float core=smoothstep(.0052,.0022,e);
    float halo=.0034/(e+.012)+.0008/(e*e+.004);
    float amp=(.75+uBeat.x*.9)*uSignOn;
    c+=(uKind==7?vec3(1.,.2,.03):uNeon)*cl*(.012+.26*exp(-r*5.2)*amp)+uFog*cl*.9;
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
  const vec3 KD=normalize(vec3(-.62,.42,.38));
  float iso(float v,float t){ float f=abs(fract(v-.5)-.5)/max(fwidth(v),1e-4); return 1.-smoothstep(t*.5,t*1.5,f); }
  void main(){
    if(uMir<0.&&w.y<0.) discard;
    if(uKind==1&&w.y<-.02) discard;
    vec3 N=normalize(n); float dist=length(w-uCam); vec3 V=(uCam-w)/dist;
    vec3 t1=texture(uNoise,w.xz*.19).rgb, t2=texture(uNoise,vec2(w.x+w.z*.6,w.y)*.23).rgb;
    float fd=exp(-dist*.028); vec3 det=mix(t1,t2,smoothstep(.75,.4,N.y))-.5;
    float cl=exp(-dist*.09); vec3 f1=texture(uNoise,w.xz*.83+w.y*.4).gbr-.5, f2=texture(uNoise,w.xz*2.7+w.y).brg-.5;
    float bump=uKind==1?.12:1.; N=normalize(N+(det*(1.3*fd+.25)+(f1*1.5+f2*.9)*cl)*bump);
    float rough=.6+.4*t1.b, wet=smoothstep(3.5,.0,w.y)*.6+.4*uRain;
    float moss=smoothstep(.55,.9,N.y)*(uKind==4?smoothstep(.62,.80,normalize(n).y+t1.g*.22):smoothstep(.45,.7,t1.g));
    if(uKind==3||uKind==2){ float rp=w.x*.5+w.z*1.9+texture(uNoise,w.xz*.02).r*16.; N=normalize(N+vec3(.12,0.,.34)*cos(rp*(uKind==3?3.2:1.7))*exp(-dist*.05)); wet=.12; rough*=.35; }
    if(uKind==4||uKind==6){ wet=uKind==4?.5:0.; if(uKind==6) rough=0.; else rough*=.5; }
    vec3 alb=mix(uRock,uRock2,moss)*(.6+t2.r*.8)*(1.+(f1.r+f2.g)*1.4*cl);
    vec3 c=alb*(uTop*4.+uFog*1.9)*(.35+.65*N.y);
    c+=alb*uKey*pow(max(dot(N,KD),0.),1.15)*mix(1.,.35,uStorm*float(uKind==3));
    if(uKind==2){ vec2 q=w.xz*.11; float k1=texture(uNoise,q+uTime*.008).r, k2=texture(uNoise,q*1.3-uTime*.010).g; c+=uTop*.55*pow(1.-abs(k1-k2),14.)*max(N.y,0.)*(.5+uBeat.x*.9); }
    if(uKind==1){ float pv=step(.04,fract(w.x*.5))*step(.04,fract(w.z*.5)); c*=mix(.55,1.,pv); }
    // Gegenlicht vom Himmelszeichen
    vec3 S=normalize(vec3(0.,.26,1.)); float rim=pow(1.-max(dot(N,V),0.),3.);
    c+=uNeon*(uKind==3||uKind==4?.45:uKind==6?.25:1.)*(max(dot(N,S),0.)*.018+rim*.055*max(0.,N.y*.6+.4))*uSignOn*(1.+uBeat.x);
    c+=vec3(.5,.58,.75)*uFlash*(alb*5.+rim*.12)*max(N.y,0.);
    for(int i=0;i<8;i++){ vec3 L=uL[i].xyz-w; float d2=dot(L,L); L/=sqrt(d2); float at=uL[i].w/(1.+d2*.11);
      vec3 H=normalize(L+V); float sp=pow(max(dot(N,H),0.),mix(18.,70.,wet))*(.4+wet*1.5)*rough;
      c+=uLC[i]*at*(max(dot(N,L),0.)*(min(alb,vec3(uKind==6||uKind==4?.045:.09))*5.+.004)+sp*.5); }
    // Höhenlinien: das Gelände wird erst gezeichnet, dann wird es Fels
    float edge=smoothstep(.0,.25,gr)*smoothstep(1.,.35,gr);
    float dz=w.z-uCam.z, ring=exp(-pow((dz-uPulse.x)*.13,2.))*uPulse.y+exp(-pow((dz-uPulse.z)*.13,2.))*uPulse.w;
    float li=iso(w.y*.85,1.)*exp(-dist*.008);
    c+=uNeon*li*(edge*1.5+ring*.8+uBeat.w*.02)*(uKind==1?.0:1.);
    if(uKind==7){ float hot=smoothstep(2.6,-.2,w.y); c+=vec3(1.,.24,.03)*hot*hot*(.10+.16*uBeat.w)*(.4+t1.r); float vein=smoothstep(.035,.0,abs(t2.r-.5))*smoothstep(9.,0.,w.y); c+=vec3(1.,.25,.03)*vein*(.18+uBeat.x*.6)*exp(-dist*.03); }
    o=vec4(fogged(c,w),1.);
  }`],

  box: [COMMON + TERRAIN_H + `layout(location=0) in vec3 aV; layout(location=1) in vec3 aN;
  layout(location=2) in vec3 iP; layout(location=3) in vec3 iS; layout(location=4) in vec4 iQ;
  out vec3 w; out vec3 n; out vec3 l; flat out vec3 sz; flat out vec4 q; out vec3 ln;
  void main(){
    int m=int(iQ.x+.5); float v=aV.y+.5; vec3 a=aV, base=iP; if(iP.y<-50.) base.y=land(iP.xz)*grown(iP.z)-.7-(m==9||m==12?iS.y*.16+iS.x*.5:m==11?iS.y*.18:0.);
    if(m==9) a.xz*=mix(1.,.06,pow(v,1.4)); if(m==10) a.xz*=mix(1.,.55,v); if(m==11) a.xz*=mix(1.,.5,v); if(m==12) a.xz*=mix(1.,.05,pow(v,.8));
    vec3 p=a*iS; p.y+=iS.y*.5; l=aV*iS; ln=aN; vec3 nn=aN;
    if(m>=5&&m<=8){ float sway=m==5?sin(uTime*.7+iQ.z*40.)*.012*v*v:m==6?sin(uTime*.5+iQ.z*30.)*.05:0.; vec3 rt=normalize(vec3(uRight.x,0.,uRight.z)); p=rt*(aV.x+sway)*iS.x+UP*p.y; nn=-uFwd; }
    else { float c=cos(iQ.w),s=sin(iQ.w); mat2 R=mat2(c,s,-s,c); if(m==9||m==12||m==11) p.x+=v*v*iS.y*(fract(iQ.z*13.)-.5)*.5; p.xz=R*p.xz; nn.xz=R*nn.xz; }
    n=nn; w=base+p; w.y-=(1.-iQ.y)*(iS.y+max(base.y,0.)+.6); sz=iS; q=iQ; gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.);
  }`, COMMON + `in vec3 w; in vec3 n; in vec3 l; flat in vec3 sz; flat in vec4 q; in vec3 ln; out vec4 o;
  const vec3 KD=normalize(vec3(-.62,.42,.38));
  void main(){
    if(uMir<0.&&w.y<0.) discard; vec3 add=vec3(0.), col=vec3(-1.); vec2 u=l.xy/sz.xy; float v=u.y+.5, t=uTime;
    float m=q.x, e=0.; vec3 nc=mix(uNeon,uNeon2,step(.72,q.z)); float px=length(w-uCam)*.0016;
    if(m<.5){ }                                                         // dunkler Körper
    else if(m<1.5){ float ex=min(sz.x*.5-abs(l.x),sz.y*.5-abs(l.y)); float f=step(.5,abs(ln.z)); // Platte mit Neonkante
      e=f*max(smoothstep(.055+px,.02,abs(ex-.10)), smoothstep(.05+px,.015,abs(l.y-(q.z-.5)*sz.y*.7))*step(abs(l.x),sz.x*.5-.1)); }
    else if(m<2.5){ e=1.; }                                             // Leuchtröhre
    else if(m<3.5){ float r=length(l.xy), R=sz.x*.5; if(r>R||r<R-.42||abs(ln.z)<.5) discard; e=smoothstep(.07+px,.02,abs(r-(R-.2))); }
    else if(m<4.5){ float side=step(abs(ln.y),.5); vec2 g=vec2((abs(ln.z)>.5?l.x:l.z)+40.,l.y+sz.y*.5)/vec2(1.15,1.55); vec2 id=floor(g),f=fract(g); // Hochhaus: Fenster tanzen wie ein Equalizer
      float h=h12(id+q.z*77.), band=h12(vec2(id.x,q.z*50.)), lvl=(.22+band*.35)+uBeat.x*.42*step(.5,band)+uBeat.z*.25*step(band,.4)+uBeat.w*.18;
      float on=step(.74,h)*.55+step(v,lvl)*step(.52,h)*1.1; vec2 aa=fwidth(g); float win=smoothstep(.16-aa.x,.16+aa.x,f.x)*smoothstep(.90+aa.x,.90-aa.x,f.x)*smoothstep(.30-aa.y,.30+aa.y,f.y)*smoothstep(.86+aa.y,.86-aa.y,f.y);
      float in2=.35+.65*texture(uNoise,g*.23+q.z*7.).r*smoothstep(.1,.75,f.y); win*=in2*(.45+.75*fract(h*53.)); win=mix(win,.22,clamp(max(aa.x,aa.y)*1.4-.3,0.,1.)); vec3 wc=mix(vec3(1.,.60,.30),h>.88?uNeon2:vec3(.85,.80,1.),step(.6,fract(q.z*17.)));
      wc=mix(wc,uNeon,step(.86,fract(q.z*29.))); add=wc*on*win*side*.42*smoothstep(0.,.3,q.y); col=vec3(.009,.009,.015)+vec3(.02,.02,.03)*(1.-side);
      e=side*step(.80,fract(q.z*11.))*smoothstep(.09+px,.02,abs((abs(ln.z)>.5?sz.x*.5-abs(l.x):sz.z*.5-abs(l.z))-.14)); }
    else if(m<5.5){ float j=texture(uNoise,vec2(v*1.3+q.z*9.,u.x*.35+q.z)).r-.5, k=fract(v*8.+j*.5), wd=v<.09?.022:(1.-v)*.47*(.52+.48*(1.-k))+j*.10*(1.-v); // Tanne
      if(abs(u.x)>wd) discard; col=uRock*.28+uFog*.05*smoothstep(.2,1.,v); }
    else if(m<6.5){ vec2 g=vec2(u.x*2.,u.y*2.); float pu=1.-.14*uBeat.x-.05*sin(t*1.7+q.z*20.); vec2 k=vec2(g.x/(.82*pu),(g.y-.28)/(.62/pu)); float ln2=length(k), hem=.24+.05*cos(g.x*15.); // Qualle
      if(ln2<1.&&g.y>hem) col=nc*(.10+1.15*pow(ln2,5.)+.45*exp(-dot(k,k)*5.)+.30*smoothstep(.10,.0,g.y-hem))*(.7+uBeat.x*.9);
      else { float hit=0.; for(int i=0;i<6;i++){ float xi=(float(i)-2.5)*.235*pu+sin(g.y*5.+t*1.5+float(i)*1.7)*.11*(.3-g.y); hit=max(hit,smoothstep(.030,.012,abs(g.x-xi))); } if(hit<.3||g.y>hem) discard; col=nc*(.55+uBeat.x*.5)*smoothstep(-1.,.2,g.y); } }
    else if(m<7.5){ vec2 k=vec2(u.x*2./.96,(v-.42)/.56); float st=step(abs(u.x),.055+.03*(1.-v)); bool cap=length(k)<1.&&v>.42+.05*cos(u.x*22.)*.4; if(!cap&&(st<.5||v>.5)) discard; // Leuchtpilz
      if(cap){ float spot=smoothstep(.60,.70,texture(uNoise,u*vec2(1.5,.9)+q.z).r); col=nc*(.05+.95*exp(-(v-.42)*9.)+spot*.9)*(.7+uBeat.x*.8)+uRock*.3; } else col=mix(nc*.55,uRock,smoothstep(.45,.0,v))*.7; }
    else if(m<8.5){ float x0=sin(v*7.+t*.8+q.z*30.)*.22*v, wd=.15*(1.-v*.6)*(.65+.35*sin(v*46.)); float dx=abs(u.x-x0); if(dx>wd) discard; col=mix(uRock*.22,uNeon2*.16,smoothstep(.5,1.,dx/wd)*v)+uTop*.10*v+nc*smoothstep(.9,1.,v)*.5*uBeat.x; } // Seetang
    vec3 V0=normalize(uCam-w), NF=normalize(cross(dFdx(w),dFdy(w))); if(dot(NF,V0)<0.) NF=-NF;
    if(m>8.5&&m<9.5){ float fr=pow(1.-max(dot(NF,V0),0.),2.); float grain=texture(uNoise,vec2(l.x+l.z,l.y)*.12+q.z).r; col=mix(uRock*.10,uRock2*uRock2*.55,fr*.8)*(.6+grain)+uKey*uRock*max(dot(NF,KD),0.)*2.2+uNeon2*.045*(.3+grain)*(1.-v)+nc*(.03+.30*uBeat.w)*smoothstep(.42,.0,v)*(.3+fr); e=smoothstep(.016,.0,abs(fract(v*3.+q.z*5.+l.x*.2)-.5))*.10; } // Kristall
    if(m>9.5&&m<10.5){ col=uRock*(uFog*1.6+uKey*max(dot(NF,KD),0.)*.9); e=step(.5,abs(ln.z))*smoothstep(.07+px,.02,abs(l.x))*smoothstep(.10,.14,v)*step(v,.93); }                                // Obelisk
    if(m>10.5&&m<11.5) { float gr=.55+.9*texture(uNoise,l.xy*.35+l.z*.3+q.z).r; NF=normalize(NF+(texture(uNoise,l.xz*.6+l.y*.4+q.z).rgb-.5)*1.1); col=uRock*gr*(uFog*2.2+uTop*1.2+uKey*(max(dot(NF,KD),0.)+.05)); for(int i=0;i<8;i++){ vec3 L=uL[i].xyz-w; float d2=dot(L,L); col+=uLC[i]*uL[i].w/(1.+d2*.2)*uRock*1.2*max(0.,dot(NF,L)/sqrt(d2)); } }                                                                                                        // Fels
    if(m>11.5){ float nz=texture(uNoise,vec2(l.x+l.z,l.y*.6)*.11+q.z*3.).r; col=uRock*.6; add=vec3(1.,.27,.03)*(smoothstep(.045,.0,abs(nz-.5))*smoothstep(.95,.1,v)*(.45+uBeat.x*1.1)*smoothstep(.62,.40,texture(uNoise,l.xy*.05+q.z).g)+smoothstep(.22,.0,v)*.16); } // Lavaspitze
    float born=smoothstep(1.,.55,q.y);
    float fl=.75+.25*step(.25,fract(sin(floor(uTime*11.)+q.z*91.)*437.5)); fl=mix(1.,fl,born);
    float beat=.62+uBeat.x*.75+uBeat.y*.35*step(.5,fract(q.z*7.));
    vec3 V=normalize(uCam-w), N=normalize(n); vec3 c=vec3(.010,.010,.013)*(1.+uFog*20.)*(.5+.5*abs(N.x)); if(col.x>=0.) c=col; c+=add; if(m>4.5&&m<8.5) N=V;
    float rim=pow(1.-abs(dot(N,V)),4.); c+=uNeon*rim*.04*uSignOn*step(m,4.5);
    for(int i=0;i<8;i++){ vec3 L=uL[i].xyz-w; float d2=dot(L,L); c+=uLC[i]*uL[i].w/(1.+d2*.2)*.03*max(0.,dot(N,L)/sqrt(d2)); }
    c+=mix(nc,vec3(1.,.8,.75),.22)*e*2.7*beat*fl;
    o=vec4(fogged(c,w)+nc*e*.35*beat*(1.-uVeil*.7),1.);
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
    if(uKind==7){ vec2 fl=vec2(uTime*.010,-uTime*.035); vec2 wr=texture(uNoise,w.xz*.021+fl*.4).rg-.5; float a=texture(uNoise,w.xz*.030+wr*.30+fl).r, b=texture(uNoise,w.xz*.105+wr*.5+fl*1.6).g; // Lava
      float cr=pow(1.-abs(a*2.-1.),15.)+.40*pow(1.-abs(b*2.-1.),20.); float heat=clamp(cr*.95+smoothstep(.68,.86,a)*.5,0.,1.3)*(.55+uBeat.w*.40+uBeat.x*.30);
      vec3 c=vec3(.012,.008,.008)*(.5+b)+vec3(1.,.13,.010)*heat*1.05+vec3(1.,.50,.10)*pow(min(heat,1.2),4.)*.55; float dz=w.z-uCam.z; c+=vec3(1.,.5,.1)*exp(-pow((dz-uPulse.x)*.3,2.))*uPulse.y*.10; o=vec4(fogged(c,w),1.); return; }
    vec2 f=vec2(0.,uTime*.05);
    vec2 n=(texture(uNoise,w.xz*.045+f*.3).rg-.5)*.5+(texture(uNoise,w.xz*.16-f*.5).gb-.5)*.42+(texture(uNoise,w.xz*vec2(.6,.42)+f).rb-.5)*.2;
    float nearby=exp(-dist*.055), puddle=1., crack=0., snow=0.; n*=.55+uHard*.5;
    if(uKind==1){ n*=.30; puddle=smoothstep(.36,.60,texture(uNoise,w.xz*.055).r+uRain*.22)*.86+.14; }
    if(uKind==5) n*=.6;
    if(uKind==4){ n*=.10; vec2 q=w.xz*.021+texture(uNoise,w.xz*.05).rg*.05; float a=texture(uNoise,q).r,b=texture(uNoise,q*2.3+.4).g; float aw=fwidth(a)*1.2; crack=smoothstep(.006+aw,.0,abs(a-.5))+.35*smoothstep(.006+aw,.0,abs(b-.47))*nearby; snow=smoothstep(.60,.76,texture(uNoise,w.xz*.028+.3).b+uStorm*.12); }
    n+=(drops(w.xz*1.7,1.)+drops(w.xz*2.6+9.,5.))*nearby*.9;
    float dz=w.z-uCam.z, ring=exp(-pow((dz-uPulse.x)*.35,2.))*uPulse.y+exp(-pow((dz-uPulse.z)*.35,2.))*uPulse.w;
    n.y+=ring*.35;
    vec2 off=n*vec2(.045,.12)/(1.+dist*.035); vec3 r=vec3(0.);
    for(int i=0;i<5;i++){ float k=float(i)-2.; r+=texture(uRef,clamp(uv+off+vec2(0.,k*.010*(.4+.6*uRain)),.002,.998)).rgb; } r*=.2;
    vec3 N=normalize(vec3(n.x*.5,1.,n.y*.5)); float fr=.10+.90*pow(1.-max(dot(N,V),0.),2.6);
    vec3 c=vec3(.0012,.0012,.0017)+uFog*.02+r*fr*.95*puddle;
    if(uKind==1){ float cx=w.x-river(w.z); float mark=smoothstep(.09,.05,abs(cx))*step(.45,fract(w.z*.22)); c+=vec3(.007,.007,.010)*(1.-puddle)+vec3(.05,.045,.05)*mark; }
    if(uKind==4){ c=mix(c,c*.55+vec3(.006,.022,.034),.8)+r*fr*.25+mix(vec3(.20,.42,.55),uNeon,uBeat.x*.6)*crack*.22; c=mix(c,uRock2*(uFog*1.5+uKey*.5),snow*.85); }
    for(int i=0;i<8;i++){ vec3 L=uL[i].xyz-w; float d2=dot(L,L); vec3 H=normalize(L/sqrt(d2)+V); c+=uLC[i]*uL[i].w*pow(max(dot(N,H),0.),90.)*.5/(1.+d2*.02); }
    c+=uNeon*ring*.05*exp(-dist*.02);
    o=vec4(fogged(c,w),1.);
  }`],

  rain: [COMMON + `out float a; out vec2 u; out vec3 c; flat out float dotty; uniform float uWind; uniform int uPart;
  void main(){ float id=float(gl_InstanceID), t=uTime; vec3 h=vec3(h12(vec2(id,1.7)),h12(vec2(id,5.1)),h12(vec2(id,9.3)));
    vec3 B=vec3(34.,17.,44.), dir=UP, p=h*B; float len=0., size=.03, sp=1.+h.x*.35; dotty=1.; a=1.;
    if(uPart==0){ dotty=0.; p.y-=t*24.*sp; dir=normalize(vec3(uWind,-1.,uWind*.2)); len=.55+uHard*.5; size=.008; }
    if(uPart==1){ p.y-=t*1.5*sp; p.x+=sin(t*.8+h.z*40.)*.7+t*uWind*9.; p.z+=cos(t*.6+h.x*40.)*.6; size=.022+.022*h.x; }
    if(uPart==2){ p.y+=t*(1.6+h.x*2.6); p.x+=sin(t*1.3+h.z*50.)*1.1; size=.016+.020*h.y; a=max(.08,.45+.55*sin(t*9.+h.z*90.)); }
    if(uPart==3){ p.y+=t*(.25+h.x*.8); p.x+=sin(t*.6+h.z*30.)*.5; size=.012+.026*h.y*h.y; }
    if(uPart==4){ dotty=0.; p.y=p.y*h.x; p.x+=t*(11.+uHard*9.)*sp; dir=normalize(vec3(1.,-.03+.06*sin(t+h.z*9.),.12)); len=.7+h.y*.8; size=.010; }
    if(uPart==5){ p.y=.3+h.y*4.5+sin(t*.7+h.x*60.)*.5; p.x+=sin(t*.4+h.z*70.)*1.6; p.z+=cos(t*.35+h.x*50.)*1.6; size=.035; a=pow(max(0.,sin(t*(.6+h.x)+h.z*40.)),3.)*2.6; }
    if(uPart==6){ p+=vec3(sin(t*.1+h.z*9.),t*.05,0.); size=.010+.010*h.x; a=.7; }
    p.xz=mod(p.xz-uCam.xz,B.xz)-vec2(B.x*.5,0.); p.xz+=uCam.xz; if(uPart!=5) p.y=mod(p.y,B.y); if(uPart==0) p.x+=(8.-p.y)*uWind;
    u=vec2(gl_VertexID&1,gl_VertexID>>1); float d=length(p-uCam); vec3 w;
    if(dotty<.5){ vec3 side=normalize(cross(dir,p-uCam)); w=p+dir*u.y*len*sp+side*(u.x-.5)*(size+d*.0011); }
    else { float s=size+d*.0016; w=p+(uRight*(u.x-.5)+UP*(u.y-.5))*s*2.4; }
    a*=smoothstep(.8,3.,d)*smoothstep(44.,18.,d)*(1.-uVeil*.8);
    c=uPart==0?uFog*1.6+vec3(.030,.033,.040)+uFlash*.5+uNeon*.035*uSignOn:uPart==1?vec3(.20,.24,.30)+uKey*.3:uPart==2?vec3(1.6,.42,.06)*(1.+uBeat.x):uPart==3?uTop*1.4+uNeon2*.10:uPart==4?uFog*.42+uKey*.045:uPart==5?uNeon2*1.1*(1.+uBeat.y):vec3(.14,.13,.14);
    for(int i=0;i<8;i++){ vec3 L=uL[i].xyz-w; c+=uLC[i]*uL[i].w*.30/(1.+dot(L,L)*.22); }
    gl_Position=uVP*vec4(w,1.); }`,
  COMMON + `in float a; in vec2 u; in vec3 c; flat in float dotty; out vec4 o; void main(){ vec2 q=u*2.-1.; float s=dotty>.5?pow(max(0.,1.-dot(q,q)),2.)*1.4:max(0.,1.-abs(q.x))*max(0.,sin(clamp(u.y,0.,1.)*3.1416))*1.5; o=vec4(c*a*s,0.); }`],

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
const IDLE = { fog: [.024, .017, .022], top: [.002, .002, .005], neon: [1, .05, .08], neon2: [1, .3, .2], shape: [1, 26, 0, 1], sign: 0,
  rock: WORLDS.regen.rock, rock2: WORLDS.regen.rock2, key: [0, 0, 0], fogK: [WORLDS.regen.fogK] };
const LERP = ['fog', 'top', 'neon', 'neon2', 'rock', 'rock2', 'key', 'fogK'];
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
    this.beat = [0, 0, 0, 0]; this.pulse = [-50, 0, -50, 0]; this.flash = 0; this.flashAt = []; this.rain = .45; this.rainTo = .45; this.hard = .3; this.hardTo = .3; this.dark = .5; this.speed = 1.1; this.world = WORLDS.regen; this.id = 'regen'; this.veil = 0; this.rows = new Map();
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
    this.boxData = new Float32Array(1600 * 10); this.boxBuf = this.buffer(this.boxData.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
    for (const [l, n, o] of [[2, 3, 0], [3, 3, 12], [4, 4, 24]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(l, 1); }
    this.glowVAO = gl.createVertexArray(); gl.bindVertexArray(this.glowVAO); this.glowData = new Float32Array(400 * 8); this.glowBuf = this.buffer(this.glowData.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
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
  set(st, { fresh = false } = {}) {                              // neuer Zustand; andere Welt oder neuer Beat: Land versinkt und steigt neu auf
    const g = GENRES[st.genre]; if (!g) return; const wo = WORLDS[st.world], own = st.world === 'regen' ? g.look : wo, d = (st.dark - .5) * 1.1;
    this.rainTo = st.rain; this.hardTo = st.hard; this.signTo = 1; this.speedTo = 1.6 + st.bpm / 90 + st.hard * 1.6;
    const to = { ...wo, ...own, fogK: [wo.fogK], fog: own.fog.map(c => c * Math.max(.3, 1 - d)) };
    if (fresh || st.world !== this.id) {
      this.id = st.world; const s = hash(st.seed + st.world);
      this.sink = true; this.sinkAt = this.t; this.frontTo = 0; this.pending = { to, wo, things: own.things, sign: g.look.sign, seed: [s % 997 / 7, s % 983 / 11] };
    } else if (this.sink) this.pending.to = to; else this.to = to;
  }
  full() { this.frontTo = FAR + 70; }
  pause() { this.speedTo = .7; this.signTo = .4; }
  hit(k, v) {
    if (k === 'kick') { this.beat[0] = 1; this.ring(v); }
    if (k === 'snare') this.beat[1] = v; if (k === 'hat') this.beat[2] = v; if (k === 'bass') this.beat[3] = v;
    if (k === 'impact') { this.beat[0] = 1.5; this.shake = this.calm ? 0 : 1; this.full(); this.ring(1.6); if (this.rain > .5) this.lightning(.7); }
    if (k === 'bar') this.bar = v;
  }
  ring(v) { this.pulse[2] = this.pulse[0]; this.pulse[3] = this.pulse[1]; this.pulse[0] = 2; this.pulse[1] = v; }
  lightning(v = 1) { if (this.calm || !this.world.storm || this.sink || this.t - (this.lastFlash ?? -9) < 3) return false; this.lastFlash = this.t; this.flashAt = [[this.t, v], [this.t + .42, v * .6]]; return true; }

  thing(k, w) {
    const h = hash(w.h + ':' + (k % 7)), r = rng(h), list = this.things || ['mast', 'strand', 'slab', 'ring'], kind = list[w.h % list.length];
    const LAND = -99, z = k * GAP + r() * 5, cx = river(z), side = r() < .5 ? -1 : 1, x = cx + side * (4 + r() * 5.5), tall = 3 + Math.min(w.len, 14) * .75, c = r(), B = [], G = [], y0 = -.6;
    const box = (x, y, z, sx, sy, sz, m, yaw = 0) => B.push([x, y, z, sx, sy, sz, m, c, yaw]), glow = (x, y, z, r, a) => G.push([x, y, z, r, a]); let L;
    if (kind === 'mast') { box(x, y0, z, .16, tall + 3, .16, 0); box(x, tall + 2.4, z, .3, .3, .3, 2); box(x, tall * .55, z, .22, .7, .22, 2); glow(x, tall + 2.5, z, 3.6, 1); L = [x, tall + 2.5, z, 9]; }
    if (kind === 'strand') { box(x, y0, z, .06, 80, .06, 2); box(x, y0, z, 1.5, .75, 1.5, 0, r() * 3); glow(x, .5, z, 3.2, .8); glow(x, 9, z, 4, .25); L = [x, 2.2, z, 8]; }
    if (kind === 'slab') { const yaw = side * (.25 + r() * .5); box(x + side * 1.5, y0, z, 2 + r() * 1.8, tall + 2, .8, 1, yaw); glow(x + side * 1.5, tall * .5, z - .6, 4, .35); L = [x, tall * .5, z - 1.5, 7]; }
    if (kind === 'ring') { const s = 5 + tall * .55; box(cx, -s * .28, z, s, s, .3, 3); glow(cx, s * .22, z, s * .8, .18); L = [cx, s * .7, z, 8]; }
    if (kind === 'gate') { const w2 = 3.6 + r() * 1.5, H = tall * .7 + 2.4; for (const s of [-1, 1]) { box(cx + s * w2, y0, z, .5, H + .6, .5, 0); box(cx + s * (w2 - .29), y0, z - .1, .06, H, .06, 2); } box(cx, H, z, w2 * 2 + 1.6, .5, .6, 0); box(cx, H - .1, z - .1, w2 * 2 - .5, .06, .06, 2); glow(cx, H, z, 4.5, .4); L = [cx, H - .6, z, 9]; }
    if (kind === 'lamp') { const H = tall * .4 + 4.5; box(x, y0, z, .14, H + .6, .14, 0); box(x - side * .8, H, z, 1.8, .1, .12, 0); box(x - side * 1.45, H - .1, z, .7, .08, .2, 2); glow(x - side * 1.45, H - .15, z, 3.4, 1); L = [x - side * 1.45, H - .4, z, 10]; }
    if (kind === 'sign') { const H = 4.6 + r() * 2.4, w2 = 1.6 + r() * 1.6, px = cx + side * (5.2 - w2 * .2); box(cx + side * 6.1, y0, z, .16, H + 2.2, .16, 0); box(px, H, z, w2 * 2, 1.5, .16, 1); for (let i = 0; i < 3; i++) box(px + (r() - .5) * w2 * .5, H + .36 + i * .32, z - .12, w2 * (.5 + r() * .9), .09, .04, 2); glow(px, H + .7, z - .3, 4.2, .55); L = [px, H, z - 1, 10]; }
    if (kind === 'jelly') { const s = 2 + tall * .30, y = 2.6 + r() * 3.5; box(x, y - s * .7, z, s, s * 1.5, .1, 6); glow(x, y + s * .3, z, s * 1.7, .38); L = [x, y, z, 9]; }
    if (kind === 'coral') { for (let i = 0; i < 5; i++) box(x + (r() - .5) * 2.4, LAND, z + (r() - .5) * 2, .35 + r() * .4, 1.4 + r() * tall * .28, .35, 9, r() * 6); glow(x, 1.2, z, 2.8, .5); L = [x, 1.6, z, 7]; }
    if (kind === 'obelisk') { box(x + side * 2, LAND, z, 1.5, tall + 3.5, 1.5, 10, side * r() * .4); glow(x + side * 2, tall * .6, z - 1, 3.6, .30); L = [x + side * 1.2, tall * .5, z - 2, 8]; }
    if (kind === 'crystal') { for (let i = 0; i < 4; i++) box(x + side * 2 + (r() - .5) * 3.4, LAND, z + (r() - .5) * 2.5, .8 + r() * 1.1, (i ? .45 + r() * .4 : 1) * tall, .8 + r() * .8, 9, r() * 6); glow(x + side * 2, 1.4, z, 4, .40); L = [x + side, 1.6, z - 1, 9]; }
    if (kind === 'mushroom') { for (let i = 0; i < 3; i++) { const s = (i ? .4 + r() * .35 : 1) * tall * .55, mx = x + side + (r() - .5) * 3.5 * i; box(mx, LAND, z + (r() - .5) * 2, s, s * 1.15 + .6, .1, 7); glow(mx, s * .55, z, s * .8, .34); } L = [x + side, tall * .28, z - .6, 8]; }
    if (kind === 'spike') { for (let i = 0; i < 3; i++) box(x + side * 2.5 + (r() - .5) * 4, LAND, z + (r() - .5) * 3, 1.2 + r() * 1.4, (i ? .5 + r() * .3 : 1) * (tall + 2.5), 1.2 + r(), 12, r() * 6); glow(x + side * 2, .8, z, 4, .35); L = [x + side, 1, z - 1, 9]; }
    return { B, G, L, c, grow: 0, z, bob: kind === 'jelly' ? .5 : 0 };
  }
  // Kulisse: füllt die Welt neben dem Weg, unabhängig von den Wörtern
  scenery(k) {
    const id = this.world.kind, r = rng(hash(`${this.seed[0]}|${id}|${k}`)), B = [], G = [], S = this.step(), z = k * S, cx = river(z), LAND = -99; let bob = 0;
    const box = (x, y, sx, sy, sz, m, dz = 0) => B.push([x, y, z + dz, sx, sy, sz, m, r(), m === 4 ? 0 : r() * 6]);
    for (const s of [-1, 1]) {
      if (id === 1) { const w = 7 + r() * 5, h = 10 + r() ** 2 * 38; box(cx + s * (8.4 + w / 2 + r() * 1.2), -.3, w, h, 7.4, 4); box(cx + s * (25 + r() * 16), -.3, 9 + r() * 7, 24 + r() * 52, 8.4, 4);
        if (r() < .4) G.push([cx + s * (8.4 + w / 2), h + .6, z, 3.4, .8]); }
      if (id === 2) { for (let i = 0; i < 2; i++) box(cx + s * (4.5 + r() * 17), LAND, 1.6 + r() * 1.8, 4 + r() * 9, .1, 8, r() * 3); if (r() < .30) { const q = .9 + r() * 1.6, x = cx + s * (4 + r() * 20), y = 4 + r() * 9; box(x, y, q, q * 1.5, .1, 6); G.push([x, y + q, z, q * 1.6, .22]); bob = .7; } if (r() < .25) box(cx + s * (6 + r() * 12), LAND, 1.5 + r() * 2.5, 1 + r() * 1.6, 1.5 + r() * 2, 11); }
      if (id === 3) { if (r() < .5) box(cx + s * (15 + r() * 34), LAND, 2 + r() * 2.2, 8 + r() * 20, 2 + r() * 2, 10); if (r() < .4) box(cx + s * (8 + r() * 14), LAND, 1.5 + r() * 3, 1.3 + r() * 2, 1.5 + r() * 2, 11); }
      if (id === 4) for (let i = 0; i < 2; i++) box(cx + s * (7.5 + r() * 15), LAND, 1 + r() * 2.4, 3 + r() ** 2 * 13, 1 + r() * 2.2, 9);
      if (id === 5) for (const [a, b, h] of [[6.2, 5, 8], [12, 11, 11], [24, 26, 14]]) { const H = h + r() * 9; box(cx + s * (a + r() * b), LAND, H * .46, H, .1, 5, r() * 3); }
      if (id === 6) for (let i = 0; i < 2; i++) if (r() < .7) box(cx + s * (4 + r() ** 1.5 * 34), LAND, .7 + r() * 2.6, 1 + r() * 1.7, .7 + r() * 2.4, 11);
      if (id === 7) for (let i = 0; i < 2; i++) box(cx + s * (7.5 + r() * 14), LAND, 1.4 + r() * 2.6, 4 + r() ** 2 * 14, 1.4 + r() * 2.6, 12);
    }
    return { B, G, z, bob };
  }
  step() { return [0, 8.6, 4.2, 15, 6.5, 4, 8, 6][this.world.kind]; }

  frame(dt) {
    dt = Math.min(dt, .1); this.t += dt; const t = this.t, E = (a, b, s) => a + (b - a) * (1 - Math.exp(-dt / s));
    this.beat = this.beat.map((v, i) => v * Math.exp(-dt / [.16, .13, .06, .4][i])); this.shake *= Math.exp(-dt / .25);
    for (const i of [0, 2]) { this.pulse[i] += dt * 46; this.pulse[i + 1] *= Math.exp(-dt / .9); }
    this.flash = 0; for (const [a, v] of this.flashAt) if (t > a) this.flash += v * Math.exp(-(t - a) / .13); this.flash = Math.min(1, this.flash);
    this.speed = E(this.speed, this.calm ? .5 : this.speedTo ?? 1.1, 1.5); this.z += this.speed * dt; this.rain = E(this.rain, this.rainTo, 1.2); this.hard = E(this.hard, this.hardTo, 1); this.signOn = E(this.signOn, this.sink ? .1 : this.signTo, this.sink ? .2 : .9);
    for (const k of LERP) this.look[k] = this.look[k].map((v, i) => E(v, this.to[k][i], .9));
    this.front = E(this.front, this.frontTo, this.sink ? .22 : 1.1); this.veil = E(this.veil, this.sink ? 1.04 : 0, this.sink ? .16 : .75);
    if (this.sink && this.front < 9 && this.veil > .985) {           // alles im Nebel: jetzt wird die Welt getauscht
      this.sink = false; this.seed = this.pending.seed; this.world = this.pending.wo; this.things = this.pending.things; this.to = this.pending.to; for (const k of LERP) this.look[k] = [...this.to[k]]; this.look.shape = this.to.shape; this.look.sign = this.pending.sign; this.slots.clear(); this.rows.clear(); this.front = 6; this.frontTo = 120;
      const f = Math.ceil((this.z + 14) / GAP); for (let k = f; k < f + 11 && this.words.length; k++) { const o = this.thing(k, this.words[(k - f) % this.words.length]); o.wait = t + .2 + (k - f) * .24; this.slots.set(k, o); }
    }
    const lastK = Math.floor((this.z + 140) / GAP); if (!this.sink && this.words.length && this.frontTo > 90 && !this.slots.has(lastK)) { const o = this.thing(lastK, this.words[lastK % this.words.length]); o.grow = .999; this.slots.set(lastK, o); }
    for (const [k, o] of this.slots) { if (o.z < this.z - 6) { this.slots.delete(k); continue; } o.grow = this.sink ? Math.max(0, o.grow - dt * 1.6) : t > (o.wait || 0) ? Math.min(1, o.grow + dt * (.35 + (1 - o.grow) * 1.5)) : 0; }
    const T = this.text; if (T.until && t > T.until) T.to = 0; T.on = E(T.on, T.to, T.to ? .10 : .5); if (T.to && T.on < .9 && !this.calm && Math.sin(t * 61) > .55) T.now = T.on * .25; else T.now = T.on;
    this.resize(); this.draw();
    if (!this.fixed) { this.ms.push(dt * 1000); if (this.ms.length > 50) { const s = this.ms.sort((a, b) => a - b)[25]; this.ms = []; if (s > 25 && this.scale > .5) this.scale = Math.max(.5, this.scale * .82); } }
  }

  draw() {
    const gl = this.gl, { w, h } = this.main, t = this.t, asp = w / h, tan = Math.tan((asp < .8 ? 68 : 54) * Math.PI / 360), Z = this.z;
    const sh = this.shake * .12, cam = [river(Z) * .92 + Math.sin(t * .23) * .3 + Math.sin(t * 47) * sh, [1.75, 1.75, 3.1, 2.9, 1.75, 1.75, 2.6, 2.2][this.world.kind] + Math.sin(t * .31) * .14 + Math.sin(t * 53) * sh, Z], look = [river(Z + 26) * .8 + cam[0] * .2, cam[1] + (asp < .8 ? 1.4 : 2.1), Z + 26];
    const f = norm(look.map((v, i) => v - cam[i])), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), n = .15, fa = 420;
    const V = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, cam), -dot(u, cam), dot(f, cam), 1]);
    const VP = mul(new Float32Array([1 / (tan * asp), 0, 0, 0, 0, 1 / tan, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]), V);

    let nb = 0, ng = 0; const L = this.look, lights = [], wo = this.world, dry = wo.surface === 4;
    const S = this.step(); if (S) { const a = Math.floor((Z - 4) / S), b = Math.floor((Z + (wo.kind === 5 ? 110 : 158)) / S); for (const k of this.rows.keys()) if (k < a) this.rows.delete(k);
      for (let k = b; k >= a; k--) { let o = this.rows.get(k); if (!o) this.rows.set(k, o = this.scenery(k)); const g = clamp((this.front - (o.z - Z)) / 34), e = 1 - (1 - g) ** 3; if (g <= 0) continue; const y = o.bob ? Math.sin(t * .6 + k) * o.bob : 0;
        for (const b of o.B) if (nb < 1300) this.boxData.set([b[0], b[1] + (b[1] > 0 ? y : 0), b[2], b[3], b[4], b[5], b[6], e, b[7], b[8]], nb++ * 10); for (const q of o.G) if (ng < 330) this.glowData.set([q[0], q[1] + y, q[2], q[3], ...(wo.kind === 2 && k % 3 ? L.neon2 : L.neon), q[4] * e], ng++ * 8); } }
    for (const o of this.slots.values()) { if (o.grow <= 0) continue; const e = 1 - (1 - o.grow) ** 3, col = o.c > .72 ? L.neon2 : L.neon;
      const y = o.bob ? Math.sin(t * .8 + o.z) * o.bob : 0;
      for (const b of o.B) if (nb < 1600) this.boxData.set([b[0], b[1] + y, b[2], b[3], b[4], b[5], b[6], e, b[7], b[8]], nb++ * 10);
      for (const g of o.G) if (ng < 399) this.glowData.set([g[0], g[1] + y - (1 - e) * 12, g[2], g[3], ...col, g[4] * e], ng++ * 8);
      lights.push([o.L[0], o.L[1] - (1 - e) * 12, o.L[2], o.L[3] * e * (.6 + this.beat[0] * .6), col]); }
    lights.sort((a, b) => a[2] - b[2]); const lp = new Float32Array(32), lc = new Float32Array(24); for (let i = 0; i < 8; i++) if (lights[i]) { lp.set(lights[i].slice(0, 4), i * 4); lc.set(lights[i][4], i * 3); }
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.boxBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.boxData, 0, nb * 10); gl.bindBuffer(gl.ARRAY_BUFFER, this.glowBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.glowData, 0, ng * 8);

    const lift = cam[1] - 1.75, D = 15, tw = 2 * D * tan * asp, size = Math.min(2.5, tw * .9 / (this.textW / 256)), tz = Z + D, tp = [cam[0] + f[0] * D, (asp < .8 ? 3.1 : 2.7) + lift, tz, size];
    const use = (name, W, H, mir) => { const p = this.prog[name], s = p.u; gl.useProgram(p.p); const v = (k, fn, ...a) => s[k] && gl[fn](s[k], ...a);
      v('uVP', 'uniformMatrix4fv', false, VP); v('uCam', 'uniform3fv', cam); v('uFwd', 'uniform3fv', f); v('uRight', 'uniform3fv', r); for (const [k, c] of [['uFog', 'fog'], ['uTop', 'top'], ['uNeon', 'neon'], ['uNeon2', 'neon2']]) v(k, 'uniform3fv', L[c]);
      v('uKind', 'uniform1i', wo.kind); v('uRock', 'uniform3fv', L.rock); v('uRock2', 'uniform3fv', L.rock2); v('uKey', 'uniform3fv', L.key); v('uFogK', 'uniform1f', L.fogK[0]); v('uVeil', 'uniform1f', Math.min(1, this.veil)); v('uStorm', 'uniform1f', this.rain); v('uSide', 'uniform1f', asp < .8 ? .30 : .52);
      v('uShape', 'uniform4fv', L.shape); v('uBeat', 'uniform4fv', this.beat); v('uPulse', 'uniform4fv', this.pulse); v('uL', 'uniform4fv', lp); v('uLC', 'uniform3fv', lc); v('uSeed', 'uniform2fv', this.seed); v('uRes', 'uniform2f', W, H);
      v('uTime', 'uniform1f', t % 3600); v('uFront', 'uniform1f', this.front); v('uRain', 'uniform1f', wo.part ? 0 : this.rain); v('uMir', 'uniform1f', mir); v('uFlash', 'uniform1f', this.flash); v('uSign', 'uniform1f', L.sign); v('uSignOn', 'uniform1f', this.signOn); v('uTan', 'uniform1f', tan); v('uHard', 'uniform1f', this.hard); v('uLift', 'uniform1f', asp < .8 ? .385 : .305);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noiseTex); v('uNoise', 'uniform1i', 0); return v; };

    const scene = (W, H, mir) => {
      gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vao0); use('sky', W, H, mir); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      if (this.front > .5 || dry) { use('land', W, H, mir)('uRow', 'uniform1f', Math.floor(Z / this.dz) * this.dz); gl.bindVertexArray(this.landVAO); gl.drawElements(gl.TRIANGLES, this.landN, gl.UNSIGNED_INT, 0); }
      if (nb) { use('box', W, H, mir); gl.bindVertexArray(this.boxVAO); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, nb); }
    };
    const lightsOn = (W, H, mir) => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      if (ng) { use('glow', W, H, mir); gl.bindVertexArray(this.glowVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ng); }
      if (this.text.on > .01) { const v = use('text', W, H, mir); gl.disable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.textTex); v('uTex', 'uniform1i', 1); v('uT', 'uniform4fv', tp); v('uOn', 'uniform1f', this.text.now); gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.DEPTH_TEST); }
      gl.depthMask(true); gl.disable(gl.BLEND); };

    if (wo.surface < 3) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.ref.fb); scene(this.ref.w, this.ref.h, -1); lightsOn(this.ref.w, this.ref.h, -1); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.ms || this.main.fb); scene(w, h, 1);
    if (!dry) { const v = use('water', w, h, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.ref.tex); v('uRef', 'uniform1i', 1); gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    lightsOn(w, h, 1);
    if (this.rain > .02) { gl.enable(gl.BLEND); gl.depthMask(false); const v = use('rain', w, h, 1); v('uPart', 'uniform1i', wo.part); v('uWind', 'uniform1f', .05 + this.hard * .3 + Math.sin(t * .17) * .06); gl.bindVertexArray(this.vao0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.floor((.12 + this.rain * .88) * [3400, 2400, 1000, 1500, 2600, 420, 260][wo.part])); gl.depthMask(true); gl.disable(gl.BLEND); }
    if (this.main.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.main.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.main.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }

    // Leuchten: verkleinern, weichzeichnen, wieder zusammensetzen
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vao0); gl.activeTexture(gl.TEXTURE0); const M = this.mips; let src = this.main;
    { const { p, u: q } = this.prog.down; gl.useProgram(p); gl.uniform1i(q.uA, 0); M.forEach((m, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, m.fb); gl.viewport(0, 0, m.w, m.h); gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform2f(q.uPx, .5 / src.w * 2, .5 / src.h * 2); gl.uniform1f(q.uFirst, i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); src = m; }); }
    { const { p, u: q } = this.prog.up; gl.useProgram(p); gl.uniform1i(q.uA, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = M.length - 1; i > 0; i--) { const d = M[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); gl.viewport(0, 0, d.w, d.h); gl.bindTexture(gl.TEXTURE_2D, M[i].tex); gl.uniform2f(q.uPx, 1 / M[i].w, 1 / M[i].h); gl.uniform1f(q.uK, .62); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND); }
    { const { p, u: q } = this.prog.post; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.uniform1i(q.uA, 0); gl.uniform1i(q.uB, 1); gl.uniform1f(q.uTime, t % 60); gl.uniform1f(q.uKick, this.calm ? 0 : this.beat[0]); gl.uniform2f(q.uRes, w, h); gl.bindTexture(gl.TEXTURE_2D, this.main.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, M[0].tex); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  }
}
