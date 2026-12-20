import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';

const browser=await launchBrowser(chromium);
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(7000);
 await page.route(/^https?:/,r=>r.abort());
 await page.goto(fileUrl(path.resolve('index.html')));
 await page.waitForFunction(()=>window.__guyuBooted);
 await page.evaluate(async()=>{
    const workDays=['外带杯盖有点松。','菜单上的字太小了。'].map((feedback,i)=>({
      owner:'a',id:'visit'+i,day:'2026-12-'+(i+1),at:new Date(2026,11,i+1).getTime(),job:'咖啡师',position:'cafe',
      title:'试营业',story:'试营业的第二杯咖啡。',result:'今日特调',
      shop:{storeId:'cafe',visitors:12,orders:8,stars:i+2,feedback}
    }));
    myCharacters.push({id:'a',name:'小壹',workDays,workChanges:[{id:'cafe',action:'创业',at:Date.now(),owner:'a',job:'咖啡师',own:true,place:'小岛咖啡',level:1,title:'创业'}]});
 });
 const d=page.locator('#gyWorldJournalDialog'),summary=d.getByText(/评价跟进 · 待处理/);
 async function open(){
    await page.evaluate(()=>gyOpenSerial());
    await d.getByText('生活',{exact:true}).click();
    await d.locator('#mode').selectOption('role:a');
    await summary.click();
 }
 await open();
 await d.getByRole('button',{name:'暂缓跟进'}).first().click();
 const restore=d.getByRole('button',{name:'恢复跟进'});
 await restore.waitFor();
 await page.reload();await page.waitForFunction(()=>window.__guyuBooted);
 await open();
 assert.match(await summary.innerText(),/待处理 1 条.*暂缓 1 条/);
 assert.match(await d.locator('[data-rating]').innerText(),/2.5 .*2 条评价/);
 await restore.click();
 const pin=d.getByRole('button',{name:'优先跟进',exact:true});
 const cancel=d.getByRole('button',{name:'取消优先',exact:true});
 await d.getByText(/评价跟进 · 待处理 2 条/).waitFor();
 await pin.last().click();
 await cancel.waitFor();
 await pin.click();
 await d.getByText(/2 星评价 · 优先/).waitFor();
 assert.equal(await cancel.count(),1);
 await cancel.click();
 await cancel.waitFor({state:'detached'});
 await pin.first().click();
 await cancel.waitFor();
 await d.getByRole('button',{name:'暂缓跟进'}).first().click();
 await restore.waitFor();
 assert.equal(await cancel.count(),0);
 await restore.click();
 await d.getByText(/评价跟进 · 待处理 2 条/).waitFor();
 await pin.last().click();
 await cancel.waitFor();
 await page.reload();await page.waitForFunction(()=>window.__guyuBooted);
 await open();
 await d.getByText(/3 星评价 · 优先/).waitFor();
 await cancel.evaluate(el=>el.scrollIntoView({block:'center'}));
 await page.screenshot({path:'文档/世界优先跟进-实装.png'});
 await page.evaluate(()=>{
    window.day=n=>Date.now=()=>new Date(2026,11,n,19).getTime();
    day(7);
    window.calls=[];
    window.getApiMain=()=>({key:'fixture'});
    window.callChatCompletionAPI=async(_,ms)=>{
       const feedback=JSON.parse(ms[1].content).店铺.待跟进评价;
       calls.push(feedback?.内容);
       const change=calls.length===1?'重印了大字菜单。':'更换杯盖。';
       const out={title:'小店日常',story:change,result:'今日特调',visitors:8,orders:4,improvement:change};
       return {choices:[{message:{content:JSON.stringify(out)}}]};
    };
 });
 await d.locator('[data-career-auto]').check();
 const tick=n=>page.evaluate(async n=>{day(n);await gySerialTick()},n);
 await tick(7);
 await summary.click();
 assert.equal(await page.evaluate(()=>myCharacters[0].workChanges.at(-1).priorityReview),undefined);
 await d.getByRole('button',{name:'暂缓跟进'}).click();
 await restore.waitFor();
 await summary.evaluate(el=>el.scrollIntoView({block:'center'}));
 await page.screenshot({path:'文档/世界评价暂缓-实装.png'});
 await tick(8);
 await summary.click();
 await restore.click();
 await d.getByText(/评价跟进 · 待处理 1 条 · 已跟进 1 条/).waitFor();
 await tick(9);
 assert.deepEqual(await page.evaluate(()=>calls),['菜单上的字太小了。',undefined,'外带杯盖有点松。']);
 assert.deepEqual(await page.evaluate(()=>myCharacters[0].workDays.flatMap(d=>d.shop.followUp?[d.shop.followUp.source]:[])),['visit1','visit0']);
 assert.match(await summary.innerText(),/待处理 0 条 · 已跟进 2 条/);
 console.log('PASS priority, replacement, cancellation, persistence, rating, skip, resume and duplicate prevention');
}finally{await browser.close()}
