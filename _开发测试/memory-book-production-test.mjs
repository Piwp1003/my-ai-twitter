import{chromium}from'playwright';import{launchBrowser,fileUrl}from'./_launch.mjs';import path from'node:path';import assert from'node:assert/strict';
const b=await launchBrowser(chromium);try{const p=await b.newPage({viewport:{width:1550,height:1000}});const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.stack)});await p.route(/^https?:/,r=>r.abort());await p.addInitScript(()=>{localStorage.setItem('gyPlayOn','1');localStorage.setItem('gySoftOn','1')});await p.goto(fileUrl(path.resolve('index.html')));await p.waitForFunction(()=>window.gyMemoryBookService&&window.gyxStudyOpen);await p.waitForTimeout(2000);await p.evaluate(async()=>{const db=localforage.createInstance({name:'gyx_study',storeName:'kv'});await db.setItem('d',{focus:25,rest:5,rounds:4,log:[{cid:'book-a',task:'一起学中文',min:25,rounds:1,at:1},{cid:'retired-book',task:'已移除角色的记忆',min:5,rounds:1,at:2}]})});await p.reload();await p.waitForFunction(()=>window.__guyuBooted&&window.gyxStudyOpen&&window.gyMemoryBookService);await p.waitForTimeout(1600);
// Isolate memory CRUD from the scheduled morning briefing popup (05:00–11:00).
await p.evaluate(async()=>{GYX.set('gyxBrief',false);document.getElementById('apiKeyInput').value='memory-book-fixture';myCharacters=[{id:'book-a',name:'林',chatSummary:'我们一起散步。',memorySummary:'分享今天的晚霞',lifeEvents:[{t:'见到一只猫',at:1},{t:'分享一杯茶',at:2},{t:'夜晚一起看星星',at:3}],innerLog:[{id:'inner1',t:'今天很开心',at:3}]},{id:'book-b',name:'弥',chatSummary:'记住生日',lifeEvents:[{t:'回家',at:4}]}];groupChats=[{id:'g_book',name:'我们的群聊',summary:'周末野餐',members:['book-a','book-b']}];globalChats={'book-a':[{sender:'me',text:'聊天原文保留',embVec:[1,2],timestamp:1}]};memoryEntries={'book-a':[{title:'约定',content:'周末出门'}],'orphan-book':[{content:'孤立记录'}]};dataBank=[{id:'bank-a',charId:'book-a',title:'日记',chunks:[{text:'文档内容',embVec:[1]}]}];mvuStats={'book-a':{mood:'开心'},'orphan-book':{value:1}};await saveAllData();await flushPendingSave();openMemoryHub('book-a');await gyMemoryBookService.refresh()});
await p.evaluate(()=>{window.__bookShared=[{text:'跨角色关联的公共记录'}];gyMemExAdd({k:'bookDependent',n:'关联资料测试',items:()=>window.__bookShared,text:x=>x.text,edit:(x,v)=>x.text=v,del:()=>{if(!myCharacters.some(c=>c.lifeEvents?.length))window.__bookShared.pop()},save:()=>saveAllData()});localStorage.setItem('api-fixture-guard','keep-this');const d=gyMemExSources().lists.find(s=>s.k==='gyxStudy');d.on=()=>false});await p.locator('#gyMemoryBook').waitFor({state:'visible'});console.log('SOURCES',await p.locator('#gmbToc button').count());assert(await p.locator('#gmbToc button').count()>100);assert.equal(await p.locator('#gmbLegacy').isVisible(),false);await p.screenshot({path:path.resolve('文档/记忆之书-项目桌面.png'),fullPage:false});
await p.locator('[data-act="source"][data-index="extra:lifeEvents"]').click();assert.match(await p.locator('#gmbCount').textContent(),/3 条/);await p.locator('#gmbKeep').fill('1');await p.locator('[data-act="limit"]').click();assert.equal(await p.evaluate(()=>myCharacters[0].lifeEvents.length),3);
await p.locator('[data-act="edit"]').first().click();await p.locator('#gmbEdit').fill('改成了温暖的一天');await p.locator('#gmbConfirm').click();assert.equal(await p.evaluate(()=>myCharacters[0].lifeEvents[0].t),'改成了温暖的一天');await p.evaluate(()=>saveMemoryHubSummaries(true));assert.equal(await p.evaluate(()=>myCharacters[0].lifeEvents[0].t),'改成了温暖的一天');await p.locator('[data-act="trim"]').click();await p.locator('#gmbConfirm').click();assert.equal(await p.evaluate(()=>myCharacters[0].lifeEvents.length),1);assert.equal(await p.evaluate(()=>myCharacters[0].lifeEvents[0].t),'夜晚一起看星星');assert.equal(await p.evaluate(()=>myCharacters[1].lifeEvents.length),1);
await p.locator('[data-act="clear"]').click();await p.locator('#gmbDialog button[value="cancel"]').last().click();assert.equal(await p.evaluate(()=>myCharacters[0].lifeEvents.length),1);await p.locator('[data-act="clear"]').click();await p.locator('#gmbConfirm').click();assert.equal(await p.evaluate(()=>myCharacters[0].lifeEvents.length),0);assert.equal(await p.evaluate(()=>myCharacters[1].lifeEvents.length),1);
await p.locator('[data-act="source"][data-index="extra:gyxStudy"]').click();assert.match(await p.locator('#gmbCount').textContent(),/1 条/);await p.locator('[data-act="edit"]').first().click();await p.locator('#gmbEdit').fill('认真学中文');await p.locator('#gmbConfirm').click();assert.equal(await p.evaluate(async()=>(await localforage.createInstance({name:'gyx_study',storeName:'kv'}).getItem('d')).log[0].task),'认真学中文');console.log('PASS disabled feature source remains visible and edits persist to its own store');console.log('PASS book uses complete registry; edit; count does not silently trim; explicit trim; scoped clear/cancel');
await p.setViewportSize({width:390,height:844});await p.locator('[data-act="source"][data-index="chat"]').click();assert.equal(await p.locator('.gmb-leaf').count(),1);assert(await p.locator('#gyMemoryBook').evaluate(e=>e.scrollWidth<=e.clientWidth+2));await p.evaluate(async()=>{
 const c=myCharacters[0];
 c.chatSummary+='\n第二条';
 globalTheaterLogs=[{charAId:c.id,charBId:'book-b',text:'shared'}];
 await gyMemoryBookService.refresh();
});
await p.locator('[data-act="delete"]').last().click();
await p.locator('#gmbConfirm').click();
await p.waitForFunction(()=>!document.getElementById('gmbConfirm').disabled);
assert.equal(await p.evaluate(()=>myCharacters[0].chatSummary),'我们一起散步。');
await p.reload();await p.waitForFunction(()=>window.__guyuBooted&&window.gyMemoryBookService&&myCharacters.length===2);
await p.evaluate(async()=>{openMemoryHub('book-a');await gyMemoryBookService.refresh()});
assert.equal(await p.evaluate(()=>myCharacters[0].chatSummary),'我们一起散步。');
await p.locator('[data-act="clearAll"]').click();await p.locator('#gmbConfirm').click();assert.match(await p.locator('#gmbDialogError').textContent(),/确认文字/);assert.equal(await p.evaluate(()=>myCharacters[0].chatSummary),'我们一起散步。');await p.locator('#gmbClearPhrase').fill('清空所有记忆');await p.locator('#gmbConfirm').click();await p.waitForFunction(()=>!document.getElementById('gmbConfirm').disabled);console.log('CLEAR ERROR',await p.locator('#gmbDialogError').textContent());assert.equal(await p.locator('#gmbDialog').isVisible(),false);const result=await p.evaluate(()=>({chars:myCharacters.map(c=>[c.chatSummary,c.memorySummary,c.lifeEvents,c.innerLog]),group:groupChats[0].summary,recall:memoryEntries,docs:dataBank,mvu:mvuStats,chat:globalChats['book-a']}));console.log(JSON.stringify(result));assert(!result.chars[0].some(x=>x?.length));assert.equal(result.chars[1][0],'记住生日');assert.equal(result.chars[1][2].length,1);assert.equal(result.group,'周末野餐');assert.equal(result.docs.length,0);assert.equal(result.recall['orphan-book'].length,1);assert.equal(result.mvu['orphan-book'].value,1);assert.equal(result.recall['book-a'].length,0);assert.deepEqual(result.mvu['book-a'],{});assert.equal(result.chat[0].text,'聊天原文保留');assert.equal(result.chat[0].embVec,undefined);await p.reload();await p.waitForFunction(()=>window.__guyuBooted&&window.gyMemoryBookService&&myCharacters.length===2);assert.equal(await p.evaluate(()=>myCharacters[0].chatSummary),'');assert.equal(await p.evaluate(()=>globalChats['book-a'][0].text),'聊天原文保留');assert.equal(await p.evaluate(()=>localStorage.getItem('api-fixture-guard')),'keep-this');assert.equal(await p.evaluate(async()=>(await localforage.createInstance({name:'gyx_study',storeName:'kv'}).getItem('d')).log.length),1);assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('gyMemoryBookOptions'))['extra:lifeEvents']),1);assert.deepEqual(errors,[]);await p.evaluate(async()=>{
 window.alert=()=>{};
 window.gyInPageDialog=async()=>null;
 await restartChatWithGreeting('book-a');
 if(!globalChats['book-a'].length)throw Error('cancelled restart');
 let confirmations=0;
 window.gyInPageDialog=async()=>{confirmations++;return true};
 const c=myCharacters[0];c.chatSummary='旧话题';const batch=gySummaryLock(c,'chat',globalChats[c.id]);
 currentChatSessionId=c.id;chatListShowingList=true;
 pendingBatchReplyTexts[c.id]=['不应继续'];
 pendingBatchReplyTimers[c.id]=setTimeout(()=>{},15000);
 pendingBatchReplyTexts['book-b']=['保留'];
 const previous=globalChats[c.id];
 await Promise.all([restartChatWithGreeting(c.id),restartChatWithGreeting(c.id)]);
 if(confirmations!==1||chatListShowingList||pendingBatchReplyTimers[c.id]||pendingBatchReplyTexts[c.id]||!pendingBatchReplyTexts['book-b'])throw Error('restart state');
 if(c.archivedChats.at(-1).messages!==previous||globalChats[c.id]===previous)throw Error('archive isolation');
 if(batch.current()||c.chatSummary||c.archivedChats.at(-1).chatSummary!=='旧话题')throw Error('restart');
 await flushPendingSave();
});
await p.reload();await p.waitForFunction(()=>window.__guyuBooted&&myCharacters.length===2);
assert.equal(await p.evaluate(()=>myCharacters[0].chatSummary),'');
assert.equal(await p.evaluate(()=>myCharacters[1].chatSummary),'记住生日');
console.log('PASS single deletion, scoped clear, restart and reload');
}finally{await b.close()}
