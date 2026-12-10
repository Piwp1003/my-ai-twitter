/* Approved Douban layout. Native store, model prompts and handlers are retained. */
let dbNativeTab='home',dbNativeFeed='推荐';
const dbBtn=(text,fn,cls='',label='')=>'<button class="'+cls+'" onclick="'+fn+'"'+(label?' aria-label="'+esc(label)+'"':'')+'>'+text+'</button>';
const dbTitle=(t,en,button='')=>'<div class="head"><div><div class="eyebrow">'+en+'</div><h1>'+t+'</h1></div>'+button+'</div>';
const dbSection=(t,fn='',text='全部 →')=>'<div class="section-title"><h2>'+t+'</h2>'+(fn?dbBtn(text,fn):'')+'</div>';
const dbLegacyCover=cover;
cover=function(it,big){if(it.img)return dbLegacyCover(it,big);return '<span class="db-cv t'+(big?' big':'')+'" style="background:'+picBg(it.title)+'"><span class="db-cover-circle"></span><small>'+K[it.kind].n+' / DOUBAN</small><em>'+esc(it.title)+'</em><small>'+esc(it.sub||it.year||'留一点时间给喜欢的事')+'</small></span>'};
function dbShelf(ids){return '<div class="db-native-shelf">'+ids.map(itemOf).filter(Boolean).map(it=>dbBtn(cover(it)+'<b>'+esc(it.title)+'</b><small>'+stars(it.score/2)+' '+it.score.toFixed(1)+'</small>',"gysDb.item('"+it.id+"')",'db-native-work '+it.kind)).join('')+'</div>'}
B.nativeFeed=value=>{dbNativeFeed=value;G.repaint(APP)};
home=function(){const L=D.bc.filter(b=>b.by==='me'||isFollow(b.by)).slice(0,80);return dbTitle('发现生活的另一面','DOUBAN / EVERYDAY',dbBtn('＋ 广播','gysDb.say()','primary'))+'<div class="chips">'+['推荐','友邻广播'].map(t=>dbBtn(t,"gysDb.nativeFeed('"+t+"')",dbNativeFeed===t?'on':'')).join('')+'</div>'+(dbNativeFeed==='推荐'?'<div class="intro"><h2>把时间，留给喜欢的事。</h2><p>一部好电影，一本没读完的书，一首舍不得切掉的歌。</p></div>'+dbSection('最近值得看',"gysDb.sub('movie')")+((D.hot.movie||[]).length?dbShelf(D.hot.movie.slice(0,8)):'<div class="gys-empty">还没有电影条目，去书影音发现或添加。</div>'):'')+dbSection('友邻的生活切片','gysDb.feedPoke()',BUSY.poke?'正在看看…':'↻ 看看大家在干嘛')+L.map(bcHtml).join('')+(L.length?'':'<div class="gys-empty">还没有广播，标记一部作品或说点什么吧。</div>')};
const dbOriginalSub=subTab;
subTab=function(){if(SK==='event')return dbTitle('出门，遇见一点新鲜','LOCAL / AROUND YOU')+dbOriginalSub();const original=dbOriginalSub();return dbTitle('书影音','CULTURE / YOUR NEXT FAVORITE',dbBtn('＋ 添加条目','gysDb.addItem()','primary'))+'<div class="chips">'+Object.keys(K).map(k=>dbBtn(K[k].n,"gysDb.sk('"+k+"')",SK===k?'on':'')).join('')+dbBtn('同城',"gysDb.sk('event')")+'</div><div class="intro"><h2>'+{movie:'在别人的故事里，与自己相遇。',book:'翻开一页，让世界慢一点。',music:'有些心情，只有音乐听得懂。'}[SK]+'</h2><p>热门 · 友邻推荐 · 你的下一次心动</p></div>'+original};
const dbOriginalGroup=groupTab;
groupTab=function(){return dbTitle('和同好待在一起','GROUPS / FIND YOUR PEOPLE',dbBtn('＋ 创建小组','gysDb.newGroup()','primary'))+dbOriginalGroup()};
const dbOriginalProf=profHtml;
profHtml=function(w){return dbOriginalProf(w)};
function dbNativeHead(t){dbNativeTab=t;return '<div class="db-native-placeholder"></div>'}
function dbNav(t){return '<header class="top">'+dbBtn(G.ic('back',18),"GYS.close('douban')",'db-close','关闭豆瓣')+dbBtn('豆瓣',"GYS.tab('douban','home')",'logo')+'<nav>'+[['home','首页'],['sub','书影音'],['group','小组'],['event','同城'],['diary','日记'],['me','我的']].map(([k,n])=>dbBtn(n,k==='event'?"gysDb.sk2('event')":k==='diary'?"gysDb.diaries('me')":"GYS.tab('douban','"+k+"')",t===k?'on':'')).join('')+'</nav><form class="search" onsubmit="event.preventDefault();gysDb.nativeSearch(this.elements.q.value)">'+G.ic('search',16)+'<input name="q" placeholder="搜索书、电影、音乐" aria-label="搜索书影音"></form>'+dbBtn(G.av(APP,'me',30),"GYS.tab('douban','me')",'db-my-avatar','我的主页')+'</header>'}
B.nativeSearch=q=>{if(SK==='event')SK='movie';B.search(q)};
function dbSide(){const ms=marksOf('me');return '<aside class="side"><section class="side-block"><h3>属于你的精神角落</h3><p>书、电影、音乐，以及认真生活的人。</p>'+dbBtn('＋ 说点什么','gysDb.say()','primary')+'</section><section class="side-block"><h3>我的书影音</h3><div class="side-links">'+[['movie','want'],['book','want'],['movie','done'],['music','done']].map(([k,s])=>dbBtn(K[k][s]+' · '+ms.filter(m=>m.st===s&&itemOf(m.id).kind===k).length,"gysDb.myMarks('me','"+k+"','"+s+"')")).join('')+'</div></section><section class="side-block"><h3>发现有趣的小组</h3>'+D.groups.slice(0,3).map(g=>dbBtn('<span class="tile-icon">'+esc(g.ico||'🌿')+'</span><div><b>'+esc(g.name)+'</b><small>'+G.fmtN(g.n)+' 人在这里</small></div>',"gysDb.group('"+g.id+"')",'side-row')).join('')+(!D.groups.length?dbBtn('发现小组',"GYS.tab('douban','group')",'outline'):'')+'</section><section class="side-block"><h3>不止书影音</h3><div class="side-links">'+[['日记',"gysDb.diaries('me')"],['豆列',"gysDb.lists('me')"],['同城活动',"gysDb.sk2('event')"],['打卡日历','gysDb.calendar()'],['设置','gysDb.settings()'],['导出记录','gysDb.export()']].map(([n,f])=>dbBtn(n,f)).join('')+'</div></section><p>每一次标记，都是生活的注脚。</p></aside>'}
function dbNativeAfter(r,v){
 r.classList.add('db-native');r.classList.toggle('db-native-item',!!v?.id?.startsWith('item_'));r.classList.toggle('db-native-post',!!v?.id?.startsWith('post_'));
 r.querySelector(':scope>.gys-sb')?.remove();r.querySelector('.db-native-placeholder')?.remove();
 const nativeHead=r.querySelector(':scope>.gys-hd');if(nativeHead)nativeHead.classList.add('db-subhead');
 r.insertAdjacentHTML('afterbegin',dbNav(!v?(dbNativeTab==='sub'&&SK==='event'?'event':dbNativeTab):''));
 const body=r.querySelector(':scope>.gys-body');if(!body)return;
 const main=document.createElement('main');main.className='main db-native-content';while(body.firstChild)main.appendChild(body.firstChild);body.appendChild(main);body.insertAdjacentHTML('beforeend',dbSide());body.classList.add('layout');
 if(v?.id?.startsWith('item_')){const hero=main.querySelector('.db-ith'),score=main.querySelector('.db-score');if(hero&&score)hero.appendChild(score);}
 if(!v&&dbNativeTab==='sub'&&SK!=='event'){const rows=[...main.querySelectorAll(':scope>.db-row')];if(rows.length){const shelf=document.createElement('div');shelf.className='db-native-shelf';rows[0].before(shelf);rows.forEach(row=>{row.classList.add('db-native-work',SK);shelf.append(row)})}}
 const profile=main.querySelector('.db-pf');if(profile){const banner=profile.querySelector('.db-pfh');if(banner&&!G.prof(APP,v?.id?.startsWith('prof_')?v.id.slice(5):'me').bg)banner.classList.add('db-default-banner');const menu=profile.querySelector('.db-menu');if(menu){const extra=[...menu.children].filter(e=>/calendar|yearly|sk2|settings|export/.test(e.getAttribute('onclick')||''));if(extra.length){const details=document.createElement('details');details.className='db-native-more';details.innerHTML='<summary>更多 · 日历 / 年度记录 / 设置</summary>';menu.appendChild(details);extra.forEach(e=>details.appendChild(e))}}}
 const tabs=r.querySelector(':scope>.gys-tabs');if(tabs)tabs.classList.add('db-bottom-tabs');
}


