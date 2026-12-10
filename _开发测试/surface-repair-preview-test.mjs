import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';import fs from 'node:fs';import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium),errors=[],proof={version:374,fixes:{},previews:[],errors};
try{
 const p=await browser.newPage({viewport:{width:1440,height:1000}});p.on('pageerror',e=>errors.push(e.message));await p.route(/^https?:/,r=>r.abort());await p.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));
 await p.goto(fileUrl(path.resolve('index.html')));await p.waitForFunction(()=>window.__gyPlayReady&&window.GYForum&&window.gyLifeSpaceOpen);
 await p.evaluate(()=>{myCharacters.push({id:'repair-role',name:'回归角色',avatar:'测'});currentChatSessionId='repair-role';setAutoFeature('helpPop',false,true);GYX.set('gyxBrief',false)});
 for(const [fn,id]of [['fbOpenSettings','fbSetModal'],['fbOpenWatchers','fbWatchersModal'],['fbOpenLibrary','fbLibModal']]){
  await p.evaluate(()=>gyLifeSpaceOpen('together','movie','repair-role'));await p.waitForTimeout(250);await p.evaluate(fn=>window[fn](),fn);await p.waitForTimeout(250);
  const hit=await p.evaluate(id=>{const el=document.getElementById(id),r=el.getBoundingClientRect(),x=Math.min(innerWidth-10,r.x+r.width/2),y=Math.min(innerHeight-10,r.y+Math.min(r.height/2,250));return {z:+getComputedStyle(el).zIndex,parentZ:+getComputedStyle(document.getElementById('gyLifeSpaces')).zIndex,hit:el.contains(document.elementFromPoint(x,y))}},id);
  assert(hit.hit,fn+' hit testing');assert(hit.z>hit.parentZ);await p.evaluate(id=>fbCloseModal(id),id);
 }
 await p.evaluate(()=>fbToggleChat());await p.waitForTimeout(180);assert(await p.locator('#fbChat').isVisible());assert(await p.locator('#fbChatInput').evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}));
 await p.evaluate(()=>switchMainView('home'));assert.equal(await p.locator('#gyLifeSpaces').count(),0);assert(!(await p.locator('#fbChat').isVisible()));
 // A second merged feature, programmatic navigation, and a small confirmation dialog.
 await p.evaluate(()=>gyLifeSpaceOpen('together','listen','repair-role'));await p.waitForTimeout(300);assert(await p.locator('#gyLifeSpaces #gyWm').isVisible());
 await p.evaluate(()=>{const d=document.createElement('div');d.id='repairConfirm';d.className='modal-overlay';d.style.cssText='position:fixed;inset:0;display:flex;background:white;z-index:1000';d.innerHTML='<button id="repairConfirmButton">确认</button>';document.body.append(d)});await p.waitForTimeout(200);
 assert(await p.evaluate(()=>document.getElementById('repairConfirm').contains(document.elementFromPoint(900,400))));await p.locator('#repairConfirmButton').click();await p.evaluate(()=>document.getElementById('repairConfirm').remove());
 await p.evaluate(()=>switchMainView('settings'));assert.equal(await p.locator('#gyLifeSpaces').count(),0);proof.fixes.media={settings:true,watchers:true,library:true,chat:true,smallDialog:true,listenNavigation:true};
 await p.evaluate(()=>openSettingsPanel('gen'));await p.locator('#setPanel-gen [data-gsu-tab="interaction"]').click();
 const expected=['charInteractMaxInput','npcProbInput','npcMaxCountInput','gyCpOne','gyCpAt','gyCpGroupTalk','allowActionTags','humanFeelEnabled','quietHoursEnabled'];
 for(const id of expected){assert(await p.locator(`#setPanel-gen>[data-gsu-pane="interaction"] #${id}`).isVisible(),id);assert.equal(await p.locator('#'+id).count(),1)}
 await p.locator('#charInteractMaxInput').fill('7');await p.locator('#setPanel-gen>[data-gsu-pane="interaction"] .gsu-save').click();
 await p.evaluate(()=>openSettingsPanel('appearance'));await p.evaluate(()=>openSettingsPanel('gen'));await p.locator('#setPanel-gen [data-gsu-tab="interaction"]').click();assert.equal(await p.locator('#charInteractMaxInput').inputValue(),'7');
 for(const [name,id]of [['call','gyCpArtPost'],['advanced','samplerTemperature'],['reply','limitChat']]){await p.locator(`#setPanel-gen [data-gsu-tab="${name}"]`).click();assert(await p.locator(`#setPanel-gen>[data-gsu-pane="${name}"] #${id}`).isVisible())}
 proof.fixes.interaction={restored:expected,splitTabs:true,savedOnReopen:true};
 await p.evaluate(()=>{anonPosts=[{id:'repair-thread',anonName:'楼主昵称',anonId:'P1',charId:'repair-role',timestamp:Date.now(),text:'匿名主题',stats:{likes:0},replies:[{id:'repair-r1',anonName:'一级昵称',text:'一级正文',timestamp:Date.now()},{id:'repair-r2',anonName:'嵌套昵称',text:'嵌套正文',replyTo:'一级昵称',timestamp:Date.now()}]}];GYConfirmed.open('forum');GYForum.read('repair-thread')});
 await p.waitForTimeout(250);const colors=await p.locator('#gylDialog .anon-reply-name,#gylDialog .anon-reply-text').evaluateAll(es=>es.map(e=>({text:e.textContent,color:getComputedStyle(e).color})));
 assert.equal(colors.length,4);for(const c of colors){const rgb=c.color.match(/\d+/g).map(Number);assert(Math.max(...rgb)<120,c.text+' should be dark')}
 assert.equal(await p.locator('#gylDialog .anon-reply-name').first().textContent(),'一级昵称');proof.fixes.anonymous={nestedContrast:colors,anonymousNamesPreserved:true};await p.screenshot({path:'文档/页面修复-匿名回复.png'});
 await p.evaluate(()=>document.getElementById('gylDialog').close());
 await p.reload();await p.waitForFunction(()=>window.__gyPlayReady);await p.evaluate(()=>{switchMainView('settings');openSettingsPanel('gen')});await p.locator('#setPanel-gen [data-gsu-tab="interaction"]').click();assert.equal(await p.locator('#charInteractMaxInput').inputValue(),'7');proof.fixes.interaction.savedOnReload=true;
 const preview=await browser.newPage({viewport:{width:1440,height:1000}});preview.on('pageerror',e=>errors.push(e.message));await preview.goto(fileUrl(path.resolve('文档/页面与浮窗新版预览.html')));
 const keys=['progress','post','profile','notifications','characters','more','inject','appearance','cloud','movie','coach','conversation','forum'];
 for(const viewport of [{width:1440,height:1000},{width:390,height:844},{width:320,height:568}]){
  await preview.setViewportSize(viewport);
  for(const k of keys){await preview.goto(fileUrl(path.resolve('文档/页面与浮窗新版预览.html'))+'#'+k);await preview.waitForTimeout(45);
   assert(await preview.locator('#app h1').isVisible());assert(await preview.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+viewport.width+' '+k);
   const tabNames=await preview.locator('#app .tabs button').allTextContents();for(const t of tabNames){await preview.locator('#app .tabs button').filter({hasText:t}).click();assert(await preview.locator('.content').isVisible());assert(await preview.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'tab overflow '+k+' '+t)}
   if(viewport.width!==320){await preview.evaluate(()=>dispatchEvent(new HashChangeEvent('hashchange')));await preview.screenshot({path:`文档/页面新版-${k}-${viewport.width}.png`,fullPage:true})}
   proof.previews.push({page:k,width:viewport.width,tabs:tabNames});
  }
 }
 await preview.goto(fileUrl(path.resolve('文档/页面与浮窗新版预览.html'))+'#progress');await preview.locator('[data-act="background"]').click();assert(await preview.locator('#toast').isVisible());await preview.locator('.generation [data-act="minimize"]').click();assert(await preview.locator('.generation').evaluate(e=>e.classList.contains('compact')));await preview.locator('.generation [data-act="minimize"]').click();await preview.locator('.generation [data-act="progress-detail"]').click();assert(await preview.locator('#dialog').isVisible());await preview.locator('[data-act="stop-dialog"]').click();assert((await preview.locator('.generation').textContent()).includes('停止'));
 await preview.goto(fileUrl(path.resolve('文档/页面与浮窗新版预览.html'))+'#movie');await preview.locator('[data-act="movie-settings"]').click();await preview.locator('#dialog input[type="number"]').first().fill('8');await preview.locator('#dialog [data-act="saved"]').click();assert(!(await preview.locator('#dialog').isVisible()));await preview.locator('.chat-input input').fill('想看小森林');await preview.locator('[data-act="movie-chat"]').click();assert((await preview.locator('.chat-note').textContent()).includes('想看小森林'));
 await preview.goto(fileUrl(path.resolve('文档/页面与浮窗新版预览.html'))+'#forum');await preview.locator('[data-act="reply"]').first().click();await preview.locator('#dialog textarea').fill('已试用新的回复界面');await preview.locator('#dialog form button[type="submit"]').click();assert((await preview.locator('#newReplies').textContent()).includes('已试用新的回复界面'));
 proof.interactions={backgroundClickable:true,collapseExpandStop:true,movieDialogAndChat:true,anonymousReply:true};assert.deepEqual(errors,[]);fs.writeFileSync('文档/页面修复与新版预览-验收.json',JSON.stringify(proof,null,2));console.log(JSON.stringify({fixes:proof.fixes,previewChecks:proof.previews.length,errors}));
}finally{await browser.close()}
