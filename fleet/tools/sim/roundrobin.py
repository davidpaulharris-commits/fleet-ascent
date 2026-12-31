# Every fleet against every other. Bundle first: npx esbuild tools/sim/roundrobin.ts --bundle --format=esm --platform=node --outfile=/tmp/rr0.mjs
# python3 tools/sim/roundrobin.py <tag> '<js patch using D = DEFS, X = data>' <games per duel seating> <games per three-way seating>   (2 2 takes about 17 minutes)
import subprocess,sys,itertools,collections,concurrent.futures as cf
tag,patch=sys.argv[1],sys.argv[2] if len(sys.argv)>2 else ''; n2=int(sys.argv[3]) if len(sys.argv)>3 else 2; n3=int(sys.argv[4]) if len(sys.argv)>4 else 2; bin=sys.argv[5] if len(sys.argv)>5 else '/tmp/rr0.mjs'
F=['uesc','kharr','mars','fang','solace'];M=['jovian','saturn','belt','neptune','helios','sharddrift']
jobs=[(m,f'{a},{b}',n2) for m in M for a,b in itertools.permutations(F,2)] if n2 else []
if n3: jobs+=[('trinity',','.join(t[i:]+t[:i]),n3) for c in itertools.combinations(F,3) for t in (c,c[::-1]) for i in range(3)]
def run(j):
    r=subprocess.run(['timeout','500','node',bin,j[0],j[1],str(j[2]),patch],capture_output=True,text=True)
    if r.returncode: print('ERR',j,r.stderr[-300:])
    return r.stdout.split('\n')
with cf.ThreadPoolExecutor(4) as ex: L=[l.split() for o in ex.map(run,jobs) for l in o if l]
open(f'/tmp/rr_{tag}.txt','w').write('\n'.join(' '.join(l) for l in L))
pair=collections.Counter();bym=collections.defaultdict(collections.Counter);tw=collections.Counter();tn=collections.Counter();d2=d3=0
for m,s,w,_,t in L:
    s=s.split(',')
    if len(s)==2:
        d2+=w=='draw'
        if w!='draw': o=s[0] if s[1]==w else s[1];pair[w,o]+=1;bym[m][w]+=1
    else:
        d3+=w=='draw'
        for x in s:tn[x]+=1
        tw[w]+=1
print('==',tag,patch[:200])
if n2:
    print('duel wins, row beats column;  total %  | by map',M,'draws',d2)
    for a in F:
        won=sum(pair[a,b] for b in F);los=sum(pair[b,a] for b in F)
        print(f'{a:7}',' '.join(f'{pair[a,b]:3}' if a!=b else '  .' for b in F),f' {100*won/max(1,won+los):4.0f}% |',' '.join(f'{bym[m][a]:3}' for m in M))
if n3: print('three-way win % (33 is even):',{x:round(100*tw[x]/tn[x]) for x in F},'draws',d3)
