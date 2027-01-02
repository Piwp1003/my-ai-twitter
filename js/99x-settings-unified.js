/* Approved settings details. Existing nodes, handlers and stores remain authoritative. */
(function(){'use strict';
const $=id=>document.getElementById(id),clean=s=>String(s||'').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').trim(),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const moved=['gyxSide','gyxOnTime','gyxScoop','gyxListen','gyxPing'],removed=['folder','gyxSwipe','gyxGood'],aliases=['gyxRecapCfg','gyGuide','gyHelp','@play','gyxSwitch'];
window.gySettingsManaged=id=>moved.includes(id)||removed.includes(id)||aliases.includes(id);
const arrow='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5m7-7-7 7 7 7"/></svg>';
function tidy(root){if(!root)return;const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())if(!n.parentElement?.closest('textarea,pre,code,script,style,[contenteditable]')){const next=n.textContent.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'');if(next!==n.textContent)n.textContent=next;}root.querySelectorAll('input[placeholder]').forEach(e=>e.placeholder=clean(e.placeholder));}
function intro(root,title,desc){const e=document.createElement('div');e.className='gsu-intro';e.innerHTML='<h2>'+title+'</h2><p>'+desc+'</p>';root.prepend(e)}
function tabs(root,items,id){const nav=document.createElement('nav');nav.className='gsu-tabs';nav.id=id;nav.innerHTML=items.map(([key,n])=>'<button type="button" data-gsu-tab="'+key+'">'+n+'</button>').join('');root.prepend(nav);return nav}
function choose(root,key){root.querySelectorAll(':scope > [data-gsu-pane]').forEach(p=>p.hidden=p.dataset.gsuPane!==key);root.querySelectorAll(':scope > .gsu-tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.gsuTab===key?'true':'false'));}
function pane(root,key){let el=root.querySelector(':scope > [data-gsu-pane="'+key+'"]');if(!el){el=document.createElement('section');el.dataset.gsuPane=key;el.className='gsu-pane';root.append(el)}return el}
function split(root,list,classify){if(root.dataset.gsuMounted)return;root.dataset.gsuMounted='1';root.classList.add('gsu-details');const nodes=[...root.children];for(const [key]of list)pane(root,key);for(const el of nodes){const key=classify(el);pane(root,key).append(el)}const nav=tabs(root,list);nav.onclick=e=>{const b=e.target.closest('button');if(b)choose(root,b.dataset.gsuTab)};choose(root,list[0][0]);}
function mountDetails(){const gen=$('setPanel-gen'),interaction=$('setPanel-interaction');if(gen&&!gen.dataset.gsuMounted){const budget=$('worldbookCharBudgetInput')?.parentElement?.parentElement?.parentElement;if(budget&&budget.contains($('gyPromptBudgetInput')))gen.append(budget);if(interaction){[...interaction.children].forEach(e=>gen.append(e));interaction.remove()}
 // Classify individual setting groups, not their shared legacy wrapper.
 const collapse=$('collapse-interaction');if(collapse){[...collapse.children].forEach(e=>gen.append(e));collapse.remove()}
 const art=$('gyCpArtPost')?.closest('label')?.parentElement;if(art&&art!==gen&&art.querySelector('#gyCpArtMode'))gen.append(art);
 split(gen,[['reply','回复与长度'],['interaction','互动与描写'],['call','通话与配图'],['advanced','高级参数']],e=>e.querySelector('[id^="sampler"],#worldbookCharBudgetInput')?'advanced':e.querySelector('[id^="gyCall"],[id^="gyCpArt"]')?'call':e.querySelector('#limitChat,#limitPost,#gyChatReplyModeSel,#letterReplyDelayMinInput')?'reply':e.matches('button')?'reply':'interaction');intro(gen,'每一次回应，都有合适的分寸。','生成参数、回复节奏和互动描写集中管理。上下文预算在高级参数中调整。');
 for(const sec of gen.querySelectorAll(':scope>[data-gsu-pane]')){const saves=[...sec.querySelectorAll('button[onclick="saveSettings()"]')];saves.slice(1).forEach(b=>b.remove());if(!sec.querySelector('button[onclick="saveSettings()"]')){const b=document.createElement('button');b.type='button';b.className='btn-primary gsu-save';b.textContent='保存设置';b.onclick=()=>saveSettings();sec.append(b)}}
 GY_SETTINGS_PANELS.gen='对话与生成';document.querySelector('#setIndex [onclick="openSettingsPanel(\'interaction\')"]')?.remove();const ent=document.querySelector('#setIndex [onclick="openSettingsPanel(\'gen\')"]');if(ent){ent.querySelector('.set-entry-title').textContent='对话与生成';ent.querySelector('.set-entry-desc').textContent='生成参数、上下文预算、回复节奏与互动描写'}
 }
 const data=$('setPanel-data');if(data&&!$('gsuTransferEntry')){const launch=document.createElement('div');launch.className='input-group';launch.id='gsuTransferEntry';launch.innerHTML='<h3>导入与导出</h3><p class="gsu-note">按模块备份或恢复角色、聊天、记忆、设置与小功能数据。</p><button type="button" class="btn-primary" onclick="gyModExportOpen()">打开导入与导出</button>';data.prepend(launch);data.querySelectorAll('button[onclick="exportData()"],button[onclick*="importFileInput"]').forEach(b=>{const box=b.closest('.input-group');if(box)box.hidden=true})}for(const id of ['gyExtraRow','gyModRow'])if($(id))$(id).hidden=true;
 const ap=$('setPanel-appearance');if(ap&&!ap.dataset.gsuMounted){split(ap,[['layout','配色与布局'],['media','背景与媒体'],['css','自定义样式']],e=>e.querySelector('#globalCSSInput,#gyCssMapSearch,#gyCssEgSearch,#gySkinBoxOn')?'css':e.querySelector('#gyLiveOn,#gyLiveSound,#clickEffectEnabledInput,#siteLogoFileInput,#globalBgFileInput')?'media':'layout');intro(ap,'熟悉的界面，你喜欢的样子。','配色、布局、背景与样式按用途整理。原有皮肤和取消应用功能继续保留。');for(const sec of ap.querySelectorAll(':scope>[data-gsu-pane]'))if(!sec.querySelector('button[onclick="saveSettings()"]')){const b=document.createElement('button');b.type='button';b.className='btn-primary gsu-save';b.textContent='保存设置';b.onclick=()=>saveSettings();sec.append(b)}}
 for(const id of ['setPanel-notify','setPanel-inject','setPanel-data'])$(id)?.classList.add('gsu-details');
 if($('cloudAuthTokenInput'))$('cloudAuthTokenInput').type='password';
 for(const key of ['gen','appearance','notify','inject'])tidy($('setPanel-'+key));
}
let controlTab='features',controlQuery='',controlMounted=false,originalAuto,actionsOriginal,featurePage=0;
function featureRows(){const X=window.GYX;if(!X)return '<p>功能正在加载…</p>';const features=X.FEATS.filter(f=>!removed.includes(f.id)&&!['gyxRecapCfg','gyxSwitch'].includes(f.id)&&(!controlQuery||clean(f.n+' '+f.desc).toLowerCase().includes(controlQuery.toLowerCase())));const pageCount=Math.max(1,Math.ceil(features.length/24));featurePage=Math.min(featurePage,pageCount-1);return '<div class="gsu-feature-pages"><span>'+features.length+' 项 · '+(featurePage+1)+' / '+pageCount+' 页</span><button type="button" data-feature-page="prev" '+(!featurePage?'disabled':'')+'>上一页</button><button type="button" data-feature-page="next" '+(featurePage>=pageCount-1?'disabled':'')+'>下一页</button></div>'+features.slice(featurePage*24,(featurePage+1)*24).map(f=>'<div class="gsu-feature"><div><b>'+esc(clean(f.n))+'</b><small>'+esc(f.desc||'')+'</small></div><label>可用<input type="checkbox" data-feature="'+f.id+'" '+(X.on(f.id)?'checked':'')+'></label>'+(f.auto!==false?'<label>自动<input type="checkbox" data-feature="'+f.id+'.auto" '+(X.on(f.id+'.auto')?'checked':'')+' '+(!X.on(f.id)?'disabled':'')+'></label>':'')+(moved.includes(f.id)?'<button type="button" data-config="'+f.id+'">设置</button>':'')+'</div>').join('')||'<p>没有符合条件的功能。</p>'}
function renderFeatures(){const el=$('gsuFeatureRows');if(!el)return;el.innerHTML=featureRows();el.querySelectorAll('[data-feature-page]').forEach(b=>b.onclick=()=>{featurePage+=b.dataset.featurePage==='next'?1:-1;renderFeatures();$('gsuFeatureSearch').scrollIntoView({block:'center'})});el.querySelectorAll('[data-feature]').forEach(e=>e.onchange=()=>{GYX.set(e.dataset.feature,e.checked);renderFeatures()});el.querySelectorAll('[data-config]').forEach(e=>e.onclick=()=>openConfig(e.dataset.config));tidy(el)}
const configFns={gyxSide:'gyxSideOpen',gyxOnTime:'gyxOnTimeOpen',gyxScoop:'gyxScoopOpen',gyxListen:'gyxListenOpen',gyxPing:'gyxPingOpen'};
let configFnsOriginal={},configArgs={},embeddedId='';
function embedOpen(fn,host){if(!window.GYX||!fn)return;const before=new Set(document.querySelectorAll('.gyx-ov,.gy-blue-panel'));const result=fn();const roots=[...document.querySelectorAll('.gyx-ov,.gy-blue-panel')].filter(r=>!before.has(r)&&r!==$('gsuConfig'));let root=roots.at(-1);if(root){root.className='gsu-embedded';root.setAttribute('data-gy-nopage','1');root.style.cssText='';root.querySelector('.gyx-hd')?.remove();host.replaceChildren(root);tidy(root)}return result}
function openConfig(id,args){if(args?.length)configArgs[id]=args;window.gyOpenControlCenter('features');embeddedId=id;const host=$('gsuConfig');host.hidden=false;host.innerHTML='<div class="gsu-config-head"><b>'+esc(clean(GYX.FEATS.find(f=>f.id===id)?.n||id))+'</b><button type="button" id="gsuConfigBack">收起设置</button></div><div id="gsuConfigBody"></div>';$('gsuConfigBack').onclick=()=>{host.hidden=true;embeddedId=''};embedOpen(()=>configFnsOriginal[id]?.(...(configArgs[id]||[])),$('gsuConfigBody'));if(!$('gsuConfigBody').children.length)$('gsuConfigBody').innerHTML='<p class="gsu-note">请先创建角色，再设置此功能。</p>';host.scrollIntoView({block:'start'});}
function renderRecap(){const root=$('gsuRecapRows');if(!root||!window.GYX)return;root.innerHTML=GYX.RECAP.map(d=>{const r=GYX.recap(d.key);return '<div class="gsu-recap"><h3>'+esc(clean(d.n))+'</h3><p>'+esc(d.txt||'')+'</p><label>总结周期<select data-recap="'+d.key+'">'+[...new Set([...d.opts,r.v])].map(v=>'<option value="'+esc(v)+'" '+(String(r.v)===String(v)?'selected':'')+'>'+esc(typeof v==='number'?v+' 天':({half:'半个月',month:'一个月',season:'一个季度',year:'一年'}[v]||v))+'</option>').join('')+'<option value="custom">自定义天数…</option></select></label><label class="gsu-custom" hidden>天数<input type="number" min="1" step="1" data-recap-days="'+d.key+'"><button type="button" data-save-days="'+d.key+'">保存</button></label>'+(d.autoTxt?'<label><input type="checkbox" data-recap-auto="'+d.key+'" '+(r.auto?'checked':'')+'>'+esc(d.autoTxt)+'</label>':'')+'</div>'}).join('');root.querySelectorAll('[data-recap]').forEach(e=>e.onchange=()=>{if(e.value==='custom'){e.closest('.gsu-recap').querySelector('.gsu-custom').hidden=false;return}GYX.recapSet(e.dataset.recap,'v',/^\d+$/.test(e.value)?+e.value:e.value)});root.querySelectorAll('[data-save-days]').forEach(e=>e.onclick=()=>{const input=root.querySelector('[data-recap-days="'+e.dataset.saveDays+'"]');if(!input.checkValidity()||!Number.isInteger(+input.value)||+input.value<1){input.reportValidity();return}GYX.recapSet(e.dataset.saveDays,'v',+input.value);renderRecap()});root.querySelectorAll('[data-recap-auto]').forEach(e=>e.onchange=()=>GYX.recapSet(e.dataset.recapAuto,'auto',e.checked))}
function mountControl(){const root=$('setPanel-auto');if(!root||controlMounted)return;controlMounted=true;root.classList.add('gsu-details','gsu-control');originalAuto=document.createElement('section');originalAuto.dataset.gsuPane='auto';originalAuto.className='gsu-pane';[...root.childNodes].forEach(n=>originalAuto.append(n));root.append(originalAuto);const feature=pane(root,'features');feature.innerHTML='<div class="gsu-toolbar"><input type="search" id="gsuFeatureSearch" placeholder="搜索功能与玩法…" aria-label="搜索功能与玩法"><button type="button" id="gsuAllOn">全部可用</button><button type="button" id="gsuAllOff">全部关闭</button></div><p class="gsu-note">可用决定能否使用，自动决定 TA 是否主动触发。功能关闭时自动选项暂不可改，原选择保留。</p><div id="gsuFeatureRows"></div><div id="gsuCoreFeatures"></div><div id="gsuConfig" hidden></div>';
 const alive=pane(root,'alive'),source=$('setPanel-alive');if(source){source.classList.remove('set-panel');source.style.display='block';alive.append(source)}
 const recap=pane(root,'recap');recap.innerHTML='<h3>聊天与动态总结</h3><div id="gsuCoreRecap"></div><h3>各功能总结节奏</h3><div id="gsuRecapRows"></div>';const core=$('memHubChatSummaryInterval');const memory=$('view-memory-hub');if(memory){const freq=[...memory.querySelectorAll('input')].find(e=>/memHubChatSummaryInterval/.test(e.id));const box=freq?.closest('.input-group')?.parentElement;if(box)$('gsuCoreRecap').append(box)}
 const ai=pane(root,'ai');const view=$('view-ai-enhance');if(view){[...view.children].filter(e=>!e.classList.contains('header-title')).forEach(e=>ai.append(e))}
 const nav=tabs(root,[['features','功能与玩法'],['auto','自动行为'],['alive','活人感'],['recap','总结节奏'],['ai','AI 增强']],'gsuControlTabs');nav.onclick=e=>{const b=e.target.closest('button');if(b)selectControl(b.dataset.gsuTab)};intro(root,'让每项功能，都按你的习惯运行。','使用哪些功能、TA 的生活习惯、自动行为和总结节奏，在这里一起安排。');
 $('gsuFeatureSearch').oninput=e=>{controlQuery=e.target.value;featurePage=0;renderFeatures()};for(const [id,on]of [['gsuAllOn',true],['gsuAllOff',false]])$(id).onclick=()=>{GYX.FEATS.filter(f=>!removed.includes(f.id)&&!['gyxSwitch','gyxRecapCfg'].includes(f.id)).forEach(f=>GYX.set(f.id,on));renderFeatures()};tidy(nav);
 GY_SETTINGS_PANELS.auto='功能控制';const ent=document.querySelector('#setIndex [onclick="openSettingsPanel(\'auto\')"]');if(ent){ent.querySelector('.set-entry-title').textContent='功能控制';ent.querySelector('.set-entry-desc').textContent='功能与玩法、自动行为、活人感、总结节奏、AI 增强'}document.querySelector('#setIndex [onclick="openSettingsPanel(\'alive\')"]')?.remove();document.querySelector('#setIndex [onclick="switchMainView(\'ai-enhance\')"]')?.remove();}
function syncCoreRecap(){for(const [id,value]of [['memHubChatSummaryInterval',chatSummaryInterval],['memHubGroupSummaryInterval',groupSummaryInterval],['memHubPostMemoryInterval',postMemoryInterval],['memHubScheduleKeep',scheduleHistoryKeep],['memHubStatusKeep',statusLogKeepDays],['memHubTheaterKeep',theaterLogKeep]]){if($(id))$(id).value=value}if($('gsuCoreRecap')&&!$('gsuSaveCoreRecap')){const b=document.createElement('button');b.type='button';b.id='gsuSaveCoreRecap';b.className='btn-primary gsu-save';b.textContent='保存总结频率';b.onclick=()=>saveMemoryHubIntervals(false);$('gsuCoreRecap').append(b)}}
let aiFrame=0;
function selectControl(tab,opening=false){
if(aiFrame)cancelAnimationFrame(aiFrame);
controlTab=tab;const root=$('setPanel-auto');
root.dataset.controlTab=tab;
choose(root,tab);
if(opening||tab==='auto')nativeOpen('auto');
if(tab==='features'){renderFeatures();if(actionsOriginal&&$('gsuCoreFeatures')){embedOpen(()=>actionsOriginal('feat'),$('gsuCoreFeatures'));const body=$('gsuCoreFeatures').querySelector('.gyx-bd');if(body){let core=false;for(const el of [...body.children]){if(el.textContent.includes('本体里的新功能'))core=true;if(!core)el.remove()}}}}if(tab==='recap'){renderRecap();syncCoreRecap()}if(tab==='alive')window.renderAlivePanel?.();if(tab==='auto'&&actionsOriginal){let host=$('gsuActionPermissions');if(!host){host=document.createElement('div');host.id='gsuActionPermissions';originalAuto.append(host)}embedOpen(()=>actionsOriginal('act'),host)}if(tab==='ai'){
 const current=()=>controlTab==='ai' && currentSettingsPanel==='auto' && $('view-settings').style.display!=='none';
 aiFrame=requestAnimationFrame(()=>{
    if(!current())return;
    for(const id of ['reasoningFormatsList','regexScriptsList']){
        const list=$(id);
        if(list)delete list.dataset.visibleRows;
    }
    window.renderReasoningFormatsList?.();
    aiFrame=requestAnimationFrame(()=>{aiFrame=0;if(current())window.renderRegexScriptsList?.()});
 });
 return;
}
tidy(root.querySelector(':scope > [data-gsu-pane]:not([hidden])'))}
let nativeOpen;window.gyOpenControlCenter=function(tab='features',query=''){if(currentSettingsPanel!=='auto'||$('view-settings').style.display==='none')switchMainView('settings');
mountControl();selectControl(tab,true);if(query&&tab==='features'){controlQuery=query;featurePage=0;$('gsuFeatureSearch').value=query;renderFeatures()}if(query&&tab==='auto'){const q=$('gyswQ');if(q){q.value=query;window.gyswSearch?.(query)}}};
let guideOriginal,helpOriginal,supportTab='guide';
function collapseGuide(){const root=$('gygBody');if(!root||$('gygQ')?.value.trim())return;root.querySelectorAll(':scope > .gyg-sec').forEach(sec=>{const title=sec.querySelector('h3,h2');const d=document.createElement('details');d.className='gsu-guide-section';const sum=document.createElement('summary');sum.textContent=clean(title?.textContent||sec.id);sec.before(d);d.append(sum,sec)})}
function supportOpen(tab='guide',arg){const existing=$('gySupportHub');if(!existing){const root=document.createElement('div');root.id='gySupportHub';root.className='gy-blue-panel gsu-support';root.innerHTML='<header class="gsu-header"><button type="button" class="gy-unified-back" id="gsuHelpBack" aria-label="返回">'+arrow+'</button><h1>帮助与客服</h1></header><nav class="gsu-tabs"><button data-support="guide">使用指南</button><button data-support="chat">问客服</button><button data-support="issues">发现的问题</button><button data-support="dict">报错词典</button></nav><section id="gsuGuideHost"></section><section id="gsuHelpHost"></section>';document.body.append(root);$('gsuHelpBack').onclick=()=>window.gyReturnFeatureFrom?.(root)||root.remove();root.querySelectorAll('[data-support]').forEach(b=>b.onclick=()=>supportOpen(b.dataset.support))}supportTab=tab;$('gySupportHub').dataset.supportTab=tab;if(tab==='guide'){guideOriginal(arg);$('gsuGuideHost').append($('gyGuideOv'));collapseGuide();}else{helpOriginal(tab);$('gsuHelpHost').append($('gyHelpOv'))}for(const id of ['gyGuideOv','gyHelpOv']){const el=$(id);if(el){el.className='gsu-help-embedded';el.style.cssText='';el.setAttribute('data-gy-nopage','1');el.dataset.gyMerged='1'}}$('gsuGuideHost').hidden=tab!=='guide';$('gsuHelpHost').hidden=tab==='guide';$('gySupportHub').querySelectorAll('[data-support]').forEach(b=>b.setAttribute('aria-selected',b.dataset.support===tab?'true':'false'));tidy($('gySupportHub'));position($('gySupportHub'));if(tab==='chat')requestAnimationFrame(()=>{const b=$('gyhBody');if(b&&supportTab==='chat')b.scrollTop=b.scrollHeight})}
function position(el){const main=document.querySelector('.main-content'),r=main?.getBoundingClientRect();if(!el||!r)return;const nav=$('mobileBottomNav'),nr=nav?.getBoundingClientRect();el.style.setProperty('--gsu-bottom',innerWidth<=900&&nr&&nr.height&&getComputedStyle(nav).display!=='none'?Math.max(0,innerHeight-nr.top)+'px':'0px');el.style.setProperty('--gsu-left',Math.max(0,r.left)+'px');el.style.setProperty('--gsu-width',Math.min(innerWidth,r.width)+'px')}
function filterRegistry(){if(typeof GY_MINI_FEATURES==='undefined')return;for(let i=GY_MINI_FEATURES.length-1;i>=0;i--)if(gySettingsManaged(GY_MINI_FEATURES[i].id))GY_MINI_FEATURES.splice(i,1);if(!GY_MINI_FEATURES.some(f=>f.id==='gySupportUnified'))registerMiniFeature({id:'gySupportUnified',title:'帮助与客服',icon:'',desc:'使用指南、问题排查与客服咨询',onOpen:()=>supportOpen()});}
function install(){mountDetails();if(!nativeOpen&&window.openSettingsPanel){nativeOpen=window.openSettingsPanel;window.openSettingsPanel=function(key){if(key==='interaction')key='gen';if(key==='alive')return gyOpenControlCenter('alive');if(key==='auto')return gyOpenControlCenter(controlTab);const result=nativeOpen.apply(this,[key]);mountDetails();if(key==='inject')tidy($('setPanel-inject'));return result};window.openSettingsPanel.__gysw=true;}
 if(window.gyGuideOpen&&!guideOriginal){guideOriginal=window.gyGuideOpen;helpOriginal=window.gyHelpOpen;window.gyGuideOpen=arg=>supportOpen('guide',arg);window.gyHelpOpen=tab=>supportOpen(tab||'chat');const search=window.gyGuideSearch;window.gyGuideSearch=function(){const result=search.apply(this,arguments);collapseGuide();return result};const jump=window.gyGuideJumpSec;window.gyGuideJumpSec=function(id){const d=$('gyg-'+id)?.closest('details');if(d)d.open=true;return jump.apply(this,arguments)}}
 if(window.GYX){for(const [id,name]of Object.entries(configFns))if(window[name]&&!configFnsOriginal[id]){configFnsOriginal[id]=window[name];window[name]=(...args)=>{if(args.length)configArgs[id]=args;if(embeddedId===id&&$('gsuConfigBody'))return embedOpen(()=>configFnsOriginal[id](...(configArgs[id]||[])),$('gsuConfigBody'));openConfig(id,args)}}}
 if(window.gyxSwitchOpen&&!window.gyxSwitchOpen.__gsu&&!actionsOriginal)actionsOriginal=window.gyxSwitchOpen;
 for(const [name,tab]of [['gyPlayPage','features'],['gyxSwitchOpen','features'],['gyxRecapCfgOpen','recap']])if(window[name]&&!window[name].__gsu){const fn=(requested)=>gyOpenControlCenter(name==='gyxSwitchOpen'&&requested==='act'?'auto':tab);fn.__gsu=true;window[name]=fn}
 filterRegistry();for(const id of removed)if(window.GYX?.on(id))GYX.set(id,false);
 document.querySelectorAll('#setIndex .set-entry').forEach(e=>{const oc=e.getAttribute('onclick')||'';if(/gyGuideOpen|gyHelpOpen/.test(oc)){if(!document.getElementById('gsuHelpEntry')){e.id='gsuHelpEntry';e.setAttribute('onclick','gyGuideOpen()');e.querySelector('.set-entry-title').textContent='帮助与客服';e.querySelector('.set-entry-desc').textContent='使用指南、问题排查与客服咨询'}else if(e.id!=='gsuHelpEntry')e.remove()}});
 }
window.gySkinReviewImport=function(css,name){const d=document.createElement('dialog');d.className='gsu-import-confirm';d.innerHTML='<header class="gsu-header"><button type="button" class="gy-unified-back" aria-label="返回">'+arrow+'</button><h1>导入皮肤</h1></header><form><label>名称<input id="gsuSkinName" value="'+esc(name)+'" required></label><label>CSS 内容<textarea id="gsuSkinCss" required>'+esc(css)+'</textarea></label><p>核对后保存并应用，取消不会修改当前外观。</p><div class="gsu-import-actions"><button type="button" data-cancel>取消</button><button type="submit">保存并应用</button></div></form>';document.body.append(d);d.querySelector('header button').onclick=d.querySelector('[data-cancel]').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});d.querySelector('form').onsubmit=async e=>{e.preventDefault();if(!d.querySelector('form').reportValidity())return;await gySkinSaveNew(d.querySelector('#gsuSkinCss').value,d.querySelector('#gsuSkinName').value);d.close()};d.showModal()};
// Keep the original entry buttons and controls. Only shortcuts and local pins belong to the directory.
function mountDirectory(){
 const menu=document.querySelector('#setIndex .set-menu');
 if(!menu || $('gsuDirectory'))return;
 const groups=[
  ['智能与演绎',['api','gen','worldbook','inject']],
  ['生活与世界',['auto','memoryHub']],
  ['体验与外观',['appearance','gyPmSetEntry','notify']],
  ['数据与系统',['data','gyDlEntry','gsuHelpEntry','settingsRefreshEntry']]
 ];
 const shortcuts=[
  ['gyChatReplyModeSel','回复时机','什么时候让 TA 回 手动回复 自动回复'],
  ['chatReplyStyleModeSelect','聊天回复长度与条数','字数 经典模式 可控字数 随机分配 自然分配 完全自由'],
  ['chatTimeSepEnabled','聊天时间分隔','时间间隔 分钟 时间戳'],
  ['showStatusInChat','聊天状态栏','私聊 对话'],
  ['showStatusInPosts','贴文状态栏','推文 帖子 动态'],
  ['showStatusInComments','评论状态栏','跟帖'],
  ['showStatusInDiary','日记与信件状态栏','信件'],
  ['showNovelReasoning','小说与续写显示「雨前」','小说思考 推理 思维链 cot'],
  ['enableTypingIndicator','正在输入提示','打字'],
  ['quietHoursEnabled','免打扰时段','静音 安静时间'],
  ['aliveFirstImpressions','允许 TA 对我的第一印象有偏差','猜测 误解 误会 活人感'],
  ['globalCSSInput','全局 CSS','自定义样式 主题 美化'],
  ['clickEffectEnabledInput','点击特效','触摸效果'],
  ['worldbookCharBudgetInput','世界书预算','上下文 字符 上限'],
  ['gyPromptBudgetInput','提示词预算','上下文 prompt 上限']
 ];
 const storage='gySettingsPins.v1';
 // Reuse the existing switch reader. Read labels once per visit, never the values of form fields.
 let index;
 function controls(){
  if(index)return index;
  const items=new Map(shortcuts.map(row=>[row[0],row.slice()]));
  for(const {id,el,title,desc} of window.gyswSettingsBoxes?.()||[]){
   if(!el.closest('#setPanel-gen,#setPanel-appearance,#setPanel-notify'))continue;
   const item=items.get(id);
   if(item)item[2]+=' '+title;
   else if(title)items.set(id,[id,clean(title),desc]);
  }
  index=[...items.values()];
  return index;
 }
 let pins=new Set(),favorites=false,entries=[];
 try{const saved=JSON.parse(localStorage.getItem(storage));if(Array.isArray(saved))pins=new Set(saved)}catch{}
 const bar=document.createElement('div');
 bar.id='gsuDirectory';
 bar.innerHTML=`<div class="gsd-filter"><label><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input type="search" id="gsdQuery" aria-label="搜索全部设置" placeholder="搜索设置或开关" autocomplete="off"></label>
 <div class="gsd-modes"><button type="button" aria-pressed="true">全部</button><button type="button" aria-pressed="false">常用</button></div></div>
 <div id="gsdMatches"></div><div id="gsdEmpty" role="status" hidden></div>`;
 menu.before(bar);
 const input=$('gsdQuery'),results=$('gsdMatches'),modes=[...bar.querySelectorAll('button')];
 const normalize=s=>s.toLowerCase().replace(/\s+/g,'');
 function pinButton(key,title){
  const button=document.createElement('button');
  button.type='button';button.className='gsd-pin';
  button.setAttribute('aria-label','收藏'+title);
  button.setAttribute('aria-pressed',String(pins.has(key)));
  button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3 15 9 22 10 17 15 18 22 12 18.5 6 22 7 15 2 10 9 9Z"/></svg>';
  button.onclick=()=>{
   if(pins.has(key))pins.delete(key);else pins.add(key);
   try{localStorage.setItem(storage,JSON.stringify([...pins]))}catch{window.appToast?.('常用设置仅在本次打开期间保留')}
   button.setAttribute('aria-pressed',String(pins.has(key)));
   if(favorites)filter();
  };
  return button;
 }
 let highlight,clearHighlight;
 function jump(id){
  clearTimeout(clearHighlight);
  highlight?.classList.remove('gsd-highlight');
  if(id==='aliveFirstImpressions')gyOpenControlCenter('alive');
  else {
   const panel=$(id)?.closest('.set-panel');
   if(!panel)return;
   openSettingsPanel(panel.id.slice('setPanel-'.length));
   const paneKey=$(id).closest('[data-gsu-pane]')?.dataset.gsuPane;
   if(paneKey)choose(panel,paneKey);
  }
  const target=$(id);
  if(!target)return;
  for(let el=target.parentElement;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
  requestAnimationFrame(()=>{
   const row=target.closest('.input-group,label')||target;
   const anchor=target.getClientRects().length?target:row;
   anchor.scrollIntoView({block:'center'});
   highlight=row;
   row.classList.add('gsd-highlight');
   clearHighlight=setTimeout(()=>row.classList.remove('gsd-highlight'),1800);
   if(target.tagName!=='TEXTAREA')target.focus({preventScroll:true});
  });
 }
 function filter(){
  const q=normalize(input.value);
  const visible=(key,s)=>q?normalize(s).includes(q):!favorites||pins.has(key);
  modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(!q&&!!i===favorites)));
  results.replaceChildren();
  if(q||favorites)for(const [id,title,keywords] of controls()){
   if(!visible(id,title+keywords))continue;
   const control=$(id);
   const alive=id==='aliveFirstImpressions';
   if(!control&&!alive)continue;
   const panel=control?.closest('.set-panel');
   const key=control?.closest('[data-gsu-pane]')?.dataset.gsuPane;
   const tab=key?panel?.querySelector('[data-gsu-tab="'+key+'"]')?.textContent:'';
   const path=alive?'功能控制 · 活人感':[GY_SETTINGS_PANELS[panel?.id.replace(/^setPanel-/,'')],tab].filter(Boolean).join(' · ');
   const row=document.createElement('div'),go=document.createElement('button');
   go.type='button';go.dataset.jump=id;go.innerHTML='<span>'+esc(title)+'</span><small>'+esc(path)+'</small>';
   go.onclick=()=>jump(id);
   row.append(go,pinButton(id,title));results.append(row);
  }
  let count=results.childElementCount;
  for(const group of entries){
   let shown=false;
   for(const {button,pin,key} of group.rows){
    const show=visible(key,group.title+button.textContent+' '+(button.dataset.settingsAliases||''));
    button.classList.toggle('gsd-hide',!show);
    pin.hidden=!show;
    if(show){shown=true;count++}
   }
   group.heading.hidden=!shown;
  }
  const footer=menu.querySelector('.set-version-row');
  if(footer){
   const show=q?normalize(footer.textContent).includes(q):!favorites;
   footer.classList.toggle('gsd-hide',!show);
   if(show)count++;
  }
  $('gsdEmpty').hidden=!!count;
  if(!count)$('gsdEmpty').textContent=q?'没有找到相关设置，换个关键词试试。':'点设置右侧的星标，收藏到这里。也可以搜索后收藏单个开关。';
 }
 modes.forEach((b,i)=>b.onclick=()=>{favorites=!!i;input.value='';filter()});
 input.oninput=filter;
 input.onfocus=()=>{index=null};
 function gather(){
  const buttons=[...menu.querySelectorAll(':scope > .set-entry')];
  const buckets=groups.map(([title])=>({title,rows:[]}));
  for(const button of buttons){
   const title=button.querySelector('.set-entry-title')?.textContent.trim()||button.textContent.trim();
   const key=button.dataset.settingsKey||button.getAttribute('onclick')?.match(/(?:openSettingsPanel|switchMainView)\('([^']+)'\)/)?.[1]||button.id||title;
   const i=groups.findIndex(([,keys])=>keys.includes(key));
   buckets[i<0?3:i].rows.push({button,pin:pinButton(key,title),key});
  }
  const fragment=document.createDocumentFragment();
  for(const [i,group] of buckets.entries()){
   group.heading=document.createElement('h2');group.heading.className='gsd-heading';group.heading.textContent=group.title;
   fragment.append(group.heading);
   const rank=row=>{const n=groups[i][1].indexOf(row.key);return n<0?Infinity:n};
   group.rows.sort((a,b)=>rank(a)-rank(b));
   for(const row of group.rows)fragment.append(row.button,row.pin);
  }
  menu.querySelectorAll(':scope > .gsd-heading,:scope > .gsd-pin').forEach(e=>e.remove());
  menu.insertBefore(fragment,menu.querySelector(':scope > .set-version-row'));
  entries=buckets;index=null;filter();
 }
 // The feature hub can register additional entries after boot. Ignore changes inside entries.
 const observer=new MutationObserver(changes=>{
  if(!changes.some(m=>[...m.addedNodes,...m.removedNodes].some(e=>e.matches?.('.set-entry'))))return;
  observer.disconnect();gather();observer.observe(menu,{childList:true});
 });
 gather();observer.observe(menu,{childList:true});
 new MutationObserver(()=>{
  if($('setIndex').style.display==='none')return;
  index=null;
  if(favorites||input.value)filter();
 }).observe($('setIndex'),{attributes:true,attributeFilter:['style']});
}
install();mountDirectory();setTimeout(install,1800);addEventListener('gy-play-ready',install);addEventListener('resize',()=>document.querySelectorAll('#gySupportHub,#gyModOv').forEach(position));
const oldSwitch=window.switchMainView;window.switchMainView=function(view){if(view==='ai-enhance')return gyOpenControlCenter('ai');if($('gySupportHub'))$('gySupportHub').remove();return oldSwitch.apply(this,arguments)};
const reg=window.registerMiniFeature;if(reg)window.registerMiniFeature=function(f){if(gySettingsManaged(f?.id))return;return reg.apply(this,arguments)};
const observer=new MutationObserver(()=>{if($('gyModOv'))position($('gyModOv'));});observer.observe(document.body,{childList:true});
})();
