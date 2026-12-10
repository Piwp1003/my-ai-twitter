import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);
try{
 const page=await browser.newPage({viewport:{width:430,height:1050},deviceScaleFactor:2});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.dismiss());
 await page.route(/^https?:/,r=>r.abort());await page.goto(fileUrl(path.resolve('index.html')));
 await page.waitForFunction(()=>typeof gyBlueChatSync==='function');await page.waitForTimeout(1000);
 await page.evaluate(()=>{
  myCharacters=[{id:'blue-lin',name:'林',persona:'温和自然',avatar:'',greetings:[]},{id:'blue-march',name:'三月',persona:'开朗',avatar:'',greetings:[]}];
  groupChats=[{id:'g_blue',name:'一起散步',members:['blue-lin','blue-march']}];
  const t=Date.now()-360000;globalChats={'blue-lin':[
   {sender:'me',text:'终于忙完了，今天有点累。',timestamp:t,readBy:['blue-lin']},
   {sender:'blue-lin',text:'辛苦啦。先坐一会儿，喝口水。',timestamp:t+30000,readBy:['me']},
   {sender:'blue-lin',text:'不用急着说什么，我陪你待一会儿。',timestamp:t+60000,readBy:['me']},
   {sender:'me',text:'有你在就好多了。',timestamp:t+90000,readBy:['blue-lin']},
   {sender:'blue-lin',text:'等会儿想不想出去走走？\n就去你喜欢的那条小路，慢慢走，不赶时间。',timestamp:t+120000,readBy:['me']},
   {sender:'me',text:'好呀，等我换件衣服。',timestamp:t+150000,readBy:['blue-lin']},
   {sender:'blue-lin',text:'那就说好了，我等你。',timestamp:t+180000,readBy:['me']}],g_blue:[{sender:'blue-march',text:'走吧！',timestamp:t,readBy:['me']} ]};
  gyChatReplyMode='manual';chatListViewMode='list';chatListShowingList=true;switchMainView('chat');renderChatCharList();
 });
 await page.locator('#gyBlueMessagesTitle').click();assert(!await page.locator('#mobileDrawer').evaluate(e=>e.classList.contains('open')));await page.evaluate(()=>closeDrawer());
 await page.screenshot({path:'文档/正式蓝白聊天-消息列表.png'});
 await page.locator('.chat-list-row[onclick*="blue-lin"]').click();assert(await page.locator('#chatInputArea').isVisible());
 assert(await page.locator('#chatListViewToggleBtn').isHidden());assert.equal(await page.locator('#gyBlueChatName').textContent(),'林');
 await page.locator('#chatMessagesArea').evaluate(e=>e.scrollTop=0);assert(await page.locator('#gyChatHead').isHidden());
 await page.screenshot({path:'文档/正式蓝白聊天-手机.png'});
 await page.locator('#chatMoreBtn').click();assert(await page.locator('#chatMoreMenu').isVisible());
 const head=await page.locator('#gyBlueChatHeader').boundingBox(),menu=await page.locator('#chatMoreMenu').boundingBox();
 await page.locator('#chatMessagesArea').evaluate(e=>{for(let i=0;i<20;i++)e.append(e.querySelector('.chat-msg-row').cloneNode(true));e.scrollTop=0});
 assert.deepEqual(await page.locator('#gyBlueChatHeader').boundingBox(),head);assert.deepEqual(await page.locator('#chatMoreMenu').boundingBox(),menu);
 await page.keyboard.press('Escape');assert(await page.locator('#chatMoreMenu').isHidden());
 const area=await page.locator('#chatMessagesArea').boundingBox();await page.mouse.move(area.x+25,area.y+70);await page.waitForTimeout(1350);assert(await page.locator('#chatMessagesArea').evaluate(e=>e.classList.contains('gy-scroll-visible')));await page.mouse.move(1,1);assert.equal(await page.locator('#chatMessagesArea').evaluate(e=>e.classList.contains('gy-scroll-visible')),false);
 await page.locator('#gyBlueChatStickers').click();assert(await page.locator('#emoticonPickerModal').isVisible());await page.evaluate(()=>closeModal('emoticonPickerModal'));
 await page.locator('#chatInput').fill('测试发送');await page.locator('#chatSendBtn').click();assert.equal(await page.evaluate(()=>globalChats['blue-lin'].at(-1).text),'测试发送');
 await page.locator('#gyBlueChatBack').click();assert(await page.locator('#chatListVertical').isVisible());
 await page.locator('#chatListViewToggleBtn').click();assert(await page.locator('#chatCharRow').isVisible());assert(await page.locator('#chatInputArea').isVisible());
 const strip=await page.locator('#chatCharRow').boundingBox(),h=await page.locator('#gyBlueChatHeader').boundingBox();assert(strip.y+strip.height<=h.y+1);
 await page.screenshot({path:'文档/正式蓝白聊天-头像条.png'});
 await page.locator('.chat-char-item[onclick*="g_blue"]').click();assert.equal(await page.locator('#gyBlueChatName').textContent(),'一起散步');
 await page.evaluate(()=>switchChatSession('blue-lin'));
 for(const [width,height] of [[320,640],[360,800],[430,850],[768,700],[1440,1050],[700,360]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(100);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);
  const bounds=await page.locator('#view-chat').boundingBox();for(const selector of ['#gyBlueChatHeader','#chatInputArea','#chatMessagesArea']){const b=await page.locator(selector).boundingBox();assert(b.x>=bounds.x-1&&b.x+b.width<=bounds.x+bounds.width+1,selector+' '+width)}
 }
 await page.evaluate(()=>{document.querySelector('#chatMessagesArea .chat-bubble').textContent='VeryLongMessage'.repeat(100)});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.evaluate(()=>renderChatMessages());
 await page.setViewportSize({width:1440,height:1050});await page.screenshot({path:'文档/正式蓝白聊天-桌面.png'});
 await page.evaluate(()=>switchMainView('home'));await page.waitForTimeout(50);assert.equal(await page.evaluate(()=>document.body.classList.contains('gy-blue-chat-active')),false);
 console.log('PASS: real contact list, drawer, conversation, fixed menu, original sticker picker, manual send, avatar mode/input restore, group selection, six responsive sizes and leave-chat cleanup.');console.log('Page errors:',errors);
}finally{await browser.close()}
