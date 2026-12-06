// 수업 노트 마디 자리 찾기만 시험: LES_PDF=악보 경로, LES_M=9,25 (진짜 Gemini)
const path = require('path'), fs = require('fs'), os = require('os');
const URL = process.env.SSV_URL || 'http://127.0.0.1:8781/';
module.exports = async (c) => {
  const ev = c.ev, sleep = c.sleep;
  const until = async (expr, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await ev(expr)) return true; } catch (e) { } await sleep(300); } return false; };
  await c.send('DOM.enable'); await c.size(1366, 900, false);
  await c.go(URL + 'LICENSES.txt');
  await ev(`new Promise(r=>{const q=indexedDB.deleteDatabase('sood-score'); q.onsuccess=q.onerror=q.onblocked=()=>r(1)})`);
  const key = fs.readFileSync(path.join(os.homedir(), '.sood', 'gemini.key'), 'utf8').trim();
  await ev(`localStorage.clear(); localStorage.setItem('ssv.gkey', ${JSON.stringify(key)})`);
  await c.go(URL + '?v=' + Date.now());
  const doc = await c.send('DOM.getDocument'); const n = await c.send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: '#fileIn' });
  await c.send('DOM.setFileInputFiles', { nodeId: n.result.nodeId, files: [process.env.LES_PDF] });
  await until(`document.querySelectorAll('#grid .card').length===1 && !document.querySelector('#prog').classList.contains('on')`, 30000);
  const ms = (process.env.LES_M || '9,25').split(',');
  const r = await ev(`SSV.db.all('scores').then(async a=>{const s=a[0]; const notes=${JSON.stringify(ms)}.map((m,i)=>({id:'x'+i,mn:+m,m:m,t:'t',all:false})); const t0=Date.now(); await SSV.LES.placeNotes(s,notes); return {sec:(Date.now()-t0)/1000, model:SSV.LES.model, notes:notes.map(L=>({m:L.m,p:L.p,x:L.x,y:L.y,nf:L.nf}))}})`);
  console.log(JSON.stringify(r));
};
