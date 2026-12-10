import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const b=await launchBrowser(chromium),p=await b.newPage({viewport:{width:1440,height:1000}});
await p.route(/^https?:\/\//,r=>r.abort());await p.goto(fileUrl(process.cwd()+'/index.html'));
await p.waitForFunction(()=>window.__guyuBooted&&window.__gyPmResponsiveLoaded,null,{timeout:40000});await p.waitForTimeout(600);
await p.evaluate(async()=>{AUTO_FEATURE_DEFS.forEach(d=>setAutoFeature(d.key,false,true));gyPmSet(true,true);await gyPmHomeLoad();gyPmUnlock();});
for(const key of ['home','chat','chars','set','calendar','kit','days','now','book','mem','photos','wallet','diary','forum','anon','gossip','theater','today','map','music','mf_gysWechat','mf_gysImsg','mf_gysBubble','mf_gysDouban','mf_gysRed','mf_gysDouyin','mf_gyComm']){
 await p.evaluate(k=>{gyPmHome();gyPmOpen(k);gyPmResponsiveSync();},key);await p.waitForTimeout(200);
 const hits=await p.evaluate(()=>[...document.querySelectorAll('#gyPmBar .nav .l,#gyPmXHead .xb,button[aria-label*="返回"],[data-gy-page-back],.gys-bk,.back-btn,.gih-back,#grh-back,.gyl-head button,.db-close,.dy-top>span:first-child')].filter(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(!r.width||!r.height||s.visibility==='hidden'||s.display==='none')return false;const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return hit&&(e.contains(hit)||hit===e);}).map(e=>({id:e.id,cls:e.className,text:e.textContent.slice(0,30),onclick:e.getAttribute('onclick')})));
 console.log(key,JSON.stringify(hits));
}
await b.close();
