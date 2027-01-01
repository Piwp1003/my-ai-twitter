import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';

const browser=await launchBrowser(chromium);
try {
    const p=await browser.newPage({viewport:{width:390,height:852}});
    p.setDefaultTimeout(7000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route(/^https?:/,r=>r.abort());
    await p.addInitScript(()=>localStorage.setItem('gySettingsPins.v1','["worldbook"]'));
    await p.goto(fileUrl(process.cwd()+'/index.html'),{timeout:30000});
    await p.waitForFunction(()=>window.__guyuBooted&&window.gyBuiltinsPreset,null,{timeout:20000});
    const tab=async name=>{
        // 首次启动的 API 提示会在 10 秒后消失，移开鼠标，避免悬停暂停计时。
        await p.mouse.move(0,0);
        await p.locator('.gw-tabs').getByRole('button',{name,exact:true}).click({timeout:16000});
        await p.locator('.gw-tabs [aria-current="page"]').filter({hasText:name}).waitFor();
    };
    const snapshot=()=>p.evaluate(()=>JSON.stringify({
        aiPresets,worldbooks,plugins,regexScripts,samplerTemperature,samplerTopP,samplerTopK,
        samplerFrequencyPenalty,samplerPresencePenalty,builtin:localStorage.getItem('gy.builtin.v1')
    }));
    const entry=p.locator('#setIndex [data-settings-key="worldbook"]');
    await p.evaluate(()=>switchMainView('settings'));
    for(const keyword of ['世界书与扩展','设定库','演绎工坊','固定模式','独立叙事','按功能自定义','本轮演绎检查']){
        await p.fill('#gsdQuery',keyword);
        await entry.waitFor();
        assert.equal(await p.locator('#setIndex .set-entry:visible').count(),1);
    }
    await p.fill('#gsdQuery','');
    await p.locator('.gsd-modes button').last().click();
    await entry.waitFor();
    assert.equal(await p.locator('#setIndex .set-entry:visible').count(),1);
    const original=await snapshot();
    await entry.click();
    assert.equal(await p.locator('.gw-summary h2').textContent(),'谷雨内置');
    await tab('预设');
    await p.locator('#gyOn').uncheck();
    await tab('总览');
    assert.equal(await p.locator('.gw-summary h2').textContent(),'未启用预设');
    await tab('预设');
    await p.locator('#gyOn').check();
    await tab('总览');
    assert.equal(JSON.parse(original).samplerTemperature,JSON.parse(await snapshot()).samplerTemperature);
    await p.evaluate(()=>{
        aiPresets=[{id:'fixture',enabled:true,name:'<b>春风</b>',prompts:[
            {name:'甲',id:'one',enabled:true,content:'一段示例'},
            {name:'乙',id:'two',enabled:false,content:'停用'},
            {name:'丙',id:'three',enabled:true,content:'  '}
        ],samplerParams:{temperature:1.43}}];
        samplerTemperature=0.42;
        myCharacters.push({id:314,name:'小满'});
        regexScripts=[{id:'rule',name:'测试规则',find:'原句',replace:'新句',target:'ai_output',enabled:true}];
        window.testOriginalRegex=document.getElementById('gyRegexEditor');
        switchMainView('workshop');
    });
    const before=await snapshot();
    assert.equal(await p.locator('.gw-summary h2').textContent(),'<b>春风</b>');
    assert.match(await p.locator('.gw-summary p').textContent(),/1 条/);
    assert.equal(await p.locator('.gw-summary b').count(),0);
    await tab('正则');
    await p.locator('#newRegexName').fill('暂存草稿');
    await p.selectOption('#newRegexCharScope','314');
    assert.match(await p.locator('#regexScriptsList').textContent(),/测试规则/);
    await tab('扩展');
    await p.locator('#pluginsList').waitFor({state:'attached'});
    await tab('世界书');
    await p.locator('#glSearch').waitFor();
    await tab('预设');
    await p.locator('#presetDetailName').waitFor();
    await tab('总览');
    await p.locator('.gw-row[data-route="workshopRegex"]').click();
    assert.equal(await p.inputValue('#newRegexName'),'暂存草稿');
    assert.equal(await p.inputValue('#newRegexCharScope'),'314');
    assert.equal(await snapshot(),before);
    await p.evaluate(()=>gyBack('test'));
    await p.locator('.gw-summary').waitFor();
    await p.evaluate(()=>gyOpenControlCenter('ai'));
    await p.locator('#setPanel-auto #newRegexName').waitFor();
    assert.equal(await p.inputValue('#newRegexName'),'暂存草稿');
    assert(await p.evaluate(()=>testOriginalRegex===document.querySelector('#gyRegexEditor')));
    assert.equal(await p.locator('#gyRegexEditor').count(),1);
    await p.setViewportSize({width:1400,height:950});
    await p.evaluate(async()=>{
        settingsBack();
        gyPmSet(true,true);await gyPmHomeLoad();gyPmUnlock();gyPmOpen('set');
    });
    await entry.click();
    await p.locator('.gw-summary').waitFor();
    for(const name of ['正则','世界书','扩展','预设','总览']){
        await tab(name);
        assert(await p.locator('.gw-tabs').evaluate(e=>e.scrollWidth<=e.clientWidth+1),name);
    }
    assert.equal(await snapshot(),before);
    await p.locator('.gw-inject').click();
    await p.locator('#setPanel-inject').waitFor();
    assert.deepEqual(errors,[]);
    console.log('PASS workshop routes, source, stable configuration, draft, settings pin and both layouts');
} finally {await browser.close()}
