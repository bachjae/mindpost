from lib import *
import lib
YEL,DEEP,PALE,INK,CR='#ffcb1f','#f2ae00','#ffefb0','#1a1714','#fffaf0'
W,H=2.06,2.0;Z0=.72;ZC=Z0+H/2
DEF=dict(lean=0,bend=0,sq=1,twist=0,nod=0,root=(0,0,0),rot=(0,0,0),curl=1,
 eye='open',lid=(0,0),lidtilt=0,look=(0,0),brow=None,mouth='smile',mw=1,mo=.5,cheek=1,
 hl=(-1.42,-.12,.95),hr=(1.42,-.12,.95),el=(-1,0,-.25),er=(1,0,-.25),handl='rest',handr='rest',
 fl=(-.42,0,0),fr=(.42,0,0),pl=0,pr=0,yl=-.25,yr=.25,prop=[],rl=0,rr=0)
M={}
def mats():
    M.clear();M.update(y=mat(YEL,.5,sss=.12,coat=.12),d=mat(DEEP,.55),p=mat(PALE,.65),pg=mat('#fff3c4',.75),k=mat(INK,.16,coat=1),ks=mat(INK,.5),w=mat('#ffffff',.3,emit='#ffffff',es=.75),c=mat(CR,.55,sss=.08),ck=mat('#ff9d1f',.7),t=mat('#ff6f4e',.5),so=mat('#ffffff',.5),g=mat('#8d8678',.5))
def mk(P):
    q=dict(DEF);q.update(P);return q
def deform(P):
    sx=1/math.sqrt(P['sq'])
    def f(v):
        x,y,z=v;h=(z-Z0);n=h/H;x*=sx;y*=sx;z=Z0+h*P['sq'];h=z-Z0
        x+=P['lean']*h+P['bend']*(n-.5)**2*2*H*.5;y+=P['nod']*h
        a=P['twist']*n;x,y=x*math.cos(a)-y*math.sin(a),x*math.sin(a)+y*math.cos(a)
        return Vector((x,y,z))
    return f
def mesh(vs,fs,m,D=None,sub=0,sm=True,solid=0):
    me=bpy.data.meshes.new('m');me.from_pydata([tuple(D(v)) if D else tuple(v) for v in vs],[],fs);me.validate();o=bpy.data.objects.new('m',me);bpy.context.collection.objects.link(o);me.materials.append(m)
    if solid:s=o.modifiers.new('s','SOLIDIFY');s.thickness=solid;s.offset=0
    if sub:s=o.modifiers.new('u','SUBSURF');s.levels=s.render_levels=sub
    if sm:smooth(o)
    return o
def sq(u,v,n=7.5):
    if not(u or v):return 0,0
    f=(abs(u)**n+abs(v)**n)**(1/n);k=max(abs(u),abs(v))/f;return u*k,v*k
def block(y0,y1,sc,m,D,n=22,r=.05):
    vs=[];fs=[];L=n+1
    def grid(y,s,flip):
        b=len(vs)
        for j in range(L):
            for i in range(L):
                x,z=sq(i/n*2-1,j/n*2-1);vs.append((x*W/2*s,y,ZC+z*H/2*s))
        for j in range(n):
            for i in range(n):
                q=(b+j*L+i,b+j*L+i+1,b+(j+1)*L+i+1,b+(j+1)*L+i);fs.append(q if flip else q[::-1])
    grid(y0,sc-r/2,True);b1=len(vs);grid(y1,sc-r/2,False)
    rim=[(i,0) for i in range(n)]+[(n,j) for j in range(n)]+[(i,n) for i in range(n,0,-1)]+[(0,j) for j in range(n,0,-1)]
    R=[[j*L+i for i,j in rim]]
    for y in(y0+r*.6,(y0+y1)/2,y1-r*.6):
        row=[]
        for i,j in rim:x,z=sq(i/n*2-1,j/n*2-1);row.append(len(vs));vs.append((x*W/2*sc,y,ZC+z*H/2*sc))
        R.append(row)
    R.append([b1+j*L+i for i,j in rim]);k=len(rim)
    for a,b in zip(R,R[1:]):
        for i in range(k):fs.append((a[i],b[i],b[(i+1)%k],a[(i+1)%k]))
    return mesh(vs,fs,m,D,1)
