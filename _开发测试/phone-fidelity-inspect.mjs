import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import fs from 'node:fs/promises';
const b=await launchBrowser(chromium),dir='文档/小手机适配复查';
await fs.mkdir(dir,{recursive:true});
const p=await b.newPage({viewport:{width:1440,height:1000}});
await p.route(/^https?:\/\//,r=>r.abort());
await p.goto(fileUrl(process.cwd()+'/index.html'));
await p.waitForFunction(()=>window.__guyuBooted&&window.__gyPmCatLoaded,null,{timeout:40000});
await p.waitForTimeout(700);
await p.evaluate(async()=>{gyPmSet(true,true);await gyPmHomeLoad();gyPmLockNow();});
await p.waitForTimeout(300);
await p.screenshot({path:dir+'/锁屏.png'});
console.log('apps',await p.evaluate(()=>__gyPm.APPS.map(a=>[a[0],a[1]])));
const roots=[];
for(const key of ['mf_gysWechat','mf_gysImsg','mf_gysBubble','music','mf_gysDouban','mf_gysRed','mf_gysDouyin','mf_gyComm']){
 await p.evaluate(key=>{gyPmUnlock();gyPmHome();gyPmOpen(key);},key).catch(e=>console.log(key,e.message));
 await p.waitForTimeout(350);
 const state=await p.evaluate(()=>[...document.body.children].filter(e=>e.getBoundingClientRect().height>40&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).position==='fixed').map(e=>({id:e.id,cls:e.className,w:Math.round(e.getBoundingClientRect().width),h:Math.round(e.getBoundingClientRect().height),overflow:e.scrollWidth-e.clientWidth})));
 roots.push({key,state});
 await p.screenshot({path:dir+'/'+key+'.png'});
}
console.log('responsive',await p.evaluate(()=>({len:document.getElementById('gyPmResponsiveRules')?.textContent.length,sheets:[...document.styleSheets].map(s=>{try{return [s.href||s.ownerNode.id,s.cssRules.length]}catch(e){return [s.href,e.message]}})})));
await fs.writeFile(dir+'/inspect.json',JSON.stringify(roots,null,2));
await b.close();
