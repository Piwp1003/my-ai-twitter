/* Flat surfaces, sidebar, worldbook and import presentation. Native storage/parsers stay in charge. */
(function(){'use strict';
 const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),svg=p=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
 const icons={back:svg('<path d="m12 5-7 7 7 7M5 12h15"/>'),edit:svg('<path d="m16 3 5 5-12 12H4v-5Zm-2 2 5 5"/>'),close:svg('<path d="m6 6 12 12M6 18 18 6"/>'),plus:svg('<path d="M12 5v14M5 12h14"/>'),upload:svg('<path d="M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6"/>'),search:svg('<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>')};
 let query='';
 const openBooks=new Set();
  function node(parent,tag,text,cls){
   const el=document.createElement(tag);
   if(cls)el.className=cls;
   if(text!=null)el.textContent=text;
   parent.append(el);
   return el;
  }
  function button(parent,text,fn){
   const b=node(parent,'button',text,'gl-text');
   b.type='button';b.onclick=fn;
  }
  window.gyRenderEntryRange=function(parent,row,whole,members,commit){
   const settings=whole?row.gyBook.scope:row.gyEntryScope;
   const inherits=!whole&&row.gyBook;
   const mode=settings?.mode||(inherits?'inherit':'all');
   const panel=node(parent,'details',null,'gl-range');
   const names={inherit:'继承整本',all:'全部功能',include:'仅选中',exclude:'排除选中'};
   node(panel,'summary',(whole?'整本范围':'条目范围')+' · '+names[mode]+(settings?.scenes?.length?' '+settings.scenes.length+' 项':''));
   panel.ontoggle=()=>{
    if(!panel.open||panel.dataset.ready)return;
    panel.dataset.ready='1';
    const select=node(panel,'select');select.setAttribute('aria-label','注入范围');
    for(const [k,n] of Object.entries(names))if(inherits||k!=='inherit')select.add(new Option(n,k));
    select.value=mode;
    const fields=node(panel,'div',null,'gl-range-fields');
    const choices=[...gyInjectScope().scenes,{k:'other',title:'其他未分类场景'}];
    for(const {k,title} of choices){
     const label=node(fields,'label');
     const tick=node(label,'input');tick.type='checkbox';tick.value=k;
     tick.checked=settings?.scenes?.includes(k)===true;label.append(title);
    }
    select.onchange=()=>fields.hidden=!['include','exclude'].includes(select.value);
    select.onchange();
    node(panel,'small','只限定已有的注入渠道。角色授权和功能总开关仍然有效。');
    button(panel,'保存范围',()=>{
     const scenes=fields.hidden?[]:Array.from(fields.querySelectorAll('input:checked'),el=>el.value);
     const scope={mode:select.value,scenes};
     for(const w of members){
      if(whole)w.gyBook={...w.gyBook,scope};
      else if(scope.mode==='inherit')delete w.gyEntryScope;
      else w.gyEntryScope=scope;
     }
     commit();
    });
   };
  };
 function attachBookControls(box,list){
  const books=new Map(),sections=new Map();
  for(const row of worldbooks)if(row.gyBook?.id){
   const id=row.gyBook.id;
   if(!books.has(id))books.set(id,[]);
   books.get(id).push(row);
  }
  function commit(){saveAllData();renderWorldbookCards()}
  function range(parent,row,whole){
   gyRenderEntryRange(parent,row,whole,whole?books.get(row.gyBook.id):[row],commit);
  }
  // 角色卡和小说仍是绑定关系的唯一来源。半选表示仅部分条目已绑定。
  function targets(parent,members,whole){
   const panel=node(parent,'details',null,'gl-targets');
   const count=members.filter(w=>w.isGlobal).length;
   node(panel,'summary',(whole?'整本对象':'使用对象')+' · '+(count===members.length?'全局':count?'混合':'指定对象'));
   panel.ontoggle=()=>{
    if(!panel.open||panel.dataset.ready)return;
    panel.dataset.ready='1';
    const changes=new Map();
    const search=node(panel,'input');search.type='search';search.placeholder='搜索角色、小说或续写';search.setAttribute('aria-label',search.placeholder);
    const list=node(panel,'div',null,'gl-target-list');
    function option(owner,label,n){
     const line=node(list,'label');
     const tick=node(line,'input');tick.type='checkbox';
     tick.checked=n===members.length;tick.indeterminate=n>0&&!tick.checked;
     line.append(label);if(tick.indeterminate)line.append('（部分）');
     tick.onchange=()=>changes.set(owner,tick.checked);
     return line;
    }
    const globalLine=option(null,'全局生效',count);
    const ids=new Set(members.map(w=>String(w.id)));
    for(const [title,rows] of [['角色',myCharacters],['小说',globalNovels],['续写',storySessions]]){
     for(const owner of rows){
      if(!owner)continue;
      const attached=new Set((owner.worldbooks||[]).map(String));
      const n=members.reduce((sum,w)=>sum+Number(attached.has(String(w.id))),0);
      option(owner,title+' · '+(owner.name||owner.title||'未命名'),n);
     }
    }
    search.oninput=()=>{
     const q=search.value.trim().toLowerCase();
     for(const line of list.children)if(line!==globalLine)line.hidden=!line.textContent.toLowerCase().includes(q);
    };
    node(panel,'small','全局开启时所有角色均可用。只给指定对象使用，请取消全局。小说和续写可单独挂载，续写仍按关键词触发。出场角色已有的设定仍会随角色带入。'+(whole?'改动应用于整本，半选和未改动的对象保留原设置。':''));
    button(panel,'保存对象',()=>{
     if(!changes.size)return;
     for(const [owner,on] of changes){
      if(!owner){for(const w of members)w.isGlobal=on;continue}
      const keep=(owner.worldbooks||[]).filter(id=>!ids.has(String(id)));
      owner.worldbooks=on?keep.concat(members.map(w=>w.id)):keep;
     }
     if(members[0].gyBook)openBooks.add(members[0].gyBook.id);
     gyWorkshopEdits.mark('worldbook',members[0]);commit();
    });
   };
  }
  const visible=new Map();
  function manage(section,id){
   const controls=node(section,'details',null,'gl-volume-tools');
   node(controls,'summary','整理条目');
   controls.ontoggle=()=>{
    if(!controls.open||controls.dataset.ready)return;
    controls.dataset.ready='1';
    const rows=visible.get(id),members=books.get(id);
    const name=node(controls,'input');name.value=members[0].gyBook.name;name.maxLength=80;
    name.setAttribute('aria-label','书名');
    button(controls,'改名',()=>{
     if(!name.value.trim()){name.focus();return}
     members.forEach(w=>w.gyBook={...w.gyBook,name:name.value.trim()});
     openBooks.add(id);commit();
    });
    button(controls,'导出整本（'+members.length+' 条）',()=>{
     try{gyExportVolume(members)}catch(err){appAlert('导出失败。'+err.message)}
    });
    const order=node(controls,'select');order.setAttribute('aria-label','书内显示顺序');
    for(const [key,title] of Object.entries({default:'默认顺序',title:'按名称',priority:'按优先级',enabled:'启用在前'}))order.add(new Option(title,key));
    order.value=members[0].gyBook.sort||'default';
    order.onchange=()=>{
     members.forEach(w=>w.gyBook={...w.gyBook,sort:order.value});
     openBooks.add(id);commit();
    };
    node(controls,'small','排序仅影响展示。批量操作仅修改当前筛选中勾选的条目。');
    const chosen=new Set();
    const all=node(controls,'label','全选当前 '+rows.length+' 条');
    const master=node(all,'input');master.type='checkbox';
    const options=node(controls,'div',null,'gl-volume-options');
    const ticks=rows.map(({w})=>{
     const line=node(options,'label');
     const tick=node(line,'input');tick.type='checkbox';
     line.append((w.enabled===false?'已停用 · ':'')+(w.title||'未命名'));
     tick.onchange=()=>{
      if(tick.checked)chosen.add(w);else chosen.delete(w);
      master.checked=chosen.size===rows.length;master.indeterminate=chosen.size>0&&!master.checked;
     };
     return tick;
    });
    master.onchange=()=>{
     const on=master.checked;
     ticks.forEach(t=>{t.checked=on;t.onchange()});
    };
    const note=node(controls,'small');
    for(const [title,apply] of [['启用所选',w=>w.enabled=true],['停用所选',w=>w.enabled=false],['恢复继承',w=>delete w.gyEntryScope]]){
     button(controls,title,()=>{
      if(!chosen.size){note.textContent='请先勾选条目';return}
      chosen.forEach(apply);openBooks.add(id);commit();
     });
    }
   };
  }
  const entries=Array.from(box.querySelectorAll('.gl-entry'));
  entries.forEach((el,i)=>{
   const w=list[i],id=w.gyBook?.id;
   if(id){
    let section=sections.get(id);
    if(!section){
     section=document.createElement('details');section.className='gl-volume';
     el.before(section);sections.set(id,section);
     const members=books.get(id);
     node(section,'summary',w.gyBook.name+' · '+members.length+' 条');
     section.open=openBooks.has(id)||!!query;
     section.ontoggle=()=>{if(section.isConnected&&!query)section.open?openBooks.add(id):openBooks.delete(id)};
     const label=node(section,'label','整本启用','gl-switch');
     const tick=node(label,'input');tick.type='checkbox';tick.checked=w.gyBook.enabled!==false;
     tick.onchange=()=>{
      for(const item of members)item.gyBook={...item.gyBook,enabled:tick.checked};
      openBooks.add(id);commit();
     };
     range(section,w,true);targets(section,members,true);
     visible.set(id,[]);manage(section,id);
    }
    visible.get(id).push({el,w});
   }
   range(el,w,false);targets(el,[w],false);
   const moving=node(el,'details',null,'gl-range');
   node(moving,'summary','所属世界书 · '+(w.gyBook?.name||'独立条目'));
   moving.ontoggle=()=>{
    if(!moving.open||moving.dataset.ready)return;
    moving.dataset.ready='1';
    const select=node(moving,'select');select.setAttribute('aria-label','所属世界书');
    select.add(new Option('独立条目',''));
    const ids=[...books.keys()];
    ids.forEach((key,i)=>select.add(new Option(books.get(key)[0].gyBook.name,String(i))));
    select.add(new Option('新建世界书','new'));
    select.value=id?String(ids.indexOf(id)):'';
    const name=node(moving,'input');name.placeholder='世界书名称';name.maxLength=80;name.hidden=true;
    select.onchange=()=>name.hidden=select.value!=='new';
    button(moving,'保存归属',()=>{
     if(select.value==='new'){
      if(!name.value.trim()){name.focus();return}
      w.gyBook={id:uidGen('book'),name:name.value.trim(),enabled:false};
     }else if(select.value===''){
      if(w.gyBook&&!w.gyEntryScope&&w.gyBook.scope)w.gyEntryScope=w.gyBook.scope;
      if(w.gyBook?.enabled===false)w.enabled=false;
      delete w.gyBook;
     }else w.gyBook={...books.get(ids[Number(select.value)])[0].gyBook};
     if(w.gyBook)openBooks.add(w.gyBook.id);
     commit();
    });
   };
  });
  for(const [id,rows] of visible){
   const sort=books.get(id)[0].gyBook.sort;
   if(sort==='title')rows.sort((a,b)=>String(a.w.title).localeCompare(String(b.w.title),'zh'));
   if(sort==='priority')rows.sort((a,b)=>(b.w.priority||0)-(a.w.priority||0));
   if(sort==='enabled')rows.sort((a,b)=>Number(a.w.enabled===false)-Number(b.w.enabled===false));
   for(const {el} of rows)sections.get(id).append(el);
  }
 }

 function mount(){const view=$('view-worldbook');if(!view||view.dataset.gyLibrary)return;view.dataset.gyLibrary='1';view.classList.add('gy-library');const head=view.querySelector('.header-title'),bar=$('wbCategoryBar'),scroll=view.querySelector('.wb-scroll-area'),dock=view.querySelector('.wb-edit-form-dock');
  head.innerHTML='<button type="button" class="gy-unified-back back-btn" aria-label="返回" onclick="goBackToPreviousView()">'+icons.back+'</button><h1>世界书</h1><button class="gl-text" id="glAdd">'+icons.plus+'新增</button><button class="gl-primary" id="glImport">'+icons.upload+'导入</button>';
  const intro=document.createElement('div');intro.className='gl-intro';intro.innerHTML='<span>背景、人物与规则，都收在这里。</span><small id="glCount"></small>';
  const toolbar=document.createElement('div');toolbar.className='gl-tools';toolbar.innerHTML='<label class="gl-search">'+icons.search+'<input type="search" id="glSearch" placeholder="搜索标题、关键词或内容" aria-label="搜索世界书"></label>';toolbar.append(bar);scroll.querySelector(':scope > .form-hint')?.remove();scroll.prepend(intro,toolbar);
  view.querySelector('.wb-form-resize-handle')?.remove();const workspace=document.createElement('div');workspace.className='gl-workspace';view.insertBefore(workspace,scroll);workspace.append(scroll,dock);dock.classList.add('gl-editor');
  const importButton=$('glImport');importButton.id='btnWbImport';const existingTitle=$('wbFormTitle'),oldTop=existingTitle.parentElement;const editorHead=document.createElement('div');editorHead.className='gl-editor-head';editorHead.append(existingTitle,$('wbFileInput'));const close=document.createElement('button');close.type='button';close.className='gl-icon';close.setAttribute('aria-label','返回世界书列表');close.innerHTML=icons.back;close.onclick=()=>view.classList.remove('gl-editing');editorHead.prepend(close);oldTop.replaceWith(editorHead);
  const content=$('newWbContent'),title=$('newWbTitle');for(const [node,label]of [[title,'标题'],[content,'内容']]){const l=document.createElement('label');l.className='gl-field-label';l.htmlFor=node.id;l.textContent=label;node.before(l);}
  const advanced=document.createElement('details');advanced.className='gl-advanced';advanced.innerHTML='<summary>触发条件与高级选项</summary>';const first=content.nextElementSibling;const actions=$('saveWbBtn').parentElement;let node=first;while(node&&node!==actions){const next=node.nextElementSibling;advanced.append(node);node=next;}dock.insertBefore(advanced,actions);actions.classList.add('gl-editor-actions');
  $('glSearch').oninput=e=>{query=e.target.value;gyWorldbookRender()};$('glAdd').onclick=()=>{cancelEditWb();view.classList.add('gl-editing');title.focus()};importButton.onclick=()=>openFilePickerForApp('wbFileInput');
  for(const key of ['editWorldbook','saveWorldbook','cancelEditWb']){const fn=window[key];window[key]=function(...args){const result=fn.apply(this,args);if(key==='editWorldbook')view.classList.add('gl-editing');if(key==='cancelEditWb')view.classList.remove('gl-editing');if(key==='saveWorldbook'&&!$('editWbId').value&&!$('newWbTitle').value)view.classList.remove('gl-editing');return result;};}
  window.renderWorldbookCategoryBar=window.gyWorldbookRender;gyWorldbookRender();
 }
 window.gyWorldbookRender=function(){const box=$('worldbookContainer');if(!box)return;const groups=$('wbCategoryBar');if(groups){groups.replaceChildren();const tags=[['全部',null],...worldbookCategories.map(x=>[x,x]),['未分类','__uncategorized__']];for(const [n,k]of tags){const b=document.createElement('button');b.className='gl-category';b.textContent=n;b.setAttribute('aria-selected',String(activeWbCategoryFilter===k));b.onclick=()=>filterWorldbookByCategory(k);groups.append(b);}const manage=document.createElement('button');manage.className='gl-text';manage.textContent='管理分类';manage.onclick=openWbCategoryManagerModal;groups.append(manage);}
  let list=worldbooks.filter(w=>(!activeWbCategoryFilter||(activeWbCategoryFilter==='__uncategorized__'?!(w.category||'').trim():w.category===activeWbCategoryFilter))&&[w.gyBook?.name,w.title,w.content,w.keywords].join(' ').toLowerCase().includes(query.toLowerCase()));list.sort((a,b)=>(+b.isGlobal-+a.isGlobal)||((b.weight??50)-(a.weight??50)));if($('glCount'))$('glCount').textContent=list.length+' / '+worldbooks.length+' 条设定';
  box.innerHTML=list.length?list.map(w=>'<article class="gl-entry"><div class="gl-entry-head"><div><h2>'+esc(w.title)+'</h2><span>'+esc(w.category||'未分类')+' · 权重 '+(w.weight??50)+'</span></div><button type="button" class="gl-icon" data-edit="'+esc(w.id)+'" aria-label="编辑 '+esc(w.title)+'">'+icons.edit+'</button><button type="button" class="gl-icon" data-delete="'+esc(w.id)+'" aria-label="删除 '+esc(w.title)+'">'+icons.close+'</button></div><p>'+esc(w.content)+'</p><div class="gl-entry-foot"><small>'+esc(w.keywords?'关键词 · '+w.keywords:'无条件生效')+(w.group?' · 分组 '+esc(w.group):'')+(w.recursive?' · 递归触发':'')+'</small><label class="gl-switch">全局生效<input type="checkbox" data-global="'+esc(w.id)+'" '+(w.isGlobal?'checked':'')+'></label></div></article>').join(''):'<div class="gl-empty">'+(query?'没有找到相关设定。':'还没有世界书，新增一条设定，或导入已有文件。')+'</div>';
  box.querySelectorAll('[data-edit],[data-delete]').forEach(b=>b.onclick=()=>{const id=worldbooks.find(w=>String(w.id)===String(b.dataset.edit||b.dataset.delete))?.id;if(id==null)return;b.dataset.edit?editWorldbook(id):deleteWorldbook(id);});box.querySelectorAll('[data-global]').forEach(b=>b.onchange=()=>{const id=worldbooks.find(w=>String(w.id)===b.dataset.global)?.id;if(id!=null)toggleWorldbookGlobal(id);});
  window.gyRenderBookTemplates?.(box,list);
  attachBookControls(box,list);
 };
 function cleanChrome(root){root.querySelectorAll('h2,h3,h4,label,button,.gyp-title,.group-tag,.form-hint').forEach(e=>{if(e.matches('label')&&e.querySelector('input,textarea'))return;for(const n of e.childNodes){if(n.nodeType!==3)continue;const value=n.textContent.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'');if(value!==n.textContent)n.textContent=value;}});}
 function imports(){document.querySelectorAll('.modal-overlay,.gy-aspage,.gy-blue-panel,dialog,#gyMultiCardModal,#gyCardSplitModal').forEach(root=>{if(!/import/i.test(root.id)&&!['chatTxtModal','gyMultiCardModal','gyCardSplitModal'].includes(root.id)||root.closest('.gys-root'))return;root.classList.add('gy-import-flow');const name=root.querySelector('h2,h3,.gyp-title');if(name&&!name.textContent.trim())name.textContent='导入内容确认';cleanChrome(root);
  const box=root.querySelector(':scope > .modal-box,.gyp-box')||root;const confirmName=root.id==='wbImportPreviewModal'?'confirmWbImportAll()':root.id==='presetImportPreviewModal'?'confirmPresetImportAll()':'';const actions=confirmName&&root.querySelector('button[onclick="'+confirmName+'"]')?.parentElement;if(actions){actions.classList.add('gi-actions');if(root.classList.contains('gy-aspage')&&actions.parentElement!==root)root.append(actions);}

  root.querySelectorAll('#presetImportPreviewList > div').forEach(e=>e.classList.add('gi-entry'));
  if(root.id==='wbImportPreviewModal'){const heading=root.querySelector('h2,.gyp-title');if(heading)heading.textContent='导入世界书';const hint=root.querySelector('.form-hint');if(hint)hint.textContent='核对标题、内容和适用范围，确认后再存入世界书。';}
  if(root.id==='presetImportPreviewModal'){const heading=root.querySelector('h2,.gyp-title');if(heading)heading.textContent='导入预设';}
 });if($('view-worldbook'))cleanChrome($('view-worldbook'));if($('wbCategoryManagerModal'))cleanChrome($('wbCategoryManagerModal'));document.querySelectorAll('.gy-dress-page,.gy-appearance-page').forEach(root=>{const sh=root.shadowRoot;if(sh&&!sh.getElementById('gyFlatStyle')){const st=document.createElement('style');st.id='gyFlatStyle';st.textContent='dialog,.phone,.section,.footer,.heading,button,input,select,textarea{box-shadow:none!important}';sh.append(st);}});document.querySelectorAll('#view-plugins,#view-presets,#setPanel-data').forEach(root=>{root.classList.add('gy-import-library');cleanChrome(root);});
 }
 let queued=false;const update=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;mount();imports()})};new MutationObserver(ms=>{if(ms.some(m=>[...m.addedNodes].some(n=>n.nodeType===1)))update()}).observe(document.body,{subtree:true,childList:true});update();
})();
