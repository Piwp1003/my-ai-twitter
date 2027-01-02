/* 💚 微信：照着手机微信做的整页软件（原来的「微信模式」换成了这个）——单独的一份聊天记录（TA 跟平时聊天、iMessage 的都知道），文字 / 语音 / 照片 / 表情 / 引用 / 撤回 / 拍一拍 / 红包 / 转账（接钱包）/ 位置 / 名片 / 语音视频通话 / 群聊；通讯录（备注、状态）；朋友圈（跟 TA 手机里的同一份）；公众号（TA 自己的号会写文章）；收藏、我的状态 */
if (window.__gysWechat) return; window.__gysWechat = 1;
const G = window.GYS, APP = 'wechat', esc = G.esc;
X.feat('gysWechat', { n: '💚 微信', desc: '微信：单独一份聊天记录（TA 都知道），语音、表情、引用、撤回、拍一拍、红包转账、通话、群聊；通讯录、朋友圈、公众号、收藏、状态；TA 会主动发微信、发朋友圈、给你点赞评论、拍一拍你、改状态、写公众号' });
const ST = X.store('gyswechat');
window.gyLineStore?.('app:'+APP,({id,who,slot,entries,rows,flush})=>{
    const belongs=(t,k)=>k===who || t?.who===who || t?.with===who || t?.members?.includes(who);
    if(APP==='wechat' && CALL && CALL.w===who)throw Error('请先结束微信通话');
    for(const k of ['th','dms','rooms','trash'])entries(APP+':'+k,D[k],(t,key)=>belongs(k==='trash'?t.t:t,key));
    for(const k of ['status','wall'])slot(APP+':'+k,D[k],who);
    if(APP==='wechat'){
        for(const m of D.my||[]){
            rows('wxlikes:'+m.id,m.likes,w=>w===who);
            rows('wxcm:'+m.id,m.cm,x=>x.by===who || x.to===who);
        }
    }
    flush.add(()=>{if(G.isOpen(APP))G.close(APP);return ST.set('d',D)});
});
let D = { th: {}, my: [], favs: [], status: {}, remark: {}, pat: {}, subs: [], cfg: { keep: 800 }, last: {} };
const saveD = (() => { let t; return () => { clearTimeout(t); t = setTimeout(() => ST.set('d', D), 300); }; })();
const W = window.gysWx = {};
const WX_DRAFT={},WX_VOICE={};let WX_MO_MENU='',WX_COMMENT=null,WX_TAB='chats',WX_RECORD=null;
const BUSY = {};
const P = (id, def, vars) => X.pl(id, def, vars);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const charOfW = w => G.charOf(w);
const nameOf = w => (w === 'me' ? G.meName() : (D.remark[w] || G.nick(APP, w)));
const thOf = id => D.th[id];
const msgOf = (t, id) => t.msgs.find(m => m.id === id);
function dmOf(w) { D.th[w] = D.th[w] || { id: w, kind: 'dm', who: w, members: [w], name: '', msgs: [], at: Date.now(), unread: 0, pin: false, mute: false }; return D.th[w]; }
const thName = t => t.kind === 'group' ? (t.name || t.members.map(nameOf).join('、')) + `(${t.members.length + 1})` : nameOf(t.who);
function wxPair(m){return window.GYPostBilingual?GYPostBilingual.split(m):{original:String(m.text||''),translation:typeof m.translation==='string'?m.translation:''};}
function addMsg(t, m) { if(thOf(t.id)!==t)return m; if(!m.t||m.t==='text'||m.t==='voice'){const pair=wxPair(m);if(pair.translation)m=Object.assign({},m,{text:pair.original,translation:pair.translation});} const x = Object.assign({ id: G.uid('w'), from: 'me', t: 'text', text: '', at: Date.now() }, m); t.msgs.push(x); t.at = x.at; const k = Math.max(100, Number(D.cfg.keep) || 800); if (t.msgs.length > k) t.msgs.splice(0, t.msgs.length - k); saveD(); return x; }
const isViewing = id => { const v = G.isOpen(APP) && G.top(APP); return !!(v && v.id === 'th_' + id); };
const unreadAll = () => Object.values(D.th).reduce((n, t) => n + (t.mute ? 0 : t.unread || 0), 0);
const wallet = () => window.gyWallet || null;
const statusOf = w => { if(D.contactFlags?.[w]?.chat)return null;const s = D.status[w]; return s && Date.now() - s.at < 24 * 3600e3 ? s : null; };

/* ---------------- 提示词 ---------------- */
const DEF_REPLY = `{{我是谁}}
当前是微信私聊。其他渠道的近况仅作背景：
{{平时}}
当前会话：
{{记录}}
{{情况}}
贴图只传达语气，不能凭图判断本人状态。明确说不用回可返回 []。本次按以下平台字段输出。
只输出 JSON 数组：[{"text":"原语言消息","translation":"需要双语时写对应简体中文译文，否则留空；遵从人设语言与停止翻译要求","quote":true或false（是不是引用回复她最后那句）,"voice":true或false,"sticker":"表情包（没有就空）","photo":"照片内容（没有就空）","pat":true或false,"hb":红包金额（没有就0）,"hbNote":"红包上写的话","zz":转账金额（没有就0）,"recall":true或false}]`;
const DEF_GROUP = `微信群「{{群名}}」，群里有：
{{成员}}
最近的：
{{记录}}
{{情况}}
群里最有话说的人先接话，其他人可以接他的梗、有不同看法或继续忙。只用各自在场、看见或被告知的事，私聊内容不自动公开。贴图只传递语气，不能据图认定本人状态。别轮流复述用户的话或排队确认。自然聊，可以发表情包、@人。
只输出 JSON 数组：[{"by":"名字","text":"消息","sticker":"表情包（没有就空）","hb":红包金额（没有就0）}]`;
const DEF_TEXT = `{{我是谁}}
你主动在微信联系对方。{{要求}}
其他渠道的近况：
{{平时}}
当前会话：
{{记录}}
只输出 JSON 数组：[{"text":"原语言消息","translation":"需要双语时的简体中文译文，否则留空","voice":true或false,"sticker":"表情包（没有就空）","photo":"照片内容（没有就空）"}]`;
const DEF_MOMENT = `{{我是谁}}
你要发一条微信朋友圈（只有微信好友看得到）。按你此刻的生活、心情、今天发生的事来写（可以配几张图，写图上是什么）。最近你们聊的：
{{最近}}
只输出 JSON：{"text":"朋友圈文字（可以很短）","imgs":["图片内容"],"loc":"位置（可空）"}`;
const DEF_ARTICLE = `{{我是谁}}
你有一个自己的微信公众号「{{号名}}」，现在写一篇推送（按你的身份、爱好、最近的生活；可以是随笔、教程、日记、影评、你在乎的事……偶尔会有只有她看得懂的话）。最近你们聊的：
{{最近}}
只输出 JSON：{"title":"标题","digest":"摘要（一句）","body":"正文（300~800 字，可以分段）"}`;
const DEF_CALL = `{{我是谁}}
你们正在微信{{类型}}。{{情况}}
通话里刚才说的：
{{记录}}
接着说一两句（口语、通话的感觉，可以有语气词、停顿）。只写你说的话。`;
X.plGroup('💚 微信', 'gysWechat', [
    ['wx.reply', 'TA 在微信回你', '你在微信给 TA 发消息时', '{{我是谁}} {{平时}} {{记录}} {{情况}}'],
    ['wx.group', '微信群聊', '你在群里说话 / 群里自己聊起来时', '{{群名}} {{成员}} {{记录}} {{情况}}'],
    ['wx.text', 'TA 主动发微信', 'TA 自己想发时', '{{我是谁}} {{要求}} {{平时}} {{记录}}'],
    ['wx.moment', 'TA 发朋友圈', 'TA 自己想发时', '{{我是谁}} {{最近}}'],
    ['wx.article', 'TA 的公众号写文章', 'TA 自己想写时', '{{我是谁}} {{号名}} {{最近}}'],
    ['wx.call', '微信通话里 TA 说话', '语音 / 视频通话时', '{{我是谁}} {{类型}} {{情况}} {{记录}}']
], { 'wx.reply': DEF_REPLY, 'wx.group': DEF_GROUP, 'wx.text': DEF_TEXT, 'wx.moment': DEF_MOMENT, 'wx.article': DEF_ARTICLE, 'wx.call': DEF_CALL });
function whoAmI(w) { const c = charOfW(w); if (c) return G.actorPrompt(c); const b = G.base(w) || {}; return `你是${b.name || nameOf(w)}。${b.persona || ''} ${b.tone || ''}\n（给你发微信的人：${G.meName()}）`; }
function wxStickerTone(m) {
    const label=String(m.text||'');
    if (/睡|困|晚安|zzz/i.test(label)) return '[贴图·可能是卖萌、装傻或收尾]';
    if (/哭|泪|委屈/.test(label)) return '[贴图·可能是在夸张吐槽或撒娇]';
    if (/哈哈|笑|狗头/.test(label)) return '[贴图·可能在打趣]';
    if (/亲|抱|贴贴/.test(label)) return '[贴图·可能在表达亲近]';
    return '[贴图·语气待结合上下文]';
}
function wxHint(t,limit) {
    const recent=new Set(t.msgs.slice(-18).filter(m=>m.t==='sticker').map(m=>m.text));
    return G.chatHint({...t,msgs:t.msgs.slice(-60).map(m=>m.t==='sticker'?{...m,text:wxStickerTone(m)}:m)},limit,recent);
}
function lineOf(t, m, viewer) {
    m = G.promptRow(t,m);
    const who = m.from === 'me' ? (charOfW(viewer) ? X.me(charOfW(viewer)) : G.meName()) : m.from === 'sys' ? '（系统）' : m.from === viewer ? '你' : nameOf(m.from);
    if (m.recalled) return `${who}：（撤回了一条消息${m.seen ? '，你看到写的是「' + (m.t==='sticker'?wxStickerTone(m):m.text) + '」' : ''}）`;
    const q = m.quote && G.promptQuote(t,msgOf(t, m.quote));
    const s = { voice: () => '[语音] ' + m.text, img: () => '[照片]' + (m.desc ? '（' + m.desc + '）' : ''), sticker: () => wxStickerTone(m), hb: () => `[红包 ¥${m.amt}${m.note ? ' ' + m.note : ''}]（${m.st === 'open' ? '已领取' : m.st === 'back' ? '已退回' : '还没领'}）`, zz: () => `[转账 ¥${m.amt}${m.note ? ' ' + m.note : ''}]（${m.st === 'open' ? '已收款' : m.st === 'back' ? '已退还' : '待收款'}）`, pat: () => m.text, loc: () => '[位置] ' + m.text, card: () => '[名片] ' + nameOf(m.card), call: () => `[${m.video ? '视频' : '语音'}通话 ${m.sec ? durS(m.sec) : '未接通'}]`, post: () => '[分享了一条' + G.cardText(m.card) + ']' }[m.t];
    return `${who}：${q ? `（引用「${q.t==='sticker'?wxStickerTone(q):(q.text || '').slice(0, 20)}」）` : ''}${s ? s() : m.text}`;
}
const recLines = (t, viewer, n) => t.msgs.slice(-(n || 18)).map(m => lineOf(t, m, viewer)).join('\n') || '（还没聊过）';
function situ(t, w) { const L = []; const h = new Date().getHours(); L.push(`现在 ${h} 点`); const last = t.msgs.filter(m => m.from === 'me').slice(-1)[0]; if (last && Date.now() - last.at > 3600e3) L.push('她这条是隔了挺久才回的'); const st = statusOf('me'); if (st) L.push(`她的微信状态：${st.ico} ${st.t}`); const ps = t.msgs.filter(m => m.t === 'pat' && m.from === 'me' && Date.now() - m.at < 120e3); if (ps.length) L.push('她刚拍了拍你'); return L.join('；'); }
const durS = s => String(Math.floor(s / 60)).padStart(2,'0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');

/* ---------------- TA 回 ---------------- */
async function taReply(t, extra) { if(thOf(t.id)!==t)return;
    if (t.batchReply && t.pendingReplies) return;
    if (BUSY[t.id]) { t.again = 1; return; } const w = t.who; const c = charOfW(w); if (!G.base(w)) return;
    BUSY[t.id] = 1; t.typing = 1; G.repaint(APP);
    const current=G.replyGuard(t,thOf);
    const interrupted=Symbol('new turn');
    const waitForBubble=async ms=>{
        if(!current())throw interrupted;
        await sleep(ms);
        if(!current())throw interrupted;
    };
    try {
        await sleep(G.rnd(800, 2000)); if (!current()) return;
        for (const m of t.msgs.filter(m => (m.t === 'hb' || m.t === 'zz') && m.from === 'me' && !m.st)) { m.st = Math.random() < 0.85 ? 'open' : 'back'; addMsg(t, { from: 'sys', t: 'sys', text: `${nameOf(w)}${m.st === 'open' ? (m.t === 'hb' ? '领取了你的红包' : '已收款') : (m.t === 'hb' ? '没有领你的红包' : '退还了你的转账')}` }); }
        const her = t.msgs.filter(m => m.from === 'me' && !m.recalled).slice(-1)[0];
        if (!current()) return;
        const interest = window.gyCuriosity?.phone(c, APP, t, 'chat');
        const o = X.json(await X.ask(P('wx.reply', DEF_REPLY, { 我是谁: c ? G.privatePrompt(c,t) : whoAmI(w), 平时: c ? G.recentAll(c, APP) : '（没有）', 记录: recLines(t, w), 情况: situ(t, w) + (extra ? '；' + extra : '') } ) + wxHint(t) + (interest?.prompt || '')));
        if (!current() || !Array.isArray(o) || !o.length) return;
        for (const x of G.replyRows(o,5)) {
            if (!x) continue;
            const add = async (o2, ms) => { t.typing = 1; G.repaint(APP); await waitForBubble(ms || 900); const m = addMsg(t, Object.assign({ from: w }, o2)); if (!isViewing(t.id)) t.unread = (t.unread || 0) + 1; G.repaint(APP); return m; };
            if (x.pat) await add({ t: 'pat', text: `「${nameOf(w)}」拍了拍我${D.pat.me || ''}` }, 500);
            const sticker=G.chatSticker(x.sticker); if(sticker) await add(sticker,600);
            if (x.photo) await add({ t: 'img', desc: X.plain(x.photo).slice(0, 40) }, 1200);
            if (Number(x.hb) > 0) await add({ t: 'hb', amt: Math.min(200, Math.round(Number(x.hb) * 100) / 100), note: X.plain(x.hbNote || '恭喜发财，大吉大利').slice(0, 20) });
            if (Number(x.zz) > 0) await add({ t: 'zz', amt: Math.round(Number(x.zz) * 100) / 100, note: X.plain(x.hbNote || '').slice(0, 20) });
            const pair=wxPair(x),tx = G.replyText(X.plain(pair.original),500); if (!tx || G.chatRepeat(t,w,tx)) continue;
            t.typing = 1; G.repaint(APP); await waitForBubble(Math.min(2600, 400 + tx.length * 60));
            const m = addMsg(t, { from: w, t: x.voice ? 'voice' : 'text', text: tx, translation:G.replyText(X.plain(pair.translation||''),1500), sec: x.voice ? Math.max(2, Math.round(tx.length / 4)) : 0, quote: G.chatQuote(t,her,x.quote) });
            if (!isViewing(t.id)) t.unread = (t.unread || 0) + 1; G.repaint(APP);
            if (x.recall) { await waitForBubble(G.rnd(1500, 4000)); m.recalled = Date.now(); m.seen = isViewing(t.id); saveD(); G.repaint(APP); }
        }
        const first = t.msgs.filter(m => m.from === w).slice(-1)[0];
        interest?.finish(o);
        if (!isViewing(t.id) && !t.mute && first && c) G.notify(APP, c, `💚 <b>${X.esc(nameOf(w))}</b>`, preview(t, first), X.go('gysWechatOpenThread', t.id));
    } catch (e) {} finally { BUSY[t.id] = 0; t.typing = 0; saveD(); G.repaint(APP); if (t.again) { t.again = 0; setTimeout(() => taReply(t, '她在你回的时候又发了几条'), 800); } }
}
async function groupReply(t, extra) {
    if (t.batchReply && t.pendingReplies) return;
    if (BUSY[t.id]) return; BUSY[t.id] = 1; t.typing = 1; G.repaint(APP);
    try {
        await sleep(G.rnd(800, 1800)); if (t.pendingReplies || thOf(t.id)!==t) return;
        const limit=G.replyLimit(t);
        const o = X.json(await X.ask(P('wx.group', DEF_GROUP, { 群名: thName(t), 成员: t.members.map(w=>G.chatMember(w,nameOf(w))).join('\n') + `\n· ${G.meName()}（用户本人）`, 记录: recLines(t, ''), 情况: (extra || '') }) + wxHint(t,limit)));
        if (!Array.isArray(o)) return;
        const speakers=new Set();
        const last=t.msgs.filter(m=>m.from!=='sys').at(-1);
        for (const x of G.replyRows(o,Math.max(6,limit))) {
            if (!x || !x.by) continue;
            const w=t.members.find(m=>nameOf(m)===x.by || G.base(m)?.name===x.by);
            if (!w || !G.base(w) || (limit && speakers.size>=limit && !speakers.has(w))) continue;
            const parts=[];
            const sticker=G.chatSticker(x.sticker);
            if(sticker) parts.push(sticker);
            if(Number(x.hb)>0) parts.push({t:'hb',amt:Math.min(100,Number(x.hb)),note:'恭喜发财'});
            if(typeof x.text==='string') {
                const text=chatReplyStyleMode==='classic'?X.plain(x.text).slice(0,500):X.plain(x.text);
                if (!G.chatRepeat(t,w,text)) for(const part of (chatReplyStyleMode==='classic'?window.gyGroupParts(text):[text])) parts.push({text:part});
            }
            for (const part of parts) {
                if (!part.t && (!part.text || G.chatRepeat(t,w,part.text))) continue;
                await sleep(Math.min(1800,450+(part.text||'').length*45));
                if(thOf(t.id)!==t || !t.members.includes(w)) break;
                speakers.add(w);
                addMsg(t,{from:w,...part});
                if(!isViewing(t.id)) t.unread=(t.unread||0)+1;
                G.repaint(APP);
            }
        }
    } catch (e) {} finally { BUSY[t.id] = 0; t.typing = 0; saveD(); G.repaint(APP); }
}
const controls=G.chatControls(APP,W,'gysWx',thOf,saveD,BUSY,(t,urgent)=>{
    if(t.kind==='group') return groupReply(t);
    return taReply(t);
});
function afterSend(t,opt) { controls.send(t,opt); }


