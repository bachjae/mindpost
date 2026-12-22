import sys;sys.argv=[sys.argv[0]]+sys.argv[1:]
import kit
from kit import *
import json
from bpy_extras.object_utils import world_to_camera_view as w2c
K=float(os.environ.get('K','1'));GR=os.environ.get('GR','#ffd862')
s=reset(int(26 if K<.6 else 34),'#ffffff',.55);s.view_settings.view_transform='Standard';mats()
amp,step=1.75,2.75;N=13
P=[(amp*math.sin(i*1.05+.4),i*step) for i in range(-3,N+4)]
add('plane',mat(GR,.9),scale=80)
Q=[]
for i in range(1,len(P)-2):
    for k in range(18):
        u=k/18;p=[Vector(P[j]) for j in(i-1,i,i+1,i+2)];Q.append(.5*(2*p[1]+(p[2]-p[0])*u+(2*p[0]-5*p[1]+4*p[2]-p[3])*u*u+(3*p[1]-p[0]-3*p[2]+p[3])*u**3))
def rib(w,z,m,th):
    vs=[]
    for i,p in enumerate(Q):
        q=(Q[min(i+1,len(Q)-1)]-Q[max(i-1,0)]).normalized();n=Vector((-q.y,q.x))
        for a in(-w,w):vs.append((p.x+n.x*a,p.y+n.y*a,z))
    o=mesh(vs,[(i*2,i*2+2,i*2+3,i*2+1) for i in range(len(Q)-1)],m,sm=False);so=o.modifiers.new('s','SOLIDIFY');so.thickness=th;so.offset=-1;o.location.z=th
rib(1.62,0,mat('#fffaf0',.8),.14)
# ruler ticks along both edges, like a tape measure
tk=mat('#e8d9b0',.9)
for i in range(6,len(Q)-6,3):
    q=(Q[i+1]-Q[i-1]).normalized();n=Vector((-q.y,q.x));L=.34 if i%9==0 else .18
    for sg in(-1,1):
        c=Q[i]+n*sg*(1.55-L/2);box(tk,(c.x,c.y,.142),(L,.045,.012),0,(0,0,math.atan2(n.y,n.x)))
random.seed(12);used=[]
def free(x,y,d):return min((p.x-x)**2+(p.y-y)**2 for p in Q)>d*d
def pencil(x,y,s,c):
    H=2.4*s;add('cylinder',c,(x,y,H/2),radius=.3*s,depth=H,vertices=6,sm=False,bevel=.02);add('cone',mat('#f0cf9a',.7),(x,y,H+.33*s),radius1=.29*s,radius2=.07*s,depth=.66*s,vertices=36);add('cone',M['ks'],(x,y,H+.72*s),radius1=.075*s,radius2=.008,depth=.18*s,vertices=16);add('cylinder',M['ks'] if c is not M['ks'] else M['y'],(x,y,.16*s),radius=.33*s,depth=.32*s,vertices=36,bevel=.03)
def stack(x,y,r,n=3):
    C=[M['ks'],M['c'],M['y'],M['d']];random.shuffle(C);z=0
    for i in range(n):
        w=1.95-i*.16;a=r+random.uniform(-.25,.25);c=C[i%4];box(c,(x,y,z+.035),(w,w*.72,.06),.02,(0,0,a));box(c,(x,y,z+.345),(w,w*.72,.06),.02,(0,0,a));box(M['pg'],(x+.05*math.cos(a),y+.05*math.sin(a),z+.19),(w-.06,w*.66,.26),.02,(0,0,a));box(c,(x-(w/2-.03)*math.cos(a),y-(w/2-.03)*math.sin(a),z+.19),(.07,w*.72,.36),.03,(0,0,a));z+=.385
def eraser(x,y,r):box(M['c'],(x,y,.26),(1.35,.62,.5),.1,(0,0,r));box(M['ks'],(x-.2*math.cos(r),y-.2*math.sin(r),.26),(.78,.65,.53),.04,(0,0,r))
def pad_(x,y,r):
    box(M['y'],(x,y,.2),(1.35,1.35,.4),.05,(0,0,r));box(M['d'],(x,y,.05),(1.37,1.37,.1),.03,(0,0,r))
def clip_(x,y,r):
    o=tube([(-.28,.7,.09),(-.28,-.5,.09),(-.26,-.86,.09),(0,-.95,.09),(.26,-.86,.09),(.28,-.5,.09),(.28,.62,.09),(.26,.92,.09),(.03,1.0,.09),(-.17,.92,.09),(-.19,.62,.1),(-.19,-.35,.12),(-.16,-.6,.12),(.02,-.66,.12),(.17,-.6,.12),(.19,-.35,.12),(.19,.5,.12)],.05,M['ks']);o.location=(x,y,0);o.rotation_euler=(0,0,r);o.scale=(1.1,)*3
def ballp(x,y):add('uv_sphere',M['c'],(x,y,.42),scale=.42,segments=48,ring_count=24)
def cup(x,y):
    lathe([(0,.05),(.72,.05),(.76,.12),(.82,1.5),(.76,1.54),(.7,1.5),(.66,.2),(0,.15)],M['ks'],(x,y,0));z=.35
    for a,c in((.4,M['y']),(2.4,M['c']),(4.3,M['d'])):
        e=bpy.data.objects.new('e',None);bpy.context.collection.objects.link(e);b=[add('cylinder',c,(0,0,1.2),radius=.15,depth=2.2,vertices=6,sm=False,bevel=.01),add('cone',mat('#f0cf9a',.7),(0,0,2.48),radius1=.145,radius2=.03,depth=.38,vertices=24),add('cone',M['ks'],(0,0,2.7),radius1=.035,radius2=.004,depth=.09,vertices=12)]
        for o in b:o.parent=e
        e.location=(x+.2*math.cos(a),y+.2*math.sin(a),.2);e.rotation_euler=(-.18*math.sin(a),.18*math.cos(a),0)
tries=0
while tries<3000:
    tries+=1;x,y=random.uniform(-6.6,6.6),random.uniform(-9,N*step+13);k=random.random();d=2.75
    if not free(x,y,d) or any((x-a)**2+(y-b)**2<(1.62)**2 for a,b in used):continue
    used.append((x,y))
    if k<.36:
        pencil(x,y,random.uniform(.75,1.15),random.choice((M['y'],M['ks'],M['c'],M['d'])))
    elif k<.56:stack(x,y,random.uniform(-.7,.7),random.choice((2,3,3,4)))
    elif k<.68:eraser(x,y,random.uniform(-.8,.8))
    elif k<.8:pad_(x,y,random.uniform(-.5,.5))
    elif k<.88:clip_(x,y,random.uniform(-1,1))
    elif k<.94:ballp(x,y)
    else:cup(x,y)
q=Vector((.5,.6,-1)).to_track_quat('-Z','Y').to_euler();sun(q,2.1,'#fff4da',.1);area((-6,-6,14),(0,10,0),12,800)
WW,HH=1080,2700
c=cam((0,13-22,26),(0,13,0),50,ortho=HH/WW*8.9);c.location=(0,14-21.8,26);c.rotation_euler=(math.radians(40),0,0)
s.render.resolution_x=WW;s.render.resolution_y=HH;bpy.context.view_layer.update()
json.dump([[round(v,4) for v in (lambda q:(q.x,1-q.y))(w2c(s,c,Vector((x,y,.14))))] for x,y in P[3:]],open('map2.json','w'))
s.view_layers[0].cycles.use_denoising=True
render('m2-map',int(WW*K),int(HH*K),False)
