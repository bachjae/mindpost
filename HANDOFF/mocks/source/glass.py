from lib import *
B='#2f6bff'
def base(s=64):
    sc=reset(s,'#0a1020',.25);sc.cycles.max_bounces=14;sc.cycles.transmission_bounces=14
    area((-4,-3,5),(0,0,0),1.2,300,'#dfe9ff');area((4.5,1,1),(0,0,0),1.4,520,B);area((-3,4,-2),(0,0,0),2,240,'#5d8cff');area((0,-2,6),(0,0,0),.5,120);return sc
G=lambda:mat('#cfdcff',.04,trans=1,ior=1.42)
def Gl(e=9):return mat('#000000',.5,emit=B,es=e)
W=lambda e=16:mat('#000000',.5,emit='#a9c4ff',es=e)
def heart():
    g=G();ps=[add('uv_sphere',g,(0.05,0,-.35),rot=(0,.35,0),scale=(.92,.78,1.15)),add('uv_sphere',g,(-.5,-.1,.35),scale=(.6,.55,.6)),add('uv_sphere',g,(.55,.05,.38),scale=(.55,.52,.52)),
     tube([(.05,0,.2),(.05,0,.9),(.12,0,1.55),(.55,.1,1.75),(.92,.25,1.35),(.95,.35,.7)],.235,g),tube([(-.12,-.25,.3),(-.1,-.3,.8),(-.32,-.15,1.2),(-.8,.05,1.38)],.2,g),tube([(-.72,.1,.3),(-.78,.12,1.0),(-.78,.12,1.7)],.18,g),
     tube([(.1,0,1.5),(.02,0,1.75),(-.02,0,2.05)],.09,g),tube([(.36,.05,1.65),(.38,.05,1.85),(.42,.05,2.1)],.085,g)]
    o=join(ps);r=o.modifiers.new('r','REMESH');r.mode='VOXEL';r.voxel_size=.045;r.use_smooth_shade=True;c=o.modifiers.new('c','SMOOTH');c.factor=.6;c.iterations=9
    random.seed(4)
    for i in range(7):
        a=i/7*6.28;tube([(.3*math.cos(a)+.05,.28*math.sin(a),.25),(.5*math.cos(a)+.1,.45*math.sin(a),-.2),(.42*math.cos(a+.5)+.12,.35*math.sin(a+.5),-.8),(.1*math.cos(a+1)+.28,.1*math.sin(a+1),-1.25)],.014,Gl(14))
    add('uv_sphere',W(10),(.08,0,-.1),scale=.13)
def helix():
    g=G();n=46;P=[[],[]]
    for i in range(n):
        t=i/(n-1);a=t*math.pi*3.6;z=(t-.5)*3.8
        for k in(0,1):P[k].append((.72*math.cos(a+k*math.pi),.72*math.sin(a+k*math.pi),z))
    for k in(0,1):tube(P[k],.13,g)
    for i in range(2,n-1,3):
        p,q=Vector(P[0][i]),Vector(P[1][i]);mm=(p+q)/2;tube([p,(p+mm)/2,mm],.035,Gl(7));tube([mm,(q+mm)/2,q],.035,W(5))
def atom():
    g=G()
    for r in((1.25,0,0),(1.25,0,2.09),(1.25,0,4.19)):add('torus',g,(0,0,0),r,major_radius=1.55,minor_radius=.055,major_segments=120)
    random.seed(2)
    for i in range(11):
        v=Vector((random.gauss(0,1),random.gauss(0,1),random.gauss(0,1))).normalized()*.3;add('uv_sphere',g if i%2 else Gl(5),v,scale=.24)
    for r,a in(((1.25,0,0),.9),((1.25,0,2.09),2.6),((1.25,0,4.19),4.6)):
        v=Vector((1.55*math.cos(a),1.55*math.sin(a),0));v.rotate(Euler(r));add('uv_sphere',W(14),v,scale=.12)
def flask():
    g=G();lathe([(0,-1.25),(1.05,-1.25),(1.2,-1.12),(1.17,-.98),(.36,.55),(.34,1.35),(.42,1.45),(.36,1.47),(.28,1.36),(.3,.55),(1.08,-1.0),(1.1,-1.1),(1,-1.16),(0,-1.16)],g)
    liq=mat('#2f6bff',.02,trans=1,ior=1.33,emit=B,es=.55);lathe([(0,-1.13),(1.02,-1.12),(1.06,-1.03),(.74,-.38),(0,-.38)],liq)
    random.seed(3)
    for i in range(12):
        z=random.uniform(-1,1.2);r=max(.05,.75-.55*(z+1)) if z<.3 else .16;add('uv_sphere',W(7),(random.uniform(-r,r)*.8,random.uniform(-r,r)*.6,z),scale=random.uniform(.025,.075))
