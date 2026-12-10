import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);
try{
 const page=await browser.newPage({viewport:{width:430,height:1000},deviceScaleFactor:2});
 await page.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));
 await page.route(/^https?:/,r=>r.abort());
 await page.goto(fileUrl(path.resolve('index.html')));
 await page.waitForFunction(()=>window.__gyPlayReady&&window.GY_BLUE_UI&&window.GY_API_BACKUPS,{},{timeout:60000});
 await page.addStyleTag({content:'#toastContainer,#gymRoot,#gyxPet{display:none!important}'});
 await page.evaluate(()=>{myCharacters=[{id:'preview-lin',name:'林',persona:'温和',avatar:''}];switchMainView('miniHub')});
 await page.waitForTimeout(500);
 console.log('surfaces',await page.locator('#view-mini-hub,.gbu-search,.gbu-feature').evaluateAll(es=>[...new Set(es.map(e=>getComputedStyle(e).backgroundColor))]));
 assert(await page.locator('#view-mini-hub,.gbu-search,.gbu-feature').evaluateAll(es=>es.every(e=>getComputedStyle(e).backgroundColor==='rgb(255, 255, 255)')));
 await page.screenshot({path:'文档/小功能纯白版-效果.png'});
 await page.evaluate(()=>gyHubOpenItem('npc'));
 await page.waitForTimeout(1500);
 console.log('npc',await page.locator('#gyNpcPage').evaluate(e=>({class:e.className,native:GY_BLUE_UI_MANIFEST.nativeRoots[e.id]})));
 await page.evaluate(()=>GY_BLUE_UI.scan());
 console.log('npc after scan',await page.locator('#gyNpcPage').getAttribute('class'));
}finally{await browser.close()}
