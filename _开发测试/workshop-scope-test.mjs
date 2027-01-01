import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';

const browser=await launchBrowser(chromium);
try {
    const p=await browser.newPage({viewport:{width:320,height:760}});
    const errors=[];
    const requests=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route(/^https?:/,r=>r.abort());
    await p.route('**/chat/completions',r=>{
        requests.push(JSON.stringify(r.request().postDataJSON().messages));
        return r.fulfill({json:{choices:[{message:{content:JSON.stringify({replies:[{text:'记下了。',delay:0.01}]})}}]}});
    });
    await p.goto(fileUrl(process.cwd()+'/index.html'));
    await p.waitForFunction(()=>window.__guyuBooted && window.gyInjectScope);
    const source=await p.evaluate(async()=>{
        await gyInjectSet('wb.after_an',false);
        for(const k of ['wb.at_depth','wb.before_an','preset.after_persona']) gyInjectSetIn('chat',k,false);
        gyInjectSetIn('chat','wb.after_an',true);
        gyInjectViewMode('feat');
        aiPresets=[{id:'sample',name:'测试',enabled:true,prompts:[
            {content:'PRESET_MAIN'},
            {content:'PRESET_DEPTH',injectionDepth:2},
            {content:'PRESET_END',injectionDepth:1,position:'end'}
        ]}];
        window.sampleBooks=worldbooks=['at_depth','before_an','after_an'].map(position=>({
            id:position,position,depth:2,title:position,content:'WB_'+position,isGlobal:true,enabled:true
        }));
        window.scopeSample=scene=>gyInjectInScene(scene,()=>{
            const char=myCharacters[0] || {name:'测试',id:'sample'};
            const main=buildBasePrompt(char,false,'',{precomputedWbEntries:sampleBooks,
                excludeDepthPresetEntries:true,excludeWorldbookPositions:sampleBooks.map(w=>w.position)});
            const turns=[{role:'user',content:'新消息'}];
            for(const entry of [...getActivePresetDepthEntries(char),...getWorldbookDepthEntries(sampleBooks)])
                insertTextAtDepth(turns,entry.depth,entry.content,entry.role);
            const {before,after}=getWorldbookAnAnchorText(sampleBooks);
            return [main,...turns.map(t=>t.content),before,after].join('\n').match(/PRESET_\w+|WB_\w+/g)?.sort();
        });
        switchMainView('workshop');
        return localStorage.getItem('gyInjectOffV1');
    });
    const chat=['PRESET_END','WB_after_an'];
    const group=['PRESET_DEPTH','PRESET_END','PRESET_MAIN','WB_at_depth','WB_before_an'];
    assert.deepEqual(await p.evaluate(()=>scopeSample('chat')),chat);
    assert.deepEqual(await p.evaluate(()=>scopeSample('group')),group);
    assert.deepEqual(await p.evaluate(()=>gyInjectInScene('novel',()=>getCharacterWorldbookText(null).match(/WB_\w+/g)?.sort())),['WB_at_depth','WB_before_an']);
    const select=p.getByLabel('查看场景');
    const state=key=>p.locator('.gw-scope [data-key="'+key+'"] small').textContent();
    await select.selectOption('group');
    assert.equal(await state('wb.after_an'),'关 · 跟随总设置');
    await select.selectOption('chat');
    assert.equal(await state('wb.after_an'),'开 · 单独设置（总设置关）');
    assert.equal(await state('preset.after_persona'),'关 · 单独设置（总设置开）');
    await p.locator('.gw-scope summary').first().click();
    assert(await p.locator('#gyWorkshopOverview').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    assert.equal(await p.evaluate(()=>localStorage.getItem('gyInjectOffV1')),source);
    assert.equal(await p.evaluate(()=>gyInjectScene()),'');
    await p.locator('.gw-inject').click();
    await p.locator('.gyinj-chip.on').filter({hasText:'私聊回复'}).waitFor();
    assert.equal(await p.locator('.gyinj-g.open').count(),2);
    assert.equal(await p.evaluate(()=>localStorage.getItem('gy_inj_viewmode')),'feat');
    await p.evaluate(async()=>{
        myApiKey='sk-test';myApiUrl='https://api.test.local/v1';myModel='test';enableStreaming=false;
        const id='scope-chat',text='请记下这件事';
        myCharacters.push({id,name:'小满',handle:'@test',persona:'测试',worldbooks:[],postFreq:{interval:0,unit:'day'},alternateGreetings:[]});
        globalChats[id]=[{sender:'me',text,timestamp:Date.now()}];
        switchMainView('chat');switchChatSession(id);
        await triggerAIBatchReply(id,text);
    });
    const sent=requests.find(s=>s.includes('请记下这件事'));
    assert(sent,'应捕获私聊请求');
    assert.deepEqual(sent.match(/PRESET_\w+|WB_\w+/g)?.sort(),chat);
    await p.evaluate(()=>gyInjectSameIn('chat','preset.after_persona'));
    assert.deepEqual(await p.evaluate(()=>scopeSample('chat')),[...chat,'PRESET_DEPTH','PRESET_MAIN'].sort());
    assert.deepEqual(await p.evaluate(()=>scopeSample('group')),group);
    await p.reload();
    await p.waitForFunction(()=>window.__guyuBooted && window.gyInjectScope);
    await p.evaluate(()=>switchMainView('workshop'));
    await select.selectOption('chat');
    assert.equal(await state('preset.after_persona'),'开 · 跟随总设置');
    assert.equal(await state('wb.at_depth'),'关 · 单独设置（总设置开）');
    assert.deepEqual(errors,[]);
    console.log('PASS scope preview, group vs chat, depth and author notes, inheritance, reload and 320px');
} finally {await browser.close()}
