import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import assert from 'node:assert/strict';

import {mkdir} from 'node:fs/promises';
const out='文档/小手机全屏复查';
await mkdir(out,{recursive:true});
const browser=await launchBrowser(chromium);
try {
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route(/^https?:/,r=>r.abort());
    await p.goto(fileUrl(process.cwd()+'/index.html'));
    await p.waitForFunction(()=>window.__guyuBooted && window.__gyPmResponsiveLoaded);
    await p.waitForTimeout(700);
    await p.evaluate(async()=>{
        AUTO_FEATURE_DEFS.forEach(d=>setAutoFeature(d.key,false,true));
        myCharacters=Array.from({length:30},(_,i)=>({id:'c'+i,name:'联系人'+i,greetings:[]}));
        chatListViewMode='list';
        gyPmSet(true,true);
        await gyPmHomeLoad();
        gyPmUnlock();
        gyPmPage(1);
    });
    const cdp=await p.context().newCDPSession(p);
    const send=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y:318}]});
    const drag=async right=>{
        await p.waitForTimeout(520);
        await send('touchStart',right?380:45);
        await send('touchMove',right?320:110);
        await send('touchMove',right?180:245);
    };
    const desktop=()=>p.evaluate(()=>{
        const home=document.querySelector('#gyPmHome'),pages=home.querySelector('.pm-pages');
        return [home.classList.contains('pm-back-preview'),pages.clientWidth?pages.scrollLeft/pages.clientWidth:null,
            document.getElementById('gyPmBar').style.translate,document.body.classList.contains('gyphm-app')];
    });
    await p.waitForTimeout(700);
    await p.evaluate(()=>gyPmOpen('set'));
    await drag(false);
    await p.screenshot({path:out+'/设置返回中.png'});
    assert.deepEqual(await desktop(),[true,2,'200px',true]);
    await send('touchCancel');
    assert.deepEqual(await desktop(),[false,null,'',true]);
    // A backgrounded app may resume long after the final frame was scheduled.
    await drag(false);
    await send('touchEnd');
    await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
    await p.waitForTimeout(420);
    assert.deepEqual(await desktop(),[false,null,'',true]);
    assert.equal(await p.locator('body > .gy-back-preview').count(),0);
    await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    await drag(true);
    assert.deepEqual(await desktop(),[true,2,'-200px',true]);
    await send('touchEnd');
    await p.waitForTimeout(450);
    assert.deepEqual(await desktop(),[false,2,'',false]);
    await p.evaluate(()=>gyPmOpen('chat'));
    await p.waitForTimeout(480);
    await p.evaluate(()=>{
        const list=document.getElementById('chatListVertical');
        list.scrollTop=170;
        const row=[...list.children].find(n=>n.getBoundingClientRect().bottom>list.getBoundingClientRect().top);
        window.expectedRow=row.getBoundingClientRect().top;
        switchChatSession('c4');
        document.getElementById('chatInput').value='测试草稿';
    });
    await drag(false);
    await p.screenshot({path:out+'/聊天返回中.png'});
    const rows=p.locator('body > .gy-back-preview .chat-list-row');
    assert(await rows.count()>0 && await rows.count()<=32);
    const alignment=await rows.first().evaluate(row=>[row.getBoundingClientRect().top,expectedRow,row.style.marginTop,getComputedStyle(row).marginTop,row.parentElement.style.cssText]);
    assert(Math.abs(alignment[0]-alignment[1])<2,JSON.stringify(alignment));
    await send('touchCancel');
    assert.equal(await p.locator('#chatInput').inputValue(),'测试草稿');
    await drag(false);
    await send('touchEnd');
    await p.waitForTimeout(550);
    assert.equal(await p.evaluate(()=>chatListShowingList),true);
    assert.equal(await p.locator('#chatListVertical').evaluate(e=>e.scrollTop),170);
    assert.deepEqual(errors,[]);
    console.log('PASS launcher reveal, both edges, cancellation, chat preview, draft and list scroll');
} finally {await browser.close()}
