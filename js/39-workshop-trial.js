// 试演只保留弹窗内的对话。没有切换方案、模拟发送正式消息或写回角色的路径。
(()=>{
'use strict';
const scenes={
    私聊:['聊天','chat','以角色本人身份回复私聊。'],
    群聊:['聊天','group','以角色本人身份接群里的话。'],
    贴文:['发推文','post','以角色本人身份写一条公开贴文。'],
    评论:['评论区','comment','以角色本人身份写一条公开评论。'],
    小说:['小说','story','根据素材写一段小说正文。'],
    续写:['续写','story','从上一段的结尾自然续写。']
};
function build(plan,scene,role,input,history,model){
    const [f,key,task]=scenes[scene],call={f,d:scene+'试演'};
    const scopeKey=key==='story'?'novel':key;
    const allowed=k=>plan.scope?.[scopeKey]?.[k]??!plan.scope?.['']?.[k];
    const preset=plan.source===null?null:aiPresets.find(x=>String(x.id)===plan.source);
    const names=[],before=[],after=[],end=[],depth=[],rules=[],reviewBooks=[];
    const saved=new Map((plan.entries.find(([id])=>id===plan.source)?.[1]||[]).map(item=>[item[0],item]));
    const add=(row,kind)=>{
        const pos=row.position||'after_persona';
        if(!allowed(kind+'.'+pos))return;
        const body=String(row.content||'').trim();
        if(!body||row.isMarker||/\{\{|<%/.test(body))return;
        names.push(row.name||row.title||'无标题');
        if(kind==='wb')reviewBooks.push(row);
        const n=Number(row.injectionDepth||row.depth);
        if(pos==='at_depth'||(kind==='preset'&&n>0))depth.push({body,n});
        else (pos==='before_persona'?before:pos==='end'?end:after).push(body);
    };
    const active=row=>{
        const [,on,scope]=saved.get(String(row.id))||[];
        return gyBookInScene(scope===undefined?row:{gyEntryScope:scope},scopeKey,on??(row.enabled!==false));
    };
    if(preset)for(const row of preset.prompts||[])if(active(row))add(row,'preset');
    const books=new Map(plan.books);
    for(const w of gyPlanBookPreview(plan)){
        if(!w.isGlobal||!gyBookInScene(w,key==='story'?'novel':key,books.get(String(w.id))??(w.enabled!==false))||w.keywords||w.secondaryKeywords||w.group||
            (w.probability!=null&&w.probability<100)||w.delayTurns>0||w.cooldownTurns>0)continue;
        add(w,'wb');
    }
    const sys=[...before,role,...after,...end,task+'只交付正文，别代替用户作决定。'].filter(Boolean).join('\n');
    const turns=history.slice(-12).map(m=>({role:m.role,content:m.role==='user'?m.content:gyWorkshopSurface.filter(m.content,key,true,plan)})).filter(m=>m.content);
    for(const {body,n} of depth)turns.splice(Math.max(0,turns.length-(n||0)),0,{role:'system',content:body});
    let messages=[{role:'system',content:sys},...turns,{role:'user',content:input}];
    if(!preset){
        messages=gyBuiltinsPreset.trial(messages,call,model,plan.builtin,rules);
        if(rules.length)names.unshift('内置预设 · '+rules.length+' 条');
    }
    if(preset||(plan.builtin.enabled!==false&&gyBuiltinsPreset.resolveMode(call,plan.builtin)!==2)){
        const composed=gyWorkshopVoices.attach(messages,call,{scene:f==='聊天'?scene:f,plan});
        if(composed!==messages)names.push('创作人格');
        const main=preset?{prompts:preset.prompts.filter(active).map(p=>({...p,enabled:true}))}:null;
        messages=gyWorkshopAdapt.attach(composed,call,model,gyWorkshopAdapt.read(plan.adapt??null),rules,main,null,{scene:scopeKey,books:reviewBooks});
        if(messages!==composed)names.push('适配与检查');
    }
    return {messages,names,key,plan};
}
// 不调用正式卡片渲染器。试演不加载外部资源，不执行卡片脚本。
// 保留导入模板的排版。仅用原生 DOM 填充可识别的静态结构，不执行脚本。
function staticCard(lane,html,{note=false}={}){
    const template=document.createElement('template');
    template.innerHTML=String(html).replace(/^\s*[\x60]{3}(?:html)?\s*([\s\S]*?)\s*[\x60]{3}\s*$/i,'$1');
    const root=template.content;
    for(const el of root.querySelectorAll('script,noscript,iframe,object,embed,template,link,meta,base,title'))el.remove();
    // 有些规则将完整标签作为 $1。去掉包装，保留内部文字。
    for(const el of root.querySelectorAll('think,thinking,thought,reasoning,custom_think,cot,ecot,mortalthink,mortalplan,planing,thinking_output')){
        el.replaceWith(...el.childNodes);
    }
    const data=root.querySelector('#chat-data'),box=root.querySelector('#chat-container');
    if(data&&box&&root.querySelector('.mobile-screen')){
        const lines=data.textContent.trim().split(/\r?\n/);
        box.replaceChildren();
        let bubble,side;
        for(const line of lines.slice(0,2000)){
            const t=line.trim();
            if(!t){bubble=null;continue}
            const right=t.startsWith('[')&&t.endsWith(']');
            if(!bubble||side!==right){
                const row=document.createElement('div');
                row.className='message-container align-'+(right?'right':'left');
                bubble=document.createElement('div');
                bubble.className='chat-bubble bubble-'+(right?'right':'left');
                row.append(bubble);box.append(row);side=right;
            }
            bubble.append((bubble.textContent?'\n':'')+(right?t.slice(1,-1):line));
        }
        data.remove();
        for(const el of root.querySelectorAll('#settings-panel,#settings-toggle,.status-bar'))el.remove();
        const fit=document.createElement('style');
        fit.textContent='.mobile-screen{width:100%!important;height:auto!important;max-height:none!important;background:#f4f5fa!important}#chat-container{display:flex!important;flex-direction:column;height:auto!important;padding:12px!important}.message-container,.chat-bubble{opacity:1!important;visibility:visible!important;animation:none!important;transform:none!important;white-space:pre-wrap}';
        root.append(fit);
    }
    if(note)for(const el of root.querySelectorAll('details'))el.open=true;
    const tags=new Set('style div span p b i u strong em section article header footer aside small h1 h2 h3 h4 h5 h6 br hr details summary table thead tbody tr th td ul ol li pre code blockquote progress mark'.split(' '));
    for(const el of template.content.querySelectorAll('*')){
        if(!tags.has(el.localName)||el.namespaceURI!=='http://www.w3.org/1999/xhtml'){el.remove();continue}
        for(const attr of [...el.attributes])if(!['style','class','id','open','value','max'].includes(attr.name))el.removeAttribute(attr.name);
    }
    const frame=document.createElement('iframe');
    frame.setAttribute('sandbox','');frame.title='静态排版';
    frame.style.cssText='width:100%;height:230px;background:white;border:0;border-radius:8px';
    frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><style>body{overflow-wrap:anywhere;font:15px/1.6 sans-serif}</style>'+template.innerHTML;
    lane.append(frame);
}
async function previewRules(raw,list,signal,segments=false){
        if(signal.aborted)throw Error('aborted');
        const script=['const gyRegexNotices=new WeakMap();',parseRegexLiteral.toString(),'function gyRegexRisk(p){return p.length>16384?"表达式过长":""}',
            gyRegexSkip.toString(),gyBoundedReplace.toString(),applyRegexScriptList.toString(),
            'onmessage=({data})=>{let s=data.text;const parts=data.segments?[]:null;for(const r of data.list){s=applyRegexScriptList(s,[r],parts);if(s.length>250000||gyRegexNotices.get(r)?.reason)throw Error()}postMessage(parts?{value:s,parts}:s)}'].join('\n');
        const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
        let worker,timer;
        try{
            worker=new Worker(url);
            return await new Promise((resolve,reject)=>{
                timer=setTimeout(reject,1000);
                signal.addEventListener('abort',()=>reject(),{once:true});
                worker.onmessage=e=>resolve(e.data);
                worker.onerror=e=>{e.preventDefault();reject()};
                worker.postMessage({text:raw,segments,list:list.map(({find,flags,replace,isRegex,gyIssue,target})=>
                    ({find,flags,replace,isRegex,gyIssue:gyRegexNested(gyIssue)?'':gyIssue,target}))});
            });
        }finally{worker?.terminate();clearTimeout(timer);URL.revokeObjectURL(url)}
}
window.gyVisualPreview={staticCard,previewRules};
async function renderSample(lane,text,plan,key,charId,signal){
    const flags=new Map(plan.regex);
    const list=plan.surface?.[key+'.regex']===false?[]:regexScripts.filter(s=>(flags.get(String(s.id))??(s.enabled!==false))&&
        gyRegexInScene(s,key)&&gyRegexPresetOn(s,plan.source)&&(!s.promptOnly||s.displayOnly)&&!s.gyIssue&&s.target!=='note'&&s.target!=='user_input'&&regexScriptMatchesChar(s,charId)&&!(s.minDepth>0));
    const raw=gyWorkshopSurface.filter(text,key,false,plan);
    let output=raw;
    if(list.length){
        try{output=await previewRules(raw,list,signal)}
        catch{lane.append('显示正则无法完成，已保留原文。')}
    }
    const label=document.createElement('small');
    label.textContent=list.length?'显示正则 · '+list.map(s=>s.name).join('、'):'无显示正则';
    lane.append(label);
    if(plan.surface?.[key+'.html']!==false&&/<(?:div|body|html|span|section|details|p|article|strong|b|table)\b/i.test(output)){
        staticCard(lane,output);
    }else{
        const pre=document.createElement('pre');pre.textContent=output;lane.append(pre);
    }
}
window.gyOpenPlanTrial=function(capture,items,validate){
    if(document.getElementById('gyPlanTrial'))return;
    const d=document.createElement('dialog');
    d.id='gyPlanTrial';
    d.innerHTML=`<style>
    #gyPlanTrial{color:#234;background:#fafafa;width:min(780px,94vw);padding:16px;border:0;border-radius:18px;box-sizing:border-box;max-height:90dvh;overflow:auto;font-family:inherit;font-size:14px;line-height:1.65}
    body.dark-theme #gyPlanTrial{background:#192531;color:#e5ecf3}
    #gyPlanTrial [hidden]{display:none}
    #gyPlanTrial::backdrop{background:#10203066}
    #gyPlanTrial :is(input,select,textarea,button){font:inherit;color:inherit;background:transparent;border:1px solid #8495a855;border-radius:10px;padding:8px;min-width:0;max-width:100%;box-sizing:border-box}
    #gyPlanTrial textarea{width:100%;display:block;margin:8px 0;resize:vertical}
    #gyPlanTrial :is(header,footer,.choices){display:flex;align-items:center;gap:7px;flex-wrap:wrap}
    #gyPlanTrial header{justify-content:space-between}
    #gyPlanTrial .choices>*{flex:1 1 136px}
    #gyPlanTrial button{cursor:pointer}
    #gyPlanTrial button:disabled{opacity:.5}
    #gyPlanTrial [data-go]{background:#286b91;color:white}
    #gyPlanTrial .lanes{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,294px),1fr));gap:10px}
    #gyPlanTrial article{background:#8399bb12;padding:12px;border-radius:12px;overflow-wrap:anywhere;margin-top:12px}
    #gyPlanTrial pre{white-space:pre-wrap;max-height:260px;overflow:auto;font:inherit;overflow-wrap:anywhere}
    #gyPlanTrial small{display:block;margin:7px 0;opacity:.85}
    #gyPlanTrial .tea-face{display:inline-grid;place-items:center;vertical-align:middle;width:36px;height:36px;background:#88aabd33;border-radius:50%;overflow:hidden;margin:4px;font-size:13px}
    </style><header><strong>隔离试演</strong><button data-close>关闭</button></header>
    <label><input type="checkbox" data-tea> 幕后茶会</label>
    <small>关闭后清空临时记录。正式聊天和记忆不参与。收藏会随日记与小说备份。</small>
    <section data-normal>
    <small>仅复制名字和人设。切换场景、方案或角色会清空试演。</small>
    <div class="choices"><select aria-label="试演场景"></select><select aria-label="试演角色"></select></div>
    <textarea rows="3" placeholder="临时角色的名字和人设"></textarea>
    <div class="choices"><select aria-label="方案 A"></select><select aria-label="方案 B"></select></div>
    <small>使用主模型。仅带静态预设和常驻全局世界书，跳过动态宏和条件触发。显示正则在本地处理，HTML 仅预览静态排版。可粘贴样例检查显示，不调用模型。</small>
    <button data-sample>预览样例排版</button>
    </section>
    <section data-room hidden>
      <small>用选中的创作人格讨论素材或写一段虚构对白。不会读取正式角色和试演对话。更换成员或形式将重新开始茶会。</small>
      <div class="choices"><select aria-label="茶会成员一"></select><select aria-label="茶会成员二"></select>
      <select aria-label="会谈形式"><option>一起讨论</option><option>旁听对谈</option><option>独立成稿</option><option>同题各写</option><option>交换修改</option><option>各站一人</option><option>两种走向</option></select></div>
      <div data-guests></div>
      <details data-seats><summary>茶会称呼与关系</summary>
      <small>只在这组成员的茶会里生效。文字头像留空时显示首字，不发送给模型。修改会重新开始茶会。</small>
      <div class="choices"><input maxlength="24" aria-label="第一位称呼" placeholder="第一位称呼"><input maxlength="4" aria-label="第一位文字头像" placeholder="文字头像"></div>
      <div class="choices"><input maxlength="24" aria-label="第二位称呼" placeholder="第二位称呼"><input maxlength="4" aria-label="第二位文字头像" placeholder="文字头像"></div>
      <input maxlength="180" aria-label="茶会关系" placeholder="彼此怎么认识，平时如何相处">
      <button data-seat-save>记住这组设置</button><button data-seat-clear>恢复默认</button></details>
    </section>
    <textarea rows="3" placeholder="这次想说什么，或输入创作素材"></textarea>
    <footer><button data-preview>预览请求</button><button data-go></button><button data-reset>重置</button></footer>
    <small role="status"></small><div class="lanes"></div>
    <details data-record hidden><summary>本次记录</summary><pre></pre><button data-export>下载文字</button><button data-keep>收藏本次记录</button></details>
    <details data-shelf><summary></summary><div data-saved></div></details>
    <section data-adopt hidden><small></small><select aria-label="目标续写"></select>
    <textarea rows="5" aria-label="待采用文字"></textarea><button data-confirm>确认追加到大纲</button><button data-cancel>取消采用</button></section>
    <small data-feedback aria-live="polite"></small>`;
    const $=q=>d.querySelector(q);
    const [scene,person,a,b]=d.querySelectorAll('select'),[role,question]=d.querySelectorAll('textarea');
    const go=$('[data-go]'),lanes=$('.lanes'),status=$('[role=status]');
    Object.keys(scenes).forEach(s=>scene.add(new Option(s,s)));
    person.add(new Option('临时角色',''));
    const people=myCharacters.filter(c=>c&&!c.isGroup);
    people.forEach((c,i)=>person.add(new Option(c.name,String(i))));
    for(const item of items)if(Array.isArray(item.cards))for(const card of item.cards){
        if(!card||typeof card.persona!=='string')continue;
        person.add(new Option(item.name+' · '+card.name,String(people.length)));
        people.push({name:card.name,persona:card.persona});
    }
    a.add(new Option('A · 当前配置',''));
    b.add(new Option('不对照',''));
    items.forEach((x,i)=>{a.add(new Option('A · '+x.name,i));b.add(new Option('B · '+x.name,i))});
    const regular=[[],[]],meeting=[[]],tea=$('[data-tea]'),record=$('[data-record]');
    let logs=regular;
    const [first,second,format]=$('[data-room]').querySelectorAll('select');
    const voices=[];
    function invite(source,row){
        const ref={source,entry:String(row.id)};
        const found=gyWorkshopVoices.locate(ref);
        if(found.problem)return;
        const index=voices.push(ref)-1;
        for(const sel of [first,second])sel.add(new Option(found.name,index));
    }
    second.add(new Option('仅一位',''));
    for(const row of gyBuiltinsPreset.creators())invite(null,row);
    for(const p of aiPresets)for(const row of p.prompts||[]){
        if(gyWorkshopVoices.candidate(row))invite(String(p.id),row);
    }
    if(voices.length>1)second.value='1';
    const seatInputs=[...d.querySelectorAll('[data-seats] input')];
    const seatKey=()=>JSON.stringify([voices[first.value],voices[second.value]]);
    function badges(){
        const host=$('[data-guests]');
        host.replaceChildren();
        for(const [i,sel] of [first,second].entries()){
            if(!sel.value)continue;
            const title=seatInputs[i*2].value.trim()||sel.selectedOptions[0].text.split(' · ').at(-1);
            const icon=document.createElement('span');
            icon.className='tea-face';
            icon.textContent=seatInputs[i*2+1].value.trim()||Array.from(title)[0]||'茶';
            host.append(icon,title+' ');
        }
    }
    function loadSeats(){
        const saved=gyTeaSeats.find(x=>x.key===seatKey());
        seatInputs.forEach((el,i)=>{
            const v=saved?.values?.[i];
            el.value=typeof v==='string'?v.slice(0,el.maxLength):'';
        });
        seatInputs[2].parentElement.hidden=!second.value;
        badges();
    }
    loadSeats();
    for(const el of seatInputs)el.oninput=()=>{reset();badges()};
    function saveSeats(clear){
        if(!first.value||first.value===second.value){status.textContent='请先选择有效的成员。';return}
        const key=seatKey(),prev=gyTeaSeats,next=prev.filter(x=>x.key!==key);
        if(!clear)next.push({key,values:seatInputs.map(el=>el.value.trim())});
        write(()=>gyTeaSeats=next,()=>gyTeaSeats=prev,()=>{
            if(clear){loadSeats();reset()}
            status.textContent=clear?'已恢复默认称呼。':'已保存本组茶会设置。';
        });
    }
    $('[data-seat-save]').onclick=()=>saveSeats(false);
    $('[data-seat-clear]').onclick=()=>saveSeats(true);
    function discuss(input){
        const guests=[first.value,second.value].filter(Boolean);
        if(!guests.length||new Set(guests).size!==guests.length)throw Error('请选择不同的创作人格。');
        const form=format.value;
        if(form==='独立成稿'&&guests.length!==1)throw Error('独立成稿请把第二位改为「仅一位」。');
        if(!['一起讨论','独立成稿'].includes(form)&&guests.length!==2)throw Error(form+'需要两位成员。');
        const members=guests.map(i=>gyWorkshopVoices.locate(voices[i]));
        if(members.some(x=>x.problem))throw Error('人格来源有变化，请重新打开试演。');
        const task={
            一起讨论:'作为创作伙伴和用户讨论素材，可以各有看法，给出具体建议。',
            旁听对谈:'只创作两人之间的简短对谈，围绕给出的素材交流看法。',
            独立成稿:'独立写一段可直接阅读的作品。只给正文，不加作者署名或评语。',
            同题各写:'以同一段素材各写一个完整片段。同一事实可以落在不同人的注意力里。各自成篇，后一篇不续接前一篇。',
            交换修改:'各写一句初稿，交换后各改对方的一处，保留原作者最在意的细节。并列展示原句与改句，允许作者保留原句。',
            各站一人:'两位作者各跟随素材中的一名不同人物，写同一时刻各自看见和误解的事。各自限知，不替用户决定。缺少第二人时请用户补充。',
            两种走向:'从同一个选择分岔，各写一种可能及其后果。保留已发生的事实，两个版本互不继承。'
        }[form];
        const names=members.map((x,i)=>seatInputs[i*2].value.trim()||x.name);
        const relation=guests.length===2?seatInputs[4].value.trim():'';
        const pair=guests.length===2&&guests.every(i=>voices[i].source===null);
        const notes=guests.map(i=>voices[i].source===null?gyBuiltinsPreset.creatorNote(Number(voices[i].entry.split('-')[1])):'');
        const content=task+(form==='独立成稿'?'':'用本场称呼区分发言者或各自的稿件。')+
            '只交付可公开阅读的虚构对话或作品，不代替用户说话，不输出推理过程。作者经历不属于剧中角色。\n'+
            members.map((x,i)=>['本场称呼 · '+names[i],x.text,notes[i]].filter(Boolean).join('\n')).join('\n')+
            (pair&&notes.every(Boolean)&&['一起讨论','旁听对谈','交换修改'].includes(form)?'\n'+gyBuiltinsPreset.together:'')+
            (relation?'\n本场关系 · '+relation:'');
        return {names,messages:[{role:'system',content},...meeting[0].slice(-12),{role:'user',content:input}]};
    }
    function transcript(){
        return logs.filter(l=>l.length).map((l,i)=>(tea.checked?'幕后茶会 · '+format.value:[a,b][i].selectedOptions[0].text)+'\n'+l.map(m=>(m.role==='user'?'我':'回复')+'　'+m.content).join('\n\n')).join('\n\n');
    }
    function showRecord(){
        record.hidden=!logs[0].length;
        record.querySelector('pre').textContent=record.open?transcript():'';
    }
    record.ontoggle=showRecord;
    $('[data-export]').onclick=()=>saveTextFileForApp(tea.checked?'幕后茶会.txt':'隔离试演.txt',transcript(),'text/plain');
    function refresh(){
        lanes.replaceChildren();status.textContent='';showRecord();
        go.textContent='生成 · '+(!tea.checked&&b.value?2:1)+' 次调用';
    }
    tea.onchange=()=>{
        logs=tea.checked?meeting:regular;
        $('[data-normal]').hidden=tea.checked;
        $('[data-room]').hidden=!tea.checked;
        question.value='';refresh();
    };
    for(const el of [first,second,format])el.onchange=()=>{if(el!==format)loadSeats();reset()};
    let controller=null;
    function reset(){
        logs.forEach(l=>l.length=0);refresh();
    }
    for(const el of [a,b,scene,person])el.onchange=()=>{
        if(el===person){
            const c=people[person.value];
            role.value=c?[c.name,c.persona||c.description].filter(Boolean).join('\n'):'';
        }
        reset();
    };
    role.oninput=reset;
    $('[data-reset]').onclick=()=>{reset();question.value=''};
    $('[data-close]').onclick=()=>d.close();
    d.onclose=()=>{controller?.abort();d.remove()};
    const add=(host,tag,text)=>{const el=document.createElement(tag);el.textContent=text;host.append(el);return el};
    const shelf=$('[data-shelf]'),saved=$('[data-saved]'),editor=$('[data-adopt]'),feedback=$('[data-feedback]');
    const target=editor.querySelector('select'),excerpt=editor.querySelector('textarea');
    const confirm=editor.querySelector('[data-confirm]');
    let saving=false;
    async function write(change,rollback,done){
        if(saving||controller)return;
        saving=true;
        try{
            change();
            if(await saveAllData({immediate:true})===false)throw Error();
            done();
        }catch{
            rollback();
            feedback.textContent='未能保存，请检查存储空间。';
        }finally{saving=false}
    }
    function edit(text){
        const sessions=storySessions.slice();
        editor.hidden=false;
        excerpt.value=text;
        target.replaceChildren(new Option('选择要追加的续写大纲',''));
        sessions.forEach((s,i)=>target.add(new Option(s.title||'未命名续写',String(i))));
        const hint=editor.querySelector('small');
        hint.textContent=sessions.length?'只追加下框文字，后续续写会使用。不会改动已写章节。':'请先在续写工作台创建作品。';
        confirm.disabled=true;
        target.onchange=excerpt.oninput=()=>{confirm.disabled=!target.value||!excerpt.value.trim()};
        confirm.onclick=()=>{
            const s=sessions[target.value],text=excerpt.value.trim();
            if(!text||!s||!storySessions.includes(s))return;
            const field=ssSession()===s?document.getElementById('ssOutline'):null;
            const old=s.outline||'',at=s.updatedAt;
            if(field&&field.value!==old){hint.textContent='这份大纲还有未保存的编辑，请先保存后再追加。';return}
            if(old.trimEnd()===text||old.trimEnd().endsWith('\n'+text)){hint.textContent='大纲末尾已有这段文字。';return}
            const next=old+(old?'\n\n':'')+text;
            write(()=>{s.outline=next;s.updatedAt=Date.now();if(field)field.value=next},()=>{
                if(s.outline===next){s.outline=old;s.updatedAt=at}
                if(field?.value===next)field.value=old;
            },()=>{editor.hidden=true;excerpt.value='';feedback.textContent='已追加到「'+s.title+'」的大纲。'});
        };
        editor.scrollIntoView({block:'nearest'});
    }
    function renderShelf(){
        shelf.querySelector('summary').textContent='试演与茶会收藏 · '+gyTrialClips.length;
        saved.replaceChildren();
        if(!shelf.open)return;
        let index=gyTrialClips.length;
        function more(){
            const until=Math.max(0,index-10);
            while(index>until){
                const item=gyTrialClips[--index];
                if(!item||typeof item.text!=='string')continue;
                const line=add(saved,'details','');
                add(line,'summary',item.title+' · '+new Date(item.at).toLocaleString());
                line.ontoggle=()=>{
                    if(!line.open||line.querySelector('pre'))return;
                    add(line,'pre',item.text);
                    add(line,'button','选用文字').onclick=()=>edit(item.text);
                    const del=add(line,'button','移除收藏');
                    del.onclick=()=>{
                        del.textContent='确认移除';
                        del.onclick=()=>{
                            const prev=gyTrialClips;
                            write(()=>gyTrialClips=prev.filter(x=>x!==item),()=>gyTrialClips=prev,()=>{
                                renderShelf();feedback.textContent='已移除收藏，作品不受影响。';
                            });
                        };
                    };
                };
            }
            if(index>0){
                const next=add(saved,'button','更早的收藏');
                next.onclick=()=>{next.remove();more()};
            }
        }
        more();
    }
    shelf.ontoggle=renderShelf;
    renderShelf();
    function keep(title,text){
        if(!text)return;
        if(gyTrialClips.some(c=>c.text===text&&c.title===title)){feedback.textContent='这段内容已收藏。';return}
        const prev=gyTrialClips;
        write(()=>gyTrialClips=[...prev,{title,text,at:Date.now()}],()=>gyTrialClips=prev,()=>{
            renderShelf();feedback.textContent='已收藏，仅在试演里查看。';
        });
    }
    $('[data-keep]').onclick=()=>keep(tea.checked?'幕后茶会':'试演 · '+scene.value,transcript());
    $('[data-cancel]').onclick=()=>{editor.hidden=true;excerpt.value=''};
    async function run(send,sample=false){
        if(controller||saving)return;
        const input=question.value.trim();
        if(!input){status.textContent='请先输入试演内容。';return}
        const api=getApiConfig();
        if(send&&(!api?.key||!api.url||!api.model)){status.textContent='请先配置主模型。';return}
        const controls=d.querySelectorAll('input,select,textarea,button:not([data-close])');
        try{
            const jobs=tea.checked?[discuss(input)]:(b.value?[a,b]:[a]).map((pick,i)=>{
                const plan=pick.value?items[Number(pick.value)].data:capture();
                validate(plan);
                return build(plan,scene.value,role.value.trim(),input,logs[i],api.model);
            });
            lanes.replaceChildren();
            controller=new AbortController();
            controls.forEach(el=>el.disabled=true);
            status.textContent=send?'正在试演…':'仅本地预览，未发送。';
            const replies=await Promise.allSettled(jobs.map(async(job,i)=>{
                const {messages,key,plan,names}=job;
                const lane=add(lanes,'article','');
                add(lane,'strong',tea.checked?'幕后茶会':[a,b][i].selectedOptions[0].text);
                if(sample){
                    await renderSample(lane,input,plan,key,people[person.value]?.id,controller.signal);
                    return;
                }
                add(lane,'small',names.join('、')||'仅使用场景和人设');
                const detail=add(lane,'details','');
                const body=messages.map(m=>m.role+'\n'+m.content).join('\n\n');
                add(detail,'summary','发送内容 · '+body.length+' 字符');
                add(detail,'pre',body);detail.open=!send;
                if(!send)return;
                try{
                    const response=await gyTimedCompletion(signal=>gyRequestBody({...api,__gyTrial:true},messages,{},signal,{f:'工坊试演',d:tea.checked?'幕后茶会':scene.value}),controller.signal);
                    const msg=response?.choices?.[0]?.message?.content;
                    if(typeof msg!=='string')throw Error();
                    const text=extractAfterFinalMarker(msg).replace(/<(think|thinking|reasoning|thought|雨前)(?:\s[^>]*)?>[\s\S]*?(?:<\/\1>|$)/gi,'').trim();
                    if(!text)throw Error();
                    if(tea.checked)add(lane,'pre',text);
                    else await renderSample(lane,text,plan,key,people[person.value]?.id,controller.signal);
                    const label=tea.checked?'幕后茶会 · '+format.value+' · '+names.join('、'):scene.value+' · '+[a,b][i].selectedOptions[0].text;
                    add(lane,'button','收藏回复').onclick=()=>keep(label,text);
                    add(lane,'button','选用文字').onclick=()=>edit(text);
                    const u=response.usage;
                    add(lane,'small',u?'输入 '+(u.prompt_tokens??u.input_tokens??'—')+' · 输出 '+(u.completion_tokens??u.output_tokens??'—')+' tokens':'输出 '+text.length+' 字符 · 接口未报告用量');
                    return text;
                }catch(e){add(lane,'p','未取得有效正文，请检查接口或重试。');throw e}
            }));
            if(!send||!d.open)return;
            if(replies.some(x=>x.status==='rejected')){status.textContent='本轮未写入试演上下文。';return}
            replies.forEach((r,i)=>logs[i].push({role:'user',content:input},{role:'assistant',content:r.value}));
            showRecord();
            status.textContent='已完成 '+logs[0].length/2+' 轮 · 续聊带入最近 6 轮，展开发送内容可查看。';
            question.value='';
        }catch(e){status.textContent=e.message||'试演准备失败。'}
        finally{controller=null;controls.forEach(el=>el.disabled=false)}
    }
    go.onclick=()=>run(true);
    $('[data-sample]').onclick=()=>run(false,true);
    $('[data-preview]').onclick=()=>run(false);
    reset();document.body.append(d);d.showModal();
};
})();
