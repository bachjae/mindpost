from lib import *
Y='#ffc21a'
def memo(pose):
    y=mat(Y,.55,sss=.15,bump=(60,.08,.004));k=mat('#17150f',.25,coat=1);w=mat('#ffffff',.2,emit='#ffffff',es=.6);foot=mat('#17150f',.5);fold=mat('#e09a00',.6)
    # body: thick rounded note, bent a little, with a turned corner
    N=40;W=2;H=2.05;T=.34;vs=[];fs=[]
    bpy.ops.mesh.primitive_cube_add();o=bpy.context.object;o.scale=(W/2,T/2,H/2);bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.subdivide(number_cuts=24);bpy.ops.object.mode_set(mode='OBJECT')
    lean={'cheer':.06,'think':-.05,'oops':-.02}.get(pose,0)
    for v in o.data.vertices:
        x,yy,z=v.co
        # superellipse corners
        n=7;f=(abs(x/(W/2))**n+abs(z/(H/2))**n)**(1/n) if (x or z) else 1
        m=max(abs(x/(W/2)),abs(z/(H/2)));
        if f>0:x*=m/f if f else 1;z*=m/f if f else 1
        edge=max(abs(x)/(W/2),abs(z)/(H/2));yy*=1-.5*max(0,edge-.72)/.28*.9
        c=max(0,(x+ -z)-1.12);yy-=c*c*1.5+c*.35 if c>0 else 0   # curl of lower right corner toward viewer
        yy+=.10*(z/(H/2))**2;x+=lean*z
        v.co=(x,yy,z)
    s=o.modifiers.new('s','SUBSURF');s.levels=s.render_levels=1;o.data.materials.append(y);smooth(o);o.location=(0,0,1.65)
    zc=1.8;fy=-.19
    ex=.36
    def eye(x,z,sx=.125,sz=.2,look=(0,0)):
        add('uv_sphere',k,(x,fy,z),scale=(sx,.075,sz),segments=40,ring_count=24)
        add('uv_sphere',w,(x+.035+look[0]*.05,fy-.07,z+.075+look[1]*.05),scale=(.036,.02,.045))
    if pose=='sleep':
        for x in(-ex,ex):tube([(x-.14,fy-.03,zc+.02),(x-.07,fy-.05,zc-.05),(x+.07,fy-.05,zc-.05),(x+.14,fy-.03,zc+.02)],.028,k)
    elif pose=='cheer':
        for x in(-ex,ex):tube([(x-.15,fy-.03,zc-.03),(x-.08,fy-.05,zc+.13),(x+.08,fy-.05,zc+.13),(x+.15,fy-.03,zc-.03)],.034,k)
    else:
        lk={'think':(-1,1.2),'oops':(0,0)}.get(pose,(0,0));dx={'think':-.05}.get(pose,0);dz={'think':.09}.get(pose,0)
        for x in(-ex,ex):eye(x+dx,zc+dz,look=lk)
    if pose=='oops':
        for sg in(-1,1):tube([(sg*(ex+.16),fy-.02,zc+.27),(sg*ex,fy-.04,zc+.36),(sg*(ex-.12),fy-.04,zc+.42)],.026,k)
        tube([(-.13,fy-.02,zc-.38),(-.05,fy-.03,zc-.31),(.05,fy-.03,zc-.31),(.13,fy-.02,zc-.38)],.028,k)
    elif pose=='cheer':
        add('uv_sphere',k,(0,fy+.01,zc-.33),scale=(.2,.05,.17));add('uv_sphere',mat('#ff7a5c',.5),(0,fy-.03,zc-.43),scale=(.11,.03,.07))
    elif pose=='think':tube([(-.12,fy-.02,zc-.32),(-.03,fy-.03,zc-.33),(.05,fy-.03,zc-.31),(.1,fy-.02,zc-.28)],.028,k)
    elif pose=='sleep':add('uv_sphere',k,(0,fy,zc-.3),scale=(.06,.04,.05))
    else:tube([(-.15,fy-.02,zc-.27),(-.07,fy-.04,zc-.36),(.07,fy-.04,zc-.36),(.15,fy-.02,zc-.27)],.03,k)
    # limbs
    jump=.35 if pose=='cheer' else 0
    A={'idle':[[(-.95,0,1.5),(-1.2,-.05,1.3),(-1.25,-.1,1.05)],[(.95,0,1.5),(1.2,-.05,1.3),(1.25,-.1,1.05)]],
       'wave':[[(-.95,0,1.5),(-1.2,-.05,1.3),(-1.2,-.1,1.05)],[(.95,0,1.6),(1.35,-.05,1.75),(1.4,-.1,2.2)]],
       'cheer':[[(-.95,0,1.7),(-1.3,-.05,1.95),(-1.35,-.1,2.4)],[(.95,0,1.7),(1.3,-.05,1.95),(1.35,-.1,2.4)]],
       'think':[[(-.95,0,1.45),(-1.15,-.3,1.1),(-.45,-.52,1.13)],[(.95,0,1.5),(1.2,-.05,1.3),(1.2,-.1,1.05)]],
       'oops':[[(-.95,0,1.5),(-1.22,-.2,1.6),(-1.0,-.4,1.95)],[(.95,0,1.5),(1.22,-.2,1.6),(1.0,-.4,1.95)]],
       'sleep':[[(-.95,0,1.4),(-1.15,-.1,1.1),(-1.1,-.15,.85)],[(.95,0,1.4),(1.15,-.1,1.1),(1.1,-.15,.85)]]}[pose]
    for a in A:
        p0,p1,p2=a;tube([p0,p0,p1,p2],.062,foot);add('uv_sphere',foot,p2,scale=.125)
    for sg in(-1,1):
        fz=.08+jump*.3;kx=.42*sg+(.12*sg if pose=='cheer' else 0)
        tube([(.36*sg,0,.75),(.38*sg,0,.5),(kx,-.0,.3),(kx,0,fz+.05)],.07,foot);add('uv_sphere',foot,(kx+.03*sg,-.09,fz+.02),scale=(.19,.27,.12))
