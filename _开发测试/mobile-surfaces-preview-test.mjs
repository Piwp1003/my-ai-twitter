import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const out='文档/谷雨界面预览-426';
await mkdir(out,{recursive:true});
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const b=await launchBrowser(chromium),p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
try{
await p.route(/^https?:/,r=>r.abort());const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));await p.goto(fileUrl(process.cwd()+'/index.html'));await p.waitForFunction(()=>window.__guyuBooted&&window.__gyPmResponsiveLoaded&&window.__gyPlayReady);await p.waitForTimeout(700);
await p.evaluate(async()=>{document.documentElement.classList.add('native-host');GYX.set('gyxPet',false);AUTO_FEATURE_DEFS.forEach(d=>setAutoFeature(d.key,false,true));myCharacters=[{id:'t',name:'林知夏',handle:'@linxia',avatarImg:'./img/phone-cat/cat-app-characters.png',worldbooks:[]},{id:'a',name:'晚风'}];globalChats.t=Array.from({length:4},(_,i)=>({sender:i%2?'me':'t',text:['今天要去哪里？','出去散散步吧。','好呀，一起去公园。','那我们等会见。'][i],timestamp:Date.now(),read:true}));chatListViewMode='list';switchMainView('settings');});
p.setDefaultTimeout(3000);


const shot=async(name,sel)=>{await p.waitForTimeout(500);await p.screenshot({path:out+'/'+name+'.png',style:'#gyxPet{visibility:hidden!important}'});assert(await p.locator(sel).first().isVisible(),name);};
await p.evaluate(()=>{switchMainView('chat');switchChatSession('t')});await p.waitForTimeout(300);
await p.evaluate(()=>{
  document.dispatchEvent(new Event('pause'));
  globalChats.t.push({sender:'t',text:'我在门口等你。',timestamp:Date.now()});
  document.dispatchEvent(new Event('visibilitychange'));
});
await p.locator('#chatMessagesArea').getByText('我在门口等你。',{exact:false}).first().waitFor();
await p.evaluate(()=>showChatContextMenu({preventDefault(){},pageX:270,pageY:340},3));
await shot('menu','#chatContextMenu');
await p.evaluate(()=>{document.getElementById('chatContextMenu').style.display='none';globalPosts=[{id:'sample',char:myCharacters[0],text:'今天绕远路回家，发现江边的玉兰开了。下次带上相机。 #沿着江边散步时遇见的春天#',timestamp:Date.now(),replies:[],likedBy:[],stats:{likes:8,views:60,comments:0,retweets:2}}];switchMainView('tag','#沿着江边散步时遇见的春天#')});
await shot('tag','#view-tag');
await p.evaluate(()=>GYPersonalPages.open('wallet'));await shot('wallet','#userProfileModal');
await p.evaluate(()=>{closeModal('userProfileModal');GYConfirmed.open('letters')});await shot('letters','#gyConfirmedPages');
await p.evaluate(()=>{GYConfirmed.close();gyOpenControlCenter('features')});await p.waitForTimeout(500);
console.log('clicking ai');await p.locator('#gsuControlTabs [data-gsu-tab=ai]').click({timeout:5000});await shot('ai','#setPanel-auto');assert((await p.locator('#settingsTitle').boundingBox()).y>=52);
await p.evaluate(async()=>{gyPmSet(true,true);await gyPmHomeLoad();gyPmUnlock();gyPmResponsiveSync();gyPmOpen('home')});await shot('twitter','#gyPmXHead');
const cdp=await p.context().newCDPSession(p);
const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y}]});
const drag=async(x,y,dx,dy,end='touchEnd')=>{
    await touch('touchStart',x,y);
    for(const n of [.25,.6,1])await touch('touchMove',x+n*dx,y+n*dy);
    if(end)await touch(end);
    await p.waitForTimeout(360);
};

await drag(55,510,100,3);
await shot('drawer','#gyPmXDr.on .pane');
assert.equal((await p.locator('#gyPmXDr.on .pane').boundingBox()).x,0);
await p.evaluate(()=>{gyBack('test')});
await p.waitForTimeout(400);
await p.evaluate(()=>{gyPmHome();gyPmOpen('set');switchMainView('ai-enhance')});
await p.waitForTimeout(500);
assert(await p.locator('#gsuControlTabs [data-gsu-tab=ai]').isVisible(),'phone ai');
assert.deepEqual(errors,[]);
const gallery=await b.newPage({viewport:{width:1242,height:1800}});
const items={menu:'长按消息',tag:'标签详情',wallet:'钱包与银行卡',letters:'信件与日记',twitter:'小手机 · 推特',drawer:'右滑展开左侧栏'};
await writeFile(out+'/index.html','<!doctype html><meta charset=utf-8><title>谷雨界面预览</title><style>body{margin:0;background:#edf3f7;display:grid;grid-template-columns:repeat(3,390px);gap:18px;padding:18px;font:600 19px/38px Microsoft YaHei;color:#24445a}img{display:block;border-radius:18px}</style>'+Object.entries(items).map(([id,title])=>'<div>'+title+'<img width="390" src="'+id+'.png"></div>').join(''));
await gallery.goto(fileUrl(process.cwd()+'/'+out+'/index.html'));
await gallery.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
await gallery.screenshot({path:out+'/overview.png',fullPage:true});
console.log('PASS preview');

}finally{await b.close()}
