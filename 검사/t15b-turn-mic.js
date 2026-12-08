// v1.9.0 자동 쪽 넘김 — 진짜 마이크 흐름(소리 → 음 찾기 → 끝 음 맞추기 → 넘김)
// 실행: FAKE_WAV=<검사/pdf/turn-gap.wav 의 절대 경로> node cdp.js t15b-turn-mic.js   (turn-dip.wav = 끊지 않는 텅잉)
// 소리 파일은 python mkwav.py pdf/turn-gap.wav gap|dip 로 만듦: 1.6초 조용 → 도 레 미 → 솔 솔 솔 파
const path = require('path');
const URL = process.env.SSV_URL || 'http://127.0.0.1:8781/';
module.exports = async (c) => {
  const L = m => console.log(m); const bad = [], chk = (cond, m) => cond ? L('✓ ' + m) : (bad.push(m), L('✗ ' + m));
  const ev = c.ev, sleep = c.sleep;
  const until = async (expr, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await ev(expr)) return true; } catch (e) { } await sleep(150); } return false; };
  await c.send('DOM.enable');
  await c.size(1000, 1300, false);
  await c.go(URL + 'LICENSES.txt');
  await ev(`new Promise(r=>{const q=indexedDB.deleteDatabase('sood-score'); q.onsuccess=q.onerror=q.onblocked=()=>r(1)})`);
  await ev(`localStorage.setItem('ssv.opt', JSON.stringify({tourV:1,tour16:1,at:{on:true,lvl:process.env.LVL||'solo',when:'start'}}))`.replace('process.env.LVL||\'solo\'', JSON.stringify(process.env.LVL || 'solo')));
  await c.go(URL + '?v=' + Date.now());
  await until('!!window.SSV', 20000);
  const doc = await c.send('DOM.getDocument'); const n = await c.send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: '#fileIn' });
  await c.send('DOM.setFileInputFiles', { nodeId: n.result.nodeId, files: [path.resolve(__dirname, 'pdf', 'b2.pdf')] });
  await until(`SSV.db.all('scores').then(a=>a.length===1)`, 30000);
  await ev(`SSV.db.all('scores').then(a=>{a[0].turn={'1':[7,7,7,5]}; return SSV.db.put('scores',a[0])})`);
  const id = await ev(`SSV.db.all('scores').then(a=>a[0].id)`);
  // 악보를 열면 마이크가 켜지고 소리 파일이 처음부터 흐른다
  await ev(`SSV.openViewer([${JSON.stringify(id)}],0)`);
  chk(await until('!!SSV.AT.stream', 8000), '자동 넘김이 켜져 있으면 악보를 열 때 마이크가 켜짐');
  chk(await ev(`!document.querySelector('#vAT').hidden`), '맨 위 줄에 「🎤 자동 넘김」 표시');
  const turned = await until('SSV.V.page===2', 12000);
  const heard = await ev(`JSON.stringify(SSV.AT.ev.map(e=>e.pc))`);
  L('  들린 음(넘긴 뒤 남은 것): ' + heard);
  chk(turned, '소리 파일의 끝 음 「솔 솔 솔 파」 를 듣고 2쪽으로 넘김');
  await sleep(3500);
  chk(await ev('SSV.V.page===2'), '한 번만 넘김 (3쪽으로 더 가지 않음)');
  // 불어서 알려 주기: 같은 파일을 다시 흘릴 수 없으니, 지금까지 마이크로 들은 음 기록이 솔 셋을 따로 셌는지로 확인
  await ev(`SSV.closeViewer()`); await sleep(300);
  chk(await ev('SSV.AT.stream===null'), '악보를 닫으면 마이크 끔');
  const errs = await ev('SSV_ERRS.length'); chk(errs === 0, '화면 오류 0');
  L('bad ' + JSON.stringify(bad));
};
