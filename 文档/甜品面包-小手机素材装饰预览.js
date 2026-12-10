/* User-supplied artwork, copied unchanged from the supplied local asset folder. */
const materialPath=n=>'甜品面包素材/'+n+'.png';
const appMaterialFiles={"chat": "cat-app-chat.png", "feed": "cat-app-feed.png", "diary": "cat-app-diary.png", "characters": "cat-app-characters.png", "today": "cat-app-today.png", "calendar": "cat-app-calendar.png", "music": "cat-app-music.png", "beauty": "cat-app-beauty.png", "wechat": "cat-app-wechat.png", "imsg": "cat-app-imsg.png", "bubble": "cat-app-bubble.png", "red": "cat-app-red.png", "douban": "cat-app-douban.png", "douyin": "cat-app-douyin.png", "community": "cat-app-community.png", "photos": "cat-app-photos.png", "film": "cat-app-film.png", "reading": "cat-app-reading.png", "map": "cat-app-map.png", "mall": "cat-app-mall.png", "wallet": "cat-app-wallet.png", "mini": "cat-app-mini.png", "memory": "cat-app-memory.png", "forum": "cat-app-forum.png", "anon": "cat-app-anon.png", "gossip": "cat-app-gossip.png", "kit": "cat-app-kit.png", "days": "cat-app-days.png", "relations": "cat-app-relations.png", "now": "cat-app-now.png", "emoji": "cat-app-emoji.png", "notifications": "cat-app-notifications.png", "settings": "cat-app-settings.png", "lock": "cat-app-lock.png"};
function decoratePhone(){
 document.querySelectorAll(".clock-friend,.character-friend,.cat-wordstickers,.cat-kaomoji").forEach(e=>e.remove());
 const enabled=cfg.materialDecor!==false;$('#device').classList.toggle('cat-theme',enabled);$('#device').classList.toggle('custom-wall',!!cfg.wallImage);$('#device').classList.toggle('material-decor',enabled);
 document.querySelectorAll('.app-item').forEach(e=>{
 const names=appMaterialFiles;
 const id=e.dataset.app,name=names[id],el=e.querySelector('.app-icon');if(!enabled||!name||!el||cfg.images[id])return;
 el.innerHTML='<img class="material-app-image" src="'+'甜品面包素材/'+name+'" alt="">';
 });
 document.querySelectorAll('.recent-card').forEach(card=>{const id=card.querySelector('[data-act=resumeRecent]')?.dataset.id,slot=card.querySelector('header>span');if(enabled&&slot&&appMaterialFiles[id])slot.innerHTML='<img class="recent-material-icon" src="甜品面包素材/'+appMaterialFiles[id]+'" alt="">'});
 if(!enabled)return;
 if(!cfg.wallImage)$('.wallpaper').insertAdjacentHTML('beforeend','<div class="cat-wordstickers" aria-hidden="true"><span>♡　BAKED WITH LOVE　♡</span><span>(=･ω･=) ♡</span></div>');
 document.querySelectorAll('.material-widget[data-widget=clock],.material-widget[data-widget=quote]').forEach(e=>e.insertAdjacentHTML('beforeend','<span class="cat-kaomoji" aria-hidden="true">ฅ( •ω• )ฅ</span>'));
 const clock=$('.home [data-widget=clock]');if(clock)clock.insertAdjacentHTML('beforeend','<img class="clock-friend" src="'+'甜品面包素材/'+"cat-friend.png"+'" alt="" aria-hidden="true">');
 const music=$('.home [data-widget=music] .album-art');if(music)music.innerHTML='<img class="music-shell" src="'+materialPath('shell')+'" alt="">';
 const caption=$('.character-caption');if(caption){caption.querySelector('.character-little-note')?.remove();caption.insertAdjacentHTML('beforeend','<img class="character-friend" src="'+'甜品面包素材/'+"cat-friend.png"+'" alt="" aria-hidden="true">')}
}
const beforeMaterialsRender=render;
render=function(){beforeMaterialsRender();decoratePhone()};
const beforeMaterialsOverlay=drawOverlay;
drawOverlay=function(){
 beforeMaterialsOverlay();
 if(['appearance','characterOptions'].includes(state.overlay))$('.sheet').insertAdjacentHTML('beforeend','<label class="switch-row">素材点缀<input id="materialDecor" type="checkbox" '+(cfg.materialDecor!==false?'checked':'')+'></label><small class="material-hint">关闭后保留彩色角色卡和原来的清透图标。</small>');
 if(state.overlay==='iconGallery')$('.icon-gallery-caption').textContent=cfg.materialDecor!==false?'素材图标 · 清透浅色底板':'细线图形 · 清透浅色底板';
 decoratePhone();
};
document.addEventListener('input',e=>{if(e.target.matches('.library input[name=q]'))decoratePhone()});
document.addEventListener('change',e=>{if(e.target.id==='materialDecor'){cfg.materialDecor=e.target.checked;save();render()}});
render();


if(location.hash==='#icons')actions.iconGallery();
