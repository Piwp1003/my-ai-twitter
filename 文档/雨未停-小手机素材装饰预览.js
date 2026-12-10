/* User-supplied artwork, copied unchanged from the supplied local asset folder. */
const materialPath=n=>'忧郁雨季素材/'+n+'.svg';
const appMaterialFiles={"chat": "cat-app-chat.svg", "feed": "cat-app-feed.svg", "diary": "cat-app-diary.svg", "characters": "cat-app-characters.svg", "today": "cat-app-today.svg", "calendar": "cat-app-calendar.svg", "music": "cat-app-music.svg", "beauty": "cat-app-beauty.svg", "wechat": "cat-app-wechat.svg", "imsg": "cat-app-imsg.svg", "bubble": "cat-app-bubble.svg", "red": "cat-app-red.svg", "douban": "cat-app-douban.svg", "douyin": "cat-app-douyin.svg", "community": "cat-app-community.svg", "photos": "cat-app-photos.svg", "film": "cat-app-film.svg", "reading": "cat-app-reading.svg", "map": "cat-app-map.svg", "mall": "cat-app-mall.svg", "wallet": "cat-app-wallet.svg", "mini": "cat-app-mini.svg", "memory": "cat-app-memory.svg", "forum": "cat-app-forum.svg", "anon": "cat-app-anon.svg", "gossip": "cat-app-gossip.svg", "kit": "cat-app-kit.svg", "days": "cat-app-days.svg", "relations": "cat-app-relations.svg", "now": "cat-app-now.svg", "emoji": "cat-app-emoji.svg", "notifications": "cat-app-notifications.svg", "settings": "cat-app-settings.svg", "lock": "cat-app-lock.svg"};
function decoratePhone(){
 document.querySelectorAll(".clock-friend,.character-friend,.cat-wordstickers,.cat-kaomoji").forEach(e=>e.remove());
 const enabled=cfg.materialDecor!==false;$('#device').classList.toggle('cat-theme',enabled);$('#device').classList.toggle('custom-wall',!!cfg.wallImage);$('#device').classList.toggle('material-decor',enabled);
 document.querySelectorAll('.app-item').forEach(e=>{
 const names=appMaterialFiles;
 const id=e.dataset.app,name=names[id],el=e.querySelector('.app-icon');if(!enabled||!name||!el||cfg.images[id])return;
 el.innerHTML='<img class="material-app-image" src="'+'忧郁雨季素材/'+name+'" alt="">';
 });
 document.querySelectorAll('.recent-card').forEach(card=>{const id=card.querySelector('[data-act=resumeRecent]')?.dataset.id,slot=card.querySelector('header>span');if(enabled&&slot&&appMaterialFiles[id])slot.innerHTML='<img class="recent-material-icon" src="忧郁雨季素材/'+appMaterialFiles[id]+'" alt="">'});
 if(!enabled)return;
 if(!cfg.wallImage)$('.wallpaper').insertAdjacentHTML('beforeend','<div class="cat-wordstickers" aria-hidden="true"><span>STILL HERE, STILL WITH YOU</span><span>(=･ω･=) ♡</span></div>');
 document.querySelectorAll('.material-widget[data-widget=clock],.material-widget[data-widget=quote]').forEach(e=>e.insertAdjacentHTML('beforeend','<span class="cat-kaomoji" aria-hidden="true">ฅ( •ω• )ฅ</span>'));
 const clock=$('.home [data-widget=clock]');if(clock)clock.insertAdjacentHTML('beforeend','<img class="clock-friend" src="'+'忧郁雨季素材/'+"cat-friend.svg"+'" alt="" aria-hidden="true">');
 const music=$('.home [data-widget=music] .album-art');if(music)music.innerHTML='<img class="music-shell" src="'+materialPath('shell')+'" alt="">';
 const caption=$('.character-caption');if(caption){caption.querySelector('.character-little-note')?.remove();caption.insertAdjacentHTML('beforeend','<img class="character-friend" src="'+'忧郁雨季素材/'+"cat-friend.svg"+'" alt="" aria-hidden="true">')}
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
