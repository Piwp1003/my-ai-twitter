// The page-side function is serialized into an isolated WebView. No native bridge or account data is exposed.
(() => {
    'use strict';
    // Shared by the host and the serialized WebView reader. A missing price is not zero.
    function exclusion(dish, price, minimum, details='') {
        const name=String(dish||'').normalize('NFKC').replace(/\s+/g,'');
        const tags=String(details).normalize('NFKC').split(/\n/).map(t=>t.trim());
        const bundle=/套餐|一人食|单人餐|组合餐/.test(name);
        if(/本店(?:所有|全部|食材|承诺|公告|声明)|所有食材现|现炸现卖.*好吃不上火|下单须知|点餐须知|进店必读|温馨提示|店铺公告|请勿下单/.test(name))return 'not_meal';
        const bonus=/免费(?:赠|送|领|得|品尝)|赠品|赠送专用|随单赠|买赠专用|白送|多点不送|不可单点|不单卖|凑单(?:品|专用)|(?:^|[^\d.])(?:0(?:\.0+)?|零)元(?:购|送|领|赠|尝|专享|$)/;
        if(price===0 || tags.some(t=>/^(?:免费|赠品|赠送|随单赠|不可单点|不单卖|仅限加购|凑单专用)$/.test(t)) ||
            (bonus.test(name) && (!bundle || /^[「【(]?(?:免费|赠品|随单赠|0元)/.test(name))))return 'not_meal';
        if(!bundle && /餐具|打包盒|打包袋|补差价|单点不送|加料区|加购专享|小料包|调料包|^(?:香酥|现炸)?油条(?:\d+根)?$/.test(name))return 'not_meal';
        if(price!=null && minimum!=null && price<minimum)return 'below_minimum';
        return '';
    }
    // Only pair a priced main with one or two inexpensive sides in the same live menu.
    function pairs(menu, limits, exclude) {
        const min=menu.minimum;
        if(!Number.isSafeInteger(min)||min<=0||!Array.isArray(menu.short))return [];
        const avoid=(limits?.avoid||'').split(/[、，,；;\s]+/).filter(Boolean);
        const foods=menu.short.filter(v=>Array.isArray(v)&&typeof v[0]==='string'&&v[0].length<=60&&
            !/[<>\x00-\x1f]|多人|双人|家庭|代金券|优惠券|酒精|啤酒|白酒|香烟/.test(v[0]) &&
            Number.isSafeInteger(v[1])&&v[1]>0&&v[1]<min&&!exclusion(v[0],v[1],null)&&!avoid.some(w=>v[0].includes(w)));
        const main=/粥|盖饭|炒饭|拌饭|焖饭|煲仔饭|鸡腿饭|牛肉饭|套餐|米线|米粉|汤面|拌面|拉面|牛肉面|意面|炒面|馄饨|水饺|汉堡|麻辣烫|单人餐/;
        const sides=foods.filter(([n,c,spec])=>!spec&&c<=1200&&!main.test(n)&&
            /鸡蛋|煮蛋|卤味|豆干|豆皮|榨菜|萝卜|玉米|红薯|南瓜饼|葱油饼|小笼包|咸鸭蛋|茶叶蛋|卤蛋|煎蛋|荷包蛋|水煮蛋|豆浆|牛奶|酸奶|豆奶|豆腐|小菜|海带|黄瓜|时蔬|青菜|生菜|凉菜|沙拉|春卷|馒头|花卷|包子|锅贴|烧麦|蒸饺|韭菜盒|小酥肉|鸡翅|鸡块|薯条|可乐|柠檬水|果汁|酸梅汤|矿泉水/.test(n))
            .sort((a,b)=>a[1]-b[1]);
        const kind=name=>/蛋/.test(name)?'egg':/豆浆|牛奶|酸奶|豆奶|可乐|柠檬水|果汁|酸梅汤|矿泉水/.test(name)?'drink':
            /包子|花卷|馒头|小笼包|烧麦|蒸饺|锅贴|饼/.test(name)?'starch':name;
        const options=[];
        for(const [name,price,spec] of foods){
            if(!main.test(name) || /粥伴侣|粥配菜|餐具|加料|调料/.test(name))continue;
            const fits=cost=>cost<=Math.min(price,1200) && price+cost>=min && price+cost<=min+300 &&
                (!limits || price+cost<=limits.maxCents);
            const single=sides.find(([,cost])=>fits(cost));
            let extras=single?[single]:null, best=Infinity;
            if(!single){
                for(let i=0;i<sides.length;i++)for(let j=i+1;j<sides.length;j++){
                    const cost=sides[i][1]+sides[j][1];
                    if(kind(sides[i][0])!==kind(sides[j][0]) && cost<best && fits(cost)){
                        best=cost;extras=[sides[i],sides[j]];
                    }
                }
            }
            if(!extras)continue;
            const parts=[{name,price},...extras.map(([name,price])=>({name,price}))];
            const dish=parts.map(p=>p.name).join(' ＋ ');
            if(!exclude.includes(dish))options.push({dish,needsSpec:!!spec,priceCents:parts.reduce((sum,p)=>sum+p.price,0),minimumCents:min,parts});
        }
        return options.sort((a,b)=>a.priceCents-b.priceCents || a.parts[1].price-b.parts[1].price);
    }
    function inspect(action, args, excludeMeal) {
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
        if(action==='backToStores'){
            if(!/\/(?:menu|shop|restaurant|store)(?:\/|$)/i.test(location.pathname) ||
                !exact(document.body,args.merchant).length ||
                document.querySelector('[class*="cartCornerMark_"]')?.innerText.trim().match(/[1-9]/) ||
                single(document.body,'去结算') || single(document.body,'加入购物车') || history.length<2)return {blocked:true};
            history.back();
            return {back:true};
        }
        if (action === 'enter' || action==='resultsReady') {
            if(location.pathname.replace(/\/$/,'')!=='/waimai/mindex/searchresults' || new URL(location.href).searchParams.get('keyword')!==args.query)return null;
            const hits=[...document.querySelectorAll('[class*="shopCard_"] [class*="nameLine_"] > [class*="name_"],[class*="shopListItem_"] [class*="shopName_"]')]
                .filter(n=>visible(n) && n.innerText.trim()===args.merchant && !n.closest('[class*="recommend"],[class*="Recommend"]'));
            if(hits.length!==1)return null;
            if(action==='resultsReady')return {ready:true};
            hits[0].click();return {clicked:true};
        }
        if(['menu','moreMenu','item','spec','specReady','cartReady','cart','sideReady'].includes(action)){
            const menuRoute=/\/(?:menu|shop|restaurant|store)(?:\/|$)/i.test(location.pathname);
            if(!menuRoute || !exact(document.body,args.merchant).length)
                return action==='specReady'?{reason:'spec_required',detail:'弹窗所在店铺或菜单页面与选餐不符'}:null;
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
            const minimum=money(yen.match(/([¥￥]\s*\d+(?:\.\d{1,2})?)\s*起送/)?.[1]);
            const unitPrice=row=>{
                // Read the current price, not the crossed-out list price or a number in the name.
                const price=[...row.querySelectorAll('[class*="price" i]')].find(el=>visible(el) &&
                    !/origin|original|oldprice|market|strike/i.test(el.className) &&
                    !el.closest('del,s') && !getComputedStyle(el).textDecorationLine.includes('line-through') &&
                    /^[¥￥]?\s*\d+(?:\.\d{1,2})?$/.test(el.innerText.trim()));
                if(price)return money('¥'+price.innerText.replace(/[¥￥\s]/g,''));
                return money(row.innerText.match(/(?:^|\n)\s*([¥￥]\s*\d+(?:\.\d{1,2})?)(?![\d.])/)?.[1]);
            };
            // Only accept one explicit action in this dish. A nested icon and its
            // button are one control. Never infer a tap from the row coordinates.
            const control=row=>{
                const hits=[];
                for(const el of row.querySelectorAll('button,span,div,i,b,a,img,[role="button"],[aria-label],[class],svg,use')){
                    const label=(el.innerText||el.textContent||'').trim();
                    if(label && !/^(?:[+＋]|加购|加入购物车|添加到购物车|选规格|选择规格)$/.test(label))continue;
                    const hint=el.getAttribute('aria-label')||el.getAttribute('title')||el.getAttribute('alt')||'';
                    const spec=/^(?:选规格|选择规格)$/.test(label||hint);
                    if(!spec && !/^(?:[+＋]|加购|加入购物车|添加到购物车|增加|增加数量|添加商品)$/.test(label||hint)){
                        if(hint)continue;
                        const icon=el.getAttribute('class')||'';
                        const ref=el.localName==='use' && (el.getAttribute('href')||el.getAttribute('xlink:href'));
                        if(!/(?:^|[\s_-])(?:icon[-_]?|cart[-_]?|sku|spu|food|goods)?(?:plus|add)(?:[-_]?(?:to[-_]?cart|cart|btn|button|icon|food|goods))?(?:[\s_-]|$)/i.test(icon) &&
                           !(ref && /^#(?:icon[-_])?(?:plus|add|addcart)$/i.test(ref)))continue;
                    }
                    if(el instanceof SVGElement && !visible(el.closest('svg')))continue;
                    const btn=el instanceof SVGElement ? el.closest('svg')?.parentElement : el;
                    if(btn!==el && btn?.innerText?.trim() && !/^[+＋]$/.test(btn.innerText.trim()))continue;
                    if(!btn || btn===row || !row.contains(btn) || !visible(btn) || typeof btn.click!=='function' ||
                       btn.closest('[disabled],[aria-disabled="true"],[inert],[class*="disabled" i],a[href]'))continue;
                    hits.push({btn,spec});
                }
                const unique=hits.filter(({btn},i)=>hits.findIndex(h=>h.btn===btn)===i &&
                    !hits.some(h=>h.btn!==btn && btn.contains(h.btn)));
                if(unique.length!==1)return null;
                return hits.find(h=>h.spec && h.btn.contains(unique[0].btn)) || unique[0];
            };
            const multiple=row=>Number(row.innerText.match(/(\d+)\s*份起购/)?.[1]||1)>1;
            if(action==='moreMenu'){
                const first=rows()[0]?.[0];
                for(let list=first?.parentElement;list;list=list.parentElement){
                    if(!/auto|scroll/.test(getComputedStyle(list).overflowY) || list.clientHeight<120 ||
                       list.scrollHeight<=list.clientHeight+list.scrollTop+2)continue;
                    list.scrollTop+=Math.max(120,Math.floor(list.clientHeight*.8));
                    return {moved:true};
                }
                return {moved:false};
            }
            if(action==='menu'){
                const list=rows();
                if(!list.length)return null;
                // Long menus retain earlier sections in the DOM after scrolling.
                // Give the newly visible rows a place in the bounded WebView response.
                if(list.length>40){
                    const positions=new Map(list.map(([row])=>[row,Math.abs(row.getBoundingClientRect().top-innerHeight/2)]));
                    list.sort(([a],[b])=>positions.get(a)-positions.get(b));
                }
                let reason='';
                const choices=[], short=[], seen=new Set(args.exclude || []), counts=new Map();
                for(const [,name] of list)counts.set(name,(counts.get(name)||0)+1);
                for(const [row,name] of list){
                    if(seen.has(name)||multiple(row)||counts.get(name)!==1)continue;
                    const price=unitPrice(row);
                    const rejected=excludeMeal(name,price,minimum,row.innerText);
                    const target=control(row);
                    if(!target){
                        if(!reason || reason==='not_meal')reason='add_missing';
                        continue;
                    }
                    if(rejected){
                        if(rejected==='below_minimum' && short.length<40)short.push([name,price,target.spec]);
                        if(!reason || rejected==='below_minimum')reason=rejected;
                        continue;
                    }
                    seen.add(name);
                    choices.push({name,price,spec:target.spec});
                }
                const rank=({name,price})=>(/套餐|一人食|单人餐|盖饭|炒饭|汤面|粥$/.test(name)?4:0)
                    +(price?2:0)-(/多人|双人|家庭|餐具|打包盒|加料|加购/.test(name)?8:0);
                choices.sort((a,b)=>rank(b)-rank(a)||Number(a.spec)-Number(b.spec));
                const options=choices.slice(0,10);
                return {dishes:options.map(x=>x.name),prices:options.map(x=>x.price),specs:options.map(x=>x.spec),minimum,reason,short};
            }
            const badge=document.querySelector('[class*="cartCornerMark_"]')?.innerText.trim();
            if(action==='sideReady'){
                if(single(document.body,'去结算'))return {stop:true};
                return badge===String(args.side)?{ready:true}:null;
            }
            if(action==='item'){
                if(single(document.body,'去结算') || (args.side ? badge!==String(args.side) : badge?.match(/[1-9]/)))return {reason:'cart_occupied'};
                if(args.parts){
                    if(args.dish!==args.parts[args.side||0].name)return {reason:'pair_changed'};
                    const list=rows();
                    for(const part of args.parts){
                        const matched=list.filter(([,name])=>name===part.name);
                        if(matched.length!==1)return {reason:'pair_changed'};
                        const el=matched[0][0];
                        if(unitPrice(el)!==part.price || multiple(el) || (!args.side && !control(el)) || (part!==args.parts[0] && control(el)?.spec) ||
                            excludeMeal(part.name,part.price,null,el.innerText))return {reason:'pair_changed'};
                    }
                    if(!args.side && minimum!==args.minimum)return {reason:'pair_changed'};
                }
                const matches=rows().filter(([,name])=>name===args.dish);
                if(matches.length!==1)return {reason:'dish_missing'};
                const row=matches[0][0];
                const rejected=excludeMeal(args.dish,unitPrice(row),args.parts?null:minimum,row.innerText);
                if(rejected)return rejected==='below_minimum'?{minimumMet:false}:{reason:rejected};
                if(multiple(row))return {reason:'quantity_required'};
                row.scrollIntoView({block:'center',behavior:'instant'});
                const target=control(row);
                if(!target)return {reason:'add_missing'};
                const basePrice=unitPrice(row);
                target.btn.click();return {spec:target.spec,basePrice};
            }
            if(action==='specReady' || action==='spec'){
                if(badge?.match(/[1-9]/) || single(document.body,'去结算')){
                    if(action==='specReady' && args.direct && badge==='1')return {added:true};
                    return {reason:'cart_occupied'};
                }
                const buttons=['加入购物车','加入购物袋','加入餐袋','加入购物篮','加购','请选择规格','请选择必选项'].flatMap(t=>exact(document.body,t));
                const groups='[role="radiogroup"],fieldset,[class*="specGroup" i],[class*="skuGroup" i],[class*="attrGroup" i],[class*="propertyGroup" i],[class*="spec-group" i],[class*="attr-group" i],[class*="sku-group" i],[class*="attrSection" i],[class*="specSection" i]';
                const required=/必选|请选择(?:口味|规格|辣度|份量|温度|甜度|配餐)/;
                const summary=/已选(?:规格|口味|择)?[：:][ \t]*([^\n]{0,100})/;
                const dialogs=[];
                for(const btn of buttons){
                    // Never mistake the original menu button for a second-step dialog.
                    if(btn.closest('[class^="spu_"],[class*=" spu_"],[class*="spuItem_"],[class*="foodItem_"],[class*="goodsItem_"],[class*="productItem_"],[class*="dishItem_"]'))continue;
                    let modal=btn.parentElement;
                    while(modal && modal!==document.body){
                        const hasSpecs=summary.test(modal.innerText)||modal.querySelector(groups)||required.test(modal.innerText);
                        const detail=!hasSpecs && btn.innerText.trim()==='加入购物车' &&
                            /月售\s*\d+/.test(modal.innerText) && /1\s*人份|限\s*1\s*份/.test(modal.innerText);
                        if((hasSpecs||detail) && !modal.querySelector('[class^="spu_"],[class*="foodItem_"],[class*="cartCornerMark_"]')){
                            if(single(modal,args.dish)){
                                dialogs.push({modal,btn,detail});break;
                            }
                        }
                        modal=modal.parentElement;
                    }
                }
                if(dialogs.length!==1){
                    if(action==='specReady' && buttons.length && args.diagnose)
                        return {reason:'spec_required',detail:dialogs.length?'多个弹窗同时匹配':'发现加购按钮，菜名或弹窗结构不匹配'};
                    return null;
                }
                if(action==='specReady')return {ready:true};
                const {modal,btn,detail}=dialogs[0];
                const stop=detail=>({reason:'spec_required',detail});
                const disabled=el=>el.closest('[disabled],[aria-disabled="true"],[inert],[class*="disabled" i],[class*="soldout" i]');
                const avoid=(args.avoid||'').split(/[、，,；;\s]+/).filter(Boolean);
                if(detail){
                    // A single-serving product preview has no selected-spec summary.
                    const price=unitPrice(modal);
                    if(args.tried?.length || disabled(btn) || multiple(modal) ||
                        modal.querySelector('input,select,[role="radio"],[role="checkbox"],[class*="option" i]') ||
                        /任选|请选择|规格|加价|多选|售罄|已售完/.test(modal.innerText) ||
                        [...modal.querySelectorAll('button,[role="button"]')].some(b=>visible(b)&&!b.contains(btn)&&b.innerText.trim()))
                        return stop('详情页存在未核实选项');
                    if(!price || price!==args.basePrice || (args.parts && price!==args.parts[0].price))
                        return stop('详情页价格与菜单不一致');
                    if(avoid.some(w=>modal.innerText.includes(w)))return stop('商品详情与忌口冲突');
                    if(args.maxCents && price>args.maxCents)return {reason:'budget_exceeded'};
                    const rejected=excludeMeal(args.dish,price,args.parts?null:minimum,modal.innerText);
                    if(rejected)return {reason:rejected};
                    btn.click();return {detailAdded:true,specPrice:price};
                }
                const blocked=t=>avoid.some(w=>t.includes(w)) || /售罄|已售完|另付|加价|[+＋¥￥]|元\/份|酒精|啤酒|白酒/.test(t);
                const chosen=(summary.exec(modal.innerText)?.[1].trim()||'').replace(/([^+\d\s])\s*[+＋]\s*(?=[\u4e00-\u9fa5])/g,'$1、');
                const values=chosen.split(/[、，,;/；\s]+/).filter(Boolean);
                const selected=[];
                // One option per pass. Re-read the live dialog after each change.
                const prefer=['标准','标准份','正常','常规','中份','中碗','中杯','普通','单人份','一人份','1人份','一份','1份','原味','不辣','免辣','微辣','正常糖','半糖','少糖','无糖','常温','温','热','去冰','少冰','正常冰','不加','不要','无需','无','默认'];
                const all=[...modal.querySelectorAll(groups)].filter(g=>visible(g)&&!g.querySelector(groups));
                // Some shops use generated classes. Only infer a group from a
                // required heading with its own local set of selectable controls.
                for(const title of modal.querySelectorAll('h3,h4,span,div,p,strong')){
                    if(!visible(title)||title.children.length||title.innerText.length>24||!required.test(title.innerText)||title.closest(groups))continue;
                    let wrap=title.parentElement;
                    while(wrap && wrap!==modal && !wrap.contains(btn)){
                        if(wrap.querySelector('button,label,[role="radio"],[class*="option" i],[class*="item" i]')){
                            if(!all.some(g=>g.contains(wrap)||wrap.contains(g)))all.push(wrap);
                            break;
                        }
                        wrap=wrap.parentElement;
                    }
                }
                for(const group of all){
                    if(/可选|非必选|多选|任选多|加购|额外加料/.test(group.innerText))continue;
                    const nodes=[...group.querySelectorAll('button,[role="radio"],label,[class*="option" i],[class*="item" i],[class*="value" i],span,div')]
                        .filter(el=>visible(el)&&!disabled(el)&&!el.closest('a[href]') && !el.contains(btn) && !el.querySelector('input[type=checkbox],input:disabled') &&
                            el.innerText.trim() && el.innerText.trim().length<=24 && !/[\n<>]/.test(el.innerText.trim()));
                    const options=nodes.filter(el=>!nodes.some(other=>other!==el && el.contains(other)));
                    const active=options.filter(el=>values.includes(el.innerText.trim()) || group.contains(el.closest('[aria-checked="true"],[aria-pressed="true"],[aria-selected="true"],.active,.selected,[class*="selected_"],[class*="active_"]')) || el.closest('label')?.querySelector('input:checked'));
                    if(active.length>1)return stop('多项同时选中');
                    if(active.length && !blocked(active[0].innerText.trim())){
                        selected.push(active[0].innerText.trim());continue;
                    }
                    if(!active.length && !/必选|请选择/.test(group.innerText) && !group.matches('[role="radiogroup"],[aria-required="true"]') && !disabled(btn))continue;
                    const candidates=options.filter(el=>!blocked(el.innerText.trim()) && prefer.includes(el.innerText.trim()) &&
                        !el.closest('legend,h2,h3,h4,[class*="title" i]') && !/[+＋¥￥]|加价/.test(el.closest('button,label,[role="radio"]')?.innerText||''));
                    candidates.sort((a,b)=>prefer.indexOf(a.innerText.trim())-prefer.indexOf(b.innerText.trim()));
                    const pick=candidates[0], value=pick?.innerText.trim();
                    if(!value || candidates[1]?.innerText.trim()===value || args.tried?.includes(value) || (args.tried?.length||0)>=6)return stop('必选项无合适选项或未生效');
                    pick.click();return {picked:value};
                }
                const specs=chosen||selected.join('、');
                if(!specs || disabled(btn) || /^请选择/.test(btn.innerText.trim()) || /请选择|未选|必选|暂未|[<>]/.test(specs) || blocked(specs) ||
                   ![...selected,...(args.tried||[])].every(v=>chosen?values.includes(v):selected.includes(v)))return stop(!specs?'未读取到已选规格':disabled(btn)?'加购仍不可用':'规格回读不一致');
                const price=unitPrice(modal);
                if(args.parts && price!==args.parts[0].price)return {reason:'pair_changed'};
                if(args.tried?.length && (!price || (args.basePrice && price>args.basePrice)))return stop('规格价格缺失或上涨');
                if(args.maxCents && price>args.maxCents)return {reason:'budget_exceeded'};
                const rejected=excludeMeal(args.dish,price,args.parts?null:minimum,modal.innerText);
                if(rejected)return {reason:rejected};
                btn.click();return {specs,specPrice:args.tried?.length?price:null};
            }
            const count=document.querySelector('[class*="cartCornerMark_"]')?.innerText.trim();
            if(count!==String(args.parts?.length||1))return null;
            if(!single(document.body,'去结算'))return minimum || /还差\s*[¥￥]?\s*\d+.*起送/.test(yen)?{minimumMet:false}:null;
            if(action==='cartReady')return {minimumMet:true};
            single(document.body,'去结算').click();return {minimumMet:true};
        }
        if(action!=='quote' && action!=='submit')return null;
        if(!lines.includes('提交订单') || !lines.includes('美团配送') || !single(document.body,args.merchant))return null;
        if(lines.includes('新增收货地址'))return {addressReady:false};
        if(!lines.some(s=>/1[3-9][\d*]{9}/.test(s.replace(/\s/g,''))) || !lines.includes('立即送出'))return null;
        const quantities=lines.filter(s=>/^[x×]\s*\d+$/.test(s));
        if(quantities.length!==(args.parts?.length||1) || quantities.some(q=>!/^([x×])\s*1$/.test(q)))return null;
        if(!args.parts && !single(document.body,args.dish))return null;
        const after = label => {
            const re=new RegExp('(?:^|\\n)'+label+'\\s*([¥￥]\\s*\\d+(?:\\.\\d{1,2})?)(?:\\s*([¥￥]\\s*\\d+(?:\\.\\d{1,2})?))?(?=\\s|$)');
            const m=re.exec(yen);return m?money(m[2]||m[1]):null;
        };
        const cents=after('合计'), packaging=after('打包费'), delivery=after('配送费'), discount=after('已优惠') ?? 0;
        if(!cents || packaging===null || delivery===null || /免密|自动扣款|先用后付|月付/.test(yen))return null;
        const start=lines.indexOf(args.merchant),end=lines.indexOf('打包费',start+1);
        const goods=lines.slice(start+1,end).join('\n');
        if(args.specs || args.specPrice){
            const main=lines.indexOf(args.dish,start+1);
            const until=Math.min(end,...(args.parts||[]).map(p=>lines.indexOf(p.name,main+1)).filter(i=>i>main));
            const section=lines.slice(main+1,until);
            if(main<=start || main>=end || !(args.specs||'').split(/[、，,;/；]/).map(v=>v.trim()).filter(Boolean).every(v=>section.join('\n').includes(v)))return null;
            if(args.specPrice && !section.some(v=>money(v)===args.specPrice))return null;
        }
        const prices=goods.match(/[¥￥]\s*\d+(?:\.\d{1,2})?/g)||[];
        if(start<0 || end<=start)return null;
        if(args.parts){
            const parts=args.parts.map(p=>({...p,index:lines.indexOf(p.name,start+1)})).sort((a,b)=>a.index-b.index);
            if(![2,3].includes(parts.length) || parts.reduce((sum,p)=>sum+p.price,0)!==cents-packaging-delivery)return null;
            for(const [i,part] of parts.entries()){
                if(part.index<=start || part.index>=end || !single(document.body,part.name))return null;
                const section=lines.slice(part.index+1,parts[i+1]?.index||end);
                if(section.filter(v=>/^[x×]\s*1$/.test(v)).length!==1 || !section.some(v=>money(v)===part.price))return null;
            }
        }else if(!goods.includes(args.dish) || !prices.some(p=>money(p)===cents-packaging-delivery))return null;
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
            const source='(()=>{const r=('+inspect.toString()+')('+JSON.stringify(action)+','+JSON.stringify(args)+',('+exclusion.toString()+'));if(r){const old=document.title,t='+JSON.stringify(token)+'+JSON.stringify(r);document.title=t;setTimeout(()=>{if(document.title===t)document.title=old},800)}})()';
            page.evalJS(source);
            for(let i=0;i<8;i++){
                await delay(80);check?.();
                const title=page.getTitle();
                if(typeof title==='string' && title.length<(action==='menu'?4800:1200) && title.startsWith(token))return JSON.parse(title.slice(token.length));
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
        readMenu=async ({webVisit,merchant,query,check,limits,exclude=[],fromMerchant,report=()=>{}})=>{
            const page=browser.current(webVisit);if(!page){report('page_closed');return [];}
            const guard=()=>{check();if(browser.current(webVisit)!==page)throw Error('网页已切换');};
            const args={merchant,query,exclude};
            if(exclude.length){
                if(menuBinding?.page!==page || menuBinding.merchant!==merchant || menuBinding.webVisit!==webVisit){
                    report('page_closed');return [];
                }
            } else {
                menuBinding=null;
                if(fromMerchant){
                    const back=await call(page,'backToStores',{merchant:fromMerchant},guard);
                    if(back?.blocked || !await waitFor(page,'resultsReady',args,guard)){
                        report('switch_blocked');return [];
                    }
                }
                await call(page,'enter',args,guard);
            }
            let menu=await waitFor(page,'menu',args,guard);
            if(menu?.reason==='add_missing' && !menu.dishes.length && !menu.short.length){
                await delay(400);
                menu=await waitFor(page,'menu',args,guard);
            }
            // Lazy menus can start with a whole screen of discounted sides.
            for(let step=0;step<5 && menu?.dishes?.length===0 && !pairs(menu,limits,exclude).length;step++){
                if(!(await call(page,'moreMenu',args,guard))?.moved)break;
                await delay(450);
                menu=await waitFor(page,'menu',args,guard);
            }
            if(!Array.isArray(menu?.dishes)){
                const state=await call(page,'menuState',args,guard);
                report(state?.reason || 'menu_unreadable');
                return [];
            }
            const combos=pairs(menu,limits,exclude);
            const singles=menu.dishes.slice(0,10).map((dish,i)=>({store:merchant,dish,priceCents:menu.prices?.[i],needsSpec:menu.specs?.[i],minimumCents:menu.minimum}))
                .filter(({dish})=>typeof dish==='string' && dish.trim() && dish.length<=60 && !/[<>\x00-\x1f]/.test(dish));
            if(!singles.length && !combos.length){if(!exclude.length)report(menu.reason || 'quantity_required');return [];}
            if(!exclude.length)menuBinding={page,merchant,webVisit,combos:new Map()};
            for(const c of combos)menuBinding.combos.set(c.dish,c);
            return [...singles.slice(0,6),...combos.map(c=>({store:merchant,...c})),...singles.slice(6)].slice(0,10);
        };
        cards.register('美团外卖',{
            async quoteMeal(request){
                const {webVisit,merchant,dish,query,instruction,check}=request,page=browser.current(webVisit);
                // The initial slice supports one default serving, with no unresolved user constraints.
                if(!page)return {reason:'page_closed'};
                if(!/^(?:请)?(?:你)?(?:帮我|给我|替我)(?:用美团)?点(?:一份|个|份|一下)?(?:美团)?外卖(?:[，,。！!\s]*(?:你决定吃什么|你选|你自己选|随便|你决定|你看着点|(?:可以|允许)?(?:合理)?凑单|点完发我付款卡片?|我来付款|吧))*[。！!\s]*$/.test(instruction))return null;
                const guard=()=>{check();if(browser.current(webVisit)!==page)throw Error('网页已切换');};
                const a={merchant,dish,query};
                if(menuBinding?.page!==page || menuBinding.merchant!==merchant || menuBinding.webVisit!==webVisit){
                    await call(page,'enter',a,guard);
                    if(!await waitFor(page,'menu',a,guard))return {reason:'menu_unreadable'};
                }
                const combo=menuBinding?.page===page && menuBinding.webVisit===webVisit && menuBinding.merchant===merchant && menuBinding.combos.get(dish);
                if(combo){
                    a.parts=combo.parts;
                    a.minimum=combo.minimumCents;
                    a.dish=a.parts[0].name;
                }
                // Recheck only an explicit no-click result after scroll/lazy render.
                let item=await call(page,'item',a,guard);
                if(item?.reason==='add_missing'){
                    await delay(350);
                    item=await call(page,'item',a,guard);
                }
                if(item?.reason)return item;
                if(!item)return {reason:'add_unverified'};
                const probe={...a,direct:!item.spec};
                const dialog=await waitFor(page,'specReady',probe,guard) ||
                    await call(page,'specReady',{...probe,diagnose:true},guard);
                if(dialog?.reason)return dialog;
                if(!dialog && !item.spec)return {reason:'add_unverified'};
                if(!dialog?.added){
                    const opts={...a,basePrice:item.basePrice,maxCents:request.limits?.maxCents,avoid:request.limits?.avoid,tried:[]};
                    const ready=dialog?.ready;
                    let selection=ready && await call(page,'spec',opts,guard);
                    while(selection?.picked && opts.tried.length<6){
                        opts.tried.push(selection.picked);
                        await delay(300);
                        selection=await call(page,'spec',opts,guard);
                    }
                    if(selection?.reason==='below_minimum')return {minimumMet:false};
                    if(selection?.reason)return selection;
                    if(!selection?.specs && !selection?.detailAdded)return {reason:'spec_required',detail:ready?'规格操作结果未返回':'未定位到对应商品规格弹窗'};
                    a.specs=selection.specs;
                    a.specPrice=selection.specPrice;
                }
                for(let side=1;side<(a.parts?.length||1);side++){
                    const progress=await waitFor(page,'sideReady',{...a,side},guard);
                    if(!progress?.ready)return {reason:'pair_changed'};
                    const added=await call(page,'item',{...a,dish:a.parts[side].name,side},guard);
                    if(added?.spec!==false)return {reason:'pair_changed'};
                }
                const ready=await waitFor(page,'cartReady',a,guard);if(!ready?.minimumMet)return ready || {reason:'add_unverified'};
                const cart=await call(page,'cart',a,guard);if(cart?.minimumMet===false)return cart;
                const q=await waitFor(page,'quote',a,guard);
                if(!q?.addressReady)return q || {reason:'checkout_unverified'};
                const quoteId='web-'+Date.now().toString(36)+'-'+(++seq);
                quotes.set(quoteId,{page,guard,attempted:false,specs:a.specs,specPrice:a.specPrice,dish:a.dish,parts:a.parts});
                return {...q,merchant,dish,specs:a.specs,parts:a.parts,quantity:1,manualPayment:true,matchesRequest:true,quoteId,expiresAt:Date.now()+30000};
            },
            async create(order,check){
                const ctx=quotes.get(order.quoteId);
                if(!ctx || ctx.attempted)return null;
                ctx.guard();check?.();ctx.attempted=true;
                // Exactly one dispatch. A navigation may consume its acknowledgement.
                browser.retain(ctx.page);
                await call(ctx.page,'submit',{merchant:order.merchant,dish:ctx.dish,cents:order.cents,quote:order.quote,specs:ctx.specs,specPrice:ctx.specPrice,parts:ctx.parts},check);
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
    window.gyMealWeb=Object.freeze({connect,exclusion,menu:args=>readMenu?.(args)});
})();
