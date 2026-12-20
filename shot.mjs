import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT=9666, URL=process.argv[2], OUT=process.argv[3], THEME=process.argv[4]||'light', CLICKS=process.argv[5]||'', W=+(process.argv[6]||390);
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars',`--remote-debugging-port=${PORT}`,'--user-data-dir=/tmp/chrome-prof9','about:blank'],{stdio:['ignore','pipe','pipe']});
chrome.stderr.on('data',()=>{});
for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)break;}catch(e){}await sleep(100);}
const t=await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`,{method:'PUT'})).json();
const ws=new WebSocket(t.webSocketDebuggerUrl);let id=0;const pending=new Map();const events=[];
ws.addEventListener('message',ev=>{const m=JSON.parse(ev.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}else if(m.method)events.push(m.method);});
await new Promise(r=>ws.addEventListener('open',r));
const send=(method,params={})=>new Promise((res,rej)=>{const mid=++id;pending.set(mid,m=>m.error?rej(new Error(JSON.stringify(m.error))):res(m.result));ws.send(JSON.stringify({id:mid,method,params}));});
const ev=async(e)=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true});return r.result.value;};
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride',{width:W,height:844,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:URL});
for(let i=0;i<160&&!events.includes('Page.loadEventFired');i++)await sleep(25);
await sleep(1600);
for (const sel of CLICKS.split('|').filter(Boolean)) {
  await ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(e) e.click(); return !!e;})()`);
  await sleep(900);
}
if (THEME==='dark') { await ev("(function(){var b=document.getElementById('modebtn'); if(b && document.documentElement.getAttribute('data-mode')!=='dark') b.click(); return document.documentElement.getAttribute('data-mode');})()"); } else { await ev("(function(){var b=document.getElementById('modebtn'); if(b && document.documentElement.getAttribute('data-mode')==='dark') b.click(); return document.documentElement.getAttribute('data-mode');})()"); }
await sleep(400);
console.log('tohome:', await ev("(function(){var b=document.getElementById('tohome'); return b? b.textContent.trim()+' / '+b.className : 'MISSING';})()"));
console.log('navback:', await ev("Array.prototype.map.call(document.querySelectorAll('.navback'),function(b){return b.id+'@'+Math.round(b.getBoundingClientRect().left)+','+Math.round(b.getBoundingClientRect().top);}).join(' | ')"));
console.log('mode:', await ev("(function(){var b=document.getElementById('modebtn'); if(!b) return 'none'; var r=b.getBoundingClientRect(); return Math.round(r.left)+','+Math.round(r.top)+' theme='+document.documentElement.getAttribute('data-mode');})()"));
console.log('overflowX:', await ev("document.documentElement.scrollWidth+' vs '+window.innerWidth"));
const lm=await send('Page.getLayoutMetrics');const h=Math.ceil(lm.cssContentSize.height);
const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width:W,height:Math.min(h,1050),scale:1}});
fs.writeFileSync(OUT,Buffer.from(shot.data,'base64'));
console.log('saved',OUT,'h=',h);
chrome.kill('SIGKILL');process.exit(0);
