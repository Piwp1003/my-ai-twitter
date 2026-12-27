import { chromium } from 'playwright';
import { launchBrowser, fileUrl } from './_launch.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';

const browser = await launchBrowser(chromium);
try {
    const p = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route(/^https?:/,r=>r.abort());
    await p.goto(fileUrl(path.resolve('index.html')));
    await p.waitForFunction(()=>window.__guyuBooted && window.__gyBackNavLoaded);
    await p.waitForTimeout(650);
    await p.evaluate(()=>{
        AUTO_FEATURE_DEFS.forEach(d=>setAutoFeature(d.key,false,true));
        window.events = [];
        window.plus = {
            key:{addEventListener:(key,cb)=>{events.push(key);window.press=cb;}},
            runtime:{quit:()=>events.push('quit')},
            nativeUI:{toast:()=>events.push('toast')}
        };
        for(let i=0;i<2;i++) document.dispatchEvent(new Event('plusready'));
        myCharacters=Array.from({length:24},(_,i)=>({id:'c'+i,name:'联系人'+i,greetings:[]}));
        chatListViewMode='list'; chatListShowingList=true;
        switchMainView('chat');
        document.getElementById('chatListVertical').scrollTop=180;
    });
    const cdp = await p.context().newCDPSession(p);
    const send = (type,x,y=310)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y}]});
    const swipe = async (xs,sel,stop=false)=>{
        await send('touchStart',xs[0]);
        for(const x of xs.slice(1)) await send('touchMove',x);
        const offset=await p.locator(sel).evaluate(el=>el.style.translate);
        if(!offset) console.log(await p.evaluate(x=>[innerWidth,viewHistory,document.elementFromPoint(x,310)?.outerHTML.slice(0,110),[...document.querySelectorAll('*')].filter(n=>n.style?.translate).map(n=>n.id||n.className),document.body.className],xs[0]),errors);
        await send(stop?'touchCancel':'touchEnd');
        if(sel==='#gys_backtest') await p.evaluate(()=>press());
        await p.waitForTimeout(550);
        assert.equal(parseFloat(offset),xs.at(-1)-xs[0],sel+' should track finger: '+offset);
        assert.equal(await p.evaluate(sel=>document.querySelector(sel)?.style.translate||'',sel),'');
    };
    await p.waitForTimeout(120);
    await p.evaluate(()=>{chatListShowingList=false;switchChatSession('c1');renderChatCharList();});
    await p.waitForTimeout(250);
    await swipe([95,150,260,105],'#view-chat');
    assert.equal(await p.evaluate(()=>chatListShowingList),false);
    await swipe([95,150,275],'#view-chat',true);
    assert.equal(await p.evaluate(()=>chatListShowingList),false);
    await swipe([95,155,295],'#view-chat');
    assert.equal(await p.evaluate(()=>chatListShowingList),true);
    assert.equal(await p.locator('#chatListVertical').evaluate(e=>e.scrollTop),180);
    await p.evaluate(()=>{switchMainView('settings');switchMainView('diary');});
    await p.waitForTimeout(220);
    await swipe([382,315,135],'#gyConfirmedPages');
    assert.equal(await p.locator('#gyConfirmedPages').count(),0);
    assert.equal(await p.evaluate(()=>viewHistory.at(-1)),'settings');
    await p.evaluate(()=>openSettingsPanel('auto'));
    await p.evaluate(()=>press());
    assert.ok(await p.locator('#setIndex').isVisible());
    await p.evaluate(()=>{
        GYS.app('backtest',{render:()=>'<div style="min-height:2000px">list</div>'});
        GYS.open('backtest');
        document.querySelector('#gys_backtest .gys-body').scrollTop=160;
        if(document.querySelector('#gys_backtest .gys-body').scrollTop!==160)throw Error('test fixture is not scrollable');
        GYS.push('backtest',{id:'first',html:'<textarea id="wxIn"></textarea>'});
        document.getElementById('wxIn').value='草稿';
        GYS.push('backtest',{id:'second',html:'second',onLeave:()=>events.push('leave')});
    });
    await p.waitForTimeout(650);
    await swipe([5,105,255],'#gys_backtest');
    assert.equal(await p.locator('#wxIn').inputValue(),'草稿');
    await p.waitForTimeout(180);
    await p.evaluate(()=>press());
    await p.waitForTimeout(80);
    assert.equal(await p.locator('#gys_backtest .gys-body').evaluate(e=>e.scrollTop),160);
    await p.evaluate(()=>{press();press();press();});
    assert.equal(await p.evaluate(()=>viewHistory.at(-1)),'home');
    assert.deepEqual(await p.evaluate(()=>events),['backbutton','leave']);
    await p.evaluate(()=>press());
    assert.deepEqual(await p.evaluate(()=>events),['backbutton','leave','toast']);
    await p.evaluate(()=>press());
    assert.deepEqual(await p.evaluate(()=>events),['backbutton','leave','toast','quit']);
    await p.evaluate(()=>{
        const api = {
            attach(activity,id,listener){ window.osBack = listener.onGesture; events.push('attach'); },
            detach(){ events.push('detach'); }
        };
        plus.android = {
            runtimeMainActivity:()=>({}),
            importClass:name=>name==='com.guyu.guard.BackGesture'?api:null,
            implements:(name,listener)=>name==='com.guyu.guard.BackGesture$Listener'?listener:null
        };
        document.dispatchEvent(new Event('plusready'));
        document.dispatchEvent(new Event('plusready'));
        switchMainView('settings');
    });
    await p.waitForTimeout(350);
    for(const edge of [0,1]){
        await p.evaluate(edge=>{
            osBack('start',edge,0);
            osBack('move',edge,.25);
            osBack('move',edge,.5);
        },edge);
        await p.waitForFunction(()=>Math.abs(parseFloat(document.querySelector('#view-settings').style.translate))===195);
        assert.equal(await p.locator('#view-settings').evaluate(el=>parseFloat(el.style.translate)),edge?-195:195);
        await p.evaluate(edge=>{osBack(edge?'invoke':'cancel',edge,0);if(edge)press();},edge);
        await p.waitForTimeout(500);
        assert.equal(await p.evaluate(()=>viewHistory.at(-1)),edge?'home':'settings');
    }
    await p.evaluate(()=>{osBack('invoke',0,1);press();});
    assert.deepEqual(await p.evaluate(()=>events.slice(4)),['attach','toast']);
    await p.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));});
    assert.deepEqual(await p.evaluate(()=>events.slice(-2)),['detach','attach']);
    await p.evaluate(async()=>{
        gyPmSet(true,true);
        await gyPmHomeLoad();
        gyPmUnlock();
        gyPmNative('测试','<div>测试页</div>');
    });
    await p.waitForTimeout(600);
    await swipe([90,175,315],'#gyPmApp');
    assert.equal(await p.evaluate(()=>document.body.classList.contains('gyphm-app')),false);
    assert.deepEqual(errors,[]);
    console.log('PASS chat, cancellation, both edges, nested apps, draft, scroll, predictive progress, lifecycle, native back and guarded exit');
} finally {await browser.close();}
