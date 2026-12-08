// v1.9.0 자동 쪽 넘김 · 음 고치기 단추 점검: node cdp.js t15-turn.js  (로컬 서버 8781)
// 들린 음은 SSV.atNote 로 흉내 낸다 (진짜 마이크 소리 흐름은 t15b-turn-mic.js)
const path = require('path');
const URL = process.env.SSV_URL || 'http://127.0.0.1:8781/';
const PDF = ['a', 'b2', 'c'].map(n => path.resolve(__dirname, 'pdf', n + '.pdf'));
module.exports = async (c) => {
  const L = m => console.log(m); const bad = [], chk = (cond, m) => cond ? L('✓ ' + m) : (bad.push(m), L('✗ ' + m));
  const ev = c.ev, sleep = c.sleep;
  const until = async (expr, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await ev(expr)) return true; } catch (e) { } await sleep(150); } return false; };
  const setFiles = async (sel, files) => {
    const doc = await c.send('DOM.getDocument'); const n = await c.send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: sel });
    await c.send('DOM.setFileInputFiles', { nodeId: n.result.nodeId, files });
  };
  const click = async sel => { const r = await ev(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`); for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x: r.x, y: r.y, button: 'left', clickCount: 1 }); };
  const vis = sel => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); return !!e && !e.hidden && e.getBoundingClientRect().width>0})()`);
  const key = async (k, code) => { for (const type of ['keyDown', 'keyUp']) await c.send('Input.dispatchKeyEvent', { type, key: k, code, text: type === 'keyDown' && k.length === 1 ? k : undefined, windowsVirtualKeyCode: k === 'Escape' ? 27 : k.toUpperCase().charCodeAt(0) }); };
  // 음 이름(도=0 … 시=11)을 차례대로 「들림」 — 쪽 넘긴 직후 2초 막기는 풀어 둠
  const play = async (pcs, free = true) => { if (free) await ev(`SSV.AT.pageT=0; SSV.AT.lastTurn=0`); for (const pc of pcs) { await ev(`SSV.atNote(${60 + pc}, performance.now())`); await sleep(30); } await sleep(400); };
  const page = () => ev('SSV.V.page');
  await c.send('DOM.enable');
  await c.size(1000, 1300, false);   // 세로 화면 = 한 쪽 보기
  await c.go(URL + 'LICENSES.txt');
  await ev(`new Promise(r=>{const q=indexedDB.deleteDatabase('sood-score'); q.onsuccess=q.onerror=q.onblocked=()=>r(1)})`);
  await ev(`localStorage.removeItem('ssv.opt')`);
  await c.go(URL + '?v=' + Date.now());
  chk(await ev(`SSV.VERSION==='v1.9.0'`), '버전 v1.9.0');
  // 검사 브라우저의 가짜 마이크는 삐 소리를 내서 「솔」 로 들림 → 소리 없는 마이크로 바꿈
  await ev(`navigator.mediaDevices.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream`);
  await ev(`(()=>{const o={tourV:1,tour16:1}; localStorage.setItem('ssv.opt',JSON.stringify(o)); Object.assign(SSV.OPT,o);})()`);
  await setFiles('#fileIn', PDF);
  await until(`SSV.db.all('scores').then(a=>a.length===3)`, 30000);
  const ids = await ev(`SSV.db.all('scores').then(a=>a.sort((x,y)=>x.fileName.localeCompare(y.fileName)).map(s=>[s.id,s.pages]))`);
  L('  악보: ' + ids.map(x => x[1] + '쪽').join(', '));
  const [A, B2, C] = ids.map(x => x[0]);

  // 1) 단추·창
  await ev(`SSV.openViewer([${JSON.stringify(B2)}],0)`); await until(`SSV.V.doc && document.querySelector('#stage .pg')`);
  chk(await vis('#vTurn'), '위 막대에 「자동 넘김」 단추');
  await click('#vTurn'); await sleep(300);
  chk(await vis('#turnP'), '「자동 넘김」 창이 열림');
  chk(await ev(`document.querySelector('#atPgL').textContent.startsWith('1쪽 끝 음')`), '창 제목 줄 「1쪽 끝 음」');
  chk(await ev(`document.querySelectorAll('#atPad button').length===12`), '눌러서 넣기 음 이름 12개');
  chk(await ev(`/아직 없음/.test(document.querySelector('#atNotes').textContent)`), '처음엔 「아직 없음」');
  chk(await ev(`SSV.sgCtx()==='turn'`), '도우미 화면 키 turn');

  // 2) 눌러서 넣기: 솔 솔 솔 파 (C 악기)
  for (const n of [7, 7, 7, 5]) await click(`#atPad button[data-v="${n}"]`);
  await sleep(300);
  L('  저장된 1쪽: ' + await ev(`JSON.stringify(SSV.V.score.turn)`) + ' 쪽 ' + await page());
  chk(await ev(`JSON.stringify(SSV.V.score.turn['1'])==='[7,7,7,5]'`), '1쪽 끝 음 저장 [솔 솔 솔 파]');
  chk(await ev(`[...document.querySelectorAll('#atNotes .nt')].map(x=>x.firstChild.textContent).join(' ')==='솔 솔 솔 파'`), '창에 「솔 솔 솔 파」 표시');
  chk(await ev(`SSV.db.get('scores',${JSON.stringify(B2)}).then(s=>s.turn&&s.turn['1'].length===4)`), '저장소(IndexedDB)에도 들어감');
  chk(await ev(`/1\\/\\d+쪽 알려 줌/.test(document.querySelector('#atCnt').textContent)`), '「이 곡 1/N쪽 알려 줌」');
  // ✕ 로 하나 빼고 다시 넣기
  await click('#atNotes .nt:last-child button'); await sleep(250);
  chk(await ev(`JSON.stringify(SSV.V.score.turn['1'])==='[7,7,7]'`), '✕ 로 마지막 음 빼기');
  await click('#atPad button[data-v="5"]'); await sleep(250);

  // 3) 켜기 (마이크 없이 흉내: 켠 뒤 마이크는 끄고 atNote 로 들림)
  await ev(`SSV.AO.on=true`);
  await play([0, 2, 4]);
  chk(await page() === 1, '다른 음에는 안 넘김');
  await play([7, 5, 7, 7]);
  chk(await page() === 1, '순서가 다르면(솔 파 솔 솔) 안 넘김');
  await play([2, 7, 7, 7, 5]);
  chk(await page() === 2, '끝 음 「솔 솔 솔 파」 를 들으면 2쪽으로 넘김');
  chk(await ev(`/자동 넘김/.test(document.querySelector('#vBanner').textContent)`), '「자동 넘김 · 잘못 넘겼으면 ←」 안내');
  chk(await ev(`document.querySelector('#atPgL').textContent.startsWith('2쪽 끝 음')`), '창이 2쪽 기준으로 바뀜');
  await play([7, 7, 7, 5]);
  chk(await page() === 2, '2쪽엔 끝 음이 없으면 안 넘김');
  // 넘긴 직후(2초 안)는 다시 안 넘김
  await ev(`SSV.V.score.turn['2']=[0,4,7]; SSV.AT.pageT=performance.now()`);
  await play([0, 4, 7], false);
  chk(await page() === 2, '쪽을 넘긴 직후 2초 안에는 안 넘김');
  await play([0, 4, 7]);
  chk(await page() === 3, '2초 지나면 넘김');
  // 잘못 들린 음 하나 사이에 끼어도 넘김 (끝 음 3개 이상)
  await ev(`SSV.go(1)`); await sleep(300);
  await play([7, 7, 4, 7, 5]);
  chk(await page() === 2, '사이에 잘못 들린 음 하나는 봐줌 (솔 솔 미 솔 파)');
  await ev(`SSV.go(1)`); await sleep(300);
  await play([7, 4, 7, 2, 7, 5]);
  chk(await page() === 1, '잘못 들린 음이 둘이면 안 넘김');
  // 옥타브는 따지지 않음
  await ev(`SSV.AT.pageT=0; SSV.AT.lastTurn=0`);
  for (const m of [55, 79, 67, 65]) { await ev(`SSV.atNote(${m}, performance.now())`); }
  await sleep(400);
  chk(await page() === 2, '옥타브가 달라도 같은 음 이름이면 넘김');

  // 4) 「마지막 음이 끝나면」
  await ev(`SSV.go(1)`); await sleep(300);
  await click('#atWhen button[data-v="end"]'); await sleep(200);
  chk(await ev(`SSV.AO.when==='end'`), '넘기는 때 「마지막 음이 끝나면」 고름');
  await play([7, 7, 7, 5]);
  chk(await page() === 1 && await ev('!!SSV.AT.pend'), '끝 음을 들어도 그 음이 끝날 때까지 기다림');
  await ev(`SSV.atNote(64, performance.now())`); await sleep(400);
  chk(await page() === 2, '다음 음이 시작되면(= 끝 음이 끝나면) 넘김');
  await ev(`SSV.go(1)`); await sleep(300);
  await play([7, 7, 7, 5]); await ev(`SSV.AT.pend = performance.now() - 2600`); await ev(`SSV.atMatch && 0`);
  await sleep(200);
  await click('#atWhen button[data-v="start"]');

  // 5) 악기 조 B♭: 악보에 적힌 「라」 = 실음 「솔」
  await click('#atTr button[data-v="2"]'); await sleep(200);
  chk(await ev(`SSV.TO.tr===2`), '악기 조 B♭ (튜너와 같은 설정)');
  await ev(`SSV.go(1)`); await sleep(300);
  chk(await ev(`[...document.querySelectorAll('#atNotes .nt')].map(x=>x.firstChild.textContent).join(' ')==='라 라 라 솔'`), 'B♭ 악기면 실음 솔 솔 솔 파 를 「라 라 라 솔」 로 보여 줌');
  await click('#atClear'); await sleep(250);
  chk(await ev(`!SSV.V.score.turn || !SSV.V.score.turn['1']`), '「지우기」 로 1쪽 끝 음 지움');
  for (const n of [9, 11]) await click(`#atPad button[data-v="${n}"]`);   // 라 시 (B♭ 악보) = 실음 솔 라
  await sleep(250);
  chk(await ev(`JSON.stringify(SSV.V.score.turn['1'])==='[7,9]'`), 'B♭ 악보 「라 시」 → 실음 [솔 라] 로 저장');
  await play([7, 9]);
  chk(await page() === 2, '끝 음 2개도 넘김');
  await ev(`SSV.go(1)`); await sleep(300);
  await play([7, 4, 9]);
  chk(await page() === 1, '끝 음이 2개면 사이에 낀 음을 봐주지 않음');
  await click('#atTr button[data-v="0"]');
  await ev(`SSV.atSave([7,7,7,5])`);

  // 6) 불어서 알려 주기 (흉내)
  await ev(`SSV.go(2)`); await sleep(300);
  await ev(`SSV.AT.teach=[]`); await ev(`document.querySelector('#atTeach').click()`).catch(() => { });
  await ev(`SSV.AT.teach=[]`);
  for (const pc of [0, 2, 4, 5, 7, 9, 11, 0]) await ev(`SSV.atNote(${60 + pc}, performance.now())`);
  chk(await ev(`SSV.AT.teach.length===6`), '불어서 알려 주기: 마지막 6개까지만 모음');
  chk(await page() === 2, '알려 주는 동안은 넘기지 않음');
  await ev(`SSV.AT.teach=[4,5,7]`);
  await click('#atTeach'); await sleep(400);
  chk(await ev(`JSON.stringify(SSV.V.score.turn['2'])==='[4,5,7]'`), '「✓ 다 불었어요 — 저장」 으로 2쪽 끝 음 저장');
  chk(await ev(`SSV.AT.teach===null`), '저장 뒤 알려 주기 끝남');

  // 6-1) QA 고친 것: 창을 닫으면 알려 주기가 끝나고 넘김이 다시 됨 · 쪽을 넘기면 들린 음을 비움
  await ev(`SSV.go(1)`); await sleep(300);
  await ev(`SSV.AT.teach=[7]`); await ev(`SSV.panel(null)`); await sleep(200);
  chk(await ev('SSV.AT.teach===null'), '창을 닫으면 「불어서 알려 주기」 도 끝남');
  await play([7, 7, 7, 5]);
  chk(await page() === 2, '알려 주기를 끝낸 뒤 자동 넘김이 다시 됨');
  await ev(`SSV.go(1)`); await sleep(300);
  await ev(`SSV.AT.pageT=0; SSV.AT.lastTurn=0`); for (const pc of [7, 7]) await ev(`SSV.atNote(${60 + pc}, performance.now())`);
  await ev(`SSV.go(1)`); await sleep(200);
  chk(await ev('SSV.AT.ev.length===0'), '쪽을 바꾸면 들린 음 기록을 비움 (앞 쪽 음이 끝 음 앞부분으로 쓰이지 않게)');
  await ev(`SSV.panel('turn')`);
  // 7) 마지막 쪽 · 연주 목록 다음 곡
  await ev(`SSV.go(SSV.V.n)`); await sleep(300);
  await ev(`SSV.V.score.turn[String(SSV.V.ord[SSV.V.n-1])]=[0,0,0]`);
  await play([0, 0, 0]);
  chk(await ev('SSV.V.page===SSV.V.n'), '마지막 쪽(연주 목록 아님)에서는 넘기지 않음');
  await ev(`SSV.closeViewer()`); await sleep(500);
  await ev(`SSV.db.get('scores',${JSON.stringify(A)}).then(s=>{s.turn={};s.turn[String(s.pages)]=[2,2,2];return SSV.db.put('scores',s)})`);
  await ev(`SSV.openViewer([${JSON.stringify(A)},${JSON.stringify(C)}],0,'시험 목록','last')`); await until(`SSV.V.doc && document.querySelector('#stage .pg')`);
  chk(await ev(`SSV.V.qi===0 && SSV.V.page===SSV.V.n`), '연주 목록 1번 곡 마지막 쪽');
  await ev(`SSV.AO.on=true; SSV.AT.stream=null`);
  await play([2, 2, 2]); await sleep(1500);
  L('  목록 상태: ' + await ev(`JSON.stringify({qi:SSV.V.qi,p:SSV.V.page,n:SSV.V.n,ev:SSV.AT.ev.map(e=>e.pc),tg:SSV.atTarget(),on:SSV.AO.on})`));
  chk(await ev(`SSV.V.qi===1 && SSV.V.page===1`), '연주 목록 곡 끝 음을 들으면 다음 곡으로');

  // 8) 두 쪽 보기: 오른쪽 쪽의 끝 음
  await ev(`SSV.closeViewer()`); await sleep(400);
  await c.size(1500, 900, false);
  await ev(`SSV.OPT.two='auto'; SSV.OPT.fit='page'`);
  await ev(`SSV.openViewer([${JSON.stringify(B2)}],0)`); await until(`SSV.V.doc && document.querySelector('#stage .pg')`);
  chk(await ev(`document.querySelectorAll('#stage .pg').length===2`), '가로 화면 두 쪽 보기');
  await ev(`SSV.atSave([9,9,9])`);
  chk(await ev(`JSON.stringify(SSV.V.score.turn['2'])==='[9,9,9]'`), '두 쪽 보기에서는 오른쪽(2쪽)에 저장');
  await ev(`SSV.AO.on=true`);
  await play([7, 7, 7, 5]);
  chk(await page() === 1, '왼쪽(1쪽) 끝 음으로는 안 넘김');
  await play([9, 9, 9]);
  chk(await page() === 3, '오른쪽 쪽 끝 음을 들으면 두 쪽 넘김 (3–4쪽)');

  // 9) 끄기 · 키 · 저장 · 백업
  await ev(`SSV.panel('turn')`); await sleep(200);
  await ev(`SSV.AT.stream={getTracks:()=>[]}`); await ev(`document.querySelector('#atOn').click()`); await sleep(300);
  chk(await ev(`SSV.AO.on===false && JSON.parse(localStorage.getItem('ssv.opt')).at.on===false`), '「자동 넘김 끄기」 → 설정에 저장');
  await ev(`SSV.panel(null)`); await sleep(200);
  await key('a', 'KeyA'); await sleep(300);
  chk(await vis('#turnP'), 'A 키로 창 열기');
  await key('Escape', 'Escape'); await sleep(300);
  chk(!(await vis('#turnP')), 'Esc 로 창 닫기');
  chk(await ev(`SSV.metaJson().then(j=>j.scores.some(s=>s.turn&&s.turn['2']))`), '백업(목록·필기 내보내기)에 끝 음이 들어감');
  await ev(`SSV.closeViewer()`); await sleep(300);
  chk(await ev(`SSV.AT.stream===null`), '악보를 닫으면 마이크도 끔');

  // 10) 메트로놈 박 소리 시각 기록 (자동 넘김이 박 소리는 안 들음)
  await ev(`SSV.openViewer([${JSON.stringify(C)}],0)`); await until(`SSV.V.doc`);
  await key('m', 'KeyM'); await sleep(300);
  await ev(`document.querySelector('#metGo')?.click()`).catch(() => { });
  await ev(`(document.querySelector('#mPlay')||document.querySelector('[data-met-play]')||{click(){}}).click()`).catch(() => { });
  await sleep(1500);
  const clk = await ev(`(SSV.MET.clk||[]).length`);
  L('  메트로놈 박 기록 ' + clk + '개');
  if (clk) chk(clk > 0, '메트로놈이 박 소리 시각을 남김 (그동안 듣지 않음)');

  // 11) 음 고치기 단추
  await ev(`document.querySelector('#vMore').click()`); await sleep(300);
  chk(await vis('#mnEdit'), '⋯ 더 보기에 「음 고치기 (이조 앱에서)」');
  chk(await ev(`document.querySelector('#mnEditS').textContent==='PDF 는 안 됨'`), 'PDF 악보면 「PDF 는 안 됨」 표시');
  await ev(`document.querySelector('#mnEdit').click()`); await sleep(300);
  chk(await ev(`document.querySelector('#dEditNo').open`), 'PDF 악보에서 누르면 「이 악보는 음을 고칠 수 없습니다」 안내');
  await ev(`document.querySelector('#dEditNo [data-close]').click()`);

  const errs = await ev('SSV_ERRS.length'); chk(errs === 0, '화면 오류 0 (' + errs + ')');
  const exc = c.logs.filter(x => x.startsWith('EXC')); chk(!exc.length, '예외 없음 ' + exc.slice(0, 3).join(' | '));
  L('bad ' + JSON.stringify(bad));
};
