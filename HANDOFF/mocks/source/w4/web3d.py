import sys;sys.path.insert(0,'..')
from rig import *
import rig,heart
from heart import whole,cut,H,vessel
from bpy_extras.object_utils import world_to_camera_view as w2c
import json
R4='/tmp/mindpost-mocks/';TX=R4+'w4/tex/'
Q=float(os.environ.get('Q','1'));TH=int(os.environ.get('T','4'))
_p=[]
def imgmat(f,es=1,rough=.5,emit=True):
    m=mat('#ffffff',rough);n=m.node_tree.nodes;l=m.node_tree.links;p=n.get('Principled BSDF') or [x for x in n if x.type=='BSDF_PRINCIPLED'][0]
    t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(TX+f+'.png',check_existing=True);t.extension='EXTEND'
    if emit:p.inputs['Base Color'].default_value=(0,0,0,1);p.inputs['Roughness'].default_value=.6;p.inputs['Specular IOR Level'].default_value=0;l.new(t.outputs[0],p.inputs['Emission Color']);p.inputs['Emission Strength'].default_value=es
    else:l.new(t.outputs[0],p.inputs['Base Color'])
    return m
def wood(a,b,sc=(.5,7,1),rough=.45):
    m=mat(a,rough);n=m.node_tree.nodes;l=m.node_tree.links;p=[x for x in n if x.type=='BSDF_PRINCIPLED'][0]
    c=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=sc;t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=1.6;t.inputs['Detail'].default_value=9;t.inputs['Distortion'].default_value=.6
    r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.32;r.color_ramp.elements[1].position=.72;r.color_ramp.elements[0].color=srgb(a);r.color_ramp.elements[1].color=srgb(b)
    l.new(c.outputs['Object'],mp.inputs[0]);l.new(mp.outputs[0],t.inputs['Vector']);l.new(t.outputs[0],r.inputs[0]);l.new(r.outputs[0],p.inputs['Base Color'])
    bm=n.new('ShaderNodeBump');bm.inputs['Strength'].default_value=.12;bm.inputs['Distance'].default_value=.02;l.new(t.outputs[0],bm.inputs['Height']);l.new(bm.outputs[0],p.inputs['Normal']);return m
def rr(w,h,r,n=12):
    P=[]
    for cx,cy,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,1),(-w/2+r,-h/2+r,2),(w/2-r,-h/2+r,3)):
        for i in range(n+1):a=(a0+i/n)*math.pi/2;P.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    return P
def card(m,w,h,r=.02,bend=None):
    P=rr(w,h,r);me=bpy.data.meshes.new('q');me.from_pydata([(x,y,0) for x,y in P],[],[tuple(range(len(P)))]);uv=me.uv_layers.new(name='UVMap')
    for lp in me.loops:x,y=P[lp.vertex_index];uv.data[lp.index].uv=(x/w+.5,y/h+.5)
    o=bpy.data.objects.new('q',me);bpy.context.collection.objects.link(o);me.materials.append(m);return o
def slab2(w,h,r,m,t,bev):
    c=bpy.data.curves.new('s','CURVE');c.dimensions='2D';c.fill_mode='BOTH';c.extrude=max(0,t/2-bev);c.bevel_depth=bev;c.bevel_resolution=5;c.offset=-bev
    s=c.splines.new('POLY');P=rr(w,h,r);s.points.add(len(P)-1)
    for p,q in zip(s.points,P):p.co=(*q,0,1)
    s.use_cyclic_u=True;o=bpy.data.objects.new('s',c);bpy.context.collection.objects.link(o);c.materials.append(m);return o
def grp(os_,loc=(0,0,0),rot=(0,0,0),sc=1):
    e=bpy.data.objects.new('g',None);bpy.context.collection.objects.link(e)
    for o in os_:
        if o and not o.parent:o.parent=e
    e.location=loc;e.rotation_euler=rot;e.scale=(sc,)*3;return e
def par(fn,loc=(0,0,0),rot=(0,0,0),sc=1):
    b=set(bpy.context.scene.objects);fn();return grp([o for o in bpy.context.scene.objects if o not in b],loc,rot,sc)
