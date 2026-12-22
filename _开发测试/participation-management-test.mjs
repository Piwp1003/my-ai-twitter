import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';

const browser=await launchBrowser(chromium);
try {
 const p=await browser.newPage({viewport:{width:360,height:780}});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('dialog',d=>d.dismiss());
 await p.route(/^https?:/,r=>r.abort());
 await p.goto(fileUrl(path.resolve('index.html')));
 await p.waitForFunction(()=>window.__guyuBooted && window.gyMemoryBookService);
 console.log(await p.evaluate(async()=>{
    const c={name:'林',id:'test',curiosity:{options:{prepareHelp:true},items:[]}};
    myCharacters=[c];globalChats={test:[]};
    const log=globalChats.test;
    let at=Date.now()-100000;
    const request='面试帮我整理几道题', offer='我晚点帮你整理好发给你';
    for(const [topic,text] of [['面试',request],['吉他','我想学吉他']]){
        log.push({timestamp:++at,sender:'me',text});
        const t=gyCuriosity.prepare(c);
        log.push({timestamp:++at,sender:c.id,text:topic==='面试'?offer:'好'});
        t.commit([{kind:'event',topic,quote:text,stage:'prepare',offer,work:true}]);
    }
    const data=JSON.stringify(getFullDataSnapshot());
    const old=JSON.parse(data);
    delete old.myCharacters[0].lifeParticipation;
    delete old.myCharacters[0].curiosity;
    window.fixtures=[JSON.stringify(old),data];
    window.restore=async i=>importData({target:{files:[new File([fixtures[i]],'fixture.json',{type:'application/json'})]}});
    const junk=[null,{}, {topic:'空',id:'a',steps:[null]},...c.lifeParticipation];
    if(gyParticipation.rows({...c,lifeParticipation:junk}).length!==2)throw Error('partial archive');
    const phone=Array.from({length:20000},(_,i)=>({from:'me',at:i+1,text:'随便说说'}));
    gyCuriosity.register('fixture',()=>phone);
    const events=Array.from({length:24},(_,i)=>({topic:'主题'+i,id:String(i),
        steps:Array.from({length:12},(_,j)=>({quote:'随便说说',at:1+i*12+j,app:'fixture',stage:'active'}))}));
    const sample={id:'perf',lifeParticipation:events};
    const start=performance.now();
    for(let i=0;i<10;i++)if(gyParticipation.rows(sample).length!==24)throw Error('large archive');
    const elapsed=performance.now()-start;
    openMemoryHub(c.id);await gyMemoryBookService.refresh();
    return {messages:phone.length,events:24,steps:288,tenReadsMs:Math.round(elapsed)};
 }));
 const open=async()=>p.locator('[data-act=curiosity]').click();
 const save=async()=>{
    await p.locator('#gmbConfirm').click();
    await p.waitForFunction(()=>!document.getElementById('gmbDialog').open);
 };
 await open();
 const root=p.locator('#gmbInterest'), cards=root.locator('article:visible');
 assert.equal(await cards.count(),2);
 await root.locator('[data-tab=jobs]').click();
 assert.equal(await cards.count(),1);
 assert.match(await cards.innerText(),/面试/);
 await root.locator('[data-tab=events]').click();
 await root.getByRole('searchbox').fill('吉他');
 assert.equal(await cards.count(),1);
 assert.match(await cards.innerText(),/吉他/);
 await root.getByText('清空这个角色的记录').click();
 assert.equal(await cards.count(),0);
 await root.getByText('撤销清空').click();
 assert.equal(await cards.count(),2);
 await root.getByText('生活参与与帮忙设置').click();
 assert(await p.locator('#gmbDialog').evaluate(el=>el.scrollWidth<=el.clientWidth+2));
 await root.locator('[data-tab=jobs]').click();
 await root.getByText('取消准备').click();
 assert.equal(await cards.count(),0);
 await save();
 assert(await p.evaluate(()=>myCharacters[0].lifeParticipation.some(e=>e.steps[0].offer?.work?.state==='cancel')));
 await p.evaluate(()=>restore(0));
 await p.waitForFunction(()=>myCharacters[0]&&!myCharacters[0].lifeParticipation);
 assert(await p.evaluate(()=>!gyParticipation.rows(myCharacters[0]).length&&!gyCuriosity.options(myCharacters[0]).prepareHelp));
 await p.evaluate(()=>restore(1));
 await p.waitForFunction(()=>myCharacters[0]?.lifeParticipation?.length===2);
 assert(await p.evaluate(()=>gyParticipation.rows(myCharacters[0]).length===2));
 await p.evaluate(()=>gyMemoryBookService.globalClear());
 assert(await p.evaluate(()=>!myCharacters[0].lifeParticipation.length && !gyHelpWork.schedule(myCharacters[0]) && globalChats.test.length===4));
 assert.deepEqual(errors,[]);
 console.log('PASS mobile search, filters, undo, task cancellation, old/new import, clear with chat retained');
}finally{await browser.close()}
