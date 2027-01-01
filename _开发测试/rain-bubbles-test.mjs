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
   const content=sent.length===1 ? JSON.stringify({replies:[{text:'駅に着いたよ 南口で待ってるね',translation:'我到车站了 在南门等你',delay:0.1}]}) : '【此刻】约在南门见。';
   if(r.request().postDataJSON().stream) {
     const body=[content.slice(0,-2),content.slice(-2)].map(content=>'data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\n').join('')+'data: [DONE]\n\n';
     return r.fulfill({status:200,contentType:'text/event-stream',body});
   }
   return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({choices:[{message:{content,reasoning_content:'RAW_TEST_NOT_FOR_VAULT'}}]})});
 });
 p.on('pageerror',e=>console.log(e.message));
 await p.goto(fileUrl(process.cwd()+'/index.html'));
 p.setDefaultTimeout(15000);
 await p.waitForFunction(()=>window.__guyuBooted&&window.gyChatThinkSink&&window.gyVaultOpen);
 await p.evaluate(async(stream)=>{
   document.getElementById('limitChatMsgCountMin').value='2';
   chatMsgCountMin=2; // A lone bilingual reply needs repair only below the minimum.
   gyVaultSetOn(true);
   myApiKey='sk-test';myApiUrl='https://api.test.local/v1';myModel='test';enableStreaming=stream;
   const id='test-rain';
   myCharacters.push({id,name:'测试',handle:'@test',persona:'测试',worldbooks:[],postFreq:{interval:0,unit:'day'},firstMessage:'',alternateGreetings:[]});
   globalChats[id]=[{sender:'me',text:'我想先看看功能',timestamp:Date.now()}];
   switchMainView('chat');switchChatSession(id);
   await triggerAIBatchReply(id,'我想先看看功能');
 },!!process.env.TEST_STREAM);
 assert.equal(!!JSON.parse(sent[0]).stream,!!process.env.TEST_STREAM);
 assert.equal(sent.length,1);
 assert.match(sent[0],/gyPresetCot/);
 const out=await p.evaluate(()=>{
   const rows=globalChats['test-rain'].filter(m=>m.sender==='test-rain').map(m=>gyBilingualSplit(m.text));
   const test={text:'駅に着いたよ 南口で待ってるね',translation:'我到车站了 在南门等你'};
   const bad=gyBubbleTexts({...test,translation:'合并的一条译文'});
   const off=gyExpandChatReplies([test],'offline');
   const chinese=gyBubbleTexts({text:'今天下雨了。我们改天再去吧！'});
   chatMsgCountMax=1;chatReplyStyleMode='normal';
   return {rows,bad:bad.length,off:off.length,chinese,cap:gyExpandChatReplies([test],'online').length};
 });
 assert.deepEqual(out.rows,[{original:'駅に着いたよ',translation:'我到车站了'},{original:'南口で待ってるね',translation:'在南门等你'}]);
 assert.deepEqual(out.chinese,['今天下雨了。','我们改天再去吧！']);
 assert.deepEqual([out.bad,out.off,out.cap],[1,1,1]);
 const chip=p.locator('#chatMessagesArea .gyrv-chip');
 await chip.waitFor();assert.match(await chip.innerText(),/补写雨前/);
 await chip.click();
 assert.equal(sent.length,1);
 await p.locator('.gyrv-round .btn-primary').click();
 await p.locator('.gyrv-round .gyrv-body').waitFor();
 assert.match(await p.locator('.gyrv-round').innerText(),/（补写）/);
 assert.doesNotMatch(await p.locator('.gyrv-round').innerText(),/RAW_TEST/);
 await p.locator('.gyrv-round .gyrv-usage summary').click();
 assert.match(await p.locator('.gyrv-round .gyrv-usage').innerText(),/角色人格.*聊天[\s\S]*自然接话/);
 assert.equal(sent.length,2);
 assert.equal(await p.evaluate(()=>gyVaultListMeta().length),1);
 console.log('PASS');
}finally{await b.close()}
