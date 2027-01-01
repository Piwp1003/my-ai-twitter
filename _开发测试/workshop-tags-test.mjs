import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const b=await launchBrowser(chromium);
try{
    const p=await b.newPage({viewport:{width:320,height:844}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(10000);
    await p.route(/^https?:/,r=>r.abort());
    await p.goto(fileUrl(process.cwd()+'/index.html'),{timeout:60000});
    await p.waitForFunction(()=>window.__guyuBooted&&window.gyWorkshopCheckTags);
    await p.evaluate(()=>{
        aiPresets=[{id:'one',name:'一',enabled:true,prompts:[
            {id:'a',name:'雨天',content:'写作格式 <Weather>天气</Weather>',position:'before_persona'},
            {id:'b',name:'<img src=bad>',enabled:false,content:'[花开]正文[/花开]'}
        ]},{id:'two',name:'二',enabled:false,prompts:[{id:'d',name:'船',content:'<渡口>...</渡口>'}]}];
        worldbooks=[{id:1,title:'角色状态',isGlobal:true,position:'end',content:'[STATE_START]说明[STATE_END]',keywords:'时光'}];
        const rule=(name,find,params={})=>mapStRegexScriptItem({scriptName:name,findRegex:find,markdownOnly:true,...params});
        regexScripts=[rule('天气','/<weather>(.*?)<\\/weather>/gi'),
            rule('花卡','\\[花开\\](.*?)\\[\\/花开\\]'),
            rule('渡船','<渡口>(.*?)</渡口>'),
            rule('状态','\\[STATE_START\\](.*?)\\[STATE_END\\]',{promptOnly:true,markdownOnly:false}),
            rule('忽略','<section>(.*)</section>'),
            rule('用户','<USER>(.*?)</USER>',{placement:[1]}),
            rule('停用','<OFF>(.*?)</OFF>',{disabled:true}),
            ...Array.from({length:7},(_,i)=>rule('候选'+i,'<空'+i+'>(.*?)</空'+i+'>'))];
        gyInjectSetIn('novel','wb.end',false);
        switchMainView('workshop');
        window.gyTagSnapshot=()=>JSON.stringify([aiPresets,regexScripts,worldbooks,worldbookTriggerState,gyWorkshopPlans]);
        window.beforeTags=gyTagSnapshot();
        window.applyRegexScriptList=()=>{throw Error('不应执行脚本')};
    });
    const panel=p.locator('.gw-tags');
    await p.locator('.gw-check summary').click();
    const text=await panel.innerText();
    assert.match(text,/核对 11 处，9 项待核对/);
    assert.match(text,/来源条目已关闭/);
    assert.match(text,/来自其他预设/);
    assert.doesNotMatch(text,/天气|停用|用户|忽略/);
    assert.equal(await panel.locator('img').count(),0);
    assert.equal(await panel.locator('div').count(),6);
    await panel.getByText('查看更多提示').click();
    assert.equal(await panel.locator('div').count(),9);
    assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await p.getByLabel('查看场景').selectOption('novel');
    assert.match(await panel.innerText(),/\[STATE_START\].*注入位置/);
    assert(await p.evaluate(()=>beforeTags===gyTagSnapshot()));
    await p.locator('.gw-surface summary').click();
    await p.locator('.gw-surface select').selectOption('story');
    await p.locator('.gw-surface [name=historyRegex]').uncheck();
    assert.match(await panel.innerText(),/此场景已关闭历史提示词正则/);
    await p.locator('.gw-surface [name=historyRegex]').check();
    await panel.getByText('世界书 · 角色状态').click();
    await p.locator('.gl-entry:focus').waitFor();
    await p.evaluate(()=>switchMainView('workshop'));
    await p.locator('.gw-check summary').click();
    await panel.getByText('正则 · 花卡').click();
    await p.locator('#regexScriptsList [data-script-index="1"]:focus').waitFor();
    assert.deepEqual(errors,[]);
    console.log('PASS static tag pairs, scope, disabled sources, pagination, live settings, navigation, readonly');
}finally{await b.close()}
