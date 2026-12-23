// 复用消息的 readBy；补看只保留本次打开时的消息引用，不保存额外聊天副本。
window.gyGroupReview=(()=>{
    const area=document.getElementById('chatMessagesArea');
    const bar=document.createElement('section');
    bar.id='gyGroupReview';
    bar.hidden=true;
    area.before(bar);
    const visible=()=>!document.hidden && document.getElementById('view-chat').style.display!=='none'
        && area.style.display!=='none' && (chatListViewMode==='row' || !chatListShowingList);
    let session=null, missed=[], filter='', opened=false, away=true;
    const activity=m=>m.type==='groupActivity' && m.activity;
    function hide() {
        bar.hidden=true;
        bar.replaceChildren();
        missed=[];
        opened=false;
        filter='';
    }
    function labels(m,tags) {
        const result=[];
        const t=String(m.text||'');
        if (activity(m)) return [m.activity.options?'投票':'接龙'];
        if (m.quote?.author==='me' || (t.includes('@') && gyGroup.mentioned(tags,t).has('me'))) result.push('提到我');
        const feeling=gyGroup.feelingKind(m);
        if (feeling && feeling!=='亲近') result.push('争执与和解');
        if (/说好了|约好了|一言为定|不见不散|到时候见|记得带|(?:明天|后天|周[一二三四五六日天末]|下周|今晚).{0,20}(?:一起|见面|集合|碰头|点见|来接|出发|去看|吃饭)|(?:一起|约在).{0,12}(?:点|周末|明天)/.test(t)) result.push('约定');
        if (m.type==='money' || m.type==='invite' || m.type==='parcel') result.push('群动态');
        return result;
    }
    function button(text,fn,cls='') {
        const b=document.createElement('button');
        b.type='button';b.className=cls;b.textContent=text;b.onclick=fn;
        return b;
    }
    function jump(m) {
        if (!session || currentChatSessionId!==session.id) return;
        const i=globalChats[session.id]?.indexOf(m);
        if (!(i>=0)) return;
        opened=false;
        paint();
        window.gyChatJumpTo?.(area,i);
    }
    function paint() {
        if (!missed.length || !session) return hide();
        const tags=[...gyGroup.members(session),{id:'me',tag:currentUser.name,handle:currentUser.handle}];
        const rows=missed.map(m=>({m,k:labels(m,tags)}));
        const count=rows.filter(r=>!activity(r.m)).length;
        const mentions=rows.filter(r=>r.k.includes('提到我')).length;
        const updates=rows.length-count;
        const summary=[count && count+' 条消息',mentions && mentions+' 条提到我',updates && (!count || !mentions) && updates+' 项活动更新'].filter(Boolean).join(' · ');
        const top=document.createElement('div');
        top.className='gyr-top';
        const toggle=button('离开期间 '+summary,()=>{opened=!opened;paint()},'gyr-toggle');
        toggle.setAttribute('aria-expanded',String(opened));
        const close=button('×',hide,'gyr-close');
        close.setAttribute('aria-label','关闭补看');
        top.append(toggle,button('从头看',()=>jump(rows.find(r=>!activity(r.m))?.m || missed[0])),close);
        bar.hidden=false;
        bar.replaceChildren(top);
        if (!opened) return;
        const panel=document.createElement('div'), tabs=document.createElement('div'), list=document.createElement('div');
        panel.className='gyr-panel';tabs.className='gyr-tabs';list.className='gyr-list';
        const keys=['提到我','投票','接龙','约定','争执与和解','群动态'].filter(k=>rows.some(r=>r.k.includes(k)));
        if (filter && !keys.includes(filter)) filter='';
        for (const key of ['',...keys]) {
            const tab=button(key || '全部',()=>{filter=key;paint()});
            tab.setAttribute('aria-pressed',String(filter===key));
            tabs.append(tab);
        }
        const items=rows.filter(r=>!filter || r.k.includes(filter));
        if (!filter) items.sort((a,b)=>Number(b.k.length>0)-Number(a.k.length>0));
        let start=0;
        function more() {
            for (const {m,k} of items.slice(start,start+30)) {
                const line=button('',()=>jump(m),'gyr-item');
                const head=document.createElement('span'),desc=document.createElement('span');
                const who=m.sender==='me'?'我':gyGroup.sender(m,session)?.name || '原群友';
                const time=m.timestamp?new Date(m.timestamp).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
                head.textContent=[who,k.join(' · '),time].filter(Boolean).join(' · ');
                desc.textContent=activity(m)?m.activity.title+' · '+m.activity.entries.length+' 人参与':
                    String(m.text || (m.mediaUrl?'[图片]':'[消息]')).replace(/\s+/g,' ').slice(0,100);
                line.append(head,desc);list.append(line);
            }
            start+=30;
            if (items.length>start) {
                const next=button('查看更多',()=>{next.remove();more()});
                list.append(next);
            }
        }
        more();
        panel.append(tabs,list);bar.append(panel);
    }
    function capture(g,history,entering) {
        if (!visible()) {away=true;hide();return false}
        const arrived=away || session!==g || entering;
        session=g;away=false;
        if (arrived) hide();
        let changed=false;
        const old=missed.length?new Set(missed):null, keep=[];
        for (const m of history) {
            const unread=chatUnreadForMe(m), update=activity(m) && m.activity.unseen;
            if (old?.has(m) || (arrived && (unread || update))) keep.push(m);
            if (unread) { (m.readBy||=[]).push('me');changed=true; }
            if (update) { delete m.activity.unseen;changed=true; }
        }
        missed=keep;
        if (old || missed.length) paint();
        if (changed) renderChatCharList();
        return changed;
    }
    document.addEventListener('visibilitychange',()=>{
        if (document.hidden) {away=true;return}
        if (visible() && groupChats.some(g=>g.id===currentChatSessionId)) renderChatMessages();
    });
    return {capture,hide};
})();
