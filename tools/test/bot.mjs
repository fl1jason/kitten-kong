import {open} from './cdp.mjs';
const b=await open();
// Bot: w=[...] of steps: ['x',X] walk | ['up',ladderX] | ['jump',dir,untilX] | ['wait',jsCond]
await b.ev(`(()=>{
const R=[
 [['up',680],['up',110],['up',680],['up',290],['x',215]],
 [['up',460],['up',740],['x',690],['x',650],['jump',-1,540],['up',500],['x',446],['jump',-1,340],['up',290],['x',215]],
 [['x',180],['wait','p[7].y1>570&&p[7].y1<640&&p[7].dy<0'],['jump',1,262],['x',290],['wait','p[7].y1<560'],['jump',1,385],['x',424],['wait','p[8].y1>470&&p[8].y1<560&&p[8].dy<0'],['jump',1,505],['x',532],['wait','p[8].y1<455'],['jump',1,620],['up',740],['x',598],['wait','p[9].x2>555'],['jump',-1,null,9],['ride',9,'p[9].x1<240'],['jump',-1,190],['up',180],['x',262]],
 [['up',90],['x',200],['x',400],['x',600],['up',670],['x',600],['x',400],['x',200],['up',300],['x',230],['x',570]]];
window.runBot=(stage,god,loop=0)=>{KK.jump(stage,loop);let n=0;while(KK.G.mode!=='play'&&n++<400)KK.step(1,false);
 let i=0,phase=0,f=0,log=[],start=KK.G.lives;const H=KK.held;const off=()=>{for(const k of['left','right','up','down','jump'])H[k]=false};
 while(f++<60*150){const P=KK.P,p=KK.plats,G=KK.G;
  if(G.mode==='win')return {ok:true,s:(f/60).toFixed(1),deaths:start-G.lives,score:G.score,mode:G.mode};
  if(G.mode==='dying'){ if(!log.d){log.d=1;log.push([i,Math.round(P.x),Math.round(P.y)]);} i=0;phase=0;off();if(G.lives<=1){return{ok:false,at:log}}}
  else log.d=0;
  if(G.mode==='play'){ if(god)P.safe=1; off(); const s=R[stage][i];
   if(s){const go=x=>{const d=x-P.x;if(Math.abs(d)>5)H[d>0?'right':'left']=true;return Math.abs(d)<=9};
    if(s[0]==='x'){if(go(s[1])&&P.on)i++}
    if(s[0]==='up'){if(P.lad){const l=P.lad;const risk=!god&&P.y-l.top>14&&P.y-l.top<75&&KK.things.some(t=>t.st==='roll'&&t.on===l.a&&Math.abs(t.x-l.x)<110&&(t.x-l.x)*t.dir<25);H.up=!risk;phase=1}else if(phase){phase=0;i++}else if(go(s[1])){H.up=true}}
    if(s[0]==='wait'){if((new Function('p','return '+s[1]))(p))i++}
    if(s[0]==='ride'){if((new Function('p','return '+s[2]))(p))i++}
    if(s[0]==='jump'){if(!phase){if(P.on){KK.tapped.jump=true;H.jump=true;H[s[1]>0?'right':'left']=true;phase=1}}else{H.jump=true;const tx=s[3]?(p[s[3]].x1+p[s[3]].x2)/2:s[2];go(tx);if(P.on&&f%2&&phase++>1){phase=0;i++}}}
    if(!god&&!P.on&&!P.lad)H.jump=true;
    if(!god&&P.on&&!(s[0]==='wait'&&P.on.lift)){ // dodge
     for(const t of KK.things){const dx=t.x-P.x,v=t.st==='roll'?t.dir*t.d.speed:t.vx;const rel=v-P.vx;const tt=-dx/rel;
      if(!t.ghost&&Math.abs(t.y-P.y+12)<34&&tt>0&&tt<.36&&Math.abs(dx)<120){KK.tapped.jump=true;H.jump=true}}
     if(H.up&&!P.lad)for(const t of KK.things)if(t.st==='ladder'&&Math.abs(t.x-P.x)<20)H.up=false;}
   } else if(stage<3) return {ok:false,why:'route end',x:P.x,y:P.y}; else if(stage===3){const q=KK.bolts.filter(b=>!b.out);if(q.length&&G.mode==='play')return{ok:false,left:q}}
  }
  KK.step(1,false)}
 return{ok:false,why:'timeout',i,phase,x:KK.P.x,y:KK.P.y,at:log}}
})()`);
const s=+process.argv[2],loop=+(process.argv[3]||0),N=20,end=Date.now()+45000;
console.log('god',s+1,JSON.stringify(await b.ev(`runBot(${s},true,${loop})`)));
let r=[];while(r.length<N&&Date.now()<end)r.push(await b.ev(`runBot(${s},false,${loop})`));
const at={};for(const x of r)for(const d of x.at||[]){at[d]=(at[d]||0)+1}
console.log('real',s+1,'loop',loop,'wins',r.filter(x=>x.ok).length+'/'+r.length,'deaths',r.map(x=>x.ok?x.deaths:'x').join(' '),JSON.stringify(at));
console.log(b.errors);b.close();
