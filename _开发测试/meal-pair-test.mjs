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
            root.innerHTML='<h1>良品粥铺</h1>'+foods.map(([name,price])=>
                '<div class="spu_row"><span class="name_x">'+name+'</span><span class="price_x">¥'+price+'</span><button>+</button></div>').join('')+
                '<div class="cartCornerMark_x"></div><div id="floor">¥20起送</div>';
            const badge=root.querySelector('.cartCornerMark_x');
            const sidePrice=root.querySelectorAll('.price_x')[3];
            root.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{
                added.push(foods[i][0]);badge.textContent=added.length;
                if(mode==='changed')sidePrice.textContent='¥9';
                if(added.length===2){
                    const floor=root.querySelector('#floor');
                    floor.innerHTML='<button>去结算</button>';
                    floor.firstChild.onclick=()=>{
                        root.innerHTML=['提交订单','美团配送','测试 138****0000','立即送出','良品粥铺','招牌皮蛋瘦肉粥','x1','¥16','茶叶蛋','×1','¥4','打包费','¥1','配送费','¥2','合计¥23']
                            .map(t=>'<div>'+t+'</div>').join('')+'<button style="position:fixed;bottom:0">提交订单</button>';
                        root.querySelector('button').onclick=()=>{
                            submits++;
                            root.innerHTML='<div>支付订单</div><div>交易剩余时间14:55</div><div>¥23</div><div>良品粥铺 -123456780000</div><button>确认交易</button>';
                            root.querySelector('button').onclick=()=>paid=true;
                        };
                    };
                }
            });
            const req={merchant:'良品粥铺',webVisit:1,query:'粥',check(){},limits};
            const list=await gyMealWeb.menu(req);
            if(mode==='list')return list.map(m=>m.dish);
            if(mode==='busy')badge.textContent='1';
            window.confirm=msg=>{window.summary=msg;return mode==='yes'};
            return gyOrderCard.orderMeal({...req,id:'pair-test',sessionId:'role',instruction:'帮我点个外卖，你决定吃什么，可以合理凑单',dish:list[0].dish});
        };
    });
    const run=(mode,limits)=>tab.evaluate(([m,l])=>setup(m,l),[mode,limits]);
    assert.deepEqual(await run('list'),['招牌皮蛋瘦肉粥 ＋ 茶叶蛋']);
    assert.deepEqual(await run('list',{maxCents:3000,avoid:'茶叶蛋'}),['招牌皮蛋瘦肉粥 ＋ 冰豆浆']);
    assert.deepEqual(await run('list',{maxCents:1900}),[]);
    assert.equal(await run('busy'),'cart_occupied');
    assert.equal(await run('changed'),'pair_changed');
    assert.deepEqual(await tab.evaluate(()=>added),['招牌皮蛋瘦肉粥']);
    assert.equal(await run('yes',{maxCents:2200}),'budget_exceeded');
    assert.equal(await run('cancel'),'declined');
    assert.equal(await tab.evaluate(()=>submits),0);
    assert.match(await tab.evaluate(()=>summary),/茶叶蛋.*4\.00.*\n.*23\.00/);
    assert.equal(await run('yes',{maxCents:2300}),'payment_card');
    assert.deepEqual(await tab.evaluate(()=>[added,submits,paid]),[['招牌皮蛋瘦肉粥','茶叶蛋'],1,false]);
    assert.match(await tab.evaluate(()=>gyOrderCard.html(globalChats.role[0],'role')),/皮蛋瘦肉粥.*茶叶蛋/);
    console.log('PASS minimum pairing, diet, budget, cart and price guards, confirmation and pending card');
} finally {await browser.close()}
