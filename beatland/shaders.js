// Alle Shader (WebGL 2). Reihenfolge: Gelände ausrechnen, Himmel, Land, Wasser, Gras, Dinge, Wetter, Nachbearbeitung.
export const MX = 400, MZ = 800;                                        // Größe der Karte in Metern; in z läuft sie im Kreis
const K1 = 2 * Math.PI * 2 / MZ, K2 = 2 * Math.PI * 6 / MZ;
const NUM = `const float MX=${MX}.,MZ=${MZ}.; float path(float z){ return 8.*sin(z*${K1.toFixed(9)})+3.5*sin(z*${K2.toFixed(9)}+1.3); }`;
export const path = z => 8 * Math.sin(z * K1) + 3.5 * Math.sin(z * K2 + 1.3);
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

// Feines Raster mit gleichbleibender Strichstärke, nur in Farbprogrammen möglich
const WIRES = `float wires(vec2 p){ vec2 f=fwidth(p), g=abs(fract(p-.5)-.5)/max(f,1e-4); return (1.-smoothstep(.3,1.3,min(g.x,g.y)))*smoothstep(.45,.12,max(f.x,f.y)); }
`;
export const COMMON = HEAD + NUM + HASH + `
uniform mat4 uVP,uObj; uniform vec3 uCam,uFwd,uRight,uSun,uSunC,uHor,uTop,uAmb,uLow,uFlat,uSteep,uHigh,uWater,uTip,uRed,uFill,uLC[4];
uniform vec4 uL[4],uBeat,uWin,uStar; uniform vec2 uSnow,uMist,uGrass,uRes,uScan,uRoad;
uniform float uPulse,uAir,uTime,uFront,uMir,uFogK,uCloud,uRank,uAurora,uTan,uRain,uStorm,uFlash,uFoam,uAsp,uDry,uSwell,uWave,uIn,uFloor,uNear; uniform int uKind,uSurf;
uniform vec4 uGen; uniform vec3 uLine; uniform vec2 uClip,uRise,uGrow;
uniform sampler2D uNoise,uMap;
const mat2 M2=mat2(.8,.6,-.6,.8);
vec4 tn(vec2 p){ return texture(uNoise,p); }
vec2 muv(vec2 p){ return vec2(p.x/MX+.5,p.y/MZ); }
// Entstehen: uGen = Linien, Flächen, Wasser, Luft des Teils, der gerade gezeichnet wird, jeweils 0 bis 1. uPulse: sein Sound hat gerade geschlagen. Es beginnt bei der Kamera und läuft nach hinten, mit unregelmäßigem Rand.
float rk(float d){ return clamp(log2(max(d,1.5)/1.5)/uRank,0.,1.); }
float gph(float g, vec3 w){ return g>=1.?1.:g<=0.?0.:clamp((g*1.42-rk(length(w-uCam))*.88-tn(vec2(w.x+w.y*.7,w.z-w.y*.4)*.045).r*.30)/mix(.42,.11,uGrow.x),0.,1.); }
float GL=0., GF=1.;                                                            // GL: liegt hier eine Linie?  GF: wie weit ist die Fläche schon da
float grown(float z){ float t=clamp((uFront-(z-uCam.z))/70.,0.,1.); return t*t*(3.-2.*t); }
// uRise: Ohne Berge bleibt alles, was höher liegt als x, flach (y: wie flach). uGrow: x wächst hier gerade etwas, y ist überhaupt schon etwas da
float ground(vec2 p){ float h=textureLod(uMap,muv(p),0.).x; if(h<=0.) return h; h*=grown(p.y); return h>uRise.x?uRise.x+(h-uRise.x)*uRise.y:h; }
float cloudShade(vec2 p){ return mix(1.,.34+.66*smoothstep(.36,.62,tn(p*.0021+vec2(uTime*.0016,uTime*.0007)).r),smoothstep(.1,.35,uCloud)); }
vec3 hazeCol(vec3 v){ float s=max(dot(v,uSun),0.); vec3 c=uHor+uSunC*(pow(s,5.)*.10+pow(s,40.)*.16)*(uKind==12?0.:1.);
  if(uKind==11) c=mix(uHor,uTop,smoothstep(-.15,.85,v.y)*.8); return c+uFlash*vec3(.10,.11,.13); }
// Luft: feiner Dunst über die Entfernung und Nebel, der in den Tälern liegt
vec3 air(vec3 c, vec3 w){
  vec3 v=w-uCam; float d=length(v); v/=max(d,.001); float k=uMist.y*v.y, e=clamp(d*k,-18.,18.);
  float I=abs(k)<1e-4?d:(1.-exp(-e))/k; float bank=tn(w.xz*.0045+vec2(uTime*.0022,uTime*.0010)).r;
  float f=uFogK*(1.+uRain*.5)*d+uMist.x*exp(-uMist.y*max(uCam.y,0.))*I*(.35+1.5*smoothstep(.30,.78,bank));
  c=mix(c*(1.+uPulse)+uLine*uPulse*.05,hazeCol(v),1.-exp(-f)); if(uGen.y>=1.) return c;
  float L=gph(uGen.x,w), F=gph(uGen.y,w), E=L*(1.-L)*4., q=F*(1.-F)*4.; GF=F; vec3 net=mix(vec3(.0028,.0034,.0045),hazeCol(v),uGrow.y)+((uLine*mix(1.,.35,uGen.y)+uRed*E*1.3)*GL*L*exp(-d*.0035)+uRed*E*.012)*mix(.16,1.,uGrow.x);
  return mix(net,c,F)+(uLine*.35+uRed*.10)*q*.22*uGrow.x; }
vec3 air0(vec3 c, vec3 w){ vec3 v=w-uCam; float d=length(v); v/=max(d,.001); float k=uMist.y*v.y, e=clamp(d*k,-18.,18.), I=abs(k)<1e-4?d:(1.-exp(-e))/k, bank=tn(w.xz*.0045+vec2(uTime*.0022,uTime*.0010)).r, f=uFogK*(1.+uRain*.5)*d+uMist.x*exp(-uMist.y*max(uCam.y,0.))*I*(.35+1.5*smoothstep(.30,.78,bank)); return mix(c*(1.+uPulse),hazeCol(v),1.-exp(-f)); }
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
  if(uStar.w>0.){ vec3 a=normalize(cross(uStar.xyz,vec3(0.,1.,0.))), b=cross(a,uStar.xyz), e=d-uStar.xyz; vec2 q=vec2(dot(e,a),dot(e,b)), t=normalize(vec2(.86,-.42)); float s0=uStar.w*.42, u=s0-dot(q,t), v=abs(dot(q,vec2(-t.y,t.x))); c+=vec3(.9,.95,1.)*smoothstep(.0016,.0,v)*step(0.,u)*exp(-u*17.)*sin(uStar.w*3.1416)*1.6; } // Sternschnuppe
  if(uAurora>0.) for(int i=0;i<2;i++){ float fi=float(i), az=atan(d.x,d.z), x=az*(1.1+fi*.3)+fi*2.1, base=.26+fi*.13+.07*sin(x*2.1+uTime*.035+fi)+.035*sin(x*4.7-uTime*.05); // Polarlicht
    float fold=tn(vec2(x*.55+uTime*.0045,fi*.31)).r, t=d.y-base, cur=smoothstep(0.,.05,t)*exp(-max(t,0.)*(5.5-fi))*pow(fold,2.)*2.2; c+=mix(vec3(.05,.46,.30),vec3(.20,.16,.42),clamp(t*3.2,0.,1.))*cur*uAurora*(.30+uSwell*.12); }
  return c; }
vec3 lamps(vec3 w, vec3 N){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec3 L=uL[i].xyz-w; float d2=dot(L,L); c+=uLC[i]*uL[i].w*max(0.,dot(N,L)/sqrt(d2)*.7+.3)/(2.1+d2*.52); } return c; }
vec3 lampSpec(vec3 w, vec3 N, vec3 V, float k){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec3 L=uL[i].xyz-w; float d2=dot(L,L); c+=uLC[i]*uL[i].w*pow(max(dot(N,normalize(L/sqrt(d2)+V)),0.),k)/(1.+d2*.06); } return c; }
// Dünung: Höhe und Neigung
vec3 wave(vec2 p){ vec3 o=vec3(0.); vec4 W[4]=vec4[4](vec4(.35,.94,.22,.50),vec4(-.52,.85,.39,.26),vec4(.86,.50,.66,.13),vec4(-.90,.42,1.15,.06)); for(int i=0;i<4;i++){ float a=dot(W[i].xy,p)*W[i].z-uTime*sqrt(9.8*W[i].z)*.75; o+=W[i].w*vec3(sin(a),cos(a)*W[i].z*W[i].xy); } return o*uWave; }
`;

