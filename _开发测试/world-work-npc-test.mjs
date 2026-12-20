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
    myCharacters.push({id:'a',name:'小壹'},{id:'b',name:'小林'});
    Object.assign(autoFeatureSwitches,{npcOn:true,npcInject:true});
    await gyNpcAdd('a',{id:'shop',name:'阿乔',who:'隔壁书店的店员',tone:'轻快'});
    await gyNpcAdd('b',{id:'other',name:'不认识'});
    await gyNpcAdd('a',{id:'off',name:'停用',on:false});
    await gyNpcAdd(null,{id:'all',name:'阿乔',who:'乐手',all:true});
    window.day=n=>Date.now=()=>new Date(2026,11,n,19).getTime();day(14);
    window.calls=[];
    window.getApiMain=()=>({key:'fixture'});
    window.callChatCompletionAPI=async(_,ms)=>{
       const input=JSON.parse(ms[1].content);
       calls.push(input);
       const shop=input.本次熟人.身份.includes('书店');
       const out=input.上次相遇?{title:'书店橱窗里的新菜单',story:'阿乔又来了。她把那张写着诗的杯套夹在书里，问我还记不记得答应过她的新菜单。我把刚写好的卡片塞进书页。',result:'书店限定 · 松林拿铁配橙香饼干，凭借书卡多送一块。',next:'周五去书店看看新菜单。'}:{title:shop?'给书店调一杯冬天':'散场后的热饮',story:shop?'阿乔来取咖啡，带来一本旧书。她想把书里松林的味道也带回去。':'乐手刚结束演出。',result:'松林拿铁 · 迷迭香和橙皮，杯套上写着一行诗。',next:shop?'给书店写一张新菜单。':'聊聊下次演出。'};
       return {choices:[{message:{content:JSON.stringify(out)}}]};
    };
    gyOpenSerial();
 });
 const d=page.locator('#gyWorldJournalDialog'),picker=d.locator('[data-contact]'),back=()=>d.locator('header button').click();
 await d.getByText('生活',{exact:true}).click();await d.locator('#mode').selectOption('role:a');
 assert.equal(await picker.locator('option').count(),4);
 const record=async id=>{
    await picker.selectOption('npc:'+id);await d.locator('[data-shift]').click();
    await d.getByText('本日特调',{exact:true}).waitFor();
 };
 const next=async day=>{await page.evaluate(n=>window.day(n),day);await back()};
 await record('shop');await next(15);
 await record('all');
 assert.equal(await page.evaluate(()=>calls[1].上次同职业记录),null);
 assert.equal(await page.evaluate(()=>calls[1].上次相遇),undefined);
 await next(16);
 await record('shop');
 assert.match(await page.evaluate(()=>calls[2].上次相遇.约定),/书店/);
 assert.equal(await page.evaluate(()=>calls[2].本次熟人.语气),'轻快');
 await page.screenshot({path:'文档/世界工作熟人-实装.png'});
 await back();await picker.selectOption('npc:shop');await d.locator('[data-daily]').check();
 await page.evaluate(async()=>{day(17);await gySerialTick()});
 assert.equal(await page.evaluate(()=>calls.length),4);
 await page.evaluate(async()=>{gyNpcAll().find(n=>n.id==='shop').owners=['b'];day(18);await gySerialTick()});
 assert.equal(await page.evaluate(()=>calls.length),4);
 assert.doesNotMatch(await page.evaluate(()=>gyWorkDays.memory('a')),/书店/);
 assert.equal(await page.evaluate(()=>gyWorkDays.memory('b')),'');
 await page.evaluate(()=>autoFeatureSwitches.npcInject=false);
 assert.equal(await page.evaluate(()=>gyWorkDays.memory('a')),'');
 console.log('PASS scoped NPC selection, same-name continuity, opt-out, automatic pause and private memory');
}finally{await browser.close()}
