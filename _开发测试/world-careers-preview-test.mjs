import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
const browser=await launchBrowser(chromium);
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(4500);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(fileUrl(path.resolve('文档/世界多职业创作-预览.html')));
 const shot=async name=>page.screenshot({path:'文档/世界职业-'+name+'.png'});
 const click=t=>page.getByText(t,{exact:true}).click();
 await shot('画师');
 await page.locator('#art').click();
 await page.locator('dialog svg').waitFor();
 await click('关闭大图');
 await page.locator('#art svg').waitFor();
 await click('音乐人');
 await page.locator('.play').click();
 await page.waitForFunction(()=>document.querySelector('#pos').textContent==='00:01');
 await shot('音乐人');
 await page.locator('.play').click();
 assert.equal(await page.locator('.play').getAttribute('aria-label'),'播放');
 await page.locator('.play').click();
 await click('独立游戏制作人');
 assert.equal(await page.evaluate(()=>ctx===null),true);
 await shot('游戏');
 await click('提示');
 await page.getByText(/试试第/).waitFor();
 for(const i of [0,4,5,7])await page.locator('.grid button').nth(i).click();
 await page.getByText(/平安靠岸/).waitFor();
 await click('重新开始');
 assert.match(await page.locator('#status').innerText(),/^0 步/);
 await page.setViewportSize({width:320,height:690});
 for(const btn of await page.locator('nav button').all()){
    await btn.click();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 assert.deepEqual(errors,[]);
 console.log('PASS illustration zoom, audio playback/pause/resume, game hint/win/reset, 320px layout');
}finally{await browser.close()}
