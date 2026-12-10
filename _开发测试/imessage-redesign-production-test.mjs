import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const b=await launchBrowser(chromium);
try {
 const p=await b.newPage({viewport:{width:1440,height:1000}});p.setDefaultTimeout(10000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)});
 await p.route(/^https?:/,r=>r.abort());
 await p.addInitScript(()=>{localStorage.setItem('gyPlayOn','1');if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=async()=>{throw new Error('isolated no microphone')}});
 await p.goto(fileUrl(path.resolve('index.html')));
 await p.waitForFunction(()=>window.__gyPlayReady&&window.gysImsgState);
 await p.evaluate(()=>GYS.ready());await p.waitForTimeout(600);
 const avatar=fileUrl(path.resolve('文档/角色展示素材/实验角色卡.png'));
 await p.evaluate(avatar=>{
  GYX.set('gyxBrief',false);setAutoFeature('helpPop',false,true);currentUser.name='林';
  myCharacters=[{id:'im-a',name:'桐沢宿弥',handle:'@k_tsukumo',persona:'温和',avatar:avatar,avatarEmoji:'桐'},{id:'im-b',name:'沈知夏',handle:'@summer',persona:'开朗',avatarEmoji:'夏'}];
  for(const id of ['im-a','im-b']){const prof=GYS.prof('imsg','c:'+id);if(id==='im-a')prof.avatar=avatar;prof.focus='sleep';prof.focusUntil=Date.now()+86400e3;}
  const now=Date.now();const D=gysImsgState();D.th={};
  for(const [id,msgs] of [['im-a',[
   {id:'im-t',from:'c:im-a',t:'text',text:'ノートは書き終わった。<gy_translation>笔记写完了。</gy_translation>',at:now-300000},
   {id:'im-own',from:'me',t:'text',text:'那我们去吃点东西？',at:now,st:'delivered',react:{'c:im-a':'❤️'}},
   {id:'im-reply',from:'c:im-a',t:'text',text:'好，我在楼下等你。',at:now},
   {id:'im-voice',from:'c:im-a',t:'voice',text:'外面有点凉，记得带件外套。',sec:8,at:now},
   {id:'im-coffee',from:'c:im-a',t:'text',text:'那杯热咖啡，给你留着。',at:now},
   {id:'im-mine2',from:'me',t:'text',text:'知道啦，马上来 ☕',at:now,st:'read',readAt:now}
  ]],['im-b',[{id:'im-b1',from:'c:im-b',t:'text',text:'留一半颜色给我。',at:now}]]]){
    const who='c:'+id;D.th[who]={id:who,who,kind:'dm',members:[who],at:now,pin:id==='im-a',unread:id==='im-b'?1:0,msgs,sched:[],album:[]};
  }
  gysImsgOpen();gysIm.open('c:im-a');
 },avatar);
 const root=p.locator('#gys_imsg');
 assert.equal(await root.evaluate(e=>getComputedStyle(e).display),'grid');
 assert(await root.locator('.im-desktop-sidebar').isVisible());
 assert.equal(await root.locator('.im-translation>div').innerText(),'笔记写完了。');
 await p.screenshot({path:'文档/iMessage新版-正式桌面.png'});
 const nativeNames=[...new Set([...fs.readFileSync('插件/软件/源码/50-iMessage.js','utf8').matchAll(/gysIm\.(\w+)/g)].map(m=>m[1]))].filter(n=>!n.startsWith('__'));
 assert.deepEqual(await p.evaluate(names=>names.filter(n=>typeof gysIm[n]!=='function'),nativeNames),[]);
 await root.locator('#imIn').fill('保留的草稿');await root.getByRole('button',{name:'更多功能',exact:true}).click();
 assert.equal(await root.locator('#imIn').inputValue(),'保留的草稿');assert.equal(await root.locator('[data-im-action]').count(),17);
 await root.locator('[data-im-action="fmt"]').click();assert(await p.locator('.im-sheet').isVisible());await p.locator('.im-sheet [data-x="1"]').click();
 assert.equal(await root.locator('#imIn').inputValue(),'保留的草稿');
 await root.getByRole('button',{name:'发送',exact:true}).click();assert(await p.evaluate(()=>gysImsgState().th['c:im-a'].msgs.some(m=>m.text==='保留的草稿')));
 await root.locator('[data-mid="im-reply"]').click({button:'right'});await p.locator('.im-taps [data-e="👍"]').click();
 assert.equal(await p.evaluate(()=>gysImsgState().th['c:im-a'].msgs.find(m=>m.id==='im-reply').react.me),'👍');
 await root.locator('[data-mid="im-reply"]').click({button:'right'});await p.locator('.im-ovm [data-k="reply"]').click();
 await root.locator('#imIn').fill('好，我马上下楼。');await root.getByRole('button',{name:'发送',exact:true}).click();
 assert(await p.evaluate(()=>gysImsgState().th['c:im-a'].msgs.some(m=>m.reply==='im-reply'&&m.text==='好，我马上下楼。')));
 await root.locator('[data-mid="im-own"]').click({button:'right'});await p.locator('.im-ovm [data-k="edit"]').click();
 await p.locator('.im-native-dialog textarea').fill('今天早点一起回家。');await p.locator('.im-native-dialog [type="submit"]').click();
 await p.waitForFunction(()=>gysImsgState().th['c:im-a'].msgs.find(m=>m.id==='im-own').edits?.length);assert.equal(await p.evaluate(()=>gysImsgState().th['c:im-a'].msgs.find(m=>m.id==='im-own').edits[0].text),'那我们去吃点东西？');
 await root.locator('[data-mid="im-voice"]').click({button:'right'});await p.locator('.im-ovm [data-k="transcribe"]').click();
 assert.match(await root.locator('.im-vtx').innerText(),/记得带件外套/);await root.getByRole('button',{name:'收起文字'}).click();assert.equal(await root.locator('.im-vtx').count(),0);
 await root.locator('#imIn').fill('特别的信息');await root.getByRole('button',{name:'发送特效',exact:true}).click();
 await p.locator('#imEffects [data-effect="ink"]').click();await p.locator('#imEffects .im-effect-send').click();
 assert(await p.evaluate(()=>gysImsgState().th['c:im-a'].msgs.some(m=>m.text==='特别的信息'&&m.fx==='ink')));
 await root.locator('.im-thw .im-b.ink').click();assert(await root.locator('.im-thw .im-b.ink').evaluate(e=>e.classList.contains('open')));
 await root.getByRole('button',{name:'更多功能',exact:true}).click();await root.locator('[data-im-action="contact"]').click();
 await p.locator('.im-sheet [data-i]').filter({hasText:'沈知夏'}).click();
 assert(await p.evaluate(()=>gysImsgState().th['c:im-a'].msgs.some(m=>m.t==='contact'&&m.contact==='c:im-b')));
 await root.locator('.im-contact-message').click();assert.match(await root.locator('.im-card').innerText(),/沈知夏/);await p.evaluate(()=>GYS.back('imsg'));
 await root.getByRole('button',{name:'对话详情',exact:true}).click();assert(await root.locator('.im-info-panel').isVisible());
 await p.screenshot({path:'文档/iMessage新版-正式详情侧栏.png'});await root.getByRole('button',{name:'关闭详情'}).click();
 // Per-thread drafts remain distinct while switching the desktop list.
 await root.locator('#imIn').fill('A 的草稿');await p.evaluate(()=>gysIm.open('c:im-b'));assert.equal(await root.locator('#imIn').inputValue(),'');
 await root.locator('#imIn').fill('B 的草稿');await p.evaluate(()=>gysIm.open('c:im-a'));assert.equal(await root.locator('#imIn').inputValue(),'A 的草稿');
 // Native schedule, check-in and wallet code stays connected through the apps panel.
 await root.getByRole('button',{name:'更多功能',exact:true}).click();await root.locator('[data-im-action="sched"]').click();
 await p.locator('.im-native-dialog textarea').fill('稍后记得告诉我。');await p.locator('.im-native-dialog [type="submit"]').click();
 await p.locator('.im-native-dialog textarea').fill('60');await p.locator('.im-native-dialog [type="submit"]').click();
 assert(await p.evaluate(()=>gysImsgState().th['c:im-a'].sched.some(s=>s.text==='稍后记得告诉我。')));
 const scheduleId=await p.evaluate(()=>gysImsgState().th['c:im-a'].sched[0].id);await p.evaluate(sid=>gysIm.unsched('c:im-a',sid),scheduleId);
 await p.evaluate(()=>{window.__imInput=GYS.input;window.__imQueue=['家','30'];GYS.input=async()=>__imQueue.shift()});
 await p.evaluate(()=>gysIm.act('c:im-a','ck'));assert(await p.evaluate(()=>gysImsgState().th['c:im-a'].msgs.some(m=>m.t==='checkin'&&m.ck.dest==='家')));
 await p.evaluate(()=>{__imQueue=['6.66','原生钱包'];window.__imWallet=window.gyWallet;window.__imSpent=[];window.gyWallet={spend:async(...args)=>__imSpent.push(args)}});
 await p.evaluate(()=>gysIm.act('c:im-a','cash'));assert(await p.evaluate(()=>gysImsgState().th['c:im-a'].msgs.some(m=>m.t==='cash')));assert.equal(await p.evaluate(()=>__imSpent[0][1]),6.66);
 await p.evaluate(()=>{GYS.input=__imInput;window.gyWallet=__imWallet});
 for(const width of [390,320]){
  await p.setViewportSize({width,height:844});await p.evaluate(()=>gysImsgOpen());
  assert.equal(await root.evaluate(e=>getComputedStyle(e).display),'flex');
  const row=root.locator('.im-row').first();assert.equal(await row.locator('.im-rt b').evaluate(e=>getComputedStyle(e).fontSize),'14px');
  if(width===390)await p.screenshot({path:'文档/iMessage新版-正式手机列表.png'});
  await p.evaluate(()=>gysIm.open('c:im-a'));
  assert.equal(await root.locator('.im-thw .im-b').first().evaluate(e=>getComputedStyle(e).fontSize),'14px');
  if(!(await root.evaluate(e=>e.scrollWidth<=e.clientWidth+1))){console.log('OVERFLOW',width,await root.evaluate(e=>({root:[e.clientWidth,e.scrollWidth],bad:[...e.querySelectorAll('*')].map(n=>({cl:n.className,x:n.getBoundingClientRect().x,w:n.getBoundingClientRect().width})).filter(n=>n.x<0||n.x+n.w>innerWidth+1).slice(0,18)})));await p.screenshot({path:'文档/iMessage正式接入-布局检查.png'});}assert(await root.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await root.getByRole('button',{name:'更多功能',exact:true}).click();
  const apps=await root.locator('.im-apps').boundingBox();assert(apps.x>=0&&apps.x+apps.width<=width+1&&apps.y>=0);
  if(width===390)await p.screenshot({path:'文档/iMessage新版-正式手机功能.png'});
  await root.getByRole('button',{name:'更多功能',exact:true}).click();await root.locator('#imIn').fill('手机端消息');await root.getByRole('button',{name:'发送',exact:true}).click();
  if(width===390)await p.screenshot({path:'文档/iMessage新版-正式手机聊天.png'});
 }
 // Run the recording pipeline using an isolated media fixture, including final dataavailable after REC is cleared.
 await p.evaluate(()=>{window.__imOriginalInput=GYS.input;GYS.input=async()=> '真实录音转写';window.__imMR=window.MediaRecorder;window.__imSR=window.SpeechRecognition;window.SpeechRecognition=class{start(){}stop(){}};window.__imStopped=0;navigator.mediaDevices.getUserMedia=async()=>({getTracks:()=>[{stop:()=>__imStopped++}]});window.MediaRecorder=class{constructor(){this.state='inactive'}start(){this.state='recording'}stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['voice-fixture'],{type:'audio/webm'})});queueMicrotask(()=>this.onstop?.())}}});
 await root.getByRole('button',{name:'录制语音'}).click();await p.waitForSelector('.im-rec');await p.waitForTimeout(50);await p.locator('.im-recbt .b').click();
 await p.waitForFunction(()=>gysImsgState().th['c:im-a'].msgs.some(m=>m.t==='voice'&&m.text==='真实录音转写'&&m.src?.startsWith('data:audio/')));
 assert((await p.evaluate(()=>__imStopped))>0);
 await p.evaluate(()=>{GYS.input=__imOriginalInput;window.MediaRecorder=__imMR;window.SpeechRecognition=__imSR;});
 // Existing photo picker, games, group and album routes stay reachable without replacing native implementations.
 await p.evaluate(()=>{window.__imPics=GYS.pickImgs;GYS.pickImgs=(n,done)=>done(['data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMCIgaGVpZ2h0PSIxMCIvPg=='])});
 await p.evaluate(()=>gysIm.act('c:im-a','pic'));assert(await p.evaluate(()=>gysImsgState().th['c:im-a'].msgs.some(m=>m.t==='img')));await p.evaluate(()=>{GYS.pickImgs=__imPics;gysIm.act('c:im-a','game')});
 assert(await p.locator('.im-sheet').isVisible());await p.locator('.im-sheet [data-i="-1"]').click();
 await p.evaluate(()=>gysIm.album('c:im-a'));assert.match(await root.locator('.gys-body').innerText(),/共享相簿|还没有照片/);await p.evaluate(()=>GYS.back('imsg'));
 await p.evaluate(()=>gysIm.newGroup());assert(await root.locator('#imGn').isVisible());await p.evaluate(()=>GYS.back('imsg'));
 await p.evaluate(()=>{gysIm.ftMenu('c:im-a')});assert.match(await p.locator('.im-sheet').innerText(),/语音通话|FaceTime/);await p.locator('.im-sheet [data-i="-1"]').click();
 await p.setViewportSize({width:1440,height:1000});await p.evaluate(()=>{document.body.classList.add('dark-theme');GYS.repaint('imsg')});await p.screenshot({path:'文档/iMessage新版-正式深色桌面.png'});
 await p.waitForTimeout(500);await p.reload();await p.waitForFunction(()=>window.__gyPlayReady&&window.gysImsgState);await p.evaluate(()=>GYS.ready());await p.waitForTimeout(600);
 assert(await p.evaluate(()=>gysImsgState().th['c:im-a'].msgs.some(m=>m.text==='保留的草稿')));
 assert(await p.evaluate(()=>gysImsgState().th['c:im-a'].msgs.some(m=>m.t==='voice'&&m.src?.startsWith('data:audio/'))));
 await p.evaluate(()=>{gysImsgOpenThread('c:im-a');GYS.open('wechat')});assert.equal(await p.evaluate(()=>GYS.isOpen('imsg')),false);await p.evaluate(()=>gysImsgOpenThread('c:im-a'));assert.equal(await p.evaluate(()=>GYS.isOpen('wechat')),false);assert.equal(await p.evaluate(()=>GY_VERSION),Number(fs.readFileSync('index.html','utf8').match(/var GY_VERSION = (\d+)/)[1]));
 assert.deepEqual(errors,[]);
 fs.writeFileSync('文档/iMessage新版-正式接入验收.json',JSON.stringify({version:383,date:'2026-12-08',nativeStoreAndReload:true,nativeHandlersConnected:true,compactListAndBubbles:true,desktopInfoAndMobile:true,draftsPerThread:true,bilingualBubble:true,tapbackReplyEdit:true,inkEffects:true,scheduleAndCheckin:true,contactShare:true,recordingAndTrackCleanup:true,nativePhotoGamesAlbumGroupAndFaceTimeRoutes:true,nativeWalletSpend:true,crossAppSwitch:true,widths:[1440,390,320],errors},null,2));
 console.log('PASS native iMessage redesign, compact desktop/mobile, drafts, bilingual, interactions, recording, routes and store/reload');
}catch(e){console.error(e);throw e;}finally{await b.close()}
