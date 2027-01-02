// ===================== AI 预设系统（仿照同类软件「Chat Completion 预设」） =====================
// 设计说明：
// - 一个"预设"＝一整套可以整体导入/切换/导出的提示词模块（主提示/文风/思维链/NSFW开关等）+ 采样参数，
//   对应同类软件里 Chat Completion 预设（prompts + prompt_order）这个概念。
// - 和已有的"插件"系统（js/02-databank-plugins-minigames.js 里 type:'prompt' 的插件）是两套独立体系：
//   插件面向"你自己攒的、不管用哪个预设都想要的小工具规则"，预设面向"整份从同类软件导入、成体系的大型提示词方案"。
//   两者互不冲突，生成时会把各自启用的内容都拼进最终 prompt（见 buildBasePrompt 里两个函数都会被调用）。
// - 同一时间只允许一个预设"启用中"（跟同类软件一样，切换预设是互斥单选）；未启用的预设数据完整保留在本地，
//   随时可以切回去，导入多份预设互相比较、切换非常方便。
// - 预设内部的每条提示词模块可以单独勾选启用/禁用、编辑内容、拖拽调整顺序，界面交互仿照同类软件的 Prompt Manager。

let currentEditingPresetId = null; // 当前在"预设"页面上展开查看/编辑的预设——这只是"正在看哪个"，不等于"已启用哪个"
let presetPromptDragSrcIdx = null; // 提示词条目拖拽排序时，记录拖拽起点的下标

function uidGen(prefix) { return (prefix || 'id') + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8); }

const presetRoleLabels = { system: '系统', user: '用户', assistant: 'AI' };

function getActivePresetObj() {
    return (aiPresets || []).find(p => p.enabled);
}

function getCurrentEditingPreset() {
    return (aiPresets || []).find(p => p.id === currentEditingPresetId);
}

// ===================== 🎭 小剧场：预设里常见的一类"番外/彩蛋"提示词模块 =====================
// 不少从同类软件导入的预设里会带一批名字里有"剧场"两个字的模块（比如"💡日常剧场""🔦SCP小剧场""4选1 简约文字小剧场"等），
// 用来在正文之外额外生成一段小番外/互动卡片。这些本质上就是普通的预设提示词模块，只是数量多、名字有规律，
// 同类软件里得去很长的Prompt Manager列表里一个个找出来勾选，这里提供一个按名字识别的专用入口，方便集中管理。
function isTheaterPresetPrompt(p) {
    return !!(p && typeof p.name === 'string' && p.name.indexOf('剧场') !== -1);
}
// 只看"当前启用中"的那份预设（跟实际参与生成的是同一份），不是"设置页面正在查看"的那份——
// 这两个在本app里是两个不同的概念（可以看着A预设，但真正生效的是B预设），小剧场面板要跟"真正生效"的保持一致。
function getTheaterPresetPrompts() {
    const preset = getActivePresetObj();
    if (!preset || !Array.isArray(preset.prompts)) return [];
    return preset.prompts.filter(isTheaterPresetPrompt);
}
// 专门用来切换"当前启用预设"里某条模块的启用状态，不依赖"设置页面正在查看哪份预设"这个状态——
// 这样小剧场面板不管用户有没有打开过"预设"设置页、或者当前正看着别的预设，切换的永远是真正参与生成的那一份。
function toggleActivePresetPromptEnabled(promptId, checked) {
    const preset = getActivePresetObj();
    if (!preset) return;
    const item = (preset.prompts || []).find(x => x.id === promptId);
    if (!item) return;
    item.enabled = checked;
    saveAllData();
    // 如果用户刚好也在"预设"设置页看着这同一份（已启用的）预设，顺手把那边的列表也刷新一下，两处状态保持同步
    if (currentEditingPresetId === preset.id && typeof renderPresetPromptList === 'function') {
        renderPresetPromptList(preset);
    }
}
// 把当前勾选启用的小剧场模块内容拼成一段文本，供小说/续写生成时追加到prompt里。
// char/scopeId 传给 applyMacros 处理 {{setvar}}/{{getvar}}/{{random}} 等宏——scopeId建议传"这本小说的id"，
// 这样"小剧场规范"这类需要跨模块共享的变量，能在同一本小说的历次生成之间保持连续，不同小说互不干扰。
// 报场景：这段生成属于「theater」那一场（soft＝外层已有场景就不抢）
function getTheaterPromptInjection() {
    const a = arguments;
    if (typeof window.gyInjectInSceneSoft === 'function')
        return window.gyInjectInSceneSoft('theater', () => getTheaterPromptInjectionInner.apply(null, a));
    return getTheaterPromptInjectionInner.apply(null, a);
}
function getTheaterPromptInjectionInner(char, scopeId) {
    if(window.gyWorkshopSurface?.on('story','append')===false) return '';
    const enabledOnes = getTheaterPresetPrompts().filter(p => gyBookInScene(p,'novel') &&
        (!window.gyInjectOn || gyInjectOn('preset.'+(p.position||'after_persona'),'novel')) && (p.content || '').trim());
    if (enabledOnes.length === 0) return '';
    return enabledOnes.map(p => applyMacros(p.content, char, scopeId, 'novel')).join('\n');
}

// buildBasePrompt() 里调用：把当前启用预设里勾选的提示词模块，按它们在预设里的顺序拼成一段文本注入prompt。
// excludeDepthEntries=true时，跳过设了"深度注入"(injectionDepth>0)的模块——这些模块要靠 getActivePresetDepthEntries()
// 单独取出来，插到聊天历史的对应深度位置，而不是固定堆在系统提示词这一段里（只有聊天回复主线路会这样处理）。
// positionFilter：每条模块也能各自设置"插入位置"('before_persona'/'after_persona'/'end')，不设置就是默认的'after_persona'
// （老数据都是这样，等价于改造前"预设固定插在人设/世界书/记忆总结/关系那一段之后"的行为）。
// buildBasePrompt 会用三个不同的 positionFilter 分别调用这个函数三次，把各条模块分到它自己要求的位置。
function gyEntryScene(sessionId){
    return window.gyInjectScene?.() || (sessionId ? (String(sessionId).startsWith('g_')?'group':'chat'):'other');
}
function getActivePresetPromptText(char, excludeDepthEntries, sessionId, positionFilter, scene=gyEntryScene(sessionId)) {
    const preset = getActivePresetObj();
    if (!preset || !Array.isArray(preset.prompts) || preset.prompts.length === 0) return '';
    const pos = positionFilter || 'after_persona';
    const applicable = preset.prompts.filter(p => gyBookInScene(p,scene) && (p.content || '').trim() && !(excludeDepthEntries && p.injectionDepth > 0) && (p.position || 'after_persona') === pos);
    if (applicable.length === 0) return '';
    return '\n' + applicable.map(p => applyMacros(p.content, char, sessionId, scene)).join('\n') + '\n';
}

// 取出当前启用预设里"深度注入"的模块（injectionDepth>0），按depth从大到小排序（深的先插，浅的后插，
// 这样多条深度注入互相插入时不会互相打乱相对次序）。返回 [{depth, content}]，配合 insertTextAtDepth() 使用。
function getActivePresetDepthEntries(char, sessionId, scene=gyEntryScene(sessionId)) {
    const preset = getActivePresetObj();
    if (!preset || !Array.isArray(preset.prompts) || preset.prompts.length === 0) return [];
    return preset.prompts
        .filter(p => gyBookInScene(p,scene) && (p.content || '').trim() && p.injectionDepth > 0
            && injOn('preset.' + (p.position || 'after_persona')))
        .map(p => ({ depth: p.injectionDepth, content: applyMacros(p.content, char, sessionId, scene) }))
        .sort((a, b) => b.depth - a.depth);
}

// 把一段文本以 {role, content} 消息的形式插入到"历史消息数组"里，从末尾往前数第depth个位置
// （depth=1表示插在最后一条消息前面，depth=2插在倒数第二条前面，以此类推），用来实现"在对话进行到一半时
// 插入提醒"这种深度注入效果——同类软件的预设模块（injection_position/depth）、作者注、以及世界书的"[系统/用户/AI]插入深度"
// 这几个位置都用的这同一套机制。role 不传就还是老行为（role:'system'），大多数OpenAI兼容接口允许system角色的
// 消息出现在对话中间，模型也会把它当成较强的指令来对待；传 'user'/'assistant' 则伪装成用户/AI说过的话插进去，
// 适合想让世界书内容看起来像"对话里提过"而不是"系统突然插话"的场景。
function insertTextAtDepth(historyTurns, depth, text, role) {
    if (!text || !Array.isArray(historyTurns)) return;
    const d = Math.max(0, depth || 0);
    const insertPos = Math.max(0, historyTurns.length - d);
    historyTurns.splice(insertPos, 0, { role: role || 'system', content: text });
}

