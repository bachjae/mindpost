// Renders Linkly's 3D assets (path-traced distance fields in headless Chromium).
// Run from linkly/app: node ../../HANDOFF/art/render.cjs <outDir> [names|all] [size] [passes]
const path = require("path"), fs = require("fs");
const R = (m) => require(require.resolve(m, { paths: [process.cwd()] }));
const { chromium } = R("@playwright/test"), sharp = R("sharp");
const [, , out, names = "all", size = "512", passes = "6", icon = ""] = process.argv;

const COMMON = `
#define U(d,m) if((d)<r.x) r=vec2(d,m)
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float sph(vec3 p,float r){return length(p)-r;}
float ell(vec3 p,vec3 r){float k=length(p/r),k1=length(p/(r*r));return k*(k-1.)/k1;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
float cyl(vec3 p,float h,float r,float e){vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h)+e;return min(max(d.x,d.y),0.)+length(max(d,0.))-e;}
float cone(vec3 p,float h,float r1,float r2){vec2 q=vec2(length(p.xz),p.y);vec2 k1=vec2(r2,h),k2=vec2(r2-r1,2.*h);vec2 ca=vec2(q.x-min(q.x,q.y<0.?r1:r2),abs(q.y)-h);vec2 cb=q-k1+k2*clamp(dot(k1-q,k2)/dot(k2,k2),0.,1.);float s=(cb.x<0.&&ca.y<0.)?-1.:1.;return s*sqrt(min(dot(ca,ca),dot(cb,cb)));}
float tor(vec3 p,float R,float r){return length(vec2(length(p.xy)-R,p.z))-r;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
vec2 book(vec3 p,vec3 b,float m,vec2 r){ if(length(p)>length(b)+.6){U(length(p)-length(b)-.2,m);return r;}
  float c=min(min(box(p-vec3(0,b.y-.03,0),vec3(b.x,.035,b.z),.03),box(p+vec3(0,b.y-.03,0),vec3(b.x,.035,b.z),.03)),box(p+vec3(b.x-.02,0,0),vec3(.045,b.y,b.z),.035));
  U(c,m);U(box(p-vec3(.0,0,0),vec3(b.x-.05,b.y-.04,b.z-.05),.015)+.004*sin(p.y*120.)*step(0.,0.),1.);return r;}
vec2 flask(vec3 p,vec2 r){ if(length(p-vec3(0,.75,0))>1.4){U(length(p-vec3(0,.75,0))-1.1,2.);return r;}
  float d=smin(cone(p-vec3(0,.46,0),.36,.6,.2)-.09,cyl(p-vec3(0,1.15,0),.36,.19,.03),.22);
  U(d,p.y<.56+.03*sin(p.x*6.)?2.:1.);U(length(vec2(length(p.xz)-.21,p.y-1.5))-.07,1.);
  U(sph(p-vec3(.12,.45,.52),.08),6.);U(sph(p-vec3(-.15,.3,.6),.055),6.);U(sph(p-vec3(-.03,.6,.43),.05),6.);return r;}
vec2 cards(vec3 p,vec2 r){for(int i=0;i<3;i++){float f=float(i);vec3 q=p-vec3((f-1.)*.28,.85,(f-1.)*.2);q.xy=rot((f-1.)*.24)*q.xy;q.yz=rot(.12)*q.yz;
  U(box(q,vec3(.48,.68,.055),.055),i==2?1.:i==1?3.:4.);if(i==2){U(box(q-vec3(0,.28,.06),vec3(.24,.05,.02),.02),4.);U(box(q-vec3(-.07,.06,.06),vec3(.24,.035,.02),.02),5.);U(box(q-vec3(-.0,-.12,.06),vec3(.31,.035,.02),.02),5.);U(sph(q-vec3(.26,-.42,.05),.1),2.);}}return r;}
vec2 pencil(vec3 p,vec2 r){float c=cyl(p,.55,.11,.02);U(c,p.y>.4?6.:p.y>.32?5.:3.);U(cone(p+vec3(0,.69,0),.14,.02,.11),p.y<-.76?8.:1.);return r;}
`;
// materials: 1 paper, 2 green, 3 butter, 4 orange, 5 stone, 6 pink/mint light, 7 blue, 8 ink, 9 lilac
const OBJ = {
  notes: `p.y-=.02;vec3 q=p-vec3(-.05,.85,0);q.xz=rot(.25)*q.xz;q.yz=rot(.15)*q.yz;vec3 q2=q-vec3(-.14,.06,-.16);q2.xy=rot(-.14)*q2.xy;U(box(q2,vec3(.56,.74,.05),.05),7.);U(box(q,vec3(.56,.74,.06),.06),1.);U(box(q-vec3(-.1,.44,.065),vec3(.28,.055,.02),.02),4.);for(int i=0;i<4;i++){float f=float(i);U(box(q-vec3(i==3?-.14:.0,.2-f*.2,.065),vec3(i==3?.24:.38,.032,.02),.02),5.);}vec3 c=p-vec3(.52,.8,.55);c.xy=rot(.5)*c.xy;c.yz=rot(-.2)*c.yz;r=pencil(c,r);`,
  cards: `r=cards(p,r);`,
  puzzle: `vec3 q=p-vec3(0,.9,0);q.xz=rot(.45)*q.xz;q.xy=rot(.16)*q.xy;float z=abs(q.z)-.13;vec2 a=abs(q.xy+vec2(.06,.06))-.46;float d=length(max(a,0.))+min(max(a.x,a.y),0.)-.08;d=smin(d,length(q.xy-vec2(.66,-.06))-.19,.1);d=smin(d,length(q.xy-vec2(-.06,.66))-.19,.1);d=smax(d,-(length(q.xy-vec2(-.5,-.06))-.17),.06);d=smax(d,-(length(q.xy-vec2(-.06,-.5))-.17),.06);U(smax(d,z,.1),3.);`,
  chart: `vec3 q=p;q.xz=rot(.45)*q.xz;U(box(q-vec3(0,.09,0),vec3(.9,.09,.42),.07),1.);U(box(q-vec3(-.54,.45,0),vec3(.2,.32,.2),.08),9.);U(box(q-vec3(0,.65,0),vec3(.2,.52,.2),.08),7.);U(box(q-vec3(.54,.9,0),vec3(.2,.77,.2),.08),4.);`,
  flask: `r=flask(p,r);`,
  globe: `vec3 q=p-vec3(0,1.02,0);q.xy=rot(.4)*q.xy;vec3 n=normalize(q);float s=sin(n.x*3.1+1.2)*sin(n.y*3.7+.6)*sin(n.z*3.3+.9)+.35*sin(n.x*7.+n.y*5.)*sin(n.z*6.+n.y*4.);float d=length(q)-.62;float land=smoothstep(-.02,.05,s);U(d-land*.028,land>.5?2.:7.);float t=tor(q,.76,.045);U(smax(t,q.x-.25,.02),1.);U(sph(q-vec3(0,.72,0),.07),4.);U(sph(q+vec3(0,.72,0),.07),4.);U(cap(p,vec3(-.12,.28,0),vec3(-.12,.08,0),.05),1.);U(cyl(p-vec3(-.05,.07,0),.07,.42,.05),1.);r.x*=.8;`,
  brain: `vec3 q=p-vec3(0,.9,0);q.xz=rot(.75)*q.xz;float e=ell(q-vec3(0,.05,0),vec3(.9,.66,.68));e=smin(e,ell(q-vec3(.1,-.22,0),vec3(.62,.4,.66)),.12);vec3 w=q*10.+.6*sin(q.zxy*6.);float n=dot(sin(w),cos(w.yzx));e+=.06*exp(-n*n*4.)-.02;e+=.1*exp(-q.z*q.z*220.)*smoothstep(0.,.35,q.y);U(e,6.);U(ell(q-vec3(-.55,-.4,0),vec3(.36,.24,.44))+.02*sin(q.y*38.),10.);U(cap(q,vec3(-.22,-.4,0),vec3(-.3,-.82,0),.13),10.);r.x*=.5;`,
  calculator: `vec3 q=p-vec3(0,.92,0);q.xz=rot(.35)*q.xz;q.yz=rot(.14)*q.yz;U(box(q,vec3(.64,.86,.14),.13),3.);U(box(q-vec3(0,.52,.13),vec3(.46,.17,.05),.05),1.);for(int i=0;i<3;i++)for(int j=0;j<3;j++){U(box(q-vec3((float(i)-1.)*.34,.12-float(j)*.33,.14),vec3(.12,.12,.07),.06),i==2?4.:1.);}`,
  bubble: `vec3 q=p-vec3(0,.95,0);q.xz=rot(.3)*q.xz;float d=box(q,vec3(.78,.52,.22),.22);d=smin(d,cap(q,vec3(-.4,-.4,0),vec3(-.56,-.78,0),.07),.2);U(d,9.);for(int i=0;i<3;i++)U(sph(q-vec3((float(i)-1.)*.34,.02,.2),.1),1.);`,
  books: `vec3 q=p;q.xz=rot(-.5)*q.xz;r=book(q-vec3(0,.19,0),vec3(.82,.19,.58),7.,r);vec3 a=q-vec3(.03,.55,0);a.xz=rot(.18)*a.xz;r=book(a,vec3(.74,.165,.53),4.,r);a=q-vec3(-.02,.86,0);a.xz=rot(-.16)*a.xz;r=book(a,vec3(.66,.145,.47),3.,r);a=q-vec3(.02,1.13,0);a.xz=rot(.1)*a.xz;r=book(a,vec3(.56,.12,.4),9.,r);`,
  mic: `U(cap(p,vec3(0,1.0,0),vec3(0,1.4,0),.34),4.);U(length(vec2(length(p.xz)-.335,p.y-1.0))-.04,1.);vec3 q=p-vec3(0,1.05,0);float t=tor(q,.52,.055);U(smax(t,q.y,.02),1.);U(cap(p,vec3(0,.52,0),vec3(0,.1,0),.055),1.);U(cyl(p-vec3(0,.07,0),.07,.42,.05),1.);for(int i=0;i<3;i++){U(abs(length(vec2(length(p.xz)-.34,p.y-(1.18+float(i)*.13))))-.016,5.);}`,
  calendar: `vec3 q=p-vec3(0,.85,0);q.xz=rot(.35)*q.xz;q.yz=rot(.12)*q.yz;U(box(q,vec3(.72,.72,.12),.1),1.);U(box(q-vec3(0,.5,.01),vec3(.73,.24,.13),.1),4.);U(cap(q,vec3(-.35,.62,.06),vec3(-.35,.84,.06),.06),8.);U(cap(q,vec3(.35,.62,.06),vec3(.35,.84,.06),.06),8.);for(int i=0;i<4;i++)for(int j=0;j<3;j++)U(box(q-vec3((float(i)-1.5)*.33,.08-float(j)*.26,.12),vec3(.1,.085,.04),.04),(i==2&&j==1)?2.:5.);`,
  diagram: `U(cap(p,vec3(-.6,.45,0),vec3(.05,1.35,0),.06),1.);U(cap(p,vec3(.05,1.35,0),vec3(.7,.5,.15),.06),1.);U(cap(p,vec3(-.6,.45,0),vec3(.7,.5,.15),.06),1.);U(sph(p-vec3(-.6,.45,0),.33),2.);U(sph(p-vec3(.05,1.35,0),.38),4.);U(sph(p-vec3(.7,.5,.15),.36),7.);`,
  hero: `vec3 q=p-vec3(-.15,0,0);q.xz=rot(-.35)*q.xz;r=book(q-vec3(0,.19,0),vec3(1.15,.19,.75),7.,r);vec3 a=q-vec3(.04,.53,0);a.xz=rot(.12)*a.xz;r=book(a,vec3(1.02,.15,.68),4.,r);a=q-vec3(-.04,.8,0);a.xz=rot(-.1)*a.xz;r=book(a,vec3(.94,.12,.62),3.,r);a=(p-vec3(-.5,.92,0))/.85;vec2 k=flask(a,vec2(9.,0.));U(k.x*.85,k.y);a=(p-vec3(.42,.9,.0))/.78;k=cards(a,vec2(9.,0.));U(k.x*.78,k.y);a=p-vec3(.35,.12,1.2);a.xz=rot(.12)*a.xz;a.xy=rot(1.5708)*a.xy;k=pencil(a,vec2(9.,0.));U(k.x,k.y);U(sph(p-vec3(-1.3,.24,.75),.24),9.);`,
};

