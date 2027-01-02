// 工坊创作人格只借用用户指定的文本。职责和场景随方案保存，不新增角色或启动另一次生成。
(()=>{
    'use strict';
    const jobs=['主笔','导演','人物','世界','连续性','文学','展示'];
    const scenes=['小说','续写','角色小剧场','私聊','群聊','发推文','评论区','日记','信件'];
    const labels={发推文:'贴文',评论区:'评论',角色小剧场:'小剧场'};
    const identity=r=>JSON.stringify([r.source,r.entry]);
    const on=()=>gyWorkshopPlans.voices?.enabled===true;
    function read(raw=gyWorkshopPlans.voices){
        const seen=new Set(),refs=[];
        for(const r of Array.isArray(raw?.refs)?raw.refs:[]){
            if(!r || !(r.source===null||typeof r.source==='string') || typeof r.entry!=='string' || seen.has(identity(r))) continue;
            seen.add(identity(r));
            refs.push({source:r.source,entry:r.entry,job:jobs.includes(r.job)?r.job:jobs[0],on:r.on!==false});
        }
        return {enabled:raw?.enabled===true,divide:raw?.divide===true,
            scenes:Array.isArray(raw?.scenes)?scenes.filter(s=>raw.scenes.includes(s)):['小说','续写'],refs};
    }
    function candidate(row){
        return !row.isMarker && !!String(row.content||'').trim() &&
            /创作人格|叙事人格|写作人格|作者人格|人格设定|叙事者|创作者|主笔|导演|narrator|author persona|writer persona/i.test(row.name||'');
    }
    function locate(ref){
        const builtin=ref.source===null;
        const sources=builtin?[]:aiPresets.filter(p=>String(p.id)===ref.source);
        const source=builtin?{name:'谷雨内置',prompts:gyBuiltinsPreset.creators()}:sources.length===1?sources[0]:null;
        const list=(source?.prompts||[]).filter(p=>String(p.id)===ref.entry);
        if(!source||list.length!==1) return {name:source?.name||'自定义预设',problem:'来源缺失或标识重复，请移除后重新选择'};
        const row=list[0],text=String(row.content||'').trim();
        const problem=row.enabled===false?'来源条目已关闭':!text?'来源条目为空':
            /\{\{|<%/.test(text)?'包含动态宏，暂不引用。请选择纯文本条目':'';
        return {name:(source.name||'未命名预设')+' · '+(row.name||'未命名条目'),text,problem,
            gyEntryScope:row.gyEntryScope,primary:!builtin&&getActivePresetObj()===source};
    }
    function missing(raw){
        const data=read(raw??null);
        return data.enabled && data.refs.some(r=>r.on&&!locate(r).text)?'创作人格引用缺失或为空，请检查来源。':'';
    }
    function sceneFor(call){
        const {f,d=''}=call;
        if(/翻译|资料|摘要|总结|修复|格式坏了|提取|读完|挑谁|画给你|决定谁/.test(d)) return '';
        if(f==='聊天'){
            const sc=window.gyInjectScene?.();
            return sc==='group'||sc==='groupTalk'||/自然群聊|群里接着聊|进群打招呼/.test(d)?'群聊':'私聊';
        }
        return scenes.includes(f)?f:'';
    }
    function attach(messages,call,trial){
        const config=read(trial?trial.plan.voices??null:undefined);
        const scene=trial?.scene||sceneFor(call);
        if(!config.enabled || !config.scenes.includes(scene))return messages;
        const key=(!trial&&window.gyInjectScene?.())||({私聊:'chat',群聊:'group',小说:'novel',续写:'novel',角色小剧场:'theater',发推文:'post',评论区:'comment',日记:'diary',信件:'letter'})[scene];
        const added=new Set(),lines=[];
        let assigned=false;
        for(const ref of config.refs){
            if(!ref.on) continue;
            const {text,problem,primary,gyEntryScope}=locate(ref);
            if(!gyBookInScene({gyEntryScope},key))continue;
            if(problem||added.has(text)) continue;
            added.add(text);
            // 主预设已有的内容就地标注职责。只改这次请求的副本，不复制原文或绕过位置开关。
            const pos=messages.findIndex(m=>m.role==='system' && typeof m.content==='string' && m.content.includes(text));
            if(pos!==-1){
                if(config.divide){
                    const old=messages[pos];
                    messages=messages.slice();
                    messages[pos]={...old,content:old.content.replace(text,()=> '〔'+ref.job+'〕'+text)};
                    assigned=true;
                }
                continue;
            }
            if(trial?ref.source!==null&&ref.source===trial.plan.source:primary) continue;
            lines.push((config.divide?'〔'+ref.job+'〕':'')+text);
        }
        if(!lines.length&&!assigned) return messages;
        const prefix='【创作人格 · '+(config.divide?'静默分工':'静默融合')+'】仅借鉴以下创作视角。遵循主预设的任务、角色身份、知情范围和输出格式。创作者不进入剧情，不输出幕后对话、分工说明或署名。\n'+lines.join('\n')+'\n\n';
        const first=messages[0];
        return first.role==='system'&&typeof first.content==='string'
            ?[{...first,content:prefix+first.content},...messages.slice(1)]
            :[{role:'system',content:prefix},...messages];
    }
    function render(parent){
        const data=read();
        function add(host,tag,text,cls){
            const el=document.createElement(tag);
            if(cls) el.className=cls;
            if(text) el.textContent=text;
            host.append(el);
            return el;
        }
        const panel=add(parent,'details','','gw-voices');
        const summary=add(panel,'summary','创作人格');
        const status=add(summary,'span');
        function update(){
            status.textContent=!data.enabled?'已关闭':data.refs.some(r=>r.on&&locate(r).problem)?'来源待检查':
                gyBuiltinsPreset.overview().source==='off'?'未启用主预设':
                !data.scenes.length?'未选场景':!data.refs.some(r=>r.on)?'未选条目':
                (data.divide?'静默分工':'静默融合')+' · '+data.scenes.length+' 个场景';
        }
        function save(){
            gyWorkshopPlans.voices=read(data);
            update();
            saveAllData();
            parent.querySelector('.gw-plans')?.dispatchEvent(new Event('gy-plan-change'));
        }
        function check(host,title,checked,set){
            const label=add(host,'label');
            const input=add(label,'input');
            input.type='checkbox';
            input.checked=checked;
            label.append(document.createTextNode(title));
            input.onchange=()=>{set(input.checked);save()};
            return input;
        }
        function select(host,name,values,current){
            const input=add(host,'select');
            input.setAttribute('aria-label',name);
            values.forEach(v=>input.add(new Option(v,v)));
            if(current!=null) input.value=current;
            return input;
        }
        function button(host,title,fn){
            const b=add(host,'button',title);
            b.type='button';
            b.onclick=fn;
            return b;
        }
        update();
        panel.addEventListener('toggle',function build(){
            if(!panel.open) return;
            panel.removeEventListener('toggle',build);
            const controls=add(panel,'div','','gw-voice-controls');
            check(controls,'启用引用',data.enabled,v=>data.enabled=v);
            const mode=select(controls,'协作方式',['静默融合','静默分工'],data.divide?'静默分工':'静默融合');
            mode.onchange=()=>{data.divide=mode.selectedIndex===1;save();draw()};
            add(panel,'p','只借用选中条目的文字，保留主预设、采样参数和回复格式。分工时给每位创作者指定职责，已有文字只标注一次。关闭后保留选择。');
            add(panel,'h4','适用场景');
            const scopes=add(panel,'div','','gw-voice-scenes');
            scenes.forEach(s=>check(scopes,labels[s]||s,data.scenes.includes(s),v=>{
                data.scenes=v?[...data.scenes,s]:data.scenes.filter(x=>x!==s);
            }));
            add(panel,'h4','引用来源');
            const presets=aiPresets.filter(p=>p.id!=null);
            const source=select(panel,'预设来源',['谷雨内置',...presets.map(p=>p.name||'未命名预设')]);
            const entry=select(panel,'人格条目',[]);
            const preview=add(panel,'p','','gw-voice-preview');
            const actions=add(panel,'div','','gw-plan-actions');
            const list=add(panel,'div');
            let choices=[];
            const include=button(actions,'加入引用',()=>{
                const ref=choices[entry.selectedIndex];
                if(!ref||data.refs.some(r=>identity(r)===identity(ref))) return;
                data.refs.push({...ref,on:true,job:jobs[0]});
                save();draw();
            });
            function describe(){
                const ref=choices[entry.selectedIndex];
                const row=ref&&locate(ref);
                const duplicate=ref && data.refs.some(r=>identity(r)===identity(ref));
                preview.textContent=!row?'没有可引用的文字条目。':row.problem||row.text;
                include.disabled=!row||!!row.problem||duplicate;
                include.textContent=duplicate?'已加入':'加入引用';
            }
            function populate(){
                const p=presets[source.selectedIndex-1];
                const rows=p?(p.prompts||[]).filter(r=>r.id!=null&&String(r.content||'').trim()):gyBuiltinsPreset.creators();
                entry.replaceChildren();
                choices=rows.map(r=>{
                    entry.add(new Option((candidate(r)?'候选 · ':'')+(r.name||'未命名条目')));
                    return {source:p?String(p.id):null,entry:String(r.id)};
                });
                const first=rows.findIndex(r=>candidate(r)&&r.enabled!==false);
                if(first>=0) entry.selectedIndex=first;
                describe();
            }
            source.onchange=populate;
            entry.onchange=describe;
            function draw(){
                list.replaceChildren();
                for(const ref of data.refs){
                    const row=locate(ref);
                    const section=add(list,'section','','gw-plan');
                    check(section,row.name,ref.on,v=>ref.on=v);
                    if(row.problem) add(section,'p',row.problem);
                    else if(row.primary) add(section,'p','此条由主预设管理，引用不会另加一份。');
                    const tools=add(section,'div','','gw-plan-actions');
                    if(data.divide){
                        const job=select(tools,'分工 · '+row.name,jobs,ref.job);
                        job.onchange=()=>{ref.job=job.value;save()};
                    }
                    button(tools,'移除',()=>{data.refs=data.refs.filter(x=>x!==ref);save();draw()});
                }
                describe();
            }
            populate();draw();
        });
    }
    window.gyWorkshopVoices={on,read,candidate,missing,attach,render,locate};
})();
