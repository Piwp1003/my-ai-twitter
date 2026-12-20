import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
const browser=await launchBrowser(chromium);
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(5000);
 await page.route(/^https?:/,r=>r.abort());
 await page.goto(fileUrl(path.resolve('index.html')));
 await page.waitForFunction(()=>window.__guyuBooted===true);
 await page.evaluate(()=>{
   myCharacters.push({id:'r1',name:'小壹',persona:'小说家'},{id:'r2',name:'小林'});
   globalNovels.push({id:'old',title:'旧故事',chapters:[{timestamp:1,id:'old1',content:'不公开的原文'}]});
   window.getApiMain=()=>({key:'fixture'});
   window.calls=0;
   window.callChatCompletionAPI=async()=>({choices:[{message:{content:'凌晨四点的海\n'+(++window.calls===1?'海边的邮局每天只开门十分钟。':'第二天，灯亮了。')+(window.calls===1?'\n\n小满每晚都提前五分钟到。她说这样能听见邮筒里信封翻身的声音。\n\n值夜班的老人从没拆穿她。他把那盏玻璃灯往窗边挪了挪，低头给今天最后一封信盖戳。\n\n收件人那一栏，工工整整地写着他的名字。':'\n\n老人把信摊在柜台上，用四枚贝壳压住了信纸的角。\n\n“你小时候，”他问小满，“有没有给十年后的自己写过信？”\n\n小满点点头。那封信寄出去的第二天，海边就发了大水。她一直以为，连同那间旧邮局，它早就沉在了海底。')}}]});
 });
 const entry=page.locator('#miniFeatureList [data-feature="gyWorldJournal"]');
 const dialog=page.locator('#gyWorldJournalDialog');
 async function open(){await page.evaluate(()=>switchMainView('miniHub'));await entry.click();await dialog.waitFor({state:'visible'})}
 await open();
 await dialog.getByText('创作',{exact:true}).click();
 assert.equal(await dialog.locator('.event').count(),0);
 await dialog.locator('[data-write]').click();
 await dialog.locator('.reading').waitFor();
 assert.match(await dialog.locator('.reading').innerText(),/海边的邮局/);
 await dialog.locator('[data-write]').click();
 await dialog.getByText('上一章',{exact:true}).waitFor();
 assert.match(await dialog.locator('.reading').innerText(),/第二天/);
 await dialog.locator('.event').click();
 assert.match(await dialog.locator('.reading').innerText(),/海边的邮局/);
 await dialog.locator('header button').click();
 assert.equal(await dialog.locator('.event').count(),2);
 await dialog.locator('select#mode').selectOption('role:r2');
 assert.equal(await dialog.locator('.event').count(),0);
 await dialog.locator('select#mode').selectOption('owner');
 assert.equal(await dialog.locator('.event').count(),3);
 await dialog.locator('.event').last().click();
 assert.equal(await dialog.locator('.reading').innerText(),'不公开的原文');
 assert.equal(await page.evaluate(()=>calls),2);
 await page.reload();
 await page.waitForFunction(()=>window.__guyuBooted===true);
 await open();
 assert.equal(await dialog.locator('.event').count(),2);
 await dialog.locator('.event').first().click();
 assert.match(await dialog.locator('.reading').innerText(),/第二天/);
 await page.screenshot({path:'文档/世界正文-实装测试.png'});
 await dialog.locator('header button').click();
 await dialog.getByText('创作',{exact:true}).click();
 await page.screenshot({path:'文档/世界创作-实装测试.png'});
 console.log('PASS author, chapter body, continue, private archive, role isolation and reload');
}finally{await browser.close()}

