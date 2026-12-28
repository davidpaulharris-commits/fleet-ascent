# v1.03: Archives pictures for the UESC Valiant, Sabre and Arrow, and Lantern. Run from this folder: (ships.py looks for the repo at /home/user/fa) python3 pics7.py
import os
ART=os.path.join(os.path.dirname(os.path.abspath('pics7.py')),'../../src/assets/art.json')
P4=open('pics4.py').read().replace('/home/user/fb/src/assets/art.json',ART)
exec(P4.split("for key,n,sc,ic in (('k_dread'")[0])
exec("W,H=240,135"+P4.split("W,H=240,135")[1].split("plain('fl_res_top'")[0])
D['bl_side']=dict(size=(34,14),parts=[
 ("rect","dark",(0,5,4,10),.8,hb(.4)),("poly","hull",[(3,4.4),(12,3.4),(22,4.4),(32.4,7.6),(32.4,8.6),(22,10.6),(8,11.4),(3,10.6)],1.3,hb(1.2)),
 ("poly","hull",[(4,4.6),(6,.6),(11,.6),(14,4)],1.1,hb(.6)),("poly","hull",[(8,11),(10,13.4),(16,13.4),(19,10.6)],1,hb(.5)),
 ("poly","glass",[(17,4.4),(21,3),(25,5.4)],2.6,hb(.5)) if False else ("poly","dark",[(17,4.6),(21,3.4),(25,5.6)],2.6,hb(.4)),("rect","accent",(5,7,17,8),3.2,F),("line","hull",[(14,4),(14,11)],1.4,F),("rect","dark",(20,10,30,11),2.8,F)],
 decor=[(0,y,"glowA") for y in (6,7,8,9)]+[(x,5,"win") for x in (7,9,11)]+[(20,4,"glowA"),(21,4,"glowA"),(31,8,"glowB")])
D['vc_side']=dict(size=(40,20),parts=[
 ("rect","dark",(0,8,4,13),.8,hb(.4)),("poly","hull",[(3,7),(10,6),(26,6.6),(34,9.4),(39,10),(39,10.8),(33,12),(26,14.4),(8,14.6),(3,14)],1.3,hb(1.2)),
 ("rect","dark",(12,0,18,5),1,hb(.3)),("rect","dark",(12,16,18,20),1,hb(.3)),("line","hull",[(15,0),(15,20)],1.2,F),("rect","accent",(5,7,8,14),3.2,F),("ell","dark",(19,9.6,7,3.6),3,("dome",1.6))],
 decor=[(0,y,"glowA") for y in (9,10,11,12)]+[(x,y,"glowA") for x in (13,17) for y in (1,3,17,19)]+[(x,13,"win") for x in (10,13,16,19,22)]+[(38,10,"glowB")])