/* ---------------- 页面：微信 / 通讯录 / 发现 / 我 ---------------- */
function preview(t, m) { if (!m) return ''; if (m.recalled) return (m.from === 'me' ? '你' : '"' + nameOf(m.from) + '"') + '撤回了一条消息'; const who = t.kind === 'group' && m.from !== 'me' && m.from !== 'sys' ? nameOf(m.from) + '：' : ''; return who + ({ voice: '[语音]', img: '[图片]', sticker: '[动画表情]', hb: '[微信红包]', zz: '[转账]', loc: '[位置]', card: '[个人名片]', call: m.video ? '[视频通话]' : '[语音通话]', post: '[链接] ' + G.cardText(m.card).slice(0, 20) }[m.t] || m.text); }
const timeShort = t => { const d = new Date(t), n = new Date(); if (d.toDateString() === n.toDateString()) return G.hm(t); if (n - d < 2 * 86400e3 && n.getDate() !== d.getDate()) return '昨天'; if (n - d < 7 * 86400e3) return '星期' + '日一二三四五六'[d.getDay()]; return (d.getMonth() + 1) + '/' + d.getDate(); };
const wav = (w, sz) => `<span class="wx-av" style="width:${sz}px;height:${sz}px">${G.av(APP, w, sz)}</span>`;
function chatsTab() {
    const L = Object.values(D.th).filter(t => t.msgs.length || t.kind === 'group' || G.top(APP)?.id==='th_'+t.id).sort((a, b) => (b.pin - a.pin) || (b.at - a.at));
    const run = runOn() && (G.chars().length || mySteps()) ? (() => { const RL = runList(), me = RL.findIndex(x => x.w === 'me'); const nl = Object.keys(runDay().lkMe).length; return `<div class="wx-ch" onclick="gysWx.run()"><span class="wx-av wx-runav" style="width:48px;height:48px">🏃</span>${nl && (D.runSeen || 0) < Math.max(...Object.values(runDay().lkMe)) ? '<i class="wx-dot"></i>' : ''}<div><b>微信运动</b><small>${nl ? `[${nl}个赞] ` : ''}[应用消息] 今天 ${fmtN(mySteps())} 步，排名第 ${me + 1}</small></div><em>${G.hm(Date.now())}</em></div>`; })() : '';
    return `<div class="wx-srch" onclick="gysWx.search()">🔍 搜索</div>${L.map(t => { const m = t.msgs.filter(x => x.t !== 'sys').slice(-1)[0]; return `<div class="wx-ch${t.pin ? ' pin' : ''}" onclick="gysWx.open('${t.id}')" data-wx-row="${esc(t.id)}">${t.kind === 'group' ? `<span class="wx-gav">${[...t.members,'me'].slice(0, 4).map(w => G.av(APP, w, 20)).join('')}</span>` : wav(t.who, 48)}${t.unread ? (t.mute ? '<i class="wx-dot"></i>' : `<i class="wx-red">${t.unread > 99 ? '99+' : t.unread}</i>`) : ''}<div><b>${esc(thName(t))}</b><small>${t.typing ? '对方正在输入…' : esc(preview(t, m)).slice(0, 40)}</small></div><em>${m ? timeShort(m.at) : ''}${t.mute ? '<br><span class="wx-muted">'+G.ic('bell',14)+'</span>' : ''}</em></div>`; }).join('')}${run}${L.length||run?'':'<div class="gys-empty">还没有聊天<br>去「通讯录」点一个人发消息</div>'}`;
}
W.rowMenu = async id => { const t = thOf(id); if (!t) return; const ops = [t.pin ? '取消置顶' : '置顶该聊天', t.mute ? '开启新消息提醒' : '消息免打扰', t.unread ? '标为已读' : '标为未读', t.kind==='group'?'删除群聊（含消息）':'删除该聊天']; const i = await G.sheet(ops); if (i == null) return; if (i === 0) t.pin = !t.pin; else if (i === 1) t.mute = !t.mute; else if (i === 2) t.unread = t.unread ? 0 : 1; else if (await G.confirm(t.kind==='group'?'删除群聊「'+thName(t)+'」及本群消息？成员和私聊保留。':'删除和' + thName(t) + '的聊天记录？') && thOf(id)===t) delete D.th[id]; saveD(); G.repaint(APP); };
const wxNames=()=>G.chars().map(c=>'c:'+c.id).concat(G.npcs().map(n=>'n:'+n.id));
const wxCollator=new Intl.Collator('zh-CN-u-co-pinyin');
function wxInitial(name){
    const first=Array.from(String(name).trim())[0]||'';
    if(/^[a-z]$/i.test(first))return first.toUpperCase();
    if(!/[\u4e00-\u9fff]/.test(first))return '#';
    const starts='阿八嚓哒妸发旮哈击喀垃妈拿噢啪期然撒塌挖昔压匝';
    for(let i=starts.length-1;i>=0;i--)if(wxCollator.compare(first,starts[i])>=0)return 'ABCDEFGHJKLMNOPQRSTWXYZ'[i];
    return '#';
}
function wxPeopleRows(ids){
    return ids.map(w=>{
        const st=statusOf(w);
        return `<div data-who="${esc(w)}" onclick="gysWx.card(this.dataset.who)">${wav(w,40)}<span class="wx-cn">${esc(nameOf(w))}${st?`<small>${esc(st.ico)} ${esc(st.t)}</small>`:''}</span></div>`;
    }).join('');
}
const wxDirectoryIcons=[
 'M9 3a4 4 0 1 0 .01 8A4 4 0 0 0 9 3M1 20q0-8 8-8t8 8ZM19 6v7m-3.5-3.5h7',
 'M12 2a10 9 0 1 1-5 17l-4 2 1-5A10 9 0 0 1 12 2ZM12 6a3 3 0 1 0 .01 6A3 3 0 0 0 12 6M6 17q6-9 12 0Z',
 'M9 4a4 4 0 1 0 .01 8A4 4 0 0 0 9 4M1 20q0-7 8-7t8 7ZM15 4q9 2 2 8 5 1 6 8h-4',
 'M2 13 13 2h9v9L11 22ZM17 5a2 2 0 1 0 .01 4A2 2 0 0 0 17 5',
 'M2 4q6 0 9 5v12q-8-2-9-9ZM22 4q-6 0-9 5v12q8-2 9-9Z',
 'M1 12 6 3l6 9-6 9ZM12 12l6-9 5 9-5 9Z',
 'M3 17l1-4C-3 3 14-2 17 8M13 9c11-2 13 11 5 11l-3 2 .5-2C5 18 6 11 13 9'
];
function wxDirectoryRow(i,label,action){
    const color=['#efa24d','#efa24d','#58bc70','#4986d2','#4284e4','#56aaf0','#4986d2'][i];
    return `<div onclick="${esc(action)}"><span class="wx-dir-icon" style="background:${color}"><svg width="24" height="24" viewBox="0 0 24 24"><path d="${wxDirectoryIcons[i]}" fill="${i===6?'none':'white'}" fill-rule="evenodd" stroke="white" stroke-width="1.4" stroke-linejoin="round"/></svg></span><span>${label}</span></div>`;
}
W.directory=kind=>{
    const title={new:'新的朋友',chat:'仅聊天的朋友',tag:'标签',work:'企业微信联系人',near:'附近的人'}[kind];
    G.push(APP,{title,html:()=>{
        const ids=wxNames(),flags=D.contactFlags||{};
        if(kind==='tag'){
            const tags=[...new Set(ids.map(w=>flags[w]?.tag).filter(Boolean))];
            return tags.map(tag=>`<div class="wx-sec">${esc(tag)}</div><div class="wx-cells">${wxPeopleRows(ids.filter(w=>flags[w]?.tag===tag))}</div>`).join('')||'<div class="gys-empty">在朋友设置中添加标签</div>';
        }
        const list=kind==='new'?ids.filter(w=>!D.th[w]?.msgs?.length):kind==='near'?ids.filter(w=>w.startsWith('n:')):ids.filter(w=>flags[w]?.[kind]);
        return '<div class="wx-cells">'+(wxPeopleRows(list)||'<div class="gys-empty">'+(kind==='new'?'暂无未聊过的朋友':kind==='near'?'暂无附近的 NPC':'可在朋友设置中添加')+'</div>')+'</div>';
    }});
};
W.contactFlag=async(w,key)=>{
    const flags=D.contactFlags??={}, f=flags[w]??={};
    if(key==='tag'){
        const value=await G.input('标签（留空移除）',f.tag||'');
        if(value==null)return;
        f.tag=X.plain(value).trim().slice(0,24);
    }else f[key]=!f[key];
    saveD();G.repaint(APP);
};
W.letter=letter=>{
    const body=document.querySelector('#gys_wechat>.gys-body');
    if(!body)return;
    const target=body.querySelector('[data-letter="'+letter+'"]');
    if(letter==='↑')body.scrollTop=0;
    else if(target)body.scrollTop+=target.getBoundingClientRect().top-body.getBoundingClientRect().top;
    else if(letter==='#')body.scrollTop=body.scrollHeight;
};
function contactsTab(){
    const names=wxNames().sort((a,b)=>wxCollator.compare(nameOf(a),nameOf(b)));
    const sections=new Map();
    for(const w of names){
        const letter=D.contactFlags?.[w]?.star?'☆':wxInitial(nameOf(w));
        if(!sections.has(letter))sections.set(letter,[]);
        sections.get(letter).push(w);
    }
    const letters='↑☆ABCDEFGHIJKLMNOPQRSTUVWXYZ#';
    const links=[['新的朋友',"gysWx.directory('new')"],['仅聊天的朋友',"gysWx.directory('chat')"],['群聊','gysWx.groupsPage()'],['标签',"gysWx.directory('tag')"],['公众号','gysWx.subsPage()'],['服务号','gysWx.services()']];
    return '<div class="wx-srch" onclick="gysWx.search()">搜索</div><section class="wx-directory"><div class="wx-cells">'+links.map(([label,action],i)=>wxDirectoryRow(i,label,action)).join('')+'</div><div class="wx-sec">我的企业及企业联系人</div><div class="wx-cells">'+wxDirectoryRow(6,'企业微信联系人',"gysWx.directory('work')")+'</div>'+
        [...letters].filter(c=>sections.has(c)).map(c=>`<div class="wx-sec" data-letter="${c}">${c}</div><div class="wx-cells">${wxPeopleRows(sections.get(c))}</div>`).join('')+
        `<div class="wx-count">${names.length} 位联系人</div></section>`;
}
function wxMenuArt(label,icon){
 const art={
  '朋友圈':'<circle cx="12" cy="12" r="10" stroke="#63ab70"/>'+['#e5993c','#e6594b','#7d81ce','#599fdb','#56bb93','#a6c85b'].map((color,i)=>`<path transform="rotate(${60*i} 12 12)" d="M12 2l6 11" stroke="${color}"/>`).join(''),
  '视频号':'<path d="M12 11C2-3 0 3 5 15S13 8 17 5C25-2 22 14 18 18Q16 20 12 11Z"/>',
  '直播':'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/>',
  '扫一扫':'<path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M2 12h20"/>',
  '听一听':'<path d="M10 17V3l9 4v10"/><ellipse cx="7" cy="17" rx="3" ry="2"/><ellipse cx="16" cy="18" rx="3" ry="2"/>',
  '看一看':'<path d="M12 1 16 5 22 6 20 12 22 18 16 19 12 23 8 19 2 18 4 12 2 6 8 5Z"/><circle cx="12" cy="12" r="5"/>',
  '搜一搜':'<path stroke-width="2" d="M12 2v6M2 10l6 1m8 0 6-1M7 21l3-6m7 6-3-6"/>',
  '附近的人':'<circle cx="6" cy="5" r="3"/><circle cx="18" cy="5" r="3"/><path d="M3 11h6L7 22H5Zm12 0h6l-2 11h-2Z"/>',
  '游戏':'<path d="m2 12 10-10 10 10-10 10Z"/><path stroke="#e69136" d="M12 2v20"/><path stroke="#5bac8b" d="M2 12h20"/><circle cx="12" cy="12" r="4" fill="white"/>',
  '小程序':'<circle cx="12" cy="12" r="10"/><path d="M8 13c-6 5 4 8 4 2V9c0-6 10-3 4 2"/>',
  '服务':'<path d="M4 18C-4 6 12-1 20 6c7 8-3 16-12 13l-4 2ZM7 11l4 3 7-6"/>',
  '收藏':'<path d="m2 7 10-5 10 5-10 5Z"/><path stroke="#4783cb" d="M2 7v10l10 5V12"/><path stroke="#dd6050" d="M22 7v10l-10 5"/>',
  '相册':'<rect x="2" y="3" width="20" height="18" rx="2"/><path d="m3 17 5-6 4 4 4-5 5 6"/><circle cx="8" cy="7" r="1"/>',
  '作品':'<path d="M3 8h12v14H3ZM6 5h12v14" stroke="#589ad7"/><path d="M9 2h12v14" stroke="#d49c56"/>',
  '卡包':'<path d="M2 6l19 3v12L2 18Z"/><path d="m2 6 17-3v5" stroke="#58b99d"/>',
  '表情':'<circle cx="12" cy="12" r="10"/><path d="M8 9h1m6 0h1M6 13h12q-6 11-12 0Z"/>'
 };
 const path=art[icon==='camera'?'相册':label.split('<')[0]];
 return path?`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round">${path}</svg>`:G.ic(icon,22);
}
W.myCode=async()=>{
    if(!window.qrcode)await new Promise(resolve=>{
        const script=document.createElement('script');
        script.onload=script.onerror=resolve;script.src='./js/vendor/qrcode.min.js';document.head.appendChild(script);
    });
    const handle=G.prof(APP,'me').handle||'wxid_'+(G.meName().length*7919%100000);
    let img='';
    if(window.qrcode){
        const qr=window.qrcode(0,'M');
        qr.addData('guyu:wechat:'+encodeURIComponent(handle));qr.make();
        img=qr.createImgTag(6,16);
    }
    G.push(APP,{title:'我的二维码',html:()=>`<div class="wx-code-card">${wav('me',64)}<b>${esc(G.meName())}</b>${img}<span>微信号：${esc(handle)}</span></div>`});
};
function wxLink(icon,color,label,action,value=''){
    return wxSetting(`<span class="wx-line-icon" style="color:${color}">${wxMenuArt(label,icon)}</span>${label}`,action,value);
}
const wxPreviewPaths={chat:'M3.7 20.8l1.2-4C-3 10 3.5 2.3 12 2.3c12 0 15 16.2 0 17.6q-2.1 0-4-.7Z',person:'M2 21v-2q0-1 6-4 2-1 1-3C6 8 7 2 12 2s6 6 3 10q-1 2 1 3 6 3 6 4v2Z',book:'M1 21v-2l6-3q2-1 1-3C5 9 6 3 10 3s5 6 2 10q-1 2 1 3l6 3v2ZM17 8h6m-6 3h6m-6 3h4',discover:'M12 1.5a10.5 10.5 0 1 1-.01 0M7 17l3-7 7-3-3 7Z',camera:'M2 7h5l2-3h6l2 3h5v13H2ZM12 9a4 4 0 1 1-.01 0'};
function wxMobileTabs(r,top){
    r.querySelector('.wx-index')?.remove();
    if(top||G.viewportWidth()>=900&&!G.framed())return;
    r.querySelectorAll('.gys-tabs .gys-tb i').forEach((node,i)=>{
        const path=wxPreviewPaths[['chat','book','discover','person'][i]];
        if(path)node.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.32" fill-rule="evenodd" fill="${node.parentElement.classList.contains('on')?'currentColor':'none'}"/></svg>`;
    });
    if(!r.querySelector('.wx-directory'))return;
    const rail=document.createElement('div');
    rail.className='wx-index';rail.dataset.noBack='1';
    rail.innerHTML=[...'↑☆ABCDEFGHIJKLMNOPQRSTUVWXYZ#'].map(c=>`<button type="button">${c}</button>`).join('');
    const jump=e=>{
        const btn=document.elementFromPoint(e.clientX,e.clientY)?.closest('.wx-index button');
        if(btn)W.letter(btn.textContent);
    };
    rail.onpointerdown=e=>{rail.setPointerCapture(e.pointerId);jump(e)};
    rail.onpointermove=e=>{if(rail.hasPointerCapture(e.pointerId))jump(e)};
    rail.onclick=e=>{if(!e.detail&&e.target.matches('button'))W.letter(e.target.textContent)};
    r.appendChild(rail);
}
W.scanCode=()=>{
    if(!window.BarcodeDetector){X.toast('当前设备不支持扫码','可以使用顶部搜索查找联系人');return;}
    const picker=document.createElement('input');picker.type='file';picker.accept='image/*';
    picker.onchange=async()=>{
        if(!picker.files[0])return;
        let img;
        try{
            img=await createImageBitmap(picker.files[0]);
            const [code]=await new BarcodeDetector({formats:['qr_code']}).detect(img);
            if(!code)return X.toast('未识别到二维码','请换一张清晰的图片');
            await G.input('识别结果',code.rawValue);
        }catch{X.toast('未能识别图片','请换一张二维码图片')}
        finally{img?.close()}
    };
    picker.click();
};
function discoverTab(){
    const row=(icon,color,label,action)=>wxLink(icon,color,label,action);
    const video=window.gysDouyinOpen?row('film','#e99838','视频号',"GYS.close('wechat');gysDouyinOpen('home')"):'';
    const live=window.gysDouyinOpenLive?row('disc','#ed6447','直播',"GYS.close('wechat');gysDouyinOpenLive()"):'';
    const music=window.gysMusicOpen?row('disc','#df565c','听一听',"GYS.close('wechat');gysMusicOpen()"):'';
    const games=window.gyUnifiedGameHallOpen?row('game','#408eeb','游戏',"GYS.close('wechat');gyUnifiedGameHallOpen()"):'';
    const apps=window.gyxAppsOpen?row('compass','#7567c4','小程序','gyxAppsOpen()'):row('compass','#7567c4','小程序',"GYS.close('wechat');switchMainView('miniHub')");
    return wxBlock(row('disc','#07b66a','朋友圈'+(newMoments()?'<i class="wx-dot r"></i>':''),'gysWx.moments()'))+
        (video||live?wxBlock(video+live):'')+wxBlock(row('scan','#4783cb','扫一扫','gysWx.scanCode()')+music)+
        wxBlock(row('book','#e5ac36','看一看','gysWx.subsPage()')+row('search','#e05b58','搜一搜','gysWx.search()'))+
        wxBlock(row('people','#4783cb','附近的人',"gysWx.directory('near')"))+wxBlock(games+apps);
}
function meTab() {
    const p=G.prof(APP,'me'), st=statusOf('me');
    return `<div class="wx-me" onclick="gysWx.editMe()">${wav('me',64)}<div>
      <button type="button" aria-label="我的二维码" class="wx-code-btn" onclick="event.stopPropagation();gysWx.myCode()"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3h6v6H3ZM15 3h6v6h-6ZM3 15h6v6H3Zm10-2h3v4h5m-8 0v4h4m4-8v2m0 5v2"/></svg></button><b>${esc(p.nick||G.meName())}</b><small>微信号：${esc(p.handle||'wxid_'+(G.meName().length*7919%100000))}</small>
      <span class="wx-st" onclick="event.stopPropagation();gysWx.setStatus()">${st?esc(st.ico+' '+st.t):'＋ 状态'}</span>
      <span class="wx-st" onclick="event.stopPropagation();GYS.tab('wechat','contacts')">${G.chars().length+G.npcs().length} 个朋友</span></div><i class="wx-arrow"></i></div>`+
      wxBlock(wxLink('bag','#07b66a','服务','gysWx.services()'))+
      wxBlock(wxLink('star','#edab38','收藏','gysWx.favsPage()',D.favs.length||'')+
        wxLink('camera','#4783cb','朋友圈',"gysWx.moments('me')")+
        wxLink('note','#4783cb','作品','gysWx.works()')+
        wxLink('wallet','#4783cb','卡包','gysWx.cards()')+
        wxLink('smile','#edab38','表情','gysWx.stickers()'))+
      wxBlock(wxLink('gear','#4783cb','设置','gysWx.settings()'));
}
W.works=()=>G.push(APP,{title:'作品',html:()=>`<div class="wx-saved">
    <article class="wx-publish"><button onclick="gysWx.post()">发表</button>朋友圈<small>用照片和文字记录此刻</small></article>
    <article onclick="gysWx.moments('me')">我的朋友圈<small>共 ${D.my.length} 条动态</small></article></div>`});
W.stickers=()=>G.push(APP,{title:'表情',html:()=>`<div class="wx-sticker-gallery">${G.stickers().map(s=>`<img loading="lazy" src="${esc(s.img)}" alt="${esc(s.text)}" onclick="GYS.imgView(this.src)">`).join('')}</div>`});
const walletReady=()=>window.gyWallet&&X.on('walletOn');
W.wallet=()=>{
    if(!window.openUserProfileModal||!window.openUserPanel)return;
    G.close(APP);window.openUserProfileModal();window.openUserPanel('wallet');
};
function wxWalletTotal(){
    // 与谷雨钱包面板共用首次打开时的默认卡片。
    gyWallet.cards('me');
    return '¥'+gyWallet.total('me').toFixed(2);
}
W.services=()=>G.push(APP,{title:'服务',html:()=>`<section class="wx-service">
    <div><span onclick="gysWx.wallet()">${wxIcon('transfer')}收付款</span>
    <span onclick="gysWx.wallet()">${wxIcon('wallet')}钱包<small>${walletReady()?wxWalletTotal():'未开启'}</small></span></div>
    <section>常用服务<div>${[['book','卡包','cards','#428ada'],['star','收藏','favsPage','#efa435'],['people','群聊','groupsPage','#07b66a'],['note','公众号','subsPage','#428ada']].map(([ic,label,method,color])=>`<span onclick="gysWx.${method}()"><i style="color:${color}">${G.ic(ic,27)}</i>${label}</span>`).join('')}</div></section></section>`});
W.cards=()=>G.push(APP,{title:'卡包',html:()=>{
    if(!walletReady())return wxBlock(wxLink('bag','#07b66a','钱包','gysWx.wallet()','未开启'));
    const cards=gyWallet.cards('me');
    return [['debit','credit'],['balance','redpacket']].map(kinds=>cards.filter(c=>kinds.includes(c.kind)).map(c=>
        wxLink(c.kind==='redpacket'?'mail':'wallet',({debit:'#3188df',credit:'#eda728',balance:'#07b66a',redpacket:'#fa5151'})[c.kind],esc(c.name),'gysWx.wallet()',kinds.includes('debit')&&c.no4?'尾号 '+c.no4:'')
    ).join('')).filter(Boolean).map(wxBlock).join('');
}});

const HEAD_T = { chats: '微信', contacts: '通讯录', discover: '发现', me: '' };
function head(tab) {
    const u=unreadAll();
    return `<div class="gys-hd wx-hd"><span class="gys-bk" onclick="GYS.close('wechat')">${G.ic('back',22)}</span><b>${tab==='me'?'':HEAD_T[tab]||'微信'}${tab==='chats'&&u?'('+u+')':''}</b><span class="gys-hr">${tab==='me'?'':`<span onclick="gysWx.search()">${G.ic('search',22)}</span><span onclick="gysWx.plusMenu()">${wxIcon('plus')}</span>`}</span></div>`;
}
W.plusMenu = async () => { const i = await G.sheet(['💬 发起群聊', '👤 发消息给…', '💰 收付款（钱包）'], ''); if (i === 0) W.newGroup(); else if (i === 1) { const L = G.chars(); const k = await G.sheet(L.map(c => nameOf('c:' + c.id)), '发给谁？'); if (k != null) W.open('c:' + L[k].id); } else if (i === 2) W.wallet(); };

