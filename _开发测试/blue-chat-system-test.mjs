import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);
try{
 const page=await browser.newPage({viewport:{width:430,height:1000},deviceScaleFactor:2});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(/^https?:/,r=>r.abort());await page.goto(fileUrl(path.resolve('index.html')));await page.waitForFunction(()=>typeof gySystemChatEdit==='function');await page.waitForTimeout(1200);
 await page.evaluate(()=>{myCharacters=[{id:'system-demo',name:'林',avatar:'',persona:'温和'}];groupChats=[];enableAnniversary=false;gyChatReplyMode='manual';chatListViewMode='list';globalChats={'system-demo':[{sender:'system',text:'今天是你和林认识的第 1 天',timestamp:Date.now()-10000},{sender:'me',text:'这条正常消息要保留',timestamp:Date.now()-5000,readBy:[]},{sender:'system',text:'第二条系统提示',timestamp:Date.now()}]};switchMainView('chat');switchChatSession('system-demo')});
 const notices=page.locator('.chat-system-msg > span');await notices.first().click();assert.equal(await page.locator('#chatContextMenu button').count(),2);
 await page.screenshot({path:'文档/正式蓝白聊天-系统文字菜单.png'});
 await page.getByRole('button',{name:'编辑系统提示',exact:true}).click();await page.locator('.gy-dialog-input').fill('取消测试');await page.locator('.gy-dialog-cancel').click();assert.equal(await notices.first().textContent(),'今天是你和林认识的第 1 天');
 await notices.first().click({button:'right'});await page.getByRole('button',{name:'编辑系统提示',exact:true}).click();await page.locator('.gy-dialog-input').fill('今天也是值得纪念的一天');await page.locator('.gy-dialog-ok').click();await page.waitForFunction(()=>globalChats['system-demo'][0].text==='今天也是值得纪念的一天');assert.equal(await page.locator('.chat-msg-row.me').count(),1);assert.equal(await notices.count(),2);
 await notices.last().click();await page.getByRole('button',{name:'删除系统提示',exact:true}).click();await page.locator('.gy-dialog-cancel').click();assert.equal(await notices.count(),2);
 // A touch held for half a second opens the same menu; a touch that moves cancels it.
 await notices.last().evaluate(e=>{const r=e.getBoundingClientRect();e.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[new Touch({identifier:1,target:e,pageX:r.x+10,pageY:r.y+10})]}));});await page.waitForTimeout(550);assert(await page.locator('#chatContextMenu').isVisible());
 await page.getByRole('button',{name:'删除系统提示',exact:true}).click();await page.locator('.gy-dialog-ok').click();await page.waitForFunction(()=>globalChats['system-demo'].length===2);assert.equal(await notices.count(),1);
 await page.evaluate(()=>flushPendingSave());
 const stored=await page.evaluate(async()=>{const d=await localforage.getItem('myTwitterAppData');return d.globalChats['system-demo']});assert.equal(stored.length,2);assert.equal(stored[0].text,'今天也是值得纪念的一天');assert.equal(stored[1].text,'这条正常消息要保留');
 await page.reload();await page.waitForFunction(()=>typeof globalChats!=='undefined'&&globalChats['system-demo']?.length===2);await page.evaluate(()=>{switchMainView('chat');switchChatSession('system-demo')});assert.equal(await notices.count(),1);assert.equal(await notices.first().textContent(),'今天也是值得纪念的一天');
 assert(await page.locator('#gyChatHead').isHidden());assert(await page.locator('#gyBlueChatHeader').isVisible());assert(await page.locator('#chatMoreBtn').isVisible());
 await page.screenshot({path:'文档/正式蓝白聊天-系统文字编辑后.png'});
 console.log('PASS: system menu via click/right-click/long press; edit/cancel; delete/cancel; normal messages preserved; stored and reloaded; exactly one visible mobile headbar.');assert.deepEqual(errors,[]);
}finally{await browser.close()}
