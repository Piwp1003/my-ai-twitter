import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {chromium} from 'playwright';
import {launchBrowser} from './_launch.mjs';

const browser=await launchBrowser(chromium);
try {
    const tab=await browser.newPage({viewport:{width:390,height:820}});
    await tab.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<body></body>'}));
    await tab.goto('https://h5.waimai.meituan.com/waimai/mindex/searchresults?keyword=面条');
    await tab.evaluate(()=>{
        const root=document.body;
        const menu=()=>{
            history.pushState({},'','/waimai/mindex/menu');
            root.innerHTML='<div>样例面馆</div><div class="spu_row"><span class="name_test">青菜面</span><button>选规格</button></div>';
            root.querySelector('button').onclick=()=>{
                root.insertAdjacentHTML('beforeend','<section><div>青菜面</div><p>已选规格：标准</p><button>加入购物车</button></section>');
                root.querySelector('section button').onclick=()=>{
                    root.querySelector('section').remove();
                    root.insertAdjacentHTML('beforeend','<span class="cartCornerMark_example">1</span><button id="checkout">去结算</button>');
                    root.querySelector('#checkout').onclick=checkout;
                };
            };
        };
        const checkout=()=>{
            root.innerHTML=['提交订单','美团配送','测试地址','测试联系人 138****0000','立即送出','样例面馆','青菜面','标准','x1','¥17.68','打包费','¥2.60','配送费','¥4','¥0.70','已优惠¥4.42','合计¥20.98'].map(t=>'<div>'+t+'</div>').join('')+'<button style="position:fixed;bottom:0">提交订单</button>';
            root.querySelector('button').onclick=()=>{
                window.submits=(window.submits||0)+1;
                root.innerHTML='<div>支付订单</div><div>交易剩余时间14:55</div><div>¥20.98</div><div>样例面馆 -123456780000</div><button>确认交易</button>';
                root.querySelector('button').onclick=()=>window.paymentClicked=true;
            };
        };
        root.innerHTML='<div class="shopCard_test"><div class="nameLine_test"><span class="name_test">样例面馆</span></div></div>';
        root.firstChild.onclick=menu;
    });
    let adapter, retained, hidden=false;
    const page={evalJS:code=>{page.pending=tab.evaluate(code).then(()=>tab.title()).then(t=>page.title=t);},getTitle:()=>page.title,hide(){hidden=true;},show(){hidden=false;}};
    const c={window:{},setTimeout,Date,Math,JSON};
    vm.runInNewContext(fs.readFileSync('js/99-meal-web.js','utf8'),c);
    c.window.gyMealWeb.connect({register:(_,a)=>adapter=a},{current:v=>v===1?page:null,retain:p=>retained=p});
    const req={webVisit:1,merchant:'样例面馆',dish:'青菜面',query:'面条',instruction:'帮我点个外卖，你决定吃什么',check(){}};
    const q=await adapter.quoteMeal(req);
    assert.equal(q?.cents,2098);assert.equal(q.quote.delivery,70);
    const order={quoteId:q.quoteId,cents:q.cents,quote:q.quote,merchant:req.merchant,items:req.dish+' × 1'};
    const pending=await adapter.create(order,req.check);
    assert.equal(pending?.state,'pending');assert.equal(retained,page);assert(hidden);
    order.orderId=pending.orderId;
    assert.equal(await adapter.create(order,req.check),null);
    assert.equal(await adapter.status({...order,orderId:'99999999'}),null);
    await adapter.openCheckout(order);assert(!hidden);
    assert.equal(await tab.evaluate(()=>window.submits),1);
    assert.equal(await tab.evaluate(()=>!!window.paymentClicked),false);
    const preview=async (name,price,button,avoid='')=>{
        await tab.evaluate(([name,price,button])=>{
            history.pushState({},'', '/waimai/mindex/menu');
            document.body.innerHTML='<h1>良品粥铺</h1><div class="spu_row"><span class="name_x">经典八宝粥</span><span class="price_x">¥9.9</span><button>'+button+'</button></div>';
            window.previewClicks=0;
            document.querySelector('button').onclick=()=>{
                document.body.insertAdjacentHTML('beforeend','<section><h2>'+name+'</h2><p>月售200</p><div>默认加糖</div><span class="price_x">¥'+price+'</span><s>¥12.8</s>/1人份<div>7.73折，限1份</div><button>加入购物车</button></section>');
                document.querySelector('section button').onclick=()=>{
                    window.previewClicks++;
                    document.querySelector('section').remove();
                    document.body.insertAdjacentHTML('beforeend','<span class="cartCornerMark_x">1</span><button id="checkout">去结算</button>');
                    document.querySelector('#checkout').onclick=()=>document.body.innerHTML='<div>提交订单</div><div>美团配送</div><div>良品粥铺</div><div>新增收货地址</div>';
                };
            };
        },[name,price,button]);
        const result=await adapter.quoteMeal({...req,merchant:'良品粥铺',dish:'经典八宝粥',limits:{avoid,maxCents:2000}});
        return [result,await tab.evaluate(()=>window.previewClicks)];
    };
    for(const label of ['选规格','+']){
        const [result,n]=await preview('经典八宝粥',9.9,label);
        assert.equal(result.addressReady,false);assert.equal(n,1);
    }
    for(const params of [['经典八宝粥',12.8,'选规格'],['经典八宝粥',9.9,'选规格','糖'],['皮蛋瘦肉粥',9.9,'选规格']]){
        const [result,n]=await preview(...params);
        assert.equal(result.reason,'spec_required');assert.equal(n,0);
    }
    await tab.evaluate(()=>{
        history.pushState({},'', '/waimai/mindex/searchresults/?keyword=粥');
        document.body.innerHTML=['良品粥铺','好太太粥铺','三米粥铺'].map(name=>'<div class="shopListItem_demo"><div class="shopCard_demo"><div class="nameLine_demo"><span class="name_demo">'+name+'</span></div></div></div>').join('');
        document.querySelectorAll('.shopCard_demo')[1].onclick=()=>{
            history.pushState({},'', '/waimai/mindex/menu');
            document.body.innerHTML='<h1>好太太粥铺</h1><div>好太太粥铺</div>';
            setTimeout(()=>document.body.insertAdjacentHTML('beforeend','<div class="foodItem_test"><span class="foodName_demo">小米粥</span><button aria-label="加购"></button></div><div class="foodItem_test"><span class="foodName_demo">白粥</span>售罄</div>'),900);
        };
    });
    const options=await c.window.gyMealWeb.menu({webVisit:1,merchant:'好太太粥铺',query:'粥',check(){}});
    assert.deepEqual(Array.from(options,m=>m.dish),['小米粥']);
    let diagnostic;
    await c.window.gyMealWeb.menu({webVisit:9,merchant:'好太太粥铺',query:'粥',check(){},report:r=>diagnostic=r});
    assert.equal(diagnostic,'page_closed');
    await tab.evaluate(()=>{
        document.body.innerHTML='<h1>三米粥铺（平煤总医院店）</h1><div style="height:200px;overflow:auto" id="list"><div class="spu_a" style="height:300px"><div class="name_a">韭菜盒子</div><span class="price_x">¥2.5</span><s>¥5.8</s><button>+</button></div><div class="spu_b"><span class="name_a">小Q肠</span><div>5份起购</div></div></div><div>¥20起送</div>';
        const list=document.querySelector('#list');
        list.insertAdjacentHTML('afterbegin',[
            ['免费送，香酥油条1根（每单仅限1份多点不送）',''],
            ['看似正餐的套餐','<span class="price_x">¥0.00</span><s>¥28</s>'],
            ['赠品，香酥油条1根','<span class="price_x">¥22</span>'],
            ['小菜','<div>赠品</div>']
        ].map(([name,price])=>'<div class="spu_gift"><span class="name_gift">'+name+'</span>'+price+'<button>+</button></div>').join(''));
        list.querySelectorAll('.spu_gift button').forEach(btn=>btn.onclick=()=>window.giftClicked=true);
        list.onscroll=()=>{
            list.onscroll=null;
            list.insertAdjacentHTML('beforeend','<div class="spu_c"><span class="name_c">皮蛋瘦肉粥套餐</span><span class="price_x">¥22</span><div class="addBtn_foo"><i class="plusIcon_x"></i></div></div>');
            list.querySelector('.addBtn_foo').onclick=()=>{
                window.added=(window.added||0)+1;
                document.body.insertAdjacentHTML('beforeend','<span class="cartCornerMark_x">1</span><button id="pay">去结算</button>');
                document.querySelector('#pay').onclick=()=>{
                    document.body.innerHTML='<div>提交订单</div><div>美团配送</div><div>三米粥铺（平煤总医院店）</div><div>新增收货地址</div>';
                };
            };
        };
    });
    const args={...req,merchant:'三米粥铺（平煤总医院店）',query:'粥'};
    const exclude=c.window.gyMealWeb.exclusion;
    assert.equal(exclude('免费送，香酥油条1根（每单仅限1份多点不送）',null,2000),'not_meal');
    assert.equal(exclude('鸡肉粥套餐',0,null),'not_meal');
    assert.equal(exclude('鸡肉粥套餐',null,2000),'');
    assert.equal(exclude('鸡肉粥套餐（免费送油条）',2200,2000),'');
    assert.equal(exclude('鸡肉粥套餐',1999,2000),'below_minimum');
    const found=await c.window.gyMealWeb.menu(args);
    assert.deepEqual(Array.from(found,m=>m.dish),['皮蛋瘦肉粥套餐']);
    assert.equal(found[0].minimumCents,2000);
    assert.equal(found[0].priceCents,2200);
    const blocked=await adapter.quoteMeal({...args,dish:'免费送，香酥油条1根（每单仅限1份多点不送）'});
    assert.equal(blocked.reason,'not_meal');
    assert.equal(await tab.evaluate(()=>!!window.giftClicked),false);
    await tab.evaluate(()=>document.querySelector('.spu_c .price_x').textContent='¥0');
    assert.equal((await adapter.quoteMeal({...args,dish:found[0].dish})).reason,'not_meal');
    await tab.evaluate(()=>document.querySelector('.spu_c .price_x').textContent='¥22');
    await tab.evaluate(()=>document.querySelector('#list').insertAdjacentHTML('beforeend','<div class="spu_d"><span class="name_d">黑米粥套餐</span><span class="price_x">¥23</span><button>+</button></div>'));
    await tab.evaluate(()=>{
        const list=document.querySelector('#list');
        for(const [dish,html] of [['无按钮套餐',''],['禁用套餐','<button disabled>+</button>'],['重复套餐','<button>+</button><button>+</button>'],['荠菜鲜肉大馄饨','<button class="counter icon-add"><svg><use href="#icon-add"/></svg></button>'],['鸡汤馄饨','<button>选择规格</button>']]){
            list.insertAdjacentHTML('beforeend','<div class="spu_case"><span class="name_a">'+dish+'</span><span class="price_x">¥21</span>'+html+'</div>');
        }
    });
    const next=await c.window.gyMealWeb.menu({...args,exclude:['皮蛋瘦肉粥套餐']});
    assert.deepEqual(Array.from(next,m=>m.dish),['黑米粥套餐','荠菜鲜肉大馄饨','鸡汤馄饨']);
    assert.equal((await adapter.quoteMeal({...args,dish:'重复套餐'})).reason,'add_missing');
    await tab.evaluate(()=>{
        const icon=document.querySelector('.icon-add');
        icon.onclick=()=>{
            window.wonton=(window.wonton||0)+1;
            document.body.insertAdjacentHTML('beforeend','<div id="mockCart"><span class="cartCornerMark_x">1</span><button>去结算</button></div>');
            document.querySelector('#mockCart button').onclick=()=>{
                document.body.insertAdjacentHTML('beforeend','<div id="mockQuote"><div>提交订单</div><div>美团配送</div><div>新增收货地址</div></div>');
            };
        };
    });
    assert.equal((await adapter.quoteMeal({...args,dish:'荠菜鲜肉大馄饨'})).addressReady,false);
    assert.equal(await tab.evaluate(()=>window.wonton),1);
    await tab.evaluate(()=>document.querySelectorAll('#mockCart,#mockQuote').forEach(el=>el.remove()));
    assert.equal(await tab.evaluate(()=>window.added),undefined);
    assert.equal((await adapter.quoteMeal({...args,dish:found[0].dish})).addressReady,false);
    assert.equal(await tab.evaluate(()=>window.added),1);
    await tab.evaluate(()=>{
        history.pushState({},'', '/waimai/mindex/searchresults?keyword=粥');
        function results(){
            document.body.innerHTML='<div class="shopCard_demo"><div class="nameLine_demo"><span class="name_demo">第二粥铺</span></div></div>';
            document.querySelector('.name_demo').onclick=()=>{
                history.pushState({},'', '/waimai/mindex/menu');
                document.body.innerHTML='<h1>第二粥铺</h1><div class="spu_demo"><span class="name_demo">单人粥套餐</span><div class="price_x">¥21</div><button>+</button></div><div>¥20起送</div>';
            };
        }
        window.onpopstate=results;
        history.pushState({},'', '/waimai/mindex/menu');
        document.body.innerHTML='<h1>第一粥铺</h1><div class="cartCornerMark_x">1</div>';
    });
    const change={...args,fromMerchant:'第一粥铺',merchant:'第二粥铺',report:r=>diagnostic=r};
    assert.equal((await c.window.gyMealWeb.menu(change)).length,0);
    assert.equal(diagnostic,'switch_blocked');
    await tab.evaluate(()=>document.querySelector('.cartCornerMark_x').remove());
    const another=await c.window.gyMealWeb.menu(change);
    assert.deepEqual(Array.from(another,m=>m.dish),['单人粥套餐']);
    assert.equal(await tab.evaluate(()=>window.submits),1);
    console.log('PASS menu to quote, submit once, verified pending receipt, reopen same cashier; no payment click');
} finally {await browser.close();}