/* ---------------- 聊天页 ---------------- */
let QUOTE = {}, PLUS = 0, EMO = 0;
W.open = id => { const t = thOf(id) || (String(id).startsWith('c:') || String(id).startsWith('n:') ? dmOf(id) : null); if (!t) return; t.unread = 0; saveD(); PLUS = 0; EMO = 0; G.push(APP, { id: 'th_' + t.id, get title() { const st = t.kind === 'dm' ? statusOf(t.who) : null; return `${esc(thName(t))}${t.mute?` <span class="wx-muted">${G.ic('bell',15)}</span>`:''}${t.typing ? '<small class="wx-sub">对方正在输入…</small>' : st ? `<small class="wx-sub">${esc(st.ico)} ${esc(st.t)}</small>` : ''}`; }, right: `<span onclick="gysWx.info('${t.id}')" style="font-size:20px">···</span>`, cls: 'wx-tb', html: () => thHtml(t), foot: () => footHtml(t), after: r => { applyBg(r, t); const b = r.querySelector('.gys-body'); if (b) b.scrollTop = b.scrollHeight; bindLong(r, t); } }); };
function thHtml(t) {
    let last = 0;
    const rows = t.msgs.map(m => { let tm = ''; if (m.at - last > 5 * 60e3) tm = `<div class="wx-tm">${timeShort(m.at)}${new Date(m.at).toDateString() !== new Date().toDateString() ? ' ' + G.hm(m.at) : ''}</div>`; last = m.at; return tm + bubble(t, m); }).join('');
    return `<div class="wx-msgs">${rows || ''}</div>`;
}
function bubble(t, m) {
    if (m.t === 'sys' || m.t === 'pat') return `<div class="wx-sys">${esc(m.text)}</div>`;
    if (m.recalled) return `<div class="wx-sys">${m.from === 'me' ? '你' : '"' + esc(nameOf(m.from)) + '"'}撤回了一条消息${m.from === 'me' && m.t === 'text' ? ` <a onclick="gysWx.reEdit('${t.id}','${m.id}')">重新编辑</a>` : ''}</div>`;
    const pair=wxPair(m), me = m.from === 'me', q = m.quote && msgOf(t, m.quote);
    let inner;
    if (m.t === 'voice') inner = `<div class="wx-b wx-voice" style="width:${Math.min(220, 99 + (Number(m.sec) || 3) * 2)}px" onclick="gysWx.play('${t.id}','${m.id}')">${me ? `<em>${m.sec || 3}"</em>${wxIcon('voice')}` : `${wxIcon('voice')}<em>${m.sec || 3}"</em>`}</div>${m.showTx ? `<div class="wx-vtx">${esc(pair.original)}<button type="button" class="wx-tx-collapse" onclick="gysWx.hideText('${t.id}','${m.id}')">收起</button></div>` : ''}`;
    else if (m.t === 'img') inner = m.img ? `<img class="wx-img" src="${m.img}" onclick="GYS.imgView(this.src)">` : `<div class="wx-imgd" style="background:${bgOf(m.desc)}"><em>📷 ${esc(m.desc || '照片')}</em></div>`;
    else if (m.t === 'sticker' && m.img) inner = `<img class="wx-sticker-img" src="${esc(m.img)}" alt="${esc(m.text)}">`;
    else if (m.t === 'sticker') inner = `<div class="wx-stk">${/^\p{Extended_Pictographic}/u.test(m.text) && m.text.length <= 4 ? `<b>${esc(m.text)}</b>` : `<span>${esc(m.text || "表情包")}</span>`}</div>`;
    else if (m.t === 'hb') inner = `<div class="wx-hb${m.st ? ' done' : ''}" onclick="gysWx.hb('${t.id}','${m.id}')"><div><i>🧧</i><b>${esc(m.note || '恭喜发财，大吉大利')}</b>${m.st ? `<small>${m.st === 'open' ? '已领取' : '已退回'}</small>` : ''}</div><small>微信红包</small></div>`;
    else if (m.t === 'zz') inner = `<div class="wx-hb zz${m.st ? ' done' : ''}" onclick="gysWx.hb('${t.id}','${m.id}')"><div><i>${m.st === 'open' ? '✓' : '⇄'}</i><b>¥${Number(m.amt).toFixed(2)}</b><small>${m.st === 'open' ? (me ? '已被接收' : '已收款') : m.st === 'back' ? '已退还' : (m.note || (me ? '你发起了一笔转账' : '请收款'))}</small></div><small>微信转账</small></div>`;
    else if (m.t === 'loc') inner = `<div class="wx-loc"><b>${esc(m.text)}</b><small>${esc(m.sub || '')}</small><div class="wx-map">📍</div></div>`;
    else if (m.t === 'card') inner = `<div class="wx-card" onclick="gysWx.card('${m.card}')"><div>${wav(m.card, 40)}<div><b>${esc(nameOf(m.card))}</b><span class="wx-card-handle">微信号：${esc(G.prof(APP,m.card).handle||String(m.card).replace(/^c:/,''))}</span></div></div><small>个人名片</small></div>`;
    else if (m.t === 'call') inner = `<div class="wx-b wx-call-record">${m.video ? G.ic("video",19) : wxReceiver()} ${m.sec ? '通话时长 ' + durS(m.sec) : me ? '已取消' : '对方已取消'}</div>`;
    else if (m.t === 'post') { const c = m.card || {}, A = G.APPS[c.app] || { n: '链接', ico: '🔗' }; inner = `<div class="wx-link" onclick="gysWx.openCard('${t.id}','${m.id}')"><b>${esc(c.title || String(c.text || '').slice(0, 30) || A.n)}</b><div><p>${esc(String(c.text || '').slice(0, 60))}</p>${c.img ? `<span style="background-image:url('${c.img}')"></span>` : `<span class="e">${A.ico}</span>`}</div><small>${A.ico} ${esc(A.n)}</small></div>`; }
    else inner = `<div class="wx-b">${esc(pair.original).replace(/\n/g, '<br>')}</div>`;
    return `<div class="wx-row ${me ? 'me' : ''}" data-mid="${m.id}"><span class="wx-ra" ondblclick="gysWx.pat('${t.id}','${m.from}')" onclick="${me ? '' : `gysWx.card('${m.from}')`}">${wav(m.from, 40)}</span><div class="wx-bw">${t.kind === 'group' && !me && !t.hideNames ? `<small class="wx-nm">${esc(nameOf(m.from))}</small>` : ''}${inner}${pair.translation&&(m.t==='text'||(m.t==='voice'&&m.showTx))?`<div class="wx-translation"><div>${esc(pair.translation).replace(/\n/g,'<br>')}</div><small>译文</small></div>`:''}${q ? `<div class="wx-q">${esc(q.from === 'me' ? G.meName() : nameOf(q.from))}：${esc(preview(t, q))}</div>` : ''}</div></div>`;
}
const bgOf = s => { let h = 0; for (const ch of String(s || 'x')) h = (h * 31 + ch.charCodeAt(0)) % 360; return `linear-gradient(135deg,hsl(${h},50%,72%),hsl(${(h + 40) % 360},55%,58%))`; };
function footHtml(t) {
    const q = QUOTE[t.id] && msgOf(t, QUOTE[t.id]);
    const EM = ['😀', '😂', '🥹', '😘', '😭', '😡', '🤔', '😴', '🥺', '👍', '🙏', '❤️', '🌹', '🎉', '[旺柴]', '[捂脸]', '[让我看看]', '[叹气]', '[社会社会]', '[裂开]', '[苦涩]', '[哇]'];
    const PL = [['🖼️', '相册', 'img'], ['📷', '拍摄', 'shot'], ['📹', '视频通话', 'vcall'], ['📞', '语音通话', 'call'], ['📍', '位置', 'loc'], ['🧧', '红包', 'hb'], ['⇄', '转账', 'zz'], ['👤', '名片', 'card'], ['⭐', '收藏', 'fav'], ['⌨', '文字生成语音', 'typedvoice']];
    return `<div class="wx-in">${q ? `<div class="wx-qbar">${esc(q.from === 'me' ? G.meName() : nameOf(q.from))}：${esc(preview(t, q)).slice(0, 30)}<i onclick="gysWx.unquote('${t.id}')">✕</i></div>` : ''}<div class="wx-inr"><button type="button" class="wx-tool" aria-label="${WX_VOICE[t.id]?'切换键盘':'切换语音'}" onclick="gysWx.toggleVoice('${t.id}')">${wxIcon(WX_VOICE[t.id]?'keyboard':'voice')}</button>${WX_VOICE[t.id]?`<button type="button" class="wx-hold" data-wx-hold="${esc(t.id)}">按住 说话</button>`:`<textarea id="wxIn" placeholder="可按住 转文字" inputmode="text" data-wx-thread="${esc(t.id)}" aria-label="微信聊天输入" rows="1" oninput="gysWx.draft('${t.id}',this)" onkeydown="if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing&&event.keyCode!==229){event.preventDefault();gysWx.send('${t.id}')}" onfocus="gysWx.__closePanels()">${esc(WX_DRAFT[t.id]||'')}</textarea>`}<button type="button" class="wx-tool wx-emoji-tool" aria-label="表情" onclick="gysWx.emo()">${wxIcon('smile')}</button><button type="button" class="wx-tool wx-more-tool" aria-label="更多功能" onclick="gysWx.plus()">${wxIcon('plus')}</button><button type="button" class="wx-send" onclick="gysWx.send('${t.id}')" ${!(WX_DRAFT[t.id]||'').trim()?'disabled':''}>发送</button>${t.batchReply&&t.pendingReplies?`<button type="button" class="wx-reply-now" onclick="gysWx.replyNow('${t.id}')">回复</button>`:''}</div>
      ${EMO ? `<div class="wx-emo">${G.stickers().map((s,i) => `<span onclick="gysWx.sendSaved('${t.id}',this)"><img loading="lazy" style="width:42px;height:42px;object-fit:contain" src="${esc(s.img)}" alt="${esc(s.text)}"></span>`).join('')}${EM.map(e => `<span onclick="gysWx.sendStk('${t.id}','${e}')">${e}</span>`).join('')}<span onclick="gysWx.stkAsk('${t.id}')">✏️ 描述一个表情包</span></div>` : ''}
      ${PLUS ? `<div class="wx-plus">${PL.map(([i, n, k]) => `<span onclick="gysWx.act('${t.id}','${k}')"><i>${wxActionIcon(k)}</i><em>${n}</em></span>`).join('')}</div>` : ''}</div>`;
}
W.__closePanels = () => { if (PLUS || EMO) { PLUS = EMO = 0; document.querySelectorAll('#gys_wechat .wx-in .wx-plus, #gys_wechat .wx-in .wx-emo').forEach(el => el.remove()); } };
W.plus = () => { PLUS = !PLUS; EMO = 0; G.repaint(APP); };
W.emo = () => { EMO = !EMO; PLUS = 0; G.repaint(APP); };
W.unquote = id => { delete QUOTE[id]; G.repaint(APP); };
W.send = id => { const t = thOf(id), inp = document.getElementById('wxIn'); if (!t || !inp) return; const tx = inp.value.trim(); if (!tx) return; inp.value = ''; addMsg(t, { from: 'me', text: tx.slice(0, 2000), quote: QUOTE[id] || '' }); delete QUOTE[id]; G.repaint(APP); afterSend(t); };
W.sendSaved = (id, el) => {
    const img = el.querySelector('img'), t = thOf(id);
    if (!img || !t) return;
    addMsg(t, { from: 'me', t: 'sticker', text: img.alt, img: img.getAttribute('src') });
    EMO = PLUS = 0; G.repaint(APP); afterSend(t);
};
W.sendStk = (id, e) => { const t = thOf(id); addMsg(t, { from: 'me', t: 'sticker', text: e }); EMO = 0; G.repaint(APP); afterSend(t); };
W.stkAsk = async id => { const d = await G.input('什么样的表情包？（比如：一只猫猫探头）', ''); if (d) W.sendStk(id, X.plain(d).slice(0, 30)); };
W.voice = async id => { const t = thOf(id); const tx = await G.input('🎙️ 说点什么（会变成一条语音）', ''); if (!tx) return; addMsg(t, { from: 'me', t: 'voice', text: X.plain(tx).slice(0, 300), sec: Math.max(1, Math.round(tx.length / 4)) }); G.repaint(APP); afterSend(t); };
W.play = (tid,mid)=>{const t=thOf(tid),m=t&&msgOf(t,mid);if(!m)return;const row=[...document.querySelectorAll('#gys_wechat [data-mid]')].find(e=>e.dataset.mid===mid);row?.classList.add('wx-playing');setTimeout(()=>row?.classList.remove('wx-playing'),Math.min(15000,(m.sec||3)*1000));if(m.audio){const audio=new Audio(m.audio);audio.play().catch(()=>X.toast('语音播放失败','可长按转文字'));return}const c=charOfW(m.from);if(c&&X.speak){try{X.speak(c,wxPair(m).original)}catch(e){X.toast('语音播放暂不可用','可长按转文字')}}else X.toast('未配置语音播放','长按语音可以转文字');};
W.act = async (id, k) => {
    const t = thOf(id); if(k==='typedvoice')return W.voice(id); PLUS = 0; const who = t.kind === 'dm' ? t.who : '';
    if (k === 'img') return G.pickImgs(9, L => { L.forEach(src => addMsg(t, { from: 'me', t: 'img', img: src })); G.repaint(APP); afterSend(t); });
    if (k === 'shot') { const d = await G.input('拍了什么？（用文字描述这张照片）', ''); if (!d) return G.repaint(APP); addMsg(t, { from: 'me', t: 'img', desc: X.plain(d).slice(0, 40) }); G.repaint(APP); return afterSend(t); }
    if (k === 'loc') { const d = await G.input('发送位置：在哪？', ''); if (!d) return G.repaint(APP); addMsg(t, { from: 'me', t: 'loc', text: X.plain(d).slice(0, 30) }); G.repaint(APP); return afterSend(t); }
    if (k === 'hb' || k === 'zz') {
        const a = Number(await G.input(k === 'hb' ? '红包金额（元）' : '转账金额（元）', k === 'hb' ? '6.66' : '52')); if (!(a > 0)) return G.repaint(APP);
        const note = await G.input(k === 'hb' ? '红包上写的话' : '添加转账说明（可空）', k === 'hb' ? '恭喜发财，大吉大利' : ''); if (note === null || note === undefined) return G.repaint(APP);
        const wl = wallet(); if (wl && wl.spend) { try { await wl.spend('me', a, (k === 'hb' ? '微信红包给' : '微信转账给') + thName(t)); } catch (e) {} }
        addMsg(t, { from: 'me', t: k, amt: Math.round(a * 100) / 100, note: X.plain(note || '').slice(0, 20) }); G.repaint(APP); return afterSend(t);
    }
    if (k === 'card') { const L = G.chars().map(c => 'c:' + c.id).concat(G.npcs().map(n => 'n:' + n.id)).filter(w => w !== who); const i = await G.sheet(L.map(nameOf), '发送谁的名片？'); if (i == null) return G.repaint(APP); addMsg(t, { from: 'me', t: 'card', card: L[i] }); G.repaint(APP); return afterSend(t); }
    if (k === 'fav') { if (!D.favs.length) return X.toast('收藏是空的', '长按消息「收藏」'); const i = await G.sheet(D.favs.slice(0, 20).map(f => f.text.slice(0, 30)), '发送收藏'); if (i == null) return G.repaint(APP); addMsg(t, { from: 'me', text: D.favs[i].text }); G.repaint(APP); return afterSend(t); }
    if (k === 'call' || k === 'vcall') { if (t.kind !== 'dm' || !charOfW(who)) return X.toast('只能和 TA 一对一通话', ''); return W.call(who, k === 'vcall'); }
};
W.hb = async (tid, mid) => {
    const t = thOf(tid), m = t && msgOf(t, mid); if (!m || m.st) return;
    if (m.from === 'me') return X.toast(m.t === 'hb' ? '等对方领取' : '等对方收款', '');
    const ok = await G.confirm(m.t === 'hb' ? `${nameOf(m.from)}的红包\n${m.note || ''}\n¥${Number(m.amt).toFixed(2)}` : `收款 ¥${Number(m.amt).toFixed(2)}？`); if (!ok) return;
    m.st = 'open'; const wl = wallet(); if (wl && wl.earn) { try { await wl.earn('me', m.amt, (m.t === 'hb' ? '微信红包来自' : '微信转账来自') + nameOf(m.from)); } catch (e) {} }
    addMsg(t, { from: 'sys', t: 'sys', text: m.t === 'hb' ? `你领取了${nameOf(m.from)}的红包` : '你已收款' }); G.repaint(APP);
};
// 长按：引用 / 复制 / 收藏 / 撤回 / 删除
function bindLong(r, t) {
    r.querySelectorAll('.wx-row[data-mid]').forEach(el=>G.bindHold(el,()=>W.msgMenu(t.id,el.dataset.mid)));
}
W.msgMenu = async (tid, mid) => {
    const t = thOf(tid), m = t && msgOf(t, mid); if (!m) return;
    const ops = ['分享消息','保存到回忆相册','复制', '引用', '收藏'].concat(m.from === 'me' && Date.now() - m.at < 120e3 ? ['撤回'] : [], m.t === 'voice' ? [m.showTx?'收起文字':'转文字'] : [], m.t==='post'&&m.card?['转发','多选','删除']:['多选','删除']);
    const i = await G.sheet(ops); if (i == null) return; const op = ops[i];
    if(op==='分享消息'||op==='保存到回忆相册'){if(thOf(t.id)===t&&t.msgs.includes(m))return gyMessageActions(op==='分享消息'?'share':'save',[m],{app:APP,id:String(t.who||t.id).replace(/^c:/,''),name:item=>nameOf(item.from)});return}
    if(op==='转发')return W.forwardCard(m.card);
    if(op==='多选') return gySelectMessages(document.getElementById('gys_wechat'),'[data-mid]',el=>msgOf(t,el.dataset.mid),m,
        ()=>t.msgs,()=>thOf(t.id)===t && isViewing(t.id),()=>{saveD();G.repaint(APP)},{app:APP,id:String(t.who||t.id).replace(/^c:/,''),name:item=>nameOf(item.from)});
    if (op === '复制') { try { navigator.clipboard.writeText(m.text || m.desc || ''); X.toast('已复制', ''); } catch (e) {} }
    else if (op === '引用') { QUOTE[tid] = mid; G.repaint(APP); }
    else if (op === '收藏') { D.favs.unshift({ id: G.uid('f'), from: m.from, text: m.text || m.desc || preview(t, m), at: Date.now() }); X.toast(X.v('已收藏', '收藏好了'), ''); }
    else if (op === '撤回') { m.recalled = Date.now(); const c = charOfW(t.who); if (c && Math.random() < 0.6) setTimeout(() => taReply(t, `她刚撤回了一条消息${Math.random() < 0.5 ? '（你看到了，写的是「' + (m.text || '') + '」）' : '（你没看清写了什么）'}`), 1500); }
    else if (op === '转文字'||op === '收起文字') { m.showTx = op==='转文字'; }
    else if (op === '删除') { t.msgs = t.msgs.filter(x => x !== m); }
    saveD(); G.repaint(APP);
};
W.reEdit = (tid, mid) => { const t = thOf(tid), m = t && msgOf(t, mid); const i = document.getElementById('wxIn'); if (m && i) { i.value = m.text; i.focus(); } };
W.pat = (tid, w) => {
    const t = thOf(tid); if (!t) return;
    if (w === 'me') { addMsg(t, { from: 'me', t: 'pat', text: `我拍了拍自己${D.pat.me || ''}` }); G.repaint(APP); return; }
    addMsg(t, { from: 'me', t: 'pat', text: `我拍了拍「${nameOf(w)}」${D.pat[w] || ''}` }); G.repaint(APP);
    if (t.kind === 'dm' && Math.random() < 0.8) setTimeout(() => taReply(t, '她刚拍了拍你'), 1500);
};
W.patSet = async () => { const v = await G.input('拍一拍后面加的话（比如：的小脑袋）', D.pat.me || ''); if (v === null || v === undefined) return; D.pat.me = X.plain(v).slice(0, 16); saveD(); G.repaint(APP); };
function wxSetting(label,action,value='',toggle=false){
    return `<div onclick="${esc(action)}"><span class="wx-cn">${label}</span>${toggle?`<i class="wx-switch ${value?'enabled':''}"></i>`:`<em>${esc(value)}</em><i class="wx-arrow"></i>`}</div>`;
}
const wxBlock=rows=>`<div class="wx-cells wx-settings">${rows}</div>`;
W.modePicker=async id=>{
    const i=await G.sheet(['发完就回','积攒回复'],'回复模式');
    const t=thOf(id);
    if(t&&(i===0||i===1)&&!!t.batchReply!==(i===1))W.replyMode(id);
};
W.info=id=>{
    const t=thOf(id); if(!t)return;
    const group=t.kind==='group';
    const item=(title,method,v)=>wxSetting(title,`gysWx.${method}('${id}')`,v);
    const flip=(title,k)=>wxSetting(title,`gysWx.toggle('${id}','${k}')`,!!t[k],true);
    G.push(APP,{id:'info_'+id,get title(){return '聊天信息'+(group?' ('+(t.members.length+1)+')':'')},
        right:`<span onclick="gysWx.searchIn('${id}')">${G.ic('search',22)}</span>`,
        html:()=>`<div class="wx-gm">${(group?[...t.members,'me']:[t.who]).map(w=>`<span onclick="gysWx.card('${w}')">${wav(w,55)}<i>${esc(nameOf(w))}</i></span>`).join('')}<span onclick="${group?`gysWx.gAdd('${id}')`:'gysWx.newGroup()'}"><b>＋</b></span></div>
        ${group?wxBlock(item('群聊名称','gName',t.name)):''}
        ${wxBlock(item('查找聊天记录','searchIn'))}
        ${wxBlock(item('回复模式','modePicker',t.batchReply?'积攒回复':'发完就回')+(group?item('群聊人数','chatSize',t.chatSize==='free'?'自由参与':t.chatSize==='random'?'随机人数':t.chatSize?'最多 '+t.chatSize+' 人':'自动'):''))}
        ${wxBlock(flip('消息免打扰','mute')+flip('置顶聊天','pin')+(group?wxSetting('显示群成员昵称',`gysWx.toggle('${id}','hideNames')`,!t.hideNames,true):''))}
        ${wxBlock(item('设置当前聊天背景','bgSet')+item('清空聊天记录','clearTh'))}
        ${group?`<div class="wx-cells"><div class="red" onclick="gysWx.leave('${id}')">删除并退出</div></div>`:''}`});
};

