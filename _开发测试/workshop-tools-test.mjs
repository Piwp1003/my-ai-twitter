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
        aiPresets=[{id:'orig',name:'原预设',enabled:true,prompts:[]},
            {id:'alt',name:'备选',enabled:false,samplerParams:{temperature:1.75},
                prompts:[{id:'s',name:'<img onerror="throw 1">',content:'A[BC]{{user}}',enabled:false}]}];
        worldbooks=[{id:73,title:'茶树',category:'种子',keywords:'采茶',content:'毛尖'}];
        plugins=[{id:'pid',type:'prompt',description:'石榴花开',name:'树枝',scope:'global',enabled:false}];
        regexScripts=Array.from({length:30},(_,i)=>({id:'reg'+i,name:'标记'+i,find:'find'+i,replace:'dest'+i,enabled:false}));
        gyWorkshopPlans.items=[{name:'春天',id:'one',data:{}},{name:'春天',id:'two',data:{}}];
        switchMainView('worldbook');
        activeWbCategoryFilter='其他';
        document.querySelector('#glSearch').value='不匹配';
        document.querySelector('#glSearch').dispatchEvent(new Event('input'));
        switchMainView('workshop');
    });
    const snapshot=()=>p.evaluate(()=>JSON.stringify({aiPresets,worldbooks,regexScripts,plugins,gyWorkshopPlans,
        samplerTemperature,samplerTopP,builtin:gyBuiltinsPreset.planSettings()}));
    const before=await snapshot();
    const tools=p.locator('.gw-tools');
    const q=tools.locator('input');
    const query=async value=>{
        assert.equal(await tools.count(),1);
        assert(await tools.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await q.fill(value);
    };
    async function go(word,view,selector,n=0){
        await query(word);
        await tools.locator('[data-view="'+view+'"]').nth(n).click();
        await p.locator(selector+':focus').waitFor({timeout:4000});
        assert.equal(await q.inputValue(),'');
    }
    await query('春山');
    await tools.locator('summary').filter({hasText:/· 春山$/}).click();
    await tools.locator('details[open] p').waitFor();
    await q.press('Escape');
    await query('[bc]');
    await tools.locator('[data-view=presets]').waitFor();
    assert.equal(await tools.locator('img').count(),0);
    await q.press('Enter');
    await p.locator('#presetPromptList [data-idx="0"]:focus').waitFor({timeout:4500});
    assert.equal(await p.inputValue('#presetDetailName'),'备选');
    await go('采茶','worldbook','.gl-entry');
    await query('find');
    await tools.getByText('更多结果').click();
    await tools.getByText('正则 · 标记29',{exact:true}).click();
    const preview=p.locator('.gy-regex-row:focus [data-regex-index="29"]');
    await preview.waitFor({timeout:4000});
    assert((await preview.boundingBox()).width>80);
    await go('石榴花','plugins','.wb-card');
    await go('春天','workshop','.gw-plan[data-plan-id="two"]',1);
    assert.equal(await snapshot(),before);
    for(const [name,id] of [['预设','presetImportInput'],['插件','pluginImportInput'],['世界书','wbFileInput']]){
        await tools.getByText('导入导出').click();
        const wait=p.waitForEvent('filechooser');
        await tools.getByText('导入'+name,{exact:true}).click();
        const picker=await wait;
        assert.equal(await picker.element().getAttribute('id'),id);
        if(name==='插件'){await picker.setFiles([]);continue}
        const preset=name==='预设';
        await picker.setFiles({name:preset?'sample.json':'sample.txt',mimeType:preset?'application/json':'text/plain',
            buffer:Buffer.from(preset?JSON.stringify({prompts:[{identifier:'leaf',name:'作者',content:'茶树'}]}):'测试资料')});
        await p.locator(preset?'#presetImportPreviewModal':'#wbImportPreviewModal').waitFor();
        await p.evaluate(preset=>preset?cancelPresetImportPreview():cancelWbImportPreview(),preset);
    }
    assert.equal(await snapshot(),before);
    await p.evaluate(()=>{window.saveTextFileForApp=(_,text)=>window.testSaved=JSON.parse(text)});
    await tools.getByText('导入导出').click();
    await tools.getByText('分模块备份与恢复').click();
    const picked=()=>p.locator('#gyModOv input[data-m]:checked').evaluateAll(els=>els.map(e=>e.dataset.m));
    assert.deepEqual(await picked(),['world']);
    await p.evaluate(()=>gyModImportOpen({worldbooks:[],aiPresets:[],myCharacters:[]}));
    assert.deepEqual(await picked(),['world']);
    await p.evaluate(()=>gyModTab('export'));
    assert.deepEqual(await picked(),['world']);
    await p.evaluate(async()=>{await gyModExportGo()});
    assert.deepEqual(await p.evaluate(()=>Object.keys(testSaved.data).sort()),
        ['aiPresets','gyWorkshopPlans','reasoningFormats','regexScripts','worldbookCategories','worldbooks']);
    await p.evaluate(()=>gyModExportOpen());
    assert((await picked()).includes('chats'));
    assert(!(await picked()).includes('api'));
    await p.evaluate(()=>{document.querySelector('#gyModOv').remove();switchMainView('settings')});
    assert.equal(await tools.count(),0);
    await p.setViewportSize({width:1400,height:950});
    await p.evaluate(async()=>{gyPmSet(true,true);await gyPmHomeLoad();gyPmUnlock();gyPmOpen('set')});
    await p.locator('#setIndex [data-settings-key="worldbook"]').click();
    await go('毛尖','worldbook','.gl-entry');
    await go('dest29','workshopRegex','#regexScriptsList [data-script-index="29"]');
    assert.equal(await snapshot(),before);
    assert.deepEqual(errors,[]);
    console.log('PASS cross-tab search, readonly previews, pagination, import & scoped backup, phone layout');
} finally {await browser.close()}