// 把当前预设的采样参数（若有）同步到本app"设置-采样参数"里的全局变量+输入框
// 注意：samplerTemperature 等几个都是顶层用 let 声明的全局变量，不挂在 window 对象上，
// 所以这里必须逐个手动同步到输入框，不能用 window[变量名] 这种取巧写法（已有代码踩过这个坑）。
function applyPresetSamplerParams(preset) {
    const sp = (preset && preset.samplerParams) || {};
    if (sp.temperature !== undefined && sp.temperature !== '') samplerTemperature = sp.temperature;
    if (sp.top_p !== undefined && sp.top_p !== '') samplerTopP = sp.top_p;
    if (sp.top_k !== undefined && sp.top_k !== '') samplerTopK = sp.top_k;
    if (sp.frequency_penalty !== undefined && sp.frequency_penalty !== '') samplerFrequencyPenalty = sp.frequency_penalty;
    if (sp.presence_penalty !== undefined && sp.presence_penalty !== '') samplerPresencePenalty = sp.presence_penalty;
    if (document.getElementById('samplerTemperature')) document.getElementById('samplerTemperature').value = samplerTemperature;
    if (document.getElementById('samplerTopP')) document.getElementById('samplerTopP').value = samplerTopP;
    if (document.getElementById('samplerFrequencyPenalty')) document.getElementById('samplerFrequencyPenalty').value = samplerFrequencyPenalty;
    if (document.getElementById('samplerPresencePenalty')) document.getElementById('samplerPresencePenalty').value = samplerPresencePenalty;
    if (document.getElementById('samplerTopK')) document.getElementById('samplerTopK').value = samplerTopK;
}

// ===================== 页面渲染 =====================

function renderPresetsPage() {
    window.gyBuiltinsPreset?.render();
    if (!currentEditingPresetId || !aiPresets.some(p => p.id === currentEditingPresetId)) {
        const fallback = getActivePresetObj() || aiPresets[0];
        currentEditingPresetId = fallback ? fallback.id : null;
    }
    renderPresetTabs();
    renderPresetDetail();
}

function renderPresetTabs() {
    const box = document.getElementById('presetTabsList');
    if (!box) return;
    if (!aiPresets || aiPresets.length === 0) { box.innerHTML = ''; return; }
    box.innerHTML = aiPresets.map(p => {
        const cls = ['preset-tab-chip'];
        if (p.id === currentEditingPresetId) cls.push('active-editing');
        if (p.enabled) cls.push('is-active-preset');
        return `<span class="${cls.join(' ')}" onclick="selectPresetTab('${p.id}')">${p.enabled ? '<span class="preset-tab-star">⭐</span>' : ''}${escapeHtml(p.name || '未命名预设')}</span>`;
    }).join('');
}

function selectPresetTab(id) {
    currentEditingPresetId = id;
    renderPresetTabs();
    renderPresetDetail();
}

function renderPresetDetail() {
    const emptyBox = document.getElementById('presetDetailEmpty');
    const detailBox = document.getElementById('presetDetailBox');
    const preset = getCurrentEditingPreset();
    if (!preset) {
        if (emptyBox) emptyBox.style.display = 'block';
        if (detailBox) detailBox.style.display = 'none';
        return;
    }
    if (emptyBox) emptyBox.style.display = 'none';
    if (detailBox) detailBox.style.display = 'block';

    const nameInput = document.getElementById('presetDetailName');
    if (nameInput) nameInput.value = preset.name || '';
    const sourceButton=document.getElementById('gyPresetSourceExport');
    if(sourceButton)sourceButton.hidden=!preset.gySourceJSON;
    const pairedButton=document.getElementById('gyPresetPairedExport');
    if(pairedButton)pairedButton.hidden=!gyPresetRules(preset.id).length;
    const badge = document.getElementById('presetActiveBadge');
    if (badge) badge.style.display = preset.enabled ? 'flex' : 'none';
    const activateBtn = document.getElementById('presetActivateBtn');
    if (activateBtn) {
        activateBtn.disabled = false;
        activateBtn.textContent = preset.enabled ? '停用此预设' : '启用此预设';
        activateBtn.setAttribute('aria-pressed', String(!!preset.enabled));
    }

    const sp = preset.samplerParams || {};
    const tempEl = document.getElementById('presetParamTemp'); if (tempEl) tempEl.value = sp.temperature ?? '';
    const topPEl = document.getElementById('presetParamTopP'); if (topPEl) topPEl.value = sp.top_p ?? '';
    const topKEl = document.getElementById('presetParamTopK'); if (topKEl) topKEl.value = sp.top_k ?? '';
    const freqEl = document.getElementById('presetParamFreqP'); if (freqEl) freqEl.value = sp.frequency_penalty ?? '';
    const presEl = document.getElementById('presetParamPresP'); if (presEl) presEl.value = sp.presence_penalty ?? '';

    renderPresetPromptList(preset);
}

// 💡 新增条目的输入框固定放在列表最下面（不再是列表上方一个"+新条目"按钮点一下就插一条空白占位、
// 还得再找铅笔图标点进去编辑）——每次列表刷新都会在最后重新画一遍这个表单，位置始终固定在末尾、不会跑动，
// 添加成功后清空表单内容、光标停在原地，可以连着加好几条。
function renderPresetAddEntryFormHtml() {
    return `
        <div class="preset-prompt-row" style="border-style:dashed; background:rgba(29,155,240,0.04); flex-direction:column; align-items:stretch;">
            <div style="font-size:12px; font-weight:bold; color:#1d9bf0; margin-bottom:6px;">＋ 新增条目（添加到本预设末尾）</div>
            <div style="display:flex; gap:6px; width:100%; flex-wrap:wrap;">
                <input type="text" id="newPresetPromptName" placeholder="模块名称" style="flex:1; min-width:120px; padding:6px; border:1px solid #1d9bf0; border-radius:4px;">
                <select id="newPresetPromptRole" style="padding:6px; border:1px solid #1d9bf0; border-radius:4px;">
                    <option value="system">系统</option>
                    <option value="user">用户</option>
                    <option value="assistant">AI</option>
                </select>
            </div>
            <textarea id="newPresetPromptContent" placeholder="模块内容，支持 {{char}} {{user}} 等宏" rows="3" style="width:100%; margin-top:6px; padding:6px; border:1px solid #1d9bf0; border-radius:4px; font-family:inherit; box-sizing:border-box;"></textarea>
            <div style="display:flex; gap:8px; align-items:center; margin-top:6px; width:100%; flex-wrap:wrap;">
                <label style="font-size:11px; color:#8b98a5; display:flex; align-items:center; gap:4px;">深度注入<input type="number" id="newPresetPromptDepth" min="0" step="1" value="0" style="width:60px; padding:2px 4px;"></label>
                <label style="font-size:11px; color:#8b98a5; display:flex; align-items:center; gap:4px;">插入位置<select id="newPresetPromptPosition" style="padding:2px 4px; border:1px solid #1d9bf0; border-radius:4px;">
                    <option value="before_persona">人设之前</option>
                    <option value="after_persona" selected>人设之后（默认）</option>
                    <option value="end">提示词末尾</option>
                </select></label>
                <button type="button" class="btn-primary" style="margin:0 0 0 auto; padding:6px 16px;" onclick="addPresetPromptEntryFromForm()">＋ 添加到末尾</button>
            </div>
        </div>`;
}

