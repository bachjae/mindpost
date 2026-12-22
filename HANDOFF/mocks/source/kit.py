from rig import *
import rig,json
def R(n,o=2.6,z=.75,w=360,x=0,loc=(-4,-9,5)):
    c=cam((x+loc[0],loc[1],z+loc[2]),(x,0,z),50,ortho=o);render('../kit/'+n,w,w)
def L2():
    reset(30,'#ffffff',.62).view_settings.view_transform='Standard';light();mats()
def pad(st):
    top={'done':M['y'],'now':M['ks'],'lock':M['c'],'test':M['ks']}[st];sd={'done':M['d'],'now':mat('#000000',.5),'lock':mat('#e2d3a8',.6),'test':M['d']}[st]
    add('cylinder',sd,(0,0,.17),radius=1,depth=.34,vertices=96,bevel=.1);add('cylinder',top,(0,0,.42),radius=.97,depth=.2,vertices=96,bevel=.09);add('torus',top,(0,0,.52),major_radius=.8,minor_radius=.05,major_segments=96)
    if st=='done':tube([(-.36,.02,.56),(-.1,-.24,.56),(.4,.3,.56)],.085,M['ks'])
    elif st=='now':
        o=mesh([(-.24,-.36,.52),(-.24,.36,.52),(.42,0,.52),(-.24,-.36,.6),(-.24,.36,.6),(.42,0,.6)],[(0,1,2),(3,5,4),(0,3,4,1),(1,4,5,2),(2,5,3,0)],M['y'],sm=False);b=o.modifiers.new('b','BEVEL');b.width=.06;b.segments=4
    elif st=='lock':
        k=mat('#c9b889',.5);box(k,(0,-.1,.57),(.52,.4,.09),.05);tube([(-.15,.08,.58),(-.15,.27,.58),(0,.38,.58),(.15,.27,.58),(.15,.08,.58)],.05,k)
def star(z=.6,s=1,y=0):
    v=[];
    for d in(-.16,.16):
        for i in range(10):
            q=(.78 if i%2==0 else .4)*s;t=math.pi/2+i*math.pi/5;v.append((q*math.cos(t),y+d*s,z+q*math.sin(t)))
    v+=[(0,y-.3*s,z),(0,y+.3*s,z)];f=[(i,(i+1)%10,20) for i in range(10)]+[(10+(i+1)%10,10+i,21) for i in range(10)]+[(i,10+i,10+(i+1)%10,(i+1)%10) for i in range(10)]
    o=mesh(v,f,M['y'],sm=False);b=o.modifiers.new('b','BEVEL');b.width=.07*s;b.segments=5;smooth(o)
def note(i,c,ic):
    b=box(c,(0,0,.8),(1.5,.32,1.9),.1);box(M['pg'],(.05,-.0,.8),(1.46,.2,1.78),.02);box(M['ks'] if c is not M['ks'] else M['d'],(-.58,0,.8),(.16,.34,1.92),.05)
    k=ic;Y=-.19
    {'heart':lambda:tube([(.14+.42*16*math.sin(t)**3/17,Y,.82+.4*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))/15) for t in [j/28*6.283 for j in range(28)]],.05,k,True),
     'flask':lambda:[tube([(0,Y,1.25),(.0,Y,.95),(-.3,Y,.45),(-.2,Y,.36),(.14,Y,.36),(.48,Y,.36),(.58,Y,.45),(.28,Y,.95),(.28,Y,1.25)],.045,k),tube([(-.06,Y,1.27),(.34,Y,1.27)],.05,k),tube([(-.12,Y,.62),(.4,Y,.62)],.04,k)],
     'col':lambda:[box(k,(.14,Y,1.24),(.9,.09,.1),.03),box(k,(.14,Y,.38),(.9,.09,.1),.03)]+[box(k,(.14+x,Y,.8),(.1,.09,.8),.03) for x in(-.27,0,.27)],
     'para':lambda:[tube([(.14+(j-6)*.075,Y,.42+((j-6)/6)**2*.8) for j in range(13)],.045,k),tube([(-.38,Y,.38),(.66,Y,.38)],.03,k)],
     'atom':lambda:[add('torus',k,(.14,Y,.82),(math.pi/2,a,0),(1,.38,1),major_radius=.44,minor_radius=.036,major_segments=70) for a in(0,1.05,2.1)]+[add('uv_sphere',k,(.14,Y,.82),scale=.075)]}[i]()
