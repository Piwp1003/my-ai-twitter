import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);
try{
 const page=await browser.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(/^https?:/,r=>r.abort());
 await page.goto(fileUrl(path.resolve('index.html')));
 await page.waitForFunction(()=>window.__guyuBooted);
 console.log(await page.evaluate(async baseline=>{
    const check=(ok,msg)=>{if(!ok)throw Error(msg)};
    const c={id:'cache',name:'林',persona:'常在河边那间书店工作。'.repeat(190),groups:[],worldbooks:[]};
    myCharacters=[c];globalChats={cache:[]};
    tpesEnabled=true;enableStreaming=true;
    getPluginPromptText=()=>'\n【固定插件规则】'+'用自然的语气聊天。'.repeat(100);
    const make=(n,cacheLayout)=>{
        aliveMoodPrompt=()=>'\n【你现在的情绪余温】：'+n;
        getBoxPrompt=()=>'\n【动态资料】'+n;
        getTpesNowLine=()=>'\n【当前真实时间】：2026-12-21 12:0'+n+'\n';
        return buildBasePrompt(c,true,'',{sessionId:c.id,cacheLayout});
    };
    const a=make(1), b=make(2);
    let same=0;
    while(same<a.length && a[same]===b[same])same++;
    const api={url:'https://api.anthropic.com',key:'fixture',model:'fixture'};
    const sent=[];
    window.fetch=async(url,opts)=>{
        const req=JSON.parse(opts.body); sent.push(req);
        if(req.stream)return new Response('data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"ok"}}\n\ndata: {"type":"message_stop"}\n\n',{headers:{'content-type':'text/event-stream'}});
        return Response.json({content:[{type:'text',text:'ok'}],choices:[{message:{content:'ok'}}]});
    };
    const msgs=s=>buildStructuredMessages(s,[],'你好');
    await sendChatRequestRaw(api,msgs(a));
    await streamCompletionText(api,msgs(b),()=>{});
    const [one,two]=sent.map(r=>r.system);
    const stats={same,len:a.length,cacheable:one[0]?.text===two[0]?.text?one[0]?.text?.length:0};
    if(baseline)return stats;
    check(one.map(x=>x.text).join('')===a && two.map(x=>x.text).join('')===b,'lost text');
    check(stats.cacheable>2000 && one[0].cache_control && !one.at(-1).cache_control,'unstable prefix '+JSON.stringify([stats,one.map(x=>[x.text.length,x.text.slice(-35)]),two.map(x=>[x.text.length,x.text.slice(-35)]),a.slice(same-25,same+25)]));
    check(one[0].text.includes('固定插件规则') && !one[0].text.includes('动态资料'),'prefix composition');
    check(gyAnthropicSystem('短')==='短','short prompt');
    check(gyAnthropicSystem('长'.repeat(2400))[0].cache_control,'stable prompt');
    await sendChatRequestRaw({...api,url:'https://mock.invalid'},msgs(b));
    check(sent.at(-1).messages[0].content===b,'compat format');
    const prefix='定'.repeat(2400), memory='\n【你的专属推文记忆总结】'+'记'.repeat(1200);
    const split=gyAnthropicSystem(prefix+memory+'\n【当前真实时间】：13:00');
    check(split.length===3 && split[0].text===prefix && split[1].text===memory && !split[2].cache_control,'memory split');
    const clock=Date.now, start=clock();
    const log=[{sender:'me',timestamp:start-10000,text:'今天的书看了一半'},
        {sender:c.id,timestamp:start-5000,text:'你最喜欢哪一章？'}];
    const direct={url:'https://api.deepseek.com/v1'};
    const build=(n,groupMode=false)=>{
        const layout=gyChatHistoryLayout(direct);
        const system=make(n,layout)+'\n本轮指令'+n;
        const history=buildTimeAwareHistoryTurns(log,c.name,{stableTime:true,groupMode});
        const prompt=gyChatMessages(layout,system,history,'继续');
        check(prompt.filter(m=>m.role==='system').map(m=>m.content).join('')===system,'system text changed');
        return prompt;
    };
    const first=build(1);
    Date.now=()=>start+120000;
    log.push({sender:'me',timestamp:Date.now(),text:'第八章'});
    const next=build(2);
    Date.now=clock;
    check(first.length===5 && next.length===6 && JSON.stringify(first.slice(0,3))===JSON.stringify(next.slice(0,3)),'unstable turns');
    check(next[3].content.includes('第八章') && next[4].content.includes('本轮指令2'),'missing latest');
    check(build(2,true)[2].content.includes('林：'),'group speaker');
    check(!gyChatHistoryLayout({url:'https://api.openai.com.mock.invalid/v1'}) &&
        gyChatHistoryLayout({url:'https://api.openai.com/v1'}),'endpoint selection');
    const nested=[{role:'system',content:'深度规则'},...next.slice(1,3)];
    check(gyChatMessages({prefix:'固定'},'固定动态',nested,'继续')[0].content==='固定动态','depth fallback');
    gyTimeSenseSet(false);
    check(!buildTimeAwareHistoryTurns(log,c.name,{stableTime:true})[0].content.includes('['),'time disabled');
    gyTimeSenseSet(true);
    stats.stableHistory=first.slice(1,3).length;
    const rejected=[];
    const model={...direct,model:'one-system',key:'fixture'};
    window.fetch=async(url,opts)=>{
        const body=JSON.parse(opts.body);
        rejected.push(body.messages);
        if(body.messages.filter(m=>m.role==='system').length>1)
            return Response.json({error:{message:'System message must be first'}},{status:400});
        return Response.json({choices:[{message:{content:'ok'}}]});
    };
    await sendChatRequestRaw(model,next);
    check(rejected.length===2 && rejected[1][0].content===next[0].content+next.at(-2).content &&
        rejected[1].at(-1).content==='继续' && !gyChatHistoryLayout(model) && gyChatHistoryLayout(direct),'model fallback');
    await streamCompletionText({...model,model:'stream-only'},first,()=>{});
    check(rejected.length===4 && rejected[3].length===first.length-1,'stream fallback');
    await callChatCompletionAPI({...model,model:'vision'},next,0,['data:image/png;base64,AA==']);
    check(rejected.length===6 && rejected[5].at(-1).content[1].type==='image_url','image fallback');
    await sendChatRequestRaw(model,next);
    await sendChatRequestRaw({...model,url:'https://proxy.invalid/v1'},next);
    check(rejected.length===8 && rejected.slice(-2).every(m=>m.length===next.length-1 && m[0].content===next[0].content+next.at(-2).content),'target compatibility');
    const photos=['data:image/png;base64,AA==','data:image/png;base64,AQ=='];
    await streamCompletionText({...model,model:'stream-vision'},next,()=>{},photos);
    check(rejected.length===10 && rejected.slice(-2).every(m=>m.at(-1).content.length===3 &&
        m.at(-1).content[2].image_url.url===photos[1]) && next.at(-1).content==='继续','stream image fallback');
    const mixed=[{role:'user',content:[{type:'text',text:'图片'}],name:'fixture'}];
    const combined=gyWithImages(mixed,photos);
    check(combined[0].content.length===3 && combined[0].name==='fixture' && mixed[0].content.length===1,'preserve existing parts');
    const failed={...model,model:'retry-failed'};
    const mockFetch=window.fetch;
    let attempts=0;
    window.fetch=async()=>++attempts===1
        ? Response.json({error:{message:'System message must be first'}},{status:422})
        : Response.json({error:{message:'Unavailable'}},{status:503});
    await sendChatRequestRaw(failed,next);
    check(attempts>=2 && gyChatHistoryLayout(failed),'failed retry preserves layout');
    check(!gyChatHistoryLayout({...model,model:'stream-only'}),'successful stream fallback remembered');
    window.fetch=mockFetch;
    const rolling=Array.from({length:110},(_,i)=>({sender:i%2?c.id:'me',timestamp:start+i*1000,text:'记录'+i}));
    const original=log.slice();
    log.splice(0,log.length,...rolling.slice(9,109));
    const older=build(1);
    log.splice(0,log.length,...rolling.slice(-100));
    const newer=build(2);
    check(older[0].content===newer[0].content && newer.length===103 &&
        newer[1].content.endsWith('记录10') && newer[100].content.endsWith('记录109'),'rolling history lost current context');
    log.splice(0,log.length,...original);
    const before={...gyTokenStats.total};
    recordTokenUsage({usage:{input_tokens:1000,input_tokens_details:{cached_tokens:600},output_tokens:10}},null,'chat',{api});
    recordTokenUsage({usage:{input_tokens:200,cache_read_input_tokens:700,cache_creation_input_tokens:100,output_tokens:10}},null,'chat',{api});
    check(gyTokenStats.total.in-before.in===2000 && gyTokenStats.total.cached-before.cached===1300,'usage accounting');
    showTokenStats();
    check(document.querySelector('.usage-stats')?.textContent.includes('缓存命中率'),'cache panel');
    return stats;
 },process.argv.includes('--baseline')));
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
