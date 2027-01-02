// 商城只保留对原规则的引用。每次打开重新读取，删除来源规则无需清理第二份目录。
(()=>{
    'use strict';
    const samples={
        '状态栏':'<status>时间：17:20\n地点：沿江书店\n心情：期待</status>',
        '小剧场':'<theater>关店前，店主把最后一本旧诗集留在了窗台。</theater>',
        '思考展示':'<think>不知道书店那只猫今天还在不在。</think>',
        'HTML 美化':'雨停了，沿江的书店还亮着灯。'
    };
    // 内置款只参与商城展示与用户选定的显示场景，不写入用户的正则库。
    const originals=[
        ['status','状态栏','青瓷','此刻','#eff7f4','#29594e','#80b6a0'],
        ['theater','小剧场','晚场','幕间','#fff6ec','#714131','#ce9263'],
        ['think','思考展示','远山','随想','#f3f2fa','#4c496d','#a39ac6']
    ].map(([tag,gyCategory,name,label,paper,ink,line])=>({
        id:'guyu:visual:'+tag,name:gyCategory+' · '+name,gyCategory,displayOnly:true,isRegex:true,enabled:false,target:'ai_output',
        find:'/<'+tag+'>([\\s\\S]*?)<\\/'+tag+'>/gi',
        replace:`<article style="padding:18px;background:${paper};color:${ink};border-radius:14px;border-top:3px solid ${line};font-family:serif"><header style="letter-spacing:.24em;font-weight:bold">${label}</header><div style="border-top:1px solid ${line};margin-top:10px;padding-top:10px;white-space:pre-wrap;line-height:1.85">$1</div></article>`
    }));
    function visualRules(rows){
        return rows.map(gyNoteRule).filter(s=>s&&s.displayOnly&&s.replace?.trim()&&(s.gyImported||s.gyPresetSource!=null||s.gyOriginal?.findRegex)&&(
            Object.hasOwn(samples,gyRegexCategory(s))||/<[a-z][\w-]*(?:\s|>)/i.test(s.replace||'')
        ));
    }
    function items(){return visualRules(regexScripts).concat(originals)}
    function example(s){
        const category=gyRegexCategory(s);
        const tag=String(s.find||'').match(/<([\w\u4e00-\u9fa5-]{1,50})>/)?.[1];
        const text=samples[category]||samples['HTML 美化'];
        if(/(?:p|\[p\])laning\b/i.test(s.find))return '<planing>\n'+text.replace(/<[^>]+>/g,'')+'\n</planing>';
        if(s.target==='note')return text.replace(/<[^>]+>/g,'');
        if(tag)return '<'+tag+'>'+text.replace(/<[^>]+>/g,'')+'</'+tag+'>';
        if(/^[\w\u4e00-\u9fa5 -]{1,80}$/.test(s.find))return s.find;
        return text;
    }
    // 只记录已选规则与场景，不改原脚本、预设、历史和生成开关。
    const worn=()=>Array.isArray(gyWorkshopPlans.visualWear)?gyWorkshopPlans.visualWear:[];
    const selected=(s,scene)=>worn().length>0&&(s.gyImported||s.gyPresetSource!=null||s.gyOriginal?.findRegex||originals.includes(s))&&s.displayOnly&&s.isRegex&&
        worn().some(x=>x.id===s.id&&x.scenes?.includes(scene))&&
        gyRegexInScene(s,scene)&&gyWorkshopSurface.on(scene,'html');
    function decorate(text,scene,charId,depth,source='ai_output',protect){
        if(!text||!worn().some(x=>x.scenes?.includes(scene))||/<(?:script|style|html)\b/i.test(text))return text;
        const hits=[];
        let total=0;
        for(const s of withOriginals(regexScripts)){
            if(hits.length>=12||total>=250000)break;
            if(originals.includes(s)&&source!=='ai_output')continue;
            if(!selected(s,scene)||!gyRegexMatchesSource(s,source)||!regexScriptMatchesChar(s,charId))continue;
            if((s.minDepth??0)>(depth??0)||(s.maxDepth!=null&&depth>s.maxDepth))continue;
            const matches=[];
            applyRegexScriptList(text,[s],matches);
            for(const m of matches){
                if(hits.length>=12||total>=250000)break;
                if(total+m.html.length>250000||!m.html.trim()||hits.some(h=>h.start<m.end&&m.start<h.end))continue;
                // 不在属性、原有页面代码或脚本中插入预览框。
                const before=text.slice(0,m.start);
                if(before.lastIndexOf('<')>before.lastIndexOf('>'))continue;
                total+=m.html.length;hits.push(m);
            }
        }
        for(const hit of hits.sort((a,b)=>b.start-a.start)){
            const holder=document.createElement('div');
            gyVisualPreview.staticCard(holder,hit.html);
            holder.firstChild.loading='lazy';
            holder.firstChild.className='gy-dress-static';
            text=text.slice(0,hit.start)+protect(holder.innerHTML)+text.slice(hit.end);
        }
        return text;
    }
    let saving=false;
    async function store(key,next){
        if(saving)throw Error('正在保存，请稍后重试');
        saving=true;
        const plans=gyWorkshopPlans,old=plans[key];
        plans[key]=next;
        try{if(await saveAllData({immediate:true})===false)throw Error('保存失败，请重试')}
        catch(e){if(plans[key]===next)plans[key]=old;throw e}
        finally{saving=false}
    }
    function valid(s){
        return s&&s.target!=='note'&&(originals.includes(s)||regexScripts.includes(s))&&s.displayOnly&&s.isRegex&&(!s.gyIssue||gyRegexNested(s.gyIssue))&&(gyRegexInWorker(s)||!gyRegexSkip(s,''));
    }
    async function setWear(s,scenes){
        const next=worn().filter(x=>x.id!==s.id);
        if(scenes.length){
            if(!valid(s))throw Error('请检查原规则的用途和开关');
            next.push({id:s.id,scenes});
        }
        await store('visualWear',next);
    }
    function open(root){
        const list=items(),dialog=root.closest('dialog');
        root.innerHTML=`<style>
        .gy-visual{display:grid;gap:12px;min-width:0;overflow-wrap:anywhere}
        .gy-visual :is(select,textarea){box-sizing:border-box;width:100%;min-width:0;border:1px solid var(--line);border-radius:12px;padding:10px;color:inherit;background:transparent;font:inherit}
        .gy-visual :is(p,pre){white-space:pre-wrap;margin:0;font:inherit;line-height:1.65}
        .gy-visual small{font-size:12px;color:var(--muted);line-height:1.65}
        .gy-visual [data-output]{border-radius:14px;padding:12px;background:#f2f8fc;color:#234357;min-width:0}
        .gy-visual [data-output] iframe{display:block}
        .gy-visual .chip-row{flex-wrap:wrap}
        </style><div class="gy-visual"><small>本地试看 · 只用下方样例，不读取聊天内容，不运行脚本或加载外部资源。</small>
        <details data-sources><summary>按导入预设查看</summary><div class="chip-row"></div><small data-source-note role="status"></small></details>
        <select aria-label="选择演绎装扮"></select>
        <div class="chip-row"><button class="chip" data-star>收藏</button><button class="chip" data-filter>只看收藏</button></div>
        <small data-info></small>
        <div class="chip-row"><button class="chip on" data-view="card">静态排版</button><button class="chip" data-view="plain">纯文字</button><button class="chip" data-view="raw">对照原文</button></div>
        <div data-output aria-live="polite"></div>
        <label>试看样例<textarea rows="3" maxlength="12000"></textarea></label>
        <div class="chip-row"><button class="chip" data-reset>恢复样例</button><button class="chip on" data-run>重新预览</button></div>
        <details data-wear><summary>应用范围</summary>
        <small>以静态卡片显示。保留原预设、角色和深度限制，遵循场景的显示正则与 HTML 开关。不改变历史回传或生成设置。多款同时匹配同一段时按正则列表顺序取第一款。</small>
        <div data-choices style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0"></div>
        <div class="chip-row"><button class="chip on" data-put>应用此款</button><button class="chip" data-remove>取消此款</button></div>
        <small data-result role="status"></small></details>
        <details data-mix><summary>混搭试穿与方案</summary>
        <small>在上方勾选场景，再加入试穿。同款再次加入会更新范围。下方分款展示样例，正式显示仍受来源和场景开关限制。应用整套会替换当前演绎装扮。</small>
        <div class="chip-row"><button class="chip" data-add>加入试穿</button><button class="chip" data-back>恢复当前搭配</button></div>
        <div data-draft></div>
        <div class="chip-row"><button class="chip on" data-try>试看整套</button><button class="chip" data-apply>应用整套</button></div>
        <div data-sample></div>
        <input data-title aria-label="方案名" maxlength="32" placeholder="给这套搭配起名" style="box-sizing:border-box;width:100%;padding:8px">
        <button class="chip" data-save>另存方案</button><div data-sets></div></details>
        <small data-note role="status"></small></div>`;
        const box=root.querySelector('.gy-visual');
        const select=box.querySelector('select'),input=box.querySelector('textarea'),info=box.querySelector('[data-info]');
        const output=box.querySelector('[data-output]');
        const presets=new Map(aiPresets.map(p=>[String(p.id),p.name]));
        list.forEach((s,i)=>select.add(new Option(originals.includes(s)?s.name+' / 谷雨原创':gyRegexCategory(s)+' · '+s.name+' / '+(presets.get(String(s.gyPresetSource))||'导入正则'),i)));
        let mode='card',controller;
        const current=()=>list[select.selectedIndex];
        const get=k=>box.querySelector('[data-'+k+']');
        const favorites=()=>Array.isArray(gyWorkshopPlans.visualFavorites)?gyWorkshopPlans.visualFavorites:[];
        const sets=()=>Array.isArray(gyWorkshopPlans.visualSets)?gyWorkshopPlans.visualSets:[];
        const byId=new Map(list.map(s=>[s.id,s]));
        const note=t=>get('note').textContent=t;
        let filtered=false,draft=worn().slice(),trial;
        function stars(){
            const ids=new Set(favorites());
            if(!list.some(s=>ids.has(s.id)))filtered=false;
            for(const o of select.options)o.hidden=filtered&&!ids.has(list[o.index].id);
            get('filter').textContent=filtered?'查看全部':'只看收藏';
            get('star').textContent=ids.has(current().id)?'取消收藏':'收藏';
            if(select.selectedOptions[0].hidden){
                select.selectedIndex=list.findIndex(s=>ids.has(s.id));
                reset();
            }
        }
        // 保留完整选项索引，按来源跳到对应款式，不改变启用、收藏或穿戴状态。
        const sources=get('sources');
        sources.hidden=!aiPresets.length;
        const sourceRow=sources.querySelector('div');
        for(const preset of aiPresets){
            const matches=list.filter(s=>s.gyPresetSource!=null&&String(s.gyPresetSource)===String(preset.id));
            const btn=document.createElement('button');
            btn.type='button';btn.className='chip';
            const name=preset.name||'未命名预设';
            const original=!matches.length&&typeof preset.gySourceJSON==='string'&&preset.gySourceJSON;
            btn.textContent=name+' · '+(original?'查看保留原件':matches.length);
            btn.onclick=()=>{
                const msg=get('source-note');
                msg.replaceChildren();
                const paper=()=>{
                    const holder=document.createElement('div');
                    msg.append(holder);
                    window.gyNotePaper(holder,name,samples['思考展示'].replace(/<[^>]+>/g,''),preset);
                };
                // 仅在用户点选保留原件时读取。临时样式不加入正则库、搭配或收藏。
                if(!matches.length&&original){
                    try{
                        const rows=visualRules(parsePresetRegexScripts(JSON.parse(original)));
                        if(!rows.length){msg.textContent='没有可用装扮。听雨笺将使用以下样式，下方选择器仍保留之前的款式。';paper();return}
                        for(const rule of rows){
                            const s={...rule,enabled:false,previewOnly:true};
                            select.add(new Option(s.name+' / '+name+'（原件试看）',list.length));
                            list.push(s);matches.push(s);
                        }
                    }catch{msg.textContent='无法读取保留原件，下方仍是之前的款式。';return}
                }
                if(!matches.length){
                    msg.textContent=regexScripts.some(s=>String(s.gyPresetSource)===String(preset.id))?
                        '已收录配套规则，但未识别到装扮。下方仍是之前的款式。':
                        '未收录这套预设的配套正则。纯文字提示词没有可展示的装扮，请检查导入时是否勾选收录正则。下方仍是之前的款式。';
                    return;
                }
                const choose=s=>{filtered=false;select.selectedIndex=list.indexOf(s);reset()};
                for(const s of matches){
                    const part=document.createElement('button');
                    part.type='button';part.className='chip';part.textContent=s.name||gyRegexCategory(s);
                    part.onclick=()=>choose(s);msg.append(part);
                }
                const preferred=s=>!s.gyIssue&&!s.gyNoteStyleOff&&(s.enabled!==false||
                    (s.gyOriginal&&![true,'true'].includes(s.gyOriginal.disabled)&&s.gyOriginal.enabled!==false));
                const noteStyle=matches.find(s=>preferred(s)&&gyRegexCategory(s)==='思考展示');
                if(!noteStyle)paper();
                choose(noteStyle||matches.find(preferred)||matches[0]);
            };
            sourceRow.append(btn);
        }
        get('star').onclick=async()=>{
            const id=current().id,ids=new Set(favorites());
            if(ids.has(id))ids.delete(id);else ids.add(id);
            try{await store('visualFavorites',[...ids]);note('');stars()}catch(e){note(e.message)}
        };
        get('filter').onclick=()=>{
            if(!list.some(s=>favorites().includes(s.id)))return note('还没有收藏可用的款式。');
            filtered=!filtered;note('');stars();
        };
        const usable=x=>valid(byId.get(x.id))&&Array.isArray(x.scenes)&&x.scenes.length&&
            x.scenes.every(k=>Object.hasOwn(gyWorkshopSurface.scenes,k)&&gyRegexInScene(byId.get(x.id),k));
        function row(parent,title,label,action){
            const line=document.createElement('p'),btn=document.createElement('button');
            btn.className='chip';btn.textContent=label;btn.onclick=action;
            line.append(title+' ',btn);parent.append(line);return line;
        }
        function draw(){
            trial?.abort();get('sample').replaceChildren();
            get('draft').textContent=draft.length?'':'还没选款式';
            for(const x of draft){
                const s=byId.get(x.id);
                const text=usable(x)?s.name+' · '+x.scenes.map(k=>gyWorkshopSurface.scenes[k]).join('、'):
                    (s?.name||x.name||'原款式')+' · 来源或场景不可用，请移除或重选';
                row(get('draft'),text,'移除',()=>{draft=draft.filter(y=>y!==x);draw()});
            }
            get('try').disabled=get('save').disabled=!draft.length||!draft.every(usable);
            get('apply').disabled=draft.length?!draft.every(usable):!worn().length;
            get('apply').textContent=draft.length?'应用整套':'取消全部演绎装扮';
            get('sets').replaceChildren();
            for(const plan of sets()){
                if(!Array.isArray(plan?.parts))continue;
                const line=row(get('sets'),plan.name+(plan.parts.every(usable)?'':'（缺少来源或场景）'),'载入试穿',()=>{
                    draft=plan.parts.slice();draw();note('已载入，尚未应用。');
                });
                const del=document.createElement('button');del.className='chip';del.textContent='删除';
                del.onclick=async()=>{
                    if(del.textContent==='删除'){del.textContent='确认删除';return}
                    try{await store('visualSets',sets().filter(v=>v!==plan));draw();note('方案已删除，当前装扮不变。')}catch(e){note(e.message)}
                };
                line.append(del);
            }
        }
        get('add').onclick=()=>{
            const s=current(),scenes=[...get('choices').querySelectorAll('input:checked')].map(x=>x.value);
            if(!valid(s)||!scenes.length)return note('请选择可显示的款式，并在应用范围勾选场景。');
            draft=draft.filter(x=>x.id!==s.id).concat({id:s.id,scenes,name:s.name});draw();note('已加入试穿，尚未应用。');
        };
        get('back').onclick=()=>{draft=worn().slice();draw();note('已恢复当前搭配。')};
        get('try').onclick=async()=>{
            trial?.abort();trial=new AbortController();
            const {signal}=trial,out=get('sample');out.replaceChildren();
            for(const x of draft){
                const s=byId.get(x.id),text=example(s),card=document.createElement('div');
                out.append(s.name,card);
                try{
                    const result=await gyVisualPreview.previewRules(text,[s],signal);
                    if(signal.aborted)return;
                    if(result===text||!result)card.textContent='样例未匹配或被隐藏，可在上方单独调整样例。';
                    else gyVisualPreview.staticCard(card,result,{note:gyRegexCategory(s)==='思考展示'});
                }catch{if(signal.aborted)return;card.textContent='试排失败'}
            }
        };
        get('save').onclick=async()=>{
            const name=get('title').value.trim();
            if(!name||sets().some(v=>v?.name===name))return note('请填写未使用的方案名。');
            try{await store('visualSets',[...sets(),{name,parts:draft.slice()}]);draw();note('方案已保存，当前装扮不变。')}catch(e){note(e.message)}
        };
        get('apply').onclick=async()=>{
            if(!draft.every(usable))return draw();
            try{await store('visualWear',draft.slice());range();draw();note('搭配已更新，重新打开内容时生效。')}catch(e){note(e.message)}
        };
        get('mix').ontoggle=()=>{if(!get('mix').open)trial?.abort()};
        draw();
        function range(){
            const s=current(),active=worn().find(x=>x.id===s.id);
            const choices=get('choices');
            choices.replaceChildren();
            for(const [key,label] of Object.entries(gyWorkshopSurface.scenes)){
                if(!gyRegexInScene(s,key))continue;
                const line=document.createElement('label'),input=document.createElement('input');
                input.type='checkbox';input.value=key;input.checked=active?active.scenes.includes(key):key==='story';
                const category=gyRegexCategory(s);
                const reason=!gyWorkshopSurface.on(key,'regex')?'显示正则已关':
                    !gyWorkshopSurface.on(key,'html')?'HTML 已关':
                    category==='状态栏'&&!gyWorkshopSurface.on(key,'status')?'状态栏已关':
                    category==='小剧场'&&!gyWorkshopSurface.on(key,'theater')?'小剧场已关':'';
                line.append(input,label+(reason?'（'+reason+'）':''));choices.append(line);
            }
            get('wear').querySelector('summary').textContent=active?'应用范围 · 已选 '+active.scenes.length+' 项':'应用范围';
            const issue=s.target==='note'?'听雨笺专用样式，随来源预设展示，不应用于聊天正文。':(gyRegexInWorker(s)?'':s.gyIssue||gyRegexSkip(s,''))||(!s.displayOnly?'此规则仅用于历史回传。':
                !choices.children.length?'请先在正则设置中选择可用场景。':'');
            get('star').disabled=!!s.previewOnly;get('add').disabled=!!s.previewOnly||s.target==='note';
            get('put').disabled=!!issue||!!s.previewOnly;
            get('remove').disabled=!active;
            get('result').textContent=issue||(!gyRegexPresetOn(s)?'来源预设未启用，选好后将随来源生效。':
                s.enabled!==false?'已启用的规则在所选场景改为静态排版，取消后恢复原规则。':'');
        }
        async function wear(remove){
            const s=current(),keys=remove?[]:[...get('choices').querySelectorAll('input:checked')].map(x=>x.value);
            if(!remove&&!keys.length){get('result').textContent='请勾选应用场景。';return}
            select.disabled=get('put').disabled=get('remove').disabled=true;
            try{
                const previous=worn();
                await setWear(s,keys);
                if(draft.length===previous.length&&draft.every((x,i)=>x===previous[i])){
                    draft=worn().slice();draw();
                }
                range();
                get('result').textContent=(remove?'已取消，重新打开内容时恢复原显示。':'已保存，重新打开内容时生效。')+get('result').textContent;
            }catch(e){range();get('result').textContent=e.message}
            finally{select.disabled=false}
        }
        get('put').onclick=()=>wear(false);
        get('remove').onclick=()=>wear(true);
        async function show(){
            controller?.abort();controller=new AbortController();
            const {signal}=controller,s=current(),text=input.value;
            output.replaceChildren();
            const plain=t=>{const p=document.createElement('pre');p.textContent=t;output.append(p)};
            if(mode==='raw')return plain(text);
            const issue=gyRegexInWorker(s)?'':s.gyIssue||gyRegexSkip(s,text);
            if(issue)return plain('无法预览 · '+issue);
            output.textContent='正在试排…';
            try{
                const result=await gyVisualPreview.previewRules(text,[s],signal);
                if(signal.aborted)return;
                output.replaceChildren();
                if(result===text){
                    if(mode==='card'&&/<[a-z][\w-]*(?:\s|>)/i.test(s.replace||'')&&s.replace.length<=250000){
                        plain('样例未产生变化。以下仅为静态模板示意，字段用占位文字展示。可修改下方样例验证实际匹配。');
                        const template=s.replace.replace(/\$(?:([0-9]{1,2})|<([\w一-龥]+)>|&)/g,(_,n,key)=>'示例'+(n||key||'正文'));
                        return gyVisualPreview.staticCard(output,template,{note:gyRegexCategory(s)==='思考展示'});
                    }
                    return plain('样例未产生变化。可按原规则修改下方样例再试。');
                }
                if(!result)return plain('这条规则隐藏了样例内容。');
                if(mode==='card'&&/<[a-z]/i.test(result))gyVisualPreview.staticCard(output,result,{note:gyRegexCategory(s)==='思考展示'});
                else plain(stripHtmlKeepPlainText(result)||'没有可显示的文字。');
            }catch{if(!signal.aborted)output.textContent='试排未完成，请检查表达式或缩短样例。'}
        }
        function reset(){
            const s=current();
            stars();
            range();
            input.value=example(s);
            const scene=Array.isArray(s.gyScenes)?s.gyScenes.map(k=>gyWorkshopSurface.scenes[k]).filter(Boolean).join('、')||'未选场景':'全部场景';
            info.textContent=[s.previewOnly?'原件仅供试看。未收录为配套正则，不能应用或收藏。':'',scene,originals.includes(s)?'只排版回复中已有的 '+s.find.split('>')[0].slice(1)+'> 内容，不开启生成':s.enabled===false?'规则已关闭':'规则已开启',s.gyFollowPreset?'跟随来源预设':'',
                s.charScope?.length?'限指定角色':'',s.promptOnly&&!s.displayOnly?'仅历史回传':'',
                /<script|\son\w+\s*=|https?:\/\//i.test(s.replace)?'含脚本或外部资源，静态效果可能不完整':''].filter(Boolean).join(' · ');
            show();
        }
        select.onchange=reset;
        box.querySelector('[data-reset]').onclick=reset;
        box.querySelector('[data-run]').onclick=show;
        for(const b of box.querySelectorAll('[data-view]'))b.onclick=()=>{
            mode=b.dataset.view;
            for(const el of box.querySelectorAll('[data-view]'))el.classList.toggle('on',el===b);
            show();
        };
        dialog?.addEventListener('close',()=>{controller?.abort();trial?.abort();root.replaceChildren()},{once:true});
        reset();
    }
    const withOriginals=list=>worn().some(x=>originals.some(s=>s.id===x.id))?list.concat(originals):list;
    window.gyDressVisual={open,items,selected,decorate,withOriginals};
})();
