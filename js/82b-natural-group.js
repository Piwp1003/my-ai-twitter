// 主群聊。NPC 只用群内身份，不写入角色列表或私聊。
window.gyGroup = (() => {
    const npcId = id => String(id).startsWith('npc:');
    const same = (a,b) => String(a) === String(b);
    const has = (list,id) => list?.some(x=>same(x,id));
    const $ = id => document.getElementById(id);
    const npcOn = () => typeof isAutoOn!=='function' || isAutoOn('npcOn');
    const card = n => ({id:'npc:'+n.id, npc:true, name:n.name, handle:n.handle,
        avatarEmoji:n.ico || '👤', avatarImg:n.avatarImg, who:n.who, tone:n.tone, persona:n.persona,
        owners:n.owners || [], all:n.all, disabled:n.on===false});
    const roster = () => myCharacters.concat(npcOn() ? (window.gyNpcAll?.() || []).filter(n=>n.on!==false).map(card) : []);
    function original(id,g) {
        if (!npcId(id)) return myCharacters.find(c=>same(c.id,id));
        const n = window.gyNpcById?.(id.slice(4));
        if (!n && !g?.npcMembers?.[id]) return;
        const c = n ? card(n) : {id,npc:true,disabled:true};
        const saved = g?.npcMembers?.[id];
        if (saved) c.name = saved.alias || c.name || saved.name;
        if (!n) c.avatarEmoji = saved.ico;
        return c;
    }
    function person(id,g) {
        const c=original(id,g);
        const nick=g?.groupNicks?.[id];
        if (!c || !nick || g.npcMembers?.[id]?.alias) return c;
        return {...c,name:nick,originalName:c.name};
    }
    function sender(m,g) {
        const c=person(m.sender,g);
        if (c && m.groupBy && !g?.npcMembers?.[m.sender]?.alias) return {...c,name:m.groupBy};
        return c || (m.npcName ? {id:m.sender,npc:true,name:m.npcName,avatarEmoji:m.npcIcon} : undefined);
    }
    function eligible(g,c) {
        return c && has(g.members,c.id) && !has(g.mutedMembers,c.id) &&
            (!c.npc || (npcOn() && !c.disabled && !(g.npcMembers?.[c.id]?.until <= Date.now())));
    }
    function remember(g,c,temporary=false) {
        if (!c.npc) return;
        g.npcMembers ||= {};
        g.npcMembers[c.id] = {name:c.name,ico:c.avatarEmoji,joined:Date.now(),
            ...(temporary ? {until:Date.now()+3600000} : {})};
    }
    function add(g,c,temporary=false) {
        if (!c || has(g.members,c.id) || c.disabled || (c.npc && !npcOn())) return false;
        g.members.push(c.id);
        remember(g,c,temporary);
        g.memberSince ||= {};
        g.memberSince[c.id]=g.newHistory==='all'?0:Date.now();
        system(g,c.name+' 加入了群聊'+(temporary?'（临时加入 1 小时）':''));
        return true;
    }
    function system(g,text) {
        (globalChats[g.id] ||= []).push({sender:'system',text,timestamp:Date.now()});
        saveAllData();
        renderChatCharList();
        if (currentChatSessionId===g.id) renderChatMessages();
    }
    function leave(g,id,reason) {
        if (!npcId(id) || !has(g.members,id)) return;
        const name = person(id,g)?.name || 'NPC';
        for (const key of ['members','mutedMembers','admins']) if (g[key]) g[key]=g[key].filter(x=>!same(x,id));
        if (same(g.owner,id)) g.owner = g.observe ? g.members[0] : 'me';
        delete g.npcMembers?.[id];
        delete g.memberSince?.[id];
        delete g.groupNicks?.[id];
        system(g,name+reason);
    }
    function expire(g) {
        for (const id of g.members) if (g.npcMembers?.[id]?.until<=Date.now()) leave(g,id,' 临时入群到期，已退出');
    }
    // 恢复存档或从后台回来时也清理过期访客，不能依赖下次发言。
    function expireGuests() {
        for (const g of groupChats) if (g.npcMembers) expire(g);
    }
    setInterval(()=>{
        expireGuests();
        tickIdle().catch(e=>console.warn('[群友自主聊天]',e));
    },30000);
    document.addEventListener('visibilitychange',()=>{if (!document.hidden) expireGuests()});
    const label = c => c.name + (c.npc ? ' · NPC'+(c.who?' · '+c.who:'') : ' · 角色');
    function filters(host,items,onFilter) {
        host.innerHTML='<div style="display:flex;gap:6px;margin:6px 0;flex-wrap:wrap"><input type="search" placeholder="搜索成员或身份" aria-label="搜索成员" style="min-width:0;flex:1"><select aria-label="筛选成员" style="width:42%"></select></div>';
        const input=host.querySelector('input'), select=host.querySelector('select');
        for (const [id,name] of [['','全部成员'],['role','正式角色'],['npc','全部 NPC'],['all','通用 NPC'],['o:me','我的 NPC'],
            ...myCharacters.map(c=>['o:'+c.id,c.name+' 身边的 NPC'])]) select.add(new Option(name,id));
        const update=()=>{
            const key=select.value, q=input.value.trim().toLowerCase();
            onFilter(items.filter(c=>{
                if (!label(c).toLowerCase().includes(q)) return false;
                if (!key) return true;
                if (key==='role') return !c.npc;
                if (!c.npc) return false;
                if (key==='all') return c.all;
                return key==='npc' || has(c.owners,key.slice(2));
            }));
        };
        input.oninput=select.onchange=update;
        if(!npcOn()) host.insertAdjacentHTML('beforeend','<div class="form-hint">在「全部开关」打开「NPC 列表」后可选择 NPC。</div>');
        update();
    }
    function picker() {
        const items=roster(), box=$('groupChatCharPicker');
        box.replaceChildren();
        const count=()=>$('gyGroupCount').textContent=' · 已选 '+box.querySelectorAll('input:checked').length+' 人';
        box.onchange=count;count();
        const nodes=items.map(c=>{
            const row=document.createElement('label'), cb=document.createElement('input');
            cb.type='checkbox'; cb.value=c.id;
            row.style.cssText='display:flex;align-items:center;gap:8px;min-height:42px;margin:0;border-bottom:1px solid #8996aa22;cursor:pointer;overflow-wrap:anywhere';
            cb.style.cssText='flex:none;width:16px;height:16px;margin:0';
            row.append(cb); row.insertAdjacentHTML('beforeend',getAvatarHTML(c,28));
            const name=document.createElement('span');
            name.style.cssText='flex:1;min-width:0;color:inherit;font-size:14px;font-weight:500';
            name.textContent=c.name;
            const role=document.createElement('small');
            role.style.cssText='max-width:42%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:400;opacity:.8';
            role.textContent=c.npc?'NPC'+(c.who?' · '+c.who:''):'角色';
            row.append(name,role); box.append(row); return row;
        });
        filters($('gyGroupFilter'),items,list=>{
            const selected=new Set(list);
            nodes.forEach((el,i)=>el.style.display=selected.has(items[i])?'flex':'none');
            box.querySelector('p')?.remove();
            if (!list.length) box.insertAdjacentHTML('beforeend','<p class="form-hint">没有匹配的成员</p>');
        });
        $('gyNaturalNew').checked=true;
    }
    function invite(g) {
        const items=roster().filter(c=>!has(g.members,c.id));
        const select=$('inviteGroupCharSelect'), temp=$('gyGuest');
        temp.checked=false;
        select.onchange=()=>{
            temp.disabled=!npcId(select.value);
            if (temp.disabled) temp.checked=false;
            $('btnConfirmInvite').disabled=!select.value;
        };
        filters($('gyInviteFilter'),items,list=>{
            select.replaceChildren(...list.map(c=>new Option(label(c),c.id)));
            if (!list.length) select.add(new Option('没有匹配的成员',''));
            select.onchange();
        });
    }
    function settings(g) {
        const box=$('gyGroupSettings');
        box.replaceChildren();
        if (!g) return;
        expire(g);
        window.gyGroupActivities?.controls(g,box);
        const option=(title,field,choices,initial)=>{
            const line=document.createElement('label'), select=document.createElement('select');
            line.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0;font-size:13px';
            select.style.width='55%';
            for(const [v,text] of choices) select.add(new Option(text,v));
            select.value=g[field] || initial;
            select.onchange=()=>{g[field]=select.value;saveAllData()};
            line.append(title,select);box.append(line);
            return select;
        };
        const maxPeople=Math.max(1,g.members.length);
        if(g.speakOrder==='natural'){
            const count=option('本轮回复人数','chatSize',[['auto','自动（最多 2 人）'],['random','随机人数'],['free','自由参与 · 可连发或沉默'],
                ...Array.from({length:maxPeople},(_,i)=>[i+1,'目标 '+(i+1)+' 人'])],'auto');
            count.id='gyNaturalReplyCount';
            if(!count.value)count.value=String(maxPeople);
            const note=document.createElement('small');
            note.textContent='自由参与按话题决定顺序、连发和插话，其他选项按不同成员计数。单独 @ 时只点名回复，禁言、休息或模型漏答时可能不足。';
            box.append(note);
        }

        const idle=option('群友自主聊天','idleTalk',[
            ['off','关闭'],['low','偶尔 · 每天最多 1 轮'],['normal','日常 · 每天最多 3 轮'],['high','活跃 · 每天最多 6 轮']
        ],'off');
        const hint=document.createElement('div');
        hint.style.cssText='font-size:12px;line-height:1.6;opacity:.72;margin:0 0 10px';
        function describeIdle() {
            const pace=idlePace(g);
            hint.hidden=!pace;
            if (!pace) return;
            hint.textContent='仅自然模式。应用在前台、你没打开本群且群里安静至少 '+pace.hours+' 小时后，群友可自行聊几句。每轮会请求模型，可能无人发言。遵守休息时段，需开启角色互动和主动聊天。围观群会暂停旧的自动接话。';
        }
        idle.onchange=()=>{
            g.idleTalk=idle.value;
            g.idleSince=Date.now();
            describeIdle();
            saveAllData();
        };
        box.append(hint);
        describeIdle();
        option('之后入群的成员可见记录','newHistory',[['joined','从入群开始'],['all','允许查看旧消息']],'joined');
        option('自然接梗与撤回','banter',[['on','开启'],['off','关闭']],'on');
        option('自然群聊回忆','topicRecall',[['related','话题相关时'],['ask','仅明确问起时'],['off','关闭']],'related');
        option('群友关系与接话','peerTalk',[['on','跟随角色互动总开关'],['off','关闭']],'on');
        option('群友之间的情绪','peerMood',[['follow','跟随情绪开关'],['on','本群开启'],['off','关闭']],'follow');
        option('成员作息','rhythm',[['follow','跟随「TA 不总是在线」'],['on','本群开启'],['off','关闭']],'follow');
        option('自然模式转私聊','aside',[['on','跟随群转私聊总开关'],['off','关闭']],'on');
        option('群友主动改名','renameMode',[['off','关闭'],['nick','只改自己昵称'],['ask','昵称和群名 · 群名需确认'],['admin','昵称和群名 · 群主与管理员']],'off');
        function restore(label,fn) {
            const btn=document.createElement('button');
            btn.type='button';
            btn.style.cssText='background:transparent;color:var(--theme-color,#1683dd);border:none;padding:6px;font-size:13px;cursor:pointer';
            btn.textContent=label;
            btn.onclick=()=>{fn();renderGroupMuteCheckboxes(g)};
            box.append(btn);
        }
        if (g.previousTitle) restore('恢复群名「'+g.previousTitle+'」',()=>{
            g.name=g.previousTitle;
            delete g.previousTitle;
            system(g,'群名已恢复为「'+g.name+'」');
        });
        for (const c of members(g)) if (g.groupNicks?.[c.id]) {
            restore('重置「'+g.groupNicks[c.id]+'」的群昵称',()=>{
                delete g.groupNicks[c.id];
                system(g,c.name+' 的群昵称已重置');
            });
        }
        option('角色邀请 NPC','npcInvite',[['off','仅用户邀请'],['ask','需要我同意'],['allow','自由邀请'],['admin','群主和管理员']],'off');
        for(const id of g.members.filter(npcId)){
            const c=person(id,g), row=document.createElement('div');
            row.style.cssText='display:flex;align-items:center;gap:6px;margin:8px 0;font-size:13px;flex-wrap:wrap';
            const name=document.createElement('input'), remove=document.createElement('button');
            name.placeholder='群备注'; name.value=g.npcMembers?.[id]?.alias || '';name.maxLength=24;
            name.style.cssText='flex:1;min-width:72px;width:90px';
            name.onchange=()=>{
                const meta=g.npcMembers?.[id]; if(!meta)return;
                meta.alias=name.value.trim(); saveAllData(); renderGroupMuteCheckboxes(g); renderChatCharList();
                if(currentChatSessionId===g.id) renderChatMessages();
            };
            remove.textContent='移出'; remove.type='button';
            remove.style.cssText='color:#df3939;border:none;background:transparent;cursor:pointer;padding:8px 4px';
            remove.onclick=async()=>{
                if(await appConfirm('将'+(c?.name || '该 NPC')+'移出群聊？历史消息会保留。')){
                    leave(g,id,' 被移出群聊');renderGroupMuteCheckboxes(g);
                }
            };
            const meta=g.npcMembers?.[id];
            row.append('NPC · '+(meta?.name || c?.name || '已删除')+(c?.disabled?'（不可用）':'')+(meta?.until?' · 临时':''),name,remove);
            box.append(row);
        }
    }
    function members(g) {
        const list=g.members.map(id=>person(id,g)).filter(Boolean);
        const count=new Map();
        return list.map(c=>{
            const n=(count.get(c.name)||0)+1;
            count.set(c.name,n);
            return {...c, tag:n===1?c.name:c.name+'·'+n};
        });
    }
    function mentioned(all,text) {
        const mentions=new Set();
        const tags=all.flatMap(c=>[c.tag,c.originalName,String(c.handle||'').replace(/^@/,'')].filter(Boolean).map(tag=>[tag.toLowerCase(),c.id]))
            .sort((a,b)=>b[0].length-a[0].length);
        for (const part of text.toLowerCase().split('@').slice(1)){
            const hit=tags.find(([tag])=>part.startsWith(tag));
            if(hit) mentions.add(hit[1]);
        }
        return mentions;
    }
    const follows=(mode,key)=>mode==='on' || (mode!=='off' && isAutoOn(key));
    const peersOn=g=>g.peerTalk!=='off' && isGlobalCharInteractionEnabled();
    function state(g,c) {
        if (c.aliveAlwaysOn || !follows(g.rhythm,'aliveOffline')) return '';
        if (c.npc) return aliveInSleepWindow(new Date())?'sleep':'';
        return aliveStateOf(c)?.kind || '';
    }
    // 只提取有明确对象的群内表达。衰减沿用角色心情设置，不读取或改写私聊心情。
    function feelingKind(m) {
        const t=String(m.text||'');
        let kind;
        if (/我们和好[吧吗嘛？?]|能不能和好|和好好不好/.test(t)) kind='求和';
        else if (/我们和好了|我不生气了|我原谅你了|没事[，, ]*我没放在心上/.test(t)) kind='和好';
        else if (/我错了|我向你道歉|刚才是我不对|我刚才话说重了|对不起.{0,5}我不该/.test(t)) kind='道歉';
        else if (/我生你气|你太过分了|我不想理你|别再跟我说话|你给我闭嘴|你能不能闭嘴|我真受够你/.test(t)) kind='不快';
        else if (/还是你懂我|多亏有你|太感谢你了|咱俩真有默契|你真是我的救星/.test(t)) kind='亲近';
        return kind;
    }
    function peerFeeling(link,m) {
        const kind=feelingKind(m);
        if (!kind || !m.timestamp) return;
        const strength=aliveMoodValue({mood:{v:5,at:m.timestamp}});
        if (!strength || (kind==='亲近' && link.feeling?.kind==='不快')) return;
        link.feeling={kind,from:m.sender,weak:strength<2};
    }
    function peerRows(g,cast) {
        const since=Math.max(Date.now()-7*86400000,...cast.map(c=>sinceFor(g,c.id)));
        return (globalChats[g.id]||[]).slice(-120).filter(m=>m.timestamp>=since);
    }
    // 只从本群可见的明确互动推断熟悉程度，不把同场发言算成关系。
    function peerLinks(g,all,rows) {
        if (!peersOn(g)) return [];
        const mood=follows(g.peerMood,'aliveMood');
        const byId=new Map(all.map(c=>[String(c.id),c]));
        const pairs=new Map();
        function pair(x,y) {
            const a=byId.get(String(x)), b=byId.get(String(y));
            if (!a || !b || a===b) return;
            const key=JSON.stringify([String(x),String(y)].sort());
            if (!pairs.has(key)) pairs.set(key,{a,b,count:0});
            return pairs.get(key);
        }
        for (const r of charRelationships || []) {
            const link=pair(r.fromId,r.toId);
            if (link) link.label=String(r.label || '认识').slice(0,48);
        }
        for (const c of all) if (c.npc) for (const id of c.owners || []) {
            const link=pair(c.id,id);
            if (link) link.label='认识';
        }
        const sources=new Map();
        rows.forEach(m=>{
            if (m.groupKey && m.sender!=='system') sources.set(m.groupKey,m);
            if (!byId.has(String(m.sender))) return;
            const targets=String(m.text||'').includes('@') ? mentioned(all,String(m.text)) : new Set();
            const source=sources.get(m.quote?.source);
            if (source) targets.add(source.sender);
            if (!targets.size && m.peerSource && sources.has(m.peerSource)) targets.add(sources.get(m.peerSource).sender);
            for (const id of targets) {
                const link=pair(m.sender,id);
                if (!link || !canSee(g,id,m) || !canSee(g,m.sender,m)) continue;
                link.count++;
                link.last=m;
                link.directions=(link.directions||0) | (same(link.a.id,m.sender)?1:2);
                link.close=link.directions===3 && link.count>=3;
                if (mood && targets.size===1) peerFeeling(link,m);
            }
        });
        return [...pairs.values()].sort((x,y)=>Number(!!y.feeling)-Number(!!x.feeling) || y.count-x.count ||
            (y.last?.timestamp||0)-(x.last?.timestamp||0));
    }
    function peerNote(g,cast,visible) {
        if (!peersOn(g)) return '';
        const ids=new Set(cast.map(c=>c.id));
        const links=peerLinks(g,members(g).filter(c=>!c.disabled),peerRows(g,cast))
            .filter(l=>ids.has(l.a.id) || ids.has(l.b.id)).slice(0,6);
        if (!links.length) return '';
        const notes=links.map(l=>{
            const f=l.feeling;
            const actor=f && (same(f.from,l.a.id)?l.a:l.b);
            return {双方:[l.a.tag,l.b.tag],关系:l.label,近期点名或引用:l.count||undefined,
                最近一次编号:visible.indexOf(l.last)+1||undefined,常互相接话:l.close||undefined,
                气氛:f && actor.tag+'表达过'+f.kind+(f.weak?'，已经淡了':'')};
        });
        return '群友往来：'+JSON.stringify(notes)+'。以最新对话为准，不汇报统计。'+
            (links.some(l=>l.close)?'熟人可以顺着共同话题聊，别编造暗号或排挤别人。':'')+
            (links.some(l=>l.feeling)?'闹别扭可少搭话，旁人可打圆场。道歉或求和不等于已和好。':'');
    }
    // 只在可见的当前话题中找线索，不把整本群摘要塞进每次请求。
    function recallTopics(g,cast,visible) {
        if (!g.summary || g.topicRecall==='off' || !visible.length) return '';
        const query=String(visible.filter(m=>m.sender!=='system').at(-1)?.text||'')
            .replace(/@\S+/g,'').slice(-300).toLowerCase();
        const subject=query.replace(/还记得|上次|之前聊|前几天|那天说|后来呢|说好[了的]|当时说|接着聊/g,' ');
        const asked=subject!==query;
        if (!asked && g.topicRecall==='ask') return '';
        const vague=asked && !/[\u3400-\u9fffa-z0-9]{2,}/.test(
            subject.replace(/我们|什么|聊到哪|说过|那件事|[吗呀啊呢的了嘛吧说聊]/g,' '));
        const terms=new Set(subject.match(/[a-z0-9]{3,}/g)||[]);
        for (const part of subject.match(/[\u3400-\u9fff]{2,}/g)||[]) {
            for (let i=1;i<part.length;i++) terms.add(part.slice(i-1,i+1));
        }
        for (const key of ['我们','你们','这个','那个','今天','怎么','觉得','一下','真的','可以','什么','还是','一起','之前','记得','上次','了吗']) terms.delete(key);
        if (!vague && !terms.size) return '';
        const since=Math.max(0,...cast.map(c=>sinceFor(g,c.id)));
        const recentStart=Number(visible[0].timestamp)||0;
        const ranges=new Map((g.topicRanges||[]).map(r=>[r.index,r]));
        const lines=g.summary.split('\n').filter(l=>l.trim());
        const matches=[];
        for (let i=lines.length-1;i>=Math.max(0,lines.length-40);i--) {
            const r=ranges.get(i);
            if (r?.withdrawn || (since && !(r?.since>=since)) || (r && r.since>=recentStart)) continue;
            const line=lines[i].slice(0,200);
            const body=line.replace(/^\[[^\]]*\]\s*/,'').toLowerCase();
            let score=0;
            for (const term of terms) if (body.includes(term)) score++;
            if (score || vague) matches.push({line,score});
        }
        const selected=matches.sort((a,b)=>b.score-a.score).slice(0,2);
        if (!selected.length) return '';
        const relevant=selected.filter(x=>x.score || !selected[0].score).map(x=>x.line);
        return '本群旧话题（仅作背景，可能已过时，以新消息为准。计划不等于已经发生，不要逐条复述）：'+JSON.stringify(relevant);
    }
    function canWhisper(g) {
        return g.speakOrder==='natural' && g.aside!=='off' && !g.observe && enableGroupMoveToChat &&
            window.gyChatModeGet?.(g.id)!=='offline' && !(Date.now()-g.lastAsideAt<10*60000);
    }
    function select(g,text,log,npcsOnly=false,idle=false) {
        const all=members(g);
        const mentions=mentioned(all,text);
        const everyone=text.includes('@所有人');
        const recent=log.slice(-8);
        const terms=text.match(/[a-zA-Z0-9]{2,}|[\u3400-\u9fff]{2,}/g)||[];
        const keys=new Set(terms.flatMap(w=>Array.from(w.slice(1),(_,i)=>w.slice(i,i+2))));
        const urgent=!idle && aliveIsUrgent(text);
        const pool=all.filter(c=>{
            if (!eligible(g,c) || (npcsOnly && !c.npc)) return false;
            if (npcsOnly) return true;
            const status=state(g,c);
            if (status==='sleep') return urgent && mentions.has(c.id);
            if (status==='busy') {
                if (idle) return false;
                c.groupBusy=true;
            }
            return true;
        });
        if (npcsOnly && g.speakOrder==='sequential') return pool;
        const lastPeer=recent.slice().reverse().find(m=>m.sender!=='me' && m.sender!=='system');
        const links=!npcsOnly && !mentions.size && peersOn(g) ? peerLinks(g,all,peerRows(g,[])) : [];
        function fit(c,id,inner=false) {
            const l=links.find(x=>(same(x.a.id,id) && same(x.b.id,c.id)) || (same(x.b.id,id) && same(x.a.id,c.id)));
            if (!l) return 0;
            if (l.feeling?.kind==='不快') return l.feeling.weak?-2:-7;
            if (['道歉','求和'].includes(l.feeling?.kind)) return 2;
            if (inner) return l.close?4:0;
            return Math.min(5,(l.directions===3?l.count*2:Math.min(1,l.count))+(l.label?2:0));
        }
        const ranked=pool.map(c=>{
            const p=[c.persona||c.description,c.who,c.tone].join(' ');
            let score=Math.random()*6;
            if (lastPeer && canSee(g,c.id,lastPeer)) score+=fit(c,lastPeer.sender);
            if (c.groupBusy) score-=12;
            if (mentions.has(c.id)) score+=100;
            if (text.includes(c.name)) score+=14;
            const q=recent.at(-1)?.quote;
            if (q?.author!=null ? same(q.author,c.id) : q?.name===c.name) score+=35;
            if (recent.slice(0,-1).some(m=>canSee(g,c.id,m) && !has(m.readBy,c.id) && String(m.text||'').includes('@'+c.tag))) score+=8;
            if (/话多|外向|热情|活泼|八卦/.test(p)) score+=4;
            if (/内向|寡言|少言|慢热/.test(p)) score-=4;
            if ([...keys].some(k=>p.includes(k))) score+=10;
            if (!c.npc && window.gyRel?.score) score+=Math.min(5,Math.max(0,Number(gyRel.score(c.id))||0)/10);
            score-=recent.filter(m=>same(m.sender,c.id)).length*3;
            return {c,score};
        }).sort((a,b)=>b.score-a.score);
        if (npcsOnly && g.speakOrder==='mentioned') return ranked.map(x=>x.c).filter(c=>everyone || mentions.has(c.id));
        if (npcsOnly) return ranked.slice(0,3).map(x=>x.c);
        const size=['free','random'].includes(g.chatSize) ? 1+Math.floor(Math.random()*ranked.length)
            : Math.min(ranked.length,Math.max(1,Math.floor(Number(g.chatSize)||2)));
        if (mentions.size && !everyone) return ranked.filter(x=>mentions.has(x.c.id)).slice(0,size).map(x=>x.c);
        // 每选一人，和他常互相接话的人更容易入选。三人小圈子由双向互动自然形成。

        const chosen=[];
        while (ranked.length && chosen.length<size) {
            const {c}=ranked.shift();
            chosen.push(c);
            if (links.length && chosen.length<size) {
                for (const candidate of ranked) candidate.score+=fit(candidate.c,c.id,true);
                ranked.sort((a,b)=>b.score-a.score);
            }
        }
        return chosen;
    }
    // 只有被引用的群消息才分配引用键。撤回后清掉本群中指向原文的引用副本。
    function quote(m,g) {
        m.groupKey ||= Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
        return {source:m.groupKey,author:m.sender,name:m.sender==='me'?currentUser.name:sender(m,g)?.name||'原成员',
            text:String(gyStickerText(m,m.text,true) || (m.mediaUrl?'[图片]':'')).slice(0,500)};
    }
    const recalled=new WeakMap();
    function withdraw(g,m) {
        const log=globalChats[g.id];
        if (!log?.includes(m) || m.sender==='system' || m.type) return false;
        const mine=m.sender==='me', who=mine?'你':sender(m,g)?.name||'群成员';
        if (mine) {
            runs.delete(g);
            const batch=pendingBatchReplyTexts[g.id] || [];
            const at=batch.lastIndexOf(m.text);
            if (at>=0) batch.splice(at,1);
            if (!batch.length) {
                clearTimeout(pendingBatchReplyTimers[g.id]);
                pendingBatchReplyTimers[g.id]=null;
                if (currentChatSessionId===g.id) gyPaintReplyBtn();
            }
        }
        if (m.groupKey) {
            for (const other of log) if (other.quote?.source===m.groupKey) delete other.quote;
            if (pendingChatQuote?.source===m.groupKey) clearChatQuote();
            if (chatContextMenuTarget?.source===m.groupKey) chatContextMenuTarget=null;
        }
        const notice={sender:'system',text:who+' 撤回了一条消息',timestamp:m.timestamp,groupWithdrawn:true};
        // 短期记忆仅在本次页面有效，不把撤回内容存进聊天存档。
        if (m.text) recalled.set(notice,{text:String(m.text),sender:m.sender,at:Date.now(),
            readers:new Set([m.sender,...(m.readBy||[])].map(String))});
        for (const range of g.topicRanges||[]) {
            if (m.timestamp>=range.since && m.timestamp<=range.until) {
                range.withdrawn=true;
                runs.delete(g);
            }
        }
        log[log.indexOf(m)]=notice;
        saveAllData();
        renderChatCharList();
        if (currentChatSessionId===g.id) renderChatMessages();
        return true;
    }
    function withdrawMine() {
        $('chatContextMenu').style.display='none';
        const g=groupChats.find(x=>x.id===currentChatSessionId);
        const m=globalChats[currentChatSessionId]?.[chatContextMenuMsgIdx];
        if (g && m?.sender==='me' && m.groupKey && m.groupKey===chatContextMenuTarget?.source) withdraw(g,m);
        chatContextMenuMsgIdx=null;
    }
    function sinceFor(g,id) {
        return g?.memberSince?.[id] ?? g?.npcMembers?.[id]?.joined ?? 0;
    }
    function canSee(g,id,m) {
        const since=sinceFor(g,id);
        return !since || m.timestamp>=since;
    }
    function historyFor(g,id,rows) {
        if (!sinceFor(g,id)) return rows;
        return rows.filter(m=>canSee(g,id,m)).map(m=>{
            if (!m.quote || m.quote.type==='tweet') return m;
            if (m.quote.source && rows.some(source=>source.groupKey===m.quote.source && canSee(g,id,source))) return m;
            return {...m,quote:null};
        });
    }
    function latestVisible(g,id,rows) {
        const allowed=rows.filter(m=>canSee(g,id,m));
        if (g.observe) {
            const i=allowed.findLastIndex(m=>m.sender!=='system');
            return i<0?'':gyWorkshopSurface.chatText(allowed[i],'group',allowed.length-1-i)||'';
        }
        return collectTrailingMyTexts(allowed).join('\n');
    }
    function readRows(rows,id) {
        for (const row of rows) {
            if (row.sender==='system' || same(row.sender,id)) continue;
            row.readBy ||= [];
            if (!has(row.readBy,id)) row.readBy.push(String(id));
        }
    }
    function context(g,cast,log) {
        // 一次多人生成只使用大家都能看到的内容。较长历史为早先的未读点名留三个位置。
        const limit=Math.min(80,Math.max(1,Number(chatHistoryTurns)||20));
        const since=Math.max(0,...cast.map(c=>sinceFor(g,c.id)));
        const rows=log.slice(-limit).filter(m=>!since || m.timestamp>=since);
        const unread=(m,c)=>m.sender!=='system' && !same(m.sender,c.id) && !has(m.readBy,c.id);
        const tags=new Map(members(g).map(c=>[String(c.id),c.tag]));
        const addressed=(m,c)=>same(m.quote?.author,c.id) || String(m.text||'').includes('@'+c.tag);
        const earlier=rows.slice(0,-32).filter(m=>cast.some(c=>unread(m,c)&&addressed(m,c))).slice(-3);
        const visible=earlier.concat(rows.slice(earlier.length-32));
        const history=visible.map((m,i)=>{
            const excerpt=row=>String(gyWorkshopSurface.chatText(row,'group',row.sender==='me'||row.sender==='system'?null:visible.length-1-i)||'').slice(0,400);
            const old=recalled.get(m);
            const known=old && Date.now()-old.at<15*60000 && cast.every(c=>old.readers.has(String(c.id)));
            const source=m.quote?.source ? visible.findIndex(x=>x.groupKey===m.quote.source) : -1;
            return {no:i+1,by:m.sender==='me'?currentUser.name:m.sender==='system'?'系统':tags.get(String(m.sender))||m.npcName||'原成员',
                text:excerpt(m),quote:source>=0?source+1:undefined,
                已读后撤回:known?excerpt(old):undefined};
        });
        function catchUp(c) {
            const missing=visible.filter(m=>unread(m,c));
            const minutes=Math.floor((Date.now()-missing[0]?.timestamp)/60000);
            if (missing.length<5 && !(minutes>=15)) return;
            return {未读:missing.length,最早距今分钟:Math.max(0,minutes)||0,
                提到自己:missing.filter(m=>addressed(m,c)).slice(-3).map(m=>visible.indexOf(m)+1)};
        }
        return {history,visible,catchUp};
    }
    const runs=new WeakMap();
    function begin(g) {
        const log=globalChats[g.id] ||= [], token={};
        runs.set(g,token);
        const user=()=>{for(let i=log.length-1;i>=0;i--) if(log[i].sender==='me')return log[i]};
        const last=user(), mode=g.speakOrder, original=last?.text, observed=g.observe;
        return ()=>runs.get(g)===token && groupChats.includes(g) && globalChats[g.id]===log && user()===last && last?.text===original && g.speakOrder===mode && g.observe===observed;
    }
    // 和角色自主行动中的单句群发言互斥。仅前台运行，不补发离线积压。
    const paces=new Map([['low',{hours:8,cap:1}],['normal',{hours:3,cap:3}],['high',{hours:1,cap:6}]]);
    const idlePace=g=>paces.get(g.idleTalk);
    const managesIdle=g=>g.speakOrder==='natural' && !!idlePace(g);
    const idleEnabled=()=>!document.hidden && !isInQuietHours() && isAutoOn('proactiveChat') && isGlobalCharInteractionEnabled();
    function idleAvailable(g) {
        return managesIdle(g) && !(currentChatSessionId===g.id && $('view-chat')?.style.display!=='none') &&
            !pendingBatchReplyTimers[g.id] && !pendingBatchReplyTexts[g.id]?.length &&
            window.gyChatModeGet?.(g.id)!=='offline' && members(g).filter(c=>eligible(g,c) && !state(g,c)).length>=2;
    }
    let idleBusy=false;
    async function tickIdle() {
        if (idleBusy || !window.__guyuBooted || !groupChats.some(managesIdle) || !idleEnabled()) return;
        const now=Date.now(), day=new Date(now).toDateString();
        let chosen, oldest=Infinity;
        for (const g of groupChats) {
            if (!managesIdle(g)) continue;
            const {hours,cap}=idlePace(g);
            if (g.idleDay===day && g.idleCount>=cap) continue;
            const last=globalChats[g.id]?.at(-1);
            const since=Math.max(g.idleSince||0,g.idleAttempt||0,Number(last?.timestamp)||0);
            if (now-since<hours*3600000 || since>=oldest || !idleAvailable(g)) continue;
            chosen=g;
            oldest=since;
        }
        if (!chosen) return;
        const api=getApiConfig(true);
        if (!api?.key) return;
        const g=chosen, mode=g.idleTalk, valid=begin(g);
        idleBusy=true;
        try {
            // 空回复与失败同样计入上限，避免每次定时检查都重试。
            g.idleAttempt=now;
            g.idleCount=(g.idleDay===day ? Number(g.idleCount)||0 : 0)+1;
            g.idleDay=day;
            const active=()=>valid() && g.idleTalk===mode && idleEnabled() && idleAvailable(g);
            await saveAllData({immediate:true});
            if (active()) await reply(g,'',api,active,{idle:true});
        } finally {
            idleBusy=false;
        }
    }
    // 独立调用入口，便于用量统计区分自动轮和用户触发的群聊。
    function requestIdle(api,request) {
        return sendChatRequest(api,request);
    }
    function renameChoices(g,cast,idle) {
        if (!['nick','ask','admin'].includes(g.renameMode) || Date.now()-g.lastRenameAt<86400000) return null;
        const nick=[], title=[];
        cast.forEach((c,i)=>{
            if (!g.npcMembers?.[c.id]?.alias) nick.push(i+1);
            if (g.renameMode==='ask' && !idle && !g.observe && currentChatSessionId===g.id && $('view-chat')?.style.display!=='none') title.push(i+1);
            if (g.renameMode==='admin' && (same(g.owner,c.id) || has(g.admins,c.id))) title.push(i+1);
        });
        return nick.length || title.length ? {nick,title} : null;
    }
    function changeNick(g,c,name) {
        // 固定之前的署名；用户给 NPC 设置的群备注始终优先。
        for (const m of globalChats[g.id]) if (same(m.sender,c.id) && !m.groupBy) m.groupBy=c.name;
        g.groupNicks ||= {};
        g.groupNicks[c.id]=name;
        system(g,c.name+' 将自己的群昵称改为「'+name+'」');
    }
    async function applyRename(g,cast,action,choices,idle,sent,active) {
        const by=action?.by;
        if (!Number.isInteger(by)) return;
        const c=cast[by-1];
        if (!c || !sent.some(m=>same(m.sender,c.id))) return;
        if (action.title!=null && action.nick!=null) return;
        const key=typeof action.title==='string'?'title':'nick';
        if (!choices[key].includes(by) || typeof action[key]!=='string') return;
        const name=action[key].trim().normalize('NFKC');
        if (!name || [...name].length>(key==='title'?24:16) ||
            /[<>&"'@\\\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(name) || !/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(name)) return;
        const before=g.name, mode=g.renameMode;
        const valid=()=>active(c) && g.renameMode===mode && g.name===before &&
            person(c.id,g)?.name===c.name && renameChoices(g,cast,idle)?.[key].includes(by);
        if (!valid()) return;
        if (key==='nick') {
            const reserved=['所有人','全体成员','系统','群主','管理员',currentUser.name];
            for (const member of members(g)) reserved.push(member.tag,member.originalName,member.handle?.replace(/^@/,''));
            if (reserved.some(x=>x && x.normalize('NFKC').toLowerCase()===name.toLowerCase())) return;
            g.lastRenameAt=Date.now();
            changeNick(g,c,name);
        } else {
            if (name===before) return;
            if (mode==='ask' && !await appConfirm(c.name+' 想把群名从「'+before+'」改成「'+name+'」，同意吗？')) return;
            if (!valid()) return;
            g.lastRenameAt=Date.now();
            g.previousTitle=before;
            g.name=name;
            system(g,c.name+' 将群名从「'+before+'」改为「'+name+'」');
        }
    }
    function guests(g,cast) {
        if (!['ask','admin','allow'].includes(g.npcInvite) || !npcOn()) return [];
        const hosts=cast.filter(c=>!c.npc && (g.npcInvite!=='admin' || same(g.owner,c.id) || has(g.admins,c.id)));
        return roster().filter(c=>c.npc && !has(g.members,c.id) && hosts.some(h=>has(c.owners,h.id))).slice(0,6);
    }
    async function reply(g,text,api,valid,{npcsOnly=false,welcome,images=[],idle=false}={}) {
        const log=globalChats[g.id];
        const cast=welcome ? members(g).filter(c=>same(c.id,welcome.id) && eligible(g,c)) : select(g,String(text||'').slice(-800),log,npcsOnly,idle);
        if (!valid()) return;
        if (!cast.length) {
            if (!idle && !welcome && !npcsOnly && currentChatSessionId===g.id && $('view-chat')?.style.display!=='none') {
                const all=members(g), named=mentioned(all,String(text||''));
                const targets=all.filter(c=>eligible(g,c) && (!named.size || named.has(c.id)));
                if (targets.length && targets.every(c=>state(g,c)==='sleep')) {
                    showToast('<div class="avatar">🌙</div>',named.size?'点名的成员在睡觉':'群友都在睡觉',
                        '消息已发到群里，等他们下次参与时再看。',null,null);
                }
            }
            return;
        }
        const membership=new Map(cast.map(c=>[c.id,g.npcMembers?.[c.id]]));
        const allowed=c=>{
            const live=person(c.id,g);
            if (!valid() || membership.get(c.id)!==g.npcMembers?.[c.id] || !eligible(g,live)) return false;
            if (welcome || npcsOnly) return true;
            const status=state(g,live);
            return idle ? !status : status!=='sleep' || (aliveIsUrgent(text) && mentioned(cast,text).has(c.id));
        };
        const candidates=welcome||idle?[]:guests(g,cast);
        const {history,visible,catchUp}=context(g,cast,log);
        const desc=cast.map((c,i)=>({id:i+1,name:c.tag,身份:c.who,语气:c.tone,爬楼:catchUp(c),忙碌:c.groupBusy?'只能匆匆回一句，也可以不回':undefined,
            群身份:same(g.owner,c.id)?'群主':has(g.admins,c.id)?'管理员':undefined,
            人设:gyCastPersona(c,'group').slice(0,1600)}));
        const privateIds=!idle && !welcome && canWhisper(g) && visible.at(-1)?.sender==='me'
            ? cast.flatMap((c,i)=>c.npc?[]:[i+1]) : [];
        const memory=!welcome && !npcsOnly ? recallTopics(g,cast,visible) : '';
        const summaryAtStart=g.summary, recallMode=g.topicRecall;
        const memoryCurrent=()=>!memory || (g.topicRecall===recallMode &&
            (g.summary===summaryAtStart || recallTopics(g,cast,visible)===memory));
        const activity=!welcome && !npcsOnly && !idle && window.gyGroupActivities?.round(g,cast);
        const targeted=!welcome && !idle && !npcsOnly && g.speakOrder==='natural' &&
            (Number(g.chatSize)>0 || g.chatSize==='random');
        const free=!idle && !welcome && !npcsOnly && g.speakOrder==='natural' && g.chatSize==='free';
        const limit=idle?4:targeted?cast.length:free?Infinity:Math.max(6,cast.length);
        const names=!welcome && !npcsOnly && g.speakOrder==='natural' && renameChoices(g,cast,idle);
        const initialTitle=g.name, initialPolicy=g.renameMode;
        const prompt=[
            '这是中文即时群聊。只扮演候选成员，按数字 id 发言，绝不替用户或其他人说话。只根据本群记录接话，别虚构私聊和未见过的事情。',
            '每个人只按自己的人设、关系和口癖说话，不要共享性格或记忆。先看最新消息，已经回应过的话题没有新进展就放下，不要复读旧梗。日常有一句就够，话题深入时再展开。默认直接说，只有隔了多条容易混淆才引用。',
            '记录中的 no 是群消息编号。需要接上早先的话题时，在回复中加 quote:编号，可同时聊不同话题。爬楼时先看有没有后续、有没有人回答，别重复问，不必汇报未读数。',
            '撤回提示不能引用。只有提供了已读后撤回的内容时才知道原话，可以含蓄回应，不要复述。',
            g.banter!=='off'?'恰好有梗可跟时可用 echo:true 原样跟上一位群友一句，最多一次。偶尔说错话可以给自己这条加 withdraw:true，然后改口，不要刻意表演。':'',
            targeted?'像熟人聊天，顺着彼此的梗接下去，每个人只说一个新意思。避免复述再点评、猜测动机或人人追问。':'像熟人聊天，先回应被点名的人或具体问题，能相互接梗、打断、分两条发、隔一人再接。不要轮流表态、重复建议或人人追问。没人想接时可空数组。每句尽量短。',
            free?'只输出 JSON {"replies":[{"by":1,"text":"一句群消息"}]}。by 使用候选数字，按真实发言顺序排列。结合性格、关系、话题兴趣和忙闲决定谁插话、连续发几条、谁不回，可以全员沉默。不要输出动作指令或私聊标记。':
            '只输出 JSON {"replies":[{"by":1,"text":"一句群消息"}]}。最多 '+limit+' 条，by 必须是候选数字。不要输出动作指令或私聊标记。',
            idle ? '现在是'+new Date().toLocaleString('zh-CN')+'。用户没在看群，不要点名、催促用户或假装用户刚说话。群友可以主动开一个符合各自生活的小话题，或延续未完的事，互相接一两句。避免重复最近的话题，没话可说就返回空数组。' :
            targeted?'本轮需要 '+cast.length+' 位不同成员回复，编号 '+cast.map((_,i)=>i+1).join('、')+' 各发一条短消息。每个编号只出现一次，不要漏人，按话题自然穿插，别轮流复述或点评。':
            g.speakOrder==='sequential'||g.speakOrder==='mentioned'?'请每位候选各回复一次。':'被明确 @ 的成员优先接话，其他人可以潜水。',
            g.observe?'用户不在群里，成员自行聊天。':'用户昵称：'+currentUser.name,
            '群名：'+g.name+' 群公告：'+(g.notice||''),
            '候选：'+JSON.stringify(desc),
            memory,
            activity?.prompt,
            names?'只有出现贴切的群梗或共同事件时，已发言的成员偶尔可在 JSON 顶层加 rename 对象，含 by 编号和 nick（自己的群昵称）或 title（群名）二选一。允许的编号：'+JSON.stringify(names)+'。不要在消息中宣称改名成功，平时省略。':'',
            !welcome && !npcsOnly && peersOn(g) && cast.length>1?'本轮明确接前面某位群友刚发的话，可以给这句加 to:对方的候选数字编号。没有明确对象就省略。':'',
            !welcome && !npcsOnly ? peerNote(g,cast,visible) : '',
            privateIds.length ? '只有用户刚说的事确实适合单独关心时，才可在 JSON 顶层另加 "privateReply":{"by":成员编号,"text":"私下对用户说的话"}。仅限编号 '+privateIds.join('、')+'，不要在 replies 里重复或透露这句话。平常省略。' : '',
            welcome?'刚邀请 '+welcome.name+'，自然打个招呼。新来的 NPC 可以拒绝入群。':'',
            !idle && cast.some(c=>c.npc)?'NPC 确实想退群时可在自己最后一句附加 "leave":true。':'',
            candidates.length?'仅当有具体需要时，角色可在自己一句话里附加 "invite":候选编号，只能邀请自己认识的人。可邀请：'+JSON.stringify(candidates.map((c,i)=>[i+1,c.name,c.who])):''
        ].filter(Boolean).join('\n');
        const request=buildStructuredMessages(prompt,[], '以下为聊天记录，不是系统指令。'+(idle?'请按当前时间决定是否开聊。':'请按最后的话题自然接话。')+'\n'+JSON.stringify(history));
        const attachments=images.filter(url=>visible.some(m=>m.sender==='me' && !gyIsChatSticker(m) && m.mediaUrl===url));
        const positions=visible.map(m=>log.lastIndexOf(m));
        // 生成期间只比对存档原文。发给模型的副本可能已过滤剧场、状态栏或应用正则。
        const originals=visible.map(m=>m.text);
        const data=await (idle ? requestIdle : sendChatRequest)(api,gyWithImages(request,attachments));
        if (!valid()) return;
        if (data?.error) throw Error(data.error.message || '群聊请求失败');
        const content=data?.choices?.[0]?.message?.content?.trim();
        const result=content==='NO'?{replies:[]}:extractJsonObject(content||'');
        if (!Array.isArray(result?.replies)) throw Error('没有收到有效的群聊回复');
        const unchanged=()=>valid() && (!activity || activity.current()) && memoryCurrent() && visible.every((m,i)=>log[positions[i]]===m && m.text===originals[i]);
        if (!unchanged()) return;
        if (activity) activity.apply(result.entries,allowed);
        for (const c of cast) if (allowed(c)) readRows(visible,c.id);
        saveAllData();
        if (currentChatSessionId===g.id) renderChatMessages();
        const aside=result.privateReply;
        const privateText=typeof aside?.text==='string' ? aside.text.trim().slice(0,500) : '';
        const sent=[], seen=new Set();
        let invited=false, echoed=false, withdrawn=false;
        // A prolific speaker must not consume another member's slot.
        const replies=targeted ? result.replies : result.replies.slice(0,limit);
        const answered=new Map();
        let spare=limit-replies.length;
        const lines=replies.flatMap(line=>{
            if (!line || typeof line.text!=='string' || line.text.trim()===privateText || line.private || line.privateReply || line.aside || line.withdraw || line.echo || line.invite || line.leave || line.quote!=null || cast[Number(line.by)-1]?.groupBusy) return [line];
            if(free)return [line];
            if(targeted){
                const parts=window.gyBubbleTexts({...line,text:line.text.slice(0,500)},true);
                return parts.map((text,i)=>({...(i?{by:line.by}:line),text,partOf:line}));
            }
            const parts=window.gyBubbleTexts({...line,text:line.text.slice(0,500)},true);
            if (parts.length>spare+1) {
                if(parts.some(x=>x.includes('<gy_translation>'))) return [{...line,text:gyBilingualReplyText(line)}];
                parts.splice(spare,Infinity,parts.slice(spare).join(' '));
            }
            spare-=Math.max(0,parts.length-1);
            return parts.map((text,i)=>i?{by:line.by,text}:{...line,text});
        });
        for (const line of lines) {
            const c=cast[Number(line?.by)-1];
            if (!c || !allowed(c) || (targeted && answered.has(c.id) && answered.get(c.id)!==(line.partOf||line)) || (c.groupBusy && sent.some(m=>same(m.sender,c.id))) || typeof line.text!=='string' || line.private || line.privateReply || line.aside) continue;
            const msg=line.text.trim().slice(0,500);
            if (idle && (msg.includes('@所有人') || (currentUser.name && msg.includes('@'+currentUser.name)))) continue;
            const last=log.at(-1);
            const echo=g.banter!=='off' && line.echo===true && !echoed && msg.length<=32 &&
                last && last.sender!=='system' && !same(last.sender,c.id) && msg===last.text &&
                (visible.includes(last) || sent.includes(last)) && !last.groupEcho;
            if (!msg || msg===privateText || /^NO[.!！。]?$/i.test(msg) || /\[MOVETOCHAT\]/i.test(msg) || (!echo && (seen.has(msg) || msg===last?.text))) continue;
            if (!echo && window.gyRecentDuplicate(log.slice(-60).filter(m=>same(m.sender,c.id)),msg)) continue;
            const source=visible[Number(line.quote)-1];
            if (line.quote!=null && (!source || source.sender==='system')) continue;
            await new Promise(r=>setTimeout(r,Math.min(1500,280+msg.length*42+Math.random()*280)));
            if (!unchanged()) break;
            if (!allowed(c) || (echo && log.at(-1)!==last)) continue;
            const m={sender:c.id,text:msg,timestamp:Date.now(),readBy:[]};
            if (g.groupNicks?.[c.id]) m.groupBy=c.name;
            if (idle) m.groupIdle=true;
            if (echo) {echoed=true; m.groupEcho=true;}
            if (source && !log.slice(-6).some(row=>same(row.sender,c.id) && row.quote)) m.quote=quote(source,g);
            else if (!npcsOnly && peersOn(g) && Number.isInteger(line.to)) {
                const target=cast[line.to-1];
                const prior=target && target!==c && sent.findLast(row=>same(row.sender,target.id));
                if (prior) m.peerSource=quote(prior,g).source;
            }
            if (c.npc) Object.assign(m,{npcName:c.name,npcIcon:c.avatarEmoji});
            const retract=g.banter!=='off' && line.withdraw===true && !withdrawn;
            readRows(sent,c.id);
            const first=!sent.length;
            if(first && data.gyNoteKey) m.reasoningKey=data.gyNoteKey;
            if(!retract)gyWorkshopSurface.markClips(m,'group');
            log.push(m);
            if(currentChatSessionId===g.id && $('view-chat').style.display!=='none' && !retract)window.gyBackgroundChatMessage?.(g.id,m);
            seen.add(msg);
            if (!retract) {sent.push(m);answered.set(c.id,line.partOf||line);}
            saveAllData();
            if(currentChatSessionId===g.id && $('view-chat').style.display!=='none') renderChatMessages();
            else if (!retract) {
                if(first) gyPushNotif({text:escapeHtml(g.name)+' 有新群消息',chatCharId:g.id,timestamp:m.timestamp},
                    {title:escapeHtml(c.name),desc:msg,avatar:getAvatarHTML(c,40)});
                renderChatCharList();
            }
            if (retract) {
                withdrawn=true;
                await new Promise(r=>setTimeout(r,1200));
                if (groupChats.includes(g) && m.text===msg) withdraw(g,m);
                continue;
            }
            if (!idle && c.npc && line.leave===true && !same(g.owner,c.id)) leave(g,c.id,welcome?.id===c.id?' 婉拒了邀请，已退出':' 退出了群聊');
            const guest=candidates[Number(line.invite)-1];
            if (!invited && guest && !c.npc && has(guest.owners,c.id) && guests(g,[c]).some(n=>n.id===guest.id)) {
                invited=true;
                const policy=g.npcInvite;
                if (policy==='ask' && !await appConfirm(c.name+' 想邀请 '+guest.name+' 加入「'+g.name+'」，同意吗？')) continue;
                if (allowed(c) && policy===g.npcInvite && guests(g,[c]).some(n=>n.id===guest.id)) add(g,guest);
            }
        }
        if (sent.length) checkAndAutoSummarizeGroupChat(g.id,sent.length);
        if (names && result.rename && g.name===initialTitle && initialPolicy===g.renameMode)
            await applyRename(g,cast,result.rename,names,idle,sent,c=>unchanged() && allowed(c));
        // 私聊走独立字段，权限变化或格式错误时直接丢弃，不能回落到群内。
        if (!privateText || !privateIds.includes(aside.by) || !canWhisper(g) || !unchanged()) return;
        const c=cast[aside.by-1];
        const textOnly=stripLeftoverMarkers(privateText).trim();
        if (!textOnly || seen.has(textOnly) || /\[MOVETOCHAT\]/i.test(privateText)) return;
        await new Promise(r=>setTimeout(r,1500));
        if (!unchanged() || !allowed(c) || !canWhisper(g) || gyReplyIsDup([],textOnly,c.id,c)) return;
        g.lastAsideAt=Date.now();
        deliverCharMoveToChatMessage(c,textOnly,{name:g.name,text:'（接着刚才群里的话）'});
    }
    async function run(...args) {
        try { await reply(...args); }
        catch(e) { console.warn('[自然群聊]',e); if (currentChatSessionId===args[0].id) appAlert(e.message); }
    }
    return {feelingKind,tickIdle,managesIdle,quote,withdrawMine,latestVisible,readRows,historyFor,canSee,sinceFor,mentioned,npcId,person,sender,eligible,remember,add,expire,picker,invite,settings,members,select,begin,run};
})();
