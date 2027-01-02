/* Native social views: retain original handlers, stores and extension points. */
(()=>{'use strict';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let pendingImport=null;
const ui={query:'',compact:false,notification:'全部'},ratios=['16 / 9','4 / 3','1 / 1','3 / 4','2 / 3','9 / 16'];
const person=id=>String(id)==='me'?currentUser:myCharacters.find(c=>String(c.id)===String(id));
const ratio=()=>{try{return localStorage.getItem('gySocialGalleryRatio')||'3 / 4'}catch{return '3 / 4'}};
const source=c=>c.gyPresentation?.cover||c.cardImage||c.avatarImg||c.bgImg||'';
const options=(value,inherit=false)=>(inherit?'<option value="">跟随统一比例</option>':'')+ratios.map(r=>'<option '+(r===value?'selected':'')+' value="'+r+'">'+r.replace(' / ',':')+'</option>').join('');
function save(){saveAllData();window.dispatchEvent(new Event('gy-social-updated'))}
function button(label,action,id,cls=''){return '<button type="button" class="'+cls+'" data-social="'+action+'" data-role="'+esc(id)+'">'+label+'</button>'}
function dialog(title,html){return GYConfirmed.dialog(title,html,'social-dialog')}
function image(file){return new Promise((resolve,reject)=>{if(!file?.type?.startsWith('image/'))return reject(new Error('请选择图片文件'));const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(new Error('图片读取失败'));r.readAsDataURL(file)})}
window.GYSocialPages={ui,person,source,renderGallery:gallery,profile,refresh:()=>{gallery();profile()},audit:null};

// The center is a view over the existing character, chat and memory stores.
let selected=null, page=0;
const pages=['概览','档案','经历','设置'];
const field=(k,v)=>'<div class="rc-field"><span>'+esc(k)+'</span><div>'+esc(v??'未设置')+'</div></div>';
const group=(label,body)=>'<h3>'+label+'</h3><section>'+body+'</section>';
function openCenter(id){
 selected=id;page=0;gallery();
 $('view-character-center').scrollIntoView({block:'start'});
}
function detail(host,c){
 const id=c.id, action=(label,key)=>button(label,key,id);
 const el=document.createElement('div');
 el.id='gyRoleDetail';
 const photo=source(c);
 el.innerHTML='<div class="rc-top">'+action('‹ 角色总览','roster')+'<strong>'+esc(c.remark||c.name)+'</strong></div>'+
 '<div class="rc-layout"><div class="rc-cover">'+(photo?'<img alt="">':'')+
 '<div><small>'+esc(c.handle||'CHARACTER')+'</small><h2>'+esc(c.name)+'</h2>'+esc(c.bio||c.group||'')+'</div></div>'+
 '<div class="rc-info"><div class="rc-tabs">'+pages.map((s,i)=>'<button type="button" data-rc="'+i+'" aria-pressed="'+(page===i)+'">'+s+'</button>').join('')+'</div><div class="rc-data"></div></div></div>';
 if(photo){const img=el.querySelector('img');img.src=photo;img.style.objectPosition='center '+(c.gyPresentation?.position||'28%')}
 host.replaceChildren(el);
 function show(){
 const memories=Array.isArray(memoryEntries?.[id])?memoryEntries[id]:[];
 const log=Array.isArray(c.memories)?c.memories:[];
 let html='';
 if(page===0){
 const met=annBaseInfo(c);
 const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()+i-6);return gyDateKey(d)});
 const counts=days.map(()=>0);
 const chats=globalChats[id]||[];
 const start=new Date();start.setHours(0,0,0,0);start.setDate(start.getDate()-6);const cutoff=start.getTime();
 for(const msg of chats){
 if(!msg?.timestamp||msg.sender==='system'||msg.timestamp<cutoff)continue;
 const date=new Date(msg.timestamp);
 if(!Number.isFinite(+date))continue;
 const i=days.indexOf(gyDateKey(date));if(i>=0)counts[i]++;
 }
 const peak=Math.max(1,...counts);
 const stats=[['好感度',enableAffinitySystem?c.affinity??0:'未开启'],['相识天数',met.from==='兜底'||!Number.isFinite(met.days)?'—':met.days],['记忆条目',memories.length]];
 html='<div class="rc-stats">'+stats.map(([k,v])=>'<div>'+k+'<b>'+esc(v)+'</b></div>').join('')+'</div>';
 html+=group('近况',field('此刻',c.lifeState?.activity||'暂无动态')+field('所在分组',getCharFactions(c).join('、')||'未分组'));
 html+=group('近七天消息 · '+counts.reduce((a,b)=>a+b,0),'<div class="rc-chart">'+counts.map((v,i)=>'<div>'+v+'<i style="height:'+Math.round(56*v/peak)+'px"></i>'+days[i].slice(5).replace('-','/')+'</div>').join('')+'</div>');
 const links=charRelationships.filter(r=>r.fromId==id||r.toId==id);
 html+=group('相关人物',links.map(r=>{const other=r.fromId==id?r.toId:r.fromId;return field(person(other)?.name||other,r.label||'未命名关系')}).join('')||'暂无关系记录');
 }else if(page===1){
 html=group('角色资料',field('姓名',c.name)+field('账号',c.handle)+field('简介',c.bio)+field('生日',c.birthdate||'未填写')+field('所在地',c.location||'未填写')+field('人设',c.persona||'未填写'));
 html+='<div class="rc-actions">'+action('编辑角色资料','edit')+action('封面与比例','cover')+action('主页背景','background')+(window.gyAppearanceOpen?action('形象与声音','appearance'):'')+action('导出角色卡','export')+'</div>';
 }else if(page===2){
 const entries=memories.slice(-3).reverse().map(m=>field(m.title||'记忆',m.content||m.text||'')).join('');
 html+=group('记忆书 · '+memories.length,(entries||'暂无记忆条目')+'<div class="rc-actions">'+action('查看与管理全部记忆','memory')+'</div>');
 html+=group('纪念日',(c.anniversaries||[]).map(a=>field(a.date,a.event)).join('')||'暂无纪念日');
 const history=[...log,...(c.lifeEvents||[])].filter(Boolean).sort((a,b)=>(b.timestamp||b.at||0)-(a.timestamp||a.at||0));
 html+=group('重要经历',history.length?'<details><summary>展开 '+history.length+' 条记录</summary><div></div></details>':'暂无记录');
 html+='<div class="rc-actions">'+action('管理人物关系','relations')+'</div>';
 el.historyRows=()=>history.map(m=>field(m.dateStr||m.title||'经历',m.t||m.content||m.text||m.title||String(m))).join('');
 }else{
 const books=(c.worldbooks||[]).map(k=>worldbooks.find(w=>w.id==k)?.title||k);
 html=group('当前配置',field('全局预设',getActivePresetObj()?.name||'未启用')+field('绑定世界书',books.join('、')||'无')+field('行为模式',c.actMode==='auto'?'自主安排':'固定频率')+field('主动消息',c.actMode==='auto'?'自主安排':c.chatFreq?.interval>0?['每 '+c.chatFreq.interval,({minute:'分钟',hour:'小时',day:'天'})[c.chatFreq.unit]||c.chatFreq.unit].join(' '):'未开启'));
 html+='<div class="rc-actions">'+action('调整绑定与主动行为','configure')+action('删除角色','delete')+'</div>';
 }
 const area=el.querySelector('.rc-data');area.innerHTML=html;
 const more=area.querySelector('details');if(more)more.ontoggle=()=>{if(more.open&&!more.lastChild.childElementCount)more.lastChild.innerHTML=el.historyRows()};
 }
 el.querySelector('.rc-tabs').onclick=e=>{const b=e.target.closest('[data-rc]');if(!b)return;page=Number(b.dataset.rc);for(const t of b.parentNode.children)t.setAttribute('aria-pressed',String(t===b));show()};
 show();
}
function gallery(){const host=$('centerCharListContainer');if(!host)return;
 const current=selected==null?null:person(selected);
 $('characterListView').classList.toggle('rc-open',!!current);
 if(current){host.className='';detail(host,current);return}
 selected=null;
 const base=activeGroupFilter?myCharacters.filter(c=>charInFaction(c,activeGroupFilter)):myCharacters;const list=base.filter(c=>!ui.stars||c.gyPresentation?.starred).filter(c=>!ui.query||(String(c.name)+String(c.persona)+String(c.bio)+String(c.lifeState?.activity)).toLowerCase().includes(ui.query.toLowerCase()));
 if(!$('socialGalleryTools')){const hero=document.createElement('section');hero.className='social-gallery-hero';hero.innerHTML='<small>CHARACTER GALLERY</small><h2>我的角色</h2>';host.before(hero);if($('groupFilterBar'))hero.after($('groupFilterBar'));const tools=document.createElement('div');tools.id='socialGalleryTools';tools.innerHTML='<input id="socialRoleSearch" type="search" aria-label="搜索角色" placeholder="寻找名字、设定或此刻状态…"><label>卡片比例<select id="socialGalleryRatio">'+options(ratio())+'</select></label><button type="button" id="socialStars" aria-pressed="false">星标</button><button type="button" id="socialGalleryLayout">简览卡片</button>';host.before(tools);$('socialStars').onclick=e=>{ui.stars=!ui.stars;e.currentTarget.setAttribute('aria-pressed',String(ui.stars));gallery()};$('socialRoleSearch').oninput=e=>{ui.query=e.target.value;gallery()};$('socialGalleryRatio').onchange=e=>{localStorage.setItem('gySocialGalleryRatio',e.target.value);gallery()};$('socialGalleryLayout').onclick=()=>{ui.compact=!ui.compact;$('socialGalleryLayout').textContent=ui.compact?'封面展柜':'简览卡片';gallery()}}
 host.className='social-gallery'+(ui.compact?' is-compact':'');
 host.innerHTML=list.map((c,i)=>{const cfg=c.gyPresentation||{},src=source(c),cid=esc(c.id);return '<article class="social-character"><button type="button" class="social-character-cover tone-'+i%3+'" style="aspect-ratio:'+esc(cfg.ratio||ratio())+'" data-social="archive" data-role="'+cid+'" aria-label="查看'+esc(c.name)+'的档案">'+(src?'<img loading="lazy" src="'+esc(src)+'" alt="'+esc(c.name)+'的角色封面" style="object-position:center '+esc(cfg.position||'28%')+'">':'')+'<span class="social-cover-number">NO. '+String(i+1).padStart(2,'0')+'</span><span class="social-cover-group">'+esc(c.group||'角色')+'</span><span class="social-cover-copy"><small>'+esc(c.handle||'CHARACTER')+'</small><b>'+esc(c.remark||c.name)+'</b><em>'+esc(c.bio||'每次相遇，都值得记住。')+'</em></span></button><div class="social-character-body">'+'<button type="button" class="rc-star" data-social="star" data-role="'+cid+'" aria-label="星标 '+esc(c.name)+'" aria-pressed="'+!!cfg.starred+'">'+(cfg.starred?'★':'☆')+'</button>'+'<p class="social-role-persona">'+esc(c.persona||'还没有填写人设')+'</p><p class="social-role-activity">'+esc(c.lifeState?.activity||'此刻的生活，等你来了解。')+'</p><div class="social-role-actions">'+button('去见 TA ↗','profile',c.id,'enter')+'</div></div></article>'}).join('')||'<div class="empty-state">'+(myCharacters.length?'没有符合条件的角色。':'还没有角色，创建或导入一位吧。')+'</div>';
}
function profile(){const root=$('view-profile');if(!root||typeof currentProfileId==='undefined')return;const c=String(currentProfileId)==='tabloid_admin'?tabloidAccount:person(currentProfileId);if(!c)return;root.classList.toggle('social-own-profile',String(currentProfileId)==='me');if(c.bgImg||source(c)){const banner=$('profBanner');banner.style.backgroundImage='url('+JSON.stringify(c.bgImg||source(c))+')';banner.style.backgroundPosition='center '+(c.gyPresentation?.position||'28%')}
 if(!$('socialEditMyProfile')){const edit=document.createElement('button');edit.id='socialEditMyProfile';edit.type='button';edit.className='follow-btn';edit.textContent='编辑个人资料';edit.onclick=()=>openUserProfileModal();root.querySelector('.profile-actions').prepend(edit)}$('socialEditMyProfile').hidden=String(currentProfileId)!=='me';
 const block=$('profExtra');if(block&&String(currentProfileId)==='me'&&!$('socialOwnShortcuts')){const shortcuts=document.createElement('div');shortcuts.id='socialOwnShortcuts';shortcuts.innerHTML='<button type="button" data-social="own-diary">我的日记</button><button type="button" data-social="own-letters">我寄出的信</button>';block.append(shortcuts)}
 const wrap=$('profAvatarWrap');wrap?.querySelectorAll('.avatar,img').forEach(el=>{el.style.setProperty('border','0','important');el.style.setProperty('border-radius','50%','important')});
}
function coverDialog(id,background=false){const c=person(id);if(!c)return;const cfg=c.gyPresentation||{};const d=dialog(background?'更换主页背景':'封面与卡片比例','<p>'+esc(c.name)+' · '+(background?'背景图':'角色封面')+'</p><label class="social-file-label">选择图片<input type="file" accept="image/*" id="socialCoverFile"></label><button type="button" id="socialCoverReset">恢复角色卡图片</button>'+(!background?'<label class="social-field">此角色的比例<select id="socialRoleRatio">'+options(cfg.ratio,true)+'</select></label>':'')+'<label class="social-field">画面位置<select id="socialCoverPosition">'+[['15%','偏上'],['28%','人物面部'],['50%','居中'],['80%','偏下']].map(([v,n])=>'<option value="'+v+'" '+((cfg.position||'28%')===v?'selected':'')+'>'+n+'</option>').join('')+'</select></label>');
 $('socialCoverFile').onchange=async e=>{try{const src=await image(e.target.files[0]);c.gyPresentation=c.gyPresentation||{};if(background)c.bgImg=src;else c.gyPresentation.cover=src;save();d.close();gallery();if(String(currentProfileId)===String(id))renderProfilePage(currentProfileId)}catch(err){GYConfirmed.toast(err.message)}};
 $('socialCoverReset').onclick=()=>{if(background)c.bgImg=c.cardImage||c.avatarImg||null;else if(c.gyPresentation)delete c.gyPresentation.cover;save();d.close();gallery();if(String(currentProfileId)===String(id))renderProfilePage(currentProfileId)};
 if($('socialRoleRatio'))$('socialRoleRatio').onchange=e=>{c.gyPresentation=c.gyPresentation||{};c.gyPresentation.ratio=e.target.value;save();gallery()};$('socialCoverPosition').onchange=e=>{c.gyPresentation=c.gyPresentation||{};c.gyPresentation.position=e.target.value;save();gallery();profile()};
}

