import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);
try {
 const page=await browser.newPage({viewport:{width:430,height:1150},deviceScaleFactor:2});
 await page.route(/^https?:/,r=>r.abort());
 await page.goto(fileUrl(path.resolve('index.html')));
 await page.locator('#gyBillPreview').waitFor({state:'attached'});
 await page.evaluate(()=>switchMainView('realLedger'));
 await page.waitForTimeout(500);
 // Sample records live only in this isolated browser profile.
 await page.evaluate(async()=>{
  await new Promise((resolve,reject)=>{const q=indexedDB.open('gyRealLedger',1);q.onupgradeneeded=()=>q.result.createObjectStore('bills',{keyPath:['platform','id']});q.onerror=()=>reject(q.error);q.onsuccess=()=>{const db=q.result,tx=db.transaction('bills','readwrite');
   const records=[['支付宝','demo01','2026-12-02 12:30:00','支出',2860,'午间便当','餐饮美食'],['微信支付','demo02','2026-12-02 08:45:00','支出',1800,'街角咖啡','餐饮美食'],['支付宝','demo03','2026-12-01 18:20:00','支出',6800,'日常采购','生活日用'],['微信支付','demo04','2026-12-01 09:00:00','收入',300000,'本月工资','工资收入']];
   for(const [platform,id,time,kind,cents,merchant,category] of records)tx.objectStore('bills').put({platform,id,time,kind,cents,merchant,category});
   tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error);
  }});
  document.querySelector('#gyBillPreview [data-date]').value='2026-12-02';
  window.dispatchEvent(new Event('gy-real-ledger-change'));
 });
 await page.waitForFunction(()=>document.querySelectorAll('#gyBillPreview [data-rows] button').length===4);
 await page.evaluate(()=>{window.scrollTo(0,0);document.querySelector('.main-content').scrollTop=0});
 await page.screenshot({path:'文档/蓝白现实账本-手机预览.png'});
 await page.locator('#gyBillPreview [data-rows] button').first().click();
 assert(await page.locator('#gyBillPreview dialog').isVisible());
 await page.locator('#gyBillPreview dialog button').click();
 await page.locator('#gyBillPreview .gy-ledger-option summary').first().click();
 assert(await page.locator('#gyBillPreview input[type=file]').isVisible());
 await page.locator('#gyBillPreview .gy-ledger-option summary').first().click();
 await page.locator('#gyBillPreview [data-platform]').selectOption('支付宝');
 assert.equal(await page.locator('#gyBillPreview [data-rows] button').count(),2);
 await page.locator('#gyBillPreview [data-platform]').selectOption('');
 await page.setViewportSize({width:1440,height:1080});
 await page.screenshot({path:'文档/蓝白现实账本-桌面预览.png'});
 await page.getByRole('button',{name:'‹ 小功能',exact:true}).click();
 assert(await page.locator('#gyBillPreview').isHidden());
 console.log('PASS: sample report, transaction receipt, import expansion, platform filter, return navigation; screenshots saved.');
} finally {await browser.close()}
