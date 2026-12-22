from rig import *
import json
sn=lambda x:math.sin(2*math.pi*x);cs=lambda x:math.cos(2*math.pi*x)
def ss(x):x=max(0,min(1,x));return x*x*(3-2*x)
def mixv(a,b,k):return tuple(mixv(p,q,k) for p,q in zip(a,b)) if hasattr(a,'__len__') else a+(b-a)*k
def kf(t,*K):
    if t<=K[0][0]:return K[0][1]
    for (a,u),(b,v) in zip(K,K[1:]):
        if t<=b:return mixv(u,v,ss((t-a)/(b-a)))
    return K[-1][1]
RL,RR=(-1.42,-.12,.95),(1.42,-.12,.95)
def idle(t):
    s=sn(t);bl=.68<t<.75;lx=kf(t,(0,0),(.2,0),(.27,.8),(.42,.8),(.5,-.5),(.62,-.5),(.68,0),(1,0))
    return dict(sq=1+.016*s,lean=.012*sn(t),hl=(-1.42-.02*s,-.12,.95+.045*s),hr=(1.42+.02*s,-.12,.95+.045*s),look=(lx,0),eye='closed' if bl else 'open')
def wave(t):
    u=kf(t,(0,0),(.16,1),(.84,1),(1,0));w=math.sin(t*2*math.pi*3.5)*u
    return dict(hr=mixv(RR,(1.6+.2*w,-.25,2.5+.05*abs(w)),u),er=(1,0,-.25-.4*u),handr='open' if u>.45 else 'rest',lean=.045*u,rot=(0,0,-.1*u),sq=kf(t,(0,1),(.08,.94),(.2,1.04),(.32,1),(1,1)),eye='happy' if .34<t<.72 else 'open',mouth='open' if u>.4 else 'smile',mo=.55,pr=.0,root=(0,0,0))
def talk(t):
    m=[.35,.7,.45,.15,.6,.85,.3,.55,.2,.65][int(t*10)%10]
    return dict(mouth='open',mo=m,mw=.82+.12*sn(t*2),nod=-.03*sn(t*2),sq=1+.012*sn(t*2),hl=(-1.3,-.35,1.25+.1*sn(t)),hr=(1.38,-.4,1.45+.13*sn(t+.3)),er=(1,0,-1),handr='open',lean=.03*sn(t),eye='closed' if .5<=t<.56 else 'open')
def think(t):
    lx=kf(t,(0,-1),(.36,-1),(.46,1),(.86,1),(1,-1));tap=max(0,sn(t*3))
    return dict(EXP['think'],look=(lx,1.1),brow=(.03,.2,.05*(-lx)),hl=(-.3,-.62,1.1+.035*sn(t*3)),el=(-1,-.4,-1),lean=-.045+.012*sn(t),pr=.32*tap,sq=1+.01*sn(t),hr=(1.36,-.05,.98))
def cheer(t):
    z=kf(t,(0,0),(.14,0),(.3,.78),(.46,0),(.58,0),(.69,.3),(.8,0),(1,0));sq_=kf(t,(0,1),(.12,.83),(.2,1.12),(.32,1.03),(.44,1.05),(.5,.86),(.58,.92),(.66,1.06),(.79,1),(.84,.93),(.92,1),(1,1))
    u=kf(t,(0,0),(.1,-.12),(.24,1),(.84,1),(1,0));a=max(0,u);sp=min(1,z*2);w=.07*sn(t*4)*a
    return dict(root=(0,0,z),sq=sq_,eye='happy' if .16<t<.92 else 'open',mouth='open' if .14<t<.94 else 'smile',mo=.45+.45*a,hl=mixv(RL,(-1.42-w,-.15,2.62),a) if u>=0 else (-1.4,.05,.85),hr=mixv(RR,(1.42+w,-.15,2.62),a) if u>=0 else (1.4,.05,.85),el=(-1,0,-.5),er=(1,0,-.5),handl='open' if a>.4 else 'rest',handr='open' if a>.4 else 'rest',fl=(-.42-.2*sp,0,.05*sp),fr=(.42+.2*sp,0,.14*sp),pr=.55*sp,pl=.3*sp,rot=(0,0,.12*sn(t)*a))
