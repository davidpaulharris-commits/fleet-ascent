import sys;sys.path.insert(0,'/home/user/w');from ships3 import *
import json,base64,io,numpy as np
from PIL import ImageDraw
P='/home/user/fb/src/assets/art.json';art=json.load(open('/home/user/fa/src/assets/art.json'))
def uri(im):b=io.BytesIO();im.save(b,'PNG');return 'data:image/png;base64,'+base64.b64encode(b.getvalue()).decode()
def get(k):return Image.open(io.BytesIO(base64.b64decode(art['images'][k].split(',',1)[1]))).convert('RGBA')
os.makedirs('/home/user/w/new',exist_ok=True)
sheets={}
def kh(key,n,ic,isc,sc=1):
    f0=fr(n,sc);S=max(art['meta']['ships'][key]['frame'],f0.width);sh=Image.new('RGBA',(S*16,S))
    for i in range(16):sh.alpha_composite(build_rot(n,'kharr',i*math.pi/8,sc,S),(i*S,0))
    art['images'][key]=uri(sh);art['meta']['ships'][key]={'frame':S,'len':round(max(R.DEFS[n]['size'])*sc)}
kh('k_warbird','scarab',0,0);kh('k_raider','scarab_s',0,0)
for key,n,ic,isc in [('c_cruiser','lancer','icon_cruiser',.8),('c_escort','i_escort','icon_escort',1.2),('c_carrier','i_carrier','icon_carrier',.6),('c_science','v_science','icon_science',1.1),('c_hospital','v_hospital','icon_hospital',1.2),('c_colony','v_colony','icon_colony',1.1),('c_freighter','v_freighter','icon_freighter',1.3),('c_fighter','v_fighter','icon_fighter',2.5),('c_minelayer','i_minelayer','icon_minelayer',1.2)]:
    old=art['meta']['ships'][key]['frame'];f0=fr(n);S=f0.width
    sh=Image.new('RGBA',(S*16,S))
    for i in range(16):sh.alpha_composite(build_rot(n,'concord',i*math.pi/8,1,S),(i*S,0))
    art['images'][key]=uri(sh);sheets[key]=(sh,S);art['meta']['ships'][key]={'frame':S,'len':max(R.DEFS[n]['size'])}
    im=Image.new('RGBA',(36,24));s=fr(n,isc);s=s.crop(s.getbbox());im.alpha_composite(s,((36-s.width)//2,(24-s.height)//2)) if s.width<=36 and s.height<=24 else print('icon big',n,s.size)
    art['images'][ic]=uri(im.resize((108,72),0));print(key,old,S)
sh,S=sheets['c_cruiser'];art['images']['hero_resolute']=uri(sh.crop((0,0,S,S)).resize((S*6,S*6),0))
# crest: repaint the disc of the logo with the new ships
def crest(im,cx,cy,r,big,wing,scale=1):
    im=im.copy();d=ImageDraw.Draw(im);d.ellipse([cx-r,cy-r,cx+r,cy+r],fill=(12,12,40,255))
    rng=random.Random(4)
    for _ in range(26):
        a=rng.random()*6.28;q=rng.random()*r*.95;im.putpixel((int(cx+q*math.cos(a)),int(cy+q*math.sin(a))),rng.choice([(90,100,160,255),(200,210,255,255),(60,70,130,255)]))
    for dx,dy,k in ((0,-int(r*.3),big),(-int(r*.52),int(r*.25),wing),(int(r*.52),int(r*.25),wing)):
        s,S=sheets[k];s=s.crop((12*S,0,13*S,S));s=s.crop(s.getbbox())
        L=int(r*.62) if k==big else int(r*.5);n0='lancer' if k==big else 'i_escort'
        s=fr(n0,L/R.DEFS[n0]['size'][0],-math.pi/2);s=s.crop(s.getbbox())
        x,y=cx+dx,cy+dy
        for t in range(int(r*.55)):
            yy=y+s.height//2+t
            if (yy-cy)**2+dx*dx<(r-2)**2 and (t<6 or t%2==0):d.line([(x-1,yy),(x+1,yy)],fill=(157,232,255,255) if t<r*.2 else (61,107,224,255))
        im.alpha_composite(s,(x-s.width//2,y-s.height//2))
    return im
import random
lg=get('logo_insignia');sm=get('insignia_small');lg.resize((lg.width*3,lg.height*3),0).crop((400,0,780,330)).save('/home/user/w/lg_old.png')
a=np.array(lg);print('logo size',lg.size)
if len(sys.argv)>1:
    cx,cy,r=map(int,sys.argv[1:4]);art['images']['logo_insignia']=uri(crest(lg,cx,cy,r,'c_cruiser','c_escort'))
    cx,cy,r=map(int,sys.argv[4:7]);art['images']['insignia_small']=uri(crest(sm,cx,cy,r,'c_cruiser','c_escort'))
get('insignia_small').resize((352,352),0).save('/home/user/w/ins.png');get('logo_insignia').resize((1170,480),0).save('/home/user/w/lg.png')
json.dump(art,open(P,'w'),separators=(',',':'))
