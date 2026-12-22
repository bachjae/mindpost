from anim import *
import rig
from rig import *
G={'a':1,'l':1}
_l,_h,_s=rig.limb,rig.hand,rig.shoe
def limb(a,b,L,bend,r,m):
    g=G['a'] if L>1 else G['l']
    if g<.06:return Vector((0,0,1))
    a=Vector(a);b=a.lerp(Vector(b),min(1,g));return _l(a,b,L*g,bend,r,m)
def hand(p,d,st,sg,roll=0):
    if G['a']<.45:return
    at=Vector((sg*(W/2-.03),0,ZC-.12+G.get('z',0)));return _h(at.lerp(Vector(p),min(1,G['a'])),d,st,sg,roll)
def shoe(p,yaw,pitch,sg):
    if G['l']<.4:return
    q=Vector((.42*sg,.02,Z0+.0)).lerp(Vector(p),G['l']);_s(tuple(q),yaw,pitch,sg)
rig.limb,rig.hand,rig.shoe=limb,hand,shoe
def born(t):
    G['a']=kf(t,(0,0),(.4,0),(.5,1.12),(.56,1),(1,1));G['l']=kf(t,(0,0),(.5,0),(.58,1),(1,1))
    if t<.17:return dict(eye=None,mouth=None,cheek=0,curl=1+.25*sn(t*6),lean=.02*sn(t*8)*(t>.08)),.42
    z=kf(t,(0,.42),(.17,.42),(.4,.42),(.52,.62),(.58,.62),(.66,0),(.72,0),(1,0))
    P=dict(eye='closed' if t<.23 or .27<t<.3 else ('wide' if t<.56 else 'open'),mouth='o' if .23<t<.4 else ('smile' if t<.42 else 'open'),mo=.3 if t<.4 else .6,cheek=1,look=(kf(t,(.28,0),(.31,-1),(.35,-1),(.38,1),(.42,1),(.46,0)),kf(t,(.28,0),(.5,0),(.56,-1),(.64,-1),(.7,0))),sq=kf(t,(0,1),(.17,1),(.22,1.05),(.28,1),(.38,1),(.44,.93),(.5,1.08),(.6,1.06),(.665,.8),(.73,1.07),(.8,1)),lean=.0)
    if t>.72:
        u=kf(t,(.72,0),(.79,1),(.93,1),(1,0));w=math.sin((t-.76)*60)*u;P.update(hr=mixv(RR,(1.6+.16*w,-.25,2.5),u),er=(1,0,-.25-.4*u),handr='open' if u>.45 else 'rest',mouth='open' if t<.96 else 'smile',eye='happy' if .8<t<.92 else 'open',lean=.04*u)
    elif t>.42:
        k=1-ss((t-.62)/.08);P.update(hl=mixv(RL,(-1.45,-.15,2.0),k),hr=mixv(RR,(1.45,-.15,2.0),k),handl='open' if k>.4 else 'rest',handr='open' if k>.4 else 'rest',fl=(-.42-.1*k,-.1*k,0),fr=(.42+.1*k,-.1*k,0))
    return P,z
N=48
if __name__=='__main__':
    s=setup(26);s.render.threads_mode='FIXED';s.render.threads=2;camera(4.5,1.75);w,a,b=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);S=int(sys.argv[4])if len(sys.argv)>4 else 720;st=int(sys.argv[5]) if len(sys.argv)>5 else 1
    e_=rig.eye;m_=rig.mouth
    rig.eye=lambda P,D,sg:e_(P,D,sg) if P['eye'] else None
    rig.mouth=lambda P,D:m_(P,D) if P['mouth'] else None
    for i in range(a,b,st):
        clear()
        if w=='born':
            P,z=born(i/(N-1));P['root']=(0,0,z);memo(P);render(f'../fr2/born-{i:02d}',S,S)
        else:
            G.update(a=1,l=1);k=(i-10)/10;memo(dict(rot=(0,0,.85*k),look=(1.0*k,.15),lean=.02*k,mouth='smile'));render(f'../fr2/turn-{i:02d}',S,S)
        print('DONE',w,i,flush=True)
