exec(open('pics4.py').read().split("for key,n,sc,ic in (('k_dread'")[0])
VI=[(58,26,104),(98,52,170),(150,96,226),(200,150,255),(240,222,255)]
ST=build_rot.__globals__['ST'];OD=ST['dome'];ST['concord']['violet']=(205,150,255);ST['concord']['violetD']=(140,90,220)
# Aurora class: an armoured hull split open round a bare Lumen crystal, drawn out into one long needle
D['aur']=dict(size=(46,21),parts=[
 ("rect","dark",(0,5,4,15),.8,hb(.4)),
 ("poly","hull",[(5,2.4),(12,.6),(17,.6),(14,4),(6,5)],.9,hb(.8)),
 ("poly","hull",[(2,4),(9,3),(15,4.4),(15,10),(2,10)],1.4,hb(1.2)),
 ("rect","dark",(12,6.4,30,13.6),1.0,hb(.4)),
 ("poly","hull",[(11,3.4),(18,2.6),(27,4.4),(33,8),(33,9.4),(28,8.2),(24,6.6),(14,6.4)],1.7,hb(1.2)),
 ("poly","hull",[(28,7.6),(33,7.8),(45.5,9.6),(45.5,10.2),(28,10.2)],1.9,hb(1.0)),
 ("poly","dome",[(12.6,10),(17,7.4),(23,7.4),(28.6,10)],3.2,hb(1.6)),
 ("poly","accent",[(14,3.8),(20,3.6),(26,5.2),(20,4.9)],3.4,("flat",0)),("line","hull",[(20,3),(20,8)],4.2,("flat",0)),("rect","dark",(5,5.4,8,7.6),2.6,("flat",0))],
 decor=[(0,y,"violet") for y in range(6,16)]+[(x,10,"violet") for x in range(31,45,2)]+[(3,4,"win"),(10,5,"win"),(12,5,"win"),(23,5,"win"),(30,8,"win"),(15,1,"violetD"),(8,9,"win")])
sym('aur',10)
D['aur_side']=dict(size=(46,17),parts=[
 ("rect","dark",(0,5,4,12),.8,hb(.4)),("poly","hull",[(5,4.6),(7,1),(11,.8),(16,4.6)],1.0,hb(.7)),("poly","hull",[(7,12),(18,12),(13,16),(9.6,16)],.9,hb(.7)),
 ("poly","hull",[(2,4.6),(9,3.6),(15,4),(15,13),(5,13),(2,11.6)],1.3,hb(1.2)),("rect","dark",(13,5.6,30,11),1.0,hb(.4)),
 ("poly","dome",[(13,8.4),(17.6,5.8),(24,5.8),(29.4,8.4)],2.2,hb(1.6)),("poly","dome",[(13,8.6),(29.4,8.6),(24,11),(17.6,11)],2.0,hb(1.2)),
 ("poly","hull",[(12,3.6),(20,3.2),(28,5),(34,7),(45.5,8.2),(45.5,9),(34,8.6),(28,7.4),(23,5.8),(14,5.8)],2.6,hb(1.0)),
 ("poly","hull",[(12,13.2),(20,13.2),(28,11.8),(34,9.8),(38,9),(34,8.6),(28,9.6),(23,11),(14,11)],2.5,hb(1.0)),
 ("line","hull",[(20,4),(20,12)],4.2,("flat",0)),("rect","accent",(4,6.4,11,7),3,("flat",0)),("rect","dark",(5,9.6,9,10.8),2.6,("flat",0))],
 decor=[(0,y,"violet") for y in range(6,12)]+[(x,8.4,"violet") for x in range(35,45,2)]+[(x,2.2,"glowA") for x in (8,9.4,10.8)]+[(x,5.2,"win") for x in range(4,13,2)]+[(x,8.4,"win") for x in range(4,12,2)]+[(x,4.4,"win") for x in range(16,28,3)])
def vf(n,sc=1,a=0):
    ST['dome']=VI;s=fr(n,sc,a);ST['dome']=OD;return s
S=vf('aur').width;sh=Image.new('RGBA',(S*16,S));ST['dome']=VI
for i in range(16):sh.alpha_composite(build_rot('aur','concord',i*math.pi/8,1,S),(i*S,0))
ST['dome']=OD;A['images']['c_aurora']=uri(sh);A['meta']['ships']['c_aurora']={'frame':S,'len':46}
im=Image.new('RGBA',(36,24));s=cr(vf('aur',.72));im.alpha_composite(s,((36-s.width)//2,(24-s.height)//2));A['images']['icon_aurora']=uri(im.resize((108,72),0))
W,H=240,135
exec(open('pics4.py').read().split("json.dump(A")[0].split("W,H=240,135")[1].split("plain('fl_res_top'")[0])
V=(16,8,30)
plain('fl_wf_top',cr(vf('aur',4.6)),12,V);plain('fl_wf_side',cr(vf('aur_side',4.6)),13,V)
# the jump: Neptune behind, violet light folding round her
im=space(9,V);d=ImageDraw.Draw(im)
for y in range(H):
    for x in range(W):
        q=math.hypot(x-34,y-118)
        if q<58:
            b=math.sin(y*.32+math.sin(x*.05)*1.4);l=(x-34)*-.5-(y-118)*.7;c=[(20,44,120),(34,74,170),(58,112,210),(104,164,238)][max(0,min(3,int(1.6+l/28+b*.5+((x+y)%2)*.5)))];im.putpixel((x,y),c+(255,))
r=random.Random(6)
for _ in range(120):
    a=r.random()*6.283;q=26+r.random()*95;L=5+q*.16;p=[(146+math.cos(a)*k*1.3,62+math.sin(a)*k*.8) for k in (q,q+L)];d.line([p[0],p[1]],fill=r.choice([(140,90,220,255),(205,150,255,255),(84,48,150,255),(244,230,255,255)]))
put(im,cr(vf('aur',2.4,-.12)),146,62);pic('fl_wf_jump',im)
json.dump(A,open('/home/user/fb/src/assets/art.json','w'),separators=(',',':'))
o=Image.new('RGB',(1450,820))
for i,k in enumerate(['fl_wf_top','fl_wf_side','fl_wf_jump']):o.paste(get(k).convert('RGB').resize((720,405),0),((i%2)*725,(i//2)*410))
g=vf('aur').resize((S*8,S*8),0);o.paste(g,(850,420),g);o.save('p5.png')
