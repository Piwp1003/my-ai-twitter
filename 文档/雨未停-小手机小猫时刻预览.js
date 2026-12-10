/* Anniversaries and current mood: isolated local preview records. */
const catSeedDays=[{id:'sample-met',title:'相识的那一天',date:'2026-08-04',annual:false}];
const catDayList=()=>cfg.catAnniversaries??catSeedDays;
const catDateUTC=d=>{const [y,m,n]=d.split('-').map(Number);return Date.UTC(y,m-1,n)};
function catAnnualDate(day,year){const [m,d]=day.date.slice(5).split('-').map(Number);const time=new Date(Date.UTC(year,m-1,d));return time.getUTCMonth()===m-1?dateKey(year,m-1,d):null}
function catDayCount(day){let target=day.date;if(day.annual){let year=Math.max(+catToday.slice(0,4),+day.date.slice(0,4)),key;do{key=catAnnualDate(day,year++)}while(!key||key<catToday);target=key}const diff=Math.round((catDateUTC(target)-catDateUTC(catToday))/86400000);return {count:Math.abs(diff),label:diff===0?'就是今天':diff>0?'还有':'已经',target}}
const catMoods=[{id:'happy',label:'开心',art:'cat-widget-quote.svg'},{id:'calm',label:'平静',art:'cat-widget-mood.svg'},{id:'tired',label:'有点累',art:'cat-widget-battery.svg'},{id:'low',label:'低落',art:'cat-widget-weather.svg'}];
let catMoodChoice='calm',catMoodDraft='',catMoodEditId=null;
function catDaysPage(){const list=catDayList();return '<div class="view cat-days-page">'+viewHeader('纪念日','home')+'<div class="view-content"><div class="cat-calendar-heading"><div><small>OUR LITTLE DAYS</small><h1>值得记住的日子</h1></div><img src="忧郁雨季素材/cat-widget-days.svg" alt=""></div><div class="cat-days-tools"><span>'+list.length+' 个特别的日子</span>'+btn(icon('plus')+' 添加','catNewDay','','','添加纪念日')+'</div><div class="cat-days-list">'+(list.length?list.map((day,i)=>{const n=catDayCount(day);return btn('<div class="cat-day-card-top"><span>'+esc(day.title)+'</span><small>'+(cfg.catPinnedDay===day.id?'桌面显示':day.annual?'每年重复':'纪念日')+'</small></div><div class="cat-day-card-count"><span>'+n.label+'</span><b>'+n.count+'</b><span>天</span></div><div class="cat-day-card-foot"><span>'+day.date.replaceAll('-',' / ')+'</span><img src="忧郁雨季素材/'+['cat-widget-days.svg','cat-widget-clock.svg','cat-widget-contact.svg'][i%3]+'" alt=""></div>','catEditDay','data-id="'+day.id+'"','cat-day-card')}).join(''):'<div class="cat-calendar-empty"><span>STILL HERE, STILL WITH YOU</span><p>把想记住的日子，留在这里。</p></div>')+'</div>'+btn(icon('calendar')+' 在日历里看看','catDaysCalendar','','cat-days-calendar')+'</div></div>'}
function catNowPage(){const records=cfg.catMoods||[];return '<div class="view cat-now-page">'+viewHeader('此刻','home')+'<div class="view-content"><div class="cat-calendar-heading"><div><small>A MOMENT FOR YOU</small><h1>今天，感觉怎么样？</h1></div><img src="忧郁雨季素材/cat-friend.svg" alt=""></div><div class="cat-mood-choices">'+catMoods.map(m=>btn('<img src="忧郁雨季素材/'+m.art+'" alt=""><span>'+m.label+'</span>','catChooseMood','data-mood="'+m.id+'" aria-pressed="'+(catMoodChoice===m.id)+'"',catMoodChoice===m.id?'selected':'')).join('')+'</div><form data-form="catMood"><div class="cat-mood-paper"><label for="catMoodText">想记下来的事</label><textarea id="catMoodText" name="note" rows="4" maxlength="300" placeholder="不必写很多，留一句也好。">'+esc(catMoodDraft)+'</textarea></div><button class="widget-confirm" type="submit">'+(catMoodEditId?'保存修改':'记下这一刻')+'</button>'+(catMoodEditId?btn('取消修改','catCancelMood','','cat-cancel-mood'):'')+'</form><div class="cat-mood-history-head"><span>留下的小片刻</span><small>'+records.length+' 条</small></div><div class="cat-mood-history">'+(records.length?records.map(r=>{const m=catMoods.find(m=>m.id===r.mood)||catMoods[1];return '<article>'+btn('<img src="忧郁雨季素材/'+m.art+'" alt=""><div><h3>'+m.label+'</h3><p>'+esc(r.note||'只记住这个心情。')+'</p><time>'+r.date+' · '+r.time+'</time></div>','catEditMood','data-id="'+r.id+'"','','编辑这条心情')+btn('×','catDeleteMood','data-id="'+r.id+'"','','删除这条心情')+'</article>'}).join(''):'<div class="cat-calendar-empty"><span>ฅ( •ω• )ฅ</span><p>每一种心情，都可以留下。</p></div>')+'</div></div></div>'}
const catMomentsGeneric=generic;
generic=function(id){if(cfg.materialDecor!==false&&id==='days')return catDaysPage();if(cfg.materialDecor!==false&&id==='now')return catNowPage();return catMomentsGeneric(id)};
actions.catDays=()=>{state.editing=false;state.overlay=null;openApp('days')};
actions.catNow=()=>{state.editing=false;state.overlay=null;openApp('now')};
actions.catDaysCalendar=()=>{state.overlay=null;state.screen='calendar';actions.catCalendarToday()};
actions.catNewDay=()=>{state.catDayEditId=null;state.overlay='catDayForm';drawOverlay()};
actions.catEditDay=e=>{state.catDayEditId=e.dataset.id;state.overlay='catDayForm';drawOverlay()};
actions.catDeleteDay=()=>{cfg.catAnniversaries=catDayList().filter(d=>d.id!==state.catDayEditId);if(cfg.catPinnedDay===state.catDayEditId)delete cfg.catPinnedDay;save();state.overlay=null;render()};
actions.catChooseMood=e=>{catMoodDraft=$('#catMoodText')?.value??catMoodDraft;catMoodChoice=e.dataset.mood;render()};
actions.catCancelMood=()=>{catMoodEditId=null;catMoodDraft='';render()};
actions.catEditMood=e=>{const r=(cfg.catMoods||[]).find(r=>r.id===e.dataset.id);if(!r)return;catMoodEditId=r.id;catMoodChoice=r.mood;catMoodDraft=r.note;render();$('.cat-now-page .view-content').scrollTop=0};
actions.catDeleteMood=e=>{cfg.catMoods=(cfg.catMoods||[]).filter(r=>r.id!==e.dataset.id);if(catMoodEditId===e.dataset.id){catMoodEditId=null;catMoodDraft=''}save();render()};
const catMomentsOverlay=drawOverlay;
drawOverlay=function(){if(state.overlay==='catDayForm'){
 const day=catDayList().find(d=>d.id===state.catDayEditId),d=day||{title:'',date:catToday,annual:false};
 $('#overlay').innerHTML='<div class="overlay-shade"><section class="sheet"><header><h2>'+(day?'这个特别的日子':'记住一个日子')+'</h2>'+btn('×','closeOverlay','','','关闭弹窗')+'</header><div class="cat-event-caption"><img src="忧郁雨季素材/cat-widget-days.svg" alt=""><span>ฅ( •ω• )ฅ<br>以后，也记得。</span></div><form data-form="catDay"><label>名称<input name="title" required maxlength="40" placeholder="比如：第一次一起看海" value="'+esc(d.title)+'"></label><label>日期<input name="date" type="date" required value="'+d.date+'"></label><label class="switch-row">每年重复<input name="annual" type="checkbox" '+(d.annual?'checked':'')+'></label><label class="switch-row">在桌面纪念日组件显示<input name="pinned" type="checkbox" '+(cfg.catPinnedDay===d.id?'checked':'')+'></label><button type="submit" class="widget-confirm">保存纪念日</button></form>'+(day?btn('删除这个纪念日','catDeleteDay','','cat-delete-day'):'')+'</section></div>';return}
 catMomentsOverlay();
};
const catScheduleBeforeMoments=catSchedules;
catSchedules=function(){return [...catScheduleBeforeMoments(),...catDayList().map(d=>{const date=d.annual?(catMonth.year>=+d.date.slice(0,4)?catAnnualDate(d,catMonth.year):null):d.date;return date?{id:d.id,date,time:'全天',text:d.title,anniversary:true}:null}).filter(Boolean)]};
const catMomentsWidget=widget;
widget=function(k,i){let html=catMomentsWidget(k,i);if(cfg.materialDecor===false||!['days','mood'].includes(k))return html;const doc=new DOMParser().parseFromString(html,'text/html');
 if(k==='days'){const day=catDayList().find(d=>d.id===cfg.catPinnedDay)||catDayList()[0];if(day){const n=catDayCount(day);doc.querySelector('.widget-label').textContent=day.title;doc.querySelector('p').textContent=n.label+' '+n.count+' 天';doc.querySelector('small').textContent=day.date}else{doc.querySelector('p').textContent='记住一个日子';doc.querySelector('small').textContent='轻点添加纪念日'}}
 if(k==='mood'&&cfg.catMoods?.length){const r=cfg.catMoods[0],m=catMoods.find(m=>m.id===r.mood);doc.querySelector('p').textContent=m?.label||'此刻';doc.querySelector('small').textContent=r.note||'留下了今天的心情'}
 doc.querySelector('.material-widget-body').insertAdjacentHTML('beforeend',btn('查看',k==='days'?'catDays':'catNow','','cat-note-entry'));return doc.body.innerHTML;
};
document.addEventListener('click',e=>{if(cfg.materialDecor===false||state.editing||state.overlay||Date.now()<(state.ignoreClick||0)||e.target.closest('button,input,label'))return;const w=e.target.closest('[data-widget=days],[data-widget=mood]');if(w){e.stopImmediatePropagation();w.dataset.widget==='days'?actions.catDays():actions.catNow()}},true);
document.addEventListener('input',e=>{if(e.target.id==='catMoodText')catMoodDraft=e.target.value});
document.addEventListener('submit',e=>{const f=e.target;if(!['catDay','catMood'].includes(f.dataset.form))return;e.preventDefault();const d=Object.fromEntries(new FormData(f));
 if(f.dataset.form==='catDay'){if(!d.title.trim()){toast('给这个日子取个名字吧');return}const id=state.catDayEditId||'day-'+Date.now();cfg.catAnniversaries=[...catDayList().filter(x=>x.id!==id),{id,title:d.title.trim(),date:d.date,annual:!!d.annual}];if(d.pinned)cfg.catPinnedDay=id;else if(cfg.catPinnedDay===id)delete cfg.catPinnedDay;state.overlay=null}
 else{const time=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date());const id=catMoodEditId||'mood-'+Date.now();cfg.catMoods=[{id,date:catToday,time,mood:catMoodChoice,note:d.note.trim()},...(cfg.catMoods||[]).filter(r=>r.id!==id)];catMoodEditId=null;catMoodDraft=''}
 save();render();
});
render();
if(location.hash==='#cat-days')actions.catDays();

