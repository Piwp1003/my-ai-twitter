import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
const browser=await launchBrowser(chromium);
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(6000);
 await page.route(/^https?:/,r=>r.abort());
 await page.goto(fileUrl(path.resolve('index.html')));
 await page.waitForFunction(()=>window.__guyuBooted);
 await page.evaluate(()=>{
    myCharacters.push({id:'a',name:'小壹',workDays:[1,2,3].map(i=>({id:'s'+i,owner:'a',job:'咖啡师',title:'第 '+i+' 天',story:'店里来了新客人',result:'特调',at:Date.now()-86400000*i,day:'2026-12-'+i}))},{id:'b',name:'小林'});
    window.getApiMain=()=>({key:'fixture'});
    window.calls=[];
    window.callChatCompletionAPI=async(_,ms)=>{
       calls.push(JSON.parse(ms[1].content));
       return {choices:[{message:{content:JSON.stringify({title:'开张第一天',story:'今天在窗边摆好了第一张桌子。',result:'今日特调'})}}]};
    };
    gyOpenSerial();
 });
 const d=page.locator('#gyWorldJournalDialog'),mode=v=>d.locator('#mode').selectOption(v);
 await d.getByText('生活',{exact:true}).click();await mode('role:a');
 await d.locator('[data-daily]').check();
 async function change(action,job,place){
    await d.locator('summary').filter({hasText:'职业生涯'}).click();
    await d.getByLabel('职业变动').selectOption({label:action});
    if(job)await d.getByLabel('新职业').fill(job);
    if(place)await d.getByLabel('工作地点').fill(place);
    await d.locator('[data-change]').click();
    await d.getByText('职业经历',{exact:true}).waitFor();
    await d.locator('header button').click();
 }
 await change('晋升');
 assert.equal(await d.locator('[data-daily]').isChecked(),false);
 assert.match(await d.locator('summary').filter({hasText:'职业生涯'}).innerText(),/职级 2/);
 await change('跳槽',null,'海边咖啡店');
 await change('转行','花艺师','花间');
 assert.match(await d.locator('summary').filter({hasText:'职业生涯'}).innerText(),/花艺师 · 职级 1/);
 await d.locator('[data-daily]').check();
 await change('辞职');
 assert.equal(await d.locator('[data-shift]').isVisible(),false);
 assert.match(await page.evaluate(()=>gyWorkDays.memory('a')),/暂时休息/);
 assert.equal(await page.evaluate(()=>localStorage.getItem('gyWorkDays.v1.a')),null);
 await change('创业','咖啡师','小岛咖啡');
 assert.match(await d.locator('summary').filter({hasText:'职业生涯'}).innerText(),/自主经营 · 职级 2/);
 await d.locator('summary').filter({hasText:'职业生涯'}).click();
 assert(await d.locator('[data-change]').isDisabled());
 await page.screenshot({path:'文档/世界职业成长-实装.png'});
 await d.locator('[data-shift]').click();
 await d.getByText('本日特调',{exact:true}).waitFor();
 const calls=await page.evaluate(()=>calls);
 assert.equal(calls.length,1);
 assert.match(calls[0].目前岗位,/小岛咖啡/);
 assert.equal(calls[0].工作经验天数,3);
 assert.equal(calls[0].上次同职业记录,null);
 await mode('role:b');assert.equal(await d.locator('.event').count(),0);
 await mode('public');assert.equal(await d.locator('.event').count(),0);
 await page.reload();await page.waitForFunction(()=>window.__guyuBooted);
 assert.match(await page.evaluate(()=>gyWorkDays.memory('a')),/小岛咖啡/);
 console.log('PASS promotion, transfer, resignation, business, continuity, privacy and persistence');
}finally{await browser.close()}