def light():
    area((-4,-5,7),(0,0,1.5),4,520);area((5,-4,4),(0,0,1.5),5,190,'#fff3d6');area((0,5,6),(0,0,2),4,420)
INK='#1b1812';CR='#fffaf0'
def pad(st):
    top=mat({'done':'#1b1812','now':Y,'lock':'#efe6d2'}[st],.4,coat=.5);sd=mat({'done':'#000000','now':'#d99400','lock':'#cfc3a6'}[st],.5)
    add('cylinder',sd,(0,0,.16),radius=1,depth=.32,vertices=96,bevel=.1);add('cylinder',top,(0,0,.4),radius=.97,depth=.2,vertices=96,bevel=.09)
    w=mat(CR if st=='done' else '#1b1812' if st=='now' else '#b5a885',.5)
    if st=='done':tube([(-.36,.0,.53),(-.1,-.26,.53),(.42,.3,.53)],.075,w)
    elif st=='now':
        me=bpy.data.meshes.new('p');me.from_pydata([(-.24,-.36,.5),(-.24,.36,.5),(.4,0,.5),(-.24,-.36,.56),(-.24,.36,.56),(.4,0,.56)],[],[(0,1,2),(3,5,4),(0,3,4,1),(1,4,5,2),(2,5,3,0)]);o=bpy.data.objects.new('p',me);bpy.context.collection.objects.link(o);me.materials.append(w);b=o.modifiers.new('b','BEVEL');b.width=.05;b.segments=4
    else:
        box(w,(0,-.1,.53),(.5,.4,.08),.05);tube([(-.15,.08,.54),(-.15,.27,.54),(0,.38,.54),(.15,.27,.54),(.15,.08,.54)],.05,w)
def chest(op=False):
    b=mat(Y,.45,coat=.4);k=mat(INK,.4,coat=.5);w=mat(CR,.6)
    box(b,(0,0,.45),(1.9,1.2,.9),.1);
    e=bpy.data.objects.new('e',None);bpy.context.collection.objects.link(e)
    L=[add('cylinder',b,(0,-.6,.1),(0,math.pi/2,0),radius=.6,depth=1.9,vertices=64,bevel=.08)]+[add('cylinder',k,(x,-.6,.1),(0,math.pi/2,0),radius=.635,depth=.16,vertices=64,bevel=.03) for x in(-.62,.62)]
    for o in L:o.parent=e
    e.location=(0,.6,.82);e.rotation_euler=(-1.15 if op else 0,0,0)
    for x in(-.62,.62):box(k,(x,0,.45),(.16,1.24,.94),.05)
    box(k,(0,-.62,.74),(.42,.1,.42),.05)
    if op:
        random.seed(1)
        for i in range(16):add('cylinder',mat('#ffd85a',.3,metal=.4),(random.uniform(-.7,.7),random.uniform(-.4,.3),.9+random.uniform(0,.2)),(random.uniform(-.5,.5),random.uniform(-.5,.5),0),radius=.2,depth=.06,vertices=40,bevel=.015)