PW,PHt=.80,1.72
def phone(s,loc,rot,sc=1,es=1,body='#17181c'):
    # lies in xy, screen facing +z
    b=slab2(PW,PHt,.125,mat(body,.28,metal=.6,coat=.5),.085,.03);g=slab2(PW-.022,PHt-.022,.115,mat('#050506',.4),.01,.004);g.location.z=.043
    k=card(imgmat(s,es),PW-.055,PHt-.055,.098);k.location.z=.0495
    bt=box(mat(body,.3,metal=.6),(PW/2+.004,.3,0),(.016,.22,.03),.007)
    return grp([b,g,k,bt],loc,rot,sc)
def book(w,d,h,c,loc,rz,pg='#efe6d2',spine=None):
    m=mat(c,.55);x=[box(m,(0,0,.025),(w,d,.05),.012),box(m,(0,0,h-.025),(w,d,.05),.012),box(m,(0,-d/2+.02,h/2),(w,.05,h),.02),box(mat(pg,.85),(0,.015,h/2),(w-.09,d-.06,h-.09),.01)]
    if spine:x.append(box(mat(spine,.5),(0,-d/2-.006,h/2),(w*.55,.01,h*.3),.003))
    return grp(x,loc,(0,0,rz))
def pencil(loc,rot,c='#ffcb1f',L=1.7,r=.045):
    m=mat(c,.4,coat=.3);return grp([add('cylinder',m,(0,0,L/2),radius=r,depth=L,vertices=6,sm=False),add('cone',mat('#e7c591',.7),(0,0,L+.075),radius1=r,radius2=.012,depth=.15,vertices=24),add('cone',mat('#222222',.5),(0,0,L+.16),radius1=.013,radius2=.002,depth=.03,vertices=12),add('cylinder',mat('#c9c9c9',.3,metal=1),(0,0,-.03),radius=r*1.03,depth=.08),add('cylinder',mat('#e58b84',.7),(0,0,-.1),radius=r*.98,depth=.08)],loc,rot)
def notebook(loc,rz):
    o=[box(mat('#2b3f63',.6),(0,0,.02),(4.5,3.12,.04),.03)]
    for sg,f in((-1,'page'),(1,'page2')):
        n=26;w=2.12;h=2.98;vs=[];fs=[];uvs=[]
        z=lambda u:.06+.15*math.exp(-((u-.13)/.2)**2)*min(1,u/.08)+.05*(1-u)
        for j in range(2):
            for i in range(n+1):u=i/n;vs.append((sg*u*w,(j-.5)*h,z(u)))
        fs=[(i,i+1,n+2+i,n+1+i) for i in range(n)];me=bpy.data.meshes.new('pg');me.from_pydata(vs,[],fs);uv=me.uv_layers.new(name='UVMap')
        for lp in me.loops:
            i=lp.vertex_index%(n+1);j=lp.vertex_index//(n+1);u=i/n;uv.data[lp.index].uv=(1-u if sg<0 else u,j)
        p=bpy.data.objects.new('pg',me);bpy.context.collection.objects.link(p);me.materials.append(imgmat(f,rough=.8,emit=False));smooth(p);o.append(p)
        for k in range(4):o.append(box(mat('#f3eee0',.9),(sg*1.07,0,.028+k*.004),(2.1,2.96-k*.01,.03),.005))
    return grp(o,loc,(0,0,rz))
def mug(loc,c='#cf4a35',rz=0):
    m=mat(c,.3,coat=.6);a=lathe([(0,.02),(.36,.02),(.4,.06),(.42,.4),(.42,.86),(.4,.88),(.375,.86),(.37,.4),(.35,.12),(0,.1)],m);b=add('cylinder',mat('#4a2412',.12,coat=1),(0,0,.74),radius=.372,depth=.01,vertices=48);h=tube([(.4,0,.72),(.62,0,.76),(.72,0,.45),(.6,0,.2),(.4,0,.22)],.052,m);return grp([a,b,h],loc,(0,0,rz))
def cup(loc,cs):
    x=[lathe([(0,.02),(.36,.02),(.38,.05),(.38,.98),(.36,1.0),(.34,.98),(.34,.06),(0,.05)],mat('#e9e2d2',.7),(0,0,0))]
    for i,c in enumerate(cs):a=i*2.1;x.append(pencil((.14*math.cos(a),.14*math.sin(a),.12),(-.16*math.sin(a),.16*math.cos(a),0),c,1.35+.2*(i%3)))
    return grp(x,loc)
