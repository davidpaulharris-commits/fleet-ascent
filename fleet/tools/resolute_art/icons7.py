exec(open('/home/user/w/pics6.py').read().split("W,H=240,135")[0].replace("open('pics4.py')","open('/home/user/w/pics4.py')"))
M={'icon_carrier':('i_carrier','concord'),'icon_science':('v_science','concord'),'icon_warbird':('scarab','kharr'),'icon_raider':('scarab_s','kharr'),'icon_kfighter':('scarab_s','kharr')}
for ic,(n,pal) in M.items():
    print(ic,get(ic).size,D[n]['size'])
    w,h=D[n]['size'];k=min(34/w,23/h,1)*(.62 if ic=='icon_kfighter' else 1);s=cr(fr(n,k,pal=pal));im=Image.new('RGBA',(36,24));im.alpha_composite(s,((36-s.width)//2,(24-s.height)//2));A['images'][ic]=uri(im.resize((108,72),0))
json.dump(A,open('/home/user/fleet-ascent/fleet/src/assets/art.json','w'),separators=(',',':'))
o=Image.new('RGB',(1300,170),(14,16,34));x=0
for ic in list(M)+['icon_cruiser','icon_escort','icon_kdread','icon_kcarrier','icon_minelayer','icon_colony']:s=get(ic);o.paste(s,(x,20),s);x+=115
o.save('/tmp/i.png')
