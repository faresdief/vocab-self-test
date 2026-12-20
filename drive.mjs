import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT = 9555, URL = process.argv[2] || 'http://127.0.0.1:8099/english-drills.html';
const OUT = process.argv[3] || '/tmp/repo/done.png';
const THEME = process.argv[4] || '';
const MODE = process.argv[5] || 'wrong';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const chrome = spawn('google-chrome', ['--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars',`--remote-debugging-port=${PORT}`,'--user-data-dir=/tmp/chrome-prof3','about:blank'], { stdio:['ignore','pipe','pipe'] });
chrome.stderr.on('data',()=>{});
for (let i=0;i<80;i++){ try{ const r=await fetch(`http://127.0.0.1:${PORT}/json/version`); if(r.ok) break; }catch(e){} await sleep(100); }
const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`,{method:'PUT'})).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id=0; const pending=new Map(); const events=[];
ws.addEventListener('message',ev=>{const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);} else if(m.method) events.push(m.method);});
await new Promise(r=>ws.addEventListener('open',r));
const send=(method,params={})=>new Promise((res,rej)=>{const mid=++id;pending.set(mid,m=>m.error?rej(new Error(JSON.stringify(m.error))):res(m.result));ws.send(JSON.stringify({id:mid,method,params}));});
const evalJS = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
};
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:URL});
for(let i=0;i<160&&!events.includes('Page.loadEventFired');i++) await sleep(25);
await sleep(1200);

await clickSel('.unit[data-part]');
await sleep(700);

async function waitSel(sel, ms = 4000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await evalJS(`!!document.querySelector(${JSON.stringify(sel)})`)) return true;
    await sleep(120);
  }
  return false;
}
async function clickSel(sel) {
  if (!(await waitSel(sel))) { console.log('MISSING', sel); return false; }
  await evalJS(`document.querySelector(${JSON.stringify(sel)}).click()`);
  return true;
}

console.log('units:', await evalJS("document.querySelectorAll('.unit[data-unit]').length"));
await clickSel('.unit[data-unit]');
await sleep(500);
console.log('lessons:', await evalJS("document.querySelectorAll('.unit.les').length"));
await clickSel('.unit.les');
await sleep(700);
for (let q=0; q<40; q++) {
  const ok = await evalJS("(function(){var o=document.querySelectorAll('.opt'); if(!o.length) return 'no-opts';" +
    "var pick=o.length-1;" +
    "if('" + MODE + "'==='correct'){var t=[].map.call(o,function(e){return e.textContent.trim();});" +
    "var it=(window.DRILL.items||[]).find(function(x){return x.o&&x.o.length===t.length&&x.o.every(function(v,i){return v.trim()===t[i];});});" +
    "if(it&&typeof it.a==='number') pick=it.a;}" +
    "o[pick].click(); return pick;})()");
  await sleep(250);
  await evalJS("(function(){var c=document.getElementById('confirm'); if(c) c.click();})()");
  await sleep(350);
  await evalJS("(function(){var n=document.getElementById('nx'); if(n) n.click();})()");
  await sleep(300);
  if (await evalJS("!!document.querySelector('.verdict')")) { console.log('done at question', q+1); break; }
}
await sleep(900);
const info = await evalJS("(function(){var m=document.querySelector('.missed'); return m? m.outerHTML.slice(0,600): 'NO MISSED BLOCK';})()");
console.log('VIEW:', await evalJS("document.querySelector('.verdict') ? document.querySelector('.verdict').textContent : '?'"));
console.log(info);
const lm=await send('Page.getLayoutMetrics');
const h=Math.ceil(lm.cssContentSize.height);
const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width:390,height:h,scale:1}});
fs.writeFileSync(OUT, Buffer.from(shot.data,'base64'));
console.log('saved', OUT, 'height', h);
chrome.kill('SIGKILL'); process.exit(0);
