import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
const b=await launchBrowser(chromium);
try {
 const p=await b.newPage({viewport:{width:390,height:844}});
 p.setDefaultTimeout(8000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('dialog',d=>d.dismiss());
 await p.route(/^https?:/,r=>r.abort());
 await p.goto(fileUrl(path.resolve('index.html')));
 await p.waitForFunction(()=>window.gyMemoryBookService&&window.__guyuBooted);
 await p.evaluate(async()=>{
    GYX.set('gyxBrief',false);
    myCharacters=[{id:'a',name:'林',persona:'爱读书'},{id:'b',name:'周'}];
    globalChats={a:[{sender:'me',text:'在看白夜行',timestamp:Date.now()}]};
    getApiMain=getApiConfig=()=>({key:'fixture'});
    enableStreaming=false;
    window.note={topic:'白夜行',quote:'在看白夜行',want:'想知道她喜欢谁',hours:24};
    window.mock=(text,change)=>({choices:[{message:{content:JSON.stringify({replies:[{text,delay:0.01}],curiosity:[change]})}}]});
    callChatCompletionAPI=async(api,prompt)=>{
        window.sent=JSON.stringify(prompt);
        return mock('你也看东野圭吾呀',note);
    };
    await triggerAIBatchReply('a','在看白夜行');
 });
 assert(await p.evaluate(()=>window.sent?.includes('TA 想了解你')));
 assert.deepEqual(await p.evaluate(()=>globalChats.a.map(m=>m.text.replace(/^\[语音\]/,''))),['在看白夜行','你也看东野圭吾呀']);
 assert.equal(await p.evaluate(()=>myCharacters[0].curiosity?.items.length),1);
 await p.evaluate(async()=>{
    const c=myCharacters[0], x=c.curiosity.items[0];
    if(gyCuriosity.prepare(c,'proactive'))throw Error('early');
    x.due=Date.now()-1000;
    isInQuietHours=()=>false;
    const version=c.curiosity, n=globalChats.a.length;
    sendChatRequest=async()=>{
        c.curiosity={...version,items:[{...x,state:'stop'}]};
        return mock('书看完了吗？',{id:x.id,action:'asked'});
    };
    const chat=GY_AUTONOMY_ACTIONS.find(a=>a.key==='chat');
    if(await chat.run(c) || globalChats.a.length!==n || c.curiosity.items[0].state!=='stop')
        throw Error('ignored a topic stopped during generation');
    c.curiosity=version;
    const log=globalChats.a, timer=window.setTimeout;
    async function interrupt(first,second,other){
        const start=log.length;
        sendChatRequest=async()=>({choices:[{message:{content:JSON.stringify({
            replies:[{text:first,delay:0.01},{text:second,delay:0.317}],
            curiosity:[{id:x.id,action:'asked'}]
        })}}]});
        window.setTimeout=(fn,ms,...args)=>{
            if(ms===317){
                if(other)log.push({sender:c.id,text:other,timestamp:Date.now()});
                log.push({sender:'me',text:'等下我来说',timestamp:Date.now()});
                return timer(fn,0,...args);
            }
            return timer(fn,ms,...args);
        };
        try {
            const body=m=>m?.text?.replace(/^\[语音\]/,'');
            if(!await chat.run(c) || body(log[start])!==first || log.at(-1)?.sender!=='me' ||
                log.slice(start).some(m=>body(m)===second))throw Error('interruption failed');
        } finally {window.setTimeout=timer}
    }
    await interrupt('我刚回来','白夜行看到哪了？','白夜行好看吗？');
    if(c.curiosity.items[0].count)throw Error('unsent or unrelated bubble counted');
    await interrupt('白夜行看到哪了？','我猜你快看完了');
    if(c.curiosity.items[0].count!==1 || gyCuriosity.prepare(c,'proactive'))
        throw Error('already delivered question lost on interruption');
    log.length=n;
    c.curiosity=version;
    sendChatRequest=async(api,prompt)=>{
        if(!prompt.includes(x.want))throw Error('missing');
        return mock('白夜行看到哪了？',{id:x.id,action:'asked'});
    };
    await sendProactiveChatMessage(c);
    if(gyCuriosity.prepare(c,'proactive'))throw Error('repeat');
    if(myCharacters[1].curiosity)throw Error('cross role');
    document.getElementById('apiKeyInput').value='fixture';
    await saveAllData();await flushPendingSave();
    openMemoryHub('a');await gyMemoryBookService.refresh();
 });
 assert.equal(await p.evaluate(()=>myCharacters[0].curiosity.items[0].count),1);
 await p.locator('[data-act=curiosity]').click();
 assert.equal(await p.locator('#gmbInterest article').count(),1);
 assert.match(await p.locator('#gmbInterest article').innerText(),/最早可在/);
 assert(await p.locator('#gmbInterest input[name=life]').isChecked());
 assert(await p.locator('#gmbInterest input[name=diary]').isChecked());
 assert(!await p.locator('#gmbInterest input[name=explore]').isChecked());
 assert(await p.locator('#gmbDialog').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
 const card=p.locator('#gmbInterest article');
 await card.getByText('暂缓三天',{exact:true}).click();
 assert.match(await card.innerText(),/按你的要求暂缓/);
 await p.locator('#gmbConfirm').click();
 await p.waitForFunction(()=>!document.getElementById('gmbDialog').open);
 assert(await p.evaluate(()=>myCharacters[0].curiosity.items[0].pauseUntil>Date.now()));
 await p.locator('[data-act=curiosity]').click();
 await card.getByText('解除暂缓',{exact:true}).click();
 assert.doesNotMatch(await card.innerText(),/按你的要求暂缓/);
 await card.getByText('不再询问',{exact:true}).click();
 await p.locator('#gmbInterest input[name=enabled]').uncheck();
 await p.locator('#gmbConfirm').click();
 await p.waitForFunction(()=>!document.getElementById('gmbDialog').open);
 await p.reload();
 await p.waitForFunction(()=>window.__guyuBooted&&myCharacters.length===2);
 assert.equal(await p.evaluate(()=>myCharacters[0].curiosity.items[0].state),'stop');
 assert(await p.evaluate(()=>!gyCuriosity.prepare(myCharacters[0])));
 await p.evaluate(async()=>{
    const c=myCharacters[1], log=globalChats.b=[];
    const say=text=>log.push({sender:'me',text,timestamp:Date.now()});
    say('我在学画画');
    getApiMain=getApiConfig=()=>({key:'fixture'});
    enableStreaming=true;
    streamCompletionText=async(api,prompt,emit)=>{
        const data={choices:[{message:{content:JSON.stringify({replies:[{text:'画的什么呀',delay:0.01}],curiosity:[{topic:'学画画',quote:'学画画',want:'想看成品'}]})}}]};
        emit(data.choices[0].message.content,false);
        return data;
    };
    await triggerAIBatchReply('b','我在学画画');
    if(log.length!==2 || log[1].text!=='画的什么呀' || c.curiosity?.items.length!==1)throw Error('stream');
    say('周末去旅行');
    chatSummaryInterval=log.length;
    callChatCompletionAPI=async()=>({choices:[{message:{content:'最近在学画画。\nCURIOUS '+JSON.stringify({topic:'旅行',quote:'周末去旅行',want:'想知道去哪了'})}}]});
    await checkAndAutoSummarizeChat('b');
    if(c.curiosity.items.length!==2 || !c.chatSummary || c.chatSummary.includes('CURIOUS'))throw Error('summary');
    const x=c.curiosity.items[0];
    x.due=Date.now()-10;
    const wrong=gyCuriosity.prepare(c,'proactive');
    log.push({sender:c.id,text:'这几天风一直没停，你那边还好吗',timestamp:Date.now()});
    wrong.commit([{action:'asked',id:x.id}]);
    if(c.curiosity.items[0].count!==0)throw Error('unrelated question counted');
    const right=gyCuriosity.prepare(c,'proactive');
    log.push({sender:c.id,text:'旅行怎么样了？',timestamp:Date.now()});
    right.commit([{action:'asked',id:x.id}]);
    await new Promise(r=>setTimeout(r,10));
    say('不想聊这个');
    gyCuriosity.prepare(c).commit([]);
    if(c.curiosity.items[0].state!=='stop')throw Error('refusal');
    say('已经画完了');
    gyCuriosity.prepare(c).commit([{action:'done',id:c.curiosity.items[1].id}]);
    if(c.curiosity.items[1].state!=='done')throw Error('completion');
    log.splice(0,1);
    gyCuriosity.prune('b');
    if(c.curiosity.items.length!==1)throw Error('delete');
    say('下周考试');
    const exam={topic:'考试',quote:'下周考试',want:'想知道结果',hours:1};
    gyCuriosity.prepare(c).commit([exam]);
    if(c.curiosity.items[0].due<Date.now()+5*86400000)throw Error('too early');
    gyCuriosity.prepare(c).commit([exam,{topic:'虚构',quote:'不存在',want:'没有来源'}]);
    if(c.curiosity.items.length!==2)throw Error('duplicate or fabricated');
    c.curiosity.items[0].due=Date.now()-1;
    const follow=gyCuriosity.prepare(c,'proactive');
    log.push({sender:c.id,text:'考试怎么样了？',timestamp:Date.now()});
    follow.commit();
    if(c.curiosity.items[0].count!==1)throw Error('fallback');
    c.curiosity.items[0].until=Date.now()-1;
    if(gyCuriosity.rows(c)[0].state!=='faded')throw Error('expiry');
 });
 await p.evaluate(()=>{
    const clock=Date.now, day=86400000, g=gyCuriosity;
    let now=clock();
    Date.now=()=>now;
    try{
        const check=(ok,msg)=>{if(!ok)throw Error(msg)};
        const c={id:'progress',name:'夏',curiosity:{options:{cloud:true,fade:false},items:[]}};
        myCharacters.push(c);
        const log=globalChats[c.id]=[];
        const say=(text,sender='me')=>log.push({sender,text,timestamp:now});
        const add=(topic,quote,want)=>{
            say(quote);
            g.prepare(c).commit([{topic,quote,want,hours:1}]);
            say('好呀',c.id);
        };
        const item=()=>g.rows(c)[0];
        add('陶艺','周五去上陶艺课','想看做出来的小碗');
        now+=day;
        say('窗外的云好漂亮');
        check(!g.prepare(c).prompt.includes('做出来的小碗'),'no unrelated old topics');
        say('像一只兔子',c.id);
        say('陶艺课的老师特别有趣');
        check(g.prepare(c).prompt.includes('做出来的小碗'),'relevant interest retained');
        say('嗯',c.id);
        say('换个话题，先听我说');
        const pause=g.prepare(c);
        check(!pause.prompt.includes('做出来的小碗'),'honor pivot');
        say('好',c.id);
        pause.commit([{id:item().id,action:'stop'},{topic:'话题',quote:'换个话题',want:'为什么换话题'}]);
        check(g.rows(c).length===1 && item().state==='open','pivot is temporary');
        check(!g.prepare(c,'proactive') && !g.cloudHint(c) && !g.cloudEligible(c,{followId:item().id,timestamp:now}),'pause automatic followups');
        now+=3*3600000;
        check(g.prepare(c,'proactive') && g.cloudHint(c),'automatic followups resume');
        say('陶艺结束了');
        g.prepare(c);
        check(item().state==='done','explicit result');
        add('《白夜行》','我在看《白夜行》','想问刚开始读了吗');
        now+=day;
        const ask=()=>{
            const t=g.prepare(c,'proactive');
            check(t,'missing followup');
            say('白夜行看到哪了？',c.id);
            t.commit([{id:item().id,action:'asked'}]);
        };
        ask();
        check(g.nextAsk(item())===now+day,'first wait');
        now+=day;ask();
        const second=now;
        now+=day;
        check(!g.prepare(c,'proactive') && g.cloudHint(c)?.due===second+3*day,'second wait');
        check(!g.cloudEligible(c,{followId:item().id,timestamp:now}),'early delivery');
        now+=2*day;
        g.cloudReceived(c,{followId:item().id,timestamp:now});
        const third=now;
        check(item().count===3 && g.nextAsk(item())===now+7*day,'cloud streak');
        now+=day;
        say('我朋友读完了《白夜行》');
        g.prepare(c);
        check(g.nextAsk(item())===third+7*day && item().state==='open','third party');
        say('《白夜行》读到第八章了');
        g.prepare(c);
        check(g.nextAsk(item())===now+day && item().state==='open','new progress');
        const update=log.pop();
        check(g.nextAsk(item())===third+7*day,'deleted progress');
        log.push(update);
        now+=day;
        check(!g.prepare(c,'proactive').prompt.includes('想问刚开始读了吗'),'stale want');
        ask();
        check(item().count===4 && item().streak===1,'lifetime vs consecutive');
        now+=day;
        say('《白夜行》读完了');
        g.prepare(c);
        check(item().state==='done' && !g.cloudHint(c),'book closed');
        now+=day;
        add('面试','我准备面试','想问面试准备得怎么样');
        now+=day;
        say('面试通过了吗？');
        g.prepare(c);
        check(item().state==='open','question treated as result');
        say('我面试通过了');
        g.prepare(c);
        check(item().state==='done' && !g.prepare(c,'proactive'),'interview closed');
    }finally{Date.now=clock}
 });
 assert.deepEqual(errors,[]);
 console.log('PASS private chat, proactive, cooldown, role isolation, mobile controls and reload');
}finally{await b.close()}