document.addEventListener('click',e=>{const b=e.target.closest('[data-social]');if(!b)return;const id=b.dataset.role,k=b.dataset.social;switch(k){
case'archive':openCenter(id);break;
case'roster':openCenter(null);break;
case'star':{const c=person(id);if(c){c.gyPresentation??={};c.gyPresentation.starred=!c.gyPresentation.starred;save();gallery()}break}
case'configure':
 openFormForEdit(id);
 for(const key of ['collapse-char-behavior','collapse-char-knowledge']){
  if($(key)?.style.display==='none')toggleSettingsCollapse(key);
 }
 requestAnimationFrame(()=>$('charActMode')?.scrollIntoView({block:'center'}));break;
case'appearance':window.gyAppearanceOpen('model',id).catch(e=>GYConfirmed.toast(e.message));break;
case'profile':switchMainView('profile',id);break;case'memory':openMemoryHub(id);break;case'export':exportCharacterCard(id);break;case'cover':coverDialog(id);break;case'background':coverDialog(id,true);break;case'edit':$('gylDialog')?.close();openFormForEdit(id);$('characterFormView').scrollIntoView({block:'start'});break;case'delete':$('gylDialog')?.close();deleteCharacter(id);break;case'relations':$('gylDialog')?.close();switchMainView('charRelations',id);break;case'own-diary':GYConfirmed.open('letters','我的日记');break;case'own-letters':GYConfirmed.open('letters','我寄出的信');break;}});
function notificationTools(){const root=$('view-notifications');if(!root)return;if(!$('socialNotificationTabs')){const nav=document.createElement('nav');nav.id='socialNotificationTabs';nav.innerHTML=['全部','未读','信件与日记','互动'].map(t=>'<button type="button">'+t+'</button>').join('')+'<button type="button" class="social-mark-read">全部已读</button>';root.querySelector('.header-title').after(nav);nav.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.classList.contains('social-mark-read')){globalNotifications.forEach(n=>n.read=true);unreadNotifs=0;saveAllData();updateNotifBadge();renderNotifications()}else{ui.notification=b.textContent;filterNotifications()}}}filterNotifications()}
function filterNotifications(){const nav=$('socialNotificationTabs');if(!nav)return;nav.querySelectorAll('button:not(.social-mark-read)').forEach(b=>b.setAttribute('aria-selected',String(b.textContent===ui.notification)));$('notificationsSection')?.querySelectorAll('[data-nid]').forEach(el=>{const n=gyNotifFind(el.dataset.nid),txt=String(n?.text||'');el.hidden=ui.notification==='未读'?!!n?.read:ui.notification==='信件与日记'?!/信|日记/.test(txt):ui.notification==='互动'?/信|日记/.test(txt):false})}
function cloudTabs(){const root=$('setPanel-notify');if(!root)return;let nav=$('socialCloudTabs');if(!nav){nav=document.createElement('nav');nav.id='socialCloudTabs';nav.className='gsu-tabs';nav.innerHTML=['本机通知','云端提醒','连接检查'].map((t,i)=>'<button type="button" data-cloud-tab="'+i+'" aria-selected="'+(!i)+'">'+t+'</button>').join('');const intro=root.querySelector(':scope>.gsu-intro,:scope>.social-settings-intro');if(intro)intro.after(nav);else root.prepend(nav);for(let i=0;i<3;i++){const pane=document.createElement('section');pane.className='social-cloud-pane';pane.dataset.cloudPane=String(i);pane.hidden=i!==0;root.append(pane)}const check=root.querySelector('[data-cloud-pane="2"]');check.innerHTML='<h3>连接检查</h3><p>使用你在云端提醒中填写的地址与密钥，测试实际连接。</p><button type="button" class="btn-primary" id="socialCloudTest">测试云端连接</button><p>本机通知权限可在“本机通知”中单独申请。</p>';$('socialCloudTest').onclick=e=>gyApiTest('cloud','',e.currentTarget);nav.onclick=e=>{const b=e.target.closest('[data-cloud-tab]');if(!b)return;nav.querySelectorAll('button').forEach(n=>n.setAttribute('aria-selected',String(n===b)));root.querySelectorAll(':scope>.social-cloud-pane').forEach(n=>n.hidden=n.dataset.cloudPane!==b.dataset.cloudTab)}}for(const node of [...root.children]){if(node===nav||node.matches('.gsu-intro,.social-settings-intro,.social-cloud-pane'))continue;root.querySelector('[data-cloud-pane="'+(node.querySelector('#cloudWorkerUrlInput,#cloudSyncEnabledToggle,#cloudAuthTokenInput,#ntfyTopicInput')?1:0)+'"]').append(node)}}
function settings(){cloudTabs();const ap=$('setPanel-appearance');if(ap?.dataset.gsuMounted){let font=ap.querySelector('[data-gsu-pane="font"]');if(!font){font=document.createElement('section');font.dataset.gsuPane='font';font.className='gsu-pane';font.hidden=true;ap.append(font);const b=document.createElement('button');b.type='button';b.dataset.gsuTab='font';b.textContent='字体';ap.querySelector('.gsu-tabs').insertBefore(b,ap.querySelector('[data-gsu-tab="media"]'))}if($('gyUfBlock'))font.append($('gyUfBlock'))}
 for(const id of ['setPanel-notify','setPanel-inject']){const root=$(id);if(!root||root.querySelector(':scope>.social-settings-intro,:scope>.gsu-intro'))continue;const box=document.createElement('section');box.className='social-settings-intro';box.innerHTML=id.endsWith('notify')?'<small>NOTIFICATIONS & CLOUD</small><h2>在需要的时候，收到消息。</h2><p>本机通知与云端提醒分开设置，每一步连接状态都看得见。</p>':'<small>CONTEXT MANAGEMENT</small><h2>每次生成，只带需要的内容。</h2><p>全局作为默认规则，功能可以单独覆盖。关闭注入不会删除原始记录。</p>';root.prepend(box)}
}
function wrap(name,after){const old=window[name];if(typeof old!=='function'||old.__socialPages)return;const fn=function(...args){const value=old.apply(this,args);after?.(...args);return value};Object.assign(fn,old);fn.__socialPages=true;window[name]=fn}
function installImport(){
 for(const name of ['openFormForCreate','fillCharFormFromCardData','handleCharCardImport','saveCharacter']){const original=window[name];if(!original||original.__socialImport)continue;const fn=name==='openFormForCreate'?function(){pendingImport=null;return original.apply(this,arguments)}:name==='fillCharFormFromCardData'?async function(data,b64){const value=await original.apply(this,arguments);pendingImport={cardImage:b64||data?.extensions?.guyu_social?.cardImage||null,presentation:data?.extensions?.guyu_social?.presentation||null};return value}:name==='handleCharCardImport'?async function(event){const file=event.target.files?.[0];const value=await original.apply(this,arguments);if(file?.type?.startsWith('image/')&&!editingCharId){const raw=await image(file);pendingImport=pendingImport||{};pendingImport.cardImage=raw}return value}:async function(){const before=new Set(myCharacters.map(c=>String(c.id))),existing=editingCharId,imported=pendingImport;const value=await original.apply(this,arguments);if(!existing){const added=myCharacters.filter(c=>!before.has(String(c.id)));if(added.length&&imported){for(const c of added){if(imported.cardImage)c.cardImage=imported.cardImage;if(imported.presentation&&typeof imported.presentation==='object')c.gyPresentation=JSON.parse(JSON.stringify(imported.presentation))}pendingImport=null;save();gallery()}}return value};Object.assign(fn,original);fn.__socialImport=true;window[name]=fn;
 }
}
function homeComposer(){const root=$('view-home');if(!root||$('socialHomeCompose'))return;const form=document.createElement('form');form.id='socialHomeCompose';form.innerHTML='<div class="social-compose-avatar">'+getAvatarHTML(currentUser,40)+'</div><div class="social-compose-main"><small class="social-compose-identity">以我的身份发帖</small><textarea aria-label="发帖内容" placeholder="有什么新鲜事？" required></textarea><div><button type="button" data-options>身份、图片与更多选项</button><button type="submit">发帖</button></div></div>';root.querySelector('.top-tabs').after(form);form.querySelector('[data-options]').onclick=()=>{const text=form.querySelector('textarea').value;if(text.trim())$('userPostInput').value=text;openModal('postCreateModal')};form.onsubmit=async e=>{e.preventDefault();const input=form.querySelector('textarea'),send=form.querySelector('[type="submit"]'),text=input.value.trim();if(!text)return;const old=globalPosts.length,role=$('userPostRoleSelect'),previous=role?.value;if(role)role.value='me';$('userPostInput').value=text;send.disabled=true;try{await userPost();if(globalPosts.length>old)input.value=''}finally{if(role){role.value=previous;updateUserPostAvatar()}send.disabled=false}}}
function rightSidebar(){const trend=$('rightPanelTrend');if(!trend||$('socialTrendMore'))return;const more=document.createElement('button');more.id='socialTrendMore';more.type='button';more.className='social-side-more';more.textContent='显示更多';more.onclick=()=>{const list=$('trendListContainer'),expanded=list.toggleAttribute('data-expanded');more.textContent=expanded?'收起趋势':'显示更多'};trend.append(more);const details=document.createElement('details');details.className='social-trend-tools';const summary=document.createElement('summary');summary.textContent='管理趋势';details.append(summary);const hint=trend.querySelector(':scope>p'),add=trend.querySelector('.add-trend-box');if(hint)details.append(hint);if(add)details.append(add);trend.append(details);const refresh=$('suggestRefreshBtn');if(refresh)refresh.textContent='换一批';}
function install(){installImport();homeComposer();rightSidebar();wrap('renderCenterCharList',gallery);wrap('renderProfilePage',profile);wrap('renderNotifications',notificationTools);wrap('openSettingsPanel',settings);if(window.gyProfMenuAdd&&!GY_PROFILE_MENU.some(x=>x.id==='social-cover')){gyProfMenuAdd({id:'social-cover',icon:'▧',label:'更换主页背景',show:id=>!!person(id),run:id=>coverDialog(id,true)});gyProfMenuAdd({id:'social-edit-own',icon:'✎',label:'编辑个人资料',show:id=>String(id)==='me',run:()=>openUserProfileModal()})}settings();notificationTools();}
install();addEventListener('gy-play-ready',install);setTimeout(install,2200);
})();
