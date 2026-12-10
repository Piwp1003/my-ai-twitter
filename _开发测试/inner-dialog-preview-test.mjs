import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);
try{
 const page=await browser.newPage({viewport:{width:430,height:1000},deviceScaleFactor:2});
 const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
 await page.goto(fileUrl(path.resolve('文档/蓝白心声与弹窗预览.html'))+'#promise');
 assert.equal(await page.locator('.page-heading [aria-label="关闭功能页"]').count(),0);
 await page.getByRole('button',{name:'小约定，返回小功能选择页面',exact:true}).click();
 await page.waitForURL('**#hub');assert.equal(await page.locator('.feature-row').count(),3);
 await page.locator('[data-route=inner]').click();await page.waitForURL('**#inner');
 await page.locator('#person').selectOption('march');assert(await page.getByText('刚刚看到一家新开的店，想找个理由约你周末一起去。',{exact:true}).isVisible());
 await page.locator('#person').selectOption('lin');
 await page.getByRole('button',{name:'查看全部',exact:true}).click();assert(await page.locator('.record').filter({hasText:'不知道你有没有好好吃晚饭。等你空下来再问吧。'}).isVisible());
 await page.getByRole('button',{name:'收起',exact:true}).click();
 for(const width of [320,360,430,768,1440]){
  await page.setViewportSize({width,height:1000});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert(await page.locator('.page-body').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 }
 await page.setViewportSize({width:430,height:1120});
 await page.screenshot({path:'文档/蓝白心声-手机预览.png'});
 await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:'文档/蓝白心声-桌面预览.png'});
 await page.setViewportSize({width:430,height:1000});
 await page.getByRole('button',{name:'功能设置',exact:true}).click();assert(await page.locator('#modal').evaluate(e=>e.open));await page.keyboard.press('Escape');assert(!(await page.locator('#modal').evaluate(e=>e.open)));
 await page.getByRole('button',{name:'TA 的心声，返回小功能选择页面',exact:true}).click();await page.waitForURL('**#hub');
 await page.locator('[data-route=chat]').click();await page.waitForURL('**#chat');
 await page.getByRole('button',{name:'查看当前状态',exact:true}).first().click();assert.equal(await page.locator('#dialogTitle').textContent(),'当前状态');
 await page.screenshot({path:'文档/蓝白当前状态-弹窗预览.png'});
 await page.getByRole('button',{name:'查看今日日程 展开',exact:true}).click();assert(await page.locator('#schedule').isVisible());
 for(const width of [320,360,430,768,1440]){
  await page.setViewportSize({width,height:800});const box=await page.locator('#modal').boundingBox();assert(box.x>=0&&box.x+box.width<=width+1);assert(box.y>=0&&box.y+box.height<=800+1);assert(await page.locator('.modal-body').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 }
 await page.getByRole('button',{name:'查看完整心声与状态',exact:true}).click();await page.waitForURL('**#inner');assert(!(await page.locator('#modal').evaluate(e=>e.open)));
 await page.goto(fileUrl(path.resolve('文档/蓝白心声与弹窗预览.html'))+'#promise');await page.setViewportSize({width:430,height:1000});
 await page.screenshot({path:'文档/蓝白功能页-返回导航预览.png'});
 for(const action of ['new','confirm','input','api']){
  await page.locator('[data-action='+action+']').first().click();assert(await page.locator('#modal').evaluate(e=>e.open));assert.equal(await page.locator('#modal').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');
  if(action==='confirm')await page.screenshot({path:'文档/蓝白统一弹窗-确认预览.png'});
  if(action==='api'){await page.locator('#modal select').selectOption({label:'向量记忆 / 角色资料库 API'});await page.screenshot({path:'文档/蓝白统一弹窗-选择预览.png'});}
  await page.getByRole('button',{name:'关闭弹窗',exact:true}).click();
 }
 assert.deepEqual(errors,[]);assert.equal(requests.length,0);console.log('PASS: feature-name return; page has no close; character/history preview; unified dialogs and Escape; chat avatar→status→schedule→full page; five widths with no overflow; no network or JS errors.');
}finally{await browser.close()}
