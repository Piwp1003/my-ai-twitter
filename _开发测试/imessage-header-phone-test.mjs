import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const b=await launchBrowser(chromium);
try {
 const p=await b.newPage({viewport:{width:390,height:844,deviceScaleFactor:2}});p.setDefaultTimeout(10000);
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
  for(const id of ['im-a','im-b']){const prof=GYS.prof('imsg','c:'+id);if(id==='im-a'){prof.avatar=avatar;prof.phone='+86 138 0000 0621';}prof.focus='sleep';prof.focusUntil=Date.now()+86400e3;}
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

 const phone=root.locator('.im-th>span>small');
 for(const width of [390,320]){
  await p.setViewportSize({width,height:844});
  await phone.waitFor({state:'visible'});
  await p.waitForTimeout(450);
  assert.equal(await phone.innerText(),'+86 138 0000 0621');
  const box=await phone.boundingBox(),head=await root.locator(':scope > .gys-hd').boundingBox();
  assert(box.y+box.height<=head.y+head.height && box.x>45 && box.x+box.width<width-45);
  for(const [mid,tail] of [['im-t',true],['im-own',true],['im-reply',false],['im-voice',false],['im-coffee',true],['im-mine2',true]]){
   const visible=await root.locator('.im-b[data-mid="'+mid+'"]').evaluate(el=>{
    const style=getComputedStyle(el,'::before');
    return style.content!=='none' && style.clipPath!=='none';
   });
   assert.equal(visible,tail,mid);
  }
  if(width===390)await p.screenshot({path:'文档/iMessage-单聊气泡尾巴.png'});
 }
 await p.evaluate(()=>{
  const t=gysImsgState().th['c:im-a'];
  const tomorrow=new Date();
  tomorrow.setDate(tomorrow.getDate()+1);
  t.sched.push({id:'later',at:tomorrow.getTime(),text:'明天见'});
  t.msgs.push({id:'removed',from:'me',at:Date.now(),unsent:Date.now(),t:'text',text:'已撤回'});
  GYS.repaint('imsg');
 });
 assert.match(await root.locator('.sched + .im-st').innerText(),/明天/);
 assert(await root.locator('[data-mid="im-mine2"]').evaluate(el=>!!el.closest('.tail')));
 await p.evaluate(()=>{
  window.fxCalls=0;
  gysIm.fxMenu=()=>window.fxCalls++;
  const send=document.querySelector('#gys_imsg .im-send');
  send.dispatchEvent(new Event('touchstart'));
  send.dispatchEvent(new Event('touchcancel'));
 });
 await p.waitForTimeout(550);
 assert.equal(await p.evaluate(()=>window.fxCalls),0);
 await p.evaluate(()=>{
  const d=gysImsgState();
  d.th['g:test']={id:'g:test',kind:'group',name:'读书会',members:['c:im-a','c:im-b'],at:Date.now(),msgs:[],sched:[],album:[]};
  gysIm.open('g:test');
 });
 await root.locator('.im-th .im-member-count').waitFor({state:'attached'});
 assert.equal(await root.locator('.im-th .im-phone').count(),0);
 assert.equal(await phone.isVisible(),false);
 assert.deepEqual(errors,[]);
 console.log('PASS phone, group header and bubble tails at 390 and 320px');
} finally {await b.close()}