FY=-.27
def sheet(D,curl):
    n=44;vs=[];fs=[];q=1/math.sqrt(2);r=.17;off=.9
    for j in range(n+1):
        for i in range(n+1):
            x,z=sq(i/n*2-1,j/n*2-1);x*=W/2*1.012;z*=H/2*1.012;y=FY
            s=(x-z)*q-off
            if s>0 and curl:
                a=s/r*curl;x-=s*q;z+=s*q;k=r/max(curl,.01)*math.sin(a);x+=k*q;z-=k*q;y-=r/max(curl,.01)*(1-math.cos(a))
            vs.append((x,y,ZC+z))
    for j in range(n):
        for i in range(n):a=j*(n+1)+i;fs.append((a,a+1,a+n+2,a+n+1))
    o=mesh(vs,fs,M['y'],D,1);o.data.materials.append(M['p']);s=o.modifiers.new('s','SOLIDIFY');s.thickness=.035;s.offset=0;s.material_offset=1;s.material_offset_rim=1
    return o
def disc(pts,y,m,D,th=.03):
    # polygon in x,z (relative to face centre)
    c=(sum(p[0] for p in pts)/len(pts),sum(p[1] for p in pts)/len(pts));vs=[(c[0],y,ZC+c[1])]+[(p[0],y,ZC+p[1]) for p in pts];k=len(pts)
    return mesh(vs,[(0,1+i,1+(i+1)%k) for i in range(k)],m,D,0,False,th)
def line(pts,r,m,D,y=FY-.02):return tube([tuple(D((p[0],y,ZC+p[1]))) for p in pts],r,m)
def ball(c,s,m,D=None,cut=None,rot=0):
    vs=[];fs=[];a,b=36,20
    for j in range(b+1):
        t=math.pi*j/b
        for i in range(a):
            p=2*math.pi*i/a;x,y,z=s[0]*math.sin(t)*math.cos(p),s[1]*math.sin(t)*math.sin(p),s[2]*math.cos(t)
            x,z=x*math.cos(rot)-z*math.sin(rot),x*math.sin(rot)+z*math.cos(rot);vs.append((c[0]+x,c[1]+y,c[2]+z))
    for j in range(b):
        for i in range(a):
            q=(j*a+i,(j+1)*a+i,(j+1)*a+(i+1)%a,j*a+(i+1)%a)
            if cut and not cut(sum((Vector(vs[k]) for k in q),Vector())/4-Vector(c)):continue
            fs.append(q)
    return mesh(vs,fs,m,D)
def eye(P,D,sg):
    x,z=.36*sg,.1;st=P['eye'];lk=P['look'];r=.036
    x+=lk[0]*.035;z+=lk[1]*.03;Y=FY-.015
    if st in('open','wide'):
        k=1.13 if st=='wide' else 1;a,c=.158*k,.225*k
        ball((x,Y,ZC+z),(a,.075,c),M['k'],D);hx=x+.045+lk[0]*.05;hz=z+.085*k+lk[1]*.055
        ball((hx,Y-.068,ZC+hz),(.05*k,.022,.06*k),M['w'],D);ball((x-.045+lk[0]*.05,Y-.07,ZC+z-.09+lk[1]*.055),(.024,.012,.028),M['w'],D)
        l=P['lid'][0 if sg<0 else 1]
        if l>0:
            th=c*1.08*(1-2*l);tl=P['lidtilt']*sg
            ball((x,Y+.004,ZC+z),(a*1.1,.108,c*1.07),M['d'],D,cut=lambda v:v.z>th+tl*v.x and v.y<.03)
    elif st=='happy':line([(x-.16,z-.05),(x-.09,z+.12),(x+.09,z+.12),(x+.16,z-.05)],r,M['k'],D)
    elif st=='closed':line([(x-.16,z+.0),(x-.08,z-.085),(x+.08,z-.085),(x+.16,z+.0)],r,M['k'],D)
    elif st=='squeeze':line([(x-.12*sg,z+.12),(x+.1*sg,z)],r,M['k'],D);line([(x+.1*sg,z),(x-.12*sg,z-.12)],r,M['k'],D)
    elif st=='star':
        p=[]
        for i in range(10):
            q=.24 if i%2==0 else .115;t=math.pi/2+i*math.pi/5;p.append((x+q*math.cos(t),z+q*math.sin(t)))
        o=disc(p,Y-.03,M['k'],D,.07);b=o.modifiers.new('b','BEVEL');b.width=.025;b.segments=3;ball((x+.05,Y-.075,ZC+z+.05),(.036,.014,.042),M['w'],D)
    if P['brow']:
        h,an=P['brow'][:2];s2=P['brow'][2] if len(P['brow'])>2 else 0;h+=s2*sg
        line([(x-.13,z+.36+h-an*sg*.13),(x,z+.4+h),(x+.13,z+.36+h+an*sg*.13)],.03,M['ks'],D)