def flame():
    a=mat(Y,.35,coat=.6,sss=.2);b=mat(CR,.4)
    lathe([(0,0),(.45,.05),(.72,.35),(.74,.7),(.55,1.15),(.3,1.55),(.12,1.95),(0,2.2)],a,steps=80);o=bpy.context.scene.objects[-1]
    for v in o.data.vertices:v.co.x+=.22*math.sin(v.co.z*1.7)*(v.co.z/2.2);v.co.y*=.75
    m=o.modifiers.new('s','SUBSURF');m.levels=m.render_levels=2
    o=lathe([(0,.02),(.3,.05),(.42,.3),(.36,.6),(.15,.95),(0,1.1)],b,loc=(0,-.36,.06),steps=60)
    for v in o.data.vertices:v.co.y*=.75;v.co.x+=.12*math.sin(v.co.z*2)
def pencilup(x,y,z=0,s=1,c=Y):
    H=2.6*s
    P=[add('cylinder',mat(c,.4,coat=.4),(x,y,z+H/2),radius=.3*s,depth=H,vertices=6,sm=False,bevel=.02),add('cone',mat('#f0cf9a',.7),(x,y,z+H+.33*s),radius1=.29*s,radius2=.07*s,depth=.66*s,vertices=40),add('cone',mat(INK,.4),(x,y,z+H+.72*s),radius1=.075*s,radius2=.008,depth=.18*s,vertices=20),add('cylinder',mat(INK,.4),(x,y,z+.16*s),radius=.33*s,depth=.32*s,vertices=40,bevel=.03)]
def stack(x,y,r):
    for i,(c,w) in enumerate(((INK,1.9),(CR,1.7),(Y,1.5))):
        a=r+i*.25;box(mat(c,.5),(x,y,.18+i*.36),(w,w*.72,.34),.05,(0,0,a));box(mat('#fff',.8) if False else mat('#ffffff',.8),(x+.06*math.cos(a),y+.06*math.sin(a),.18+i*.36),(w-.02,w*.66,.24),.02,(0,0,a))
def eraser(x,y,r):box(mat('#ffffff',.7),(x,y,.24),(1.3,.6,.46),.1,(0,0,r));box(mat(INK,.5),(x-.2*math.cos(r),y-.2*math.sin(r),.24),(.75,.63,.49),.04,(0,0,r))
def plane3(x,y,z,r,s=1):
    me=bpy.data.meshes.new('p');me.from_pydata([(0,1.2*s,0),(-.75*s,-.8*s,.12*s),(-.1*s,-.8*s,.02),(0,-.8*s,-.32*s),(.1*s,-.8*s,.02),(.75*s,-.8*s,.12*s)],[],[(0,1,2),(0,2,3),(0,3,4),(0,4,5)]);o=bpy.data.objects.new('p',me);bpy.context.collection.objects.link(o);me.materials.append(mat('#ffffff',.7));o.location=(x,y,z);o.rotation_euler=(.15,.1,r);so=o.modifiers.new('s','SOLIDIFY');so.thickness=.02
def pathpts(n,step,amp):return [(amp*math.sin(i*1.05+.4),i*step) for i in range(n)]
def land(W,H,o,tag,n=12,step=2.55,amp=2.1,keep=None,back=0):
    import json
    from bpy_extras.object_utils import world_to_camera_view as w2c
    s=reset(40,'#ffffff',.5);s.view_settings.view_transform='Standard';add('plane',mat('#ffc83a',.9,bump=(3,.1,.05)),scale=60)
    P=[(amp*math.sin(i*1.05+.4),i*step) for i in range(-back,n+3)];pp=[(x,y-step,.03) for x,y in P];t=tube(pp,1,None,res=2)
    vs=[];fs=[];Q=[]
    for i in range(1,len(P)-2):
        for k in range(20):
            u=k/20;p=[Vector(P[j]) for j in(i-1,i,i+1,i+2)];Q.append(.5*(2*p[1]+(p[2]-p[0])*u+(2*p[0]-5*p[1]+4*p[2]-p[3])*u*u+(3*p[1]-p[0]-3*p[2]+p[3])*u**3))
    bpy.data.objects.remove(t)
    for i,p in enumerate(Q):
        q=(Q[min(i+1,len(Q)-1)]-Q[max(i-1,0)]).normalized();nn=Vector((-q.y,q.x))
        for w in(-1.45,1.45):c=p+nn*w;vs.append((c.x,c.y,.06))
    me=bpy.data.meshes.new('r');me.from_pydata(vs,[],[(i*2,i*2+1,i*2+3,i*2+2) for i in range(len(Q)-1)]);r=bpy.data.objects.new('r',me);bpy.context.collection.objects.link(r);me.materials.append(mat('#fffdf6',.85));so=r.modifiers.new('s','SOLIDIFY');so.thickness=.1
    ln=mat('#e9dcb8',.9)
    for off in(-.95,-.48,0,.48,.95):
        L=[]
        for i,p in enumerate(Q[::4]):
            i*=4;q=(Q[min(i+1,len(Q)-1)]-Q[max(i-1,0)]).normalized();L.append((p.x-q.y*off,p.y+q.x*off,.062))
        tube(L,.014,ln,res=1)
    random.seed(7)
    def free(x,y,d):return min((p.x-x)**2+(p.y-y)**2 for p in Q)>d*d
    used=[]
    for _ in range(900):
        x,y=random.uniform(-o*.5,o*.5)*1.6,random.uniform(-2,n*step+10)
        if not free(x,y,2.45) or (keep and keep(x,y)) or any((x-a)**2+(y-b)**2<3.2 for a,b in used):continue
        used.append((x,y));k=random.random()
        if k<.62:pencilup(x,y,0,random.uniform(.7,1.25),random.choice((Y,Y,INK,CR)))
        elif k<.78:stack(x,y,random.uniform(-.6,.6))
        elif k<.93:eraser(x,y,random.uniform(-.8,.8))
        elif k<.96 or not keep:plane3(x,y,1.7,random.uniform(-.8,.8),1.1)
    light2();return P,s,w2c
