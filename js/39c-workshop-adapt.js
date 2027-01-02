// 附加条目与原预设分开保存。只有已有演绎请求会经过这里，检查不另发请求。
(()=>{
    'use strict';
    const expression={
        light:'轻微流露。让一个小选择透露心意，平时会藏的人仍可以藏住。对方未必看得出来。',
        clear:'让对方有机会听懂这次想要什么。可以改口承认刚才的大方有点勉强，也可以兴冲冲地把好消息分给对方。',
        strong:'感受积累到压不住时，允许角色主动开口争取、挽留，或说出很难承认的失望。给对方拒绝的余地。若眼下只有一点波动，就只写这一点。'
    };
    const defaults={
        通用:'从角色卡和双方已有经历出发，接住这次新发生的事。只用角色能接触到的线索作判断，允许猜错和改口。用户没说出口的想法留给用户，不补写共同往事。角色可以有私心，也会顾虑别人怎样理解自己。听到难处时，照当事人的习惯回应，别用固定的安慰话或夸赞把问题带过去。',
        Gemini:'',
        DeepSeek:'接着上一句造成的变化往下写。省去复述、动机讲解和换词重演。角色有自己的牵挂、日程和判断，感情变化要有具体缘由。用户暂时等待时，让已有事务自然进展，给用户留下回应的余地。已有的高兴、委屈、期待或不甘，可以改变下一句的措辞，或改变原定的打算。体谅别人的难处时，依然可以为自己扫兴。别把付出列成账单。亲疏沿用前情，无意就不补爱情。',
        Claude:'按角色卡里的性格、经历和关系处理亲疏。角色有表达欲时，可以主动说出在意的事，也可以说得笨拙。配角有自己的来意，别为衬托主角的魅力凭空添加爱慕者、暧昧或亲密往事。让配角按自己的目的决定要不要帮忙、离开或反对，别让旁人轮流解释主角多么特别。忠诚或风流都要有角色设定和前情依据。自律的人不会被临时补上一夜情，惯于调情的人仍可以主动，也可能碰壁。让角色有兴致、有失态、有办不到的事，不必把每次退缩都解释成深情或牺牲。',
        GPT:''
    };
    const models=Object.keys(defaults).slice(1);
    const checks=[
        [/知情|知晓|视角|线索|读心|在场|信息差|能看见|能听到/,'信息有来源，猜测保留不确定性'],
        [/感情|关系|亲密|恋爱|好感|亲疏|爱慕/,'亲疏变化符合关系和经历'],
        [/自主|代替|代写|代演|替.{0,6}决定|用户.{0,8}选择/,'给用户保留决定权'],
        [/复述|重演|重复|复读|照搬|回声/,'别重播说过的台词'],
        [/格式|输出|JSON|标签|排版|气泡/i,'保留指定输出格式']
    ];
    function read(raw=gyWorkshopPlans.adapt){
        return {common:raw?.common===true,dsLevel:Object.hasOwn(expression,raw?.dsLevel)?raw.dsLevel:'clear',model:models.includes(raw?.model)?raw.model:'',check:raw?.check===true};
    }
    function current(){
        const a=gyWorkshopPlans.adapt;
        return a && (a.common||a.model||a.check)?read(a):null;
    }
    function body(key,a=read()){
        const text=gyWorkshopPlans.adaptTexts?.[key];
        if(typeof text==='string')return text;
        return defaults[key]+(key==='DeepSeek'?expression[a.dsLevel]||expression.clear:'');
    }
    function family(id){
        return models.find(m=>String(id||'').toLowerCase().includes(m.toLowerCase()));
    }
    function selected(a,id){
        const match=family(id);
        return [a.common?'通用':'',a.model&&(!match||match===a.model)?a.model:'']
            .filter(key=>key&&body(key).trim());
    }
    function warnings(){
        const a=current();
        if(!a) return [];
        const issues=[];
        if(gyBuiltinsPreset.overview().source==='off') issues.push('主预设未启用，附加条目和本轮检查暂停。');
        const main=family(myModel);
        if(a.model&&main&&a.model!==main) issues.push('主模型为 '+main+'，请求时将跳过 '+a.model+' 专用条目。');
        if(a.model&&!body(a.model).trim()) issues.push(a.model+' 条目留空，沿用原有表现。');
        if(a.common&&!body('通用').trim()) issues.push('通用条目为空，将跳过。');
        return issues;
    }
    function reviewScene(call){
        return window.gyInjectScene?.()||({聊天:/群/.test(call.d||'')?'group':'chat',小说:'novel',续写:'novel',角色小剧场:'theater',发推文:'post',评论区:'comment',日记:'diary',信件:'letter',论坛:'forum'})[call.f]||'other';
    }
    function attach(messages,call,model,a,applied,preset,usage,trial){
        if(/修复|格式坏了|提取|读完|挑谁|画给你|决定谁|整理资料|摘要|翻译|总结/.test(call.d||'')) return messages;
        const sections=[];
        const lines=[];
        for(const key of selected(a,model)){
            const text=body(key,a).trim();
            if(lines.includes(text)||messages.some(m=>m.role==='system'&&typeof m.content==='string'&&m.content.includes(text)))continue;
            lines.push(text);
            usage?.adapt.push(key);
        }
        if(lines.length) sections.push('【演绎补充】沿用当前身份、事实和任务格式。\n'+lines.join('\n'));
        if(a.check){
            const scene=trial?.scene||reviewScene(call);
            const sys=messages.filter(m=>m.role==='system'&&typeof m.content==='string');
            // 内置只用这一轮组装的规则。导入条目须启用且有正文实际进入指令，忽略历史对白和动态宏。
            if(preset){
                for(const row of preset.prompts||[]){
                    if(row.enabled===false||row.isMarker||(!trial&&!gyBookInScene(row,scene))) continue;
                    const text=String(row.content||'').trim();
                    if(text && !/\{\{|<%/.test(text) && sys.some(m=>m.content.includes(text))) applied.push(text);
                }
            }
            const sources=[...applied,...lines];
            const tasks=checks.filter(([re])=>sources.some(s=>re.test(s))).map(([,hint])=>hint);
            const seen=new Set();
            for(const w of trial?.books||worldbooks){
                if(!w.gyBuiltin||seen.has(w.gyBuiltin))continue;
                const hint=window.gyBookReview?.(w);
                if(!hint)continue;
                if(!trial){
                    if(!gyBookInScene(w,scene))continue;
                    const full=w.title+': '+w.content,wide=w.title+'：'+w.content,manual='【'+w.title+'】'+w.content;
                    if(!sys.some(m=>m.content.includes(full)||m.content.includes(wide)||m.content.includes(manual)))continue;
                }
                seen.add(w.gyBuiltin);
                if(!tasks.includes(hint)){
                    tasks.push(hint);
                    usage?.adapt.push('核对 · '+(w.gyBook?.name||w.title));
                }
            }
            if(tasks.length) usage?.adapt.push("本轮演绎检查");
            if(tasks.length) sections.push('【本轮演绎检查】只改有问题的句子，不输出检查内容。'+tasks.join('，')+'。');
        }
        if(!sections.length) return messages;
        const prefix=sections.join('\n')+'\n\n';
        const first=messages[0];
        return first.role==='system'&&typeof first.content==='string'
            ?[{...first,content:prefix+first.content},...messages.slice(1)]
            :[{role:'system',content:prefix},...messages];
    }
    function render(parent){
        const state=read();
        const panel=document.createElement('details');
        panel.className='gw-adapt';
        panel.innerHTML='<summary>模型适配与检查<span></span></summary><label><input type="checkbox" name="common">通用条目</label>'+
            '<label>模型条目<select name="model"><option value="">关闭</option></select></label>'+
            '<label data-expression>已有情绪的表达<select name="dsLevel"><option value="light">轻微</option><option value="clear">清楚</option><option value="strong">强烈</option></select></label>'+
            '<small data-expression-note></small>'+
            '<small>通用可与一个模型搭配。按每次请求的模型名判断，遇到其他已识别的模型就跳过专用条目。自定义别名按手选项执行。Gemini 和 GPT 初始留空。</small>'+
            '<label><input type="checkbox" name="check">本轮演绎检查</label><small>按本次生效的文字匹配检查项。导入预设仅匹配系统消息中的原文。不增加请求。</small>'+
            '<p role="status"></p><details><summary>编辑附加条目</summary><select aria-label="编辑的条目"></select>'+
            '<textarea aria-label="条目原文" rows="6" placeholder="留空时不追加文字"></textarea><button type="button">恢复默认</button></details>';
        parent.append(panel);
        const [common,check]=panel.querySelectorAll('input');
        const [model,level,edit]=panel.querySelectorAll('select');
        const text=panel.querySelector('textarea');
        const restore=panel.querySelector('button');
        for(const name of models) model.add(new Option(name,name));
        for(const name of Object.keys(defaults)) edit.add(new Option(name,name));
        common.checked=state.common;
        check.checked=state.check;
        model.value=state.model;
        level.value=state.dsLevel;
        function refresh(){
            panel.querySelector('span').textContent=[state.common&&'通用',state.model,state.check&&'检查'].filter(Boolean).join(' · ')||'已关闭';
            panel.querySelector('p').textContent=warnings().join(' ');
            const custom=typeof gyWorkshopPlans.adaptTexts?.DeepSeek==='string';
            level.parentElement.hidden=panel.querySelector('[data-expression-note]').hidden=state.model!=='DeepSeek';
            level.parentElement.style.display=state.model==='DeepSeek'?'':'none';
            level.disabled=custom;
            panel.querySelector('[data-expression-note]').textContent=state.model!=='DeepSeek'?'':custom?'当前使用自定义原文。恢复 DeepSeek 默认内容后可调节表达。':'只调已有情绪的表达，不增加好感或改变关系。';
            restore.disabled=typeof gyWorkshopPlans.adaptTexts?.[edit.value]!=='string';
        }
        function save(changedSelection=true){
            gyWorkshopPlans.adapt=read(state);
            refresh();
            saveAllData();
            // 改稿不更改方案选择，也不需要每个按键都扫描世界书。
            if(!changedSelection) return;
            parent.querySelector('.gw-plans')?.dispatchEvent(new Event('gy-plan-change'));
            refreshReview();
        }
        function refreshReview(){
            const review=parent.querySelector('.gw-check[open]');
            if(review) review.dispatchEvent(new Event('toggle'));
        }
        level.onchange=()=>{
            state.dsLevel=level.value;
            save();
            if(edit.value==='DeepSeek')edit.onchange();
        };
        common.onchange=check.onchange=model.onchange=()=>{
            Object.assign(state,{common:common.checked,model:model.value,check:check.checked});
            save();
        };
        edit.onchange=()=>{text.value=body(edit.value);refresh()};
        edit.value=state.model||'通用';
        edit.onchange();
        text.oninput=()=>{
            gyWorkshopPlans.adaptTexts={...gyWorkshopPlans.adaptTexts,[edit.value]:text.value};
            save(false);
        };
        text.onchange=refreshReview;
        restore.onclick=async()=>{
            const key=edit.value;
            if(!await appConfirm('恢复「'+key+'」默认内容？当前改稿将被替换。','恢复')) return;
            delete gyWorkshopPlans.adaptTexts?.[key];
            edit.onchange();
            save();
        };
    }
    window.gyWorkshopAdapt={read,current,attach,warnings,render};
})();
