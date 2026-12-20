import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
const browser=await launchBrowser(chromium);
try {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.goto(fileUrl(path.resolve('文档/世界时间线-交互预览.html')));
    const events=page.locator('.event');
    assert.equal(await events.count(),4);
    await page.screenshot({path:'文档/世界时间线-手机预览.png',fullPage:true});
    await events.first().click();
    assert.equal(await events.count(),2);
    await page.screenshot({path:'文档/世界事件详情-手机预览.png',fullPage:true});
    await page.selectOption('#mode','小雨');
    assert.equal(await events.count(),2);
    await page.selectOption('#mode','owner');
    assert.equal(await events.count(),6);
    await page.getByText('往来',{exact:true}).click();
    assert.equal(await events.count(),2);
    await page.setViewportSize({width:320,height:680});
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
    await page.addScriptTag({path:'js/55-world-events.js'});
    const checks=await page.evaluate(async()=>{
        const api=gyWorldEvents,w='test-1',members=['a','b','c'];
        await api.start(w,members);
        const e={id:'1',at:1,actors:['a'],title:'秘密'};
        await Promise.all([api.record(w,e),api.record(w,e)]);
        const published={id:'2',at:2,actors:['a'],title:'出版',scope:'public',parent:'1'};
        await api.record(w,published);
        let denied=0;
        for(const action of [()=>api.markRead(w,'1','b'),()=>api.record(w,{...e,title:'冲突'}),()=>api.record(w,{...e,id:'3',actors:['b'],parent:'2',at:3}),()=>api.markRead(w,'2','other')]){
            try{await action()}catch{denied++}
        }
        const before=api.timeline(await api.load(w),'role','b');
        await api.markRead(w,'2','b');
        await api.record(w,{...e,id:'3',actors:['b'],parent:'2',at:3});
        const saved=await api.load(w);
        const state=api.project(saved,{peers:[{id:'p',aId:'a',bId:'b',summary:'信件',at:4}],
            theater:[{id:'th_p',peerId:'p',charAId:'a',charBId:'b',summary:'信件',at:4},{id:'t',at:5,charAId:'b',charBId:'other',summary:'跨世界'}],
            characters:[{id:'a',happenings:[{what:'独处',at:6},{what:'偶遇',at:7,who:'小林'}]}]});
        return [denied,before.length,api.timeline(state,'role','b').map(x=>x.parent),api.timeline(state,'role','c').length,api.timeline(state,'owner').length,api.timeline(state).length];
    });
    assert.deepEqual(checks,[4,0,[null,'2',null],0,5,1]);
    await page.reload();
    await page.addScriptTag({path:'js/55-world-events.js'});
    assert.equal(await page.evaluate(async()=> (await gyWorldEvents.load('test-1')).events.length),3);
    await page.evaluate(()=>gyWorldEvents.forget('test-1'));
    assert.equal(await page.evaluate(()=>gyWorldEvents.load('test-1')),null);
    await page.route(/^https?:/,r=>r.abort());
    await page.goto(fileUrl(path.resolve('index.html')));
    await page.waitForFunction(()=>window.__guyuBooted===true);
    await page.waitForFunction(()=>!!window.gyWorldEvents && typeof window.gyLifeRoll==='function',null,{timeout:12000});
    console.log('PASS preview navigation, filters, mobile width, persistence, isolation, deduplication and causal links');
} finally {await browser.close()}