// ---- Gelände einmal ausrechnen ----
const BAKE = HEAD + NUM + HASH + `
in vec2 v; out vec4 o; uniform int uKind,uSurf; uniform vec2 uSeed,uRoad; uniform float uWide;
const mat2 M=mat2(1.6,1.2,-1.2,1.6);
// Rauschen, das an steilen Stellen weniger Details bekommt: wirkt wie vom Wasser ausgewaschen
float erode(vec2 p,int n){ p+=uSeed; float a=0.,b=1.; vec2 d=vec2(0.); for(int i=0;i<n;i++){ vec3 k=nd(p); d+=k.yz; a+=b*k.x/(1.+dot(d,d)); b*=.5; p=M*p; } return a; }
float fbm(vec2 p,int n){ p+=uSeed*1.7; float a=0.,b=.5; for(int i=0;i<n;i++){ a+=b*vn(p); b*=.5; p=M*p; } return a; }
float crater(vec2 p,float s){ vec2 c=floor(p/s); float h=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=c+vec2(x,y); float e=h12(g+uSeed); if(e<.50) continue;
  float R=s*(.12+.32*fract(e*7.)), d=length(p-(g+.5+(vec2(h12(g+3.),h12(g+9.))-.5)*.6)*s)/R; h+=R*(-.24*smoothstep(1.,.25,d)+.13*exp(-pow((d-1.)*4.,2.))); } return h; }
float dune(vec2 p,float s){ vec2 q=p/s; q.x+=1.5*fbm(p*.012,3)+.35*sin(q.y*.9); float t=fract(q.x), h=t<.72?smoothstep(0.,1.,t/.72):1.-smoothstep(0.,1.,(t-.72)/.28); return h; }
// Kegelberge und Felstürme: je Zelle höchstens einer
float peaks(vec2 p,float s,float dens,vec2 H,vec2 R,float a,float b){ vec2 q=p+(vec2(fbm(p*.10,4),fbm(p*.10+40.,4))-.5)*9., c=floor(q/s); float h=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=c+vec2(x,y); float e=h12(g+uSeed); if(e>dens) continue;
  float k=length(q-(g+.5+(vec2(h12(g+3.),h12(g+9.))-.5)*.7)*s)/mix(R.x,R.y,fract(e*29.)); h=max(h,mix(H.x,H.y,fract(e*13.))*pow(clamp(1.-pow(k,a),0.,1.),b)); } return h; }
float land(vec2 p){
  float x=p.x-path(p.y), d=max(0.,abs(x)-uWide), h=0.;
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
  if(uKind==14){ h=.16; }
  if(uKind==15){ h=peaks(p,44.,.80,vec2(22.,66.),vec2(12.,22.),2.4,.62)*smoothstep(3.,14.,d)*(.86+.28*fbm(p*.13,5))+smoothstep(.5,8.,d)*fbm(p*.07,6)*3.4-.9; }
  if(uKind==16){ h=smoothstep(4.,85.,d)*(6.+fbm(p*.011,3)*44.)+fbm(p*.02,2)*2.; float st=1.7,k=h/st,f=fract(k); h=(floor(k)+smoothstep(.80,.99,f))*st+smoothstep(.62,.80,f)*(1.-smoothstep(.80,.84,f))*.22-1.2+fbm(p*.2,3)*.08; }
  if(uKind==17){ h=max(-9.,-15.+smoothstep(120.,190.,abs(x))*erode(p*.013,9)*46.); }
  if(uKind==18){ float e=d+12.*(fbm(p*.035,4)-.5), w=smoothstep(12.,14.5,e); h=w*(20.+16.*fbm(p*.012,3)+erode(p*.03,8)*7.)+smoothstep(20.,90.,e)*16.+smoothstep(1.5,7.,d)*fbm(p*.10,7)*3.-.8; }
  if(uKind==21){ float b=x+13.*(fbm(p*.022,4)-.5); h=smoothstep(3.,7.5,b)*(11.+13.*fbm(p*.018,4)+erode(p*.06,6)*3.)+smoothstep(8.,70.,b)*9.+smoothstep(-6.,3.,b)*fbm(p*.14,5)*3.6-2.4; }
  if(uKind==22){ float b=x+9.*(fbm(p*.025,3)-.5); h=b>0.?pow(b*.065,1.3)*1.1+smoothstep(26.,95.,b)*(3.+erode(p*.016,9)*26.):b*.045; h+=smoothstep(70.,130.,-b)*max(0.,erode(p*.015,9)*34.-9.)-.10+(fbm(p*.10,3)-.5)*.15*smoothstep(-2.,6.,b); }
  if(uKind==23){ h=smoothstep(2.,60.,d)*fbm(p*.013,5)*24.+fbm(p*.05,5)*2.4-1.6; float s=peaks(p,50.,.92,vec2(38.,104.),vec2(20.,34.),1.05,.72)*smoothstep(26.,62.,d+10.*(fbm(p*.03,3)-.5)); h+=s*(.72+.56*fbm(vec2(p.x*.16,p.y*.16),6)); }
  if(uKind==24){ h=smoothstep(4.2,4.4,d)*1.25-.62; }
  if(uKind==25){ h=uSurf==5?-16.:uSurf==1?.16:0.; }
  if(uKind==26){ float b=x; h=smoothstep(5.,70.,b)*(9.+erode(p*.016,10)*46.)+smoothstep(4.,12.,b)*fbm(p*.09,5)*2.4+.2-smoothstep(5.2,12.,-b)*9.; }
  if(uKind==27){ h=smoothstep(12.,80.,abs(x)+18.*(fbm(p*.02,3)-.5)-8.)*pow(erode(p*.0135,11),1.25)*62.-15.; float e=p.y+7.*(fbm(p*.06,4)-.5)+abs(x)*.12; h=mix(4.+(fbm(p*.12,5)-.5)*.7*smoothstep(3.,9.,abs(x))+smoothstep(12.,40.,abs(x))*6.*fbm(p*.03,4),h,smoothstep(52.,72.,e)); }
  if(uKind==28){ h=smoothstep(6.,60.,d)*(3.+fbm(p*.012,4)*16.)+smoothstep(50.,140.,d)*erode(p*.013,9)*42.-1.4; }
  if(uRoad.y>.5){ float r=abs(x)-uRoad.x; bool sea=uKind==26&&x<0.&&r>1.4; h=mix(uSurf==1?-.22:.05,sea?h:max(h,.10+.12*fbm(p*.2,3)),smoothstep(uSurf==1?0.:-.4,uSurf==1?.35:2.4,r)); }
  return h; }
void main(){ vec2 p=vec2((v.x-.5)*MX,v.y*MZ); float s=smoothstep(MZ-130.,MZ,p.y); float h=land(p); if(s>0.) h=mix(h,land(p-vec2(0.,MZ)),s); o=vec4(h,0.,0.,1.); }`;
const LIGHT = HEAD + NUM + `in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec3 uSun;
float H(vec2 u){ return textureLod(uA,u,0.).x; }
void main(){ vec2 px=1./vec2(textureSize(uA,0)); float h=H(v); vec2 cell=px*vec2(MX,MZ);
  vec3 n=normalize(vec3((H(v-vec2(px.x,0.))-H(v+vec2(px.x,0.)))/(2.*cell.x),1.,(H(v-vec2(0.,px.y))-H(v+vec2(0.,px.y)))/(2.*cell.y)));
  float sh=1., t=1.2; vec2 dir=normalize(uSun.xz); float k=uSun.y/length(uSun.xz); for(int i=0;i<42;i++){ vec2 u=v+dir*t/vec2(MX,MZ); sh=min(sh,.5+7.*(h+.15+t*k-H(u))/t); t*=1.105; if(sh<0.) break; }
  o=vec4(h,n.x,n.z,smoothstep(0.,1.,sh)); }`;