def mouth(P,D):
    t=P['mouth'];z=-.29;w=.17*P['mw'];r=.03;o=P['mo']
    if t=='smile':line([(-w,z+.07),(-w*.55,z-.05),(w*.55,z-.05),(w,z+.07)],r,M['k'],D)
    elif t=='smirk':line([(-w*.8,z-.02),(-w*.2,z-.04),(w*.5,z-.02),(w,z+.08)],r,M['k'],D)
    elif t=='flat':line([(-w*.8,z),(w*.8,z+.0)],r,M['k'],D)
    elif t=='frown':line([(-w,z-.07),(-w*.55,z+.05),(w*.55,z+.05),(w,z-.07)],r,M['k'],D)
    elif t=='wobble':line([(-w*1.1,z-.03),(-w*.6,z+.06),(-w*.1,z-.05),(w*.35,z+.06),(w*.8,z-.03),(w*1.1,z+.02)],r,M['k'],D)
    elif t in('open','o'):
        if t=='o':a,b=.09*P['mw'],.07+.12*o;F=[(a*math.cos(i/24*6.283),z+b*math.sin(i/24*6.283)) for i in range(24)];tp=lambda x:z+b;bt=lambda x:z-b*math.sqrt(max(0,1-(x/a)**2));a_=a;b_=b
        else:
            a_=.25*P['mw'];b_=.1+.3*o;tp=lambda x:z+.1+.045*(x/a_)**2;bt=lambda x:z+.13-(b_+.03)*max(0,1-abs(x/a_)**2.3)**.6
            X=[a_*math.sin((i/20-.5)*math.pi) for i in range(21)];F=[(x,tp(x)) for x in X]+[(x,bt(x)) for x in X[::-1][1:-1]]
        ob=disc(F,FY-.012,M['k'],D,.05)
        if b_>.12 and t=='open':
            tg=lambda x:z+.13-b_*.62-(x/(a_*.8))**2*.07;X=[a_*.78*math.sin((i/18-.5)*math.pi) for i in range(19)]
            G=[(x,max(bt(x)+.012,tg(x))) for x in X]+[(x,bt(x)+.012) for x in X[::-1]];disc(G,FY-.042,M['t'],D,.02)
            Q=[(x,tp(x)-.004) for x in [a_*.82*(i/9-1) for i in range(19)]];disc(Q+[(x,tp(x)-.052) for x,_ in Q[::-1]],FY-.042,M['w'],D,.02)
def frame(d,roll=0):
    d=Vector(d).normalized();up=Vector((0,-1,0)) if abs(d.y)<.9 else Vector((0,0,1));s=d.cross(up).normalized();u=s.cross(d)
    c,n=math.cos(roll),math.sin(roll);return d,s*c+u*n,u*c-s*n
def limb(a,b,L,bend,r,m):
    a,b=Vector(a),Vector(b);d=(b-a).length;bl=math.sqrt(max(0,L*L-d*d))*.62;bd=Vector(bend);ax=(b-a).normalized();bd=bd-ax*bd.dot(ax);bd=bd.normalized() if bd.length>1e-4 else Vector((0,0,-1))
    p=[a,a.lerp(b,.28)+bd*bl*.95,a.lerp(b,.72)+bd*bl*.95,b];tube([tuple(q) for q in p],r,m);return (b-p[2]).normalized()
