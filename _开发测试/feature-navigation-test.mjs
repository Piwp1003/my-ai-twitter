import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);
try{
const page=await browser.newPage({viewport:{width:430,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:/,r=>r.abort());await page.goto(fileUrl(path.resolve('index.html')));await page.waitForFunction(()=>typeof GY_MINI_FEATURES!=='undefined'&&GY_MINI_FEATURES.some(f=>f.id==='stories'));await page.waitForTimeout(1000);
assert.equal(await page.locator('.sidebar-left #nav-diary,.sidebar-left #nav-novel,#mobileDrawer a[onclick="switchMainView(\'diary\')"],#mobileDrawer a[onclick="switchMainView(\'novel\')"]').count(),0);
await page.evaluate(()=>{chatListViewMode='list';chatListShowingList=true;switchMainView('chat');renderChatCharList()});assert.equal(await page.locator('#chatCreateGroupBtn svg').count(),1);await page.locator('#chatCreateGroupBtn').click();assert(await page.locator('#createGroupChatModal').isVisible());await page.evaluate(()=>closeModal('createGroupChatModal'));
await page.evaluate(()=>switchMainView('home'));
await page.locator('#gyHomeAvatar').click();
assert(await page.locator('#mobileDrawer').evaluate(e=>e.classList.contains('open')));
await page.evaluate(()=>gyBack('test'));
assert(!await page.locator('#mobileDrawer').evaluate(e=>e.classList.contains('open')));
await page.evaluate(()=>switchMainView('miniHub'));
for(const [id,key] of [['stories','stories'],['letters-diary','letters'],['anonymous-forum','forum']]){
    const entry=page.locator('#view-mini-hub .gbu-feature[data-feature="'+id+'"]').first();
    await entry.click({timeout:4500});
    assert.equal(await page.evaluate(()=>GYConfirmed.active),key);
    assert(await page.locator('#gyConfirmedPages').isVisible());
    if(key==='stories'){
        await page.getByRole('button',{name:'写故事',exact:true}).click();
        assert(await page.locator('#gylStoryForm').isVisible());
    }
    await page.evaluate(()=>gyBack('test'));
    assert(await page.locator('#gyConfirmedPages').isHidden());
    assert(await page.locator('#view-mini-hub').isVisible());
}
assert.equal(await page.locator('#mobileDrawer a[onclick*=anonForum],.sidebar-left a[onclick*=anonForum]').count(),0);
// The legacy story editor is still reachable through the native module API.
await page.evaluate(()=>GYConfirmed.nativeCall('switchMainView','novel'));
assert.equal(await page.locator('#view-novel .gynavg-tab').count(),2);
await page.locator('#view-novel .gynavg-tab').filter({hasText:'续写'}).click({timeout:4500});
assert(await page.locator('#view-story-studio').isVisible());
assert.deepEqual(errors,[]);
console.log('PASS group creation, drawer, stories, letters, anonymous forum and returns to mini hub');
}finally{await browser.close()}
