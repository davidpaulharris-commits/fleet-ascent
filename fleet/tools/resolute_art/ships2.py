from ships import *
import ships
M={}
# science: a survey ship. Short armoured hull, glass laboratory amidships, folding sensor panels
M['v_science']=dict(size=(27,21),parts=[("rect","dark",(0,7.5,3,13.5),.8,hb(.3)),
 ("rect","dark",(7,0,13,5),.9,hb(.3)),("rect","dark",(7,16,13,21),.9,hb(.3)),("line","hull",[(10,0),(10,20)],1.0,("flat",0)),
 ("poly","hull",[(2,6),(18,6),(23,8.5),(26.5,9),(26.5,12),(23,12.5),(18,15),(2,15)],1.6,hb(1.3)),
 ("ell","dome",(12,10.5,4.6,3),2.6,("dome",1.8)),("rect","accent",(3,8,5,13),2.8,("flat",0)),("rect","dark",(19,9.6,22,11.4),2.6,("flat",0))],
 decor=rows([0],range(8,14),"glowA")+rows([8,12],[1,3,17,19],"glowA")+[(20,10,"glowA"),(26,10,"win"),(26,11,"win"),(17,7,"win"),(17,13,"win")])
M['v_hospital']=dict(size=(24,16),parts=[("rect","dark",(0,5,3,11),.8,hb(.3)),("rect","med",(5,.5,9,15.5),1.1,hb(.7)),("rect","med",(11,1,14,15),1.1,hb(.7)),("poly","med",[(2,3.6),(17,3.6),(23.5,7),(23.5,9),(17,12.4),(2,12.4)],1.6,hb(1.3)),
 ("rect","accentT",(6,7,12,9),3.2,("flat",0)),("rect","accentT",(8,5,10,11),3.2,("flat",0))],decor=rows([0],range(6,11),"glowA")+[(22,7,"win"),(22,9,"win"),(17,6,"win"),(17,10,"win"),(7,1,"teal"),(7,15,"teal")])
M['v_colony']=dict(size=(30,20),parts=[("rect","dark",(0,6.5,3,13.5),.8,hb(.3))]+[("rect","hull",(x,1,x+5,19),1.0,hb(.6)) for x in (4,11,18)]+[("ell","dome",(x+2.5,y,2.6,2.6),1.8,("dome",1.6)) for x in (4,11,18) for y in (3.2,16.8)]
 +[("poly","hull",[(2,6),(23,6),(29.5,9),(29.5,11),(23,14),(2,14)],1.7,hb(1.3)),("rect","accent",(5,9.6,20,10.4),3.2,("flat",0))],decor=rows([0],range(7,14),"glowA")+[(28,9,"win"),(28,11,"win"),(24,8,"win"),(24,12,"win")])
M['v_freighter']=dict(size=(26,13),parts=[("rect","dark",(0,3.5,2,9.5),.8,hb(.3)),("poly","hull",[(1,4),(19,4),(25.5,5.6),(25.5,7.4),(19,9),(1,9)],1.4,hb(1.0))]+[("rect","accent",(x,0.5,x+4,12.5),1.9,hb(.7)) for x in (3,8.6,14.2)],
 decor=rows([0],range(4,10),"glowA")+[(24,6,"win"),(24,7,"win"),(21,5,"win"),(21,8,"win")])