def cap(a,b,r,m):
    a,b=Vector(a),Vector(b);return [tube([tuple(a),tuple(a.lerp(b,.33)),tuple(a.lerp(b,.66)),tuple(b)],r,m),add('uv_sphere',m,tuple(b),scale=r*1.0,segments=20,ring_count=12),add('uv_sphere',m,tuple(a),scale=r,segments=20,ring_count=12)]
def hand(p,d,st,sg,roll=0):
    p=Vector(p);f,s,u=frame(d,roll);s=s*sg;c=M['c'];g=lambda a,b,e:p+f*a+s*b+u*e;ps=[add('uv_sphere',c,tuple(g(.1,0,0)),scale=.155,segments=28,ring_count=18)]
    r=.062
    if st=='open':
        for b,e in((-.13,.27),(-.02,.33),(.1,.29)):ps+=cap(g(.12,b*.7,0),g(e,b*1.35,.0),r,c)
        ps+=cap(g(.08,.1,0),g(.14,.27,.02),r,c)
    elif st=='point':
        ps+=cap(g(.12,-.03,0),g(.42,-.03,0),r,c)+cap(g(.08,.1,0),g(.15,.19,.06),r*.95,c)
    elif st=='thumb':ps+=cap(g(.08,.08,0),g(.1,.32,0),r*1.05,c)
    elif st=='rest':
        for b in(-.09,0,.09):ps+=cap(g(.14,b,0),g(.25,b*.9,.04),r,c)
        ps+=cap(g(.05,.1,.02),g(.17,.17,.07),r*.95,c)
    o=join(ps);rm=o.modifiers.new('r','REMESH');rm.mode='VOXEL';rm.voxel_size=.017;rm.use_smooth_shade=True;sm=o.modifiers.new('c','SMOOTH');sm.factor=.6;sm.iterations=4
    t=add('torus',c,tuple(g(-.045,0,0)),major_radius=.098,minor_radius=.042,major_segments=30,minor_segments=12);t.rotation_mode='QUATERNION';t.rotation_quaternion=f.to_track_quat('Z','Y')
    return o
def shoe(p,yaw,pitch,sg):
    e=bpy.data.objects.new('e',None);bpy.context.collection.objects.link(e);o=[ball((0,-.13,.09),(.2,.34,.09),M['so']),ball((0,-.1,.175),(.185,.29,.15),M['ks'],cut=lambda v:v.z>-.07),ball((0,-.31,.15),(.165,.135,.115),M['so'])]
    for i in(0,1):o.append(tube([(-.1,-.17+i*.1,.29+i*.012),(-.04,-.17+i*.1,.325+i*.012),(.04,-.17+i*.1,.325+i*.012),(.1,-.17+i*.1,.29+i*.012)],.018,M['so']))
    o.append(add('torus',M['so'],(0,.02,.3),major_radius=.085,minor_radius=.035,major_segments=24,minor_segments=10))
    for a in o:a.parent=e
    e.location=p;e.rotation_euler=(pitch,0,yaw)
