"""Record the audiobooks (Archives > The novels > Listen) with Kokoro TTS, Apache License 2.0.
pip install kokoro-onnx soundfile; put kokoro-v1.0.onnx and voices-v1.0.bin (github.com/thewh1teagle/kokoro-onnx,
release model-files-v1.0) in the folder you run this from. Needs ffmpeg. About an hour on four cores; parts already in out/ are skipped.
Then copy out/*.webm to public/voice/ and write src/assets/voice.json: {book: [{len, times}, one per part]}."""
import json,re,sys,os,time,subprocess,numpy as np,soundfile as sf,onnxruntime as rt
from multiprocessing import Pool
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B=json.load(open(ROOT+'/src/assets/books.json'))
VO={'marauder':('bm_george',.95),'callirrhoe':('bm_lewis',.95),'redstone':('bf_emma',.83)}
KEEP={'AI','AIS','ID','II','III','IV','VI','VII','VIII','IX','XI','XII','OMU','UESC','EMP','EVA','HUD','DNA'}
def clean(t):
    t=re.sub(r'^(#+|>)\s*','',t); t=re.sub(r'\*+','',t)
    t=t.replace('’',"'").replace('‘',"'").replace('“','"').replace('”','"')
    t=re.sub(r'\bUE\b','U.E.',t).replace("Ileth'Saren",'Eyeleth Saren').replace('Castellan','Kastellan')
    t=re.sub(r'\s*[—–]\s*',', ',t).replace('…','...').replace('&','and').replace('[','').replace(']','')
    t=re.sub(r"\b[A-Z]{2,}\b",lambda m:m[0] if m[0] in KEEP or m[0].upper() in KEEP else m[0].capitalize(),t)
    return t.strip(' ,')
def sil(s): return np.zeros(int(24000*s),np.float32)
K=None
def init():
    global K
    from kokoro_onnx import Kokoro
    o=rt.SessionOptions();o.intra_op_num_threads=1;o.inter_op_num_threads=1
    K=Kokoro.from_session(rt.InferenceSession('kokoro-v1.0.onnx',o,providers=['CPUExecutionProvider']),'voices-v1.0.bin')
def job(a):
    b,i=a; f=f'out/{b}-{i+1}'
    if os.path.exists(f+'.json'): return
    v,sp=VO[b]; p=B[b]['parts'][i]; t0=time.time(); out=[];n=0;times=[]
    def add(x):
        nonlocal n; out.append(x.astype(np.float32)); n+=len(x)
    def say(t): add(K.create(t,voice=v,speed=sp,lang='en-gb')[0])
    if i==0: say(B[b]['title']+'. By '+B[b]['by']+'.'); add(sil(1.2))
    say(re.sub(r'^Part ([IVX]+):',lambda m:'Part '+dict(I='One',II='Two',III='Three',IV='Four',V='Five',VI='Six',VII='Seven',VIII='Eight',IX='Nine',X='Ten',XI='Eleven',XII='Twelve')[m[1]]+'.',p['title']).replace(':','.').replace('&','and')+'.'); add(sil(1.1))
    for t in p['paras']:
        times.append(round(n/24000,2)); c=clean(t)
        if not re.search(r'\w',c): add(sil(1.3)); continue
        head=t.startswith('#')
        if head: add(sil(.5)); c=c.rstrip('.')+'.'
        say(c); add(sil(.8 if head else .5))
    x=np.concatenate(out); sf.write(f+'.wav',x,24000)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',f+'.wav','-af','loudnorm=I=-17:TP=-1.5:LRA=11','-ar','48000','-ac','1','-c:a','libopus','-b:a','32k','-application','voip',f+'.webm'],check=True)
    json.dump({'len':round(n/24000,2),'times':times},open(f+'.json','w')); os.remove(f+'.wav')
    print(b,i+1,round(n/24000/60,1),'min audio in',round(time.time()-t0),'s',flush=True)
if __name__=='__main__':
    os.makedirs('out',exist_ok=True)
    J=[(b,i) for b in B for i in range(len(B[b]['parts']))]; J.sort(key=lambda a:-sum(len(x) for x in B[a[0]]['parts'][a[1]]['paras']))
    if len(sys.argv)>1: J=J[-1:]
    with Pool(4,init) as P: list(P.imap_unordered(job,J,chunksize=1))
    print('ALL DONE')