// 整理时移动已有节点，保留原 data-idx。只有回到原序列表才允许拖动。
const gyPresetViews=new WeakMap();
function gyPresetOrganizer(container,preset){
    const state=gyPresetViews.get(preset)||{grouped:preset.prompts.some(p=>p.gyGroup),query:'',filter:'all',collapsed:new Set()};
    gyPresetViews.set(preset,state);
    const panel=document.createElement('div');
    panel.className='gy-prompt-tools';
    panel.innerHTML=`
        <input type="search" placeholder="搜索条目、正文、分组" aria-label="搜索预设条目">
        <select aria-label="筛选条目"><option value="all">全部</option><option value="on">已启用</option><option value="off">已停用</option><option value="repeat">重复正文</option></select>
        <button type="button" data-mode></button><small aria-live="polite"></small>
        <button type="button" data-duplicates hidden></button>
        <details><summary>批量整理</summary>
            <p>仅操作展开且符合筛选条件的条目。分组不改变提示词顺序。</p>
            <label><input type="checkbox">全选可见条目</label>
            <button type="button" data-action="on">启用所选</button><button type="button" data-action="off">停用所选</button>
            <input type="text" maxlength="60" placeholder="输入新组名或已有组名" aria-label="目标分组">
            <button type="button" data-action="group">移入分组</button><button type="button" data-action="clear">移出分组</button>
        </details>`;
    container.prepend(panel);
    const duplicates=panel.querySelector('[data-duplicates]');
    const search=panel.querySelector('[type=search]'),filter=panel.querySelector('select'),mode=panel.querySelector('[data-mode]');
    const bulk=panel.querySelector('details'),master=bulk.querySelector('input'),target=bulk.querySelector('[type=text]');
    const status=panel.querySelector('small'),groups=new Map(),counts=new Map();
    search.value=state.query;filter.value=state.filter;
    mode.textContent=state.grouped?'按原序查看':'按分组查看';
    mode.onclick=()=>{state.grouped=!state.grouped;renderPresetPromptList(preset)};
    const rows=[...container.querySelectorAll(':scope > .preset-prompt-row[data-idx]')];
    const anchor=rows.at(-1).nextSibling;
    const entries=rows.map(row=>{
        const item=preset.prompts[Number(row.dataset.idx)],key=item.gyGroup||'';
        const body=(item.content||'').trim();
        if(body)counts.set(body,(counts.get(body)||0)+1);
        const pick=document.createElement('input');
        pick.type='checkbox';pick.hidden=true;pick.className='gy-prompt-pick';
        pick.setAttribute('aria-label','选择条目 '+item.name);
        pick.onchange=sync;
        row.append(pick);
        gyRenderEntryRange(row,item,false,[item],()=>{
            gyWorkshopEdits.mark('presets',preset,item);
            saveAllData();
            renderPresetPromptList(preset);
        });
        let section;
        if(state.grouped){
            if(!groups.has(key)){
                const d=document.createElement('details');
                d.className='gy-prompt-group';d.open=!state.collapsed.has(key);
                d.append(document.createElement('summary'));
                d.ontoggle=()=>{
                    if(!d.isConnected)return;
                    if(!state.query&&state.filter==='all'){
                        if(d.open)state.collapsed.delete(key);else state.collapsed.add(key);
                    }
                    sync();
                };
                container.insertBefore(d,anchor);groups.set(key,d);
            }
            section=groups.get(key);section.append(row);
        }
        row.querySelector('[title="启用/禁用这条模块"]').addEventListener('change',refresh);
        return {row,item,key,pick,section,body,text:[item.name,item.content,key].join(' ').toLowerCase()};
    });
    const visible=e=>!e.row.hidden&&(!e.section||e.section.open);
    function sync(){
        const shown=entries.filter(visible);
        for(const e of entries){
            e.pick.hidden=!bulk.open;
            if(!bulk.open||!visible(e))e.pick.checked=false;
            e.row.draggable=!bulk.open&&!state.grouped&&!state.query&&state.filter==='all';
        }
        const n=shown.filter(e=>e.pick.checked).length;
        master.checked=n>0&&n===shown.length;master.indeterminate=n>0&&n<shown.length;
        for(const b of bulk.querySelectorAll('button'))b.disabled=!n;
        status.textContent=bulk.open?'已选 '+n+' / '+shown.length:'匹配 '+entries.filter(e=>!e.row.hidden).length+' / '+entries.length;
    }
    function refresh(){
        const q=state.query.trim().toLowerCase(),f=state.filter,totals=new Map(),activeBodies=new Set();
        let repeats=0;
        for(const e of entries){
            const on=e.item.enabled!==false;
            if(on&&e.body){
                if(activeBodies.has(e.body))repeats++;
                activeBodies.add(e.body);
            }
            e.row.hidden=!e.text.includes(q)||(f==='on'&&!on)||(f==='off'&&on)||(f==='repeat'&&!(counts.get(e.body)>1));
            if(!e.row.hidden)totals.set(e.key,(totals.get(e.key)||0)+1);
        }
        duplicates.hidden=!repeats;
        duplicates.textContent='已启用条目中有 '+repeats+' 条正文重复 · 查看';
        for(const [key,d] of groups){
            d.hidden=!totals.has(key);
            d.firstChild.textContent=(key||'未分组')+' · '+(totals.get(key)||0)+' 条';
            d.open=!!state.query||f!=='all'||!state.collapsed.has(key);
        }
        sync();
    }
    duplicates.onclick=()=>{state.query=search.value='';state.filter=filter.value='repeat';refresh()};
    search.oninput=()=>{state.query=search.value;refresh()};
    filter.onchange=()=>{state.filter=filter.value;refresh()};
    master.onchange=()=>{for(const e of entries)e.pick.checked=visible(e)&&master.checked;sync()};
    bulk.ontoggle=sync;
    for(const b of bulk.querySelectorAll('button'))b.onclick=()=>{
        const action=b.dataset.action,name=target.value.trim();
        if(action==='group'&&!name){target.focus();return}
        for(const e of entries.filter(e=>visible(e)&&e.pick.checked)){
            if(action==='group')e.item.gyGroup=name;
            else if(action==='clear')delete e.item.gyGroup;
            else e.item.enabled=action==='on';
        }
        if(action==='group'){state.grouped=true;state.collapsed.delete(name)}
        gyWorkshopEdits.mark('presets',preset);saveAllData();renderPresetPromptList(preset);
    };
    container.gyRevealPrompt=index=>{
        const e=entries[index];if(!e)return;
        if(e.row.hidden){state.query=search.value='';state.filter=filter.value='all';refresh()}
        if(e.section)e.section.open=true;
    };
    refresh();
}

// 只检查声明及文本，不渲染模板，不读写会话变量，也不按模块名称猜测互斥。
function gyReadPromptLinks(p) {
    const ids=v=>[...new Set([].concat(v??[]).filter(x=>typeof x==='string'||typeof x==='number').map(String).filter(Boolean))];
    const requires=ids(p.requires??p.dependencies),conflicts=ids(p.conflicts);
    const group=typeof p.exclusive_group==='string'?p.exclusive_group.trim():'';
    return { ...(requires.length?{requires}:{}),...(conflicts.length?{conflicts}:{}),...(group?{exclusive_group:group}:{}) };
}
function gyPromptWarnings(items) {
    const byKey=new Map(),groups=new Map(),writers=new Map(),reads=[],notes=new Set();
    for(const item of items){
        const key=String(item.gyLinkKey??item.id);
        byKey.set(key,byKey.has(key)?null:item);
        const on=item.enabled!==false;
        const group=item.gyLinks?.exclusive_group;
        if(on&&group){
            if(!groups.has(group))groups.set(group,[]);
            groups.get(group).push(item.name);
        }
        const text=String(item.content||'').replace(/\{\{\/\/[^}]*\}\}/g,'');
        for(const [,macro,arg] of text.matchAll(/\{\{([a-z][\w-]*)(?:[:：]{1,2}([^{}]*))?\}\}/gi)){
            const name=macro.toLowerCase();
            if(arg&&/^(get|set)(global)?var$|^(add|inc|dec)var$/.test(name)){
                const variable=arg.split(/[:：]{2}/,1)[0].trim();
                const key=(name.includes('global')?'global:':'local:')+variable;
                if(name.startsWith('get')){
                    if(on)reads.push({item,key,variable});
                }else writers.set(key,on||writers.get(key)===true);
            }else if(on&&!/^(char|user|time|date|weekday|random|roll\d*)$/.test(name)){
                notes.add(item.name+' · 未识别的宏 '+macro+'，请核对是否需要扩展');
            }
        }
    }
    for(const row of items){
        if(row.enabled===false)continue;
        for(const key of row.gyLinks?.requires||[]){
            const other=byKey.get(key);
            if(!other)notes.add(row.name+(other===null?' · 依赖标识重复 ':' · 找不到依赖 ')+key);
            else if(other.enabled===false)notes.add(row.name+' · 依赖未开启的「'+other.name+'」');
        }
        for(const key of row.gyLinks?.conflicts||[]){
            const other=byKey.get(key);
            if(other&&other!==row&&other.enabled!==false)notes.add('互斥项同时开启 · '+[row.name,other.name].sort().join('、'));
        }
    }
    for(const [group,names] of groups)if(names.length>1)notes.add('互斥组「'+group+'」同时开启 · '+names.join('、'));
    for(const {item,key,variable} of reads)if(writers.get(key)===false)
        notes.add(item.name+' · 变量「'+variable+'」的写入项均已关闭，可能沿用外部或旧值');
    return [...notes];
}
function gyShowPromptWarnings(container,items){
    if(!container)return;
    let box=container.querySelector('[data-prompt-warnings]');
    const notes=gyPromptWarnings(items);
    if(!notes.length){box?.remove();return}
    if(!box){
        box=document.createElement('details');
        box.dataset.promptWarnings='';
        box.style.cssText='font-size:12px;line-height:1.65;overflow-wrap:anywhere;margin:8px 0';
        container.prepend(box);
    }
    const summary=document.createElement('summary');
    summary.textContent='兼容提醒 · '+notes.length+' 项（按当前开关检查，未自动调整）';
    box.replaceChildren(summary);
    for(const note of notes){
        const line=document.createElement('div');
        line.textContent=note;
        box.append(line);
    }
}
function renderPresetPromptList(preset) {
    const container = document.getElementById('presetPromptList');
    if (!container) return;
    delete container.gyRevealPrompt;
    if (!preset.prompts || preset.prompts.length === 0) {
        container.innerHTML = '<div class="empty-state" style="padding:20px;">还没有提示词模块，用下面的表单添加一条，或从上方导入一份预设 JSON</div>' + renderPresetAddEntryFormHtml();
        return;
    }
    container.innerHTML = preset.prompts.map((item, i) => `
        <div class="preset-prompt-row" draggable="true" data-idx="${i}"
             ondragstart="presetPromptDragStart(event, ${i})"
             ondragover="presetPromptDragOver(event, ${i})"
             ondragleave="presetPromptDragLeave(event)"
             ondrop="presetPromptDrop(event, ${i})"
             ondragend="presetPromptDragEnd(event)">
            <span class="preset-drag-handle" title="按住拖拽调整顺序">⠿</span>
            <input type="checkbox" ${item.enabled !== false ? 'checked' : ''} onchange="togglePresetPromptEnabled('${item.id}', this.checked)" title="启用/禁用这条模块">
            <span class="preset-prompt-name">${escapeHtml(item.name || '未命名模块')}</span>
            <span class="preset-role-badge">${escapeHtml(presetRoleLabels[item.role] || item.role || 'system')}</span>
            <span class="preset-edit-btn" title="编辑内容" onclick="togglePresetPromptEditor(this, '${item.id}')">✏️</span>
            <span class="preset-del-btn" title="删除这条模块" onclick="deletePresetPromptEntry('${item.id}')">🗑️</span>
            <div class="plugin-clamp-wrap" style="width:100%; margin-top:2px;">
                <div class="plugin-clamp-text" style="font-family:monospace; font-size:11px; color:#536471;">${escapeHtml(item.content || '（空）')}</div>
                <span class="plugin-expand-hint" onclick="togglePluginClamp(this)">展开 ▾</span>
            </div>
            <textarea class="preset-prompt-editor" data-prompt-id="${item.id}" style="display:none;" rows="5" placeholder="模块内容，支持 {{char}} {{user}} 等宏" onchange="updatePresetPromptContent('${item.id}', this.value)">${escapeHtml(item.content || '')}</textarea>
            <label class="preset-prompt-editor" data-prompt-id="${item.id}" style="display:none; width:100%; font-size:11px; color:#8b98a5; align-items:center; gap:4px; flex-wrap:wrap;">
                深度注入<input type="number" min="0" step="1" value="${item.injectionDepth || 0}" style="width:60px; padding:2px 4px;" onchange="updatePresetPromptDepth('${item.id}', this.value)">
                （0＝固定放在系统提示词里，>0＝插到聊天记录倒数第N条消息前，仅对聊天回复生效）
            </label>
            <label class="preset-prompt-editor" data-prompt-id="${item.id}" style="display:none; width:100%; font-size:11px; color:#8b98a5; align-items:center; gap:4px;">
                插入位置<select style="padding:2px 4px; border:1px solid #1d9bf0; border-radius:4px;" onchange="updatePresetPromptPosition('${item.id}', this.value)">
                    <option value="before_persona" ${item.position === 'before_persona' ? 'selected' : ''}>人设之前</option>
                    <option value="after_persona" ${(!item.position || item.position === 'after_persona') ? 'selected' : ''}>人设之后（默认）</option>
                    <option value="end" ${item.position === 'end' ? 'selected' : ''}>提示词末尾</option>
                </select>（仅对"深度注入=0"的模块生效，同一位置内仍按上面的拖拽顺序排列）
            </label>
        </div>`).join('') + renderPresetAddEntryFormHtml();
    gyPresetOrganizer(container,preset);
    gyShowPromptWarnings(container,preset.prompts);
}