def tail(im,s,x,y,n=16):
    d=ImageDraw.Draw(im)
    for t in range(n):
        if t<6 or t%2:d.line([(x-s.width//2-t,y-1),(x-s.width//2-t,y+1)],fill=(157,232,255,255) if t<6 else (61,107,224,255))
def fly(im,n,sc,x,y,a=0.0):
    s=cr(fr(n,sc,a));
    if not a:tail(im,s,x,y)
    put(im,s,x,y)
def lab(im,s):   # the Veilcutter's green glass laboratory, as in her game sprite
    return s
# class portraits: the Blade and the Veilcutter
plain('fl_blade_top',cr(fr('i_escort',5.6)),41);plain('fl_blade_side',cr(fr('bl_side',5.4)),42)
plain('fl_lan_top',cr(fr('v_science',5)),43)
s=cr(fr('vc_side',4.8));px=s.load()
for y in range(s.height):
    for x in range(s.width):
        q=math.hypot((x/4.8-19)/6.4,(y/4.8-9.6)/3.1)
        if q<1 and px[x,y][3]:
            v=(y/4.8-9.6)/3.1;px[x,y]=((150,232,196,255) if v<-.5 and x/4.8<20 else (74,176,142,255) if v<.1 else (46,132,112,255) if (x+y)%2 else (38,112,98,255)) if q<.9 else (196,204,222,255)
plain('fl_lan_side',s,44)
def world(im,k,cx,cy,w):
    m=get(k);b=m.getbbox();m=m.crop(b);m=m.resize((w,round(w*m.height/m.width)),0);im.alpha_composite(m,(max(0,int(cx-m.width/2)),max(0,int(cy-m.height/2)))) if cx-m.width/2>=0 and cy-m.height/2>=0 else im.paste(m,(int(cx-m.width/2),int(cy-m.height/2)),m)
# the Valiant and the Resolute between the Kharr and the domes of Proteus
im=space(45,(10,12,26));world(im,'moon_ice',36,150,170);d=ImageDraw.Draw(im)
dm=cr(get('dome_c'));dm.thumbnail((30,30),0)
for x,y in((22,84),(52,78),(84,92)):put(im,dm,x,y)
fly(im,'lancer',1.9,136,42);fly(im,'lancer',1.3,112,102)
k=cr(fr('scarab',1.2,math.pi,pal='kharr'));put(im,k,212,34);put(im,k,218,84);d=ImageDraw.Draw(im)
for x in range(176,194):d.rectangle([x,40,x,41],fill=(255,190,110,255) if x%4 else (255,250,220,255))
for x in range(138,198):
    y=int(102-(x-138)*.28)
    if x%9<5:d.rectangle([x,y,x,y+1],fill=(150,255,140,255))
pic('fl_vlt_proteus',im)
# the first Lumen convoy: the Valiant takes the station beside the Resolute
im=space(46);e=get('menu_earth') if 'menu_earth' in A['images'] else get('planet_c104_0');w=150;b=e.getbbox();e=e.crop(b).resize((w,round(w*(b[3]-b[1])/(b[2]-b[0]))),0);im.paste(e,(-46,46),e)
fly(im,'lancer',1.7,176,40);fly(im,'lancer',1.7,150,100)
for x,y in((96,58),(84,84),(66,34)):fly(im,'v_freighter',1.1,x,y)
pic('fl_vlt_convoy',im)
# Sabre and Arrow either side of the Resolute, among the rocks off Ceres
im=space(47);r=random.Random(12);d=ImageDraw.Draw(im)
for _ in range(20):
    x,y,k=r.randrange(W),r.choice([r.randrange(0,26),r.randrange(110,H)]),r.choice((1,2,3,4,6));d.polygon([(x-k,y),(x-k//2,y-k),(x+k,y-k//2),(x+k,y+k//2),(x,y+k)],fill=r.choice([(92,88,84,255),(124,118,110,255),(64,62,62,255)]))
fly(im,'lancer',2.1,106,68);fly(im,'i_escort',1.7,168,34);fly(im,'i_escort',1.7,168,102);pic('fl_blade_pair',im)
# the Lantern among Jupiter's moons, three buoys down
im=space(48,(12,9,20))
J=[(110,66,44),(168,112,74),(214,164,116),(238,208,170)]
for y in range(H):
    for x in range(W):
        q=math.hypot(x-216,y-20)
        if q<78:
            v=math.sin(y*.32+math.sin(x*.05)*1.2)*.8+math.sin(y*.11)*.6;l=((x-216)*-.5+(y-20)*.3)/78;im.putpixel((x,y),J[max(0,min(3,int(1.8+v+l+((x+y)%2)*.5)))]+(255,))
world(im,'moon_ice',36,38,34);world(im,'moonlet_a',58,112,20);bu=cr(get('c_buoy')).crop((0,0,min(cr(get('c_buoy')).width,cr(get('c_buoy')).height),cr(get('c_buoy')).height));bu.thumbnail((13,13),0);d=ImageDraw.Draw(im)
for x,y in((70,32),(96,112),(172,116)):
    for q in range(0,360,12):im.putpixel((int(x+12*math.cos(q*math.pi/180)),int(y+12*math.sin(q*math.pi/180))),(90,200,255,255))
    put(im,bu,x,y)
fly(im,'v_science',2,124,72);pic('fl_lan_jupiter',im)
json.dump(A,open(ART,'w'),separators=(',',':'))
ks=['fl_vlt_proteus','fl_vlt_convoy','fl_blade_top','fl_blade_side','fl_blade_pair','fl_lan_top','fl_lan_side','fl_lan_jupiter']
o=Image.new('RGB',(1450,826))
for i,k in enumerate(ks):o.paste(get(k).convert('RGB').resize((480,270),0),((i%3)*484,(i//3)*274))
o.save('/tmp/eng/p7.png')
