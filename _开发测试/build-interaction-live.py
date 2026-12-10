"""Build the approved HTML/CSS view into its isolated live shell; data lives in js/110."""
from pathlib import Path
import json,re
root=Path(__file__).resolve().parent.parent
src=(root/'文档/互动功能新版预览.js').read_text(encoding='utf-8')
css=(root/'文档/互动功能新版预览.css').read_text(encoding='utf-8').replace(':root',':host')
css+='\n:host{display:block;background:white}main{border:0;min-height:100%;overflow:visible}#app{height:auto;width:100%;max-width:none;margin:0;padding:0}.preview-home,.preview-foot{display:none}.gip-native-slot{display:block}dialog{box-shadow:none}.page-head h1{flex:1}.mystic-menu{max-height:70vh;overflow:auto}\n'
html='''<main id="app"><header class="page-head"><button class="icon" id="back" aria-label="返回"></button><span id="crumb">小功能</span><i>/</i><h1 id="title"></h1></header><section class="hero" id="hero"></section><nav class="tabs" id="tabs"></nav><section id="content"></section></main><dialog id="dialog"><header><h2 id="dialogTitle"></h2><button class="icon" id="dialogClose" aria-label="关闭"></button></header><div id="dialogBody"></div></dialog><div id="toast" role="status" hidden></div>'''
src=src[src.index("(()=>{'use strict';"):]
src=src.replace("const $=id=>document.getElementById(id)","const P=window.GYInteractionData;const $=id=>P.shadow?.getElementById(id)||document.getElementById(id)",1)
a=src.index("const seed=");b=src.index("const role=",a)
src=src[:a]+"let state;const save=()=>P.write(state);\n"+src[b:]
a=src.index("function go(");b=src.index("function render(){",a)
src=src[:a]+"function go(id,t){if(id==='overview')return P.close();page=id;tab=t||defs[id]?.tabs.at(id==='forum'?-1:0)||'';render()}\n"+src[b:]
src=src.replace('document.querySelectorAll(', 'P.shadow.querySelectorAll(').replace('document.querySelector(', 'P.shadow.querySelector(')
src=src.replace("options(['桐','三月'],role())",'roleOptions()').replace("options(['林',role()])",'options([P.me(),role()])').replace("author:'林'","author:P.me()")
src=src.replace("<option>全部角色</option><option>桐</option><option>三月</option>","<option>全部角色</option>${P.chars().map(c=>'<option>'+esc(c.name)+'</option>').join('')}")
src=src.replace("x.role||'桐'", "x.role||'未知角色'")
src=src.replace("const inner=['陌生','留意','在意','心动','喜欢','很喜欢','爱'],outer=['冷淡','客气','熟络','亲近','偏爱','坦率'];", "const inner=['强烈反感','反感','提防','没感觉','有点在意','喜欢','很喜欢','感情深厚'],outer=['明显敌对','冷淡','客气疏离','正常','友好','亲近','明显亲近'];")
src=src.replace("const x={start:f.get('start'),end:f.get('end')}","const x={...d.history[i],start:f.get('start'),end:f.get('end')}")
# Role selection must use stable IDs, while all visible labels use character names.
src=src.replace("state.role=e.target.value;save();render()", "P.roleId=e.target.value;state=P.read();render()")
src=src.replace("(x.text+x.note).includes($('traceSearch').value)","(x.text+x.note).toLowerCase().includes($('traceSearch').value.toLowerCase())")
src=src.replace("||'2026-12-04'","||P.today()").replace('个讨论 · 示例内容','个讨论 · 当前记录')
# Long lists are paged for rendering only; storage stays complete.
for old,new in [
 ("$('forumList').innerHTML=a.map", "$('forumList').innerHTML=a.slice(0,P.listLimit()).map"),
 ("$('sceneList').innerHTML=a.map", "$('sceneList').innerHTML=a.slice(0,P.listLimit()).map"),
 ("d.history.map((x,i)", "d.history.slice(0,P.listLimit()).map((x,i)"),
 ("d.log.map((x,i)", "d.log.slice(0,P.listLimit()).map((x,i)"),
 ("d.logs.map((x,i)", "d.logs.slice(0,P.listLimit()).map((x,i)"),
 ("d.collection.map((x,i)", "d.collection.slice(0,P.listLimit()).map((x,i)"),
 ("list.map((x,i)", "list.slice(0,P.listLimit()).map((x,i)"),
 ("$('newsSearch').value)).map", "$('newsSearch').value)).slice(0,P.listLimit()).map"),
 ("$('traceRole').value)).map", "$('traceRole').value)).slice(0,P.listLimit()).map")]:
 src=src.replace(old,new)

