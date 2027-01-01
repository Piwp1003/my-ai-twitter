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
        myCharacters=[{id:'1',name:'甲',persona:'外冷'}, {id:'2',name:'乙',persona:'活泼'}];
        switchMainView('presets');gyBuiltinsPreset.render();
    });
    const panel=p.locator('#gyActing');
    await panel.locator('summary').first().click();
    const pick=name=>panel.getByLabel(name,{exact:true});
    await pick('寡言与克制').check();
    await pick('温和与体面').check();
    await pick('人设演绎角色').selectOption('1');
    assert(!await pick('寡言与克制').isChecked());
    await pick('玩心与好胜').check();
    const read=()=>p.evaluate(()=>myCharacters.map(c=>[gyCastPersona(c,'novel'),gyCastPersona(c,'group'),gyCastPersona(c,'game'),c.persona]));
    const cast=await read();
    assert.match(cast[0][0],/只挑要紧/);
    assert.match(cast[0][1],/是否方便/);
    assert.doesNotMatch(cast[1][0],/只挑要紧/);
    assert.match(cast[1][1],/赢得漂亮/);
    assert.equal(cast[0][3],'外冷');
    assert.doesNotMatch(cast[0][2],/只挑要紧/);
    const range=panel.locator('.gl-range');
    await range.locator('summary').click();
    await range.locator('select').selectOption('include');
    await range.locator('input[value=group]').check();
    await range.locator('button').click();
    await p.evaluate(()=>saveAllData({immediate:true}));
    await p.reload({timeout:60000});
    await p.waitForFunction(()=>window.__guyuBooted);
    const after=await read();
    assert.match(after[1][1],/赢得漂亮/);
    assert.doesNotMatch(after[1][0],/赢得漂亮/);
    assert.deepEqual(errors,[]);
    console.log('PASS acting choices, role and scene isolation, reload and game exclusion');
}finally{await browser.close()}
