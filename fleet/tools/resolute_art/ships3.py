from ships2 import *
D=R.DEFS
# bigger noses
def rep(n,a,b):
    df=D[n];df['parts']=[(k,m,[b.get(p,p) for p in args] if k=='poly' else args,h,pr) for k,m,args,h,pr in df['parts']]
rep('i_carrier',0,{(51,10):(52,8.6),(55.5,13.5):(58.5,12),(55.5,16.5):(58.5,18),(51,20):(52,21.4)});D['i_carrier']['size']=(59,30)
D['i_carrier']['decor']=[d for d in D['i_carrier']['decor'] if d[0]<55]+[(57,13,'win'),(57,15,'win'),(57,17,'win')]
rep('v_hospital',0,{(17,3.6):(18,3.2),(23.5,7):(26,5.8),(23.5,9):(26,10.2),(17,12.4):(18,12.8)});D['v_hospital']['size']=(27,16)
D['v_hospital']['decor']=[d for d in D['v_hospital']['decor'] if d[0]!=22]+[(24,6,'win'),(24,8,'win'),(24,10,'win')]
for n in('lancer','lancer_x'):
    rep(n,0,{(30,4.4):(31,3.9),(37.5,6):(39.5,5.4),(30,13.6):(31,14.1),(37.5,12):(39.5,12.6),(37.5,7):(39.5,7.2),(37.5,11):(39.5,10.8)})
    D[n]['size']=(40,18);D[n]['decor']=[d for d in D[n]['decor'] if d[2]!='glowB']+[(x,y,'glowB') for x in (38,39) for y in ((6,12) if n=='lancer_x' else (6,5,12,13)) if n=='lancer_x' or (x,y) in ((38,6),(38,12))]
D['lancer_x']['parts']=[(k,m,[(x,y+(1.2 if y<9 else -1.2)) if y in (1.2,16.8,3.2,14.8,4.8,13.2) else (x,y-1) if y==7 else (x,y+1) if y==11 else (x,y) for x,y in a] if k=='line' else a,h,p) for k,m,a,h,p in D['lancer_x']['parts']]
def sym(n,A):
    """Rebuild a ship from its top half so both sides match exactly, on an odd-height grid with a true centre line."""
    df=D[n];W,H=df['size'];H=int(math.ceil(H));H+=1-H%2;W=int(math.ceil(W));W+=1-W%2;c=(H-1)/2;out=[]
    for k,m,a,h,pr in df['parts']:
        if k=='poly':
            ys=[y for _,y in a];mid=(min(ys)+max(ys))/2-A;put=lambda s:[(x,c+.5+s*((y-A)*1.002-.004)) for x,y in a]
            if abs(mid)<=.8:
                top=[(x,(y-A)-.004) for x,y in a if y<=A];top.sort(key=lambda p:0) 
                # split the outline into its upper chain and mirror it
                up=[(x,min(y,0)) for x,y in top]
                pts=sorted(up,key=lambda p:p[0]) if n!='scarab' and n!='scarab_s' else None
                if pts: out.append((k,m,[(x,c+.5+y) for x,y in pts]+[(x,c+.5-y) for x,y in pts[::-1]],h,pr))
                else:
                    out.append((k,m,[(x,c+.5+(y-A)) for x,y in a],h,pr))
            elif mid<0: out+= [(k,m,put(1),h,pr),(k,m,put(-1),h,pr)]
        elif k=='line':
            ys=[y for _,y in a];mid=(min(ys)+max(ys))/2-A
            if abs(mid)<=.8: out.append((k,m,[(x,round(c+(y-A))) for x,y in a],h,pr))
            elif mid<0: out+=[(k,m,[(x,round(c+(y-A))) for x,y in a],h,pr),(k,m,[(x,2*c-round(c+(y-A))) for x,y in a],h,pr)]
        elif k=='rect':
            x0,y0,x1,y1=a;mid=(y0+y1)/2-A;hh=(y1-y0)/2
            if abs(mid)<=.8: out.append((k,m,(x0,c-hh,x1,c+hh),h,pr))
            elif mid<0: out+=[(k,m,(x0,c+y0-A,x1,c+y1-A),h,pr),(k,m,(x0,c-(y1-A),x1,c-(y0-A)),h,pr)]
        else:
            x,y,rx,ry=a
            if abs(y-A)<=.8: out.append((k,m,(x,c,rx,ry),h,pr))
            elif y<A: out+=[(k,m,(x,c+y-A,rx,ry),h,pr),(k,m,(x,c-(y-A),rx,ry),h,pr)]
    dec=[]
    for x,y,key in df['decor']:
        d=int(math.floor(A-y+.5))
        if d>=0: dec+=[(x,c-d,key),(x,c+d,key)]
    D[n]=dict(size=(W,H),parts=out,decor=dec)
AX={'lancer':9,'lancer_x':9,'i_carrier':15,'i_escort':6,'v_fighter':3,'v_science':10.5,'i_minelayer':8.5,'v_hospital':8,'v_colony':10,'v_freighter':6.5,'scarab':14,'scarab_s':7}
for n,A in AX.items():sym(n,A)
def fr(n,sc=1.0,a=0.0,pal="concord"):
    W,H=D[n]['size'];S=int(math.ceil(math.hypot(W*sc,H*sc)))+2
    if (S-H*sc)%2:S+=1
    return build_rot(n,pal,a,sc,S)
