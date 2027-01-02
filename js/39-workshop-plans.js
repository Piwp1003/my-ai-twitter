// 方案是已有编辑器的一组选择。保存时不复制正文，切换时不调用带采样参数的 setActivePreset。
(()=>{
    'use strict';
    let busy=false;
    const clone=data=>JSON.parse(JSON.stringify(data));
    const validId=id=>typeof id==='number'||(typeof id==='string' && !!id);
    const fail=text=>{throw new Error(text)};
    function index(rows,label){
        const ids=new Map();
        for(const row of rows){
            if(!validId(row.id)||ids.has(String(row.id))) fail(label+'中有缺失或重复的标识，请先检查原条目。');
            ids.set(String(row.id),row);
        }
        return ids;
    }
    function flags(rows,label){
        return [...index(rows,label)].map(([id,row])=>[id,row.enabled!==false]);
    }
    function display(values){
        if(values){
            ({showStatusInChat,showStatusInPosts,showStatusInComments,showStatusInDiary,showNovelReasoning}=values);
            for(const [id,v] of Object.entries(values)){
                const input=document.getElementById(id);
                if(input?.type==='checkbox') input.checked=v;
            }
        }
        return {showStatusInChat,showStatusInPosts,showStatusInComments,showStatusInDiary,showNovelReasoning};
    }
    function readRange(scope){
        if(scope==null)return null;
        if(!['all','include','exclude'].includes(scope.mode)||!Array.isArray(scope.scenes)||
            scope.scenes.length>256||scope.scenes.some(k=>typeof k!=='string'||!k.trim()||k.length>100))
            fail('条目生效范围有误，请重新选择。');
        return {mode:scope.mode,scenes:[...new Set(scope.scenes)]};
    }
    function rangeOf(w){
        return [String(w.id),w.gyBook?.id??null,w.gyBook?.enabled!==false,readRange(w.gyBook?.scope),readRange(w.gyEntryScope)];
    }
    // 旧方案不覆盖范围。换书后需重新保存，避免套用另一整本的设置。
    function rangePreview(data){
        if(data.bookRanges===undefined)return worldbooks;
        const entries=new Map(),volumes=new Map(),rows=index(worldbooks,'世界书');
        if(!Array.isArray(data.bookRanges))fail('方案缺少有效的世界书范围。');
        for(const [id,book,on,scope,entry] of data.bookRanges){
            if(!rows.has(id)||entries.has(id)||typeof on!=='boolean'||(rows.get(id).gyBook?.id??null)!==book)
                fail('世界书条目归属已变化，请核对后重新保存方案。');
            entries.set(id,readRange(entry));
            if(book!=null){
                const settings={enabled:on,scope:readRange(scope)};
                if(volumes.has(book)&&JSON.stringify(volumes.get(book))!==JSON.stringify(settings))
                    fail('同一本书有冲突的开关或范围。');
                volumes.set(book,settings);
            }
        }
        return worldbooks.map(w=>{
            const id=String(w.id),group=volumes.get(w.gyBook?.id);
            if(!group&&!entries.has(id))return w;
            const copy={...w};
            if(group){
                copy.gyBook={...w.gyBook,...group};
                if(!group.scope)delete copy.gyBook.scope;
            }
            if(entries.has(id)){
                if(entries.get(id))copy.gyEntryScope=entries.get(id);
                else delete copy.gyEntryScope;
            }
            return copy;
        });
    }
    window.gyPlanBookPreview=rangePreview;
    function promptFlags(rows){
        return flags(rows,'预设条目').map(([id,on],i)=>[id,on,readRange(rows[i].gyEntryScope)]);
    }
    function capture(extraIds=[]){
        const active=getActivePresetObj();
        if(aiPresets.filter(p=>p.enabled).length>1) fail('同时启用了多套预设，请先在预设页确认主预设。');
        const source=active?String(active.id):null;
        const presets=index(aiPresets,'预设');
        const entries=[];
        // 回退时也要归还即将启用的那套预设原有的开关。
        for(const id of new Set([source,...extraIds])){
            if(id!=null) entries.push([id,promptFlags(presets.get(id).prompts||[])]);
        }
        return {source,entries,builtin:gyBuiltinsPreset.planSettings(),books:flags(worldbooks,'世界书'),
            bookRanges:worldbooks.map(rangeOf),
            bookTones:worldbooks.filter(w=>w.gyBuiltin).map(w=>[String(w.id),w.gyBuiltin,[-1,1].includes(w.gyTone)?w.gyTone:0]),
            regex:flags(regexScripts,'正则'),scope:gyInjectPlanSettings(),display:display(),
            voices:gyWorkshopVoices.read(),adapt:gyWorkshopAdapt.read(),surface:gyWorkshopSurface.read()};
    }
    function checkFlags(saved,rows,label,changes){
        if(!Array.isArray(saved)) fail('方案缺少'+label+'配置。');
        const map=index(rows,label);
        const seen=new Set();
        for(const [id,on] of saved){
            if(seen.has(id)||typeof on!=='boolean') fail(label+'配置有误。');
            const row=map.get(id);
            if(!row) fail('找不到原有的'+label+'（'+id+'）。请恢复来源，或另存当前设置。');
            seen.add(id);
            if((row.enabled!==false)!==on) changes.push([row,on]);
        }
    }
    function prepare(data){
        if(!data?.builtin || !data.scope || !Array.isArray(data.entries)
           || !Object.keys(display()).every(k=>typeof data.display?.[k]==='boolean')) fail('方案数据不完整。');
        const presets=index(aiPresets,'预设');
        const changes=[],promptRanges=[];
        if(data.source!==null && (!presets.has(data.source)||!data.entries.some(([id])=>id===data.source)))
            fail('主预设已移除，请先恢复原预设。');
        for(const [id,items] of data.entries){
            const preset=presets.get(id);
            if(!preset) fail('找不到原来的预设，请先恢复来源。');
            checkFlags(items,preset.prompts||[],'预设条目',changes);
            const rows=index(preset.prompts||[],'预设条目');
            for(const [key,,scope] of items){
                if(scope!==undefined)promptRanges.push([rows.get(key),readRange(scope)]);
            }
        }
        checkFlags(data.books,worldbooks,'世界书条目',changes);
        const ranges=rangePreview(data).map((copy,i)=>[worldbooks[i],copy]);
        const tones=[];
        if(data.bookTones!==undefined){
            const books=index(worldbooks,'世界书');
            if(!Array.isArray(data.bookTones)) fail('内置世界书调节项有误。');
            for(const [id,key,value] of data.bookTones){
                const row=books.get(id);
                if(!key||row?.gyBuiltin!==key||![-1,0,1].includes(value)) fail('请核对内置世界书来源和调节项。');
                tones.push([row,value]);
            }
        }
        checkFlags(data.regex,regexScripts,'正则脚本',changes);
        return async()=>{
            gyBuiltinsPreset.planSettings(data.builtin);
            const written=gyInjectPlanSettings(data.scope);
            for(const [id,p] of presets) if(!!p.enabled!==(id===data.source)) p.enabled=id===data.source;
            for(const [row,copy] of ranges){
                if(row===copy)continue;
                if(copy.gyBook)row.gyBook=copy.gyBook;
                if(copy.gyEntryScope)row.gyEntryScope=copy.gyEntryScope;
                else delete row.gyEntryScope;
            }
            for(const [row,scope] of promptRanges){
                if(scope)row.gyEntryScope=scope;
                else delete row.gyEntryScope;
            }
            for(const [row,on] of changes) row.enabled=on;
            for(const [row,value] of tones) row.gyTone=value;
            display(Object.fromEntries(Object.keys(display()).map(k=>[k,data.display[k]])));
            if(await written===false) fail('注入设置保存失败。');
        };
    }
    function sourceName(data){
        if(data.source===null) return data.builtin.enabled===false?'未启用预设':'谷雨内置';
        const p=aiPresets.find(p=>String(p.id)===data.source);
        return p?(p.name||'未命名预设'):'主预设已移除';
    }
    async function persist(next,apply=null,rollback=null){
        const previous=gyWorkshopPlans;
        try{
            if(apply) await apply();
            gyWorkshopPlans=next;
            if(await saveAllData({immediate:true})===false) fail('无法写入存档。');
        }catch(e){
            gyWorkshopPlans=previous;
            if(rollback) await rollback();
            throw e;
        }
    }
    async function change(plan,undo=false){
        const data=plan.data;
        const missing=gyWorkshopVoices.missing(data.voices);
        if(missing && !undo) fail(missing);
        prepare(data);
        const label=undo?'恢复切换前的设置':'切换到「'+plan.name+'」';
        if(!await appConfirm(label+'？\n主预设将使用「'+sourceName(data)+'」。会恢复已记录的条目开关、注入位置和显示设置，保留后来新增的条目。原文、采样参数和历史记录不变。'+
            (undo?'\n切换后的手动调整会被替换。':'\n可撤回最近一次切换。'),undo?'恢复':'切换')) return;
        const previous=capture(data.entries.map(([id])=>id));
        const next={...gyWorkshopPlans,voices:gyWorkshopVoices.read(data.voices??null),adapt:gyWorkshopAdapt.read(data.adapt??null),
            surface:gyWorkshopSurface.read(data.surface??null),active:plan.id,undo:undo?null:{id:gyWorkshopPlans.active,data:previous}};
        // 在弹窗关闭后按最新条目重新核对，防止覆盖已删除或已替换的来源。
        const apply=prepare(data);
        await persist(next,apply,()=>prepare(previous)());
    }
    async function edit(action,plan){
        const store=gyWorkshopPlans;
        if(action==='apply') return change(plan);
        if(action==='undo') return change(store.undo,true);
        if(action==='delete'){
            if(!await appConfirm('删除方案「'+plan.name+'」？当前设置和原条目都会保留。','删除')) return;
            return persist({...store,items:store.items.filter(x=>x!==plan),active:store.active===plan.id?null:store.active,
                undo:store.undo?.id===plan.id?{...store.undo,id:null}:store.undo});
        }
        if(action==='update'){
            if(!await appConfirm('用当前主预设、条目开关、注入位置和显示设置更新「'+plan.name+'」？','更新')) return;
            const data=capture();
            return persist(gyWorkshopEdits.mark('workshop',plan,null,{...store,active:plan.id,items:store.items.map(x=>x===plan?{...x,data}:x)}));
        }
        const rename=action==='rename', copy=action==='copy';
        const name=(await appPrompt(rename?'修改方案名':copy?'复制已保存的方案':'另存当前配置为方案',
            rename?plan.name:copy?plan.name+' 副本':''))?.trim();
        if(!name) return;
        if(name.length>60) fail('方案名请控制在 60 个字符以内。');
        if(store.items.some(x=>x.name===name&&(!rename||x!==plan))) fail('已有同名方案，请换个名字。');
        if(rename) return persist(gyWorkshopEdits.mark('workshop',plan,null,{...store,items:store.items.map(x=>x===plan?{...x,name}:x)}));
        const item={...(copy?clone(plan):{}),id:uidGen('plan'),name,data:copy?clone(plan.data):capture()};
        return persist(gyWorkshopEdits.mark('workshop',item,null,{...store,active:copy?store.active:item.id,items:[...store.items,item]}));
    }
    // 分享包与个人备份分开。两端均从允许的字段重新构建，永不展开外部对象。
    const types={prompt:'预设条目',book:'全局世界书',regex:'全局正则',world:'非全局设定',card:'角色文字卡',voice:'创作人格'};
    function packageText(v,max=200000){
        if(v==null)return '';
        if(typeof v!=='string'||v.length>max)fail('文本格式或长度不符合方案包要求。');
        return v;
    }
    function piece(type,x,groups=new Map()){
        if(!Object.hasOwn(types,type)||!x||typeof x!=='object')fail('无法识别的条目。');
        const role=v=>['user','assistant'].includes(v)?v:'system';
        const num=(v,d=0)=>Number.isSafeInteger(v)?v:d;
        const name=packageText(type==='book'||type==='world'?x.title:x.name,200)||types[type];
        if(type==='card'){
            const persona=packageText(x.persona);
            if(!persona.trim())fail('角色文字卡缺少人设。');
            return {name,persona,firstMessage:packageText(x.firstMessage)};
        }
        const enabled=x.enabled!==false;
        if(type==='voice'){
            const content=packageText(x.content).trim();
            if(!content||/\{\{|<%/.test(content))fail('创作人格仅支持非空的纯文本。');
            const {refs,scenes,divide}=gyWorkshopVoices.read({scenes:x.scenes,divide:x.divide,
                refs:[{source:null,entry:'copy',job:x.job,on:x.on}]});
            return {name,content,enabled,divide,scenes,gyEntryScope:readRange(x.gyEntryScope),job:refs[0].job,on:refs[0].on};
        }
        if(type==='regex'){
            if(!x.find)fail('缺少正则查找内容。');
            // 原始扩展仅在本机保存。分享时只传运行所需的白名单字段。
            const issue=['未支持的来源位置','深度范围颠倒','正则格式错误'].includes(x.gyIssue)?x.gyIssue:'';
            return {name,enabled:enabled&&!issue&&!x.gyFollowPreset,find:packageText(x.find),replace:packageText(x.replace),isRegex:!!x.isRegex,
                ...(x.displayOnly||x.promptOnly?gyRegexOptions(x):{}),
                ...(x.gyImported===true?{gyImported:true,gyIssue:issue,flags:packageText(x.flags,12)}:{}),
                target:['ai_output','user_input','unsupported'].includes(x.target)?x.target:'both',displayOnly:!!x.displayOnly,promptOnly:!!x.promptOnly,
                minDepth:num(x.minDepth,null),maxDepth:num(x.maxDepth,null)};
        }
        const content=packageText(x.content);
        const position=['before_persona','after_persona','before_example','after_example','before_an','after_an','end','at_depth'].includes(x.position)?x.position:'after_persona';
        if(type==='prompt')return {name,enabled,content,gyEntryScope:readRange(x.gyEntryScope),...(x.gyGroup?{gyGroup:packageText(x.gyGroup,60).trim()}:{}),role:role(x.role),position,injectionDepth:num(x.injectionDepth)};
        const metadata={};
        if(x.gyEntryScope!=null)metadata.gyEntryScope=readRange(x.gyEntryScope);
        if(x.gyBook!=null){
            const b=x.gyBook;
            if(!validId(b.id)||(b.enabled!==undefined&&typeof b.enabled!=='boolean'))fail('书籍信息无效。');
            const group={name:packageText(b.name,200).trim()||'导入世界书',enabled:b.enabled!==false,scope:readRange(b.scope)};
            if(!groups.has(b.id))groups.set(b.id,{id:'volume-'+(groups.size+1),group});
            const saved=groups.get(b.id);
            if(JSON.stringify(saved.group)!==JSON.stringify(group))fail('同一本书的设置不一致。');
            metadata.gyBook={...group,id:saved.id};
        }
        return {...metadata,title:name,enabled,content,position,isGlobal:type==='book',keywords:packageText(x.keywords),
            secondaryKeywords:packageText(x.secondaryKeywords),secondaryLogic:packageText(x.secondaryLogic,30)||'and_any',
            weight:num(x.weight,50),priority:num(x.priority),recursive:!!x.recursive,depth:num(x.depth),depthRole:role(x.depthRole),
            stickyTurns:num(x.stickyTurns),cooldownTurns:num(x.cooldownTurns),delayTurns:num(x.delayTurns),probability:num(x.probability,100)};
    }
    // 单书与方案包共用字段白名单，不复制角色绑定、原条目 ID 或私有状态。
    window.gyPortableBookEntry=function(x){
        const entry=piece(x.isGlobal?'book':'world',x);
        delete entry.gyBook;
        return {...entry,category:packageText(x.category),group:packageText(x.group)};
    };
    window.gyReadBookRange=readRange;
    function settings(x){
        const show={},scope={};
        for(const k of Object.keys(display()))if(typeof x.display?.[k]==='boolean')show[k]=x.display[k];
        const {scenes,groups}=gyInjectScope();
        const keys=groups.flatMap(g=>g.items.map(it=>it.key));
        for(const scene of ['',...scenes.map(s=>s.k)]){
            const pairs=keys.filter(k=>typeof x.scope?.[scene]?.[k]==='boolean').map(k=>[k,x.scope[scene][k]]);
            if(pairs.length)scope[scene]=Object.fromEntries(pairs);
        }
        return {display:show,scope,surface:gyWorkshopSurface.read(x.surface??null),adapt:x.adapt?gyWorkshopAdapt.read(x.adapt):null};
    }
    function portable(raw){
        if(raw?.format!=='guyu-plan'||raw.version!==1||!Array.isArray(raw.parts)||raw.parts.length>500)
            fail('请选择谷雨方案包 v1，最多 500 条。个人备份请使用分模块恢复。');
        const groups=new Map();
        const result={format:'guyu-plan',version:1,name:packageText(raw.name,60).trim()||'分享方案',
            author:packageText(raw.author,80),description:packageText(raw.description,1000),model:packageText(raw.model,80),
            settings:raw.settings?settings(raw.settings):null,
            parts:raw.parts.map(x=>({type:x.type,value:piece(x.type,x.value,groups)}))};
        const json=JSON.stringify(result);
        if(new Blob([json]).size>4194304)fail('请拆分为 4 MB 以内的方案包。');
        if(/(?:sk-[\w-]{16,}|AIza[\w-]{30,}|Bearer\s+[\w.-]{12,}|(?:api[_-]?key|access_token)\\?["']?\s*[:=]\s*\\?["']?[\w.-]{8,})/i.test(json))
            fail('所选文字疑似含有密钥，请清理后重试。');
        return result;
    }
    async function install(pack){
        const data=capture();
        const prompts=[],books=[],scripts=[],cards=[],voices=[];
        const names=new Set(gyWorkshopPlans.items.map(x=>x.name));
        let name=pack.name,i=1;
        while(names.has(name))name=pack.name.slice(0,48)+' · '+(++i);
        let id=Date.now();
        const volumes=new Map();
        const ids=new Set(worldbooks.map(w=>String(w.id)));
        for(const {type,value} of pack.parts){
            if(type==='prompt')prompts.push({...value,id:uidGen('pp')});
            if(type==='card')cards.push(value);
            if(type==='voice')voices.push(value);
            if(type==='book'||type==='world'){
                while(ids.has(String(id)))id++;
                books.push({...value,id:id++,enabled:false});
                const w=books.at(-1);
                if(w.gyBook){
                    const key=w.gyBook.id;
                    if(!volumes.has(key))volumes.set(key,uidGen('book'));
                    w.gyBook={...w.gyBook,id:volumes.get(key)};
                }
                data.bookRanges.push(rangeOf(w));
                data.books.push([String(books.at(-1).id),value.enabled]);
            }
            if(type==='regex'){
                const key=uidGen('rx');
                scripts.push({...value,id:key,enabled:false});
                data.regex.push([key,value.enabled]);
            }
        }
        const presets=[];
        if(prompts.length){
            data.source=uidGen('preset');
            data.entries=[[data.source,promptFlags(prompts)]];
            presets.push({id:data.source,name,prompts,enabled:false});
            data.voices=gyWorkshopVoices.read(null);
        }
        if(voices.length){
            const source=uidGen('preset'),copies=[],refs=[];
            for(const v of voices){
                const row=prompts.find(p=>p.enabled&&p.content.trim()===v.content&&JSON.stringify(p.gyEntryScope)===JSON.stringify(v.gyEntryScope));
                if(!row)copies.push({id:uidGen('pp'),name:v.name,content:v.content,gyEntryScope:v.gyEntryScope,enabled:true,position:'after_persona',role:'system'});
                refs.push({source:row?data.source:source,entry:(row||copies.at(-1)).id,job:v.job,on:v.on});
            }
            if(copies.length)presets.push({id:source,name:name+' · 人格来源',prompts:copies,enabled:false});
            data.voices=gyWorkshopVoices.read({...voices[0],refs});
        }
        if(pack.settings){
            Object.assign(data.display,pack.settings.display);
            data.surface=pack.settings.surface;
            data.scope=pack.settings.scope;
            if(pack.settings.adapt)data.adapt=pack.settings.adapt;
        }
        const plan={id:uidGen('plan'),name,data,author:pack.author,description:pack.description,model:pack.model,cards};
        const batches=[[aiPresets,presets],[worldbooks,books],[regexScripts,scripts]];
        await persist({...gyWorkshopPlans,items:[...gyWorkshopPlans.items,plan]},()=>{
            for(const [rows,added] of batches)rows.push(...added);
            prepare(data);
        },()=>{
            for(const [rows,added] of batches)for(const item of added){
                const at=rows.indexOf(item);if(at>=0)rows.splice(at,1);
            }
        });
    }

    window.gyRenderWorkshopPlans=function(parent){
        const box=document.createElement('details');
        box.className='gw-plans';
        const store=gyWorkshopPlans;
        const items=store.items.filter(x=>x&&typeof x.name==='string'&&x.data);
        const active=items.find(x=>x.id===store.active);
        function add(host,tag,text,cls){
            const el=document.createElement(tag);
            if(cls) el.className=cls;
            el.textContent=text;
            host.append(el);
            return el;
        }
        function action(host,text,key,item){
            const btn=add(host,'button',text);
            btn.type='button';
            btn.dataset.action=key;
            btn.onclick=async()=>{
                if(busy) return;
                busy=true;
                try{
                    await edit(key,item);
                    if(!box.isConnected) return;
                    window.gyWorkshopRender('workshop');
                    const panel=parent.querySelector('.gw-plans');
                    panel.open=true;
                    panel.querySelector('summary').focus({preventScroll:true});
                }catch(e){await gyInPageDialog({message:e.message||'操作未完成，请检查方案来源。'})}
                finally{busy=false}
            };
        }
        const summary=add(box,'summary','演绎方案');
        const status=add(summary,'span','');
        function refreshStatus(){
            let label=active?active.name:'当前配置 · 未另存';
            if(active){
                try{if(JSON.stringify(capture())!==JSON.stringify({...active.data,voices:gyWorkshopVoices.read(active.data.voices??null),adapt:gyWorkshopAdapt.read(active.data.adapt??null),surface:gyWorkshopSurface.read(active.data.surface??null)})) label+=' · 已调整'}
                catch(_){label+=' · 待检查'}
            }
            status.textContent=label;
        }
        refreshStatus();
        box.addEventListener('gy-plan-change',refreshStatus);
        add(box,'p','保存主预设、创作人格引用、模型适配选择、本轮检查、预设条目、世界书与正则开关、注入位置及各场景的显示和历史设置。原文随来源更新，采样参数、插件和模型用词表独立保留。');
        const tools=add(box,'div','','gw-plan-actions');
        action(tools,'另存当前','new');
        const trial=add(tools,'button','隔离试演');
        trial.onclick=()=>gyOpenPlanTrial(()=>capture(),items,prepare);
        const packPanel=add(box,'div','','gw-package');
        packPanel.hidden=true;
        const favorites=Array.isArray(store.packages)?store.packages:[];
        async function savePackages(packages){
            if(busy||store!==gyWorkshopPlans)return;
            busy=true;
            try{
                await persist({...store,packages});
                window.gyWorkshopRender('workshop');
                parent.querySelector('.gw-plans').open=true;
            }catch(e){await gyInPageDialog({message:e.message})}
            finally{busy=false}
        }
        function preview(incoming,favorite=null){
            const importing=!!incoming;
            packPanel.replaceChildren();
            packPanel.hidden=false;
            packPanel.style.cssText='padding:12px;overflow-wrap:anywhere;border:1px solid #8884;border-radius:12px;margin-block:10px';
            const src=importing?null:capture();
            const fields={};
            add(packPanel,'strong',importing?'导入预览 · 谷雨 v1':'分享当前配置');
            for(const [key,title,max] of [['name','方案名',60],['author','作者',80],['model','推荐模型',80],['description','说明',1000]]){
                const field=add(packPanel,key==='description'?'textarea':'input','');
                field.placeholder=title;field.maxLength=max;field.dataset.field=key;
                field.setAttribute('aria-label',title);
                field.style.cssText='display:block;width:100%;box-sizing:border-box;margin:6px 0;padding:7px;border:1px solid #8885;border-radius:7px;background:transparent;color:inherit';
                field.value=incoming?.[key]??(key==='name'?'分享方案':'');
                field.readOnly=importing;
                fields[key]=field;
            }
            if(importing){
                add(packPanel,'p','仅新增副本，重名方案自动编号。未提供的设置沿用本机当前配置。导入后须手动切换。文件里的正则和 HTML 请先核对。');
                if(items.some(x=>x.name===incoming.name))add(packPanel,'small','已有同名方案');
            }else add(packPanel,'p','只导出勾选项。角色文字卡只带名字、人设和开场白。非全局设定不带角色绑定。请展开核对正文中的私人信息。');
            function check(host,label,on){
                const line=add(host,'label','');
                line.style.cssText='display:block;margin-block:8px';
                const input=add(line,'input','');input.type='checkbox';input.checked=on;
                line.append(' '+label);
                return input;
            }
            const cfg=(!importing||incoming.settings)?check(packPanel,'场景注入、模型适配开关及显示设置',true):null;
            const parts=incoming?.parts||[
                ...(getActivePresetObj()?.prompts||[]).map(value=>({type:'prompt',value})),
                ...worldbooks.filter(x=>x.isGlobal).map(value=>({type:'book',value})),
                ...regexScripts.filter(x=>!x.charScope?.length).map(value=>({type:'regex',value})),
                ...worldbooks.filter(x=>!x.isGlobal).map(value=>({type:'world',value})),
                ...myCharacters.filter(x=>!x.isGroup&&typeof x.persona==='string'&&x.persona.trim()).map(value=>({type:'card',value})),
                ...src.voices.refs.flatMap(ref=>{
                    const source=gyWorkshopVoices.locate(ref);
                    if(source.problem)return [];
                    const {enabled,divide,scenes}=src.voices;
                    return [{type:'voice',value:{name:source.name,content:source.text,gyEntryScope:source.gyEntryScope,job:ref.job,on:ref.on,enabled,divide,scenes}}];
                })
            ];
            const list=add(packPanel,'div','');
            list.style.cssText='max-height:36vh;overflow:auto';
            const existing={prompt:new Set(aiPresets.flatMap(x=>(x.prompts||[]).map(p=>p.name))),book:new Set(worldbooks.map(x=>x.title)),regex:new Set(regexScripts.map(x=>x.name))};
            existing.world=existing.book;
            existing.voice=existing.prompt;
            existing.card=new Set(myCharacters.map(x=>x.name));
            if(importing&&parts.some(p=>p.type==='card'||p.type==='world'))
                add(packPanel,'small','文字卡只随方案保存，可试演或下载。非全局设定需在世界书里自行绑定。');
            const picks=parts.map(({type,value})=>{
                const title=type==='book'||type==='world'?value.title:value.name;
                const text=type==='regex'?[value.find,value.replace].join('\n→ '):type==='card'?[value.persona,value.firstMessage].filter(Boolean).join('\n\n开场白 · '):String(value.content||'');
                const risk=type==='regex'||/<\/?[a-z]|\{\{/i.test(text);
                const extra=type==='voice'?' · '+value.job+' · '+value.scenes.join('、')+' · 含人格正文':'';
                const input=check(list,types[type]+' · '+(title||'未命名')+extra+(importing&&existing[type].has(title)?' · 同名':'')+(risk?' · 含正则、标记或宏':''),importing&&!risk&&!['world','card','voice'].includes(type));
                const detail=add(list,'details','');
                add(detail,'summary','查看原文 · '+text.length+' 字');
                detail.ontoggle=()=>{
                    if(detail.open&&!detail.querySelector('pre'))add(detail,'pre',text).style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:180px;overflow:auto';
                };
                return input;
            });
            const info=add(packPanel,'p','');
            const bar=add(packPanel,'div','','gw-plan-actions');
            const submit=add(bar,'button',importing?'另存方案':'导出方案包');
            if(importing&&!favorite){
                const keep=add(bar,'button','仅收藏整包');
                keep.onclick=async()=>{
                    if(favorites.some(f=>JSON.stringify(f.pack)===JSON.stringify(incoming))){
                        info.textContent='已收藏相同的方案包。';return;
                    }
                    await savePackages([...favorites,{id:uidGen('pack'),pack:incoming}]);
                };
            }
            if(favorite){
                const remove=add(bar,'button','移除收藏');
                remove.onclick=async()=>{
                    if(await appConfirm('移除这份收藏？已导入的方案会保留。','移除'))
                        await savePackages(favorites.filter(f=>f!==favorite));
                };
            }
            const cancel=add(bar,'button','关闭');
            cancel.onclick=()=>{packPanel.hidden=true;packPanel.replaceChildren()};
            const selected=()=>parts.filter((_,i)=>picks[i].checked);
            const size=incoming?Math.ceil(new Blob([JSON.stringify(incoming)]).size/1024):0;
            const count=()=>{
                const chosen=selected();
                info.textContent='已选 '+chosen.length+' / '+parts.length+' 条'+(incoming?' · 文件约 '+size+' KB':'');
                submit.disabled=!chosen.length&&!cfg?.checked;
            };
            packPanel.onchange=count;count();
            submit.onclick=async()=>{
                if(busy)return;
                busy=true;submit.disabled=true;
                try{
                    const pack=portable({format:'guyu-plan',version:1,...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value])),
                        settings:cfg?.checked?(incoming?.settings||src):null,parts:selected()});
                    if(!importing){
                        saveTextFileForApp('谷雨演绎方案.json',JSON.stringify(pack),'application/json');
                        return;
                    }
                    await install(pack);
                    window.gyWorkshopRender('workshop');
                    parent.querySelector('.gw-plans').open=true;
                }catch(e){info.textContent=e.message||'未能处理方案包。'}
                finally{busy=false;submit.disabled=false}
            };
        }
        if(favorites.length){
            const saved=add(tools,'button','收藏包 · '+favorites.length);
            saved.onclick=()=>{
                packPanel.hidden=false;packPanel.replaceChildren();
                add(packPanel,'p','收藏不会自动添加到预设、世界书或正则列表。');
                const bar=add(packPanel,'div','','gw-plan-actions');
                for(const f of favorites){
                    const open=add(bar,'button',f.pack?.name||'未命名');
                    open.onclick=()=>{
                        try{preview(portable(f.pack),f)}
                        catch(e){gyInPageDialog({message:e.message})}
                    };
                }
            };
        }
        const share=add(tools,'button','分享当前');
        share.onclick=()=>{try{preview(null)}catch(e){gyInPageDialog({message:e.message})}};
        const pick=add(tools,'input','');pick.type='file';pick.accept='.json';pick.hidden=true;pick.style.display='none';
        const load=add(tools,'button','导入方案包');
        load.onclick=()=>{pick.value='';pick.click()};
        pick.onchange=async()=>{
            const file=pick.files[0];if(!file||busy)return;
            try{
                if(file.size>4194304)fail('请选择 4 MB 以内的谷雨方案包。');
                const pack=portable(JSON.parse(await file.text()));
                if(box.isConnected)preview(pack);
            }catch(e){gyInPageDialog({message:e instanceof SyntaxError?'方案包不是有效的 JSON。':e.message})}
        };
        if(store.undo) action(tools,'撤回上次切换','undo');
        // 折叠的总览只读取当前方案，不逐套检查整个资料库。
        box.addEventListener('toggle',function fill(){
            if(!box.open) return;
            box.removeEventListener('toggle',fill);
            items.forEach(renderRow);
        });
        function renderRow(item){
            const row=add(box,'section','','gw-plan');
            row.dataset.planId=item.id;
            add(row,'strong',item.name);
            if(item.author||item.model||item.description)add(row,'p',[item.author,item.model,item.description].filter(Boolean).join(' · '));
            if(item===active) add(row,'small',' · 当前');
            let problem='';
            try{prepare(item.data)}catch(e){problem=e.message}
            if(!problem) problem=gyWorkshopVoices.missing(item.data.voices);
            add(row,'p',problem||sourceName(item.data));
            const bar=add(row,'div','','gw-plan-actions');
            if(Array.isArray(item.cards))for(const card of item.cards){
                const download=add(bar,'button','下载文字卡 · '+card.name);
                download.onclick=()=>{
                    const x=piece('card',card);
                    saveTextFileForApp('谷雨角色文字卡.json',JSON.stringify({spec:'chara_card_v2',spec_version:'2.0',
                        data:{name:x.name,description:x.persona,first_mes:x.firstMessage,personality:'',scenario:'',
                            mes_example:'',creator_notes:'',system_prompt:'',post_history_instructions:'',
                            alternate_greetings:[],tags:[],creator:'',character_version:'1',extensions:{}}}),'application/json');
                };
            }
            if(!problem) action(bar,'切换','apply',item);
            action(bar,'用当前更新','update',item);
            action(bar,'复制','copy',item);
            action(bar,'改名','rename',item);
            action(bar,'删除','delete',item);
        }
        parent.append(box);
    };
})();