def lamp(loc,rz,on,c='#ffcb1f'):
    m=mat(c,.32,coat=.6);k=mat('#c8c8ca',.25,metal=1);x=[add('cylinder',m,(0,0,.06),radius=.62,depth=.12,vertices=72,bevel=.04),tube([(0,0,.1),(.5,0,2.0)],.042,k),tube([(.5,0,2.0),(-.75,0,3.5)],.042,k),add('uv_sphere',m,(.5,0,2.0),scale=.1),add('uv_sphere',m,(-.75,0,3.5),scale=.1)]
    sh=lathe([(.1,.5),(.16,.5),(.2,.36),(.3,.26),(.62,-.32),(.6,-.33),(.28,.22),(0,.24)],m,(-.98,0,3.3));sh.rotation_euler=(0,.42,0);x.append(sh)
    bl=add('uv_sphere',mat('#fff4d8',.4,emit='#ffd99a',es=26 if on else .3),(-1.03,0,3.2),scale=.17);x.append(bl);return grp(x,loc,(0,0,rz))
def plant(loc,s=1):
    random.seed(4);g=mat('#3f7d4d',.55,sss=.1);g2=mat('#5b9a58',.55);x=[lathe([(0,.0),(.36,.0),(.48,.75),(.5,.8),(.44,.8),(.42,.7),(0,.68)],mat('#d97b52',.8))]
    for i in range(17):
        a=i*2.4;L=.75+random.random()*.8;t=.25+random.random()*.55;vs=[];n=9
        for j in range(n+1):
            u=j/n;r=L*u*math.sin(t+u*.7);z=.7+L*u*math.cos(t+u*.7);w=.17*math.sin(math.pi*min(1,u*.93+.07))**.8;c,s_=math.cos(a),math.sin(a)
            vs+=[(r*c-w*s_,r*s_+w*c,z+.03),(r*c,r*s_,z),(r*c+w*s_,r*s_-w*c,z+.03)]
        fs=[f for j in range(n) for f in((j*3,j*3+1,j*3+4,j*3+3),(j*3+1,j*3+2,j*3+5,j*3+4))];x.append(mesh(vs,fs,g if i%2 else g2,sub=1))
    return grp(x,loc,(0,0,0),s)
def cans(loc,rot,sc=1):
    k=mat('#1b1c20',.4,coat=.3);y=mat('#ffcb1f',.4);x=[tube([(-.62,0,0),(-.66,0,.5),(-.35,0,.92),(.35,0,.92),(.66,0,.5),(.62,0,0)],.055,k)]
    for s in(-1,1):x+=[add('cylinder',k,(.6*s,0,-.05),(0,math.pi/2,0),radius=.3,depth=.17,vertices=48,bevel=.05),add('cylinder',y,(.7*s,0,-.05),(0,math.pi/2,0),radius=.17,depth=.03,vertices=40),add('torus',mat('#33353c',.8),(.5*s,0,-.05),(0,math.pi/2,0),major_radius=.21,minor_radius=.085)]
    return grp(x,loc,rot,sc)
def sticky(c,loc,rot,s=.62):
    n=8;vs=[((i/n-.5)*s,(j/n-.5)*s,.004+.09*max(0,(n-j)/n)**2.5*s*(1+.5*i/n)) for j in range(n+1) for i in range(n+1)];fs=[(j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i+1,(j+1)*(n+1)+i) for j in range(n) for i in range(n)];o=mesh(vs,fs,mat(c,.75));return grp([o],loc,rot)
def pin(o_,loc,c='#cf3b2c'):return add('uv_sphere',mat(c,.3,coat=.5),loc,scale=.055)
def heartstand(loc,rz,sc=.36):
    def f():
        mats();H();par(lambda:cut('x'),(0,0,2.75),(0,0,0),1);w=mat('#2a2622',.5);add('cylinder',w,(0,0,.12),radius=1.0,depth=.24,vertices=72,bevel=.05);add('cylinder',mat('#c8c8ca',.2,metal=1),(0,.15,.75),radius=.05,depth=1.2)
    return par(f,loc,(0,0,rz),sc)
