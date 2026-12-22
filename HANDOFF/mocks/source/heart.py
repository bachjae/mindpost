from rig import *
import rig
MU,RD,BL='#f6a08f','#dd4337','#3f7fdf'
def H():
    M.update(mu=mat(MU,.42,coat=.35,sss=.08),rd=mat(RD,.38,coat=.4),bl=mat(BL,.38,coat=.4),rdd=mat('#9d241c',.7),bld=mat('#234f97',.7),fr=mat('#e65a4c',.6),fb=mat('#6b9ff0',.6),hot=mat('#ffd21f',.45,emit='#ffcb1f',es=.25),vl=mat('#fff3dc',.45,coat=.2))
def vessel(pts,r,m,dk,ends=(1,)):
    tube(pts,r,m)
    for e in ends:
        p=Vector(pts[-1 if e else 0]);q=Vector(pts[-2 if e else 1]);d=(p-q).normalized();rq=d.to_track_quat('Z','Y')
        t=add('torus',m,tuple(p),major_radius=r*.86,minor_radius=r*.2,major_segments=48,minor_segments=14);t.rotation_mode='QUATERNION';t.rotation_quaternion=rq
        c=add('cylinder',dk,tuple(p+d*.004),radius=r*.8,depth=.02,vertices=40);c.rotation_mode='QUATERNION';c.rotation_quaternion=rq
def vessels(front=-.12,back=.28):
    vessel([(-.98,back,.7),(-.98,back,1.3),(-.95,back,1.7),(-.93,back,2.12)],.23,M['bl'],M['bld'])
    vessel([(-.95,back+.1,-.2),(-1.0,back+.1,-.9),(-1.0,back+.1,-1.3),(-1.0,back+.1,-1.62)],.23,M['bl'],M['bld'])
    # aorta: up, over, and down behind
    vessel([(.12,back-.08,.7),(.06,back-.08,1.5),(.1,back,2.35),(.95,back+.1,2.55),(1.42,back+.25,1.9),(1.4,back+.4,1.2)],.29,M['rd'],M['rdd'],())
    for x,z in((.22,2.72),(.52,2.86),(.84,2.8)):vessel([(x,back,2.1),(x,back,2.4),(x+.01,back,z-.1),(x+.02,back,z)],.105,M['rd'],M['rdd'])
    vessel([(-.28,front,.75),(-.22,front,1.25),(.02,front,1.62),(.6,front-.02,1.72),(1.3,front,1.62),(1.85,front+.05,1.66)],.235,M['bl'],M['bld'])
    vessel([(.1,front+.1,1.5),(-.5,front+.25,1.62),(-1.1,front+.42,1.52),(-1.75,front+.45,1.58)],.19,M['bl'],M['bld'])
    for z in(.92,.5):vessel([(.9,back,z-.05),(1.3,back,z),(1.6,back,z+.04),(1.95,back,z+.08)],.145,M['rd'],M['rdd'])
OUT_=[(-1.32,.5),(-1.32,.95),(-.95,1.22),(-.4,1.12),(.05,1.05),(.5,1.18),(1.05,1.2),(1.42,.85),(1.46,.3),(1.42,-.3),(1.2,-.95),(.78,-1.6),(.42,-1.72),(.02,-1.5),(-.6,-1.1),(-1.12,-.55),(-1.28,-.02)]
RH=[(-1.08,.55),(-.98,.92),(-.62,.98),(-.3,.8),(-.24,.45),(-.42,.22),(-.36,.04),(-.13,-.18),(-.06,-.6),(.1,-1.14),(-.1,-1.26),(-.55,-.95),(-.92,-.5),(-1.0,-.12),(-.86,.05),(-.86,.22),(-1.04,.34)]
LH=[(.36,.5),(.36,.82),(.66,.98),(1.0,.96),(1.2,.72),(1.18,.42),(1.0,.24),(.97,.06),(1.06,-.2),(1.02,-.62),(.8,-1.1),(.56,-1.32),(.4,-1.1),(.3,-.62),(.26,-.18),(.5,.05),(.52,.22)]
RH=[((x+.62)*1.2-.65+(-.12 if z<-1 else 0),(z+.1)*1.07-.1) for x,z in RH]
LH=[((x-.74)*1.14+.76,(z+.1)*1.05-.1) for x,z in LH]
def floor_(pts,lo,m):
    cx=sum(p[0] for p in pts)/len(pts);P=[]
    n=len(pts);Z=.14
    for i in range(n):
        a,b=pts[i],pts[(i+1)%n];ins=lambda p:(p[1]<=Z) if lo else (p[1]>=Z)
        if ins(a):P.append(a)
        if ins(a)!=ins(b):t=(Z-a[1])/(b[1]-a[1]);P.append((a[0]+(b[0]-a[0])*t,Z))
    c=(sum(p[0] for p in P)/len(P),sum(p[1] for p in P)/len(P));P=[((x-c[0])*1.13+c[0],Z if abs(z-Z)<1e-6 else (z-c[1])*1.1+c[1]) for x,z in P]
    k=len(P);mesh([(x,.2,z) for x,z in P],[tuple(range(k))],m,sm=False);return c
def loop(c,pts):
    s=c.splines.new('NURBS');s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts):p.co=(*q,0,1)
    s.use_cyclic_u=True;s.order_u=3;s.resolution_u=14
