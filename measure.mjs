import { spawn } from 'node:child_process';
const PORT=9673, BASE=process.argv[2], W=+(process.argv[3]||320);
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu',`--remote-debugging-port=${PORT}`,'--user-data-dir=/tmp/chrome-prof12','about:blank'],{stdio:['ignore','pipe','pipe']});
chrome.stderr.on('data',()=>{});
for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)break;}catch(e){}await sleep(100);}
const t=await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`,{method:'PUT'})).json();
const ws=new WebSocket(t.webSocketDebuggerUrl);let id=0;const pending=new Map();const events=[];
ws.addEventListener('message',ev=>{const m=JSON.parse(ev.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}else if(m.method)events.push(m.method);});
await new Promise(r=>ws.addEventListener('open',r));
const send=(method,params={})=>new Promise((res,rej)=>{const mid=++id;pending.set(mid,m=>m.error?rej(new Error(JSON.stringify(m.error))):res(m.result));ws.send(JSON.stringify({id:mid,method,params}));});
const ev=async(e)=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});return r.result.value;};
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride',{width:W,height:844,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:BASE+'english-drills.html'});
for(let i=0;i<160&&!events.includes('Page.loadEventFired');i++)await sleep(25);
await sleep(1400);
for (const sel of ['.unit[data-part]','.unit[data-unit]','.unit.les']){ await ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(e) e.click(); return !!e;})()`); await sleep(750); }
console.log(await ev(`(function(){
  function r(sel){var e=document.querySelector(sel); if(!e) return null; var b=e.getBoundingClientRect(); return {t:Math.round(b.top),b:Math.round(b.bottom),h:Math.round(b.height)};}
  var ref=r('.ref'), opt=r('.opt'), stem=r('.qstem'), qt=r('#question-text');
  return JSON.stringify({ref:ref, firstOpt:opt, stem:stem, qtext:qt, gapRefToOpt: (ref&&opt)? opt.t-ref.b : null});
})()`));
chrome.kill('SIGKILL');process.exit(0);
