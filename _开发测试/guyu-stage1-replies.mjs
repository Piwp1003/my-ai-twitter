import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const b=await launchBrowser(chromium);
try{
 const p=await b.newPage();
 await p.route(/^https?:/,r=>r.abort());
 await p.goto(fileUrl(process.cwd()+'/index.html'));
 await p.waitForFunction(()=>window.__guyuBooted && window.gyBuiltinsPreset);
 const result=await p.evaluate(()=>{
   const select=document.getElementById('chatReplyStyleModeSelect');
   function set(mode){select.value=mode;toggleChatReplyStyleFieldsVisibility(true)}
   chatMsgCountMin=3;chatMsgCountMax=5;chatWordLimit=87;
   set('limited');
   const rows=['今天有空吗？我想出去。','楼下新开了一家店。听说很好吃。','一起去吧'].map(text=>({text}));
   const natural=getChatMultiReplyBlock();
   const counts=[rows,[...rows,rows[1]],[...rows,...rows.slice(0,2)]].map(r=>gyExpandChatReplies(r,'online').length);
   const group=gyExpandChatReplies(rows,'online',true).length;
   set('random');
   const orig=Math.random;
   let random;
   try{random=[0,.5,.999].map(x=>{Math.random=()=>x;return getChatMultiReplyBlock()})}finally{Math.random=orig}
   chatMsgCountMax=91007;
   const sentinel=getChatMultiReplyBlock();
   chatMsgCountMax=5;
   set('free');
   const free=[getChatMultiReplyBlock(),getChatRegenReplyBlock()];
   const count=gyExpandChatReplies([rows[0]],'online').length;
   const hidden=document.getElementById('chatReplyLimitedFields').style.display;
   const ticket={};gyVaultSetOn(true);
   gyBuiltinsPreset.planSettings({enabled:true,mode:1});
   gyBuiltinsPreset.apply([{role:'user',content:'hi'}],{f:'聊天',d:''},'test',ticket);
   gyWorkshopPlans.adapt={common:true,model:'DeepSeek',check:true};
   gyBuiltinsPreset.planSettings({enabled:true,mode:'custom',taskModes:{'聊天':1}});
   const requests=['聊天','翻译','聊天','游戏'].map((f,i)=>{
     const t={};
     gyBuiltinsPreset.apply([{role:'user',content:'test'}],{f,d:''},i===2?'claude':'deepseek-v3',t);
     return t.usage||null;
   });
   return {requests,sentinel,usage:ticket.usage,counts,natural,random,free,group,count,hidden,name:ticket.name};
 });
 assert.doesNotMatch(result.sentinel,/91007|本轮回复[0-9]+条/);
 assert.deepEqual(result.requests[0].adapt,['通用','DeepSeek','本轮演绎检查']);
 assert.deepEqual(result.requests[1].adapt,[]);
 assert.equal(result.requests[1].mode,'功能模式');
 assert.deepEqual(result.requests[2].adapt,['通用','本轮演绎检查']);
 assert.equal(result.requests[3],null);
 assert.deepEqual(result.usage.adapt,[]);
 assert.equal(result.usage.mode,'独立叙事');
 assert.ok(result.usage.entries.includes('清和'));
 assert.equal(result.usage.task,'聊天');
 assert.deepEqual(result.counts,[3,4,5]);assert.equal(result.group,3);
 assert.match(result.natural,/3到5条/);
 result.random.forEach((s,i)=>{assert.ok(s.includes('本轮回复'+(i+3)+'条'));assert.match(s,/87字/)});
 for(const s of result.free)assert.doesNotMatch(s,/87字|3到5条|1到4条/);
 assert.equal(result.count,1);assert.equal(result.hidden,'none');assert.equal(result.name,'春山集');
 console.log('PASS 3/4/5 natural, random, free, group and fixed rain');
}finally{await b.close()}
