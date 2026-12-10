import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);
try{const page=await browser.newPage({viewport:{width:430,height:1050},deviceScaleFactor:2});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(fileUrl(path.resolve('文档/蓝白小功能预览.html')));await page.locator('#menuButton').click();assert(await page.locator('#miniSidebar').isVisible());await page.getByRole('button',{name:'关闭侧边栏'}).click();
await page.goto(fileUrl(path.resolve('文档/蓝白功能页预览.html')));await page.screenshot({path:'文档/蓝白小约定-手机预览.png'});
await page.locator('#sidebarButton').click();assert(await page.locator('#sidebar').isVisible());await page.getByRole('button',{name:'关闭侧边栏'}).click();
await page.locator('#newButton').click();await page.locator('#promiseText').fill('一起去看落日');await page.locator('#promiseTime').fill('18:30');await page.getByRole('button',{name:'约好了',exact:true}).click();assert.equal(await page.locator('#activeCount').textContent(),'3');assert(await page.locator('.promise').filter({hasText:'一起去看落日'}).isVisible());
await page.locator('.promise').filter({hasText:'一起去看落日'}).getByRole('button',{name:'TA 做到了',exact:true}).click();assert.equal(await page.locator('#activeCount').textContent(),'2');await page.locator('[data-tab=history]').click();assert(await page.locator('.promise').filter({hasText:'一起去看落日'}).isVisible());
await page.locator('#settingsButton').click();await page.screenshot({path:'文档/蓝白小约定-设置预览.png'});await page.locator('#chance').fill('35');await page.getByRole('button',{name:'完成',exact:true}).click();
await page.locator('[data-tab=active]').click();await page.locator('#askButton').click();assert.equal(await page.locator('#activeCount').textContent(),'3');await page.locator('#person').selectOption('三月');assert.equal(await page.locator('#activeCount').textContent(),'0');assert(await page.getByText('现在没有进行中的约定，定一个小约定吧。').isVisible());
await page.reload();await page.setViewportSize({width:1440,height:1050});await page.screenshot({path:'文档/蓝白小约定-桌面预览.png'});
for(const [width,height] of [[320,640],[360,800],[768,700],[700,360]]){await page.setViewportSize({width,height});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const h=await page.locator('header').boundingBox();await page.locator('.scroll-body').evaluate(e=>e.scrollTop=500);assert.deepEqual(await page.locator('header').boundingBox(),h)}
assert.deepEqual(errors,[]);console.log('PASS: mini sidebar, detail sidebar, create/check/history, settings, sample proposal, person filter/empty state, fixed header, four responsive sizes.');
}finally{await browser.close()}