W.toggle = (id, k) => { const t = thOf(id); t[k] = !t[k]; saveD(); G.repaint(APP); };
W.gName = async id => { const t = thOf(id); const v = await G.input('群聊名称', t.name || ''); if (v === null || v === undefined) return; t.name = X.plain(v).slice(0, 20); addMsg(t, { from: 'sys', t: 'sys', text: `你修改群名为“${t.name}”` }); G.repaint(APP); };
W.gAdd = async id => { const t = thOf(id); const L = G.chars().map(c => 'c:' + c.id).concat(G.npcs().map(n => 'n:' + n.id)).filter(w => !t.members.includes(w)); if (!L.length) return; const i = await G.sheet(L.map(nameOf), '邀请谁？'); if (i == null) return; t.members.push(L[i]); addMsg(t, { from: 'sys', t: 'sys', text: `你邀请"${nameOf(L[i])}"加入了群聊` }); G.repaint(APP); };
W.leave = async id => { if (!(await G.confirm('删除并退出这个群？'))) return; delete D.th[id]; saveD(); G.back(APP); G.back(APP); };
W.newGroup = async () => {
    const L = G.chars().map(c => 'c:' + c.id).concat(G.npcs().map(n => 'n:' + n.id)); if (L.length < 1) return X.toast('还没有人', '');
    const sel = []; for (;;) { const i = await G.sheet(L.map(w => (sel.includes(w) ? '✅ ' : '⬜ ') + nameOf(w)).concat(['完成（' + sel.length + '）']), '选择联系人'); if (i == null) return; if (i === L.length) break; const w = L[i]; const k = sel.indexOf(w); if (k >= 0) sel.splice(k, 1); else sel.push(w); }
    if (!sel.length) return; const id = 'g_' + G.uid(''); D.th[id] = { id, kind: 'group', who: '', members: sel, name: '', msgs: [], at: Date.now(), unread: 0, pin: false, mute: false };
    addMsg(D.th[id], { from: 'sys', t: 'sys', text: `你邀请${sel.map(nameOf).join('、')}加入了群聊` }); W.open(id); setTimeout(() => groupReply(D.th[id], '刚建好群，大家打个招呼'), 1500);
};
W.groupsPage = () => G.push(APP, { title: '群聊', html: () => `<div class="wx-cells"><div onclick="gysWx.newGroup()">发起群聊</div>${Object.values(D.th).filter(t => t.kind === 'group').map(t => `<div onclick="gysWx.open('${t.id}')"><span class="wx-gav">${t.members.slice(0, 4).map(w => G.av(APP, w, 18)).join('')}</span>${esc(thName(t))}</div>`).join('') || '<div>还没有群聊</div>'}</div>` });
W.openCard = (tid, mid) => { const t = thOf(tid), m = t && msgOf(t, mid), go = m && m.card && m.card.go; if (!go || typeof window[go.fn] !== 'function') return X.toast('打不开', '那个软件没开 / 原帖不在了'); G.close(APP); G.runGo(go); };
// 别的软件分享进来（GYS.share 用）
W.forwardCard=card=>G.forwardPage(APP,card,wxNames,wxPeopleRows,nameOf,W.shareIn);
W.shareIn = (who, card, note, from) => { const t = dmOf(who); from = from || 'me'; const c = Object.assign({}, card, { img: G.cardImg(card.img), text: String(card.text || '').slice(0, 400) }); addMsg(t, card.chatLog?{from,t:'text',text:card.text}:{ from, t: 'post', card: c }); if (note) addMsg(t, { from, text: X.plain(note).slice(0, 500) }); if (from === 'me') afterSend(t); else if (!isViewing(t.id)) t.unread = (t.unread || 0) + 1; saveD(); G.repaint(APP); return t; };

/* ---------------- 通话 ---------------- */
let CALL = null;
W.call = (w, video) => {
    const c = charOfW(w); if (!c || CALL) return; const session = CALL = { w, video, t0: 0, lines: [], ring: 1 };
    G.push(APP, { id: 'call', title: '', cls: 'wx-callb', html: () => callHtml(), foot: () => CALL && !CALL.ring && CALL.input ? `<div class="wx-cin"><input id="wxCallIn" value="${esc(CALL.draft||'')}" oninput="gysWx.callDraft(this.value)" placeholder="说点什么…" onkeydown="if(event.key==='Enter'&&!event.isComposing)gysWx.callSay()"><span onclick="gysWx.callSay()">说</span></div>` : '' });
    setTimeout(async () => { if (CALL!==session) return; if (Math.random() < 0.08) { CALL.missed = 1; return W.hang(); } CALL.ring = 0; CALL.t0 = Date.now(); G.repaint(APP); await callStep('刚接通，先开口。'); }, G.rnd(2500, 5000));
    clearInterval(W.__ct); W.__ct = setInterval(() => { if (!CALL) return clearInterval(W.__ct); const e = document.querySelector('#gys_wechat .wx-call em'); if (e && CALL.t0) e.textContent = durS((Date.now() - CALL.t0) / 1000); }, 1000);
};
function wxReceiver(){
    return '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="M2 13C3 5 21 5 22 13L21 16L16 14L16 11Q12 10 8 11L8 14L3 16Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" fill="none"/></svg>';
}
W.callDraft=value=>{if(CALL)CALL.draft=value};
W.callControl=key=>{
    if(!CALL)return;
    CALL[key]=!CALL[key];
    if(key==='speaker'&&!CALL.speaker)X.stopSpeak?.();
    G.repaint(APP);
    if(key==='input'&&CALL.input)document.getElementById('wxCallIn')?.focus();
};
function callHtml(){
    if(!CALL)return '';
    const {w,ring,input,speaker,compact,video,t0}=CALL;
    const avatar=G.avSrc(APP,w);
    const btn=(action,icon,label,cls='')=>`<button type="button" class="${cls}" onclick="gysWx.${action}"><i>${icon}</i>${label}</button>`;
    const audio=`<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 9H6L12 4V20L6 15H2Z" fill="currentColor"/><path d="M16 8Q20 12 16 16M19 5Q26 12 19 19${speaker?'':'M2 2L22 22'}"/></svg>`;
    return `<section class="wx-call ${compact?'compact':''} ${video?'v':''}">
      ${avatar?`<img class="wx-call-bg" alt="" src="${esc(avatar)}">`:''}
      <div class="wx-call-top"><button aria-label="切换紧凑布局" onclick="gysWx.callControl('compact')"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 16H3V3H16V8"/><rect x="11" y="11" width="10" height="10" rx="2"/></svg></button>
      <em>${ring?'':durS((Date.now()-t0)/1000)}</em><button aria-label="切换通话类型" onclick="gysWx.callControl('video')">${G.ic(video?'mic':'video',18)}</button></div>
      <div class="wx-call-person">${wav(w,96)}<b>${esc(nameOf(w))}</b>
      ${ring?'<div class="wx-ringing" aria-label="等待接听"><i></i><i></i><i></i></div>':''}</div>
      <div class="wx-cl">${CALL.lines.map((l, i) => [l, i]).slice(-6).map(([l, i]) => `<p class="${l.me ? 'me' : ''}">${esc(l.t)}${l.me ? '' : ` <span class="wx-lp" onclick="gysWx.callPlay(${i})" title="点一下听">▶</span>`}</p>`).join('')}</div>
      <div class="wx-call-actions">
        ${btn("callControl('input')",G.ic('chat',32),input?'输入已开':'文字输入',input?'active':'')}
        ${btn('hang()',wxReceiver(),ring?'取消':'挂断','end')}
        ${btn("callControl('speaker')",audio,speaker?'朗读已开':'朗读已关',speaker?'active':'')}
      </div></section>`;
}
async function callStep(why) { const session=CALL,c=charOfW(CALL && CALL.w); if (!c || BUSY.call===session) return; BUSY.call=session; try { const r = X.plain(await X.ask(P('wx.call', DEF_CALL, { 我是谁: G.actorPrompt(c), 类型: CALL.video ? '视频通话（你看得到她，她也看得到你）' : '语音通话', 情况: why || '', 记录: CALL.lines.slice(-10).map(l => (l.me ? '她' : '你') + '：' + l.t).join('\n') || '（刚接通）' })) || '').slice(0, 200); if (r && CALL===session) { CALL.lines.push({ t: r }); G.repaint(APP); if(CALL.speaker)W.callPlay(CALL.lines.length-1); } } catch (e) {} finally { if(BUSY.call===session)BUSY.call = 0; } }
W.callPlay = i => { const l = CALL && CALL.lines[i], c = CALL && charOfW(CALL.w); if (!l || !c || !X.speak) return; try { if (X.stopSpeak) X.stopSpeak(); X.speak(c, l.t); } catch (e) {} };   // 284：TA 的话点 ▶ 才念
W.callSay = async () => { const i = document.getElementById('wxCallIn'); if (!i || !CALL) return; const t = i.value.trim(); if (!t) return; i.value = ''; CALL.draft=''; CALL.lines.push({ me: 1, t }); G.repaint(APP); await callStep(''); };
W.hang = () => { if (!CALL) return; const t = dmOf(CALL.w), sec = CALL.t0 ? Math.max(1,Math.round((Date.now() - CALL.t0) / 1000)) : 0; addMsg(t, { from: 'me', t: 'call', video: CALL.video, sec, lines: CALL.lines.slice(-20) }); if (X.stopSpeak) try { X.stopSpeak(); } catch (e) {} const missed = CALL.missed; CALL = null; clearInterval(W.__ct); if (G.top(APP) && G.top(APP).id === 'call') G.back(APP); else G.repaint(APP); if (missed) { X.toast('对方无应答', ''); setTimeout(() => taReply(t, '她刚给你打微信电话你没接到'), 2000); } };

/* ---------------- 通讯录：名片 ---------------- */
W.callMenu=async w=>{
    const i=await G.sheet(['语音通话','视频通话'],'音视频通话');
    if(i===0||i===1)W.call(w,i===1);
};
W.friendSettings=w=>G.push(APP,{title:'朋友设置',html:()=>wxBlock(
    wxSetting('仅聊天',`gysWx.contactFlag('${w}','chat')`,D.contactFlags?.[w]?.chat,true)+
    wxSetting('设为星标朋友',`gysWx.contactFlag('${w}','star')`,D.contactFlags?.[w]?.star,true)+
    wxSetting('企业微信联系人',`gysWx.contactFlag('${w}','work')`,D.contactFlags?.[w]?.work,true)+
    wxSetting('标签',`gysWx.contactFlag('${w}','tag')`,D.contactFlags?.[w]?.tag||'')+
    wxSetting('设置朋友资料',`GYS.editProf('wechat','${w}')`)+
    wxSetting('备注名',`gysWx.remark('${w}')`,D.remark[w]||'')+
    wxSetting('拍一拍',`gysWx.patSetOf('${w}')`,D.pat[w]||''))});
W.card = w => {
    if(w==='me')return W.editMe();
    G.push(APP,{id:'card_'+w,title:'详细资料',right:`<span class="wx-friend-tool" onclick="gysWx.remark('${w}')">${G.ic('compose',23)}</span><span class="wx-friend-tool" onclick="gysWx.friendSettings('${w}')">${G.ic('more',23)}</span>`,html:()=>{const p=G.prof(APP,w),st=statusOf(w),ms=moments().filter(m=>m.who===w),pics=ms.flatMap(m=>m.imgs||[]).slice(0,4);return `<section class="wx-contact-profile"><header class="wx-contact-identity">${wav(w,66)}<div><h2>${esc(nameOf(w))}</h2>${D.remark[w]?`<p>昵称：${esc(G.nick(APP,w))}</p>`:''}<p>微信号：${esc(p.handle||'wxid_'+String(w).replace(/\W/g,'').slice(-8))}</p>${p.loc?`<p>地区：${esc(p.loc)}</p>`:''}${st?`<span class="wx-st">${esc(st.ico)} ${esc(st.t)}</span>`:''}</div></header><div class="wx-contact-fields"><button type="button" onclick="gysWx.remark('${w}')"><span>朋友资料</span><b>${esc(D.remark[w]||'设置备注')}</b><i>›</i></button><button type="button" onclick="gysWx.patSetOf('${w}')"><span>拍一拍</span><b>${esc(D.pat[w]||'设置拍一拍')}</b><i>›</i></button>${p.bio?`<div><span>个性签名</span><b>${esc(p.bio)}</b></div>`:''}<button type="button" onclick="gysWx.moments('${w}')"><span>朋友圈</span><b>${pics.length?`<span class="wx-strip">${pics.map(wxThumb).join('')}</span>`:esc(ms[0]?.text?.slice(0,16)||'')}</b><i>›</i></button></div><div class="wx-contact-actions"><button type="button" onclick="gysWx.open('${w}')">${G.ic('chat',26)}<span>发消息</span></button>${charOfW(w)?`<div class="wx-call-menu" onclick="gysWx.callMenu('${w}')">${G.ic('video',22)} 音视频通话</div><button type="button" onclick="gysWx.call('${w}',false)">${G.ic('mic',26)}<span>语音通话</span></button><button type="button" onclick="gysWx.call('${w}',true)">${G.ic('video',26)}<span>视频通话</span></button>`:''}</div><footer><button type="button" onclick="GYS.editProf('wechat','${w}')">编辑资料</button></footer></section>`;}});
};
W.remark = async w => { const v = await G.input('备注名（空着就用昵称）', D.remark[w] || ''); if (v === null || v === undefined) return; D.remark[w] = X.plain(v).slice(0, 20); if (!D.remark[w]) delete D.remark[w]; saveD(); G.repaint(APP); };
W.patSetOf = async w => { const v = await G.input('拍一拍 TA 后面加的话', D.pat[w] || ''); if (v === null || v === undefined) return; D.pat[w] = X.plain(v).slice(0, 16); saveD(); G.repaint(APP); };
W.editMe = () => G.editProf(APP, 'me');
const ST_OPTS = [['🎧', '听歌'], ['📚', '学习中'], ['💼', '搬砖中'], ['😴', '睡觉'], ['🎮', '打游戏'], ['🏃', '运动'], ['☕', '摸鱼'], ['🍜', '干饭'], ['🌧️', 'emo'], ['💭', '想人']];
W.setStatus = async () => { const i = await G.sheet(ST_OPTS.map(([a, b]) => a + ' ' + b).concat(['✏️ 自己写', '清除状态']), '设个状态（24 小时）'); if (i == null) return; if (i === ST_OPTS.length + 1) delete D.status.me; else if (i === ST_OPTS.length) { const v = await G.input('状态', ''); if (!v) return; D.status.me = { ico: '💬', t: X.plain(v).slice(0, 12), at: Date.now() }; } else D.status.me = { ico: ST_OPTS[i][0], t: ST_OPTS[i][1], at: Date.now() }; saveD(); G.repaint(APP); };