/* Keep marking as a compact dialog; reuse the native form and save routine. */
let dbMarkView=null;
const dbOriginalMark=B.mark,dbOriginalSaveMark=B.saveMark;
function dbMarkDraw(){let dialog=document.getElementById('dbNativeMark');if(!dialog){dialog=document.createElement('dialog');dialog.id='dbNativeMark';dialog.className='db-mark-dialog';document.getElementById('gys_douban').appendChild(dialog);dialog.onclose=()=>{dbMarkView=null;dialog.remove()}}dialog.innerHTML='<header><b>标记作品</b>'+dbBtn('×','gysDb.nativeCloseMark()','','关闭标记')+'</header><div class="db-mark-form">'+dbMarkView.html()+'</div>';if(!dialog.open)dialog.showModal()}
B.nativeCloseMark=()=>{const d=document.getElementById('dbNativeMark');if(d)d.close()};
B.mark=(id,status)=>{const push=G.push;G.push=(key,v)=>{if(key===APP)dbMarkView=v;else push(key,v)};try{dbOriginalMark(id,status)}finally{G.push=push}if(dbMarkView)dbMarkDraw()};
const dbOriginalMk=B.__mk;
B.__mk=(k,v)=>{if(!document.getElementById('dbNativeMark'))return dbOriginalMk(k,v);MK.text=document.getElementById('dbMkT')?.value||'';MK.tags=document.getElementById('dbMkTag')?.value||'';MK.bc=!!document.getElementById('dbMkBc')?.checked;MK[k]=v;dbMarkDraw()};
B.saveMark=()=>{if(!document.getElementById('dbNativeMark'))return dbOriginalSaveMark();const back=G.back;G.back=key=>{if(key===APP){B.nativeCloseMark();G.repaint(APP)}else back(key)};try{dbOriginalSaveMark()}finally{G.back=back}};
const dbOriginalUnmark=B.unmark;
B.unmark=async id=>{if(!document.getElementById('dbNativeMark'))return dbOriginalUnmark(id);if(!await G.confirm('删掉这个标记？'))return;setMark('me',id,null);const it=itemOf(id);it.shorts=it.shorts.filter(s=>s.by!=='me');saveD();B.nativeCloseMark();G.repaint(APP)};
const dbOriginalQuote=B.quote;B.quote=i=>{const draft=document.getElementById('dbRp')?.value||'';dbOriginalQuote(i);const input=document.getElementById('dbRp');if(input)input.value=draft};