// 内容默认折叠成两行预览，点铅笔切换成可编辑的大文本框+深度注入设置（跟展开预览是两码事，编辑时始终能看到全文）
function togglePresetPromptEditor(btnEl, promptId) {
    const row = btnEl.closest('.preset-prompt-row');
    if (!row) return;
    const clampWrap = row.querySelector('.plugin-clamp-wrap');
    const editors = row.querySelectorAll('.preset-prompt-editor');
    if (!editors.length) return;
    const showingEditor = editors[0].style.display !== 'none';
    editors.forEach(el => { el.style.display = showingEditor ? 'none' : (el.tagName === 'LABEL' ? 'flex' : 'block'); });
    if (clampWrap) clampWrap.style.display = showingEditor ? 'block' : 'none';
    if (!showingEditor) editors[0].focus();
}

function updatePresetPromptDepth(promptId, value) {
    const preset = getCurrentEditingPreset(); if (!preset) return;
    const item = preset.prompts.find(x => x.id === promptId); if (!item) return;
    item.injectionDepth = Math.max(0, parseInt(value) || 0);
    gyWorkshopEdits.mark('presets',preset,item);
    saveAllData();
}

function updatePresetPromptPosition(promptId, value) {
    const preset = getCurrentEditingPreset(); if (!preset) return;
    const item = preset.prompts.find(x => x.id === promptId); if (!item) return;
    item.position = (value === 'before_persona' || value === 'end') ? value : 'after_persona';
    gyWorkshopEdits.mark('presets',preset,item);
    saveAllData();
}

// ===================== 模块（单条提示词）的增删改查 =====================

function togglePresetPromptEnabled(promptId, checked) {
    const preset = getCurrentEditingPreset(); if (!preset) return;
    const item = preset.prompts.find(x => x.id === promptId); if (!item) return;
    item.enabled = checked;
    gyShowPromptWarnings(document.getElementById('presetPromptList'),preset.prompts);
    gyWorkshopEdits.mark('presets',preset,item);
    saveAllData();
}

function updatePresetPromptContent(promptId, value) {
    const preset = getCurrentEditingPreset(); if (!preset) return;
    const item = preset.prompts.find(x => x.id === promptId); if (!item) return;
    item.content = value;
    gyWorkshopEdits.mark('presets',preset,item);
    saveAllData();
    renderPresetPromptList(preset); // 刷新折叠预览文本
}

function deletePresetPromptEntry(promptId) {
    const preset = getCurrentEditingPreset(); if (!preset) return;
    preset.prompts = preset.prompts.filter(x => x.id !== promptId);
    gyWorkshopEdits.mark('presets',preset);
    saveAllData();
    renderPresetPromptList(preset);
}

// 从列表最下面那个固定表单读取内容，插入到当前预设的末尾（永远加在最后一条，不会插到中间打乱已有顺序）
function addPresetPromptEntryFromForm() {
    const preset = getCurrentEditingPreset();
    if (!preset) { appAlert('请先新建或选中一个预设'); return; }
    const nameEl = document.getElementById('newPresetPromptName');
    const roleEl = document.getElementById('newPresetPromptRole');
    const contentEl = document.getElementById('newPresetPromptContent');
    const depthEl = document.getElementById('newPresetPromptDepth');
    const positionEl = document.getElementById('newPresetPromptPosition');
    const name = (nameEl?.value || '').trim() || '新条目';
    const content = (contentEl?.value || '').trim();
    if (!content) { appAlert('请填写模块内容'); return; }
    if (!preset.prompts) preset.prompts = [];
    const positionVal = positionEl?.value;
    preset.prompts.push({
        id: uidGen('pp'), name, role: (roleEl?.value) || 'system', content, enabled: true,
        injectionDepth: Math.max(0, parseInt(depthEl?.value) || 0),
        position: (positionVal === 'before_persona' || positionVal === 'end') ? positionVal : 'after_persona'
    });
    gyWorkshopEdits.mark('presets',preset,preset.prompts.at(-1));
    saveAllData();
    renderPresetPromptList(preset); // 重新渲染会把表单重新画一遍在最下面（自动清空），方便连续添加
}

// ===================== 拖拽排序（原生 HTML5 drag & drop，仿照同类软件 Prompt Manager 可拖拽列表） =====================

