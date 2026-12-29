import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const b=await launchBrowser(chromium);
try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await p.route(/^https?:/,r=>r.abort());
 const sent=[];
 await p.route('**/chat/completions',r=>{
   sent.push(r.request().postData());
   const content=process.env.TEST_ECOT ? '<!-- Start the ECoT --><thinking>【本轮话题】先看功能。</thinking>'+JSON.stringify({replies:[{text:"好",delay:0}]}) : JSON.stringify({replies:[{text:'好，你先逛逛。',delay:0}],gyPresetCot:'【本轮话题】先看功能。'});
   return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({choices:[{message:{content,reasoning_content:'RAW_TEST_NOT_FOR_VAULT'}}]})});
 });
 p.on('pageerror',e=>console.log(e.message));
 await p.goto(fileUrl(process.cwd()+'/index.html'));
 p.setDefaultTimeout(15000);
 await p.waitForFunction(()=>window.__guyuBooted&&window.gyChatThinkSink&&window.gyVaultOpen);
 await p.evaluate(async()=>{
   gyVaultSetOn(true);
   myApiKey='sk-test';myApiUrl='https://api.test.local/v1';myModel='test';enableStreaming=false;
   const id='test-rain';
   myCharacters.push({id,name:'测试',handle:'@test',persona:'测试',worldbooks:[],postFreq:{interval:0,unit:'day'},firstMessage:'',alternateGreetings:[]});
   globalChats[id]=[{sender:'me',text:'我想先看看功能',timestamp:Date.now()}];
   switchMainView('chat');switchChatSession(id);
   await triggerAIBatchReply(id,'我想先看看功能');
 });
 assert.ok(!sent.some(s=>s.includes('中文创作说明')));
 assert.ok(sent.some(s=>s.includes('gyPresetCot')));
 const chip=p.locator('#chatMessagesArea .gyrv-chip');
 await chip.waitFor();
 assert.equal(await chip.count(),1);
 assert.doesNotMatch(await p.innerText('#chatMessagesArea'),/RAW_TEST|【本轮话题】|gyPresetCot/);
 await chip.click();
 const box=p.locator('.gyrv-round');
 assert.match(await box.innerText(),/雨前 · 角色人格/);
 assert.match(await box.innerText(),/先看功能。/);
 assert.doesNotMatch(await box.innerText(),/RAW_TEST/);
 await p.locator('.gyrv-box .btn-cancel').click();
 await p.evaluate(()=>gyVaultOpen());
 assert.equal(await p.evaluate(()=>gyVaultListMeta().length),1);
 console.log('PASS');
}finally{await b.close()}