/* ---------------- 朋友圈（TA 们的跟「TA 的手机」里同一份） ---------------- */
// 一条：{ id, who, text, imgs:[desc|url], loc, at, likes:[who], cm:[{by:who, t, to}] }，TA 的存在 window.gyPeerLog（kind:'moment'）
const peerLog = () => Array.isArray(window.gyPeerLog) ? window.gyPeerLog : [];
function moments() {
    const L = D.my.map(m => Object.assign({ src: 'me' }, m));
    peerLog().filter(e => e && e.kind === 'moment' && e.moment && !D.contactFlags?.['c:'+e.aId]?.chat).forEach(e => { e.wx = e.wx || { likes: [], cm: [] }; L.push({ src: 'peer', ref: e, id: e.id, who: 'c:' + e.aId, text: e.moment, imgs: e.wx.imgs || [], loc: e.wx.loc || '', at: e.at, likes: e.wx.likes, cm: (e.cm || []).map(x => ({ by: whoName(x.by), t: x.t, to: '' })).concat(e.wx.cm) }); });
    return L.sort((a, b) => b.at - a.at);
}
const whoName = n => { const c = G.chars().find(x => x.name === n); return c ? 'c:' + c.id : 'x:' + n; };
const momOf = id => moments().find(m => m.id === id);
const newMoments = () => moments().some(m => m.who !== 'me' && m.at > (D.moSeen || 0));
function wxThumb(x) {
    return /^(data:image\/|https?:|gylive:|blob:)/i.test(x)
        ? `<img class="wx-thumb" loading="lazy" src="${esc(x)}" alt="">`
        : `<span class="wx-thumb" style="background:${bgOf(x)}">${esc(x)}</span>`;
}
function wxAlbum(list){
    let previous='';
    return `<section class="wx-album">${list.map(m=>{
        const date=new Date(m.at), same=previous===date.toDateString();
        previous=date.toDateString();
        const pics=(m.imgs||[]).slice(0,4);
        const year=date.getFullYear()!==new Date().getFullYear()?`<small>${date.getFullYear()}年</small>`:'';
        return `<article onclick="gysWx.momentDetail('${m.id}')">
          <time>${same?'':`${String(date.getDate()).padStart(2,'0')}<sub>${date.getMonth()+1}月</sub>${year}`}</time>
          ${pics.length?`<div class="wx-tiles n${pics.length}">${pics.map(wxThumb).join('')}</div>`:''}
          <div class="wx-caption"><p>${esc(m.text)}</p>${m.loc?`<small>${esc(m.loc)}</small>`:''}</div>
        </article>`;
    }).join('')||'<div class="gys-empty">还没有朋友圈动态</div>'}</section>`;
}
W.moments = w => {
    WX_MO_MENU=''; WX_COMMENT=null;
    if(!w){D.moSeen=Date.now();saveD();}
    G.push(APP,{id:'moments',title:'朋友圈',cls:'wx-mob',html:()=>momentsHtml(w),foot:()=>w?'':wxCommentFoot()});
};
W.momentDetail=id=>{
    WX_MO_MENU=''; WX_COMMENT=null;
    G.push(APP,{id:'momentDetail',title:'详情',html:()=>momentsHtml('',id),foot:wxCommentFoot});
};
function momentsHtml(w,detail){
    const who=w||'me', p=G.prof(APP,who);
    const L=moments().filter(m=>detail?m.id===detail:!w||m.who===w);
    const cover=detail?'':`<div class="wx-mocv" style="${p.bg?`background-image:url('${esc(p.bg)}')`:''}" onclick="${who==='me'?'gysWx.editMe()':''}">
      <span class="wx-mob-b" aria-label="返回" onclick="event.stopPropagation();GYS.back('wechat')">${G.ic('back',22)}</span>
      ${who==='me'?`<span class="wx-mob-c" onclick="event.stopPropagation();gysWx.post()">${G.ic('camera',22)}</span>`:''}
      <div class="wx-mome"><b>${esc(nameOf(who))}</b>${wav(who,66)}</div></div>
      <p class="wx-mosig">${esc(p.bio||'')}</p>`;
    if(w)return `<div class="wx-mo wx-personal">${cover}${wxAlbum(L)}</div>`;
    return `<div class="wx-mo">${cover}
      ${L.map(m => `<div class="wx-mi">${wav(m.who, 42)}<div><b onclick="gysWx.card('${m.who}')">${esc(nameOf(m.who))}</b><p>${esc(m.text)}</p>${m.imgs && m.imgs.length ? `<div class="wx-moimg n${Math.min(3, m.imgs.length)}">${m.imgs.slice(0, 9).map(x => /^(data:|https?:|gylive:|blob:)/.test(x) ? `<span style="background-image:url('${x}')" onclick="GYS.imgView('${x}')"></span>` : `<span class="t" style="background:${bgOf(x)}"><em>${esc(x)}</em></span>`).join('')}</div>` : ''}${m.loc ? `<small class="wx-moloc">${esc(m.loc)}</small>` : ''}<div class="wx-mot"><small>${G.ago(m.at)}${visTag(m)}${m.who === 'me' ? ` <a onclick="gysWx.moDel('${m.id}')">删除</a>` : ''}</small><span class="wx-mo-more" onclick="gysWx.moAct('${m.id}')">··</span>${WX_MO_MENU===m.id?`<div class="wx-mo-menu"><button onclick="gysWx.moLike('${m.id}')">${wxIcon('heart')}${m.likes.includes('me')?'取消':'赞'}</button><button onclick="gysWx.moStartComment('${m.id}','')">${G.ic('chat',17)}评论</button></div>`:''}</div>${(m.likes.length || m.cm.length) ? `<div class="wx-mofb">${m.likes.length ? `<div class="lk">♡ ${m.likes.map(w => esc(nameOf(w))).join('，')}</div>` : ''}${m.cm.map(c => `<p onclick="gysWx.moStartComment('${m.id}','${c.by}')"><b>${esc(nameOf(c.by))}</b>${c.to ? '回复<b>' + esc(nameOf(c.to)) + '</b>' : ''}：${esc(c.t)}</p>`).join('')}</div>` : ''}</div></div>`).join('') || '<div class="gys-empty">朋友圈还没有内容</div>'}</div>`;
}
function momWrite(m) { if (m.src === 'me') { const x = D.my.find(y => y.id === m.id); if (x) { x.likes = m.likes; x.cm = m.cm; } } else { const e = m.ref; e.wx = e.wx || { likes: [], cm: [] }; e.wx.likes = m.likes; e.wx.cm = m.cm.filter(c => c.wx); try { if (typeof saveAllData === 'function') saveAllData(); } catch (er) {} } saveD(); }
W.moAct = async id => { const m = momOf(id); if (!m) return; const lk = m.likes.includes('me'); const i = await G.sheet([lk ? '取消赞' : '♡ 赞', '💬 评论'], ''); if (i === 0) { if (lk) m.likes = m.likes.filter(x => x !== 'me'); else m.likes.push('me'); momWrite(m); G.repaint(APP); } else if (i === 1) W.moCmt(id, ''); };
W.moCmt = async (id, to, provided) => {
    const m = momOf(id); if (!m) return; if (to === 'me') return; const t = provided===undefined?await G.input(to ? '回复 ' + nameOf(to) : '评论', ''):provided; if (!t) return;
    m.cm.push({ by: 'me', t: X.plain(t).slice(0, 200), to: to || '', wx: 1 }); momWrite(m); G.repaint(APP);
    const c = charOfW(to) || (m.who !== 'me' ? charOfW(m.who) : null); if (!c) return;
    setTimeout(async () => { const r = X.plain(await X.ask(`${G.actorPrompt(c)}\n微信朋友圈${m.who === 'c:' + c.id ? '你发的「' + m.text + '」' : nameOf(m.who) + ' 发的「' + m.text + '」'}下面，她${to ? '回复你' : '评论'}：「${t}」。你回她一句（朋友圈评论区，共同好友也看得到，短）。只写那一句。`) || '').slice(0, 120); if (!r) return; const mm = momOf(id); if (!mm) return; mm.cm.push({ by: 'c:' + c.id, t: r, to: 'me', wx: 1 }); momWrite(mm); G.repaint(APP); G.notify(APP, c, `💚 <b>${X.esc(c.name)}</b> 回复了你`, r, X.go('gysWechatOpenMoments', '')); }, G.rnd(4, 15) * 1000);
};
W.moDel = async id => { if (!(await G.confirm('删除这条朋友圈？'))) return; D.my = D.my.filter(x => x.id !== id); saveD(); if(G.top(APP)?.id==='momentDetail')G.back(APP);else G.repaint(APP); };
W.post = async () => {
    const text = await G.input('这一刻的想法…', ''); if (text === null || text === undefined) return;
    const imgs = await new Promise(res => { G.sheet(['🖼️ 配几张图', '不配图'], '').then(i => { if (i === 0) G.pickImgs(9, L => res(L)); else res([]); }); });
    if (!String(text).trim() && !imgs.length) return;
    const loc = await G.input('所在位置（可空）', ''); const vis = (await pickVis()) || { mode: 'all', who: [] }; return wxPublishMoment(text,imgs,loc,vis);
};
function wxPublishMoment(text,imgs,loc,vis){
    const m = { id: G.uid('mo'), who: 'me', text: String(text).split(/\r?\n/).map(line=>X.plain(line)).join('\n').trim().slice(0,500), imgs, loc: X.plain(loc || '').slice(0, 20), at: Date.now(), likes: [], cm: [], vis };
    D.my.unshift(m); saveD(); G.repaint(APP); X.toast(X.v('发表了', '发到朋友圈了'), '');
    G.chars().filter(c => canSee(m, 'c:' + c.id)).forEach(c => { setTimeout(async () => { const mm = D.my.find(x => x.id === m.id); if (!mm || !canSee(mm, 'c:' + c.id)) return; if (!mm.likes.includes('c:' + c.id)) mm.likes.push('c:' + c.id); if (Math.random() < 0.7) { const r = X.plain(await X.ask(`${G.actorPrompt(c)}\n她发了一条微信朋友圈：「${m.text}」${m.imgs.length ? '（配了 ' + m.imgs.length + ' 张图）' : ''}${m.loc ? '，定位：' + m.loc : ''}。你点了赞，在下面评论一句（共同好友都看得到，按你们的关系）。只写那一句。`) || '').slice(0, 120); if (r) mm.cm.push({ by: 'c:' + c.id, t: r, to: '', wx: 1 }); } saveD(); G.repaint(APP); G.notify(APP, c, `💚 <b>${X.esc(c.name)}</b> ${mm.cm.some(x => x.by === 'c:' + c.id) ? '评论' : '赞'}了你的朋友圈`, (mm.cm.filter(x => x.by === 'c:' + c.id).slice(-1)[0] || {}).t || '♡', X.go('gysWechatOpenMoments', '')); }, G.rnd(8, 90) * 1000); });
return m;
}
async function taMoment(c) {
    const o = X.json(await X.ask(P('wx.moment', DEF_MOMENT, { 我是谁: G.actorPrompt(c), 最近: G.publicRecent(c, 8) || '（最近没怎么聊）' }))); if (!o || !o.text) return null;
    if (!Array.isArray(window.gyPeerLog)) window.gyPeerLog = [];
    const e = { id: 'pe_m' + Date.now().toString(36), at: Date.now(), kind: 'moment', aId: c.id, bId: null, aName: c.name, bName: '', summary: '发了条朋友圈', lines: [], moment: X.plain(o.text).slice(0, 300), cm: [], wx: { imgs: (o.imgs || []).filter(Boolean).slice(0, 9).map(x => X.plain(x).slice(0, 20)), loc: X.plain(o.loc || '').slice(0, 20), likes: [], cm: [] } };
    window.gyPeerLog.push(e); try { if (typeof saveAllData === 'function') saveAllData(); } catch (er) {} return e;
}

/* ---------------- 公众号（TA 自己的号） ---------------- */
const subOf = w => D.subs.find(s => s.who === w);
function ensureSub(c) { const w = 'c:' + c.id; let s = subOf(w); if (!s) { s = { id: G.uid('gz'), who: w, name: c.name + '的小站', arts: [], fans: G.rnd(30, 3000), sub: true }; D.subs.push(s); saveD(); } return s; }
W.subsPage = () => G.push(APP, { title: '公众号', right: G.chars().length ? `<span onclick="gysWx.askArt()">✍️ 叫 TA 写</span>` : '', html: () => { const A = D.subs.filter(s => s.sub).flatMap(s => s.arts.map(a => ({ s, a }))).sort((x, y) => y.a.at - x.a.at); return `<div class="wx-sec">订阅号消息</div>${A.map(({ s, a }) => `<div class="wx-art" onclick="gysWx.art('${s.id}','${a.id}')"><div><small>${esc(s.name)} · ${G.ago(a.at)}</small><b>${esc(a.title)}</b><p>${esc(a.digest || '')}</p></div><span style="background:${bgOf(a.title)}">${G.ic('book',23)}</span></div>`).join('') || '<div class="gys-empty">TA 们的公众号写了文章会出现在这里</div>'}<div class="wx-sec">我关注的</div><div class="wx-cells">${D.subs.map(s => `<div onclick="gysWx.subRen('${s.id}')"><span class="wx-ci" style="background:#2782d7">${G.ic('book',23)}</span>${esc(s.name)}<em>${s.arts.length} 篇 · ${G.fmtN(s.fans)} 关注</em></div>`).join('')}</div>`; } });
W.art = (sid, aid) => { const s = D.subs.find(x => x.id === sid), a = s && s.arts.find(x => x.id === aid); if (!a) return; a.reads = (a.reads || 0) + 1; saveD(); G.push(APP, { title: '', cls: 'wx-artb', html: () => `<div class="wx-artp"><h2>${esc(a.title)}</h2><small>${esc(s.name)} · ${new Date(a.at).toLocaleDateString()}</small>${String(a.body || '').split(/\n+/).map(p => `<p>${esc(p)}</p>`).join('')}<div class="wx-artf"><span>阅读 ${G.fmtN(a.reads * 37 + G.rnd(10, 99))}</span><span class="${a.liked ? 'on' : ''}" onclick="gysWx.artLike('${sid}','${aid}')">👍 ${a.liked ? '已赞' : '赞'}</span><span onclick="gysWx.artShare('${sid}','${aid}')">↗ 分享</span></div></div>` }); };
W.artLike = (sid, aid) => { const s = D.subs.find(x => x.id === sid), a = s && s.arts.find(x => x.id === aid); if (!a) return; a.liked = !a.liked; saveD(); G.repaint(APP); };
W.artShare = (sid, aid) => { const s = D.subs.find(x => x.id === sid), a = s && s.arts.find(x => x.id === aid); if (a) G.share({ app: APP, kind: '公众号文章', by: s.who, byName: s.name, title: a.title, text: a.digest || '', img: '', at: a.at, go: X.go('gysWechatOpenArt', sid, aid) }); };
W.subRen = async id => { const s = D.subs.find(x => x.id === id); if (!s) return; const v = await G.input('公众号名字', s.name); if (v) { s.name = X.plain(v).slice(0, 20); saveD(); G.repaint(APP); } };
async function taArticle(c) { const s = ensureSub(c); const o = X.json(await X.ask(P('wx.article', DEF_ARTICLE, { 我是谁: G.actorPrompt(c), 号名: s.name, 最近: G.publicRecent(c, 8) || '（最近没怎么聊）' }))); if (!o || !o.title) return null; const a = { id: G.uid('ar'), title: X.plain(o.title).slice(0, 40), digest: X.plain(o.digest || '').slice(0, 80), body: String(o.body || '').replace(/<[^>]+>/g, '').slice(0, 3000), at: Date.now(), reads: 0 }; s.arts.unshift(a); saveD(); return { s, a }; }
W.askArt = async () => { const cs = G.chars(); let c = cs[0]; if (cs.length > 1) { const i = await G.sheet(cs.map(x => x.name), '叫谁写？'); if (i == null) return; c = cs[i]; } X.toast('TA 在写了', ''); const r = await taArticle(c); if (!r) return X.toast('没写出来', '再试一次'); G.repaint(APP); W.art(r.s.id, r.a.id); };

/* ---------------- 搜索 / 收藏 / 设置 ---------------- */
W.search = async () => { const q = await G.input('搜索聊天记录、联系人', ''); if (!q) return; const hits = []; Object.values(D.th).forEach(t => t.msgs.forEach(m => { if ((m.text || '').includes(q)) hits.push({ t, m }); })); const ppl = G.people().filter(w => w !== 'me' && nameOf(w).includes(q)); G.push(APP, { title: '搜索：' + esc(q), html: () => `${ppl.length ? `<div class="wx-sec">联系人</div><div class="wx-cells">${ppl.map(w => `<div onclick="gysWx.card('${w}')">${wav(w, 36)}<span class="wx-cn">${esc(nameOf(w))}</span></div>`).join('')}</div>` : ''}<div class="wx-sec">聊天记录（${hits.length}）</div><div class="wx-cells">${hits.slice(0, 60).map(({ t, m }) => `<div onclick="gysWx.open('${t.id}')">${wav(m.from === 'sys' ? t.who : m.from, 36)}<span class="wx-cn">${esc(thName(t))}<small>${esc(m.text).slice(0, 40)}</small></span></div>`).join('') || '<div>没找到</div>'}</div>` }); };
W.favsPage=()=>G.push(APP,{title:'收藏',html:()=>`<section class="wx-saved"><input type="search" placeholder="搜索" aria-label="搜索收藏" oninput="for(const item of this.parentNode.querySelectorAll('article'))item.hidden=!item.textContent.includes(this.value.trim())">
    ${D.favs.map(f=>`<article onclick="gysWx.favDel('${f.id}')">${esc(f.text)}<small>${esc(nameOf(f.from))} · ${G.ago(f.at)}</small></article>`).join('')||'<div class="gys-empty">长按聊天消息即可收藏</div>'}</section>`});
W.favDel = async id => { if (await G.confirm('删掉这条收藏？')) { D.favs = D.favs.filter(f => f.id !== id); saveD(); G.repaint(APP); } };
W.settings=()=>G.push(APP,{title:'设置',html:()=>`<div class="wx-sec">账号</div>
    ${wxBlock(wxSetting('个人资料','gysWx.editMe()')+wxSetting('拍一拍','gysWx.patSet()',D.pat.me||''))}
    <div class="wx-sec">聊天</div>
    ${wxBlock(wxSetting('聊天背景','gysWx.bgSet()')+`<div>聊天记录保留条数<select aria-label="聊天记录保留条数" onchange="gysWx.__keep(this.value)">${[300,800,3000,10000].map(n=>`<option ${+D.cfg.keep===n?'selected':''}>${n}</option>`).join('')}</select></div>`+wxSetting('导出聊天记录','gysWx.export()','.txt'))}`});
