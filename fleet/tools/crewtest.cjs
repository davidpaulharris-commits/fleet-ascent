// Crew Mode autopilot: plays each kind of job at three levels and prints how it went.
// npm run build:single, then: NODE_PATH=$(npm root -g) node tools/crewtest.cjs escort,bounty   (no list = all eight)
const {chromium}=require('playwright');
const run=async(save,fn)=>{
 const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
 const pg=await b.newPage({viewport:{width:1280,height:720}});const errs=[];
 pg.on('pageerror',e=>errs.push('PE '+e.message+(e.stack||'').slice(0,400)));pg.on('console',m=>m.type()==='error'&&errs.push(m.text().slice(0,200)));
 await pg.goto('file://'+require('path').resolve(__dirname,'../dist-single/index.html')+'');
 await pg.evaluate(s=>{localStorage.setItem('fa-crew-1',JSON.stringify(s))},save);
 for(let i=0;i<40;i++){await pg.waitForTimeout(400);if(await pg.$('#mmCodex')&&await pg.isVisible('#mmCodex'))break;await pg.click('#pressStart',{timeout:300}).catch(()=>{});}
 await pg.evaluate(()=>{window.__fa.hud.modesOpen=()=>true;window.__fa.hud.openCrew();});
 await pg.waitForTimeout(1500);
 const f=pg.frames().find(x=>x!==pg.mainFrame());
 await f.click('#go');await pg.waitForTimeout(400);
 try{await fn(pg,f,n=>pg.screenshot({path:'/tmp/w/'+n+'.png'}));}catch(e){console.log('TEST ERR',e.message.slice(0,600));}
 console.log('errors',errs);await b.close();
};
run.save={area:'bridge',x:144,y:122,face:'n',met:{},flags:{ready:1},done:{xo:true,ashore:true,hale:true},seen:{},callT:9999};
run({...run.save,ship:{loc:'olympus',docked:false,to:null,prog:0,resume:null,sh:100,hull:100}},async(pg,f,shot)=>{
 await f.evaluate(()=>{const c=__crew;c.bot=(type,opts={})=>{
  const {S,P,FL,keys}=c;const log=[];S.ship={loc:'olympus',docked:false,to:null,prog:0,resume:null,sh:100,hull:100};S.jobsDone=opts.lvl||0;S.up=opts.up||{shield:0,beam:0,torp:0,hull:0};S.job=null;S.blades=null;S.callT=1e9;FL.engaged=false;FL.ents=[];FL.loc=null;
  c.takeConn();const j=c.makeJob({type});if(opts.set)Object.assign(j,opts.set);S.job=j;const h0=S.helite,d0=S.jobsDone;let t=0,minH=100,ruled=0;
  const go=k=>{S.ship.to=k;S.ship.prog=0;S.ship.dur=5;FL.loc=null;FL.ents=[]};
  while(S.job&&t<240){t+=1/30;
   if(c.isTalking()){c.advance();c.advance();continue}
   if(c.ASK.on){const n=c.ASK.opts.length;let i=opts.ans??0;if(type==='diplomat')i={uesc:0,mars:1,split:2}[opts.truth?.(j)]??i;c.choose(Math.min(i,n-1));continue}
   if(c.NAV.on)break;
   if(S.ship.docked){log.push('docked!');break}
   keys.clear();
   if(!S.ship.to){
    if(FL.loc!==S.ship.loc)c.buildScene(S.ship.loc);
    if(S.job.loc!==S.ship.loc){if(!FL.engaged&&!c.foes().length)go(S.job.loc);}
    else{const fo=c.foes().filter(e=>!e.run).sort((a,b)=>Math.hypot(a.x-P.x,a.y-P.y)-Math.hypot(b.x-P.x,b.y-P.y))[0];
     const g=FL.ents.filter(e=>e.goal&&!e.dead&&!(e.scan&&e.scan.over)).sort((a,b)=>Math.hypot(a.x-P.x,a.y-P.y)-Math.hypot(b.x-P.x,b.y-P.y))[0];
     const dG=g?Math.hypot(g.x-P.x,g.y-P.y):9e9;
     if(fo&&!(opts.passive)){const d=Math.hypot(fo.x-P.x,fo.y-P.y);if(d>110)P.auto={x:fo.x,y:fo.y};else {const a=Math.atan2(fo.y-P.y,fo.x-P.x)-P.a;keys.add('w');if(Math.sin(a)>.3)keys.add('d');if(Math.sin(a)<-.3)keys.add('a')}
       keys.add(' ');keys.add(d>250?'shift':' ');if(P.torp<=0&&d<250)c.torpedo();}
     else{const cv=type==='escort'&&c.RT.go&&c.RT.ships.find(e=>!e.dead);const o=cv||g;if(o){const d=Math.hypot(o.x-P.x,o.y-P.y);if(d>(cv?60:g.scan?30:20))P.auto={x:o.x,y:o.y};else keys.add('s');if(d>300)keys.add('shift')}
       const u=c.flightUse();if(u&&(u.goal||u.kind==='port'&&(S.job.type==='salvage'&&c.RT.tow||S.job.type==='prisoner'))){u.use.run(u)}}}}
   c.shipFrame(1/30,t);minH=Math.min(minH,S.ship.hull);
  }
  return `${type} ${j.title} t=${t|0} done=${S.jobsDone-d0} pay=${S.helite-h0} minHull=${minH|0} docked=${S.ship.docked} jobLeft=${!!S.job} ${log}${S.job?JSON.stringify([S.job.loc,S.ship.loc,S.ship.to,FL.engaged,c.busy(),c.foes().length,c.isTalking(),P.x|0,P.y|0,FL.ents.filter(e=>e.goal).map(e=>[e.label,e.x|0,e.y|0]),Object.keys(c.RT).map(k=>k+':'+(typeof c.RT[k]=='object'?'o':c.RT[k])).join()]):''}`};});
 const D=['mars','uesc','split'];
 for(const lvl of [0,8,16]) for(const ty of (process.argv[2]||'distress,escort,defence,salvage,prisoner,diplomat,survey,bounty').split(',')) for(let i=0;i<4;i++){
  await pg.waitForTimeout(1200);console.log(lvl,await f.evaluate(([ty,lvl,i])=>{try{const D=['mars','uesc','split'];const r=__crew.bot(ty,{lvl,up:lvl==16?{shield:2,beam:2,torp:1,hull:1}:lvl==8?{shield:1,beam:1,torp:0,hull:1}:undefined,ans:i%2,truth:i<3?(j=>D[j.d]):undefined,set:ty==='distress'?{trap:i%2===0}:ty==='escort'?{fishy:i%2===0}:ty==='salvage'?{aboard:['child','fang','nobody','cat'][i]}:undefined});let n=0;while((__crew.isTalking()||__crew.ASK.on)&&n++<40){__crew.ASK.on?__crew.choose(__crew.ASK.opts.length-1):__crew.advance()}return r}catch(e){return ty+' EXC '+e.stack}},[ty,lvl,i]));}
});
