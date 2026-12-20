import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
const browser=await launchBrowser(chromium);
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(6000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(/^https?:/,r=>r.abort());
 await page.goto(fileUrl(path.resolve('index.html')));
 await page.waitForFunction(()=>window.__guyuBooted===true);
 await page.evaluate(async()=>{
   myCharacters.push({id:'a',name:'小壹',persona:'插画家',happenings:[{what:'海边看落日',at:Date.now()}]},{id:'b',name:'小林'});
   Object.assign(autoFeatureSwitches,{npcOn:true,npcInComments:true});
   await gyNpcAdd('a',{name:'阿乔'});
   await gyNpcMixSet('serial',100);
   window.getApiMain=()=>({key:'fixture'});
   window.calls=[];
   const art={sky:['#7090ba','#ffe4b3'],shapes:[
    ['#fff1be',199,192,71],['#b699a4','M0 219 L60 189 L242 259 L450 149 L600 201 L600 340 L0 340Z'],
    ['#6687a2','M0 184 L200 270 L355 236 L421 244 L600 151 L600 310 L0 320Z'],
    ['#48809b','M0 278 L600 278 L600 470 L0 470Z'],['#ffd6a5','M124 287 L238 287 L198 292Z'],
    ['#ffd6a5','M163 296 L226 296 L187 300Z'],['#1a3c54','M600 212 L472 229 L356 323 L600 353Z'],
    ['#fff5ce','M425 115 L458 115 L468 264 L413 264Z'],['#ba5748','M419 194 L463 194 L465 225 L416 225Z'],
    ['#1a3c54','M410 106 L442 81 L472 106 L460 106 L460 137 L422 137 L422 106Z'],
    ['#ffc979',441,120,11],['#142f4c','M600 321 L453 369 L330 470 L600 470Z'],
    ['#142f4c','M0 267 L63 304 L91 376 L258 470 L0 470Z'],
    ['#ffe6c2','M211 362 L256 310 L256 362Z'],['#163a51','M199 368 L290 368 L272 382 L221 382Z']
   ]};
   const music={melody:Array(8).fill(['72',76,79,0,76,74,72,0]),chords:Array(8).fill([48,55,64])};
   const game={steps:[1,5,6,8],ending:'船平安靠岸了。'};
   window.callChatCompletionAPI=async(_,messages)=>{
     const input=JSON.parse(messages[1].content);calls.push(input);
     const data=window.bad?{}:window.kind==='art'?art:window.kind==='music'?music:input.系列?{steps:[1,3,6],ending:'下一站'}:game;
     const response=input.读者?input.读者.map(()=>({comment:'很喜欢灯塔的暖光。',reply:'那是黄昏的颜色。'})):{series:'海边邮局',title:input.系列?'新码头':{art:'潮汐之间',music:'潮声',game:'灯塔值夜人'}[kind],intro:'傍晚，远处的灯塔亮了。',note:'私人手记',data};
     return {choices:[{message:{content:input.读者?JSON.stringify(response):'作品如下\n'+JSON.stringify(response)+'\n完成。'}}]};
   };
   gyOpenSerial();
 });
 const d=page.locator('#gyWorldJournalDialog'),back=()=>d.locator('header button').click();
 const click=t=>d.getByText(t,{exact:true}).click();
 const create=async k=>{
    await page.evaluate(k=>window.kind=k,k);
    await d.getByLabel('创作职业').selectOption(k);
    await d.locator('[data-create]').click();
 };
 async function download(ext){
    const wait=page.waitForEvent('download');
    await d.locator('.export').click();
    const file=await wait;
    assert(file.suggestedFilename().endsWith('.'+ext));
    return readFile(await file.path());
 }
 async function refresh(){
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('gy-serial-change',{detail:myCharacters[0].journalWorks[0].id})));
 }
 await click('创作');await d.locator('[data-studio]').click();
 await page.evaluate(()=>window.bad=true);
 await create('art');await d.getByText(/数据不完整/).waitFor();
 assert.equal(await page.evaluate(()=>myCharacters[0].journalWorks.length),0);
 await page.evaluate(()=>window.bad=false);
 await create('art');
 await d.locator('canvas').waitFor();
 await page.screenshot({path:'文档/世界职业-实装.png'});
 const png=await download('png');
 assert.equal(png.toString('ascii',1,4),'PNG');
 assert.equal(png.readUInt32BE(16),1200);assert.equal(png.readUInt32BE(20),940);
 await d.locator('#art').click();await refresh();
 await click('关闭大图');
 await d.locator('[data-readers]').click();await click('邀请读者来信');
 await d.getByText('阿乔',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>calls[2].作品类型),'数字插画');
 assert(!JSON.stringify(await page.evaluate(()=>calls[2])).includes('私人手记'));
 await back();await back();
 await create('music');await d.locator('.play').click();
 await d.getByText('00:01',{exact:true}).waitFor();
 await refresh();
 await d.getByText('00:02',{exact:true}).waitFor();
 const wav=await download('wav');
 assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.toString('ascii',8,12),'WAVE');
 assert.equal(wav.readUInt32LE(24),44100);
 assert.equal(wav.length,44+44100*24*2);
 assert(wav.subarray(44).some(n=>n>0));
 await back();
 await create('game');await d.locator('.grid').waitFor();
 await d.locator('.grid button').first().click();
 await refresh();
 assert.match(await d.locator('.grid + .line #status').innerText(),/^1 步/);
 await back();
 await d.locator('[data-book]').first().click();
 assert.match(await d.locator('.grid + .line #status').innerText(),/^1 步/);
 for(const i of [4,5,7])await d.locator('.grid button').nth(i).click();
 await click('船平安靠岸了。');
 assert.match(await d.locator('.grid + .line #status').innerText(),/最佳 4 步/);
 await d.locator('[data-plan]').click();
 await d.locator('[name=auto]').check();
 await click('保存计划');
 await page.evaluate(async()=>{
    const b=myCharacters[0].journalWorks[0],key='gySerialPlan.v1.'+b.id;
    const plan=JSON.parse(localStorage.getItem(key));
    plan.due=Date.now()-1;localStorage.setItem(key,JSON.stringify(plan));await gySerialTick();
 });
 await d.locator('.draft summary').click();
 await d.locator('.draft .grid').waitFor();
 await d.locator('[data-publish]').click();
 await d.getByText(/新码头/).first().waitFor();
 await back();
 await d.getByLabel('工作室作者').selectOption('b');
 assert.equal(await d.locator('[data-book]').count(),0);
 assert.equal(await page.evaluate(()=>calls[1].灵感素材[0]),'海边看落日');
 await page.reload();
 await page.waitForFunction(()=>window.__guyuBooted===true);
 await page.waitForFunction(()=>myCharacters[0]?.journalWorks?.length===3);
 await page.evaluate(()=>gyOpenSerial());
 await click('创作');
 assert.equal(await d.locator('.event').count(),4);
 for(const [label,selector] of [['潮汐之间','canvas'],['潮声','.play'],['新码头','.grid']]){
    await d.locator('.event').filter({hasText:label}).first().click();
    await d.locator(selector).waitFor();await back();
 }
 await d.locator('.event').filter({hasText:'灯塔值夜人'}).first().click();
 assert.match(await d.locator('.grid + .line #status').innerText(),/最佳 4 步/);
 assert.deepEqual(errors,[]);
 console.log('PASS art, music, game, invalid data, NPC, scheduled draft, publish, isolation, reload');
}finally{await browser.close()}
