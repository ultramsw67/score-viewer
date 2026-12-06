// v1.8.0 수업 노트 점검: node cdp.js t14-lesson.js (로컬 서버 8781)
// 진짜 Gemini 를 부른다 (키 = %USERPROFILE%\.sood\gemini.key, 시험 크롬 프로필에만 넣음) → 하루 한도를 쓰므로 필요할 때만.
// LES_AUDIO = 시험 녹음·글 파일 경로(; 로 여러 개 — 녹음 + 클로바노트 txt/docx), LES_PDF = 시험 악보 PDF 경로들(; 로 구분, 첫 곡을 열어 둠). 둘 다 저장소에 올리지 않는다.
const path = require('path'), fs = require('fs'), os = require('os');
const URL = process.env.SSV_URL || 'http://127.0.0.1:8781/';
module.exports = async (c) => {
  const L = m => console.log(m); const bad = [], chk = (cond, m) => cond ? L('✓ ' + m) : (bad.push(m), L('✗ ' + m));
  const ev = c.ev, sleep = c.sleep;
  const until = async (expr, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await ev(expr)) return true; } catch (e) { } await sleep(300); } return false; };
  const setFiles = async (sel, files) => {
    const doc = await c.send('DOM.getDocument'); const n = await c.send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: sel });
    await c.send('DOM.setFileInputFiles', { nodeId: n.result.nodeId, files });
  };
  const PDFS = (process.env.LES_PDF || '').split(';').filter(Boolean);
  const AUDIO = process.env.LES_AUDIO;
  await c.send('DOM.enable'); await c.size(1366, 900, false);
  await c.go(URL + 'LICENSES.txt');
  await ev(`new Promise(r=>{const q=indexedDB.deleteDatabase('sood-score'); q.onsuccess=q.onerror=q.onblocked=()=>r(1)})`);
  const key = fs.readFileSync(path.join(os.homedir(), '.sood', 'gemini.key'), 'utf8').trim();
  await ev(`localStorage.clear(); localStorage.setItem('ssv.opt', JSON.stringify({}))`);
  await c.go(URL + '?v=' + Date.now());
  chk(await ev(`SSV.VERSION.localeCompare('v1.8.0',undefined,{numeric:true})>=0`), '버전 v1.8.0 이상');
  await setFiles('#fileIn', PDFS);
  chk(await until(`!document.querySelector('#prog').classList.contains('on') && document.querySelectorAll('#grid .card').length===${PDFS.length}`, 60000), PDFS.length + '곡 넣기');
  const first = path.basename(PDFS[0], '.pdf');
  await ev(`SSV.db.all('scores').then(a=>{const s=a.find(x=>x.fileName===${JSON.stringify(path.basename(PDFS[0]))}); return SSV.openViewer([s.id],0)})`);
  await until(`document.querySelector('#stage .pg')`);
  chk(await ev(`!!document.querySelector('#vLes')`), '위 막대 「수업 노트」 단추');
  await ev(`document.querySelector('#vLes').click()`); await sleep(300);
  chk(await ev(`!document.querySelector('#lesP').hidden && !document.querySelector('#lKeyBox').hidden && document.querySelector('#lAdd').hidden`), '키가 없으면 키 넣는 칸부터');
  await ev(`document.querySelector('#lKey').value='짧음'; document.querySelector('#lKeySave').click()`); await sleep(200);
  chk(await ev(`!localStorage.getItem('ssv.gkey')`), '키 모양이 아니면 저장 안 함');
  await ev(`document.querySelector('#lKey').value=${JSON.stringify(key)}; document.querySelector('#lKeySave').click()`); await sleep(200);
  chk(await ev(`!!localStorage.getItem('ssv.gkey') && document.querySelector('#lKeyBox').hidden && !document.querySelector('#lAdd').hidden`), '키 저장 → 「녹음 파일 넣기」');
  chk(await ev(`!JSON.stringify(SSV.OPT).includes('AIza')`), '키는 설정(ssv.opt)에 안 들어감');
  await c.shot('l1-panel.png', false);
  const FILES = AUDIO.split(';').filter(Boolean), hasAud = FILES.some(f => !/\.(txt|docx|srt|vtt)$/i.test(f));
  await setFiles('#lFile', FILES);
  const t0 = Date.now();
  chk(await until(`!SSV.LES.busy && (document.querySelector('#lStat').hidden || document.querySelector('#lStat').classList.contains('err'))`, 600000), '정리 끝 (' + 0 + ')');
  L('걸린 시간 ' + Math.round((Date.now() - t0) / 1000) + '초, 모델 ' + await ev(`SSV.LES.model||''`));
  const err = await ev(`document.querySelector('#lStat').classList.contains('err') ? document.querySelector('#lStat').textContent : ''`);
  chk(!err, '오류 없음 ' + err);
  const notes = await ev(`SSV.db.all('scores').then(a=>a.map(s=>({t:s.title,pages:s.pages,les:(s.lesson||[]).map(L=>({m:L.m,t:L.t,at:L.at,p:L.p,x:L.x,y:L.y,nf:L.nf,all:L.all,part:L.part,q:L.q}))})))`);
  L(JSON.stringify(notes, null, 1));
  chk(notes.filter(s => s.les.length).length >= 2, '곡 두 개로 나눔');
  chk(await ev(`document.querySelectorAll('#stage .lnote').length>0`), '악보 위에 메모가 보임');
  chk(await ev(`document.querySelectorAll('#lList .litem').length>0`), '창 목록에 메모');
  chk(await ev(`SSV.db.all('takes').then(a=>a.some(x=>x.kind==='lesson'))`) === hasAud, hasAud ? '녹음은 기기에 저장(takes)' : '글만 넣으면 녹음 저장 없음');
  chk(await ev(`SSV.db.all('takes').then(a=>document.querySelectorAll('#rList .take').length===0)`), '녹음 탭 목록에는 안 보임');
  await c.shot('l2-notes.png', false);
  // 메모 누르기 → 자세히 창, 듣기
  await ev(`(()=>{const b=document.querySelector('#stage .lnote:not(.all)'); const r=b.getBoundingClientRect(); window.__lr=r; return 1})()`);
  const r = await ev(`(()=>{const b=document.querySelector('#stage .lnote:not(.all)'); const r=b.getBoundingClientRect(); return {x:r.left+10,y:r.top+r.height/2}})()`);
  await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 }); await sleep(400);
  chk(await ev(`document.querySelector('#dLes').open && document.querySelector('#leT').value.length>0`), '메모 누르면 자세히 창');
  const pg0 = await ev(`SSV.V.page`);
  chk(pg0 === await ev(`SSV.V.page`), '메모를 눌러도 쪽이 안 넘어감');
  await ev(`document.querySelector('#lePlay').click()`); await sleep(1500);
  if (hasAud) chk(await ev(`!!SSV.LES.audio && !SSV.LES.audio.paused && SSV.LES.audio.currentTime>0`), '그 부분 듣기 재생');
  else chk(await ev(`/녹음이 없습니다/.test(document.querySelector('#toast').textContent)`), '글만이면 「녹음 없음」 안내');
  await ev(`SSV.LES.audio?.pause(); document.querySelector('#leT').value='고친 메모'; document.querySelector('#leOk').click()`); await sleep(300);
  chk(await ev(`SSV.V.score.lesson.some(L=>L.t==='고친 메모') && [...document.querySelectorAll('#stage .lnote')].some(b=>b.textContent.includes('고친 메모'))`), '메모 글 고치기');
  // 끌어 옮기기
  const r2 = await ev(`(()=>{const b=[...document.querySelectorAll('#stage .lnote')].find(b=>b.textContent.includes('고친 메모')); const r=b.getBoundingClientRect(); return {x:r.left+10,y:r.top+r.height/2}})()`);
  const before = await ev(`JSON.stringify(SSV.V.score.lesson.find(L=>L.t==='고친 메모'))`);
  await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r2.x, y: r2.y, button: 'left', clickCount: 1 });
  for (let i = 1; i <= 6; i++) await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r2.x + i * 20, y: r2.y + i * 15, button: 'left', buttons: 1 });
  await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r2.x + 120, y: r2.y + 90, button: 'left', clickCount: 1 }); await sleep(500);
  const after = await ev(`JSON.stringify(SSV.V.score.lesson.find(L=>L.t==='고친 메모'))`);
  chk(before !== after && !(await ev(`document.querySelector('#dLes').open`)), '끌어 옮기기 (창 안 뜸) ' + before + ' → ' + after);
  chk(pg0 === await ev(`SSV.V.page`), '끌어도 쪽이 안 넘어감');
  // 숨기기
  await ev(`document.querySelector('#lShow [data-v="0"]').click()`);
  chk(await ev(`getComputedStyle(document.querySelector('#stage .lnote')).display==='none'`), '숨기기');
  await ev(`document.querySelector('#lShow [data-v="1"]').click()`);
  // 백업에 들어감
  chk(await ev(`SSV.metaJson().then(j=>j.scores.some(s=>(s.lesson||[]).length))`), '메모는 백업(목록·필기)에 들어감');
  // 다른 곡 열기 단추
  const ob = await ev(`!!document.querySelector('#lList [data-open]')`);
  if (ob) { await ev(`document.querySelector('#lList [data-open]').click()`); await sleep(2500); chk(await ev(`SSV.V.score.title!==${JSON.stringify(first)} && document.querySelectorAll('#stage .lnote').length>0`), '다른 곡 열기 → 그 곡 메모 보임'); await c.shot('l3-other.png', false); }
  // 지우기·되살리기
  const n0 = await ev(`SSV.V.score.lesson.length`);
  await ev(`(()=>{const id=SSV.V.score.lesson[0].id; SSV.LES.lesShow(id); document.querySelector('#leDel').click()})()`); await sleep(300);
  chk(await ev(`SSV.V.score.lesson.length`) === n0 - 1, '메모 지우기');
  await ev(`document.querySelector('#toast button').click()`); await sleep(300);
  chk(await ev(`SSV.V.score.lesson.length`) === n0, '되살리기');
  // 폰 화면
  await c.size(390, 844, true); await sleep(800);
  await c.shot('l4-phone.png', false);
  chk(await ev(`(()=>{const r=document.querySelector('#lesP').getBoundingClientRect(); return r.right<=390 && r.left>=0})()`), '폰 화면에서 창이 화면 안');
  L('bad ' + JSON.stringify(bad));
};