# Production rendering never shows or writes example data. Feature handlers are replaced below.
a=src.index("$('back').innerHTML=svg('back');")
src=src[:a]
src=src.replace("function render(){if(page==='overview'){renderOverview();return}","function render(){if(!P.root?.isConnected)return;if(page==='overview'){P.close();return}")
src=src.replace("bindSettings()}","if(!P.root?.isConnected)return;bindSettings();P.afterRender?.(page,tab,state)}",1)
# Production extensions override the named view actions without changing the approved layout.
for name in ['renderForum','renderPeriod','renderDual','renderDoing','renderScoop','renderMystic','renderTraces','renderCall','renderCare','openThread','traceDetail','bindSettings','callPopup','newsDetail']:
 src=src.replace('function '+name+'(', 'function approved'+name[0].upper()+name[1:]+'(',1)
extensions=(root/'_开发测试/interaction-live-extensions.js').read_text(encoding='utf-8')
boot='''
const roleOptions=()=>P.chars().map(c=>'<option value="'+esc(c.id)+'" '+(String(c.id)===P.roleId?'selected':'')+'>'+esc(c.remark||c.name)+'</option>').join('');
P.css=__CSS__;P.markup=__HTML__;
P.mount=function(){if(P.root?.isConnected)return;const root=document.createElement('section');root.id='gyInteractionPages';root.className='gy-blue-panel gy-interaction-page';root.dataset.gyNopage='1';root.style.cssText='position:fixed;top:0;bottom:0;left:var(--gip-left,0px);width:var(--gip-width,100%);z-index:2140000000;overflow:auto;background:white;border:1px solid #e4edf3;box-shadow:none';P.root=root;P.shadow=root.attachShadow({mode:'open'});P.shadow.innerHTML='<style>'+P.css+'</style>'+P.markup;document.body.append(root);$('back').innerHTML=svg('back');$('dialogClose').innerHTML=svg('close');$('back').onclick=P.close;$('dialogClose').onclick=()=>$('dialog').close();$('dialog').addEventListener('close',()=>{P.restoreNative?.();if(P.root?.isConnected){state=P.read();render()}});P.place()};
P.place=function(){if(!P.root)return;const r=document.querySelector('.main-content')?.getBoundingClientRect(),mobile=innerWidth<=900,nav=document.getElementById('mobileBottomNav');P.root.style.setProperty('--gip-left',(mobile?0:Math.max(0,r?.left||0))+'px');P.root.style.setProperty('--gip-width',(mobile?innerWidth:Math.min(1000,innerWidth-(r?.left||0)))+'px');P.root.style.setProperty('font-family','Microsoft YaHei, PingFang SC, sans-serif','important');P.root.style.setProperty('font-size','16px','important');P.root.style.setProperty('line-height','normal','important');P.root.style.setProperty('color','#263f4c','important');P.root.style.setProperty('display','block','important');P.root.style.setProperty('padding','0','important');P.root.style.setProperty('width','var(--gip-width)','important');P.root.style.setProperty('max-width','none','important');P.root.style.setProperty('left','var(--gip-left)','important');P.root.style.setProperty('right','auto','important');P.root.style.setProperty('height','auto','important');P.root.style.setProperty('transform','none','important');P.root.style.bottom=mobile&&nav&&getComputedStyle(nav).display!=='none'?Math.max(0,innerHeight-nav.getBoundingClientRect().top)+'px':'0px'};
P.close=function(){P.showTicket=(P.showTicket||0)+1;P.restoreNative?.();window.gyxRingStop?.();P.root?.remove();P.root=null;P.shadow=null;P.current=null;if(P.storyReturn){P.storyReturn=false;GYConfirmed.open('stories','我的书架')}};
P.toast=notify;P.modal=modal;P.form=form;P.confirm=confirmDelete;
P.show=async function(key,t,who){if(!defs[key])return;const ticket=P.showTicket=(P.showTicket||0)+1;P.current=key;if(key==='care'&&!who&&window.gyxCareData?.().gipCfg?.carer)P.roleId=String(gyxCareData().gipCfg.carer);if(who&&P.chars().some(c=>String(c.id)===String(who)))P.roleId=String(who);if(!P.chars().some(c=>String(c.id)===P.roleId))P.roleId=String(P.chars().find(c=>String(c.id)===String(currentChatSessionId))?.id||P.chars()[0]?.id||'');if(!window.__gyPlayReady){P.mount();$('title').textContent=defs[key].title;$('content').innerHTML='<p class="hint">正在加载功能……</p>';await new Promise(resolve=>addEventListener('gy-play-ready',resolve,{once:true}));}await P.load();if(ticket!==P.showTicket)return;if(key==='care')gyxCareDecay?.();P.mount();if($('dialog')?.open)$('dialog').close();page=key;P.current=key;tab=t||defs[key].tabs.at(key==='forum'?-1:0)||'';state=P.read();render();P.root.scrollTop=0;return P.root};
P.refresh=function(){if(!P.root?.isConnected)return;state=P.read();render()};
P.snapshot=()=>state;P.state=()=>({page,tab,role:P.roleId});P.defs=defs;
P.native=function(title,fn){const original=GYX.panel;GYX.panel=function(id,title,html,cls){const node=document.createElement('section');node.id=id;node.className='gip-native '+(cls||'');node.dataset.gyMerged='1';node.dataset.gyNopage='1';node.innerHTML='<div class="gyx-box"><div class="gyx-bd">'+html+'</div></div>';P.moveNative(title,node);return node};try{return fn()}finally{GYX.panel=original}};
P.moveNative=function(title,node){const marker=document.createComment('interaction-native');if(node.isConnected)node.before(marker);const style=node.getAttribute('style'),oldSlot=node.getAttribute('slot');node.slot='gip-native';node.dataset.gyMerged='1';node.classList.add('gip-native');P.root.append(node);modal(title,'<slot name="gip-native"></slot>');P.restoreNative=()=>{if(marker.isConnected){marker.replaceWith(node);if(style===null)node.removeAttribute('style');else node.setAttribute('style',style);if(oldSlot===null)node.removeAttribute('slot');else node.slot=oldSlot;node.classList.remove('gip-native');delete node.dataset.gyMerged}else node.remove();P.restoreNative=null};return node};
addEventListener('resize',()=>P.place());new MutationObserver(()=>{if(P.root&&!P.root.isConnected){P.restoreNative?.();window.gyxRingStop?.();P.root=null;P.shadow=null;P.current=null}}).observe(document.body,{childList:true});
window.gyInteractionOpen=P.show;
installRoutes();addEventListener('gy-play-ready',installRoutes);setTimeout(installRoutes,2400);
})();
'''.replace('__CSS__',json.dumps(css,ensure_ascii=False)).replace('__HTML__',json.dumps(html,ensure_ascii=False))
(root/'js/111-interaction-pages.js').write_text('/* Generated from the approved v372 preview plus the live extensions. */\n'+src+extensions+boot,encoding='utf-8')
print('Built js/111-interaction-pages.js from approved preview')