def props(P,D):
    c=lambda x,y,z:tuple(D((x,y,z)))
    for q in P['prop']:
        n,a=(q[0],q[1:]) if isinstance(q,tuple) else (q,())
        if n=='glasses':
            for s in(-1,1):add('torus',M['ks'],c(.36*s,FY-.12,ZC+.1),(math.pi/2,0,0),major_radius=.27,minor_radius=.028,major_segments=48)
            tube([c(-.1,FY-.12,ZC+.13),c(0,FY-.14,ZC+.17),c(.1,FY-.12,ZC+.13)],.026,M['ks'])
            for s in(-1,1):tube([c(.62*s,FY-.12,ZC+.13),c(.95*s,FY-.08,ZC+.17),c(1.06*s,0,ZC+.17)],.024,M['ks'])
        elif n=='phones':
            tube([c(-1.13,0,ZC+.12),c(-1.16,0,ZC+1.0),c(-.6,0,ZC+1.27),c(.6,0,ZC+1.27),c(1.16,0,ZC+1.0),c(1.13,0,ZC+.12)],.06,M['ks'])
            for s in(-1,1):add('cylinder',M['ks'],c(1.15*s,0,ZC+.08),(0,math.pi/2,0),radius=.3,depth=.2,vertices=48,bevel=.06);add('cylinder',M['c'],c(1.27*s,0,ZC+.08),(0,math.pi/2,0),radius=.19,depth=.05,vertices=40,bevel=.02)
        elif n=='cap':
            e=bpy.data.objects.new('e',None);bpy.context.collection.objects.link(e);top=box(M['ks'],(0,0,.27),(1.5,1.5,.07),.03,(0,0,math.pi/4));bs=add('cylinder',M['ks'],(0,0,.1),radius=.5,depth=.3,vertices=48,bevel=.03)
            b=[top,bs,add('uv_sphere',M['y'],(0,0,.32),scale=.06),tube([(0,0,.32),(.5,-.35,.34),(.86,-.3,.25),(.87,-.3,-.06)],.022,M['y']),add('cone',M['y'],(.87,-.3,-.17),radius1=.075,radius2=.03,depth=.24,vertices=20)]
            for o in b:o.parent=e
            e.location=c(-.12,0,ZC+H/2-.07);e.rotation_euler=(.12,-.13+P['lean'],.12)
        elif n=='night':
            r=[(.6,0),(.55,.22),(.44,.5),(.3,.78),(.17,1.0)];pts=[(-.2,0,0),(-.16,0,.35),(.05,0,.72),(.5,-.05,.82),(.82,-.12,.45)]
            t=tube([c(x-.1,y,ZC+H/2-.02+z) for x,y,z in pts],.56,M['ks'],radii=[1,.88,.6,.34,.12]);add('torus',M['c'],c(-.3,0,ZC+H/2+.0),(0,0,0),major_radius=.55,minor_radius=.1,major_segments=48);add('uv_sphere',M['c'],c(.75,-.14,ZC+H/2+.38),scale=.15)
        elif n=='pencil':  # tip, direction
            (px,py,pz),d=a;d=Vector(d).normalized();e=bpy.data.objects.new('e',None);bpy.context.collection.objects.link(e)
            b=[add('cylinder',M['ks'],(0,0,.62),radius=.075,depth=.8,vertices=6,sm=False,bevel=.008),add('cone',mat('#f0cf9a',.7),(0,0,.14),radius1=.022,radius2=.072,depth=.17,vertices=24),add('cone',M['ks'],(0,0,.035),radius1=.004,radius2=.022,depth=.05,vertices=16),add('cylinder',M['g'],(0,0,1.06),radius=.076,depth=.1,vertices=24),add('cylinder',M['c'],(0,0,1.16),radius=.072,depth=.12,vertices=24,bevel=.02)]
            for o in b:o.parent=e
            e.location=(px,py,pz);e.rotation_euler=d.to_track_quat('Z','Y').to_euler()
        elif n=='book':
            (px,py,pz),fl=a
            for s in(-1,1):
                b=box(M['ks'],(px+.36*s,py-.0,pz),(.74,.05,.84),.02,(-.35,0,.32*s));box(M['y'],(px+.37*s,py-.035,pz+.05),(.42,.03,.34),.012,(-.35,0,.32*s));b2=box(M['c'],(px+.35*s,py+.045,pz+.02),(.66,.05,.76),.02,(-.35,0,.32*s))
            if fl is not None:
                a_=fl*math.pi;box(M['c'],(px+.34*math.cos(a_),py+.08+.3*math.sin(a_),pz+.03),(.64,.014,.74),.004,(-.35,0,a_))
            heart=[( .16*16*math.sin(t)**3/17,.15*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))/16) for t in [i/28*6.283 for i in range(28)]]
