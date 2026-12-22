import sys;sys.argv=[sys.argv[0]]+sys.argv[1:]
import kit
from kit import *
import json
from bpy_extras.object_utils import world_to_camera_view as w2c
K=float(os.environ.get('K','1'));GR=os.environ.get('GR','#ffffff')
s=reset(int(26 if K<.6 else 34),'#ffffff',.55);s.view_settings.view_transform='Standard';mats()
amp,step=1.75,2.75;N=13
P=[(amp*math.sin(i*1.05+.4),i*step) for i in range(-3,N+4)]
add('plane',mat('#fdfcf9',.95),scale=80)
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
import heart
from heart import whole,H,vessel
WH=mat('#ffffff',.85);LN=mat('#cfdcf0',.9);PC=mat('#8d93a3',.95)
for i in range(-10,60):box(LN,(0,i*1.02,.002),(40,.035,.004),0)
box(mat('#f2b5ab',.9),(-2.95,20,.003),(.045,120,.005),0)
# pencilled route, dashed
for i in range(4,len(Q)-4,4):
    for sg in(-1,1):
        a=Q[i];b=Q[i+2];q=(b-a);n=Vector((-q.y,q.x)).normalized()*.86*sg;c=(a+b)/2+n;box(PC,(c.x,c.y,.004),(q.length*.92,.05,.006),0,(0,0,math.atan2(q.y,q.x)))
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

F='/tmp/mindpost-mocks/fnt/NanumPenScript-Regular.ttf'
def hw(t,x,y,sz=.95,r=.08):text(t,PC,(x,y,.012),sz,(0,0,r),.004,0,F)
def par(fn,loc,rot,sc):
    b=set(bpy.context.scene.objects);fn();e=bpy.data.objects.new('e',None);bpy.context.collection.objects.link(e)
    for o in [o for o in bpy.context.scene.objects if o not in b and o is not e and not o.parent]:o.parent=e
    e.location=loc;e.rotation_euler=rot;e.scale=(sc,)*3
def cell(x,y,z=.17,r=.42,t=(0,0,0)):
    lathe([(0,.07),(.18,.09),(.3,.15),(.38,.19),(.46,.13),(.48,.0),(.46,-.13),(.38,-.19),(.3,-.15),(.18,-.09),(0,-.07)],M['rd'],(x,y,z)).rotation_euler=t;bpy.context.scene.objects[-1].scale=(r/.48,)*3
def marker(x,y,r):
    def f():
        b=[add('cylinder',M['y'],(0,0,.0),(0,math.pi/2,0),radius=.27,depth=1.9,vertices=48,bevel=.05),add('cylinder',M['ks'],(1.25,0,0),(0,math.pi/2,0),radius=.29,depth=.8,vertices=48,bevel=.06),add('cylinder',M['ks'],(-.98,0,0),(0,math.pi/2,0),radius=.24,depth=.12,vertices=48,bevel=.03)]
    par(f,(x,y,.29),(0,0,r),1)
def pencil_flat(x,y,r):
    def f():add('cylinder',M['y'],(0,0,0),(0,math.pi/2,0),radius=.14,depth=2.6,vertices=6,sm=False,bevel=.01);add('cone',mat('#f0cf9a',.7),(1.5,0,0),(0,math.pi/2,0),radius1=.135,radius2=.03,depth=.42,vertices=30);add('cone',M['ks'],(1.75,0,0),(0,math.pi/2,0),radius1=.032,radius2=.004,depth=.1,vertices=16);add('cylinder',M['c'],(-1.4,0,0),(0,math.pi/2,0),radius=.14,depth=.24,vertices=30,bevel=.03)
    par(f,(x,y,.15),(.2,0,r),1)
def steth(x,y):
    tube([(x-1.3,y+1.6,.09),(x-1.1,y+.5,.09),(x-.4,y-.1,.09),(x+.2,y+.5,.09),(x-.1,y+1.2,.12),(x+.7,y+1.5,.09),(x+1.1,y+.6,.09),(x+.8,y-.3,.09)],.085,M['ks'])
    add('cylinder',M['y'],(x+.72,y-.62,.12),radius=.42,depth=.22,vertices=64,bevel=.05);add('cylinder',M['c'],(x+.72,y-.62,.24),radius=.3,depth=.05,vertices=64,bevel=.02)
H();par(whole,(2.62,11.6,1.02),(-.42,.05,-.12),.56)
hw('the heart',2.0,9.1,.82)
cell(-2.2,14.6);cell(-1.35,15.35,.17,.3);cell(-2.75,15.6,.34,.36,(.9,.2,0))
pass
marker(-2.45,8.2,.35);pad_(2.7,7.2,.2);pad_(2.55,7.35,-.1)
pencil_flat(-1.6,2.6,-.5);clip_(3.0,4.6,.5)
steth(-1.9,19.2);hw('lub, dub',-2.0,17.6,.72,.04)
stack(2.75,20.3,.35,3)
cell(2.5,25.2);cell(3.1,24.5,.17,.34);marker(-2.3,25.6,-.6);stack(-2.4,31.5,-.2,2);eraser(2.4,30.4,.4);pencil_flat(-1.4,37,.6);clip_(2.6,36,-.4);cell(-2.6,-1.6);eraser(2.5,-.8,-.3)
q=Vector((.5,.6,-1)).to_track_quat('-Z','Y').to_euler();sun(q,1.75,'#fffaf0',.09);area((-6,-6,14),(0,10,0),12,500)
WW,HH=1080,2700
c=cam((0,13-22,26),(0,13,0),50,ortho=HH/WW*8.9);c.location=(0,14-21.8,26);c.rotation_euler=(math.radians(40),0,0)
s.render.resolution_x=WW;s.render.resolution_y=HH;bpy.context.view_layer.update()
pr=lambda x,y,z=.14:(lambda q:[round(q.x,4),round(1-q.y,4)])(w2c(s,c,Vector((x,y,z))))
json.dump(dict(p=[pr(x,y) for x,y in P[3:]],q=[pr(p.x,p.y,0) for p in Q[::3]]),open('map3.json','w'))
0 and json.dump([[round(v,4) for v in (lambda q:(q.x,1-q.y))(w2c(s,c,Vector((x,y,.14))))] for x,y in P[3:]],open('map2.json','w'))
s.render.threads_mode='FIXED';s.render.threads=int(os.environ.get('T','2'));s.view_layers[0].cycles.use_denoising=True
render('m3-map',int(WW*K),int(HH*K),False)