def globe():
    add('uv_sphere',G(),(0,0,0),scale=1.45,segments=96,ring_count=48)
    for i in range(6):add('torus',Gl(5),(0,0,0),(math.pi/2,0,i*math.pi/6),major_radius=1.36,minor_radius=.01,major_segments=100)
    for z in(-.9,-.45,0,.45,.9):add('torus',Gl(5),(0,0,z),major_radius=math.sqrt(1.36**2-z*z),minor_radius=.01,major_segments=100)
    random.seed(8);p=[]
    for i in range(9):
        a,b=random.uniform(3.6,5.9),random.uniform(-.8,.9);p.append(Vector((1.36*math.cos(a)*math.cos(b),1.36*math.sin(a)*math.cos(b),1.36*math.sin(b))));add('uv_sphere',W(16),p[-1],scale=.045)
def prism():
    o=add('cylinder',mat('#cfdcff',.02,trans=1,ior=1.5),(0,0,0),(math.pi/2,0,0),vertices=3,radius=1.45,depth=1.1,sm=False,bevel=.06);o.rotation_euler=(math.pi/2,0,0)
    tube([(-3,0,-.5),(-.35,0,.02)],.02,W(20))
    for i in range(7):tube([(-.35,0,.02),(.45,0,-.02),(3,0,-.3-i*.17)],.013,Gl(6+i))
def core(n=70,seed=5):
    add('uv_sphere',mat('#d5e1ff',.02,trans=1,ior=1.12),(0,0,0),scale=1.6,segments=96,ring_count=64)
    random.seed(seed);P=[]
    while len(P)<n:
        v=Vector([random.uniform(-1,1) for _ in range(3)])
        if .25<v.length<1:P.append(v*1.36)
    lit=int(n*.62);a,b=Gl(4),W(18);ln=Gl(1.6);dim=mat('#2a3a66',.3)
    e=bpy.data.objects.new('e',None);bpy.context.collection.objects.link(e)
    for i,p in enumerate(P):
        o=add('ico_sphere',b if i<lit and i%3==0 else a if i<lit else dim,p,scale=.045 if i%3==0 else .028,subdivisions=2);o.parent=e
        for q in sorted(P,key=lambda q:(q-p).length)[1:4]:
            if i<lit:
                t=tube([p,(p+q)/2,q],.0055,ln,res=2);t.parent=e
    return e
def place(fn,loc,sc=1,rot=0):
    b=set(bpy.context.scene.objects);fn();n=[o for o in bpy.context.scene.objects if o not in b];e=bpy.data.objects.new('e',None);bpy.context.collection.objects.link(e)
    for o in n:
        if not o.parent:o.parent=e
    e.location=loc;e.scale=(sc,)*3;e.rotation_euler=(0,0,rot);return e
def scene():
    s=base(34);s.cycles.max_bounces=10;s.cycles.transmission_bounces=9
    f=mat('#04070f',.16,coat=.3,bump=(1.4,.05,.02));add('plane',f,(0,0,0),scale=60)
    place(lambda:core(110,5),(2.7,0,2.35),1.42);place(helix,(-4.9,5.5,2.2),1.05,.4);place(flask,(-1.7,3.4,1.35),1.05);place(heart,(7.9,3.6,1.85),1.05,-.3);place(globe,(12.6,9.5,1.7),1.1);place(atom,(-8.8,7.6,2.2),1.0)
    random.seed(3)
    for i in range(50):add('uv_sphere',W(6),(random.uniform(-13,13),random.uniform(-2,14),random.uniform(.3,7)),scale=random.uniform(.008,.028),segments=10,ring_count=6)
    area((3,9,8),(3,0,2),5,900,B);area((-9,2,6),(-4,5,1),2,500,'#6f97ff')
    cam((1.0,-13.5,2.5),(1.0,2,2.55),38,dof=(13.6,1.6));K=float(os.environ.get('K','1'));render('glass-scene',int(1920*K),int(1080*K),False)
def spin(n=36):
    s=base(26);e=core();cam((0,-8.6,1.2),(0,0,0),62)
    for i in range(n):e.rotation_euler=(.25,0,i/n*2*math.pi);render('spin/%02d'%i,420,420,False)
if __name__=='__main__':
    if sys.argv[1:]==['scene']:scene();sys.exit()
    if sys.argv[1:]==['spin']:spin();sys.exit()
    w=sys.argv[1:] or ['heart','helix','atom','flask','globe','prism','core']
    for k in w:
        base(72);globals()[k]();cam((0,-8.6,1.2) if k!='prism' else (.8,-8.4,1),(0,0,.22 if k=='heart' else 0),62 if k!='prism' else 50);render('glass-'+k,640,640,False)
