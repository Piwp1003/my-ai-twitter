import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const b=await launchBrowser(chromium);
try {
 const p=await b.newPage({viewport:{width:390,height:844}});
 // Test reply batching while the character is awake. iMessage suppresses ordinary replies from 02:00 to 07:00.
 const noon=new Date();
 noon.setHours(12,0,0,0);
 await p.clock.install({time:noon});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 p.on('dialog',d=>d.accept());
 await p.route(/^https?:/,r=>r.abort());
 await p.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));
 await p.goto(fileUrl(path.resolve('index.html')));
 await p.waitForFunction(()=>window.__gyPlayReady && window.gysWxState && window.gysImState);
 await p.evaluate(()=>GYS.ready());
 await p.evaluate(()=>{
    setAutoFeature('helpPop',false,true);
    setAutoFeature('gyNoRepeat',true,true);
    myCharacters=[{id:'a',name:'青',persona:'温和'},{id:'b',name:'蓝',persona:'沉默'}];
    globalChats={a:[],b:[]};
    getApiMain=getApiConfig=()=>({key:'fixture'});
    enableStreaming=false;
    setAutoFeature('aliveMood',true,true);
    setAutoFeature('aliveOffline',false,true);
    const log=globalChats.a;
    const say=text=>log.push({sender:'me',text,timestamp:Date.now()});
    say('明晚七点见');say('说错了，八点见');say('哈哈');
    const hints=getChatNaturalnessPrompt('a','online');
    if(!hints.includes('最后的更正')||!hints.includes('别漏掉'))throw Error('batch hints');
    say('票我找到了');
    if(!getChatNaturalnessPrompt('a','online').includes('已经解决'))throw Error('resolved');
    window.bubbles={choices:[{message:{content:JSON.stringify({
        replies:[{text:'知道啦',delay:0.05},{text:'旧回复第二条',delay:0.65}],
        mood:-4,moodWhy:'旧情绪',stateUpdate:'旧状态'
    })}}]};
    callChatCompletionAPI=async()=>bubbles;
    window.running=triggerAIBatchReply('a','票我找到了');
 });
 await p.waitForFunction(()=>globalChats.a.some(m=>m.sender==='a'));
 await p.evaluate(async()=>{
    const log=globalChats.a;
    log.push({sender:'me',text:'等等，改天吧',timestamp:Date.now(),readBy:[]});
    await running;
    if(log.at(-1).sender!=='me'||log.at(-1).readBy.length||myCharacters[0].mood?.why==='旧情绪'||
       myCharacters[0].lifeState?.activity==='旧状态')throw Error('stale main reply or side effect');
    callChatCompletionAPI=async()=>{
        log.push({sender:'me',text:'换个话题',timestamp:Date.now()});
        return bubbles;
    };
    await triggerAIBatchReply('a','等等，改天吧');
    if(log.at(-1).text!=='换个话题')throw Error('stale API response');
    globalChats.a=[];
 });
 for(const app of ['wechat','imsg']){
    await p.evaluate(app=>{
       const wx=app==='wechat';
       const d=wx?gysWxState():gysImState();
       window.api=wx?gysWx:gysIm;
       window.thread=d.th['c:a']={id:'c:a',kind:'dm',members:['c:a'],who:'c:a',msgs:[],at:Date.now(),sched:[]};
       if(wx)gysWechatOpen('chats');else gysImsgOpen();
       api.open(thread.id);
       window.send=text=>{document.getElementById(wx?'wxIn':'imIn').value=text;return api.send(thread.id)};
       window.count=0;
       GYX.ask=async prompt=>{
           if(!prompt.includes('紧接最新消息'))return '';
           return JSON.stringify(++count===1?[{text:'收到'},{text:'旧消息不应继续发送'}]:[{text:'好，改天见'}]);
       };
       send('今晚见');
    },app);
    await p.waitForFunction(()=>thread.msgs.some(m=>m.text==='收到'));
    await p.evaluate(()=>send('改天吧'));
    await p.waitForFunction(()=>thread.msgs.some(m=>m.text==='好，改天见')&&!thread.typing);
    assert.deepEqual(await p.evaluate(()=>thread.msgs.filter(m=>m.from==='c:a').map(m=>m.text)),['收到','好，改天见']);
    await p.evaluate(app=>GYS.close(app),app);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS corrections, resolved requests, interruption during typing and model response, WeChat and iMessage');
} finally {await b.close()}
