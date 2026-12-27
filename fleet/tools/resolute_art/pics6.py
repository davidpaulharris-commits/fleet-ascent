exec(open('pics4.py').read().split("for key,n,sc,ic in (('k_dread'")[0].replace('/home/user/fb/','/home/user/fleet-ascent/fleet/'))
W,H=240,135
exec(open('pics4.py').read().split("W,H=240,135")[1].split("plain('fl_res_top'")[0])
print(get('bg_bridge').size,get('bg_orbit').size)
# side views: the Sovereign, the Ashen Vow and the Valles
D['sov_side']=dict(size=(62,22),parts=[
 ("rect","dark",(0,8,5,16),.8,hb(.4)),("poly","hull",[(4,6),(20,5),(44,6),(60,10.4),(61,12.4),(46,16),(18,17.4),(5,16.4)],1.2,hb(1.4)),
 ("poly","dark",[(16,11.4),(46,11.2),(54,12.2),(46,14),(16,14.2)],3.2,F),("poly","hull",[(10,6),(12,2),(19,1.2),(23,3),(26,6)],1.1,hb(.7)),("poly","hull",[(14,17),(38,16.4),(32,20.4),(18,20.4)],1,hb(.7)),
 ("rect","accent",(7,8.4,40,9.2),3.4,F),("line","hull",[(28,6),(28,17)],1.4,F),("line","hull",[(44,6.4),(44,15.8)],1.4,F)],
 decor=[(0,y,"glowA") for y in range(9,16,2)]+[(x,3,"win") for x in range(13,21)]+[(x,7,"win") for x in range(8,44,2)]+[(x,18.6,"win") for x in range(18,32,2)]+[(x,12.6,"glowA") for x in range(18,46,5)]+[(60,11,"glowB")])
D['vow_side']=dict(size=(44,20),parts=[
 ("poly","hull",[(18,4),(8,1),(0,2.4),(12,6),(20,9)],.8,hb(.6)),("poly","hull",[(18,15),(8,18.4),(1,18),(12,14)],.8,hb(.6)),("rect","dark",(1,8,6,13),.9,hb(.4)),
 ("poly","hull",[(4,7),(12,4),(20,6),(19,14),(6,14.4)],1.3,hb(1.1)),("poly","hull",[(12,4.4),(23,2.6),(31,6),(30,14.6),(16,15.4)],1.9,hb(1.2)),("poly","hull",[(23,3),(34,5.4),(43,10),(42,12),(33,15),(26,15.4),(29,9)],2.6,hb(1.3)),
 ("line","accent",[(7,9.6),(26,8.4)],4.4,F),("line","accent",[(33,8),(34,13)],5,F)],
 decor=[(1,y,"glowA") for y in (8,9,10,11,12)]+[(1,2.4,"glowB"),(2,18,"glowB"),(42,11,"glowB"),(34,10,"glowB")]+[(x,6,"win") for x in range(15,28,2)]+[(37,8,"win"),(39,9.4,"win")])
D['val_side']=dict(size=(56,20),parts=[
 ("rect","dark",(0,6,6,15),.8,hb(.4)),("rect","hull",(4,5,30,16),1.3,hb(1.1)),("poly","hull",[(28,6),(38,7),(44,9),(44,13),(36,15),(28,15.4)],1.2,hb(1)),("rect","hull",(10,1.6,18,6),1.1,hb(.6)),
 ("rect","dark",(16,9.6,55,11.8),3.4,hb(.4)),("rect","accent",(51,9,55,12.4),3.8,hb(.4)),("rect","hull",(33,8.8,36,12.6),4,F),("rect","hull",(45,8.8,48,12.6),4,F),("rect","accent",(6,6.6,28,7.6),3,F),("rect","hull",(8,16,24,18.6),1,hb(.5)),
 ("line","hull",[(12,5),(12,16)],1.4,F),("line","hull",[(21,5),(21,16)],1.4,F)],
 decor=[(0,y,"glowA") for y in range(7,15,2)]+[(x,3,"win") for x in range(11,18)]+[(x,13.6,"win") for x in range(7,28,3)]+[(55,10.6,"glowB")])
plain('fl_sov_top',cr(fr('i_carrier',3.4)),21);plain('fl_sov_side',cr(fr('sov_side',3.5)),22)
plain('fl_vow_top',cr(fr('scarab',4.6,pal='kharr')),23,(22,8,16));plain('fl_vow_side',cr(fr('vow_side',4.6,pal='kharr')),24,(22,8,16))
import inspect
mp=next(p for p in ('mars','mfs','free') if p in getattr(R,'PALETTES',getattr(R,'PAL',{}))) if hasattr(R,'PALETTES') or hasattr(R,'PAL') else 'mars'
plain('fl_val_top',cr(fr('mcruiser',4,pal=mp)),25,(24,10,8));plain('fl_val_side',cr(fr('val_side',3.8,pal=mp)),26,(24,10,8))
def ell(im,cx,cy,r,cols,seed=1):
    for y in range(H):
        for x in range(W):
            q=math.hypot(x-cx,y-cy)
            if q<r:
                b=math.sin(y*.3+math.sin(x*.07+seed)*2);l=((x-cx)*-.5-(y-cy)*.7)/r;im.putpixel((x,y),cols[max(0,min(3,int(1.7+l*1.5+b*.4+((x+y)%2)*.5)))]+(255,))
