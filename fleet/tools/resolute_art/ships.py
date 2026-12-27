import sys,os,math
sys.path.insert(0,'/home/user/fa/tools')
src=open('/home/user/fa/tools/gen_assets.py').read().split('\nSHIPS = {')[0].replace('os.path.dirname(os.path.abspath(__file__))','"/home/user/fa/tools"')
G={'__file__':'/home/user/fa/tools/gen_assets.py'};exec(compile(src,'g','exec'),G)
R=G['R'];build_rot=G['build_rot'];Image=G['Image']
hb=lambda b=1.0:("bevel",b)
def rows(xs,ys,k): return [(x,y,k) for x in xs for y in ys]
N={}
# A: Lancer. A faceted hull whose whole front half is split into two long prongs, with the lance charging between them.
N['lancer']=dict(size=(38,18),parts=[
 ("rect","dark",(0,4.5,4,13.5),0.8,hb(.4)),
 ("poly","hull",[(3,3.5),(6,1),(14,1),(18,4),(18,14),(14,17),(6,17),(3,14.5)],1.0,hb(1.3)),
 ("poly","dark",[(16,7),(27,7.4),(27,10.6),(16,11)],0.6,("flat",0)),
 ("poly","hull",[(12,3),(21,2.4),(30,4.4),(37.5,6),(37.5,7),(19,7.4),(12,7.4)],1.6,hb(.9)),
 ("poly","hull",[(12,15),(21,15.6),(30,13.6),(37.5,12),(37.5,11),(19,10.6),(12,10.6)],1.6,hb(.9)),
 ("poly","accent",[(20,3.8),(29,5.2),(20,5.2)],3.0,("flat",0)),
 ("poly","accent",[(20,14.2),(29,12.8),(20,12.8)],3.0,("flat",0)),
 ("poly","hull",[(5,6.4),(13,6.4),(16.5,8.4),(16.5,9.6),(13,11.6),(5,11.6)],2.4,hb(1.3)),
 ("rect","dark",(7,3,11,4),2.2,("flat",0)),("rect","dark",(7,14,11,15),2.2,("flat",0)),
],decor=rows([0],range(5,14),"glowA")+rows(range(18,27),[9],"glowA")+[(17,9,"win"),(37,6,"glowB"),(37,11,"glowB")]+rows([13],[8,10],"win"),
 det=[("line","hull",[(9,1.2),(9,6)],1.2,("flat",0)),("line","hull",[(9,12),(9,16.8)],1.2,("flat",0)),("line","hull",[(24,3.2),(24,7)],1.6,("flat",0)),("line","hull",[(24,11),(24,14.8)],1.6,("flat",0)),("line","hull",[(31,4.8),(31,7)],1.6,("flat",0)),("line","hull",[(31,11),(31,13.2)],1.6,("flat",0)),("line","dark",[(7,9),(12,9)],3,("flat",0))],
 ddec=[(x/1.5+18,y,"win") for x in range(0,24,2) for y in (6.4,11.6)]+[(5+x*.67,y,"win") for x in range(12) for y in (5.7,12.3)])
# B: Tandem. Two slim hulls bolted side by side and staggered: the gun hull runs ahead, the engine hull sits behind. No symmetry.
N['tandem']=dict(size=(38,19),parts=[
 ("rect","dark",(0,9.5,4,17.5),0.8,hb(.4)),("rect","dark",(9,2,13,7),0.8,hb(.3)),
 ("poly","hull",[(12,5),(24,5),(24,13),(12,13)],0.8,hb(.5)),
 ("poly","hull",[(11,1.5),(28,0.5),(37.5,4),(37.5,5.4),(28,8.6),(11,7.6)],1.5,hb(1.3)),
 ("poly","hull",[(3,9),(18,9),(26,11.5),(29,14),(26,16.5),(18,18.5),(3,18)],1.4,hb(1.5)),
 ("poly","accent",[(14,3),(27,2.4),(30,3.6),(14,3.8)],3.0,("flat",0)),
 ("rect","accent",(6,16,18,16.4),3.0,("flat",0)),
 ("rect","dark",(24,4.6,35,5.2),2.8,("flat",0)),
 ("poly","hull",[(6,11.5),(13,11.5),(16,13),(13,14.8),(6,14.8)],3.0,hb(1.1)),
],decor=rows([0],range(10,18),"glowA")+rows([9],range(3,7),"glowA")+[(37,4,"glowB"),(37,5,"glowB"),(28,14,"win"),(27,13,"win")]+rows([15,18,21],[6],"win")+[(14,12,"win"),(14,14,"win"),(20,16,"win"),(20,11,"win")],
 det=[("line","hull",[(17,1.2),(17,8)],1.6,("flat",0)),("line","hull",[(23,.9),(23,8)],1.6,("flat",0)),("line","hull",[(30,1.4),(30,7.8)],1.6,("flat",0)),("line","hull",[(19,9.4),(19,18)],1.6,("flat",0)),("line","dark",[(7,13),(12,13)],4,("flat",0))],
 ddec=[(13+x*.67,6.7,"win") for x in range(22)]+[(5+x*.67,y,"win") for x in range(20) for y in (10,17.3)])
