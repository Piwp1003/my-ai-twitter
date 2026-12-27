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
    const swipe = async (xs,sel,stop=false,y=310)=>{
        await send('touchStart',xs[0],y);
        for(const x of xs.slice(1)) await send('touchMove',x,y);
        const offset=await p.locator(sel).evaluate(el=>el.style.translate);
        if(sel==='#view-chat'){
            const visibleRows=await p.locator('body > [inert][aria-hidden="true"] .chat-list-row').count();
            assert(visibleRows>0 && visibleRows<=32,'bounded list preview: '+visibleRows);
        }
        if(!offset) console.log(await p.evaluate(x=>[innerWidth,viewHistory,document.elementFromPoint(x,310)?.outerHTML.slice(0,110),[...document.querySelectorAll('*')].filter(n=>n.style?.translate).map(n=>n.id||n.className),document.body.className],xs[0]),errors);
        await send(stop?'touchCancel':'touchEnd');
        if(sel==='#gys_backtest') await p.evaluate(()=>press());
        await p.waitForTimeout(550);
        assert.equal(parseFloat(offset),xs.at(-1)-xs[0],sel+' should track finger: '+offset);
        assert.equal(await p.evaluate(sel=>document.querySelector(sel)?.style.translate||'',sel),'');
    };
    await p.waitForTimeout(120);
    await p.evaluate(()=>{
        const list=document.getElementById('chatListVertical');
        const row=list.querySelector('.chat-list-row');
        for(let i=0;i<300;i++)list.append(row.cloneNode(true));
        switchChatSession('c1');renderChatCharList();
    });
    await p.waitForTimeout(250);
    await p.evaluate(()=>{
        gyChatMoreToggle();
        press();
        if(chatListShowingList||document.getElementById('chatMoreMenu').classList.contains('on'))throw Error('chat actions');
        const menu=document.getElementById('chatContextMenu');
        menu.textContent='测试菜单';menu.style.display='flex';
        press();
        if(chatListShowingList||menu.style.display!=='none')throw Error('context menu');
    });
    await p.waitForTimeout(180);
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
    await p.evaluate(async()=>{
        const sheet=GYS.sheet(['选择一项']);
        press();
        if(document.querySelector('.gys-sheet')) throw Error('sheet stayed open');
        if(await sheet!==null) throw Error('back selected an option');
        const confirm=GYS.dialog({title:'确认操作',danger:true});
        press();
        if(document.querySelector('.gys-alert')) throw Error('dialog stayed open');
        if(await confirm!==false) throw Error('back confirmed dialog');
        GYS.imgView('data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=');
        press();
        if(document.querySelector('.gys-imgv') || GYS.top('backtest')?.id!=='second') throw Error('image return');
    });
    // Exercise the shared gesture exclusions with actual WebView-style touch sequences.
    for (const className of ['mu-flow-stage','mu-player','mu-prog','gy-w-grip','carousel','scroll-test']) {
        await p.evaluate(cls=>{
            const n=document.createElement('div');
            n.id='gesture-probe';n.className=cls;
            n.style.cssText='display:block!important;pointer-events:auto!important;position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:2147483600;overflow-x:auto';
            if(cls==='scroll-test')n.innerHTML='<div style="min-width:1500px;height:100%"></div>';
            document.body.append(n);
            if(!n.contains(document.elementFromPoint(95,310))) throw Error('probe hidden: '+cls);
        },className);
        await send('touchStart',95);
        await send('touchMove',165);
        await send('touchMove',295);
        assert.equal(await p.locator('#gys_backtest').evaluate(el=>el.style.translate),'',className);
        await send('touchEnd');
        await p.evaluate(()=>document.getElementById('gesture-probe').remove());
    }
    await p.waitForTimeout(180);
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
        switchMainView('worldbook');
        document.getElementById('glAdd').click();
        document.getElementById('newWbTitle').value='未保存';
        document.activeElement.blur();
    });
    await p.waitForTimeout(300);
    const header=await p.locator('.gl-editor-head').boundingBox();
    await swipe([85,150,290],'.gl-editor',false,header.y+header.height/2);
    assert.ok(await p.locator('#view-worldbook').isVisible());
    assert.ok(await p.locator('.gl-editor').isHidden());
    assert.equal(await p.locator('#newWbTitle').inputValue(),'未保存');
    await p.evaluate(()=>press());
    assert.equal(await p.evaluate(()=>viewHistory.at(-1)),'home');
    for (const route of ['memoryHub','mall','miniHub']) {
        await p.evaluate(route=>switchMainView(route),route);
        await p.waitForTimeout(250);
        await p.evaluate(()=>press());
        assert.equal(await p.evaluate(()=>viewHistory.at(-1)),'home',route);
    }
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
    const sizes=await p.evaluate(()=>{
        const large=document.createElement('div');
        large.innerHTML='<i></i>'.repeat(1800);
        if(gyBackPreview(large))throw Error('oversized preview copied');
        const pages=Array.from({length:8},()=>gyBackPreview(document.createElement('div')));
        const count=document.body.childElementCount;
        for(let i=0;i<30;i++){
            osBack('start',i%2,0);
            osBack('move',i%2,.4);
            window.dispatchEvent(new Event('blur'));
        }
        return [pages.filter(x=>x.copy).length,document.body.childElementCount-count,document.getElementById('view-settings').style.translate];
    });
    assert.deepEqual(sizes,[3,0,'']);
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
    await p.evaluate(()=>{gyPmNC(true);press()});
    assert.equal(await p.evaluate(()=>document.getElementById('gyPmNC').classList.contains('on')),false);
    await p.waitForTimeout(350);
    await swipe([90,175,315],'#gyPmApp');
    assert.equal(await p.evaluate(()=>document.body.classList.contains('gyphm-app')),false);
    assert.deepEqual(errors,[]);
    console.log('PASS chat, cancellation, both edges, nested apps, draft, scroll, predictive progress, lifecycle, native back and guarded exit');
} finally {await browser.close();}
