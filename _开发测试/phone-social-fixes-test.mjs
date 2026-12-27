import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const b=await launchBrowser(chromium),p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
try {
 const errors=[];
 p.setDefaultTimeout(8000);
 p.on('pageerror',e=>errors.push(e.message));
 await p.route(/^https?:/,r=>r.abort());
 await p.goto(fileUrl(process.cwd()+'/index.html'));
 await p.waitForFunction(()=>window.__guyuBooted&&window.GYPostBilingual&&window.gyOpenControlCenter);
 await p.waitForTimeout(700);
 const result=await p.evaluate(()=>{
  AUTO_FEATURE_DEFS.forEach(d=>setAutoFeature(d.key,false,true));
  const char={id:'c1',name:'测试',handle:'@test',avatarEmoji:'猫',isFollowing:true};
  myCharacters=[char];
  globalChats.c1=[{sender:'c1',text:'吃饭了吗'}, {sender:'me',text:'我的画展入选了'}];
  const prompt=getChatNaturalnessPrompt('c1','online');
  const render=window.renderAutoFeatureList;
  window.renderCount=0;
  window.renderAutoFeatureList=function(...args){renderCount++;return render.apply(this,args)};
  for(let i=0;i<6;i++){switchMainView('home');switchMainView('ai-enhance')}
  return [typeof gyCommentLanguageNote,prompt.includes('最近已经提过'),prompt.includes('连续几条'),renderCount,document.querySelector('#setPanel-auto')?.dataset.controlTab];
 });
 assert.deepEqual(result,['string',true,true,0,'ai']);
 await p.evaluate(()=>{
  const char=myCharacters[0],timestamp=Date.now();
  window.calls=0;
  window.gyTranslateSocialText=async()=>{calls++;return '多好的下午。'};
  globalPosts=[{id:'sample',text:'#画展#\n谢谢@同行。还有一件事。#新作品# #周末#',char,timestamp,stats:{comments:2,likes:0,retweets:0,views:0},replies:[
   {id:'r1',char,text:'What a beautiful afternoon.',timestamp,likes:0},
   {id:'r2',char,text:'Where are you?<gy_translation>你在哪？</gy_translation>',timestamp,likes:0}]}];
  switchMainView('postDetail','sample');
 });
 const detail=p.locator('#view-post-detail');
 assert.doesNotMatch(await detail.innerText(),/onclick|clickable-tag/);
 assert.equal(await detail.locator('span.clickable-tag').count(),3);
 assert.equal(await detail.locator('.mention-tag').first().innerText(),'@同行');
 assert.equal(await p.locator('#fabPost').isVisible(),false);
 assert.match(await detail.innerText(),/你在哪/);
 assert.equal(await p.evaluate(()=>calls),0);
 await detail.locator('[data-gy-comment-request]').click();
 const body=detail.locator('[data-gy-post-bilingual-body="reply:sample:r1"]');
 assert.equal(await body.innerText(),'多好的下午。');
 await detail.locator('[data-gy-post-translation="reply:sample:r1"]').click();
 assert.equal(await body.innerText(),'What a beautiful afternoon.');
 assert.deepEqual(await p.evaluate(()=>[calls,globalPosts[0].replies[0].text]),[1,'What a beautiful afternoon.']);
 assert.deepEqual(errors,[]);
 console.log('PASS rapid AI navigation, dialogue, mentions, comment translations');
} finally {await b.close()}