# C: Ironclad. A ship of the line: one deep armoured hull, ram bow, gun sponsons in steps, tower aft.
N['ironclad']=dict(size=(37,19),parts=[
 ("rect","dark",(0,5,4,14),0.8,hb(.4)),
 ("poly","dark",[(5,2.5),(23,2.5),(29,6),(29,13),(23,16.5),(5,16.5)],0.8,hb(.3)),
 ("rect","hull",(5,1,10,18),1.2,hb(.8)),("rect","hull",(12,0.5,17,18.5),1.3,hb(.8)),("rect","hull",(19,1.5,23,17.5),1.2,hb(.8)),
 ("poly","hull",[(2,4.5),(24,4),(32,6.5),(36.5,9),(36.5,10),(32,12.5),(24,15),(2,14.5)],1.7,hb(1.5)),
 ("rect","accent",(5,6,22,6.4),3.2,("flat",0)),("rect","accent",(5,12.6,22,13),3.2,("flat",0)),
 ("rect","hull",(5,7.6,12,11.4),3.3,hb(1.2)),
 ("rect","dark",(16,8.5,28,10.5),3.0,("flat",0)),
],decor=rows([0],range(6,14),"glowA")+rows(range(18,28,3),[9,10],"glowA")+rows([8,15,21],[1,18],"glowC")+[(36,9,"win"),(36,10,"win"),(11,8,"win"),(11,11,"win"),(30,8,"win"),(30,11,"win")],
 det=[("line","hull",[(13.5,4.3),(13.5,14.7)],2.4,("flat",0)),("line","hull",[(29,5.7),(29,13.3)],2.0,("flat",0)),("line","dark",[(7,9.5),(10,9.5)],5,("flat",0))]+[("rect","dark",(x,y,x+1.6,y+.6),2.6,("flat",0)) for x in (6.6,13.6,20) for y in (2.4,16)],
 ddec=[(4+x*.67,y,"win") for x in range(34) for y in (5.2,13.8)])
# the rest of the fleet, drawn from the ironclad
N['i_escort']=dict(size=(19,13),parts=[("rect","dark",(0,3.5,2,8.5),0.8,hb(.3)),("rect","hull",(4,0,7,12),1.1,hb(.7)),("poly","hull",[(1,3),(11,2.6),(18.5,5.4),(18.5,6.6),(11,9.4),(1,9)],1.6,hb(1.2)),("rect","accent",(3,4,8,4),3,("flat",0)),("rect","accent",(3,8,8,8),3,("flat",0)),("rect","dark",(10,6,14,6),3,("flat",0))],
 decor=rows([0],range(4,9),"glowA")+[(11,6,"glowA"),(13,6,"glowA"),(18,6,"win"),(5,0,"glowC"),(5,12,"glowC"),(7,6,"win")])
N['i_carrier']=dict(size=(56,30),parts=[("rect","dark",(0,8,5,22),0.8,hb(.4)),("poly","dark",[(7,4),(40,4),(46,9),(46,21),(40,26),(7,26)],0.8,hb(.3)),
 ("rect","hull",(7,1,14,29),1.2,hb(1)),("rect","hull",(17,0.5,25,29.5),1.3,hb(1)),("rect","hull",(28,1,35,29),1.2,hb(1)),("rect","hull",(38,3,42,27),1.1,hb(.8)),
 ("poly","hull",[(3,6),(41,6),(51,10),(55.5,13.5),(55.5,16.5),(51,20),(41,24),(3,24)],1.8,hb(1.6)),
 ("rect","accent",(7,8.5,40,9),3.4,("flat",0)),("rect","accent",(7,21,40,21.5),3.4,("flat",0)),
 ("rect","dark",(18,12,48,18),2.6,("flat",0)),("rect","hull",(6,11,14,19),3.4,hb(1.3))],
 decor=rows([0],range(9,22),"glowA")+rows(range(21,48,4),[12,18],"glowA")+rows([46,47],[15],"glowC")+rows([10,21,31,40],[2,28],"win")+rows([13],[13,17],"win")+[(55,14,"win"),(55,16,"win")])