def light2():
    q=Vector((.55,.5,-1)).to_track_quat('-Z','Y').to_euler();sun(q,2.3,'#fff1cf',.12);area((-6,-6,14),(0,10,0),12,900)
def mapstrip():
    P,s,w2c=land(1000,2600,11,'map',n=13,back=2);P=P[2:];import json
    H=2600/1000*9.2;c=cam((0,-14+11.2,30),(0,11.2+2.6-0,0),50,ortho=H);c.location=(0,13-22,26);c.rotation_euler=(math.radians(40),0,0)
    s.render.resolution_x=1000;s.render.resolution_y=2600;bpy.context.view_layer.update()
    json.dump([[round(v,4) for v in (lambda q:(q.x,1-q.y))(w2c(s,c,Vector((x,y,.1))))] for x,y in P],open(O+'map.json','w'));K=float(os.environ.get('K','1'));render('m-map',int(1000*K),int(2600*K),False)
def hero():
    P,s,w2c=land(2400,1350,40,'hero',n=14,step=2.6,amp=4.2,back=2,keep=lambda x,y:y<9.5 or (x<-3-(y-9)*.25 and y<17));P=P[2:];s.cycles.samples=28
    for i in range(1,9):
        x,y=P[i];b=set(bpy.context.scene.objects);pad('done' if i<3 else 'now' if i==3 else 'lock');e=bpy.data.objects.new('e',None);bpy.context.collection.objects.link(e)
        for o in [o for o in bpy.context.scene.objects if o not in b and o is not e]:o.parent=e
        e.location=(x,y,.05);e.scale=(1.1,)*3
    b=set(bpy.context.scene.objects);memo('wave');e=bpy.data.objects.new('e',None);bpy.context.collection.objects.link(e)
    for o in [o for o in bpy.context.scene.objects if o not in b and o is not e]:o.parent=e
    e.location=(P[3][0],P[3][1]-.1,.55);e.scale=(1.35,)*3;e.rotation_euler=(0,0,-.1)
    K=float(os.environ.get('K','1'));cam((-2.6,-7.5,7.6),(-1.6,8.6,2.3),36);render('m-hero',int(1920*K),int(1080*K))
if __name__=='__main__':
    if sys.argv[1:]==['props']:
        for nm,f in(('pad-done',lambda:pad('done')),('pad-now',lambda:pad('now')),('pad-lock',lambda:pad('lock')),('chest',chest),('chest-open',lambda:chest(True)),('flame',flame)):
            reset(56,'#ffffff',.55).view_settings.view_transform='Standard';f();light()
            if nm[:3]=='pad':cam((0,-20,24),(0,0,.25),50,ortho=2.5)
            else:cam((-1.5,-8,3.6),(0,0 if nm!='chest-open' else .3,1.05 if nm=='flame' else .75 if nm=='chest' else 1.05),96 if nm!='chest-open' else 78)
            render('m-'+nm,400,400)
        sys.exit()
    if sys.argv[1:]==['map']:mapstrip();sys.exit()
    if sys.argv[1:]==['hero']:hero();sys.exit()
    for p in sys.argv[1:] or ['idle','wave','cheer','think','oops','sleep']:
        reset(56,'#ffffff',.55).view_settings.view_transform='Standard';memo(p);light();cam((-.9,-9.5,2.5),(0,0,1.45),88);render('memo-'+p,640,640)
