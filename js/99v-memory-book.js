/* Real memory adapters. No sample data and no automatic truncation on opening. */
(function () {
 'use strict';
 const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const key='gyMemoryBookOptions'; let prefs={}; try{prefs=JSON.parse(localStorage.getItem(key)||'{}')}catch(e){}
 const countDrafts={};let active='chat', page=0, query='', ticket=0, sources=[], pending=null;
 const chars=()=>typeof myCharacters!=='undefined'?myCharacters:[], groups=()=>typeof groupChats!=='undefined'?groupChats:[];
 const target=()=>String(currentMemoryHubTargetId||chars()[0]?.id||groups()[0]?.id||'__shared__');
 const person=id=>chars().find(c=>String(c.id)===String(id))||groups().find(c=>String(c.id)===String(id))||{id,name:id==='__shared__'?'公共资料':'已移除角色 '+id};
 const persist=async()=>{await saveAllData(); if(typeof flushPendingSave==='function')await flushPendingSave();};
 const strip=s=>String(s||'').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').trim();
 function textSource(k,n,read,write){return{k,n,rows:id=>{const v=read(id);return v?[{value:v}]:[]},text:x=>x.value,edit:(id,x,v)=>write(id,v),del:(id)=>write(id,''),save:persist,clear:id=>write(id,''),string:true};}
 function lineSource(k,n,read,write){const s=textSource(k,n,read,write);s.rows=id=>String(read(id)||'').split('\n').map((value,line)=>({value,line})).filter(x=>x.value.trim());s.edit=(id,x,v)=>{const lines=String(read(id)||'').split('\n');lines[x.line]=v;return write(id,lines.join('\n'))};s.del=(id,i)=>{const row=s.rows(id)[i],lines=String(read(id)||'').split('\n');lines.splice(row.line,1);return write(id,lines.join('\n'))};return s}
 function listSource(k,n,arr,text,edit,del,save=persist){return{k,n,rows:arr,text,edit:(id,x,v)=>edit(x,v,id),del,save};}
 function dropVectors(v,seen=new WeakSet()){if(!v||typeof v!=='object'||seen.has(v))return;seen.add(v);delete v.embVec;for(const x of Object.values(v))dropVectors(x,seen)}
 function definitions(){
  const all=[lineSource('chat','聊天总结',id=>(groups().includes(person(id))?person(id).summary:person(id).chatSummary)||'',(id,v)=>{const c=person(id);if(groups().includes(c)){gyCancelSummaries(c,"group");c.summary=v}else{gyCancelSummaries(c,"chat");c.chatSummary=v}}),lineSource('posts','推文记忆',id=>person(id).memorySummary||'',(id,v)=>{const c=person(id);gyCancelSummaries(c,"post");c.memorySummary=v})];
  all.push(listSource('recall','记忆召回库',id=>memoryEntries[id]||[],x=>x.content||'',(x,v)=>x.content=v,(id,i)=>(memoryEntries[id]||[]).splice(i,1)));
  all.push(listSource('documents','专属资料库',id=>(dataBank||[]).filter(x=>String(x.charId)===id),x=>(x.chunks||[]).map(c=>typeof c==='string'?c:c.text||c.content||'').join('\n'),(x,v)=>{x.chunks=[{text:v}];},(id,i)=>{const x=all.find(s=>s.k==='documents').rows(id)[i];dataBank.splice(dataBank.indexOf(x),1)}));
  for(const [k,n]of[['scheduleHistory','日程归档'],['statusLog','状态历史']])all.push(listSource(k,n,id=>person(id)[k]||[],x=>x.text||x.t||JSON.stringify(x), (x,v)=>{x.text=v;},(id,i)=>(person(id)[k]||[]).splice(i,1)));
  const statusSource=all.find(s=>s.k==='statusLog');statusSource.structured=true;
  const statusText=statusSource.text,statusEdit=statusSource.edit;
  statusSource.text=x=>x.src==='account'?x.label+' · '+x.activity:x.src==='todo'?x.activity:statusText(x);
  statusSource.edit=(id,x,v)=>{if(x.src==='account')x.activity=v.startsWith(x.label+' · ')?v.slice(x.label.length+3):v;else if(x.src==='todo')x.activity=v;else return statusEdit(id,x,v)};
  const theater=listSource('theater','小剧场记录',id=>(globalTheaterLogs||[]).filter(x=>id==='__shared__'||String(x.charAId)===id||String(x.charBId)===id),x=>x.summary||x.text||x.content||JSON.stringify(x),(x,v)=>x.summary=v,(id,i)=>{const x=theater.rows(id)[i];globalTheaterLogs.splice(globalTheaterLogs.indexOf(x),1)});all.push(theater);
  all.push(textSource('mvu','当前状态变量',id=>Object.keys(mvuStats[id]||{}).length?JSON.stringify(mvuStats[id],null,2):'',(id,v)=>{const parsed=v?JSON.parse(v):{};if(!parsed||Array.isArray(parsed)||typeof parsed!=='object')throw Error('状态必须是 JSON 对象');mvuStats[id]=parsed}));
  all.push(textSource('innerCurrent','当前心声',id=>person(id).inner?JSON.stringify(person(id).inner,null,2):'',(id,v)=>{person(id).inner=v?JSON.parse(v):null}));
  const ex=window.gyMemExSources?.()||{texts:[],lists:[]};
  for(const t of ex.texts)all.push(textSource('extra:'+t.k,t.n,id=>t.get(person(id)),async(id,v)=>{await t.set(person(id),v)}));
  for(const d of ex.lists)all.push({k:'extra:'+d.k,n:d.n,d:d.d,shared:d.items.length===0,subjects:d.subjects,rows:id=>d.items(person(id))||[],text:x=>d.text(x)||'',meta:x=>d.meta?.(x)||'',edit:(id,x,v)=>{if(typeof d.edit!=='function')throw Error('请切换到完整字段编辑');return d.edit(x,v)},del:(id,i)=>d.del(person(id),i),clear:d.clear?(id=>d.clear(person(id))):null,save:async id=>{if(d.save)await d.save(person(id));await persist()},structured:d.structured||!d.edit||/=>\s*\{\s*\}/.test(String(d.edit))});
  return all;
 }
 async function load(id){
  const out=definitions();const c=chars().find(c=>String(c.id)===id);
  const candidates=c&&typeof collectCharVectorCandidates==='function'?await collectCharVectorCandidates(c):[];
  const vecRows=()=>[...(globalChats[id]||[]).filter(x=>x.embVec).map(ref=>({ref,chat:true})),...candidates.filter(x=>x.ref?.embVec).map(x=>({ref:x.ref,label:x.label,text:x.text}))];
  out.splice(3,0,{k:'vectors',n:'向量记忆',rows:()=>vecRows(),text:x=>x.ref.content||x.ref.text||x.text||'',meta:x=>x.chat?'聊天索引（删除只移除向量）':x.label||'文档索引',edit:(_,x,v)=>{if('content' in x.ref)x.ref.content=v;else x.ref.text=v;delete x.ref.embVec},del:(_,i)=>{delete vecRows()[i].ref.embVec},save:persist,vector:true});
  return out;
 }
 function rows(s,id=target()){try{return s.rows(id).map((x,i)=>{let text='',meta='',error=false;try{text=String(s.text(x)||'')}catch(e){text=JSON.stringify(x,null,2);error=true}try{meta=String(s.meta?.(x)||'')}catch(e){meta='旧记录字段不完整，可编辑完整字段';error=true}return{x,i,text,meta,error}})}catch(e){throw Error(s.n+'读取失败：'+e.message)}}
 function notify(m){$('gmbMessage').textContent=m;}
 function mount(){const view=$('view-memory-hub');if(!view)return false;if($('gyMemoryBook'))return true;
  const vectorLink=$('gacVectorJump');if(vectorLink)vectorLink.id='gacVectorJumpLegacy';const old=document.createElement('div');old.id='gmbLegacy';while(view.firstChild)old.append(view.firstChild);view.append(old);old.hidden=true;
  view.insertAdjacentHTML('afterbegin',`<section id="gyMemoryBook"><header class="gmb-head"><button data-act="back" aria-label="返回">←</button><span>记忆总览</span><strong>记忆之书</strong></header><div class="gmb-intro"><div><small>THE THINGS WE REMEMBER</small><h2>有些日常，值得反复翻阅。</h2><p>把聊过的话、共同的经历和重要的细节，收进同一本书。</p></div><select id="gmbTarget" aria-label="选择角色或群聊"></select></div><div class="gmb-tools"><input id="gmbSearch" placeholder="搜索所有分类与记忆…" aria-label="搜索记忆"><button data-act="curiosity">TA 想了解你</button><button data-act="strategy">记忆策略</button><button id="gacVectorJump" data-act="api">向量 API</button><button data-act="add">＋ 记一笔</button><button data-act="clearAll" class="gmb-danger">清空当前对象记忆</button></div><div class="gmb-reader"><aside><input id="gmbSourceSearch" placeholder="筛选功能目录" aria-label="筛选分类"><nav id="gmbToc"></nav></aside><div class="gmb-reading"><div class="gmb-caption"><span id="gmbCount"></span><button data-act="cover">合上书</button></div><div id="gmbBook"></div><div class="gmb-pages"><button data-act="prev" aria-label="上一页">←</button><span id="gmbPages"></span><button data-act="next" aria-label="下一页">→</button></div><div class="gmb-controls"><label>整理后保留数量 <input id="gmbKeep" type="number" min="0" step="1" value="0"></label><button data-act="limit">保存数量</button><button data-act="trim">按数量整理</button><button data-act="clear" class="gmb-danger">清空本类</button><button data-act="backfill" id="gmbBackfill" hidden>补算向量</button></div><p class="gmb-note">0 为不限。保存数量不会删除旧记录；点击「按数量整理」后确认，才会删除超出的较早记录。清空会同步影响原功能。</p></div></div><p id="gmbMessage" role="status"></p></section><dialog id="gmbDialog"><form method="dialog"><header><h2 id="gmbDialogTitle"></h2><button value="cancel" aria-label="关闭">×</button></header><div id="gmbDialogBody"></div><footer><button value="cancel">取消</button><button id="gmbConfirm" type="button">保存</button></footer></form></dialog>`);
  const head=$('gyMemoryBook').querySelector('.gmb-head');head.classList.add('header-title');view.prepend(head);head.querySelector('button').className='gy-unified-back';head.querySelector('button').innerHTML='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5m7-7-7 7 7 7"/></svg>';head.querySelector('button').onclick=()=>goBackToPreviousView();
  $('gyMemoryBook').onclick=e=>{const b=e.target.closest('[data-act]');if(b)action(b.dataset.act,b.dataset.index)};
  $('gmbTarget').onchange=e=>{selectMemoryHubTarget(e.target.value);page=0;refresh()};
  $('gmbKeep').oninput=e=>{countDrafts[active]=e.target.value};
  $('gmbSearch').oninput=e=>{query=e.target.value;page=0;draw()};$('gmbSourceSearch').oninput=draw;
  $('gmbConfirm').onclick=async()=>{const b=$('gmbConfirm');b.disabled=true;$('gmbDialogError').textContent='';try{await pending?.();$('gmbDialog').close();await refresh();notify('已保存，原功能中的数据已同步。')}catch(e){$('gmbDialogError').textContent=e.message}finally{b.disabled=false}};
  return true;
 }
 function dialog(title,body,label,fn){$('gmbDialogTitle').textContent=title;$('gmbDialogBody').innerHTML=body+'<p id="gmbDialogError" role="alert"></p>';$('gmbConfirm').textContent=label;pending=fn;$('gmbDialog').showModal()}
 function current(){return sources.find(s=>s.k===active)||sources[0]}
 function filtered(s){return rows(s).filter(r=>!query||(s.n+' '+r.text+' '+r.meta).toLowerCase().includes(query.toLowerCase()))}
 function draw(){if(!sources.length)return;const s=current();active=s.k;
  const q=$('gmbSourceSearch').value.toLowerCase();$('gmbToc').innerHTML=sources.filter(x=>(x.n+' '+x.k).toLowerCase().includes(q)).map((x,i)=>`<button data-act="source" data-index="${esc(x.k)}" class="${active===x.k?'active':''}"><em>${String(i+1).padStart(2,'0')}</em><span>${esc(strip(x.n))}</span><i>${x.rows(target()).length}</i></button>`).join('');
  let data=filtered(s);if(query&&!data.length){const found=sources.find(x=>filtered(x).length);if(found&&found!==s){active=found.k;return draw()}}
  const step=matchMedia('(max-width:900px)').matches?1:2, per=2, pages=Math.max(1,Math.ceil(data.length/per));page=Math.floor(Math.min(page,pages-1)/step)*step;$('gmbCount').textContent=strip(s.n)+' · '+rows(s).length+' 条'+(query?' / 搜索命中 '+data.length+' 条':'');
  $('gmbBackfill').hidden=s.k!=='vectors';$('gmbKeep').value=countDrafts[s.k]??prefs[s.k]??0;
  const leaf=(p,side)=>`<article class="gmb-leaf ${side}"><div class="gmb-running">G U Y U · M E M O R Y <span>${esc(person(target()).name)}</span></div><h2>${esc(strip(s.n))}</h2><p class="gmb-desc">${esc(strip(s.d||'关于你们的记录，都收在这一页。'))}</p>${data.slice(p*per,(p+1)*per).map(r=>`<section class="gmb-entry"><small>${esc(r.x.title||r.meta||'记录 '+(r.i+1))}</small><div>${esc(r.text||'（无文字内容，可编辑完整字段）')}</div><footer><button data-act="edit" data-index="${r.i}">编辑</button><button data-act="delete" data-index="${r.i}">删除</button></footer></section>`).join('')||'<p class="gmb-empty">这一页，留给未来的回忆。</p>'}<span class="gmb-number">${p+1}</span></article>`;
  $('gmbBook').innerHTML=`<div class="gmb-spread">${leaf(page,'left')}${step===2?leaf(page+1,'right'):''}</div>`;$('gmbPages').textContent=`${page+1}${step===2?'—'+(page+2):''} / ${step===2?Math.max(2,Math.ceil(pages/2)*2):pages} 页`;
  document.querySelector('[data-act="prev"]').disabled=page===0;document.querySelector('[data-act="next"]').disabled=page+step>=pages;
 }
 async function refresh(){if(!mount())return;const n=++ticket;try{const id=target();
  const clear=$('gyMemoryBook').querySelector('[data-act="clearAll"]');
  clear.disabled=![...chars(),...groups()].includes(person(id));
  clear.textContent=groups().includes(person(id))?'清空本群记忆':'清空当前角色记忆';
  $('gmbTarget').innerHTML=[...chars(),...groups()].map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')+'<option value="__shared__">公共资料</option>';$('gmbTarget').value=id;$('gyMemoryBook').querySelector('[data-act="curiosity"]').hidden=!chars().some(c=>String(c.id)===id);const list=await load(id);if(n!==ticket)return;sources=list;draw()}catch(e){notify(e.message)}}
 window.gyMemoryBookRefresh=()=>{clearTimeout(window.__gmbRefreshTimer);window.__gmbRefreshTimer=setTimeout(refresh,30)};
 async function remove(s,id,indexes){if(!indexes.length)return;try{if(s.clear&&indexes.length===s.rows(id).length){await s.clear(id);if(s.rows(id).length)throw Error(s.n+'未完全清除');return}for(const i of indexes.slice().sort((a,b)=>b-a)){const before=s.rows(id).length;await s.del(id,i);if(s.rows(id).length>=before)throw Error(s.n+'存在受保护的关联记录，尚未删除；请先在原功能解除关联。')}}finally{await s.save(id)}}
 async function clearTarget(id){
  const owner=person(id),isChar=chars().includes(owner);
  if(id!==target()||(!isChar&&!groups().includes(owner)))throw Error('请重新选择要清空的角色或群聊');
  gyCancelSummaries(owner);
  const failures=[];
  const others=[...chars().filter(c=>c!==owner),{id:"__shared__"}];
  for(const s of definitions()){
   // 多人小剧场共用原件。插件也可能让同一条记录出现在多人的目录里。
   if(s.shared||s.k==='theater'||(!isChar&&s.k.startsWith('extra:')))continue;
   try{
    const items=s.rows(id);
    if(!items.length)continue;
    const shared=new Set();
    if(s.k.startsWith('extra:')&&!s.string){
     for(const c of others)for(const row of s.rows(String(c.id)))shared.add(row);
    }
    const indexes=[];
    items.forEach((row,i)=>{
     if(shared.has(row)||row?.owners?.length>1||row?.cids?.length>1)return;
     indexes.push(i);
    });
    await remove(s,id,indexes);
   }catch(e){failures.push(s.n+' '+e.message)}
  }
  if(isChar){
   if(owner.curiosity)owner.curiosity={...owner.curiosity,items:[]};
   owner.lifeParticipation=[];owner.sharedMoments=[];delete owner.lastSocialAt;delete owner.socialUnanswered;
  }
  for(const msg of globalChats[id]||[])if(msg)delete msg.embVec;
  if(window.__memHubCharVectorCandidatesCache)delete window.__memHubCharVectorCandidatesCache[id];
  await persist();
  if(failures.length)throw Error('部分记录未清除：'+failures.join('；'));
 }
 async function action(a,i){try{const s=current(),id=target(),r=rows(s).find(r=>r.i===Number(i));
  if(a==='back')return goBackToPreviousView();if(a==='source'){active=i;page=0;return draw()}
  if(a==='prev'||a==='next'){page+=(a==='prev'?-1:1)*(matchMedia('(max-width:900px)').matches?1:2);return draw()}
  if(a==='backfill'){if(window.__gmbBackfilling)return;window.__gmbBackfilling=true;try{await gyVecBackfill(id,groups().some(g=>String(g.id)===id),notify);await refresh()}finally{window.__gmbBackfilling=false}return}
  if(a==='api')return gyOpenApiSettings('vector');
  if(a==='curiosity')return window.gyCuriosity.open(chars().find(c=>String(c.id)===id),dialog,persist);
  if(a==='cover'){$('gmbBook').innerHTML='<div class="gmb-cover"><small>OUR LITTLE ARCHIVE</small><h2>记忆之书</h2><p>'+esc(person(id).name)+'</p><button data-act="open">翻开这本书</button></div>';return}if(a==='open')return draw();
  if(a==='limit'){const v=Number($('gmbKeep').value);if(!Number.isSafeInteger(v)||v<0)throw Error('请输入 0 或正整数');prefs[s.k]=v;localStorage.setItem(key,JSON.stringify(prefs));notify('已保存本类数量；已有记录完整保留，点击按数量整理可确认删除超出部分。');return}
  if(a==='edit'&&r){const raw=!s.string&&!s.vector&&s.rows(id).includes(r.x);dialog('编辑 · '+strip(s.n),`${raw?'<label>编辑方式<select id="gmbMode"><option value="text">记忆文字</option><option value="json">完整字段（JSON）</option></select></label>':''}<textarea id="gmbEdit" aria-label="记忆内容">${esc(r.text)}</textarea><p>修改会写回原功能。完整字段可修改文字以外的记录内容。</p>`,'保存',async()=>{let v=$('gmbEdit').value;if(raw&&$('gmbMode').value==='json'){const parsed=JSON.parse(v);if(!parsed||Array.isArray(parsed)||typeof parsed!=='object')throw Error('请输入 JSON 对象');for(const k of Object.keys(r.x))if(!['id','cid','charId'].includes(k))delete r.x[k];const owner={};for(const k of ['id','cid','charId'])if(k in r.x)owner[k]=r.x[k];Object.assign(r.x,parsed,owner);delete r.x.embVec}else{await s.edit(id,r.x,v);if(rows(s,id).find(row=>row.i===r.i)?.text===r.text&&v!==r.text)throw Error('此记录为结构化数据，请选择完整字段编辑。')}dropVectors(r.x);await s.save(id)});if(raw){$('gmbMode').onchange=()=>{$('gmbEdit').value=$('gmbMode').value==='json'?JSON.stringify(r.x,null,2):r.text};if(s.structured||r.error){$('gmbMode').value='json';$('gmbMode').onchange()}}return}
  if(a==='add'){dialog('记一笔','<input id="gmbTitle" placeholder="标题"><textarea id="gmbEdit" placeholder="想记住的事"></textarea>','记入召回库',async()=>{const content=$('gmbEdit').value.trim();if(!content)throw Error('请填写内容');(memoryEntries[id]||(memoryEntries[id]=[])).push({title:$('gmbTitle').value,content,code:'manual_'+Date.now(),source:'手动记录'});active='recall';await persist()});return}
  if(['delete','clear','trim'].includes(a)){const all=rows(s),snapshot=JSON.stringify(all.map(r=>r.x));let indexes=a==='delete'?[Number(i)]:all.map(r=>r.i);if(a==='trim'){const keep=Number($('gmbKeep').value);if(!Number.isSafeInteger(keep)||keep<0)throw Error('请输入 0 或正整数');if(!keep){notify('数量为不限，无需整理。');return}const sorted=all.slice().sort((a,b)=>(Number(a.x.at||a.x.timestamp)||a.i)-(Number(b.x.at||b.x.timestamp)||b.i));indexes=sorted.slice(0,Math.max(0,all.length-keep)).map(r=>r.i)}dialog(a==='delete'?'删除这条记忆？':a==='trim'?'按数量整理？':'清空本类记忆？',`<p>将删除「${esc(person(id).name)}」的「${esc(strip(s.n))}」${indexes.length} 条记录。${s.vector?'只移除向量索引，聊天原文保留。':'原功能中的对应记录也会删除。'}此操作无法撤销。</p>`,'确认删除',()=>{if(target()!==id||JSON.stringify(rows(s,id).map(r=>r.x))!==snapshot)throw Error('记录已发生变化，请关闭后重新确认删除范围');return remove(s,id,indexes)});return}
  if(a==='clearAll'){
   const owner=person(id);
   if(![...chars(),...groups()].includes(owner))throw Error('请先选择角色或群聊');
   dialog('清空「'+owner.name+'」的记忆？','<p>仅清空当前对象的总结、召回条目、专属资料、状态、聊天向量和独立功能记录。保留聊天原文、人设、多人共享记录和其他对象的数据。此操作无法撤销。</p><label>输入「清空所有记忆」确认<input id="gmbClearPhrase" autocomplete="off"></label>','确认清空',async()=>{
    if($('gmbClearPhrase').value!=='清空所有记忆')throw Error('请完整输入确认文字');
    if(person(id)!==owner)throw Error('对象已更换，请重新确认');
    await clearTarget(id)
   });return
  }
  if(a==='strategy'){dialog('记忆策略','<p>各功能保留数量在书页下方单独设置。0 为不限，整理前会再次确认。自动总结频率沿用已有设置。</p><div id="gmbNativeStrategy"></div>','完成',async()=>{await saveMemoryHubIntervals(true)});const old=$('memHubChatSummaryInterval')?.parentElement?.parentElement;if(old){const anchor=document.createComment('strategy');old.before(anchor);old.querySelectorAll('label').forEach(label=>{label.textContent=strip(label.textContent)});$('gmbNativeStrategy').append(old);$('gmbDialog').addEventListener('close',()=>{anchor.replaceWith(old)},{once:true})}return}
 }catch(e){notify(e.message)}}
 const oldSaveSummaries=window.saveMemoryHubSummaries;window.saveMemoryHubSummaries=function(){if($('gyMemoryBook'))return persist();return oldSaveSummaries?.apply(this,arguments)};
 function openCuriosity(id){
  const c=chars().find(item=>String(item.id)===String(id));
  if(!c || !mount())return;
  const modal=$('gmbDialog');
  if(modal.open)return;
  // Settings is outside the hidden memory page. Keep the same save and cancel handlers.
  const home=modal.parentNode;
  document.body.append(modal);
  modal.addEventListener('close',()=>home.append(modal),{once:true});
  window.gyCuriosity.open(c,dialog,persist);
 }
 window.gyMemoryBookService={openCuriosity,definitions,load,rows,remove,clearTarget,refresh};
 window.gyMemHubClearAll=()=>action('clearAll');
 mount();window.renderMemoryHubContent=function(){gyMemoryBookRefresh()};
 addEventListener('resize',()=>{if($('gyMemoryBook'))draw()});
 let wasVisible=false;new MutationObserver(()=>{const visible=$('view-memory-hub').style.display!=='none';if(visible===wasVisible)return;wasVisible=visible;document.body.classList.toggle('gy-memory-book-open',visible);if(visible)gyMemoryBookRefresh()}).observe($('view-memory-hub'),{attributes:true,attributeFilter:['class','style']});
})();