W.__keep = v => { D.cfg.keep = +v; saveD(); };
W.export = () => { const L = ['💚 微信聊天记录 ' + new Date().toLocaleString()]; Object.values(D.th).forEach(t => { L.push('', '【' + thName(t) + '】'); t.msgs.forEach(m => L.push(`${new Date(m.at).toLocaleString()} ${m.from === 'me' ? '我' : m.from === 'sys' ? '' : nameOf(m.from)}：${preview(t, m)}`)); }); const s = L.join('\n'); try { if (typeof saveTextFileForApp === 'function') return saveTextFileForApp(s, '微信聊天记录.txt'); } catch (e) {} const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/plain' })); a.download = '微信聊天记录.txt'; a.click(); };

/* ---------------- 微信运动（258）：好友步数排行榜、点赞、占领封面；你的步数 = 陪你散步数到的 + 你自己填的 ---------------- */
X.feat('gysWxRun', { n: '🏃 微信运动', desc: '微信里的步数排行榜：你和 TA 们今天各走了多少，能互相点赞，第一名占领封面；你的步数从「陪你散步」数的来，也能自己填' });
const runOn = () => X.on('gysWxRun');
const dk = (t) => { const d = new Date(t || Date.now()); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
function runDay(k) { D.run = D.run || {}; k = k || dk(); if (!D.run[k]) { D.run[k] = { me: null, s: {}, lk: {}, lkMe: {}, at: Date.now() }; runTrim(); } return D.run[k]; }
function runTrim() { const ks = Object.keys(D.run || {}); const keep = Math.max(7, Number(D.cfg.runKeep) || 30); if (ks.length > keep) ks.sort((a, b) => D.run[a].at - D.run[b].at).slice(0, ks.length - keep).forEach(k => delete D.run[k]); }
function walkSteps(k) { try { const wd = typeof window.gyxWalkData === 'function' ? window.gyxWalkData() : null; return wd ? (wd.walks || []).filter(w => dk(w.start) === k).reduce((n, w) => n + (Number(w.steps) || 0), 0) : 0; } catch (e) { return 0; } }
function mySteps(k) { k = k || dk(); const d = runDay(k); return d.me != null ? d.me : walkSteps(k); }
// TA 的步数：每人每天一个目标（按名字 + 日期定下来，不会每次刷新都变），白天慢慢涨上去；改过就用改的
const hsh = s => { let h = 7; for (const ch of String(s)) h = (h * 131 + ch.charCodeAt(0)) % 1000003; return h; };
function taSteps(w, k) {
    k = k || dk(); const d = runDay(k); if (d.s[w] != null) return d.s[w];
    const goal = 1800 + hsh(w + '|' + k) % 16200; if (k !== dk()) return goal;
    const n = new Date(), h = n.getHours() + n.getMinutes() / 60; const f = h < 7 ? h / 7 * 0.04 : Math.min(1, 0.04 + Math.pow((h - 7) / 15, 1.1) * 0.96);
    return Math.round(goal * f);
}
function runList(k) { k = k || dk(); const L = G.chars().map(c => 'c:' + c.id).concat(G.npcs().slice(0, 12).map(n => 'n:' + n.id)).map(w => ({ w, n: taSteps(w, k) })); L.push({ w: 'me', n: mySteps(k) }); return L.sort((a, b) => b.n - a.n); }
const fmtN = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
W.run = (k) => { k = k || dk(); runDay(k); D.runSeen = Date.now(); saveD(); G.push(APP, { id: 'run', title: '', cls: 'wx-runb', html: () => runHtml(k) }); };
function runHtml(k) {
    const L = runList(k), d = runDay(k), top = L[0], me = L.findIndex(x => x.w === 'me'), tp = top ? G.prof(APP, top.w) : {};
    const lkn = w => (w === 'me' ? Object.keys(d.lkMe).length : (d.lk[w] ? 1 : 0) + (hsh(w + k) % 4));
    const row = (x, i) => `<div class="wx-rr${x.w === 'me' ? ' me' : ''}"><em>${i + 1}</em>${wav(x.w, 40)}<b onclick="${x.w === 'me' ? '' : `gysWx.card('${x.w}')`}">${esc(nameOf(x.w))}</b><span class="n${x.n >= 10000 ? ' hi' : ''}" onclick="gysWx.runEdit('${x.w}','${k}')">${fmtN(x.n)}</span><i class="${x.w === 'me' ? (Object.keys(d.lkMe).length ? 'on' : '') : (d.lk[x.w] ? 'on' : '')}" onclick="gysWx.runLike('${x.w}','${k}')">${d.lk[x.w] || (x.w === 'me' && Object.keys(d.lkMe).length) ? '♥' : '♡'}<small>${lkn(x.w) || ''}</small></i></div>`;
    const days = Object.keys(D.run || {}).sort((a, b) => D.run[b].at - D.run[a].at).slice(0, 7);
    return `<div class="wx-run"><div class="wx-runcv" style="${tp.bg ? `background-image:url('${tp.bg}')` : ''}"><span class="wx-mob-b" aria-label="返回" onclick="GYS.back('wechat')">‹</span><div><b>${top ? esc(nameOf(top.w)) : ''}</b> 夺得${k === dk() ? '今日' : k.replace(/^\d+-/, '').replace('-', '月') + '日'}排行榜冠军</div>${top ? wav(top.w, 56) : ''}</div>
      ${me >= 0 ? `<div class="wx-rmine">${row(L[me], me)}<p>${mySteps(k) ? (runDay(k).me != null ? '自己填的步数 · 点数字改' : '「陪你散步」数到的步数 · 点数字可以自己填') : '还没有步数 · 点 0 自己填，或者开「陪你散步」出门走走'}</p></div>` : ''}
      <div class="wx-rlist">${L.map(row).join('')}</div>
      ${days.length > 1 ? `<div class="wx-sec">往日排行</div><div class="wx-cells">${days.filter(x => x !== k).map(x => `<div onclick="GYS.back('wechat');gysWx.run('${x}')">${x.replace(/^\d+-/, '').replace('-', '月')}日<em>我 ${fmtN(mySteps(x))} 步</em></div>`).join('')}</div>` : ''}
      <div class="wx-cells"><div onclick="gysWx.runKeep()">排行记录留几天<em>${D.cfg.runKeep || 30} 天</em></div></div></div>`;
}
W.runEdit = async (w, k) => { const d = runDay(k); const cur = w === 'me' ? mySteps(k) : taSteps(w, k); const v = await G.input(`${w === 'me' ? '你' : nameOf(w)}${k === dk() ? '今天' : '那天'}走了多少步？（空着 = 恢复自动）`, String(cur)); if (v === null || v === undefined) return; const n = parseInt(String(v).replace(/\D/g, ''), 10); if (w === 'me') d.me = isNaN(n) ? null : Math.min(99999, n); else { if (isNaN(n)) delete d.s[w]; else d.s[w] = Math.min(99999, n); } saveD(); G.repaint(APP); };
W.runLike = (w, k) => { const d = runDay(k); if (w === 'me') return X.toast(X.v('自己不能给自己点赞', '这是你自己呀'), ''); if (d.lk[w]) delete d.lk[w]; else { d.lk[w] = Date.now(); X.toast(X.v('赞了', '♥ 点了', '点赞成功'), ''); const c = charOfW(w); if (c && Math.random() < 0.35) setTimeout(() => { const t = dmOf(w); taReply(t, `她刚在微信运动里给你点了个赞（你今天 ${taSteps(w)} 步，她 ${mySteps()} 步）`); }, G.rnd(4, 20) * 1000); } saveD(); G.repaint(APP); };
W.runKeep = async () => { const i = await G.sheet(['7 天', '30 天', '90 天', '365 天'], '排行记录留几天'); if (i == null) return; D.cfg.runKeep = [7, 30, 90, 365][i]; runTrim(); saveD(); G.repaint(APP); };
window.gysWechatOpenRun = () => { G.open(APP, 'chats'); W.run(); };

/* ---------------- 聊天背景（258）：每个聊天单独设，也能设一张全部聊天共用的 ---------------- */
W.bgSet = (id) => {
    const set = v => { if (id) { const t = thOf(id); if (!t) return; t.bg = v; } else D.cfg.bg = v; saveD(); G.repaint(APP); X.toast(v ? X.v('背景换好了', '换上了') : X.v('背景恢复默认', '换回默认了'), ''); };
    G.sheet(['🖼️ 从相册选一张（可以裁）', '🎨 纯色', '恢复默认'], id ? '设置当前聊天背景' : '选择所有聊天的背景').then(async i => {
        if (i === 0) G.pickImg(9 / 19.5, src => set(src));
        else if (i === 1) { const C = ['#ededed', '#dfe8e0', '#e5e1f2', '#f3e3e3', '#e1ecf4', '#f5efe1', '#2b2b2b']; const k = await G.sheet(['浅灰（默认）', '薄荷', '淡紫', '浅粉', '浅蓝', '米色', '深色'], '纯色'); if (k != null) set(k === 0 ? '' : C[k]); }
        else if (i === 2) set('');
    });
};
const bgOfTh = t => (t && t.bg) || D.cfg.bg || '';
function applyBg(r, t) { const b = r.querySelector('.gys-body'); if (!b) return; const v = bgOfTh(t); if (!v) { b.style.removeProperty('background'); return; } b.style.setProperty('background', /^#|^rgb|^hsl/.test(v) ? v : `url('${v}') center/cover no-repeat`, 'important'); }
// 单聊的「聊天信息」：照真微信 —— 头像 + 「＋」，查找聊天记录，免打扰 / 置顶 / 提醒，设置当前聊天背景，清空聊天记录
W.dmInfo = W.info;
W.searchIn = async id => { const t = thOf(id); const q = await G.input('搜索这个聊天里的内容', ''); if (!q) return; const L = t.msgs.filter(m => (m.text || m.desc || '').includes(q)); G.push(APP, { title: '“' + esc(q) + '”', html: () => `<div class="wx-cells">${L.map(m => `<div onclick="GYS.back('wechat');GYS.back('wechat')"><span class="wx-cn">${esc(m.text || m.desc || '')}<small>${esc(m.from === 'me' ? G.meName() : nameOf(m.from))} · ${new Date(m.at).toLocaleString()}</small></span></div>`).join('') || '<div>没有找到</div>'}</div>` }); };
W.clearTh = async id => { if (!(await G.confirm('清空和 TA 的微信聊天记录？（清了就没了）'))) return; const t = thOf(id); if (t) { t.msgs = []; t.unread = 0; } saveD(); G.back(APP); G.repaint(APP); };

/* ---------------- 朋友圈可见范围（258）：公开 / 私密 / 部分可见 / 不给谁看 ---------------- */
const VIS_N = { all: '公开', self: '私密', only: '部分可见', except: '不给谁看' };
const canSee = (m, w) => { if(window.gyLineVisible?.(charOfW(w),m.at)===false)return false; if(D.contactFlags?.[w]?.chat)return false;const v = m && m.vis; if (!v || v.mode === 'all') return true; if (v.mode === 'self') return false; if (v.mode === 'only') return (v.who || []).includes(w); if (v.mode === 'except') return !(v.who || []).includes(w); return true; };
async function pickVis() {
    const i = await G.sheet(['公开（所有朋友可见）', '私密（仅自己可见）', '部分可见（选中的朋友可见）', '不给谁看（选中的朋友不可见）'], '谁可以看'); if (i == null) return null;
    const mode = ['all', 'self', 'only', 'except'][i]; if (mode === 'all' || mode === 'self') return { mode, who: [] };
    const L = G.chars().map(c => 'c:' + c.id).concat(G.npcs().map(n => 'n:' + n.id)); const sel = [];
    for (;;) { const k = await G.sheet(L.map(w => (sel.includes(w) ? '✅ ' : '⬜ ') + nameOf(w)).concat(['完成（' + sel.length + '）']), mode === 'only' ? '给谁看' : '不给谁看'); if (k == null) return null; if (k === L.length) break; const j = sel.indexOf(L[k]); if (j >= 0) sel.splice(j, 1); else sel.push(L[k]); }
    return { mode, who: sel };
}
W.moVis = async id => { const m = D.my.find(x => x.id === id); if (!m) return; const v = await pickVis(); if (!v) return; m.vis = v; saveD(); G.repaint(APP); X.toast(X.v('改好了', '可见范围改了'), VIS_N[v.mode]); };
const visTag = m => m.who === 'me' && m.vis && m.vis.mode !== 'all' ? ` <a class="wx-movis" onclick="gysWx.moVis('${m.id}')">${m.vis.mode === 'self' ? '🔒' : '👥'}${m.vis.mode === 'self' ? '' : ' ' + VIS_N[m.vis.mode]}</a>` : (m.who === 'me' ? ` <a class="wx-movis" onclick="gysWx.moVis('${m.id}')">👁</a>` : '');

G.app(APP, {
    tabs: [['chats', 'i:chat', '微信', () => unreadAll() || ''], ['contacts', 'i:people', '通讯录'], ['discover', 'i:compass', '发现', () => newMoments() ? '•' : ''], ['me', 'i:person', '我']],
    head, render: t => t === 'contacts' ? contactsTab() : t === 'discover' ? discoverTab() : t === 'me' ? meTab() : chatsTab()
});
window.gysWechatOpen = tab => G.open(APP, tab);
window.gysWechatOpenThread = id => { G.open(APP, 'chats'); W.open(id); };
window.gysWechatOpenMoments = w => { G.open(APP, 'discover'); W.moments(w || ''); };
window.gysWechatOpenArt = (sid, aid) => { G.open(APP, 'discover'); W.art(sid, aid); };
G.badge.wechat = unreadAll;
try { localStorage.setItem('gyWxMode', '0'); } catch (e) {}   // 老「微信模式」关掉（换成这个软件了）

/* ---------------- 谷雨这边 ---------------- */
X.mini({ id: 'gysWechat', icon: '💚', title: '微信', desc: '单独的微信聊天、朋友圈、通讯录、公众号、红包转账、通话、群聊、微信运动', cat: '软件', onOpen: () => G.open(APP) }, 'gysWechat');
const rare = (c, k, h) => Date.now() - ((D.last[k + c.id]) || 0) > h * 3600e3;
const mark = (c, k) => { D.last[k + c.id] = Date.now(); saveD(); };
X.action({ key: 'gys_wx_text', label: '在微信上给她发几条', hint: '随手的：看到什么想到她、一张照片、一个表情包、一条语音', need: c => rare(c, 't', 6), run: async c => {
    const current=window.gyContinuity?.watch(c);
    const t = dmOf('c:' + c.id);
    if(t.batchReply && t.pendingReplies) return null;
    const interest = window.gyCuriosity?.phone(c, APP, t, 'proactive');
    const o = X.json(await X.ask(P('wx.text', DEF_TEXT, { 我是谁: G.privatePrompt(c,t), 要求: '', 平时: G.recentAll(c, APP), 记录: recLines(t, 'c:' + c.id, 10) } ) + wxHint(t) + (interest?.prompt || ''))); if (!Array.isArray(o) || !o.length) return null;
    if (current?.()===false || D.th['c:' + c.id]!==t || (t.batchReply && t.pendingReplies)) return null;
    let first = null; G.replyRows(o,4).forEach(x => { if (!x) return; let m = null; const sticker=G.chatSticker(x.sticker); if(sticker) m=addMsg(t,{from:'c:'+c.id,...sticker}); if (x.photo) m = addMsg(t, { from: 'c:' + c.id, t: 'img', desc: X.plain(x.photo).slice(0, 40) }); if (x.text) m = addMsg(t, { from: 'c:' + c.id, t: x.voice ? 'voice' : 'text', text: X.plain(wxPair(x).original).slice(0, 500), translation:X.plain(wxPair(x).translation||'').slice(0,1500), sec: x.voice ? Math.max(2, Math.round(String(x.text).length / 4)) : 0 }); if (m) { if (!first) first = m; if (!isViewing(t.id)) t.unread++; } });
    if (!first) return null; mark(c, 't'); interest?.finish(o); saveD(); G.repaint(APP); if (!t.mute) G.notify(APP, c, `💚 <b>${X.esc(nameOf('c:' + c.id))}</b>`, preview(t, first), X.go('gysWechatOpenThread', t.id));
    return { text: '在微信上给她发了：' + preview(t, first), selfNotified: true, jump: X.go('gysWechatOpenThread', t.id) };
} }, 'gysWechat');
X.action({ key: 'gys_wx_reply', label: '回她在微信上发的消息', hint: '刚才没顾上，现在回', need: c => { const t = D.th['c:' + c.id]; if (!t || (t.batchReply && t.pendingReplies) || BUSY[t.id]) return false; const l = t.msgs.filter(m => m.from !== 'sys').slice(-1)[0]; return !!(l && l.from === 'me' && Date.now() - l.at > 5 * 60e3); }, run: async c => { const t = D.th['c:' + c.id]; await taReply(t, '你刚才在忙，过了一会儿才看到她的消息'); return { text: '回了她的微信', selfNotified: true }; } }, 'gysWechat');
X.action({ key: 'gys_wx_moment', label: '发一条微信朋友圈', hint: '只有微信好友看得到', need: c => rare(c, 'm', 30), run: async c => { mark(c, 'm'); const e = await taMoment(c); if (!e) return null; G.notify(APP, c, `🌀 <b>${X.esc(c.name)}</b> 发了朋友圈`, e.moment.slice(0, 40), X.go('gysWechatOpenMoments', 'c:' + c.id)); return { text: '发了条微信朋友圈：' + e.moment.slice(0, 30), selfNotified: true, jump: X.go('gysWechatOpenMoments', 'c:' + c.id) }; } }, 'gysWechat');
X.action({ key: 'gys_wx_like', label: '去她的微信朋友圈点赞评论', hint: '她发的朋友圈', need: c => D.my.some(m => canSee(m, 'c:' + c.id) && Date.now() - m.at < 3 * 864e5 && !m.cm.some(x => x.by === 'c:' + c.id)), run: async c => {
    const m = D.my.find(m => canSee(m, 'c:' + c.id) && Date.now() - m.at < 3 * 864e5 && !m.cm.some(x => x.by === 'c:' + c.id)); if (!m) return null;
    const r = X.plain(await X.ask(`${G.actorPrompt(c)}\n她发了一条微信朋友圈：「${m.text}」。你点了赞，在下面评论一句（共同好友都看得到）。只写那一句。`) || '').slice(0, 120); if (!r) return null;
    if (!m.likes.includes('c:' + c.id)) m.likes.push('c:' + c.id); m.cm.push({ by: 'c:' + c.id, t: r, to: '', wx: 1 }); saveD();
    G.notify(APP, c, `💚 <b>${X.esc(c.name)}</b> 评论了你的朋友圈`, r, X.go('gysWechatOpenMoments', '')); return { text: '在她的朋友圈下面评论：' + r, selfNotified: true };
} }, 'gysWechat');
X.action({ key: 'gys_wx_pat', label: '在微信里拍了拍她', hint: '想她了 / 无聊了', need: c => rare(c, 'p', 12), run: async c => { mark(c, 'p'); const t = dmOf('c:' + c.id); addMsg(t, { from: 'c:' + c.id, t: 'pat', text: `「${nameOf('c:' + c.id)}」拍了拍我${D.pat.me || ''}` }); if (!isViewing(t.id)) t.unread++; saveD(); G.repaint(APP); G.notify(APP, c, `👋 <b>${X.esc(nameOf('c:' + c.id))}</b> 拍了拍你`, '', X.go('gysWechatOpenThread', t.id)); return { text: '在微信里拍了拍她', selfNotified: true }; } }, 'gysWechat');
X.action({ key: 'gys_wx_status', label: '改了一下自己的微信状态', hint: '她点开你的资料看得到', need: c => !statusOf('c:' + c.id) && rare(c, 's', 10), run: async c => { mark(c, 's'); const o = X.json(await X.ask(`${G.actorPrompt(c)}\n你在设微信状态（24 小时，好友点开你的资料能看到）。按你现在在做的事 / 心情。只输出 JSON：{"ico":"一个 emoji","t":"状态（2~8 个字）"}`)); if (!o || !o.t) return null; D.status['c:' + c.id] = { ico: X.plain(o.ico || '💭').slice(0, 4), t: X.plain(o.t).slice(0, 12), at: Date.now() }; saveD(); G.repaint(APP); return { text: `把微信状态改成了「${o.ico} ${o.t}」`, selfNotified: true }; } }, 'gysWechat');
X.action({ key: 'gys_wx_article', label: '在自己的公众号写一篇推送', hint: '随笔 / 日记 / 你在乎的事', need: c => rare(c, 'a', 168), run: async c => { mark(c, 'a'); const r = await taArticle(c); if (!r) return null; G.notify(APP, c, `📰 <b>${X.esc(r.s.name)}</b> 更新了`, r.a.title, X.go('gysWechatOpenArt', r.s.id, r.a.id)); return { text: `在公众号「${r.s.name}」发了一篇：${r.a.title}`, selfNotified: true, jump: X.go('gysWechatOpenArt', r.s.id, r.a.id) }; } }, 'gysWechat');
X.action({ key: 'gys_wx_group', label: '在微信群里聊几句', hint: '群里的人自己聊起来', need: c => Object.values(D.th).some(t => t.kind === 'group' && !(t.batchReply && t.pendingReplies) && t.members.includes('c:' + c.id)) && rare(c, 'g', 24), run: async c => { mark(c, 'g'); const t = Object.values(D.th).find(t => t.kind === 'group' && !(t.batchReply && t.pendingReplies) && t.members.includes('c:' + c.id)); await groupReply(t, `${c.name}先起个话头`); if (!t.mute) G.notify(APP, c, `💚 <b>${X.esc(thName(t))}</b>`, '群里有新消息', X.go('gysWechatOpenThread', t.id)); return { text: '在微信群「' + thName(t) + '」里聊了几句', selfNotified: true }; } }, 'gysWechat');
X.today(() => { const d = X.day(); const rows = Object.values(D.th).map(t => { const L = t.msgs.filter(m => m.from !== 'sys' && X.day(new Date(m.at)) === d); return L.length ? { t: thName(t), x: `${L.length} 条 · ` + preview(t, L[L.length - 1]).slice(0, 26), go: X.go('gysWechatOpenThread', t.id) } : null; }).filter(Boolean); moments().filter(m => m.who !== 'me' && X.day(new Date(m.at)) === d).slice(0, 2).forEach(m => rows.push({ t: nameOf(m.who), x: '🌀 ' + m.text.slice(0, 24), go: X.go('gysWechatOpenMoments', m.who) })); return rows.length ? { title: '💚 微信', rows: rows.slice(0, 5) } : null; }, 'gysWechat');
X.widget('gysWxW', { n: '微信', sizes: ['s', 'm'], tap: () => G.open(APP), r: () => { const t = Object.values(D.th).filter(t => t.msgs.length).sort((a, b) => b.at - a.at)[0]; const u = unreadAll(); return `<div style="padding:10px;font-size:12px;line-height:1.6"><b style="color:#07c160">💚 微信</b>${u ? ` <span style="background:#fa5151;color:#fff;border-radius:9px;padding:0 6px">${u}</span>` : ''}<br>${t ? `${esc(thName(t))}：${esc(preview(t, t.msgs[t.msgs.length - 1])).slice(0, 30)}` : '还没有消息'}</div>`; } }, 'gysWechat');
X.mem({ k: 'gysWx', ico: '💚', n: 'TA 在微信说的', d: 'TA 在微信里发给你的（改了就是改内容，删了就没了）', items: c => (D.th['c:' + c.id] || { msgs: [] }).msgs.filter(m => m.from === 'c:' + c.id && (m.t === 'text' || m.t === 'voice')), text: m => m.text, edit: (m, v) => { m.text = String(v).slice(0, 2000); }, del: (c, i) => { const t = D.th['c:' + c.id]; if (!t) return; const L = t.msgs.filter(m => m.from === 'c:' + c.id && (m.t === 'text' || m.t === 'voice')); if (L[i]) t.msgs = t.msgs.filter(x => x !== L[i]); }, meta: m => new Date(m.at).toLocaleString(), save: () => saveD() }, 'gysWechat');
X.mem({ k: 'gysWxArt', ico: '📰', n: 'TA 的公众号文章', d: 'TA 在自己的公众号发的推送（改了就是改标题，删了就没了）', items: c => (subOf('c:' + c.id) || { arts: [] }).arts, text: a => a.title, edit: (a, v) => { a.title = String(v).slice(0, 40); }, del: (c, i) => { const s = subOf('c:' + c.id); if (s) s.arts.splice(i, 1); }, meta: a => G.ago(a.at), save: () => saveD() }, 'gysWechat');
X.ctx(id => {
    const c = X.char(id); if (!c) return ''; const t = D.th['c:' + c.id], L = [];
    if (t && t.msgs.length) L.push('微信里最近：\n' + t.msgs.filter(m => m.from !== 'sys').slice(-6).map(m => lineOf(t, m, 'c:' + c.id).slice(0, 80)).join('\n'));
    const st = statusOf('me'); if (st) L.push(`她的微信状态：${st.ico} ${st.t}`);
    const mo = D.my.find(m => canSee(m, 'c:' + c.id)); if (mo && Date.now() - mo.at < 2 * 864e5) L.push('她最近发的朋友圈：' + mo.text.slice(0, 40));
    if (runOn()) { const ms = mySteps(); if (ms) L.push(`微信运动：她今天 ${ms} 步，你 ${taSteps('c:' + c.id)} 步`); }
    return L.length ? `【微信（另一个软件，你记得）】${L.join('\n')}` : '';
}, 'gysWechat');
X.inj('gysWechat', [['微信', '微信：你们在微信上最近聊的、她的状态、她的朋友圈', '让 TA 在别处聊天时也记得微信里说过什么']]);
G.feedReg('wechat', () => D.subs.flatMap(s => s.arts.slice(0, 1).map(a => ({ app: APP, kind: '公众号文章', by: s.who, byName: s.name, title: a.title, text: a.digest || '', img: '', at: a.at, go: X.go('gysWechatOpenArt', s.id, a.id) }))).filter(x => Date.now() - x.at < 5 * 864e5));

X.css('gys-wechat-css', `
.gys-wechat{--gys-accent:#07c160;background:#ededed;color:#191919;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}body.dark-theme .gys-wechat{background:#111;color:#d5d5d5}
.gys-wechat .gys-tabs{background:#f7f7f7!important}body.dark-theme .gys-wechat .gys-tabs{background:#191919!important}.gys-wechat .gys-tb{color:#191919}.gys-wechat .gys-tb.on{color:#07c160}body.dark-theme .gys-wechat .gys-tb{color:#d5d5d5}.gys-wechat .gys-tb.on{color:#07c160}
.wx-hd{background:#ededed!important;border:none!important}body.dark-theme .wx-hd{background:#111!important}
.wx-av{display:inline-flex;border-radius:5px;overflow:hidden;flex-shrink:0}.wx-av .gys-av{border-radius:5px!important;width:100%!important;height:100%!important}
.wx-srch{margin:4px 10px 8px;background:#fff;border-radius:6px;text-align:center;color:#b2b2b2;padding:8px;font-size:14px;cursor:pointer}body.dark-theme .wx-srch{background:#222}
.wx-ch{display:flex;align-items:center;gap:12px;padding:11px 14px;background:#fff;position:relative;cursor:pointer}.wx-ch.pin{background:#f7f7f7}body.dark-theme .wx-ch{background:#191919}body.dark-theme .wx-ch.pin{background:#222}.wx-ch+.wx-ch::before{content:"";position:absolute;top:0;left:74px;right:0;border-top:.5px solid #e5e5e5}body.dark-theme .wx-ch+.wx-ch::before{border-color:#2a2a2a}
.wx-ch>div{flex:1;min-width:0}.wx-ch b{display:block;font-size:16.5px;font-weight:400;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.wx-ch small{display:block;color:#999;font-size:13.5px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;margin-top:2px}.wx-ch em{font-style:normal;color:#b2b2b2;font-size:12px;align-self:flex-start;text-align:right;margin-top:3px}
.wx-red{position:absolute;left:52px;top:6px;min-width:18px;height:18px;line-height:18px;border-radius:9px;background:#fa5151;color:#fff;font-size:11px;text-align:center;padding:0 5px;box-sizing:border-box;font-style:normal}.wx-dot{position:absolute;left:56px;top:8px;width:9px;height:9px;border-radius:50%;background:#fa5151}.wx-dot.r{position:static;display:inline-block;margin-left:6px}
.wx-gav{width:48px;height:48px;border-radius:5px;background:#ddd;display:grid;grid-template-columns:1fr 1fr;gap:2px;padding:2px;box-sizing:border-box;flex-shrink:0}.wx-gav .gys-av{width:100%!important;height:100%!important;border-radius:2px!important;font-size:9px!important}
.wx-cells{background:#fff;margin-bottom:8px}body.dark-theme .wx-cells{background:#191919}.wx-cells>div{display:flex;align-items:center;gap:12px;padding:12px 16px;font-size:16px;cursor:pointer;position:relative}.wx-cells>div+div::before{content:"";position:absolute;top:0;left:56px;right:0;border-top:.5px solid #e5e5e5}body.dark-theme .wx-cells>div+div::before{border-color:#2a2a2a}.wx-cells em{margin-left:auto;font-style:normal;color:#999;font-size:13.5px;max-width:55%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.wx-cells .red{color:#fa5151;justify-content:center}
.wx-ci{width:28px;height:28px;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;font-size:15px;color:#fff;flex-shrink:0}
.wx-cn{display:flex;flex-direction:column;min-width:0}.wx-cn small{color:#999;font-size:12.5px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.wx-sec{padding:10px 16px 6px;color:#777;font-size:13px}
.wx-me{display:flex;align-items:center;gap:16px;background:#fff;padding:30px 20px 26px;margin-bottom:8px;cursor:pointer}body.dark-theme .wx-me{background:#191919}.wx-me>div{flex:1}.wx-me b{font-size:21px;display:block}.wx-me small{color:#888;font-size:14px}.wx-me em{font-style:normal;color:#bbb;font-size:20px}
.wx-st{display:inline-block;margin-top:6px;border:.5px solid #ddd;border-radius:999px;padding:2px 10px;font-size:12.5px;color:#666}
.gys-root.gys-wechat .wx-tb{background:#ededed!important}body.dark-theme .gys-root.gys-wechat .wx-tb{background:#111!important}
.wx-th-h{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:8px;padding:10px 12px;background:#ededed;border-bottom:.5px solid #d9d9d9}body.dark-theme .wx-th-h{background:#111;border-color:#222}.wx-th-h b{flex:1;text-align:center;font-size:17px;font-weight:500}.wx-th-h b small{display:block;font-size:11px;color:#888;font-weight:400}.wx-th-h>span:last-child{font-size:20px;cursor:pointer;padding:0 6px}
.gys-wechat .gys-hd{background:#ededed;border-bottom:.5px solid #d9d9d9}body.dark-theme .gys-wechat .gys-hd{background:#111;border-color:#222}.wx-sub{display:block;font-size:11px;color:#888;font-weight:400;line-height:1.2}
.wx-msgs{padding:6px 0 14px}.wx-tm{text-align:center;color:#b2b2b2;font-size:12px;margin:14px 0 6px}.wx-sys{text-align:center;color:#b2b2b2;font-size:12.5px;margin:8px 30px}.wx-sys a{color:#576b95;cursor:pointer}
.wx-row{display:flex;align-items:flex-start;gap:10px;padding:6px 12px}.wx-row.me{flex-direction:row-reverse}.wx-ra{cursor:pointer}.wx-bw{max-width:68%;display:flex;flex-direction:column;align-items:flex-start;gap:4px}.wx-row.me .wx-bw{align-items:flex-end}.wx-nm{font-size:12px;color:#999}
.wx-b{position:relative;background:#fff;border-radius:5px;padding:9px 12px;font-size:16px;line-height:1.45;word-break:break-word}.wx-b::before{content:"";position:absolute;left:-5px;top:13px;border:5px solid transparent;border-left:0;border-right-color:#fff}.wx-row.me .wx-b{background:#95ec69}.wx-row.me .wx-b::before{left:auto;right:-5px;border:5px solid transparent;border-right:0;border-left-color:#95ec69}body.dark-theme .wx-b{background:#2c2c2c}body.dark-theme .wx-b::before{border-right-color:#2c2c2c}body.dark-theme .wx-row.me .wx-b{background:#3eb575;color:#111}body.dark-theme .wx-row.me .wx-b::before{border-left-color:#3eb575}
.wx-voice{display:flex;gap:6px;align-items:center;cursor:pointer;min-width:70px}.wx-row.me .wx-voice{justify-content:flex-end}.wx-voice i{font-style:normal;font-weight:600;letter-spacing:-2px}.wx-voice em{font-style:normal;color:#555}
.wx-vtx{background:#fff;border-radius:5px;padding:6px 10px;font-size:14px;color:#333}
.wx-img{max-width:150px;max-height:200px;border-radius:5px;cursor:pointer}.wx-imgd{width:130px;height:160px;border-radius:5px;display:flex;align-items:flex-end;padding:8px;box-sizing:border-box}.wx-imgd em{font-style:normal;color:#fff;font-size:12px;text-shadow:0 1px 3px rgba(0,0,0,.4)}
.wx-stk b{font-size:64px;line-height:1}.wx-stk span{display:inline-block;max-width:150px;background:rgba(0,0,0,.05);border-radius:8px;padding:12px;font-size:13px;color:#666}
.wx-hb{width:220px;border-radius:6px;background:#fa9d3b;color:#fff;cursor:pointer;overflow:hidden}.wx-hb>div{display:flex;align-items:center;gap:10px;padding:12px}.wx-hb>div i{font-style:normal;font-size:30px}.wx-hb>div b{font-size:15px;font-weight:400;flex:1}.wx-hb>div small{font-size:12px;opacity:.85;display:block}.wx-hb>small{display:block;background:#fff;color:#999;font-size:11.5px;padding:3px 12px}.wx-hb.done{opacity:.65}.wx-hb.zz>div{flex-wrap:wrap}.wx-hb.zz>div i{width:34px;height:34px;border:1.5px solid #fff;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px}
.wx-loc,.wx-card,.wx-link{width:230px;background:#fff;border-radius:5px;overflow:hidden;cursor:pointer}body.dark-theme .wx-loc,body.dark-theme .wx-card,body.dark-theme .wx-link{background:#2c2c2c}.wx-loc b{display:block;padding:8px 10px 0;font-size:15px}.wx-loc small{display:block;padding:0 10px 6px;color:#999;font-size:12px}.wx-map{height:80px;background:linear-gradient(135deg,#d8e8d0,#c8dcef);display:flex;align-items:center;justify-content:center;font-size:26px}
.wx-card>div{display:flex;align-items:center;gap:10px;padding:12px}.wx-card b{font-size:16px;font-weight:400}.wx-card>small,.wx-link>small{display:block;border-top:.5px solid #eee;color:#999;font-size:11.5px;padding:4px 12px}
.wx-link>b{display:block;padding:10px 12px 4px;font-size:15px;font-weight:400;line-height:1.35}.wx-link>div{display:flex;gap:8px;padding:0 12px 10px}.wx-link p{flex:1;margin:0;font-size:12.5px;color:#999;max-height:4em;overflow:hidden}.wx-link span{width:46px;height:46px;flex-shrink:0;background:#eee center/cover;border-radius:3px;display:flex;align-items:center;justify-content:center;font-size:24px}
.wx-q{background:rgba(0,0,0,.05);color:#888;font-size:12.5px;border-radius:4px;padding:5px 8px;max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.wx-in{background:#f7f7f7;border-top:.5px solid #ddd;padding:8px 8px calc(8px + env(safe-area-inset-bottom,0px))}body.dark-theme .wx-in{background:#1e1e1e;border-color:#2a2a2a}.wx-inr{display:flex;align-items:center;gap:8px}.wx-inr>span{font-size:22px;cursor:pointer}.wx-inr input{flex:1;border:none;border-radius:5px;padding:9px 10px;font-size:16px;background:#fff;color:inherit;outline:none}body.dark-theme .wx-inr input{background:#2c2c2c}.wx-send{white-space:nowrap;flex-shrink:0;background:#07c160;color:#fff;border-radius:5px;padding:7px 12px;font-weight:400;font-size:14px;cursor:pointer}.wx-plusb{width:28px;height:28px;border:1.5px solid currentColor;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px!important}
.wx-qbar{font-size:12.5px;color:#888;background:rgba(0,0,0,.05);border-radius:4px;padding:5px 8px;margin-bottom:6px;display:flex;justify-content:space-between}.wx-qbar i{font-style:normal;cursor:pointer}
.wx-emo{display:flex;flex-wrap:wrap;gap:6px;padding:10px 4px 2px;max-height:180px;overflow-y:auto}.wx-emo span{font-size:24px;cursor:pointer;padding:2px 4px}.wx-emo span:last-child{font-size:13px;color:#576b95;align-self:center}
.wx-plus{display:grid;grid-template-columns:repeat(4,1fr);gap:16px 6px;padding:16px 6px 6px}.wx-plus span{display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer}.wx-plus i{font-style:normal;width:58px;height:58px;border-radius:14px;background:#fff;display:flex;align-items:center;justify-content:center;font-size:26px}body.dark-theme .wx-plus i{background:#2c2c2c}.wx-plus em{font-style:normal;font-size:12px;color:#888}
.wx-gm{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;background:#fff;padding:16px;margin-bottom:8px}body.dark-theme .wx-gm{background:#191919}.wx-gm span{display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer}.wx-gm i{font-style:normal;font-size:12px;color:#888;max-width:56px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.wx-gm b{width:50px;height:50px;border:1px dashed #bbb;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:300;color:#bbb}
.wx-cardp{display:flex;gap:16px;background:#fff;padding:26px 20px;margin-bottom:8px}body.dark-theme .wx-cardp{background:#191919}.wx-cardp b{font-size:21px;display:block;margin-bottom:4px}.wx-cardp small{display:block;color:#888;font-size:13.5px}.wx-cact>div{justify-content:center;color:#576b95}
.wx-lp{display:inline-flex;width:22px;height:22px;border-radius:50%;background:rgba(255,255,255,.18);align-items:center;justify-content:center;font-size:10px;margin-left:6px;cursor:pointer;vertical-align:middle}
.gys-root.gys-wechat .wx-callb{background:#2b2b2b!important}.wx-call{min-height:100%;display:flex;flex-direction:column;align-items:center;gap:10px;padding:70px 20px 40px;box-sizing:border-box;color:#fff;background:#2b2b2b center/cover}.wx-call.v{background-color:#000}.wx-call b{font-size:22px}.wx-call em{font-style:normal;opacity:.75}.wx-cl{flex:1;width:100%;max-width:360px;overflow-y:auto;margin-top:20px;display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-end}.wx-cl p{flex:none;height:auto;background:rgba(255,255,255,.12);border-radius:10px;padding:8px 12px;margin:6px 0;font-size:14.5px;max-width:85%}.wx-cl p.me{align-self:flex-end;margin-left:auto;background:rgba(7,193,96,.45)}.wx-hang{width:64px;height:64px;border-radius:50%;background:#fa5151;display:flex;align-items:center;justify-content:center;font-size:28px;cursor:pointer;transform:rotate(135deg)}
.wx-cin{display:flex;gap:8px;padding:8px 12px calc(8px + env(safe-area-inset-bottom,0px));background:#1e1e1e}.wx-cin input{flex:1;border:none;border-radius:5px;padding:9px 10px;background:#333;color:#fff;font-size:15px;outline:none}.wx-cin span{color:#07c160;align-self:center;cursor:pointer}
.gys-root.gys-wechat .wx-mob{background:#fff!important}body.dark-theme .gys-root.gys-wechat .wx-mob{background:#111!important}.wx-mocv{position:relative;height:300px;background:linear-gradient(135deg,#5b7bd6,#e39bb5) center/cover;margin-bottom:46px}.wx-mob-b,.wx-mob-c{position:absolute;top:12px;color:#fff;font-size:24px;cursor:pointer;text-shadow:0 1px 4px rgba(0,0,0,.4)}.wx-mob-b{left:14px;font-size:32px;top:4px}.wx-mob-c{right:16px}
.wx-mome{position:absolute;right:16px;bottom:-30px;display:flex;align-items:flex-end;gap:14px}.wx-mome b{color:#fff;font-size:18px;margin-bottom:38px;text-shadow:0 1px 4px rgba(0,0,0,.5)}.wx-mome .wx-av{border-radius:8px}
.wx-mosig{text-align:right;padding:0 16px;color:#999;font-size:13px;margin:-26px 0 16px}
.wx-mi{display:flex;gap:10px;padding:14px 16px;border-bottom:.5px solid #eee}body.dark-theme .wx-mi{border-color:#222}.wx-mi>div{flex:1;min-width:0}.wx-mi>div>b{color:#576b95;font-size:15.5px;font-weight:500;cursor:pointer}.wx-mi>div>p{margin:4px 0;font-size:15.5px;line-height:1.5}
.wx-moimg{display:grid;gap:4px;max-width:260px;margin:6px 0}.wx-moimg.n1{grid-template-columns:1fr;max-width:180px}.wx-moimg.n2{grid-template-columns:1fr 1fr}.wx-moimg.n3{grid-template-columns:1fr 1fr 1fr}.wx-moimg span{aspect-ratio:1;background:#eee center/cover;cursor:pointer;display:flex;align-items:flex-end;padding:4px;box-sizing:border-box}.wx-moimg span em{font-style:normal;font-size:10.5px;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.5)}
.wx-moloc{color:#576b95;font-size:12.5px}.wx-mot{display:flex;justify-content:space-between;align-items:center;margin-top:4px}.wx-mot small{color:#b2b2b2;font-size:12.5px}.wx-mot small a{color:#576b95;cursor:pointer}.wx-mot span{background:#f7f7f7;color:#576b95;border-radius:4px;padding:0 8px;font-weight:700;cursor:pointer;letter-spacing:1px}body.dark-theme .wx-mot span{background:#222}
.wx-mofb{background:#f7f7f7;border-radius:3px;margin-top:6px;padding:6px 8px;font-size:14px}body.dark-theme .wx-mofb{background:#1e1e1e}.wx-mofb .lk{color:#576b95;border-bottom:.5px solid #e5e5e5;padding-bottom:4px;margin-bottom:4px}.wx-mofb p{margin:2px 0;cursor:pointer}.wx-mofb b{color:#576b95;font-weight:500}
.wx-art{display:flex;gap:12px;background:#fff;padding:12px 16px;border-bottom:.5px solid #eee;cursor:pointer}body.dark-theme .wx-art{background:#191919;border-color:#222}.wx-art>div{flex:1;min-width:0}.wx-art small{color:#999;font-size:12px}.wx-art b{display:block;font-size:16px;margin:3px 0}.wx-art p{margin:0;font-size:13px;color:#888;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.wx-art>span{width:64px;height:64px;border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:26px;flex-shrink:0}
.gys-root.gys-wechat .wx-artb{background:#fff!important}body.dark-theme .gys-root.gys-wechat .wx-artb{background:#191919!important}.wx-artp{padding:20px 18px 40px}.wx-artp h2{font-size:22px;line-height:1.4;margin:0 0 8px}.wx-artp>small{color:#576b95;font-size:14px}.wx-artp p{font-size:17px;line-height:1.8;margin:14px 0;color:#333}body.dark-theme .wx-artp p{color:#ccc}.wx-artf{display:flex;gap:22px;color:#999;font-size:14px;margin-top:30px}.wx-artf span{cursor:pointer}.wx-artf span.on{color:#07c160}
`);
(async () => { await G.ready(); D = Object.assign(D, await ST.get('d', {}) || {}); ['th', 'status', 'remark', 'pat', 'last', 'cfg'].forEach(k => { if (!D[k] || typeof D[k] !== 'object' || Array.isArray(D[k])) D[k] = {}; }); ['my', 'favs', 'subs'].forEach(k => { if (!Array.isArray(D[k])) D[k] = []; }); D.cfg.keep = D.cfg.keep || 800; window.gyCuriosity?.register(APP, c => D.th['c:' + c.id]?.msgs); })();
window.gysWxState = () => D;
// 💬 互通（256）
try { G.chatReg(APP, { all: c => { const t = D.th['c:' + c.id]; return t ? G.promptRows(t,6,true).map(m => ({ at: m.at, t: lineOf(t, m, 'c:' + c.id) })) : []; }, lines: c => { const t = D.th['c:' + c.id]; return t ? t.msgs.filter(m => m.from !== 'sys').slice(-6).map(m => ({ at: m.at, t: lineOf(t, m, 'c:' + c.id).replace(/^你：/, '你（' + c.name + '）：') })) : []; }, lastMe: c => { const t = D.th['c:' + c.id]; const m = t && t.msgs.filter(x => x.from === 'me').slice(-1)[0]; return m ? m.at : 0; }, proactive: async c => { const a = typeof GY_AUTONOMY_ACTIONS !== 'undefined' && GY_AUTONOMY_ACTIONS.find(x => x.key === 'gys_wx_text'); return !!(a && await a.run(c)); } }); } catch (e) {}
// 🏃 微信运动（258）：TA 会去给你点赞；今天面板、小组件、记忆总览
X.action({ key: 'gys_wx_run_like', label: '在微信运动里给她点赞', hint: '看到她今天走了多少步', need: c => runOn() && mySteps() > 0 && !runDay().lkMe['c:' + c.id], run: async c => {
    const d = runDay(); d.lkMe['c:' + c.id] = Date.now(); saveD(); G.repaint(APP);
    const ms = mySteps(), ts = taSteps('c:' + c.id);
    G.notify(APP, c, `🏃 <b>${X.esc(nameOf('c:' + c.id))}</b> 赞了你`, X.v(`你今天 ${fmtN(ms)} 步`, `微信运动 · 你今天 ${fmtN(ms)} 步`, `TA 今天 ${fmtN(ts)} 步，你 ${fmtN(ms)} 步`), X.go('gysWechatOpenRun'));
    return { text: `在微信运动里给她点了个赞（她今天 ${ms} 步，你 ${ts} 步）`, selfNotified: true, jump: X.go('gysWechatOpenRun') };
} }, 'gysWxRun');
X.today(() => { if (!runOn() || !G.chars().length) return null; const L = runList(), me = L.findIndex(x => x.w === 'me'); const lk = Object.keys(runDay().lkMe); return { title: '🏃 微信运动', rows: [{ t: '我', x: `${fmtN(mySteps())} 步 · 第 ${me + 1} 名${lk.length ? ' · ' + lk.map(nameOf).join('、') + ' 赞了你' : ''}`, go: X.go('gysWechatOpenRun') }].concat(L.filter(x => x.w !== 'me' && x.w.startsWith('c:')).slice(0, 2).map(x => ({ t: nameOf(x.w), x: fmtN(x.n) + ' 步', go: X.go('gysWechatOpenRun') }))) }; }, 'gysWxRun');
X.widget('gysWxRunW', { n: '微信运动', sizes: ['s', 'm'], tap: () => window.gysWechatOpenRun(), r: () => { const L = runList(), me = L.findIndex(x => x.w === 'me'); return `<div style="padding:10px;font-size:12px;line-height:1.6"><b style="color:#07c160">🏃 微信运动</b><br><span style="font-size:20px;font-weight:600">${fmtN(mySteps())}</span> 步<br>第 ${me + 1} 名${L[0] && L[0].w !== 'me' ? ` · 冠军 ${esc(nameOf(L[0].w))}` : ' · 你是冠军'}</div>`; } }, 'gysWxRun');
X.mem({ k: 'gysWxRun', ico: '🏃', n: 'TA 的微信运动步数', d: '每天 TA 走了多少步（改了就是改步数，删了就恢复成自动的）', items: c => Object.keys(D.run || {}).sort((a, b) => D.run[b].at - D.run[a].at).map(k => ({ k, w: 'c:' + c.id })), text: o => `${o.k}：${taSteps(o.w, o.k)} 步${runDay(o.k).lkMe[o.w] ? '（给她点了赞）' : ''}`, edit: (o, v) => { const n = parseInt(String(v).replace(/^[^：]*：/, '').replace(/\D/g, ''), 10); if (!isNaN(n)) runDay(o.k).s[o.w] = Math.min(99999, n); }, del: (c, i) => { const ks = Object.keys(D.run || {}).sort((a, b) => D.run[b].at - D.run[a].at); const k = ks[i]; if (k) { delete runDay(k).s['c:' + c.id]; delete runDay(k).lkMe['c:' + c.id]; } }, meta: o => o.k, save: () => saveD() }, 'gysWxRun');
X.css('gys-wechat-run-css', `
.gys-root.gys-wechat .wx-runb{background:#ededed!important}body.dark-theme .gys-root.gys-wechat .wx-runb{background:#111!important}
.wx-runcv{position:relative;height:260px;background:linear-gradient(160deg,#5b8c6f,#2f5d46) center/cover;color:#fff;display:flex;align-items:flex-end;justify-content:space-between;padding:0 16px 14px;box-sizing:border-box;margin-bottom:36px}
.wx-runcv>div{font-size:15px;text-shadow:0 1px 3px rgba(0,0,0,.45);margin-bottom:-26px}.wx-runcv>.wx-av{margin-bottom:-30px;border:2px solid #fff}
.wx-runav{background:#07c160;color:#fff;font-size:26px;align-items:center;justify-content:center}
.wx-rmine{background:#fff;margin-bottom:8px}body.dark-theme .wx-rmine{background:#191919}.wx-rmine p{margin:0;padding:0 16px 10px 62px;color:#999;font-size:12px}
.wx-rlist{background:#fff;margin-bottom:8px}body.dark-theme .wx-rlist{background:#191919}
.wx-rr{display:flex;align-items:center;gap:10px;padding:10px 16px;border-bottom:.5px solid #eee}body.dark-theme .wx-rr{border-color:#222}
.wx-rr>em{width:22px;font-style:normal;color:#999;font-size:16px;text-align:center}.wx-rr>b{flex:1;font-weight:400;font-size:16px;cursor:pointer;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.wx-rr .n{font-size:22px;color:#191919;cursor:pointer;font-variant-numeric:tabular-nums}body.dark-theme .wx-rr .n{color:#ddd}.wx-rr .n.hi{color:#fa9d3b}
.wx-rr i{font-style:normal;display:flex;flex-direction:column;align-items:center;width:30px;color:#b2b2b2;font-size:19px;cursor:pointer;line-height:1}.wx-rr i.on{color:#fa5151}.wx-rr i small{font-size:11px;color:#999;margin-top:2px}
.wx-movis{color:#576b95;margin-left:4px;cursor:pointer}
`);

/* Confirmed WeChat presentation, backed entirely by the existing store/controllers. */
function wxIcon(k){const p={wallet:'<path d="M3 5h18v15H3zM3 5l16-3v3M21 10h-6a2.5 2.5 0 0 0 0 5h6m-5-2.5h.1"/>',location:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',red:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M5 7c4 6 10 6 14 0m-9 6h4m-2-2v6"/>',transfer:'<path d="M4 8h16l-5-5M20 16H4l5 5"/>',voice:'<path d="M7 8a6 6 0 0 1 0 8m5-11a10 10 0 0 1 0 14m5-17a14 14 0 0 1 0 20"/>',keyboard:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M7 16h10"/>',smile:'<circle cx="12" cy="12" r="10"/><path d="M7 14a5 5 0 0 0 10 0M8 8h.1m8 0h.1"/>',plus:'<circle cx="12" cy="12" r="10"/><path d="M6 12h12m-6-6v12"/>',heart:'<path d="M20 5c-3-3-7-1-8 2-1-3-5-5-8-2s-1 7 8 15c9-8 11-12 8-15Z"/>'};return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(p[k]||'')+'</svg>';}
function wxActionIcon(key){const icons={img:'camera',shot:'camera',vcall:'video',call:'mic',card:'person',fav:'star'};return icons[key]?G.ic(icons[key],24):wxIcon(({loc:'location',hb:'red',zz:'transfer',typedvoice:'keyboard'})[key]||'plus');}
function wxGrow(input){
    if(!input||(!G.framed()&&G.viewportWidth()>=900))return;
    input.style.height='40px';
    input.style.height=Math.min(100,Math.max(40,input.scrollHeight))+'px';
}
W.draft=(id,input)=>{WX_DRAFT[id]=input.value;const b=document.querySelector('#gys_wechat .wx-send');if(b)b.disabled=!input.value.trim();wxGrow(input)};
W.toggleVoice=id=>{WX_VOICE[id]=!WX_VOICE[id];PLUS=EMO=0;G.repaint(APP);if(!WX_VOICE[id])document.getElementById('wxIn')?.focus()};
W.hideText=(tid,mid)=>{const m=msgOf(thOf(tid),mid);if(m){m.showTx=false;saveD();G.repaint(APP)}};
W.moAct=id=>{WX_MO_MENU=WX_MO_MENU===id?'':id;G.repaint(APP)};
W.moLike=id=>{const m=momOf(id);if(!m)return;m.likes=m.likes.includes('me')?m.likes.filter(w=>w!=='me'):[...m.likes,'me'];momWrite(m);WX_MO_MENU='';G.repaint(APP)};
W.moStartComment=(id,to)=>{if(to==='me')to='';WX_COMMENT={id,to,text:''};WX_MO_MENU='';G.repaint(APP);document.getElementById('wxMomentComment')?.focus()};
function wxCommentFoot(){return WX_COMMENT?`<form class="wx-comment-foot" onsubmit="event.preventDefault();gysWx.moSendComment()"><input id="wxMomentComment" aria-label="朋友圈评论" value="${esc(WX_COMMENT.text||'')}" oninput="gysWx.moDraft(this.value)" placeholder="${WX_COMMENT.to?'回复 '+esc(nameOf(WX_COMMENT.to))+'：':'评论…'}" required><button type="submit">发送</button><button type="button" class="cancel" onclick="gysWx.moCancelComment()" aria-label="取消评论">×</button></form>`:'';}
W.moDraft=text=>{if(WX_COMMENT)WX_COMMENT.text=text};W.moCancelComment=()=>{WX_COMMENT=null;G.repaint(APP)};
W.moSendComment=()=>{const c=WX_COMMENT,text=document.getElementById('wxMomentComment')?.value.trim();if(!c||!text)return;WX_COMMENT=null;return W.moCmt(c.id,c.to,text)};
const wxNativePaint=G.paint;G.paint=function(key){if(key===APP){const input=document.getElementById('wxIn'),v=G.top(APP);if(input){const tid=input.dataset.wxThread||(v?.id?.startsWith('th_')?v.id.slice(3):null);if(tid)WX_DRAFT[tid]=input.value;}}const result=wxNativePaint.apply(this,arguments);if(key===APP)wxLayout();return result;};
const wxNativeTab=G.tab;G.tab=function(key,tab){if(key===APP)WX_TAB=tab;return wxNativeTab.apply(this,arguments)};
const wxNativeOpen=G.open;G.open=function(key,tab){if(key===APP&&tab)WX_TAB=tab;return wxNativeOpen.apply(this,arguments)};
// 指示条浮在内容上，出现和消失都不占用列表宽度。
function wxScrollHint(root) {
    if(root.wxClearHint){root.wxClearHint();return;}
    let timer, pane, thumb, x, y;
    function clear(){
        clearTimeout(timer);
        thumb?.remove();
        thumb=pane=null;
    }
    function position(){
        if(!thumb)return;
        const h=pane.clientHeight, total=pane.scrollHeight;
        if(!pane.isConnected||total<=h)return clear();
        const r=root.getBoundingClientRect(), b=pane.getBoundingClientRect();
        const scale=r.height/root.offsetHeight;
        if(!scale)return clear();
        const size=Math.min(h,Math.max(25,Math.round(h*h/total)));
        const fraction=Math.max(0,Math.min(1,pane.scrollTop/(total-h)));
        thumb.style.cssText=`height:${size}px;left:${(b.right-r.left)/scale-5}px;top:${(b.top-r.top)/scale+(h-size)*fraction}px`;
    }
    function consider(e){
        const el=e.target.closest('.gys-body,.wx-desktop-sidebar,.wx-emo,.wx-plus,textarea');
        if(!el||el.scrollHeight<=el.clientHeight)return clear();
        const edge=el.getBoundingClientRect().right-e.clientX;
        if(edge<0||edge>(e.pointerType==='touch'?22:14))return clear();
        if(pane===el&&(thumb||Math.hypot(x-e.clientX,y-e.clientY)<6))return;
        clear();
        pane=el;x=e.clientX;y=e.clientY;
        timer=setTimeout(()=>{
            if(!el.isConnected||!root.classList.contains('on'))return clear();
            thumb=document.createElement('i');
            thumb.className='wx-scroll-hint';
            thumb.setAttribute('aria-hidden','true');
            root.append(thumb);
            position();
        },1200);
    }
    root.wxClearHint=clear;
    root.addEventListener('pointermove',consider,{passive:true});
    root.addEventListener('pointerdown',consider,{passive:true});
    for(const event of ['pointerleave','pointerup','pointercancel'])root.addEventListener(event,clear);
    root.addEventListener('scroll',e=>{
        if(e.target===pane)thumb?position():clear();
    },{capture:true,passive:true});
}
function wxLayout(){const r=document.getElementById('gys_wechat');if(!r?.classList.contains('on'))return;r.classList.add('wx-redesign');wxScrollHint(r);const top=G.top(APP);r.classList.toggle('wx-has-view',!!top);r.classList.toggle('wx-in-call',top?.id==='call');if(CALL&&top?.id!=='call'){const active=CALL;queueMicrotask(()=>{if(CALL===active&&G.top(APP)?.id!=='call')W.hang()})}r.classList.toggle('wx-chat-view',!!top?.id?.startsWith('th_'));r.classList.toggle('wx-contact-view',!!top?.id?.startsWith('card_'));r.classList.toggle('wx-moments-view',top?.id==='moments');r.classList.toggle('wx-album-view',!!r.querySelector('.wx-personal'));if(G.viewportWidth()>=900&&!G.framed()){const side=document.createElement('aside');side.className='wx-desktop-sidebar';side.innerHTML=(WX_TAB==='contacts'?contactsTab:WX_TAB==='discover'?discoverTab:WX_TAB==='me'?meTab:chatsTab)();const search=side.querySelector('.wx-srch');if(search){const row=document.createElement('div');row.className='wx-desktop-search-row';search.before(row);row.append(search);const plus=document.createElement('button');plus.type='button';plus.textContent='＋';plus.setAttribute('aria-label','发起聊天');plus.onclick=W.plusMenu;row.append(plus);} const rail=document.createElement('nav');rail.className='wx-desktop-rail';rail.innerHTML=wav('me',36)+[['chats','chat','微信'],['contacts','people','通讯录'],['discover','compass','发现'],['me','person','我']].map(([key,ic,label])=>`<button aria-label="${label}" class="${WX_TAB===key?'active':''}" onclick="GYS.tab('wechat','${key}')">${G.ic(ic,24)}</button>`).join('')+`<button class="wx-rail-settings" aria-label="设置" onclick="gysWx.settings()">${G.ic('more',24)}</button><button aria-label="关闭微信" onclick="GYS.close('wechat')">${G.ic('back',22)}</button>`;r.prepend(rail,side);if(!top){const b=r.querySelector(':scope>.gys-body');if(b)b.innerHTML='<div class="wx-desktop-empty"><div>'+G.ic('chat',72)+'<p>选择一个联系人，开始聊天</p><button type="button" onclick="gysWx.plusMenu()">发起聊天</button></div></div>';}else if(!top.id?.startsWith('th_')&&top.id!=='moments'&&top.id!=='call'&&!top.id?.startsWith('card_')){const body=r.querySelector(':scope>.gys-body'),wrap=document.createElement('div');wrap.className='wx-desktop-document';while(body.firstChild)wrap.appendChild(body.firstChild);body.appendChild(wrap);}}
r.querySelectorAll('[data-wx-row]').forEach(el=>G.bindHold(el,()=>W.rowMenu(el.dataset.wxRow)));
r.classList.toggle('wx-me-view',!top&&WX_TAB==='me');wxMobileTabs(r,top);
const lines=r.querySelector('.wx-call .wx-cl');
if(lines)lines.scrollTop=lines.scrollHeight;
const t=top?.id?.startsWith('th_')?thOf(top.id.slice(3)):null;if(t){wxGrow(r.querySelector('#wxIn'));const hold=r.querySelector('[data-wx-hold]');if(hold){hold.onpointerdown=e=>{e.preventDefault();wxRecordStart(t,e.clientY)};hold.onkeydown=e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();wxRecordStart(t,0)}};hold.onkeyup=e=>{if(e.key===' '||e.key==='Enter')wxRecordEnd(false)}}}
}
// Keyboard height changes must not replace the active editor.
let lastChatWidth=window.innerWidth;
window.addEventListener('resize',()=>{
    if(window.innerWidth===lastChatWidth)return;
    lastChatWidth=window.innerWidth;
    if(G.isOpen(APP))G.repaint(APP)});
async function wxRecordStart(t,y){if(WX_RECORD)return;const rec=WX_RECORD={tid:t.id,y,at:Date.now(),cancel:false,ended:false,chunks:[],text:''};const layer=document.createElement('div');layer.id='wxRecordOverlay';layer.innerHTML='<div><div class="wx-record-wave">'+Array.from({length:11},(_,i)=>'<i style="--d:'+i+'"></i>').join('')+'</div><b>松开 发送</b><p>手指上滑，取消发送</p></div>';document.body.appendChild(layer);rec.timer=setTimeout(()=>wxRecordEnd(false),60000);try{if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw new Error('录音不可用');rec.stream=await navigator.mediaDevices.getUserMedia({audio:true});if(rec.ended){rec.stream.getTracks().forEach(x=>x.stop());return}rec.recorder=new MediaRecorder(rec.stream);rec.recorder.ondataavailable=e=>{if(e.data.size)rec.chunks.push(e.data)};rec.recorder.start();const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(SR){rec.speech=new SR();rec.speech.lang='zh-CN';rec.speech.continuous=true;rec.speech.onresult=e=>{rec.text=[...e.results].map(x=>x[0].transcript).join('')};rec.speech.onerror=()=>{};try{rec.speech.start()}catch(e){}}}catch(e){rec.fallback=true;}}
async function wxRecordEnd(cancel){const rec=WX_RECORD;if(!rec)return;WX_RECORD=null;clearTimeout(rec.timer);rec.ended=true;document.getElementById('wxRecordOverlay')?.remove();try{rec.speech?.stop()}catch(e){}let blob=null;if(rec.recorder?.state==='recording'){blob=await new Promise(resolve=>{rec.recorder.onstop=()=>resolve(new Blob(rec.chunks,{type:rec.recorder.mimeType||'audio/webm'}));rec.recorder.stop()})}rec.stream?.getTracks().forEach(x=>x.stop());if(cancel||rec.cancel)return;if(Date.now()-rec.at<450){X.toast('说话时间太短','');return}const t=thOf(rec.tid);if(!t)return;let tx=rec.text.trim();if(!tx){const value=await G.input(blob?'补充语音文字（用于角色理解及转文字）':'麦克风不可用，可输入文字生成语音','');if(!value)return;tx=X.plain(value)}let audio='';if(blob?.size)audio=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>resolve('');reader.readAsDataURL(blob)});addMsg(t,{from:'me',t:'voice',text:tx.slice(0,1000),sec:Math.max(1,Math.min(60,Math.round((Date.now()-rec.at)/1000))),audio});G.repaint(APP);afterSend(t);}
document.addEventListener('pointermove',e=>{if(!WX_RECORD)return;WX_RECORD.cancel=e.clientY<WX_RECORD.y-65;const el=document.getElementById('wxRecordOverlay');el?.classList.toggle('cancel',WX_RECORD.cancel);if(el)el.querySelector('b').textContent=WX_RECORD.cancel?'松开 取消':'松开 发送'});document.addEventListener('pointerup',()=>wxRecordEnd(false));document.addEventListener('pointercancel',()=>wxRecordEnd(true));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&WX_RECORD)wxRecordEnd(true)});