// Baukasten: alles, was Menschen hingestellt haben, dazu Bäume und Tiere als flache Figuren (ab Nummer 50)
const KIT = [COMMON + `layout(location=0) in vec3 aV; layout(location=1) in vec3 aN; layout(location=2) in vec3 iP; layout(location=3) in vec3 iS; layout(location=4) in vec4 iQ; layout(location=5) in vec4 iC; out vec3 w,l,ln,n,bc; flat out vec3 sz; flat out vec4 q,k;
  void main(){ int vi=gl_VertexID%3; bc=vec3(vi==0,vi==1,vi==2); float m=iQ.x; vec3 base=iP; if(iP.y<-50.) base.y=max(ground(iP.xz),uDry>.5?-9.:-.4)+(iP.y+99.); l=aV*iS; ln=aN; sz=iS; q=iQ; k=iC; vec3 p=l, N=aN/max(iS,vec3(1e-3)); float v=aV.y+.5;
    if(m>40.5&&m<41.5) p.y-=iC.a*(1.-4.*aV.z*aV.z);                                      // Leitung hängt durch
    p.y+=iS.y*.5;
    if(m>49.5){ float sway=m<50.5?sin(uTime*.5+iQ.z*40.)*.010*v*v:m<51.5?0.:m<52.5?sin(uTime*.4+iQ.z*30.)*.04:m<54.5?(sin(uTime*.6+iQ.z*40.)*.012+sin(uTime*.23+iP.x)*.012)*v:0.; p=normalize(vec3(uRight.x,0.,uRight.z))*(aV.x+sway)*iS.x*(iQ.z>.5&&m<54.5?-1.:1.)+vec3(0.,p.y,0.); }
    else { float c=cos(iQ.w),s=sin(iQ.w); p.xz=vec2(c*p.x+s*p.z,-s*p.x+c*p.z); N.xz=vec2(c*N.x+s*N.z,-s*N.x+c*N.z); }
    if(m>2.5&&m<3.5) p.y-=(1.-iQ.y)*(iS.y+1.); else p*=iQ.y;
    w=(uObj*vec4(base+p,1.)).xyz; n=normalize(mat3(uObj)*N); gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.); }`,
  COMMON + WIRES + `in vec3 w,l,ln,n,bc; flat in vec3 sz; flat in vec4 q,k; out vec4 o;
  float box2(vec2 p,vec2 a,vec2 b,vec2 e){ vec2 s=smoothstep(a-e,a+e,p)*smoothstep(b+e,b-e,p); return s.x*s.y; }
  vec3 shade(vec3 alb,vec3 N,vec3 V,float gl){ float fr=pow(1.-max(dot(N,V),0.),5.); vec3 lit=lamps(w,N);
    if(uIn>.5){ vec3 L=uWin.xyz-w; float d=length(L), ao=.55+.45*smoothstep(0.,1.2,w.y-uFloor); vec3 c=alb*(uFill*(.74+.26*N.y)+uHor*uWin.w*max(dot(N,L/d)*.7+.3,0.)/(1.+d*d*.05))*ao*2.2+alb*lit*5.;
      vec3 r=reflect(-V,N); return c+gl*((.03+.9*fr)*mix(uFill*.45,uHor*uWin.w*1.2,smoothstep(.15,.7,r.z))+lampSpec(w,N,V,60.)*.6); }
    float sh=mix(1.,texture(uMap,muv(w.xz)).w,.7)*cloudShade(w.xz); vec3 c=alb*(uSunC*max(dot(N,uSun),0.)*sh*2.6+uAmb*(N.y*.28+.34+.56*pow(max(dot(N,uSun)*.5+.5,0.),2.))*2.2+uFlash*.5)+alb*lit*5.;
    if(gl>0.){ vec3 r=reflect(-V,N); c+=gl*((.04+.96*fr)*mix(uHor,uTop,smoothstep(0.,.7,r.y))*(r.y<0.?.35:1.)+uSunC*pow(max(dot(r,uSun),0.),90.)*sh+lampSpec(w,N,V,60.)*.5); } return c; }
  // Fensterraster einer Fassade. st: 0 Beton, 1 Glas, 2 Paris, 3 Altbau, 4 Putz, 5 Speicher, 6 Holzhaus Asien
  vec3 facade(vec3 N,vec3 V,float st,float lit){ float side=step(abs(ln.y),.5), H=l.y+sz.y*.5, U=(abs(ln.z)>.5?l.x:l.z)+(abs(ln.z)>.5?sz.x:sz.z)*.5, W=abs(ln.z)>.5?sz.x:sz.z; float r=q.z;
    vec2 cs=st<.5?vec2(1.9,2.7):st<1.5?vec2(1.5,3.6):st<2.5?vec2(1.9,3.2):st<3.5?vec2(1.8,3.2):st<4.5?vec2(2.4,3.1):st<5.5?vec2(2.6,3.4):vec2(1.6,2.7); vec4 wn=st<.5?vec4(.18,.82,.28,.80):st<1.5?vec4(.04,.96,.10,.97):st<2.5?vec4(.29,.71,.14,.86):st<3.5?vec4(.28,.72,.22,.80):st<4.5?vec4(.36,.64,.32,.76):st<5.5?vec4(.24,.76,.18,.80):vec4(.10,.90,.30,.80);
    cs.x=W/max(1.,floor(W/cs.x+.5)); cs.y=sz.y/max(1.,floor(sz.y/cs.y+.5)); vec2 g=vec2(U,H)/cs,id=floor(g),f=fract(g),aa=fwidth(g)*.7; float h=h12(id+r*77.+floor(abs(ln.z)>.5?1.:2.)), far=clamp(max(aa.x,aa.y)*1.6-.25,0.,1.);
    float win=box2(f,wn.xz,wn.yw,aa); if(st>3.5&&st<4.5) win*=step(.35,h12(id+r*31.)); win=mix(win,(wn.y-wn.x)*(wn.w-wn.z),far)*side;
    float cross_=max(smoothstep(.035+aa.x,.02,abs(f.x-.5)),st<1.5?0.:smoothstep(.03+aa.y,.015,abs(f.y-mix(wn.z,wn.w,.68))))*(1.-far); if(st>.5&&st<1.5||st>3.5&&st<4.5) cross_=0.;
    float stain=tn(vec2(U*.05+r*5.,H*.02)).r, fine=tn(vec2(U,H)*.35).g; vec3 alb=k.rgb*(.66+.42*stain+.26*fine)*mix(.88,1.14,r);
    if(st>4.5&&st<5.5||st>2.5&&st<3.5&&k.r>k.b*1.7){ vec2 b=vec2(U*4.2,H*12.); b.x+=.5*mod(floor(b.y),2.); vec2 e=abs(fract(b)-.5); alb*=mix(mix(.62,1.,smoothstep(.5,.43,max(e.x,e.y)))*(.85+.3*h12(floor(b))),.92,clamp(fwidth(b.y)*1.3,0.,1.)); }
    if(st>1.5&&st<4.5&&side>.5){ float ledge=smoothstep(.05+aa.y,.03,abs(f.y-.02)); alb*=1.+ledge*.35*(1.-far); alb*=1.-.45*smoothstep(.04,.0,abs(f.x-wn.x+.02))*(1.-far)*step(wn.z,f.y)*step(f.y,wn.w); }
    alb*=.55+.45*smoothstep(0.,5.,H); vec3 c=shade(alb,N,V,0.);
    vec3 rf=reflect(-V,N); vec3 glass=mix(uHor,uTop,smoothstep(-.1,.7,rf.y))*(.18+.8*pow(1.-abs(dot(N,V)),4.)+(st>.5&&st<1.5?.22:0.))+uSunC*pow(max(dot(rf,uSun),0.),30.)*.35*step(uCloud,.7); 
    float on=step(1.-lit,h); on=mix(on,lit,far); vec3 warm=mix(vec3(1.,.48,.16),vec3(1.,.70,.40),h12(id+r*13.)); float cur=.55+.45*smoothstep(.0,.9,f.y)+.25*sin(U*9.)*step(.6,h12(id+3.)); if(st>.5&&st<1.5) glass*=mix(vec3(1.),clamp(k.rgb*7.,0.,1.),.62); glass=mix(glass,warm*(.20+.46*h12(id+r*51.))*cur,on);
    c=mix(c,glass*(1.-.75*cross_),win);
    if(st>1.5&&st<2.5&&side>.5){ float fl=id.y; float rail=(fl==1.||fl==4.)?box2(vec2(.5,f.y),vec2(0.,.06),vec2(1.,.34),aa)*max(step(.5,fract(U*7.)),step(.29,f.y)):0.; c=mix(c,vec3(.012)*(uAmb*8.+.3),rail*.85*(1.-far)); }
    if(k.a>=.0&&fract(st)<.01&&(st>1.5&&st<3.5||st>5.5)&&H<cs.y*.98&&side>.5&&h12(vec2(r*91.,2.))>.35){ vec2 s=vec2(fract(U/3.6),H/cs.y); float sw=box2(s,vec2(.07,.10),vec2(.93,.72),fwidth(s)); float wid=floor(U/3.6), hh=h12(vec2(wid,r*9.)); vec3 sc=mix(vec3(1.,.44,.13),vec3(1.,.68,.36),hh)*(.16+.55*lit); vec2 q2=vec2(fract(U/3.6)*3.6,H); float board=smoothstep(.05,.03,abs(fract(q2.y*1.45+hh)-.5)); vec2 it=floor(vec2(q2.x*4.2+hh*3.,q2.y*1.45+hh)); float obj=step(.42,h12(it+wid*7.))*step(fract(q2.y*1.45+hh-.5),.30+.45*h12(it+3.))*step(.12,fract(q2.x*4.2+hh*3.)); // dahinter Regale im warmen Licht
      sc*=(.35+.95*smoothstep(.0,.75,s.y))*(1.-.62*obj)*(1.-.55*board); sc+=uHor*.10*pow(1.-abs(dot(N,V)),3.); c=mix(c,sc,sw*mix(1.,.8,far)); vec3 aw_=mix(vec3(.10,.015,.012),vec3(.02,.05,.04),step(.5,fract(r*7.))); c=mix(c,shade(aw_,N,V,0.)*(.7+.5*step(.5,fract(U*1.6))),box2(s,vec2(.03,.74),vec2(.97,.90),fwidth(s))); } // Ladenfenster
    return c; }
  void main(){ if(uMir<0.&&w.y<0.) discard; float m=q.x+.5, r=q.z, t=uTime, v=l.y/sz.y+.5; vec3 V=normalize(uCam-w), N=normalize(n), c, a=k.rgb; if(dot(N,V)<0.) N=-N; vec2 u=l.xy/sz.xy; float beat=.88+.22*uBeat.x; bool top=ln.y>.5, front=ln.z<-.5;
    vec2 f2=abs(ln.y)>.5?l.xz:abs(ln.z)>.5?l.xy:l.zy; vec4 g=tn(f2*.31+r*7.), h=tn(f2*1.7+r*3.);
    int M=int(m); if(uGen.y<1.){ vec3 A=abs(ln), b=1.-abs(l)/sz*2.; float x=max(A.x,max(A.y,A.z));
      if(M>49){ vec2 g=vec2(l.x,v*sz.y)*exp2(floor(log2(80./max(length(uCam-w),1.5)))), i=floor(g)+floor(r*50.), f=fract(g)-.5-(vec2(h12(i+3.),h12(i+9.))-.5)*.5; GL=step(.42,h12(i))*smoothstep(.24,.13,length(f))*1.5; }                                     // Pflanzen bestehen erst aus Punkten
      else if(x>.999&&M!=7&&dot(step(.999,A),abs(l)/sz)>.498&&all(lessThan(abs(l),sz*.502))){ vec2 e=A.x>.999?b.yz:A.y>.999?b.xz:b.xy, f=fwidth(e); vec2 g=max(e,0.)/max(f,1e-4); GL=1.-smoothstep(.6,2.,min(g.x,g.y)); if(M==3) GL=max(GL,wires(vec2((A.x>.999?l.z:l.x)*.31,l.y*.31))*.45); }
      else { float e=min(min(bc.x,bc.y),bc.z), f=fwidth(e); GL=mix(.09,(1.-smoothstep(.3,1.4,e/max(f,1e-4)))*.8,smoothstep(.17,.05,f)); }
      if(max(GL*gph(uGen.x,w),gph(uGen.y,w)*1.4)<.3) discard; }                    // solange die Fläche fehlt, sieht man durch das Drahtgitter hindurch
    if(M<41||M==41){ switch(M){
      case 0: c=shade(a*(.74+.34*g.r+.18*h.g),N,V,k.a); break;                              // matt, a = Glanz
      case 1: c=a*k.a*beat*(.55+.45*max(dot(N,V),0.))*(.86+.3*g.r); break;                                                          // leuchtet
      case 2: { c=uRed*(.35+.35*uSwell)*beat; float al=.55*exp(-v*1.4); if(fract(h12(gl_FragCoord.xy)+al)<.5) discard; vec3 A=air(vec3(0.),w); o=vec4(c*GF+A*al,1.); return; }
      case 3: c=facade(N,V,floor(k.a),fract(k.a)); break;
      case 7: { vec3 L=abs(normalize(ln/sz)), p=vec3(l.x,l.y+sz.y*.5,l.z); float gls=.55; vec3 al=a; float cab=step(.93,p.y)*step(p.y,1.285);     // Auto
          bool sideG=abs(L.x)>.55&&cab>.5&&p.z>-1.32&&p.z<.80-(p.y-.93)*1.6&&abs(p.z+.32)>.045, wind=L.z>.25&&L.y>.1&&p.z>.20&&p.z<1.02&&p.y>.93, rear=L.z>.25&&L.y>.1&&p.z<-.92&&p.z>-1.62&&p.y>.95;
          if(sideG||wind||rear){ al=vec3(.006); gls=1.; } if(p.y<.40) al=vec3(.012); al*=1.-.75*smoothstep(.012,.004,abs(p.y-.60))*step(.5,abs(L.x)); al*=1.-.8*step(.5,abs(L.x))*smoothstep(.012,.004,min(abs(p.z+.32),abs(p.z-.86)))*step(p.y,.93)*step(.42,p.y);
          float d1=length(vec2(p.z-1.38,p.y-.33)),d2=length(vec2(p.z+1.38,p.y-.33)); if(min(d1,d2)<.42) al=vec3(.004);
          c=shade(al,N,V,min(d1,d2)<.42?0.:gls); if(L.z>.5&&p.z<-2.&&p.y>.66&&p.y<.80){ float seg=step(.08,abs(fract(p.x*5.5)-.5)); c=vec3(.10,.004,.003)+vec3(1.,.045,.03)*k.a*(1.1+.5*uBeat.x)*seg*(abs(p.x)<.78?1.:.0); } if(L.z>.5&&p.z>2.&&p.y>.50&&p.y<.69&&abs(p.x)>.42&&abs(p.x)<.80) c=vec3(1.,.90,.74)*(.05+k.a*1.8); break; }
      case 8: { float pl=floor(f2.x*7.), e=abs(fract(f2.x*7.)-.5); vec4 gr=tn(vec2(pl*.37+f2.x*.4,f2.y*.12+r)); c=shade(a*(.55+.75*gr.r+.25*(gr.g-.5))*mix(.45,1.,smoothstep(.5,.46-fwidth(f2.x)*4.,e)),N,V,k.a); break; }
      case 9: { c=shade(a*(.8+.3*g.r),N,V,.10); if(front){ vec2 p=vec2(l.x,l.y)/sz.x; float H=sz.y/sz.x; float d1=length(p-vec2(0.,-H*.5+.52)),d2=length(p-vec2(0.,H*.5-.26)); vec3 cone=shade(vec3(.035),normalize(N+vec3(p.x,p.y+H*.5-.52,0.)*1.2),V,.25); // Lautsprecher
          c=mix(c,cone*(1.+.35*uBeat.x),smoothstep(.40,.39,d1)); c*=1.-.6*smoothstep(.02,.0,abs(d1-.40)); c=mix(c,shade(vec3(.012),N,V,.5),smoothstep(.15,.14,d1)); c=mix(c,shade(vec3(.02),N,V,.5),smoothstep(.13,.12,d2)); c+=uRed*smoothstep(.018,.010,length(p-vec2(.36,-H*.5+.07)))*(.5+uBeat.x); } break; }
      case 10: { c=shade(vec3(.040,.040,.044),N,V,.20); if(top){ vec2 p=l.xz+sz.xz*.5; float cw=.075; vec2 id=vec2(floor(p.x/cw),0.); vec2 e=vec2(fract(p.x/cw)-.5,p.y); float hh=h12(id+r*9.); e.x*=cw; c*=1.-.5*smoothstep(.003,.001,abs(abs(e.x)-cw*.5)); float D=sz.z; // Mischpult
          c*=1.-.8*box2(e,vec2(-.004,.04),vec2(.004,D*.42),vec2(.002)); float fy=mix(.07,D*.38,hh*.6+.2+.1*uSwell*step(.6,hh)); c=mix(c,shade(vec3(.36,.36,.38),N,V,.2),box2(e,vec2(-.017,fy-.012),vec2(.017,fy+.012),vec2(.002))); for(int i=0;i<4;i++){ float ky=D*(.52+.115*float(i)); vec2 kp=e-vec2(0.,ky); float kd=length(kp); c=mix(c,shade(i==0?vec3(.20,.03,.025):vec3(.13),N,V,.2),smoothstep(.019,.016,kd)); float an=hh*5.+float(i)*2.; c+=vec3(.25)*smoothstep(.003,.0,abs(dot(kp,vec2(cos(an),sin(an)))))*step(kd,.016)*step(0.,dot(kp,vec2(-sin(an),cos(an)))); }
          float led=smoothstep(.006,.003,length(e-vec2(.022,D*.465))); c+=mix(uRed,vec3(.15,1.,.35),step(.35,hh))*led*(.3+1.4*step(hh,.25+.9*uBeat.x)); } break; }
      case 11: { bool xs=abs(ln.x)>.5; float U=(xs?l.z:l.x)+20., Y=l.y+sz.y*.5; c=shade(vec3(.10,.062,.038)*(.7+.5*g.r),N,V,.05); if(abs(ln.y)<.5){ float rh=sz.y/max(1.,floor(sz.y/.40+.5)); float row=floor(Y/rh), fy=fract(Y/rh)*rh; float wd=k.a>.5?.095:.022+.018*h12(vec2(row,r*5.)); float id=floor(U/wd), fx=fract(U/wd), hh=h12(vec2(id,row+r*31.)); // Regal: Platten, Bücher oder Flaschen
          float gap=step(.06,h12(vec2(floor(U/.6),row*3.+r*17.))); float ht=k.a>.5?rh*(.52+.26*hh):rh*(.74+.10*hh); vec3 pal=.5+.5*cos(6.283*(hh*1.7+vec3(.02,.20,.36)+r)); pal=mix(vec3(dot(pal,vec3(.33))),pal,k.a>.5?.85:.55)*(k.a>.5?.34:.22)*(.35+.8*h12(vec2(id,row+9.))); float it=step(.03,fy)*step(fy,.03+ht)*gap; if(k.a>.5){ float neck=step(ht*.72,fy-.03); it*=step(abs(fx-.5),mix(.42,.15,neck)); pal=mix(pal,vec3(.6,.55,.48)*.5,step(abs(fy-ht*.36),ht*.13)*step(.4,hh)); } else it*=step(.08,fx);
          vec3 back=shade(vec3(.018,.012,.009),N,V,0.); c=mix(c,mix(back,shade(pal,N,V,.10)*(.55+.45*smoothstep(0.,.18,fy)),it),step(.022,fy)); } break; }
      case 12: { vec2 p=f2*4.; vec2 e=fract(p)-.5; vec3 b=abs(e.x)>abs(e.y)?vec3(sign(e.x),0.,0.):vec3(0.,sign(e.y),0.); vec3 T=abs(ln.x)>.5?vec3(0.,b.y,b.x):vec3(b.xy,0.); N=normalize(N+T*.9); c=shade(a*(.7+.5*smoothstep(.5,.0,max(abs(e.x),abs(e.y)))),N,V,0.); break; } // Schaumstoff
      case 13: { float an=atan(l.x/sz.x,l.z/sz.z); vec4 b=tn(vec2(an*1.9+r*3.,l.y*.045+r)), b2=tn(vec2(an*5.,l.y*.13)); N=normalize(N+vec3((b.g-.5)*1.5+(b2.r-.5),0.,(b.b-.5)*1.5)); float mo=smoothstep(.45,.7,b.r+.25*(1.-smoothstep(0.,7.,l.y+sz.y*.5))); c=shade(mix(a*(.35+1.1*b2.g),vec3(.045,.062,.020),mo*.6),N,V,0.); break; } // Rinde
      case 18: { vec2 p=u+.5; float n_=max(1.,floor(max(sz.y/sz.x,sz.x/sz.y)+.5)); bool vert=sz.y>sz.x; vec2 e=vert?vec2(p.x,p.y*n_):vec2(p.x*n_,p.y); vec2 id=floor(e); e=fract(e); float s=0.; for(int i=0;i<3;i++){ float hh=h12(id+float(i)*7.3+r*41.), h2=h12(id+float(i)*3.1+r*17.); s=max(s,box2(e,vec2(.20+.2*h2*step(.5,hh),hh*.55+.18),vec2(.80,hh*.55+.25),fwidth(e))); s=max(s,box2(e,vec2(h2*.5+.20,.20+.2*hh),vec2(h2*.5+.27,.82),fwidth(e))); } // Schild mit Zeichen, die es nicht gibt
          float bx=box2(p,vec2(.05*sz.y/max(sz.x,sz.y)),1.-vec2(.05*sz.y/max(sz.x,sz.y)),fwidth(p)); c=abs(ln.y)>.5||abs(k.a)<.01?shade(vec3(.03),N,V,0.):k.a>0.?a*(.10+.95*s*bx)*k.a:a*-k.a*mix(1.,.10,s*bx); break; }
      case 21: { c=shade(vec3(.03,.03,.033),N,V,.25); if(front){ vec2 p=l.xy+sz.xy*.5; float cw=.075; float id=floor(p.x/cw); vec2 e=vec2(fract(p.x/cw),p.y/sz.y); float lv=.18+.62*h12(vec2(id,r))*(.35+.75*uBeat.x)+.2*uSwell; float sg=step(.2,fract(e.y*12.))*box2(e,vec2(.24,.10),vec2(.76,.90),vec2(.03,.01)); c+=sg*step(e.y,lv)*mix(vec3(.10,.55,.20),uRed,smoothstep(.60,.75,e.y))*.55; c+=sg*.012; } break; }
      case 22: { vec2 b=vec2(f2.x*4.2,f2.y*12.); b.x+=.5*mod(floor(b.y),2.); vec2 e=abs(fract(b)-.5); float mo=smoothstep(.5,.42,max(e.x,e.y)); c=shade(a*mix(mix(.50,1.,mo)*(.75+.45*h12(floor(b))),.85,clamp(fwidth(b.y)*1.2,0.,1.))*(.8+.3*g.r),N,V,0.); break; }
      case 24: { float d=length(u)*2., an=atan(u.x,u.y); vec3 f=a*k.a; f*=1.-.85*smoothstep(.02,.0,abs(d-.90)); f*=1.-.8*smoothstep(.10,.04,abs(fract(an/6.2832*12.+.5)-.5))*step(.72,d)*step(d,.86); vec2 h1=vec2(sin(2.2),cos(2.2)),h2=vec2(sin(-.6),cos(-.6)); f*=1.-.9*smoothstep(.05,.02,abs(dot(u*2.,vec2(h1.y,-h1.x))))*step(0.,dot(u,h1))*step(d,.5); f*=1.-.9*smoothstep(.04,.015,abs(dot(u*2.,vec2(h2.y,-h2.x))))*step(0.,dot(u,h2))*step(d,.76); c=d<1.?f:shade(vec3(.10,.08,.05),N,V,0.); break; } // Uhr
      case 25: { float s=step(.5,fract(k.a>1.5?f2.y*1.9:k.a>.5?l.y*1.3+atan(l.x,l.z)/6.2832:l.x*2.5)); if(k.a>1.5) s*=.55; c=shade(mix(a,vec3(.52,.48,.42),s)*(.8+.3*g.r),N,V,0.); break; }      // Streifen
      case 26: { float y=w.y*.42; vec2 b=vec2((l.x+l.z)*.30+.5*mod(floor(y),2.),y); vec2 e=abs(fract(b)-.5); c=shade(a*(.62+.45*g.r+.22*h12(floor(b)))*mix(1.,.62,smoothstep(.40,.5,max(e.x,e.y))*(1.-clamp(fwidth(y)*1.6,0.,1.))),N,V,0.); break; } // Steinlagen
      case 27: { c=shade(a*(.8+.2*g.r),N,V,.35); bool xs=abs(ln.x)>.5; float U=(xs?l.z:l.x)/1.35; vec2 e=vec2(fract(U),v); if(abs(ln.y)<.5){ float wi=box2(e,vec2(.08,.46),vec2(.92,.80),fwidth(e)); if(k.a>1.) wi=max(wi*step(.6,v)*0.+box2(vec2(e.x,v),vec2(.06,.20),vec2(.94,.42),fwidth(e)),box2(vec2(e.x,v),vec2(.06,.62),vec2(.94,.84),fwidth(e))); c=mix(c,vec3(1.,.74,.42)*(.62+.25*h12(vec2(floor(U),r)))*min(k.a,1.),wi); } break; } // Zug, Bus
      case 28: { float s=sin(f2.x*22.); N=normalize(N+(abs(ln.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.))*s*.35); c=shade(a*(.7+.35*g.r),N,V,.05); break; }        // Wellblech
      case 29: { c=shade(vec3(.022),N,V,.3); if(top){ vec2 p=l.xz+sz.xz*.5; float kw=.0235, id=floor(p.x/kw), fx=fract(p.x/kw); float y=p.y/sz.z; if(y<.52){ c=shade(vec3(.62,.60,.56)*step(.06,fx),N,V,.3); float o7=mod(id,7.); if(y>.20&&o7!=2.&&o7!=6.&&fx>.66||y>.20&&mod(id-1.,7.)!=2.&&mod(id-1.,7.)!=6.&&fx<.34) c=shade(vec3(.012),N,V,.4); float pr=step(.90,h12(vec2(id,floor(t*2.))))*step(.3,uBeat.w+uBeat.x); c=mix(c,c*vec3(1.,.55,.5),pr); } else { vec2 e=vec2(fract(p.x/.09)-.5,(y-.76)*sz.z/.09); c=mix(c,shade(vec3(.12),N,V,.2),smoothstep(.27,.24,length(e))); c+=uRed*smoothstep(.09,.05,length(e-vec2(.40,.30)))*step(.6,h12(vec2(floor(p.x/.09),r)))*.9; } } break; } // Tasten
      case 30: { vec2 p=u; float x=fract(r*7.13), y=fract(r*3.77); vec3 A=.5+.5*cos(6.283*(r*3.1+vec3(0.,.12,.25))), B=.5+.5*cos(6.283*(x+vec3(.5,.6,.72))); A=mix(vec3(dot(A,vec3(.33))),A,.55)*.24; B=mix(vec3(dot(B,vec3(.33))),B,.6)*.42; float s=x<.33?smoothstep(.27,.26,length(p-vec2(0.,y*.2-.1))):x<.66?step(p.y,.16*sin(p.x*6.+y*6.)-.08):step(.5,fract((p.x+p.y*(y-.5)*2.)*3.)); c=shade(mix(A,B,s)*(.85+.2*g.r),N,V,.12); break; } // Plattenhülle, Plakat
      case 31: { vec2 p=vec2((abs(ln.x)>.5?l.z:l.x)+20.,l.y+sz.y*.5); float rh=.42, row=floor(p.y/rh), fy=fract(p.y/rh)/.8, id=floor(p.x/.10), fx=fract(p.x/.10)-.5, hh=h12(vec2(id*.37,row+r*9.)), hg=h12(vec2(floor(p.x/.5),row+r*5.)); c=vec3(.72,.86,1.)*(.62+.2*fy); vec3 pal=.5+.5*cos(6.283*(hg+vec3(0.,.25,.5))); float bw=fy<.62?.40:.14; if(abs(fx)<bw&&fy<.86) c=mix(vec3(.20,.24,.28),pal,.75)*(.35+.35*smoothstep(bw,.0,abs(fx))); if(fy>1.12) c=vec3(.10,.11,.12); if(abs(fract(p.x/1.0)-.5)>.485) c=vec3(.05); if(abs(ln.y)>.5) c=shade(vec3(.1),N,V,0.); break; } // Kühlregal
      case 32: { c=vec3(.010); vec2 p=u*2.; p.x*=sz.x/sz.y; float d=length(p),an=atan(p.x,p.y); if(front&&d<1.){ float tk=step(.82,d)*step(d,.95)*smoothstep(.14,.08,abs(fract(an/6.2832*24.)-.5)); c+=a*tk*step(abs(an),2.4)*k.a; float na=-2.0+2.6*(.5+.1*uSwell+.04*sin(t*.7)+r*.3); vec2 nd_=vec2(sin(na),cos(na)); c+=uRed*1.6*smoothstep(.04,.015,abs(dot(p,vec2(nd_.y,-nd_.x))))*step(0.,dot(p,nd_))*step(d,.8); c+=a*.03*k.a; } break; } // Tacho
      case 33: { vec2 p=l.xz; float b=step(.5,fract(p.x*1.5))*step(.5,fract(p.y*1.5)), e=max(abs(l.x)/sz.x,abs(l.z)/sz.z)*2.; c=shade(mix(a,a*.45,b*.7+step(.88,e)*.5)*(.6+.8*h.r),N,V,0.); break; }    // Teppich
      case 34: { float d=length(l.xz)/sz.x*2.; c=shade(vec3(.012),N,V,.35); if(top){ float an=atan(l.x,l.z)-t*3.49; c+=.045*pow(abs(cos(atan(l.x,l.z)*1.+.6)),18.)*step(.36,d)*(uFill*8.+.2)*(.8+.2*sin(d*260.)); if(d<.34) c=shade(mix(vec3(.55,.05,.035),vec3(.5,.45,.38),step(.0,sin(an))*step(d,.26)*step(.12,d)),N,V,.1); } break; } // Platte
      default: c=shade(a,N,V,0.); } }
    else if(M==42){ vec2 p=vec2(u.x*sz.x,(v)*sz.y); vec2 cl=floor(p*vec2(9.,7.)),e=fract(p*vec2(9.,7.))-.5; float hh=h12(cl+r*9.), rn=0.; vec2 oo=(vec2(h12(cl+4.),h12(cl+8.))-.5)*.6; float R=.05+.13*hh*hh, dd=length(e-oo); float al=step(1.-uRain*.6,hh)*smoothstep(R,R*.75,dd); // Regen auf der Scheibe
      float cx=floor(p.x*5.), hx=h12(vec2(cx,r*7.)), yy=fract(p.y*.30+t*(.030+.05*hx)+hx*7.), xx=(fract(p.x*5.)-.5)+.12*sin(p.y*9.+hx*20.); float run=smoothstep(.055,.02,abs(xx))*smoothstep(.0,.03,yy)*exp(-yy*7.)*step(.45,hx)*uRain; al=max(al,run*.8);
      vec3 dc=mix(uTop*.5,uHor*1.5+.01,smoothstep(-R,R,-(e-oo).y)); float fg=.035*(1.-smoothstep(.0,.35,min(min(.5-abs(u.x),.5-abs(u.y)),.5)))+.012; o=vec4(dc*al*.55+uFill*.10*fg*8.+uHor*fg*.6,al*.55+fg)*uGen.y; return; }
    else if(M==43){ float z=l.z/sz.z, e=pow(abs(dot(N,V)),2.5); o=vec4(a*k.a*e*exp(-z*3.2)*smoothstep(0.,.03,z)*(1.-z)*gph(uGen.y,w),0.); return; }                 // Lichtkegel nach vorn
    else if(M==44){ float e=pow(abs(dot(N,V)),1.8); o=vec4(a*k.a*e*pow(v,2.2)*gph(uGen.y,w),0.); return; }                                                                // Lichtkegel nach unten
    else if(M==57){ vec2 p=u*2.; float d=dot(p,p); float s=smoothstep(1.,0.,d)*(.4+.9*tn(p*.09+vec2(r*3.,-t*.02+r)).r); o=vec4(mix(uHor,a,.3),1.)*s*k.a*gph(uGen.y,w); return; }                 // Dampf, Gischt
    else if(M==46){ float x=(abs(ln.x)>.5?l.z/sz.z:l.x/sz.x)*2.; float n1=tn(vec2(x*.16+r*5.,w.y*.010+t*.060)).r, n2=tn(vec2(x*.55+r,w.y*.022+t*.110)).g, n3=tn(vec2(x*1.7+r*2.,w.y*.05+t*.17)).b; float wd=mix(.95,.45,v)+(n1-.5)*.5, ed=1.-smoothstep(wd*.35,wd,abs(x)); float al=clamp((n1*.6+n2*.6+n3*.5-.52)*1.9,0.,1.)*ed*smoothstep(0.,.04,1.-v)*smoothstep(0.,.12,v)*.85; o=vec4(air0((uAmb*1.5+uSunC*.25)*(.45+.5*n2+.3*n3),w)*al,al)*gph(uGen.y,w); return; } // Wasserfall
    else if(M==50){ float j=tn(vec2(v*1.3+r*9.,u.x*.35+r)).r-.5,j2=tn(vec2(v*5.+r*3.,u.x*1.6)).g-.5,kk=fract(v*9.+j*.8),wd=v<.08?.016:pow(1.-v,.85)*.46*(.50+.50*(1.-kk))+(j*.16+j2*.13)*(1.-v); if(abs(u.x)>wd) discard;            // Tanne
      float lit=.55+.45*(1.-kk)+j2*.6; c=mix(vec3(.018,.024,.014),vec3(.040,.050,.026),r)*lit*(uAmb*2.6+uSunC*.7*(.5+u.x*-1.))+vec3(.03,.04,.02)*lamps(w,V)*2.; if(k.a>0.) c=mix(c,vec3(.55,.62,.74)*(uAmb*2.4+uSunC*.5),smoothstep(.45,.75,(1.-kk)*.7+j2+.25)*k.a); }
    else if(M==51){ vec2 gg=u*2.; float pu=1.-.05*uSwell-.05*sin(t*1.1+r*20.); vec2 kk=vec2(gg.x/(.80*pu),(gg.y-.28)/(.62/pu)); float rr=length(kk),hem=.24+.04*cos(gg.x*15.); vec3 col=mix(uTop*1.8+vec3(.03,.05,.05),uRed*.55,step(.72,r));         // Qualle
      if(rr<1.&&gg.y>hem) c=col*(.16+.75*pow(rr,5.)+.35*exp(-dot(kk,kk)*5.)); else { float hit=0.; for(int i=0;i<6;i++){ float x=(float(i)-2.5)*.235*pu+sin(gg.y*4.+t*.9+float(i)*1.7)*.10*(.3-gg.y); hit=max(hit,smoothstep(.022,.010,abs(gg.x-x))); } if(hit<.3||gg.y>hem) discard; c=col*.42*smoothstep(-1.,.2,gg.y); } }
    else if(M==52){ float x0=sin(v*5.+t*.45+r*30.)*.20*v, wd=.11*(1.-v*.6)*(.7+.3*sin(v*40.)), dx=abs(u.x-x0); if(dx>wd) discard; c=vec3(.05,.07,.035)*(uAmb*2.4+uSunC*(.3+v))*(.6+.6*dx/wd); }                                       // Seetang
    else if(M==53){ vec2 p=vec2(u.x,v); float n1=tn(p*.33+r*3.).r, n2=tn(p*1.25+r*5.).g, n3=tn(p*3.4+r).b; float tr=.018*(1.6-v)+.004, tx=u.x-.05*sin(v*5.+r*9.)*v; bool trunk=v<.62&&abs(tx)<tr; vec2 e=vec2(u.x/.38,(v-.585)/.335); float d=length(e)+(n1-.5)*1.0+(n2-.5)*.62+(n3-.5)*.30; // Laubbaum
      if(d>.88){ float br=min(abs(tx-(v-.30)*.55),abs(tx+(v-.34)*.62)); if(!(trunk||br<.007&&v>.32&&v<.62)) discard; c=vec3(.035,.028,.022)*(uAmb*2.4+uSunC*.7); } else { float lt=clamp(.50+(n1-.5)*1.2+(v-.6)*1.1-u.x*.5*sign(uSun.x)*-1.+(n2-.5)*.9,0.,1.3); c=a*mix(.55,1.35,n2)*(uAmb*1.8*(.45+.6*lt)+uSunC*lt*1.0)*(uIn>.5?.25:1.)+a*lamps(w,V)*3.; if(n3<.30&&d>.5) discard; } }
    else if(M==54){ float bend=.10*(r-.5)*4., tx=u.x-bend*v*v*.55, top_=.70; vec2 cp=vec2(bend*top_*top_*.55,top_); float hit=0.,sh=0.; if(v<top_&&abs(tx)<.012+.008*(1.-v)){ hit=1.; sh=.55; }                                                    // Palme
      vec2 d=vec2(u.x,v)-cp; for(int i=0;i<9;i++){ float an=(float(i)/8.)*3.7-.28+(r-.5)*.3, ca=cos(an), L=.40+.05*sin(float(i)*4.+r*20.); float s=d.x/(abs(ca)<.12?.12*sign(ca+1e-3):ca); if(s<0.||s>L) continue; float yf=s*sin(an)*.75-s*s*2.3, dy=d.y-yf, kk=s/L; float leaf=.075*sin(min(kk*1.15+.05,1.)*3.1416)*step(.32,fract(d.x*74.+dy*20.)); if(dy<.006&&dy>-leaf-.004){ hit=1.; sh=.6+.4*smoothstep(-.08,.0,dy); } }
      if(hit<.5) discard; c=(sh<.58?vec3(.060,.045,.032):a*sh)*(uAmb*2.2+uSunC*(.45+.4*v))+a*lamps(w,V)*3.; }
    else if(M==55){ float fl=sin(t*6.*(.8+r*.5)+r*40.)*.5+.18*sin(t*.7+r*9.), ax=abs(u.x)*2., y=(v-.5)*2.; float yb=fl*(ax*.9-ax*ax*.45)-.06; if(abs(y-yb)>.10*(1.-ax)+.012||ax>.98) discard; c=a*(uAmb*2.+uSunC*.4); }                                  // Vogel
    else if(M==56){ float A=k.a, wd=A<.5?.5*pow(1.-v,2.7)+.016*(1.-v)+.004:.5*pow(1.-v,1.75)*.86+.006; float ax=abs(u.x); if(ax>wd) discard; float in_=smoothstep(.0,.004,.5*pow(1.-v/.20,1.)*.62-ax)*step(v,.20)*step(ax*ax*9.+pow(v*4.6,2.),1.); if(in_>.5) discard;     // Gitterturm
      vec2 e=vec2(u.x/wd,v*22.); float leg=step(.62,abs(e.x)), X=min(abs(fract(e.x*1.5+e.y)-.5),abs(fract(e.x*1.5-e.y)-.5)), pf=step(abs(v-.215),.010)+step(abs(v-.405),.008)+step(abs(v-.90),.008), fw=fwidth(e.y); float sol=max(max(pf,step(.86,abs(e.x))),smoothstep(.20+fw,.12,X)); if(v<.215) sol*=max(leg,pf); if(v>.92) sol=1.; if(fract(h12(floor(gl_FragCoord.xy))*.98)>max(sol,min(fw*.9,.75))) discard;
      c=a*(uAmb*2.+uSunC*(.5+u.x*-.8)); if(A>.5) c=mix(c,vec3(.5,.48,.46)*(uAmb*2.+uSunC*.5),step(.5,fract(v*5.5))); c+=vec3(1.,.55,.20)*fract(A)*(.30+.35*sol)*(.6+.6*pf); }
    if(M==1){ vec3 A=air(c,w); o=vec4(mix(c*GF,A,.75),1.); return; } o=vec4(air(c,w),1.); }`];
