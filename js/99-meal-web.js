// The page-side function is serialized into an isolated WebView. No native bridge or account data is exposed.
(() => {
    'use strict';
    function inspect(action, args) {
        const food = location.origin === 'https://h5.waimai.meituan.com';
        const cashier = food || ['https://pay.meituan.com','https://mpay.meituan.com','https://wallet.meituan.com'].includes(location.origin);
        if (!cashier || (!food && action !== 'receipt')) return null;
        const visible = el => el.getClientRects().length && getComputedStyle(el).visibility === 'visible';
        const exact = (root, text) => [...root.querySelectorAll('button,a,span,div,h1,h2,h3,p,strong')].filter(el =>
            visible(el) && el.innerText?.trim() === text && ![...el.children].some(child => child.innerText?.trim() === text));
        const lines = document.body.innerText.split(/\n+/).map(s=>s.trim()).filter(Boolean);
        const money = s => {
            const match = /^\s*[¥￥]\s*(\d{1,6})(?:\.(\d{1,2}))?\s*$/.exec(s || '');
            return match ? Number(match[1])*100 + Number((match[2] || '').padEnd(2,'0')) : null;
        };
        const yen = lines.join('\n');
        const single = (root,text) => {const hits=exact(root,text); return hits.length===1 ? hits[0] : null;};
        if (action === 'receipt' && args.manual) {
            const matches=lines.map((line,i)=>({i,m:/^(.{1,80}?)\s*[-－]\s*(\d{8,32})$/.exec(line)})).filter(x=>x.m);
            if(matches.length!==1)return null;
            const {i,m}=matches[0], merchant=m[1].trim(), orderId=m[2];
            const cents=money(lines[i-1]) ?? money((lines[i-2]||'')+(lines[i-1]||''));
            if(!merchant || !cents || (args.orderId && (args.orderId!==orderId || args.merchant!==merchant || args.cents!==cents)))return null;
            const terminal=['支付成功','订单已取消','交易已关闭'].filter(t=>lines.includes(t));
            if(terminal.length){
                if(!args.orderId || terminal.length!==1 || single(document.body,'确认交易'))return null;
                return {orderId,cents,state:terminal[0]==='支付成功'?'paid':'cancelled'};
            }
            const timer=/交易剩余时间\s*(\d{1,2})\s*[:：]\s*([0-5]\d)/.exec(yen);
            if(!timer || !lines.includes('支付订单') || !single(document.body,'确认交易'))return null;
            return {merchant,orderId,cents,seconds:Number(timer[1])*60+Number(timer[2])};
        }
        if (action === 'receipt') {
            const timer=/交易剩余时间\s*(\d{1,2})\s*[:：]\s*([0-5]\d)/.exec(yen);
            if (!timer || !lines.includes('支付订单') || !single(document.body,'确认交易')) return null;
            const pos=lines.findIndex(s=>s.startsWith(args.merchant) && /^\s*[-－]\s*\d{8,32}$/.test(s.slice(args.merchant.length)));
            if(pos<0)return null;
            const orderId=lines[pos].slice(args.merchant.length).replace(/^[\s\-－]+/,'');
            const cents=money(lines[pos-1]) ?? money((lines[pos-2] || '')+(lines[pos-1] || ''));
            const seconds=Number(timer[1])*60+Number(timer[2]);
            if(!seconds || cents!==args.cents || (args.orderId && orderId!==args.orderId))return null;
            return {orderId,cents,seconds};
        }
        if (action === 'menuState') {
            if(location.pathname.includes('/searchresults'))return {reason:'store_not_open'};
            if(!exact(document.body,args.merchant).length)return {reason:'store_unverified'};
            return {reason:'menu_unreadable'};
        }
        if (action === 'enter') {
            if(location.pathname.replace(/\/$/,'')!=='/waimai/mindex/searchresults' || new URL(location.href).searchParams.get('keyword')!==args.query)return null;
            const hits=[...document.querySelectorAll('[class*="shopCard_"] [class*="nameLine_"] > [class*="name_"],[class*="shopListItem_"] [class*="shopName_"]')]
                .filter(n=>visible(n) && n.innerText.trim()===args.merchant && !n.closest('[class*="recommend"],[class*="Recommend"]'));
            if(hits.length!==1)return null;
            hits[0].click();return {clicked:true};
        }
        if(['menu','item','spec','cartReady','cart'].includes(action)){
            const menuRoute=/\/(?:menu|shop|restaurant|store)(?:\/|$)/i.test(location.pathname);
            if(!menuRoute || !exact(document.body,args.merchant).length)return null;
            // Resolve the same dish row for reading and adding. Nested wrappers are common.
            const rows=()=>{
                const found=new Map();
                const selector='[class^="spu_"],[class*=" spu_"],[class*="spuItem_"],[class*="foodItem_"],[class*="goodsItem_"],[class*="productItem_"],[class*="dishItem_"]';
                for(const label of document.querySelectorAll('[class^="name_"],[class*=" name_"],[class*="foodName_"],[class*="spuName_"],[class*="goodsName_"],[class*="productName_"],[class*="dishName_"]')){
                    const row=label.closest(selector);
                    if(!row || !visible(label) || row.closest('[class*="recommend"],[class*="Recommend"]') || /售罄|已售完|暂不可售/.test(row.innerText))continue;
                    const name=label.innerText.trim();
                    if(name && name.length<=60 && !/[<>\x00-\x1f]/.test(name))found.set(row,name);
                }
                return [...found];
            };
            if(action==='menu'){
                const dishes=[...new Set(rows().map(([,name])=>name))].slice(0,8);
                return dishes.length?{dishes}:null;
            }
            if(action==='item'){
                if(single(document.body,'去结算'))return null;
                if(document.querySelector('[class*="cartCornerMark_"]')?.innerText.trim().match(/[1-9]/))return null;
                const matches=rows().filter(([,name])=>name===args.dish);
                if(matches.length!==1)return null;
                const row=matches[0][0];
                const icons=[...row.querySelectorAll('[aria-label="加购"],[aria-label="添加到购物车"],[aria-label="增加"]')].filter(visible);
                const btn=single(row,'选规格') || single(row,'+') || single(row,'＋') || (icons.length===1 && icons[0]);
                if(!btn || btn.closest('[disabled],[aria-disabled="true"]'))return null;
                const spec=btn.innerText.trim()==='选规格';btn.click();return {spec};
            }
            if(action==='spec'){
                const btn=single(document.body,'加入购物车');
                if(!btn)return null;
                let modal=btn.parentElement;
                while(modal && modal!==document.body && !(single(modal,args.dish) && /已选规格/.test(modal.innerText)))modal=modal.parentElement;
                if(!modal || modal===document.body)return null;
                const specs=/已选规格[：:]\s*([^\n]{1,100})/.exec(modal.innerText)?.[1]?.trim();
                if(!specs)return null;
                btn.click();return {specs};
            }
            const count=document.querySelector('[class*="cartCornerMark_"]')?.innerText.trim();
            if(count!=='1')return null;
            if(!single(document.body,'去结算'))return /[¥￥]\s*\d+(?:\.\d+)?\s*起送/.test(yen)?{minimumMet:false}:null;
            if(action==='cartReady')return {minimumMet:true};
            single(document.body,'去结算').click();return {minimumMet:true};
        }
        if(action!=='quote' && action!=='submit')return null;
        if(!lines.includes('提交订单') || !lines.includes('美团配送') || !single(document.body,args.merchant))return null;
        if(lines.includes('新增收货地址'))return {addressReady:false};
        if(!lines.some(s=>/1[3-9][\d*]{9}/.test(s.replace(/\s/g,''))) || !lines.includes('立即送出'))return null;
        if(!single(document.body,args.dish) || lines.filter(s=>/^[x×]\s*\d+$/.test(s)).join('').replace(/\s/g,'').match(/^(?:x1|×1)$/)===null)return null;
        const after = label => {
            const re=new RegExp('(?:^|\\n)'+label+'\\s*([¥￥]\\s*\\d+(?:\\.\\d{1,2})?)(?:\\s*([¥￥]\\s*\\d+(?:\\.\\d{1,2})?))?(?=\\s|$)');
            const m=re.exec(yen);return m?money(m[2]||m[1]):null;
        };
        const cents=after('合计'), packaging=after('打包费'), delivery=after('配送费'), discount=after('已优惠') ?? 0;
        if(!cents || packaging===null || delivery===null || /免密|自动扣款|先用后付|月付/.test(yen))return null;
        const start=lines.indexOf(args.merchant),end=lines.indexOf('打包费',start+1);
        const goods=lines.slice(start+1,end).join('\n');
        if(args.specs && !args.specs.split(/[、，,]/).map(v=>v.trim()).filter(Boolean).every(v=>goods.includes(v)))return null;
        const prices=goods.match(/[¥￥]\s*\d+(?:\.\d{1,2})?/g)||[];
        if(end<0 || !goods.includes(args.dish) || !prices.some(p=>money(p)===cents-packaging-delivery))return null;
        const quote={subtotal:cents-packaging-delivery,packaging,delivery,discount,discountIncluded:true};
        if(action==='quote')return {cents,quote,addressReady:true,minimumMet:true};
        if(cents!==args.cents || JSON.stringify(quote)!==JSON.stringify(args.quote))return null;
        const buttons=exact(document.body,'提交订单').filter(el=>{
            const b=el.getBoundingClientRect();return b.top>=innerHeight/2 && b.bottom<=innerHeight+2 && !el.closest('[disabled],[aria-disabled="true"]');
        });
        if(buttons.length!==1)return null;
        buttons[0].click();return {clicked:true};
    }

    let readMenu;
    function connect(cards, browser) {
        if(!cards?.register)return;
        const quotes=new Map();
        let seq=0;
        const delay=ms=>new Promise(ok=>setTimeout(ok,ms));
        async function call(page,action,args,check){
            check?.();
            const token='gy-meal-'+(++seq)+'-'+Math.random().toString(36).slice(2)+':';
            const source='(()=>{const r=('+inspect.toString()+')('+JSON.stringify(action)+','+JSON.stringify(args)+');if(r){const old=document.title,t='+JSON.stringify(token)+'+JSON.stringify(r);document.title=t;setTimeout(()=>{if(document.title===t)document.title=old},800)}})()';
            page.evalJS(source);
            for(let i=0;i<8;i++){
                await delay(80);check?.();
                const title=page.getTitle();
                if(typeof title==='string' && title.length<1200 && title.startsWith(token))return JSON.parse(title.slice(token.length));
            }
            return null;
        }
        async function waitFor(page,action,args,check){
            for(let i=0;i<(action==='menu'?20:10);i++){
                const result=await call(page,action,args,check);
                if(result)return result;
            }
            return null;
        }
        async function receipt(order){
            const ctx=quotes.get(order.quoteId);if(!ctx?.attempted)return null;
            const r=await call(ctx.page,'receipt',{merchant:order.merchant,cents:order.cents,orderId:order.orderId});
            if(!r || !/^\d{8,32}$/.test(r.orderId) || r.cents!==order.cents || !Number.isInteger(r.seconds) || r.seconds<=0 || r.seconds>3600 ||
                (order.orderId && r.orderId!==order.orderId))return null;
            return {orderId:r.orderId,state:'pending',cents:r.cents,expiresAt:Date.now()+r.seconds*1000,quote:order.quote};
        }
        if(cards.importCashier){
            const active=new Map();
            async function inspectCashier(page, order){
                if(!page || !browser.manual(page))return null;
                const url=page.getURL();
                if(!['https://h5.waimai.meituan.com','https://pay.meituan.com','https://mpay.meituan.com','https://wallet.meituan.com'].includes(new URL(url).origin))return null;
                const args={manual:true};
                if(order)Object.assign(args,{merchant:order.merchant,orderId:order.orderId,cents:order.cents});
                const r=await call(page,'receipt',args,()=>{if(page.getURL()!==url)throw Error('页面已切换')});
                if(!r || !order)return r;
                if(r.orderId!==order.orderId || r.cents!==order.cents)return null;
                if(['paid','cancelled'].includes(r.state))return r;
                if(r.merchant!==order.merchant || !Number.isInteger(r.seconds) || r.seconds<=0 || r.seconds>3600)return null;
                return {...r,state:'pending',expiresAt:Date.now()+r.seconds*1000};
            }
            cards.register('美团外卖 · 收银台',{
                create(){throw Error('请在美团提交订单')},
                readPending:page=>inspectCashier(page),
                available:order=>active.has(order.id),
                bind(order,page,onClose){
                    if(!browser.manual(page))throw Error('页面已关闭');
                    if(active.get(order.id)===page)return;
                    active.set(order.id,page);
                    browser.retain(page);
                    page.addEventListener('close',()=>{if(active.get(order.id)===page){active.delete(order.id);onClose()}});
                },
                status:order=>inspectCashier(active.get(order.id),order),
                async openCheckout(order){
                    const page=active.get(order.id);
                    if((await inspectCashier(page,order))?.state!=='pending' || active.get(order.id)!==page || order.expiresAt<=Date.now())throw Error('原收银台不可用');
                    page.show();
                }
            });
        }
        let menuBinding;
        readMenu=async ({webVisit,merchant,query,check,report=()=>{}})=>{
            const page=browser.current(webVisit);if(!page){report('page_closed');return [];}
            const guard=()=>{check();if(browser.current(webVisit)!==page)throw Error('网页已切换');};
            menuBinding=null;
            const args={merchant,query};
            await call(page,'enter',args,guard);
            const menu=await waitFor(page,'menu',args,guard);
            if(!Array.isArray(menu?.dishes)){
                const state=await call(page,'menuState',args,guard);
                report(state?.reason || 'menu_unreadable');
                return [];
            }
            menuBinding={page,merchant,webVisit};
            return menu.dishes.filter(d=>typeof d==='string' && d.trim() && d.length<=60 && !/[<>\x00-\x1f]/.test(d)).slice(0,8).map(dish=>({store:merchant,dish}));
        };
        cards.register('美团外卖',{
            async quoteMeal(request){
                const {webVisit,merchant,dish,query,instruction,check}=request,page=browser.current(webVisit);
                // The initial slice supports one default serving, with no unresolved user constraints.
                if(!page || !/^(?:请)?(?:你)?(?:帮我|给我|替我)(?:用美团)?点(?:一份|个|份|一下)?(?:美团)?外卖(?:[，,。！!\s]*(?:你决定吃什么|你选|你自己选|随便|你决定|你看着点|点完发我付款卡片?|我来付款|吧))*[。！!\s]*$/.test(instruction))return null;
                const guard=()=>{check();if(browser.current(webVisit)!==page)throw Error('网页已切换');};
                const a={merchant,dish,query};
                if(menuBinding?.page!==page || menuBinding.merchant!==merchant || menuBinding.webVisit!==webVisit){
                    await call(page,'enter',a,guard);
                    if(!await waitFor(page,'menu',a,guard))return null;
                }
                const item=await call(page,'item',a,guard);if(!item)return null;
                if(item.spec){
                    const selection=await call(page,'spec',a,guard);
                    if(!selection?.specs)return null;
                    a.specs=selection.specs;
                }
                const ready=await waitFor(page,'cartReady',a,guard);if(!ready?.minimumMet)return ready;
                const cart=await call(page,'cart',a,guard);if(!cart?.minimumMet)return cart;
                const q=await waitFor(page,'quote',a,guard);
                if(!q?.addressReady)return q;
                const quoteId='web-'+Date.now().toString(36)+'-'+(++seq);
                quotes.set(quoteId,{page,guard,attempted:false,specs:a.specs});
                return {...q,merchant,dish,quantity:1,manualPayment:true,matchesRequest:true,quoteId,expiresAt:Date.now()+30000};
            },
            async create(order,check){
                const ctx=quotes.get(order.quoteId);
                if(!ctx || ctx.attempted)return null;
                ctx.guard();check?.();ctx.attempted=true;
                // Exactly one dispatch. A navigation may consume its acknowledgement.
                browser.retain(ctx.page);
                await call(ctx.page,'submit',{merchant:order.merchant,dish:order.items.replace(/ × 1$/,''),cents:order.cents,quote:order.quote,specs:ctx.specs},check);
                for(let i=0;i<12;i++){
                    check?.();
                    const result=await receipt(order);
                    if(result){ctx.page.hide();return result;}
                }
                return null;
            },
            status:receipt,
            async openCheckout(order){
                if(!await receipt(order))throw Error('原订单收银台已失效');
                quotes.get(order.quoteId).page.show();
            }
        });
    }
    window.gyMealWeb=Object.freeze({connect,menu:args=>readMenu?.(args)});
})();
