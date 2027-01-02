// 五页共用。在用户输入后才读条目，不建立常驻正文索引。
(()=>{
    'use strict';
    const $=s=>document.querySelector(s);
    function* matches(q){
        const hit=(...parts)=>parts.some(x=>String(x??'').toLowerCase().includes(q));
        for(const item of gyWorkshopPlans.items){
            if(item?.data && hit(item.name)) yield ['workshop','方案',item.name,item];
        }
        for(const preset of aiPresets){
            if(hit(preset.name)) yield ['presets','预设',preset.name,preset];
            for(const entry of preset.prompts||[]){
                if(hit(entry.name,entry.content)) yield ['presets','条目',preset.name+' · '+(entry.name||'未命名'),preset,entry];
            }
        }
        for(const w of worldbooks){
            if(hit(w.title,w.category,w.keywords,w.content)) yield ['worldbook','世界书',w.title,w];
        }
        for(const r of regexScripts){
            if(hit(r.name,r.find,r.replace)) yield ['workshopRegex','正则',r.name,r];
        }
        for(const p of plugins){
            if(hit(p.name,p.description)) yield ['plugins','扩展',p.name,p];
        }
        for(const entry of gyBuiltinsPreset.searchEntries()){
            if(hit(entry.title,entry.body)) yield ['preview','内置预览',entry.title,entry];
        }
    }

    function reveal(row){
        if(!row?.isConnected) return;
        row.scrollIntoView({block:'center',inline:'nearest'});
        if(!row.matches('input')) row.tabIndex=-1;
        row.focus({preventScroll:true});
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
            row.animate?.([{backgroundColor:'#5ab3ec45'},{}],{duration:1800});
    }
    function locate(from,[view,,,item,entry]){
        if(view==='workshopRegex'){
            const list=$('#regexScriptsList'), i=regexScripts.indexOf(item);
            if(i>=Math.max(24,Number(list.dataset.visibleRows)||0)){
                list.dataset.visibleRows=String(Math.ceil((i+1)/24)*24);
                if(from===view) renderRegexScriptsList();
            }
        }
        if(from!==view) switchMainView(view);
        let row;
        if(view==='workshop'){
            const box=$('.gw-plans');
            const show=()=>reveal([...box.querySelectorAll('.gw-plan')].find(el=>el.dataset.planId===String(item.id)));
            if(!box.open){
                box.addEventListener('toggle',show,{once:true});
                box.open=true;
            }else show();
            return;
        }
        if(view==='presets'){
            if(!aiPresets.includes(item)) return;
            if(getCurrentEditingPreset()!==item) selectPresetTab(item.id);
            if(entry)$('#presetPromptList')?.gyRevealPrompt?.(item.prompts.indexOf(entry));
            row=entry?$('#presetPromptList [data-idx="'+item.prompts.indexOf(entry)+'"]'):$('#presetDetailName');
        }else if(view==='worldbook'){
            const find=()=>[...document.querySelectorAll('#worldbookContainer [data-edit]')]
                .find(el=>el.dataset.edit===String(item.id))?.closest('.gl-entry');
            row=find();
            if(!row && $('#glSearch')){
                activeWbCategoryFilter=null;
                $('#glSearch').value='';
                $('#glSearch').dispatchEvent(new Event('input'));
                row=find();
            }
            const volume=row?.closest('.gl-volume');if(volume)volume.open=true;
        }else if(view==='workshopRegex'){
            row=$('#regexScriptsList [data-script-index="'+regexScripts.indexOf(item)+'"]');
        }else if(view==='plugins'){
            row=document.querySelectorAll('#pluginsList .wb-card')[plugins.indexOf(item)];
        }
        requestAnimationFrame(()=>reveal(row));
    }

    // 最近编辑仅存引用。沿用搜索定位，避免在每次保存时遍历或复制正文。
    const sources={
        presets:()=>[aiPresets,'预设'],worldbook:()=>[worldbooks,'世界书'],
        workshopRegex:()=>[regexScripts,'正则'],plugins:()=>[plugins,'扩展'],
        workshop:()=>[gyWorkshopPlans.items,'方案']
    };
    const valid=id=>typeof id==='number'||(typeof id==='string'&&!!id);
    function recent(store){
        return Array.isArray(store.recent)?store.recent.filter(ref=>Array.isArray(ref)&&ref.length===3
            &&Object.hasOwn(sources,ref[0])&&valid(ref[1])&&(ref[2]===null||valid(ref[2]))).slice(0,8):[];
    }
    function mark(view,item,entry,store=gyWorkshopPlans){
        if(!valid(item?.id)||entry&&!valid(entry.id)) return store;
        const id=String(item.id), sub=entry?String(entry.id):null;
        store.recent=[[view,id,sub],...recent(store).filter(([v,i,s])=>v!==view||i!==id||s!==sub)].slice(0,8);
        return store;
    }
    function resolve([view,id,sub]){
        const [rows,kind]=sources[view]();
        const item=rows.find(x=>x&&String(x.id)===id);
        if(!item) return;
        if(sub===null) return [view,kind,item.title||item.name,item];
        const entry=item.prompts?.find(x=>String(x.id)===sub);
        if(entry) return [view,'条目',item.name+' · '+(entry.name||'未命名'),item,entry];
    }
    function link(parent,title,action){
        const b=document.createElement('button');
        b.type='button';
        b.className='gw-origin';
        b.textContent=title;
        b.onclick=action;
        parent.append(b);
    }
    function showRecent(parent){
        const d=document.createElement('details');
        d.className='gw-recent';
        d.innerHTML='<summary>最近编辑</summary><div></div>';
        parent.append(d);
        const list=d.lastElementChild;
        function draw(){
            list.replaceChildren();
            for(const ref of recent(gyWorkshopPlans)){
                const hit=resolve(ref);
                if(!hit) continue;
                link(list,hit[1]+' · '+(hit[2]||'未命名'),()=>{
                    const target=resolve(ref);
                    if(target) locate('workshop',target);
                    else draw();
                });
            }
            if(!list.childElementCount){
                const empty=document.createElement('small');
                empty.textContent='手动编辑方案、预设、世界书、正则或扩展后，可从这里回到最近 8 项。';
                list.append(empty);
            }else link(list,'清空最近记录',()=>{
                delete gyWorkshopPlans.recent;
                saveAllData();
                draw();
            });
        }
        d.ontoggle=()=>{if(d.open) draw()};
    }
    window.gyWorkshopEdits={mark,showRecent,locate,link};

    // 只识别明确出现的成对标记。不编译用户正则，不运行宏或世界书触发器。
    const skipTag=/^(?:html|head|title|body|div|span|p|pre|code|style|script|table|td|th|tr|tbody|thead|ul|ol|li|section|article|header|footer|main|aside|h[1-6]|b|i|u|em|strong|a|details|summary|button|label|textarea|select|option|form|svg|iframe|canvas|video|audio|blockquote|small|font|center|think|thinking|reasoning|analysis)$/i;
    function markers(value,script){
        const raw=String(value||'');
        const text=script?raw.replace(/\\([<>[\]\/])/g,'$1'):raw;
        const open=new Set(), pairs=new Set();
        for(const m of text.matchAll(/<(\/?)([\p{L}_][\p{L}\d_.:-]{0,62})>|\[(\/?)([\p{L}_][\p{L}\d_.:-]{0,62})\]/gu)){
            const name=m[2]||m[4];
            if(m[2] && skipTag.test(name)) continue;
            const end=m[1]||m[3]||m[4]&&name.endsWith('_END');
            const tag=!end?m[0]:m[3]||m[1]?m[0].replace('/',''):m[0].replace(/_END\]$/,'_START]');
            if(!end) open.add(tag);
            else if(open.has(tag)) pairs.add(tag);
        }
        return pairs;
    }
    window.gyWorkshopCheckTags=function(parent,scope){
        const scene=scope.scene==='novel'?'story':scope.scene;
        const pending=[], needed=new Set();
        for(const s of regexScripts){
            if(s.enabled===false||!gyRegexPresetOn(s)||s.target==='user_input'||!s.isRegex) continue;
            const tags=markers(s.find,true);
            if(!tags.size) continue;
            const off=!!s.gyIssue || !!gyRegexSkip(s,'') || (scene&&!gyRegexInScene(s,scene)) || (scene && (s.displayOnly||s.promptOnly) &&
                !(s.displayOnly&&gyWorkshopSurface.on(scene,'regex')) &&
                !(s.promptOnly&&gyWorkshopSurface.on(scene,'historyRegex')));
            pending.push({script:s,tags,off});
            if(!off) for(const tag of tags) needed.add(tag.toLowerCase());
        }
        if(!pending.length) return;
        const positions=new Map(scope.groups.flatMap(g=>g.items.map(it=>[it.key,it])));
        const primary=getActivePresetObj();
        const exact=new Map(), folded=new Map();
        function record(row,preset){
            const key=(preset?'preset.':'wb.')+(row.position||'after_persona');
            const pos=positions.get(key);
            for(const tag of markers(row.content)){
                const lower=tag.toLowerCase();
                if(!needed.has(lower)) continue;
                const reason=preset&&preset!==primary?'来自其他预设':
                    row.enabled===false?'来源条目已关闭':pos&&!pos.enabled?'注入位置「'+pos.label+'」已关闭':'';
                const hit=preset?['presets','条目',row.name||preset.name,preset,row]:
                    ['worldbook','世界书',row.title,row];
                const match={reason,hit};
                for(const [map,k] of [[exact,tag],[folded,lower]]){
                    const prev=map.get(k);
                    if(!prev||prev.reason&&!reason) map.set(k,match);
                }
            }
        }
        if(needed.size){
            for(const row of primary?.prompts||[]) record(row,primary);
            for(const w of worldbooks) record(w);
            for(const preset of aiPresets) if(preset!==primary) for(const row of preset.prompts||[]) record(row,preset);
        }
        const notes=[];
        let checked=0;
        for(const {script,tags,off} of pending){
            if(off){
                notes.push({script,detail:'此场景已关闭'+(script.displayOnly?'显示':'历史提示词')+'正则'});
                continue;
            }
            const map=String(script.flags||'').includes('i')?folded:exact;
            for(const tag of tags){
                checked++;
                const src=map.get(map===folded?tag.toLowerCase():tag);
                if(!src||src.reason) notes.push({script,detail:tag+' · '+(src?.reason||'未找到成对标记的来源'),hit:src?.hit});
            }
        }
        const box=document.createElement('section');
        box.className='gw-tags';
        const title=document.createElement('p');
        title.textContent='正则标签 · 已核对 '+checked+' 处，'+notes.length+' 项待核对';
        box.append(title);
        parent.append(box);
        let index=0;
        function page(){
            for(const {script,detail,hit} of notes.slice(index,index+6)){
                const row=document.createElement('div');
                row.textContent=detail;
                box.append(row);
                link(row,'正则 · '+(script.name||'未命名'),()=>locate('workshop',['workshopRegex','','',script]));
                if(hit) link(row,hit[1]+' · '+(hit[2]||'未命名'),()=>locate('workshop',hit));
                index++;
            }
            if(index<notes.length) link(box,'查看更多提示',e=>{e.currentTarget.remove();page()});
        }
        const hint=document.createElement('small');
        hint.textContent='仅核对预设与世界书中明确成对的标签。角色卡、动态宏、条件触发和模型实际输出需另行确认。';
        box.append(hint);
        page();
    };
    window.gyWorkshopTools=function(view){
        const bar=document.createElement('div');
        bar.className='gw-tools';
        bar.innerHTML='<div><input type="search" aria-label="跨页查找" placeholder="跨页查找名称或正文" autocomplete="off"><button type="button" aria-expanded="false">导入导出</button></div><section hidden></section><section hidden aria-label="查找结果"></section>';
        const input=bar.querySelector('input'), toggle=bar.querySelector('button');
        const [,menu,results]=bar.children;
        function button(parent,name,run){
            const b=document.createElement('button');
            b.type='button';
            b.textContent=name;
            b.onclick=run;
            parent.append(b);
            return b;
        }
        function menuOpen(open){
            menu.hidden=!open;
            toggle.setAttribute('aria-expanded',String(open));
            results.hidden=open||!input.value.trim();
        }
        toggle.onclick=()=>menuOpen(menu.hidden);
        for(const [name,id,target] of [['预设','presetImportInput','presets'],['世界书','wbFileInput','worldbook'],['插件','pluginImportInput','plugins']]){
            button(menu,'导入'+name,()=>{
                clear();
                // 在对应的编辑页预览与确认，导入后沿用原列表刷新逻辑。
                if(view!==target) switchMainView(target);
                openFilePickerForApp(id);
            });
        }
        button(menu,'分模块备份与恢复',()=>gyModExportOpen(true));
        const hint=document.createElement('small');
        hint.textContent='确认导入预设会启用它并同步采样参数。备份默认勾选世界书、正则、预设及方案。插件请在扩展页单独导出。';
        menu.append(hint);

        let timer;
        function clear(){
            clearTimeout(timer);
            input.value='';
            results.replaceChildren();
            menuOpen(false);
        }
        function search(){
            clearTimeout(timer);
            if(!bar.isConnected) return;
            const q=input.value.trim().toLowerCase();
            results.replaceChildren();
            if(!q) return;
            const it=matches(q);
            let next=it.next();
            function page(){
                const start=results.childElementCount;
                for(let n=0;n<18&&!next.done;n++,next=it.next()){
                    const hit=next.value;
                    const [target,kind,name,item]=hit;
                    const title=kind+' · '+(name||'未命名');
                    if(target==='preview'){
                        const d=document.createElement('details');
                        const label=document.createElement('summary');
                        label.textContent=title;
                        const body=document.createElement('p');
                        body.textContent=item.body;
                        d.append(label,body);
                        results.append(d);
                    }else{
                        button(results,title,()=>{clear();locate(view,hit)}).dataset.view=target;
                    }
                }
                if(!next.done){
                    const more=button(results,'更多结果',()=>{more.remove();page()});
                }
                if(start) results.children[start]?.focus();
            }
            if(next.done) results.textContent='没有找到相关条目';
            else page();
        }
        input.oninput=()=>{
            clearTimeout(timer);
            results.replaceChildren();
            menuOpen(false);
            if(!results.hidden) timer=setTimeout(search,150);
        };
        bar.onkeydown=e=>{
            if(e.key==='Escape'){clear();input.focus()}
            if(e.target===input && e.key==='Enter' && !e.isComposing){
                e.preventDefault();
                menuOpen(false);
                search();
                results.querySelector('button,summary')?.click();
            }
        };
        return bar;
    };
})();
