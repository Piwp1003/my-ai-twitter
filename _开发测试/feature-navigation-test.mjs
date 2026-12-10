import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);
try{
const page=await browser.newPage({viewport:{width:430,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:/,r=>r.abort());await page.goto(fileUrl(path.resolve('index.html')));await page.waitForFunction(()=>typeof GY_MINI_FEATURES!=='undefined'&&GY_MINI_FEATURES.some(f=>f.id==='stories'));await page.waitForTimeout(1000);
assert.equal(await page.locator('.sidebar-left #nav-diary,.sidebar-left #nav-novel,#mobileDrawer a[onclick="switchMainView(\'diary\')"],#mobileDrawer a[onclick="switchMainView(\'novel\')"]').count(),0);
await page.evaluate(()=>{chatListViewMode='list';chatListShowingList=true;switchMainView('chat');renderChatCharList()});assert.equal(await page.locator('#chatCreateGroupBtn svg').count(),1);await page.locator('#chatCreateGroupBtn').click();assert(await page.locator('#createGroupChatModal').isVisible());await page.evaluate(()=>closeModal('createGroupChatModal'));
await page.evaluate(()=>switchMainView('miniHub'));await page.locator('#view-mini-hub .gy-mini-title').click();assert(await page.locator('#mobileDrawer').evaluate(e=>e.classList.contains('open')));await page.evaluate(()=>closeDrawer());const stories=page.locator('#miniFeatureList .gyih-i[data-id=stories]').first();const letters=page.locator('#miniFeatureList .gyih-i[data-id=letters-diary]').first();assert(await stories.isVisible());assert(await letters.isVisible());await stories.click();assert(await page.locator('#view-novel').isVisible());assert.equal(await page.locator('#view-novel .gynavg-tab').count(),2);
await page.locator('#view-novel .gynavg-tab').filter({hasText:'续写'}).click();assert(await page.locator('#view-story-studio').isVisible());await page.evaluate(()=>switchMainView('miniHub'));await letters.click();assert(await page.locator('#view-diary').isVisible());await page.evaluate(()=>switchMainView('miniHub'));await page.locator('#miniFeatureList .gyih-i[data-id=anonymous-forum]').first().click();assert(await page.locator('#view-anon-forum').isVisible());assert.equal(await page.locator('#mobileDrawer a[onclick*=anonForum],.sidebar-left a[onclick*=anonForum]').count(),0);assert.deepEqual(errors,[]);
console.log('PASS: no story/diary sidebar entries on desktop/mobile; SVG group creation opens; both mini-feature entries open; story continuation tabs preserved.');
}finally{await browser.close()}