def slab(loops,m,y,ext,bev):
    c=bpy.data.curves.new('s','CURVE');c.dimensions='2D';c.fill_mode='BOTH';c.extrude=ext;c.bevel_depth=bev;c.bevel_resolution=6
    for l in loops:loop(c,l)
    o=bpy.data.objects.new('s',c);bpy.context.collection.objects.link(o);o.rotation_euler=(math.pi/2,0,0);o.location=(0,y,0);c.materials.append(m);return o
def cut(hot=None,open_=False):
    vessels(front=-.02,back=.5)
    slab([OUT_,RH,LH],M['mu'],0,.3,.08);slab([OUT_],M['mu'],.42,.06,.04)
    f=lambda n,col:M['hot'] if hot==n else col
    C={}
    for n,p,lo,col in(('ra',RH,0,M['fb']),('rv',RH,1,M['fb']),('la',LH,0,M['fr']),('lv',LH,1,M['fr'])):C[n]=floor_(p,lo,f(n,col))
    global CC;CC=C
    # leaflets
    a=.62 if open_ else .12
    for x,s in((-.95,1),(-.36,-1),(.48,1),(1.04,-1)):
        L=.3;tube([(x-s*.05,-.12,.15),(x+s*L*.4,-.12,.15-L*a*.35),(x+s*L*.95,-.12,.13-L*a)],.05,M['vl'],radii=[1.1,1,.55]);tube([(x-s*.05,.1,.15),(x+s*L*.4,.1,.15-L*a*.35),(x+s*L*.95,.1,.13-L*a)],.05,M['vl'],radii=[1.1,1,.55])
def whole():
    b=[]
    for l,s,r in(((.08,0,-.3),(1.18,.82,1.32),-.42),((-.72,.05,.62),(.62,.6,.6),0),((.82,.12,.66),(.6,.58,.56),0),((.0,0,.45),(.8,.6,.6),0),((.42,-.02,-1.0),(.62,.52,.75),-.3)):
        o=add('uv_sphere',M['mu'],l,(0,r,0),segments=48,ring_count=32);o.scale=s;bpy.ops.object.transform_apply(location=False,rotation=True,scale=True);b.append(o)
    o=join(b);r=o.modifiers.new('r','REMESH');r.mode='VOXEL';r.voxel_size=.035;r.use_smooth_shade=True;m=o.modifiers.new('c','SMOOTH');m.factor=.7;m.iterations=22
    vessels(front=-.18,back=.18)
    dg=bpy.context.evaluated_depsgraph_get();ev=o.evaluated_get(dg)
    for pts,mt,r0 in(([(.0,.8),(.12,.3),(.3,-.2),(.52,-.75),(.66,-1.3)],M['rd'],.05),([(.2,.08),(.02,-.25),(-.12,-.6),(-.1,-.95)],M['rd'],.038),([(.33,-.28),(.6,-.36),(.88,-.6),(.98,-.9)],M['rd'],.036),([(-1.0,.18),(-.62,.02),(-.3,.12),(-.06,.4)],M['bl'],.05)):
        Q=[]
        for k in range(33):
            u=k/32*(len(pts)-1);i=min(int(u),len(pts)-2);w=u-i;g=lambda j:Vector(pts[max(0,min(len(pts)-1,j))])
            a,b,c,d=g(i-1),g(i),g(i+1),g(i+2);v=.5*(2*b+(c-a)*w+(2*a-5*b+4*c-d)*w*w+(3*b-a-3*c+d)*w**3)
            ok,loc,_,_=ev.ray_cast(Vector((v.x,-6,v.y)),Vector((0,1,0)))
            if ok:Q.append((v.x,loc.y-.02,v.y))
        tube(Q,r0,mt,radii=[1-.55*k/len(Q) for k in range(len(Q))])
def lights():
    area((-4,-6,6),(0,0,0),4.5,560,'#fffdf8');area((5,-4,2),(0,0,0),4,150,'#eaf1ff');area((3,5,5),(0,0,0),3,420)
def go(n,w,h,o,loc,to=(0,0,.5)):cam(loc,to,50,ortho=o);render('../kit2/'+n,w,h)
if __name__=='__main__':
    os.makedirs('kit2',exist_ok=True);a=sys.argv[1:];q=float(os.environ.get('Q','1'))
    s=reset(int(36*q)+6,'#ffffff',.62);s.view_settings.view_transform='Standard';s.render.threads_mode='FIXED';s.render.threads=2
    for n in a:
        clear();[bpy.data.objects.remove(o,do_unlink=True) for o in list(bpy.context.scene.objects)];lights();mats();H()
        if n=='whole':whole();go('heart',int(900*q),int(1000*q),5.2,(-5,-14,3.5))
        else:
            cut(None if n=='base' else n,n=='open');go('cut-'+n,int(900*q),int(1080*q),5.1,(-1.6,-15,2.6))
            if n=='base':
                from bpy_extras.object_utils import world_to_camera_view as w2c;import json;bpy.context.view_layer.update();json.dump({k:[round(100*q.x,1),round(100*(1-q.y),1)] for k,v in CC.items() for q in [w2c(s,s.camera,Vector((v[0],-.1,v[1])))]},open('cut.json','w'))
        print('DONE',n,flush=True)