def window(d,dist=11,w=4.6,h=5.2,off=(0,0),leaves=True):
    # frame facing the sun direction d (pointing from scene to sun)
    b=mat('#222222',1);x=[box(b,(-12-w/2,0,0),(24,44,.1),0),box(b,(12+w/2,0,0),(24,44,.1),0),box(b,(0,12+h/2,0),(w,24,.1),0),box(b,(0,-12-h/2,0),(w,24,.1),0),box(b,(0,0,0),(.16,h,.1),0),box(b,(0,h*.12,0),(w,.16,.1),0)]
    if leaves:
        random.seed(8)
        for i in range(16):
            o=add('uv_sphere',b,(w/2-1.5*random.random()**1.4*1.3+.2,-h/2+random.random()*h*.8,.2),(0,0,random.random()*3),scale=(.1,.42,.02),segments=16,ring_count=8);x.append(o)
    for o in x:o.visible_camera=False
    v=Vector(d).normalized();g=grp(x,tuple(v*dist+Vector((off[0],0,off[1]))));g.rotation_euler=v.to_track_quat('Z','Y').to_euler();return g
def start(sp,bg,st,vt='AgX',look='AgX - Medium High Contrast',ex=0):
    s=reset(int(os.environ.get('SP') or int(sp*Q)+8),bg,st,ex);s.view_settings.view_transform=vt
    try:s.view_settings.look=look if vt=='AgX' else 'None'
    except Exception as e:print(e)
    s.render.threads_mode='FIXED';s.render.threads=TH;s.cycles.sample_clamp_indirect=4;return s
def out(n,w,h,tr=False):
    s=bpy.context.scene;s.render.resolution_x=int(w*Q);s.render.resolution_y=int(h*Q);s.render.film_transparent=tr;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA' if tr else 'RGB';s.render.filepath=R4+'w4/'+os.environ.get('OD','out')+'/'+n+'.png';bpy.ops.render.render(write_still=True);print('DONE',n,flush=True)
def small(P,loc,rz,sc=.42):e=memo(P);e.location=loc;e.rotation_euler=(0,0,rz);e.scale=(sc,)*3;return e