def ic(n):
    k,y,c,p,d=M['ks'],M['y'],M['c'],M['p'],M['d']
    if n=='camera':
        box(k,(0,0,.7),(1.8,.6,1.15),.16);box(k,(-.1,0,1.32),(.7,.5,.3),.1);box(y,(0,0,.98),(1.82,.62,.16),.02);add('cylinder',c,(0,-.36,.62),(math.pi/2,0,0),radius=.44,depth=.2,vertices=64,bevel=.05);add('cylinder',M['k'],(0,-.46,.62),(math.pi/2,0,0),radius=.33,depth=.14,vertices=64,bevel=.04);add('uv_sphere',M['w'],(-.1,-.54,.73),scale=.06);add('cylinder',y,(.6,0,1.32),radius=.16,depth=.14,vertices=40,bevel=.03)
    elif n=='file':
        box(d,(.12,.12,.82),(1.25,.08,1.6),.06,(0,.1,0));box(c,(0,0,.82),(1.25,.08,1.6),.06)
        for i in range(4):box(y if i==0 else M['g'],(-.12-(0 if i<3 else .15),-.06,1.28-i*.27),(.7-(0 if i<3 else .3),.05,.09 if i else .16),.02)
    elif n=='write':
        box(y,(0,.05,.75),(1.45,.1,1.45),.05)
        for i in range(3):box(d,(-.1-.1*i*(i>1),-.02,1.1-i*.28),(.85-.2*(i>1),.04,.07),.02)
        rig.props(dict(DEF,prop=[('pencil',(.05,-.28,.42),(.6,-.1,.75))]),lambda v:Vector(v))
    elif n=='video':
        box(k,(0,0,.78),(1.9,.3,1.3),.2);o=mesh([(-.24,-.2,.45),(-.24,-.2,1.11),(.36,-.2,.78),(-.24,-.12,.45),(-.24,-.12,1.11),(.36,-.12,.78)],[(0,2,1),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)],y,sm=False);b=o.modifiers.new('b','BEVEL');b.width=.05;b.segments=4
    elif n=='cards':
        box(d,(.22,.24,.82),(1.1,.06,1.5),.1,(0,.26,0));box(c,(.05,.1,.82),(1.1,.06,1.5),.1,(0,.06,0));box(y,(-.12,-.05,.8),(1.1,.06,1.5),.1,(0,-.14,0));tube([(-.36,-.1,.78),(-.2,-.1,.62),(.12,-.1,1.0)],.07,k)
    elif n=='timer':
        add('cylinder',k,(0,0,.75),(math.pi/2,0,0),radius=.78,depth=.4,vertices=80,bevel=.1);add('cylinder',c,(0,-.2,.75),(math.pi/2,0,0),radius=.62,depth=.06,vertices=80,bevel=.02);tube([(0,-.25,.75),(0,-.25,1.17)],.045,k);tube([(0,-.25,.75),(.26,-.25,.86)],.045,d);add('cylinder',y,(0,0,1.62),radius=.2,depth=.16,vertices=40,bevel=.04);add('cylinder',k,(0,0,1.5),radius=.1,depth=.2,vertices=30)
        for a in(-.75,.75):add('cylinder',y,(math.sin(a)*.93,0,.75+math.cos(a)*.93),(0,a,0),radius=.12,depth=.14,vertices=30,bevel=.03)
    elif n=='phones':
        tube([(-.72,0,.55),(-.76,0,1.25),(-.35,0,1.6),(.35,0,1.6),(.76,0,1.25),(.72,0,.55)],.085,k)
        for s in(-1,1):add('cylinder',y,(.7*s,0,.5),(0,math.pi/2,0),radius=.42,depth=.3,vertices=56,bevel=.1);add('cylinder',k,(.52*s,0,.5),(0,math.pi/2,0),radius=.36,depth=.14,vertices=56,bevel=.05)
    elif n=='bubble':
        box(y,(0,0,.9),(1.8,.4,1.2),.2,seg=8);o=add('cone',y,(-.4,0,.3),(math.pi,.5,0),(1,.6,1),radius1=.32,radius2=.02,depth=.6,vertices=40)
        for x in(-.45,0,.45):add('uv_sphere',k,(x,-.22,.9),scale=(.13,.08,.13))
    elif n=='trophy':
        lathe([(0,.5),(.12,.5),(.14,.75),(.5,1.0),(.62,1.35),(.64,1.75),(.56,1.75),(.5,1.35),(0,1.2)],y);box(k,(0,0,.2),(.95,.75,.4),.08);add('cylinder',d,(0,0,.44),radius=.28,depth=.12,vertices=48,bevel=.03)
        for s in(-1,1):tube([(.58*s,0,1.6),(.98*s,0,1.62),(.95*s,0,1.15),(.45*s,0,1.02)],.06,y)
    elif n=='star':star(.8)
    elif n=='coin':add('cylinder',y,(0,0,.8),(math.pi/2,0,.4),radius=.75,depth=.18,vertices=80,bevel=.05);add('torus',d,(.03,-.08,.8),(math.pi/2,0,.4),major_radius=.58,minor_radius=.04,major_segments=80)
    elif n=='flame':
        for prof,m,y0,dz,k_ in(([(0,0),(.42,.04),(.7,.3),(.75,.62),(.62,1.0),(.38,1.4),(.16,1.75),(0,1.95)],y,0,0,.22),([(0,.02),(.28,.05),(.4,.26),(.35,.52),(.17,.82),(0,1.0)],c,-.4,.07,.12)):
            o=lathe(prof,m,loc=(0,y0,dz),steps=48)
            for v in o.data.vertices:v.co.x+=k_*math.sin(v.co.z*1.9)*(v.co.z/1.6);v.co.y*=.7
            u=o.modifiers.new('u','SUBSURF');u.levels=u.render_levels=2
if __name__=='__main__':
    os.makedirs('kit',exist_ok=True);a=sys.argv[1:]
    for n in('done','now','lock'):
        L2();pad(n);c=cam((0,-20,24),(0,0,.25),50,ortho=2.4);render('../kit/pad-'+n,360,360)
    for i,(n,c,k) in enumerate((('heart','y','ks'),('flask','ks','y'),('col','c','ks'),('para','d','c'),('atom','ks','c'))):L2();note(n,M[c],M[k]);R('nb-'+n,2.5,.8)
    for n in 'camera file write video cards timer phones bubble trophy star coin flame'.split():L2();ic(n);R('ic-'+n,2.5,.85 if n not in('flame','trophy') else .95)
