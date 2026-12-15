import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser} from './_launch.mjs';

const browser=await launchBrowser(chromium);
try {
    const tab=await browser.newPage({viewport:{width:390,height:820}});
    await tab.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<body></body>'}));
    await tab.goto('https://h5.waimai.meituan.com/waimai/mindex/menu');
    await tab.addScriptTag({path:'js/99-order-card.js'});
    await tab.addScriptTag({path:'js/99-meal-web.js'});
    await tab.evaluate(()=>{
        Object.assign(window,{myCharacters:[{id:'role'}],globalChats:{},currentChatSessionId:'role',
            renderChatMessages(){},saveAllData(){},submits:0,paid:false});
        const page={evalJS:src=>(0,eval)(src),getTitle:()=>document.title,hide(){}};
        gyMealWeb.connect(gyOrderCard,{current:()=>page,retain(){}});
        window.setup=async (mode,limits)=>{
            window.added=[];
            const root=document.body;
            const foods=[['招牌皮蛋瘦肉粥',16],['免费送香酥油条',0],['冰豆浆',5],['茶叶蛋',4],['卤蛋',3],['鸡翅',8],['餐具',4]];
            const triple=mode==='triple'||mode==='specChanged'||mode.startsWith('auto');
            if(triple){
                foods[0][1]=12;
                foods[5][1]=13;
            }
            root.innerHTML='<h1>良品粥铺</h1>'+foods.map(([name,price])=>
                '<div class="spu_row"><span class="name_x">'+name+'</span><span class="price_x">¥'+price+'</span><button>+</button></div>').join('')+
                '<div class="cartCornerMark_x"></div><div id="floor">¥20起送</div>';
            const badge=root.querySelector('.cartCornerMark_x');
            const sidePrice=root.querySelectorAll('.price_x')[3];
            root.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{
                added.push(foods[i][0]);badge.textContent=added.length;
                if(mode==='changed')sidePrice.textContent='¥9';
                if(added.length===(triple?3:2)){
                    const floor=root.querySelector('#floor');
                    floor.innerHTML='<button>去结算</button>';
                    floor.firstChild.onclick=()=>{
                        root.innerHTML=(triple?['提交订单','美团配送','测试 138****0000','立即送出','良品粥铺','招牌皮蛋瘦肉粥',mode.startsWith('auto')?'标准、不辣':'标准','x1','¥12','卤蛋','×1','¥3','冰豆浆','×1','¥5','打包费','¥1','配送费','¥2','合计¥23']:['提交订单','美团配送','测试 138****0000','立即送出','良品粥铺','招牌皮蛋瘦肉粥','x1','¥16','茶叶蛋','×1','¥4','打包费','¥1','配送费','¥2','合计¥23'])
                            .map(t=>'<div>'+t+'</div>').join('')+'<button style="position:fixed;bottom:0">提交订单</button>';
                        root.querySelector('button').onclick=()=>{
                            submits++;
                            root.innerHTML='<div>支付订单</div><div>交易剩余时间14:55</div><div>¥23</div><div>良品粥铺 -123456780000</div><button>确认交易</button>';
                            root.querySelector('button').onclick=()=>paid=true;
                        };
                    };
                }
            });
            if(triple){
                const btn=root.querySelector('button'),add=btn.onclick;
                btn.textContent='选规格';
                btn.onclick=()=>{
                    const modal=document.createElement('section');
                    modal.innerHTML='<div>招牌皮蛋瘦肉粥</div><div>已选规格：标准</div><div class="price_x">¥'+(mode==='specChanged'?15:12)+'</div><button>加入购物车</button>';
                    root.appendChild(modal);
                    modal.querySelector('button').onclick=()=>{modal.remove();add()};
                    if(mode.startsWith('auto')){
                        const cart=modal.querySelector('button'),line=modal.children[1];
                        cart.disabled=true;
                        line.textContent='已选规格：';
                        const picks=window.picks=[];
                        for(const [title,values] of [['份量必选',['大份 +3元','标准']],['辣度必选',['微辣','不辣']],['可选小料',['原味']]]){
                            const group=document.createElement('div');
                            group.className=mode==='autoGeneric'?'unknown_x':'specGroup_x';
                            group.innerHTML='<h4>'+title+'</h4>';
                            for(const value of values){
                                const option=document.createElement('button');
                                option.textContent=value;
                                option.onclick=()=>{
                                    picks.push(value);
                                    line.textContent='已选规格：'+picks.join('、');
                                    if(mode==='autoChanged')modal.querySelector('.price_x').textContent='¥15';
                                    cart.disabled=picks.length<2;
                                };
                                group.appendChild(option);
                            }
                            modal.appendChild(group);
                        }
                    }
                };
            }
            const req={merchant:'良品粥铺',webVisit:1,query:'粥',check(){},limits};
            const list=await gyMealWeb.menu(req);
            if(mode==='list')return list.map(m=>m.dish);
            if(mode==='busy')badge.textContent='1';
            window.confirm=msg=>{if(mode==='delegated')throw Error('unexpected confirmation');window.summary=msg;return mode==='yes'};
            return gyOrderCard.orderMeal({...req,delegated:mode==='delegated',id:'pair-test',sessionId:'role',instruction:'帮我点个外卖，你决定吃什么，可以合理凑单',dish:list[0].dish});
        };
    });
    const run=(mode,limits)=>tab.evaluate(([m,l])=>setup(m,l),[mode,limits]);
    assert.equal(await tab.evaluate(()=>gyMealWeb.exclusion('本店所有食材现炸现卖👍草本卤油好吃不上火',2000,2000)),'not_meal');
    assert.equal(await run('autoChanged'),'pair_changed');
    assert.deepEqual(await tab.evaluate(()=>[picks,added]),[['标准','不辣'],[]]);
    assert.equal(await run('auto',{maxCents:3000,avoid:'标准'}),'spec_required');
    assert.deepEqual(await tab.evaluate(()=>[picks,added]),[[],[]]);
    assert.equal(await run('auto'),'declined');
    assert.equal(await run('autoGeneric'),'declined');
    assert.deepEqual(await tab.evaluate(()=>picks),['标准','不辣']);
    assert.match(await tab.evaluate(()=>summary),/标准、不辣/);
    assert.deepEqual(await run('list'),['招牌皮蛋瘦肉粥 ＋ 茶叶蛋']);
    assert.deepEqual(await run('list',{maxCents:3000,avoid:'茶叶蛋'}),['招牌皮蛋瘦肉粥 ＋ 冰豆浆']);
    assert.deepEqual(await run('list',{maxCents:1900}),[]);
    assert.equal(await run('specChanged'),'pair_changed');
    assert.deepEqual(await tab.evaluate(()=>added),[]);
    assert.equal(await run('triple'),'declined');
    assert.deepEqual(await tab.evaluate(()=>added),['招牌皮蛋瘦肉粥','卤蛋','冰豆浆']);
    assert.match(await tab.evaluate(()=>summary),/搭配 2 份小食.*\n.*卤蛋.*冰豆浆/);
    assert.equal(await run('busy'),'cart_occupied');
    assert.equal(await run('changed'),'pair_changed');
    assert.deepEqual(await tab.evaluate(()=>added),['招牌皮蛋瘦肉粥']);
    assert.equal(await run('yes',{maxCents:2200}),'budget_exceeded');
    assert.equal(await run('cancel'),'declined');
    assert.equal(await tab.evaluate(()=>submits),0);
    assert.match(await tab.evaluate(()=>summary),/茶叶蛋.*4\.00.*\n.*23\.00/);
    assert.equal(await run('delegated',{maxCents:2300}),'payment_card');
    assert.deepEqual(await tab.evaluate(()=>[added,submits,paid]),[['招牌皮蛋瘦肉粥','茶叶蛋'],1,false]);
    assert.match(await tab.evaluate(()=>gyOrderCard.html(globalChats.role[0],'role')),/皮蛋瘦肉粥.*茶叶蛋/);
    console.log('PASS minimum pairing, diet, budget, cart and price guards, confirmation and pending card');
} finally {await browser.close()}
