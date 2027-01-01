import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const browser=await launchBrowser(chromium);
try{
 const p=await browser.newPage({viewport:{width:320,height:800}});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(6500);
 await p.route(/^https?:/,r=>r.abort());
 await p.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));
 await p.goto(fileUrl(process.cwd()+'/index.html'),{timeout:60000});
 const boot=()=>p.waitForFunction(()=>window.__guyuBooted&&window.__gyPlayReady&&window.gyInteractionOpen);
 await boot();
 await p.evaluate(()=>{
   myCharacters=[{id:11,name:'春'},{id:12,name:'夏'}];
   charRelationships=[{fromId:11,toId:12,label:'同学'}];
   getApiConfig=()=>({key:'local'});
   isGlobalCharInteractionEnabled=()=>true;
   sendChatRequest=async()=>({choices:[{message:{content:JSON.stringify({
     event_summary:'旧书店',scene:'买了一本画册',charA_status:'买书',charB_status:'看画'
   })}}]});
   setAutoFeature('helpPop',false,true);GYX.set('gyxBrief',false);return gyInteractionOpen('doing',undefined,'11');
 });
 await p.locator('#addScene').click();
 const item=p.locator('#gyInteractionPages [data-ideas] details').filter({hasText:'旧书店'}).locator('summary');
 await item.waitFor();
 const state=()=>p.evaluate(()=>[gyTheaterIdeas.length,globalTheaterLogs.length,myCharacters.some(c=>!!c.lifeState)]);
 assert.deepEqual(await state(),[1,0,false]);
 assert.deepEqual(await p.evaluate(async()=>{
   saveTextFileForApp=()=>{};
   const memory=await gyModExportGo(['memory']);
   const writing=await gyModExportGo(['writing']);
   return [memory.data.gyTheaterIdeas[0].scene,memory.data.globalTheaterLogs.length,'gyTheaterIdeas' in writing.data];
 }),['买了一本画册',0,false]);
 await p.evaluate(()=>saveAllData({immediate:true}));
 await p.reload({timeout:60000});await boot();
 assert.deepEqual(await state(),[1,0,false]);
 await p.evaluate(()=>{
   renderTheaterPage(false,true);
   if(!document.querySelector('#view-theater [data-ideas]')?.textContent.includes('买了一本画册'))throw Error('旧版未显示脑洞');
   window.updates=[];updateTheaterMemoryAsync=c=>updates.push(c.id);
   setAutoFeature('helpPop',false,true);GYX.set('gyxBrief',false);return gyInteractionOpen('doing',undefined,'11');
 });
 await p.locator('#gyInteractionPages [data-ideas]>summary').click();
 await item.click();
 await p.locator('#gyInteractionPages').getByText('选入主线',{exact:true}).click();
 await p.getByRole('button',{name:'取消',exact:true}).click();
 assert.deepEqual(await state(),[1,0,false]);
 await p.locator('#gyInteractionPages').getByText('选入主线',{exact:true}).click();
 await p.getByRole('button',{name:'确定',exact:true}).click();
 await p.locator('#gyInteractionPages [data-ideas] summary').filter({hasText:'已入主线'}).waitFor();
 assert.deepEqual(await state(),[1,1,false]);
 assert.deepEqual(await p.evaluate(()=>updates.sort()),[11,12]);
 await item.click();
 await p.locator('#gyInteractionPages').getByText('删除脑洞',{exact:true}).click();
 await p.getByRole('button',{name:'确定',exact:true}).click();
 await item.waitFor({state:'detached'});
 assert.deepEqual(await state(),[0,1,false]);
 await p.reload({timeout:60000});await boot();
 assert.deepEqual(await state(),[0,1,false]);
 assert.deepEqual(errors,[]);
 console.log('PASS manual idea isolated, persisted, promoted once and independently deleted');
}finally{await browser.close()}