def desk(t,cams):
    nt=t=='night'
    s=start(70,'#23345e' if nt else '#9db4d6',  .16 if nt else .95,ex=.7 if nt else .55)
    mats();dk=wood('#8a5a36','#b98253');box(dk,(0,1.2,-.15),(17,7.4,.3),.06)
    wall=mat('#46617f',.92,bump=(40,.12,.01));add('plane',wall,(0,4.3,5),(math.pi/2,0,0),scale=(16,12,1))
    # wall things
    for f,x,z,w,h,r in(('cal',2.0,4.35,1.62,2.05,.02),('poster',6.35,4.75,2.1,2.94,-.015)):
        c=card(imgmat(f,rough=.8,emit=False),w,h,.01);c.rotation_euler=(math.pi/2,r,0);c.location=(x,4.24,z);so=c.modifiers.new('s','SOLIDIFY');so.thickness=.02;pin(0,(x,4.2,z+h/2-.1))
    for i,(x,z,c,r) in enumerate(((3.55,4.95,'#ffcb1f',.06),(4.25,4.72,'#f3857a',-.07),(3.6,4.18,'#8fc0ea',-.05),(4.33,3.98,'#ffcb1f',.08),(4.92,5.1,'#ffcb1f',-.04))):sticky(c,(x,4.25,z),(math.pi/2,r,0),.6)
    # shelf
    # books
    book(2.5,1.75,.36,'#b5402f',(3.5,2.3,0),.1,spine='#f0d9a8');book(2.3,1.6,.3,'#e7dcc3',(3.55,2.3,.36),-.08,spine='#46617f');book(2.05,1.5,.33,'#274a63',(3.45,2.3,.66),.06,spine='#ffcb1f')
    small(dict(prop=['phones'] if nt else [],eye='happy' if nt else 'open',hl=(-1.42,-.12,.95),hr=(1.6,-.25,2.45) if not nt else (1.42,-.12,.95),er=(1,0,-.5),handr='open' if not nt else 'rest',mouth='open' if not nt else 'smile',mo=.5,lean=.03,look=(-.5,.2)),(3.4,2.15,.99),-.22,.52)
    heartstand((5.55,1.9,0),-.3,.46)
    notebook((-.35,.25,0),.1)
    pencil((.7,-1.35,.29),(math.pi/2,0,1.0),'#cf3b2c')
    phone('s-listen' if nt else 's-quiz',(2.0,.45,.93),(math.radians(68),0,-.16),1.12,1.6 if nt else 1.0);box(mat('#1b1c20',.4),(2.08,.75,.35),(.5,.5,.1),.03,(.6,0,-.2));box(mat('#1b1c20',.4),(1.95,.32,.06),(.8,.3,.1),.03,(0,0,-.22))
    mug((-3.55,.9,0),'#c9482f',2.6);cup((-4.35,2.6,0),['#ffcb1f','#cf3b2c','#2b3f63','#ffcb1f','#3f7d4d'])
    lamp((-2.9,2.75,0),math.pi+.35,nt).scale=(.86,)*3
    plant((-6.3,2.4,0),1.35);cans((4.5,-.35,.12),(-1.35,0,.5),.95)
    sticky('#ffcb1f',(-3.0,-.9,.0),(0,0,.4),.7);sticky('#f3857a',(-3.55,-1.2,.0),(0,0,-.2),.7);box(mat('#f7f3ea',.7),(1.15,-1.75,.12),(.55,.28,.22),.05,(0,0,.5))
    if nt:
        d=bpy.data.lights.new('l','SPOT');d.energy=3000;d.color=srgb('#ffc987')[:3];d.spot_size=2.1;d.spot_blend=.8;d.shadow_soft_size=.16;o=bpy.data.objects.new('l',d);bpy.context.collection.objects.link(o);o.location=(-2.0,2.4,2.62);o.rotation_euler=(Vector((.4,.6,0))-Vector((-2.0,2.4,2.62))).to_track_quat('-Z','Y').to_euler()
        point((-1.6,3.4,3.0),70,'#ffa85a',.3);area((-7,-6,8),(2,2,1),4,300,'#6f98ea');area((8,-3,6),(4,3,2),3,230,'#7f9fe4')
    else:
        d=(-1.15,-1.25,.95);window(d,12,6.2,5.6,(1.2,2.2));v=Vector(d).normalized();sun(v.to_track_quat('Z','Y').to_euler(),9.5,'#ffc98a',.012);area((-6,-7,8),(1,2,1),7,900,'#d6e4ff');area((8,-4,5),(3,2,1),5,170,'#ffd9b0')
    for n,w,h,loc,to,lens,f in cams:
        cam(loc,to,lens,dof=((Vector(loc)-Vector(to if '-m' in n else (2.6,1.2,.8))).length,f));out(n,w,h)
