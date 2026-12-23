import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);
try {
 const p=await browser.newPage({viewport:{width:1250,height:888}});
 p.on('pageerror',e=>console.log(e.message));
 p.setDefaultTimeout(3000);
 await p.goto(fileUrl(path.resolve('文档/iMessage号码预览.html')));
 for(const name of ['浅色','深色']){
  await p.screenshot({path:'文档/iMessage号码-'+name+'.png'});
  console.log(await p.locator('.log,#contact,.rows').evaluateAll(els=>els.map(e=>[e.clientHeight,e.scrollHeight])));
  await p.locator('#mode').click();
 }
 for(const width of [390,320]){
  await p.setViewportSize({width,height:844});
  await p.locator('.who').click();
  assert(await p.locator('#contact').isVisible());
  await p.locator('.actions button').first().click();
  await p.locator('.top nav button').click();
  await p.locator('.search input').fill('1380000');
  await p.locator('.row').click();
  assert.equal(await p.locator('.who small').innerText(),'+86 138 0000 0621');
  assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
  await p.locator('.search input').evaluate(e=>{e.value='';e.dispatchEvent(new Event('input'))});
 }
} finally {await browser.close()}
