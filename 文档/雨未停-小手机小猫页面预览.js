/* Cat theme extends to the phone's own pages; embedded app previews stay separate. */
const catInboxBase=inbox;
inbox=function(){
 if(cfg.materialDecor===false)return catInboxBase();
 const doc=new DOMParser().parseFromString(catInboxBase(),'text/html'),view=doc.querySelector('.view'),content=doc.querySelector('.view-content'),rows=[...content.querySelectorAll('.list-row')];
 view.classList.add('cat-inbox');
 content.innerHTML='<div class="cat-page-title"><div><span>MESSAGES</span><h1>消息</h1><p>ฅ( •ω• )ฅ</p></div><img src="忧郁雨季素材/cat-wall-pair.svg" alt=""></div><label class="cat-message-search">'+icon('search')+'<input id="catMessageSearch" aria-label="搜索聊天" placeholder="搜索聊天"></label><div class="cat-message-list">'+rows.map(r=>r.outerHTML).join('')+'</div><div class="cat-list-end">有空，就说说今天。 <span>STILL HERE, STILL WITH YOU</span></div>';
 return doc.body.innerHTML;
};
const catConversationBase=conversation;
conversation=function(){let html=catConversationBase();if(cfg.materialDecor===false)return html;const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelector('.view').classList.add('cat-conversation');doc.querySelector('.chat-compose').insertAdjacentHTML('afterend','<nav class="cat-chat-tools" aria-label="聊天工具">'+btn(icon('photo'),'gallery','','','相册')+btn(icon('music'),'player','','','音乐')+btn(icon('heart'),'emoji','','','表情')+btn(icon('people'),'inbox','','','联系人')+'</nav>');return doc.body.innerHTML};
const catSettingsBase=settings;
settings=function(){
 if(cfg.materialDecor===false)return catSettingsBase();
 const doc=new DOMParser().parseFromString(catSettingsBase(),'text/html');doc.querySelector('.view').classList.add('cat-settings');const content=doc.querySelector('.view-content'),rows=[...content.querySelectorAll('.list-row')];
 const art={appearance:'beauty',edit:'mini',notificationSettings:'notifications',controls:'settings',iconGallery:'photos',switcher:'memory',library:'mini',exitMode:'lock'};
 const rowHTML=rows.map(r=>{const id=art[r.dataset.act]||'settings',svg=r.querySelector('.svg');if(r.dataset.act==='iconGallery')r.querySelector('p').textContent='小猫素材 · 同一套风格';if(svg)svg.outerHTML='<span class="settings-art"><img src="忧郁雨季素材/'+appMaterialFiles[id]+'" alt=""></span>';const arrow=r.querySelector('.svg');if(arrow)arrow.classList.add('settings-chevron');return r.outerHTML});
 content.innerHTML='<div class="cat-settings-profile"><img src="忧郁雨季素材/cat-friend.svg" alt=""><div><h1>林的小手机</h1><p>忧郁雨季主题 · 按你的习惯来</p></div></div>'+[['桌面与外观',rowHTML.slice(0,2)],['通知与显示',rowHTML.slice(2,4)],['应用与浏览',rowHTML.slice(4,7)],['更多',rowHTML.slice(7)]].map(([title,items])=>'<section class="cat-settings-group"><h3>'+title+'</h3><div>'+items.join('')+'</div></section>').join('');
 return doc.body.innerHTML;
};
const catNotificationBase=notifications;
notifications=function(){const html=catNotificationBase();if(cfg.materialDecor===false)return html;const doc=new DOMParser().parseFromString(html,'text/html'),section=doc.querySelector('section');section.classList.add('cat-notifications');doc.querySelector('.notification-head').insertAdjacentHTML('afterend','<div class="cat-notice-caption"><span>今天</span><span>STILL HERE, STILL WITH YOU</span></div>');return doc.body.innerHTML};
const catPagesOverlay=drawOverlay;
drawOverlay=function(){catPagesOverlay();if(cfg.materialDecor!==false&&state.overlay==='controls')$('.sheet header').insertAdjacentHTML('afterend','<div class="cat-control-note"><img src="忧郁雨季素材/cat-friend.svg" alt=""><div><b>留一点安静给自己</b><p>ฅ( •ω• )ฅ</p></div></div>')};
document.addEventListener('input',e=>{if(e.target.id==='catMessageSearch'){const q=e.target.value.trim().toLowerCase();document.querySelectorAll('.cat-message-list .list-row').forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(q));let empty=$('.cat-message-empty');if(!empty){$('.cat-message-list').insertAdjacentHTML('beforeend','<p class="cat-message-empty" hidden>没有找到这个聊天</p>');empty=$('.cat-message-empty')}empty.hidden=!!document.querySelector('.cat-message-list .list-row:not([hidden])')}});
render();
if(location.hash==='#cat-pages')actions.inbox();

