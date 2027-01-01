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
    globalEmoticons=[{desc:'猫猫',url:'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='}];
    window.calls=[];
    GYX.ask=async prompt=>{
        if (!prompt.includes('紧接最新消息')) return ''; // 忽略后台自主行动
        calls.push(prompt);
        return JSON.stringify([{by:'青',sticker:'猫猫',quote:'false',reply:'false',text:'今天刚好经过你家楼下。顺便给你买了两个包子，你下来拿吧。'},
            {by:'青',text:'等会见',quote:true,reply:true},{by:'蓝',text:'越过人数上限'}]);
    };
 });
 for(const app of ['wechat','imsg']){
    await p.evaluate(app=>{
        const wx=app==='wechat';
        window.api=wx?gysWx:gysIm;
        const d=wx?gysWxState():gysImState();
        window.thread=d.th.g={id:'g',kind:'group',members:['c:a','c:b'],name:'测试',chatSize:1,at:Date.now(),sched:[],
            msgs:Array.from({length:55},(_,i)=>({id:'m'+i,from:'me',t:'text',text:'第'+i+'句',at:Date.now()}))};
        if(wx)gysWechatOpen('chats');else gysImsgOpen();
        api.open('g');
        window.send=text=>{document.getElementById(wx?'wxIn':'imIn').value=text;return api.send(thread.id)};
        calls.length=0;
    },app);
    await p.waitForTimeout(450);
    const root=p.locator('#gys_'+app);
    const gap=await root.locator('.gys-body').first().evaluate(b=>b.scrollHeight-b.clientHeight-b.scrollTop);
    assert(gap<5,app+' gap '+gap);
    const gestures=await root.locator('[data-mid]').last().evaluate(async el=>{
        const old=api.msgMenu, results=[];
        let menus=0,clicks=0;
        api.msgMenu=()=>menus++;
        el.addEventListener('click',()=>clicks++);
        const touch=type=>el.dispatchEvent(new TouchEvent(type,{bubbles:true,changedTouches:[new Touch({identifier:1,target:el,clientX:12,clientY:12})],touches:type==='touchstart'?[new Touch({identifier:1,target:el,clientX:12,clientY:12})]:[]}));
        const menu=()=>el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
        for(const first of [true,false]){
            touch('touchstart');
            if(first) menu();
            await new Promise(done=>setTimeout(done,570));
            touch('touchend');
            menu();el.click();
            results.push(menus,clicks);
        }
        touch('touchstart');touch('touchcancel');
        await new Promise(done=>setTimeout(done,560));
        results.push(menus);
        api.msgMenu=old;
        return results;
    });
    assert.deepEqual(gestures,[1,0,2,0,2]);
    assert.deepEqual(await p.evaluate(async()=>{
        const old=GYS.sheet,rnd=GYS.rnd;
        GYS.sheet=async opts=>opts.indexOf('随机人数');
        api.chatSize(thread.id);
        await Promise.resolve();
        const r=[thread.chatSize];
        GYS.rnd=(a,b)=>a;r.push(GYS.replyLimit(thread));
        GYS.rnd=(a,b)=>b;r.push(GYS.replyLimit(thread));
        GYS.sheet=old;GYS.rnd=rnd;
        thread.chatSize=1;
        return r;
    }),['random',1,2]);
    if(app==='wechat'){
        await root.locator('.gys-hr>span').click();
        await root.getByText('回复模式',{exact:true}).click();
        await p.getByText('积攒回复',{exact:true}).last().click();
        await root.locator('.gys-bk').click();
    }else await root.locator('.gys-reply-mode button').first().evaluate(b=>b.click());
    await p.evaluate(async()=>{await send('你好');await send('在吗')});
    await p.waitForTimeout(650);
    assert.deepEqual(await p.evaluate(()=>[calls.length,thread.pendingReplies]),[0,2]);
    if(app==='wechat')await root.locator('.wx-reply-now').click();
    else await root.locator('.gys-reply-mode button').last().evaluate(b=>b.click());
    await p.waitForFunction(()=>calls.length && !thread.typing);
    const rows=await p.evaluate(()=>thread.msgs.slice(57));
    assert(rows.length===3 && rows.every(m=>m.from==='c:a'),JSON.stringify(rows));
    assert.equal(rows[1].text,'今天刚好经过你家楼下。顺便给你买了两个包子，你下来拿吧。');
    assert(rows[0].img.startsWith('data:image'));
    assert(rows[1].at>rows[0].at);
    assert(await p.evaluate(()=>GYS.chatRepeat(thread,'c:a','今天刚好经过你家楼下！')));
    await p.evaluate(()=>{
        GYS.back(api===gysWx?'wechat':'imsg');
        const state=api===gysWx?gysWxState():gysImState();
        state.th['c:a']={id:'c:a',kind:'dm',members:['c:a'],who:'c:a',msgs:[],at:Date.now(),sched:[]};
        api.open('c:a');
        thread=(api===gysWx?gysWxState():gysImState()).th['c:a'];
        calls.length=0;
        api.replyMode(thread.id);
        send('第一条');send('第二条');
        api.replyMode(thread.id);
    });
    await p.waitForFunction(()=>calls.length && !thread.typing);
    assert.deepEqual(await p.evaluate(()=>[calls.length,thread.msgs.filter(m=>m.reply||m.quote).length]),[1,1]);
    await p.evaluate(app=>GYS.close(app),app);
    console.log('PASS',app);
 }
 assert.deepEqual(errors,[]);
} finally {await b.close()}