D_L=('d-%s-l',1920,1080,(-.2,-12.2,4.1),(.55,2.4,3.42),37,3.2);D_M=[('d-m1',900,1100,(1.3,-2.0,3.9),(2.45,4.2,4.3),50,2.0),('d-m2',1300,900,(-2.6,-4.2,2.1),(-.5,.35,.15),50,2.0),('d-m3',900,1100,(2.2,-5.6,2.0),(2.75,1.6,1.35),50,2.0)];D_P=('d-%s-p',1000,1700,(2.0,-13.2,5.0),(2.95,2.4,4.75),37,3.2)
def top(cams):
    s=start(60,'#cfdcf2',.75,ex=.1);mats();box(wood('#a87345','#cf9c66'),(0,0,-.15),(26,26,.3),0)
    phone('s-quiz',(0,0,.045),(0,0,0),2.2,1.0)
    notebook((-3.35,.35,0),.13);pencil((-1.45,-2.35,.05),(math.pi/2,0,.75),'#cf3b2c',2.1,.05)
    mug((3.0,1.75,0),'#2b3f63',.6);cans((3.1,-1.3,.1),(-math.pi/2,0,.5),1.35)
    for c,x,y,r in(('#ffcb1f',1.72,1.95,.2),('#f3857a',1.6,1.2,-.12),('#ffcb1f',5.2,.6,-.25),('#8fc0ea',5.35,-.3,.1),('#ffcb1f',-1.55,2.95,-.2),('#ffcb1f',1.7,-2.9,.15),('#f3857a',-.6,3.2,.1),('#8fc0ea',.6,-3.3,-.12)):sticky(c,(x,y,0),(0,0,r),.8)
    book(2.6,1.9,.4,'#b5402f',(5.6,2.7,0),.4,spine='#f0d9a8');book(2.4,1.7,.4,'#274a63',(5.75,-2.75,0),-.3,spine='#ffcb1f');book(2.4,1.7,.4,'#e7dcc3',(-1.6,-4.6,0),.2);book(2.6,1.9,.4,'#274a63',(1.4,5.0,0),-.2,spine='#ffcb1f')
    plant((-6.9,2.9,-.9),1.3);pencil((2.2,.2,.05),(math.pi/2,0,2.4),'#ffcb1f',1.5,.05);box(mat('#f7f3ea',.7),(2.0,-1.0,.12),(.62,.32,.24),.05,(0,0,.9))
    d=(-1.1,.9,1.25);window(d,12,7,5.6,(.3,0));v=Vector(d).normalized();sun(v.to_track_quat('Z','Y').to_euler(),4.6,'#ffd9a0',.014);area((3,-5,9),(0,0,0),8,360,'#dfe9ff')
    for n,w,h,o in cams:
        c=cam((0,0,20),(0,0,0),50,ortho=o);c.rotation_euler=(0,0,0);out(n,w,h)
        bw,bh=(o,o*h/w) if w>h else (o*w/h,o);print('RECT',n,[round(100*x,3) for x in(.5-(PW-.055)*1.1/bw,.5-(PHt-.055)*1.1/bh,(PW-.055)*2.2/bw,(PHt-.055)*2.2/bh)],flush=True)
def hall(cams):
    s=start(64,'#b9cbe8',.28,ex=-.35);mats();fl=mat('#a8967c',.14,coat=.4);add('plane',fl,(0,10,0),scale=(4,40,1))
    for i in range(-6,22):box(mat('#8b7a63',.3),(0,i*1.9,.001),(8,.02,.004),0)
    for x in(-1.33,1.33):box(mat('#8b7a63',.3),(x,14,.001),(.02,60,.004),0)
    A=mat('#c23f2e',.38,coat=.3);B=mat('#a83426',.4,coat=.3);K=mat('#7c261b',.6);mt=mat('#c8c8ca',.25,metal=1);wl=mat('#b9c4c9',.9)
    for sg in(-1,1):
        for i in range(-4,22):
            y=i*1.0;m=A if (i+sg)%2 else B;box(m,(sg*3.55,y,2.05),(.9,.97,3.7),.03);box(K,(sg*3.55,y,.1),(.86,1,.2),0)
            for k in range(4):box(K,(sg*3.095,y,3.35-k*.13),(.01,.5,.05),.0)
            box(mt,(sg*3.07,y+.3*sg,2.0),(.06,.09,.3),.015);box(mat('#efe6d6',.5),(sg*3.092,y,2.75),(.01,.3,.13),0)
        box(wl,(sg*4.05,10,4.6),(.3,40,9.2),0)
    box(wl,(0,10,7.0),(9,40,.2),0)
    for i in range(6):box(mat('#ffffff',.5,emit='#fff3dc',es=5),(0,-1+i*4.2,6.86),(1.5,2.3,.08),.02)
    # end doors, bright
    box(wl,(0,21.6,3.5),(8.2,.3,7),0)
    for sg in(-1,1):box(mat('#24507a',.4,coat=.3),(sg*.92,21.35,2.1),(1.72,.14,4.2),.02);box(mat('#ffffff',.5,emit='#ffe9bd',es=9),(sg*.92,21.25,2.9),(.9,.04,1.9),.02)
    box(mat('#ffffff',.5,emit='#ffe9bd',es=8),(0,21.3,5.2),(3.5,.04,1.2),.02)
    e=small(dict(hl=(-1.3,-.55,1.25),hr=(1.35,.4,1.2),el=(-1,.5,-.2),er=(1,.6,-.2),fl=(-.42,-.62,.12),fr=(.42,.5,.1),pl=-.35,pr=.6,lean=.05,mouth='open',mo=.7,look=(-.1,.1),brow=(.06,.1)),(.75,1.6,0),-.15,.62)
    def pack():
        g=mat('#24507a',.8);box(g,(0,0,.95),(1.5,.62,1.75),.22);box(mat('#1a3b5b',.8),(0,.32,.7),(1.05,.25,.85),.12)
        for x in(-.98,.98):pass
    par(pack,(.70,1.98,.66),(0,0,-.15),.62)
    sh=mat('#24507a',.7)
    q=mat('#f7f3ea',.8)
    for x,y,r,p in((-1.2,1.2,.5,.0),(-1.9,3.4,-.4,.0),(1.9,2.6,1.1,.0)):c=card(imgmat('page',rough=.8,emit=False),.75,1.05,.01);c.location=(x,y,.02);c.rotation_euler=(0,0,r)
    area((0,18,5),(0,0,1),4,1500,'#ffd08a');area((-2.0,-3,3.4),(.75,1.6,.9),1.6,95,'#fff1dc')
    for n,w,h,loc,to,lens in cams:cam(loc,to,lens,dof=((Vector(loc)-Vector((.75,1.4,1.0))).length,3.5));out(n,w,h)

