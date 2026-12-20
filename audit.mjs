import { spawn } from 'node:child_process';
const PORT=9777, BASE=process.env.BASE||'https://faresdief.github.io/vocab-self-test/';
const PAGES=['arabic','english-drills','french','spanish','chinese','italian','math','chemistry','physics','history','psych','prog','accounting','business'];
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu',`--remote-debugging-port=${PORT}`,'--user-data-dir=/tmp/chrome-audit','about:blank'],{stdio:['ignore','pipe','pipe']});
chrome.stderr.on('data',()=>{});
for(let i=0;i<80;i++){try{const r=await fetch(`http://127.0.0.1:${PORT}/json/version`);if(r.ok)break;}catch(e){}await sleep(100);}
const t=await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`,{method:'PUT'})).json();
const ws=new WebSocket(t.webSocketDebuggerUrl);let id=0;const pending=new Map();const events=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}else if(m.method)events.push(m.method);});
await new Promise(r=>ws.addEventListener('open',r));
const send=(method,params={})=>new Promise((res,rej)=>{const mid=++id;pending.set(mid,m=>m.error?rej(new Error(JSON.stringify(m.error))):res(m.result));ws.send(JSON.stringify({id:mid,method,params}));});
const ev=async(x)=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true});return r.result.value;};
const nav=async(u)=>{events.length=0;await send('Page.navigate',{url:u});for(let i=0;i<200&&!events.includes('Page.loadEventFired');i++)await sleep(25);await sleep(1300);};
const backs=()=>ev("Array.prototype.map.call(document.querySelectorAll('.navback'),function(b){return b.id+':'+(b.getAttribute('aria-label')||'');}).join('|')");
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
for (const p of PAGES) {
  await nav(BASE+p+'.html');
  const entry = await backs();
  let row = p.padEnd(16) + ' entry[' + entry + ']';
  if (await ev("!!document.querySelector('.unit[data-part]')")) {
    await ev("document.querySelector('.unit[data-part]').click()"); await sleep(800);
    row += ' units[' + await backs() + ']';
  }
  if (await ev("!!document.querySelector('.unit[data-unit]')")) {
    await ev("document.querySelector('.unit[data-unit]').click()"); await sleep(800);
    row += ' lesson[' + await backs() + ']';
    if (await ev("!!document.querySelector('.unit.les')")) {
      await ev("document.querySelector('.unit.les').click()"); await sleep(900);
      row += ' drill[' + await backs() + ']';
    }
  }
  console.log(row);
}
chrome.kill('SIGKILL');process.exit(0);
