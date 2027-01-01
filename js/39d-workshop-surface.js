// 工坊只存原设置未覆盖的选项。读取按场景进行，不依赖当前打开的页面。
(()=>{
    'use strict';
    const scenes={chat:'私聊',group:'群聊',post:'贴文',comment:'评论',diary:'日记与信件',story:'小说与续写'};
    const common=['regex','html','note','theater'];
    const historyKeys=['history','historyStatus','historyRegex'];
    const hasHistory=scene=>['chat','group','story'].includes(scene);
    const controls={
        status:'显示状态栏',regex:'运行显示正则',html:'渲染 HTML 卡片',
        note:'显示已有的雨前入口',theater:'显示已标记的小剧场',
        append:'生成时追加预设小剧场',history:'把小剧场带入后续创作',historyStatus:'把状态栏带入后续创作',
        historyRegex:'对历史运行提示词正则'
    };
    const old={
        chat:['showStatusInChat',()=>showStatusInChat,v=>showStatusInChat=v],
        post:['showStatusInPosts',()=>showStatusInPosts,v=>showStatusInPosts=v],
        comment:['showStatusInComments',()=>showStatusInComments,v=>showStatusInComments=v],
        diary:['showStatusInDiary',()=>showStatusInDiary,v=>showStatusInDiary=v],
        note:['showNovelReasoning',()=>showNovelReasoning,v=>showNovelReasoning=v]
    };
    function legacy(scene,key){
        if(key==='status'&&scene!=='group') return old[scene];
        if(key==='note'&&scene==='story') return old.note;
    }
    function read(raw=gyWorkshopPlans.surface){
        const out={};
        for(const scene of Object.keys(scenes)){
            const keys=['status',...common];
            if(scene==='story') keys.push('append');
            if(hasHistory(scene)) keys.push(...historyKeys);
            for(const key of keys){
                const id=scene+'.'+key, v=raw?.[id];
                if(!legacy(scene,key) && typeof v==='boolean' && (!v||id==='group.status')) out[id]=v;
            }
        }
        return out;
    }
    function on(scene,key){
        if(!scene) return true;
        const stored=legacy(scene,key);
        if(stored) return stored[1]();
        const value=gyWorkshopPlans.surface?.[scene+'.'+key];
        if(typeof value==='boolean') return value;
        return scene==='group'&&key==='status'?showStatusInChat:true;
    }
    // 只处理有成对标识的番外，普通对白里的“剧场”不构成边界。
    const extras=/<(theater|theatre|小剧场|番外)(?:\s[^>]*)?>[\s\S]*?<\/\1\s*>|\[(THEATER|THEATRE)_START\][\s\S]*?\[\2_END\]/gi;
    const tags=/<([a-z_]*status[a-z_]*|[一-龥a-z]{0,10}状态栏?)(?:\s[^>]*)?>[\s\S]*?<\/\1\s*>|\[(STATUS|STATE)_START\][\s\S]*?\[\2_END\]/gi;
    const chips=/\[[A-Za-z][A-Za-z0-9_]{0,24}(?:\|[^\[\]\n]*){1,8}\]/g;
    function filter(text,scene,history=false,plan=null){
        const enabled=key=>{
            if(!plan)return on(scene,key);
            const stored=legacy(scene,key);
            if(stored)return plan.display[stored[0]]!==false;
            return plan.surface?.[scene+'.'+key]??(scene==='group'&&key==='status'?plan.display.showStatusInChat:true);
        };
        const theater=enabled(history?'history':'theater');
        const status=enabled(history?'historyStatus':'status');
        if(!text||!scene||(theater&&status)) return text;
        let out=String(text);
        if(!theater) out=out.replace(extras,'');
        if(!status) out=out.replace(tags,'').replace(chips,'');
        return out;
    }
    function history(text){return filter(String(text??''),'story',true)}
    // 先过滤再执行正则，避免正则去掉外层标签后把内容带回。只对角色正文处理附加段落。
    function chatText(m,scene,depth){
        const actor=m.sender!=='me' && m.sender!=='system';
        const clean=value=>actor?filter(value,scene,true):value;
        let text=clean(m.text);
        if(depth!=null && on(scene,'historyRegex') && typeof applyPromptOnlyRegex==='function'){
            text=clean(applyPromptOnlyRegex(text,depth,actor?m.sender:null));
        }
        return text;
    }
    function preview(text){
        return filter(String(text??''),'story').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<[^>]+>/g,'');
    }
    // 流式输出可能还没收到闭合标签。先保留前面的正文，整段到齐后再恢复后面的文字。
    function stream(text){
        let out=filter(text,'story');
        if(!on('story','theater')) out=out.split(/<(?:theater|theatre|番外|小剧场)(?:\s|>)|\[(?:THEATER|THEATRE)_START\]/i,1)[0];
        if(!on('story','status')) out=out.split(/<(?:[a-z_]*status[a-z_]*|[一-龥a-z]{0,10}状态栏?)(?:\s|>)|\[(?:STATUS|STATE)_START\]|\[[a-z][a-z0-9_]{0,24}\|/i,1)[0];
        if(!on('story','html')) out=out.replace(/<(script|style)\b[^>]*>[\s\S]*?(?:<\/\1>|$)/gi,'').replace(/<[^>]*(?:>|$)/g,'');
        return out;
    }
    function render(parent){
        const box=document.createElement('details');
        box.className='gw-surface';
        box.innerHTML='<summary>场景显示与历史</summary><select aria-label="配置显示场景"></select><section></section><small></small>';
        parent.append(box);
        const select=box.querySelector('select'), list=box.querySelector('section');
        for(const [k,name] of Object.entries(scenes)) select.add(new Option(name,k));
        function draw(){
            const scene=select.value;
            list.replaceChildren();
            function add(key,title){
                const row=document.createElement('label'),input=document.createElement('input');
                input.type='checkbox';
                input.name=key;
                input.checked=on(scene,key);
                row.append(input,title||controls[key]);
                list.append(row);
                input.onchange=()=>{
                    const stored=legacy(scene,key);
                    if(stored){
                        stored[2](input.checked);
                        const el=document.getElementById(stored[0]);
                        if(el) el.checked=input.checked;
                    }else{
                        gyWorkshopPlans.surface=read({...read(),[scene+'.'+key]:input.checked});
                    }
                    save();
                };
                return input;
            }
            function save(){
                saveAllData();
                parent.querySelector('.gw-plans')?.dispatchEvent(new Event('gy-plan-change'));
            }
            if(scene==='group'){
                const follow=add('follow','状态栏跟随私聊');
                follow.checked=read()['group.status']===undefined;
                follow.onchange=()=>{
                    const prefs=read();
                    if(follow.checked) delete prefs['group.status'];
                    else prefs['group.status']=showStatusInChat;
                    gyWorkshopPlans.surface=prefs;
                    save();
                    draw();
                };
                add('status').disabled=follow.checked;
            }else add('status');
            for(const key of common){
                const label=key==='note'&&scene==='story'?'小说与续写显示「雨前」':null;
                add(key,label);
            }
            if(hasHistory(scene)){
                const h=document.createElement('h4');
                h.textContent=scene==='story'?'生成与历史':'发给模型的聊天历史';
                list.append(h);
                if(scene==='story') add('append');
                add('history',scene==='story'?null:'带上角色的小剧场');
                add('historyStatus',scene==='story'?null:'带上角色的状态栏');
                add('historyRegex');
            }
            box.querySelector('small').textContent='正文保留。关闭 HTML 后只读文字，显示正则不改存档。雨前需先开启听雨笺。'
                +(hasHistory(scene)?'显示和历史分别生效。只过滤有明确标签的番外和状态栏。':'小剧场仅识别成对标记。');
        }
        select.onchange=draw;
        box.ontoggle=()=>{if(box.open) draw()};
    }
    window.gyWorkshopSurface={read,on,filter,history,chatText,preview,stream,render};
})();
