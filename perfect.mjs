import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT=9670;
const URL=process.argv[2];
const OUTPREFIX=process.argv[3]||'/tmp/repo/L-result';
const W=+(process.argv[4]||390);
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars',`--remote-debugging-port=${PORT}`,'--user-data-dir=/tmp/chrome-prof10','about:blank'],{stdio:['ignore','pipe','pipe']});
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
await send('Page.navigate',{url:URL});
for(let i=0;i<160&&!events.includes('Page.loadEventFired');i++)await sleep(25);
await sleep(1500);

const clickSel=async(sel)=>{const ok=await ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(e){e.click(); return true;} return false;})()`);await sleep(700);return ok;};

// go into the first part / unit / lesson
for (const sel of ['.unit[data-part]','.unit[data-unit]','.unit.les']) {
  if (!(await clickSel(sel))) { console.log('stop: missing', sel); break; }
}
console.log('screen:', await ev("(document.querySelector('#question-text')?'question':(document.querySelector('.gbscore')?'result':'other'))"));

const step = `
(function(){
  function all(root,out){ if(!root||typeof root!=='object') return out; if(Array.isArray(root)){ for(const v of root) all(v,out); return out; } if(Array.isArray(root.o)&&typeof root.a==='number') out.push(root); for(const k in root){ try{ all(root[k],out); }catch(e){} } return out; }
  var opts=Array.from(document.querySelectorAll('.opt'));
  if(!opts.length) return {done:true};
  var orig=[]; opts.forEach(function(o){ orig[+o.getAttribute('data-i')]=o.textContent.trim(); });
  var items=all(window.DRILL,[]);
  var norm=function(s){ return String(s).replace(/\\s+/g,' ').trim(); };
  var hit=items.find(function(it){ if(it.o.length!==orig.length) return false; for(var i=0;i<orig.length;i++){ if(norm(it.o[i])!==norm(orig[i])) return false; } return true; });
  if(!hit){ return {found:false, n:items.length, opts:orig.length}; }
  var btn=opts.find(function(o){ return +o.getAttribute('data-i')===hit.a; });
  if(!btn) return {found:true,noBtn:true};
  btn.click();
  return {found:true, a:hit.a, text:norm(orig[0]).slice(0,20)};
})()`;

let answered=0, missed=0;
for (let i=0;i<40;i++){
  const st = await ev("(document.querySelector('.gbscore')?'result':(document.querySelector('#question-text')?'question':'other'))");
  if (st==='result') break;
  const r = await ev(step);
  if (r && r.done) break;
  if (!r || !r.found) { missed++; console.log('no item match at q', i, JSON.stringify(r)); break; }
  await sleep(260);
  const nx = await ev("(function(){var b=document.getElementById('nx'); if(b){b.click(); return b.textContent.trim();} return null;})()");
  if (!nx) { console.log('no next button at q', i); break; }
  answered++;
  await sleep(nx.indexOf('انتهت')>=0?1200:500);
}
console.log('answered', answered, 'missed', missed);
console.log('screen now:', await ev("(document.querySelector('.gbscore')?'result':'other')"));
console.log('score:', await ev("(function(){var s=document.querySelector('.gbscore'); return s?s.textContent.trim():'none';})()"));
console.log('grade:', await ev("(function(){var g=document.querySelector('.grade,.gbname,.gbhead'); return g?g.textContent.trim():'none';})()"));

async function shot(file){
  const lm=await send('Page.getLayoutMetrics');const h=Math.ceil(lm.cssContentSize.height);
  const s=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width:W,height:Math.min(h,1050),scale:1}});
  fs.writeFileSync(file,Buffer.from(s.data,'base64'));
  console.log('saved',file,'h=',h);
}
await shot(OUTPREFIX+'-light.png');
const dark=await ev("(function(){var b=document.getElementById('modebtn'); if(!b) return 'no toggle'; b.click(); return document.documentElement.getAttribute('data-mode');})()");
await sleep(600);
console.log('theme now', await ev("document.documentElement.getAttribute('data-mode')"));
await shot(OUTPREFIX+'-dark.png');
chrome.kill('SIGKILL');process.exit(0);
