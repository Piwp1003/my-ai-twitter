import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.dismiss());
 await page.route(/^https?:/,r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('gyPlayOn','1');localStorage.setItem('gySoftOn','1')});
 await page.goto(fileUrl(path.resolve('index.html')));
 await page.waitForFunction(()=>window.__guyuBooted&&window.gyxPromiseData&&window.gyxEyeOpen&&window.gyContinuity);
 await page.waitForTimeout(700);
 await page.evaluate(async()=>GYS.ready());
 await page.evaluate(()=>{
    const check=(v,msg)=>{if(!v)throw Error(msg)};
    const now=Date.now(),H=3600000;
    const c={id:'sam',name:'小满'}, other={id:'other',name:'初夏'};
    myCharacters=[c,other]; globalChats={sam:[],other:[]};
    const log=globalChats.sam;
    const prompt=(...lines)=>{
        log.length=0;
        lines.forEach(text=>log.push({sender:'me',text,timestamp:now}));
        return getChatNaturalnessPrompt('sam','online','sam');
    };
    check(prompt('我好想你了').includes('自己有没有被打动'),'affection');
    check(prompt('全世界最讨厌你！').includes('拿不准'),'ambiguity');
    check(prompt('对不起').includes('听到道歉'),'apology');
    check(prompt('我们和好吧').includes('邀请和好'),'offer');
    check(prompt('我真的生气了','我已经不生气了','明天去看电影吧').includes('已经表示释怀'),'resolved');
    check(prompt('哈哈','别这样','我是认真的','我爱你').includes('先停下'),'boundary priority');
    check(gyRelationshipCue('我说了不要')?.quiet,'explicit stop');
    check(gyCuriosity.prepare(c)?.prompt.includes('本轮不新增好奇事项'),'quiet');
    const t={id:'c:sam',who:'c:sam',msgs:[{from:'me',text:'别亲我'}]};
    check(GYS.chatHint(t).includes('先停下'),'soft');
    check(!GYS.chatHint({...t,kind:'group'}).includes('先停下'),'soft group');
    globalChats.g_test=log;
    check(!getChatNaturalnessPrompt('g_test','online','sam').includes('先停下'),'group');
    log.push({sender:'sam',text:'好',timestamp:now});
    check(!getChatNaturalnessPrompt('sam','online','sam').includes('先停下'),'expires');
    check(prompt('你刚才那句话让我很难受','哈哈').includes('认真听对方'),'complaint');
    check(gyCuriosity.prepare(c)?.prompt.includes('先听清这次'),'pause');
    prompt('我刚下班');
    check(!gyCuriosity.prepare(c)?.prompt.includes('本轮不新增好奇事项'),'resume');
    for(const text of ['不要放手','别停','别抱怨','我不是不喜欢你','我讨厌加班','她说“别亲我”','小说里写着「我爱你」','我想你了才怪','我真的生气了才怪','你刚才那句话让我笑死了'])
        check(!gyRelationshipCue(text),text);
 });
 assert.deepEqual(errors,[]);
 console.log('PASS relationship cues, boundaries, repair, group isolation and curiosity');
}finally{await browser.close()}