def heartpop(loc,rot,sc):
    def f():mats();H();whole()
    return par(f,loc,rot,sc)
def pop():
    # phones for the app-first page: soft studio, shadows kept
    s=start(60,'#ffffff',.55,'Standard');mats()
    phone('s-quiz',(0,0,.2),(0,0,0),2.4,1);area((-6,5,9),(0,0,0),5,900,'#ffffff');area((6,-3,7),(0,0,0),6,260,'#fff6de')
def phones(w):
    if w=='hero':
        s=start(64,'#ffffff',.62,'Standard');mats();add('plane',mat('#ffc414',.9),(0,0,-1.1),scale=60)
        phone('s-home',(-2.35,-.35,.1),(.0,.0,.26),2.35);phone('s-cards',(2.5,.25,.0),(0,0,-.2),2.35);phone('s-quiz',(0,-.1,1.1),(0,0,.035),2.75)
        heartpop((.15,.35,2.35),(-math.pi/2+.35,0,.12),.60)
        area((-7,7,11),(0,0,0),3.0,1500,'#fffdf5');area((8,-4,9),(0,0,0),7,520,'#ffffff')
        cam((2.2,-9.5,15.5),(0.1,.0,.4),46,shift=(-.17,-.01));out('p-hero-l',1920,1080);cam((1.0,-7.6,13),(0,.15,.7),40,shift=(0,.13));out('p-hero-p',1000,1500)
    elif w=='wall':
        s=start(56,'#ffffff',.5,'Standard');mats();add('plane',mat('#17181c',.7),(0,0,-.35),scale=80)
        S=['s-home','s-book-0','s-memo','s-listen','s-quiz','s-prog','s-book-1','s-cards','s-on-2','s-book-2'];k=0
        for i in range(-4,5):
            for j in range(-4,5):phone(S[(i*3+j*4+40)%10],(i*1.12,j*2.02+(i%2)*1.0,.12),(0,0,0),1.2,.95)
        area((-7,8,10),(0,0,0),4,1300,'#ffffff')
        c=cam((9,-11,13),(0,0,0),50,ortho=9.2);out('p-wall-l',1920,1000);c=cam((9,-11,13),(0,0,0),50,ortho=9.5);out('p-wall-p',1000,1300)
    elif w=='side':
        # one phone nearly edge on, the heart lifting out of the screen
        s=start(64,'#ffffff',.6,'Standard');mats();phone('s-quiz',(0,0,0),(0,0,0),3.4,1.0)
        def f():mats();H();cut('x')
        par(f,(.0,.35,1.55),(-math.pi/2+.12,0,0),.86)
        for x,y,z,r in((-1.2,.95,1.0,.3),(1.35,-.4,.9,-.25),(1.15,1.75,1.7,.2),(-1.25,-1.2,.75,-.2)):sticky('#ffcb1f',(x,y,z),(.35,.2*(-1 if x>0 else 1),r),.62)
        area((-6,6,10),(0,0,0),3,1500,'#ffffff');area((7,-4,6),(0,0,0),5,360,'#eaf1ff');o=shadowcatch(-.3,30)
        cam((6.5,-9.5,8.2),(0,0,.75),58);out('p-side',1300,1300,True)
