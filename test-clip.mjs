import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT=9672;
const BASE=process.argv[2];
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars',`--remote-debugging-port=${PORT}`,'--user-data-dir=/tmp/chrome-prof11','about:blank'],{stdio:['ignore','pipe','pipe']});
chrome.stderr.on('data',()=>{});
for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)break;}catch(e){}await sleep(100);}
const t=await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`,{method:'PUT'})).json();
const ws=new WebSocket(t.webSocketDebuggerUrl);let id=0;const pending=new Map();const events=[];
ws.addEventListener('message',ev=>{const m=JSON.parse(ev.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}else if(m.method)events.push(m.method);});
await new Promise(r=>ws.addEventListener('open',r));
const send=(method,params={})=>new Promise((res,rej)=>{const mid=++id;pending.set(mid,m=>m.error?rej(new Error(JSON.stringify(m.error))):res(m.result));ws.send(JSON.stringify({id:mid,method,params}));});
const ev=async(e)=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});return r.result.value;};
await send('Page.enable');

const measure=()=>ev(`(function(){
  var q=document.getElementById('question-text'); if(!q) return 'no qtext';
  var card=q.closest('.card');
  var qr=q.getBoundingClientRect(), cr=card?card.getBoundingClientRect():null;
  return JSON.stringify({vw:innerWidth, doc:document.documentElement.scrollWidth,
    qScroll:q.scrollWidth, qClient:q.clientWidth,
    qRight:Math.round(qr.right), cardRight:cr?Math.round(cr.right):null,
    overflowsCard: cr? (qr.right>cr.right+1):null,
    overflowsDoc: document.documentElement.scrollWidth>innerWidth+1});
})()`);

async function shot(file,clipH){
  const lm=await send('Page.getLayoutMetrics');const h=Math.ceil(lm.cssContentSize.height);
  const s=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width:(await ev('innerWidth')),height:Math.min(h,clipH||1050),scale:1}});
  fs.writeFileSync(file,Buffer.from(s.data,'base64'));
  console.log('saved',file);
}

async function run(page, clicks, label, widths){
  for (const W of widths){
    await send('Emulation.setDeviceMetricsOverride',{width:W,height:844,deviceScaleFactor:2,mobile:true});
    await send('Page.navigate',{url:BASE+page});
    for(let i=0;i<160&&!events.includes('Page.loadEventFired');i++)await sleep(25);
    await sleep(1400);
    for (const sel of clicks){
      await ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(e) e.click(); return !!e;})()`);
      await sleep(750);
    }
    console.log(label, W, await measure());
    await shot(`/tmp/repo/clip-${label}-${W}.png`);
  }
}

await run('english-drills.html', ['.unit[data-part]','.unit[data-unit]','.unit.les'], 'en', [390,320]);

// stress: long Arabic sentence and a long unbroken Latin token in the same card
await send('Emulation.setDeviceMetricsOverride',{width:320,height:844,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:BASE+'english-drills.html'});
for(let i=0;i<160&&!events.includes('Page.loadEventFired');i++)await sleep(25);
await sleep(1400);
for (const sel of ['.unit[data-part]','.unit[data-unit]','.unit.les']){ await ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(e) e.click(); return !!e;})()`); await sleep(750); }
console.log('AR-long', await ev(`(function(){var q=document.getElementById('question-text'); q.setAttribute('dir','rtl'); q.textContent='أي مصطلح يستخدمه الدرس للتعرض الانتقائي في وسائل الإعلام الاجتماعية وكيف يفسر الفرق بين المقارنة الاجتماعية وتأثير الشريط المميز في حياة المراهقين اليومية؟'; return 'set';})()`));
await sleep(400);
console.log('AR measure', await measure());
await shot('/tmp/repo/clip-ar-320.png');
console.log('EN-token', await ev(`(function(){var q=document.getElementById('question-text'); q.setAttribute('dir','ltr'); q.innerHTML='<span class="ci cw" dir="ltr">Supercalifragilisticexpialidocious-and-then-some-very-long-token-without-spaces</span>'; return 'set';})()`));
await sleep(300);
console.log('EN-token measure', await measure());
await shot('/tmp/repo/clip-token-320.png');
chrome.kill('SIGKILL');process.exit(0);
