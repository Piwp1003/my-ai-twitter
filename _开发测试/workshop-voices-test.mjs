import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';

const browser=await launchBrowser(chromium);
try{
    const p=await browser.newPage({viewport:{width:390,height:844}});
    p.setDefaultTimeout(15000);
    const requests=[],errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route(/^https?:/,r=>r.abort());
    await p.route('**/chat/completions',r=>{
        const body=r.request().postDataJSON();
        requests.push(body);
        const answer='今天的晚霞像一只橘子。';
        if(body.stream) return r.fulfill({contentType:'text/event-stream',
            body:'data: '+JSON.stringify({choices:[{delta:{content:answer}}]})+'\n\ndata: [DONE]\n\n'});
        return r.fulfill({json:{choices:[{message:{content:answer}}]}});
    });
    await p.goto(fileUrl(process.cwd()+'/index.html'),{timeout:40000});
    const ready=()=>p.waitForFunction(()=>window.__guyuBooted&&window.gyWorkshopVoices,null,{timeout:35000});
    await ready();
    await p.evaluate(()=>{
        aiPresets=[{id:'p',enabled:false,name:'导入范例',samplerParams:{temperature:1.8},prompts:[
            {id:1,enabled:true,name:'主指令',content:'DO_NOT_BORROW'},
            {id:2,enabled:true,name:'作者人格 <i>风</i>',content:'WRITER_ONLY'},
            {id:3,enabled:true,name:'第二条',content:'WRITER_ONLY'},
            {id:4,enabled:false,name:'关闭',content:'DISABLED_ENTRY'},
            {id:5,enabled:true,name:'宏',content:'{{setvar::test::123}}'}
        ]}];
        samplerTemperature=.37;reasoningVaultOn=false;
        presetImportPendingList=aiPresets[0].prompts;
        renderPresetImportPreviewList();
        switchMainView('workshop');
    });
    assert.equal((await p.locator('#presetImportPreviewList').textContent()).match(/创作人格候选/g)?.length,1);
    const voices=p.locator('.gw-voices');
    const plan=p.locator('.gw-plans:not(.gw-voices)');
    const snapshot=()=>p.evaluate(()=>JSON.stringify({aiPresets,samplerTemperature,samplerTopP,samplerTopK,
        myCharacters,globalChats,globalNovels,storySessions,raw:localStorage.getItem('gy.builtin.v1')}));
    const before=await snapshot();
    const run=(f,d='')=>p.evaluate(([f,d])=>JSON.stringify(gyBuiltinsPreset.apply(
        [{role:'system',content:'MAIN_BODY'},{role:'user',content:'用户输入'}],{f,d},'x')),[f,d]);
    const base=await run('续写');
    assert(!base.includes('WRITER_ONLY'));
    await voices.locator('summary').click();
    assert.equal(await voices.getByLabel('启用引用').isChecked(),false);
    const source=voices.getByLabel('预设来源'),entry=voices.getByLabel('人格条目');
    const add=voices.getByRole('button',{name:'加入引用'});
    await add.click();
    await source.selectOption({index:1});
    assert.match(await entry.inputValue(),/候选/);
    assert.equal(await voices.locator('i').count(),0);
    await add.click();
    await entry.selectOption({index:2});
    await add.click();
    await entry.selectOption({index:3});
    assert(await add.isDisabled());
    await entry.selectOption({index:4});
    assert(await add.isDisabled());
    assert.equal(await run('续写'),base);
    await voices.getByLabel('启用引用').check();
    let mixed=await run('续写');
    assert.match(mixed,/静默融合/);
    assert.equal(mixed.match(/WRITER_ONLY/g).length,1);
    assert.equal(mixed.match(/我是春山。/g).length,1);
    assert.doesNotMatch(mixed,/DO_NOT_BORROW|DISABLED_ENTRY/);
    await voices.getByLabel('协作方式').selectOption('静默分工');
    await voices.locator('.gw-plan select').nth(1).selectOption('连续性');
    assert.match(await run('小说'),/〔连续性〕WRITER_ONLY/);
    const assigned=await run('续写');
    assert.match(assigned,/〔主笔〕我是春山。/);
    assert.equal(assigned.match(/我是春山。/g).length,1);
    for(const [f,d] of [['聊天','私聊'],['小说','读完'],['总结','摘要'],['翻译','翻译'],['角色小剧场','演一段'],['发推文','角色发推']]){
        assert.doesNotMatch(await run(f,d),/WRITER_ONLY/);
    }
    await voices.getByLabel('群聊',{exact:true}).check();
    assert.match(await run('聊天','自然群聊与 NPC 接话'),/WRITER_ONLY/);
    assert.doesNotMatch(await run('聊天','私聊'),/WRITER_ONLY/);
    await voices.getByLabel('启用引用').uncheck();
    assert.equal(await run('续写'),base);
    await voices.getByLabel('启用引用').check();
    assert.equal(await snapshot(),before);
    assert(await voices.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await plan.locator('summary').click();
    await plan.locator('[data-action="new"]').click();
    await p.fill('.gy-dialog-input','分工方案');
    await p.locator('.gy-dialog-overlay').getByRole('button',{name:'确定'}).click();
    await plan.locator('.gw-plan').waitFor();
    await voices.locator('summary').click();
    await voices.getByLabel('启用引用').uncheck();
    assert.match(await plan.locator('summary').textContent(),/已调整/);
    const action=async(key,name)=>{
        const old=await plan.elementHandle();
        await plan.locator('[data-action="'+key+'"]').click();
        await p.locator('.gy-dialog-overlay').getByRole('button',{name,exact:true}).click();
        await p.waitForFunction(el=>!el.isConnected,old);
    };
    await action('apply','切换');
    assert.match(await run('续写'),/WRITER_ONLY/);
    await action('undo','恢复');
    assert.equal(await run('续写'),base);
    await action('apply','切换');
    assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(gyWorkshopPlans)),/WRITER_ONLY|DO_NOT_BORROW|setvar/);
    await p.reload({timeout:40000});
    await ready();
    assert.match(await run('续写'),/〔连续性〕WRITER_ONLY/);
    await p.evaluate(()=>{
        aiPresets[0].prompts[1].gyEntryScope={mode:'exclude',scenes:['novel']};
    });
    assert.match(await run('续写'),/〔主笔〕WRITER_ONLY/);
    await p.evaluate(()=>{aiPresets[0].prompts[2].gyEntryScope={mode:'include',scenes:['chat']}});
    assert.doesNotMatch(await run('续写'),/WRITER_ONLY/);
    await p.evaluate(()=>{
        delete aiPresets[0].prompts[2].gyEntryScope;
        delete aiPresets[0].prompts[1].gyEntryScope;
        aiPresets[0].prompts[1].content='EDITED_VOICE';
        myApiKey='sk-test';myApiUrl='https://api.test.local/v1';myModel='test';
        subApiKey='';subApiUrl='';reasoningVaultOn=false;
        switchMainView('storyStudio');
    });
    await p.getByRole('button',{name:'＋ 新建续写'}).click();
    for(const stream of [true,false]){
        await p.evaluate(v=>{enableStreaming=v},stream);
        await p.fill('#ssInput',stream?'写一段春天':'续写夏天');
        await p.click('#ssSend');
        await p.waitForFunction(n=>ssSession().turns.length===n&&ssSession().turns.at(-1).text.includes('橘子'),stream?2:4);
    }
    assert.equal(requests.length,2);
    assert(requests[0].stream&&!requests[1].stream);
    for(const body of requests){
        const prompt=JSON.stringify(body.messages);
        assert.equal(prompt.match(/EDITED_VOICE/g)?.length,1);
        assert.doesNotMatch(prompt,/DO_NOT_BORROW|DISABLED_ENTRY/);
        assert.equal(body.temperature,.37);
    }
    await p.evaluate(()=>{aiPresets[0].enabled=true});
    const imported=await run('续写');
    assert.match(imported,/我是春山。/);
    assert.doesNotMatch(imported,/EDITED_VOICE|谷雨内置预设/);
    await p.evaluate(()=>{aiPresets[0].enabled=false;aiPresets[0].prompts.splice(1,1);switchMainView('workshop')});
    assert.match(await voices.locator('summary').innerText(),/来源待检查/);
    assert.doesNotMatch(await run('续写'),/EDITED_VOICE/);
    await plan.locator('summary').click();
    await plan.getByText(/创作人格引用缺失/).waitFor();
    assert.equal(await plan.locator('[data-action="apply"]').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS workshop voices, imported candidates, scopes, single injection, modes, plans and both request paths');
} finally {await browser.close()}