def memo(P):
    P=mk(P);mats();D=deform(P);b=set(bpy.context.scene.objects)
    block(.02,.24,1.0,M['d'],D);
    for i in range(3):block(FY+.05+i*.075,FY+.1+i*.075,.985-.006*(i%2),M['p' if i%2 else 'pg'],D,r=.03)
    block(FY+.02,FY+.075,.995,M['y'],D,r=.03);sheet(D,P['curl'])
    for s in(-1,1):eye(P,D,s)
    mouth(P,D)
    if P['cheek']:
        for s in(-1,1):
            x=.655*s;disc([(x+.115*math.cos(i/24*6.283),-.14+.075*math.sin(i/24*6.283)) for i in range(24)],FY-.012,M['ck'],D,.02)
    al=limb(D((-W/2+.03,-.0,ZC-.12)),P['hl'],1.12,P['el'],.066,M['ks']);ar=limb(D((W/2-.03,-.0,ZC-.12)),P['hr'],1.12,P['er'],.066,M['ks'])
    hand(P['hl'],al,P['handl'],-1,P['rl']);hand(P['hr'],ar,P['handr'],1,P['rr'])
    for s,f,pt,yw in((-1,P['fl'],P['pl'],P['yl']),(1,P['fr'],P['pr'],P['yr'])):
        an=Vector(f)+Vector((0,.02,.3));limb(D((.42*s,.02,Z0+.12)),an,.72,(.35*s,-1,0),.074,M['ks']);shoe(f,yw,pt,s)
    props(P,D)
    e=bpy.data.objects.new('root',None);bpy.context.collection.objects.link(e)
    for o in [o for o in bpy.context.scene.objects if o not in b and o is not e and not o.parent]:o.parent=e
    e.location=P['root'];e.rotation_euler=P['rot'];return e
def light():
    area((-4,-6,7),(0,0,1.6),4.5,560,'#fffdf6');area((5.5,-3.5,3.5),(0,0,1.5),4,170,'#fff1cc');area((3,5,6),(0,0,2),3,560);area((-4,4,3),(0,0,1.6),3,240,'#fff6de')
def setup(sp=28):
    s=reset(sp,'#ffffff',.6);s.view_settings.view_transform='Standard';light();return s
def camera(o=4.6,z=1.72,x=0):cam((x-1.5,-15,3.6),(x,0,z),50,ortho=o)
def clear():
    for o in list(bpy.context.scene.objects):
        if o.type not in('LIGHT','CAMERA'):bpy.data.objects.remove(o,do_unlink=True)
    for c in(bpy.data.meshes,bpy.data.curves,bpy.data.materials):
        for d in list(c):
            if not d.users:c.remove(d)
EXP={'happy':dict(),'joy':dict(eye='happy',mouth='open',mo=.8),'wow':dict(eye='star',mouth='open',mo=1,mw=1.05,brow=(.1,0)),'think':dict(look=(-1,1.1),mouth='smirk',brow=(.03,.25,.05)),'oops':dict(eye='open',look=(0,-.3),mouth='wobble',brow=(.02,-.7)),'sad':dict(look=(0,-1),lid=(.18,.18),lidtilt=-.5,mouth='frown',brow=(-.02,-.8)),'cheeky':dict(eye='open',lid=(.34,.12),mouth='smirk',mw=1.2,brow=(.0,.2,.07)),'surprise':dict(eye='wide',mouth='o',mo=.8,brow=(.14,0)),'focus':dict(lid=(.27,.27),lidtilt=.55,mouth='flat',brow=(-.1,.8)),'sleepy':dict(eye='closed',mouth='o',mo=.05,mw=.6)}
if __name__=='__main__':
    setup(24);i=0
    T=[dict(handr='open',hr=(1.62,-.25,2.55),er=(1,0,-.6),mouth='open',mo=.55,lean=.03,rot=(0,0,-.12)),dict(EXP['think'],hl=(-.32,-.62,1.12),el=(-1,-.4,-1),handl='rest',lean=-.04,prop=['glasses']),dict(EXP['joy'],hl=(-1.45,-.1,2.75),hr=(1.45,-.1,2.75),el=(-1,0,-.5),er=(1,0,-.5),handl='open',handr='open',root=(0,0,.35),fl=(-.6,0,.0),fr=(.6,.1,.15),pr=.5,prop=['cap']),dict(EXP['wow']),dict(EXP['focus'],rot=(0,0,-.7),prop=['phones']),dict(EXP['sleepy'],prop=['night'],rot=(0,0,.5))]
    camera(5.0,1.85)
    for i,P in enumerate(T):clear();memo(P);render(f'../mo/t{i}',420,420)
