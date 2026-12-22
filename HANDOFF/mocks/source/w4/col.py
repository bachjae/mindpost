# paper cut-outs for the collage page
import numpy as np
from PIL import Image,ImageFilter,ImageDraw
from scipy import ndimage as nd
import os
os.makedirs('site/img',exist_ok=True);R='/tmp/mindpost-mocks/'
rng=np.random.default_rng(5)
def noise(h,w,s,o=4):
    a=np.zeros((h,w));k=1
    for i in range(o):
        n=rng.standard_normal((max(2,int(h/s*2**i))+2,max(2,int(w/s*2**i))+2));z=np.array(Image.fromarray(n.astype('f')).resize((w,h),Image.BICUBIC));a+=z*k;k*=.5
    return a/a.std()
def fibre(h,w,amt=5):
    g=rng.standard_normal((h,w));return (nd.gaussian_filter(g,.7)*3+noise(h,w,180,3)*.5+noise(h,w,14,2)*.5)*amt/2
def torn(im,pad=34,rough=9,edge=9,sides='tblr',name=None,shadow=True):
    # im: RGB; tears chosen sides, leaves a white fibrous lip
    a=np.asarray(im.convert('RGB')).astype(float);h,w=a.shape[:2];H,W=h+2*pad,w+2*pad
    yy,xx=np.mgrid[0:H,0:W];d=np.full((H,W),1e9)
    n1=noise(H,W,120,5)*rough;n2=noise(H,W,60,5)*rough*.7
    for s,v in dict(t=yy-pad,b=H-1-pad-yy,l=xx-pad,r=W-1-pad-xx).items():d=np.minimum(d,v-(rough*1.6 if s in sides else 0)+(0))if s not in sides else np.minimum(d,v-rough*1.6+n1)
    al=np.clip(d+1,0,1);lip=np.clip((d+n2*.55-edge)/2,0,1)
    b=np.pad(a,((pad,pad),(pad,pad),(0,0)),mode='edge');wh=np.stack([246+fibre(H,W,9)]*3,-1);c=wh*(1-lip[...,None])+b*lip[...,None]
    im=np.dstack([np.clip(c,0,255),al*255]).astype('uint8');return drop(Image.fromarray(im),name)
