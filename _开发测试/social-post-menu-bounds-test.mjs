import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const b=await launchBrowser(chromium);
try {
 const p=await b.newPage({viewport:{width:320,height:640}});
 await p.route(/^https?:/,r=>r.abort());
 await p.goto(fileUrl(path.resolve('index.html')));
 await p.waitForFunction(()=>window.GYSocialPages);
 const bounds=await p.evaluate(()=>{
  globalPosts.push({id:'bounds',char:{id:'me',name:'测试'},text:'菜单测试',stats:{},replies:[]});
  document.body.style.minHeight='2500px';window.scrollTo(0,800);
  gyPostMenu(new MouseEvent('contextmenu',{clientX:319,clientY:639}),'bounds');
  const m=document.getElementById('chatContextMenu'),r=m.getBoundingClientRect();
  return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,actions:m.querySelectorAll('button').length};
 });
 assert(bounds.left>=7&&bounds.top>=7&&bounds.right<=313&&bounds.bottom<=633,JSON.stringify(bounds));
 assert(bounds.actions>=5);
 console.log('PASS scrolled mobile menu bounds and native actions',bounds);
}finally{await b.close()}