# the Sovereign at the Vault: the lance meets the violet barrier
im=space(31,(14,8,28));d=ImageDraw.Draw(im)
for q in range(0,360,2):
    a=q*math.pi/180
    for k,c in ((40,(90,50,150,255)),(41,(200,150,255,255)),(42,(120,70,190,255))):im.putpixel((max(0,min(W-1,int(206+k*math.cos(a)))),max(0,min(H-1,int(60+k*math.sin(a)*1.1)))),c)
for k,c in ((10,(90,50,150,255)),(6,(200,150,255,255)),(3,(255,240,255,255))):d.polygon([(206,60-k*1.6),(206+k,60),(206,60+k*1.6),(206-k,60)],fill=c)
for x in range(116,165):d.rectangle([x,65,x,67],fill=(230,246,255,255) if x%4 else (120,190,255,255))
put(im,cr(fr('i_carrier',1.6)),66,66)
for x,y in((52,24),(86,106),(120,30)):put(im,cr(fr('v_science',1)),x,y)
pic('fl_sov_vault',im)
# the Ashen Vow raiding the lane at Port Helios
RED=[(60,20,12),(120,44,22),(184,82,44),(226,130,84)]
im=space(32,(22,9,10));ell(im,40,150,74,RED);d=ImageDraw.Draw(im)
for x in range(96,150):
    y=int(60+(x-96)*.5)
    d.rectangle([x,y,x,y+1],fill=(150,255,140,255) if x%6<4 else (255,255,230,255))