def oops(t):
    k=ss((t-.12)/.2);sh=.09*math.sin((t-.28)*2*math.pi*6)*max(0,1-abs(t-.42)/.2)
    return dict(sq=kf(t,(0,1),(.1,.86),(.22,1.03),(.34,.97),(1,.96)),eye='squeeze' if .06<t<.42 else 'open',lid=(.12*k,.12*k),lidtilt=-.5,look=(0,-.5),mouth='wobble' if t>.06 else 'smile',brow=(.0,-.75) if t>.42 else None,hl=mixv(RL,(-1.12,-.42,2.05),k),hr=mixv(RR,(1.12,-.42,2.05),k),el=(-1,0,.1),er=(1,0,.1),handl='rest',handr='rest',rot=(0,0,sh),lean=sh*.6,cheek=1)
def point(t):
    u=kf(t,(0,0),(.1,-.1),(.3,1),(1,1));a=max(0,u);b=.05*sn(t*2)*(t>.3)
    return dict(sq=kf(t,(0,1),(.12,.9),(.28,1.07),(.42,.99),(1,1)),root=(0,0,kf(t,(0,0),(.14,0),(.26,.16),(.36,0),(1,0))),hr=mixv(RR,(1.62,-.4,2.42+b),a),er=(1,0,-.8),handr='point' if a>.3 else 'rest',eye='wide' if .14<t<.45 else 'open',brow=(.1,0) if .14<t<.5 else None,mouth='open' if t>.16 else 'smile',mo=.3+.2*(sn(t*3)>0),mw=.85,lean=.03*a,look=(.5*a,.5*a))
def walk(t):
    def ft(p):
        y=.36*cs(p);z=max(0,.26*math.sin(2*math.pi*p));return y,z,.5*math.sin(2*math.pi*p) if z>0 else 0
    yl,zl,pl=ft(t);yr,zr,pr=ft(t+.5);sw=cs(t)
    return dict(rot=(0,0,.62),root=(0,0,.05*abs(sn(t))),fl=(-.36,-yl,zl),fr=(.36,-yr,zr),pl=pl*.6,pr=pr*.6,yl=0,yr=0,hl=(-1.32,.45*-sw*-1-.1,1.0+.1*abs(sw)),hr=(1.32,.45*-sw-.1,1.0+.1*abs(sw)),lean=.035*sn(t),nod=-.05,sq=1+.025*cs(t*2),mouth='open',mo=.4,mw=.85,eye='closed' if .7<t<.78 else 'open')
def read(t):
    fl=kf(t,(0,0),(.72,0),(.9,1),(1,1));fl=fl if .72<t<.93 else None
    return dict(prop=['glasses',('book',(0,-1.02,.84),fl)],hl=(-.8,-1.0,.74),hr=(.8,-1.0,.74) if fl is None else (.78-1.1*fl,-1.15,.95+.5*math.sin(fl*3.14)),el=(-1,0,-.6),er=(1,0,-.6),look=(kf(t,(0,-.8),(.3,.8),(.36,-.8),(.66,.8),(.74,.4),(1,-.8)),-1.0),mouth='smile' if t<.7 else 'open',mo=.2,nod=-.04,sq=1+.012*sn(t),brow=(.02+.03*(sn(t)>0),0))
