import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const browser=await launchBrowser(chromium);
try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 p.setDefaultTimeout(12000);
 const sent=[],errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route(/^https?:/,r=>r.abort());
 await p.route('**/chat/completions',r=>{
   sent.push(r.request().postDataJSON().messages);
   return r.fulfill({json:{choices:[{message:{content:JSON.stringify({replies:[{text:'那我给你留一张。',delay:0.01}]})}}]}});
 });
 await p.goto(fileUrl(process.cwd()+'/index.html'));
 await p.waitForFunction(()=>window.__guyuBooted&&window.gyBuiltinsPreset);
 await p.evaluate(()=>{
   aiPresets=[{id:'imp',name:'旧预设',enabled:true,prompts:[{id:'one',name:'风格',enabled:true,content:'IMPORT_TEST_RULE'},{id:'two',name:'深度',enabled:true,content:'IMPORT_DEPTH',injectionDepth:1}],samplerParams:{}}];
   switchMainView('presets');
 });
 const sources=()=>p.evaluate(()=>[!!getActivePresetObj(),getActivePresetDepthEntries().length,
  gyBuiltinsPreset.apply([{role:'user',content:'test'}],{f:'聊天',d:'私聊'},'test').length]);
 assert.deepEqual(await sources(),[true,1,1]);
 assert.equal(await p.isChecked('#gyOn'),false);
 await p.click('#presetActivateBtn');assert.deepEqual(await sources(),[false,0,2]);
 await p.click('#presetActivateBtn');assert.deepEqual(await sources(),[true,1,1]);
 await p.check('#gyOn');assert.deepEqual(await sources(),[false,0,2]);
 await p.uncheck('#gyOn');assert.deepEqual(await sources(),[false,0,1]);
 await p.check('#gyOn');
 const data=await p.evaluate(async()=>{
   myApiKey='sk-test';myApiUrl='https://api.test.local/v1';myModel='test';enableStreaming=false;
   const id='test-sticker';
   myCharacters.push({id,name:'测试',handle:'@test',persona:'测试',worldbooks:[],postFreq:{interval:0,unit:'day'},firstMessage:'',alternateGreetings:[]});
   const url='https://static.test.local/zzz.jpg';
   globalEmoticons=[{id:'emo_1',url,desc:'测试贴图睡着了'}];
   const sticker={sender:'me',text:'',timestamp:Date.now(),mediaUrl:url};
   const text={sender:'me',text:'到站给我拍张照片',timestamp:Date.now()};
   globalChats[id]=[sticker,text];
   switchMainView('chat');switchChatSession(id);
   const pick=Math.random; Math.random=()=>0.1;
   try {await triggerAIBatchReply(id,text.text)}finally{Math.random=pick}
   return [gyIsChatSticker(sticker),gyIsChatSticker({...sticker,attachmentKind:'image'}),gyStickerText(sticker,''),gyBubbleTexts({text:'鍋 見てくる'})];
 });
 assert.deepEqual(data.slice(0,2),[true,false]);assert.doesNotMatch(data[2],/测试贴图睡着了/);assert.match(data[2],/可能/);assert.equal(data[3].length,1);
 const request=JSON.stringify(sent.find(m=>JSON.stringify(m).includes('到站给我拍张照片')));
 assert.match(request,/谷雨内置预设/);assert.match(request,/仅作聊天语气/);
 assert.doesNotMatch(request,/static.test.local|回笼觉|测试贴图睡着了|IMPORT_TEST_RULE|IMPORT_DEPTH|深度分析上述表情包/);
 const delivered=await p.evaluate(async()=>{
   const calls=[];
   window.plus={android:{}};
   window.gyNativeNotify=title=>{calls.push(title);return true};
   window.gyNnAllow=()=>true;
   enableBrowserNotifications=true;
   let resolve;
   window.gyNotifIcon=()=>new Promise(r=>{resolve=r});
   window.__gyNnSetPaused(true);
   sendBrowserNotification('后台','...', {cat:'chat'});
   const immediate=calls.slice();
   window.__gyNnSetPaused(false);
   window.gyAway=()=>false;window.__gyNnForce=true;
   sendBrowserNotification('切走','...', {cat:'chat'});
   document.dispatchEvent(new Event('pause'));
   const flushed=calls.slice();
   resolve({});await Promise.resolve();
   return [immediate,flushed,calls];
 });
 assert.deepEqual(delivered,[['后台'],['后台','切走'],['后台','切走']]);
 assert.deepEqual(errors,[]);
 console.log('PASS exclusive sources, off state, sticker history, request and photo distinction');
}finally{await browser.close()}
