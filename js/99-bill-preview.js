// Local ledger for confirmed imports, verified receipts and opt-in payment reminders.
(() => {
    const money=cents=>'¥'+(cents/100).toFixed(2);
    // Infer locally. Do not pass merchant names or transaction IDs to the model.
    const categoriesByShop=[
        ['交通出行',/地铁|公交|铁路|12306|滴滴出行|打车|停车场|高速通行|共享单车/],
        ['医疗健康',/医院|药房|药店|诊所|体检中心/],
        ['生活缴费',/电力公司|国家电网|自来水|水务集团|燃气公司|话费充值/],
        ['日用百货',/超市|便利店|生鲜|菜市场|百货|杂货店/],
        ['餐饮美食',/美团外卖|饿了么|餐厅|饭店|小吃|早餐|粥铺|面馆|包子铺|奶茶|咖啡|烘焙|肯德基|麦当劳|蜜雪冰城|瑞幸/],
        ['文化教育',/书店|书城|培训学校/],
        ['休闲娱乐',/电影院|影城|游乐园|剧院/],
        ['购物',/京东商城|拼多多|淘宝网|天猫商城/]
    ];
    function classify(b){
        if(b.kind!=='支出'||!b.merchant||!['','未分类','其他','商户消费','扫二维码付款','二维码付款','购物与外卖'].includes(b.category))return b;
        const hit=categoriesByShop.find(([,rule])=>rule.test(b.merchant));
        return hit?{...b,category:hit[0]}:b;
    }
    function normalizedTime(value) {
        const m=/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(value);
        if(!m) return '';
        const [,year,month,day,hour,minute,second='00']=m;
        const date=new Date(Date.UTC(+year,+month-1,+day));
        if(date.getUTCFullYear()!==+year||date.getUTCMonth()+1!==+month||date.getUTCDate()!==+day||+hour>23||+minute>59||+second>59)return '';
        return year+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0')+' '+hour.padStart(2,'0')+':'+minute+':'+second;
    }
    function csv(text) {
        const rows = [];
        let row = [], field = '', quoted = false;
        for (let i = 0; i < text.length; i++) {
            const c = text[i];
            if (c === '"') {
                if (quoted && text[i+1] === '"') { field += '"'; i++; }
                else quoted = !quoted;
            } else if (!quoted && c === ',') { row.push(field.trim()); field = ''; }
            else if (!quoted && (c === '\n' || c === '\r')) {
                if (c === '\r' && text[i+1] === '\n') i++;
                row.push(field.trim()); rows.push(row); row=[]; field='';
            } else field += c;
        }
        if (quoted) throw Error('CSV 引号未闭合，请检查文件。');
        row.push(field.trim()); rows.push(row);
        return rows;
    }
    function preview(text) {
        const rows = csv(text);
        const start = rows.findIndex(r=>r.includes('交易时间') && r.includes('收/支') && r.includes('交易对方'));
        if (start < 0) throw Error('未找到个人对账 CSV 的交易明细表头。');
        const header = rows[start];
        const wechat = header.includes('当前状态') && header.includes('交易单号');
        const alipay = header.includes('交易状态') && header.includes('交易订单号');
        if (wechat === alipay) throw Error('无法确认账单平台。');
        const columns = ['交易时间','收/支','交易对方',wechat?'当前状态':'交易状态',wechat?'交易单号':'交易订单号'];
        const indexes = columns.map(k=>header.indexOf(k));
        const amount = header.findIndex(k=>/^金额(?:[（(]元[）)])?$/.test(k));
        if (amount < 0) throw Error('缺少金额列。');
        const accepted = new Map(), conflicts = new Set();
        let review = 0, duplicates = 0;
        for (const row of rows.slice(start+1)) {
            if (row.every(v=>!v)) continue;
            const [time,kind,merchant,state,rawId] = indexes.map(i=>row[i] || '');
            const id = rawId.replace(/^[`'](?=[A-Za-z0-9])/,'');
            const value = (row[amount] || '').replace(/^[¥￥]/,'');
            const timestamp=normalizedTime(time);
            const refund=['退款成功','退款到账'].includes(state) && kind==='收入';
            if (!timestamp || !id || !/^\d{1,9}(?:\.\d{1,2})?$/.test(value)
                || !['支出','收入'].includes(kind) || !(refund||['支付成功','交易成功','已收钱','收款成功'].includes(state))) { review++; continue; }
            const [whole,fraction=''] = value.split('.');
            const cents = Number(whole)*100 + Number(fraction.padEnd(2,'0'));
            if (!cents) { review++; continue; }
            const platform=wechat?'微信支付':'支付宝';
            const category=row[header.indexOf(wechat?'交易类型':'交易分类')] || '未分类';
            const item = classify({platform,id,time:timestamp,kind:refund?'退款':kind,merchant,cents,category});
            if (conflicts.has(id)) { review++; continue; }
            if (accepted.has(id)) {
                if (JSON.stringify(accepted.get(id)) === JSON.stringify(item)) duplicates++;
                else { accepted.delete(id); conflicts.add(id); review+=2; }
            } else accepted.set(id,item);
        }
        return {platform:wechat?'微信支付':'支付宝',items:[...accepted.values()],review,duplicates};
    }
    function ledger(items,annotation,allowed) {
        return new Promise((resolve,reject)=>{
            const open=indexedDB.open('gyRealLedger',1);
            open.onupgradeneeded=()=>open.result.createObjectStore('bills',{keyPath:['platform','id']});
            open.onerror=()=>reject(open.error);
            open.onsuccess=()=>{
                const db=open.result,tx=db.transaction('bills',items?'readwrite':'readonly'),store=tx.objectStore('bills');
                let result={added:0,duplicates:0,conflicts:0,newBills:[],settled:[]};
                tx.oncomplete=()=>{db.close();resolve(result)};
                tx.onabort=()=>{db.close();reject(tx.error||Error('本地事务中断'))};
                if(!items){const q=store.getAll();q.onsuccess=()=>{result=q.result};return}
                for(const item of items){
                    const q=store.get([item.platform,item.id]);
                    q.onsuccess=()=>{
                        if(allowed&&!allowed())return;
                        const old=q.result;
                        if(annotation){
                            if(old&&!old.annotation&&annotation.allowed()){store.put({...old,annotation:annotation.note});result.added++}
                        }
                        else if(!old){store.add(item);result.added++;result.newBills.push(item);result.settled.push(item)}
                        else if(item.receiptOrderId&&old.receiptOrderId&&item.receiptOrderId!==old.receiptOrderId)result.conflicts++;
                        else if((old.fromNotice||old.fromReceipt||item.fromNotice||item.fromReceipt)&&old.kind===item.kind&&old.cents===item.cents){
                            const priority=b=>b.fromNotice?0:b.fromReceipt?1:2;
                            if(priority(item)>priority(old)){
                                const merged={...old,...item,fromNotice:!!item.fromNotice,fromReceipt:!!item.fromReceipt};
                                if(!item.merchant)merged.merchant=old.merchant;
                                if(item.category==='未分类')merged.category=old.category;
                                store.put(classify(merged));
                            }
                            else if(old.fromNotice&&item.fromNotice&&old.merchant==='支付提醒'&&item.merchant!=='支付提醒')
                                store.put({...old,merchant:item.merchant,category:item.category});
                            else if(item.receiptOrderId&&!old.receiptOrderId)store.put({...old,receiptOrderId:item.receiptOrderId});
                            result.duplicates++;
                            result.settled.push(item);
                        }
                        else if(['time','kind','merchant','cents'].every(k=>old[k]===item[k])){result.duplicates++;result.settled.push(item)}
                        else result.conflicts++;
                    };
                }
            };
        });
    }
    // Called by the local order runtime only after it verifies the platform receipt against the order.
    window.gyRealLedgerRecordReceipt=async function(receipt){
        const {platform,transactionId,paidAt,cents,merchant,receiptOrderId}=receipt;
        if(!['微信支付','支付宝'].includes(platform)||typeof transactionId!=='string'||!/^[A-Za-z0-9_-]{6,100}$/.test(transactionId)
            ||typeof receiptOrderId!=='string'||!/^[A-Za-z0-9_-]{5,100}$/.test(receiptOrderId)
            ||!Number.isSafeInteger(cents)||cents<=0||!Number.isSafeInteger(paidAt)||paidAt<=0||paidAt>Date.now())throw Error('付款回执缺少必要字段');
        const date=new Date(paidAt);
        const time=new Date(paidAt-date.getTimezoneOffset()*60000).toISOString().slice(0,19).replace('T',' ');
        const result=await ledger([classify({platform,id:transactionId,time,kind:'支出',cents,merchant:String(merchant||'').slice(0,80),
            category:'购物与外卖',fromReceipt:true,receiptOrderId})]);
        if(result.conflicts)return 'conflict';
        window.dispatchEvent(new Event('gy-real-ledger-change'));
        return 'recorded';
    };
    function node(tag,text){const e=document.createElement(tag);e.textContent=text;return e}
    function mount() {
        const host = document.querySelector('.main-content');
        if (!host || document.getElementById('gyBillPreview')) return;
        const view = document.createElement('div');
        view.id = 'view-real-ledger';
        view.style.display = 'none';
        const header = node('header', '');
        header.className = 'header-title';
        const back = node('button', '‹ 小功能');
        back.type = 'button';
        back.className = 'btn-secondary';
        back.onclick = () => {
            if (viewHistory[viewHistory.length - 2] === 'miniHub') goBackToPreviousView();
            else switchMainView('miniHub');
        };
        header.append(back, node('span', '现实账本'));
        const panel = document.createElement('details');
        panel.id='gyBillPreview';
        panel.innerHTML=`<summary>账本内容</summary>
            <section class="gy-ledger-report" aria-label="收支报表">
                <div class="gy-ledger-toolbar">
                    <select data-period aria-label="报表周期"><option value="day">日结</option><option value="month" selected>月结</option><option value="year">年结</option></select>
                    <div class="gy-ledger-period"><button data-prev aria-label="上一期">‹</button><input type="date" data-date aria-label="报表日期"><button data-next aria-label="下一期">›</button></div>
                </div>
                <div class="gy-ledger-balance">
                    <div class="gy-ledger-balance-top"><span>本期结余</span><span data-heading></span></div>
                    <div data-summary></div><p data-compare></p>
                </div>
                <div class="gy-ledger-toolbar gy-ledger-filter">
                    <h3>收支明细</h3>
                    <select data-platform aria-label="支付平台"><option value="">全部平台</option><option>微信支付</option><option>支付宝</option></select>
                    <select data-category aria-label="交易分类"></select>
                </div>
                <div data-breakdown></div><div data-rows></div>
            </section>
            <details class="gy-ledger-option"><summary>导入账单</summary>
                <p>选择微信支付或支付宝的个人对账 CSV，勾选后保存。</p>
                <input type="file" accept=".csv,text/csv" aria-label="选择个人对账 CSV"><p role="status"></p><ol></ol>
                <div class="gy-ledger-actions"><button data-save hidden>确认所选入账</button><button data-clear hidden>清除待处理</button></div>
            </details>
            <details class="gy-ledger-option" data-mobile hidden><summary>安卓支付提醒</summary>
                <label class="gy-ledger-switch"><span>识别微信支付和支付宝提醒</span><input type="checkbox" data-listen></label>
                <label class="gy-ledger-switch"><span>自动入账</span><input type="checkbox" data-auto-post></label>
                <p>商家名仅用于本地展示和分类。开启后，谷雨在前台或重新打开时自动保存单号、金额和收支类型齐全的提醒。缺少单号可从支付详情复制补录，同一平台按交易单号去重。</p>
                <small data-mobile-status role="status"></small>
                <div class="gy-ledger-actions"><button data-permission>通知读取设置</button><button data-check>核对待处理提醒</button></div>
                <div data-notices aria-label="待核对的支付提醒"></div>
            </details>
            <details class="gy-ledger-option"><summary>角色点评</summary>
                <label class="gy-ledger-switch"><span>入账时附上角色点评</span><input type="checkbox" data-auto></label>
                <label>执笔角色 <select data-writer></select></label>
                <p>开启后，每笔新账调用一次主 API，发送角色人设、收支类型、金额和分类。</p>
                <small data-note-status aria-live="polite"></small>
            </details>
            <dialog data-ticket aria-label="记账小票"><small>谷雨账房 · 记账小票</small><h3></h3><dl></dl><button>关闭小票</button></dialog>`;
        view.append(header, panel);
        host.appendChild(view);
        registerMiniFeature({
            id: 'real-ledger', icon: '🧾', title: '现实账本', desc: '支付提醒、个人账单和日/月/年结',
            onOpen: () => switchMainView('realLedger')
        });
        const get=k=>panel.querySelector('[data-'+k+']');
        const input=panel.querySelector('input[type=file]'), status=panel.querySelector('p[role]'), list=panel.querySelector('ol');
        let generation=0, records=[], pending=[];
        const prefKey='gyRealLedgerCommentV1';
        let prefVersion=0;
        function preferences(){
            try{return JSON.parse(localStorage.getItem(prefKey))||{}}catch{return {}}
        }
        function loadWriter(){
            const p=preferences(),roles=typeof myCharacters==='undefined'?[]:myCharacters;
            get('writer').replaceChildren(new Option('选择角色',''),...roles.map(c=>new Option(c.name,String(c.id))));
            get('writer').value=p.role||'';
            get('auto').disabled=!get('writer').value;
            get('auto').checked=!get('auto').disabled&&p.enabled===true;
        }
        function saveWriter(){
            prefVersion++;
            try{localStorage.setItem(prefKey,JSON.stringify({role:get('writer').value,enabled:get('auto').checked}))}
            catch{get('auto').checked=false;get('note-status').textContent='无法保存设置，已关闭点评。'}
        }
        get('writer').onchange=()=>{get('auto').checked=false;get('auto').disabled=!get('writer').value;saveWriter()};
        get('auto').onchange=saveWriter;
        window.addEventListener('storage',e=>{if(e.key===prefKey||e.key===null){prefVersion++;loadWriter()}});
        async function makeNote(api,role,bill){
            const messages=[
                {role:'system',content:'按给定角色的口吻为一笔真实账目写一句简短中文批注。只输出批注，避免猜测商品、商户或消费原因。'},
                {role:'user',content:JSON.stringify({角色:role.name,人设:String(role.persona||'').slice(0,2000),类型:bill.kind,金额:money(bill.cents),分类:bill.category.slice(0,80)})}
            ];
            const response=await callChatCompletionAPI(api,messages,0);
            const content=response?.choices?.[0]?.message?.content;
            if(typeof content!=='string'||!content.trim())throw Error('未收到点评文字');
            return {roleId:String(role.id),name:role.name,text:content.trim().slice(0,500)};
        }
        async function annotate(bills,role,version){
            const allowed=()=>version===prefVersion&&preferences().enabled===true&&preferences().role===String(role.id)
                &&myCharacters.includes(role);
            let written=0;
            try{
                const api=getApiMain();
                if(!api?.key)throw Error('未配置主 API');
                for(const bill of bills){
                    if(!allowed())break;
                    const note=await makeNote(api,role,bill);
                    if(!allowed())break;
                    const saved=await ledger([bill],{note,allowed});written+=saved.added;
                }
                get('note-status').textContent='已保存 '+written+' / '+bills.length+' 条点评。';
            }catch{get('note-status').textContent='账目已保存；点评中断，已完成 '+written+' 条。请检查主 API 设置。'}
        }
        function noticeBill(row){
            const fields=row.split('|');
            const [platform,kind,value,stamp,id,shop='']=fields;
            const cents=Number(value),date=new Date(Number(stamp));
            if(![5,6].includes(fields.length)||shop.length>48||/[<>\x00-\x1f]/.test(shop)||!['微信支付','支付宝'].includes(platform)||!['支出','收入','退款'].includes(kind)
                ||!Number.isSafeInteger(cents)||cents<=0||!Number.isFinite(date.getTime())||Number(stamp)<=0
                ||(id&&!/^[A-Za-z0-9_-]{6,80}$/.test(id)))return null;
            const time=new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,19).replace('T',' ');
            return classify({platform,kind,cents,id,time,category:'未分类',merchant:shop.trim()||'支付提醒',fromNotice:true});
        }
        function connectMobile(){
            if(!window.plus?.android || !get('mobile').hidden)return;
            try{
                const android=plus.android,ctx=android.runtimeMainActivity();
                const bridge=android.importClass('com.guyu.guard.BillReminder'),guard=android.importClass('com.guyu.guard.Guard');
                if(typeof bridge?.enabled!=='function')return;
                const hint=get('mobile-status'),check=get('check');
                const autoPostKey='gyRealLedgerAutoPostV1';
                const autoPost=get('auto-post');
                let busy=false,lastQueue=null;
                const queue=get('notices');
                function renderQueue(rows){
                    const key=JSON.stringify(rows);
                    if(lastQueue===key)return;
                    lastQueue=key;
                    const seen=new Map(),conflicts=new Set();
                    const entries=rows.map(row=>({row,bill:noticeBill(row)}));
                    for(const {bill} of entries){
                        if(!bill?.id)continue;
                        const k=bill.platform+'|'+bill.id,amount=bill.kind+bill.cents;
                        if(seen.has(k)&&seen.get(k)!==amount)conflicts.add(k);
                        seen.set(k,amount);
                    }
                    queue.replaceChildren();
                    for(const {row,bill} of entries){
                        const card=node('div',''),info=node('div','');
                        const conflict=bill?.id&&conflicts.has(bill.platform+'|'+bill.id);
                        const label=!bill?'格式异常':!bill.id?'缺少单号':conflict?'同单号金额或方向冲突':'尾号 '+bill.id.slice(-4);
                        info.append(node('strong',bill?bill.platform+' · '+bill.kind+' '+money(bill.cents):'无法识别的提醒'),
                            node('small',(bill?bill.time+' · ':'')+label));
                        if(bill&&bill.merchant!=='支付提醒')info.append(node('small',bill.merchant+' · '+bill.category));
                        const actions=node('div','');
                        function button(text,handler){
                            const b=node('button',text);b.type='button';b.onclick=handler;actions.append(b);
                        }
                        if(bill&&!bill.id)button('补单号',()=>inspect(row,true));
                        button('核对',()=>inspect(row));
                        card.append(info,actions);queue.append(card);
                    }
                }
                const enabled=()=>autoPost.checked&&localStorage.getItem(autoPostKey)==='1'&&bridge.enabled(ctx);
                autoPost.checked=localStorage.getItem(autoPostKey)==='1';
                function sync(){
                    const on=bridge.enabled(ctx);
                    get('listen').checked=on;
                    autoPost.disabled=!on;
                    const rows=String(bridge.pending(ctx)||'').split('\n').filter(Boolean);
                    hint.textContent=on?(guard.notifyOn()?'待核对 '+rows.length+' 条':'请在系统设置中授权谷雨读取通知'):'已关闭';
                    renderQueue(rows);
                    check.disabled=!on||!rows.length;return rows;
                }
                async function inspect(target,supplement=false){
                    if(busy)return;
                    const rows=sync(),row=target||rows[0];
                    if(!row||!rows.includes(row))return;
                    busy=true;
                    try{
                        const bill=noticeBill(row);
                        if(!bill){
                            const drop=await new Promise(resolve=>plus.nativeUI.confirm('无法识别此提醒。忽略后不会写入账本。',e=>resolve(e.index===1),'异常提醒',['保留','忽略']));
                            if(drop&&bridge.enabled(ctx)){bridge.dismiss(ctx,row);sync()}
                            return;
                        }
                        if(supplement&&!bill.id){
                            const value=await new Promise(resolve=>plus.nativeUI.prompt(
                                bill.platform+' · '+bill.kind+' '+money(bill.cents)+'\n'+bill.time+'\n请粘贴支付详情中的交易单号，不要填写商户订单号。',
                                e=>resolve(e.index===0?String(e.value||'').trim():null),'补录交易单号','交易单号',['下一步','取消']));
                            if(value===null)return;
                            if(!/^[A-Za-z0-9_-]{6,80}$/.test(value)){hint.textContent='单号应为 6 至 80 位字母、数字、下划线或短横线，提醒已保留。';return}
                            bill.id=value;
                        }
                        const {platform,kind,id,time}=bill;
                        const version=prefVersion,setting=preferences();
                        const role=setting.enabled&&myCharacters.find(c=>String(c.id)===setting.role);
                        const permitted=()=>prefVersion===version&&preferences().enabled===true&&preferences().role===setting.role&&myCharacters.includes(role);
                        const existing=id&&(await ledger()).find(b=>b.platform===platform&&b.id===id);
                        const conflict=id&&[existing,...rows.map(noticeBill)].some(b=>b&&b.id===id&&b.platform===platform&&(b.cents!==bill.cents||b.kind!==kind));
                        if(id&&!conflict&&!existing&&role&&permitted()&&getApiMain()?.key){
                            try{bill.annotation=await makeNote(getApiMain(),role,bill)}catch{}
                            if(!permitted())delete bill.annotation;
                        }
                        if(!bridge.enabled(ctx)||!String(bridge.pending(ctx)).split('\n').includes(row))return;
                        const text=platform+' · '+kind+' '+money(bill.cents)+'\n'+time+
                            (bill.merchant!=='支付提醒'?'\n'+bill.merchant+' · '+bill.category:'')+
                            (id?'\n交易单号 '+id:'\n提醒缺少交易单号，可在待核对列表中补单号或导入账单。')+
                            (conflict?'\n同单号金额或方向冲突，请先核对原账单。':existing?'\n已有同单号记录，核对后仅清除提醒。':'')+
                            (bill.annotation?'\n\n'+bill.annotation.name+'：'+bill.annotation.text:'');
                        const action=await new Promise(resolve=>plus.nativeUI.confirm(text,e=>resolve(e.index),'谷雨 · 核对支付提醒',id&&!conflict?['稍后',existing?'已核对':'记入账本','忽略']:['稍后','忽略']));
                        if(!bridge.enabled(ctx)||!String(bridge.pending(ctx)).split('\n').includes(row))return;
                        if(id&&!conflict&&action===1){
                            if(sync().map(noticeBill).some(b=>b&&b.id===id&&b.platform===platform&&(b.cents!==bill.cents||b.kind!==kind))){
                                hint.textContent='新增同单号冲突，提醒已保留。';return
                            }
                            if(bill.annotation&&!permitted())delete bill.annotation;
                            const tally=await ledger([bill]);
                            if(tally.conflicts){hint.textContent='同单号已有不同金额或方向，提醒已保留，请核对账单。';return}
                            bridge.dismiss(ctx,row);sync();hint.textContent=tally.added?'已记入账本':'已在账本中';get('date').value=time.slice(0,10);await refresh();
                        }else if(action===(id&&!conflict?2:1)){bridge.dismiss(ctx,row);sync()}
                    }catch{hint.textContent='核对中断，请检查账本和待处理提醒。'}finally{busy=false}
                }
                async function autoRecord(){
                    if(busy)return;
                    busy=true;
                    try{
                        const waiting=sync();
                        if(!enabled())return;
                        const groups=new Map();
                        for(const row of waiting){
                            const bill=noticeBill(row);
                            if(!bill?.id)continue;
                            const key=bill.platform+'|'+bill.id;
                            if(!groups.has(key))groups.set(key,{bill,rows:[],conflict:false});
                            const group=groups.get(key);
                            group.rows.push(row);
                            if(group.bill.kind!==bill.kind||group.bill.cents!==bill.cents)group.conflict=true;
                            if(group.bill.merchant==='支付提醒'&&bill.merchant!=='支付提醒')group.bill=bill;
                        }
                        const candidates=new Map([...groups.values()].filter(group=>!group.conflict).map(group=>[group.bill,group.rows]));
                        if(!candidates.size)return;
                        const tally=await ledger([...candidates.keys()],null,enabled);
                        // Acknowledge only after the IndexedDB transaction commits.
                        for(const bill of tally.settled)for(const row of candidates.get(bill))bridge.dismiss(ctx,row);
                        const remaining=sync().length;
                        if(tally.added){
                            hint.textContent='已自动入账 '+tally.added+' 笔，待核对 '+remaining+' 条';
                            await refresh();
                            const setting=preferences();
                            const role=setting.enabled&&myCharacters.find(c=>String(c.id)===setting.role);
                            if(role)void annotate(tally.newBills,role,prefVersion).then(refresh).catch(()=>{});
                        }
                    }catch{hint.textContent='自动入账暂停；待处理提醒已保留，请核对账本。'}finally{busy=false}
                }
                autoPost.onchange=()=>{
                    try{localStorage.setItem(autoPostKey,autoPost.checked?'1':'0')}
                    catch{autoPost.checked=false;hint.textContent='无法保存自动入账设置。';return}
                    if(autoPost.checked)void autoRecord();
                };
                get('listen').onchange=()=>{
                    const on=get('listen').checked;
                    if(!on && bridge.pending(ctx) && !window.confirm('关闭识别将清空待核对提醒，已入账记录不受影响。确定关闭？')){sync();return}
                    bridge.enable(ctx,on);sync();void autoRecord()
                };
                get('permission').onclick=()=>guard.openSettings(ctx,'notify');
                check.onclick=()=>inspect();get('mobile').hidden=false;sync();
                async function activated(){
                    sync();
                    const launched=bridge.takeLaunch(ctx);
                    if(launched){switchMainView('realLedger');loadWriter()}
                    await autoRecord();
                    if(launched){get('mobile').open=true;get('mobile').scrollIntoView({block:'nearest'})}
                }
                document.addEventListener('resume',activated);
                document.addEventListener('newintent',activated);
                panel.addEventListener('toggle',()=>{if(panel.open){sync();void autoRecord()}});
                document.addEventListener('visibilitychange',()=>{if(!document.hidden)void autoRecord()});
                setInterval(()=>{if(!document.hidden)void autoRecord()},12000);
                activated();
            }catch{}
        }
        document.addEventListener('plusready',connectMobile);
        const today=new Date();
        get('date').value=new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,10);
        const ticket=get('ticket');
        ticket.querySelector('button').onclick=()=>ticket.close();
        function showTicket(b){
            ticket.querySelector('h3').textContent=b.merchant||'交易详情';
            const dl=ticket.querySelector('dl');dl.replaceChildren();
            for(const [k,v] of [['交易时间',b.time],['平台',b.platform],['交易单号',b.id],['分类',b.category],[b.kind+'合计',money(b.cents)]])
                dl.append(node('dt',k),node('dd',v));
            if(b.annotation)dl.append(node('dt',b.annotation.name+'的点评'),node('dd',b.annotation.text));
            const setting=preferences();
            const writer=setting.enabled&&myCharacters.find(c=>String(c.id)===setting.role);
            if(!b.annotation&&writer){
                const retry=node('button','请'+writer.name+'补写点评');
                retry.type='button';
                const cell=node('dd','');
                cell.append(retry);dl.append(node('dt','角色点评'),cell);
                retry.onclick=async()=>{
                    retry.disabled=true;
                    retry.textContent='正在写点评…';
                    try{
                        const stored=(await ledger()).find(r=>r.id===b.id&&r.platform===b.platform);
                        if(!stored?.annotation)await annotate([b],writer,prefVersion);
                        const saved=(await ledger()).find(r=>r.id===b.id&&r.platform===b.platform);
                        if(saved?.annotation){
                            cell.textContent=saved.annotation.name+'：'+saved.annotation.text;
                            await refresh();
                        }else retry.textContent='未生成，点此重试';
                    }catch{retry.textContent='暂时无法补写，点此重试'}
                    finally{retry.disabled=false}
                };
            }
            ticket.showModal();
        }
        function shifted(step){
            const date=new Date(get('date').value+'T12:00:00Z'),unit=get('period').value;
            if(unit==='day')date.setUTCDate(date.getUTCDate()+step);
            if(unit==='month'){date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+step)}
            if(unit==='year'){date.setUTCMonth(0,1);date.setUTCFullYear(date.getUTCFullYear()+step)}
            return date.toISOString().slice(0,10);
        }
        function report(){
            if(!get('date').value)return;
            const size={day:10,month:7,year:4}[get('period').value],key=get('date').value.slice(0,size);
            const filtered=records.filter(b=>(!get('platform').value||b.platform===get('platform').value)&&(!get('category').value||b.category===get('category').value));
            const rows=filtered.filter(b=>b.time.startsWith(key)).sort((a,b)=>b.time.localeCompare(a.time));
            const prior=filtered.filter(b=>b.time.startsWith(shifted(-1).slice(0,size)));
            const sum=(rows,k)=>rows.reduce((v,b)=>v+(b.kind===k?b.cents:0),0);
            const expense=sum(rows,'支出'),income=sum(rows,'收入'),refund=sum(rows,'退款');
            get('heading').textContent=key+' · '+rows.length+' 笔已入账';
            const net=node('strong',money(income+refund-expense));
            net.className='gy-ledger-net';
            const totals=node('div','');
            totals.className='gy-ledger-totals';
            for(const [label,amount] of [['支出',expense],['收入',income],['退款',refund]]){
                const cell=node('div','');
                cell.append(node('span',label+' '),node('strong',money(amount)));
                totals.append(cell);
            }
            get('summary').replaceChildren(net,totals);
            const delta=expense-sum(prior,'支出');
            get('compare').textContent=prior.length?'较上期支出'+(delta===0?'持平':(delta>0?'增加 ':'减少 ')+money(Math.abs(delta))):'上期无匹配记录';
            const cats=new Map();
            for(const b of rows)if(b.kind==='支出')cats.set(b.category,(cats.get(b.category)||0)+b.cents);
            get('breakdown').replaceChildren(...[...cats].sort((a,b)=>b[1]-a[1]).map(([k,v])=>node('p',k+' · '+money(v)+'（'+Math.round(100*v/expense)+'%）')));
            get('rows').replaceChildren(...rows.map(b=>{
                const button=node('button',''),title=node('span','');
                title.append(node('strong',b.merchant||b.kind),node('small',b.time.slice(5,16)+' · '+b.platform+' · '+b.category));
                const amount=node('span',(b.kind==='支出'?'−':'+')+money(b.cents)+' ›');
                amount.dataset.kind=b.kind;
                button.append(title,amount);
                button.onclick=()=>showTicket(b);
                return button;
            }));
        }
        async function refresh(){
            const data=await ledger();
            if(!panel.open)return;
            records=data.map(classify);
            const category=get('category').value,categories=[...new Set(records.map(b=>b.category))].sort();
            get('category').replaceChildren(new Option('全部分类',''),...categories.map(v=>new Option(v,v)));
            if(categories.includes(category))get('category').value=category;
            report();
        }
        window.addEventListener('gy-real-ledger-change',()=>{if(panel.open)void refresh().catch(()=>{})});
        for(const k of ['period','date','platform','category'])get(k).onchange=report;
        for(const [k,i] of [['prev',-1],['next',1]])get(k).onclick=()=>{if(get('date').value){get('date').value=shifted(i);report()}};
        function clear(){generation++;pending=[];input.value='';list.replaceChildren();status.textContent='';get('save').hidden=get('clear').hidden=true}
        get('clear').onclick=clear;
        get('save').onclick=async()=>{
            const boxes=Array.from(list.querySelectorAll('input:checked'));
            const selected=boxes.map(box=>pending[Number(box.value)]);
            if(!selected.length){status.textContent='请先勾选要保存的账单。';return}
            const ticket=generation;
            const role=get('auto').checked&&myCharacters.find(c=>String(c.id)===get('writer').value);
            const version=prefVersion;
            get('note-status').textContent='';
            get('save').disabled=true;
            try{
                const tally=await ledger(selected);
                if(ticket===generation){
                    boxes.forEach(box=>{box.disabled=true;box.checked=false});
                    status.textContent='已入账 '+tally.added+' 笔，重复 '+tally.duplicates+' 笔，同单号冲突 '+tally.conflicts+' 笔。';
                    get('date').value=selected.reduce((v,b)=>v>b.time?v:b.time,'').slice(0,10);
                }
                await refresh();
                if(role&&tally.newBills.length){
                    get('note-status').textContent='账目已保存，正在生成点评…';
                    await annotate(tally.newBills,role,version);
                    await refresh();
                }
            }catch(e){status.textContent='本地账本读取或写入失败，请重新打开核对。'}finally{get('save').disabled=false}
        };
        panel.ontoggle=()=>{if(panel.open){loadWriter();refresh().catch(()=>status.textContent='本地账本无法读取。')}else{clear();records=[];get('rows').replaceChildren()}};
        input.onchange=async()=>{
            const ticket=++generation,file=input.files[0];
            pending=[];get('save').hidden=get('clear').hidden=true;list.replaceChildren();status.textContent='';
            if (!file) return;
            try {
                if(file.size>5*1024*1024) throw Error('文件超过 5 MB，请缩小导出时间范围。');
                const bytes=await file.arrayBuffer();
                if(ticket!==generation || !panel.open) return;
                let text;
                try {text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
                catch {text=new TextDecoder('gb18030').decode(bytes);}
                const result=preview(text);
                pending=result.items;get('save').hidden=!pending.length;get('clear').hidden=false;
                status.textContent=result.platform+' · 可识别 '+result.items.length+' 笔，待核对 '+result.review+' 行，重复 '+result.duplicates+' 行。';
                for(const [i,item] of pending.entries()){
                    const li=document.createElement('li');
                    const box=node('input','');box.type='checkbox';box.value=String(i);
                    const label=node('label','');label.append(box,item.time+'　'+item.kind+' '+money(item.cents)+'　'+item.merchant);li.append(label);
                    list.append(li);
                }
            } catch(e){if(ticket===generation)status.textContent=e.message;}
        };
        connectMobile();
    }
    if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',mount,{once:true}); else mount();
})();