M['v_fighter']=dict(size=(8,6),parts=[("rect","dark",(0,1.5,1,4.5),.8,hb(.3)),("rect","hull",(1,0,3,6),1,hb(.4)),("poly","hull",[(1,1.5),(4,1.5),(8,3),(4,4.5),(1,4.5)],1.4,hb(.6))],decor=[(0,2,"glowA"),(0,3,"glowA"),(0,4,"glowA"),(5,3,"win")])
# Kharr. Scarab: an armoured shell of overlapping plates with barbs that trail behind it.
M['scarab']=dict(size=(36,28),parts=[
 ("poly","hull",[(20,2),(30,7),(18,5),(8,1),(4,1.4)],.9,hb(.7)),("poly","hull",[(20,26),(30,21),(18,23),(8,27),(4,26.6)],.9,hb(.7)),
 ("poly","hull",[(15,5),(24,7),(12,8.4),(1,6)],1.0,hb(.6)),("poly","hull",[(15,23),(24,21),(12,19.6),(1,22)],1.0,hb(.6)),
 ("ell","dark",(5,14,4.5,3.4),1.0,("dome",.6)),
 ("ell","hull",(9,14,5.5,5),1.4,("dome",1.3)),("ell","hull",(14.5,14,6,7),1.9,("dome",1.5)),("ell","hull",(20.5,14,6.5,9),2.4,("dome",1.7)),
 ("poly","hull",[(21,3),(29,5.4),(34.5,10.5),(35.5,14),(34.5,17.5),(29,22.6),(21,25),(25,14)],3.2,hb(1.6)),
 ("rect","accent",(8,13.4,22,14.6),5.4,("flat",0)),("poly","dark",[(28,12),(34,12.6),(34,15.4),(28,16)],5.4,("flat",0))],
 decor=rows([1,2],[13,14,15],"glowA")+[(4,1,"glowB"),(4,27,"glowB"),(1,6,"glowB"),(1,22,"glowB"),(33,13,"glowB"),(33,14,"glowB"),(33,15,"glowB"),(30,8,"win"),(30,20,"win")])
# Talon: three hooked blades round a core, the same shape as the Kharr fortress
def rt(p,a,cx,cy):return [(cx+x*math.cos(a)-y*math.sin(a),cy+x*math.sin(a)+y*math.cos(a)) for x,y in p]
hk=[(-2,-5),(9,-7.5),(17,-5),(22,1),(15,-1.6),(8,-1.5),(4,4)]
M['talon']=dict(size=(37,33),parts=[("poly","hull",rt(hk,a,14,16),1.1+.1*i,hb(1.1)) for i,a in enumerate((0,2.094,-2.094))]+[("line","accent",rt([(5,-5),(16,-3)],a,14,16),2.4,("flat",0)) for a in (0,2.094,-2.094)]
 +[("ell","hull",(14,16,7,7),1.8,("dome",2.2)),("ell","accent",(14,16,3,3),4,("dome",.6))],decor=[(14,16,"glowA"),(13,16,"glowA"),(15,16,"glowA")]+[(*rt([(20,-.6)],a,14,16)[0],"glowB") for a in (0,2.094,-2.094)]+[(18,12,"win"),(18,20,"win")])
M['scarab_s']=dict(size=(18,14),parts=[("poly","hull",[(9,1.6),(14,3.4),(8,3.4),(1,.4)],.9,hb(.5)),("poly","hull",[(9,12.4),(14,10.6),(8,10.6),(1,13.6)],.9,hb(.5)),("ell","hull",(6,7,4.4,3.2),1.3,("dome",1.1)),("poly","hull",[(8,2.4),(14,3.6),(17.5,7),(14,10.4),(8,11.6),(11,7)],2.2,hb(1.1)),("line","accent",[(3,7),(10,7)],3.6,("flat",0))],
 decor=[(1,7,"glowA"),(2,6,"glowA"),(2,8,"glowA"),(1,0,"glowB"),(1,13,"glowB"),(16,7,"glowB"),(13,5,"win"),(13,9,"win")])
R.DEFS.update(M)
# second Kharr colour set: bone and blood red instead of bronze and green
st=ships.G['ST'];C=lambda *a:a
st['kharr2']=dict(hull=[C(38,26,34),C(74,54,62),C(118,92,92),C(162,134,122),C(204,178,152),C(236,216,186)],accent=[C(100,14,34),C(168,30,52),C(228,76,84)],dark=[C(18,10,16),C(42,24,34),C(66,40,52)],glowA=C(255,90,80),glowB=C(255,60,70),glowC=C(255,140,80),win=C(255,200,150))
