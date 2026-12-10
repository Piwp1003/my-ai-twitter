import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);
try {
 const page=await browser.newPage({viewport:{width:430,height:1100},deviceScaleFactor:2});
 await page.route(/^https?:/,r=>r.abort());
 await page.goto(fileUrl(path.resolve('index.html')));
 await page.waitForTimeout(2200);
 await page.evaluate(()=>switchMainView('settings'));
 await page.waitForTimeout(500); await page.evaluate(()=>{window.scrollTo(0,0); document.querySelector('.main-content').scrollTop=0;});
 console.log('Entries:',await page.locator('#setIndex button:visible').count());
 console.log(await page.evaluate(()=>[...document.querySelectorAll('body > div')].filter(x=>getComputedStyle(x).position==='fixed'&&getComputedStyle(x).display!=='none').map(x=>({id:x.id,cls:x.className,text:x.innerText.slice(0,60)}))));
 await page.screenshot({path:'文档/蓝白设置页-手机预览.png',fullPage:false});
 await page.locator('#setIndex button').filter({hasText:'API 与模型'}).click();
 assert(await page.locator('#setPanel-api').isVisible());
 await page.screenshot({path:'文档/蓝白设置页-API内页预览.png'});
 await page.evaluate(()=>settingsBack());
 assert(await page.locator('#setIndex').isVisible());
 for(const key of ['api','gen','interaction','auto','alive','appearance','notify','data']) {
  await page.evaluate(k=>openSettingsPanel(k),key);
  assert(await page.locator('#setPanel-'+key).isVisible(),key);
  await page.locator('#view-settings .back-btn').click();
  assert(await page.locator('#setIndex').isVisible());
 }
 assert.equal(await page.locator('#setIndex .set-entry-ico:not(:has(svg))').count(),0);
 console.log('PASS: eight setting panels open and return; all navigation icons use SVG.');
 await page.setViewportSize({width:1440,height:1080});
 await page.screenshot({path:'文档/蓝白设置页-桌面预览.png'});
}finally{await browser.close();}

