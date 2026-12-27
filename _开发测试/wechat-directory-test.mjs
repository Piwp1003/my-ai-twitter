import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const out='文档/微信手机复查';
await mkdir(out,{recursive:true});
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const b=await launchBrowser(chromium),p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
try{
await p.route(/^https?:/,r=>r.abort());const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));await p.goto(fileUrl(process.cwd()+'/index.html'));await p.waitForFunction(()=>window.__guyuBooted&&window.__gyPmResponsiveLoaded&&window.__gyPlayReady);await p.waitForTimeout(700);
await p.evaluate(async()=>{AUTO_FEATURE_DEFS.forEach(d=>setAutoFeature(d.key,false,true));myCharacters=[{id:'t',name:'林知夏',avatarImg:'./img/phone-cat/cat-app-characters.png',worldbooks:[]},{id:'a',name:'晚风'}];globalChats.t=Array.from({length:4},(_,i)=>({sender:i%2?'me':'t',text:['今天要去哪里？','出去散散步吧。','好呀，一起去公园。','那我们等会见。'][i],timestamp:Date.now(),read:true}));chatListViewMode='list';switchMainView('settings');gyPmSet(true,true);await gyPmHomeLoad();gyPmUnlock();gyPmResponsiveSync()});
await p.evaluate(async()=>{await GYS.ready();GYX.set('gyxBrief',false);myCharacters='陈明,顾予安,林夏,宋晚,许久,叶晓,周末,安然,白榆,戴林,方小小,郝心,温暖'.split(',').map((name,i)=>({id:String(i),name,avatarImg:'./img/phone-cat/cat-app-characters.png'}));let D=gysWxState();myCharacters.forEach(({id},i)=>{let w='c:'+id;D.th[w]={id:w,kind:'dm',who:w,pin:i<2,mute:i===2,at:Date.now()-i*600000,msgs:[{from:w,id:'m'+id,t:'text',text:['明天见','刚到家','周末一起去看展吗'][i%3],at:Date.now()-i*600000}]}});gyPmOpen('mf_gysWechat')});
for(let k of ['chats','contacts','discover','me','thread']){
 await p.evaluate(k=>k==='thread'?gysWechatOpenThread('c:0'):GYS.tab('wechat',k),k);await p.waitForTimeout(420);await p.screenshot({path:out+'/'+k+'.png'});
 assert(await p.locator('#gys_wechat').evaluate(el=>el.clientWidth>=el.scrollWidth));
 if(k==='contacts'){
  assert.equal(await p.locator('.wx-index button').count(),29);
  assert.equal(await p.locator('.wx-directory .wx-dir-icon').count(),7);
  assert.equal((await p.locator('.wx-directory .wx-cells>div').first().boundingBox()).height,55);
  await p.locator('.wx-index').getByText('L',{exact:true}).click({timeout:2000});
  assert(await p.locator('#gys_wechat>.gys-body').evaluate(n=>n.scrollTop>100));
  await p.evaluate(()=>gysWx.letter('↑'));
 }
 if(k==='me'){
  await p.locator('.wx-code-btn').click({timeout:2500});
  await p.locator('.wx-code-card>img').waitFor({timeout:3000});
  await p.evaluate(()=>GYS.back('wechat'));
 }}
assert.deepEqual(errors,[]);
console.log('PASS mobile tabs, address book, index and profile code');
}finally{await b.close()}