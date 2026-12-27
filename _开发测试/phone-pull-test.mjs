import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const out='文档/小手机全屏复查';
await mkdir(out,{recursive:true});
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const b=await launchBrowser(chromium),p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
try{
await p.route(/^https?:/,r=>r.abort());const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));await p.goto(fileUrl(process.cwd()+'/index.html'));await p.waitForFunction(()=>window.__guyuBooted&&window.__gyPmResponsiveLoaded);await p.waitForTimeout(700);
await p.evaluate(async()=>{AUTO_FEATURE_DEFS.forEach(d=>setAutoFeature(d.key,false,true));myCharacters=[{id:'t',name:'林知夏',avatarImg:'./img/phone-cat/cat-app-characters.png',worldbooks:[]},{id:'a',name:'晚风'}];globalChats.t=Array.from({length:4},(_,i)=>({sender:i%2?'me':'t',text:['今天要去哪里？','出去散散步吧。','好呀，一起去公园。','那我们等会见。'][i],timestamp:Date.now(),read:true}));chatListViewMode='list';switchMainView('settings');gyPmSet(true,true);await gyPmHomeLoad();gyPmUnlock();gyPmResponsiveSync()});

p.setDefaultTimeout(3000);

const cdp=await p.context().newCDPSession(p);
const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y}]});
const drag=async(x,y,dx,dy,end='touchEnd')=>{
    await touch('touchStart',x,y);
    for(const n of [.25,.6,1])await touch('touchMove',x+n*dx,y+n*dy);
    if(end)await touch(end);
    await p.waitForTimeout(360);
};
const sh=p.locator('#gyPmSheet'),nc=p.locator('#gyPmNC');
await p.waitForTimeout(550);
await drag(295,18,0,22);
assert(!await sh.isVisible(),'short pull');
for(const [x,y] of [[205,550],[270,117],[282,354]]){
    await drag(x,y,1,39);
    assert(await sh.isVisible(),'short pull away from system bar '+y);
    await p.evaluate(()=>gyPmCloseSheet());
    assert(!await p.evaluate(()=>document.body.classList.contains('gyphm-app')),'no accidental app launch');
}
for(const [x,y] of [[88,124],[105,442],[32,610]]){
    await drag(x,y,2,48);
    assert(await nc.isVisible(),'notification pull at '+y);
    await p.evaluate(()=>gyPmNC(false));
}
await drag(295,18,0,300,null);
const r=await sh.locator('.box').boundingBox();
assert(r && r.y<0 && Math.abs(r.y+r.height-352)<4, JSON.stringify(r));
await touch('touchCancel');
assert(!await sh.isVisible(),'cancel');
await drag(295,18,0,240);
assert(await sh.isVisible(),'control center');
await p.screenshot({path:out+'/下拉控制中心.png'});
const handle=await p.locator('.cat-pull-handle').boundingBox();
await drag(195,handle.y+12,0,-35);
assert(await sh.isVisible(),'handle cancelled');
await drag(145,72,0,-42);
assert(await sh.isVisible(),'short upward drag');
await drag(195,handle.y+12,0,-175);
assert(!await sh.isVisible(),'upward close');
await drag(95,19,0,240);
assert(await nc.isVisible(),'notifications');
await p.evaluate(()=>gyBack('test'));
await p.evaluate(()=>gyPmOpen('set'));
await p.waitForTimeout(400);
await drag(310,18,-200,5);
assert(!await sh.isVisible() && await p.locator('#pmCatSettings').isVisible(),'horizontal gesture');
await drag(235,57,1,38);
assert(await sh.isVisible(),'open over app');
for(const label of ['小手机亮度','音乐盒音量']){
    const input=p.getByLabel(label,{exact:true});
    const range=await input.boundingBox();
    await drag(range.x+range.width/2,range.y+12,0,range.height*.61);
    const value=Number(await input.inputValue());
    assert(value<(label==='小手机亮度'?65:45) && value>15,label+' '+value);
    if(label==='音乐盒音量')assert.equal(await p.evaluate(()=>gymState().volume),value/100);
}
const pages=await p.locator('.cat-pages').boundingBox();
await drag(325,pages.y+120,-256,0);
assert(await p.locator('.cat-pages').evaluate(el=>el.scrollLeft>el.clientWidth*.8),'second page');
await p.locator('.cat-panel footer button').last().click();
assert(await p.locator('.cat-pages').evaluate(el=>el.scrollLeft>el.clientWidth*1.8),'third page');
await p.locator('.cat-panel footer button').first().click();
assert(await sh.isVisible(),'brightness adjustment');
await p.evaluate(()=>gyBack('test'));
assert(!await sh.isVisible() && await p.locator('#pmCatSettings').isVisible(),'return from controls');
await p.evaluate(()=>{gyPmHome();gyPmBeauty()});
await drag(310,18,0,260);
assert(await p.locator('#gyPmSheet .cat-layout').isVisible(),'modal remains on top');
await p.evaluate(()=>gyPmCloseSheet());
await drag(315,510,-240,0);
assert(await p.locator('.pm-pages').evaluate(el=>el.scrollLeft>el.clientWidth*1.5),'launcher paging');
await p.evaluate(()=>{gyPmHome();gyPmLockNow(true)});
await drag(310,18,0,260);
assert(!await sh.isVisible() && await p.locator('.pm-lock').isVisible(),'lock screen');
assert.deepEqual(errors,[]);
console.log('PASS pull distance, cancel, both sides, swipe up, settings, slider, lock');
}finally{await b.close()}