// Small icons (run with a trailing "icon" argument): tight framing, no ground shadow.
const ICON = {
  home: `vec3 q=p-vec3(0,.8,0);q.xz=rot(.5)*q.xz;U(box(q-vec3(0,-.2,0),vec3(.58,.48,.5),.08),1.);float f=box(vec3(abs(q.x)-.36,q.y-.46,q.z)*1.,vec3(.9),.0);vec3 k=vec3(abs(q.x),q.y-.86,q.z);k.xy=rot(-.78)*k.xy;U(box(k-vec3(.48,.0,0),vec3(.56,.1,.68),.08),4.);U(smax(box(q-vec3(0,.3,0),vec3(.56,.5,.48),.04),dot(vec2(abs(q.x),q.y-.82),vec2(.707)),.03),1.);U(box(q-vec3(0,-.34,.5),vec3(.17,.32,.05),.05),2.);U(box(q-vec3(.0,.28,.5),vec3(.15,.13,.04),.04),7.);`,
  bolt: `vec3 q=p-vec3(0,.85,0);q.xz=rot(.45)*q.xz;q.xy=rot(.12)*q.xy;vec2 v[6]=vec2[6](vec2(.18,.95),vec2(-.6,-.12),vec2(-.06,-.12),vec2(-.2,-.95),vec2(.6,.2),vec2(.06,.2));float d=dot(q.xy-v[0],q.xy-v[0]),s=1.;for(int i=0,j=5;i<6;j=i,i++){vec2 e=v[j]-v[i],w=q.xy-v[i],b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));bvec3 c=bvec3(q.y>=v[i].y,q.y<v[j].y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s*=-1.;}d=s*sqrt(d)-.05;U(smax(d,abs(q.z)-.17,.14),3.);`,
  plus: `vec3 q=p-vec3(0,.85,0);q.xz=rot(.45)*q.xz;float d=min(box(q,vec3(.8,.25,.22),.14),box(q,vec3(.25,.8,.22),.14));U(d,2.);`,
  search: `vec3 q=p-vec3(0,.85,0);q.xz=rot(.4)*q.xz;q-=vec3(-.14,.14,0);U(tor(q,.52,.13),4.);U(cyl(q.xzy,.04,.48,.02),11.);vec2 h=vec2(.707,-.707);U(cap(q,vec3(h*.64,0),vec3(h*.8,0),.1),1.);U(cap(q,vec3(h*.84,0),vec3(h*1.22,0),.15),7.);`,
  gear: `vec3 q=p-vec3(0,.85,0);q.xz=rot(.45)*q.xz;float a=atan(q.y,q.x),n=.7854;float k=mod(a+n*.5,n)-n*.5;vec2 g=length(q.xy)*vec2(cos(k),sin(k));float d=length(q.xy)-.62;vec2 b=abs(g-vec2(.68,0))-vec2(.16,.13);d=smin(d,length(max(b,0.))+min(max(b.x,b.y),0.)-.05,.08);d=smax(d,-(length(q.xy)-.26),.08);U(smax(d,abs(q.z)-.2,.12),9.);U(smax(abs(length(q.xy)-.27)-.07,abs(q.z)-.22,.05),1.);`,
  flame: `vec3 q=p;float h=clamp(q.y/1.75,0.,1.);vec3 w=q;w.x+=.22*sin(h*5.)*h;float pr=1.5*sqrt(h+.003)*pow(1.-h,1.15)+.015;float d=max(length(w.xz)-pr,abs(q.y-.87)-.87)*.5;h=clamp((q.y-.12)/.95,0.,1.);w=q-vec3(.46,0,0);w.x-=.14*sin(h*3.)*h;pr=.62*sqrt(h+.003)*pow(1.-h,1.)+.01;d=smin(d,max(length(w.xz)-pr,abs(q.y-.58)-.46)*.5,.12);U(d,4.);h=clamp((q.y-.06)/.85,0.,1.);w=q-vec3(0,0,.42);w.x+=.1*sin(h*5.)*h;pr=.72*sqrt(h+.003)*pow(1.-h,1.1)+.01;U(max(length(w.xz)-pr,abs(q.y-.49)-.43)*.5,3.);`,
  shield: `vec3 q=p-vec3(0,.85,0);q.xz=rot(.45)*q.xz;float w=.7*(1.-.95*pow(clamp((.35-q.y)/1.2,0.,1.),1.8));float d=smax(abs(q.x)-w,q.y-.72,.12);d=smax(d,-q.y-.85,.1);U(smax(d*.8,abs(q.z)-.2+.08*abs(q.x),.14),2.);U(cap(q,vec3(-.3,.1,.24),vec3(-.08,-.16,.24),.085),1.);U(cap(q,vec3(-.08,-.16,.24),vec3(.34,.34,.24),.085),1.);`,
  speaker: `vec3 q=p-vec3(0,.85,0);q.xz=rot(.5)*q.xz;U(box(q-vec3(-.55,0,0),vec3(.28,.28,.26),.1),9.);U(cone((q-vec3(-.12,0,0)).yxz,.28,.26,.66)-.05,9.);U(cyl((q-vec3(.2,0,0)).yxz,.04,.56,.03),1.);for(int i=0;i<2;i++){vec3 a=q-vec3(.12,0,.0);float R=.62+float(i)*.28;float t=tor(a,R,.07);U(smax(t,abs(a.y)-a.x*.8,.04),4.);}`,
  clock: `vec3 q=p-vec3(0,.85,0);q.xz=rot(.45)*q.xz;U(cyl(q.xzy,.18,.86,.1),7.);U(cyl((q-vec3(0,0,.14)).xzy,.08,.68,.04),1.);U(cap(q,vec3(0,0,.25),vec3(0,.46,.25),.06),8.);U(cap(q,vec3(0,0,.25),vec3(.3,-.16,.25),.06),4.);U(sph(q-vec3(0,0,.25),.1),8.);`,
  bulb: `vec3 q=p-vec3(0,.95,0);float d=smin(sph(q-vec3(0,.18,0),.6),cyl(q-vec3(0,-.4,0),.14,.28,.05),.3);U(d,3.);for(int i=0;i<3;i++)U(tor((q-vec3(0,-.58-float(i)*.13,0)).xzy,.22,.075),5.);U(sph(q-vec3(0,-.92,0),.14),8.);U(sph(q-vec3(-.22,.42,.44),.1),1.);`,
  mail: `vec3 q=p-vec3(0,.8,0);q.xz=rot(.4)*q.xz;U(box(q,vec3(.92,.62,.15),.1),1.);float y=abs(q.x)*.62-.06;U(smax(smax(abs(q.z-.13)-.05,y-q.y,.03),q.y-.58,.04)*.75,7.);U(sph(q-vec3(0,-.02,.17),.17),4.);`,
  spark: `vec3 q=p-vec3(0,.85,0);q.xz=rot(.4)*q.xz;vec3 a=q-vec3(-.12,-.06,0);vec2 b=abs(a.xy);float d=(pow(pow(b.x+.001,.62)+pow(b.y+.001,.62),1./.62)-.86)*.42-.03;U(smax(d,abs(a.z)-.24*(1.-.55*length(a.xy)),.12)*.8,4.);a=q-vec3(.62,.62,.1);b=abs(a.xy);d=(pow(pow(b.x+.001,.62)+pow(b.y+.001,.62),1./.62)-.36)*.42-.02;U(smax(d,abs(a.z)-.14,.08)*.8,3.);`,
  play: `vec3 q=p-vec3(0,.85,0);q.xz=rot(.4)*q.xz;q.yz=rot(.08)*q.yz;U(box(q,vec3(.92,.66,.16),.15),9.);U(box(q-vec3(0,.02,.13),vec3(.78,.52,.06),.06),1.);vec2 t=q.xy-vec2(-.03,.02);t.y=abs(t.y);float d=max(-t.x-.2,dot(t,vec2(.55,.835))-.22)-.06;U(smax(d,abs(q.z-.2)-.1,.06),4.);`,
  camera: `vec3 q=p-vec3(0,.8,0);q.xz=rot(.4)*q.xz;U(box(q,vec3(.86,.56,.26),.16),7.);U(box(q-vec3(0,.56,0),vec3(.34,.16,.2),.1),7.);U(cyl((q-vec3(0,0,.3)).xzy,.12,.4,.06),1.);U(cyl((q-vec3(0,0,.4)).xzy,.1,.28,.05),8.);U(sph(q-vec3(-.1,.1,.46),.07),11.);U(sph(q-vec3(.6,.34,.24),.08),4.);`,
  folder: `vec3 q=p-vec3(0,.78,0);q.xz=rot(.45)*q.xz;U(box(q-vec3(0,.02,-.16),vec3(.86,.6,.08),.07),4.);U(box(q-vec3(-.46,.58,-.16),vec3(.38,.16,.08),.07),4.);U(box(q-vec3(.04,.2,-.02),vec3(.72,.56,.04),.03),1.);vec3 a=q-vec3(0,-.1,.14);a.yz=rot(.16)*a.yz;U(box(a,vec3(.88,.5,.08),.07),3.);`,
  target: `vec3 q=p-vec3(0,.85,0);q.xz=rot(.5)*q.xz;U(cyl(q.xzy,.14,.86,.08),4.);U(cyl((q-vec3(0,0,.08)).xzy,.1,.62,.04),1.);U(cyl((q-vec3(0,0,.12)).xzy,.1,.38,.04),4.);U(sph(q-vec3(0,0,.16),.15),1.);U(cap(q,vec3(0,0,.2),vec3(.5,.5,.8),.045),8.);U(cap(q,vec3(.44,.44,.72),vec3(.64,.64,.94),.11),2.);`,
  trophy: `vec3 q=p-vec3(0,.1,0);q.xz=rot(.4)*q.xz;float c=length(vec3(q.x,min(q.y-1.1,0.)*.85,q.z))-.5;c=max(c,q.y-1.58)-.03;c=smax(c,-(length(q.xz)-.4+max(0.,1.2-q.y)),.05);U(c*.8,3.);vec3 h=vec3(abs(q.x)-.54,q.y-1.2,q.z);U(tor(h,.26,.075),3.);U(cap(q,vec3(0,.6,0),vec3(0,.25,0),.1),3.);U(cyl(q-vec3(0,.12,0),.12,.4,.06),2.);U(sph(q-vec3(0,1.1,.5),.12),4.);`,
  medal: `vec3 q=p-vec3(0,.85,0);q.xz=rot(.4)*q.xz;vec3 a=vec3(abs(q.x)-.28,q.y-.5,q.z+.1);a.xy=rot(.35)*a.xy;U(box(a,vec3(.2,.55,.07),.05),q.x<0.?7.:4.);float w=length(q.xy+vec2(0,.25));float n=atan(q.y+.25,q.x);U(smax(w-.56-.035*cos(n*12.),abs(q.z-.05)-.14,.1),3.);U(cyl((q-vec3(0,-.25,.16)).xzy,.06,.36,.04),1.);`,
  cap: `vec3 q=p-vec3(0,.8,0);q.xz=rot(.5)*q.xz;U(cyl(q-vec3(0,-.14,0),.28,.5,.08),9.);vec3 a=q-vec3(0,.28,0);a.xz=rot(.785)*a.xz;U(box(a,vec3(.8,.08,.8),.06),9.);U(sph(q-vec3(0,.38,0),.1),3.);U(cap(q,vec3(0,.36,0),vec3(.75,.34,.42),.035),3.);U(cap(q,vec3(.75,.34,.42),vec3(.78,-.3,.46),.035),3.);U(cap(q,vec3(.78,-.3,.46),vec3(.79,-.52,.46),.1),4.);`,
  crown: `vec3 q=p-vec3(0,.7,0);float a=atan(q.x,q.z),l=length(q.xz);float k=abs(mod(a+.2,1.2566)-.6283)/.6283;float top=.1+.62*k;float d=abs(l-.66-.1*q.y)-.08;U(smax(smax(d,q.y-top,.05),-q.y-.45,.05)*.6,3.);U(tor((q-vec3(0,-.36,0)).xzy,.66,.1),4.);for(int i=0;i<5;i++){float t=float(i)*1.2566+1.0566;U(sph(q-vec3(sin(t)*.74,.78,cos(t)*.74),.12),i==0?2.:1.);}`,
  lock: `vec3 q=p-vec3(0,.72,0);q.xz=rot(.4)*q.xz;U(box(q-vec3(0,-.14,0),vec3(.66,.52,.3),.16),3.);vec3 a=q-vec3(0,.5,0);float t=length(vec2(length(vec2(a.x,max(a.y,0.)))-.38,a.z))-.11;U(max(t,-a.y-.2),5.);U(sph(q-vec3(0,-.06,.28),.12),8.);U(cap(q,vec3(0,-.06,.3),vec3(0,-.3,.3),.05),8.);`,
  bell: `vec3 q=p-vec3(0,.8,0);q.xy=rot(.2)*q.xy;float h=q.y;float r0=.34+.3*smoothstep(.2,-.55,h);float d=smax(length(q.xz)-r0,abs(h+.05)-.5,.3);d=smin(d,sph(q-vec3(0,.3,0),.36),.15);d=smin(d,cyl(q-vec3(0,-.5,0),.06,.72,.06),.12);U(d*.8,3.);U(sph(q-vec3(0,-.66,0),.18),4.);U(sph(q-vec3(0,.72,0),.11),4.);`,
  palette: `vec3 q=p-vec3(0,.82,0);q.xz=rot(.4)*q.xz;q.yz=rot(.2)*q.yz;vec2 e=q.xy/vec2(1.,.82);float d=(length(e)-.9)*.82;d=smax(d,-(length(q.xy-vec2(.36,-.4))-.2),.1);U(smax(d,abs(q.z)-.11,.09),1.);U(sph(q-vec3(-.5,.05,.12),.15),4.);U(sph(q-vec3(-.22,.42,.12),.15),3.);U(sph(q-vec3(.26,.42,.12),.15),2.);U(sph(q-vec3(.56,.06,.12),.15),7.);U(sph(q-vec3(-.3,-.36,.12),.15),9.);`,
  person: `vec3 q=p-vec3(0,.8,0);U(sph(q-vec3(0,.45,0),.42),6.);U(max(ell(q-vec3(0,-.72,0),vec3(.85,.72,.55)),-q.y-.7)-.03,2.);`,
};
for (const k of ["mic","notes","cards","puzzle","chart","calendar","bubble","brain","books","diagram","flask","globe","calculator"]) ICON[k] = OBJ[k];
OBJ.video = ICON.play;
if (icon === "icon") for (const k of Object.keys(ICON)) OBJ[k] = ICON[k];
const FS = (body) => `#version 300 es
precision highp float;out vec4 o;uniform vec2 res;uniform float seed;uniform float wide;const float noGround=${icon==="icon"?"1.":"0."};
${COMMON}
vec2 map(vec3 p){vec2 r=vec2(9.,0.);${body} return r;}
vec3 alb(float m){if(m<1.5)return vec3(.93,.88,.79);if(m<2.5)return vec3(.13,.42,.27);if(m<3.5)return vec3(.92,.58,.13);if(m<4.5)return vec3(.83,.2,.05);if(m<5.5)return vec3(.66,.58,.48);if(m<6.5)return vec3(.9,.5,.45);if(m<7.5)return vec3(.13,.33,.56);if(m<8.5)return vec3(.06,.05,.04);if(m<9.5)return vec3(.43,.33,.7);if(m>10.5)return vec3(.5,.74,.9);return vec3(.8,.38,.34);}
uint st;float rnd(){st=st*747796405u+2891336453u;uint w=((st>>((st>>28u)+4u))^st)*277803737u;w=(w>>22u)^w;return float(w)/4294967296.;}
vec2 tr(vec3 o,vec3 d,float mx,int n){float t=.004;for(int i=0;i<n;i++){vec3 p=o+d*t;if(p.y>2.6&&d.y>0.)break;vec2 h=map(p);if(h.x<.0008*(1.+t*.1))return vec2(t,h.y);t+=h.x*.85;if(t>mx)break;}return vec2(-1);}
vec3 nrm(vec3 p){vec2 e=vec2(.0012,-.0012);return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);}
vec3 cosd(vec3 n){float a=6.2832*rnd(),z=2.*rnd()-1.,s=sqrt(1.-z*z);return normalize(n+vec3(s*cos(a),s*sin(a),z)*.999);}
vec3 keyd(){return normalize(vec3(-3.2,5.4,3.6)+(vec3(rnd(),rnd(),rnd())-.5)*2.6);}
vec3 sky(vec3 d){float k=smoothstep(.72,.95,dot(d,normalize(vec3(-.5,.6,.65))));float k2=smoothstep(.85,.97,dot(d,normalize(vec3(.9,.3,.1))));return vec3(.6,.6,.62)+vec3(.2)*d.y+k*1.6+k2*1.0;}
void main(){st=uint(gl_FragCoord.x)*1973u+uint(gl_FragCoord.y)*9277u+uint(seed)*26699u;rnd();vec4 acc=vec4(0);
for(int s=0;s<8;s++){vec2 uv=(gl_FragCoord.xy+vec2(rnd(),rnd())-res*.5)/res.y;
 vec3 ta=vec3(0,wide>.5?1.0:.84,0),ro=vec3(.0,3.2,8.4);vec3 f=normalize(ta-ro),x=normalize(cross(f,vec3(0,1,0))),y=cross(x,f);vec3 d=normalize(f*(wide>.5?3.1:3.7)+uv.x*x+uv.y*y);
 vec2 h=tr(ro+d*5.5,d,8.,130);float tg=-ro.y/d.y;
 if(h.x<0.){ if(noGround>.5)continue; vec3 g=ro+d*tg+vec3(0,.002,0);float sh=0.;vec3 l=keyd();if(tr(g,l,6.,60).x>0.)sh+=.55*(1.-smoothstep(1.1,2.,length(g.xz*vec2(wide>.5?.68:1.,1.))));vec3 c=cosd(vec3(0,1,0));if(tr(g,c,3.,50).x>0.)sh+=.5*(1.-smoothstep(.5,1.35,length(g.xz*vec2(wide>.5?.6:1.,1.))));acc+=vec4(vec3(.05,.035,.02)*sh*.6,sh*.6);continue;}
 vec3 p=ro+d*(5.5+h.x),n=nrm(p),a=alb(h.y);p+=n*.004;
 vec3 L=keyd();float nl=max(dot(n,L),0.);vec3 c=vec3(0);if(nl>0.&&tr(p,L,6.,60).x<0.)c+=a*nl*vec3(1.12,1.04,.92)*1.02;
 vec3 b=cosd(n);vec2 hb=tr(p,b,4.,50);vec3 il;if(hb.x>0.){vec3 q=p+b*hb.x;il=alb(hb.y)*.42;}else if(b.y<-.02)il=vec3(.6,.54,.45)*.6;else il=vec3(.72,.75,.8);c+=a*il*.85;
 vec3 rf=normalize(reflect(d,n)+(vec3(rnd(),rnd(),rnd())-.5)*.28);float fr=.035+.35*pow(1.-max(dot(-d,n),0.),5.);if(rf.y>0.&&tr(p,rf,3.,40).x<0.)c+=sky(rf)*fr;
 acc+=vec4(c,1.);}
o=acc;}`;

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const br = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  for (const name of names === "all" ? Object.keys(icon === "icon" ? ICON : OBJ) : names.split(",")) {
    const wide = name === "hero", H = +size, W = wide ? Math.round(H * 1.25) : H, t0 = Date.now();
    const page = await br.newPage();
    page.setDefaultTimeout(0);
    await page.setContent("<canvas></canvas>");
    const err = await page.evaluate(([fsrc, W, H]) => {
      const c = document.querySelector("canvas"); c.width = W; c.height = H;
      const g = (window.g = c.getContext("webgl2")); g.getExtension("EXT_color_buffer_float"); g.getExtension("EXT_float_blend");
      const pr = g.createProgram();
      for (const [t, s] of [[g.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}"], [g.FRAGMENT_SHADER, fsrc]]) {
        const sh = g.createShader(t); g.shaderSource(sh, s); g.compileShader(sh);
        if (!g.getShaderParameter(sh, g.COMPILE_STATUS)) return g.getShaderInfoLog(sh);
        g.attachShader(pr, sh);
      }
      g.linkProgram(pr); g.useProgram(pr);
      const tx = g.createTexture(); g.bindTexture(g.TEXTURE_2D, tx); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA32F, W, H);
      g.bindFramebuffer(g.FRAMEBUFFER, g.createFramebuffer()); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tx, 0);
      g.viewport(0, 0, W, H); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.enable(g.SCISSOR_TEST); window.pr = pr;
      g.uniform2f(g.getUniformLocation(pr, "res"), W, H);
      return g.getError() || "";
    }, [FS(OBJ[name]), W, H]);
    if (err) { console.log(name, "ERR", err); await page.close(); continue; }
    for (let k = 0; k < +passes; k++)
      for (let y = 0; y < H; y += 128)
        await page.evaluate(([k, y, W, wide]) => { g.uniform1f(g.getUniformLocation(pr, "seed"), k + 1); g.uniform1f(g.getUniformLocation(pr, "wide"), wide); g.scissor(0, y, W, 128); g.drawArrays(g.TRIANGLES, 0, 3); g.finish(); }, [k, y, W, wide ? 1 : 0]);
    const b64 = await page.evaluate(([W, H]) => {
      const f = new Float32Array(W * H * 4); g.readPixels(0, 0, W, H, g.RGBA, g.FLOAT, f);
      const u = new Uint8Array(f.buffer); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s);
    }, [W, H]);
    const raw = Buffer.from(b64, "base64"), f = new Float32Array(raw.buffer, raw.byteOffset, W * H * 4), px = Buffer.alloc(W * H * 4), N = +passes * 8;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = ((H - 1 - y) * W + x) * 4, j = (y * W + x) * 4, a = f[i + 3] / N;
      for (let c = 0; c < 3; c++) { let v = a > 0 ? f[i + c] / N / a : 0; v = v < .7 ? v : .7 + .3 * (1 - Math.exp(-(v - .7) / .3)); px[j + c] = 255 * Math.pow(Math.min(1, v), 1 / 2.2); }
      px[j + 3] = 255 * Math.min(1, a);
    }
    let img = sharp(px, { raw: { width: W, height: H, channels: 4 } });
    if (icon === "icon") img = sharp(await img.png().toBuffer()).trim().resize(184, 184, { fit: "contain", background: "#0000" }).extend({ top: 4, bottom: 4, left: 4, right: 4, background: "#0000" });
    await img.webp({ quality: 88, alphaQuality: 95 }).toFile(path.join(out, name + ".webp"));
    console.log(name, W, H, ((Date.now() - t0) / 1000).toFixed(1) + "s"); await page.close();
  }
  await br.close();
})();
