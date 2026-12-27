// Drives the game in Playwright's cached headless Chromium. If the path below is missing, update the version.
import {spawn} from 'child_process';import {writeFileSync} from 'fs';import os from 'os';
export async function open({w=1440,h=860,mobile=false,scale=1,url=new URL('../../index.html',import.meta.url).href}={}){
 const port=9300+Math.floor(Math.random()*500);
 const p=spawn(os.homedir()+'/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell',['--remote-debugging-port='+port,'--user-data-dir='+os.tmpdir()+'/kk-prof'+port,'about:blank'],{stdio:'ignore'});
 let t;for(let i=0;i<60&&!t;i++){await new Promise(r=>setTimeout(r,150));try{t=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type=='page')}catch{}}
 const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let id=0;const m={},errors=[];
 ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){m[d.id](d);delete m[d.id]}else if(d.method=='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text);else if(d.method=='Log.entryAdded'&&d.params.entry.level=='error')errors.push(d.params.entry.text)};
 const send=(method,params={})=>new Promise(r=>{m[++id]=r;ws.send(JSON.stringify({id,method,params}))});
 await send('Runtime.enable');await send('Log.enable');await send('Page.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:scale,mobile});
 if(mobile){await send('Emulation.setTouchEmulationEnabled',{enabled:true});}
 await send('Page.navigate',{url});await new Promise(r=>setTimeout(r,1200));
 return {send,errors,ev:async s=>{const r=await send('Runtime.evaluate',{expression:s,returnByValue:true,awaitPromise:true});if(r.result.exceptionDetails)throw Error(r.result.exceptionDetails.exception?.description);return r.result.result.value},
 shot:async f=>writeFileSync(f,Buffer.from((await send('Page.captureScreenshot',{format:'png'})).result.data,'base64')),close(){ws.close();p.kill()}};
}