// Jede Materialgruppe wird ein eigenes, kleines Programm. Ein einziges für alles braucht zum Übersetzen viel zu lang.
export const GROUPS = [[0, 1, 2, 41], [3], [7, 24, 27, 32], [8, 13, 25, 26], [12, 22, 28, 33], [9, 10, 21], [29, 34], [11, 30, 31], [18], [50], [53], [54], [51, 52, 55, 56], [42], [43, 44, 57], [46]];
export const groupOf = m => GROUPS.findIndex(g => g.includes(m));
const only = (src, g) => { const at = src.indexOf('      case 0:'), end = src.indexOf('      default:'), els = src.indexOf('    else if(M==42)'), fin = src.indexOf('    if(M==1){ vec3 A=');
  const pick = (part, re) => part.split(re).filter(x => { const n = x.match(/(?:case |M==)(\d+)/); return n && g.includes(+n[1]); }).join('');
  const cases = pick(src.slice(at, end), /(?=^      case \d+:)/m), flat = pick(src.slice(els, fin), /(?=^    else if\(M==\d+\))/m), f0 = src.indexOf('  // Fensterraster'), f1 = src.indexOf('  void main(){');
  return (g.includes(3) ? src.slice(0, at) : src.slice(0, f0) + src.slice(f1, at)) + cases + src.slice(end, els) + flat + src.slice(fin); };
