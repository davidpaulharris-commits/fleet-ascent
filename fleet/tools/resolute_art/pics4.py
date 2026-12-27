import sys,runpy
sys.argv=['x'];exec(open('sides.py').read().split("if __name__")[0])
import json,base64,io,random
from PIL import Image,ImageDraw
D['s_dread']=dict(size=(64,45),parts=[
 ("poly","hull",[(30,3),(44,9),(28,7),(12,1),(4,2)],.9,hb(.9)),("poly","hull",[(24,8),(38,11),(20,12.6),(3,8)],1.0,hb(.8)),("poly","hull",[(18,12),(30,14),(12,16),(0,14)],1.0,hb(.6)),
 ("ell","dark",(8,22,6.5,5),1.0,("dome",.6)),
 ("ell","hull",(14,22,8,8),1.4,("dome",1.6)),("ell","hull",(22,22,9,11),1.9,("dome",1.9)),("ell","hull",(31,22,9.5,14),2.4,("dome",2.2)),
 ("poly","hull",[(30,4.4),(43,8.4),(51,15.6),(53,22),(36,22)],3.2,hb(1.9)),
 ("rect","dark",(30,18,61,26),5.0,hb(.7)),("rect","accent",(58,17,62,27),5.4,hb(.5)),
 ("ell","accent",(41,22,2.2,4.4),5.8,("dome",.6)),("ell","accent",(49,22,2,3.8),5.8,("dome",.6)),
 ("rect","accent",(11,21,28,23),5.4,("flat",0)),("line","accent",[(8,9),(26,10.6)],2.6,("flat",0))],
 decor=[(x,y,"glowA") for x in (2,3) for y in (20,21,22)]+[(5,2,"glowB"),(4,8,"glowB"),(1,14,"glowB")]+[(x,y,"glowB") for x in (62,61) for y in (21,22)]+[(41,22,"glowB"),(49,22,"glowB"),(44,12,"win"),(47,15,"win"),(38,9,"win"),(27,14,"win"),(20,16,"win")])
D['s_carrier']=dict(size=(54,41),parts=[
 ("poly","hull",[(26,2),(38,8),(22,6),(6,1),(2,3)],.9,hb(.8)),("ell","dark",(6,20,5,5.4),1,("dome",.6)),
 ("ell","hull",(11,20,8,9),1.4,("dome",1.5)),("ell","hull",(20,20,9,13),1.9,("dome",1.8)),("ell","hull",(29,20,9,16),2.4,("dome",2)),
 ("poly","hull",[(28,3),(40,7),(48,14),(51,20),(34,20)],3.2,hb(1.8)),
 ("rect","dark",(14,8,27,11),5,("flat",0)),("rect","dark",(12,14,25,16.4),5,("flat",0)),("rect","accent",(10,19,34,21),5.4,("flat",0)),("poly","dark",[(42,17),(50,18.4),(50,21.6),(42,23)],5.4,("flat",0))],
 decor=[(x,y,"glowA") for x in (1,2) for y in (18,19,20)]+[(x,9,"glowA") for x in (16,19,22,25)]+[(x,15,"glowA") for x in (14,17,20,23)]+[(3,3,"glowB"),(49,19,"glowB"),(49,20,"glowB"),(42,11,"win"),(45,15,"win")])
sym('s_dread',22);sym('s_carrier',20)
# the Oath from the side: a hunched shell, barbs trailing, the cannon slung below the brow
D['o_side']=dict(size=(64,26),parts=[
 ("poly","hull",[(26,4),(14,1),(1,2),(16,5),(28,9)],.8,hb(.7)),("poly","hull",[(24,19),(14,23),(2,24),(18,20),(30,16)],.8,hb(.7)),
 ("rect","dark",(1,10,8,17),.9,hb(.4)),("poly","hull",[(4,9),(12,6),(20,9),(18,18),(6,18)],1.3,hb(1.2)),("poly","hull",[(12,6),(22,3),(30,8),(28,19),(14,19)],1.8,hb(1.4)),
 ("poly","hull",[(22,3.4),(33,2),(41,8),(40,19),(25,20)],2.3,hb(1.5)),("poly","hull",[(33,2.4),(43,5),(52,12),(50,16),(41,20),(34,20),(38,11)],3,hb(1.7)),
 ("rect","dark",(34,12.6,60,18.4),4.6,hb(.6)),("rect","accent",(56,13.4,59.6,17.6),5,hb(.4)),("poly","hull",[(40,8.6),(52,9.4),(62.5,12.2),(57,13.8),(55,15.5),(57,17.4),(61,19),(52,21.6),(42,22),(37,16)],6,hb(1.3)),("poly","hull",[(44,7.4),(54,9.2),(50,10.8),(42,10)],6.3,hb(.7)),("poly","hull",[(43,21),(52,20.4),(48,23),(38,23.4)],5.8,hb(.7)),("poly","hull",[(28,10),(40,9),(46,12),(47,17),(42,21.8),(30,21)],6.6,hb(1.4)),
 ("line","accent",[(42,13),(43.4,18)],8.4,("flat",0)),("line","accent",[(50,13.6),(51,18)],7.8,("flat",0)),("line","accent",[(9,12),(27,11.2)],5,("flat",0))],
 decor=[(1,y,"glowA") for y in range(11,17)]+[(2,2,"glowB"),(3,23,"glowB"),(58,15,"glowB"),(58,16,"glowB"),(43,15,"glowB"),(50,16,"glowB")]+[(x,8,"win") for x in range(22,38,2)]+[(x,16,"win") for x in range(10,30,3)]+[(45,9,"win"),(47,10.6,"win")])
