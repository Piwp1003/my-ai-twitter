import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const out='文档/谷雨界面预览-426';
const preview=process.argv.includes('--preview');
if(preview) await mkdir(out,{recursive:true});
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const b=await launchBrowser(chromium),p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
try{
// 保持在午间，避免早安插件恰好在群聊模拟请求期间触发。
await p.clock.setFixedTime(new Date(2026,11,29,12,30));
await p.route(/^https?:/,r=>r.abort());const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));await p.goto(fileUrl(process.cwd()+'/index.html'));await p.waitForFunction(()=>window.__guyuBooted&&window.__gyPmResponsiveLoaded&&window.__gyPlayReady);await p.waitForTimeout(700);
await p.evaluate(async()=>{document.documentElement.classList.add('native-host');GYX.set('gyxPet',false);AUTO_FEATURE_DEFS.forEach(d=>setAutoFeature(d.key,false,true));myCharacters=[{id:'t',name:'林知夏',handle:'@linxia',avatarImg:'./img/phone-cat/cat-app-characters.png',worldbooks:[]},{id:'a',name:'晚风'}];globalChats.t=Array.from({length:4},(_,i)=>({sender:i%2?'me':'t',text:['今天要去哪里？','出去散散步吧。','好呀，一起去公园。','那我们等会见。'][i],timestamp:Date.now(),read:true}));chatListViewMode='list';switchMainView('settings');});
p.setDefaultTimeout(3000);


const shot=async(name,sel)=>{await p.waitForTimeout(500);if(preview)await p.screenshot({path:out+'/'+name+'.png',style:'#gyxPet{visibility:hidden!important}'});assert(await p.locator(sel).first().isVisible(),name);};

await p.evaluate(()=>gyOpenControlCenter('alive'));
await p.locator('#gyAliveRepeat').check();
assert(await p.evaluate(()=>isAutoOn('gyNoRepeat')));
await shot('alive','#gyAliveRepeat');
await p.selectOption('#gyAliveCharacter','a');
await p.click('#gyAliveCuriosity');
await shot('curiosity','#gmbInterest');
assert.match(await p.innerText('#gmbDialogTitle'),/晚风/);
await p.locator('#gmbInterest input[name=enabled]').uncheck();
await p.click('#gmbConfirm');
await p.waitForFunction(()=>!document.getElementById('gmbDialog').open);
assert(!await p.evaluate(()=>gyCuriosity.options(myCharacters[1]).enabled));
assert(await p.isVisible('#gyAliveCuriosity'));
await p.evaluate(()=>{
  myCharacters=['明','夏','月','夜'].map((name,i)=>({name,id:i+1}));
  window.g={id:'g_test',members:[1,2,3,4],name:'朋友们',speakOrder:'natural'};
  groupChats.push(g);
  globalChats[g.id]=[{sender:'me',text:'周末去哪儿？',timestamp:Date.now()}];
  switchMainView('chat');switchChatSession(g.id);gyGroup.settings(g);
  const picker=document.querySelector('#gyNaturalReplyCount');
  picker.value='4';picker.dispatchEvent(new Event('change'));
  window.testCalls=[];
  sendChatRequest=async(api,content)=>{
    testCalls.push(JSON.stringify(content));
    const replies=[{by:1,text:'去公园吧，听说「城南，花市」开了，我还没去过呢。'},{by:1,text:'又是我'},{by:2,text:'我带相机'},{by:3,text:'十点见？'},{by:4,text:'我想多睡一会'}];
    return {choices:[{message:{content:JSON.stringify({replies})}}]};
  };
});
await p.evaluate(()=>gyGroup.run(g,'周末去哪儿？',{},gyGroup.begin(g)));
const result=await p.evaluate(()=>({rows:globalChats[g.id].slice(1),calls:testCalls}));
assert.equal(result.calls.length,1);
assert.match(result.calls[0],/4 位不同成员/);
assert.equal(new Set(result.rows.map(r=>r.sender)).size,4);
assert(!result.rows.some(r=>r.text==='又是我'));
assert(result.rows.some(r=>r.text.includes('「城南，花市」')));
assert(result.rows.length>4);
await shot('group','#chatMessagesArea');
assert.deepEqual(errors,[]);
console.log('PASS style, curiosity save, 4 speakers, short messages and quotes');
}finally{await b.close()}