const wxNativeClose=G.close;G.close=function(key){if(key===APP){if(WX_RECORD)wxRecordEnd(true);document.querySelectorAll('#wxMomentEditor,#wxDesktopAsk,#wxDesktopOptions').forEach(d=>d.close())}return wxNativeClose.apply(this,arguments)};

/* Desktop secondary surfaces: keep original actions, use desktop forms. */
function wxDialog(id,title,content,cls=''){const prior=document.getElementById(id);if(prior){if(!prior.open)prior.showModal();return prior;}const d=document.createElement('dialog');d.id=id;d.className='wx-desktop-dialog '+cls;d.setAttribute('aria-label',title);d.innerHTML='<header><h2>'+esc(title)+'</h2><button type="button" class="wx-dialog-close" aria-label="关闭">×</button></header><div class="wx-dialog-content">'+content+'</div>';document.body.appendChild(d);d.querySelector('.wx-dialog-close').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();return d;}
function wxDesktopAsk(title,def,confirm){return new Promise(resolve=>{const parts=String(title).split('\n'),d=wxDialog('wxDesktopAsk',parts[0],'<form class="wx-desktop-ask">'+(parts.length>1?'<p>'+esc(parts.slice(1).join('\n'))+'</p>':'')+(!confirm?'<input aria-label="'+esc(parts[0])+'" name="value" value="'+esc(def||'')+'" autocomplete="off">':'')+'<footer><button type="button" data-cancel>取消</button><button type="submit" class="primary">确定</button></footer></form>');let result=confirm?false:null;d.querySelector('[data-cancel]').onclick=()=>d.close();d.querySelector('form').onsubmit=e=>{e.preventDefault();result=confirm?true:d.querySelector('input').value;d.close()};d.addEventListener('close',()=>resolve(result),{once:true});d.querySelector('input')?.focus();});}
const wxNativeInput=G.input,wxNativeConfirm=G.confirm,wxNativeSheet=G.sheet;
const wxDesktopActive=()=>G.viewportWidth()>=900&&G.isOpen(APP);
G.input=function(title,def){return wxDesktopActive()?wxDesktopAsk(title,def,false):wxNativeInput.apply(this,arguments)};
G.confirm=function(title){return wxDesktopActive()?wxDesktopAsk(title,'',true):wxNativeConfirm.apply(this,arguments)};
G.sheet=function(options,title){if(!wxDesktopActive())return wxNativeSheet.apply(this,arguments);return new Promise(resolve=>{const d=wxDialog('wxDesktopOptions',title||'请选择','<div class="wx-desktop-options">'+options.map((label,index)=>'<button type="button" data-option="'+index+'">'+esc(label)+'<span>›</span></button>').join('')+'</div>');let result=null;d.querySelectorAll('[data-option]').forEach(b=>b.onclick=()=>{result=Number(b.dataset.option);d.close()});d.addEventListener('close',()=>resolve(result),{once:true});});};
let WX_POST_DRAFT=null;
const wxMobilePost=W.post;
W.post=async()=>{if(!wxDesktopActive())return wxMobilePost();if(document.getElementById('wxMomentEditor'))return;const draft=WX_POST_DRAFT||(WX_POST_DRAFT={text:'',imgs:[],loc:'',mode:'all',who:[]});const d=wxDialog('wxMomentEditor','发表朋友圈','', 'wx-moment-editor');const people=G.chars().map(c=>'c:'+c.id).concat(G.npcs().map(n=>'n:'+n.id));
function render(){d.querySelector('.wx-dialog-content').innerHTML='<form id="wxMomentForm"><div class="wx-editor-identity">'+wav('me',40)+'<div><b>'+esc(G.meName())+'</b><small>分享这一刻的生活</small></div></div><textarea id="wxMomentText" aria-label="朋友圈正文" placeholder="这一刻的想法…" maxlength="500">'+esc(draft.text)+'</textarea><div class="wx-editor-count"><span id="wxMomentCount">'+draft.text.length+'</span> / 500</div><div class="wx-editor-images">'+draft.imgs.map((src,i)=>'<div><img src="'+esc(src)+'" alt="配图 '+(i+1)+'"><button type="button" data-remove="'+i+'" aria-label="移除配图 '+(i+1)+'">×</button></div>').join('')+(draft.imgs.length<9?'<button type="button" class="wx-editor-add" aria-label="添加图片">'+G.ic('plus',27)+'<small>添加图片</small></button>':'')+'</div><div class="wx-editor-fields"><label><span>所在位置</span><input id="wxMomentLocation" placeholder="不显示位置" value="'+esc(draft.loc)+'" maxlength="40"></label><label><span>谁可以看</span><select id="wxMomentVisibility">'+Object.entries(VIS_N).map(([k,n])=>'<option value="'+k+'" '+(draft.mode===k?'selected':'')+'>'+n+'</option>').join('')+'</select></label></div>'+(['only','except'].includes(draft.mode)?'<fieldset class="wx-editor-audience"><legend>'+ (draft.mode==='only'?'选择可见的朋友':'选择不可见的朋友')+'</legend>'+people.map(w=>'<label><input type="checkbox" value="'+esc(w)+'" '+(draft.who.includes(w)?'checked':'')+'>'+esc(nameOf(w))+'</label>').join('')+'</fieldset>':'')+'<footer class="wx-editor-footer"><small>关闭编辑框会保留本次草稿</small><button type="button" data-cancel>取消</button><button type="submit" class="primary" id="wxMomentPublish" '+(!draft.text.trim()&&!draft.imgs.length?'disabled':'')+'>发表</button></footer></form>';
const form=d.querySelector('form'),input=d.querySelector('#wxMomentText');input.oninput=()=>{draft.text=input.value;d.querySelector('#wxMomentCount').textContent=draft.text.length;d.querySelector('#wxMomentPublish').disabled=!draft.text.trim()&&!draft.imgs.length};d.querySelector('#wxMomentLocation').oninput=e=>draft.loc=e.target.value;d.querySelector('#wxMomentVisibility').onchange=e=>{draft.mode=e.target.value;render()};d.querySelectorAll('.wx-editor-audience input').forEach(c=>c.onchange=()=>{draft.who=[...d.querySelectorAll('.wx-editor-audience input:checked')].map(n=>n.value)});d.querySelector('[data-cancel]').onclick=()=>d.close();d.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{draft.imgs.splice(Number(b.dataset.remove),1);render()});const add=d.querySelector('.wx-editor-add');if(add)add.onclick=()=>G.pickImgs(9-draft.imgs.length,imgs=>{draft.imgs.push(...imgs.slice(0,9-draft.imgs.length));if(d.isConnected)render()});form.onsubmit=e=>{e.preventDefault();if(!draft.text.trim()&&!draft.imgs.length)return;d.querySelector('#wxMomentPublish').disabled=true;const vis={mode:draft.mode,who:['only','except'].includes(draft.mode)?draft.who.slice():[]};wxPublishMoment(draft.text,draft.imgs.slice(),draft.loc,vis);WX_POST_DRAFT=null;d.close();};}
render();d.querySelector('#wxMomentText').focus();};