const KITS = Object.fromEntries(GROUPS.map((g, i) => ['kit' + i, [KIT[0], only(KIT[1], g)]]));

export const P = {
  bake: [VS_FULL, BAKE], light: [VS_FULL, LIGHT],
  sky: [VS_FULL, COMMON + `in vec2 v; out vec4 o;
  void main(){ vec2 q=v*2.-1.; vec3 up=cross(uRight,uFwd); vec3 d=normalize(uFwd+uRight*q.x*uTan*uRes.x/uRes.y+up*q.y*uTan); d.y*=uMir;
    vec3 c=sky(d);
    c=max(c,0.); c=mix(mix(hazeCol(d),uTop,pow(smoothstep(0.,.60,max(d.y,0.)),.62))*uAir,c*(1.+uPulse),smoothstep(0.,1.,uGen.w*2.-abs(d.y)*1.1-tn(d.xz*.6).r*.25)); o=vec4(mix(vec3(.0028,.0034,.0045),c,uGen.x),1.); }`],

  land: [COMMON + `layout(location=0) in vec3 aG; out vec3 w; out float gr;
  void main(){ vec2 p=vec2(aG.x,floor(uCam.z/aG.z)*aG.z+aG.y); float h=ground(p); if(aG.z>1.&&aG.y<100.) h-=.25; w=vec3(p.x,h,p.y); gr=grown(p.y); gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.); }`,
  COMMON + WIRES + `in vec3 w; in float gr; out vec4 o;
  void main(){
    if(uMir<0.&&w.y<-.02) discard;
    vec4 T=texture(uMap,muv(w.xz)); vec3 V=uCam-w; float dist=length(V); V/=dist;
    float up=gr*mix(1.,uRise.y,smoothstep(-.6,.6,T.x*gr-uRise.x)); vec3 N=normalize(vec3(T.y*up,sqrt(max(.02,1.-T.y*T.y-T.z*T.z)),T.z*up)), G=N; float sl=N.y;
    vec4 a=tn(w.xz*.013), b=tn(w.xz*.071+.3), c1=tn(w.xz*.33), c2=tn(w.xz*1.27+w.y*.3); float nr=exp(-dist*.030), nn=exp(-dist*.11);
    float smoothG=uKind==5||uKind==3||uKind==4?.25:1.; N=normalize(N+((b.rgb-.5)*.45+(c1.gbr-.5)*.75*nr+(c2.brg-.5)*.95*nn)*vec3(1.,.3,1.)*smoothG);
    if(uKind==5||uKind==2){ float rp=w.x*.9+w.z*2.3+a.r*14.+b.g*3.; N=normalize(N+vec3(.07,0.,.17)*cos(rp*(uKind==5?2.6:1.5))*nr*smoothstep(.85,.97,sl)); } // Rippeln im Sand
    // Material nach Neigung und Höhe
    float strat=tn(vec2(w.y*.055+a.g*.16,.37)).r*.6+tn(vec2(w.y*.21+b.r*.10,w.x*.004)).g*.4; vec3 rock=uSteep*(.55+.55*b.r+.55*(strat-.2)*(uKind==6?1.7:uKind==23||uKind==18?1.2:.8));
    float cliff=1.-smoothstep(.50,.80,sl); if(cliff>.01){ vec4 e1=mix(tn(vec2(w.x,w.y*.8)*.055),tn(vec2(w.z,w.y*.8)*.055+.4),smoothstep(.3,.7,abs(G.x)/(abs(G.x)+abs(G.z)+1e-3))), e2=mix(tn(vec2(w.x,w.y*.5)*.23),tn(vec2(w.z,w.y*.5)*.23+.4),smoothstep(.3,.7,abs(G.x)/(abs(G.x)+abs(G.z)+1e-3))); float lay=tn(vec2(w.y*(uSteep.r>.15?.11:.045)+e1.g*.10,.3)).r; rock*=mix(1.,.62+.34*e1.r+.26*(e2.g-.2)+(uSteep.r>.15?.85:.30)*(lay-.42),cliff); N=normalize(N+cliff*((e1.gbr-.5)*.7+(e2.brg-.5)*.6*exp(-dist*.012))); } // Felswand: Schichten und Risse
    vec3 flatC=mix(uLow,uFlat,smoothstep(.30,.62,a.r*.6+b.g*.4))*(.70+.45*c1.r+.30*(c2.g-.5)*nn);
    float rx=w.x-path(w.z); if(uRoad.y>3.5&&uSurf==4){ float on=smoothstep(uRoad.x+.5,uRoad.x-.3,abs(rx)+(b.r-.5)*.9); vec3 way=uLow*(.8+.7*c1.r); if(uRoad.y>4.5){ vec2 g=vec2(rx*1.25,w.z*1.7); g.x+=.5*mod(floor(g.y),2.); vec2 f=abs(fract(g)-.5); float gr2=smoothstep(.5,.44,max(f.x,f.y)); way=vec3(.105,.105,.10)*(.55+.55*h12(floor(g))+.4*c2.r*nn)*mix(.45,1.,mix(.8,gr2,nr)); N=normalize(mix(N,vec3(0.,1.,0.),on*.6)); } flatC=mix(flatC,way,on); }
    if(uKind==14||uKind==25){ vec2 g=vec2(rx*1.1,w.z*.9); vec2 f=abs(fract(g)-.5); flatC=vec3(.066,.066,.068)*(.80+.30*h12(floor(g))+.35*(c1.r-.5))*mix(1.,.55,smoothstep(.465,.49,max(f.x,f.y))*nr); N=normalize(mix(N,vec3(0.,1.,0.),.85)); }
    float m=smoothstep(uKind==6||uKind==23?.80:.66,uKind==6||uKind==23?.92:.84,sl+(b.b-.5)*.26+(c1.r-.5)*.10*nr); vec3 alb=mix(rock,flatC,m);
    float sn=smoothstep(uSnow.x-uSnow.y,uSnow.x+uSnow.y,w.y+(a.g-.5)*uSnow.y*2.4)*smoothstep(.56,.76,sl+(b.r-.5)*.24); alb=mix(alb,uHigh*(.86+.2*a.b),sn);
    float shore=uDry>.5||uRoad.y>.5?1.:smoothstep(-.1,1.1,w.y+(b.r-.5)*.5); alb*=mix(.42,1.,shore);
    float ao=mix(1.,clamp(1.+(T.x-textureLod(uMap,muv(w.xz),4.5).x)*.085,.42,1.12)*clamp(1.+(T.x-textureLod(uMap,muv(w.xz),2.4).x)*.30,.62,1.15),up), cs=cloudShade(w.xz);
    float sun=max(dot(N,uSun),0.)*mix(1.,T.w,up)*cs*(uKind==12?1.:.92);
    vec3 c=alb*(uSunC*sun*2.6+uAmb*(N.y*.30+.30+.62*pow(max(dot(N,uSun)*.5+.5,0.),2.))*ao*2.2+uFlash*.5);
    if(sn>.01||uKind==3||uKind==4) c+=uHigh*uAmb*.10*pow(1.-max(dot(N,V),0.),3.);
    vec3 H=normalize(uSun+V); float wet=(1.-shore)*.9+uRain*.35; c+=(uSunC*sun*pow(max(dot(N,H),0.),42.)*.9+uHor*pow(1.-max(dot(N,V),0.),5.)*.35)*wet*(1.-sn);
    c+=alb*lamps(w,N)*5.+lamps(w,N)*wet*.03;
    if(uKind==11){ float q=1.-abs(tn(w.xz*.05+uTime*.0035).r-tn(w.xz*.066-uTime*.0042).g); c+=alb*uSunC*pow(q,16.)*1.6*max(N.y,0.); }
    if(uKind==13){ float hot=smoothstep(1.2,-.3,w.y); c+=vec3(1.,.20,.03)*hot*hot*.05*(1.+uSwell); }
    if(uKind==16){ float pad=smoothstep(.985,.997,sl)*smoothstep(.38,.46,a.b+(b.r-.5)*.3)*step(.4,w.y); vec3 r=reflect(-V,normalize(vec3(0.,1.,0.)+(c1.rgb-.5)*.05)); c=mix(c,mix(uWater*2.,mix(hazeCol(r),uTop,smoothstep(0.,.6,r.y)),.30+.7*pow(1.-max(V.y,0.),3.)),pad*.9); } // geflutete Reisfelder
    // Wo gerade Land entsteht, liegt für einen Moment ein feines Netz aus Höhenlinien
    if(uGen.y<1.){ vec3 fw=fwidth(w); GL=max(max(wires(w.xz*.5)*.30,wires(w.xz*.125)*.55),max(wires(w.xz*.03125)*.8,wires(vec2(.25,w.y*.5))*.9*smoothstep(.05,.22,fw.y/max(max(fw.x,fw.z),1e-5)))); }
    float edge=smoothstep(.02,.25,gr)*smoothstep(.98,.5,gr)*step(1.,uGen.y)+exp(-pow((w.z-uCam.z-uScan.x)*.05,2.))*uScan.y; float iv=w.y*.62, li=1.-smoothstep(.4,1.4,abs(fract(iv-.5)-.5)/max(fwidth(iv),1e-4));
    c=mix(c,uHor*1.2+uRed*.35,li*clamp(edge,0.,1.)*.42*exp(-dist*.006)*step(.05,abs(w.y)));
    o=vec4(air(c,w),1.); }`],

  water: [COMMON + `layout(location=0) in vec3 aG; out vec3 w; void main(){ if(uWave>0.){ vec2 p=vec2(aG.x+floor(uCam.x/2.)*2.,floor(uCam.z/aG.z)*aG.z+aG.y); float fl=smoothstep(.0,3.,-ground(p)); w=vec3(p.x,wave(p).x*fl*smoothstep(520.,60.,length(p-uCam.xz)),p.y); gl_Position=uVP*vec4(w,1.); return; } vec2 g=vec2(gl_VertexID&1,gl_VertexID>>1); w=vec3(uCam.x+(g.x*2.-1.)*900.,0.,uCam.z-6.+g.y*980.); gl_Position=uVP*vec4(w,1.); }`,
  COMMON + `in vec3 w; out vec4 o; uniform sampler2D uRef;
  vec2 drops(vec2 p,float s){ vec2 c=floor(p),f=fract(p)-.5; float h=h12(c+s),t=fract(uTime*.9+h); vec2 d=f-(vec2(h12(c+s+3.),h12(c+s+7.))-.5)*.5; float r=length(d)+1e-4,k=r-t*.40; return d/r*sin(k*64.)*exp(-abs(k)*24.)*(1.-t)*step(h12(c+s+floor(uTime*.9+h)),uRain); }
  void main(){ float Z=gph(uGen.z,w); if(Z<.01) discard; vec3 rim=(uLine*.22+uRed*.03)*Z*(1.-Z)*2.;
    float dist=length(w-uCam), depth=-textureLod(uMap,muv(w.xz),0.).x; vec3 V=(uCam-w)/dist; vec2 uv=gl_FragCoord.xy/uRes; float nr=exp(-dist*.045);
    if(uSurf==5){ vec2 q=w.xz*.0075+vec2(uTime*.0014,uTime*.0005), sd=normalize(uSun.xz)*.022; float n=tn(q).r*.6+tn(q*2.7+.2).g*.28+tn(q*6.3).b*.12, n2=tn(q+sd).r*.6+tn((q+sd)*2.7+.2).g*.28+tn((q+sd)*6.3).b*.12; // Wolkenmeer
      vec3 c=mix(uAmb*1.55,uHor*1.02+uSunC*.30,clamp(.46+(n-n2)*3.6+(n-.5)*.9,0.,1.)); float al=smoothstep(-.5,6.5,depth+(n-.5)*7.)*.985; o=vec4(air0(c,w)*al*Z+rim,al*Z); return; }
    if(uSurf==3){ vec2 wr=tn(w.xz*.016+uTime*.0012).rg-.5; float a=tn(w.xz*.022+wr*.35-vec2(0.,uTime*.0035)).r,b=tn(w.xz*.09+wr*.5-vec2(0.,uTime*.006)).g; float br=smoothstep(.52,.76,tn(w.xz*.010+.6).b); // erkaltete Lava mit wenigen glühenden Rissen
      float cr=pow(1.-abs(a*2.-1.),26.)*(.25+br)+pow(1.-abs(b*2.-1.),34.)*.30*br; vec3 c=uFlat*(uAmb*2.+uSunC)*(.6+.8*b)+vec3(1.,.155,.02)*cr*(.75+uSwell*.35)+vec3(1.,.5,.12)*pow(min(cr,1.),3.)*.35; o=vec4(air0(c,w)*Z+rim,Z); return; }
    vec2 fl=vec2(uTime*.006,uTime*.011); vec2 n=(tn(w.xz*.030+fl*.5).rg-.5)*.55+(tn(w.xz*.115-fl).gb-.5)*.38+(tn(w.xz*.41+fl*2.).rb-.5)*.22*nr; float calm=.55+uSwell*.12, snow=0., cr=0., rx=w.x-path(w.z); bool street=uSurf==1&&abs(rx)<uRoad.x+.5; vec3 wv=vec3(0.); if(uWave>0.) wv=wave(w.xz)*smoothstep(0.,3.,depth);
    if(street) calm=.13; if(uSurf==2) calm=.07; if(uSurf==6) calm=.045; if(uKind==2) calm=.95;
    n*=calm; if(street){ nr*=.6; } n-=wv.yz*1.5; if(uSurf<2) n+=(drops(w.xz*1.5,1.)+drops(w.xz*2.3+9.,5.))*exp(-dist*.075)*.55;
    vec2 off=n*vec2(.040,.11)/(1.+dist*.022); vec3 r=vec3(0.); for(int i=0;i<5;i++){ float k=float(i)-2.; r+=texture(uRef,clamp(uv+off+vec2(0.,k*.0045*(.25+calm)),.002,.998)).rgb; } r*=.2;
    vec3 N=normalize(vec3(n.x*.6,1.,n.y*.6)); if(uWave>0.) r=mix(r,sky(normalize(reflect(-V,N)*vec3(1.,.8,1.)+vec3(0.,.12,0.))),clamp(uWave*1.3,0.,.8)); float fr=.03+.97*pow(1.-max(dot(N,V),0.),uSurf==6?2.2:3.6); vec3 deep=uWater*(uAmb*2.4+uSunC*.6)*3.2, c;
    if(street){ float wetR=.25+uRain*.75, pud=smoothstep(.40,.62,tn(w.xz*.045).r+uRain*.16)*wetR, ax=abs(rx), aw=fwidth(rx)*.8, mk=0., gz=fwidth(w.z);
      #define LINE(x0,hw) smoothstep(hw+aw,hw-aw*.3,abs(ax-(x0)))
      if(uRoad.y<1.5) mk=LINE(uRoad.x-.32,.06)+LINE(0.,.06)*smoothstep(.5-gz*.2,.5+gz*.2,abs(fract(w.z/9.)-.5)*2.);
      else if(uRoad.y<2.5) mk=LINE(1.35,.08)+LINE(9.1,.09)+LINE(5.2,.08)*smoothstep(.62-gz*.1,.62+gz*.1,abs(fract(w.z/18.)-.5)*2.);
      else if(uRoad.y<3.5) mk=LINE(0.,.07)*smoothstep(.5-gz*.2,.5+gz*.2,abs(fract(w.z/7.)-.5)*2.); float rail=uRoad.y>3.1&&uRoad.y<3.5?LINE(1.35,.04)+LINE(2.78,.04):0.;
      vec3 as=vec3(.034,.034,.037)*(.62+.75*tn(w.xz*.9).r+.35*(tn(w.xz*3.7).g-.5)); if(uRoad.y>4.5&&uRoad.y<5.5){ vec2 g=vec2(rx,w.z)*4.2; g.x+=.5*mod(floor(g.y),2.); vec2 f=abs(fract(g)-.5); float k=smoothstep(.5,.40,max(f.x,f.y)); k=mix(.72,k,exp(-dist*.09)); as=vec3(.060,.060,.062)*(.6+.6*h12(floor(g)))*(.35+.65*k); pud*=.35+.65*(1.-k); }
      as+=vec3(.26)*clamp(mk,0.,1.)*(.4+.6*tn(w.xz*.7).g); vec3 up=vec3(0.,1.,0.); c=as*(uAmb*2.3+uSunC*uSun.y*2.2)+as*lamps(w,up)*5.; c=mix(c,(uHor*.5+uTop*.3)*(.5+.5*wetR),clamp(rail,0.,1.)*.75); c=mix(c,deep*.25,pud*.55)+r*(.02+.98*pow(1.-max(V.y,0.),4.))*(.10+.30*wetR+.60*pud); }
    else c=mix(deep,r,fr);
    if(uWave>.3){ float cap=smoothstep(.42,.75,wv.x/uWave+(tn(w.xz*.11+uTime*.01).r-.5)*1.1)*smoothstep(.45,.70,tn(w.xz*.55+vec2(uTime*.02,0.)).g+.08); c=mix(c,uHor*.9+.02,cap*.45*nr*smoothstep(.4,1.,uWave)); }
    if(uSurf==0||!street){ float sh=smoothstep(1.5,.0,depth); c=mix(c,uLow*.55*(uAmb*2.+uSunC*.5),sh*(1.-fr)*.75); float lap=depth-.10-.06*sin(uTime*.55+tn(w.xz*.05).r*14.); c+=uHor*smoothstep(.07,.0,abs(lap))*(.10+.10*tn(w.xz*.7).r); }
    if(uFoam>0.){ float x=-(w.x-path(w.z)); float ph=x*.21-uTime*.16+tn(w.xz*.012).r*3.2, band=pow(max(0.,1.-fract(ph)),7.)*smoothstep(30.,4.,x)*smoothstep(-6.,1.,x); // Brandung läuft an den Strand
      float lace=smoothstep(.42,.66,tn(w.xz*.10+vec2(uTime*.004,0.)).g*.5+tn(w.xz*.37).r*.5+band*.28); c=mix(c,uHor*1.2,clamp(band*lace*.85+smoothstep(.30,.0,depth)*lace*.45,0.,.7)*uFoam); }
    if(uSurf==2){ vec2 q=w.xz*.014+tn(w.xz*.035).rg*.05; float a=tn(q).r,b=tn(q*2.4+.4).g,aw=fwidth(a)*1.1; cr=smoothstep(.0045+aw,.0,abs(a-.5))+.35*smoothstep(.006+aw,.0,abs(b-.47))*nr; snow=smoothstep(.50,.70,tn(w.xz*.018+.3).b+tn(w.xz*.09).r*.12); c=mix(c,uHor*.8+uAmb*.4,cr*.16); c=mix(c,uFlat*(uAmb*2.1+uSunC*uSun.y*2.2*cloudShade(w.xz)),snow*.93); }
    if(uSurf==6){ vec2 q=w.xz*.34; vec2 ic=floor(q),f=fract(q); float d1=9.,d2=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float dd=length(g+vec2(h12(ic+g),h12(ic+g+7.))-f); if(dd<d1){ d2=d1; d1=dd; } else d2=min(d2,dd); } c+=uHor*.16*smoothstep(.06,.0,d2-d1)*exp(-dist*.055)*(1.-fr); } // Salzkruste
    for(int i=0;i<4;i++){ vec3 L=uL[i].xyz-w; float d2=dot(L,L); vec3 H=normalize(L/sqrt(d2)+V); c+=uLC[i]*uL[i].w*pow(max(dot(N,H),0.),110.)*.7/(1.+d2*.03); }
    c+=uSunC*pow(max(dot(N,normalize(uSun+V)),0.),uSurf==6?900.:260.)*(uCloud<.7?.9:.15)*(1.-snow);
    o=vec4(air0(c,w)*Z+rim,Z); }`],

  // Halme, die im Wind und mit dem Bass wogen
  grass: [COMMON + `out vec3 c; out vec3 w; 
  void main(){ float id=float(gl_InstanceID), far=step(.55,h12(vec2(id,3.3))); vec3 h=vec3(h12(vec2(id,1.7)),h12(vec2(id,5.1)),h12(vec2(id,9.3)));
    vec2 B=mix(vec2(26.,30.),vec2(92.,96.),far), p=h.xy*B; p=mod(p-uCam.xz,B)-vec2(B.x*.5,2.)+uCam.xz; float g=ground(p); vec4 T=textureLod(uMap,muv(p),0.);
    float tuft=tn(p*.021).r*.6+tn(p*.11).g*.4, ok=step(.16-uDry*9.,g)*smoothstep(.80,.90,1.-(T.y*T.y+T.z*T.z)*.5)*step(1.02-uGrass.x*.72,tuft+h.z*.35)*step(g,uSnow.x)*step(max(1.1,uRoad.x+.25),abs(p.x-path(p.y)));
    int i=gl_VertexID; float t=float(i>>1)*.5; if(i==4) t=1.; float s=i==4?0.:float(i&1)*2.-1.; float d=length(vec3(p.x,g,p.y)-uCam);
    float H=uGrass.y*(.55+.75*h.z)*(1.+far*.45)*(.55+tuft*.9)*ok*smoothstep(far>.5?52.:17.,far>.5?34.:9.,d)*grown(p.y)*gph(uGen.y,vec3(p.x,g,p.y)); if(far>.5) H*=smoothstep(8.,14.,d);
    float gust=tn(p*.010-vec2(uTime*.020,uTime*.008)).r-.42; vec2 bend=vec2(.95,.30)*(gust*1.7+.18+uSwell*.20)+vec2(cos(h.x*40.),sin(h.x*40.))*.32;
    float wd=(.012+.010*h.x)*(1.+uGrass.y*.6)+d*.0011; w=vec3(p.x,g,p.y)+uRight*s*wd*(1.-t*.6); w.xz+=bend*H*t*t*.75; w.y+=H*t*(1.-.16*dot(bend,bend)*t);
    float sun=mix(1.,T.w,.9)*cloudShade(p); vec3 al=mix(uFlat*.45,uTip*(.75+.5*h.x),t*t*.75+.25*t); vec3 V=normalize(uCam-w); float thr=pow(max(dot(-V,uSun),0.),3.);
    c=al*(uSunC*sun*(1.15+thr*2.2*t)+uAmb*1.9*(.35+.65*t))+al*lamps(w,UP_)*4.; gl_Position=uVP*vec4(w,1.); }`.replace('UP_', 'vec3(0.,1.,0.)'),
  COMMON + `in vec3 c; in vec3 w; out vec4 o; void main(){ o=vec4(air(c,w),1.); }`],

  rock: [COMMON + `layout(location=0) in vec3 aV; layout(location=2) in vec3 iP; layout(location=3) in vec3 iS; layout(location=4) in vec4 iQ; out vec3 w,bc; flat out vec4 q;
  void main(){ int vi=gl_VertexID%3; bc=vec3(vi==0,vi==1,vi==2); vec3 s=aV*3.+iQ.z*50.; float n=vn(s.xy*.55+s.z*.4)*.55+vn(s.yz*1.1+7.)*.3+vn(s.zx*2.3)*.15; vec3 p=aV*(.62+.62*n); p.y=max(p.y,-.55); if(iS.y>iS.x*1.6){ float k=clamp(p.y*.5+.5,0.,1.); p.xz*=mix(1.,.52+.25*iQ.z,k); }
    p*=iS*.5; float c=cos(iQ.w),z=sin(iQ.w); p.xz=mat2(c,z,-z,c)*p.xz; float g=ground(iP.xz); if(iP.y>-50.) g=iP.y; w=vec3(iP.x,g,iP.z)+p; w.y+=iS.y*.18-(1.-iQ.y)*iS.y*1.6; q=iQ; gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.); }`,
  COMMON + `in vec3 w,bc; flat in vec4 q; out vec4 o;
  void main(){ if(uMir<0.&&w.y<0.) discard; if(uGen.y<1.){ float e=min(min(bc.x,bc.y),bc.z), f=fwidth(e); GL=mix(.09,(1.-smoothstep(.3,1.4,e/max(f,1e-4)))*.8,smoothstep(.17,.05,f)); if(max(GL*gph(uGen.x,w),gph(uGen.y,w)*1.4)<.3) discard; } vec3 V=normalize(uCam-w), N=normalize(cross(dFdx(w),dFdy(w))); if(dot(N,V)<0.) N=-N; vec4 a=tn(w.xz*.21+w.y*.17), b=tn(vec2(w.x+w.z,w.y*1.4)*.62);
    N=normalize(N+(a.rgb-.5)*.55+(b.gbr-.5)*.55); vec3 alb=uSteep*(.55+.9*b.r); float top=smoothstep(.45,.80,N.y+(a.g-.5)*.4); alb=mix(alb,uKind==3||uKind==4?uHigh*.9:uFlat*.8,top*(uKind==12||uKind==2||uKind==13?.25:.75)); if(uDry<.5) alb*=mix(.4,1.,smoothstep(0.,.7,w.y));
    float sh=texture(uMap,muv(w.xz)).w; vec3 c=alb*(uSunC*max(dot(N,uSun),0.)*mix(.4,1.,sh)*cloudShade(w.xz)*2.6+uAmb*(N.y*.5+.6)*2.)+alb*lamps(w,N)*5.+uHor*pow(1.-max(dot(N,V),0.),4.)*uRain*.12; o=vec4(air(c,w),1.); }`],

  ...KITS,
  glow: [COMMON + `layout(location=0) in vec4 iP; layout(location=1) in vec4 iC; out vec2 u; out float a; out vec3 col; void main(){ col=iC.rgb; u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 c=iP.xyz; if(iP.y<-50.) c.y=max(ground(iP.xz),uDry>.5?-9.:-.4)+(iP.y+99.); vec3 w=c+(uRight*u.x+vec3(0.,u.y,0.))*iP.w;
    float d=length(c-uCam); a=abs(iC.a)*exp(-d*uFogK*1.3)*(iC.a<0.?1.:smoothstep(2.,7.,d))*gph(uGen.y,c); gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.); }`,
  COMMON + `in vec2 u; in float a; in vec3 col; out vec4 o; void main(){ float r=dot(u,u); if(r>1.) discard; o=vec4(col*a*(pow(1.-r,3.)*.16+exp(-r*40.)*.55)*(.88+uBeat.x*.2),0.); }`],

  part: [COMMON + `out float a; out vec2 u; out vec3 c; flat out float dot_; uniform float uWind; uniform int uPart;
  void main(){ float id=float(gl_InstanceID),t=uTime; vec3 h=vec3(h12(vec2(id,1.7)),h12(vec2(id,5.1)),h12(vec2(id,9.3))),B=vec3(36.,18.,46.),dir=vec3(0.,1.,0.),p=h*B; float len=0.,size=.02,sp=1.+h.x*.3; dot_=1.; a=1.;
    if(uPart==0){ dot_=0.; p.y-=t*19.*sp; dir=normalize(vec3(uWind,-1.,uWind*.2)); len=.42; size=.0045; a=.55; }
    if(uPart==1){ p.y-=t*.9*sp; p.x+=sin(t*.5+h.z*40.)*.8+t*uWind*3.; p.z+=cos(t*.4+h.x*40.)*.7; size=.014+.014*h.x; a=.55; }
    if(uPart==2){ p.y-=t*.45*sp; p.x+=sin(t*.4+h.z*50.)*1.2+t*.5; size=.010+.014*h.y; a=.75; }
    if(uPart==3){ p.y+=t*(.06+h.x*.16); p.x+=sin(t*.3+h.z*30.)*.5; size=.006+.012*h.y*h.y; a=.5; }
    if(uPart==4){ dot_=0.; p.y*=h.x*h.x*.7; p.x+=t*(6.+uWind*9.)*sp; dir=normalize(vec3(1.,.04*sin(t+h.z*9.),.12)); len=.55+h.y*.6; size=.006; a=.22+uStorm*.4; }
    if(uPart==7){ p.y-=t*.55*sp; p.x+=t*.7+sin(t*.8+h.z*50.)*.9; p.z+=cos(t*.6+h.x*40.)*.7; size=.026+.02*h.y; a=.9*(.55+.45*sin(t*3.+h.x*60.)); }
    if(uPart==5){ p.y=.4+h.y*3.5+sin(t*.4+h.x*60.)*.4; p.x+=sin(t*.25+h.z*70.)*1.4; p.z+=cos(t*.22+h.x*50.)*1.4; size=.020; a=pow(max(0.,sin(t*(.35+h.x*.5)+h.z*40.)),4.)*1.5; }
    p.xz=mod(p.xz-uCam.xz,B.xz)-vec2(B.x*.5,0.)+uCam.xz; if(uPart!=5) p.y=mod(p.y,B.y); if(uPart==0) p.x+=(8.-p.y)*uWind;
    u=vec2(gl_VertexID&1,gl_VertexID>>1); float d=length(p-uCam); vec3 w; if(dot_<.5){ vec3 s=normalize(cross(dir,p-uCam)); w=p+dir*u.y*len*sp+s*(u.x-.5)*(size+d*.0010); } else w=p+(uRight*(u.x-.5)+vec3(0.,u.y-.5,0.))*(size+d*.0013)*2.4;
    if(uPart==7){ p.y+=0.; } a*=smoothstep(uNear+1.,uNear+4.,d)*smoothstep(46.,18.,d)*smoothstep(.55,1.,uGen.w); c=uPart==7?mix(vec3(.30,.10,.02),vec3(.42,.24,.04),h.z)*(uAmb*2.+uSunC*.6):uPart==2?vec3(.015):uPart==5?vec3(1.,.72,.30):uPart==4?uHor*1.05+uSunC*.12:uPart==3?uTop*1.2+.02:uHor*1.25+.03; gl_Position=uVP*vec4(w,1.); }`,
  COMMON + `in float a; in vec2 u; in vec3 c; flat in float dot_; out vec4 o; void main(){ vec2 q=u*2.-1.; float s=dot_>.5?pow(max(0.,1.-dot(q,q)),1.5):max(0.,1.-abs(q.x))*max(0.,sin(clamp(u.y,0.,1.)*3.1416)); s*=clamp(a,0.,1.); o=vec4(c*s,s); }`],

  text: [COMMON + `uniform vec4 uT; out vec2 u; void main(){ u=vec2(gl_VertexID&1,gl_VertexID>>1); vec3 w=uT.xyz+uRight*(u.x-.5)*uT.w*8.+vec3(0.,(u.y-.5)*uT.w,0.); gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.); }`,
  COMMON + `in vec2 u; out vec4 o; uniform sampler2D uTex; uniform float uOn; void main(){ vec2 q=vec2(u.x,1.-u.y); float t=texture(uTex,q).a, b=textureLod(uTex,q,4.6).a, e=smoothstep(0.,.05,u.x)*smoothstep(1.,.95,u.x)*uOn; float al=clamp(t+b*.42,0.,1.)*e; o=vec4(vec3(.98,.95,.93)*t*e+uRed*.05*b*e,al); }`],

  down: [VS_FULL, HEAD + `in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uFirst; void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2) c+=texture(uA,v+vec2(x,y)*uPx).rgb; c*=.25; if(uFirst>.5){ c=min(c,vec3(6.)); c*=smoothstep(.75,1.8,max(c.r,max(c.g,c.b))); } o=vec4(c,1.); }`],
  up: [VS_FULL, HEAD + `in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; void main(){ vec3 c=texture(uA,v).rgb*4.; for(int i=0;i<4;i++){ vec2 d=i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.); c+=texture(uA,v+d*uPx).rgb*2.; } for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2) c+=texture(uA,v+vec2(x,y)*uPx).rgb; o=vec4(c/16.*.7,1.); }`],
  post: [VS_FULL, HEAD + `in vec2 v; out vec4 o; uniform sampler2D uA,uB; uniform float uTime,uGain; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  void main(){ vec3 c=texture(uA,v).rgb+texture(uB,v).rgb*.40; vec2 q=v-.5; c*=(1.-dot(q,q)*.55)*uGain; float l=dot(c,vec3(.25,.65,.10)); c=mix(vec3(l),c,.94);
    c*=1.18; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.12)); c=mix(c,c*c*(3.-2.*c),.42); c=mix(c,c*vec3(.97,1.,1.03)+vec3(.004,.006,.010),.8); c+=(h(gl_FragCoord.xy+fract(uTime)*97.)-.5)*.018; o=vec4(c,1.); }`],
};
