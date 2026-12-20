import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
const browser=await launchBrowser(chromium);
try{
 for(const kind of ['art','music','game']){
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(7000);
    await page.route(/^https?:/,r=>r.abort());
    await page.goto(fileUrl(path.resolve('index.html')));
    await page.waitForFunction(()=>window.__guyuBooted);
    await page.evaluate(async kind=>{
        const art={sky:['#6a93bd','#ffe2ab'],shapes:[['#fff2cd',148,180,62],['#8e94a8','M0 190 L300 308 L600 170 L600 470 L0 470Z'],['#396489','M0 304 L600 304 L600 470 L0 470Z'],['#ffe2aa','M99 322 L220 322 L147 328Z']]};
        const music={melody:Array(8).fill([72,76,79,0,76,74,72,0]).flat(),chords:Array(8).fill([48,55,64])};
        const game={steps:[1,3,7],ending:'靠岸啦'};
        for(const id of ['a','b']){
            const name=id==='a'?'小壹':'小林';
            const chapter={id:'ch'+id,content:'简介',timestamp:10,journalAuthor:{id,name},piece:{kind,title:({art:'暮色海湾',music:'海浪与风',game:'岛上的灯塔'})[kind]+(id==='a'?'':' Ⅱ'),data:{art,music,game}[kind]}};
            const book={id:'book'+id,journalAuthor:id,kind,title:'海边邮局',chapters:[chapter],journalDraft:{...chapter,id:'draft'+id,piece:{...chapter.piece,title:'不能公开'}}};
            myCharacters.push({id,name,journalWorks:[book]});
        }
        window.getApiMain=()=>({key:'fixture'});
        window.apiCalls=0;
        window.callChatCompletionAPI=()=>{apiCalls++;throw Error('unexpected call')};
        if(kind==='game')gyUnifiedGameHallOpen();
        if(kind==='music')gysMusicOpenBox('lib');
        if(kind==='art')await gyImageHubOpen('gallery','a');
    },kind);
    const parent=page.locator({art:'#gyImageHub',music:'#gys_music',game:'#gyGameHall'}[kind]);
    const shelf=parent.locator('gy-career-shelf:visible').first();
    await shelf.waitFor();
    assert.equal(await shelf.locator('button').count(),2);
    assert.equal(await shelf.getByText('不能公开').count(),0);
    if(kind==='game')await page.locator('#gghSearch').fill('小壹');
    if(kind==='art')await parent.locator('[data-photo-filter=ta]').click();
    if(kind!=='music')assert.equal(await shelf.locator('button').count(),1);
    if(kind==='art')assert.equal(await page.locator('#gihCount').innerText(),'1 张');
    await shelf.locator('button').first().scrollIntoViewIfNeeded();
    await page.screenshot({path:'文档/世界作品入口-'+kind+'.png'});
    await shelf.locator('button').first().click();
    const d=page.locator('#gyWorldJournalDialog');
    await d.locator({art:'canvas',music:'.play',game:'.grid'}[kind]).waitFor();
    assert.equal(await d.locator('.draft').count(),0);
    if(kind==='music'){
       await d.locator('.play').click();await d.getByText('00:01',{exact:true}).waitFor();
    }
    if(kind==='game')await d.locator('.grid button').first().click();
    await d.locator('header button').click();
    await d.waitFor({state:'detached'});
    await shelf.waitFor();
    if(kind==='game'){
       assert.equal(await page.locator('#gghSearch').inputValue(),'小壹');
       await shelf.locator('button').first().click();
       await d.getByText(/1 步 ·/).waitFor();
    }
    assert.equal(await page.evaluate(()=>apiCalls),0);
    console.log('PASS',kind,'published only, open and return, no API calls');
    await page.close();
 }
}finally{await browser.close()}