def drop(im,name,o=(5,9),bl=9,op=95):
    W,H=im.size;s=Image.new('RGBA',(W,H),(0,0,0,0));m=im.getchannel('A').point(lambda v:v*op//255);sh=Image.new('RGBA',(W,H),(30,20,10,255));sh.putalpha(m);t=Image.new('RGBA',(W,H),(0,0,0,0));t.paste(sh,o);t=t.filter(ImageFilter.GaussianBlur(bl));t.alpha_composite(im)
    if name:t.save(f'site/img/{name}.webp',quality=86,method=6);print(name,t.size)
    return t
def sticker(im,name,b=11,pad=34,halo=(250,249,245)):
    im=im.crop(im.getbbox());W,H=im.size;c=Image.new('RGBA',(W+2*pad,H+2*pad),(0,0,0,0));c.paste(im,(pad,pad));a=np.asarray(c.getchannel('A'))>90
    m=nd.binary_dilation(a,structure=nd.generate_binary_structure(2,1),iterations=b);m=nd.binary_fill_holes(m);mm=nd.gaussian_filter(m.astype(float),1.6);mm=np.clip((mm-.3)*2.6,0,1)
    o=np.zeros((*a.shape,4),'uint8');o[...,:3]=halo;o[...,3]=(mm*255).astype('uint8');o=Image.fromarray(o);o.alpha_composite(c);return drop(o,name)
def halftone(g,cell=7,ang=.4,ink=(24,24,28),bg=None):
    h,w=g.shape;yy,xx=np.mgrid[0:h,0:w];u=xx*np.cos(ang)+yy*np.sin(ang);v=-xx*np.sin(ang)+yy*np.cos(ang);t=(np.cos(u*2*np.pi/cell)+np.cos(v*2*np.pi/cell))/4+.5;return np.clip((t-g)*6+.5,0,1)
def paper(w,h,c,amt=8):
    return Image.fromarray(np.clip(np.array(c)[None,None]+fibre(h,w,amt)[...,None],0,255).astype('uint8'))
def cover(im,w,h,cy=.5):
    s=max(w/im.width,h/im.height);im=im.resize((int(im.width*s)+1,int(im.height*s)+1),Image.LANCZOS);x=(im.width-w)//2;y=int((im.height-h)*cy);return im.crop((x,y,x+w,y+h))
# base papers (tiles)
K=paper(1000,1000,(214,186,146),13);k=np.asarray(K).astype(float);k-=nd.gaussian_filter(k,(60,60,0),mode='wrap')-np.array([214,186,146]);f=np.minimum(np.arange(1000),999-np.arange(1000))/60;f=np.clip(f,0,1);fx=f[None,:,None];fy=f[:,None,None];R1=np.roll(k,500,1);k=k*fx+R1*(1-fx);R2=np.roll(k,500,0);k=k*fy+R2*(1-fy);Image.fromarray(np.clip(k,0,255).astype('uint8')).save('site/img/kraft.webp',quality=70);paper(900,900,(247,244,236),6).save('site/img/paper.webp',quality=70)
# engraving
g=Image.open('pd/Gray492.png').convert('RGB').resize((1500,1270),Image.LANCZOS);a=np.asarray(g).astype(int);w=(a.min(2)>236)
lab,n=nd.label(w);bord=set(np.unique(np.r_[lab[0],lab[-1],lab[:,0],lab[:,-1]]))-{0};bg=np.isin(lab,list(bord));fg=~bg;fg=nd.binary_opening(fg,iterations=4);lab,n=nd.label(fg);k=1+np.argmax(nd.sum(fg,lab,range(1,n+1)));m=nd.binary_fill_holes(lab==k);m=nd.binary_dilation(m,iterations=3)
e=np.dstack([np.asarray(g),(nd.gaussian_filter(m.astype(float),1)*255).astype('uint8')]);sticker(Image.fromarray(e),'c-heart',14)
# birds, torn
b=Image.open('pd/Haeckel Trochilidae.jpg').convert('RGB');torn(cover(b,1100,1500),name='c-birds')
bw=cover(b,1700,760,.12);torn(bw,name='c-birdsw')
# notes and drawing pages, one torn edge each
pg=Image.open('tex/page.png').convert('RGB').resize((760,1072),Image.LANCZOS);torn(pg,sides='b',name='c-page',rough=8)
p2=Image.open('tex/page2.png').convert('RGB').resize((760,1072),Image.LANCZOS);torn(p2,sides='lb',name='c-page2',rough=8)
# colour strips
for n,c,w,h in(('y',(255,203,31),1500,360),('r',(205,58,42),1500,340),('k',(26,26,30),1500,360),('w',(250,248,241),1500,360),('b',(47,98,190),1300,340)):torn(paper(w,h,c,9),name='s-'+n,rough=10,edge=7)
torn(paper(1900,1000,(26,26,30),8),name='s-kb',rough=13,edge=9,sides='tb');torn(paper(1900,900,(255,203,31),8),name='s-yb',rough=13,edge=9,sides='tb')
# halftone portrait of memo and heart
for f,n,c in((R+'fr2/born-41.png','c-memo',None),(R+'kit2/cut-base.png','c-cut',None)):
    im=Image.open(f).convert('RGBA');im=im.crop(im.getbbox());s=900/im.height;im=im.resize((int(im.width*s),900),Image.LANCZOS)
    if n=='c-memo':
        A=np.asarray(im).copy();y=int(900*.905);A[y:,:,3]=np.where((A[y:,:,:3].max(2)<235)&(A[y:,:,3]<200),0,A[y:,:,3]);im=Image.fromarray(A)
    sticker(im,'c-char' if n=='c-memo' else n,12)
gr=np.asarray(Image.open(R+'kit2/heart.png').convert('LA').resize((900,1000))).astype(float)/255;t=halftone(np.clip(gr[...,0]*1.05,0,1),9);o=np.zeros((1000,900,4),'uint8');o[...,:3]=(25,25,29);o[...,3]=((1-(1-t)*0-0)*0+(t*(gr[...,1]>.5))*255).astype('uint8');Image.fromarray(o).save('site/img/c-dots.webp',quality=80)
# phone screens as cut-outs
for f in('s-quiz','s-cards','s-memo','s-listen'):
    im=Image.open(f'tex/{f}.png').convert('RGBA').resize((560,1212),Image.LANCZOS);M=Image.new('L',im.size,0);ImageDraw.Draw(M).rounded_rectangle((0,0,559,1211),66,fill=255);im.putalpha(M);B=Image.new('RGBA',(596,1248),(0,0,0,0));ImageDraw.Draw(B).rounded_rectangle((0,0,595,1247),84,fill=(22,22,26,255));B.alpha_composite(im,(18,18));drop(sticker(B,None,10) if 0 else B,None);sticker(B,'c-'+f[2:],10)
