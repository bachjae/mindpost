import os,glob
from PIL import Image
R='/tmp/mindpost-mocks/';I='site/img/'
def sv(s,d,w=None,q=84):
    if not os.path.exists(s):print('missing',s);return
    im=Image.open(s)
    if im.mode!='RGBA':im=im.convert('RGB')
    if w and im.width>w:im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    im.save(I+d+'.webp',quality=q,method=5)
for n in('d-day-l d-day-p d-night-l d-night-p d-m1 d-m2 d-m3 t-l t-p h-l h-p p-hero-l p-hero-p p-wall-l p-wall-p k-heart-l k-heart-p k-room-l k-room-p').split():sv(f'out/{n}.png',n)
sv('out/p-side.png','p-side',q=88)
im=Image.open('out/k-cut.png').convert('RGB') if os.path.exists('out/k-cut.png') else None
if im:
    from PIL import ImageChops
    b=im.convert('L').point(lambda v:255*(v>14)).getbbox();print('cut',im.size,b);p=int(im.width*.03);b=(max(0,b[0]-p),max(0,b[1]-p),min(im.width,b[2]+p),min(im.height,b[3]+p));c=im.crop(b);print(c.size);c.resize((1240,round(c.height*1240/c.width)),Image.LANCZOS).save(I+'k-cut.webp',quality=88)
for n in('home','book-0','book-1','book-2','quiz','cards','memo','prog','listen','on-2'):sv(f'tex/s-{n}.png','s-'+n,760,86)
for n in('atom','flask','globe','helix','prism'):Image.open(R+f'out/glass-{n}.png').convert('RGB').point(lambda v:max(0,int((v-14)*255/241))).save(I+'g-'+n+'.webp',quality=84)
F=sorted(glob.glob('out/turn-*.png'))
for k in range(3):
    S=Image.new('RGB',(3040,2280))
    for i in range(12):
        f=f'out/turn-{k*12+i:02d}.png'
        if os.path.exists(f):S.paste(Image.open(f).convert('RGB').resize((760,760),Image.LANCZOS),(i%4*760,i//4*760))
    S.save(I+f'k-turn-{k}.webp',quality=78,method=5)
print(len(F),'turns')