N['i_science']=dict(size=(26,17),parts=[("rect","dark",(0,6,2,11),0.8,hb(.3)),("rect","hull",(4,2,7,15),1.1,hb(.6)),("poly","hull",[(1,5),(15,5),(20,7),(20,10),(15,12),(1,12)],1.6,hb(1.2)),
 ("line","dark",[(20,8),(25,2)],1,("flat",0)),("line","dark",[(20,9),(25,15)],1,("flat",0)),("line","dark",[(20,8.5),(25,8.5)],1,("flat",0)),("rect","accent",(4,8,13,9),3.2,("flat",0))],
 decor=rows([0],range(6,12),"glowA")+[(25,2,"glowA"),(25,15,"glowA"),(25,8,"glowA"),(25,9,"glowA"),(15,7,"win"),(15,10,"win"),(9,6,"win"),(9,11,"win")])
N['i_minelayer']=dict(size=(24,17),parts=[("rect","dark",(0,5,4,12),0.8,hb(.3)),("rect","hull",(5,1,9,16),1.2,hb(.7)),("rect","hull",(11,1.5,15,15.5),1.2,hb(.7)),("poly","hull",[(3,4.5),(17,4.5),(23.5,7.5),(23.5,9.5),(17,12.5),(3,12.5)],1.6,hb(1.2)),
 ("ell","accent",(7,3,1.6,1.6),2.6,("dome",.6)),("ell","accent",(13,3,1.6,1.6),2.6,("dome",.6)),("ell","accent",(7,14,1.6,1.6),2.6,("dome",.6)),("ell","accent",(13,14,1.6,1.6),2.6,("dome",.6))],
 decor=rows([0],range(6,12),"glowA")+[(0,8,"glowB"),(0,9,"glowB"),(22,8,"win"),(22,9,"win"),(17,7,"win"),(17,10,"win")])
# side views (for the lift screen and briefings)
wr=lambda x0,x1,y,st=.67:[(x0+i*st,y,"win") for i in range(int((x1-x0)/st))]
N['side_lancer']=dict(size=(38,13),parts=[("rect","dark",(0,5,4,11),.8,hb(.4)),("poly","hull",[(3,4),(8,3.4),(16,3.4),(22,5),(37.5,7),(37.5,8),(22,9.5),(16,12.4),(6,12.4),(3,11)],1.2,hb(1.4)),("poly","hull",[(7,4),(9,.6),(13,.6),(15.5,4)],1,hb(.8)),("poly","accent",[(20,6),(31,7),(20,7.4)],2.8,("flat",0)),("rect","dark",(7,9.6,14,10.4),2.6,("flat",0))],
 decor=rows([0],range(5,12),"glowA")+[(37,7,"glowB")]+wr(6,20,5.4)+wr(6,16,8.4)+wr(9.5,14,2))
N['side_tandem']=dict(size=(38,14),parts=[("rect","dark",(0,6,4,12),.8,hb(.4)),("rect","dark",(9,2,13,6),.8,hb(.3)),("poly","hull",[(11,1.5),(27,1),(37.5,3.8),(37.5,5),(27,7.5),(11,7)],1.1,hb(1.2)),("poly","hull",[(3,5.6),(18,5.6),(27,9),(29,10.6),(24,13),(5,13),(3,11.6)],1.5,hb(1.4)),("poly","hull",[(14,1.6),(16,0),(20,0),(21,1.6)],1,hb(.5)),("rect","accent",(6,11,20,11.4),3,("flat",0))],
 decor=rows([0],range(6,13),"glowA")+[(37,4,"glowB")]+wr(14,30,4)+wr(6,20,7.6)+wr(6,22,9.4))
N['side_ironclad']=dict(size=(37,14),parts=[("rect","dark",(0,5,4,11.5),.8,hb(.4)),("poly","hull",[(2,4.4),(25,4.4),(33,6),(36.5,9.6),(31,11.4),(26,12.6),(4,12.6),(2,11)],1.2,hb(1.5)),
 ("poly","hull",[(5,4.6),(6,1.8),(8,1.8),(8.6,0),(11,0),(11.6,1.8),(14,1.8),(16,4.6)],1,hb(.9)),("rect","hull",(5,8,10,11.4),2.4,hb(.7)),("rect","hull",(12,8,17,11.4),2.4,hb(.7)),("rect","hull",(19,8,23,11.4),2.4,hb(.7)),("rect","accent",(4,6.6,26,7),2.8,("flat",0))]+[("rect","dark",(x,9.3,x+2,10),3.6,("flat",0)) for x in (6.6,13.6,20)],
 decor=rows([0],range(6,12),"glowA")+wr(4,30,5.6)+wr(7,13,3)+[(36,9,"glowC")])
for k in list(N):
    if 'det' in N[k]: N[k+'_x']=dict(size=N[k]['size'],parts=N[k]['parts']+N[k]['det'],decor=N[k]['decor']+N[k]['ddec'])
R.DEFS.update(N)
def fr(n,sc=1.0,a=0.0,pal="concord"):
    df=R.DEFS[n];W,H=df['size'][0]*sc,df['size'][1]*sc
    return build_rot(n,pal,a,sc,int(math.ceil(math.hypot(W,H)))+2)