def write(t):
    x=.18*sn(t*3);z=.07*sn(t*5+.1);h=(.62+x*.6,-1.02,1.18+z*.6)
    return dict(EXP['focus'],lid=(.16,.16),lidtilt=.1,brow=(.0,.12),mouth='smirk',look=(-.35+x,-1),hl=(-.92,-.85,.82),el=(-1,0,-.5),hr=h,er=(1,0,-.4),prop=[('pencil',(-.02+x*.6,-1.16,1.0+z*.6),(.62,.1,.42)),('pad',)],lean=-.02+.01*sn(t*3),nod=-.04,sq=1+.012*sn(t))
def sleep(t):
    b=sn(t);return dict(EXP['sleepy'],prop=['night'],sq=1+.035*b,mo=.05+.25*max(0,b),mw=.6+.3*max(0,b),lean=-.07+.02*b,rot=(0,-.06,.18),hl=(-1.3,-.15,.8+.05*b),hr=(1.36,-.15,.82+.05*b),nod=-.05)
def dance(t):
    s=sn(t);b=abs(sn(t))
    return dict(EXP['joy'],mo=.6,root=(.16*s,0,.1*b),lean=.13*s,sq=.95+.09*b,hl=(-1.45,-.2,1.75+.75*s),hr=(1.45,-.2,1.75-.75*s),el=(-1,0,-.5),er=(1,0,-.5),handl='open',handr='open',fl=(-.42-.16*s,0,.16*max(0,s)),fr=(.42-.16*s,0,.16*max(0,-s)),rot=(0,0,-.22*s))
def listen(t):
    s=sn(t*2);return dict(prop=['phones'],eye='closed',mouth='smile',lean=.075*sn(t),sq=1+.022*s,rot=(0,0,-.1*sn(t)),hl=(-1.42,-.12,.98+.08*s),hr=(1.42,-.12,.98-.08*s),pr=.35*max(0,s))
def spin(t):return dict(rot=(0,0,2*math.pi*t))
A={'idle':(idle,30,12,1),'wave':(wave,30,18,0),'talk':(talk,20,12,1),'think':(think,30,12,1),'cheer':(cheer,32,20,0),'oops':(oops,28,18,0),'point':(point,24,16,0),'walk':(walk,18,20,1),'read':(read,30,11,1),'write':(write,20,14,1),'sleep':(sleep,24,9,1),'dance':(dance,24,18,1),'listen':(listen,24,12,1),'spin':(spin,24,12,1)}
def pads(P,D):
    e=box(M['ks'],(-.38,-1.0,.98),(.98,.05,1.12),.03,(-.35,0,.08));box(M['c'],(-.38,-1.045,.965),(.84,.05,.96),.015,(-.35,0,.08))
    for i in range(3):box(M['y'] if i==0 else M['p'],(-.42,-1.075-.0+(.22-i*.2)*.36*-1+.0,1.2-i*.2),(.56-.1*i,.03,.06),.01,(-.35,0,.08))
import rig;_p=rig.props
def props2(P,D):
    if ('pad',) in P['prop']:pads(P,D)
    _p(dict(P,prop=[q for q in P['prop'] if q!=('pad',)]),D)
rig.props=props2
if __name__=='__main__':
    a=sys.argv[1:];os.makedirs('fr',exist_ok=True)
    if a[0]=='test':
        setup(16);camera(4.5,1.75)
        for n in a[1:]:
            f,N,_,_=A[n]
            for j in range(6):clear();memo(f(j/6*(1 if A[n][3] else 1.15)));render(f'../fr/T-{n}-{j}',200,200)
    elif a[0]=='json':json.dump({k:dict(n=v[1],fps=v[2],loop=v[3],z=[round(v[0](i/(v[1] if v[3] else v[1]-1)).get('root',(0,0,0))[2],3) for i in range(v[1])]) for k,v in A.items()},open('anim.json','w'))
    else:
        setup(26);camera(4.5,1.75)
        for n in a:
            f,N,_,lp=A[n]
            for i in range(N):clear();memo(f(i/(N if lp else N-1)));render(f'../fr/{n}-{i:02d}',440,440)
            print('DONE',n,flush=True)
