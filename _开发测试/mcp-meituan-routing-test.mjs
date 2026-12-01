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
    let text=0;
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
            if(b.tools)return {ok:false,status:400,json:async()=>({error:{message:'tools not supported'}})};
            text++;
            const calls=text===1?[{tool:'s0__'+tool,args}]:[];
            return {ok:true,status:200,json:async()=>({choices:[{message:{content:JSON.stringify({calls})}}]})};
        }
    });
    if(browser){
        c.plus.webview={};
        c.gyShoppingCard={openTakeout(query){queries.push(query);return true}};
        if(browser==='model') c.gyShoppingCard.searchTakeout=async query=>{queries.push(query);return {ok:true,pageShown:true,searchRequested:true,stores:['蜜雪冰城（东门店）']};};
    }
    for(const file of ['99-mcp-tasks.js','99-mcp-execution.js','99-mcp.js'])vm.runInNewContext(fs.readFileSync('js/'+file,'utf8'),c);
    const invocation={};
    const items=await c.gyMcpDecide('c',browser==='model'?'能帮我找一家外卖店吗？想吃蜜雪冰城':browser?'美团搜蜜雪冰城':'打开指定软件并执行',invocation);
    assert(items?.length===1);
    assert.equal(x.actions().length,0);
    assert.equal(c.gyMcpExecution.status().pending,0);
    assert.equal(c.gyMcpExecution.status().blocked,false);
    if(browser){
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
console.log('PASS shopping foreground guard, text fallback, package matching and unrelated launch');
