import sys,os,json,glob,re
from PIL import Image
os.chdir('/tmp/mindpost-mocks');D='mw/out/img/'
A=json.load(open('anim.json'))
new=lambda s,d:os.path.exists(s) and (not os.path.exists(d) or os.path.getmtime(d)<os.path.getmtime(s))
for k,a in A.items():
    L=f'fr/{k}-{a["n"]-1:02d}.png'
    if new(L,D+f'a-{k}.webp'):
        im=Image.new('RGBA',(2640,440*((a['n']+5)//6)))
        for i in range(a['n']):im.paste(Image.open(f'fr/{k}-{i:02d}.png').convert('RGBA'),(i%6*440,i//6*440))
        im.save(D+f'a-{k}.webp',quality=82,method=4)
def one(s,d,w=None,q=86):
    if new(s,D+d):
        im=Image.open(s)
        if w and im.width>w:im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
        im.save(D+d,quality=q,method=5)
for f in glob.glob('kit/*.png'):one(f,os.path.basename(f)[:-4]+'.webp')
for f in glob.glob('fr/[fe]-*.png'):one(f,os.path.basename(f)[:-4]+'.webp')
one('fr/hero.png','hero.webp',1300);one('out/m3-map.png','map.webp',None,86)
for f in('chest','chest-open'):one(f'out/m-{f}.png',f'm-{f}.webp')
for k,n in(('born',48),('turn',21)):
    for b in range(0,n,12):
        fs=[f'fr2/{k}-{i:02d}.png' for i in range(b,min(n,b+12))];d=D+f'{k}-{b//12}.webp'
        if all(map(os.path.exists,fs)) and new(max(fs,key=os.path.getmtime),d):
            im=Image.new('RGBA',(2880,720*((len(fs)+3)//4)))
            for i,f in enumerate(fs):im.paste(Image.open(f).convert('RGBA').resize((720,720)),(i%4*720,i//4*720))
            im.save(d,quality=80,method=4)
for f in glob.glob('kit2/*.png'):one(f,os.path.basename(f)[:-4]+'.webp',760,86)
for f in glob.glob('kit3/*.png'):one(f,os.path.basename(f)[:-4]+'.webp',900,86)
def BZ():
    import re as _r
    K=[(0,2),(.17,2),(.4,2),(.52,.62),(.58,.62),(.66,0),(1,0)];o=[]
    for i in range(48):
        t=i/47;v=0
        for (a,u),(b,w) in zip(K,K[1:]):
            if a<=t<=b:v=u+(w-u)*((t-a)/(b-a));break
        o.append(round(v,2))
    return json.dumps(o)
src=open('../mk/build.py').read().split("CSS=json.load")[0].replace("os.path.dirname(os.path.abspath(__file__))","'/tmp/mindpost-mocks/mk'");exec(src)
for a in glob.glob('mw/src/*.*'):
    t=expand(open(a,encoding='utf8').read(),False).replace('stroke-width="2" stroke-linecap','stroke-width="2.5" stroke-linecap');open('mw/out/'+os.path.basename(a),'w').write(t.replace('@@BZ@@',BZ()).replace('@@CUT@@',open('cut.json').read()).replace('@@ANIM@@',open('anim.json').read()).replace('@@MAP@@',json.dumps(dict(p=json.load(open('map3.json'))['p'][1:],q=json.load(open('map3.json'))['q']))))
