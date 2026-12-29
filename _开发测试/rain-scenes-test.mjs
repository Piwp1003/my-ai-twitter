import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const b=await launchBrowser(chromium);
try {
 const page=await b.newPage();
 await page.route(/^https?:/,r=>r.abort());
 const sent=[];
 await page.route('**/chat/completions',r=>{
   const request=r.request().postDataJSON();
   sent.push(request.messages.map(m=>m.content).join(' '));
   if(request.stream) {
     const body=['<雨','前>场景记录','</雨前>','第一段','正文'].map(content=>'data: '+JSON.stringify({choices:[{delta:{content,reasoning_content:'RAW_NATIVE'}}]})+'\n\n').join('')+'data: [DONE]\n\n';
     return r.fulfill({status:200,contentType:'text/event-stream',body});
   }
   return r.fulfill({json:{choices:[{message:{content:'<雨前>本轮记录</雨前>'+ (sent.length===1?'第一章':'{"text":"结果"}'),reasoning_content:'RAW_NATIVE'}}]}});
 });
 await page.goto(fileUrl(process.cwd()+'/index.html'));
 await page.waitForFunction(()=>window.__guyuBooted&&window.gyBuiltinsPreset&&window.gyVaultOpen);
 const out=await page.evaluate(async()=>{
   gyVaultSetOn(true);showNovelReasoning=true;
   const api={url:'https://api.test.local/v1',key:'sk-test',model:'test'};
   const a=await (async function generateNovelChapter(){return sendChatRequest(api,'写小说',{__keepReasoning:true})})();
   const c=await (async function runCharRepliesToComment(){return sendChatRequest(api,'评论')})();
   const tr=await sendChatRequest(gyBuiltinsPreset.prepare(api,{f:'翻译',d:'翻译'}),'翻译');
   const partial=[];
   enableStreaming=true;
   const d=await (async function sendSsTurn(){return streamCompletionText(api,'接上文',t=>partial.push(t))})();
   const formats=['信件','日记','角色小剧场','TA自己决定','发推文','主动找你聊天'].map(f=>{
     const call={f,d:''};
     return gyBuiltinsPreset.apply([{role:'user',content:'test'}],call,'test',gyBuiltinsPreset.prepare(api,call).__gyNote)[0].content;
   });
   const old={reasoningHtml:'RAW_LEGACY',timestamp:Date.now(),id:'old',index:1,content:'旧章节'};
   globalNovels.push({id:'rain',chars:[],chapters:[old,{...old,id:'new',index:2,content:'新章节',gyNoteKey:a.gyNoteKey}]});
   currentEditingNovelId='rain';renderNovelChapters();
   const chapters=document.getElementById('novelChaptersContainer');
   const session={id:'rain',chars:[],turns:[{role:'ai',id:'turn',text:'新版',reasoningHtml:'RAW_LEGACY',
     swipes:['旧版','新版'],currentSwipe:1,gyNoteKey:d.gyNoteKey,gyNoteKeys:[null,d.gyNoteKey]}]};
   storySessions.push(session);currentStorySessionId=session.id;renderSsTurns();
   const turns=document.getElementById('ssTurns');
   const versions=[turns.querySelectorAll('.gyrv-chip').length];
   for(const dir of [-1,1]){swipeSsTurn('turn',dir);versions.push(turns.querySelectorAll('.gyrv-chip').length)}
   const tagged=gySplitPresetBlock({__gyNote:{}},'<thinking><!-- begin_of_Subtext_think -->示例<!-- end_of_Subtext_think --></thinking>正文');
   gyVaultSetOn(false);
   const off=gyBuiltinsPreset.prepare(api,{f:'日记',d:''})===api;
   gyVaultSetOn(true);
   return {versions,off,tagged,chapters:chapters.querySelectorAll('.gyrv-chip').length,leak:(turns.innerHTML+chapters.innerHTML).includes('RAW_LEGACY'),texts:[a,c,tr,d].map(x=>x.choices?.[0]?.message?.content || x.error?.message),partial,formats,
     chip:gyStoryChip(a),legacy:gyStoryChip({reasoningHtml:'RAW_NATIVE'}),count:gyVaultListMeta().length};
 });
 assert.deepEqual(out.versions,[1,0,1]);assert.equal(out.chapters,1);assert.equal(out.leak,false);
 assert.equal(out.tagged,'正文');assert.ok(out.off);
 assert.deepEqual(out.texts,['第一章','{"text":"结果"}','{"text":"结果"}','第一段正文']);
 assert.ok(out.partial.length && out.partial.every(v=>'第一段正文'.startsWith(v)));
 assert.match(out.chip,/gyrv-chip/);
 assert.equal(out.legacy,'');assert.equal(out.count,4);
 [/人物所求/,/谁看得到/,/交付/,/下一拍/].forEach((r,i)=>assert.match(sent[i],r));
 [/写给谁/,/写给谁/,/下一拍/,/自主行动/,/谁看得到/,/接话/].forEach((r,i)=>assert.match(out.formats[i],r));
 console.log('PASS rain scenes');
}finally{await b.close()}
