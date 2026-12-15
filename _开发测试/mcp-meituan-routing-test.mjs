import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {setup} from './mcp-meituan-test.mjs';

async function run(tool,args,{fallback=false,blocked=true,browser=false}={}){
    const x=setup({initial:'outside'}),c=x.c;
    const store={gyMcpCfg:JSON.stringify({mode:fallback?'auto':'text',rounds:2,servers:[{
        id:'phone',kind:'builtin',tools:[{name:tool}]
    }]})};
    const opened=[];
    const queries=[];
    let text=0,chosen=0,repeat;
    const picks=[];
    c.gysPh.__N.ok=()=>true;
    c.gysPh.__N.apps=()=>[{pkg:'com.taobao.taobao',label:'手机淘宝'},{pkg:'com.netease.cloudmusic',label:'网易云音乐'}];
    c.gysPh.__N.openApp=pkg=>{opened.push(pkg);return true};
    Object.assign(c,{
        AbortController,console:{warn(){}},
        localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]},
        document:{getElementById:()=>null},dispatchEvent(){},addEventListener(){},CustomEvent:function(){},
        setTimeout:(fn,ms)=>{if(ms<300)fn();return 1},clearTimeout(){},setInterval(){},plus:{android:{}},
        myCharacters:[{id:'c',name:'测试'}],globalChats:{},isAutoOn:()=>true,
        getApiConfig:()=>({url:'https://model.invalid',key:'test',model:'test'}),
        smartFetch:async(url,req)=>{
            const b=JSON.parse(req.body);
            if(b.messages?.some(m=>m.content.includes('选一家查看菜单')))return {ok:true,json:async()=>({choices:[{message:{content:'第 2 家'}}]})};
            if(b.messages?.some(m=>m.content.includes('仅输出从 1 开始的序号'))){chosen++;return {ok:true,json:async()=>({choices:[{message:{content:'2'}}]})};}
            if(b.messages?.some(m=>m.content.includes('仅输出一个简短的美团搜索词')))return {ok:true,json:async()=>({choices:[{message:{content:'牛肉面'}}]})};
            if(b.messages?.some(m=>m.content.includes('从实际店名、菜名中选一份')))return {ok:true,json:async()=>({choices:[{message:{content:picks.shift()??'1'}}]})};
            if(b.tools)return {ok:false,status:400,json:async()=>({error:{message:'tools not supported'}})};
            text++;
            const calls=text===1?[{tool:'s0__'+tool,args}]:[];
            return {ok:true,status:200,json:async()=>({choices:[{message:{content:JSON.stringify({calls})}}]})};
        }
    });
    if(browser){
        c.plus.webview={};
        c.gyShoppingCard={openTakeout(query){queries.push(query);return true}};
        if(browser==='meal') c.gyShoppingCard.searchTakeout=async(q,_,__,withMeals)=>{assert.equal(q,'牛肉面');assert.equal(withMeals,true);return {ok:true,pageShown:true,stores:['面馆'],meals:[{store:'面馆',dish:'红烧牛肉面'}]};};
        if(browser==='choose') c.gyShoppingCard.searchTakeout=async (query,check,again)=>{queries.push(query);repeat=again;return {ok:true,pageShown:true,searchRequested:true,stores:[query+'（东门店）',query+'（南门店）']};};
        if(browser==='model') c.gyShoppingCard.searchTakeout=async query=>{queries.push(query);return {ok:true,pageShown:true,searchRequested:true,stores:['蜜雪冰城（东门店）']};};
    }
    let schedule;
    if(browser==='meal') c.gyMealPlan={connect:fn=>schedule=fn,load:()=>null};
    for(const file of ['99-mcp-tasks.js','99-mcp-execution.js','99-mcp.js'])vm.runInNewContext(fs.readFileSync('js/'+file,'utf8'),c);
    const invocation={};
    const items=await c.gyMcpDecide('c',browser==='meal'?'帮我点个外卖，你选':browser==='choose'?'美团搜蜜雪冰城，你自己选一家':browser==='model'?'能帮我找一家外卖店吗？想吃蜜雪冰城':browser?'美团搜蜜雪冰城':'打开指定软件并执行',invocation);
    assert(items?.length===1);
    assert.equal(x.actions().length,0);
    assert.equal(c.gyMcpExecution.status().pending,0);
    assert.equal(c.gyMcpExecution.status().blocked,false);
    if(browser==='meal'){
        const reply=c.gyMcpReplyFacts(invocation.receipt,'c','c').fixedReply;
        assert.match(reply,/红烧牛肉面/);assert.match(reply,/本轮未下单/);
        c.globalChats.c.push({sender:'c',text:'今天想吃什么外卖？',timestamp:Date.now()});
        c.globalChats.c.push({sender:'me',text:'你帮我点',timestamp:Date.now()});
        let follow;
        c.gyOrderCard={orderMeal:async req=>{follow=req;return 'declined'}};
        await c.gyMcpDecide('c','你帮我点',{});
        assert.equal(follow?.confirmMeal,true);
        assert.match(c.globalChats.c.at(-1).text,/美团外卖/);
        assert.doesNotMatch(c.globalChats.c.at(-1).text,/<span|guyu_takeout_browser/);
        c.globalChats.c=[{sender:'me',text:'你帮我点',timestamp:Date.now()}];
        const ambiguous={};
        await c.gyMcpDecide('c','你帮我点',ambiguous);
        assert.match(c.gyMcpReplyFacts(ambiguous.receipt,'c','c').fixedReply,/想让我帮你点外卖/);
        let calls=0;
        c.gyOrderCard={orderMeal:async req=>{
            calls++;
            assert.equal(req.limits.maxCents,2800);
            assert.equal(req.limits.avoid,'花生');
            return 'budget_exceeded';
        }};
        const p={enabled:true,auto:true,limit:2800,avoid:'花生'};
        assert.equal(await schedule('c','2026-12-13',p,()=>true),'budget_exceeded');
        await schedule('c','2026-12-13',p,()=>true);
        await schedule('c','2026-12-14',p,()=>false);
        let allowed=true;
        const search=c.gyShoppingCard.searchTakeout;
        c.gyShoppingCard.searchTakeout=async (...params)=>{
            allowed=false;
            return search(...params);
        };
        await schedule('c','2026-12-15',p,()=>allowed);
        assert.equal(allowed,false);
        assert.equal(calls,1);
        c.gyShoppingCard.searchTakeout=async()=>({ok:true,pageShown:true,stores:['良品粥铺','好太太粥铺','三米粥铺'],meals:[{store:'三米粥铺',dish:'招牌皮蛋瘦肉粥'}],webVisit:7});
        c.gyMealWeb={menu:async req=>{req.report('page_closed');return []}};
        const probe={};
        const exact='帮我点个外卖，你决定吃什么';
        c.globalChats.c=[{sender:'me',text:exact,timestamp:Date.now()+3}];
        await c.gyMcpDecide('c',exact,probe);
        const note=c.gyMcpReplyFacts(probe.receipt,'c','c').fixedReply;
        assert.match(note,/好太太粥铺.*页面已关闭/);
        assert.doesNotMatch(note,/尚未确认的步骤/);
        assert.equal(calls,1);
        const visits=[];
        c.gyMealWeb.menu=async ({merchant,fromMerchant,report})=>{
            visits.push([merchant,fromMerchant]);
            report(visits.length===1?'below_minimum':'switch_blocked');
            return [];
        };
        c.globalChats.c.push({sender:'me',text:exact,timestamp:Date.now()+4});
        await c.gyMcpDecide('c',exact,{});
        assert.deepEqual(visits,[['好太太粥铺',undefined],['良品粥铺','好太太粥铺']]);
        assert.equal(calls,1);
        const requests=[], ordered=[];
        c.gyMealWeb.menu=async ({exclude,merchant})=>{
            requests.push([...exclude]);
            return [{store:merchant,dish:exclude.length?'皮蛋瘦肉粥套餐':'多人餐',priceCents:2200}];
        };
        c.gyOrderCard.orderMeal=async req=>{ordered.push(req);return 'payment_card'};
        const attempt=async (...values)=>{
            picks.push(...values);
            c.globalChats.c.push({sender:'me',text:exact,timestamp:Date.now()+requests.length+5});
            return c.gyMcpDecide('c',exact,{});
        };
        await attempt('0','1');
        assert.deepEqual(requests,[[],['多人餐']]);
        assert.equal(ordered.length,1);
        assert.equal(ordered[0].dish,'皮蛋瘦肉粥套餐');
        c.plus.nativeUI={actionSheet:()=>assert.fail('unexpected manual picker')};
        await attempt('0','0');
        assert.equal(ordered.length,2);
        assert.equal(ordered[1].delegated,true);
        assert.ok(!ordered[1].confirmMeal);
        assert.equal(ordered[1].dish,'皮蛋瘦肉粥套餐');
        c.gyMealPlan.load=()=>({enabled:true,limit:2100,avoid:''});
        assert.equal((await attempt())[0].mealStatus,'menu_budget');
        c.gyMealPlan.load=()=>({enabled:true,limit:3000,avoid:'多人餐、瘦肉'});
        assert.equal((await attempt())[0].mealStatus,'menu_avoid');
        assert.equal(ordered.length,2);
        c.gyMealWeb.menu=async ({merchant})=>[
            {store:merchant,dish:'咸粥套餐',priceCents:2300,needsSpec:true},
            {store:merchant,dish:'早餐小笼包套餐',priceCents:2200,needsSpec:false}
        ];
        await attempt('1');
        assert.equal(ordered.at(-1).dish,'早餐小笼包套餐');
        c.gyMealPlan.load=()=>({enabled:true,limit:4500,avoid:''});
        const breakfast='【咸粥】招牌皮蛋瘦肉粥+蒸饺5个+水煮蛋';
        c.gyMealWeb.menu=async ({merchant,exclude})=>exclude.length?[]:[
            {store:merchant,dish:'【超高性价比】惊呆了老铁！自选三种套餐',priceCents:3999,needsSpec:true},
            {store:merchant,dish:breakfast,priceCents:3880,needsSpec:true}
        ];
        await attempt('0');
        assert.equal(ordered.at(-1).dish,breakfast);
        assert.equal(ordered.at(-1).delegated,true);
    }else if(browser==='choose'){
        const sent=[];
        const input={value:''};
        c.currentChatSessionId='c';
        c.document.getElementById=id=>id==='chatInput'?input:null;
        c.sendChatMessage=()=>{sent.push(input.value);input.value='';};
        for(const term of ['牛肉面','米线']){
            assert.equal(repeat(term),true);
            const message=sent.at(-1);
            assert.equal(message,'美团搜'+term+'，你自己选一家');
            c.globalChats.c ||= [];
            c.globalChats.c.push({sender:'me',text:message,id:term,timestamp:Date.now()});
            const next={};
            await c.gyMcpDecide('c',message,next);
            assert(c.gyMcpReplyFacts(next.receipt,'c','c').fixedReply.includes('我选「'+term+'（南门店）」'));
        }
        assert.deepEqual(queries,['蜜雪冰城','牛肉面','米线']);
        assert.equal(chosen,3);
    }else if(browser){
        assert.deepEqual(queries,['蜜雪冰城']);
        if(browser==='model') assert(text>0); else assert.equal(text,0);
        assert.equal(JSON.parse(items[0].argsText).query,'蜜雪冰城');
        assert.equal(items[0].evidence,browser==='model'?'takeout_stores':'takeout_query');
        assert.match(c.gyMcpReplyFacts(invocation.receipt,'c','c').fixedReply,browser==='model'?/1\. 蜜雪冰城（东门店）/:/店铺结果仍需在页面核对/);
    }else if(blocked){
        assert.equal(opened.length,0);
        assert.equal(items[0].code,'shopping_backend_unavailable');
        assert.match(items[0].summary,/后台购物或外卖渠道尚未连接/);
        assert.match(c.globalChats.c.at(-1).text,/后台购物渠道尚未连接/);
    }else{
        assert.deepEqual(opened,['com.netease.cloudmusic']);
        assert.equal(items[0].bad,false);
    }
}

await run('meituan_search',{query:'面条'},{fallback:true});
await run('tap_element',{token:1,ref:1});
await run('open_app',{name:'淘'});
await run('open_app',{name:'网易云音乐'},{blocked:false});
await run('open_app',{}, {browser:true});
await run('guyu_takeout_browser',{query:'蜜雪冰城'}, {browser:'model'});
await run('guyu_takeout_browser',{}, {browser:'choose'});
await run('guyu_takeout_browser',{}, {browser:'meal'});
console.log('PASS shopping foreground guard, text fallback, package matching and unrelated launch');