A=json.load(open('/home/user/fb/src/assets/art.json'))
def get(k):return Image.open(io.BytesIO(base64.b64decode(A['images'][k].split(',',1)[1]))).convert('RGBA')
def uri(im):b=io.BytesIO();im.save(b,'PNG');return 'data:image/png;base64,'+base64.b64encode(b.getvalue()).decode()
def cr(s):return s.crop(s.getbbox())
def f0(k,i=0):
    m=A['meta']['ships'][k]['frame'];return get(k).crop((i*m,0,i*m+m,m))
for key,n,sc,ic in (('k_dread','s_dread',1,'icon_kdread'),('k_carrier','s_carrier',1,'icon_kcarrier')):
    S=fr(n,sc).width;sh=Image.new('RGBA',(S*16,S))
    for i in range(16):sh.alpha_composite(build_rot(n,'kharr',i*math.pi/8,sc,S),(i*S,0))
    A['images'][key]=uri(sh);A['meta']['ships'][key]={'frame':S,'len':D[n]['size'][0]}
    im=Image.new('RGBA',(36,24));s=cr(fr(n,.5,pal='kharr'));s.thumbnail((36,24),0);im.alpha_composite(s,((36-s.width)//2,(24-s.height)//2));A['images'][ic]=uri(im.resize((108,72),0))
W,H=240,135
def space(seed,tint=(7,9,22)):
    im=Image.new('RGBA',(W,H),tint+(255,));r=random.Random(seed)
    for _ in range(110):im.putpixel((r.randrange(W),r.randrange(H)),r.choice([(70,80,120,255),(150,160,200,255),(230,235,255,255),(50,56,90,255)]))
    return im
def put(im,s,cx,cy):im.alpha_composite(s,(max(0,int(cx-s.width/2)),max(0,int(cy-s.height/2))))
def orbit():
    b=get('bg_orbit');k=max(W/b.width,H/b.height);b=b.resize((round(b.width*k),round(b.height*k)),0) if k!=1 else b;return b.crop((0,0,W,H))
def pic(n,im):A['images'][n]=uri(im)
def plain(n,s,seed,tint=(7,9,22)):
    im=space(seed,tint);put(im,s,W/2,H/2);pic(n,im)
plain('fl_res_top',cr(fr('lancer_x',5)),1);plain('fl_res_side',cr(fr('s_keel',5)),2)
# leaving Olympus Station, with the two Blades
im=orbit();st=cr(f0('c_starbase') if A['meta']['ships'].get('c_starbase') else get('c_starbase'));print('station',st.size);
if st.width>90:st=st.resize((84,84*st.height//st.width),0)
put(im,st,56,58)
for n,sc,x,y in (('lancer',2,150,84),('i_escort',1.4,96,112),('i_escort',1.4,198,44)):
    s=cr(fr(n,sc));d=ImageDraw.Draw(im)
    for t in range(16):d.line([(x-s.width//2-t,y-1),(x-s.width//2-t,y+1)],fill=(157,232,255,255) if t<6 else (61,107,224,255)) if t<6 or t%2 else None
    put(im,s,x,y)
pic('fl_res_olympus',im)
# the Oath and the Resolute at Deepwatch
im=space(5,(24,8,20));d=ImageDraw.Draw(im);dw=cr(get('d_deepwatch'))
if dw.width>70:dw=dw.resize((64,64*dw.height//dw.width),0)
put(im,dw,190,46)
r=random.Random(3)
for _ in range(70):
    a=r.random()*6.28;q=r.random()**.6*22;x,y=int(186+q*math.cos(a)),int(48+q*math.sin(a)*.8);d.rectangle([x,y,x+1,y+1],fill=r.choice([(255,220,120,255),(255,140,50,255),(200,60,40,255)]))
put(im,cr(fr('s_dread',1.7,pal='kharr')),76,84);d=ImageDraw.Draw(im)
for x in range(130,176):
    y=int(82-(x-130)*.62);d.rectangle([x,y,x,y+1],fill=(180,255,170,255) if x%3 else (255,255,230,255))
put(im,cr(fr('lancer',.9,math.pi*.12)),200,112);pic('fl_oath_deepwatch',im)
plain('fl_oath_top',cr(fr('s_dread',2.9,pal='kharr')),7,(22,8,16));plain('fl_oath_side',cr(fr('o_side',3.5,pal='kharr')),8,(22,8,16))
json.dump(A,open('/home/user/fb/src/assets/art.json','w'),separators=(',',':'))
sh=Image.new('RGB',(W*3*2+10,H*3*3))
for i,k in enumerate(['fl_res_top','fl_oath_top','fl_res_side','fl_oath_side','fl_res_olympus','fl_oath_deepwatch']):sh.paste(get(k).convert('RGB').resize((W*3,H*3),0),((i%2)*(W*3+10),i//2*H*3))
sh.save('p4.png');get('fl_oath_side').convert('RGB').resize((1200,675),0).save('oside.png')
