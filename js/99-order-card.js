// Local order cards contain no payment URLs or platform credentials.
(() => {
    'use strict';
    if (window.gyOrderCard) return;
    const adapters = new Map(), cache = new Map(), inFlight = new Set(), requestedReturns = new Set();
    const cashierPlatform = '美团外卖 · 收银台';
    const canPay = order => order.quote || (order.cashierOnly && order.platform === cashierPlatform);
    const labels = {submitting:'正在创建', pending:'待付款', paid:'已付款', expired:'已过期', unknown:'结果待核实', cancelled:'已取消'};
    const finalStates = new Set(['paid','expired','cancelled']);
    const safeId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{5,100}$/.test(value);
    const esc = value => String(value ?? '').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    const validAmount = cents => Number.isSafeInteger(cents) && cents > 0 && cents < 1e10;
    let database;
    function openDB(){
        if(!database)database=new Promise((resolve,reject)=>{
            const request=indexedDB.open('gyChatOrders',1);
            request.onupgradeneeded=()=>request.result.createObjectStore('orders',{keyPath:'id'});
            request.onsuccess=()=>resolve(request.result);
            request.onerror=()=>{database=null;reject(request.error)};
        });
        return database;
    }
    async function store(action,value){
        const db=await openDB();
        return new Promise((resolve,reject)=>{
            const tx=db.transaction('orders',action==='get'?'readonly':'readwrite');
            const orders=tx.objectStore('orders');
            let request, persisted=value;
            if(action==='update'||action==='takeReturn'){
                request=orders.get(value.id);
                request.onsuccess=()=>{
                    const previous=request.result;
                    if(action==='takeReturn'){
                        persisted=null;
                        if(previous?.awaitingReturn&&!finalStates.has(previous.state)){
                            persisted={...previous,awaitingReturn:false};
                            orders.put(persisted);
                        }
                        return;
                    }
                    if(previous?.state==='paid'&&value.state==='paid'&&previous.orderId===value.orderId){
                        persisted={...previous,receipt:previous.receipt||value.receipt,
                            ledgerState:previous.ledgerState==='recorded'?'recorded':value.ledgerState||previous.ledgerState};
                        orders.put(persisted);
                    }else if(previous&&(finalStates.has(previous.state)||(previous.orderId&&value.orderId!==previous.orderId)))persisted=previous;
                    else orders.put(value);
                };
            }else if(action==='importCashier'){
                request=orders.getAll();
                request.onsuccess=()=>{
                    const prior=request.result.find(o=>o.orderId===value.orderId &&
                        (o.platform===cashierPlatform || o.platform==='美团外卖'));
                    if(prior) persisted=prior;
                    else orders.add(value);
                };
            }else if(action==='addMeal'){
                request=orders.getAll();
                request.onsuccess=()=>{
                    if(request.result.some(o=>o.quoteId && o.sessionId===value.sessionId && o.platform===value.platform &&
                        ['submitting','unknown','pending'].includes(stateOf(o)))) {tx.abort();return;}
                    orders.add(value);
                };
            }else request=orders[action](value);
            tx.oncomplete=()=>resolve(action==='update'||action==='takeReturn'||action==='importCashier'?persisted:request.result);
            tx.onabort=()=>reject(tx.error||Error('订单存储失败'));
        });
    }
    function redraw(order){
        cache.set(order.id,order);
        if(String(currentChatSessionId)===order.sessionId)renderChatMessages();
    }
    async function save(order){const persisted=await store('update',order);redraw(persisted);return persisted}
    function stateOf(order){
        if(order.state==='submitting'&&!inFlight.has(order.id))return 'unknown';
        return order.state==='pending'&&order.expiresAt<=Date.now()?'expired':order.state;
    }
    const quoteFields=[['subtotal','商品金额'],['packaging','包装费'],['delivery','配送费'],['discount','优惠']];
    function getQuote(value,cents){
        if(!value||quoteFields.some(([key])=>!Number.isSafeInteger(value[key])||value[key]<0||value[key]>=1e10))return null;
        const {subtotal,packaging,delivery,discount}=value;
        const included=value.discountIncluded===true;
        if(subtotal+packaging+delivery-(included?0:discount)!==cents)return null;
        return {subtotal,packaging,delivery,discount,...(included?{discountIncluded:true}:{})};
    }
    function applyResult(order,result){
        if(!result||!safeId(result.orderId)||!['pending','paid','expired','cancelled'].includes(result.state)
            ||result.cents!==order.cents||(order.orderId&&result.orderId!==order.orderId)
            ||(result.state==='pending'&&!Number.isSafeInteger(result.expiresAt))){
            return {...order,state:'unknown',quoteIssue:''};
        }
        const current={...order,orderId:result.orderId,state:result.state,expiresAt:result.expiresAt||0,quoteIssue:''};
        if(result.state==='pending' && order.cashierOnly){
            current.expiresAt=Math.min(order.expiresAt,result.expiresAt);
            return current;
        }
        if(result.state==='pending'){
            const quote=getQuote(result.quote,order.cents);
            if(!quote)return {...current,state:'unknown',quoteIssue:'平台未返回可核对的费用明细。'};
            if(order.quote&&(!!order.quote.discountIncluded!==!!quote.discountIncluded ||
                quoteFields.some(([key])=>order.quote[key]!==quote[key])))
                return {...current,state:'unknown',quoteIssue:'平台费用明细已变化，请核对原订单。'};
            current.quote=quote;
        }
        const receipt=result.receipt;
        if(result.state==='paid'&&receipt&&receipt.orderId===result.orderId&&receipt.cents===order.cents
            &&['微信支付','支付宝'].includes(receipt.platform)&&safeId(receipt.transactionId)&&receipt.transactionId.length>=6
            &&Number.isSafeInteger(receipt.paidAt)&&receipt.paidAt>0&&receipt.paidAt<=Date.now()){
            current.receipt={platform:receipt.platform,transactionId:receipt.transactionId,paidAt:receipt.paidAt,cents:receipt.cents};
        }
        return current;
    }
    async function recordReceipt(order){
        if(order.state!=='paid'||order.demo||!order.receipt||order.ledgerState==='recorded')return order;
        let ledgerState;
        try{ledgerState=await window.gyRealLedgerRecordReceipt({...order.receipt,merchant:order.merchant,receiptOrderId:order.id})}
        catch{ledgerState='retry'}
        return save({...order,ledgerState});
    }
    function addMessage(order){
        const messages=globalChats[order.sessionId] ||= [];
        if(messages.some(m=>m.type==='realOrder'&&m.orderRef===order.id))return;
        messages.push({sender:order.roleId,type:'realOrder',orderRef:order.id,text:'［订单卡片］请在卡片中查看实际状态',timestamp:Date.now(),readBy:[]});
        saveAllData();
    }
    // Import a platform order that already exists. Never call create() from this path.
    async function importCashier(sessionId, source){
        const session=String(sessionId), adapter=adapters.get(cashierPlatform);
        if(!adapter || adapter.demo || !myCharacters.some(c=>String(c.id)===session))throw Error('请重新选择角色私聊');
        const r=await adapter.readPending(source);
        if(!r)return null;
        if(!/^\d{8,32}$/.test(r.orderId)||!validAmount(r.cents)||typeof r.merchant!=='string'||
           !r.merchant.trim()||r.merchant.length>80||!Number.isInteger(r.seconds)||r.seconds<1||r.seconds>3600)return null;
        const order={id:'cash-'+Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
            platform:cashierPlatform,sessionId:session,roleId:session,merchant:r.merchant,items:'外卖订单 · 尾号 '+r.orderId.slice(-4),
            cents:r.cents,orderId:r.orderId,state:'pending',expiresAt:Date.now()+r.seconds*1000,demo:false,cashierOnly:true};
        const saved=await store('importCashier',order);
        if(saved.sessionId!==session || !saved.cashierOnly || saved.cents!==r.cents || saved.merchant!==r.merchant ||
            finalStates.has(stateOf(saved)))throw Error('订单已记录或已失效，请查看原订单');
        adapter.bind(saved,source,()=>{
            const current=cache.get(saved.id);
            if(current)redraw(current);
        });
        addMessage(saved);redraw(saved);
        return saved.id;
    }
    async function submit(request){
        const {id,platform,sessionId,roleId,cents}=request;
        const adapter=adapters.get(platform);
        const session=String(sessionId);
        if(!adapter||!safeId(id)||!validAmount(cents)||session!==String(roleId)
            ||!myCharacters.some(c=>String(c.id)===session))throw Error('订单来源、金额或私聊无效');
        const known=await store('get',id);
        if(known){
            if(known.sessionId!==session||known.platform!==platform||known.cents!==cents)throw Error('订单请求编号已使用');
            addMessage(known);redraw(known);return known;
        }
        const order={id,platform,sessionId:session,roleId,cents,merchant:String(request.merchant||'').slice(0,80),
            items:String(request.items||'').slice(0,220),state:'submitting',demo:adapter.demo===true,
            ...(safeId(request.quoteId)?{quoteId:request.quoteId,quote:request.quote}:{})};
        // IndexedDB add is atomic across tabs. A duplicate never reaches the provider.
        try{await store(order.quoteId?'addMeal':'add',order)}catch(err){
            const other=await store('get',id);
            if(!other||other.sessionId!==session||other.platform!==platform||other.cents!==cents)throw err;
            addMessage(other);redraw(other);return other;
        }
        inFlight.add(id);addMessage(order);redraw(order);
        try{
            let result;
            if(request.check){
                try{request.check()}catch(e){await save({...order,state:'cancelled'});throw e}
            }
            try{result=await adapter.create(Object.freeze({...order}),request.check)}catch{}
            return await recordReceipt(await save(applyResult(order,result)));
        } finally {inFlight.delete(id)}
    }
    async function update(id,session,pay){
        if(inFlight.has(id))return;
        inFlight.add(id);
        try{
            const order=await store('get',id),adapter=order&&adapters.get(order.platform);
            if(!order||order.sessionId!==session||String(currentChatSessionId)!==session)return;
            if(order.state==='paid'&&order.receipt){await recordReceipt(order);return}
            if(!adapter||adapter.demo!==order.demo||(order.cashierOnly&&!adapter.available?.(order))||(finalStates.has(order.state)&&order.state!=='paid'))return;
            let result;
            try{result=await adapter.status(Object.freeze({...order}))}catch{}
            const current=await recordReceipt(await save({...applyResult(order,result),awaitingReturn:false}));
            if(pay&&canPay(order)&&canPay(current)&&stateOf(current)==='pending'&&String(currentChatSessionId)===session){
                const launched=await save({...current,awaitingReturn:true});
                if(stateOf(launched)!=='pending'||!launched.awaitingReturn||String(currentChatSessionId)!==session)return;
                try{await adapter.openCheckout(Object.freeze({...launched}))}
                catch(err){await save({...launched,awaitingReturn:false});throw err}
            }
        } finally {
            inFlight.delete(id);
            if(requestedReturns.delete(id))void verifyReturn(id);
        }
    }
    async function verifyReturn(id){
        const candidate=cache.get(id),adapter=candidate&&adapters.get(candidate.platform);
        if(!candidate?.awaitingReturn||!adapter||adapter.demo!==candidate.demo)return;
        if(inFlight.has(id)){requestedReturns.add(id);return}
        inFlight.add(id);
        try{
            // Consume the return check before querying so lifecycle events and other tabs cannot repeat it.
            const order=await store('takeReturn',{id});
            if(!order)return;
            redraw(order);
            let result;
            try{result=await adapter.status(Object.freeze({...order}))}catch{}
            await recordReceipt(await save(applyResult(order,result)));
        }catch{
            // The card still exposes a manual status check when storage or the platform is unavailable.
        }finally{inFlight.delete(id);requestedReturns.delete(id)}
    }
    function resumeOrders(){
        for(const order of cache.values())if(order.awaitingReturn)void verifyReturn(order.id);
    }
    document.addEventListener('resume',resumeOrders);
    document.addEventListener('newintent',resumeOrders);
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')resumeOrders()});
    document.addEventListener('click',event=>{
        const button=event.target.closest('button[data-gy-order-action]');
        if(!button||!event.isTrusted)return;
        const card=button.closest('[data-gy-order-ref]');
        button.disabled=true;
        update(card.dataset.gyOrderRef,String(currentChatSessionId),button.dataset.gyOrderAction==='pay')
            .catch(()=>{if(typeof appToast==='function')appToast('订单操作中断，请重新核对状态。')})
            .finally(()=>{if(button.isConnected)button.disabled=false});
    });
    const loading = new Set();
    function html(msg,sessionId){
        const id=msg.orderRef,order=cache.get(id),session=String(sessionId);
        if(!safeId(id))return '';
        if(!order){
            if(!loading.has(id)){
                loading.add(id);
                store('get',id).then(result=>{
                    if(!result||result.sessionId!==session)return;
                    redraw(result);
                    if(result.awaitingReturn)return verifyReturn(result.id);
                    return recordReceipt(result);
                }).catch(()=>{}).finally(()=>loading.delete(id));
            }
            return '<div class="gy-order-card">订单详情在创建它的设备上查看。</div>';
        }
        if(order.sessionId!==session)return '';
        const adapter=adapters.get(order.platform);
        const ready=adapter&&adapter.demo===order.demo&&(!order.cashierOnly||adapter.available?.(order));
        const state=order.cashierOnly&&!ready&&!finalStates.has(stateOf(order))?'unknown':stateOf(order);
        const action=ready&&state==='pending'&&canPay(order)?'<button type="button" data-gy-order-action="pay">去付款</button>':'';
        const check=ready&&!finalStates.has(order.state)&&state!=='submitting'?'<button type="button" data-gy-order-action="check">核对状态</button>':'';
        const ledgerNote=state==='paid'&&!order.demo
            ? {recorded:'已记入现实账本',conflict:'实付回执与账本冲突，请核对原账单',retry:'账本保存失败，可重试'}[order.ledgerState]||'等待可对账的付款回执'
            : '';
        const retry=state==='paid'&&order.ledgerState!=='recorded'&&!order.demo&&(order.receipt||ready)
            ? '<button type="button" data-gy-order-action="check">核对入账</button>' : '';
        const fees=order.quote?'<dl class="gy-order-fees">'+quoteFields.map(([key,label])=>
            '<div><dt>'+(key==='discount'&&order.quote.discountIncluded?'已优惠（已计入）':label)+'</dt><dd>'+(key==='discount'&&order.quote[key]&&!order.quote.discountIncluded?'−':'')+'¥'+(order.quote[key]/100).toFixed(2)+'</dd></div>').join('')+'</dl>':'';
        return `<article class="gy-order-card" data-gy-order-ref="${esc(id)}"><header><span>${esc(order.platform)}${order.demo?' · 测试订单':''}</span><strong>${labels[state]}</strong></header>
            <h4>${esc(order.merchant)}</h4><p>${esc(order.items)}</p>
            ${fees}
            <div class="gy-order-total"><span>订单合计</span><strong>¥${(order.cents/100).toFixed(2)}</strong></div>
            ${state==='pending'?'<small>有效至 '+esc(new Date(order.expiresAt).toLocaleTimeString())+'</small>':''}
            ${order.awaitingReturn?'<small class="gy-order-ledger-note">返回谷雨后会核对付款状态。</small>':''}
            ${order.cashierOnly?'<small>仅在本机打开原收银台。若页面已关闭，请到美团订单中核对。</small>':''}
            ${state==='unknown'?'<small>'+esc(order.quoteIssue||'请核对平台状态，避免重复下单。')+'</small>':''}
            ${ledgerNote?'<small class="gy-order-ledger-note">'+ledgerNote+'</small>':''}
            ${action||check||retry?'<footer>'+action+check+retry+'</footer>':''}</article>`;
    }
    async function orderMeal({id,sessionId,merchant,dish,instruction,confirmMeal,limits,check,webVisit,query,reportSpec,delegated=false}){
        const platform='美团外卖', adapter=adapters.get(platform);
        if(!adapter || adapter.demo || typeof adapter.quoteMeal!=='function')return 'channel_unavailable';
        check();
        const quote=await adapter.quoteMeal({merchant,dish,quantity:1,instruction,sessionId,webVisit,query,check,limits});
        check();
        if(quote?.reason==='spec_required')reportSpec?.(quote.detail);
        if(['budget_exceeded','pair_changed','not_meal','cart_occupied', 'dish_missing', 'quantity_required', 'add_missing', 'add_unverified', 'spec_required', 'checkout_unverified', 'page_closed', 'menu_unreadable'].includes(quote?.reason))return quote.reason;
        if(quote?.addressReady===false)return 'address_required';
        if(quote?.minimumMet===false)return 'below_minimum';
        if(!quote || quote.merchant!==merchant || quote.dish!==dish || quote.quantity!==1 ||
            quote.addressReady!==true || quote.minimumMet!==true ||
            quote.manualPayment!==true || quote.matchesRequest!==true || !safeId(quote.quoteId) ||
            !Number.isSafeInteger(quote.expiresAt) || quote.expiresAt<=Date.now() ||
            !validAmount(quote.cents) || !getQuote(quote.quote,quote.cents))return 'quote_unverified';
        if(limits){
            if(!Number.isSafeInteger(limits.maxCents) || limits.maxCents<1 || quote.cents>limits.maxCents)return 'budget_exceeded';
            if(limits.avoid){
                const words=limits.avoid.split(/[、，,；;\s]+/).filter(Boolean);
                if(words.some(word=>dish.includes(word) || quote.specs?.includes(word)))return 'dietary_review';
            }
        }
        const parts=quote.parts;
        if(parts && (!Array.isArray(parts) || ![2,3].includes(parts.length) ||
            parts.some(p=>!p || !validAmount(p.price) || typeof p.name!=='string' || !p.name.trim()) ||
            parts.map(p=>p.name).join(' ＋ ')!==dish || parts.reduce((sum,p)=>sum+p.price,0)!==quote.quote.subtotal))return 'quote_unverified';
        const items=parts?parts.map(p=>p.name+' × 1 ¥'+(p.price/100).toFixed(2)).join(' ＋ '):dish+' × 1';
        if(confirmMeal || limits?.avoid || (parts && !delegated)){
            const details = merchant+' · '+(parts?'为达到起送价搭配 '+(parts.length-1)+' 份小食\n':'')+items+(quote.specs?'\n主餐规格：'+quote.specs:'')+'\n含配送及打包共 ¥'+(quote.cents/100).toFixed(2)+
                (limits?.avoid ? '\n忌口：'+limits.avoid+'。仅凭菜名不能确认配料。' : '')+
                '\n请核对美团页面的规格、配料和收货地址。确认提交真实订单？付款需另行确认。';
            const native = window.plus?.nativeUI;
            const accepted = native?.confirm ? await new Promise(resolve=>native.confirm(details,e=>resolve(e.index===1),'确认本次点餐',['取消','提交订单'])) : window.confirm(details);
            if(!accepted)return limits?.avoid?'dietary_review':'declined';
            check();
            if(quote.expiresAt<=Date.now())return 'quote_unverified';
        }
        const order=await submit({id,platform,sessionId,roleId:sessionId,cents:quote.cents,
            merchant,items,quoteId:quote.quoteId,quote:getQuote(quote.quote,quote.cents),check});
        return order && stateOf(order)==='pending' && order.quote ? 'payment_card' : 'order_unconfirmed';
    }
    window.gyOrderCard=Object.freeze({html,submit,importCashier,checkReturn:verifyReturn,orderMeal,register(platform,adapter){
        if(typeof platform!=='string'||!platform||typeof adapter?.create!=='function'||typeof adapter?.status!=='function'||typeof adapter?.openCheckout!=='function')throw Error('订单适配器无效');
        adapters.set(platform,Object.freeze({...adapter,demo:adapter.demo===true}));
    }});
})();
