import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium,{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:{width:430,height:1100},deviceScaleFactor:2});
 await page.goto(fileUrl(path.resolve('文档/角色形象统一页预览.html')));
 await page.waitForFunction(()=>document.querySelector('#modelCanvas')?.dataset.ready==='1');
 const integrity=await page.evaluate(()=>{const av=__appearanceStage.av,errors=[];av.root3.traverse(mesh=>{if(!mesh.userData.contourVolume)return;const g=mesh.geometry,p=g.attributes.position,edges=new Map(),ids=[],weld=new Map();for(let i=0;i<p.count;i++){const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e6)).join(',');if(!weld.has(key))weld.set(key,weld.size);ids.push(weld.get(key));}for(let i=0;i<g.index.count;i+=3){const tri=[0,1,2].map(k=>ids[g.index.getX(i+k)]);for(let k=0;k<3;k++){const a=tri[k],b=tri[(k+1)%3],key=[Math.min(a,b),Math.max(a,b)].join(',');edges.set(key,(edges.get(key)||0)+1)}}if([...edges.values()].some(n=>n!==2))errors.push('open contour');});return{errors,legs:!!av.J.legL&&!!av.J.legR,headPivot:av.J.head.node.position.y};});
 assert.deepEqual(integrity.errors,[]);assert(integrity.legs);assert(integrity.headPivot<.4);
 for(const [name,angle] of [['正面',0],['侧面',.8],['完整侧面',Math.PI/2],['背面',Math.PI]]){
  await page.evaluate(a=>{__appearanceStage.spin=a;__appearanceStage.av.lockFace('normal',0)},angle);
  await page.waitForTimeout(250);
  await page.locator('#modelCanvas').screenshot({path:'文档/教程造型-'+name+'预览.png'});
 }
 await page.evaluate(()=>{__appearanceStage.spin=0;__appearanceStage.tilt=.08});
 const canvas=page.locator('#modelCanvas'),box=await canvas.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y+80,{steps:8});await page.mouse.up();assert(await page.evaluate(()=>__appearanceStage.tilt>.6));assert(await canvas.evaluate(e=>getComputedStyle(e).touchAction==='none'));await page.waitForTimeout(150);await canvas.screenshot({path:'文档/小人-俯视预览.png'});
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-150,{steps:8});await page.mouse.up();assert(await page.evaluate(()=>__appearanceStage.tilt<-.4));await page.waitForTimeout(150);await canvas.screenshot({path:'文档/小人-仰视预览.png'});
 console.log('PASS closed contour meshes, two leg joints, neck pivot, front/side/back rendering');
}finally{await browser.close()}
