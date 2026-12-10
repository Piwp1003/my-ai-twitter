import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);
try {
 const page=await browser.newPage({viewport:{width:430,height:1150},deviceScaleFactor:2});
 await page.route(/^https?:/,r=>r.abort());
 await page.goto(fileUrl(path.resolve('index.html')));
 await page.waitForFunction(()=>typeof gyxRadioOpen==='function');
 await page.waitForTimeout(800);
 await page.evaluate(()=>{gyxRadioData().cfg.auto=false;gyxRadioOpen()});
 await page.locator('#gyxRdOv .rd-empty').waitFor();
 await page.screenshot({path:'文档/蓝白电台-空状态预览.png'});
 // Temporary demo content exists only in this isolated test browser.
 await page.evaluate(()=>{
  myCharacters.push({id:'radio-demo',name:'林',persona:'温和、自然'});
  const d=gyxRadioData(); d.cfg.who='radio-demo';d.cfg.auto=false;
  d.eps=[{id:'radio-demo-01',cid:'radio-demo',title:'把今天，慢慢说给你听',at:new Date('2026-12-02T22:30:00+08:00').getTime(),segs:[{t:'open',s:'晚上好，今天也辛苦了。把手边的事情放一放，这段时间，我们一起慢下来。'},{t:'talk',s:'有时候，一天里最好的片刻，只是终于能坐下来，和你说一句：今天过得怎么样？'},{t:'song',s:'接下来这首歌，送给今天认真生活的你。',song:'夜空中最亮的星'}]},{id:'radio-demo-02',cid:'radio-demo',title:'留一盏灯，等你说晚安',at:new Date('2026-12-01T22:30:00+08:00').getTime(),segs:[{t:'talk',s:'晚安，明天见。'}]}];
  gyxRadioOpen();
 });
 await page.locator('#gyxRdOv .rd-seg').first().waitFor();
 assert.equal(await page.locator('#gyxRdOv .rd-seg').count(),3);
 await page.screenshot({path:'文档/蓝白电台-手机预览.png'});
 await page.locator('#gyxRdOv input[type=time]').fill('23:00');
 await page.locator('#gyxRdOv input[type=time]').dispatchEvent('change');
 assert.equal(await page.evaluate(()=>gyxRadioData().cfg.at),'23:00');
 console.log(await page.locator('#gyxRdOv input[type=checkbox]').evaluate(e=>({html:e.parentElement.outerHTML,css:getComputedStyle(e).cssText,rect:e.getBoundingClientRect().toJSON(),parent:e.parentElement.getBoundingClientRect().toJSON()}))); await page.locator('#gyxRdOv input[type=checkbox]').evaluate(e=>e.click());
 assert.equal(await page.evaluate(()=>gyxRadioData().cfg.auto),true);
 await page.locator('#gyxRdOv input[type=checkbox]').evaluate(e=>e.click());
 await page.setViewportSize({width:1440,height:1150});
 await page.screenshot({path:'文档/蓝白电台-桌面预览.png'});
 await page.locator('#gyxRdOv .gyx-x').click();
 assert.equal(await page.locator('#gyxRdOv:visible').count(),0);
 console.log('PASS: empty state, sample episode, schedule time, auto toggle, close; screenshots saved. Audio/API not called.');
}finally{await browser.close()}
