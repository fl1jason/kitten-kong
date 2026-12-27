import {open} from './cdp.mjs';
const b=await open();
console.log(JSON.stringify(await b.ev(`(()=>{const out={};
for(const kind of['barrel','tin','mouse','shoe'])for(const run of[0,1])for(const hold of[0,1]){let ok=0;
 for(let d=10;d<260;d+=2){KK.jump(0);KK.step(1,false);KK.G.mode='play';const p=KK.P,pl=KK.plats[0];p.x=200;p.y=668;p.on=pl;p.safe=0;KK.voo.t=99;
  const D=HAZARDS[kind];KK.things.length=0;KK.things.push({kind,d:D,x:560,y:668-D.r,vx:-D.speed,vy:D.hop?-D.hop:0,rot:0,st:D.hop?'air':'roll',on:pl,dir:-1,age:0});
  let j=0,f=0;while(f++<240&&KK.G.mode==='play'&&KK.things.length&&KK.things[0].x>p.x-60){for(const k in KK.held)KK.held[k]=false;if(run)KK.held.right=true;
   if(!j&&KK.things[0].x-p.x<=d){j=1;KK.tapped.jump=true;KK.held.jump=true}else if(j&&hold)KK.held.jump=true;KK.step(1,false)}
  if(KK.G.mode==='play')ok++}
 out[kind+(run?' running':' standing')+(hold?' hold':' tap')]=Math.round(ok*2/(HAZARDS[kind].speed+(run?168:0))*1000)+'ms'}
return out})()`),null,1),b.errors);b.close();
