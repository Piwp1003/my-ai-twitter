import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const browser=await launchBrowser(chromium);
try{
 const page=await browser.newPage({viewport:{width:1060,height:820}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(3800);
 await page.goto(fileUrl(process.cwd()+'/文档/谷雨分享与聊天预览.html'));
 await page.waitForSelector('#save:enabled');
 await page.screenshot({path:'文档/微信原页分享.png'});await page.locator('nav button').first().click();await page.waitForSelector('#save:enabled');
 await page.screenshot({path:'文档/谷雨聊天分享.png'});
 await page.click('.quote');await page.click('.below button:last-child');await page.click('.above');
 await page.click('#multi');await page.click('#r1');await page.check('#quotes');await page.check('#anon');
 assert.ok(await page.evaluate(()=>!plain.includes('宿弥')&&!plain.includes('记得拍照')&&!plain.includes('烤盘边上')));
 const [d]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);assert.equal(d.suggestedFilename(),'谷雨-聊天.png');
 await page.evaluate(()=>{navigator.share=async data=>window.mock=data;navigator.canShare=()=>true});
 await page.click('#share');await page.waitForFunction(()=>window.mock?.files[0].size>8000);
 for(const width of [1060,375,320]){
  await page.setViewportSize({width,height:810});
  for(let i=0;i<6;i++){
    await page.locator('nav button').nth(i).click();
    await page.locator('.note').first().click();await page.click('dialog button');
    if(width===1060) console.log(i,await page.evaluate(()=>[$('.log').clientHeight,$('.log').scrollHeight,$('.paper').scrollHeight,document.body.scrollHeight]));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.click('#multi');await page.click('#r0');await page.click('.foot .primary');
    await page.waitForSelector('#save:enabled');assert.ok(await page.locator('#card').isVisible());
    if(width<880)await page.click('#back');
  }
 }
 await page.setViewportSize({width:1080,height:740});
 await page.evaluate(()=>{
   const scenes=[1,2,3]; const grid=document.createElement('section');
   grid.style='padding:18px 12px;display:flex;gap:12px';
   for(const n of scenes){
     init(n);
     const box=document.createElement('section');
     box.style='width:344px;min-width:0';
     box.innerHTML='<div style="margin:0 0 8px 9px;font-weight:bold">'+data[n][0]+'</div>';
     box.append(document.querySelector('.phone').cloneNode(true));grid.append(box);
   }
   document.body.replaceChildren(grid);
 });
 await page.screenshot({path:'文档/谷雨三款软件预览.png'});
 assert.deepEqual(errors,[]);console.log('PASS');
}finally{await browser.close()}