function presetPromptDragStart(ev, idx) {
    presetPromptDragSrcIdx = idx;
    try { ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', String(idx)); } catch (e) {}
    ev.currentTarget.classList.add('dragging');
}
function presetPromptDragOver(ev) {
    ev.preventDefault();
    try { ev.dataTransfer.dropEffect = 'move'; } catch (e) {}
    const row = ev.currentTarget;
    const rect = row.getBoundingClientRect();
    const isAfter = (ev.clientY - rect.top) > rect.height / 2;
    row.classList.toggle('drag-over-bottom', isAfter);
    row.classList.toggle('drag-over-top', !isAfter);
}
function presetPromptDragLeave(ev) {
    ev.currentTarget.classList.remove('drag-over-top', 'drag-over-bottom');
}
function presetPromptDrop(ev, idx) {
    ev.preventDefault();
    ev.currentTarget.classList.remove('drag-over-top', 'drag-over-bottom');
    const preset = getCurrentEditingPreset(); if (!preset) return;
    const from = presetPromptDragSrcIdx;
    presetPromptDragSrcIdx = null;
    if (from === null || from === undefined) return;
    const rect = ev.currentTarget.getBoundingClientRect();
    const isAfter = (ev.clientY - rect.top) > rect.height / 2;
    let to = isAfter ? idx + 1 : idx;
    if (from === to || from === to - 1) return;
    const [moved] = preset.prompts.splice(from, 1);
    if (from < to) to -= 1; // 移除元素后，后面的下标会整体往前挪一位，插入目标要相应修正
    preset.prompts.splice(to, 0, moved);
    gyWorkshopEdits.mark('presets',preset,moved);
    saveAllData();
    renderPresetPromptList(preset);
}
function presetPromptDragEnd(ev) {
    ev.currentTarget.classList.remove('dragging');
    document.querySelectorAll('.preset-prompt-row').forEach(r => r.classList.remove('drag-over-top', 'drag-over-bottom'));
    presetPromptDragSrcIdx = null;
}

// ===================== 预设本身的增删改查/启用切换 =====================

async function createBlankPreset() {
    const name = ((await appPrompt('给新预设起个名字：', '新预设')) || '').trim();
    if (!name) return;
    const preset = { id: uidGen('preset'), name, enabled: aiPresets.length === 0, prompts: [], samplerParams: {} };
    aiPresets.push(preset);
    currentEditingPresetId = preset.id;
    if (preset.enabled) applyPresetSamplerParams(preset);
    gyWorkshopEdits.mark('presets',preset);
    saveAllData();
    renderPresetsPage();
}

function renamePresetFromInput() {
    const preset = getCurrentEditingPreset(); if (!preset) return;
    const input = document.getElementById('presetDetailName');
    const val = input ? input.value.trim() : '';
    preset.name = val || preset.name;
    gyWorkshopEdits.mark('presets',preset);
    saveAllData();
    renderPresetTabs();
}

function duplicatePreset(id) {
    const src = aiPresets.find(p => p.id === id); if (!src) return;
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = uidGen('preset');
    copy.name = (src.name || '预设') + ' 副本';
    copy.enabled = false;
    copy.prompts = (copy.prompts || []).map(p => Object.assign({}, p, { id: uidGen('pp') }));
    // 副本拥有独立的随预设规则。全局规则保持一份，避免同一替换执行两次。
    for(const rule of gyPresetRules(src.id)){
        if(rule.gyFollowPreset)regexScripts.push({...JSON.parse(JSON.stringify(rule)),id:uidGen('rx'),gyPresetSource:copy.id});
    }
    aiPresets.push(copy);
    currentEditingPresetId = copy.id;
    gyWorkshopEdits.mark('presets',copy);
    saveAllData();
    renderPresetsPage();
}

async function deletePreset(id) {
    const preset = aiPresets.find(p => p.id === id); if (!preset) return;
    if (!(await appConfirm(`确定删除预设「${preset.name}」？此操作不可恢复！`))) return;
    aiPresets = aiPresets.filter(p => p.id !== id);
    if (currentEditingPresetId === id) currentEditingPresetId = null;
    saveAllData();
    renderPresetsPage();
}

// 切换"当前使用的预设"——跟同类软件一样是互斥单选，切换的同时把这份预设自带的采样参数同步应用到全局设置
function gyDisableImportedPreset() {
    for (const p of aiPresets) p.enabled=false;
    saveAllData();
    renderPresetsPage();
}
function gyTogglePreset(id) {
    if (getActivePresetObj()?.id === id) gyDisableImportedPreset();
    else setActivePreset(id);
}
function setActivePreset(id) {
    const preset = aiPresets.find(p => p.id === id); if (!preset) return;
    aiPresets.forEach(p => { p.enabled = (p.id === id); });
    applyPresetSamplerParams(preset);
    saveAllData();
    renderPresetsPage();

    appToast('✅ 已切换为使用「' + (preset.name || '') + '」');
}

function updatePresetSamplerField(key, value) {
    const preset = getCurrentEditingPreset(); if (!preset) return;
    if (!preset.samplerParams) preset.samplerParams = {};
    if (value === '' || value === null || value === undefined) {
        delete preset.samplerParams[key];
    } else {
        const num = parseFloat(value);
        preset.samplerParams[key] = isNaN(num) ? value : num;
    }
    gyWorkshopEdits.mark('presets',preset);
    saveAllData();
    // 如果正在编辑的刚好是当前启用中的预设，实时同步到全局采样参数，体验上更接近同类软件"改了立刻生效"
    if (preset.enabled) applyPresetSamplerParams(preset);
}

// 导出成同类软件能直接识别的 Chat Completion 预设格式，方便反向导回同类软件或分享给用其他工具的朋友
function gyPresetRules(id) {
    return (regexScripts||[]).filter(s=>s.gyPresetSource!=null&&String(s.gyPresetSource)===String(id)
        && !s.charScope?.length && typeof s.gyOriginal?.findRegex==='string');
}
function gyExportPresetSource(id) {
    const preset=aiPresets.find(p=>p.id===id);
    if(!preset?.gySourceJSON)return;
    const name=String(preset.name||'preset').replace(/[\\/:*?"<>|]/g,'_');
    saveTextFileForApp(name+'-导入原件.json',preset.gySourceJSON,'application/json');
}
// 只导出规则本身。原作者私有扩展、未收录项和本机角色绑定不进入分享文件。
function gyExportPairedRule(s) {
    const raw=s.gyOriginal;
    const base=mapStRegexScriptItem(raw);
    const placement=[].concat(raw.placement??[]).map(v=>typeof v==='string'?v.trim():v)
        .filter(v=>Number.isInteger(v)||typeof v==='string'&&/^\d+$/.test(v));
    const result={
        ...gyRegexOptions(s,'guyu_'),
        scriptName:s.name,findRegex:base?.find===s.find&&base.flags===s.flags?raw.findRegex:'/'+s.find+'/'+s.flags,replaceString:s.replace||'',
        placement:base?.target===s.target&&placement.length?placement:
            s.target==='user_input'?[1]:s.target==='ai_output'?[2]:s.target==='both'?[1,2]:[-1],
        markdownOnly:s.displayOnly===true,promptOnly:s.promptOnly===true,
        minDepth:s.minDepth??null,maxDepth:s.maxDepth??null,disabled:s.enabled===false||!!s.gyIssue
    };
    if(Array.isArray(raw.trimStrings))result.trimStrings=raw.trimStrings.filter(x=>typeof x==='string');
    if(typeof raw.runOnEdit==='boolean')result.runOnEdit=raw.runOnEdit;
    if(Number.isInteger(raw.substituteRegex))result.substituteRegex=raw.substituteRegex;
    return result;
}
function exportPreset(id,withRules=false) {
    const preset = aiPresets.find(p => p.id === id); if (!preset) return;
    const sp = preset.samplerParams || {};
    const order = (preset.prompts || []).map(p => ({ identifier: p.gyLinkKey??p.id, enabled: p.enabled !== false }));
    const promptsOut = (preset.prompts || []).map(p => Object.assign(
        { identifier: p.gyLinkKey??p.id, name: p.name || '未命名模块', role: p.role || 'system', content: p.content || '' },
        gyReadPromptLinks(p.gyLinks||{}),
        {guyu_position:p.position||'after_persona',...(p.gyEntryScope?{guyu_scope:p.gyEntryScope}:{}),...(p.gyGroup?{guyu_group:p.gyGroup}:{})},
        p.injectionDepth > 0 ? { injection_position: 1, injection_depth: p.injectionDepth } : { injection_position: 0 }
    ));
    const out = {
        temperature: sp.temperature ?? 1,
        top_p: sp.top_p ?? 1,
        top_k: sp.top_k ?? 0,
        frequency_penalty: sp.frequency_penalty ?? 0,
        presence_penalty: sp.presence_penalty ?? 0,
        prompts: promptsOut,
        prompt_order: [{ character_id: 100001, order }]
    };
    if(withRules===true)out.extensions={regex_scripts:gyPresetRules(id).map(gyExportPairedRule)};
    const safeFilename = (preset.name || 'preset').replace(/[\\/:*?"<>|]/g, '_') + (withRules===true?'-含正则':'')+'.json';
    saveTextFileForApp(safeFilename, JSON.stringify(out, null, 2), 'application/json');
}

// ===================== 导入同类软件预设 JSON =====================

let presetImportPendingList = []; // 待确认的模块清单：[{id, name, role, content, enabled}]
let presetImportSourceName = '';
let gyPresetSourcePending = '';
let presetImportSamplerParams = null; // 预设里检测到的采样参数：{temperature, top_p, frequency_penalty, presence_penalty, top_k}，键存在即代表检测到了
let presetImportPendingRegexList = []; // 预设自带的正则脚本：[{id, name, find, flags, replace, isRegex, target, enabled}]，导入预设时默认自动一并挂上
let presetImportIncompatNote = ''; // 导入时发现的"跟本app不完全适配、但仍全部原样导入了"的模块说明（marker占位符/空内容），确认导入前弹窗告知

// 同类软件预设文件的 extensions.regex_scripts 里经常还附带一批"配套正则"（比如清理思维链标签、格式化输出等），
// 这些脚本跟提示词模块是配套设计的，缺了正则很多预设的输出格式会不对，所以要一起解析出来。
// 转换逻辑跟"导入角色卡时顺带识别正则脚本"(js/13-charreply-groupchat-faction-cardimport.js)完全一致，
// 复用同一套 target 判定规则（placement: 1=用户输入, 2=AI输出）和字段映射，保持两处行为一致。
// 🩹 自动修复："状态栏"这类角色卡自带正则脚本，经常是一整条从头串到尾的大正则，要求AI必须严格输出到
// 某个收尾标签（比如 </闻述状态> 或 [/STATUS_END]）才算匹配成功。但AI在内容比较长、字段比较多的时候，
// 经常会漏写这最后一个收尾标签——只要结尾这一小段对不上，前面写得再工整、字段再完整，整条正则依然
// 判定为"没匹配上"，于是完全不转换，原样展示一大段裸文本模板（比如 <角色状态>\n地点：xxx\n... 这种），
// 而不是设计好的HTML卡片。这里在导入的时候就自动探测"pattern末尾是不是这种字面量收尾标签"，如果是，
// 就把它改成"可有可无"（正则里加 (?:...)?，末尾补上$），这样AI哪怕漏写收尾标签，前面已经写好的字段
// 照样能正常转换成卡片；AI乖乖写了收尾标签也完全不受影响。只处理"整条pattern的最末尾"这一种情况，
// 不动中间穿插的标签，并且要求pattern里至少出现过一次"(.*?)"这类非贪婪捕获组才处理——只有这种"结构化
// 字段提取"模板才会有"结尾对不上就整体作废"的风险，避免误伤跟这个问题完全无关的普通替换脚本。
// 判断一条pattern是不是"[TAG](.*?)[/TAG]"或"<xxx>...(.*?)..."这类结构化多字段提取模板——
// 只有这种模板才会有"某个环节对不上就整体作废"的脆弱性，下面两个自动修复都只对这类pattern生效，
// 避免误伤跟状态栏完全无关的普通替换脚本。
function looksLikeFieldExtractionPattern(pattern) {
    return !!pattern && /\(\.\*\??\)|\(\[\\s\\S\]\*\??\)/.test(pattern);
}

// 🐛🐛 关键修复（这一个坑影响面极大，几乎所有同类软件正则都中招）：
// 下面三处"宽松收尾"改写都是把 `收尾标签` 换成 `(?:收尾标签|$)`——意思是"标签写了就在标签处停，
// 标签没写就一直吃到末尾"。问题在于：同类软件导出的 findRegex 绝大多数带 **m 标志**（`/.../gm`），
// 而在 m 模式下 `$` 匹配的是**每一行的行尾**，不是整段文本的末尾。
// 于是 `([\s\S]*?)\s*(?:</Tag>|$)` 里那个**惰性**捕获组，在第一个换行处就能用 `$` 收工——
// 结果只捕获到第一行，标签块剩下的内容全部漏在外面。
//
// 症状就是谢云霄那张卡：<Theater> 里整段私信对话本该被塞进「卷宗纪要」那个折叠框里，
// 实际只吃进了第一行，剩下的对话全露在折叠框外面，看起来就是"状态栏没完全收起来"。
// 多字段状态栏更普遍——最后一个字段永远只剩第一行。
//
// 用 `(?![\s\S])`（后面再没有任何字符了）代替 `$`：这是无歧义的"整段真末尾"断言，
// 不受 m 标志影响，也不需要去猜/改调用方的 flags。
const RX_TRUE_END = '(?![\\s\\S])';

// 存档里已经存着一批用旧写法（`...|$)`）改写过的脚本——它们是在导入那一刻就被改写并存下来的，
// 光改上面的函数只对"以后新导入的"生效，已经导入的卡照样是坏的。启动读档时原地修一遍。
// 只动"整条 pattern 正好以 |$) 结尾"这一种形态——那是上面那三处改写唯一会产出的形状，
// 作者自己手写的 $ 不会长这样（会在别的位置、或者不带这个收尾括号），不会误伤。
function migrateRegexScriptTrueEnd(list) {
    if (!Array.isArray(list)) return list;
    list.forEach(s => {
        if (!s || typeof s.find !== 'string' || !s.isRegex) return;
        if (!s.find.endsWith('|$)')) return;
        s.find = s.find.slice(0, -3) + '|' + RX_TRUE_END + ')';
    });
    return list;
}
function relaxTrailingClosingTagInPattern(pattern) {
    if (!pattern || typeof pattern !== 'string') return pattern;
    if (!looksLikeFieldExtractionPattern(pattern)) return pattern; // 没有"字段捕获组"特征，大概率不是状态栏类模板，跳过

    // 🩹 修复我们自己早前那版"宽松收尾"方案本身还带的一个bug：之前把收尾标签处理成 (?:标签)?$ ——
    // 这要求"要么标签紧贴着字符串真正的末尾、要么干脆没写标签也贴着末尾"。但AI经常习惯在状态栏标签块
    // 后面还接着写一段话题标签（比如#见面前夜）之类的内容，只要标签后面还跟了别的文字，$就永远够不着，
    // 这条正则又会变回"整体作废"。已经是这种旧写法的脚本，这里先原地升级成新写法，不用等重新导入才生效。
    let m = pattern.match(/^([\s\S]*?)\(\?:([\s\S]+?)\)\?\$$/);
    if (m) return `${m[1]}(?:${m[2]}|${RX_TRUE_END})`;

    if (pattern.endsWith('$')) return pattern; // 除了上面那种旧写法，其它自己带$收尾的一律不动，避免误伤

    // 情况1：<xxx>风格的收尾标签，比如 <\/闻述状态> 或 </闻述状态>，前面可能带一个换行转义 \n
    m = pattern.match(/^([\s\S]*?)((?:\\n)?<\\?\/?[^<>\\]+>)$/);
    // 用"标签命中就在那停，标签压根没写就退到字符串末尾"这种两选一写法，而不是"标签可选、然后必须正好是末尾"——
    // 这样即使标签后面还跟着别的文字（话题标签、AI多说的几句话等），也只影响标签之外的部分，不会连累前面
    // 已经正常捕获到的字段内容，也不会导致整条替换因为凑不齐"贴着末尾"这个条件而彻底失效。
    if (m) return `${m[1]}(?:${m[2]}|${RX_TRUE_END})`;

    // 情况2：[/XXX] 或 [XXX_END] 风格的收尾标记（方括号可能被转义成 \[...\]），前面可能带一个换行转义 \n
    m = pattern.match(/^([\s\S]*?)((?:\\n)?\\?\[\\?\/?[A-Za-z_][A-Za-z0-9_]*\\?\])$/);
    if (m) return `${m[1]}(?:${m[2]}|${RX_TRUE_END})`;

    return pattern;
}

// 同类软件单条正则脚本对象 -> 本app正则脚本格式，预设内嵌的regex_scripts和独立导出的正则脚本JSON文件用的是同一套单条字段结构，
// 所以两个导入入口（预设导入 / Git链接导入独立正则脚本文件）共用这一份映射逻辑，不用各写一遍。
// 分类用于预览，不从脚本名推断角色或功能范围。
const gyRegexCategories=['历史回传','思考展示','状态栏','小剧场','HTML 美化','清理隐藏','字段提取','文本替换'];
function gyRegexOptions(s,prefix='gy') {
    const out={};
    if(gyRegexCategories.includes(s.gyCategory))out[prefix==='gy'?'gyCategory':'guyu_category']=s.gyCategory;
    if(Array.isArray(s.gyScenes))out[prefix==='gy'?'gyScenes':'guyu_scenes']=Object.keys(gyWorkshopSurface.scenes).filter(k=>s.gyScenes.includes(k));
    return out;
}
// 旧档的来源 6 曾被标记为不支持。重新检查表达式，仅提供给听雨笺和静态预览，不改旧档。
function gyNoteRule(s) {
    if(s?.target!=='unsupported'||s.gyIssue!=='未支持的来源位置'||!s.gyOriginal)return s;
    const raw=s.gyOriginal,places=[].concat(raw.placement??[]);
    if(!places.length||!places.every(x=>String(x).trim()==='6'))return s;
    const checked=mapStRegexScriptItem({...raw,findRegex:'/'+s.find+'/'+s.flags});
    return checked?.target==='note'&&!checked.gyIssue?{...s,target:'note',gyIssue:''}:s;
}
function gyRegexCategory(s) {
    if(gyRegexCategories.includes(s.gyCategory))return s.gyCategory;
    const label=String(s.name||'')+' '+String(s.find||'').slice(0,2000);
    if(s.promptOnly&&!s.displayOnly)return '历史回传';
    if(s.target==='note'||/思维链|思考|心声|reasoning|mortal(?:think|plan)|(?:p|\[p\])laning\b|<think(?:ing)?>|\bcot\b/i.test(label))return '思考展示';
    if(/状态栏|状态条|状态卡|status(?:bar)?\b/i.test(label))return '状态栏';
    if(/小剧场|番外|theat(?:er|re)/i.test(label))return '小剧场';
    if(/<[a-z][\w-]*(?:\s|>)/i.test(s.replace||''))return 'HTML 美化';
    if(!s.replace)return '清理隐藏';
    if(/\$(?:\d+|<[^>]+>)/.test(s.replace))return '字段提取';
    return '文本替换';
}
function mapStRegexScriptItem(rs) {
    if (!rs || typeof rs.findRegex!=='string' || !rs.findRegex.trim()) return null;
    const placements = rs.placement==null?[]:[].concat(rs.placement).map(x=>String(x).trim());
    const user=placements.includes('1'),actor=placements.includes('2');
    const target = !placements.length || (user&&actor) ? 'both' : user?'user_input':actor?'ai_output':placements.every(x=>x==='6')?'note':'unsupported';
    let { pattern, flags } = parseRegexLiteral(rs.findRegex);
    // 只对会处理"AI输出"的脚本（ai_output/both）做这两层容错，用户自己发的消息不存在这些"AI输出不稳定"的问题。
    if (target !== 'user_input' && looksLikeFieldExtractionPattern(pattern)) {
        try { pattern = relaxTrailingClosingTagInPattern(pattern); } catch (e) { /* 探测失败就用原始pattern，不影响导入 */ }
        // 🩹 补充修复（多字段模板最常踩的坑）：[TAG](.*?)[/TAG] 这种写法里，"."默认不跨行匹配——只要某个
        // 字段的内容和它的闭合标签之间被AI多打了一个换行（内容自动换行、或AI随手多敲了个回车，
        // 在多字段、长内容的状态栏格式里几乎必然会遇到），从这个字段起整条正则就彻底匹配失败，
        // 前面写得再工整也全部原样露出裸文本。这里默认打开dotall(s)标志，让"."也能匹配换行，
        // 一次性堵掉这整类"字段边界多了个回车就导致整体转换失败"的问题。
        if (!flags.includes('s')) flags += 's';
    }
    const depth=v=>Number.isSafeInteger(v)&&v>=0?v:typeof v==='string'&&/^\d+$/.test(v.trim())&&Number.isSafeInteger(+v)?+v:null;
    const minDepth=depth(rs.minDepth),maxDepth=depth(rs.maxDepth);
    const replace=typeof rs.replaceString==='string'?rs.replaceString:'';
    const visual=/<[a-z][\w-]*(?:\s|>)/i.test(replace);
    let issue='';
    if(target==='unsupported')issue='未支持的来源位置';
    else if(minDepth!=null&&maxDepth!=null&&minDepth>maxDepth)issue='深度范围颠倒';
    else {
        issue=gyRegexRisk(pattern);
        if(gyRegexNested(issue))issue='';
        if(!issue)try{new RegExp(pattern,flags)}catch{issue='正则格式错误'}
    }
    const mapped={
        id: 'rx_' + Date.now() + Math.floor(Math.random() * 1000000),
        name: String(rs.scriptName || '导入的正则脚本'),
        gyOriginal:JSON.parse(JSON.stringify(rs)),gyImported:true,
        ...gyRegexOptions({gyCategory:rs.guyu_category,gyScenes:rs.guyu_scenes}),
        gyIssue:issue,
        find: pattern,
        flags,
        replace,
        isRegex: true,
        target,
        enabled: !issue && rs.disabled!==true && rs.disabled!=='true' && rs.enabled!==false,
        // 导入规则按用途临时处理。未指定用途时，HTML 只显示，普通文本两端分别处理。
        displayOnly: rs.markdownOnly===true||rs.promptOnly!==true,
        promptOnly: rs.promptOnly===true||(!visual&&rs.markdownOnly!==true),
        minDepth,maxDepth
    };
    return mapped;
}
function parsePresetRegexScripts(parsed) {
    const raw = [parsed?.extensions?.regex_scripts,parsed?.regex_scripts,parsed?.extensions?.regexScripts,parsed?.regexScripts]
        .find(rows=>Array.isArray(rows)&&rows.length);
    if (!Array.isArray(raw) || raw.length === 0) return [];
    return raw.map(mapStRegexScriptItem).filter(Boolean);
}

async function handlePresetFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    let rawText;
    try {
        rawText = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = e => resolve(e.target.result);
            reader.onerror = e => reject(e);
            reader.readAsText(file, 'UTF-8');
        });
    } catch (e) {
        appAlert('导入失败：读取文件出错');
        event.target.value = '';
        return;
    }

    let parsed;
    try { parsed = JSON.parse(rawText); } catch (e) { appAlert('导入失败：不是合法的 JSON 文件'); event.target.value = ''; return; }

    if(!Array.isArray(parsed?.prompts)&&window.gyTavernExtras?.importFile(parsed,file.name)){event.target.value='';return}
    if (!parsed || !Array.isArray(parsed.prompts)) {
        appAlert('导入失败：这不是同类软件预设格式（没有找到 prompts 数组）。世界书/角色卡请用世界书页面或角色导入功能导入。');
        event.target.value = '';
        return;
    }

    // 预设顶层通常还带着采样参数（sampler），跟本app"设置-采样参数"是同一批字段，能对上的就顺手识别出来，
    // 存进这份预设自己的 samplerParams 里；"设为当前使用"时会自动同步应用（不是每个字段预设里都一定有，只收集实际存在且是数字的）
    const samplerParams = {};
    if (typeof parsed.temperature === 'number') samplerParams.temperature = parsed.temperature;
    if (typeof parsed.top_p === 'number') samplerParams.top_p = parsed.top_p;
    if (typeof parsed.frequency_penalty === 'number') samplerParams.frequency_penalty = parsed.frequency_penalty;
    if (typeof parsed.presence_penalty === 'number') samplerParams.presence_penalty = parsed.presence_penalty;
    if (typeof parsed.top_k === 'number') samplerParams.top_k = parsed.top_k;
    presetImportSamplerParams = Object.keys(samplerParams).length > 0 ? samplerParams : null;

    // prompt_order：只用来查每个模块"默认是否启用 + 深度注入设置"，不再用它来决定显示顺序——
    // 💡 修复：以前是按 order 数组排出一份顺序、order 里没提到的模块再拼在最后，容易导致"文件里明明排在
    // 中间的某个模块，导入后跑到最后面去了"。现在统一按 parsed.prompts 数组本身在文件里出现的原始顺序来排，
    // 不重排、也不再跳过任何一条——对应用户的要求"按预设原有顺序导入不要变动，所有都要导入"。
    const orderGroups = Array.isArray(parsed.prompt_order) ? parsed.prompt_order : [];
    let bestGroup = null;
    orderGroups.forEach(g => { if (g && Array.isArray(g.order) && (!bestGroup || g.order.length > bestGroup.order.length)) bestGroup = g; });
    const orderInfoById = Object.create(null);
    if (bestGroup) bestGroup.order.forEach(o => { if (o && o.identifier !== undefined && o.identifier !== null) orderInfoById[o.identifier] = o; });

    // 同类软件原生的 injection_position===1 代表"深度注入"（插入到聊天记录中间第injection_depth层），
    // 对应本app预设模块的 injectionDepth 字段；injection_position===0（或没有）就是普通固定顺序，depth记0。
    const readInjectionDepth = (p) => (p.injection_position === 1 && typeof p.injection_depth === 'number') ? p.injection_depth : 0;

    // 💡 修复"所有都要导入"：以前 marker占位符（世界书/聊天记录/人设这类同类软件内置插槽，本app是通过别的机制
    // 自动注入等效内容的，不靠这些占位符）和内容为空的模块会被直接跳过、完全不出现在导入列表里，用户根本
    // 看不出"这份预设其实还有几条没导进来"。现在全部原样纳入列表——marker类默认禁用（本app本来就会在别处
    // 自动处理这部分内容，同时启用容易变成重复注入），内容为空的也原样导入（可能是作者故意留白等你自己填），
    // 两类都会计数，在打开确认导入的预览框之前先弹窗说明各有多少条、为什么这样处理。
    let markerCount = 0, emptyCount = 0;
    const modules=parsed.prompts.filter(p=>p&&typeof p==='object');
    const linked=modules.some(p=>Object.keys(gyReadPromptLinks(p)).length);
    try{for(const p of modules)gyReadBookRange(p.guyu_scope)}
    catch(err){appAlert(err.message);event.target.value='';return}
    const list = modules.map(p => {
        const identifier = p.identifier;
        const orderInfo = (identifier !== undefined && identifier !== null) ? orderInfoById[identifier] : null;
        const content = (p.content || '').toString().trim();
        const isMarker = !!p.marker;
        if (isMarker) markerCount++;
        else if (!content) emptyCount++;
        return {
            id: uidGen('pp'),
            ...(linked?{gyLinks:gyReadPromptLinks(p),...(['string','number'].includes(typeof identifier)?{gyLinkKey:String(identifier)}:{})}:{}),
            name: (p.name || (identifier !== undefined && identifier !== null ? String(identifier) : '') || '未命名模块').toString().trim(),
            role: p.role || 'system',
            content,
            enabled: !isMarker && !!content && (orderInfo?.enabled ?? p.enabled)===true,
            injectionDepth: readInjectionDepth(p),
            gyEntryScope:gyReadBookRange(p.guyu_scope),
            position:['before_persona','end'].includes(p.guyu_position)?p.guyu_position:'after_persona',
            gyGroup:typeof p.guyu_group==='string'?p.guyu_group.trim().slice(0,60):'',
            isMarker,
            isEmpty: !isMarker && !content
        };
    });

    if (list.length === 0) { appAlert('导入失败：预设文件里没有找到任何模块条目'); event.target.value = ''; return; }

    presetImportPendingList = list;
    gyPresetSourcePending=rawText;
    const keep=document.getElementById('gyPresetKeepOriginal');
    if(keep)keep.checked=true;
    presetImportPendingRegexList = parsePresetRegexScripts(parsed);
    presetImportSourceName = file.name.replace(/\.json$/i, '');
    presetImportIncompatNote = (markerCount > 0 || emptyCount > 0)
        ? `⚠️ 这份预设里有 ${markerCount + emptyCount} 个模块跟本app不完全适配，但已经全部原样导入了，不会漏掉：\n`
            + (markerCount > 0 ? `· ${markerCount} 个是同类软件内置占位符（世界书/聊天记录/人设等插槽），本app是通过其它机制自动处理这部分内容的，不靠这些占位符——已默认禁用，避免重复注入，需要的话你可以自己看着改成启用。\n` : '')
            + (emptyCount > 0 ? `· ${emptyCount} 个模块内容是空的（可能是预设作者故意留白、等你自己填），已原样导入，默认禁用。\n` : '')
        : '';
    openPresetImportPreviewModal();
    event.target.value = '';
}

function openPresetImportPreviewModal() {
    if (presetImportPendingList.length === 0) return;
    if (presetImportIncompatNote) appAlert(presetImportIncompatNote);
    const nameInput = document.getElementById('presetImportSourceName');
    if (nameInput) nameInput.value = presetImportSourceName || '导入的预设';
    const countEl = document.getElementById('presetImportCount'); if (countEl) countEl.innerText = presetImportPendingList.length;
    renderPresetImportSamplerBlock();
    renderPresetImportRegexBlock();
    renderPresetImportPreviewList();
    openModal('presetImportPreviewModal');
}

function renderPresetImportRegexBlock() {
    const box = document.getElementById('presetImportRegexBlock');
    if (!box) return;
    if (!presetImportPendingRegexList || presetImportPendingRegexList.length === 0) { box.style.display = 'none'; box.innerHTML = ''; return; }
    const targetLabel = { note:'仅听雨笺', ai_output: 'AI输出', user_input: '用户输入', both: '双向' };
    const rows = presetImportPendingRegexList.map((rs,i) => {
        const scopeTag = gyRegexCategory(rs)+' · '+(rs.gyIssue || ((targetLabel[rs.target]||'双向')+' · '+(rs.displayOnly&&rs.promptOnly?'显示和回传':rs.displayOnly?'仅显示':'仅发AI')));
        const visual=rs.displayOnly && /<[a-z][\w-]*(?:\s|>)/i.test(rs.replace);
        return `<label style="display:flex;align-items:flex-start;gap:6px;margin:6px 0;overflow-wrap:anywhere"><input type="checkbox" data-import-rule="${i}" ${rs.enabled&&!visual?'checked':''} ${rs.gyIssue?'disabled':''}><span>${escapeHtml(rs.name)} · ${scopeTag}</span></label>`;
    }).join('');
    box.style.display = 'block';
    box.innerHTML = `<div style="border:1px dashed #1d9bf0; border-radius:8px; padding:8px 10px; margin-bottom:10px; background:rgba(29,155,240,0.03);">
        <label style="display:flex; align-items:center; gap:6px; cursor:pointer; font-size:13px; color:#1d9bf0; font-weight:bold; margin-bottom:4px;">
            <input type="checkbox" id="presetImportApplyRegex" checked> 一并收录 ${presetImportPendingRegexList.length} 条配套正则
        </label>
        <small>勾选要启用的规则，未勾选的仅保存。HTML 美化默认关闭。</small>
        <fieldset style="border:0;min-width:0;padding:0;margin:0">
            <label><input type="checkbox" id="presetImportFollowSource" checked> 仅在使用这份预设时生效</label>
            ${rows}
        </fieldset>
    </div>`;
    box.querySelector('#presetImportApplyRegex').onchange=e=>{box.querySelector('fieldset').disabled=!e.target.checked};
}

function renderPresetImportSamplerBlock() {
    const box = document.getElementById('presetImportSamplerBlock');
    if (!box) return;
    if (!presetImportSamplerParams) { box.style.display = 'none'; box.innerHTML = ''; return; }
    const labelMap = { temperature: '温度 Temperature', top_p: 'Top P', frequency_penalty: '频率惩罚', presence_penalty: '存在惩罚', top_k: 'Top K' };
    const rows = Object.keys(presetImportSamplerParams).map(k => `<span style="display:inline-block; margin:2px 6px 2px 0; padding:2px 8px; border-radius:9999px; background:rgba(29,155,240,0.1); color:#1d9bf0; font-size:12px;">${labelMap[k] || k}: ${presetImportSamplerParams[k]}</span>`).join('');
    box.style.display = 'block';
    box.innerHTML = `<div style="border:1px dashed #1d9bf0; border-radius:8px; padding:8px 10px; margin-bottom:10px; background:rgba(29,155,240,0.03);">
        <div style="font-size:13px; color:#1d9bf0; font-weight:bold; margin-bottom:4px;">🎚️ 检测到采样参数（会作为这份预设自己的参数保存，"设为当前使用"时自动应用到"设置-采样参数"）</div>
        <div>${rows}</div>
    </div>`;
}

function renderPresetImportPreviewList() {
    const container = document.getElementById('presetImportPreviewList');
    if (!container) return;
    container.innerHTML = presetImportPendingList.map((item, i) => `
        <div style="border:1px solid #1d9bf0; border-radius:8px; padding:8px 10px; margin-bottom:8px; background:rgba(29,155,240,0.03);">
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer; margin-bottom:4px; flex-wrap:wrap;">
                <input type="checkbox" ${item.enabled ? 'checked' : ''} onchange="presetImportPendingList[${i}].enabled = this.checked;gyShowPromptWarnings(document.getElementById('presetImportPreviewList'),presetImportPendingList)">
                <span style="font-weight:bold; color:#1d9bf0; font-size:13px;">${escapeHtml(item.name)}</span>
                ${window.gyWorkshopVoices?.candidate(item) ? '<small>创作人格候选 · 导入后可在工坊总览手动引用</small>' : ''}
                <span style="font-size:11px; color:#8b98a5; border:1px solid #8b98a5; border-radius:4px; padding:0 4px;">${escapeHtml(presetRoleLabels[item.role] || item.role)}</span>
                ${item.isMarker ? `<span style="font-size:11px; color:#f91880; border:1px solid #f91880; border-radius:4px; padding:0 4px;" title="同类软件内置占位符，本app通过其它机制自动处理，不需要靠这条">⚠️占位符</span>` : ''}
                ${item.isEmpty ? `<span style="font-size:11px; color:#e0a800; border:1px solid #e0a800; border-radius:4px; padding:0 4px;">⚠️内容为空</span>` : ''}
            </label>
            <div class="plugin-clamp-wrap">
                <div class="plugin-clamp-text" style="font-size:12px; color:#536471; font-family:monospace;">${escapeHtml(item.content)}</div>
                <span class="plugin-expand-hint" onclick="togglePluginClamp(this)">展开 ▾</span>
            </div>
        </div>`).join('');
    gyShowPromptWarnings(container,presetImportPendingList);
}

function setAllPresetImportChecked(checked) {
    presetImportPendingList.forEach(item => item.enabled = checked);
    renderPresetImportPreviewList();
}

function cancelPresetImportPreview() {
    gyPresetSourcePending='';
    presetImportPendingList = [];
    presetImportSamplerParams = null;
    presetImportPendingRegexList = [];
    presetImportIncompatNote = '';
    closeModal('presetImportPreviewModal');
}

function confirmPresetImportAll() {
    if (presetImportPendingList.length === 0) { appAlert('没有可导入的提示词模块'); return; }
    const nameInput = document.getElementById('presetImportSourceName');
    const name = (nameInput && nameInput.value.trim()) || presetImportSourceName || '导入的预设';

    const preset = {
        id: uidGen('preset'),
        name,
        enabled: false,
        prompts: presetImportPendingList.map(({isMarker,isEmpty,...item})=>item),
        samplerParams: presetImportSamplerParams ? Object.assign({}, presetImportSamplerParams) : {}
    };
    if(gyPresetSourcePending&&document.getElementById('gyPresetKeepOriginal')?.checked)
        preset.gySourceJSON=gyPresetSourcePending;
    gyPresetSourcePending='';
    aiPresets.push(preset);
    currentEditingPresetId = preset.id;
    const enabledCount = preset.prompts.filter(p => p.enabled).length;

    // 保留来源和作者原件。收录与启用分开，之后可以按来源查找。
    const applyRegexCheckbox = document.getElementById('presetImportApplyRegex');
    const shouldApplyRegex = !!(presetImportPendingRegexList.length > 0 && (!applyRegexCheckbox || applyRegexCheckbox.checked));
    let importedRegexCount = 0;
    if (shouldApplyRegex) {
        const checks=document.querySelectorAll('#presetImportRegexBlock [data-import-rule]');
        const follow=document.getElementById('presetImportFollowSource')?.checked!==false;
        presetImportPendingRegexList.forEach((rs,i) => {
            regexScripts.push({...rs,gyPresetSource:preset.id,gyFollowPreset:follow,enabled:!rs.gyIssue&&!!checks[i]?.checked});
            importedRegexCount++;
        });
    }

    presetImportPendingList = [];
    presetImportSamplerParams = null;
    presetImportPendingRegexList = [];
    presetImportIncompatNote = '';
    closeModal('presetImportPreviewModal');

    setActivePreset(preset.id); // 导入即启用，和同类软件"导入预设=切换到这份预设"的使用习惯保持一致；不想用可以随时在预设页切回其他预设
    if (document.getElementById('view-presets') && document.getElementById('view-presets').style.display !== 'none') renderPresetsPage();
    if (importedRegexCount > 0 && typeof renderRegexScriptsList === 'function') renderRegexScriptsList();
    if (importedRegexCount > 0) saveAllData();

    let msg = `✅ 已导入并启用预设「${preset.name}」，共 ${preset.prompts.length} 条模块（其中 ${enabledCount} 条按预设自带的启用状态默认勾选）。`;
    if (importedRegexCount > 0) msg += `\n已收录 ${importedRegexCount} 条配套正则，启用 ${regexScripts.slice(-importedRegexCount).filter(s=>s.enabled).length} 条。可在 AI 增强功能里调整。`;
    msg += '\n可以到"预设"页面继续调整每条模块的开关/顺序/内容，或整体切换到其它预设。';
    appAlert(msg);
}
