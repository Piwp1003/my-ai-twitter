import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);
try{
const page=await browser.newPage({viewport:{width:430,height:1050},deviceScaleFactor:2});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(fileUrl(path.resolve('文档/蓝白聊天预览.html')));
assert.equal(await page.locator('.chat-header,.search,.brand').count(),0);
await page.screenshot({path:'文档/蓝白聊天页-手机预览.png'});
await page.locator('#settings').click();assert(await page.locator('#chatTools').isVisible());await page.screenshot({path:'文档/蓝白聊天页-功能菜单预览.png'});
await page.locator('#chatSettings').click();await page.locator('#showTimes').uncheck();assert.equal(await page.locator('.meta:visible').count(),0);await page.getByRole('button',{name:'完成'}).click();
await page.locator('#stickerButton').click();assert(await page.locator('#stickerPicker').isVisible());assert(await page.locator('#chatTools').isHidden());await page.screenshot({path:'文档/蓝白聊天页-表情包预览.png'});
await page.locator('[data-sticker="抱抱"]').click();assert.equal(await page.locator('.sticker-bubble').count(),1);assert(await page.locator('#stickerPicker').isHidden());
await page.locator('#messageInput').fill('那我们一会儿见。');await page.locator('.send').click();assert.equal(await page.locator('.message.me').count(),5);
await page.locator('.back').click();assert(await page.locator('.contacts').isVisible());await page.screenshot({path:'文档/蓝白聊天页-消息列表预览.png'});
await page.locator('#sidebarButton').click();assert(await page.locator('#sidebar').isVisible());await page.screenshot({path:'文档/蓝白聊天页-侧边栏预览.png'});await page.locator('#closeSidebar').click();await page.locator('.contact').click();assert(await page.locator('.contacts').isHidden());
await page.reload();
await page.locator('.back').click();await page.locator('.contacts .mode-toggle').click();assert(await page.locator('.avatar-strip').isVisible());assert(await page.locator('.contacts').isHidden());
assert.equal(await page.locator('.chat .mode-toggle').count(),0);
const strip=await page.locator('.avatar-strip').boundingBox(),top=await page.locator('.chat-top').boundingBox();assert(strip.y+strip.height<=top.y+1);
await page.screenshot({path:'文档/蓝白聊天页-头像条预览.png'});
await page.locator('[data-person="三月"]').click();assert.equal(await page.locator('.current-name').textContent(),'三月');
await page.locator('[data-person="林"]').click();assert.equal(await page.locator('.message').count(),7);
await page.locator('.back').click();await page.locator('.contacts .mode-toggle').click();assert(await page.locator('.avatar-strip').isHidden());
// Populate enough messages to exercise scrolling, without changing the saved preview.
await page.evaluate(()=>{const area=document.querySelector('.messages');for(let i=0;i<25;i++)area.append(area.querySelector('.message').cloneNode(true));});
await page.locator('#settings').click();const header=await page.locator('.chat-top').boundingBox(),menu=await page.locator('#chatTools').boundingBox();
await page.locator('.messages').evaluate(e=>e.scrollTop=700);
assert.deepEqual(await page.locator('.chat-top').boundingBox(),header);assert.deepEqual(await page.locator('#chatTools').boundingBox(),menu);
await page.keyboard.press('Escape');
const area=await page.locator('.messages').boundingBox();await page.mouse.move(area.x+30,area.y+50);await page.waitForTimeout(1350);
assert(await page.locator('.messages').evaluate(e=>e.classList.contains('scrollbar-visible')));
await page.mouse.move(1,1);assert.equal(await page.locator('.messages').evaluate(e=>e.classList.contains('scrollbar-visible')),false);
for(const [width,height] of [[320,640],[360,800],[430,850],[768,700],[1440,1050],[700,360]]){
 await page.setViewportSize({width,height});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),'viewport '+width);
 const bounds=await page.locator('.chat').boundingBox();
 for(const selector of ['.chat-top','.composer','.messages']){const b=await page.locator(selector).boundingBox();assert(b.x>=bounds.x-1&&b.x+b.width<=bounds.x+bounds.width+1,selector+' at '+width)}
}
await page.reload();await page.setViewportSize({width:1440,height:1050});await page.screenshot({path:'文档/蓝白聊天页-桌面预览.png'});
await page.locator('.back').click();await page.locator('.contacts .mode-toggle').click();await page.screenshot({path:'文档/蓝白聊天页-头像条桌面预览.png'});
assert.deepEqual(errors,[]);
console.log('PASS: fixed header/menu while scrolling, delayed scrollbar reveal/hide, avatar/list toggle and selection, six responsive sizes, send/stickers/sidebar.');
}finally{await browser.close()}
