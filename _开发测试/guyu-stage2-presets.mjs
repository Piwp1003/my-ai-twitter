import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';

const browser=await launchBrowser(chromium);
try{
    const p=await browser.newPage({viewport:{width:320,height:800}});
    p.setDefaultTimeout(17000);
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
    await p.route(/^https?:/,r=>r.abort());
    await p.goto(fileUrl(process.cwd()+'/index.html'),{timeout:45000});
    await p.waitForFunction(()=>window.__guyuBooted&&window.gyWorkshopTools);
    await p.mouse.move(0,0);
    await p.evaluate(()=>{
        aiPresets=[{id:'p',name:'测试',enabled:true,prompts:[
            {id:'a',name:'甲',content:'相同',enabled:true,position:'end'},
            {id:'b',name:'乙',content:'独立',enabled:true},
            {id:'c',name:'丙',content:'相同',enabled:false}
        ]}];
        switchMainView('presets');selectPresetTab('p');
    });
    const box=p.locator('#presetPromptList'),panel=box.locator('.gy-prompt-tools');
    const search=panel.locator('input[type=search]'),bulk=panel.locator('details');
    const ids=()=>box.locator('.preset-prompt-row[data-idx]:visible').evaluateAll(rows=>rows.map(e=>e.dataset.idx));
    const state=()=>p.evaluate(()=>aiPresets[0].prompts.map(e=>[e.id,e.gyGroup||'',e.enabled]));
    const last=box.locator('[data-idx="2"] [title="启用/禁用这条模块"]');
    await last.check();
    await panel.locator('[data-duplicates]').click();
    await last.uncheck();
    assert(await panel.locator('[data-duplicates]').isHidden());
    assert.deepEqual(await ids(),['0','2']);
    await bulk.locator('summary').click();
    await bulk.locator('[type=checkbox]').check();
    await bulk.locator('[type=text]').fill('日常<em>');
    await bulk.locator('[data-action=group]').click();
    assert.deepEqual(await state(),[['a','日常<em>',true],['b','',true],['c','日常<em>',false]]);
    await panel.locator('select').selectOption('all');
    assert.deepEqual(await ids(),['0','2','1']);
    assert.equal(await box.locator('summary em').count(),0);
    await box.locator('.gy-prompt-group summary').first().click();
    await bulk.locator('summary').click();
    await bulk.locator('[type=checkbox]').check();
    await bulk.locator('[data-action=off]').click();
    assert.deepEqual(await state(),[['a','日常<em>',true],['b','',false],['c','日常<em>',false]]);
    await search.fill('丙');
    assert.deepEqual(await ids(),['2']);
    await box.evaluate(e=>e.gyRevealPrompt(0));
    assert.deepEqual(await ids(),['0','2','1']);
    await panel.locator('[data-mode]').click();
    assert.deepEqual(await ids(),['0','1','2']);
    assert(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    const range=box.locator('[data-idx="0"] .gl-range');
    await range.locator('summary').click();
    await range.locator('select').selectOption('include');
    await range.locator('input[value="chat"]').check();
    await range.locator('button').click();
    const contexts=await p.evaluate(()=>{
        const fixed=scene=>gyInjectInScene(scene,()=>getActivePresetPromptText(null,false,'id','end').trim());
        const results=['chat','group','post','novel','phoneTalk'].map(fixed);
        aiPresets[0].prompts[0].injectionDepth=2;
        const deep=scene=>gyInjectInScene(scene,()=>getActivePresetDepthEntries(null,'id').length);
        results.push(deep('chat'),deep('group'));
        aiPresets[0].prompts[0].injectionDepth=0;
        return results;
    });
    assert.deepEqual(contexts,['相同','','','','',1,0]);
    const copy=await p.evaluate(async()=>{
        const old=saveTextFileForApp;
        let text;
        try{saveTextFileForApp=(name,body)=>text=body;exportPreset('p')}finally{saveTextFileForApp=old}
        await handlePresetFileUpload({target:{files:[new File([text],'测试.json')]}});
        confirmPresetImportAll();
        return aiPresets.at(-1).prompts.map(x=>[x.gyGroup||'',x.position,x.enabled]);
    });
    assert.deepEqual(copy,[['日常<em>','end',true],['','after_persona',false],['日常<em>','after_persona',false]]);
    assert.deepEqual(await p.evaluate(()=>aiPresets.at(-1).prompts[0].gyEntryScope),{mode:'include',scenes:['chat']});
    assert.deepEqual(errors,[]);
    console.log('PASS 320px preset groups, filtered batch edits, original order, reveal, JSON roundtrip');
}finally{await browser.close()}
