import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';

const browser=await launchBrowser(chromium);
try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:/,r=>r.abort());
    await page.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));
    await page.goto(fileUrl(path.resolve('index.html')));
    await page.waitForFunction(()=>window.__gyPlayReady && window.__gyBackNavLoaded && window.gyUnifiedGameHallOpen);
    await page.evaluate(()=>GYS.ready());
    await page.waitForTimeout(700);
    await page.evaluate(()=>{
        GYX.set('gyxBrief',false);
        setAutoFeature('helpPop',false,true);
        myCharacters=[{id:'long',name:'长记录',persona:'测试',greetings:[]}];
        globalChats.long=Array.from({length:500},(_,i)=>({
            sender:i%2?'me':'long',text:'消息 '+i+' 测试长聊天的滚动位置。',timestamp:Date.now()-600000+i*1000,read:true
        }));
        chatListViewMode='list';chatListShowingList=true;
        switchMainView('chat');switchChatSession('long');
        document.getElementById('chatInput').value='不要丢掉这段草稿';
    });
    await page.waitForTimeout(500);
    const messages=page.locator('#chatMessagesArea');
    await messages.evaluate(el=>el.scrollTop=Math.floor(el.scrollHeight/2));
    await page.waitForTimeout(250);
    const y=await messages.evaluate(el=>el.scrollTop);
    assert(y>0);
    const snapshot=()=>page.evaluate(()=>globalChats.long.map(m=>[m.sender,m.text,m.timestamp]));
    const before=await snapshot();
    assert.equal(before.filter(([,text])=>text?.startsWith('消息 ')).length,500);
    console.log('Extra messages on entry:',before.filter(([,text])=>!text?.startsWith('消息 ')).map(([sender,text])=>[sender,text?.slice(0,55)]));
    const cdp=await page.context().newCDPSession(page);
    const touch=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y:370}]});
    const costs=[];
    for(let i=0;i<8;i++){
        await touch('touchStart',70);
        await touch('touchMove',130);
        await touch('touchMove',220);
        assert.equal(await page.locator('#view-chat').evaluate(e=>e.style.translate),'150px');
        costs.push(await page.evaluate(()=>document.querySelectorAll('body > [inert] .chat-msg-row').length));
        await touch('touchCancel');
        assert.equal(await page.locator('#view-chat').evaluate(e=>e.style.translate),'');
    }
    assert(costs.every(n=>n===0));
    assert.equal(await messages.evaluate(el=>el.scrollTop),y);
    assert.equal(await page.locator('#chatInput').inputValue(),'不要丢掉这段草稿');
    assert.deepEqual(await snapshot(),before);
    await page.evaluate(()=>{gyBack('test');switchMainView('miniHub');gyUnifiedGameHallOpen('classic')});
    await page.waitForSelector('#gghBack:not([data-gy-page-back])',{timeout:6000});
    await page.evaluate(()=>gyBack('test'));
    assert(await page.locator('#gghBack[data-gy-page-back]').isVisible());
    await page.evaluate(()=>gyBack('test'));
    assert(await page.locator('#gyGameHall').isHidden());
    await page.evaluate(()=>gyImageHubOpen('gallery'));
    await page.waitForSelector('#gyImageHub',{timeout:6000});
    await page.evaluate(()=>gyBack('test'));
    assert(await page.locator('#gyImageHub').isHidden());
    assert(await page.locator('#view-mini-hub').isVisible());
    assert.deepEqual(errors,[]);
    console.log('PASS 500 messages, eight interrupted drags, scroll position, draft, game hall and gallery');
} finally {await browser.close();}
