from ships3 import *
F=("flat",0);S={}
wr=lambda x0,x1,y,st=.67,k="win":[(x0+i*st,y,k) for i in range(int((x1-x0)/st))]
eng=lambda y0,y1:("rect","dark",(0,y0,4,y1),.8,hb(.4))
def pr(dy=0,drop=0):   # far prong, lance bay, near prong. Same length as the top view
    d=dy;e=dy+drop
    return ([("poly","hull",[(13,3+d),(24,3.4+d),(39,4.7+e),(39,5.5+e),(24,5.6+d),(13,5.6+d)],.5,hb(.5)),("poly","dark",[(13,5.2+d),(27,5.4+d),(27,6.8+d),(13,6.8+d)],.4,F)],
            [("poly","hull",[(13,6.4+d),(24,6.5+d),(39.5,7.4+e),(39.5,8.6+e),(30,9.6+d+drop*.5),(13,10+d)],1.7,hb(.9)),("poly","accent",[(20,7.6+d),(29,7.8+d+drop*.4),(20,8.5+d)],3,F),("line","hull",[(24,7+d),(24,9.6+d)],1.7,F),("line","hull",[(31,7.5+d+drop*.4),(31,9.2+d+drop*.4)],1.7,F)],
            [(17+i,6+d,"glowA") for i in range(0,11)]+[(39,7.8+e,"glowB"),(38.6,5+e,"glowB")]+wr(15,30,9.1+d))
def mk(k,H,hull,mid,dec,dy=0,drop=0,ey=(4,9)):
    far,near,pd=pr(dy,drop);S[k]=dict(size=(41,H),parts=far+[eng(*ey)]+hull+near+mid,decor=[(0,ey[0]+.7+i*.67,"glowA") for i in range(0,int((ey[1]-ey[0])/.67),2)]+pd+dec)
# A Blade: the lowest. No tower at all, only a sliver of bridge glass
mk('s_blade',12,[("poly","hull",[(3,3.6),(7,2.4),(15,2.6),(19,4.6),(19,9.6),(14,10.2),(5,10.2),(3,9)],1.2,hb(1.2)),("poly","hull",[(8,2.6),(10,1.4),(13,1.6),(16,3)],1.1,hb(.5))],
 [("rect","accent",(5,5,13,5.4),2.8,F),("rect","dark",(6,7.8,10,8.8),2.4,F),("line","hull",[(12,2.8),(12,10)],1.2,F)],wr(10.6,14,2.3,.67,"glowA")+wr(5,17,4)+wr(5,16,6.4))
# B Raked: low hull with a small command fin leaning back over the engines
mk('s_raked',14,[("poly","hull",[(5,5),(4.4,.8),(8,.6),(13,3.4),(16,5)],1.0,hb(.8)),("poly","hull",[(3,5),(8,4.2),(15,4.4),(20,6.4),(20,11),(14,12),(5,12),(3,11)],1.2,hb(1.2))],
 [("rect","accent",(5,6.6,14,7),2.8,F),("rect","dark",(6,9.4,10,10.4),2.4,F),("line","hull",[(12,4.6),(12,11.8)],1.2,F)],wr(6,9.5,1.6,.67,"glowA")+wr(5.4,13,3.6)+wr(5,18,5.7)+wr(5,16,8.2),dy=1.8,ey=(5.6,11))
# C Arrow: one unbroken slope from the engines down to the tips
mk('s_arrow',14,[("poly","hull",[(3,1.6),(6,.8),(10,1.4),(24,6.6),(24,10.6),(12,12),(5,12),(3,11)],1.2,hb(1.2))],
 [("poly","dark",[(9,2.2),(11,2.6),(15,4.2),(9,3.4)],2.6,F),("poly","accent",[(5,5),(16,6),(16,6.5),(5,5.8)],2.8,F),("rect","dark",(6,9.2,10,10.2),2.4,F),("line","hull",[(12,2.4),(12,11.8)],1.2,F)],wr(9.6,13.6,3,.67,"glowA")+wr(4.6,9,3.8)+wr(5,20,7.4),dy=1.6,ey=(4,10.6))
# D Keel: flat clean top like a racing hull, with the bulk and a fin slung underneath
mk('s_keel',14,[("poly","hull",[(6,9.4),(16,9.4),(12,13.2),(8.4,13.2)],.9,hb(.7)),("poly","hull",[(3,2.6),(8,2),(17,2.6),(20,4.4),(19,9.2),(14,10.8),(6,10.4),(3,8.6)],1.2,hb(1.3)),("poly","hull",[(6,2.2),(7,1),(11,1),(14,2.4)],1.1,hb(.5))],
 [("rect","accent",(5,4.8,14,5.2),2.8,F),("rect","dark",(5.6,7.6,9.6,8.6),2.4,F),("line","hull",[(12,2.8),(12,10.4)],1.2,F)],wr(7.6,11.4,1.8,.67,"glowA")+wr(5,17,3.9)+wr(5,16,6.3)+wr(9.4,12.6,11.6),ey=(3.4,8.4))
# in-game versions thin the windows out
for k in list(S):
    S[k+'_g']=dict(S[k],decor=[d for i,d in enumerate(S[k]['decor']) if d[2]!='win' or i%5==0],parts=[p for p in S[k]['parts'] if not(p[0]=='line')])
R.DEFS.update(S)
if __name__=='__main__':
    src=open('/home/user/w/sheets.py').read();exec(src[src.index("from PIL"):src.index("opts=[")]);import textwrap
    T=(147,165,189);GO=(255,204,102);TX=(230,226,212);W,rh,top=1700,300,470;im=bgd(W,top+rh*4);d=ImageDraw.Draw(im)
    d.text((30,20),'THE RESOLUTE FROM THE SIDE',font=ft(28),fill=GO);d.text((810,60),'DETAILED',font=ft(17),fill=T,anchor='mt');d.text((1480,60),'IN THE GAME',font=ft(17),fill=T,anchor='mt')
    def left(n,sc,z,x,cy,f=fr):
        s=fr(n,sc);s=s.crop(s.getbbox());s=s.resize((s.width*z,s.height*z),0);im.paste(s,(x,cy-s.height//2),s)
    left('lancer_x',3,6,450,260);left('lancer',1,7,1330,260);d.text((30,230),'FROM ABOVE',font=ft(22),fill=T);d.text((30,264),'Locked in, for comparison',font=ft(17),fill=TX)
    for i,(k,t,b) in enumerate([('s_blade','A · BLADE','The lowest and flattest. No tower, just a sliver of bridge glass'),('s_raked','B · RAKED','Low hull with a small command fin leaning back over the engines'),('s_arrow','C · ARROW','One unbroken slope from the engines down to the prongs'),('s_keel','D · KEEL','Clean, flat top. The bulk and a fin hang underneath')]):
        y=top+i*rh;d.line([30,y,W-30,y],fill=(50,58,90),width=2);d.text((30,y+90),t,font=ft(26),fill=GO);d.multiline_text((30,y+134),'\n'.join(textwrap.wrap(b,30)),font=ft(17),fill=TX,spacing=6)
        left(k,3,6,450,y+rh//2);left(k+'_g',1,7,1330,y+rh//2)
    im.save(O+'/12-resolute-side-options.png')
