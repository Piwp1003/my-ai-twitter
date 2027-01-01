import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';

const b=await launchBrowser(chromium);
try {
    const p=await b.newPage({viewport:{width:320,height:760}});
    p.setDefaultTimeout(18000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route(/^https?:/,r=>r.abort());
    await p.goto(fileUrl(process.cwd()+'/index.html'),{timeout:50000});
    const ready=()=>p.waitForFunction(()=>window.__guyuBooted && window.gyRenderWorkshopPlans,null,{timeout:45000});
    await ready();
    const box=p.locator('.gw-plans');
    const open=async()=>{
        await p.evaluate(()=>switchMainView('workshop'));
        await box.locator('summary').click();
    };
    const action=async(key,n=0,value,ok=true)=>{
        const old=await box.elementHandle();
        await box.locator('[data-action="'+key+'"]').nth(n).click();
        const dlg=p.locator('.gy-dialog-overlay').last();
        await dlg.waitFor();
        if(value!==undefined) await dlg.locator('.gy-dialog-input').fill(value);
        await dlg.getByRole('button',{name:ok?/^(确定|更新|切换|恢复|删除)$/:/^取消$/}).click();
        await p.waitForFunction(el=>!el.isConnected,old);
    };
    const current=()=>p.evaluate(()=>({
        enabled:aiPresets.map(r=>[r.enabled,r.prompts[0].enabled,r.prompts[0].gyEntryScope]),
        books:worldbooks.map(w=>[w.enabled,w.gyBook,w.gyEntryScope]),regex:regexScripts.map(r=>r.enabled),
        tones:worldbooks.map(w=>w.gyTone),
        mode:gyBuiltinsPreset.overview().name,builtin:gyBuiltinsPreset.planSettings(),
        scope:gyInjectPlanSettings(),surface:gyWorkshopSurface.read(),display:[showStatusInChat,showStatusInPosts,showStatusInDiary,showStatusInComments,showNovelReasoning]
    }));
    await p.evaluate(()=>{
        aiPresets=[{id:'first',name:'旧雨',enabled:true,samplerParams:{temperature:1.4},
            prompts:[{id:1,name:'一',content:'SAVED_ORIGINAL',enabled:true,gyEntryScope:{mode:'include',scenes:['post']}}]}];
        worldbooks=[{id:11,title:'设定',isGlobal:true,enabled:true,content:'WORLD_SECRET',gyBook:{id:'v1',name:'WORLD_SECRET',enabled:false,scope:{mode:'include',scenes:['chat']}},gyBuiltin:'life',gyTone:1}];
        regexScripts=[{id:'r',name:'规则',enabled:false,find:'a',replace:'b',target:'both'}];
        samplerTemperature=0.54;
        showStatusInChat=true;
        gyWorkshopPlans.surface={'story.history':false,'group.status':false,'post.html':false};
        gyInjectSetIn('group','wb.end',false);
        gyInjectSetIn('post','preset.after_persona',true);
        gyBuiltinsPreset.planSettings({enabled:false,mode:null});
    });
    await open();
    const first=await current();
    await action('new',0,'<b>旧雨</b>');
    assert.equal(await box.locator('b').count(),0);
    assert.equal(await box.locator('.gw-plan strong').textContent(),'<b>旧雨</b>');
    await p.evaluate(()=>{
        aiPresets[0].enabled=false;
        aiPresets[0].prompts[0].enabled=false;delete aiPresets[0].prompts[0].gyEntryScope;
        aiPresets[0].prompts[0].content='NEW_TEXT';
        worldbooks[0].enabled=false;
        worldbooks[0].gyBook.enabled=true;
        delete worldbooks[0].gyBook.scope;
        worldbooks[0].gyEntryScope={mode:'exclude',scenes:['novel']};
        worldbooks[0].gyTone=-1;
        regexScripts[0].enabled=true;
        showStatusInChat=false;
        gyWorkshopPlans.surface={'story.status':false,'group.status':true};
        showStatusInDiary=false;
        showNovelReasoning=false;
        gyInjectSameIn('group','wb.end');
        gyInjectSetIn('chat','wb.before_an',false);
        gyInjectSetIn('chat','mem.tweet',false);
        gyBuiltinsPreset.planSettings({enabled:true,mode:1,real:true,'off1-2':true});
    });
    const second=await current();
    await open();
    assert.match(await box.locator('summary').textContent(),/已调整/);
    await action('new',0,'春山');
    await action('copy',0,'副本');
    await action('rename',2,'副本二');
    await action('update',2);
    assert.deepEqual(await current(),second);
    assert(await box.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await action('apply',0,undefined,false);
    assert.deepEqual(await current(),second);
    await action('apply');
    assert.deepEqual(await current(),first);
    await p.evaluate(()=>{
        if(gyInjectInScene('chat',()=>gyInjectOn('mem.tweet'))) throw Error('unrelated scene changed');
        if(document.querySelector('#showStatusInChat')?.checked!==true) throw Error('checkbox drift');
    });
    const saved=await p.evaluate(()=>JSON.stringify(getFullDataSnapshot().gyWorkshopPlans));
    assert.doesNotMatch(saved,/NEW_TEXT|WORLD_SECRET|SAVED_ORIGINAL|sampler|myApiKey|globalChats/);
    assert.equal(await p.evaluate(()=>samplerTemperature),0.54);
    await p.reload({timeout:50000});
    await ready();
    assert.equal(await p.evaluate(()=>JSON.stringify(gyWorkshopPlans)),saved);
    assert.deepEqual(await current(),first);
    await p.setViewportSize({width:1400,height:950});
    await p.evaluate(async()=>{gyPmSet(true,true);await gyPmHomeLoad();gyPmUnlock();gyPmOpen('set')});
    await p.locator('#setIndex [data-settings-key="worldbook"]').click();
    await box.locator('summary').click();
    await action('undo');
    assert.deepEqual(await current(),second);
    assert.equal(await p.evaluate(()=>aiPresets[0].prompts[0].content),'NEW_TEXT');
    assert.equal(await p.evaluate(()=>samplerTemperature),0.54);
    await action('delete',2);
    assert.equal(await box.locator('.gw-plan').count(),2);
    // 模拟主存档拒写。已经切换的内置模式与场景覆盖也应回退。
    await p.evaluate(()=>{window.__normalSave=saveAllData;window.saveAllData=()=>Promise.resolve(false)});
    await box.locator('[data-action="apply"]').first().click();
    await p.locator('.gy-dialog-overlay').getByRole('button',{name:'切换'}).click();
    await p.locator('.gy-dialog-overlay').getByText('无法写入存档。').waitFor();
    await p.locator('.gy-dialog-overlay').getByRole('button',{name:'确定'}).click();
    await p.evaluate(()=>{window.saveAllData=window.__normalSave});
    assert.deepEqual(await current(),second);
    await p.evaluate(()=>{worldbooks=[]});
    await open();
    assert.equal(await box.locator('[data-action="apply"]').count(),0);
    assert.match(await box.innerText(),/找不到原有的世界书/);
    assert.deepEqual(errors,[]);
    console.log('PASS workshop plans, switching, undo after reload, references, display, missing sources and two layouts');
} finally {await b.close()}