def dark(w,a=0,b=1):
    s=start(80 if w!='turn' else 34,'#000000',0,'AgX','AgX - Medium High Contrast',.2)
    mats();H();M['mu']=mat('#c7463c',.3,coat=.7,sss=.12,bump=(3.2,.25,.06));M['rd']=mat('#b81f1a',.22,coat=.8);M['bl']=mat('#24407f',.24,coat=.8);M['rdd']=mat('#3b0806',.6);M['bld']=mat('#0b1736',.6)
    def rim():
        area((-5,4.5,4.5),(0,0,.3),2.6,3200,'#ff6a45');area((5.5,3.0,3),(0,0,.3),2.4,2600,'#5b88ff');area((-5,-5,5),(0,0,.4),1.6,620,'#ffd9b0');area((.5,1.5,6.5),(0,0,.5),1.6,1100,'#ffe9d0');area((4.5,-5,-2.5),(0,0,0),1.2,200,'#6f95ff')
    if w in('heart','turn'):
        e=par(whole);rim()
        if w=='heart':
            e.rotation_euler=(.05,0,-.3);cam((-1.0,-12.6,1.2),(-1.9,0,.52),60,dof=(10.6,1.2));out('k-heart-l',1920,1080);cam((0,-13.5,1.4),(0,0,1.45),50,dof=(12.6,1.4));out('k-heart-p',1000,1600)
        else:
            cam((0,-13,1.6),(0,0,.52),50,ortho=5.3)
            for i in range(a,b):e.rotation_euler=(.05,0,-.35+i/36*2*math.pi);out(f'turn-{i:02d}',760,760)
    elif w=='cut':
        M['fb']=mat('#2f62d8',.5,emit='#2f62ff',es=1.4);M['fr']=mat('#e8392b',.5,emit='#ff3a22',es=1.3);cut('x');rim();cam((-2.4,-12,2.0),(0,0,.5),50,dof=(11.8,2.2));out('k-cut',1300,1300)
    elif w=='room':
        # phone glowing on a dark table, Memo listening beside it
        box(mat('#0d0f14',.22,coat=.6),(0,0,-.15),(40,40,.3),0);phone('s-listen',(-1.0,-.3,1.02),(math.radians(74),0,.32),1.25,3.2);area((-1.15,-1.2,1.1),(-1.9,-4,.5),1,25,'#ffcf70')
        small(dict(prop=['phones'],eye='closed',lean=.05),(1.15,.35,0),-.3,.95);area((4.5,4,4),(1,0,1.4),1.6,1500,'#ffb43a');area((-5,4,5),(0,0,1),2,420,'#3f66d8');area((-1.6,-4.4,2.4),(1.1,.3,1.6),1.3,190,'#ffe0a6')
        [setattr(o,'visible_glossy',False) for o in bpy.context.scene.objects if o.type=='LIGHT' and o.location.y>0];cam((.4,-10.5,2.1),(.6,0,1.35),44,dof=(10.2,1.6));out('k-room-l',1920,1000);cam((.3,-13,2.6),(.25,0,1.75),44,dof=(12.8,1.8));out('k-room-p',1000,1350)
if __name__=='__main__':
    w=sys.argv[1]
    if w=='mac':desk('day',D_M)
    elif w in('day','night'):desk(w,[(c[0]%w,)+c[1:] for c in(D_L,D_P)][:int(sys.argv[2]) if len(sys.argv)>2 else 2])
    elif w=='top':top([('t-l',1920,1240,8.2),('t-p',1200,1800,4.7)])
    elif w=='hall':hall([('h-l',1920,1080,(-.5,-6.6,1.15),(-.35,2,1.95),30),('h-p',1000,1600,(.25,-7.6,1.2),(.45,2,2.35),32)])
    elif w in('hero','wall','side'):phones(w)
    else:dark(w,*[int(x) for x in sys.argv[2:4]])