put(im,cr(fr('vow_side',.1,pal='kharr')),-90,-90) if 0 else None
put(im,cr(fr('scarab',1.9,math.pi*.15,pal='kharr')),70,42);put(im,cr(fr('mfreighter',1.4,math.pi*.05,pal=mp)),176,94);d=ImageDraw.Draw(im)
for x,y in((160,84),(164,88),(157,90),(168,80)):d.rectangle([x,y,x+2,y+2],fill=(255,200,90,255))
pic('fl_vow_helios',im)
# the Valles leading the food haulers past Phobos
im=space(33,(20,9,12));ell(im,196,20,66,RED,3);r=random.Random(9);d=ImageDraw.Draw(im)
for _ in range(26):
    x,y,k=r.randrange(W),r.randrange(H),r.choice((1,2,2,3,5));d.polygon([(x-k,y),(x-k//2,y-k),(x+k,y-k//2),(x+k,y+k//2),(x,y+k)],fill=r.choice([(92,74,66,255),(120,98,86,255),(66,54,52,255)]))
put(im,cr(fr('mcruiser',1.9,pal=mp)),150,78)
for x,y in((44,58),(52,104),(86,122)):put(im,cr(fr('mfreighter',1.1,pal=mp)),x,y)
pic('fl_val_phobos',im)
# the story backdrop: the Resolute's new bridge, looking out along the prow
W,H=320,180;im=Image.new('RGBA',(W,H),(29,35,48,255));d=ImageDraw.Draw(im);r=random.Random(4)
def P(c):return tuple(int(c[i:i+2],16) for i in (1,3,5))+(255,)
OUT_,wall,wallL,wallD,lite,orr,cy,am=map(P,('#05070d','#48526a','#69758f','#363f54','#b9c0d0','#dc8c3c','#5ac8ff','#ffcc66'))
for y in range(H):
    for x in range(W):
        if y<104:c=P('#2b3448') if y<14 else wallD if (x+y)%2 and y<22 else P('#323b50')
        else:
            k=(y-104)/76;gx=(x-160)/(0.5+k*1.6);c=P('#1d2330') if abs(gx%26)<1.2 or int(math.log1p(k*6)*6)!=int(math.log1p((k-.013)*6)*6) else (P('#2b3242') if (x+y)%2 else P('#2f3748'))
        im.putpixel((x,y),c)
panes=[(6,52),(58,100),(106,214),(220,262),(268,314)]
top=lambda x:16+max(0,abs(x-160)-54)*.16;bot=lambda x:92+max(0,abs(x-160)-54)*.10
d=ImageDraw.Draw(im)
for a,b in panes:
    d.polygon([(a-3,top(a)-3),(b+3,top(b)-3),(b+3,bot(b)+3),(a-3,bot(a)+3)],fill=OUT_);d.polygon([(a-2,top(a)-2),(b+2,top(b)-2),(b+2,bot(b)+2),(a-2,bot(a)+2)],fill=lite);d.polygon([(a-1,top(a)-1),(b+2,top(b)-1),(b+2,bot(b)+2),(a-1,bot(a)+2)],fill=wall)
    for x in range(a,b+1):
        for y in range(int(top(x)),int(bot(x))+1):
            q=r.random();c=(5,7,18,255)
            if q<.006:c=(255,255,255,255)
            elif q<.016:c=(140,170,220,255)
            v=(y-46)/46;e=abs(x-160)
            ex=math.hypot(x-262,y-104)
            if ex<52:
                n=math.sin(y*.35+math.sin(x*.09)*2.5)+.6*math.sin(x*.16+y*.05);c=(P('#cfe0ec') if n>1.15 else P('#3f8a58') if n<-.95 else P('#2a6ab8') if (x+y)%2 else P('#245ca4')) if ex<50 else P('#8ec4f0')
                if (x-262)+(y-104)*.3>18 and c!=P('#8ec4f0'):c=tuple(int(t*.45) for t in c[:3])+(255,)
            if v>0:
                s=5+v*30;w=3+v*26
                if s<e<s+w:
                    f=(e-s)/w;c=lite if f<.14 else wallD if f>.86 else orr if v>.35 and .42<f<.58 else P('#8d95ac') if (x+y)%2 else P('#9ea6bb')
                    if int(v*v*22)!=int((v-1/46)**2*22) and v>.05:c=wallL
                elif e<=s:c=P('#eefaff') if e<1.4+v*4 else P('#5aaaff') if e<3+v*9 else (P('#16243c') if (x+y)%2 else P('#0e1626'))
            im.putpixel((x,y),c)
d=ImageDraw.Draw(im);d.rectangle([0,0,W,5],fill=wallD);d.rectangle([0,6,W,7],fill=orr);d.rectangle([0,101,W,103],fill=OUT_);d.rectangle([0,99,W,100],fill=wallL)
for x in range(8,320,24):d.point((x,3),fill=lite)
for s in(-1,1):   # the two long desks, running forward
    X=lambda x:160+s*x
    d.polygon([(X(40),110),(X(58),110),(X(128),180),(X(66),180)],fill=OUT_);d.polygon([(X(41),111),(X(57),111),(X(126),180),(X(68),180)],fill=wall);d.polygon([(X(44),113),(X(54),113),(X(112),178),(X(76),178)],fill=P('#0b1220'));d.line([(X(41),111),(X(67),180)],fill=orr,width=2)
    for _ in range(120):
        t=r.random()**.7;x=44+t*32+r.random()*(10+t*26);d.point((X(x),113+t*64),fill=r.choice([cy,cy,cy,am,P('#7dff7a')]))
for y in range(106,180):   # the lance's power line in the deck
    k=2+(y-106)*.07
    for x in range(int(160-k*2.2),int(160+k*2.2)+1):im.putpixel((x,y),P('#f0faff') if abs(x-160)<k*.5 else P('#6ab8f0') if abs(x-160)<k else P('#0e1626'))
d=ImageDraw.Draw(im)
for cx in(136,184):   # the command chairs, from behind
    d.rectangle([cx-17,144,cx+17,180],fill=OUT_);d.rectangle([cx-16,145,cx+16,180],fill=wallD);d.rectangle([cx-13,136,cx+13,180],fill=OUT_);d.rectangle([cx-12,137,cx+12,180],fill=wall);d.rectangle([cx-12,137,cx+12,138],fill=lite);d.rectangle([cx-8,143,cx+8,166],fill=P('#2b3242'));d.rectangle([cx-12,170,cx+12,171],fill=orr)
    for q in(-16,14):d.rectangle([cx+q,150,cx+q+2,151],fill=P('#7dff7a'))
b=get('bg_bridge');A['images']['bg_bridge']=uri(im.convert('RGB').resize(b.size,0))
json.dump(A,open('/home/user/fleet-ascent/fleet/src/assets/art.json','w'),separators=(',',':'))
ks=['fl_sov_top','fl_sov_side','fl_sov_vault','fl_vow_top','fl_vow_side','fl_vow_helios','fl_val_top','fl_val_side','fl_val_phobos','bg_bridge']
o=Image.new('RGB',(1450,1240))
for i,k in enumerate(ks[:9]):o.paste(get(k).convert('RGB').resize((480,270),0),((i%3)*484,(i//3)*274))
o.paste(im.convert('RGB').resize((720,405),0),(0,826));o.save('p6.png')
