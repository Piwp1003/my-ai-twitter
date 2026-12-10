import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
const browser=await launchBrowser(chromium);
const errors=[],results=[];
try{
 const p=await browser.newPage({viewport:{width:1440,height:1000}});
 p.on('pageerror',e=>errors.push(e.message));
 await p.route(/^https?:/,r=>r.abort());
 await p.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));
 await p.goto(fileUrl(path.resolve('index.html')));
 await p.waitForFunction(()=>window.__gyPlayReady&&window.gyHelpData&&window.gyLifeSpaceOpen);
 await p.evaluate(()=>{setAutoFeature('helpPop',false,true);GYX.set('gyxBrief',false);gyHelpOpen('chat')});
 await p.waitForTimeout(600);
 await p.evaluate(()=>{
  gyHelpData().msgs=Array.from({length:60},(_,i)=>({id:'scroll-'+i,from:'cs',at:Date.now(),t:('第'+i+'条报错说明，请检查联网配置。').repeat(8)}));
  myCharacters.push({id:'scroll-role',name:'回归角色',avatar:'测'});
  currentChatSessionId='scroll-role';gyHelpOpen('chat');
 });
 for(const viewport of [{width:1440,height:1000},{width:390,height:844},{width:320,height:568}]){
  await p.setViewportSize(viewport);await p.waitForTimeout(400);
  const geometry=await p.evaluate(()=>{
   const b=document.getElementById('gyhBody'),input=document.getElementById('gyhIn'),root=document.getElementById('gySupportHub');
   const r=root.getBoundingClientRect(),ir=input.getBoundingClientRect();
   return {width:innerWidth,bodyHeight:b.clientHeight,scrollHeight:b.scrollHeight,inputTop:ir.top,inputBottom:ir.bottom,rootBottom:r.bottom,rootRight:r.right,native:getComputedStyle(document.getElementById('gyHelpOv')).position,classes:document.getElementById('gyHelpOv').className};
  });
  assert.equal(geometry.native,'static');assert(!geometry.classes.includes('gy-blue-native'));
  assert(geometry.bodyHeight>50);assert(geometry.scrollHeight>geometry.bodyHeight);
  assert(geometry.inputTop>=0&&geometry.inputBottom<=geometry.rootBottom+1,JSON.stringify(geometry));
  assert(geometry.rootRight<=viewport.width+1);results.push(geometry);
  await p.locator('#gyhBody').evaluate(e=>e.scrollTop=150);
  await p.evaluate(()=>gyHelpDone('absent'));
  await p.evaluate(()=>gyHelpAsk('最近有哪些报错问题'));
  assert(Math.abs(await p.locator('#gyhBody').evaluate(e=>e.scrollTop)-150)<3,'new replies preserve reading position');
  await p.locator('#gyhBody').evaluate(e=>e.scrollTop=e.scrollHeight);
  await p.evaluate(()=>gyHelpAsk('最近有哪些报错问题'));
  assert(await p.locator('#gyhBody').evaluate(e=>e.scrollHeight-e.clientHeight-e.scrollTop<=2),'follow latest at bottom');
  for(const tab of ['guide','issues','dict','chat']){
   await p.locator(`[data-support="${tab}"]`).click();
   assert.equal(await p.locator(`[data-support="${tab}"]`).getAttribute('aria-selected'),'true');
   assert.equal(await p.locator('#gySupportHub .gy-blue-native').count(),0);
   if(tab==='dict')assert(await p.locator('#gsuHelpHost').evaluate(e=>e.scrollHeight>e.clientHeight));
  }
  await p.screenshot({path:path.resolve(`文档/客服滚动修复-${viewport.width}.png`)});
 }
 await p.setViewportSize({width:1440,height:1000});
 await p.locator('#gsuHelpBack').click();assert.equal(await p.locator('#gySupportHub').count(),0);
 await p.evaluate(()=>gyHelpOpen('chat'));await p.waitForTimeout(300);
 assert.equal(await p.locator('#gySupportHub').count(),1);assert.equal(await p.locator('#gyHelpOv').count(),1);
 await p.locator('#gsuHelpBack').click();
 for(const [group,id] of [['daily','inner'],['memories','journal'],['together','study']]){
  await p.evaluate(async([g,id])=>gyLifeSpaceOpen(g,id,'scroll-role'),[group,id]);
  await p.waitForTimeout(350);
  assert.equal(await p.locator('#gyLifeSpaces .gy-blue-native').count(),0,`embedded ${id}`);
  assert(await p.locator('#gySpaceContent .gy-space-native').count()>0,id);
 }
 await p.locator('#gyLifeSpaces .gms-head [data-gy-page-back]').click();
 assert.equal(await p.locator('#gyLifeSpaces').count(),0);
 await p.evaluate(()=>gyOpenControlCenter('features'));
 await p.locator('#gsuFeatureSearch').fill('番外隔离');await p.locator('[data-config="gyxSide"]').click();
 await p.waitForTimeout(350);
 assert.equal(await p.locator('#gsuConfig .gsu-embedded').count(),1);
 assert.equal(await p.locator('#gsuConfig .gy-blue-native').count(),0);
 await p.locator('#gsuConfigBack').click();
 assert.deepEqual(errors,[]);
 const evidence={version:await p.evaluate(()=>GY_VERSION),date:'2026-12-04',results,errors,checks:['60条长历史消息','输入框可见','查看历史时保留位置','底部跟随新回复','四个帮助标签','返回及重复打开','三个合并功能页','内嵌开关配置']};
 fs.writeFileSync('文档/客服与合并页面滚动修复-验收.json',JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence,null,2));
 console.log('PASS support long history, input, scroll preservation, tabs, reopen, mobile and merged life/control panels');
}finally{await browser.close()}
