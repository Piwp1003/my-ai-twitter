/* ============================================================
   js/51 —— 💭 听雨笺
   ------------------------------------------------------------
   总开关：设置 → 思维链识别与处理 →「💭 听雨笺」，也可以在收纳盒顶上直接开关。**默认关**。

   关着：跟以前一模一样，各处照旧把思维链剥掉扔掉。
   开着：各处照旧剥掉（正文、状态栏、JSON 解析一律不受影响），
         但剥下来的那段收进这里，按"哪个功能 / 什么时候 / 哪个模型"记好。
         · 🧩 小功能 →「💭 听雨笺」：全部记录，按功能筛选、搜索、复制、删除
         · 聊天气泡上方时间旁边一个很小的 💭：点开就是这一轮的思考

   捕获在 js/01（gyCollectReasoning / gyVaultCapture），这里只管存和看。
   存在单独的 IndexedDB 库（gyReasoningVault），不进主存档——
   思考文字又多又长，塞进主存档会拖慢每一次 saveAllData 和云同步。
   全部保留，不自动删；要清就在收纳盒里手动清。
   ============================================================ */
(function () {
    'use strict';

    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    let store = null;
    try {
        if (typeof localforage !== 'undefined' && localforage.createInstance)
            store = localforage.createInstance({ name: 'gyReasoningVault', storeName: 'entries' });
    } catch (e) { store = null; }

    // 记录的 id 里直接带着 取件码|时间|功能名，这样列表、筛选、气泡上的 💭 都只读 keys()，
    // 不用把几千条思考正文全读出来。
    const SEP = '|';
    const mkId = (rec) => [rec.key || 'x', rec.t, encodeURIComponent(rec.feature || '其它'), Math.random().toString(36).slice(2, 7)].join(SEP);
    const parseId = (id) => { const p = String(id).split(SEP); return { id, key: p[0] === 'x' ? '' : p[0], t: +p[1] || 0, feature: decodeURIComponent(p[2] || '%E5%85%B6%E5%AE%83') }; };

    function activeIds(){
        const hidden=new Set();
        for(const c of myCharacters)for(const a of c.archivedChats||[]){
            if(a.line?.reasonKeys){for(const key of a.line.reasonKeys)hidden.add(key)}
            else for(const m of a.messages||[])if(m.reasoningKey)hidden.add(m.reasoningKey);
        }
        return hidden.size?IDS.filter(id=>!hidden.has(parseId(id).key)):IDS;
    }
    let IDS = [];                 // 全部记录的 id（新的在前）
    const KEYS = new Set();       // 有思考的取件码，给气泡上的 💭 用
    let ready = false;
    const recent = [];            // 最近收进来的文字指纹，防同一段被两条路径各收一次

    async function loadIndex() {
        if (!store) { ready = true; return; }
        try {
            const ks = await store.keys();
            const metas = ks.map(parseId).sort((a, b) => b.t - a.t);
            IDS = metas.map(m => m.id);
            metas.forEach(m => { if (m.key) KEYS.add(m.key); });
        } catch (e) { console.warn('[听雨笺] 读索引失败：', e); }
        ready = true;
        // js/51 加载前就收到的，补存进去
        const pend = window.__gyVaultPending || [];
        window.__gyVaultPending = [];
        for (const r of pend) await sink(r);
        refreshChatSoon();
    }

    let chatTimer = null;
    function refreshChatSoon() {
        clearTimeout(chatTimer);
        chatTimer = setTimeout(() => {
            try {
                const v = document.getElementById('view-chat');
                if (v && v.style.display !== 'none' && typeof renderChatMessages === 'function') renderChatMessages();
            } catch (e) {}
        }, 400);
    }

    async function sink(rec) {
        try {
            if (!rec || !rec.text || !rec.text.trim()) return;
            if (!ready) await indexReady;
            const fp = rec.text.length + ':' + rec.text.slice(0, 80) + rec.text.slice(-80);
            const now = Date.now();
            while (recent.length && now - recent[0].t > 60000) recent.shift();
            const dup = recent.find(r => r.fp === fp);
            if (dup) {
                // 同一段已经收过了；这次如果带着取件码而上次没有，就补一条轻量关联，让气泡的 💭 能找到它
                if (rec.key && rec.key !== dup.key) { dup.key = rec.key; } else return;
            }
            recent.push({ t: now, fp, key: rec.key || '' });
            const id = mkId(rec);
            if (!store) return false;
            await store.setItem(id, rec);
            IDS.unshift(id);
            const keep=+window.gyVaultRetentionLimit||0; if(keep>0&&IDS.length>keep){const removed=activeIds().slice(keep), gone=new Set(removed);IDS=IDS.filter(id=>!gone.has(id));if(store)await Promise.all(removed.map(k=>store.removeItem(k)));KEYS.clear();IDS.forEach(k=>{const key=parseId(k).key;if(key)KEYS.add(key)});}
            if (rec.key) { KEYS.add(rec.key); refreshChatSoon(); }
            const m = document.getElementById(MID);
            if (m && !m.__keyMode) { m.__dirty = true; const b = m.querySelector('.gyrv-new'); if (b) b.style.display = ''; }
            return true;
        } catch (e) { console.warn('[听雨笺] 存入失败（不影响正常使用）：', e); }
    }
    window.gyReasoningVaultSink = sink;
    window.gyRefreshNoteLinks = refreshChatSoon;

    /* ---------- 聊天气泡上的 💭 ---------- */
    window.gyVaultChipHtml = function (key, story=false) {
        try {
            if (typeof reasoningVaultOn === 'undefined' || !reasoningVaultOn) return '';
            if (!String(key || '').startsWith('note_')) return '';
            const missing=!KEYS.has(key);
            if (missing && !window.gyBuiltinsPreset?.canRecover(key)) return '';
            return `<button type="button" class="gyrv-chip" title="查看本轮预设输出" data-round="${esc(key)}" onclick="event.stopPropagation();gyVaultOpenKey(this.dataset.round)">${missing?'补写雨前':story?'雨前 · 听雨笺':'听雨笺'} ›</button>`;
        } catch (e) { return ''; }
    };

    /* ---------- 开关 ---------- */
    window.gyVaultSetOn = function (on) {
        reasoningVaultOn = !!on;
        if (!on) window.gyBuiltinsPreset?.clearMissing();
        try { if (typeof saveAllData === 'function') saveAllData(); } catch (e) {}
        const t = document.getElementById('reasoningVaultToggle'); if (t) t.checked = reasoningVaultOn;
        const m = document.getElementById(MID); if (m) { const x = m.querySelector('.gyrv-sw input'); if (x) x.checked = reasoningVaultOn; }
        refreshChatSoon();
    };

    /* ---------- 收纳盒弹窗 ---------- */
    const MID = 'gyReasoningVaultModal';
    const PAGE = 30;
    function close() { const m = document.getElementById(MID); if (m) m.remove(); }
    window.gyVaultClose = close;

    const fmtTime = (t) => {
        const d = new Date(t), p = n => String(n).padStart(2, '0');
        return `${d.getMonth() + 1}月${d.getDate()}日 ${p(d.getHours())}:${p(d.getMinutes())}`;
    };

    function usageDetails(rec){
        const u=rec.usage;
        if(!u||!Array.isArray(u.entries)||!Array.isArray(u.adapt))return '';
        return `<details class="gyrv-usage"><summary>本次生效 · ${esc(u.mode)} · ${esc(u.task)}</summary>
            <div>适配与检查　${esc(u.adapt.join('、')||'未追加')}</div>
            <div>内置条目　${esc(u.entries.join('、'))}</div></details>`;
    }
    // 没有配套排版时按预设名分配一款本地笺纸。不添加正则、不改收纳原文。
    // 从同一来源的排版中选取静态属性。只读声明，不执行助手代码或加载字体与背景资源。
    const helperPaper=new WeakMap();
    function sourcePaper(preset,scene){
        const visual=regexScripts.filter(s=>String(s.gyPresetSource)===String(preset.id)&&s.displayOnly&&
            !s.gyIssue&&!s.charScope?.length&&!s.gyNoteStyleOff&&(!scene||gyRegexInScene(s,scene))&&
            (s.enabled!==false||s.gyOriginal&&![true,'true'].includes(s.gyOriginal.disabled)&&s.gyOriginal.enabled!==false));
        const rule=visual.find(s=>/摘要/.test(s.name)&&/border-left/.test(s.replace))||
            visual.find(s=>/interlude-container-final|choice-container|mygo-container/.test(s.replace));
        let css=rule?.replace||'',source=rule?.name;
        if(!css&&preset.gySourceJSON){
            if(!helperPaper.has(preset)){
                let item;
                try{
                    const scripts=JSON.parse(preset.gySourceJSON).extensions?.tavern_helper?.scripts;
                    const script=scripts?.find(x=>x.enabled!==false&&x.content?.includes('.sb-container'));
                    if(script)item={css:script.content,source:script.name};
                }catch{}
                helperPaper.set(preset,item);
            }
            const helper=helperPaper.get(preset);
            if(helper){css=helper.css;source=helper.source}
        }
        if(!css)return;
        const read=selector=>{
            const at=css.indexOf('.'+selector);
            if(at<0)return '';
            return css.slice(at).match(/^[^{]{0,48}\{([^}]+)}/)?.[1]||'';
        };
        let box,title,body;
        if(css.includes('.sb-container')){
            box=read('sb-container');title=read('sb-title');body=read('sb-body-text');
        }else if(css.includes('mygo-container')){
            const theme=css.match(/mygo-container\s+(theme-[a-z]+)/)?.[1]||css.match(/\.(theme-[a-z]+)\s*\{--c-color/)?.[1];
            box=read('mygo-container')+read(theme);
            const color=box.match(/--c-color:\s*([^;]+)/)?.[1];
            if(color)box+=';color:'+color;
            title=read('choice-btn');
        }else if(css.includes('interlude-container-final')){
            box=read('interlude-container-final');title=read('main-title-final');body=read('left-column');
        }else if(css.includes('choice-container')){
            box=read('choice-container')+';'+read('choice-toggle');title=read('choice-toggle');
        }else{
            const inline=[...css.matchAll(/style="([^"]+)"/g)].map(x=>x[1]);
            box=inline.find(v=>v.includes('border-left:'));title=inline.find(v=>v.includes('letter-spacing'));
            body=inline.find(v=>v.includes('line-height')&&v.includes('font-size:12px'));
        }
        if(box||title||body)return {box,title,body,source};
    }
    function borrow(el,text){
        for(const chunk of String(text||'').replace(/\/\*[\s\S]*?\*\//g,'').split(';')){
            const at=chunk.indexOf(':');
            const prop=chunk.slice(0,at).trim();
            if(!/^(?:background(?:-color)?|color|border(?:-(?:radius|left|color|bottom))?|box-shadow|font-(?:family|weight)|letter-spacing|line-height)$/.test(prop))continue;
            const val=chunk.slice(at+1).replace(/!important/g,'').replace(/var\(--[\w-]+,\s*([^()]+)\)/g,'$1').trim();
            if(!val||val.length>210||/url|image|attr\(|var\(|[\\@{}]/i.test(val))continue;
            if(prop.startsWith('background')&&!CSS.supports('color',val)&&!/^linear-gradient\([\w\s#.,()%+-]+\)$/.test(val))continue;
            el.style.setProperty(prop,val);
        }
    }
    window.gyNotePaper=function(host,name,text,preset,scene){
        const theme=preset&&sourcePaper(preset,scene);
        const colors=[['#204e66','#eef7ff'],['#6b4769','#fff3fb'],['#485342','#f3f7e9'],['#6e4927','#fff6e8'],['#524479','#f6f3ff']];
        let seed=0;
        for(const c of name)seed=(seed*31+c.codePointAt(0))>>>0;
        const [ink,paper]=colors[seed%colors.length];
        const card=document.createElement('article'),head=document.createElement('header'),content=document.createElement('div');
        card.className='gy-note-paper';
        card.style.cssText='border-radius:12px;border-left:4px solid '+ink+';padding:14px;background:'+paper+';color:'+ink+';overflow-wrap:anywhere;text-align:left';
        head.style.cssText='font-size:12px;font-weight:bold;letter-spacing:.04em;padding-bottom:8px;border-bottom:1px solid currentColor';
        head.textContent=name+' · 谷雨笺纸';
        content.style.cssText='white-space:pre-wrap;line-height:1.8;margin-top:10px;font-size:15px';
        if(theme){
            card.dataset.origin=theme.source;
            card.style.background='#fff';card.style.color='#28333c';card.style.borderLeft='none';
            borrow(card,theme.box);borrow(head,theme.title);borrow(content,theme.body);
            head.textContent=name+' · 听雨笺';
            head.title='沿用 '+theme.source;
        }
        content.textContent=text;
        card.append(head,content);host.replaceChildren(card);
    };

    // 只对展开的单条记录试排。绑定生成时的来源，不把样式或 HTML 写回正文。
    async function styleNote(body,rec){
        if(rec?.presetId==null||!body?.isConnected||!window.gyVisualPreview)return;
        const scene=rec.noteScene||'chat',surface=window.gyWorkshopSurface;
        if(!surface?.on(scene,'regex')||!surface.on(scene,'html')||!surface.on(scene,'note'))return;
        const preset=aiPresets.find(p=>String(p.id)===rec.presetId);
        if(!preset)return;
        const fallback=()=>window.gyNotePaper(body,preset.name||'导入预设',rec.text,preset,scene);
        const tag=rec.noteTag||'think';
        const wrap=k=>'<'+k+'>'+rec.text+'</'+k+'>';
        const raw=/^planing$/i.test(tag)?'<'+tag+'>\n'+rec.text+'\n</'+tag+'>':tag.startsWith('[')?tag+rec.text+'[/'+tag.slice(1):tag==='subtext'?'<thinking><!-- begin_of_Subtext_think -->'+rec.text+'<!-- end_of_Subtext_think --></thinking>':
            tag==='legacy'?'<!-- Start the ECoT --><thinking>'+rec.text+'</thinking><!-- End the ECoT -->':wrap(tag);
        const rules=regexScripts.filter(s=>s&&String(s.gyPresetSource)===rec.presetId).map(gyNoteRule).filter(s=>s.displayOnly&&s.isRegex&&
            !s.gyIssue&&!s.charScope?.length&&!(s.minDepth>0)&&['both','ai_output','note'].includes(s.target)&&gyRegexInScene(s,scene)&&
            (gyRegexCategory(s)==='思考展示'||/subtext_think|ecot|<cot>|chain_of_thought|雨前|思考过程/i.test(s.find))&&
            /<[a-z][\w-]*(?:\s|>)/i.test(s.replace||'')&&
            (s.enabled!==false||window.gyDressVisual?.selected(s,scene)||
             (!s.gyNoteStyleOff&&s.gyOriginal&&![true,'true'].includes(s.gyOriginal.disabled)&&s.gyOriginal.enabled!==false)));
        if(!rules.length)return fallback();
        const ctrl=new AbortController();
        try{
            const dedicated=rules.filter(s=>s.target==='note');
            const candidates=new Set(dedicated.length?[rec.text]:[raw]);
            if(!dedicated.length)for(const s of rules){
                const m=/<(think|thinking|cot|ecot|雨前|思考|思考过程)>/i.exec(s.find);
                if(m)candidates.add(wrap(m[1]));
            }
            for(const source of candidates){
                if(!body.isConnected)return;
                const html=await gyVisualPreview.previewRules(source,dedicated.length?dedicated:rules,ctrl.signal);
                if(!body.isConnected)return;
                if(!html||html===source||!/<(?:article|div|details|p|span|b|section|header|table|strong)\b/i.test(html))continue;
                const card=document.createElement('div');
                gyVisualPreview.staticCard(card,html,{note:true});
                const original=document.createElement('details');
                original.innerHTML='<summary>查看原文</summary><div></div>';
                original.lastChild.textContent=rec.text;
                body.replaceChildren(card,original);
                return;
            }
        }catch{}finally{ctrl.abort()}
        if(body.isConnected)fallback();
    }

    function entryHtml(meta, rec, open) {
        if (!rec) return '';
        const sub = [rec.model, rec.via].filter(Boolean).map(esc).join(' · ');
        const preview = esc(rec.text.replace(/\s+/g, ' ').slice(0, 60));
        return `<details class="gyrv-item" data-id="${esc(meta.id)}"${open ? ' open' : ''}>
            <summary><span class="gyrv-tag">${esc(meta.feature)}</span><span class="gyrv-time">${fmtTime(meta.t)}</span>
                <span class="gyrv-pv">${preview}</span></summary>
            <div class="gyrv-meta">${sub}${sub ? ' · ' : ''}${rec.text.length} 字
                <span class="gyrv-ops"><button type="button" onclick="gyVaultCopy(this)">复制</button><button type="button" onclick="gyVaultDel(this)">删除</button></span></div>
            ${usageDetails(rec)}<div class="gyrv-body">${esc(rec.text)}</div>
        </details>`;
    }

    async function getRec(id) { try { return store ? await store.getItem(id) : null; } catch (e) { return null; } }

    function filtered(m) {
        const f = m.__feat || '';
        return activeIds().filter(id=>!f||parseId(id).feature===f);
    }

    async function renderList(m, reset) {
        const box = m.querySelector('.gyrv-list');
        if (reset) { m.__shown = 0; box.innerHTML = ''; }
        const q = (m.__q || '').trim().toLowerCase();
        const ids = filtered(m);
        let html = '', added = 0;
        while (m.__shown < ids.length && added < PAGE) {
            const id = ids[m.__shown++];
            const rec = await getRec(id);
            if (!rec) continue;
            if (q && !(rec.text.toLowerCase().includes(q) || (rec.feature || '').toLowerCase().includes(q))) continue;
            html += entryHtml(parseId(id), rec, false); added++;
        }
        box.insertAdjacentHTML('beforeend', html);
        for(const item of box.querySelectorAll('details.gyrv-item:not([data-style-bound])')){
            item.dataset.styleBound='1';
            item.addEventListener('toggle',async()=>{
                if(item.open)await styleNote(item.querySelector('.gyrv-body'),await getRec(item.dataset.id));
            },{once:true});
        }
        const more = m.querySelector('.gyrv-more');
        if (more) more.style.display = m.__shown < ids.length ? '' : 'none';
        if (!box.children.length) box.innerHTML = `<div class="gyrv-empty">${IDS.length ? '没有符合条件的记录。' :
            (reasoningVaultOn ? '还没收到思考内容。等角色下一次回复就有了——前提是你用的模型/预设会输出思考。' :
                '听雨笺尚未开启。开启后会随聊天回复保存预设输出。')}</div>`;
        const cnt = m.querySelector('.gyrv-count'); if (cnt) cnt.textContent = `共 ${activeIds().length} 条`;
        const nb = m.querySelector('.gyrv-new'); if (nb) nb.style.display = 'none';
    }

    function featureOptions() {
        const seen = new Map();
        activeIds().forEach(id => { const f = parseId(id).feature; seen.set(f, (seen.get(f) || 0) + 1); });
        return [...seen.entries()].sort((a, b) => b[1] - a[1])
            .map(([f, n]) => `<option value="${esc(f)}">${esc(f)}（${n}）</option>`).join('');
    }

    function shell(title, inner) {
        close();
        const m = document.createElement('div');
        m.id = MID; m.className = 'modal-overlay'; m.style.display = 'flex'; m.style.zIndex = '3200';
        m.innerHTML = `<div class="modal-box gyrv-box"><h2 style="margin-top:0;">${title}</h2>${inner}
            <div style="text-align:right; margin-top:12px;"><button type="button" class="btn-cancel" onclick="gyVaultClose()">关闭</button></div></div>`;
        m.addEventListener('click', ev => { if (ev.target === m) close(); });
        document.body.appendChild(m);
        return m;
    }

    function diagHtml() {
        let L = window.__gyVaultDiag;
        try { if (!L) L = JSON.parse(localStorage.getItem('gy_vault_diag') || '[]'); } catch (e) { L = []; }
        if (!L || !L.length) return `<div class="gyrv-empty">${reasoningVaultOn ? '开关打开之后还没有请求过。让角色回一条消息再来看。' : '听雨笺已关闭。'}</div>`;
        return `<div class="gyrv-diag-tip">"认出思考 0 段"＝模型这次没把思考发回来（很多模型/中转默认不返回思考，或者预设没让它想），这种时候收纳盒里就是空的。
            "状态栏：没有"＝这次回复里没找到状态栏那一截。把这里截图发我，我能看出卡在哪。</div>` + L.map(d => `
            <div class="gyrv-diag-i">
              <div class="gyrv-diag-h"><b>${esc(d.f)}</b><span>${fmtTime(d.t)}</span><span>${esc(d.m)}</span><span>${esc(d.via)}</span></div>
              <div class="gyrv-diag-tags"><i class="${d.n ? 'ok' : 'no'}">认出思考 ${d.n} 段</i><i class="${d.st ? 'ok' : 'no'}">状态栏：${d.st ? '有' : '没有'}</i><i>共 ${d.len} 字</i></div>
              <pre>${esc(d.head)}${d.tail ? '\n……\n' + esc(d.tail) : ''}</pre>
            </div>`).join('');
    }
    window.gyVaultOpen = async function () {
        if (!ready) await new Promise(r => { const iv = setInterval(() => { if (ready) { clearInterval(iv); r(); } }, 100); });
        const m = shell('💭 听雨笺', `
            <div class="gyrv-top">
                <label class="gyrv-sw"><input type="checkbox" ${reasoningVaultOn ? 'checked' : ''} onchange="gyVaultSetOn(this.checked)"> 收纳预设输出</label>
                <span class="gyrv-count"></span>
            </div>
            <div class="gyrv-hint">收纳内置和导入预设单独输出的内容，不读取模型原生推理。导入记录优先用来源预设的思考样式静态展示，未匹配时显示原文。</div>
            <div class="gyrv-bar">
                <select class="gyrv-feat" onchange="gyVaultFilter(this.value)"><option value="">全部功能</option>${featureOptions()}</select>
                <input class="gyrv-q" type="search" placeholder="搜索预设输出…" oninput="gyVaultSearch(this.value)">
            </div>
            <button type="button" class="gyrv-new" style="display:none" onclick="gyVaultRefresh()">有新记录，点这里刷新</button>
            <div class="gyrv-list"></div>
            <button type="button" class="gyrv-more" style="display:none" onclick="gyVaultMore()">再加载 ${PAGE} 条</button>
            <div class="gyrv-foot"><button type="button" class="gyrv-danger" onclick="gyVaultClearAll()">清空全部记录</button></div>`);
        m.__feat = ''; m.__q = '';
        await renderList(m, true);
    };

    window.gyVaultOpenKey = async function (key) {
        if (!String(key || '').startsWith('note_')) return;
        const ids = activeIds().filter(id => parseId(id).key === key);
        const m = shell('听雨笺', '<div class="gyrv-list gyrv-round" aria-live="polite">正在读取本轮预设输出…</div>');
        m.__keyMode = true;
        const box = m.querySelector('.gyrv-list');
        const records = await Promise.all(ids.map(getRec));
        if (!m.isConnected) return;
        box.replaceChildren();
        records.forEach((rec,i)=>{
            if (!rec || !rec.text) return;
            const item = document.createElement('section');
            item.className = 'gyrv-item';
            item.dataset.id = ids[i];
            item.innerHTML = '<div class="gyrv-meta"><span></span><span class="gyrv-ops"><button type="button" onclick="gyVaultCopy(this)">复制</button></span></div><div class="gyrv-body"></div>';
            item.querySelector('.gyrv-meta span').textContent = [rec.feature,fmtTime(parseId(ids[i]).t)].filter(Boolean).join(' · ');
            const body=item.querySelector('.gyrv-body');
            body.textContent=rec.text;
            body.insertAdjacentHTML('beforebegin',usageDetails(rec));
            box.append(item);
            styleNote(body,rec);
        });
        if (!box.childElementCount && window.gyBuiltinsPreset?.canRecover(key)) {
            const hint=document.createElement('p'), retry=document.createElement('button');
            hint.textContent='本轮没有返回「雨前」。可将本轮回复或章节发给原模型补写，另计一次请求。补写会单独标记，原文不变。';
            retry.className='btn-primary';retry.textContent='补写雨前';
            retry.onclick=async()=>{
                retry.disabled=true;retry.textContent='正在补写…';
                try {
                    await window.gyBuiltinsPreset.recover(key);
                    if(m.isConnected) window.gyVaultOpenKey(key);
                    document.querySelectorAll('.gyrv-chip').forEach(el=>{
                        if(el.dataset.round===key && KEYS.has(key)) el.textContent='听雨笺 ›';
                    });
                } catch(e){hint.textContent=e.message;retry.disabled=false;retry.textContent='重试';}
            };
            box.append(hint,retry);
        } else if (!box.childElementCount) box.textContent = '本轮没有可查看的记录。';
    };

    window.gyVaultFilter = function (f) { const m = document.getElementById(MID); if (!m) return; m.__feat = f; renderList(m, true); };
    let qTimer = null;
    window.gyVaultSearch = function (q) {
        clearTimeout(qTimer);
        qTimer = setTimeout(() => { const m = document.getElementById(MID); if (!m) return; m.__q = q; renderList(m, true); }, 250);
    };
    window.gyVaultMore = function () { const m = document.getElementById(MID); if (m) renderList(m, false); };
    window.gyVaultRefresh = function () {
        const m = document.getElementById(MID); if (!m) return;
        const sel = m.querySelector('.gyrv-feat');
        if (sel) { const v = sel.value; sel.innerHTML = `<option value="">全部功能</option>${featureOptions()}`; sel.value = v; }
        renderList(m, true);
    };

    window.gyVaultCopy = async function (btn) {
        const it = btn.closest('.gyrv-item'); if (!it) return;
        const rec = await getRec(it.dataset.id); if (!rec) return;
        try { await navigator.clipboard.writeText(rec.text); btn.textContent = '已复制'; }
        catch (e) {
            const ta = document.createElement('textarea'); ta.value = rec.text; document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); btn.textContent = '已复制'; } catch (e2) { btn.textContent = '复制失败'; }
            ta.remove();
        }
        setTimeout(() => { btn.textContent = '复制'; }, 1500);
    };
    window.gyVaultDel = async function (btn) {
        const it = btn.closest('.gyrv-item'); if (!it) return;
        const id = it.dataset.id;
        try { if (store) await store.removeItem(id); } catch (e) {}
        IDS = IDS.filter(x => x !== id);
        const k = parseId(id).key;
        if (k && !IDS.some(x => parseId(x).key === k)) KEYS.delete(k);
        it.remove();
        const m = document.getElementById(MID); const cnt = m && m.querySelector('.gyrv-count'); if (cnt) cnt.textContent = `共 ${activeIds().length} 条`;
        refreshChatSoon();
    };
    window.gyVaultListMeta = () => activeIds().map(parseId);
    window.gyVaultReadRecord = getRec;
    window.gyVaultWriteRecord = async (id, text) => { const rec=await getRec(id); if(rec&&store){rec.text=String(text);await store.setItem(id,rec);} };
    window.gyVaultRemoveRecord = async id => { if(store)await store.removeItem(id);IDS=IDS.filter(x=>x!==id);const k=parseId(id).key;if(k&&!IDS.some(x=>parseId(x).key===k))KEYS.delete(k);refreshChatSoon(); };
    window.gyVaultClearAll = async function () {
        const visible=new Set(activeIds());
        if(!visible.size||!confirm('确定清空当前可见的 '+visible.size+' 条记录？已归档聊天关联的记录保留。'))return;
        if(store)for(const id of visible)await store.removeItem(id);
        IDS=IDS.filter(id=>!visible.has(id));
        KEYS.clear();
        IDS.forEach(id=>{const key=parseId(id).key;if(key)KEYS.add(key)});
        window.gyBuiltinsPreset?.clearMissing();
        const m = document.getElementById(MID); if (m) renderList(m, true);
        refreshChatSoon();
    };

    /* ---------- 样式（不占 style.css，跟着模块走）---------- */
    const css = `
.gyrv-chip { display:inline-flex !important; align-items:center; gap:4px; margin:4px 0 2px; padding:3px 10px; font-size:11.5px; line-height:1.4;
  border-radius:999px; cursor:pointer; user-select:none; color:var(--gy-accent,#1d9bf0); background:rgba(29,155,240,.08);
  border:1px solid rgba(29,155,240,.25); opacity:.85; transition:opacity .15s, background .15s; visibility:visible !important; }
.gyrv-chip:hover, .gyrv-chip:active { opacity:1; background:rgba(29,155,240,.16); }
.gyrv-diag{margin-top:12px;border:1px dashed rgba(139,152,165,.5);border-radius:10px;padding:6px 10px;}
.gyrv-diag summary{cursor:pointer;font-size:13px;font-weight:600;}
.gyrv-diag-tip{font-size:12px;opacity:.65;line-height:1.7;margin:6px 0;}
.gyrv-diag-i{border-top:1px solid rgba(139,152,165,.2);padding:8px 0;}
.gyrv-diag-h{display:flex;gap:8px;flex-wrap:wrap;font-size:12px;}
.gyrv-diag-h span{opacity:.55;}
.gyrv-diag-tags{display:flex;gap:6px;margin:4px 0;flex-wrap:wrap;}
.gyrv-diag-tags i{font-style:normal;font-size:11.5px;padding:1px 8px;border-radius:99px;background:rgba(139,152,165,.15);}
.gyrv-diag-tags i.ok{background:rgba(0,186,124,.15);color:#00a36c;}
.gyrv-diag-tags i.no{background:rgba(249,24,128,.12);color:#e0245e;}
.gyrv-diag-i pre{margin:0;white-space:pre-wrap;word-break:break-all;font-size:11.5px;max-height:160px;overflow:auto;background:rgba(139,152,165,.08);padding:6px 8px;border-radius:6px;}
.gyrv-box { width:560px; max-width:94vw; max-height:88vh; display:flex; flex-direction:column; }
.gyrv-top { display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:14px; }
.gyrv-sw { display:flex; align-items:center; gap:6px; cursor:pointer; font-weight:600; }
.gyrv-count { font-size:12px; color:#8b98a5; }
.gyrv-hint { font-size:12px; color:#8b98a5; line-height:1.7; margin:6px 0 10px; }
.gyrv-bar { display:flex; gap:6px; margin-bottom:8px; }
.gyrv-bar select, .gyrv-bar input { padding:6px 8px; border:1px solid rgba(139,152,165,.4); border-radius:6px; font-size:13px; background:transparent; color:inherit; min-width:0; }
.gyrv-bar input { flex:1; }
.gyrv-list { overflow-y:auto; flex:1; min-height:80px; display:flex; flex-direction:column; gap:6px; }
.gyrv-item { border:1px dashed rgba(139,152,165,.4); border-radius:8px; background:rgba(139,152,165,.06); }
.gyrv-item summary { padding:7px 10px; font-size:12px; color:#8b98a5; cursor:pointer; list-style:none; display:flex; gap:8px; align-items:center; min-width:0; }
.gyrv-item summary::-webkit-details-marker { display:none; }
.gyrv-tag { flex:none; padding:1px 7px; border-radius:10px; background:rgba(29,155,240,.12); color:#1d9bf0; }
.gyrv-time { flex:none; }
.gyrv-pv { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; opacity:.8; min-width:0; }
.gyrv-item[open] .gyrv-pv { display:none; }
.gyrv-meta { font-size:11px; color:#8b98a5; padding:0 10px 4px; display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; }
.gyrv-ops button, .gyrv-foot button, .gyrv-more, .gyrv-new { font-size:12px; padding:3px 10px; border-radius:6px; border:1px solid rgba(139,152,165,.4); background:transparent; color:inherit; cursor:pointer; margin-left:4px; }
.gyrv-body { padding:8px 10px; border-top:1px dashed rgba(139,152,165,.3); font-size:12px; line-height:1.65; color:#8b98a5; white-space:pre-wrap; word-break:break-word; max-height:340px; overflow-y:auto; font-family:monospace; }
.gyrv-round .gyrv-item { border:none; background:transparent; min-width:0; }
.gyrv-round .gyrv-meta { padding:0 0 10px; overflow-wrap:anywhere; }
.gyrv-round .gyrv-body { font-family:inherit; font-size:15px; line-height:1.8; color:inherit; max-height:none; padding:12px 0; border-top-style:solid; overflow-wrap:anywhere; }
.gyrv-round { scrollbar-width:none; }
.gyrv-round::-webkit-scrollbar { display:none; }
.gyrv-more, .gyrv-new { margin:8px auto 0; display:block; }
.gyrv-new { margin:0 auto 8px; color:#1d9bf0; border-color:#1d9bf0; }
.gyrv-empty { font-size:13px; color:#8b98a5; text-align:center; padding:24px 10px; line-height:1.7; }
.gyrv-foot { text-align:right; margin-top:10px; }
.gyrv-danger { color:#f4212e !important; border-color:rgba(244,33,46,.4) !important; }
body.dark-theme .gyrv-item { background:rgba(139,152,165,.1); border-color:rgba(139,152,165,.3); }
.gyrv-inline { margin:0 0 6px; font-size:12px; color:#8b98a5; }
.gyrv-inline summary { display:inline-block; cursor:pointer; list-style:none; opacity:.45; filter:grayscale(1); user-select:none; }
.gyrv-inline summary::-webkit-details-marker { display:none; }
.gyrv-inline[open] summary, .gyrv-inline summary:hover { opacity:1; filter:none; }
.gyrv-inline-body { margin-top:4px; padding:8px 10px; border:1px dashed rgba(139,152,165,.4); border-radius:8px; background:rgba(139,152,165,.06); white-space:pre-wrap; line-height:1.65; max-height:260px; overflow-y:auto; }
.gy-chat-status { display:block !important; visibility:visible !important; margin-top:4px; max-width:260px; font-size:12px; color:#8b98a5; border:1px dashed rgba(139,152,165,.35); border-radius:10px; background:rgba(139,152,165,.06); }
.gy-chat-status summary { padding:4px 10px; cursor:pointer; list-style:none; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; user-select:none; }
.gy-chat-status summary::-webkit-details-marker { display:none; }
.gy-chat-status-body { padding:4px 10px 8px; border-top:1px dashed rgba(139,152,165,.3); display:flex; flex-direction:column; gap:3px; }
.gy-cs-row { display:flex; gap:6px; line-height:1.55; }
.gy-chat-status.with-card { max-width:none; width:min(480px, 78vw); }
.gy-cal-status .gy-stcard { border:1px solid rgba(139,152,165,.25); border-radius:10px; margin:6px 0; background:rgba(139,152,165,.05); overflow:hidden; }
.gy-stcard summary { list-style:none; cursor:pointer; display:flex; align-items:center; gap:8px; padding:8px 10px; font-size:13px; }
.gy-stcard summary::-webkit-details-marker { display:none; }
.gy-stcard-t { flex:none; font-variant-numeric:tabular-nums; color:var(--gy-accent,#1d9bf0); font-weight:600; }
.gy-stcard-s { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.gy-stcard-k { flex:none; font-size:11px; color:#8b98a5; border:1px solid rgba(139,152,165,.35); border-radius:999px; padding:0 7px; }
.gy-stcard[open] summary { border-bottom:1px dashed rgba(139,152,165,.3); }
.gy-stcard-b { padding:8px 10px; font-size:12.5px; }
.gy-stcard-b .gy-chat-status { max-width:none; width:100%; margin:0; border:none; background:none; }
.gy-stcard-b .gy-chat-status > summary { display:none; }
.gy-stcard-act { margin-bottom:6px; color:#536471; }
.gy-stcard-act span { font-size:11px; color:#8b98a5; }
.gy-chat-status-card { padding:6px; border-top:1px dashed rgba(139,152,165,.3); overflow-x:auto; color:initial; font-size:14px; }
.gy-chat-status-card iframe { max-width:100%; }
.gy-cs-row b { flex:none; color:#536471; font-weight:600; }
body.dark-theme .gy-cs-row b { color:#c4cfd6; }
`;
    try { const st = document.createElement('style'); st.id = 'gyReasoningVaultCss'; st.textContent = css; document.head.appendChild(st); } catch (e) {}

    /* ---------- 🧩 小功能入口 ---------- */
    try {
        if (typeof registerMiniFeature === 'function') {
            registerMiniFeature({
                id: 'gyReasoningVault', icon: '💭', title: '听雨笺',
                desc: '查看历次预设输出和旧存档',
                onOpen: () => window.gyVaultOpen()
            });
        }
    } catch (e) {}

    const indexReady=loadIndex();
})();
