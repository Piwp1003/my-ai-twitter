import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
const worker=(await import('data:text/javascript;base64,'+fs.readFileSync('worker.js').toString('base64'))).default;
const kv=new Map(), env={AUTH_TOKEN:'test',PROACTIVE_KV:{get:k=>kv.get(k),put:(k,v)=>kv.set(k,v)}};
const ackIds=async ids=>worker.fetch(new Request('https://test.invalid/ack',{method:'POST',headers:{Authorization:'Bearer test'},body:JSON.stringify({ids})}),env);
kv.set('pending',JSON.stringify([{id:'older'}]));
assert.equal((await ackIds([])).status,400);
assert.equal(JSON.parse(kv.get('pending')).length,1);
const prompts=[];
globalThis.fetch=async(url,opts)=>{
 prompts.push(opts.body);
 await ackIds(['older']);
 return Response.json({choices:[{message:{content:'白夜行看完了吗？'}}]});
};
const sync=async (follow,social)=>{
 const r=await worker.fetch(new Request('https://test.invalid/sync',{method:'POST',headers:{Authorization:'Bearer test'},body:JSON.stringify({apiUrl:'https://test.invalid',apiKey:'fixture',characters:[{id:123,name:'林',recentHistory:[{sender:'user',text:'早',timestamp:Date.now()-120000}],chatFreq:{interval:1,unit:'minute'},follow,social}]})}),env);
 assert.equal(r.status,200);
};
const hint={id:'abc',topic:'白夜行',due:Date.now()-1,expires:Date.now()+3600000};
let job;
await sync(hint,{count:1,until:Date.now()+600000});
await worker.scheduled({},env,{waitUntil:p=>job=p});
await job;
assert.equal(prompts.length,0);
await sync(hint,{count:1,until:0});
await worker.scheduled({},env,{waitUntil:p=>job=p});
await job;
assert.equal(JSON.parse(kv.get('state')).characters[0].social.count,2);
assert(prompts[0]?.includes('白夜行'));
assert.equal(JSON.parse(kv.get('pending')).length,1);
assert.equal(JSON.parse(kv.get('pending'))[0].followId,'abc');
await sync(hint);
assert(!JSON.parse(kv.get('state')).characters[0].follow);
console.log('PASS worker sync, prompt, pending and duplicate suppression');
const b=await launchBrowser(chromium);
try{
 const p=await b.newPage();
 p.setDefaultTimeout(15000);
 p.on('console',m=>{if(m.text().includes('好奇事项'))console.log(m.text())});
 p.on('pageerror',e=>console.log(e.message));
 p.on('dialog',d=>d.dismiss());
 await p.route(/^https?:/,r=>r.abort());
 await p.addInitScript(()=>{localStorage.setItem('gySoftOn','1');localStorage.setItem('gyPlayOn','1')});
 await p.goto(fileUrl(path.resolve('index.html')));
 await p.waitForFunction(()=>window.__guyuBooted && window.gysIm && window.gysWx);
 await p.evaluate(()=>GYS.ready());
 await p.waitForFunction(()=>gyCuriosity.hasChannel('wechat') && gyCuriosity.hasChannel('imsg'));
 await p.evaluate(async()=>{
    myCharacters=[{id:123,name:'林',persona:'爱读书'}];
    const c=myCharacters[0];
    globalChats={'123':[{sender:'me',text:'在看白夜行',timestamp:Date.now()}]};
    gyCuriosity.prepare(c).commit([{topic:'白夜行',quote:'白夜行',want:'喜欢谁'}]);
    const x=c.curiosity.items[0];
    x.due=Date.now()-1;
    if(gyCuriosity.cloudHint(c))throw Error('opt-in');
    c.curiosity.options.cloud=true;
    const hint=gyCuriosity.cloudHint(c);
    if(hint?.topic!=='白夜行'||hint.quote||hint.want)throw Error('cloud hint');
    const log=globalChats['123'], before=c.curiosity, originalFetch=window.fetch;
    const pending={id:'late',charId:c.id,text:'白夜行看完了吗？',followId:hint.id,timestamp:Date.now()};
    log.push({sender:'me',text:'白夜行过几天再问我',timestamp:pending.timestamp+10});
    gyCuriosity.prepare(c);
    const due=pending.timestamp+10+3*86400000;
    if(gyCuriosity.cloudHint(c)?.due!==due)throw Error('cloud missed deferral');
    const saved=[cloudSyncEnabled,cloudWorkerUrl,cloudAuthToken];
    let ack;
    try {
        cloudSyncEnabled=true;cloudWorkerUrl='https://mock.invalid';cloudAuthToken='fixture';
        window.fetch=async(url,o)=>{
            if(url.endsWith('/pending'))return Response.json({pending:[pending]});
            if(url.endsWith('/ack'))ack=JSON.parse(o.body).ids;
            return Response.json({});
        };
        await fetchPendingFromCloud();
        if(ack?.[0]!=='late' || log.length!==2 || c.curiosity.items[0].count)throw Error('stale cloud message');
    } finally {
        [cloudSyncEnabled,cloudWorkerUrl,cloudAuthToken]=saved;
        window.fetch=originalFetch;log.length=1;c.curiosity=before;
    }
    gyCuriosity.cloudReceived(c,{followId:hint.id,timestamp:Date.now()});
    if(gyCuriosity.cloudHint(c))throw Error('cooldown');
    getApiConfig=()=>({key:'test',url:'https://test.invalid'});
    window.calls=[];
    window.reply={text:'你好'};
    // 模拟白天，避免凌晨 2–7 点的 iMessage 睡眠模式按设计延迟回复。
    Date.prototype.getHours=()=>10;
    isInQuietHours=()=>false;
    sendChatRequest=async(api,prompt)=>{
        calls.push(prompt);
        return {choices:[{message:{content:JSON.stringify([reply])}}]};
    };
    for(const k of ['im','wx']) await GY_AUTONOMY_ACTIONS.find(a=>a.key==='gys_'+k+'_text').run(c);
    gysWechatOpen('chats');gysWx.open('c:123');
    if(!gyCuriosity.phone(c,'wechat',gysWxState().th['c:123']))throw Error('channel not ready '+JSON.stringify([gyCuriosity.hasChannel('wechat'),gyCuriosity.options(c),!!gysWxState().th['c:123']]));
 });
 await p.waitForSelector('#wxIn');
 await p.evaluate(()=>{
   window.reply={text:'在练什么曲子',curiosity:[{topic:'钢琴',quote:'学钢琴',want:'想听成品'}]};
   document.getElementById('wxIn').value='最近在学钢琴';
   gysWx.send('c:123');
   if(gysWxState().th['c:123'].msgs.at(-1).from!=='me')throw Error('send failed');
 });
 await p.waitForFunction(()=>myCharacters[0].curiosity.items[0].topic==='钢琴').catch(async e=>{
   console.log(await p.evaluate(()=>({calls:calls.map(x=>x.includes('TA 想了解你')),msgs:gysWxState().th['c:123']?.msgs.map(m=>m.text),same:GYS.charOf('c:123')===myCharacters[0],items:myCharacters[0].curiosity.items.map(x=>x.topic)})));
   throw e;
 });
 await p.evaluate(async()=>{
    const c=myCharacters[0], x=c.curiosity.items[0];
    x.due=Date.now()-10;
    if(gyCuriosity.cloudHint(c))throw Error('external data in cloud');
    window.reply={text:'钢琴练得怎么样了？',curiosity:[{action:'asked',id:x.id}]};
    await GY_AUTONOMY_ACTIONS.find(a=>a.key==='gys_im_text').run(c);
    if(!calls.at(-1).includes('想听成品')||!c.curiosity.items[0].count)throw Error('imsg cross channel');
    gysImsgOpenThread('c:123');
 });
 await p.waitForSelector('#imIn');
 await p.evaluate(()=>{
    window.reply={text:'去哪呀',curiosity:[{topic:'旅游',quote:'想去旅游',want:'想知道目的地'}]};
    document.getElementById('imIn').value='我想去旅游';
    gysIm.send('c:123');
 });
 await p.waitForFunction(()=>myCharacters[0].curiosity.items[0].topic==='旅游');
 await p.evaluate(async()=>{
   const c=myCharacters[0],x=c.curiosity.items[0];
   x.due=Date.now()-1;
   const source=gysWxState().th['c:123'];
   const pivot={from:'me',text:'换个话题吧',at:Date.now()};
   source.msgs.push(pivot);
   if(gyCuriosity.prepare(c,'proactive') || gyCuriosity.phone(c,'imsg',gysImsgState().th['c:123'],'proactive'))
       throw Error('a pivot in WeChat should also pause curiosity on other channels');
   pivot.recalled=true;
   if(!gyCuriosity.prepare(c,'proactive')?.prompt.includes('目的地'))throw Error('recalled pivot should not block follow-up');
   source.msgs.pop();
   window.reply={text:'旅游计划如何了？'};
   await GY_AUTONOMY_ACTIONS.find(a=>a.key==='gys_wx_text').run(c);
   if(!calls.at(-1).includes('目的地') || !c.curiosity.items[0].count)throw Error('wechat cross channel');
   const log=globalChats['123'];
   log.push({sender:'me',text:'钢琴的事以后不要再问了',timestamp:Date.now()});
   log.push({sender:'me',text:'今天先吃饭吧',timestamp:Date.now()+1});
   gyCuriosity.prepare(c); // simulate an API outage after the user speaks
   const stopped=c.curiosity.items.find(i=>i.topic==='钢琴');
   if(stopped.state!=='stop' || c.curiosity.items[0].state!=='open')throw Error('cross-channel refusal');
   const book=c.curiosity.items.find(i=>i.topic==='白夜行');
   book.topic='《白夜行》阅读进度';
   log.push({sender:'me',text:'我不想再聊白夜行了',timestamp:Date.now()+2});
   gyCuriosity.prepare(c);
   if(c.curiosity.items.find(i=>i.id===book.id).state!=='stop')throw Error('title refusal');
   log.push({sender:c.id,text:'好',timestamp:Date.now()+3});
   log.push({sender:'me',text:'书架上那本白夜行',timestamp:Date.now()+4});
   gyCuriosity.prepare(c).commit([{topic:'白夜行',quote:'那本白夜行',want:'想听感受'}]);
   if(c.curiosity.items.length!==3)throw Error('recreated a stopped record');
   const wx=gysWxState().th['c:123'];
   wx.msgs.push({from:'me',text:'旅游取消了',at:Date.now()+10});
   gyCuriosity.phone(c,'wechat',wx,'chat');
   if(c.curiosity.items.find(i=>i.topic==='旅游').state!=='done')throw Error('cross-channel cancellation');
   const chat=GY_AUTONOMY_ACTIONS.find(a=>a.key==='chat');
   for(const app of ['imsg','wechat']){
      GYS.chatAppOf=()=>app;
      const t=(app==='imsg'?gysImsgState():gysWxState()).th['c:123'];
      const n=t.msgs.length, start=log.length;
      let requests=0;
      sendChatRequest=async()=>{
         requests++;
         log.push({sender:'me',text:'刚回过了',timestamp:gyCuriosity.lastUser(c)+100});
         return {choices:[{message:{content:JSON.stringify([{text:'在吗'}])}}]};
      };
      if(await chat.run(c) || t.msgs.length!==n || log.length!==start+1 || requests!==1)
          throw Error('stale delivery or fallback '+app);
   }
 });
 console.log('PASS WeChat and iMessage replies, cross-channel followups, cloud opt-in and privacy');
 await p.evaluate(async()=>{
    cloudSyncEnabled=true;cloudWorkerUrl='https://mock.invalid';cloudAuthToken='fixture';
    const timestamp=Date.now(),charId=123,reactorId=456,targetPendingId='post1';
    myCharacters.push({id:reactorId,name:'周'});
    const pending=[
        {id:'comment1',type:'post_reaction',targetPendingId,reactorId,kind:'comment',text:'好呀',timestamp},
        {id:'post1',type:'post',charId,text:'去看书',timestamp},
        {id:'like1',type:'post_reaction',targetPendingId,reactorId,kind:'like',timestamp},
        {id:'chat1',type:'chat',charId,text:'晚上好',timestamp}
    ];
    globalChats['123'].push({sender:'me',text:'晚上好',timestamp});
    let ack=0,saved=false;
    window.fetch=async(url,o)=>{
        if(url.endsWith('/pending'))return Response.json({pending});
        if(url.endsWith('/ack'))ack++;
        return Response.json({});
    };
    saveAllData=async opts=>!!opts?.immediate && saved;
    await fetchPendingFromCloud();
    if(ack)throw Error('ack before save');
    const post=globalPosts.find(p=>p.cloudPendingId==='post1');
    if(post?.replies.length!==1 || post.likedBy?.length!==1)throw Error('reaction before post');
    const likes=post.stats.likes;
    saved=true;
    await fetchPendingFromCloud();
    if(ack!==1 || post.replies.length!==1 || post.stats.likes!==likes ||
       globalPosts.filter(p=>p.cloudPendingId==='post1').length!==1 ||
       globalChats['123'].filter(m=>m.cloudPendingId==='chat1').length!==1)throw Error('cloud redelivery');
    pending.splice(0,2,{...pending[0],id:'comment2',text:'一起去'});
    await fetchPendingFromCloud();
    if(post.replies.length!==2 || ack!==2)throw Error('later reaction batch');
    globalChats['123'].push({sender:'me',text:'让我静静',timestamp:Date.now()});
    pending.splice(0,pending.length,{id:'quiet-chat',type:'chat',charId,text:'还在吗',timestamp:Date.now()},
        {id:'quiet-post',type:'post',charId,text:'今天起风了',timestamp:Date.now()});
    await fetchPendingFromCloud();
    if(ack!==3 || globalChats['123'].some(m=>m.cloudPendingId==='quiet-chat') ||
       !globalPosts.some(p=>p.cloudPendingId==='quiet-post'))throw Error('pause only private outreach');
 });
 console.log('PASS cloud save failure, redelivery, out-of-order and later reactions');
}finally{await b.close()}
