import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';

const browser=await launchBrowser(chromium);
try {
 const page=await browser.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.dismiss());
 await page.route(/^https?:/,route=>route.abort());
 await page.addInitScript(()=>{
    localStorage.setItem('gyPlayOn','1');localStorage.setItem('gySoftOn','1');
    window.ticks={};
    window.__gyxTimerWrap=1; // 保留原始定时回调，便于模拟同一时间触发。
    for(const kind of ['setTimeout','setInterval']){
        const real=window[kind].bind(window);
        window[kind]=(fn,ms,...args)=>{
            const src=String(fn);
            if(src.includes("'gyx_night'") && ['tick','morning'].includes(fn.name)){
                ticks['night_'+fn.name]=fn;return -1;
            }
            for(const key of ['gyx_weather','gyx_promise','gyx_makeup','gyx_erase_ask','silence_nudge']){
                if(src.includes("'"+key+"'") && (fn.name==='tick'||src.includes('automatic('))){
                    ticks[key]=fn;
                    return -1;
                }
            }
            return real(fn,ms,...args);
        };
    }
 });
 await page.goto(fileUrl(path.resolve('index.html')));
 await page.waitForFunction(()=>window.__guyuBooted && window.gyxEraseTest &&
    ['night_tick','night_morning','gyx_weather','gyx_makeup','gyx_promise','silence_nudge'].every(k=>ticks[k]),null,{timeout:15000});
 console.log(await page.evaluate(async()=>{
    const check=(v,msg)=>{if(!v)throw Error(msg)};
    const m=gyContinuity, X=GYX;
    const now=Date.now(), c={id:'test',name:'林'};
    myCharacters=[c];globalChats={test:[{sender:'me',text:'早',timestamp:now-86400000}]};
    const log=globalChats.test;
    const out=[];
    let at=now;
    Date.now=()=>++at;
    Date.prototype.getHours=()=>9;
    isInQuietHours=()=>false;
    isAutoOn=()=>true;
    getApiConfig=()=>({url:'https://test.invalid',key:'fixture'});
    X.auto=()=>false;X.on=()=>true;X.bailu=()=>false;X.notify=()=>{};
    const say=text=>{out.push(text);log.push({sender:c.id,text,timestamp:Date.now()});return true;};
    const reach=X.reach;
    X.reach=async (char,text)=>say(text);
    X.ask=async()=> '抱歉，刚才语气太重了';
    X.say=(char,text)=>say(text);
    const weather=gyxWeatherData();
    Object.assign(weather,{now:{rain:90,code:61,t:20,min:10,max:22,feel:20},done:{},at:now,cfg:{remind:100}});
    const fight=gyxMakeupData();
    fight.on.test={steps:[],tries:0,at:now-86400000};
    const promise=gyxPromiseData();
    promise.cfg.taPer=0;
    promise.list=[{id:'due',cid:c.id,due:now-1,by:'ta',what:'带钥匙',done:null}];
    promise.list.push({...promise.list[0],id:'mute',src:'chat',silenced:true});
    let unlock;
    const task=m.automatic(c,'gyx_pick',()=>new Promise(resolve=>unlock=resolve));
    await ticks.gyx_weather();await ticks.gyx_makeup();
    check(!out.length && !fight.on.test.tries && !Object.keys(weather.done).length,'blocked timers altered state');
    await ticks.gyx_promise();
    check(out.length===1 && out[0].includes('带钥匙'),'scheduled reminder blocked');
    unlock();await task;
    check(!c.lastSocialAt,'scheduled reminder counted as proactive');
    await gyxWeatherRemind(c.id);
    check(out.length===2,'manual action blocked');
    c.lastSocialAt=Date.now();
    const random=Math.random;Math.random=()=>0.05;
    await gyxEraseTest(c.id,'一段未发送的内容');
    Math.random=random;
    await ticks.gyx_erase_ask();
    check(!gyxEraseData().list[0].asked && out.length===2,'erased message asked through cooldown');
    const run=[];
    const dummy={key:'fixture_note',label:'写笔记',need:()=>true,run:async()=>{run.push('note');return 'ok'}};
    GY_AUTONOMY_ACTIONS.push(dummy);
    c.autoQueue=[{key:'gyx_makeup',at:now-100},{key:dummy.key,at:now-1}];
    await gyAutonomyRunQueue(c);
    check(run.length===1 && c.autoQueue.length===1 && c.autoQueue[0].key==='gyx_makeup','lost deferred contact');
    at+=16*60000;
    await gyAutonomyRunQueue(c);
    check(fight.on.test.tries===1 && !c.autoQueue.length && out.length===3,'queue did not resume');
    check(m.reason(c,'voice_msg'),'no cooldown');
    log.push({sender:'me',text:'好',timestamp:Date.now()});
    check(!m.reason(c,'gyx_erase_ask'),'reply did not lift cooldown');
    const erase=GY_AUTONOMY_ACTIONS.find(a=>a.key==='gyx_erase_ask');
    check(!erase.need(c) && !await erase.run(c) && out.length===3,'asked about stale draft after reply');
    await m.automatic(c,'gyx_weather',async()=>{throw Error('mock')}).catch(()=>{});
    check(!m.reason(c,'chat'),'error left a lock');
    const wx=[];
    gyCuriosity.register('wechat',()=>wx);
    await gySilenceSet('mode','fixed');
    at+=86400000;
    wx.push({from:'me',text:'刚回过消息',at:Date.now()});
    let calls=0;
    callChatCompletionAPI=async()=>{calls++;wx.push({from:'me',text:'回复',at:Date.now()});return {choices:[{message:{content:'{"act":"ask","line":"在吗？"}'}}]}};
    await ticks.silence_nudge();
    check(!calls,'missed recent reply from WeChat');
    at+=86400000;
    await ticks.silence_nudge();
    check(calls===1 && !gySilenceLog(c.id).length && log.at(-1).sender==='me','stale silence reaction '+JSON.stringify({calls,last:log.at(-1),cfg:gySilenceCfg(),log:gySilenceLog(c.id)}));
    X.reach=reach;
    getApiMain=getApiConfig;
    let hooks=0,moods=0;
    runPluginResponseHooks=()=>{hooks++};
    aliveCaptureMood=()=>{moods++};
    const reply=()=>({choices:[{message:{content:JSON.stringify({stateUpdate:'刚看完书',mood:3,replies:[{text:'还在吗',delay:0.01}]})}}]});
    const start=log.length;
    const chat=GY_AUTONOMY_ACTIONS.find(a=>a.key==='chat');
    sendChatRequest=async()=>{wx.push({from:'me',text:'已经回了',at:Date.now()});return reply()};
    check(!await chat.run(c) && log.length===start,'sent after cross-app reply');
    sendChatRequest=async()=>{setTimeout(()=>{isInQuietHours=()=>true},0);return reply()};
    check(!await chat.run(c) && log.length===start,'sent after quiet hours began');
    isInQuietHours=()=>false;
    let notices=0;
    X.notify=()=>{notices++};
    const pending={id:'cancel',cid:c.id,due:now-1,by:'ta',what:'吃饭',done:null};
    promise.list.push(pending);
    sendChatRequest=async()=>{pending.done='cancel';return reply()};
    await ticks.gyx_promise();
    check(pending.done==='cancel' && !notices && log.length===start,'canceled reminder sent');
    const draft={cid:c.id,at:Date.now(),text:'没有发送',asked:false};
    gyxEraseData().list.unshift(draft);
    sendChatRequest=async()=>{gyxEraseData().list.shift();return reply()};
    check(!await erase.run(c) && !draft.asked && log.length===start,'deleted draft sent');
    check(!hooks && !moods && !c.lifeState,'canceled message changed state');
    sendChatRequest=async()=>reply();
    check(await chat.run(c) && log.length===start+1 && log.at(-1).text==='还在吗','valid delivery failed');
    check(hooks===1 && moods===1 && c.lifeState.activity==='刚看完书','missing delivery effects');
    const notes=gyxNotesData().notes;
    const fact={who:'me',tier:'pin',text:'喜欢橘子汽水'};
    notes['*']=[fact,...Array.from({length:29},(_,i)=>({...fact,text:'资料'+i})),{...fact,text:'喜欢夏日'}];
    notes.test=[fact,{...fact,who:'ta',tier:'on'},{...fact,text:'喜欢夏日',tier:'on'}];
    const ctx=()=>window.__gyxCtxFor(c.id);
    check(!ctx().includes('她：喜欢橘子汽水') && ctx().includes('你自己：喜欢橘子汽水') &&
        ctx().includes('她：喜欢夏日'),'shared notes discarded another speaker or overflow');
    const savedInject=window.gyInjectOn;
    window.gyInjectOn=k=>!k.includes('她的真实情况');
    check(ctx().includes('她：喜欢橘子汽水'),'disabled shared injection hid local pin');
    window.gyInjectOn=savedInject;
    const night=gyxNightData(), action=GY_AUTONOMY_ACTIONS.find(a=>a.key==='gyx_night');
    Date.prototype.getHours=()=>1;
    Object.assign(night.cfg,{who:c.id,bed:'00:01',strict:0});night.nag={};
    window.dispatchEvent(new Event('pointerdown'));
    c.lastSocialAt=0;
    let tried=0;
    X.reach=async(char,text,valid)=>{
        tried++;
        night.cfg.who='other';
        myCharacters.push({id:'other'});
        check(!valid(),'recipient changed mid-request');
        myCharacters.pop();night.cfg.who=c.id;
        return false;
    };
    await ticks.night_tick();
    check(tried===1 && !Object.keys(night.nag).length && action.need(c),'failed night send used quota');
    let resolveNight;
    X.reach=()=>new Promise(r=>resolveNight=r);
    const pendingNight=action.run(c);
    check(!action.need(c) && !await action.run(c),'simultaneous night actions');
    resolveNight(say('晚安'));await pendingNight;
    await ticks.night_tick();
    check(Object.values(night.nag)[0]?.n===1 && !action.need(c),'shared night quota');
    Date.prototype.getHours=()=>9;
    night.cfg.strict=3;
    night.cfg.gap=1;
    at+=61000;
    check(!action.need(c),'morning still treated as bedtime');
    const y=new Date();y.setDate(y.getDate()-1);
    const late=night.log[X.day(y)]={last:1600};
    c.lastSocialAt=Date.now();
    X.reach=async()=>say('早上好');
    await ticks.night_morning();
    check(!late.said,'morning cooldown');
    c.lastSocialAt=0;
    await ticks.night_morning();await ticks.night_morning();
    check(late.said && out.filter(t=>t==='早上好').length===1,'morning double delivery');
    return 'PASS timers, reminders, queue, cross-app silence, cancellation, delivery, shared notes, bedtime quota and morning cooldown';
 }));
 assert.deepEqual(errors,[]);
} finally {await browser.close()}
