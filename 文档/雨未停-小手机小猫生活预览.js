/* Cat-themed calendar, photo viewer and desktop editing dialogs. */
const catToday='2026-12-10';
let catMonth={year:2026,month:11},catSelectedDate=catToday,catPhotoTab='photos',catPhotoIndex=0;
const dateKey=(y,m,d)=>y+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
const calendarBeforeCats=calendar;
function catSchedules(){return [{id:'sample-walk',date:catToday,time:'19:30',text:'晚饭后散步',sample:true},...(cfg.catEvents||[])]}
calendar=function(){
 if(cfg.materialDecor===false)return calendarBeforeCats();
 const y=catMonth.year,m=catMonth.month,start=(new Date(Date.UTC(y,m,1)).getUTCDay()+6)%7,days=new Date(Date.UTC(y,m+1,0)).getUTCDate();
 const rows=catSchedules().filter(e=>e.date===catSelectedDate),dates=new Set(catSchedules().map(e=>e.date));
 const cells=Array.from({length:Math.ceil((start+days)/7)*7},(_,i)=>{const n=i-start+1;if(n<1||n>days)return '<span></span>';const k=dateKey(y,m,n);return btn('<b>'+n+'</b>'+(dates.has(k)?'<i></i>':''),'catSelectDate','data-date="'+k+'" aria-label="'+k+'" aria-pressed="'+(k===catSelectedDate)+'"','cat-date '+(k===catSelectedDate?'selected':'')+(k===catToday?' is-today':''))}).join('');
 return '<div class="view cat-calendar">'+viewHeader('日历','home')+'<div class="view-content"><div class="cat-calendar-heading"><div><small>'+y+' / CALENDAR</small><h1>'+(m+1)+'月的小日子</h1></div><img src="忧郁雨季素材/cat-widget-days.svg" alt=""></div><div class="cat-month-nav">'+btn(icon('back'),'catChangeMonth','data-step="-1"','','上个月')+'<span>'+y+' 年 '+(m+1)+' 月</span>'+btn(icon('back'),'catChangeMonth','data-step="1"','next-month','下个月')+btn('今天','catCalendarToday','','today-pill')+'</div><div class="cat-month-card"><div class="cat-week-labels">'+['一','二','三','四','五','六','日'].map(d=>'<span>'+d+'</span>').join('')+'</div><div class="cat-date-grid">'+cells+'</div></div><div class="cat-day-heading"><span>'+catSelectedDate+'</span>'+btn(icon('plus')+' 添加','newEvent','','','添加日程')+'</div><div class="cat-schedules">'+(rows.length?rows.map(e=>'<article><time>'+e.time+'</time><div><h3>'+esc(e.text)+'</h3><p>'+(e.anniversary?'纪念日':e.sample?'示例安排':'我的安排')+'</p></div>'+(e.sample||e.anniversary?'':btn('×','catRemoveEvent','data-id="'+e.id+'"','','删除日程'))+'</article>').join(''):'<div class="cat-calendar-empty"><span>ฅ( •ω• )ฅ</span><p>给这一天，留一点空白。</p></div>')+'</div>'+(catSelectedDate==='2026-12-09'?(cfg.events||[]).map(t=>'<article class="cat-legacy-event">'+esc(t)+'</article>').join(''):'')+'</div></div>';
};
const galleryBeforeCats=gallery;
function catGalleryItems(){return catPhotoTab==='photos'?[...(cfg.photo?[{src:cfg.photo,label:'本地选择的照片'}]:[]),{src:portrait,label:'角色照片'}]:['cat-wall-cat.svg','cat-wall-pair.svg','cat-friend.svg','cat-widget-clock.svg','cat-widget-days.svg','cat-widget-mood.svg'].map(src=>({src:'忧郁雨季素材/'+src,label:'小猫素材'}))}
gallery=function(){
 if(cfg.materialDecor===false)return galleryBeforeCats();
 const photos=catGalleryItems();
 return '<div class="view cat-gallery">'+viewHeader('相册','home')+'<div class="view-content"><div class="cat-calendar-heading"><div><small>LITTLE MOMENTS</small><h1>喜欢的瞬间</h1></div>'+btn(icon('plus'),'choosePhoto','','photo-import','添加本地照片')+'</div><div class="cat-photo-tabs">'+btn('照片','catPhotoTab','data-tab="photos"',catPhotoTab==='photos'?'selected':'')+btn('贴纸收藏','catPhotoTab','data-tab="stickers"',catPhotoTab==='stickers'?'selected':'')+'</div><p class="cat-album-count">'+photos.length+' '+(catPhotoTab==='photos'?'张照片':'张素材')+' <span>轻点查看</span></p><div class="cat-photo-grid '+(catPhotoTab==='stickers'?'stickers':'')+'">'+photos.map((p,i)=>btn('<img src="'+p.src+'" alt="'+p.label+'">','catViewPhoto','data-index="'+i+'"','','查看'+p.label)).join('')+'</div><p class="cat-album-foot">把喜欢的，慢慢收好。 STILL HERE, STILL WITH YOU</p></div></div>';
};
actions.catSelectDate=e=>{catSelectedDate=e.dataset.date;render()};
actions.catChangeMonth=e=>{const d=new Date(Date.UTC(catMonth.year,catMonth.month+(+e.dataset.step),1));catMonth={year:d.getUTCFullYear(),month:d.getUTCMonth()};catSelectedDate=dateKey(catMonth.year,catMonth.month,1);render()};
actions.catCalendarToday=()=>{catMonth={year:2026,month:11};catSelectedDate=catToday;render()};
actions.catRemoveEvent=e=>{cfg.catEvents=(cfg.catEvents||[]).filter(x=>x.id!==e.dataset.id);save();render()};
actions.catPhotoTab=e=>{catPhotoTab=e.dataset.tab;render()};
const choosePhotoBeforeCatAlbum=actions.choosePhoto;actions.choosePhoto=()=>{catPhotoTab='photos';choosePhotoBeforeCatAlbum()};
actions.catViewPhoto=e=>{catPhotoIndex=+e.dataset.index;state.overlay='catPhoto';drawOverlay()};
actions.catStepPhoto=e=>{const list=catGalleryItems();catPhotoIndex=(catPhotoIndex+(+e.dataset.step)+list.length)%list.length;drawOverlay()};
actions.catResetIcon=()=>{delete cfg.images[state.selected];delete cfg.colors[state.selected];save();render()};
const catLifeDrawOverlay=drawOverlay;
drawOverlay=function(){
 if(cfg.materialDecor!==false&&state.overlay==='newEvent'){
 $('#overlay').innerHTML='<div class="overlay-shade"><section class="sheet cat-event-sheet"><header><h2>添一条安排</h2>'+btn('×','closeOverlay','','','关闭弹窗')+'</header><div class="cat-event-caption"><img src="忧郁雨季素材/cat-widget-progress.svg" alt=""><span>ฅ( •ω• )ฅ<br>把想做的事记下来。</span></div><form data-form="catSchedule"><label>内容<input name="text" placeholder="比如：和 TA 一起散步" required maxlength="100"></label><div class="cat-event-time"><label>日期<input name="date" type="date" required value="'+catSelectedDate+'"></label><label>时间<input name="time" type="time" required value="19:30"></label></div><button class="widget-confirm" type="submit">保存安排</button></form></section></div>';return;
 }
 if(state.overlay==='catPhoto'){
 const list=catGalleryItems(),photo=list[catPhotoIndex];
 $('#overlay').innerHTML='<section class="cat-photo-viewer"><header>'+btn(icon('back'),'closeOverlay','','','返回相册')+'<span>'+photo.label+'</span><b>'+(catPhotoIndex+1)+' / '+list.length+'</b></header><div class="cat-photo-stage"><img src="'+photo.src+'" alt="'+photo.label+'"></div><footer>'+btn(icon('back'),'catStepPhoto','data-step="-1"','','上一张')+'<span>喜欢，就留在这里。</span>'+btn(icon('back'),'catStepPhoto','data-step="1"','next-month','下一张')+'</footer></section>';return;
 }
 catLifeDrawOverlay();
 if(cfg.materialDecor===false)return;
 if(state.overlay==='editWidget'){$('.sheet header').insertAdjacentHTML('afterend','<div class="cat-widget-edit-preview">'+widget(state.widget,0)+'</div>');if($('#widgetStyle'))$('#widgetStyle').value=cfg.widgetStyles?.[state.widget]||'cream'}
 if(state.overlay==='editIcon'){const f=$('.sheet input[name=color]');if(f)f.value=cfg.colors[state.selected]||'#fffaf6';$('.sheet').insertAdjacentHTML('beforeend',btn('恢复本套小猫图标','catResetIcon','','list-row'))}
};
document.addEventListener('submit',e=>{if(e.target.dataset.form!=='catSchedule')return;e.preventDefault();const d=Object.fromEntries(new FormData(e.target));if(!d.text.trim())return;cfg.catEvents||=[];cfg.catEvents.push({id:'event-'+Date.now(),text:d.text.trim(),date:d.date,time:d.time});catSelectedDate=d.date;const [y,m]=d.date.split('-').map(Number);catMonth={year:y,month:m-1};save();state.overlay=null;state.screen='calendar';render()});
const catLifeRender=render;
render=function(){catLifeRender();document.querySelectorAll('.app-item').forEach(e=>{const c=cfg.colors[e.dataset.app];if(c)e.querySelector('.app-icon')?.style.setProperty('background',c,'important')})};
render();
if(location.hash==='#cat-calendar'){state.screen='calendar';state.overlay=null;render()}

